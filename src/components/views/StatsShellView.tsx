import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  Calendar,
  Clock,
  Download,
  Maximize2,
  RotateCcw,
  SlidersHorizontal,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
} from 'lucide-react';
import { ALL_STATS_CARDS, DEFAULT_STATS_PREFERENCES } from '../../core/preferences';
import {
  computePersonalBestHistory,
  computePracticeHeatmap,
  computeProgressionSeries,
  computeSessionStats,
  computeSubXMilestones,
  computeTimeOfDayBreakdown,
  effectiveMs,
  filterSolvesByRange,
  formatAvg,
  formatDurationSummary,
  formatTime,
} from '../../core/stats';
import {
  AppView,
  DecimalPrecision,
  PuzzleEvent,
  SolveRecord,
  StatsCardId,
  StatsChartStyle,
  StatsColorScheme,
  StatsColumns,
  StatsPreferences,
  StatsRange,
} from '../../types/app';
import {
  DistributionHistogram,
  getStatsPalette,
  PersonalBestsChart,
  PracticeHeatmap,
  RecentSolvesChart,
} from '../stats/StatsCharts';

interface StatsShellViewProps {
  activeEvent: PuzzleEvent;
  decimals: DecimalPrecision;
  eventSolves: SolveRecord[];
  statsPreferences: StatsPreferences;
  onUpdateStatsPreferences: (patch: Partial<StatsPreferences>) => void;
  onTogglePenalty: (id: string, penalty: '+2' | 'dnf') => void;
  onDeleteSolve: (id: string) => void;
  onClearEventSolves: (event: PuzzleEvent) => void;
  onNavigate: (view: AppView) => void;
  onExpandScramble: (scramble: string) => void;
  onOpenImport: () => void;
}

const CARD_META: Record<StatsCardId, { label: string; wide?: boolean }> = {
  'best-ever': { label: 'Best ever' },
  'recent-solves': { label: 'Recent solves' },
  'personal-bests': { label: 'Personal bests' },
  distribution: { label: 'Distribution' },
  consistency: { label: 'Consistency' },
  goal: { label: 'Goal' },
  practice: { label: 'Practice heatmap', wide: true },
  'sub-x': { label: 'Sub-X milestones' },
  'time-of-day': { label: 'Time of day', wide: true },
  'solve-log': { label: 'Solve history', wide: true },
};

const RANGE_OPTIONS: ReadonlyArray<{ id: StatsRange; label: string }> = [
  { id: 'all', label: 'All' },
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
  { id: 'last-25', label: 'Last 25' },
  { id: 'last-50', label: 'Last 50' },
  { id: 'last-100', label: 'Last 100' },
];

export function StatsShellView({
  activeEvent,
  decimals,
  eventSolves,
  statsPreferences,
  onUpdateStatsPreferences,
  onTogglePenalty,
  onDeleteSolve,
  onClearEventSolves,
  onNavigate,
  onExpandScramble,
  onOpenImport,
}: StatsShellViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRange, setActiveRange] = useState<StatsRange>(statsPreferences.defaultRange);

  const palette = useMemo(
    () => getStatsPalette(statsPreferences.colorScheme),
    [statsPreferences.colorScheme],
  );

  const rangedSolves = useMemo(
    () => filterSolvesByRange(eventSolves, activeRange),
    [eventSolves, activeRange],
  );
  const stats = useMemo(() => computeSessionStats(rangedSolves), [rangedSolves]);
  const series = useMemo(() => computeProgressionSeries(rangedSolves), [rangedSolves]);
  const pbHistory = useMemo(() => computePersonalBestHistory(rangedSolves), [rangedSolves]);
  const heatmap = useMemo(
    () => computePracticeHeatmap(eventSolves, statsPreferences.heatmapWeeks),
    [eventSolves, statsPreferences.heatmapWeeks],
  );
  const milestones = useMemo(() => computeSubXMilestones(rangedSolves), [rangedSolves]);
  const timeOfDay = useMemo(() => computeTimeOfDayBreakdown(rangedSolves), [rangedSolves]);

  const goalMs = activeEvent === 'fto' ? statsPreferences.goalMsFto : statsPreferences.goalMs3x3;

  const filteredLog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rangedSolves;
    return rangedSolves.filter(
      (s) =>
        s.scramble.toLowerCase().includes(q) ||
        formatTime(effectiveMs(s), decimals, s.penalty).toLowerCase().includes(q),
    );
  }, [rangedSolves, searchQuery, decimals]);

  const toggleCard = (id: StatsCardId) => {
    onUpdateStatsPreferences({
      visibleCards: {
        ...statsPreferences.visibleCards,
        [id]: !statsPreferences.visibleCards[id],
      },
    });
  };

  const moveCard = (id: StatsCardId, delta: -1 | 1) => {
    const order = [...statsPreferences.cardOrder];
    const idx = order.indexOf(id);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= order.length) return;
    [order[idx], order[nextIdx]] = [order[nextIdx], order[idx]];
    onUpdateStatsPreferences({ cardOrder: order });
  };

  const handleSaveGoal = () => {
    const parsed = Number.parseFloat(goalInput);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 600) {
      const ms = Math.round(parsed * 1000);
      onUpdateStatsPreferences(activeEvent === 'fto' ? { goalMsFto: ms } : { goalMs3x3: ms });
    }
    setEditingGoal(false);
  };

  const handleExportCsv = () => {
    const rows = [
      'index,event,time_ms,penalty,effective_ms,scramble,timestamp',
      ...rangedSolves.map((s, idx) => {
        const num = rangedSolves.length - idx;
        const eff = effectiveMs(s);
        return `${num},${s.event},${s.rawMs},${s.penalty},${eff ?? 'DNF'},"${s.scramble.replace(/"/g, '""')}",${new Date(s.timestamp).toISOString()}`;
      }),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `octatimer-${activeEvent}-solves.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const gridClass =
    statsPreferences.columns === 'single'
      ? 'grid grid-cols-1 gap-5 max-w-[780px] mx-auto'
      : statsPreferences.columns === 'double'
        ? 'grid grid-cols-1 lg:grid-cols-2 gap-5'
        : 'grid grid-cols-1 lg:grid-cols-2 gap-5';

  const cardSpanClass = (id: StatsCardId) =>
    statsPreferences.columns === 'single'
      ? ''
      : CARD_META[id].wide
        ? 'lg:col-span-2'
        : '';

  const renderCard = (id: StatsCardId) => {
    switch (id) {
      case 'best-ever':
        return (
          <section key={id} aria-label="Best ever" className={`ot-panel p-5 sm:p-6 ${cardSpanClass(id)}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 shrink-0" style={{ color: palette.primary }} aria-hidden="true" />
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Best ever
                </h2>
              </div>
              <span className="text-xs text-[var(--ot-text-muted)] font-tabular">
                {stats.count} {stats.count === 1 ? 'solve' : 'solves'}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 sm:grid-cols-5 gap-3 text-center">
              {[
                { label: 'Single', value: stats.best !== null ? formatTime(stats.best, decimals) : '—', color: stats.best !== null ? palette.pb : undefined },
                { label: 'Ao5', value: formatAvg(stats.bestAo5, decimals) },
                { label: 'Ao12', value: formatAvg(stats.bestAo12, decimals) },
                { label: 'Ao50', value: formatAvg(stats.bestAo50, decimals) },
                { label: 'Ao100', value: formatAvg(stats.bestAo100, decimals) },
              ].map((item) => (
                <div key={item.label}>
                  <div className="text-[11px] font-medium text-[var(--ot-text-muted)]">{item.label}</div>
                  <div
                    className="mt-1 font-mono text-base sm:text-lg font-semibold font-tabular text-[var(--ot-text)]"
                    style={item.color ? { color: item.color } : undefined}
                  >
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              {[
                { label: 'Mean', value: stats.mean !== null ? formatTime(stats.mean, decimals) : '—' },
                { label: 'Trimmed', value: stats.trimmedMean !== null ? formatTime(stats.trimmedMean, decimals) : '—' },
                { label: 'Std Dev', value: stats.stdDev !== null ? formatTime(stats.stdDev, 2) : '—' },
                { label: 'Mo3', value: formatAvg(stats.bestMo3, decimals) },
              ].map((item) => (
                <div key={item.label}>
                  <div className="text-[11px] font-medium text-[var(--ot-text-muted)]">{item.label}</div>
                  <div className="mt-0.5 font-mono text-sm sm:text-base font-semibold font-tabular text-[var(--ot-text)]">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 border-t border-[var(--ot-border)] pt-4">
              <p className="text-xs font-medium text-[var(--ot-text-muted)] mb-3">Right now</p>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 text-center">
                {[
                  { label: 'Mo3', value: formatAvg(stats.currentMo3, decimals) },
                  { label: 'Ao5', value: formatAvg(stats.currentAo5, decimals) },
                  { label: 'Ao12', value: formatAvg(stats.currentAo12, decimals) },
                  { label: 'Ao50', value: formatAvg(stats.currentAo50, decimals) },
                  { label: 'Ao100', value: formatAvg(stats.currentAo100, decimals) },
                ].map((item) => (
                  <div key={item.label}>
                    <div className="text-[11px] font-medium text-[var(--ot-text-muted)]">{item.label}</div>
                    <div className="mt-0.5 font-mono text-sm sm:text-base font-semibold font-tabular text-[var(--ot-text)]">
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'recent-solves':
        return (
          <section key={id} aria-label="Recent solves" className={`ot-panel p-5 sm:p-6 ${cardSpanClass(id)}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 shrink-0" style={{ color: palette.primary }} aria-hidden="true" />
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Recent solves
                </h2>
              </div>
              <span className="text-xs text-[var(--ot-text-muted)] font-tabular">
                {series.length} {series.length === 1 ? 'solve' : 'solves'}
              </span>
            </div>
            <RecentSolvesChart
              series={series}
              decimals={decimals}
              chartStyle={statsPreferences.chartStyle}
              palette={palette}
            />
          </section>
        );

      case 'personal-bests':
        return (
          <section key={id} aria-label="Personal bests" className={`ot-panel p-5 sm:p-6 ${cardSpanClass(id)}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 shrink-0" style={{ color: palette.pb }} aria-hidden="true" />
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Personal bests
                </h2>
              </div>
              <span className="text-xs text-[var(--ot-text-muted)] font-tabular">
                {pbHistory.records.length} {pbHistory.records.length === 1 ? 'record' : 'records'} set
              </span>
            </div>
            <PersonalBestsChart
              history={pbHistory}
              totalSolves={series.length}
              decimals={decimals}
              palette={palette}
            />
          </section>
        );

      case 'distribution':
        return (
          <section key={id} aria-label="Distribution" className={`ot-panel p-5 sm:p-6 ${cardSpanClass(id)}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 shrink-0" style={{ color: palette.primary }} aria-hidden="true" />
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Distribution
                </h2>
              </div>
              <span className="text-xs text-[var(--ot-text-muted)] font-tabular">
                {statsPreferences.distributionBins === 0 ? 'Auto bands' : `${statsPreferences.distributionBins} bands`}
              </span>
            </div>
            <DistributionHistogram
              solves={rangedSolves}
              median={stats.median}
              binCount={statsPreferences.distributionBins}
              showMedianLine={statsPreferences.showMedianLine}
              decimals={decimals}
              palette={palette}
            />
          </section>
        );

      case 'consistency': {
        const hasSpread =
          stats.best !== null &&
          stats.worst !== null &&
          stats.p25 !== null &&
          stats.p75 !== null &&
          stats.median !== null;
        const spread = hasSpread ? Math.max(1, stats.worst! - stats.best!) : 1;
        const p25Pct = hasSpread ? ((stats.p25! - stats.best!) / spread) * 100 : 25;
        const p75Pct = hasSpread ? ((stats.p75! - stats.best!) / spread) * 100 : 75;
        const medPct = hasSpread ? ((stats.median! - stats.best!) / spread) * 100 : 50;

        return (
          <section key={id} aria-label="Consistency" className={`ot-panel p-5 sm:p-6 ${cardSpanClass(id)}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 shrink-0" style={{ color: palette.primary }} aria-hidden="true" />
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Consistency
                </h2>
              </div>
              {stats.cvPct !== null && (
                <span className="text-xs text-[var(--ot-text-muted)] font-tabular">
                  CV {stats.cvPct.toFixed(1)}%
                </span>
              )}
            </div>

            {hasSpread ? (
              <>
                <p className="mt-2 text-xs text-[var(--ot-text-muted)] font-tabular">
                  Half of all solves land between {formatTime(stats.p25, decimals)} and {formatTime(stats.p75, decimals)}
                </p>

                <div className="relative mt-5 h-3 w-full rounded-full bg-[var(--ot-surface-muted)]">
                  <div
                    className="absolute top-0 bottom-0 rounded-full"
                    style={{
                      left: `${p25Pct}%`,
                      width: `${Math.max(4, p75Pct - p25Pct)}%`,
                      backgroundColor: palette.primary,
                    }}
                  />
                  <div
                    className="absolute -top-1.5 -bottom-1.5 w-[3px] -translate-x-1/2 rounded-full"
                    style={{
                      left: `${medPct}%`,
                      backgroundColor: palette.median,
                    }}
                  />
                </div>

                <div className="mt-5 grid grid-cols-4 gap-3 text-center">
                  <div>
                    <div className="text-[11px] font-medium text-[var(--ot-text-muted)]">P25</div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-semibold font-tabular text-[var(--ot-text)]">
                      {formatTime(stats.p25, decimals)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-[var(--ot-text-muted)]">Median</div>
                    <div
                      className="mt-1 font-mono text-sm sm:text-base font-semibold font-tabular"
                      style={{ color: palette.median }}
                    >
                      {formatTime(stats.median, decimals)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-[var(--ot-text-muted)]">P75</div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-semibold font-tabular text-[var(--ot-text)]">
                      {formatTime(stats.p75, decimals)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-[var(--ot-text-muted)]">P90</div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-semibold font-tabular text-[var(--ot-text)]">
                      {formatTime(stats.p90, decimals)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ot-border)] pt-3 text-[11px] text-[var(--ot-text-muted)] font-tabular">
                  <span>IQR {formatTime(stats.iqr, decimals)}</span>
                  <span>Worst {formatTime(stats.worst, decimals)}</span>
                  <span>Range {formatTime(stats.rangeMs, decimals)}</span>
                </div>
              </>
            ) : (
              <p className="mt-4 text-xs text-[var(--ot-text-muted)]">
                Log at least one valid solve to calculate quartile spread.
              </p>
            )}
          </section>
        );
      }

      case 'goal': {
        const refAvg = typeof stats.currentAo5 === 'number' ? stats.currentAo5 : stats.mean;
        const deltaMs = refAvg !== null ? refAvg - goalMs : null;
        const pct = refAvg !== null ? Math.max(0, Math.min(100, (goalMs / Math.max(1, refAvg)) * 100)) : 0;

        return (
          <section key={id} aria-label="Goal" className={`ot-panel p-5 sm:p-6 ${cardSpanClass(id)}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 shrink-0" style={{ color: palette.primary }} aria-hidden="true" />
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Goal
                </h2>
              </div>
              {editingGoal ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="600"
                    value={goalInput}
                    onChange={(e) => setGoalInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveGoal();
                      if (e.key === 'Escape') setEditingGoal(false);
                    }}
                    aria-label="Target time in seconds"
                    className="h-7 w-20 rounded-md border border-[var(--ot-border)] bg-[var(--ot-bg)] px-2 text-xs font-mono text-[var(--ot-text)]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveGoal}
                    className="h-7 rounded-md bg-[var(--ot-accent)] px-2.5 text-xs font-semibold text-[var(--ot-accent-fg)] cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setGoalInput((goalMs / 1000).toFixed(2));
                    setEditingGoal(true);
                  }}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: palette.primary }}
                >
                  Change
                </button>
              )}
            </div>

            <p className="mt-2 text-xs text-[var(--ot-text-muted)] font-tabular">
              Target {formatTime(goalMs, decimals)} for {activeEvent === 'fto' ? 'FTO' : '3x3'}
            </p>

            <div className="mt-4 grid grid-cols-4 gap-3 text-center">
              {[
                { label: 'Ao5', value: stats.currentAo5 },
                { label: 'Ao12', value: stats.currentAo12 },
                { label: 'Ao50', value: stats.currentAo50 },
                { label: 'Ao100', value: stats.currentAo100 },
              ].map((item) => {
                const diff = typeof item.value === 'number' ? item.value - goalMs : null;
                return (
                  <div key={item.label}>
                    <div className="text-[11px] font-medium text-[var(--ot-text-muted)]">{item.label}</div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-semibold font-tabular text-[var(--ot-text)]">
                      {formatAvg(item.value, decimals)}
                    </div>
                    <div
                      className="mt-0.5 text-[10px] font-tabular"
                      style={{ color: diff !== null && diff <= 0 ? palette.pb : 'var(--ot-text-muted)' }}
                    >
                      {diff === null
                        ? '—'
                        : diff <= 0
                          ? 'Met'
                          : `${formatTime(diff, decimals)} to go`}
                    </div>
                  </div>
                );
              })}
            </div>

            {refAvg !== null && (
              <div className="mt-4">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ot-surface-muted)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: deltaMs !== null && deltaMs <= 0 ? palette.pb : palette.primary,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[var(--ot-text-muted)] font-tabular">
                  {deltaMs !== null && deltaMs <= 0
                    ? `Target reached — ${formatTime(Math.abs(deltaMs), decimals)} ahead`
                    : `${formatTime(deltaMs, decimals)} to go vs current ${typeof stats.currentAo5 === 'number' ? 'Ao5' : 'mean'}`}
                </p>
              </div>
            )}
          </section>
        );
      }

      case 'practice':
        return (
          <section key={id} aria-label="Practice heatmap" className={`ot-panel p-5 sm:p-6 ${cardSpanClass(id)}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 shrink-0" style={{ color: palette.primary }} aria-hidden="true" />
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Practice
                </h2>
              </div>
              <span className="text-xs text-[var(--ot-text-muted)] font-tabular">
                {formatDurationSummary(stats.totalSolveTimeMs)} solving
              </span>
            </div>
            <PracticeHeatmap
              data={heatmap}
              palette={palette}
              solves={eventSolves}
              decimals={decimals}
              bestSolveId={stats.bestSolveId}
              onTogglePenalty={onTogglePenalty}
              onDeleteSolve={onDeleteSolve}
              onExpandScramble={onExpandScramble}
            />
          </section>
        );

      case 'sub-x':
        return (
          <section key={id} aria-label="Sub-X milestones" className={`ot-panel p-5 sm:p-6 ${cardSpanClass(id)}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 shrink-0" style={{ color: palette.primary }} aria-hidden="true" />
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Sub-X milestones
                </h2>
              </div>
              <span className="text-xs text-[var(--ot-text-muted)] font-tabular">
                {stats.validCount} valid
              </span>
            </div>

            {milestones.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--ot-text-muted)]">No valid solves yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {milestones.map((m) => (
                  <div key={m.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-[var(--ot-text)] font-tabular">{m.label}</span>
                      <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                        {m.count}/{stats.validCount} · {m.pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ot-surface-muted)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${m.pct}%`, backgroundColor: m.pct >= 80 ? palette.pb : palette.primary }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );

      case 'time-of-day': {
        const hasAny = timeOfDay.some((b) => b.count > 0);
        const fastestMean = hasAny
          ? Math.min(...timeOfDay.filter((b) => b.meanMs !== null).map((b) => b.meanMs!))
          : null;

        return (
          <section key={id} aria-label="Time of day" className={`ot-panel p-5 sm:p-6 ${cardSpanClass(id)}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" style={{ color: palette.primary }} aria-hidden="true" />
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Time of day
                </h2>
              </div>
              <span className="text-xs text-[var(--ot-text-muted)]">Local clock</span>
            </div>

            {!hasAny ? (
              <p className="mt-4 text-xs text-[var(--ot-text-muted)]">
                Log solves across different times to compare pace.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {timeOfDay.map((b) => {
                  const isFastest = fastestMean !== null && b.meanMs === fastestMean && b.count > 0;
                  return (
                    <div
                      key={b.id}
                      className="rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-muted)]/35 p-3"
                    >
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-xs font-semibold text-[var(--ot-text)]">{b.label}</span>
                        <span className="text-[10px] text-[var(--ot-text-muted)] font-tabular">{b.count}</span>
                      </div>
                      <div className="text-[10px] text-[var(--ot-text-muted)]">{b.hoursLabel}</div>
                      <div
                        className="mt-2 font-mono text-sm font-semibold font-tabular text-[var(--ot-text)]"
                        style={isFastest ? { color: palette.pb } : undefined}
                      >
                        {b.meanMs !== null ? formatTime(b.meanMs, decimals) : '—'}
                      </div>
                      <div className="text-[10px] text-[var(--ot-text-muted)] font-tabular">
                        {b.bestMs !== null ? `Best ${formatTime(b.bestMs, decimals)}` : 'No solves'}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      }

      case 'solve-log':
        if (eventSolves.length === 0) return null;
        return (
          <section key={id} aria-label="Solve log" className={`ot-panel p-5 sm:p-6 pb-8 ${cardSpanClass(id)}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ot-border)] pb-3">
              <div>
                <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
                  Solve history
                </h2>
                <p className="text-xs text-[var(--ot-text-muted)] font-tabular">
                  {filteredLog.length} of {eventSolves.length} saved for {activeEvent === '3x3' ? '3x3' : 'FTO'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter time or scramble"
                  aria-label="Filter solve history"
                  className="h-8 w-44 rounded-md border border-[var(--ot-border)] bg-[var(--ot-bg)] px-2.5 text-xs text-[var(--ot-text)]"
                />
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-2.5 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-2.5 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>CSV</span>
                </button>
                {confirmClear ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClearEventSolves(activeEvent);
                        setConfirmClear(false);
                      }}
                      className="h-8 rounded-md bg-[var(--ot-danger)] px-2.5 text-xs font-semibold text-[#1b0b08] cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="h-8 rounded-md border border-[var(--ot-border)] px-2.5 text-xs font-medium text-[var(--ot-text-muted)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="h-8 rounded-md border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-2.5 text-xs font-medium text-[var(--ot-text-muted)] hover:text-[var(--ot-danger)] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="mt-2 overflow-x-auto ot-thin-scroll max-h-[340px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[var(--ot-surface-panel)] text-[11px] text-[var(--ot-text-muted)] border-b border-[var(--ot-border)]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">#</th>
                    <th className="py-2 pr-3 font-medium">Time</th>
                    <th className="py-2 pr-3 font-medium">Scramble</th>
                    <th className="py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ot-border)]/50">
                  {filteredLog.map((solve, idx) => {
                    const num = filteredLog.length - idx;
                    const isPb = solve.id === stats.bestSolveId;
                    const display =
                      solve.penalty === 'dnf'
                        ? 'DNF'
                        : formatTime(effectiveMs(solve), decimals, solve.penalty);
                    return (
                      <tr key={solve.id}>
                        <td className="py-2 pr-3 font-mono text-[var(--ot-text-muted)] font-tabular">
                          {num}
                        </td>
                        <td className="py-2 pr-3 font-mono font-semibold font-tabular whitespace-nowrap">
                          <span
                            className={
                              solve.penalty === 'dnf'
                                ? 'text-[var(--ot-danger)]'
                                : 'text-[var(--ot-text)]'
                            }
                            style={isPb && solve.penalty !== 'dnf' ? { color: palette.pb } : undefined}
                          >
                            {display}
                          </span>
                          {isPb && (
                            <span className="ml-2 text-[10px] font-medium" style={{ color: palette.pb }}>
                              PB
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-3 font-mono text-[11px] text-[var(--ot-text-muted)] max-w-[420px] truncate">
                          <button
                            type="button"
                            onClick={() => onExpandScramble(solve.scramble)}
                            className="inline-flex items-center gap-1.5 text-left hover:text-[var(--ot-text)] cursor-zoom-in"
                            title="Click to inspect scramble net"
                          >
                            <Maximize2 className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                            <span className="truncate max-w-[380px]">{solve.scramble}</span>
                          </button>
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onTogglePenalty(solve.id, '+2')}
                              aria-pressed={solve.penalty === '+2'}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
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
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                                solve.penalty === 'dnf'
                                  ? 'bg-[var(--ot-danger)] text-[#1b0b08]'
                                  : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                              }`}
                            >
                              DNF
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSolve(solve.id)}
                              aria-label={`Delete solve ${num}`}
                              className="p-1 rounded text-[var(--ot-text-muted)] hover:text-[var(--ot-danger)] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
    }
  };

  return (
    <div className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 pb-20 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ot-border)] pb-5">
        <div>
          <h1 className="font-[var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--ot-text)]">
            Stats
          </h1>
          <p className="mt-1 text-sm text-[var(--ot-text-muted)] font-tabular">
            {activeEvent === '3x3' ? '3x3 Cube' : 'Face-Turning Octahedron'} · {stats.count} {stats.count === 1 ? 'solve' : 'solves'} in range
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Stats time range"
            className="inline-flex items-center rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-muted-panel)] p-0.5"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = activeRange === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveRange(opt.id)}
                  className={`h-8 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--ot-surface-panel)] text-[var(--ot-text)] border border-[var(--ot-border)]'
                      : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="stats-import-button"
            onClick={onOpenImport}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-3 text-xs font-semibold text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-[var(--ot-accent)]" aria-hidden="true" />
            <span>Import solves</span>
          </button>

          <button
            type="button"
            aria-expanded={customizeOpen}
            onClick={() => setCustomizeOpen((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              customizeOpen
                ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                : 'border-[var(--ot-border)] bg-[var(--ot-surface-panel)] text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Customize</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('timer')}
            className="h-9 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-3.5 text-xs font-semibold text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            Back to Timer
          </button>
        </div>
      </div>

      {/* Inline Stats Customization Panel */}
      {customizeOpen && (
        <section
          aria-label="Customize statistics"
          data-testid="stats-customize-panel"
          className="mt-5 ot-panel p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ot-border)] pb-3">
            <div>
              <h2 className="font-[var(--font-display)] text-sm font-semibold text-[var(--ot-text)]">
                Customize stats layout &amp; charts
              </h2>
              <p className="text-xs text-[var(--ot-text-muted)]">
                Toggle cards, reorder panels, and tune histogram &amp; color styles.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveRange(DEFAULT_STATS_PREFERENCES.defaultRange);
                onUpdateStatsPreferences({
                  ...DEFAULT_STATS_PREFERENCES,
                  visibleCards: { ...DEFAULT_STATS_PREFERENCES.visibleCards },
                  cardOrder: [...DEFAULT_STATS_PREFERENCES.cardOrder],
                });
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--ot-border)] px-2.5 text-xs font-medium text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset stats</span>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <span className="block text-[11px] font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Chart palette
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['classic', 'theme', 'mono'] as StatsColorScheme[]).map((scheme) => (
                  <button
                    key={scheme}
                    type="button"
                    aria-pressed={statsPreferences.colorScheme === scheme}
                    onClick={() => onUpdateStatsPreferences({ colorScheme: scheme })}
                    className={`h-8 rounded-md border text-[11px] font-semibold capitalize cursor-pointer ${
                      statsPreferences.colorScheme === scheme
                        ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                        : 'border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                    }`}
                  >
                    {scheme}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Chart line style
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['area', 'line', 'step'] as StatsChartStyle[]).map((style) => (
                  <button
                    key={style}
                    type="button"
                    aria-pressed={statsPreferences.chartStyle === style}
                    onClick={() => onUpdateStatsPreferences({ chartStyle: style })}
                    className={`h-8 rounded-md border text-[11px] font-semibold capitalize cursor-pointer ${
                      statsPreferences.chartStyle === style
                        ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                        : 'border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="stats-bins" className="block text-[11px] font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Distribution bands
              </label>
              <select
                id="stats-bins"
                value={statsPreferences.distributionBins}
                onChange={(e) =>
                  onUpdateStatsPreferences({
                    distributionBins: Number(e.target.value) as StatsPreferences['distributionBins'],
                  })
                }
                className="h-8 w-full rounded-md border border-[var(--ot-border)] bg-[var(--ot-bg)] px-2 text-xs text-[var(--ot-text)]"
              >
                <option value={0}>Auto</option>
                <option value={6}>6 bands</option>
                <option value={10}>10 bands</option>
                <option value={16}>16 bands</option>
                <option value={24}>24 bands</option>
              </select>
            </div>

            <div>
              <label htmlFor="stats-heatmap-weeks" className="block text-[11px] font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Heatmap span
              </label>
              <select
                id="stats-heatmap-weeks"
                value={statsPreferences.heatmapWeeks}
                onChange={(e) =>
                  onUpdateStatsPreferences({
                    heatmapWeeks: Number(e.target.value) as StatsPreferences['heatmapWeeks'],
                  })
                }
                className="h-8 w-full rounded-md border border-[var(--ot-border)] bg-[var(--ot-bg)] px-2 text-xs text-[var(--ot-text)]"
              >
                <option value={0}>All history</option>
                <option value={8}>Last 8 weeks</option>
                <option value={12}>Last 12 weeks</option>
                <option value={20}>Last 20 weeks</option>
              </select>
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Column layout
              </span>
              <div className="grid grid-cols-3 gap-1">
                {([
                  { id: 'auto', label: 'Auto' },
                  { id: 'single', label: '1 Col' },
                  { id: 'double', label: '2 Col' },
                ] as Array<{ id: StatsColumns; label: string }>).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={statsPreferences.columns === c.id}
                    onClick={() => onUpdateStatsPreferences({ columns: c.id })}
                    className={`h-8 rounded-md border text-[11px] font-semibold cursor-pointer ${
                      statsPreferences.columns === c.id
                        ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                        : 'border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={statsPreferences.showMedianLine}
                onChange={(e) => onUpdateStatsPreferences({ showMedianLine: e.target.checked })}
                className="h-4 w-4 accent-[var(--ot-accent)] cursor-pointer"
              />
              <span>Show median line on distribution</span>
            </label>
          </div>

          <div>
            <span className="block text-[11px] font-semibold text-[var(--ot-text-muted)] mb-2">
              Visible cards &amp; order
            </span>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {statsPreferences.cardOrder
                .filter((id) => ALL_STATS_CARDS.includes(id))
                .map((id, idx, arr) => (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/45 px-2.5 py-2"
                  >
                    <label className="flex items-center gap-2 min-w-0 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={statsPreferences.visibleCards[id]}
                        onChange={() => toggleCard(id)}
                        className="h-3.5 w-3.5 accent-[var(--ot-accent)] shrink-0 cursor-pointer"
                      />
                      <span className="truncate">{CARD_META[id].label}</span>
                    </label>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveCard(id, -1)}
                        aria-label={`Move ${CARD_META[id].label} earlier`}
                        className="p-0.5 text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === arr.length - 1}
                        onClick={() => moveCard(id, 1)}
                        aria-label={`Move ${CARD_META[id].label} later`}
                        className="p-0.5 text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </section>
      )}

      {/* Customizable Cards Grid */}
      <div className={`mt-6 ${gridClass}`}>
        {statsPreferences.cardOrder
          .filter((id) => statsPreferences.visibleCards[id])
          .map((id) => renderCard(id))}
      </div>
    </div>
  );
}
