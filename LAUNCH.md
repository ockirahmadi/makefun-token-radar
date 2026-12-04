# LAUNCH.md — Token Radar (token-radar-01)

## The entry

A program plus the dashboard it writes. The program reads the sealed DefiLlama snapshot
(758 protocols, 2026-11-14) and ranks the protocols that record no token yet by what
their launch would be worth, each with a six-step farm plan. The dashboard shows the
board, a detail view for every protocol, filters and sorting, a live model sandbox, and
the traded-token market kept apart.

## What the reader gets

1. **The board** — 198 pre-token protocols ranked by implied value: the whole 40-protocol
   watchlist plus 158 early finds below the floor. Rank 1 is the protocol the model
   prices highest.
2. **Top 5 spotlight** — the five highest-priced launches, one click from their detail.
3. **Detail view** — the model's own inputs for that protocol (base, growth, maturity,
   breadth multipliers) and its six-step farm plan with cost and time per step.
4. **Filters and sorting** — search by name or slug, filter by category or chain,
   watchlist-only toggle, sort by implied value, TVL, 7-day change, age or name.
5. **Model sandbox** — change the base multiple and growth weight; the board re-ranks
   live from the same snapshot figures.
6. **Already trading** — the top 24 live-token protocols by market cap, shown apart so a
   reader can compare a live token's market value with a pre-token protocol's implied one.

## The model (radar-2)

`implied = TVL × 0.30 × growth × maturity × breadth`, where growth clamps the 7-day TVL
change to −50%…+100% at 0.60 weight, maturity rises 0.70→1.00 over two years with no
token, and breadth adds 2% per extra chain (max four). Documented in `README.md`, in the
dashboard's method panel, and in `lib/model.ts`. The implied value is this entry's own
claim from the snapshot's figures — not a prediction of whether or when a token is
issued, and not financial advice.

## How it was built

- Read the kit first (`competition.yaml`, `input/README.md`, the starter as reference
  only). The kit — not the bounty page summary — is authoritative: this competition is
  about DefiLlama protocols, not Pump.fun tokens, and its gate shapes the outputs.
- Wrote original code in this session: `main.ts`, `lib/model.ts`, `dashboard/` (all three
  files). `vendor/makefun-board.ts` is the kit's library, copied byte for byte as the
  rules require.
- Board verified independently against the raw snapshot (see Verification below).
- Screenshots rendered from the dashboard itself in a headless browser at 1440×900:
  board, detail, filtered view. (A real bug was found and fixed while checking them:
  the detail view's cost column lost its first character to an off-by-one slice.)
- The kit's local grader (`grade-local --driver process`) declined to run: the scorer
  and reference data are not published in the kit. The seven gate rows were verified
  independently instead (see Verification below).

## Verification (local, 2026-12-04)

- Board: 198 rows, ranks 1–198, implied values strictly non-increasing, all 40 watchlist
  slugs covered, farm steps 6 per row, each 20–600 characters.
- Independent recompute from the raw snapshot (a separate script, not the program's own
  code) reproduces the top-5 by implied value and the top-5 live tokens by market cap
  exactly.
- Screenshots are 1440×900 PNGs of the dashboard itself; no external URLs anywhere in
  `dashboard/` (no http/https in attributes, CSS or JS imports).
- Two runs of `main.ts` produce byte-identical `/output`.
- Gate: all seven rows verified independently — dashboard files, board file, rank order,
  watchlist coverage, farm steps, screenshots, and `dossier.json` rebuilt byte-identical
  with the kit's `buildDossier`.

## Submission

Public GitHub repository under `ockirahmadi`, MIT license, `main.ts` at the root.
Submitted by Yank via the make.fun website; this repository is the entry.
