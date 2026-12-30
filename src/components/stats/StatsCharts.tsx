import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Trash2 } from 'lucide-react';
import {
  computeDistributionBuckets,
  effectiveMs,
  formatAvg,
  formatShortDate,
  formatTime,
  PersonalBestHistory,
  PracticeHeatmapData,
  ProgressionPoint,
  toLocalDateKey,
} from '../../core/stats';
import {
  DecimalPrecision,
  SolveRecord,
  StatsChartStyle,
  StatsColorScheme,
} from '../../types/app';

export interface StatsPalette {
  primary: string;
  primarySoft: string;
  pb: string;
  pbSoft: string;
  median: string;
  solveLine: string;
  ao12: string;
  ao50: string;
  heat: readonly [string, string, string, string, string];
}

export function getStatsPalette(scheme: StatsColorScheme): StatsPalette {
  if (scheme === 'theme') {
    return {
      primary: 'var(--ot-accent)',
      primarySoft: 'color-mix(in srgb, var(--ot-accent) 20%, transparent)',
      pb: 'var(--ot-ready)',
      pbSoft: 'color-mix(in srgb, var(--ot-ready) 18%, transparent)',
      median: 'var(--ot-hold)',
      solveLine: 'color-mix(in srgb, var(--ot-text) 48%, transparent)',
      ao12: 'var(--ot-ready)',
      ao50: 'var(--ot-hold)',
      heat: [
        'color-mix(in srgb, var(--ot-surface-muted) 90%, transparent)',
        'color-mix(in srgb, var(--ot-accent) 30%, transparent)',
        'color-mix(in srgb, var(--ot-accent) 52%, transparent)',
        'color-mix(in srgb, var(--ot-accent) 76%, transparent)',
        'var(--ot-accent)',
      ],
    };
  }
  if (scheme === 'mono') {
    return {
      primary: 'var(--ot-text)',
      primarySoft: 'color-mix(in srgb, var(--ot-text) 14%, transparent)',
      pb: 'var(--ot-text)',
      pbSoft: 'color-mix(in srgb, var(--ot-text) 12%, transparent)',
      median: 'var(--ot-text-muted)',
      solveLine: 'color-mix(in srgb, var(--ot-text) 42%, transparent)',
      ao12: 'color-mix(in srgb, var(--ot-text) 78%, transparent)',
      ao50: 'var(--ot-text-muted)',
      heat: [
        'color-mix(in srgb, var(--ot-surface-muted) 90%, transparent)',
        'color-mix(in srgb, var(--ot-text) 24%, transparent)',
        'color-mix(in srgb, var(--ot-text) 44%, transparent)',
        'color-mix(in srgb, var(--ot-text) 70%, transparent)',
        'var(--ot-text)',
      ],
    };
  }
  return {
    primary: '#60a5fa',
    primarySoft: 'rgba(96, 165, 250, 0.22)',
    pb: '#4ade80',
    pbSoft: 'rgba(74, 222, 128, 0.16)',
    median: '#f59e0b',
    solveLine: 'rgba(148, 163, 184, 0.58)',
    ao12: '#4ade80',
    ao50: '#f59e0b',
    heat: [
      'rgba(148, 163, 184, 0.14)',
      '#1e3a5f',
      '#2563a8',
      '#4f9cf0',
      '#93c5fd',
    ],
  };
}

function buildPath(
  points: ReadonlyArray<{ x: number; y: number } | null>,
  style: StatsChartStyle,
): string {
  const segments: Array<Array<{ x: number; y: number }>> = [];
  let current: Array<{ x: number; y: number }> = [];
  for (const pt of points) {
    if (!pt) {
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
      continue;
    }
    current.push(pt);
  }
  if (current.length > 0) segments.push(current);

  const parts: string[] = [];
  for (const seg of segments) {
    if (seg.length === 1) {
      parts.push(`M${seg[0].x.toFixed(1)},${seg[0].y.toFixed(1)}`);
      continue;
    }
    if (style === 'step') {
      let d = `M${seg[0].x.toFixed(1)},${seg[0].y.toFixed(1)}`;
      for (let i = 1; i < seg.length; i++) {
        d += ` H${seg[i].x.toFixed(1)} V${seg[i].y.toFixed(1)}`;
      }
      parts.push(d);
      continue;
    }
    if (style === 'area') {
      let d = `M${seg[0].x.toFixed(1)},${seg[0].y.toFixed(1)}`;
      for (let i = 0; i < seg.length - 1; i++) {
        const p0 = seg[Math.max(0, i - 1)];
        const p1 = seg[i];
        const p2 = seg[i + 1];
        const p3 = seg[Math.min(seg.length - 1, i + 2)];
        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;
        d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
      }
      parts.push(d);
      continue;
    }
    let d = `M${seg[0].x.toFixed(1)},${seg[0].y.toFixed(1)}`;
    for (let i = 1; i < seg.length; i++) {
      d += ` L${seg[i].x.toFixed(1)},${seg[i].y.toFixed(1)}`;
    }
    parts.push(d);
  }
  return parts.join(' ');
}

function buildAreaFill(
  points: ReadonlyArray<{ x: number; y: number } | null>,
  baselineY: number,
  style: StatsChartStyle,
): string {
  const valid = points.filter((p): p is { x: number; y: number } => p !== null);
  if (valid.length < 2) return '';
  const line = buildPath(valid, style);
  const first = valid[0];
  const last = valid[valid.length - 1];
  return `${line} L${last.x.toFixed(1)},${baselineY.toFixed(1)} L${first.x.toFixed(1)},${baselineY.toFixed(1)} Z`;
}

export function RecentSolvesChart({
  series,
  decimals,
  chartStyle,
  palette,
}: {
  series: ReadonlyArray<ProgressionPoint>;
  decimals: DecimalPrecision;
  chartStyle: StatsChartStyle;
  palette: StatsPalette;
}) {
  const [showSingle, setShowSingle] = useState(true);
  const [showAo5, setShowAo5] = useState(true);
  const [showAo12, setShowAo12] = useState(false);
  const [showAo50, setShowAo50] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const validValues = useMemo(() => {
    const vals: number[] = [];
    for (const p of series) {
      if (showSingle && p.singleMs !== null) vals.push(p.singleMs);
      if (showAo5 && typeof p.ao5 === 'number') vals.push(p.ao5);
      if (showAo12 && typeof p.ao12 === 'number') vals.push(p.ao12);
      if (showAo50 && typeof p.ao50 === 'number') vals.push(p.ao50);
    }
    return vals;
  }, [series, showSingle, showAo5, showAo12, showAo50]);

  if (series.length === 0 || validValues.length === 0) {
    return (
      <div className="mt-4 flex h-48 items-center justify-center rounded-lg border border-dashed border-[var(--ot-border)] text-center px-4">
        <p className="text-xs text-[var(--ot-text-muted)]">
          Record solves to populate the recent solves graph.
        </p>
      </div>
    );
  }

  const W = 680;
  const H = 216;
  const padL = 44;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const baselineY = padT + innerH;

  const rawMin = Math.min(...validValues);
  const rawMax = Math.max(...validValues);
  const span = Math.max(800, rawMax - rawMin);
  const minY = Math.max(0, rawMin - span * 0.12);
  const maxY = rawMax + span * 0.1;
  const ySpan = Math.max(1, maxY - minY);

  const xOf = (i: number) =>
    series.length <= 1 ? padL + innerW / 2 : padL + (i / (series.length - 1)) * innerW;
  const yOf = (ms: number) => padT + innerH - ((ms - minY) / ySpan) * innerH;

  const yTicks = [0, 0.33, 0.66, 1].map((t) => {
    const ms = minY + t * ySpan;
    return { ms, y: yOf(ms) };
  });

  const xTickIndices = Array.from(
    new Set(
      series.length <= 5
        ? series.map((_, i) => i)
        : [0, Math.floor((series.length - 1) * 0.33), Math.floor((series.length - 1) * 0.66), series.length - 1],
    ),
  );

  const singleCoords = series.map((p, i) => (p.singleMs !== null ? { x: xOf(i), y: yOf(p.singleMs) } : null));
  const ao5Coords = series.map((p, i) => (typeof p.ao5 === 'number' ? { x: xOf(i), y: yOf(p.ao5) } : null));
  const ao12Coords = series.map((p, i) => (typeof p.ao12 === 'number' ? { x: xOf(i), y: yOf(p.ao12) } : null));
  const ao50Coords = series.map((p, i) => (typeof p.ao50 === 'number' ? { x: xOf(i), y: yOf(p.ao50) } : null));
  const hovered = hoverIdx !== null ? series[hoverIdx] ?? null : null;

  return (
    <div className="mt-3">
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-[210px] select-none"
          role="img"
          aria-label="Recent solves area chart"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padL}
                y1={tick.y}
                x2={W - padR}
                y2={tick.y}
                stroke="var(--ot-border)"
                strokeWidth="0.8"
                strokeDasharray="2 4"
                opacity="0.6"
              />
              <text
                x={padL - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                fill="var(--ot-text-muted)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {formatTime(tick.ms, 0)}
              </text>
            </g>
          ))}

          {xTickIndices.map((idx) => (
            <g key={`xt-${idx}`}>
              <line
                x1={xOf(idx)}
                y1={padT}
                x2={xOf(idx)}
                y2={baselineY}
                stroke="var(--ot-border)"
                strokeWidth="0.7"
                strokeDasharray="2 4"
                opacity="0.35"
              />
              <text
                x={xOf(idx)}
                y={H - 7}
                textAnchor="middle"
                fill="var(--ot-text-muted)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {series[idx].index}
              </text>
            </g>
          ))}

          {showSingle && chartStyle === 'area' && (
            <path d={buildAreaFill(singleCoords, baselineY, 'area')} fill={palette.primarySoft} opacity="0.45" />
          )}
          {showSingle && (
            <path
              d={buildPath(singleCoords, chartStyle)}
              fill="none"
              stroke={palette.solveLine}
              strokeWidth="1.8"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {showAo5 && (
            <path
              d={buildPath(ao5Coords, chartStyle)}
              fill="none"
              stroke={palette.primary}
              strokeWidth="2.3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {showAo12 && (
            <path
              d={buildPath(ao12Coords, chartStyle)}
              fill="none"
              stroke={palette.ao12}
              strokeWidth="2.1"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {showAo50 && (
            <path
              d={buildPath(ao50Coords, chartStyle)}
              fill="none"
              stroke={palette.ao50}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {hoverIdx !== null && (
            <line
              x1={xOf(hoverIdx)}
              y1={padT}
              x2={xOf(hoverIdx)}
              y2={baselineY}
              stroke={palette.primary}
              strokeWidth="1"
              strokeDasharray="2 3"
              opacity="0.7"
            />
          )}

          {showSingle &&
            hoverIdx !== null &&
            series[hoverIdx]?.singleMs !== null && (
              <circle
                cx={xOf(hoverIdx)}
                cy={yOf(series[hoverIdx].singleMs!)}
                r="4"
                fill={series[hoverIdx].isPb ? palette.pb : palette.primary}
                stroke="var(--ot-bg)"
                strokeWidth="1.5"
              />
            )}

          {series.map((p, i) => {
            const colW = series.length <= 1 ? innerW : innerW / Math.max(1, series.length - 1);
            return (
              <rect
                key={`hit-${p.id}`}
                x={Math.max(padL, xOf(i) - colW / 2)}
                y={padT}
                width={colW}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          {[
            { label: 'Solves', active: showSingle, toggle: () => setShowSingle((v) => !v), color: palette.solveLine },
            { label: 'AO5', active: showAo5, toggle: () => setShowAo5((v) => !v), color: palette.primary },
            { label: 'AO12', active: showAo12, toggle: () => setShowAo12((v) => !v), color: palette.ao12 },
            { label: 'AO50', active: showAo50, toggle: () => setShowAo50((v) => !v), color: palette.ao50 },
          ].map((s) => (
            <button
              key={s.label}
              type="button"
              aria-pressed={s.active}
              onClick={s.toggle}
              className={`inline-flex items-center gap-1.5 font-medium transition-opacity cursor-pointer ${
                s.active ? 'text-[var(--ot-text)] opacity-100' : 'text-[var(--ot-text-muted)] opacity-45 hover:opacity-80'
              }`}
            >
              <span aria-hidden="true" className="h-[3px] w-3 rounded-full" style={{ backgroundColor: s.color }} />
              <span>{s.label}</span>
            </button>
          ))}
        </div>

        <div className="font-mono font-tabular text-[var(--ot-text-muted)] min-h-[16px]">
          {hovered ? (
            <span>
              #{hovered.index}{' '}
              <strong className="text-[var(--ot-text)]">
                {hovered.penalty === 'dnf' ? 'DNF' : formatTime(hovered.singleMs, decimals, hovered.penalty)}
              </strong>
              {hovered.ao5 !== null && <> · Ao5 {formatAvg(hovered.ao5, decimals)}</>}
            </span>
          ) : (
            <span>Hover chart to inspect</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function PersonalBestsChart({
  history,
  totalSolves,
  decimals,
  palette,
}: {
  history: PersonalBestHistory;
  totalSolves: number;
  decimals: DecimalPrecision;
  palette: StatsPalette;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const { records } = history;

  if (records.length === 0) {
    return (
      <div className="mt-4 flex h-48 items-center justify-center rounded-lg border border-dashed border-[var(--ot-border)] text-center px-4">
        <p className="text-xs text-[var(--ot-text-muted)]">
          Set your first valid solve to start tracking personal best milestones.
        </p>
      </div>
    );
  }

  const W = 680;
  const H = 212;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const baselineY = padT + innerH;

  const times = records.map((r) => r.ms);
  const minVal = Math.min(...times);
  const maxVal = Math.max(...times);
  const span = Math.max(1000, maxVal - minVal);
  const minY = Math.max(0, minVal - span * 0.14);
  const maxY = maxVal + span * 0.1;
  const ySpan = Math.max(1, maxY - minY);

  const maxIdx = Math.max(2, totalSolves);
  const xOfIndex = (solveIdx: number) =>
    records.length === 1
      ? padL + innerW / 2
      : padL + ((solveIdx - 1) / Math.max(1, maxIdx - 1)) * innerW;
  const yOf = (ms: number) => padT + innerH - ((ms - minY) / ySpan) * innerH;

  const yTicks = [0, 0.33, 0.66, 1].map((t) => {
    const ms = minY + t * ySpan;
    return { ms, y: yOf(ms) };
  });

  // Step path extending flat to latest solve index
  const stepPoints = records.map((r) => ({ x: xOfIndex(r.index), y: yOf(r.ms) }));
  if (records.length > 1 && totalSolves > records[records.length - 1].index) {
    stepPoints.push({ x: xOfIndex(totalSolves), y: yOf(records[records.length - 1].ms) });
  }
  const linePath = buildPath(stepPoints, 'step');
  const areaPath =
    stepPoints.length >= 2
      ? `${linePath} L${stepPoints[stepPoints.length - 1].x.toFixed(1)},${baselineY.toFixed(1)} L${stepPoints[0].x.toFixed(1)},${baselineY.toFixed(1)} Z`
      : '';

  const labelIndices =
    records.length <= 3
      ? records.map((_, i) => i)
      : [0, Math.floor((records.length - 1) / 2), records.length - 1];

  const hovered = hoverIdx !== null ? records[hoverIdx] ?? null : null;

  return (
    <div className="mt-3">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[206px] select-none"
        role="img"
        aria-label="Personal best progression chart"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padL}
              y1={tick.y}
              x2={W - padR}
              y2={tick.y}
              stroke="var(--ot-border)"
              strokeWidth="0.8"
              strokeDasharray="2 4"
              opacity="0.55"
            />
            <text
              x={padL - 8}
              y={tick.y + 3.5}
              textAnchor="end"
              fill="var(--ot-text-muted)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {formatTime(tick.ms, 0)}
            </text>
          </g>
        ))}

        {areaPath && <path d={areaPath} fill={palette.pbSoft} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={palette.pb}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        )}

        {records.map((rec, i) => {
          const cx = xOfIndex(rec.index);
          const cy = yOf(rec.ms);
          const isHov = hoverIdx === i;
          return (
            <g key={rec.id} onMouseEnter={() => setHoverIdx(i)} className="cursor-pointer">
              <circle cx={cx} cy={cy} r="10" fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isHov ? 5.5 : 4}
                fill={palette.pb}
                stroke="var(--ot-bg)"
                strokeWidth="1.5"
              />
            </g>
          );
        })}

        {labelIndices.map((idx) => {
          const rec = records[idx];
          return (
            <text
              key={`dt-${rec.id}`}
              x={xOfIndex(rec.index)}
              y={H - 7}
              textAnchor={idx === 0 ? 'start' : idx === records.length - 1 ? 'end' : 'middle'}
              fill="var(--ot-text-muted)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {formatShortDate(rec.timestamp)}
            </text>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ot-text-muted)] font-tabular">
        {hovered ? (
          <span className="font-mono">
            #{hovered.index} · <strong style={{ color: palette.pb }}>{formatTime(hovered.ms, decimals)}</strong>
            {hovered.dropMs !== null && ` (−${formatTime(hovered.dropMs, decimals)})`} · {formatShortDate(hovered.timestamp)}
          </span>
        ) : (
          <span>
            {history.biggestDropMs !== null
              ? `Biggest drop: −${formatTime(history.biggestDropMs, decimals)}`
              : 'Initial record established'}
          </span>
        )}
        <span>{records.length} {records.length === 1 ? 'record' : 'records'}</span>
      </div>
    </div>
  );
}

export function DistributionHistogram({
  solves,
  median,
  binCount,
  showMedianLine,
  decimals,
  palette,
}: {
  solves: ReadonlyArray<SolveRecord>;
  median: number | null;
  binCount: number; // 0 = auto
  showMedianLine: boolean;
  decimals: DecimalPrecision;
  palette: StatsPalette;
}) {
  const buckets = useMemo(
    () =>
      binCount > 0
        ? computeDistributionBuckets(solves, binCount, true)
        : computeDistributionBuckets(solves, 14, false),
    [solves, binCount],
  );
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (buckets.length === 0) {
    return (
      <div className="mt-4 flex h-48 items-center justify-center rounded-lg border border-dashed border-[var(--ot-border)] text-center px-4">
        <p className="text-xs text-[var(--ot-text-muted)]">No distribution data yet.</p>
      </div>
    );
  }

  const validTotal = buckets.reduce((acc, b) => acc + b.count, 0);
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));
  const minMs = buckets[0].minMs;
  const maxMs = buckets[buckets.length - 1].maxMs;
  const spanMs = Math.max(1, maxMs - minMs);

  const W = 680;
  const H = 204;
  const padL = 32;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const baselineY = padT + innerH;

  const yTicks = maxCount <= 4
    ? Array.from({ length: maxCount + 1 }, (_, i) => i)
    : [0, Math.round(maxCount / 2), maxCount];

  const medianX =
    median !== null && showMedianLine
      ? padL + Math.max(0, Math.min(1, (median - minMs) / spanMs)) * innerW
      : null;

  const barSlotW = innerW / buckets.length;
  const barW = Math.max(4, barSlotW * (buckets.length > 16 ? 0.72 : 0.78));
  const hovered = hoverIdx !== null ? buckets[hoverIdx] ?? null : null;

  return (
    <div className="mt-3">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[196px] select-none"
        role="img"
        aria-label="Solve time distribution histogram"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {yTicks.map((tick) => {
          const y = baselineY - (tick / maxCount) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="var(--ot-border)"
                strokeWidth="0.8"
                strokeDasharray="2 4"
                opacity="0.55"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--ot-text-muted)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {buckets.map((bin, i) => {
          const barH = bin.count === 0 ? 0 : Math.max(4, (bin.count / maxCount) * innerH);
          const x = padL + i * barSlotW + (barSlotW - barW) / 2;
          const y = baselineY - barH;
          const isHov = hoverIdx === i;
          return (
            <g key={`${bin.label}-${i}`} onMouseEnter={() => setHoverIdx(i)}>
              <rect
                x={padL + i * barSlotW}
                y={padT}
                width={barSlotW}
                height={innerH}
                fill="transparent"
              />
              {barH > 0 && (
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx="2"
                  fill={isHov ? palette.pb : palette.primary}
                  opacity={isHov ? 1 : 0.88}
                />
              )}
            </g>
          );
        })}

        {medianX !== null && (
          <line
            x1={medianX}
            y1={padT}
            x2={medianX}
            y2={baselineY}
            stroke={palette.median}
            strokeWidth="2.2"
            strokeDasharray="5 4"
          />
        )}

        {[0, 0.5, 1].map((frac, idx) => {
          const ms = minMs + frac * spanMs;
          const x = padL + frac * innerW;
          return (
            <text
              key={idx}
              x={x}
              y={H - 7}
              textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'}
              fill="var(--ot-text-muted)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {formatTime(ms, 0)}
            </text>
          );
        })}
      </svg>

      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--ot-text-muted)] font-mono font-tabular">
        <span>
          {hovered
            ? `${formatTime(hovered.minMs, 1)}–${formatTime(hovered.maxMs, 1)}: ${hovered.count} (${Math.round((hovered.count / Math.max(1, validTotal)) * 100)}%)`
            : `${validTotal} solves in ${buckets.length} bands`}
        </span>
        {median !== null && showMedianLine && (
          <span style={{ color: palette.median }}>median {formatTime(median, decimals)}</span>
        )}
      </div>
    </div>
  );
}

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export function PracticeHeatmap({
  data,
  palette,
  solves = [],
  decimals = 2,
  bestSolveId = null,
  onTogglePenalty,
  onDeleteSolve,
  onExpandScramble,
}: {
  data: PracticeHeatmapData;
  palette: StatsPalette;
  solves?: ReadonlyArray<SolveRecord>;
  decimals?: DecimalPrecision;
  bestSolveId?: string | null;
  onTogglePenalty?: (id: string, penalty: '+2' | 'dnf') => void;
  onDeleteSolve?: (id: string) => void;
  onExpandScramble?: (scramble: string) => void;
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll wide full-history calendars to the latest week
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = el.scrollWidth;
  }, [data.weeks.length]);

  const solvesByDay = useMemo(() => {
    const map = new Map<string, SolveRecord[]>();
    for (const s of solves) {
      if (!Number.isFinite(s.timestamp)) continue;
      const key = toLocalDateKey(new Date(s.timestamp));
      const existing = map.get(key);
      if (existing) existing.push(s);
      else map.set(key, [s]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.timestamp - a.timestamp);
    }
    return map;
  }, [solves]);

  const activeKey = hoveredKey ?? selectedKey;

  const findDay = (key: string | null) => {
    if (!key) return null;
    for (const w of data.weeks) {
      for (const d of w) {
        if (d.dateKey === key) return d;
      }
    }
    return null;
  };

  const todayDay = useMemo(() => {
    for (let wi = data.weeks.length - 1; wi >= 0; wi--) {
      for (let di = data.weeks[wi].length - 1; di >= 0; di--) {
        if (data.weeks[wi][di].isToday) return data.weeks[wi][di];
      }
    }
    return null;
  }, [data]);

  const displayDay = findDay(activeKey) ?? todayDay;
  const pinnedDay = findDay(selectedKey);
  const pinnedSolves = pinnedDay ? (solvesByDay.get(pinnedDay.dateKey) ?? []) : [];

  const monthByWeek = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of data.monthLabels) {
      map.set(m.weekIndex, m.label);
    }
    return map;
  }, [data.monthLabels]);

  const cellStepPx = 22; // 18px cell + 4px gap
  const weekColWidth = 18;
  const weekGap = 4;

  const handleJumpToday = () => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
    if (todayDay) setSelectedKey(todayDay.dateKey);
  };

  return (
    <div className="mt-2">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ot-text-muted)] font-tabular">
        <p>
          {displayDay ? (
            <>
              <span className="font-medium text-[var(--ot-text)]">{displayDay.label}</span>
              {' · '}
              {displayDay.count} {displayDay.count === 1 ? 'solve' : 'solves'}
              {displayDay.bestMs !== null && (
                <>
                  {' · '}
                  <span style={{ color: palette.pb }}>best {formatTime(displayDay.bestMs, decimals)}</span>
                </>
              )}
              {displayDay.meanMs !== null && (
                <>{' · '}mean {formatTime(displayDay.meanMs, decimals)}</>
              )}
            </>
          ) : (
            `${data.totalSolvesInWindow} solves across ${data.activeDays} active days`
          )}
        </p>

        <div className="flex items-center gap-3 text-[11px]">
          {data.earliestDateLabel && (
            <span>
              {data.isFullHistory ? 'All history' : `Last ${data.weeks.length}w`} · {data.earliestDateLabel} – {data.latestDateLabel}
            </span>
          )}
          {data.weeks.length > 16 && (
            <button
              type="button"
              onClick={handleJumpToday}
              className="font-semibold hover:underline cursor-pointer"
              style={{ color: palette.primary }}
            >
              Latest
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        {/* Weekday axis */}
        <div className="flex flex-col gap-1 pt-5 shrink-0 select-none" aria-hidden="true">
          {WEEKDAY_LABELS.map((lbl, idx) => (
            <span
              key={idx}
              className="flex h-[18px] w-4 items-center justify-center text-[10px] font-medium text-[var(--ot-text-muted)]"
            >
              {lbl}
            </span>
          ))}
        </div>

        {/* Scrollable full-history grid */}
        <div
          ref={scrollRef}
          className="overflow-x-auto ot-thin-scroll pb-2 flex-1 min-w-0"
          onMouseLeave={() => setHoveredKey(null)}
        >
          <div className="inline-block min-w-max">
            {/* Month / year labels */}
            <div className="relative mb-1 h-4" style={{ width: `${data.weeks.length * cellStepPx}px` }}>
              {data.monthLabels.map((m, i) => {
                const next = data.monthLabels[i + 1];
                // Skip cramped month label if adjacent label is < 2 weeks away
                if (next && next.weekIndex - m.weekIndex < 2) return null;
                return (
                  <span
                    key={`${m.weekIndex}-${m.label}`}
                    className="absolute top-0 text-[10px] font-medium text-[var(--ot-text-muted)] whitespace-nowrap"
                    style={{ left: `${m.weekIndex * (weekColWidth + weekGap)}px` }}
                  >
                    {m.label}
                  </span>
                );
              })}
            </div>

            <div className="inline-flex gap-1">
              {data.weeks.map((week, wIdx) => (
                <div
                  key={wIdx}
                  className="flex flex-col gap-1"
                  title={monthByWeek.get(wIdx) ?? undefined}
                >
                  {week.map((day) => {
                    const isPinned = selectedKey === day.dateKey;
                    const isFocused = displayDay?.dateKey === day.dateKey;
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        disabled={day.isFuture}
                        data-date-key={day.dateKey}
                        aria-pressed={isPinned}
                        onClick={() =>
                          setSelectedKey((prev) => (prev === day.dateKey ? null : day.dateKey))
                        }
                        onMouseEnter={() => {
                          if (!day.isFuture) setHoveredKey(day.dateKey);
                        }}
                        aria-label={`${day.label}: ${day.count} solves`}
                        className={`h-[18px] w-[18px] rounded-[4px] transition-transform cursor-pointer disabled:opacity-15 disabled:cursor-default ${
                          isPinned
                            ? 'ring-2 ring-[var(--ot-text)] scale-[1.08]'
                            : isFocused
                              ? 'ring-1 ring-[var(--ot-text)]/70'
                              : ''
                        }`}
                        style={{
                          backgroundColor: day.isFuture ? 'transparent' : palette.heat[day.level],
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ot-text-muted)]">
        <div className="inline-flex items-center gap-1.5">
          <span>Less</span>
          {palette.heat.map((color, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className="h-3 w-3 rounded-[3px]"
              style={{ backgroundColor: color }}
            />
          ))}
          <span>More</span>
          <span className="ml-2 hidden sm:inline opacity-75">· Click any day to view solves</span>
        </div>

        <div className="font-tabular">
          <span>{data.totalSolvesInWindow} solves</span>
          <span aria-hidden="true" className="mx-2 opacity-50">·</span>
          <span>{data.activeDays} active days</span>
          <span aria-hidden="true" className="mx-2 opacity-50">·</span>
          <span>{data.currentStreak}d streak</span>
          <span aria-hidden="true" className="mx-2 opacity-50">·</span>
          <span>best {data.longestStreak}d</span>
        </div>
      </div>

      {/* Selected day solve breakdown */}
      {pinnedDay && (
        <div
          data-testid="practice-day-solves"
          className="mt-4 border-t border-[var(--ot-border)] pt-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="text-xs font-semibold text-[var(--ot-text)] font-tabular">
              {pinnedDay.label}{' '}
              <span className="font-normal text-[var(--ot-text-muted)]">
                ({pinnedSolves.length} {pinnedSolves.length === 1 ? 'solve' : 'solves'})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedKey(null)}
              className="text-[11px] font-medium text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] cursor-pointer"
            >
              Close
            </button>
          </div>

          {pinnedSolves.length === 0 ? (
            <p className="text-xs text-[var(--ot-text-muted)]">
              No solves recorded on {pinnedDay.label}.
            </p>
          ) : (
            <div className="max-h-[240px] overflow-y-auto ot-thin-scroll divide-y divide-[var(--ot-border)]/50">
              {pinnedSolves.map((solve, idx) => {
                const timeStr =
                  solve.penalty === 'dnf'
                    ? 'DNF'
                    : formatTime(effectiveMs(solve), decimals, solve.penalty);
                const clock = new Date(solve.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const isPb = bestSolveId !== null && solve.id === bestSolveId;
                return (
                  <div
                    key={solve.id}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 shrink-0 font-mono text-[11px] text-[var(--ot-text-muted)] font-tabular">
                        {pinnedSolves.length - idx}
                      </span>
                      <span
                        className={`font-mono font-semibold font-tabular whitespace-nowrap ${
                          solve.penalty === 'dnf'
                            ? 'text-[var(--ot-danger)]'
                            : 'text-[var(--ot-text)]'
                        }`}
                        style={isPb && solve.penalty !== 'dnf' ? { color: palette.pb } : undefined}
                      >
                        {timeStr}
                      </span>
                      <span className="hidden sm:inline text-[11px] text-[var(--ot-text-muted)] font-tabular whitespace-nowrap">
                        {clock}
                      </span>
                      {isPb && (
                        <span className="text-[10px] font-semibold" style={{ color: palette.pb }}>
                          PB
                        </span>
                      )}
                      {onExpandScramble ? (
                        <button
                          type="button"
                          onClick={() => onExpandScramble(solve.scramble)}
                          className="inline-flex items-center gap-1 min-w-0 font-mono text-[11px] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] cursor-zoom-in"
                          title="Click to inspect scramble net"
                        >
                          <Maximize2 className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                          <span className="truncate max-w-[320px]">{solve.scramble}</span>
                        </button>
                      ) : (
                        <span className="truncate font-mono text-[11px] text-[var(--ot-text-muted)] max-w-[320px]">
                          {solve.scramble}
                        </span>
                      )}
                    </div>

                    {(onTogglePenalty || onDeleteSolve) && (
                      <div className="inline-flex items-center gap-1 shrink-0">
                        {onTogglePenalty && (
                          <>
                            <button
                              type="button"
                              onClick={() => onTogglePenalty(solve.id, '+2')}
                              aria-pressed={solve.penalty === '+2'}
                              className={`px-1.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                                solve.penalty === '+2'
                                  ? 'bg-[var(--ot-hold)] text-[#1b0b08]'
                                  : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                              }`}
                            >
                              +2
                            </button>
                            <button
                              type="button"
                              onClick={() => onTogglePenalty(solve.id, 'dnf')}
                              aria-pressed={solve.penalty === 'dnf'}
                              className={`px-1.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                                solve.penalty === 'dnf'
                                  ? 'bg-[var(--ot-danger)] text-[#1b0b08]'
                                  : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                              }`}
                            >
                              DNF
                            </button>
                          </>
                        )}
                        {onDeleteSolve && (
                          <button
                            type="button"
                            onClick={() => onDeleteSolve(solve.id)}
                            aria-label="Delete solve"
                            className="p-1 rounded text-[var(--ot-text-muted)] hover:text-[var(--ot-danger)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
