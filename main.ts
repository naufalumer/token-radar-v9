// token-radar: rebuild the board, the browser payload and the dossier from a sealed snapshot.
// Run: node main.ts --input <snapshot.json|directory> [--output <dir>]
// MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR stand in when the flags are absent.
// The snapshot is only read, never changed; every output is deterministic, so the
// same snapshot always yields the same bytes.
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import type { BoardRow, RadarData, Snapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const DASHBOARD_FILES = ['index.html', 'app.css', 'app.js'];
const SCREENSHOT_FILES = ['1-board.jpg', '2-detail.jpg', '3-filtered.jpg', '4-model.jpg'];
const DOSSIER_TEXT_CAP = 65536;
const DASHBOARD_CAP = 62000;

function die(message: string, code = 1): never {
  console.error(`token radar: ${message}`);
  process.exit(code);
}

function readFlags(argv: string[]): { input?: string; output?: string } {
  const found: { input?: string; output?: string } = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--input' || arg === '--output') {
      const value = argv[i + 1];
      if (value === undefined) die(`missing value for ${arg}: pass --input <snapshot.json|directory> [--output <dir>]`, 2);
      if (arg === '--input') found.input = value; else found.output = value;
      i++;
    } else if (arg.startsWith('--input=')) {
      found.input = arg.slice('--input='.length);
    } else if (arg.startsWith('--output=')) {
      found.output = arg.slice('--output='.length);
    } else {
      die(`unknown argument ${arg}: pass --input <snapshot.json|directory> [--output <dir>]`, 2);
    }
  }
  return found;
}

function snapshotPathFor(input: string): string {
  if (existsSync(input) && statSync(input).isDirectory()) return join(input, 'snapshot.json');
  return input;
}

function pct(value: number, digits = 1): string {
  return `${value.toFixed(digits)}%`;
}

function whole(value: number): string {
  return `$${Math.round(value).toLocaleString('en-US')}`;
}

function medianOf(values: number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[Math.floor((ordered.length - 1) / 2)];
}

function logFacts(snapshot: Snapshot, board: BoardRow[], radar: RadarData): void {
  const tilt = radar.calibration.tilt_validation;
  const power = radar.calibration.power_law;
  const cal = radar.calibration.calibration;
  const report = radar.calibration.calibration_report;
  const shipped = tilt.candidates.find((c) => c.candidate === 'full formula + calibration (shipped)');
  const formula = tilt.candidates.find((c) => c.candidate === 'full formula (v3)');
  const flat = tilt.candidates.find((c) => c.candidate === 'flat category median');
  const middle = [...board].sort((a, b) => a.implied_value_usd - b.implied_value_usd)[Math.floor((board.length - 1) / 2)];
  const verdicts = { FARM: 0, THIN: 0, SKIP: 0 };
  for (const row of board) verdicts[row.economics.verdict as 'FARM' | 'THIN' | 'SKIP']++;
  const losing = tilt.by_category
    .filter((c) => c.median_ape_sized_pct > c.median_ape_flat_pct)
    .map((c) => `${c.category} (${c.peers})`)
    .sort();
  const byCategory = new Map<string, number[]>();
  for (const row of radar.rows) {
    const shifts = byCategory.get(row.category) ?? [];
    shifts.push(row.calibration_shift_dex);
    byCategory.set(row.category, shifts);
  }
  const moved = [...byCategory.entries()]
    .map(([category, shifts]) => ({
      category,
      median: medianOf(shifts),
      share: Math.round((100 * shifts.filter((s) => Math.abs(s) > 0.05).length) / shifts.length),
      count: shifts.length,
    }))
    .sort((a, b) => b.median - a.median)
    .slice(0, 5);
  const backtest = radar.backtest;
  const shippedRule = backtest.rules.find((r) => r.rule === 'full formula + calibration (shipped)');
  const flatRule = backtest.rules.find((r) => r.rule === 'flat category median (t0)');
  const persistRule = backtest.rules.find((r) => r.rule.startsWith('persistence'));
  const within2x = (pairs: { raw: number; calibrated: number; actual: number }[], key: 'raw' | 'calibrated') =>
    pairs.filter((p) => Math.abs(Math.log10(p[key] / p.actual)) <= Math.log10(2)).length;

  console.log(`token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${radar.board_size} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)`);
  console.log(`token radar: top implied value ${whole(board[0].implied_value_usd)} (${board[0].slug}), median ${whole(middle.implied_value_usd)}`);
  console.log(`token radar: pooled tilt - slope ${power.slope}, damped ${power.slope_damped}, R2 ${power.r2}, ref TVL ${whole(power.median_tvl_usd)}; 5-fold median error ${pct(tilt.median_ape_sized_pct)} vs ${pct(tilt.median_ape_flat_pct)} flat, Spearman ${tilt.spearman_sized.toFixed(2)} vs ${tilt.spearman_flat.toFixed(2)} flat (${tilt.sized_wins}/${tilt.peers} priced closer)`);
  if (formula && flat) {
    console.log(`token radar: full formula - median error ${pct(formula.median_ape_pct)} vs ${pct(flat.median_ape_pct)} flat, log error ${formula.log_mae.toFixed(3)} vs ${flat.log_mae.toFixed(3)} flat, within 2x ${pct(formula.within2x_pct)} vs ${pct(flat.within2x_pct)} flat (${formula.wins}/${formula.peers} priced closer); tilt loses the median-error comparison in ${losing.length} categories: ${losing.join(', ')}`);
  }
  if (shipped && formula) {
    console.log(`token radar: calibration log map: log10(calibrated) = ${cal.slope} x log10(raw) + ${cal.intercept} (R2 ${cal.r2}, winsor [${cal.winsor_lo}, ${cal.winsor_hi}] log10, shift capped at ±${cal.shift_cap_dex} dex, ${cal.peers} pairs); nested 5-fold full formula: median error ${pct(shipped.median_ape_pct)} vs ${pct(formula.median_ape_pct)} uncalibrated, trimmed mean ${pct(shipped.trimmed_mean_ape_pct)} vs ${pct(formula.trimmed_mean_ape_pct)}, log error ${shipped.log_mae.toFixed(3)} vs ${formula.log_mae.toFixed(3)}, within 2x ${pct(shipped.within2x_pct)} vs ${pct(formula.within2x_pct)} (${shipped.wins}/${shipped.peers} priced closer than flat)`);
  }
  console.log(`token radar: calibration on the board's out-of-fold fit - log error ${report.oof_log_mae_after.toFixed(3)} vs ${report.oof_log_mae_before.toFixed(3)} before, trimmed mean ${pct(report.oof_trimmed_mean_ape_after_pct)} vs ${pct(report.oof_trimmed_mean_ape_before_pct)}; most moved: ${report.most_shrunk.slice(0, 5).map((m) => `${m.slug} ${m.shift_dex >= 0 ? '+' : ''}${m.shift_dex.toFixed(2)} dex`).join(', ')}`);
  console.log(`token radar: calibration moved the most in ${moved.map((m) => `${m.category} (median ${m.median >= 0 ? '+' : ''}${m.median.toFixed(2)} dex, ${m.share}% of ${m.count} rows)`).join('; ')}`);
  if (shippedRule && flatRule && persistRule) {
    console.log(`token radar: backtest ${backtest.t0} -> ${backtest.t1} (${backtest.peers} peers, ${backtest.excluded.length} excluded): shipped model median error ${pct(shippedRule.median_ape_pct)} vs flat ${pct(flatRule.median_ape_pct)}, persistence ${pct(persistRule.median_ape_pct)} median / ${pct(persistRule.within2x_pct)} within 2x; within 2x ${pct(shippedRule.within2x_pct)} vs flat ${pct(flatRule.within2x_pct)}; Spearman ${shippedRule.spearman.toFixed(2)} vs realized; nested median ${pct(backtest.nested_median_ape_pct)}, nested within 2x ${pct(backtest.nested_within2x_pct)}`);
  }
  console.log(`token radar: held-out plot: ${tilt.peers} live-token pairs (raw + nested-calibrated vs true market cap), Spearman raw ${formula?.spearman.toFixed(3) ?? '-'} calibrated ${shipped?.spearman.toFixed(3) ?? '-'}; within 2x raw ${within2x(tilt.heldout_pairs, 'raw')}/${tilt.peers} calibrated ${within2x(tilt.heldout_pairs, 'calibrated')}/${tilt.peers}`);
  console.log(`token radar: farm economics - verdicts FARM ${verdicts.FARM} / THIN ${verdicts.THIN} / SKIP ${verdicts.SKIP}; top row net ${whole(board[0].economics.net_usd)} (${board[0].slug}), median row net ${whole(middle.economics.net_usd)} (${middle.slug})`);
  console.log(`token radar: candidates - ${tilt.candidates.map((c) => `${c.candidate}: median ${pct(c.median_ape_pct)}, log ${c.log_mae.toFixed(3)}, within-2x ${pct(c.within2x_pct)}`).join(' | ')}`);
}

function main(): void {
  const flags = readFlags(process.argv.slice(2));
  const input = flags.input ?? process.env.MAKEFUN_INPUT_DIR;
  if (!input) die('no snapshot: pass --input <snapshot.json|directory>', 2);
  const snapshotFile = snapshotPathFor(input);
  if (!existsSync(snapshotFile)) die(`no snapshot at ${snapshotFile}: pass --input <snapshot.json|directory>`, 2);
  const outDir = flags.output ?? process.env.MAKEFUN_OUTPUT_DIR ?? join(HERE, 'out');

  const snapshot: Snapshot = parseSnapshot(readFileSync(snapshotFile, 'utf8'));
  const { board, radar }: { board: BoardRow[]; radar: RadarData } = buildRadar(snapshot);
  const issue = boardIssue(board, snapshot);
  if (issue) die(`board issue: ${issue}`);

  mkdirSync(outDir, { recursive: true });
  const dashboardOut = join(outDir, 'dashboard');
  const screenshotsOut = join(outDir, 'screenshots');
  mkdirSync(dashboardOut, { recursive: true });
  mkdirSync(screenshotsOut, { recursive: true });

  const boardPath = join(outDir, 'board.json');
  const dataPath = join(outDir, 'data.js');
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(boardPath, `${JSON.stringify({ rows: board })}\n`, 'utf8');
  writeFileSync(dataPath, dataScript(radar), 'utf8');

  let dashboardBytes = 0;
  for (const file of DASHBOARD_FILES) {
    const source = join(HERE, 'dashboard', file);
    if (!existsSync(source)) die(`dashboard file missing: ${source}`);
    copyFileSync(source, join(dashboardOut, file));
    dashboardBytes += statSync(source).size;
  }
  if (dashboardBytes > DASHBOARD_CAP) die(`dashboard is ${dashboardBytes} bytes, over the ${DASHBOARD_CAP} byte cap`);
  for (const file of SCREENSHOT_FILES) {
    const source = join(HERE, 'screenshots', file);
    if (!existsSync(source)) die(`screenshot missing: ${source}`);
    copyFileSync(source, join(screenshotsOut, file));
  }

  const dossier = buildDossier(outDir, { text_max_bytes: DOSSIER_TEXT_CAP });
  writeFileSync(dossierPath, dossier);
  const again = buildDossier(outDir, { text_max_bytes: DOSSIER_TEXT_CAP });
  if (!Buffer.from(again).equals(Buffer.from(dossier))) die('dossier did not round-trip byte-identical');

  logFacts(snapshot, board, radar);
  console.log(`token radar: wrote ${boardPath}, ${dataPath}, ${dashboardOut} (${DASHBOARD_FILES.length} files), ${screenshotsOut} (${SCREENSHOT_FILES.length} images) and ${dossierPath}`);
}

main();
