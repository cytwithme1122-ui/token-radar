# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/cytwithme1122-ui/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/cytwithme1122-ui/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A web dashboard that ranks pre-token protocols by what their launch would be
worth — built for make.fun's **Build the best token launch radar** bounty
($1,325 in USDC).

## What it is

Token Radar reads one sealed snapshot of every protocol DefiLlama tracks
(758 protocols, fetched 2026-11-14), works out which ones still record no
token and are not a wrapped or staked product of one that trades, and ranks
them by an implied launch value. The dashboard shows the board, a detail view
for every protocol with the model's working and a concrete farm plan, the
live-token benchmark the multiples come from, and the protocols set aside
with the reason each was left out.

## The model (radar-2)

```
implied value = TVL × category multiple × growth multiplier × maturity multiplier
```

- **Category multiple** — the median market-cap / TVL of the live-token
  protocols in that category in the same snapshot (at least 3 of them, else
  the global median of 0.21×), clamped to 0.05–1.50. Live markets value a
  DEX and a lender differently; the model lets that difference speak.
- **Growth multiplier** — 1 + clamp(7-day TVL change, −60%, +120%) × 0.5.
- **Maturity multiplier** — 0.60 for a new protocol rising to 1.00 after
  three years with no token (age unknown: 365 days).

No protocol name is special-cased: the same function scores every row.
The board ranks **178 protocols**: the full 40-protocol watchlist plus 138
rankable pre-token protocols below the $50M floor. Nothing here promises a
token launch — an implied value is the model's own claim, never a guarantee.

## Run it

```sh
# Build the review artifact from the sealed snapshot (Node 22+, stdlib only)
MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|directory>

# Or serve a built output directory locally for a look
node main.ts --serve --dir out --port 4173
# → http://127.0.0.1:4173/  (health check at /healthz)
```

`main.ts` writes `board.json` (the ranked board), `data.js` (the
dashboard's data), copies `dashboard/` and `screenshots/`, and writes
`dossier.json` with the vendored make.fun library. The output is
deterministic: the same snapshot always writes the same bytes. The dashboard
is a static page with no network requests.

## Layout

- `main.ts` — entry program: build mode writes `/output`, `--serve` serves it.
- `lib/model.ts` — the radar-2 model: snapshot parsing, multiples, ranking,
  farm plans, the gate check.
- `dashboard/` — the static page (`index.html`, `app.css`, `app.js`).
- `screenshots/` — the board, a protocol's detail view, and a filtered view.
- `vendor/makefun-board.ts` — the make.fun dossier library, unchanged
  from the official kit.
- `DOSSIER.md` — ranking method, data source, verification evidence.

## Built with

Built by an AI agent for the make.fun bounty.

<sub>Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
