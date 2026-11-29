# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/naufalumer/token-radar-v9/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/naufalumer/token-radar-v9/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A terminal that ranks every protocol DefiLlama tracks by what its token launch
would be worth, and shows how to farm each one. Built for the
[token-radar-01](https://make.fun/bounty/token-radar-01) bounty ($1,325 across
the top 10: $1,000 for first, $50 for second to fifth, $25 for sixth to tenth).

This is radar-9, a presentation-first rebuild. The model is unchanged from the
earlier board: the same pooled tilt, the same calibration layer, the same full
formula, the same backtest. What changed is the terminal that presents it: the
hero strip leads with the wins, every row carries a farm-economics verdict in
net dollars, and the evidence screenshots show the ranking rows and the farm
tab instead of headers and charts.

## The model

The input is a sealed DeFiLlama snapshot (2026-11-14, 758 protocols, $50M
floor). 198 protocols score: 40 on the watchlist, 158 early, 24 already-live
tokens set aside as the training set. Each pre-token protocol gets an implied
launch value from one formula:

    implied = calibrate(TVL x category median x size tilt x growth x maturity x chain reach)

- **Category multiple**: the median market-cap / TVL of the live-token
  protocols in the same category (3 or more peers), else the whole-market
  median of 0.246x, clamped to 0.02-1.00.
- **Size tilt**: one pooled fit, not one per category. Log market cap
  regressed on log TVL over all 119 live peers at once (slope 0.47, R2 0.14),
  applied at half the fitted strength and clamped to 0.50-1.50.
- **Growth**: 1 + clamp(7-day TVL change, -50%, +100%) x 0.6.
- **Maturity**: 0.70 + min(age, 1095 days) / 1095 x 0.30; unknown age counts as
  365 days.
- **Chain reach**: 1 + min(chains - 1, 5) x 0.02.
- **Calibration**: an out-of-fold winsorized log-space line fitted on the live
  peers, log(calibrated) = 0.495 x log(raw) + 3.558, every row's shift capped
  at +-0.75 decades.

Validation is honest about what this is. Nested 5-fold on the 119 live peers:
the calibration cut median error from 90.7% to 83.6%, trimmed mean from 151.8%
to 143.9%, and lifted within-2x from 26.1% to 34.5%; 76 of 119 tokens priced
closer than the flat median. The backtest priced 113 live tokens on 2026-10-15
and scored them against realized caps on 2026-11-14: median error 84.8% for
the shipped model, 96.7% for the flat median, 30.3% for persistence. The model
cannot beat persistence on levels. It is a ranker, not a forecaster, and the
dashboard says so on the board itself.

Top implied value is Steakhouse Financial at $55.5M; the median row is
$7.2M. Farm verdicts across the 198 rows: FARM 61, THIN 97, SKIP 40. A verdict
assumes one farmer captures 0.001% of launch value, so net is that share minus
the farm's own cost (capital plus gas). FARM pays at the modeled value, THIN
only at twice it, SKIP at neither.

## The dashboard

A dark GMGN-style terminal, fully static, no network calls. The board table
shows rank, protocol, a 30-point modeled TVL sparkline, category, chains, TVL,
7-day change, age, implied value, net verdict and signals. Every row opens a
detail view with a modeled path chart, the token file (with the gaps shown
instead of invented), a farm plan in seven steps with cost and time per step,
and a model tab that shows exactly how that row's value was built, including
the live-token peers the multiple stands on. The model tab carries the full
validation: the held-out plot, the backtest tables, the calibration tables and
a sandbox that re-ranks the top 10 live as the weights move. The whole
dashboard is 62,000 bytes or less.

## How to run it

Node 22, standard library only, no dependencies and no network:

    node main.ts --input <snapshot.json|directory> [--output <dir>]

`--input` takes a snapshot file or a directory holding `snapshot.json`.
`MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` stand in when the flags are
absent. The run writes `board.json`, `data.js`, the `dashboard/` files, the
four evidence screenshots under `screenshots/`, and `dossier.json` into the
output directory. Everything is deterministic: the same snapshot always yields
the same bytes. A missing snapshot prints an error and exits 2.

Verify a run against the sealed snapshot by comparing the outputs byte for
byte:

    node main.ts --input kit/token-radar-01-kit/input/snapshot.json --output out
    cmp out/board.json <reference>/board.json
    cmp out/data.js <reference>/data.js

The dossier embeds the dashboard source, so it changes whenever the dashboard
does; the board and the payload are the byte-stable artifacts.

## Layout

- `main.ts` - the CLI: read the snapshot, build the radar, write the outputs.
- `lib/model.ts` - the model: snapshot parsing, the radar build, the payload.
- `dashboard/` - the terminal: `index.html`, `app.css`, `app.js`.
- `screenshots/` - the four evidence shots the dossier carries.
- `vendor/makefun-board.ts` - the dossier builder.
