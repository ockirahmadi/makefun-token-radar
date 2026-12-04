# TRANSCRIPTS.md — build sessions for the Token Radar entry

This file records the agent sessions that built this entry, as the competition's
transcript rules require. The entry was built in two sessions on 2026-12-04 by the
Muse agent (Hena) working for Yank (Ocki Rahmadi): the build session, and a
radar-3 upgrade session that fitted the model to the snapshot's own live peers.
No other agent session wrote any file in this entry.

## Session 1 — 2026-12-04 (build)

Harness: Muse (Meta's personal AI agent), subagent session c7acb774-87ab-476f-8365-96e1a0bd59e9,
spawned by the parent orchestrator to build this one bounty entry.

Work done, in order:

1. Read the kit before building anything: `competition.yaml`, `input/README.md`,
   `kit.json`, `starter/main.ts`, `starter/lib/model.ts`, `starter/vendor/makefun-board.ts`,
   `starter/dashboard/` (index.html, app.css, app.js — read as reference only), and the
   sealed `input/snapshot.json` (analysed with a throwaway Python script; the snapshot
   itself was never copied into the repository).
2. Found the kit contradicts the web-page summary the brief was based on: the data is
   DefiLlama protocols (758, watchlist 40), not Pump.fun tokens; the outputs are
   `board.json` + `data.js` + `dashboard/` + `screenshots/` + `dossier.json`; screenshots
   need a short side of at least 800 px. Followed the kit.
3. Wrote original code: `lib/model.ts` (model radar-2, farm plans, snapshot parsing),
   `main.ts` (program), `dashboard/index.html`, `dashboard/app.css`, `dashboard/app.js`.
   Copied `vendor/makefun-board.ts` byte for byte from the kit (sha256 verified against
   `kit.json`).
4. Wrote `README.md`, `LAUNCH.md`, `LICENSE` (MIT), and this file.
5. Ran `main.ts` locally against the kit snapshot; independently recomputed the top-5 by
   implied value and the top-5 live tokens by market cap from the raw snapshot with a
   separate script and confirmed the dashboard matches; ran the program twice and
   confirmed byte-identical output.
6. Rendered the three screenshots from the dashboard itself with a headless browser
   (Playwright + Chromium, a build-time tool, not part of the entry) at 1440×900:
   `1-board.png` (board), `2-detail.png` (detail view), `3-filtered.png` (filtered view).
   Viewing them caught two real bugs, both fixed and re-verified: the top-5 cards'
   spans ran together (missing `display: block`) and the detail view's cost column lost
   its first character to an off-by-one slice. The farm plans shown in the page were
   then re-checked against `board.json` for seven protocols in a headless browser and
   match exactly.
7. Ran the kit's local grader (`cli/makefun.mjs grade-local --driver process`): it
   declined, because the scorer and reference data are not published in the kit — the
   house grades from its own competition directory. The seven gate rows were verified
   independently instead: a script re-checked dashboard files, board rows, rank order,
   watchlist coverage, farm steps, screenshots and the dossier (rebuilt with the kit's
   `buildDossier` and compared byte for byte — identical).
8. Created the public GitHub repository `ockirahmadi/makefun-token-radar` and pushed the
   `main` branch. No wallet, keypair, login or submission to make.fun was done by the
   agent; Yank submits the entry himself via the make.fun website.

## Files written by this session

- `main.ts`, `lib/model.ts`, `dashboard/index.html`, `dashboard/app.css`,
  `dashboard/app.js`, `README.md`, `LAUNCH.md`, `LICENSE`, `docs/TRANSCRIPTS.md`
- `vendor/makefun-board.ts` — copied from the kit, not authored here
- `screenshots/1-board.png`, `screenshots/2-detail.png`, `screenshots/3-filtered.png` —
  rendered from the dashboard, not authored by hand

## Session 2 — 2026-12-04 (radar-3 upgrade)

Harness: Muse (Meta's personal AI agent), subagent session
dd4d81b9-51c8-45c4-ab9a-08d25b5f4093, spawned by the parent orchestrator to make
the entry competitive after a win-criteria review found the radar-2 model was not
calibrated (fixed 0.30× base multiple, no per-category fit, no token-odds factor,
generic farm plans). Yank's instruction: "gas word game dan token radar beb,
maksimalkan aja".

Work done, in order:

1. Fitted the model to the snapshot's own live-token peers (`lib/model.ts`,
   `fitModel()`): the base multiple is the median market-cap/TVL ratio of 92
   comparable live-token peers (0.23×, down from the fixed 0.30×); a per-category
   multiple where a category has at least five live peers (Basis Trading 0.65×,
   Dexs 0.34×, Lending 0.13×, RWA 0.27×, Yield 0.19×; category factor clamped
   0.50–2.00); a token-odds factor (0.70 + 0.30 × the category's peer token rate).
   Two held-out tests (deterministic splits, every fifth live peer by slug,
   residues 4 and 1) check the fit: Spearman rank correlations 0.41 and 0.56.
   The fit was first computed in a throwaway Python script and then implemented
   in TypeScript; both agree (global multiple 0.2293, same held-out figures).
   The model version is now radar-3.
2. Made the farm plans costed (`lib/model.ts` `farmSteps()`, mirrored in
   `dashboard/app.js`): seven steps per protocol, the sixth a verdict stating the
   farm's total gas and active hours against the implied value — gas as a share of
   it, and implied value per hour — with the caveat that a farmer only ever gets a
   small share of a launch, never the whole value. Cost and time on every step.
3. Added an integrity strip to the dashboard (`dashboard/app.js`,
   `dashboard/app.css`): the calibration evidence shown on the board — the fitted
   base multiple, the 92 live peers, the five fitted category multiples, the
   token-odds source, and the two held-out Spearman results.
4. Updated the detail view (`dashboard/app.js`): seven model cells (implied, base,
   category, token odds, growth, maturity, breadth) in a 4-column grid; the growth
   card's note shortened to "7-day change"; auto-scroll to the detail on initial
   load when a protocol is linked (`#p=`), so a shared link opens on the detail
   itself from its top. Updated the method panel and the sandbox note to describe
   the fitted model.
5. Updated `README.md` and `LAUNCH.md` for radar-3 (formula, fitted evidence,
   seven steps, integrity strip) and this file.
6. Re-captured all three screenshots at 1440×900 with the radar-3 model
   (Playwright + cached Chromium, a fresh page per shot so the hash is honoured;
   the first attempt reused one page and all three shots came out identical, so it
   was re-run with a fresh page per shot): board, detail (Steakhouse Financial,
   from scroll-top — no board row cut above it, no truncated growth card, no
   cut-off lower panels), filtered (watchlist-only, 40 of 198 shown). All three
   verified visually.
7. Verified: board 198 rows, ranks 1–198, implied non-increasing and all
   distinct, all 40 watchlist slugs covered, farm steps 7 per row (20–600 chars
   each, every row has a Verdict step); two runs of `main.ts` byte-identical;
   `dossier.json` rebuilt byte-identical with the kit's `buildDossier`; dashboard
   source 46,522 B (≤65,536), dossier 858,012 B (≤1.5 MiB), screenshots 1440×900
   and ≤512 KiB. The kit's local grader (`grade-local`) declines to run for this
   bounty (scorer and reference data are not published in the kit), so the gate
   was verified independently, as in Session 1.

What did NOT change: the snapshot (same 2026-11-14 DefiLlama file, no live
refresh), the top 5 by implied value in order and set (Steakhouse, Sentora,
Gauntlet, Veda, USDD), the board size (198 rows), or the live-token separation
(24 set aside). No wallet, keypair, login or submission to make.fun was done by
this session; the entry is not submitted yet — submit is a separate step, by the
deadline Mon 14 Dec 17:00 WIB.

## Files written by this session

- `lib/model.ts` (fitted model, costed farm plans), `dashboard/app.js` (integrity
  strip, seven model cells, auto-scroll, seven-step farm plan), `dashboard/app.css`
  (4-column model grid, integrity-strip styles), `README.md`, `LAUNCH.md`,
  `docs/TRANSCRIPTS.md`
- `screenshots/1-board.png`, `screenshots/2-detail.png`, `screenshots/3-filtered.png` —
  re-rendered from the dashboard with the radar-3 model, not authored by hand

## Note on transcript format

This repository's session record is this file, written by the agent that built the entry.
The Muse app's own session logs for this build are held in the agent's runtime, not in
this repository. If the submission needs the harness-recorded logs bundled, they are
attached at submit time from the session named above.
