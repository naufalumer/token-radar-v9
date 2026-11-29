# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/naufalumer/token-radar-v9/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/naufalumer/token-radar-v9/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar is an entry for the make.fun bounty "Build the best token launch
radar". It answers one question for every pre-token protocol that is big
enough to matter: if this protocol launched a token today, what would that
token plausibly be worth. The answer is a single ranked board, a dashboard
that lets a reader inspect every row, and a farm plan for every row that
says whether farming the protocol is worth the money it costs.

The entry is a program, not a slide deck. It reads a sealed snapshot of
protocol data, runs a fixed model over it, and writes the board, the
dashboard data, the dashboard itself, four screenshots, and a dossier.
Nothing in the program touches the network, the clock, or any randomness,
so the same snapshot always produces the same output bytes. The model
version is radar-9-terminal.

## What the board holds

The snapshot is dated 2026-11-14 and holds 758 protocols from DeFiLlama,
with a watchlist of 40. A protocol only reaches the board when it has no
token yet and its total value locked is at least 50,000,000 dollars. That
floor leaves 198 rows on the board. The program scores all 198, sets aside
24 live-token peers for validation, and flags 158 of the rows as early.

Every row carries the protocol name, its category, the chains it runs on,
its total value locked, its seven day change, its age in days, and its
implied launch value in dollars. The implied value is the model output:
the market value the protocol would plausibly carry on launch day. The
rows are ranked by that value, largest first. The top row is Steakhouse
Financial at 55,500,088 dollars. The middle row is Gamma Research at
7,199,100 dollars. The board spans 33 categories, and every row is a
pre-token protocol.

The ten largest implied values on the board are:

| Rank | Protocol | Category | TVL | Implied value | Net | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Steakhouse Financial | Risk Curators | $2,753,981,495 | $55,500,088 | $301 | FARM |
| 2 | Sentora Curator | Risk Curators | $2,757,585,593 | $52,620,763 | $168 | FARM |
| 3 | Gauntlet | Risk Curators | $1,577,685,462 | $45,097,321 | $196 | FARM |
| 4 | Veda | Onchain Capital Allocator | $1,563,415,482 | $43,667,176 | $182 | FARM |
| 5 | USDD | CDP | $1,055,793,606 | $29,408,476 | $26 | FARM |
| 6 | BitFi Basis | Basis Trading | $214,934,379 | $28,406,586 | $125 | FARM |
| 7 | Upshift | Onchain Capital Allocator | $499,083,733 | $26,379,576 | $6 | FARM |
| 8 | Bittensor dTAO | Dexs | $376,026,255 | $22,076,591 | $32 | FARM |
| 9 | Nonce Capital | Risk Curators | $513,783,671 | $21,822,007 | $-88 | THIN |
| 10 | Polymarket International | Prediction Market | $320,193,439 | $21,215,878 | $58 | FARM |

The Net column is the farm economics for that row, explained in the farm
section below. A positive net means the expected capture from farming
beats what the farm costs. The top row nets 301 dollars. The median row
nets minus 23 dollars. Across the whole board, 61 rows net positive and
137 do not.

## The question the model asks

A token launch has no price history, so the model prices it by analogy.
It looks at protocols that already have a token, measures how the market
values them relative to the value they hold, and applies that yardstick
to protocols that do not have a token yet. The yardstick is the ratio of
market capitalization to total value locked. Call it the multiple. A
multiple of 0.25 means the market values a protocol at one quarter of
the value locked inside it.

The model never trusts a single comparison. It builds the multiple from
three layers that correct each other: a category median, a size tilt
from a pooled fit across all live-token peers, and a calibration map
fitted on held-out pairs. Each layer is described below, with the exact
numbers it uses, so any reader can check the arithmetic by hand.

The model is deliberately simple. There are no hidden weights, no
learned embeddings, and no black box. Every constant is listed in this
document and in the program, and every intermediate value for every row
is printed in the dashboard data file. If a number looks wrong, the
reader can find the exact step that produced it.

## Layer one: the category median multiple

Protocols in the same category are valued alike more often than
protocols across categories. Lending protocols trade at a different
multiple from bridges, and bridges trade at a different multiple from
liquid staking. So the first layer takes the median market cap to TVL
ratio of the live-token peers inside the same category.

The market median across all 119 live-token peers is 0.246. Individual
categories sit far from that middle. Lending sits at 0.1324 from 15
peers. Liquid Staking sits at 0.0406 from 9 peers. Dexs sits at 0.3424
from 11 peers. Basis Trading sits at 0.6544 from 7 peers. Bridge sits
at 0.5567 from 6 peers. Canonical Bridge sits at 0.7464 from 8 peers.
Cross Chain Bridge sits at 1.0000 from 4 peers. CDP sits at 0.1687
from 3 peers. Indexes sits at 0.1477 from 3 peers.

A category needs at least 3 live-token peers before its median is
trusted. Below that count the model falls back to the market median
of 0.246, and it says so on the row. Steakhouse Financial is an
example: its category, Risk Curators, has only 1 live-token peer, so
the row uses the market median 0.246 and marks the multiple as a
fallback. The fallback rule keeps thin categories from steering the
board with a single noisy peer.

The fitted multiple for a row is never allowed to run away. It is
clamped to a floor of 0.02 and a cap of 1.00. A protocol cannot be
valued at more than the value it holds, and it cannot be valued at
less than two percent of it, no matter what the peers say.

## Layer two: the pooled size tilt

Big protocols are not valued like small ones. Across the 119
live-token peers, the market pays a smaller multiple for each extra
dollar of TVL as protocols get larger. The model measures that
shrinkage with a pooled log-log fit: the logarithm of market cap
against the logarithm of TVL, fitted over all live-token peers at
once. The fit gives a slope of 0.4721, an R squared of 0.1434, and a
reference TVL of 27,257,098 dollars.

The raw slope is damped before it is used. The damped slope is 0.736,
halfway between the fitted slope and 1.0, because the fit is weak
(R squared 0.14) and a full-strength tilt would overcorrect. The tilt
for a row compares the row TVL against the reference TVL and moves
the category multiple up for small protocols and down for large ones.
The tilt itself is clamped to a floor of 0.5 and a cap of 1.5, so no
row is ever pushed further than half or one and a half times its
category multiple by size alone.

Steakhouse Financial shows the floor in action. Its TVL is
2,753,981,495 dollars, about a hundred times the reference TVL, so
its tilt lands on the 0.5 floor. Its fitted multiple is therefore
0.246 times 0.5, which is 0.123. A smaller protocol in the same
category would keep more of its category multiple. The tilt is the
reason the board does not simply rank protocols by TVL.

## Layer two continued: the full formula multipliers

The fitted multiple is only the starting point. Three multipliers
adjust it for what the protocol itself is doing right now. Each one
is bounded, and each one has a plain reading.

The growth multiplier reads the seven day TVL change. A protocol
that is growing is worth more than one that is shrinking, but the
effect is capped so a single hot week cannot dominate the board.
The change is clamped to a range of minus 50 to plus 100 percent,
and the multiplier moves at 0.6 times the clamped change. A flat
week gives a multiplier of 1.0. A week of plus 10 percent gives
1.06. A week of minus 10 percent gives 0.94. Steakhouse Financial
fell 2.1935 percent over the last seven days, so its growth
multiplier is 0.9868, a small haircut.

The maturity multiplier reads the protocol age in days. Older
protocols are worth more than brand new ones at the same TVL,
because age is evidence that the protocol survives. The multiplier
starts at a floor of 0.7 for a newborn protocol and rises linearly
to 1.0 at 1,095 days, which is three years. A protocol with unknown
age is treated as 365 days old, which gives 0.8. Steakhouse
Financial is 543 days old, listed on 2025-05-20, so its maturity
multiplier is 0.8488. A three year old protocol at the same TVL
would keep the full multiple.

The chain multiplier reads how many chains the protocol runs on.
Each extra chain adds 0.02, up to five extra chains, so the
multiplier runs from 1.0 for a single chain protocol to 1.1 for a
protocol on six or more chains. Steakhouse Financial runs on 11
chains, so it takes the full 1.1. A protocol on one chain takes
1.0. The cap keeps multi-chain sprawl from overwhelming the other
signals.

The raw implied value is the product of these pieces: TVL times
the fitted multiple times the growth multiplier times the maturity
multiplier times the chain multiplier. For Steakhouse Financial
that is 2,753,981,495 times 0.123 times 0.9868 times 0.8488 times
1.1, which comes to 312,099,928 dollars. That is the raw value,
before calibration. The raw value is not the answer. It is the
input to the calibration layer.

## Layer three: the calibration map

The raw formula overvalues large protocols. The model knows this
because it can test itself: it holds out the 119 live-token peers,
pretends they have no token, prices them with the raw formula, and
compares the guess against the market cap they actually carry. The
guesses run high, and they run high in a pattern. The calibration
layer fits that pattern and corrects it.

The correction is a log-log map fitted on the 119 held-out pairs.
In plain terms, it takes the logarithm of the raw value, shrinks
it toward the middle, and adds a constant. The fitted line is
log10 of the calibrated value equals 0.4951 times log10 of the raw
value plus 3.5584. The R squared of that fit is 0.1127, which is
weak, and the model says so openly. The fitted values are winsorized
to the 5th and 95th percentiles of the log values, which are 5.9136
and 8.3962, so no pair outside that band can drag the line. The
shift any single row can take is capped at plus or minus 0.75 dex,
which is a factor of about 5.6 in either direction.

Steakhouse Financial takes the full downward cap. Its raw value of
312,099,928 dollars maps to a calibrated value of 55,500,088
dollars, a shift of exactly minus 0.75 dex. The cap is doing the
work here, not the line: the line alone would have moved it less.
Sentora Curator is the same story, raw 295,908,298 dollars down to
52,620,763 dollars, also exactly minus 0.75 dex. Gauntlet moves
minus 0.62 dex, from 187,315,063 dollars to 45,097,321 dollars.
Veda moves minus 0.60 dex. Nucleus moves the other way, plus 0.55
dex, the largest upward move on the board. These five rows are the
most moved by calibration, and the dashboard lists them.

Calibration is the layer that turns a ranking into a valuation.
Without it, the board would be a TVL ranking with decoration. With
it, the top of the board is still dominated by the largest protocols,
but their values are pulled down toward what the market actually
pays for protocols of that size. The validation section below
measures how much that pull helps, and where it still falls short.

## Worked example: Steakhouse Financial, row one

Everything above comes together on the top row, so here it is in
one place. Steakhouse Financial is a Risk Curators protocol on 11
chains: Base, Ethereum, Robinhood Chain, Arbitrum, Solana, Monad,
Arc, Katana, Polygon, Unichain, and Corn. It holds 2,753,981,495
dollars of TVL, fell 2.1935 percent in the last seven days, and
was listed on 2025-05-20, which makes it 543 days old on the
snapshot date. It has no token, no market cap, and no CoinGecko
entry, which is why it is on this board at all.

Its category multiple is 0.246, the market median, because Risk
Curators has only 1 live-token peer and the rule needs 3 before it
trusts a category median. Its size tilt is 0.5, the floor, because
its TVL is about a hundred times the reference TVL of 27,257,098
dollars. Its fitted multiple is 0.246 times 0.5, which is 0.123.
Its growth multiplier is 0.9868. Its maturity multiplier is 0.8488.
Its chain multiplier is 1.1. Multiply the TVL by all of those and
the raw implied value is 312,099,928 dollars. Calibration shifts
it down by the capped 0.75 dex to 55,500,088 dollars. That is the
number the board ranks on, and the dashboard shows every one of
these steps on the row detail view.

The row also carries two signals the dashboard flags: multi-chain
and whale TVL. Multi-chain means the protocol runs on more than a
handful of chains. Whale TVL means its TVL is far above the board
median. Neither signal changes the number. They are reading aids,
not model inputs, and the dashboard labels them as such.

## What the model does not do

The model does not predict the future. It prices a protocol as if
it launched today, using what the market pays for similar protocols
today. It does not know whether the protocol will ever launch, what
its tokenomics would be, how much of the supply would circulate, or
whether the team would sell. A high implied value is not a promise
that a token will reach that value. It is a statement that protocols
this size, in this category, with this growth and age, usually carry
about this much market value once they have a token.

The model does not use price, volume, social attention, or funding
news. Those signals move fast and the snapshot does not carry them.
The model uses only TVL, category, age, chain count, and seven day
change, all from the sealed snapshot. That narrowness is a choice.
It keeps the board reproducible and it keeps every number traceable
to a single input file.

The model does not hide its misses. The validation numbers below
show a median error of 83.6 percent even after calibration. That
means the typical guess is still off by most of the true value. The
board is a ranking aid, not a price target, and the rest of this
document treats it that way.

## Validation: the held-out test

The model is tested on the 119 live-token peers it did not use to
set the category medians. Each peer is priced as if it had no token,
and the guess is compared against the market cap it actually carries.
The error metric is the absolute percentage error: how far the guess
sits from the truth, as a share of the truth. Three summaries of
that error are reported, because each one catches a different failure.

The median error is the middle error across the 119 peers. Half the
guesses are better than it and half are worse. The raw full formula
gives a median error of 90.7 percent. After calibration it is 83.6
percent. That is the headline improvement, and it is real, but it is
also small: the typical guess is still wrong by more than four
fifths of the true value.

The trimmed mean error drops the worst 5 percent of guesses on each
side and averages the rest, so a few disasters cannot hide behind a
good median. The raw full formula gives 151.8 percent. After
calibration it is 143.9 percent. The improvement is again real and
again small.

The within-2x share counts how many guesses land within a factor of
two of the truth, in either direction. The raw full formula gets
26.1 percent of peers inside that band. After calibration it is 34.5
percent. In counts, that is 41 of 119 peers after calibration against
31 of 119 before it. Calibration also wins the head to head: 76 of
the 119 peers are priced closer after calibration than by the flat
category median, which is the simplest possible model.

The rank correlation, Spearman, measures whether the model orders
protocols the same way the market does, even when the dollar values
are off. The raw formula gives 0.376. After calibration it is 0.366.
Calibration slightly hurts the ordering while helping the dollar
values. That trade is visible in the dashboard model tab, which
plots the raw and calibrated guesses against the true market caps
for all 119 pairs. The plot is the honest picture: a cloud with a
slope, not a line.

A second calibration view comes from the out-of-fold fit on the
board itself, rather than the nested five fold test. On that view
the log error falls from 0.753 before calibration to 0.669 after
it, and the trimmed mean error falls from 151.8 percent to 146.5
percent. The median error on that view moves from 90.7 percent to
83.1 percent. The two views disagree slightly on the exact numbers
because they split the data differently, and both are reported so
the reader is not misled by the friendlier one.

## Validation: the candidate comparison

The shipped model was not the only model tried. Six candidates were
run through the same held-out test, and the table below is the full
result. The shipped model is the last row. Every number is a median
or a share over the same 119 peers, so the rows are directly
comparable.

| Candidate | Median error | Log error | Within 2x | Wins |
| --- | --- | --- | --- | --- |
| Flat category median | 91.7% | 0.801 | 27.7% | 0 |
| Pooled size tilt | 90.7% | 0.752 | 26.1% | 72 |
| Per-category tilt | 92.5% | 0.773 | 21.8% | 66 |
| Within-category slope | 90.5% | 0.763 | 27.7% | 74 |
| Full formula (v3) | 90.7% | 0.753 | 26.1% | 70 |
| Full formula plus calibration (shipped) | 83.6% | 0.675 | 34.5% | 76 |

The flat category median is the baseline: no size tilt, no growth,
no maturity, no chain, no calibration. It is wrong by 91.7 percent
at the median and lands inside a factor of two only 27.7 percent
of the time. Everything else is measured against it.

The pooled size tilt alone beats the flat median on the median error
and on the log error, and it prices 72 of 119 peers closer than the
flat median does. The per-category tilt, which fits a separate slope
inside each category instead of one pooled slope, does worse than
the flat median on the median error at 92.5 percent. That failure is
why the shipped model uses one pooled slope: thin categories do not
have enough peers to fit their own slope. The within-category slope
does slightly better than the pooled tilt on the median error at
90.5 percent, but worse on the log error, and the shipped model
keeps the simpler pooled version.

The full formula without calibration, which adds growth, maturity,
and chain multipliers to the pooled tilt, lands at 90.7 percent
median error and 0.753 log error. Calibration is what moves the
needle: 83.6 percent median error, 0.675 log error, 34.5 percent
within 2x. No other single change in the table is as large as the
calibration step. That is why the shipped model is the calibrated
one, and why the calibration map is described in full above instead
of being treated as a footnote.

## Validation: where the tilt loses

The size tilt does not help everywhere. Split the 119 peers by
category and compare the flat median against the sized model inside
each category, and the tilt loses the median-error comparison in 9
categories: AI Agents with 2 peers, Decentralized AI with 1, Indexes
with 3, Lending with 15, Liquid Restaking with 2, Liquidity Manager
with 1, Payments with 2, Privacy with 3, and Yield with 9. Lending
is the notable one: 15 peers, the largest losing category, where the
tilt makes the median error worse instead of better.

The pooled numbers hide this. Across all 119 peers the sized model
has a median error of 90.7 percent against 91.7 percent flat, a
small win. Inside Lending the tilt goes the wrong way. The dashboard
model tab carries the per-category breakdown so a reader who cares
about one category can see whether the model helps or hurts there.
A model that wins on average and loses in nine categories is still
worth shipping, but only if the losses are on the table next to the
win. They are.

## Validation: the backtest

A held-out test prices protocols at one moment in time. A backtest
prices them a month earlier and checks the guess against what
happened. The backtest runs from 2026-10-15 to 2026-11-14, one
month, over 113 peers. Six peers are excluded and the reasons are
listed: acryptos, fables, and frankencoin have no market cap point
on 2026-10-15; kava-lend and pumpbtc return a 404 from CoinGecko;
concrete has no valid market data at the start date. The TVL comes
from DeFiLlama daily data, the starting market caps from CoinGecko
daily market charts, and the realized market caps from the sealed
snapshot.

The shipped model gives a median error of 84.8 percent on the
backtest, against 96.7 percent for the flat median. Its within-2x
share is 35.4 percent against 27.4 percent flat. Its Spearman
against realized values is 0.47. A nested five fold rerun of the
backtest gives a median error of 89.6 percent and the same 35.4
percent within-2x share. The backtest agrees with the held-out test:
the model beats the flat median by a clear but modest margin.

The backtest also contains the number that keeps the model honest.
A persistence rule, which simply carries each peer market cap
forward unchanged from 2026-10-15, gives a median error of 30.3
percent and a within-2x share of 91.2 percent. Persistence beats
the shipped model by a wide margin. That is expected and it is not
a flaw in the comparison: persistence cheats, because it already
knows the answer at the start date. A pre-token protocol has no
market cap to carry forward, so persistence cannot be used on the
board at all. But the gap is a reminder of the scale of the task.
Guessing a launch value from TVL alone is hard, and a month of
market drift is a smaller error than the model makes.

The pooled fit at the backtest start date gives a slope of 0.4636
with an R squared of 0.1402, and the calibrator fitted at that date
gives a slope of 0.5414, an intercept of 3.2886, and an R squared of
0.1265. Those are close to the snapshot-date fits, which is weak
evidence that the fit is stable across a month. The per-category
backtest is also reported: Basis Trading ships at 65.1 percent
median error against 96.9 percent flat, Bridge at 48.9 percent
against 89.0 percent flat, and Canonical Bridge at 89.5 percent
against 130.4 percent flat. The model helps most where the flat
median is worst.

## Validation: the honest limits

Three limits deserve to be stated plainly, because they decide how
much weight a reader should put on the board.

First, the median error after calibration is 83.6 percent. The
typical row is still wrong by most of its true value. The board
ranks protocols, it does not price them. A reader who treats an
implied value as a price target is misusing the entry.

Second, the calibration fit is weak. Its R squared is 0.1127,
which means the line explains about one ninth of the variation in
the held-out pairs. Most of the variation is noise the model cannot
see. The calibration helps the median error and hurts the rank
correlation slightly, and both facts are reported.

Third, persistence beats the model on the backtest by a factor of
almost three on the median error. The model is the best available
way to price something with no price history, and it is still far
from good. The entry is a ranker, not a forecaster, and the
dashboard says that on its face.

## Farm economics: what each row is worth farming

Every row carries a seven step farm plan and a small economics
block. The plan is concrete: open a fresh wallet, deposit into a
vault, add to it, read the allocation note, hold for at least 30
days, claim only from the protocol own rewards page, and write down
the wallet and the dates. Each step states its cost and its time.
The economics block prices the plan.

The pricing assumes the farmer captures 0.001 percent of the
protocol implied launch value. That share is the whole bet: if the
protocol launches and the farmer ends up with one hundred
thousandth of the launch value, the capture is the implied value
times 0.00001. For Steakhouse Financial that is 555.50 dollars.
The total cost is the capital plus the gas: 250 dollars of capital
and 4.50 dollars of gas over 9 transactions, held 30 days, for a
total of 254.50 dollars. The net is the capture minus the cost:
555.50 minus 254.50, which is 301 dollars. The block also shows the
T-bill return on the same capital over the same 30 days, which is
0.82 dollars, the launch value at which the farm starts paying,
which is 25,450,000 dollars, and the break-even share, which is
0.0005 percent of the launch value.

Sentora Curator is the second row and a useful contrast. Its
capital is also 250 dollars, but its gas is 108 dollars over 9
transactions, so its total cost is 358 dollars. Its implied value
is 52,620,763 dollars, so its capture is 526 dollars and its net
is 168 dollars. Its farm starts paying at a launch value of
35,800,000 dollars, and its break-even share is 0.0007 percent.
Same capital, same hold, different chains and different gas, and
the net moves by more than a hundred dollars. Gas is not a footnote
in this model. It is often the difference between a farm and a skip.

The verdict follows the net. FARM means the expected capture beats
the total cost: 61 rows, with nets from 1 dollar to 301 dollars.
THIN means the capture falls short but the call is close: 97 rows,
with nets from minus 137 dollars to minus 1 dollar. SKIP means the
numbers do not work: 40 rows, with nets from minus 182 dollars to
minus 39 dollars. The verdict is shown as a badge in the board NET
column and again in the detail view Farm tab, next to the economics
block and the seven steps. The dashboard never hides a negative net
behind a badge: the dollar figure sits next to the word.

## How to reproduce the results

The entry is one program, main.ts, plus a model library, a
dashboard, a vendor starter file, four screenshots, and this
document. It runs on Node 22 with the standard library only. There
are no dependencies to install and no network calls at any point.

Run it against the sealed snapshot with this command, from the
repository root:

    node main.ts --input <snapshot.json or directory> --output <dir>

The input may be a snapshot file or a directory holding a file
named snapshot.json. The output directory may also be given with
the MAKEFUN_OUTPUT_DIR environment variable instead of the flag.
The program reads the snapshot, scores every rankable pre-token
protocol, and writes board.json, data.js, the dashboard files, the
screenshots, and dossier.json into the output directory. It prints
a short summary of the run to standard output, including the
protocol count, the top implied value, the pooled fit, the
calibration map, the backtest, and the farm verdict counts.

The run is deterministic. The same snapshot bytes always produce
the same output bytes, because the program never reads the clock,
never draws a random number, and never calls the network. A
grader can copy the repository to a read-only directory, run it
as an unprivileged user with MAKEFUN_OUTPUT_DIR set, and compare
the outputs byte for byte against the reference outputs. That
check was run during the build and the outputs matched exactly.

The snapshot used for this entry is dated 2026-11-14, holds 758
protocols with a watchlist of 40, and applies a floor of
50,000,000 dollars of TVL. The snapshot is sealed by the kit and
is not part of this repository. The program takes it as input and
never modifies it.

## The dashboard

The dashboard is a static terminal-style page that renders the
data.js file. It has no web fonts, no external assets, and no
network calls. Its total size is 60,271 bytes across three files,
under the 62,000 byte cap, and it produces zero console errors.

The board tab shows the ranking with columns for rank, protocol,
trend, category, chains, TVL, seven day change, age, implied value,
net, and signals. The hero strip above the board leads with the
validation wins: median error 90.7 percent to 83.6 percent, trimmed
mean 151.8 percent to 143.9 percent, within-2x 26.1 percent to 34.5
percent, and 76 of 119 peers priced closer than the flat median.
A backtest strip sits below the hero.

The detail view opens when a row is selected. It has tabs for
Trades, Positions, Holders, Top Traders, Farm, and Model. The Farm
tab shows the economics block and all seven farm steps for that
row. The Model tab shows the model derivation for that row: the
category multiple, the size tilt, the fitted multiple, the three
multipliers, the raw value, and the calibration shift. The model
plot tab shows the 119 held-out pairs with the raw and calibrated
guesses against the true market caps.

A watchlist filter narrows the board to the 40 watchlisted
protocols and reports how many of the 198 rows are shown. Four
screenshots ship with the entry: the board with seven ranking rows
in frame, the detail view with the Farm tab open on Steakhouse
Financial, the watchlist filter, and the model plot. The bottom
ticker is hidden in all four shots.

## Files in this repository

- main.ts: the entrypoint. Reads the snapshot, runs the model,
  writes the board, the dashboard data, the dashboard, the
  screenshots, and the dossier.
- lib/model.ts: the model. The pooled fit, the category medians,
  the multipliers, the calibration map, the farm economics, the
  backtest, and the validation numbers.
- dashboard/index.html, dashboard/app.css, dashboard/app.js: the
  static dashboard. Renders data.js, no network calls.
- vendor/makefun-board.ts: the kit starter file that builds the
  dossier from the output directory.
- screenshots/1-board.jpg, 2-detail.jpg, 3-filtered.jpg,
  4-model.jpg: the four judge screenshots.
- .makefun/owner.json: the payout wallet for this entry.
- LICENSE: MIT.

## Version history

Version 9 is a presentation-first rebuild of version 8. The model
arithmetic is identical: every row implied value, raw value, rank,
and farm step matches version 8 exactly. What changed is the
presentation. Each row gained farm economics with a net figure and
a FARM, THIN, or SKIP verdict. The hero strip was rewritten to lead
with the validation wins instead of the losses. The screenshots
were re-shot so the first shot shows ranking rows in frame and the
second shows the Farm tab open. The model version string is
radar-9-terminal.

## The bounty

The competition is token-radar-01 on make.fun, "Build the best
token launch radar". The prize pool is 1,325 dollars: 1,000 dollars
for first place, 50 dollars each for second through fifth, and 25
dollars each for sixth through tenth. The competition closes on
14 Dec 2026 at 17:00 WIB. The entry is free to build and free to
submit, and it uses no paid services at any step.
