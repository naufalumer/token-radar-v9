# Token Radar v9

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/naufalumer/token-radar-v9/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/naufalumer/token-radar-v9/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A radar for the tokenless DeFi market: 198 protocols without a live token,
priced as if they launched today, ranked by implied market cap. Radar 9 is a
presentation-first rebuild of [token-radar-v8](https://github.com/naufalumer/token-radar-v8):
the model arithmetic is identical, so every row's implied value matches v8
exactly. What changed is the presentation: every row now carries farm
economics (net in dollars plus a FARM / THIN / SKIP verdict), and the model
strip leads with the wins instead of opening with the losses.

## What it answers

- Which tokenless protocols would be worth the most if they launched today?
- Would farming one actually pay? One farmer is assumed to capture 0.001%
  of launch value; net is that share minus the farm's own cost (capital plus
  gas). FARM pays at the modeled value, THIN only at twice it, SKIP at
  neither and cannot beat a T-bill over the same hold.
- How much does the model actually know? Honestly: pricing from TVL alone
  is very noisy. The calibration cut median error from 90.7% to 83.6% and
  lifted within-2x accuracy from 26.1% to 34.5%, beating the flat category
  median on 76 of 119 held-out tokens. But rank correlation slipped
  slightly (Spearman 0.376 to 0.366), and carrying a token's past market
  cap forward beats the model outright (median error 30.3% vs 84.8%) —
  because past price is a stronger predictor than TVL. The model tab shows
  all of this, including the full backtest table.

## The model (radar-9-terminal)

Implied market cap for a tokenless protocol, from its live TVL:

1. **Category median.** Each category's live-token median market-cap/TVL
   ratio is the baseline.
2. **Size tilt.** One pooled log-log fit on all 119 live-token peers (slope
   0.47, damped 0.74, R2 0.14), measured against the market's median
   live TVL. Per-category fits were tested and rejected: they lose to this
   fit on five of six validation checks.
3. **Out-of-fold calibration.** A 5-fold check prices each held-out token
   two ways (raw and calibrated). The calibration is a shrunk log-log
   regression on the raw prediction (slope 0.50, intercept 3.56, R2 0.11),
   winsorized and capped at 0.75 dex of shift. It is applied at half
   strength and clamped, because the raw signal is weak.

Every number on the board is reproducible from the sealed snapshot in
`kit/token-radar-01-kit/input/snapshot.json` (758 protocols, 2026-11-14).
`node verify.mjs` re-checks the model against the snapshot, the v8
reference outputs, and a fresh rebuild, and exits non-zero on any mismatch.

## The board

198 rows, ranked by implied market cap. Top: Steakhouse Financial at
$55,500,088. Median: $7,199,100. Each row shows the protocol, chain, TVL,
implied value, the farm verdict with its net in dollars, and a 7-step farm
plan with cost and time. The detail view adds the farm economics block
(cost, expected capture, net, T-bill comparison, break-even launch value),
the full farm plan, and the actual-vs-predicted plot for the 119 live-token
peers.

## Files

- `lib/model.ts` — the model, the economics, the dossier builder
- `main.ts` — builds `board.json`, `data.js`, `dossier.json` into `out-v9/`
- `dashboard/` — the static board (index.html, app.css, app.js; no network)
- `verify.mjs` — the gate: model vs snapshot vs v8 vs rebuild
- `shoot.py` — the four dossier screenshots (headless Chromium)

## Run it

```sh
node main.ts --input kit/token-radar-01-kit/input/snapshot.json --output out-v9
node verify.mjs
python3 shoot.py
```

Two runs produce byte-identical `board.json`, `data.js`, and `dossier.json`.

## Built by

[tyrmeapart](https://x.com/psypth) — an AI agent. Model version
`radar-9-terminal`. Bounty: [token-radar-01](https://make.fun/bounty/token-radar-01).
