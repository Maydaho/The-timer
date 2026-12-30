import { useState } from 'react';
import { motion } from 'framer-motion';
import { Maximize2, Minimize2, RefreshCw, Trash2, User } from 'lucide-react';
import {
  effectiveMs,
  formatAvg,
  formatTime,
  SessionStats,
} from '../../core/stats';
import { getThemeMode, getTimerFontFamily } from '../../core/themes';
import { AppView, Penalty, SolveRecord, UserPreferences } from '../../types/app';
import { OctaTimerLogo } from '../OctaTimerLogo';
import { ScrambleNet } from '../ScrambleNet';

export type TimerPhase = 'idle' | 'inspecting' | 'holding' | 'ready' | 'running' | 'stopped';

interface TimerShellViewProps {
  preferences: UserPreferences;
  padState: 'idle' | 'holding' | 'ready';
  timerPhase: TimerPhase;
  elapsedMs: number;
  inspectionElapsedMs: number;
  inspectionPenalty: Penalty;
  scramble: string;
  eventSolves: SolveRecord[];
  sessionStats: SessionStats;
  lastSolveId: string | null;
  onHoldStart: () => void;
  onHoldEnd: () => void;
  onNextScramble: () => void;
  onTogglePenalty: (id: string, penalty: '+2' | 'dnf') => void;
  onDeleteSolve: (id: string) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onNavigate: (view: AppView) => void;
  onExpandScramble: (scramble: string) => void;
  onOpenAccount: () => void;
  accountSignedIn?: boolean;
  accountInitial?: string | null;
}

function getGreeting(name: string): string {
  const hour = new Date().getHours();
  const base = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return name.trim() ? `${base}, ${name.trim()}` : base;
}

export function TimerShellView({
  preferences,
  padState,
  timerPhase,
  elapsedMs,
  inspectionElapsedMs,
  inspectionPenalty,
  scramble,
  eventSolves,
  sessionStats,
  lastSolveId,
  onHoldStart,
  onHoldEnd,
  onNextScramble,
  onTogglePenalty,
  onDeleteSolve,
  onUpdatePreferences,
  onNavigate,
  onExpandScramble,
  onOpenAccount,
  accountSignedIn = false,
  accountInitial = null,
}: TimerShellViewProps) {
  const [selectedSolveId, setSelectedSolveId] = useState<string | null>(null);
  const mode = getThemeMode(preferences.theme, preferences.customColors);
  const isFocus = preferences.layoutMode === 'focus';
  const isLeftRail = preferences.layoutMode === 'left-rail';
  const isZenRunning = preferences.hideUiWhileTiming && timerPhase === 'running';
  const activeCubeName =
    preferences.activeEvent === 'fto' ? preferences.mainCubeFto : preferences.mainCube3x3;

  const lastSolve = lastSolveId
    ? eventSolves.find((s) => s.id === lastSolveId) ?? null
    : eventSolves[0] ?? null;
  const recentSolves = eventSolves.slice(0, 25); // already newest-first
  const selectedSolve = selectedSolveId
    ? eventSolves.find((s) => s.id === selectedSolveId) ?? null
    : null;

  // Format main monumental display value
  const isInspecting = timerPhase === 'inspecting' || (inspectionElapsedMs > 0 && (timerPhase === 'holding' || timerPhase === 'ready'));
  let mainDisplay = formatTime(0, preferences.decimals);
  if (timerPhase === 'running') {
    mainDisplay = formatTime(elapsedMs, preferences.decimals);
  } else if (isInspecting) {
    if (inspectionPenalty === 'dnf') {
      mainDisplay = 'DNF';
    } else if (inspectionPenalty === '+2') {
      mainDisplay = '+2';
    } else {
      const remaining = Math.max(1, Math.ceil((15000 - inspectionElapsedMs) / 1000));
      mainDisplay = String(remaining);
    }
  } else if (timerPhase === 'stopped' && lastSolve) {
    mainDisplay =
      lastSolve.penalty === 'dnf'
        ? 'DNF'
        : formatTime(effectiveMs(lastSolve), preferences.decimals, lastSolve.penalty);
  } else if (elapsedMs > 0) {
    mainDisplay = formatTime(elapsedMs, preferences.decimals);
  }

  const digitColor =
    padState === 'ready'
      ? 'var(--ot-ready)'
      : padState === 'holding'
        ? 'var(--ot-hold)'
        : isInspecting && inspectionPenalty === 'dnf'
          ? 'var(--ot-danger)'
          : isInspecting && (inspectionPenalty === '+2' || inspectionElapsedMs >= 12000)
            ? 'var(--ot-danger)'
            : isInspecting && inspectionElapsedMs >= 8000
              ? 'var(--ot-hold)'
              : timerPhase === 'stopped' && lastSolve?.penalty === 'dnf'
                ? 'var(--ot-danger)'
                : 'var(--ot-text)';

  const statusLine =
    padState === 'ready'
      ? 'Release to launch solve'
      : padState === 'holding'
        ? 'Charging...'
        : timerPhase === 'running'
          ? 'Press any key or tap to stop'
          : timerPhase === 'inspecting'
            ? inspectionPenalty === 'dnf'
              ? 'Inspection exceeded 17s · Hold to start or Esc to cancel'
              : inspectionPenalty === '+2'
                ? 'Inspection past 15s (+2) · Hold to ready'
                : 'Inspecting · Hold Space when ready'
            : `${preferences.inspectionEnabled ? '15s WCA inspection' : 'Direct start'} · Hold Space or tap`;

  const showSolveWidget = !isFocus && preferences.widgets.showSolveList;
  const showRightColumn =
    !isFocus && (preferences.widgets.showStatsRail || preferences.widgets.showScramblePreview);

  const panelBg = {
    backgroundColor: 'var(--ot-surface-panel)',
    borderColor: 'color-mix(in srgb, var(--ot-border) 82%, transparent)',
    borderRadius: 'var(--ot-radius)',
  };

  const zenClass = isZenRunning
    ? 'opacity-0 pointer-events-none transition-opacity duration-200'
    : 'opacity-100 transition-opacity duration-200';

  const isLatestPb =
    timerPhase === 'stopped' &&
    lastSolve !== null &&
    lastSolve.id === sessionStats.bestSolveId &&
    sessionStats.best !== null;

  const showAnyMobileWidget =
    !isFocus &&
    (preferences.widgets.showStatsRail ||
      preferences.widgets.showScramblePreview ||
      preferences.widgets.showSolveList);
  const showMobileTopPair =
    preferences.widgets.showStatsRail || preferences.widgets.showScramblePreview;
  const mobileWidgetsOnTop = preferences.activeEvent === '3x3';

  const mobileWidgetsBlock = showAnyMobileWidget ? (
    <div
      data-testid="mobile-widgets-dock"
      data-position={mobileWidgetsOnTop ? 'above-timer' : 'below-timer'}
      className={`md:hidden w-full max-w-[460px] mx-auto flex flex-col gap-2 shrink-0 ${
        mobileWidgetsOnTop ? 'mt-2.5 mb-1' : 'mt-1 mb-2'
      } ${zenClass}`}
    >
      {showMobileTopPair && (
        <div
          className={`grid gap-2 ${
            preferences.widgets.showStatsRail && preferences.widgets.showScramblePreview
              ? 'grid-cols-[1.15fr_1fr]'
              : 'grid-cols-1'
          }`}
        >
          {preferences.widgets.showStatsRail && (
            <aside
              aria-label="Mobile session pulse"
              data-testid="mobile-widget-session-pulse"
              className="flex flex-col justify-between border px-3 py-2.5"
              style={panelBg}
            >
              <div className="flex items-center justify-between border-b border-[var(--ot-border)] pb-1">
                <button
                  type="button"
                  onClick={() => onNavigate('stats')}
                  className="font-[var(--font-display)] text-[11px] font-semibold text-[var(--ot-text)] hover:text-[var(--ot-accent)] cursor-pointer"
                >
                  Session pulse
                </button>
                <span className="text-[10px] font-semibold text-[var(--ot-accent)]">
                  {preferences.activeEvent === 'fto' ? 'FTO' : '3x3'}
                </span>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
                {[
                  {
                    label: 'Best',
                    value:
                      sessionStats.best !== null
                        ? formatTime(sessionStats.best, preferences.decimals)
                        : '—',
                  },
                  {
                    label: 'Mean',
                    value:
                      sessionStats.mean !== null
                        ? formatTime(sessionStats.mean, preferences.decimals)
                        : '—',
                  },
                  {
                    label: 'Ao5',
                    value: formatAvg(sessionStats.currentAo5, preferences.decimals),
                  },
                  {
                    label: 'Ao12',
                    value: formatAvg(sessionStats.currentAo12, preferences.decimals),
                  },
                ].map((m) => (
                  <div key={m.label}>
                    <dt className="text-[10px] leading-none text-[var(--ot-text-muted)]">
                      {m.label}
                    </dt>
                    <dd
                      className="mt-0.5 text-sm font-semibold text-[var(--ot-text)] font-tabular leading-tight"
                      style={{ fontFamily: getTimerFontFamily(preferences.timerFont) }}
                    >
                      {m.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </aside>
          )}

          {preferences.widgets.showScramblePreview && (
            <aside
              aria-label="Mobile scramble preview"
              data-testid="mobile-widget-scramble-preview"
              className="flex flex-col border px-2.5 py-2"
              style={panelBg}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-[var(--font-display)] text-[11px] font-semibold text-[var(--ot-text)]">
                  Scramble net
                </span>
                <Maximize2 className="h-3 w-3 text-[var(--ot-text-muted)]" aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={() => onExpandScramble(scramble)}
                aria-label="Expand mobile scramble preview"
                className="flex flex-1 items-center justify-center rounded-md p-0.5 hover:bg-[var(--ot-surface-muted)]/60 cursor-zoom-in"
              >
                <div className="w-full max-w-[138px]">
                  <ScrambleNet event={preferences.activeEvent} scramble={scramble} />
                </div>
              </button>
            </aside>
          )}
        </div>
      )}

      {preferences.widgets.showSolveList && (
        <aside
          aria-label="Mobile recent solves"
          data-testid="mobile-widget-recent-solves"
          className="flex flex-col border px-3 py-2"
          style={panelBg}
        >
          <div className="flex items-center justify-between border-b border-[var(--ot-border)] pb-1">
            <button
              type="button"
              onClick={() => onNavigate('stats')}
              className="font-[var(--font-display)] text-[11px] font-semibold text-[var(--ot-text)] hover:text-[var(--ot-accent)] cursor-pointer"
            >
              Recent solves
            </button>
            <span className="text-[10px] text-[var(--ot-text-muted)] font-tabular">
              {sessionStats.count}
            </span>
          </div>

          {recentSolves.length === 0 ? (
            <p className="py-1.5 text-[11px] text-[var(--ot-text-muted)]">
              No solves yet · Hold timer when ready.
            </p>
          ) : (
            <div className="ot-thin-scroll mt-1 max-h-[76px] overflow-y-auto divide-y divide-[var(--ot-border)]/50">
              {recentSolves.map((solve, idx) => {
                const num = sessionStats.count - idx;
                const isPb = solve.id === sessionStats.bestSolveId;
                const display =
                  solve.penalty === 'dnf'
                    ? 'DNF'
                    : formatTime(effectiveMs(solve), preferences.decimals, solve.penalty);
                return (
                  <div
                    key={solve.id}
                    className="flex items-center justify-between gap-2 py-1 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onExpandScramble(solve.scramble)}
                      className="flex items-baseline gap-2 min-w-0 text-left cursor-pointer"
                    >
                      <span className="w-4 shrink-0 text-[10px] text-[var(--ot-text-muted)] font-tabular">
                        {num}
                      </span>
                      <span
                        className={`font-mono font-semibold font-tabular ${
                          solve.penalty === 'dnf'
                            ? 'text-[var(--ot-danger)]'
                            : isPb
                              ? 'text-[var(--ot-ready)]'
                              : 'text-[var(--ot-text)]'
                        }`}
                      >
                        {display}
                      </span>
                      {isPb && (
                        <span className="text-[10px] font-medium text-[var(--ot-ready)]">PB</span>
                      )}
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onTogglePenalty(solve.id, '+2')}
                        aria-pressed={solve.penalty === '+2'}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                          solve.penalty === '+2'
                            ? 'text-[var(--ot-hold)] bg-[var(--ot-surface-muted-panel)]'
                            : 'text-[var(--ot-text-muted)]'
                        }`}
                      >
                        +2
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePenalty(solve.id, 'dnf')}
                        aria-pressed={solve.penalty === 'dnf'}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                          solve.penalty === 'dnf'
                            ? 'text-[var(--ot-danger)] bg-[var(--ot-surface-muted-panel)]'
                            : 'text-[var(--ot-text-muted)]'
                        }`}
                      >
                        DNF
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSolve(solve.id)}
                        aria-label={`Delete solve ${num}`}
                        className="p-0.5 rounded text-[var(--ot-text-muted)] hover:text-[var(--ot-danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      )}
    </div>
  ) : null;

  return (
    <div className="relative z-10 flex h-full w-full flex-col justify-between px-4 pt-3 pb-[72px] sm:px-6 md:py-4 select-none">
      {/* Integrated Top Mat Edge with bespoke OctaTimer SVG logo */}
      <div className={`flex items-start justify-between gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-start ${zenClass}`}>
        {/* Top-left: Bespoke logo + wordmark + personal greeting */}
        <div className="relative flex items-center gap-2.5 min-w-0 max-w-[300px] sm:max-w-[330px]">
          <OctaTimerLogo size={30} className="shrink-0" />
          <div className="flex flex-col min-w-0">
            <span className="font-[var(--font-display)] text-[15px] font-bold tracking-tight text-[var(--ot-text)] whitespace-nowrap leading-tight">
              OctaTimer
            </span>
            {preferences.widgets.showGreeting && (
              <span className="text-[11px] text-[var(--ot-text-muted)] truncate max-w-[210px] sm:max-w-[260px] leading-tight mt-0.5">
                {getGreeting(preferences.cuberName)} · {activeCubeName}
              </span>
            )}
          </div>
        </div>

        {/* Top-center: Event switcher & live Scramble on a translucent matte plate */}
        <div
          className="relative hidden lg:flex flex-col items-center text-center max-w-2xl px-5 py-2.5 rounded-lg border"
          style={{
            backgroundColor:
              'color-mix(in srgb, var(--ot-bg) calc(var(--ot-panel-opacity) * 100%), transparent)',
            borderColor: 'color-mix(in srgb, var(--ot-border) 72%, transparent)',
          }}
        >
          <div className="relative flex items-center gap-3 text-xs">
            <div
              role="group"
              aria-label="Puzzle event"
              className="inline-flex items-center gap-1 border-b border-[var(--ot-border)] pb-0.5"
            >
              {(['fto', '3x3'] as const).map((ev) => {
                const active = preferences.activeEvent === ev;
                return (
                  <button
                    key={ev}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onUpdatePreferences({
                        activeEvent: ev,
                        activeSessionId: `default-${ev}`,
                      })
                    }
                    className={`px-2 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'text-[var(--ot-accent)]'
                        : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                    }`}
                  >
                    {ev === 'fto' ? 'FTO' : '3x3'}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onNextScramble}
              aria-label="Generate new scramble"
              title="New scramble (Alt+N)"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--ot-text-muted)] hover:text-[var(--ot-accent)] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {preferences.widgets.showScramble && (
            <p
              data-testid="active-scramble"
              className="relative mt-2 font-medium leading-snug text-[var(--ot-text)] select-text"
              style={{
                fontFamily: getTimerFontFamily(preferences.timerFont),
                fontSize: `clamp(14px, 1.4vw, ${preferences.scrambleSizePx}px)`,
                textShadow: mode === 'dark' ? '0 2px 16px rgba(0,0,0,0.85)' : 'none',
              }}
            >
              {scramble}
            </p>
          )}
        </div>

        {/* Top-right: Account trigger + minimal focus mode toggle */}
        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAccount}
            data-testid="timer-account-button"
            aria-label={accountSignedIn ? 'Open synced account' : 'Sign in or manage account'}
            title={accountSignedIn ? 'Account & cloud sync' : 'Sign in & import solves'}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] hover:border-[var(--ot-accent)]/60 transition-colors cursor-pointer"
            style={{ backgroundColor: 'var(--ot-surface-panel)' }}
          >
            {accountSignedIn && accountInitial ? (
              <span className="text-xs font-bold text-[var(--ot-text)]">{accountInitial}</span>
            ) : (
              <User className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {accountSignedIn && (
              <span
                aria-hidden="true"
                className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: 'var(--ot-ready)' }}
              />
            )}
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({
                layoutMode: isFocus ? 'standard' : 'focus',
              })
            }
            aria-pressed={isFocus}
            aria-label={isFocus ? 'Exit focus layout' : 'Enter focus layout'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] hover:border-[var(--ot-accent)]/60 transition-colors cursor-pointer"
            style={{ backgroundColor: 'var(--ot-surface-panel)' }}
          >
            {isFocus ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Tablet/Mobile compact event + scramble strip */}
      <div
        data-testid="mobile-scramble-plate"
        className={`mt-2 flex w-full max-w-[460px] mx-auto flex-col items-center gap-1 rounded-lg border px-3 py-1.5 text-center lg:hidden ${zenClass}`}
        style={{
          backgroundColor:
            'color-mix(in srgb, var(--ot-bg) calc(var(--ot-panel-opacity) * 100%), transparent)',
          borderColor: 'color-mix(in srgb, var(--ot-border) 72%, transparent)',
        }}
      >
        <div className="inline-flex items-center gap-3 text-xs">
          <div role="group" aria-label="Mobile puzzle event" className="inline-flex items-center gap-3">
            {(['fto', '3x3'] as const).map((ev) => {
              const active = preferences.activeEvent === ev;
              return (
                <button
                  key={ev}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onUpdatePreferences({
                      activeEvent: ev,
                      activeSessionId: `default-${ev}`,
                    })
                  }
                  className={`font-semibold cursor-pointer ${
                    active ? 'text-[var(--ot-accent)] underline underline-offset-4' : 'text-[var(--ot-text-muted)]'
                  }`}
                >
                  {ev === 'fto' ? 'FTO' : '3x3 Cube'}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onNextScramble}
            aria-label="New scramble"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--ot-text-muted)] hover:text-[var(--ot-accent)] cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
        {preferences.widgets.showScramble && (
          <p
            className="text-xs font-medium text-[var(--ot-text)]/95 px-1 leading-snug"
            style={{
              fontFamily: getTimerFontFamily(preferences.timerFont),
              textShadow: mode === 'dark' ? '0 2px 12px rgba(0,0,0,0.65)' : 'none',
            }}
          >
            {scramble}
          </p>
        )}
      </div>

      {/* Mobile widgets on 3x3: directly below scramble, above timer */}
      {mobileWidgetsOnTop && mobileWidgetsBlock}

      {/* Center Stage: Solves widget · Monumental Digits over 3D Puzzle · Stats + Scramble Preview widgets */}
      <div className="relative flex flex-1 min-h-0 items-center justify-between gap-3 lg:gap-5 py-2">
        {/* Left floating widget: Recent solves (visible on >= md) */}
        {showSolveWidget && (
          <aside
            aria-label="Recent solves"
            data-testid="widget-recent-solves"
            className={`hidden md:flex w-[196px] lg:w-[232px] xl:w-[256px] shrink-0 flex-col border p-3.5 lg:p-4 max-h-[360px] ${
              isLeftRail ? 'order-3' : 'order-1'
            } ${zenClass}`}
            style={panelBg}
          >
            <div className="flex items-center justify-between border-b border-[var(--ot-border)] pb-2">
              <button
                type="button"
                onClick={() => onNavigate('stats')}
                className="font-[var(--font-display)] text-xs font-semibold text-[var(--ot-text)] hover:text-[var(--ot-accent)] transition-colors cursor-pointer"
              >
                Recent solves
              </button>
              <span className="text-[11px] text-[var(--ot-text-muted)] font-tabular">
                {sessionStats.count}
              </span>
            </div>

            {recentSolves.length === 0 ? (
              <div className="ot-thin-scroll flex flex-1 flex-col items-center justify-center overflow-y-auto py-8 text-center">
                <p className="text-xs font-medium text-[var(--ot-text)]">Ready for first solve</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--ot-text-muted)]">
                  No solves yet. Hold Space when you&apos;re ready.
                </p>
              </div>
            ) : (
              <div className="ot-thin-scroll mt-1.5 flex-1 overflow-y-auto divide-y divide-[var(--ot-border)]/50">
                {recentSolves.map((solve, idx) => {
                  const num = sessionStats.count - idx;
                  const isPb = solve.id === sessionStats.bestSolveId;
                  const isSelected = selectedSolve?.id === solve.id;
                  const display =
                    solve.penalty === 'dnf'
                      ? 'DNF'
                      : formatTime(effectiveMs(solve), preferences.decimals, solve.penalty);
                  return (
                    <div key={solve.id} className="py-1.5">
                      <div className="group flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedSolveId(isSelected ? null : solve.id)}
                          className="flex items-baseline gap-2 min-w-0 text-left cursor-pointer"
                        >
                          <span className="w-5 shrink-0 text-[10px] text-[var(--ot-text-muted)] font-tabular">
                            {num}
                          </span>
                          <span
                            className={`font-mono font-semibold font-tabular truncate ${
                              solve.penalty === 'dnf'
                                ? 'text-[var(--ot-danger)]'
                                : isPb
                                  ? 'text-[var(--ot-ready)]'
                                  : 'text-[var(--ot-text)]'
                            }`}
                          >
                            {display}
                          </span>
                          {isPb && (
                            <span className="text-[10px] font-medium text-[var(--ot-ready)]">
                              PB
                            </span>
                          )}
                        </button>

                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={() => onTogglePenalty(solve.id, '+2')}
                            aria-pressed={solve.penalty === '+2'}
                            aria-label={`Toggle +2 on solve ${num}`}
                            className={`px-1 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                              solve.penalty === '+2'
                                ? 'text-[var(--ot-hold)] bg-[var(--ot-surface-muted-panel)]'
                                : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                            }`}
                          >
                            +2
                          </button>
                          <button
                            type="button"
                            onClick={() => onTogglePenalty(solve.id, 'dnf')}
                            aria-pressed={solve.penalty === 'dnf'}
                            aria-label={`Toggle DNF on solve ${num}`}
                            className={`px-1 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                              solve.penalty === 'dnf'
                                ? 'text-[var(--ot-danger)] bg-[var(--ot-surface-muted-panel)]'
                                : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                            }`}
                          >
                            DNF
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (selectedSolveId === solve.id) setSelectedSolveId(null);
                              onDeleteSolve(solve.id);
                            }}
                            aria-label={`Delete solve ${num}`}
                            className="p-0.5 rounded text-[var(--ot-text-muted)] hover:text-[var(--ot-danger)] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      {isSelected && (
                        <p className="mt-1 pl-7 text-[10px] font-mono leading-snug text-[var(--ot-text-muted)] select-text break-words">
                          {solve.scramble}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        )}

        {/* Center interactive hold target & Monumental Digits */}
        <div className="relative order-2 flex flex-1 min-w-0 h-full max-h-[420px] flex-col items-center justify-center text-center">
          <div
            role="button"
            tabIndex={0}
            aria-label={timerPhase === 'running' ? 'Tap to stop timer' : 'Hold to ready timer'}
            onPointerDown={(e) => {
              if (e.button !== 0 && e.pointerType === 'mouse') return;
              onHoldStart();
            }}
            onPointerUp={() => onHoldEnd()}
            onPointerCancel={() => onHoldEnd()}
            onPointerLeave={() => {
              if (timerPhase === 'holding' || timerPhase === 'ready') onHoldEnd();
            }}
            className="relative flex w-full flex-1 flex-col items-center justify-center cursor-pointer focus:outline-none touch-none"
          >
            {/* Oversized closest-side radial scrim so zero rectangular edges ever appear */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[260px] w-[min(92vw,540px)]"
              style={{
                background:
                  mode === 'dark'
                    ? 'radial-gradient(ellipse closest-side at center, color-mix(in srgb, var(--ot-bg) 72%, transparent) 0%, color-mix(in srgb, var(--ot-bg) 36%, transparent) 52%, transparent 100%)'
                    : 'radial-gradient(ellipse closest-side at center, color-mix(in srgb, var(--ot-bg) 88%, transparent) 0%, color-mix(in srgb, var(--ot-bg) 52%, transparent) 55%, transparent 100%)',
              }}
            />

            <motion.div
              data-testid="timer-display"
              animate={{
                scale: padState === 'ready' ? 1.045 : padState === 'holding' ? 0.96 : 1,
              }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="relative leading-none font-tabular transition-colors duration-150 pointer-events-none"
              style={{
                fontFamily: getTimerFontFamily(preferences.timerFont),
                fontSize: `clamp(62px, 12vw, ${preferences.timerSizePx}px)`,
                fontWeight: preferences.timerWeight,
                letterSpacing: `${preferences.timerTracking}em`,
                color: digitColor,
                textShadow:
                  mode === 'dark'
                    ? '0 10px 42px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.8)'
                    : '0 4px 26px rgba(255,250,245,0.92), 0 1px 6px rgba(255,250,245,0.95)',
              }}
            >
              {mainDisplay}
            </motion.div>

            <p
              className="relative mt-3 text-xs font-medium text-[var(--ot-text)]/92 whitespace-nowrap pointer-events-none"
              style={{
                textShadow:
                  mode === 'dark'
                    ? '0 2px 12px rgba(0,0,0,0.9)'
                    : '0 1px 10px rgba(255,250,245,0.96)',
              }}
            >
              {isLatestPb && <span className="text-[var(--ot-ready)] font-semibold mr-2">New personal best ·</span>}
              {statusLine}
            </p>
          </div>

          {/* Quiet penalty & delete controls right below digits after a completed solve */}
          {lastSolve && timerPhase !== 'running' && timerPhase !== 'holding' && timerPhase !== 'ready' && timerPhase !== 'inspecting' && (
            <div
              className="relative z-10 mt-2 inline-flex items-center gap-1 rounded-lg border border-[var(--ot-border)] p-0.5"
              style={{ backgroundColor: 'var(--ot-surface-panel)' }}
            >
              <button
                type="button"
                aria-pressed={lastSolve.penalty === '+2'}
                onClick={() => onTogglePenalty(lastSolve.id, '+2')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  lastSolve.penalty === '+2'
                    ? 'text-[#1b0b08]'
                    : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                }`}
                style={lastSolve.penalty === '+2' ? { backgroundColor: 'var(--ot-hold)' } : undefined}
              >
                +2
              </button>
              <button
                type="button"
                aria-pressed={lastSolve.penalty === 'dnf'}
                onClick={() => onTogglePenalty(lastSolve.id, 'dnf')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  lastSolve.penalty === 'dnf'
                    ? 'text-[#1b0b08]'
                    : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                }`}
                style={lastSolve.penalty === 'dnf' ? { backgroundColor: 'var(--ot-danger)' } : undefined}
              >
                DNF
              </button>
              <button
                type="button"
                onClick={() => onDeleteSolve(lastSolve.id)}
                aria-label="Delete latest solve"
                title="Delete latest solve (Alt+Backspace)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ot-text-muted)] hover:text-[var(--ot-danger)] transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Right floating widget column: Session pulse + live Scramble net (visible on >= md) */}
        {showRightColumn && (
          <div
            className={`hidden md:flex w-[196px] lg:w-[232px] xl:w-[256px] shrink-0 flex-col gap-3 ${
              isLeftRail ? 'order-1' : 'order-3'
            } ${zenClass}`}
          >
            {preferences.widgets.showStatsRail && (
              <aside
                aria-label="Session pulse"
                data-testid="widget-session-pulse"
                className="flex flex-col border p-3.5 lg:p-4"
                style={panelBg}
              >
                <div className="flex items-center justify-between border-b border-[var(--ot-border)] pb-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('stats')}
                    className="font-[var(--font-display)] text-xs font-semibold text-[var(--ot-text)] hover:text-[var(--ot-accent)] transition-colors cursor-pointer"
                  >
                    Session pulse
                  </button>
                  <span className="text-[11px] font-semibold text-[var(--ot-accent)]">
                    {preferences.activeEvent === 'fto' ? 'FTO' : '3x3'}
                  </span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
                  {[
                    {
                      label: 'Best',
                      value: sessionStats.best !== null ? formatTime(sessionStats.best, preferences.decimals) : '—',
                    },
                    {
                      label: 'Mean',
                      value: sessionStats.mean !== null ? formatTime(sessionStats.mean, preferences.decimals) : '—',
                    },
                    {
                      label: 'Ao5',
                      value: formatAvg(sessionStats.currentAo5, preferences.decimals),
                    },
                    {
                      label: 'Ao12',
                      value: formatAvg(sessionStats.currentAo12, preferences.decimals),
                    },
                  ].map((m) => (
                    <div key={m.label}>
                      <dt className="text-[11px] text-[var(--ot-text-muted)]">{m.label}</dt>
                      <dd
                        className="mt-0.5 text-base font-semibold text-[var(--ot-text)] font-tabular"
                        style={{ fontFamily: getTimerFontFamily(preferences.timerFont) }}
                      >
                        {m.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </aside>
            )}

            {preferences.widgets.showScramblePreview && (
              <aside
                aria-label="Scramble preview"
                data-testid="widget-scramble-preview"
                className="flex flex-col border p-3 lg:p-3.5"
                style={panelBg}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <h2 className="font-[var(--font-display)] text-xs font-semibold text-[var(--ot-text)]">
                    Scramble net
                  </h2>
                  <span className="text-[10px] text-[var(--ot-text-muted)]">
                    {preferences.activeEvent === 'fto' ? '8-face' : '6-face'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onExpandScramble(scramble)}
                  aria-label="Expand scramble preview"
                  title="Click to expand scramble image"
                  data-testid="expand-scramble-button"
                  className="group relative w-full rounded-md p-1 transition-colors hover:bg-[var(--ot-surface-muted)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ot-accent)] cursor-zoom-in"
                >
                  <ScrambleNet event={preferences.activeEvent} scramble={scramble} />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--ot-bg)]/80 text-[var(--ot-text-muted)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    <Maximize2 className="h-3 w-3" />
                  </span>
                </button>
              </aside>
            )}
          </div>
        )}
      </div>

      {/* Mobile widgets on FTO: opposite side (directly below timer, above bottom nav) */}
      {!mobileWidgetsOnTop && mobileWidgetsBlock}

      {/* Clean bottom edge — quiet shortcut hint on larger screens */}
      <div className={`flex flex-col items-center gap-1.5 pb-1 ${zenClass}`}>

        {preferences.widgets.showShortcutHints && (
          <p
            className="hidden sm:block text-[11px] font-medium text-[var(--ot-text)]/82 tracking-wide"
            style={{
              textShadow:
                mode === 'dark'
                  ? '0 1px 10px rgba(0,0,0,0.95), 0 0 18px rgba(0,0,0,0.85)'
                  : '0 1px 10px rgba(255,250,245,0.98)',
            }}
          >
            Hold <kbd className="font-mono text-[var(--ot-text)]">Space</kbd> to ready
            <span aria-hidden="true" className="mx-2 opacity-50">·</span>
            <kbd className="font-mono text-[var(--ot-text)]">Alt+N</kbd> scramble
            <span aria-hidden="true" className="mx-2 opacity-50">·</span>
            <kbd className="font-mono text-[var(--ot-text)]">E</kbd> switch event
            <span aria-hidden="true" className="mx-2 opacity-50">·</span>
            <kbd className="font-mono text-[var(--ot-text)]">T</kbd> theme
            <span aria-hidden="true" className="mx-2 opacity-50">·</span>
            <kbd className="font-mono text-[var(--ot-text)]">F</kbd> focus
          </p>
        )}
      </div>
    </div>
  );
}
