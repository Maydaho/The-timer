import { DecimalPrecision, Penalty, PuzzleEvent, SolveRecord, StatsRange } from '../types/app';

export const SOLVES_STORAGE_KEY = 'octatimer.solves.v1';

export type AvgResult = number | 'dnf' | null;

export interface SessionStats {
  count: number;
  validCount: number;
  dnfCount: number;
  best: number | null;
  worst: number | null;
  rangeMs: number | null;
  bestSolveId: string | null;
  bestMo3: AvgResult;
  currentMo3: AvgResult;
  bestAo5: AvgResult;
  bestAo12: AvgResult;
  bestAo25: AvgResult;
  bestAo50: AvgResult;
  bestAo100: AvgResult;
  currentAo5: AvgResult;
  currentAo12: AvgResult;
  currentAo25: AvgResult;
  currentAo50: AvgResult;
  currentAo100: AvgResult;
  mean: number | null;
  trimmedMean: number | null;
  stdDev: number | null;
  cvPct: number | null;
  median: number | null;
  p25: number | null;
  p75: number | null;
  p90: number | null;
  iqr: number | null;
  totalSolveTimeMs: number;
}

export interface ProgressionPoint {
  index: number; // 1-based solve index oldest -> newest
  id: string;
  singleMs: number | null; // null = DNF
  penalty: Penalty;
  rawMs: number;
  ao5: AvgResult;
  ao12: AvgResult;
  ao50: AvgResult;
  isPb: boolean;
  scramble: string;
  timestamp: number;
}

export interface PersonalBestRecord {
  index: number;
  id: string;
  ms: number;
  timestamp: number;
  dropMs: number | null;
  penalty: Penalty;
  scramble: string;
}

export interface PersonalBestHistory {
  records: PersonalBestRecord[];
  biggestDropMs: number | null;
  lastPbTimestamp: number | null;
}

export interface DistributionBucket {
  label: string;
  minMs: number;
  maxMs: number;
  count: number;
}

export interface PracticeHeatmapDay {
  dateKey: string;
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  bestMs: number | null;
  meanMs: number | null;
  isToday: boolean;
  isFuture: boolean;
}

export interface PracticeMonthLabel {
  weekIndex: number;
  label: string;
}

export interface PracticeHeatmapData {
  weeks: PracticeHeatmapDay[][]; // [weekIdx][0..6 Sun..Sat]
  monthLabels: PracticeMonthLabel[];
  activeDays: number;
  totalSolvesInWindow: number;
  currentStreak: number;
  longestStreak: number;
  maxCount: number;
  isFullHistory: boolean;
  earliestDateLabel: string | null;
  latestDateLabel: string;
}

export interface SubXMilestone {
  thresholdMs: number;
  label: string;
  count: number;
  pct: number;
}

export interface TimeOfDayBucket {
  id: 'morning' | 'afternoon' | 'evening' | 'night';
  label: string;
  hoursLabel: string;
  count: number;
  meanMs: number | null;
  bestMs: number | null;
}

export function effectiveMs(solve: Pick<SolveRecord, 'rawMs' | 'penalty'>): number | null {
  if (solve.penalty === 'dnf') return null;
  return solve.penalty === '+2' ? solve.rawMs + 2000 : solve.rawMs;
}

export function formatTime(
  ms: number | null | undefined,
  decimals: 0 | 1 | DecimalPrecision = 2,
  penalty: Penalty = 'ok',
): string {
  if (penalty === 'dnf' || ms === null || ms === undefined || !Number.isFinite(ms)) {
    return ms === undefined || (ms === null && penalty !== 'dnf') ? '—' : 'DNF';
  }

  const safeMs = Math.max(0, ms);
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((safeMs / 1000) * factor);
  const totalSec = Math.floor(rounded / factor);
  const frac = decimals > 0 ? `.${String(rounded % factor).padStart(decimals, '0')}` : '';

  const suffix = penalty === '+2' ? '+' : '';
  if (totalSec >= 60) {
    const mins = Math.floor(totalSec / 60);
    const secs = String(totalSec % 60).padStart(2, '0');
    return `${mins}:${secs}${frac}${suffix}`;
  }

  return `${totalSec}${frac}${suffix}`;
}

export function formatAvg(result: AvgResult, decimals: DecimalPrecision = 2): string {
  if (result === null) return '—';
  if (result === 'dnf') return 'DNF';
  return formatTime(result, decimals, 'ok');
}

export function formatDurationSummary(totalMs: number): string {
  const totalSec = Math.max(0, Math.floor(totalMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatShortDate(timestamp: number): string {
  const d = new Date(timestamp);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computePercentile(sortedAsc: ReadonlyArray<number>, p: number): number | null {
  if (sortedAsc.length === 0) return null;
  if (sortedAsc.length === 1) return sortedAsc[0];
  const clamped = Math.max(0, Math.min(1, p));
  const idx = clamped * (sortedAsc.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sortedAsc[lo];
  const weight = idx - lo;
  return sortedAsc[lo] * (1 - weight) + sortedAsc[hi] * weight;
}

export function computeMeanOf3(slice: ReadonlyArray<SolveRecord>): AvgResult {
  if (slice.length !== 3) return null;
  const vals = slice.map((s) => effectiveMs(s));
  if (vals.some((v) => v === null)) return 'dnf';
  return (vals[0]! + vals[1]! + vals[2]!) / 3;
}

export function computeWcaAverage(slice: ReadonlyArray<SolveRecord>): AvgResult {
  const n = slice.length;
  if (n < 3) return null;
  const trim = Math.ceil(n * 0.05);
  const values = slice.map((s) => effectiveMs(s));
  const dnfCount = values.filter((v) => v === null).length;

  // More DNFs than can be trimmed from the top -> DNF average
  if (dnfCount > trim) return 'dnf';

  // Sort numerically with DNF (null) as +Infinity
  const sorted = values
    .map((v) => (v === null ? Infinity : v))
    .sort((a, b) => a - b);

  const kept = sorted.slice(trim, n - trim);
  if (kept.length === 0 || kept.some((v) => !Number.isFinite(v))) return 'dnf';

  return kept.reduce((acc, v) => acc + v, 0) / kept.length;
}

function isBetterAvg(candidate: AvgResult, best: AvgResult): boolean {
  if (candidate === null) return false;
  if (best === null) return true;
  if (best === 'dnf') return candidate !== 'dnf';
  if (candidate === 'dnf') return false;
  return candidate < best;
}

/**
 * Accepts solves ordered newest-first OR oldest-first; internally sorts chronologically
 * by timestamp (oldest -> newest) for accurate rolling averages & progression lines.
 */
export function sortSolvesChronological(solves: ReadonlyArray<SolveRecord>): SolveRecord[] {
  return [...solves].sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));
}

export function filterSolvesByRange(
  solves: ReadonlyArray<SolveRecord>,
  range: StatsRange,
  nowMs: number = Date.now(),
): SolveRecord[] {
  if (range === 'all') return [...solves];
  if (range === '7d') {
    const cutoff = nowMs - 7 * 24 * 60 * 60 * 1000;
    return solves.filter((s) => s.timestamp >= cutoff);
  }
  if (range === '30d') {
    const cutoff = nowMs - 30 * 24 * 60 * 60 * 1000;
    return solves.filter((s) => s.timestamp >= cutoff);
  }
  const ordered = sortSolvesChronological(solves);
  const limit = range === 'last-25' ? 25 : range === 'last-50' ? 50 : 100;
  return ordered.slice(-limit);
}

export function computeSessionStats(solves: ReadonlyArray<SolveRecord>): SessionStats {
  const ordered = sortSolvesChronological(solves);
  const count = ordered.length;
  const validValues: number[] = [];
  let dnfCount = 0;
  let best: number | null = null;
  let worst: number | null = null;
  let bestSolveId: string | null = null;
  let totalSolveTimeMs = 0;

  for (const s of ordered) {
    totalSolveTimeMs += s.rawMs;
    const ms = effectiveMs(s);
    if (ms === null) {
      dnfCount++;
      continue;
    }
    validValues.push(ms);
    if (best === null || ms < best) {
      best = ms;
      bestSolveId = s.id;
    }
    if (worst === null || ms > worst) {
      worst = ms;
    }
  }

  const sortedValid = [...validValues].sort((a, b) => a - b);

  let mean: number | null = null;
  let trimmedMean: number | null = null;
  let stdDev: number | null = null;
  let cvPct: number | null = null;
  if (validValues.length > 0) {
    mean = validValues.reduce((acc, v) => acc + v, 0) / validValues.length;
    if (validValues.length >= 2) {
      const variance =
        validValues.reduce((acc, v) => acc + (v - mean!) * (v - mean!), 0) /
        validValues.length;
      stdDev = Math.sqrt(variance);
      cvPct = mean > 0 ? (stdDev / mean) * 100 : null;
    }
    if (sortedValid.length >= 3) {
      const trim = Math.max(1, Math.floor(sortedValid.length * 0.05));
      const inner = sortedValid.slice(trim, sortedValid.length - trim);
      trimmedMean =
        inner.length > 0
          ? inner.reduce((acc, v) => acc + v, 0) / inner.length
          : mean;
    } else {
      trimmedMean = mean;
    }
  }

  const median = computePercentile(sortedValid, 0.5);
  const p25 = computePercentile(sortedValid, 0.25);
  const p75 = computePercentile(sortedValid, 0.75);
  const p90 = computePercentile(sortedValid, 0.9);
  const iqr = p25 !== null && p75 !== null ? p75 - p25 : null;
  const rangeMs = best !== null && worst !== null ? worst - best : null;

  let bestMo3: AvgResult = null;
  let currentMo3: AvgResult = null;
  let bestAo5: AvgResult = null;
  let bestAo12: AvgResult = null;
  let bestAo25: AvgResult = null;
  let bestAo50: AvgResult = null;
  let bestAo100: AvgResult = null;
  let currentAo5: AvgResult = null;
  let currentAo12: AvgResult = null;
  let currentAo25: AvgResult = null;
  let currentAo50: AvgResult = null;
  let currentAo100: AvgResult = null;

  for (let i = 0; i < ordered.length; i++) {
    if (i >= 2) {
      const mo3 = computeMeanOf3(ordered.slice(i - 2, i + 1));
      currentMo3 = mo3;
      if (isBetterAvg(mo3, bestMo3)) bestMo3 = mo3;
    }
    if (i >= 4) {
      const ao5 = computeWcaAverage(ordered.slice(i - 4, i + 1));
      currentAo5 = ao5;
      if (isBetterAvg(ao5, bestAo5)) bestAo5 = ao5;
    }
    if (i >= 11) {
      const ao12 = computeWcaAverage(ordered.slice(i - 11, i + 1));
      currentAo12 = ao12;
      if (isBetterAvg(ao12, bestAo12)) bestAo12 = ao12;
    }
    if (i >= 24) {
      const ao25 = computeWcaAverage(ordered.slice(i - 24, i + 1));
      currentAo25 = ao25;
      if (isBetterAvg(ao25, bestAo25)) bestAo25 = ao25;
    }
    if (i >= 49) {
      const ao50 = computeWcaAverage(ordered.slice(i - 49, i + 1));
      currentAo50 = ao50;
      if (isBetterAvg(ao50, bestAo50)) bestAo50 = ao50;
    }
    if (i >= 99) {
      const ao100 = computeWcaAverage(ordered.slice(i - 99, i + 1));
      currentAo100 = ao100;
      if (isBetterAvg(ao100, bestAo100)) bestAo100 = ao100;
    }
  }

  return {
    count,
    validCount: validValues.length,
    dnfCount,
    best,
    worst,
    rangeMs,
    bestSolveId,
    bestMo3,
    currentMo3,
    bestAo5,
    bestAo12,
    bestAo25,
    bestAo50,
    bestAo100,
    currentAo5,
    currentAo12,
    currentAo25,
    currentAo50,
    currentAo100,
    mean,
    trimmedMean,
    stdDev,
    cvPct,
    median,
    p25,
    p75,
    p90,
    iqr,
    totalSolveTimeMs,
  };
}

export function computeProgressionSeries(
  solves: ReadonlyArray<SolveRecord>,
): ProgressionPoint[] {
  const ordered = sortSolvesChronological(solves);
  let runningBest = Infinity;

  return ordered.map((s, i) => {
    const ms = effectiveMs(s);
    const isPb = ms !== null && ms < runningBest;
    if (ms !== null && ms < runningBest) {
      runningBest = ms;
    }

    const ao5 = i >= 4 ? computeWcaAverage(ordered.slice(i - 4, i + 1)) : null;
    const ao12 = i >= 11 ? computeWcaAverage(ordered.slice(i - 11, i + 1)) : null;
    const ao50 = i >= 49 ? computeWcaAverage(ordered.slice(i - 49, i + 1)) : null;

    return {
      index: i + 1,
      id: s.id,
      singleMs: ms,
      penalty: s.penalty,
      rawMs: s.rawMs,
      ao5,
      ao12,
      ao50,
      isPb,
      scramble: s.scramble,
      timestamp: s.timestamp,
    };
  });
}

export function computePersonalBestHistory(
  solves: ReadonlyArray<SolveRecord>,
): PersonalBestHistory {
  const ordered = sortSolvesChronological(solves);
  const records: PersonalBestRecord[] = [];
  let runningBest = Infinity;
  let biggestDropMs: number | null = null;

  ordered.forEach((s, idx) => {
    const ms = effectiveMs(s);
    if (ms === null || ms >= runningBest) return;
    const dropMs = Number.isFinite(runningBest) ? runningBest - ms : null;
    if (dropMs !== null && (biggestDropMs === null || dropMs > biggestDropMs)) {
      biggestDropMs = dropMs;
    }
    runningBest = ms;
    records.push({
      index: idx + 1,
      id: s.id,
      ms,
      timestamp: s.timestamp,
      dropMs,
      penalty: s.penalty,
      scramble: s.scramble,
    });
  });

  return {
    records,
    biggestDropMs,
    lastPbTimestamp: records.length > 0 ? records[records.length - 1].timestamp : null,
  };
}

export function computeDistributionBuckets(
  solves: ReadonlyArray<SolveRecord>,
  maxOrExactBuckets = 8,
  exact = false,
): DistributionBucket[] {
  const valid = solves
    .map((s) => effectiveMs(s))
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);

  if (valid.length === 0) return [];

  const min = valid[0];
  const max = valid[valid.length - 1];

  if (valid.length === 1 || max - min < 10) {
    return [
      {
        label: formatTime(min, 1),
        minMs: min,
        maxMs: max,
        count: valid.length,
      },
    ];
  }

  const bucketCount = exact
    ? Math.max(3, Math.min(32, Math.round(maxOrExactBuckets)))
    : Math.max(3, Math.min(maxOrExactBuckets, Math.ceil(Math.sqrt(valid.length) * 1.4)));
  const step = (max - min) / bucketCount;

  const buckets: DistributionBucket[] = Array.from({ length: bucketCount }, (_, i) => {
    const lo = min + i * step;
    const hi = i === bucketCount - 1 ? max : min + (i + 1) * step;
    return {
      label: formatTime(lo, 1),
      minMs: lo,
      maxMs: hi,
      count: 0,
    };
  });

  for (const v of valid) {
    const rawIdx = Math.floor((v - min) / step);
    const idx = Math.max(0, Math.min(bucketCount - 1, rawIdx));
    buckets[idx].count++;
  }

  return buckets;
}

export function computePracticeHeatmap(
  solves: ReadonlyArray<SolveRecord>,
  weekCount: number = 0,
  nowDate: Date = new Date(),
): PracticeHeatmapData {
  const counts = new Map<string, number>();
  const dayTimes = new Map<string, number[]>();
  let earliestMs: number | null = null;

  for (const s of solves) {
    if (!Number.isFinite(s.timestamp)) continue;
    const key = toLocalDateKey(new Date(s.timestamp));
    counts.set(key, (counts.get(key) ?? 0) + 1);
    const eff = effectiveMs(s);
    if (eff !== null) {
      const list = dayTimes.get(key);
      if (list) list.push(eff);
      else dayTimes.set(key, [eff]);
    }
    if (earliestMs === null || s.timestamp < earliestMs) {
      earliestMs = s.timestamp;
    }
  }

  const today = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const todayKey = toLocalDateKey(today);
  const isFullHistory = weekCount <= 0;

  // Align grid end to Sunday of the current week
  const endWeekStart = new Date(today);
  endWeekStart.setDate(today.getDate() - today.getDay());

  let resolvedWeeks: number;
  if (isFullHistory) {
    if (earliestMs !== null) {
      const firstDate = new Date(earliestMs);
      const firstDay = new Date(firstDate.getFullYear(), firstDate.getMonth(), firstDate.getDate());
      const firstWeekStart = new Date(firstDay);
      firstWeekStart.setDate(firstDay.getDate() - firstDay.getDay());
      const diffWeeks = Math.floor((endWeekStart.getTime() - firstWeekStart.getTime()) / (7 * 86400000)) + 1;
      // Show full history clamped cleanly to at least 12 weeks when small? Actually start at the earliest week (min 1)
      // so there isn't confusing empty space if someone only just started, capped at 520 weeks (10 years) for safety.
      resolvedWeeks = Math.max(1, Math.min(520, diffWeeks));
    } else {
      resolvedWeeks = 12;
    }
  } else {
    resolvedWeeks = Math.max(1, Math.min(520, Math.round(weekCount)));
  }

  const start = new Date(endWeekStart);
  start.setDate(endWeekStart.getDate() - (resolvedWeeks - 1) * 7);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabels: PracticeMonthLabel[] = [];
  let prevMonthKey = '';
  let maxCount = 0;
  let activeDays = 0;
  let totalSolvesInWindow = 0;
  const rawWeeks: Array<
    Array<{
      dateKey: string;
      label: string;
      count: number;
      bestMs: number | null;
      meanMs: number | null;
      isToday: boolean;
      isFuture: boolean;
    }>
  > = [];

  for (let w = 0; w < resolvedWeeks; w++) {
    const weekStart = new Date(start);
    weekStart.setDate(start.getDate() + w * 7);
    const mKey = `${weekStart.getFullYear()}-${weekStart.getMonth()}`;
    if (mKey !== prevMonthKey) {
      const showYear =
        monthLabels.length === 0 || weekStart.getMonth() === 0;
      const shortYear = String(weekStart.getFullYear()).slice(-2);
      monthLabels.push({
        weekIndex: w,
        label: showYear ? `${monthNames[weekStart.getMonth()]} '${shortYear}` : monthNames[weekStart.getMonth()],
      });
      prevMonthKey = mKey;
    }

    const week: Array<{
      dateKey: string;
      label: string;
      count: number;
      bestMs: number | null;
      meanMs: number | null;
      isToday: boolean;
      isFuture: boolean;
    }> = [];
    for (let d = 0; d < 7; d++) {
      const cellDate = new Date(start);
      cellDate.setDate(start.getDate() + w * 7 + d);
      const dateKey = toLocalDateKey(cellDate);
      const isFuture = cellDate.getTime() > today.getTime();
      const count = isFuture ? 0 : (counts.get(dateKey) ?? 0);
      const times = isFuture ? undefined : dayTimes.get(dateKey);
      const bestMs = times && times.length > 0 ? Math.min(...times) : null;
      const meanMs =
        times && times.length > 0
          ? times.reduce((acc, v) => acc + v, 0) / times.length
          : null;
      if (count > 0) {
        activeDays++;
        totalSolvesInWindow += count;
        if (count > maxCount) maxCount = count;
      }
      week.push({
        dateKey,
        label: `${formatShortDate(cellDate.getTime())} ${cellDate.getFullYear()}`,
        count,
        bestMs,
        meanMs,
        isToday: dateKey === todayKey,
        isFuture,
      });
    }
    rawWeeks.push(week);
  }

  const levelOf = (count: number): 0 | 1 | 2 | 3 | 4 => {
    if (count <= 0 || maxCount <= 0) return 0;
    const ratio = count / maxCount;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  };

  const weeks: PracticeHeatmapDay[][] = rawWeeks.map((week) =>
    week.map((day) => ({ ...day, level: levelOf(day.count) })),
  );

  // Streaks across ALL saved solve dates
  const allActiveKeys = [...counts.keys()].sort();
  let longestStreak = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const key of allActiveKeys) {
    const [y, m, d] = key.split('-').map(Number);
    const ms = new Date(y, m - 1, d).getTime();
    if (prevMs !== null) {
      const diffDays = Math.round((ms - prevMs) / 86400000);
      run = diffDays === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevMs = ms;
  }

  let currentStreak = 0;
  const cursor = new Date(today);
  if (!counts.has(toLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (counts.has(toLocalDateKey(cursor))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const earliestDateLabel =
    earliestMs !== null
      ? `${formatShortDate(earliestMs)} ${new Date(earliestMs).getFullYear()}`
      : null;
  const latestDateLabel = `${formatShortDate(today.getTime())} ${today.getFullYear()}`;

  return {
    weeks,
    monthLabels,
    activeDays,
    totalSolvesInWindow,
    currentStreak,
    longestStreak,
    maxCount,
    isFullHistory,
    earliestDateLabel,
    latestDateLabel,
  };
}

export function computeSubXMilestones(
  solves: ReadonlyArray<SolveRecord>,
): SubXMilestone[] {
  const valid = solves
    .map((s) => effectiveMs(s))
    .filter((v): v is number => v !== null);
  if (valid.length === 0) return [];

  const minSec = Math.min(...valid) / 1000;
  const maxSec = Math.max(...valid) / 1000;
  const candidates = [5, 7, 8, 10, 12, 15, 18, 20, 25, 30, 35, 40, 45, 60, 90, 120, 180];

  // Pick up to 5 meaningful thresholds spanning the user's solves
  let chosen = candidates.filter((sec) => sec > minSec * 0.9 && sec <= maxSec * 1.15);
  if (chosen.length === 0) {
    const ceilBucket = candidates.find((sec) => sec > maxSec) ?? Math.ceil(maxSec / 10) * 10;
    chosen = [ceilBucket];
  }
  if (chosen.length > 5) {
    const step = (chosen.length - 1) / 4;
    chosen = Array.from({ length: 5 }, (_, i) => chosen[Math.round(i * step)]);
  }

  return chosen.map((sec) => {
    const thresholdMs = sec * 1000;
    const count = valid.filter((v) => v < thresholdMs).length;
    return {
      thresholdMs,
      label: sec >= 60 ? `Sub-${sec / 60}:00` : `Sub-${sec}`,
      count,
      pct: Math.round((count / valid.length) * 100),
    };
  });
}

export function computeTimeOfDayBreakdown(
  solves: ReadonlyArray<SolveRecord>,
): TimeOfDayBucket[] {
  const defs: Array<{ id: TimeOfDayBucket['id']; label: string; hoursLabel: string; match: (h: number) => boolean }> = [
    { id: 'morning', label: 'Morning', hoursLabel: '5am–11am', match: (h) => h >= 5 && h < 12 },
    { id: 'afternoon', label: 'Afternoon', hoursLabel: '12pm–4pm', match: (h) => h >= 12 && h < 17 },
    { id: 'evening', label: 'Evening', hoursLabel: '5pm–9pm', match: (h) => h >= 17 && h < 22 },
    { id: 'night', label: 'Night', hoursLabel: '10pm–4am', match: (h) => h >= 22 || h < 5 },
  ];

  return defs.map((def) => {
    const vals: number[] = [];
    for (const s of solves) {
      const hour = new Date(s.timestamp).getHours();
      if (!def.match(hour)) continue;
      const ms = effectiveMs(s);
      if (ms !== null) vals.push(ms);
    }
    return {
      id: def.id,
      label: def.label,
      hoursLabel: def.hoursLabel,
      count: vals.length,
      meanMs: vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null,
      bestMs: vals.length > 0 ? Math.min(...vals) : null,
    };
  });
}

export function isValidSolveRecord(item: unknown): item is SolveRecord {
  if (!item || typeof item !== 'object') return false;
  const r = item as Record<string, unknown>;
  const eventValid = r.event === '3x3' || r.event === 'fto';
  const penaltyValid = r.penalty === 'ok' || r.penalty === '+2' || r.penalty === 'dnf';
  return (
    typeof r.id === 'string' &&
    r.id.length > 0 &&
    eventValid &&
    typeof r.sessionId === 'string' &&
    typeof r.rawMs === 'number' &&
    Number.isFinite(r.rawMs) &&
    r.rawMs >= 0 &&
    penaltyValid &&
    typeof r.scramble === 'string' &&
    typeof r.timestamp === 'number' &&
    Number.isFinite(r.timestamp)
  );
}

export function sanitizeSolves(raw: unknown): SolveRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isValidSolveRecord);
}

export function loadSolves(): SolveRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SOLVES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeSolves(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveSolves(solves: ReadonlyArray<SolveRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOLVES_STORAGE_KEY, JSON.stringify(solves));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function filterEventSolves(
  solves: ReadonlyArray<SolveRecord>,
  event: PuzzleEvent,
): SolveRecord[] {
  return solves.filter((s) => s.event === event);
}
