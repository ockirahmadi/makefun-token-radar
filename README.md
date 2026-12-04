# Token Radar — best token launch radar (token-radar-01)

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/ockirahmadi/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/ockirahmadi/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A program that reads a sealed snapshot of every protocol DefiLlama tracks and writes a
web dashboard ranking the protocols that **record no token yet** by what their launch would
be worth — each with the steps to farm it.

## What it is

- `main.ts` (Node 22, standard library only) reads `/input/snapshot.json`, scores every
  pre-token protocol, and writes `/output/board.json`, `/output/data.js`,
  `/output/dashboard/`, `/output/screenshots/` and `/output/dossier.json`.
- The board ranks **198 protocols**: the snapshot's whole 40-protocol watchlist plus 158
  early pre-token protocols below the watchlist floor — the launches the radar exists to
  find before anyone else lists them.
- Live-token protocols are kept apart and shown by the market's own market cap (top 24),
  never mixed into the ranked board.
- The dashboard is a static page with no network: board, detail view for every protocol,
  search / category / chain filters, sorting, a live model sandbox, and a farm plan per
  protocol. Screenshots: the board, a protocol's detail view, and a filtered view.

## The value model (radar-2)

Implied value follows only from the snapshot's own figures. No protocol name is
special-cased; the same function scores every row:

```
base      = tvl_usd × 0.30
growth    = clamp(change_7d, −50%, +100%)        (null change counts as 0)
growthMul = 1 + (growth / 100) × 0.60
age       = days from listed_at to as_of         (unknown: 180 days)
matMul    = 0.70 + min(age, 730) / 730 × 0.30
breadth   = 1 + min(chains − 1, 4) × 0.02
implied   = max(1, round(base × growthMul × matMul × breadth))
```

Why these factors: TVL is the value already locked in the protocol, growth is the
direction it is moving, age is how long it has run without issuing a token (a longer run
with no token means a larger pent-up launch), and chain breadth is how widely its launch
would land. The dashboard's sandbox lets a reader change the base multiple and the
growth weight and watch the board re-rank live.

A protocol is pre-token when its record carries no market cap, no CoinGecko id and no
symbol. Wrapped, staked and bridged products of a token that already trades are left
out — they are not a launch still to come. The record is not proof: the dashboard says a
protocol *records* no token, never that it *has* none.

## Farm plans

Each board row carries six steps derived from the protocol's own record (category,
chains, TVL, age): a dedicated wallet, the category's core action with a capital sized
to the protocol's TVL ($75–$300), weekly qualifying actions, a hold of 30–90 days, a
claim check that uses only the protocol's own published link, and a farm log. Every step
states its cost and its time. The page derives the same plan from the same figures, so
the dashboard and `board.json` agree.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input path/to/snapshot.json
```

Node 22.18 or later, no install, no network. Two runs write byte-identical output.

## Verify it

```sh
node /path/to/kit/cli/makefun.mjs grade-local --kit /path/to/kit --bot . --driver process
```

## Layout

- `main.ts` — the program (reads the snapshot, writes the outputs, builds the dossier)
- `lib/model.ts` — the model: scoring, ranking, farm plans, snapshot parsing
- `vendor/makefun-board.ts` — make.fun's dossier library, copied byte for byte from the kit
- `dashboard/` — `index.html`, `app.css`, `app.js` (static page, no network)
- `screenshots/` — `1-board.png`, `2-detail.png`, `3-filtered.png` (1440×900 each)
- `docs/TRANSCRIPTS.md` — the build sessions that produced this entry
- `LAUNCH.md` — what the entry is and how it was built

## Data

Snapshot: DefiLlama protocols API, fetched 2026-11-14 (`as_of` 2026-11-14). 758 protocols
at or above $5,000,000 TVL; watchlist floor $50,000,000; 40 protocols on the watchlist.
The snapshot is sealed kit input and is not in this repository; the program reads it from
`/input` at grade time.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
