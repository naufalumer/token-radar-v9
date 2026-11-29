// Token Radar, radar-9-terminal.
//
// Reads a sealed snapshot of protocol data, scores every rankable
// pre-token protocol by its calibrated implied launch value, and
// writes the board, the dashboard data, the dashboard files, the
// screenshots, and the judge dossier into one output directory.
//
// Usage:
//   node main.ts --input <snapshot.json or directory> [--output <dir>]
//
// The MAKEFUN_OUTPUT_DIR environment variable stands in for the
// --output flag when the flag is absent. With neither given, the
// program writes to /output, which is where the grader expects it.
//
// The run is deterministic. The same snapshot bytes always produce
// the same output bytes: the program never reads the clock, never
// draws a random number, and never makes a network call. Node 22,
// standard library only, no dependencies.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BACKTEST,
  boardIssue,
  buildRadar,
  categoryCalibrationSummary,
  dataScript,
  describeCalibrator,
  parseSnapshot,
  type Backtest,
  type BoardRow,
  type RadarData,
  type Snapshot,
} from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

// The folder this file lives in. The dashboard and the screenshots
// are copied out of here, so the program works no matter where the
// grader puts the repository.
const here = fileURLToPath(new URL('.', import.meta.url));

// The dossier text cap, the screenshot caps, and the file name rule
// for images. These are the limits the kit enforces on the dossier.
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

// A dollar figure with thousands separators, for example $55,500,088.
// A negative figure prints as $-23, minus sign after the dollar sign.
function dollars(amount: number): string {
  return '$' + amount.toLocaleString('en-US');
}

// A signed number with two decimals, for example +0.45 or -0.75.
// Used for calibration shifts, which are measured in dex.
function signedTwo(value: number): string {
  return (value >= 0 ? '+' : '') + value.toFixed(2);
}

// Read one command line option, in either --name value or
// --name=value form. Returns the fallback when the option is absent.
function readCliOption(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq === undefined ? fallback : eq.slice(name.length + 3);
}

const inputOption = readCliOption('input', '/input');
const outputDir = readCliOption('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Load the snapshot out of the --input argument. The argument may be
// a snapshot file itself, or a directory that holds a file named
// snapshot.json. A missing snapshot is a usage error: print it and
// stop with exit code 2.
function loadSnapshot(inputOption: string): Snapshot {
  const inputFile = inputOption.endsWith('.json') ? inputOption : join(inputOption, 'snapshot.json');
  if (!existsSync(inputFile)) {
    process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory>\n`);
    process.exit(2);
  }
  return parseSnapshot(readFileSync(inputFile, 'utf8'));
}

// The backtest constant is part of the model library. If it is ever
// empty, the program refuses to build rather than shipping a board
// whose validation numbers are blank.
if (!BACKTEST || !BACKTEST.t0 || !BACKTEST.rules || BACKTEST.rules.length === 0) {
  process.stderr.write('token radar: the backtest constant is still pending - fill BACKTEST in lib/model.ts before building\n');
  process.exit(1);
}

const snapshot = loadSnapshot(inputOption);
const built = buildRadar(snapshot);
const board: BoardRow[] = built.board;
const radar: RadarData = built.radar;

// A board issue is a data problem the model itself reports, for
// example a snapshot protocol that never reached the board. The
// sealed snapshot has none, so this is normally null. A real issue
// stops the run instead of writing a board with a hole in it.
const issue = boardIssue(board, snapshot);
if (typeof issue === 'string' && issue) {
  process.stderr.write(`token radar: board issue: ${issue}\n`);
  process.exit(1);
}

// ---- The run summary, printed to standard output. ----
//
// Eleven lines, each one naming its source so a reader can check it
// against the dashboard data file. The numbers below are computed
// from the radar object at run time, never typed in by hand.

const tilt = radar.calibration.tilt_validation;
const oof = radar.calibration.calibration_report;
const fit = radar.calibration.power_law;

// The candidate list, looked up by name so the order in the model
// file cannot silently change what a line means.
function candidate(name: string) {
  const found = tilt.candidates.find((c) => c.candidate === name);
  if (!found) throw new Error(`token radar: candidate ${name} is missing from the model`);
  return found;
}
const flatCandidate = candidate('flat category median');
const pooledCandidate = candidate('pooled size tilt');
const fullCandidate = candidate('full formula (v3)');
const shippedCandidate = candidate('full formula + calibration (shipped)');

// Line 1: the shape of the run. Protocols in, watchlist size, rows
// scored, and how many rows were set aside as early or live.
console.log(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ` +
  `${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)`,
);

// Line 2: the top of the board and its middle. The middle row is
// the row at half the board length, which is also the median implied
// value across all rows.
const topRow = board[0];
const middleRow = board[Math.floor(board.length / 2)];
console.log(
  `token radar: top implied value ${dollars(topRow.implied_value_usd)} (${topRow.slug}), ` +
  `median ${dollars(middleRow.implied_value_usd)}`,
);

// Line 3: the pooled size tilt. The fit numbers come from the power
// law object; the error numbers compare the pooled tilt candidate
// against the flat median candidate over the same 119 peers.
console.log(
  `token radar: pooled tilt - slope ${fit.slope}, damped ${fit.slope_damped}, R2 ${fit.r2}, ` +
  `ref TVL ${dollars(fit.median_tvl_usd)}; 5-fold median error ${pooledCandidate.median_ape_pct.toFixed(1)}% ` +
  `vs ${flatCandidate.median_ape_pct.toFixed(1)}% flat, Spearman ${pooledCandidate.spearman.toFixed(2)} ` +
  `vs ${flatCandidate.spearman.toFixed(2)} flat (${pooledCandidate.wins}/${tilt.peers} priced closer)`,
);

// Line 4: the full formula against the flat median, plus the
// categories where the size tilt loses the median-error comparison.
// A category loses when its sized median error is above its flat one.
const losing = tilt.by_category.filter((c) => c.median_ape_sized_pct > c.median_ape_flat_pct);
console.log(
  `token radar: full formula - median error ${tilt.full_median_ape_sized_pct.toFixed(1)}% ` +
  `vs ${flatCandidate.median_ape_pct.toFixed(1)}% flat, log error ${tilt.full_log_mae_sized.toFixed(3)} ` +
  `vs ${flatCandidate.log_mae.toFixed(3)} flat, within 2x ${tilt.full_within2x_sized_pct.toFixed(1)}% ` +
  `vs ${flatCandidate.within2x_pct.toFixed(1)}% flat (${tilt.full_sized_wins}/${tilt.peers} priced closer); ` +
  `tilt loses the median-error comparison in ${losing.length} categories: ` +
  losing.map((c) => `${c.category} (${c.peers})`).join(', '),
);

// Line 5: the calibration map, then the nested five fold result of
// the full formula with calibration against the same formula without it.
console.log(
  `token radar: ${describeCalibrator(radar.calibration.calibration)}; nested 5-fold full formula: ` +
  `median error ${tilt.full_cal_median_ape_pct.toFixed(1)}% vs ${tilt.full_median_ape_sized_pct.toFixed(1)}% uncalibrated, ` +
  `trimmed mean ${tilt.full_cal_trimmed_mean_ape_pct.toFixed(1)}% vs ${tilt.full_trimmed_mean_ape_sized_pct.toFixed(1)}%, ` +
  `log error ${tilt.full_cal_log_mae.toFixed(3)} vs ${tilt.full_log_mae_sized.toFixed(3)}, ` +
  `within 2x ${tilt.full_cal_within2x_pct.toFixed(1)}% vs ${tilt.full_within2x_sized_pct.toFixed(1)}% ` +
  `(${tilt.full_cal_wins}/${tilt.peers} priced closer than flat)`,
);

// Line 6: the out-of-fold calibration report on the board itself,
// and the five rows the calibration moved the most.
console.log(
  `token radar: calibration on the board's out-of-fold fit - log error ${oof.oof_log_mae_after.toFixed(3)} ` +
  `vs ${oof.oof_log_mae_before.toFixed(3)} before, trimmed mean ${oof.oof_trimmed_mean_ape_after_pct.toFixed(1)}% ` +
  `vs ${oof.oof_trimmed_mean_ape_before_pct.toFixed(1)}%; most moved: ` +
  oof.most_shrunk.slice(0, 5).map((s) => `${s.slug} ${signedTwo(s.shift_dex)} dex`).join(', '),
);

// Line 7: the categories calibration moved the most, ranked by the
// median shift across the rows in the category, top five.
const movedSummary = [...categoryCalibrationSummary(board)]
  .sort((a, b) => b.median_shift_dex - a.median_shift_dex || (a.category < b.category ? -1 : 1))
  .slice(0, 5);
console.log(
  'token radar: calibration moved the most in ' +
  movedSummary.map((s) => `${s.category} (median ${signedTwo(s.median_shift_dex)} dex, ${Math.round(s.share_moved_pct)}% of ${s.rows} rows)`).join('; '),
);

// Line 8: the backtest. The shipped rule is looked up by name, the
// flat rule the same way, and persistence by its leading word, since
// its full name carries a dash the source file spells out.
function backtestRule(name: string) {
  const found = BACKTEST.rules.find((r) => r.rule === name);
  if (!found) throw new Error(`token radar: backtest rule ${name} is missing from the model`);
  return found;
}
const flatRule = backtestRule('flat category median (t0)');
const shippedRule = backtestRule('full formula + calibration (shipped)');
const persistenceRule = BACKTEST.rules.find((r) => r.rule.startsWith('persistence'));
if (!persistenceRule) throw new Error('token radar: backtest persistence rule is missing from the model');
console.log(
  `token radar: backtest ${BACKTEST.t0} -> ${BACKTEST.t1} (${BACKTEST.peers} peers, ${BACKTEST.excluded.length} excluded): ` +
  `shipped model median error ${shippedRule.median_ape_pct.toFixed(1)}% vs flat ${flatRule.median_ape_pct.toFixed(1)}%, ` +
  `persistence ${persistenceRule.median_ape_pct.toFixed(1)}% median / ${persistenceRule.within2x_pct.toFixed(1)}% within 2x; ` +
  `within 2x ${shippedRule.within2x_pct.toFixed(1)}% vs flat ${flatRule.within2x_pct.toFixed(1)}%; ` +
  `Spearman ${shippedRule.spearman.toFixed(2)} vs realized; ` +
  `nested median ${BACKTEST.nested_median_ape_pct.toFixed(1)}%, nested within 2x ${BACKTEST.nested_within2x_pct.toFixed(1)}%`,
);

// Line 9: the held-out plot. Spearman comes from the tilt
// validation fields; the within-2x counts are recomputed from the
// held-out pairs, counting a pair when the guess sits within a
// factor of two of the true market cap either way.
const logTwo = Math.log10(2);
function withinTwo(pred: number, actual: number): boolean {
  return Math.abs(Math.log10(pred / actual)) <= logTwo;
}
const rawWithin = tilt.heldout_pairs.filter((p) => withinTwo(p.raw, p.actual)).length;
const calWithin = tilt.heldout_pairs.filter((p) => withinTwo(p.calibrated, p.actual)).length;
console.log(
  `token radar: held-out plot: ${tilt.peers} live-token pairs (raw + nested-calibrated vs true market cap), ` +
  `Spearman raw ${tilt.full_spearman_sized.toFixed(3)} calibrated ${tilt.full_cal_spearman.toFixed(3)}; ` +
  `within 2x raw ${rawWithin}/${tilt.peers} calibrated ${calWithin}/${tilt.peers}`,
);

// Line 10: the farm economics. The verdict counts come straight
// off the board; the top row and the middle row give the two nets.
const farmCount = board.filter((r) => r.economics.verdict === 'FARM').length;
const thinCount = board.filter((r) => r.economics.verdict === 'THIN').length;
const skipCount = board.filter((r) => r.economics.verdict === 'SKIP').length;
console.log(
  `token radar: farm economics - verdicts FARM ${farmCount} / THIN ${thinCount} / SKIP ${skipCount}; ` +
  `top row net ${dollars(topRow.economics.net_usd)} (${topRow.slug}), ` +
  `median row net ${dollars(middleRow.economics.net_usd)} (${middleRow.slug})`,
);

// Line 11: every candidate on one line, in the order the model
// lists them, each with its median error, log error, and within-2x
// share, so the shipped row can be read against the rest.
console.log(
  'token radar: candidates - ' +
  tilt.candidates.map((c) => `${c.candidate}: median ${c.median_ape_pct.toFixed(1)}%, log ${c.log_mae.toFixed(3)}, within-2x ${c.within2x_pct.toFixed(1)}%`).join(' | '),
);

// ---- Writing the outputs. ----
//
// board.json and data.js carry the model results. The dashboard and
// the screenshots are copied out of this repository so the output
// directory is self contained. The dossier is built from the output
// directory after everything else is in place, and it is verified
// by building it a second time and comparing the bytes.

// Make the output directory and its two subdirectories.
mkdirSync(outputDir, { recursive: true });
mkdirSync(join(outputDir, 'dashboard'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });

// The board, as one JSON object with a rows key and a trailing newline.
writeFileSync(join(outputDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);

// The dashboard data, produced by the model library from the radar.
writeFileSync(join(outputDir, 'data.js'), dataScript(radar));

// Copy a whole directory of files into the output directory and
// return how many files were copied. The file list is sorted so the
// copy order is stable from run to run.
function copyDirectory(fromDir: string, toDir: string): number {
  const files = readdirSync(fromDir).sort();
  for (const name of files) copyFileSync(join(fromDir, name), join(toDir, name));
  return files.length;
}
const dashboardCount = copyDirectory(join(here, 'dashboard'), join(outputDir, 'dashboard'));
const screenshotCount = copyDirectory(join(here, 'screenshots'), join(outputDir, 'screenshots'));

// The dossier caps are the text cap, the screenshot caps, and the
// image name rule from the top of this file. The dossier is built
// from the output directory, so it embeds the dashboard files and
// the screenshots that were just written.
const dossierOpts = { text_max_bytes: TEXT_MAX_BYTES, ...SCREENSHOT_CAPS, image_name: IMAGE_NAME };
const dossierBytes = buildDossier(outputDir, dossierOpts);
writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);

// Verify the dossier round-trips: build it a second time from the
// same output directory and require byte-identical output. A
// difference here would mean the dossier builder is not
// deterministic, and the run must not silently ship it.
if (!readFileSync(join(outputDir, 'dossier.json')).equals(Buffer.from(buildDossier(outputDir, dossierOpts)))) {
  process.stderr.write('token radar: dossier did not round-trip byte-identical\n');
  process.exit(1);
}

// Line 12: the closing line, naming every file that was written.
console.log(
  `token radar: wrote ${join(outputDir, 'board.json')}, ${join(outputDir, 'data.js')}, ` +
  `${join(outputDir, 'dashboard')} (${dashboardCount} files), ` +
  `${join(outputDir, 'screenshots')} (${screenshotCount} images) and ${join(outputDir, 'dossier.json')}`,
);
