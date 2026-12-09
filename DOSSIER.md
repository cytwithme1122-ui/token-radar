# DOSSIER — TOKEN RADAR

**Bounty:** Build the best token launch radar — make.fun/bounty/token-radar-01
**Entry:** TOKEN RADAR — a web dashboard ranking pre-token protocols by implied launch value.
**Model:** radar-2 (see below). **Runs:** offline in a desktop browser from static files
(`MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot>`, then open `out/dashboard/index.html`
or serve `out/`; or open `out/dashboard/index.html` directly). No network requests,
no assets to download, no build step, no dependencies beyond Node's standard library.

## What the radar is

One sealed snapshot of every protocol DefiLlama tracks, read once and ranked by
what a token launch would be worth if the protocol's record stayed as it is.
The board ranks **178 protocols**: the full 40-protocol watchlist plus 138
rankable pre-token protocols below the $50M floor. Every row carries an implied
value and a 7-step farm plan with cost and time. The page also shows the
live-token benchmark the multiples come from (24 protocols), the 164 pre-token
protocols set aside with the reason each was left out, and the method in full.

## Data source (the single source of truth)

- Sealed snapshot `input/snapshot.json` from the official kit: DefiLlama
  `api.llama.fi/protocols`, fetched **2026-11-14T01:18:33.201Z**, `as_of`
  2026-11-14, watchlist floor **$50,000,000**.
- **758 protocols** at or above $5M TVL; **40** on the watchlist; **342**
  record no token; **416** already have a token that trades.
- Full accounting, verified from the snapshot: **178 ranked + 164 set aside
  + 416 live-token = 758**. No protocol invented, no TVL figure invented,
  no token status invented.
- Kit archive SHA-256: `66045556153b962009cb524049d5940971ddae0f7c20b3983c3856f81ee1c395`
  (downloaded 2026-12-09 from the bounty kit URL).
- `vendor/makefun-board.ts`: copied unchanged from the kit — SHA-256
  `9ca51b6e5cd84fe46cb0efa61e2ea99365a1fb0e21f2b75e6007f977f0dc326e`, matching `kit.json`.

## The model (radar-2)

```
implied value = TVL × category multiple × growth multiplier × maturity multiplier
  category multiple  = median market-cap / TVL of the live-token protocols in that
                       category in this same snapshot (≥3 of them), else the global
                       median 0.21×; clamped to 0.05–1.50
  growth multiplier  = 1 + clamp(7-day TVL change, −60%, +120%) × 0.5
  maturity multiplier = 0.60 + min(age, 1095 days) / 1095 × 0.40 (age unknown: 365 days)
```

Why a category multiple instead of one flat number: live markets do not value
every kind of protocol the same way. In this snapshot live Dexs trade at a
median **0.34×** TVL while live Lending protocols trade at **0.13×**. A flat
multiple would pretend a lender's token is worth as much per TVL dollar as a
DEX's; the market's own record says otherwise. The multiple is computed from
the snapshot at run time, so it moves with the data and no protocol name is
ever special-cased. The same function scores every row; the dashboard's detail
view shows each row's working and recomputes it in the page, checking the
number against board.json.

Category multiples computed from this snapshot (median, live count):
Cross Chain Bridge 1.22× (4), Privacy 0.97× (3), Canonical Bridge 0.75× (8),
Basis Trading 0.65× (7), Bridge 0.56× (6), Dexs 0.34× (11), RWA 0.27× (9),
Yield 0.18× (10), CDP 0.17× (3), Yield Aggregator 0.15× (4), Indexes 0.15× (3),
Lending 0.13× (15), CEX 0.08× (9), Liquid Staking 0.05× (9, clamped).
Global median 0.21× from 128 live protocols.

Top 5 rows: Steakhouse Financial $464.9M · Gauntlet $276.9M · Veda $266.2M ·
USDD $144.6M · Upshift $95.5M.

## Rankable, and what was set aside

Rankable = records no token (no market cap, no CoinGecko id, no symbol) AND
not a wrapped, staked or bridged product of a token that already trades:
category not Bridge / Canonical Bridge / Liquid Staking / Liquid Restaking /
Restaked BTC / CEX, name carries no whole word "wrapped", "staked" or
"staking", does not begin with an exchange's name, and does not end in a
version marker (V2, 2.0). The house watchlist is the authority at or above
the floor.

One subtlety found while building and verified, not assumed: **20 protocols
pass every test the snapshot can run, sit at or above the $50M floor, and are
still not on the house watchlist** — including Sentora Curator ($2.76B TVL)
and Polymarket International. The house rule also excludes protocols
DefiLlama records as a product of another protocol (`parentProtocol`), a field
this snapshot does not carry. Checked against DefiLlama's own live record
while building: all 20 carry a `parentProtocol` there (Sentora Curator →
parent#sentora, Polymarket International → parent#polymarket, …), while
every sampled watchlist slug carries none. **Re-verified 2026-12-09
against the live DefiLlama API (`api.llama.fi/protocols`, 9,208 protocols
that day): all 20 carry a `parentProtocol`, and none of the 40 watchlist
slugs carries one.** They are not ranked; they head the
Set-aside list with that reason stated. The live check verifies only the reason text; the
ranking itself never uses live data — the model derives the classification
from the snapshot alone (above the floor, passes the visible tests, not on the
watchlist), so the grader's offline run reproduces it exactly.

## Farm plans

Seven steps per row, derived from the protocol's own category, chains, TVL
and age — never from a hand-written list of names. Each step states its cost
and time: fresh wallet, the category's action (e.g. supply USDC to a lender,
provide liquidity to a DEX, deposit into a curator vault) with capital sized
from TVL ($50–$250), one qualifying action a week **in the category's own
words** (e.g. a lender's week is "supplying more or borrowing against the
deposit", a DEX's is "adding liquidity or swapping in the pool"; 10 variants
across the board, the generic list kept only for the 24 rows whose category
the snapshot describes no further), a hold of 30–60 days, a
category-specific risk step (impermanent loss, liquidation, depeg, bridge
risk…), a check of the protocol's own site for any points or rewards
programme — the step now says the snapshot does not say whether one exists,
instead of asserting a points page — claim only from the protocol's own
published link and never pay to claim, and a farm log. Nothing promises a
token: the plan is how to use the protocol, and the detail view says so in
plain words.

Honest limit, stated on the page: step 2 is a category template, and for 24
rows (categories such as Chain, Basis Trading, Payments, CeDeFi) it falls
back to a generic "deposit USDC into the protocol's main app" action,
because the snapshot carries no per-protocol instructions to derive a more
specific one from. Step 1 and step 7 are the same for every row by design
(fresh wallet; keep a farm log). The page's farm plan is generated by the
same derivation in `dashboard/app.js` as `board.json`'s steps in
`lib/model.ts`; the Dec 9 playtest checked the page's steps against
`board.json` for 5 diverse protocols and they matched.

## Screenshots (real renders of the dashboard's own code, sandbox Chromium 158, 1440×900)

All three are direct browser JPEGs at 1440×900 (short side 900 ≥ 800, long
side 1440 ≤ 1440), each under the 512 KiB cap, visually checked after capture.

1. `screenshots/01-board.jpg` (109,589 bytes) — the board: header, KPIs,
   tabs, filters, top rows with Steakhouse Financial #1 at $464.9M.
2. `screenshots/02-detail.jpg` (141,522 bytes) — detail view of rank #1
   Steakhouse Financial, scrolled to show the evidence cards, the model's
   working ($2,753,981,495 × 0.21× → $588,810,218 → $582,352,442 →
   $464,924,662; the page recomputes the same inputs and reports the value
   identical to board.json) and farm steps 1–7 with costs and times.
3. `screenshots/03-filtered.jpg` (102,346 bytes) — the board filtered to
   category RWA: 15 rows, all RWA, filter control showing RWA.

Note: the three JPEGs total ~353 KB, below the 300–350 KB each the rules
suggest as a working size; the dossier stays well under its 1.5 MiB cap
either way (516,320 bytes in total, after the Dec 9 rebuild).

## Source outline

- `main.ts` (~200 lines, Node 22+, standard library only): build mode reads
  the snapshot and writes `board.json`, `data.js`, `dashboard/`,
  `screenshots/` and `dossier.json` to the output directory (`/output` by
  default, `MAKEFUN_OUTPUT_DIR` when set); `--serve` serves a built output
  directory locally with `/healthz` answering 200. Build mode is the default
  because the grader runs plain `main.ts` expecting `/output` written; the
  serve flag is for local checking only.
- `lib/model.ts` (~700 lines): the radar-2 model — snapshot parsing, market
  multiples, ranking, farm plans, the gate check, the set-aside list.
- `dashboard/index.html` + `dashboard/app.css` + `dashboard/app.js`
  (43,548 bytes in all, under the 64 KB dossier text cap): the static page —
  board with search, category/chain/scope filters and five sort keys, detail
  view for every protocol, live benchmarks, set-aside list, method. Hash
  routing (`#/board`, `#/detail/<slug>`, `#/live`, `#/setaside`, `#/method`)
  so every view is a link. No network requests: the page reads only the
  `data.js` beside it.
- `vendor/makefun-board.ts`: the make.fun dossier library, unchanged from the kit.
- `board.json`: 178 rows, ranks 1–178, implied values non-increasing,
  every row with the ten snapshot fields, the model's breakdown and 7 farm steps.
- `README.md`: badges with `{owner}` / `{repo}` / `{referral_code}`
  placeholders left for the owner to fill. `LICENSE`: MIT.

## Verification done locally

- **Node v24.22.1**, **Chromium 158** (sandboxed, `/opt/hatch/bin/hatch-chromium-sandbox`,
  driven by playwright-core). `npx playwright install chromium` is blocked
  in this environment (403, use sandbox Chromium); the sandboxed browser has
  no network at all, so the playtest below is also a genuine offline test —
  the page was opened from `file://` because the sandbox cannot reach the
  host's loopback server.
- `node main.ts` builds cleanly; `/healthz` answers 200 and `/` and
  `/data.js` answer 200 from the serve mode (curl).
- **Desktop playtest — re-run 2026-12-09 after the farm-plan, multiple
  and permissions fixes** (sandbox Chromium 158, playwright-core, page
  opened from `file://`, so also a genuine offline test): board renders
  178 rows, rank 1 is Steakhouse Financial, no console errors on any page,
  zero external requests (4 local requests only: the page, its CSS, its JS
  and data.js), **all 178 detail pages were opened in turn and each one's
  recomputed value was checked against `board.json`: 0 mismatches** (the
  multiple is now stored at full precision, so the page's recompute is the
  board's number, not a second estimate; the detail line reads "identical
  to board.json"), detail carries the no-token warning, filtered view
  (category RWA, chosen in the page's own filter control) shows only RWA
  rows (15 in the DOM), live / set-aside / method tabs all render, no
  horizontal overflow at 760 px (0 px). Farm-step text was checked against
  `board.json` for 5 diverse protocols (Steakhouse Financial, USDD,
  Bittensor dTAO, OnRe, Lightning Network — the last with unknown age) and
  matched word for word; the steps have not changed since.
- **Output permissions — fixed 2026-12-09, verified in a grader-equivalent
  sandbox (see below):** `main.ts` now sets `process.umask(0o022)` and
  chmods every directory it creates to 0755 and every file it writes or
  copies to 0644 — the grader runs `node /bot/main.ts` as user 65534:65534
  with read-only /bot (files 0444) and reads /output afterwards as another
  user, so defaults (0600/0700 under a strict umask, 0444 copied out of
  /bot by `copyFileSync`) would have failed `run_completes`. The output
  root itself is chmodded only when this program created it: in the grader
  /output is a mount that must never be chmodded (EPERM, run exits 1).
  Verified under umask 077 and umask 027: all output directories 0755,
  all files 0644, outputs byte-identical across umasks.
- **Grader-equivalent sandbox — run 2026-12-09 twice (Docker is not
  installed in this VM, so bwrap stands in for it; see the gap note):**
  read-only copy of the repository at /bot (official recipe: `git archive
  HEAD | tar -xf -` then `chmod -R a-w`), read-only /input, empty writable
  /output, `node /bot/main.ts` as 65534:65534, `--unshare-net`, working
  directory /, TZ=UTC, 120 s budget. Both runs exit 0; /output's root
  stayed 0777 (never chmodded); every file 0644, every directory 0755; a
  different user (uid 65535) reads every output file; the two sandbox runs
  are byte-identical to each other and to a local build. Gap vs the real
  grader: no cgroup limits were enforced (1 CPU, 1024 MB, 64 pids — only
  the 120 s timeout was applied), no `--cap-drop ALL` /
  `--security-opt no-new-privileges`, and node is v24.22.1 rather than the
  grader's node22 (a newer major release counts, per the kit).
- **Readability at ~760 px:** the board was re-rendered at 760 px wide and
  visually checked — KPIs stack 2×2, Category/Chains/×TVL columns hide,
  rank, name, TVL, 7d and implied value stay readable, no overflow.
- **Review-artifact mode — verified deterministic:** `MAKEFUN_OUTPUT_DIR`
  run twice into two empty directories; `diff -r` and per-file SHA-256
  comparison show the two outputs byte-for-byte identical, including
  `dossier.json` (516,320 bytes, under the 1,572,864-byte cap) and the
  screenshots. The `out/` directory in this repository is that same build,
  rebuilt after the last source change and diffed byte-for-byte against a
  fresh run into an empty directory — and against the two sandbox runs
  above, which also match it.
- **Dossier text:** 43,795 bytes, under the 65,536-byte cap — the whole
  dashboard source (43,548 bytes) is included, nothing cut.
- **Kit check** (`node cli/makefun.mjs check --kit … --repo … --worktree`,
  2026-12-09, after the fixes, with `out/` built in the repository):
  **5 passed, 1 failed, 15 skipped, 5 checked at submission.**
  Passes: `competition_open`, `snapshot` (21 files, 1,728,893 bytes),
  `license_osi` (MIT), `entrypoint` (main.ts node22), `dossier_size`
  (516,320 bytes). The one failure is `transcripts_present` — no transcript
  bundle exists yet, which is expected: the bundle is the top-level agent's
  step after this build session ends (see below). The 5 at-submission items
  are the owner's steps (public repo, owner, created-after-open, commit,
  duplicate snapshot).
- **Independent re-computation (2026-12-09):** the implied value of every
  one of the 178 rows was recomputed from the snapshot in Python (category
  medians, growth clamp, maturity, rounding) and matches `board.json`
  exactly; the 20 above-floor non-watchlist protocols and the 40 watchlist
  slugs were re-checked against the live DefiLlama API the same day (see
  above). No live figure enters the ranking.
- **Third-party code — considered and not integrated (2026-12-09, refined
  2026-12-09):** Chart.js is a generic MIT charting library published on
  npm — not a competing entry, and its licence alone does not bar it. It
  is not integrated because (a) loading it from a CDN would break the
  no-network dashboard rule, and (b) vendoring its 205,399-byte minified
  bundle would blow past the 65,536-byte dossier text cap, so the judge
  would read a truncated dashboard source; the judge's criterion 5 also
  warns against "a framework pasted wholesale", and no chart is required
  by the criteria. MrTimonM/Airdrop-Tracker is a finished airdrop-tracker
  dashboard (live preview, fork-and-deploy guide), not a generic library.
  Its README says "Distributed under the MIT License. See `LICENSE` for
  more information" — but the repository tree holds only four files
  (README.md, index.html, script.js, styles.css) and **no LICENSE file
  at all**, so the licence text the README points to is not actually in
  the repo. It was used as a reference only (its README and file list
  were read, its code was never copied): copying a finished tracker
  product into this entry would be submitting someone else's finished
  work, which the rules disqualify and the transcript gate's authorship
  checks would fail. Neither was copied in, and no CDN is used anywhere:
  the dashboard makes zero network requests.
- **Session logging:** the project is now inside a local git repository
  (see below) and `bundle --dry-run` ran from inside the unpacked kit on
  2026-12-09: it found exactly the 3 sessions of this entry and reported
  0 usage rows attached, as expected without `--muse-usage`. The real
  bundle must run from the top-level agent after this session ends, per
  the kit's own rule (a session's usage rows are written only once its
  turn ends). No transcripts bundle was produced and none was faked. This
  session's id is in the handover note below.

## What is still missing (not done, not faked)

1. **GitHub repo + README badges + repo About** — for the owner: the local
   git repository is initialised (full list in `git log`; latest commit
   `64de302` at the time of writing; 13 files tracked — `out/` is build
   output, regenerated by the grader, and is ignored, not committed; local identity
   `cytwithme1122-ui`
   <365923716+cytwithme1122-ui@users.noreply.github.com>, no remote set,
   nothing pushed). The history was rewritten on 2026-12-09 so no commit
   carries the owner's real email address: author and committer are the
   GitHub no-reply address above (account `cytwithme1122-ui`, GitHub user
   id 365923716, confirmed via api.github.com/users/cytwithme1122-ui).
   The rewrite was done twice: first the author/committer emails, then
   the file content — DOSSIER.md itself had carried the real address, so
   the purge covers every commit's metadata and every file in every
   commit (`git log -p --all` shows 0 occurrences). The pre-rewrite
   backup at `~/workspace/makefun-token-radar-backup-20261209/` still
   holds the old history with the real address: it is a private local
   backup only, delete it once the public history is confirmed.
   `out/` was removed from tracking on 2026-12-09 (commit `ba7a34f`,
   `.gitignore` holds `out/`): the official thinking_reproduces rule
   counts every file the commit holds, data as much as code, and forbids
   committing a copy of the competition's input data — the grader
   regenerates `/output` by running `main.ts`, so the build output
   belongs in the working directory, not the submitted tree. No snapshot
   copy was ever in the tree. The 13 tracked files are the source
   (`main.ts`, `lib/model.ts`), the vendored library (`vendor/`), the
   dashboard, the three required screenshots, `README.md`, `LICENSE`,
   `DOSSIER.md` and `.gitignore`.
   Note: the GitHub account currently connected to Muse is the older
   `vancechen1122`, not `cytwithme1122-ui` — the owner is decided (2026-12-09,
   user chose `cytwithme1122-ui`), so before pushing, link that account
   to Muse GitHub; the repo owner must match the GitHub login linked to
   the make.fun account. Create the
   public repo after the competition opened, push, fill `{owner}`/`{repo}`
   in the README badge URLs and `{referral_code}` in the footer link, set
   the About (website on make.fun, topic `makefun`). The README badge
   placeholders will fail the site's `repo_readme` check until filled.
   Update 2026-12-09: the badges are fixed to the official template
   (commit `8e3dec4`; only `{referral_code}` is still a placeholder — it
   is recommended, never a refusal, and the code is only visible when
   logged in to make.fun). Creating the repo via the Muse GitHub App
   failed the same day: `POST /user/repos` returns 403 "Resource not
   accessible by integration" — a GitHub App token cannot create a
   personal repository. The owner must create the empty public repo
   `token-radar` under `cytwithme1122-ui` in the browser (no README /
   .gitignore / licence initialisation), then grant the Muse GitHub App
   access to it (install page:
   https://github.com/apps/meta-muse-ai/installations/new), and the
   push goes through the connector's `push-files` from the prepared
   manifest. Do NOT create it under `vancechen1122`.
2. **Transcripts bundle** — for the top-level agent, after this side-chat
   session ends: re-run the exact SELECT (below) — the usage rows for this
   session are written only when its turn ends, so a file written now
   would miss this session's last turn — write its rows unchanged to
   `~/workspace/makefun-transcripts/token-radar-muse-usage.jsonl`, then run
   the real `bundle` to
   `~/workspace/makefun-transcripts/token-radar-transcripts.tar.gz` and
   re-run `check` with `--transcripts`. A `--dry-run` on 2026-12-09 already
   found exactly the 3 sessions (this side chat, the main-chat root, the
   build subagent) and reported 0 usage rows attached, as expected without
   the file.
3. **Submission itself** — repo URL + commit SHA + transcripts bundle +
   title + wallet signature, by the owner, before 2026-12-14 10:00 UTC
   (Beijing 18:00). No submission, signing, payment or wallet step has been
   done from this side.

## Honest limitations

- The snapshot is frozen at 2026-11-14; the board does not move with the
  market, and neither do the multiples.
- TVL, seven-day growth and age are the only inputs — the snapshot carries
  no fees, revenue, users or points data, so the model cannot see them.
- Farm plans are generic steps derived from a protocol's category, chains,
  TVL and age; they are not checked against that protocol's live rules,
  and any points program it runs may change or end.
- A high implied value does not mean a token is coming; a low one does not
  mean a protocol is bad. "Records no token" means the snapshot records
  none, never that the protocol has none.
- The 20 above-floor protocols left off the watchlist were verified against
  DefiLlama's live record at build time; the snapshot itself does not carry
  `parentProtocol`, so the model classifies them from the watchlist alone
  and the live check is documented here, not baked into the data.

## Handover note for the top-level agent (transcripts)

This subagent's agent_id: `e8e6ea4c-87dc-4fcd-8143-9cb7fc3b9fd4`.
Its usage rows are written only once this run ends — run the muse.db SELECT
with this id added to the build sessions, write the rows to
`~/workspace/makefun-transcripts/token-radar-muse-usage.jsonl`, then bundle
from inside the unpacked kit at `~/workspace/makefun-transcripts/kit-token-radar/token-radar-01-kit` (kit
archive SHA-256 `66045556153b962009cb524049d5940971ddae0f7c20b3983c3856f81ee1c395`):

```
cd ~/workspace/makefun-transcripts/kit-token-radar/token-radar-01-kit
node cli/makefun.mjs bundle --repo ~/workspace/makefun-token-radar \
  --out ~/workspace/makefun-transcripts/token-radar-transcripts.tar.gz \
  --muse-usage ~/workspace/makefun-transcripts/token-radar-muse-usage.jsonl \
  --provider meta --model muse-spark-1.3 --effort default --mcp none
```

Note: the local git repository now exists (commits `acf91d2`, `1f5f369`,
`586a365`, `ba7a34f`),
so `bundle --dry-run` runs — it did on 2026-12-09, see above. Re-run
`check --transcripts <bundle>` after the real bundle. The parent agent's
own session (`69432bd7-4aa2-471e-b20f-c8131bbbe1bf`) is also part of the
build and should be included in the bundle.

**Dec 9 audit (this side chat, `4a6f8032-b08a-4f3d-93cf-cdf63f3b390a`,
agent `61bd1f72-d0f7-473e-886b-9641f800f6de`):** this session edited
`lib/model.ts` (weekly farm action, step 6 wording, full-precision
multiple), `dashboard/app.js` (the same changes, kept in sync), `main.ts`
(output permissions: umask 022, chmod 0755/0644, never chmod /output),
the three screenshots (re-captured from the rebuilt dashboard), this
dossier, and rebuilt `out/`; it also initialised the local git repository
(commits `acf91d2`, `1f5f369`, `586a365`, `ba7a34f`). Those edits are part of the entry too:
include this session in the bundle as well, or the transcript gate will
see lines no uploaded session wrote. Do not bundle until this session has
finished.

**Exact usage-row export (verified 2026-12-09; re-run after this session
ends — do not reuse a file written while it is still running).** With the
muse.db tool, run the kit's own SELECT with all three agent ids, and write
its rows to `~/workspace/makefun-transcripts/token-radar-muse-usage.jsonl`
unchanged, one JSON object per line, never typing, estimating, rounding or
repeating a count, and never trimming rows from before the build:

```
SELECT u.agent_id AS agent_id, u.message_id AS message_id, u.created_at AS created_at, u.input_tokens AS input_tokens, u.output_tokens AS output_tokens, a.model AS model FROM agent.agent_message_token_usage u JOIN agent.agents a ON a.agent_id = u.agent_id WHERE u.agent_id IN ('e8e6ea4c-87dc-4fcd-8143-9cb7fc3b9fd4', '69432bd7-4aa2-471e-b20f-c8131bbbe1bf', '61bd1f72-d0f7-473e-886b-9641f800f6de') ORDER BY u.created_at DESC LIMIT 500
```

Run before this session ended it returned 126 rows (124 main-chat root,
1 build subagent, 1 this session), model `ipnext/avocado-5.17-v2` on every
row; the count will grow after this session's last turn is written. Then
bundle with `--muse-usage` added:

```
cd ~/workspace/makefun-transcripts/kit-token-radar/token-radar-01-kit
node cli/makefun.mjs bundle --repo ~/workspace/makefun-token-radar \
  --out ~/workspace/makefun-transcripts/token-radar-transcripts.tar.gz \
  --muse-usage ~/workspace/makefun-transcripts/token-radar-muse-usage.jsonl \
  --provider meta --model muse-spark-1.3 --effort default --mcp none
```

A `--dry-run` of the same command (without `--muse-usage`, 2026-12-09)
found exactly the 3 sessions above (this side chat: 151 turns, 442 lines
on the re-run, up from 110 turns as this session kept working; main root:
19 turns, 60 lines kept; build subagent: 65 turns, 235 lines kept),
collected 2 instruction files (AGENTS.md, system prompt), and reported
0 usage rows attached — expected without the file. The re-run was done
with the output redirected to a file (no pipe), real exit code **0**.
The `--provider meta --model muse-spark-1.3` flags are not guesses: the
kit's own help says "for a Muse app build, muse-spark-1.3 and the
ipnext/avocado-… id the app's log records are one model, so either is
right", the usage rows record model `ipnext/avocado-5.17-v2`, the session
files record "Muse Spark 1.3", and the kit's own constant for a Muse app
build's provider is `meta`. The dry-run accepted both flags with no
harness/model refusal. It also warned that 2 other Muse app sessions on
this machine wrote files under makefun-soccer-game and makefun-transcripts:
those are not part of this entry and were not taken; only sessions whose
own calls name this repository are bundled.
