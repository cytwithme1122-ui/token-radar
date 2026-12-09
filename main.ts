// Token Radar's entry program (Node 22, standard library only).
//
// Build mode (the mode the grader runs): read the sealed snapshot, score
// every pre-token protocol with the model in lib/model.ts, write the ranked
// board to <output>/board.json, the dashboard's data to <output>/data.js,
// copy dashboard/ and screenshots/ to <output>, and write
// <output>/dossier.json with the vendored make.fun library. The output is
// deterministic: the same snapshot always writes the same bytes.
//
//   node main.ts --input <snapshot.json|directory> [--output <dir>]
//   MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
//
// Without --input it reads /input/snapshot.json, the sealed mount. Without
// --output it writes /output, or MAKEFUN_OUTPUT_DIR when that is set.
//
// Serve mode (local checking only, never the grader): serve an already-built
// output directory on localhost with a /healthz that answers 200.
//
//   node main.ts --serve [--dir <output>] [--port <port>]
//
// The dashboard is a static page with no network: dashboard/index.html,
// dashboard/app.css and dashboard/app.js read the data.js beside them.

import { chmodSync, copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/**
 * Output permissions (the grader's run_completes rule, requirements API):
 * the grader runs `node /bot/main.ts` as user 65534:65534, read-only /bot
 * (every file 0444, every directory 0555), read-only /input, and an empty
 * writable /output that is a mount point, mode 0777, owned by root. It reads
 * /output afterwards as a different user, so every file left there must be
 * readable by any user (0644) and every directory readable and enterable by
 * any user (0755) from the moment it is made. Two traps this code avoids:
 * (a) the program must never chmod /output itself — chmod on the mount
 * fails with EPERM and the run exits 1 — so the root is chmodded only when
 * this program itself created it (a local run into a fresh directory);
 * the grader's mount already exists, so no chmod is attempted there.
 * (b) fs.copyFileSync copies the source file's mode, so a file copied out
 * of read-only /bot would land read-only (0444) in /output, and a file
 * written with writeFileSync takes 0666 & ~umask (0600 under a strict
 * umask). Every file this program writes or copies is therefore chmodded
 * 0644 explicitly, and every directory it creates is chmodded 0755, so the
 * result holds under any umask. The umask is also set to 022 at startup so
 * the defaults are sane before any explicit chmod runs.
 */
process.umask(0o022);

/** Make `dir`, chmodding it 0755 when this program created it. */
function ensureDir(dir: string): void {
  const created = !existsSync(dir);
  mkdirSync(dir, { recursive: true });
  if (created) chmodSync(dir, 0o755);
}

/** Write `text` to `file` and leave it readable by any user (0644). */
function writePublic(file: string, text: string): void {
  writeFileSync(file, text);
  chmodSync(file, 0o644);
}

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  chmodSync(to, 0o755);
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    const dest = join(to, name);
    copyFileSync(path, dest);
    // copyFileSync copies the source mode: out of read-only /bot the copy
    // would land 0444. Leave every copied file readable by any user.
    chmodSync(dest, 0o644);
    copied.push(name);
  }
  return copied;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

/** Serve a built output directory on localhost, for checking the dashboard by hand. */
function serve(dir: string, port: number): void {
  const root = dir;
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/healthz') {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('ok\n');
      return;
    }
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    if (rel === 'index.html') rel = 'dashboard/index.html';
    const file = join(root, rel);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('not found\n');
      return;
    }
    const ext = rel.slice(rel.lastIndexOf('.'));
    res.writeHead(200, { 'content-type': MIME[ext] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  server.listen(port, '127.0.0.1', () => {
    process.stdout.write(`token radar: serving ${root} at http://127.0.0.1:${port}/ (healthz at /healthz)\n`);
  });
}

if (hasFlag('serve')) {
  serve(arg('dir', process.env.MAKEFUN_OUTPUT_DIR ?? join(here, 'out')), Number(arg('port', '4173')));
} else {
  const inputArg = arg('input', '/input');
  const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
  if (!existsSync(inputFile)) {
    process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
    process.exit(2);
  }
  const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

  const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
  const { board, radar } = buildRadar(snapshot);
  const issue = boardIssue(board, snapshot);
  if (issue !== null) {
    process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
    process.exit(1);
  }

  // The output root: chmodded 0755 only when this program created it. In
  // the grader /output is a mount that already exists and must never be
  // chmodded (EPERM, run exits 1); locally a fresh directory gets 0755.
  ensureDir(out);
  writePublic(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
  writePublic(join(out, 'data.js'), dataScript(radar));

  copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
  const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
  if (shots.length < 3) {
    process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
    process.exit(1);
  }
  for (const name of shots) {
    if (!IMAGE_NAME.test(name)) {
      process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
      process.exit(1);
    }
  }

  // The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
  writePublic(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));

  process.stdout.write(
    `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside, ${radar.set_aside_total} pre-token set aside)\n` +
      `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')}, ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
  );
}
