import assert from 'node:assert/strict';
import test from 'node:test';
import { SolveRecord } from '../types/app.ts';
import {
  computeDistributionBuckets,
  computePercentile,
  computePersonalBestHistory,
  computePracticeHeatmap,
  computeProgressionSeries,
  computeSessionStats,
  computeSubXMilestones,
  computeTimeOfDayBreakdown,
  computeWcaAverage,
  effectiveMs,
  filterSolvesByRange,
  formatAvg,
  formatDurationSummary,
  formatTime,
  sanitizeSolves,
} from './stats.ts';

function makeSolve(
  id: string,
  rawMs: number,
  penalty: SolveRecord['penalty'] = 'ok',
  timestamp = Number(id.replace(/\D/g, '')) || 1,
): SolveRecord {
  return {
    id,
    event: 'fto',
    sessionId: 'default-fto',
    rawMs,
    penalty,
    scramble: 'U R F',
    timestamp,
  };
}

test('formatTime formats 0/1/2/3 decimals, minutes, +2, and DNF cleanly', () => {
  assert.equal(formatTime(12345, 0), '12');
  assert.equal(formatTime(12345, 2), '12.35');
  assert.equal(formatTime(12345, 3), '12.345');
  assert.equal(formatTime(14340, 2, '+2'), '14.34+');
  assert.equal(formatTime(62340, 2), '1:02.34');
  assert.equal(formatTime(62345, 3), '1:02.345');
  assert.equal(formatTime(10000, 2, 'dnf'), 'DNF');
  assert.equal(formatTime(null, 2), '—');
  assert.equal(formatAvg('dnf'), 'DNF');
  assert.equal(formatAvg(null), '—');
  assert.equal(formatDurationSummary(125000), '2m 5s');
  assert.equal(formatDurationSummary(3900000), '1h 5m');
});

test('effectiveMs adds 2000 for +2 and returns null for DNF', () => {
  assert.equal(effectiveMs(makeSolve('s1', 10000, 'ok')), 10000);
  assert.equal(effectiveMs(makeSolve('s2', 10000, '+2')), 12000);
  assert.equal(effectiveMs(makeSolve('s3', 10000, 'dnf')), null);
});

test('computeWcaAverage trims best & worst and handles 1 DNF vs 2 DNFs', () => {
  const five = [
    makeSolve('s1', 10000),
    makeSolve('s2', 12000),
    makeSolve('s3', 14000),
    makeSolve('s4', 16000),
    makeSolve('s5', 20000),
  ];
  assert.equal(computeWcaAverage(five), 14000);

  const oneDnf = [...five.slice(0, 4), makeSolve('s5', 20000, 'dnf')];
  assert.equal(computeWcaAverage(oneDnf), 14000);

  const twoDnf = [
    makeSolve('s1', 10000),
    makeSolve('s2', 12000),
    makeSolve('s3', 14000),
    makeSolve('s4', 16000, 'dnf'),
    makeSolve('s5', 20000, 'dnf'),
  ];
  assert.equal(computeWcaAverage(twoDnf), 'dnf');
});

test('computeSessionStats computes percentiles, Mo3, worst, range, CV%, and averages', () => {
  const solves = [
    makeSolve('s1', 15000, 'ok', 1),
    makeSolve('s2', 14000, 'ok', 2),
    makeSolve('s3', 13000, 'ok', 3),
    makeSolve('s4', 12000, 'ok', 4),
    makeSolve('s5', 11000, 'ok', 5),
    makeSolve('s6', 10000, '+2', 6), // 12000 effective
    makeSolve('s7', 9000, 'dnf', 7),
    makeSolve('s8', 11500, 'ok', 8),
    makeSolve('s9', 10500, 'ok', 9),
    makeSolve('s10', 12500, 'ok', 10),
    makeSolve('s11', 10200, 'ok', 11),
    makeSolve('s12', 10800, 'ok', 12),
  ];
  const stats = computeSessionStats(solves);
  assert.equal(stats.count, 12);
  assert.equal(stats.validCount, 11);
  assert.equal(stats.dnfCount, 1);
  assert.equal(stats.best, 10200);
  assert.equal(stats.worst, 15000);
  assert.equal(stats.rangeMs, 4800);
  assert.equal(stats.bestSolveId, 's11');
  assert.equal(typeof stats.bestMo3, 'number');
  assert.equal(typeof stats.bestAo5, 'number');
  assert.equal(typeof stats.bestAo12, 'number');
  assert.equal(stats.bestAo50, null);
  assert.equal(typeof stats.mean, 'number');
  assert.equal(typeof stats.stdDev, 'number');
  assert.equal(typeof stats.cvPct, 'number');
  assert.ok(stats.p25 !== null && stats.median !== null && stats.p75 !== null && stats.p90 !== null);
  assert.ok(stats.p25 <= stats.median && stats.median <= stats.p75 && stats.p75 <= stats.p90);

  const series = computeProgressionSeries(solves);
  assert.equal(series.length, 12);
  assert.equal(series[0].isPb, true);
  assert.equal(series[1].isPb, true);
  assert.equal(series[6].singleMs, null);
  assert.equal(series[10].isPb, true);
  assert.equal(series[11].isPb, false);

  const pbs = computePersonalBestHistory(solves);
  assert.equal(pbs.records.length, 7);
  assert.equal(pbs.biggestDropMs, 1000);
});

test('computePercentile interpolates linearly', () => {
  assert.equal(computePercentile([10, 20, 30, 40], 0.5), 25);
  assert.equal(computePercentile([10, 20, 30, 40], 0.25), 17.5);
  assert.equal(computePercentile([], 0.5), null);
});

test('computeDistributionBuckets sums exactly to valid solve count including exact bins', () => {
  const solves = [10000, 10400, 11200, 11900, 12500, 13000, 14200, 15000].map((t, i) =>
    makeSolve(`s${i}`, t, 'ok', i + 1),
  );
  solves.push(makeSolve('s99', 8000, 'dnf', 99));
  const autoBuckets = computeDistributionBuckets(solves);
  assert.equal(autoBuckets.reduce((acc, b) => acc + b.count, 0), 8);
  const exactBuckets = computeDistributionBuckets(solves, 24, true);
  assert.equal(exactBuckets.length, 24);
  assert.equal(exactBuckets.reduce((acc, b) => acc + b.count, 0), 8);
});

test('computePracticeHeatmap tracks active days and streaks accurately', () => {
  const now = new Date(2026, 11, 29, 14, 0, 0);
  const solves = [
    makeSolve('a', 15000, 'ok', new Date(2026, 11, 29, 9, 0).getTime()),
    makeSolve('b', 14000, 'ok', new Date(2026, 11, 29, 11, 0).getTime()),
    makeSolve('c', 16000, 'ok', new Date(2026, 11, 28, 15, 0).getTime()),
    makeSolve('d', 17000, 'ok', new Date(2026, 11, 27, 20, 0).getTime()),
    makeSolve('e', 18000, 'ok', new Date(2026, 11, 20, 23, 0).getTime()),
  ];
  const hm = computePracticeHeatmap(solves, 8, now);
  assert.equal(hm.weeks.length, 8);
  assert.equal(hm.activeDays, 4);
  assert.equal(hm.currentStreak, 3);
  assert.equal(hm.longestStreak, 3);
  assert.equal(hm.totalSolvesInWindow, 5);

  const milestones = computeSubXMilestones(solves);
  assert.ok(milestones.length >= 1);
  assert.ok(milestones.every((m) => m.pct >= 0 && m.pct <= 100));

  const tod = computeTimeOfDayBreakdown(solves);
  assert.equal(tod.reduce((acc, t) => acc + t.count, 0), 5);
});

test('computePracticeHeatmap shows full multi-month history when weekCount is 0', () => {
  const now = new Date(2026, 11, 29, 14, 0, 0);
  const solves = [
    makeSolve('old1', 22000, 'ok', new Date(2026, 2, 10, 10, 0).getTime()),
    makeSolve('old2', 20000, 'ok', new Date(2026, 2, 10, 10, 5).getTime()),
    makeSolve('mid', 18000, 'ok', new Date(2026, 7, 14, 18, 0).getTime()),
    makeSolve('now1', 15000, 'ok', new Date(2026, 11, 29, 9, 0).getTime()),
  ];
  const full = computePracticeHeatmap(solves, 0, now);
  assert.equal(full.isFullHistory, true);
  assert.ok(full.weeks.length >= 40);
  assert.equal(full.activeDays, 3);
  assert.equal(full.totalSolvesInWindow, 4);
  assert.ok(full.monthLabels.length >= 9);
  assert.equal(full.earliestDateLabel, '10 Mar 2026');

  const marDay = full.weeks.flat().find((d) => d.dateKey === '2026-03-10');
  assert.ok(marDay);
  assert.equal(marDay.count, 2);
  assert.equal(marDay.bestMs, 20000);
  assert.equal(marDay.meanMs, 21000);
});

test('filterSolvesByRange handles last-N and day windows', () => {
  const now = 100 * 86400000;
  const solves = Array.from({ length: 40 }, (_, i) =>
    makeSolve(`s${i}`, 12000 + i * 100, 'ok', now - i * 86400000),
  );
  assert.equal(filterSolvesByRange(solves, 'all', now).length, 40);
  assert.equal(filterSolvesByRange(solves, 'last-25', now).length, 25);
  assert.equal(filterSolvesByRange(solves, '7d', now).length, 8);
});

test('sanitizeSolves drops malformed records cleanly', () => {
  const cleaned = sanitizeSolves([
    null,
    { id: '', event: 'fto' },
    { id: 'ok1', event: '3x3', sessionId: 'default-3x3', rawMs: 1234, penalty: 'ok', scramble: 'R', timestamp: 10 },
    { id: 'bad', event: '4x4', sessionId: 'x', rawMs: 100, penalty: 'ok', scramble: 'R', timestamp: 1 },
  ]);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].id, 'ok1');
});
