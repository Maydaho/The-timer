import { ArrowRight } from 'lucide-react';
import { formatAvg, formatTime, SessionStats } from '../core/stats';
import {
  getActiveColors,
  getRelativeLuminance,
  getThemeName,
  getTimerFontFamily,
  mixHexColors,
} from '../core/themes';
import { CubeSettings, PuzzleEvent } from '../types/app';
import { OctaTimerLogo } from './OctaTimerLogo';

interface SessionCubePickerProps {
  cuberName: string;
  ftoSettings: CubeSettings;
  cubeSettings: CubeSettings;
  ftoStats: SessionStats;
  cubeStats: SessionStats;
  hoveredPuzzle: PuzzleEvent | null;
  onHoverPuzzle: (event: PuzzleEvent | null) => void;
  onSelectPuzzle: (event: PuzzleEvent) => void;
}

function getSessionGreeting(name: string): string {
  const hour = new Date().getHours();
  const base = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return name.trim() ? `${base}, ${name.trim()}` : base;
}

function formatTodayDate(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function SessionCubePicker({
  cuberName,
  ftoSettings,
  cubeSettings,
  ftoStats,
  cubeStats,
  hoveredPuzzle,
  onHoverPuzzle,
  onSelectPuzzle,
}: SessionCubePickerProps) {
  const greeting = getSessionGreeting(cuberName);
  const dateLabel = formatTodayDate();

  const ftoColors = getActiveColors(ftoSettings.theme, ftoSettings.customColors);
  const cubeColors = getActiveColors(cubeSettings.theme, cubeSettings.customColors);
  const blendRatio = hoveredPuzzle === 'fto' ? 0.34 : hoveredPuzzle === '3x3' ? 0.66 : 0.5;
  const midpointBg = mixHexColors(ftoColors.bg, cubeColors.bg, blendRatio);
  const isLightCenter = getRelativeLuminance(midpointBg) > 0.44;
  const headerText = isLightCenter ? '#161013' : '#fcf8f5';
  const headerMuted = isLightCenter ? 'rgba(22, 16, 19, 0.84)' : 'rgba(252, 248, 245, 0.88)';
  const headerSubtle = isLightCenter ? 'rgba(22, 16, 19, 0.72)' : 'rgba(252, 248, 245, 0.76)';
  const headerShadow = isLightCenter
    ? '0 1px 12px rgba(255, 255, 255, 0.72), 0 2px 24px rgba(255, 255, 255, 0.45)'
    : '0 1px 12px rgba(0, 0, 0, 0.55), 0 3px 26px rgba(0, 0, 0, 0.38)';

  const cards: ReadonlyArray<{
    event: PuzzleEvent;
    title: string;
    subtitle: string;
    settings: CubeSettings;
    stats: SessionStats;
  }> = [
    {
      event: 'fto',
      title: 'FTO',
      subtitle: 'Face-Turning Octahedron',
      settings: ftoSettings,
      stats: ftoStats,
    },
    {
      event: '3x3',
      title: '3x3',
      subtitle: "3x3 Rubik's Cube",
      settings: cubeSettings,
      stats: cubeStats,
    },
  ];

  return (
    <div
      data-testid="session-cube-picker"
      className="fixed inset-0 z-40 flex flex-col items-center justify-between px-4 py-8 sm:px-8 sm:py-10 pointer-events-none"
    >
      {/* Top greeting & date centered across the smooth split */}
      <header
        className="flex flex-col items-center text-center pointer-events-auto transition-colors duration-300"
        style={{ textShadow: headerShadow }}
      >
        <div
          className="mb-3 inline-flex items-center gap-2 text-xs font-semibold tracking-wide"
          style={{ color: headerMuted }}
        >
          <OctaTimerLogo className="h-5 w-5" />
          <span>OctaTimer</span>
        </div>
        <h1
          className="font-[var(--font-display)] text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight"
          style={{ color: headerText }}
        >
          {greeting}
        </h1>
        <p className="mt-2 text-sm" style={{ color: headerMuted }}>
          {dateLabel}
        </p>
        <p className="mt-1 text-xs" style={{ color: headerSubtle }}>
          Choose a puzzle to start this session
        </p>
      </header>

      {/* Open center viewport showcases both live 3D cubes side by side over their themes */}
      <div className="flex-1 w-full max-w-[1040px] min-h-[180px] sm:min-h-[260px]" aria-hidden="true" />

      {/* Dual independent puzzle selector cards */}
      <section
        aria-label="Choose puzzle for this session"
        className="w-full max-w-[920px] grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 pointer-events-auto"
      >
        {cards.map(({ event, title, subtitle, settings, stats }) => {
          const colors = getActiveColors(settings.theme, settings.customColors);
          const font = getTimerFontFamily(settings.timerFont);
          const dec = settings.decimals;
          const isHovered = hoveredPuzzle === event;
          const isDimmed = hoveredPuzzle !== null && hoveredPuzzle !== event;
          const themeName = getThemeName(settings.theme);

          return (
            <button
              key={event}
              type="button"
              data-testid={`pick-cube-${event}`}
              onClick={() => onSelectPuzzle(event)}
              onMouseEnter={() => onHoverPuzzle(event)}
              onMouseLeave={() => onHoverPuzzle(null)}
              onFocus={() => onHoverPuzzle(event)}
              onBlur={() => onHoverPuzzle(null)}
              className="group flex flex-col text-left rounded-2xl border p-5 sm:p-6 transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2"
              style={{
                backgroundColor: `color-mix(in srgb, ${colors.surface} ${settings.panelOpacity}%, transparent)`,
                borderColor: isHovered
                  ? `color-mix(in srgb, ${colors.accent} 62%, ${colors.border})`
                  : `color-mix(in srgb, ${colors.border} 92%, ${colors.accent} 22%)`,
                color: colors.text,
                opacity: isDimmed ? 0.88 : 1,
                boxShadow: isHovered
                  ? `0 20px 44px -22px color-mix(in srgb, ${colors.accent} 32%, rgba(0,0,0,0.68)), inset 0 1px 0 color-mix(in srgb, ${colors.text} 10%, transparent)`
                  : `0 18px 40px -24px rgba(0,0,0,0.55), inset 0 1px 0 color-mix(in srgb, ${colors.text} 7%, transparent)`,
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: colors.accent,
                        boxShadow: `0 0 12px ${colors.accent}`,
                      }}
                    />
                    <span
                      className="text-xl sm:text-2xl font-semibold tracking-tight leading-none"
                      style={{ fontFamily: font }}
                    >
                      {title}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs" style={{ color: colors.textMuted }}>
                    {themeName} · {settings.mainCube} · {subtitle}
                  </p>
                </div>

                <span
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-transform group-hover:translate-x-0.5 shrink-0"
                  style={{
                    backgroundColor: colors.accent,
                    color: colors.accentFg,
                  }}
                >
                  <span>Enter</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              <div
                className="mt-4 pt-3.5 border-t grid grid-cols-3 gap-3 text-center"
                style={{ borderColor: `color-mix(in srgb, ${colors.border} 80%, transparent)` }}
              >
                <div>
                  <div className="text-[11px] font-medium" style={{ color: colors.textMuted }}>
                    Solves
                  </div>
                  <div
                    className="mt-0.5 text-sm sm:text-base font-semibold font-tabular"
                    style={{ fontFamily: font }}
                  >
                    {stats.count}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium" style={{ color: colors.textMuted }}>
                    Best
                  </div>
                  <div
                    className="mt-0.5 text-sm sm:text-base font-semibold font-tabular"
                    style={{
                      fontFamily: font,
                      color: stats.best !== null ? colors.ready : colors.text,
                    }}
                  >
                    {stats.best !== null ? formatTime(stats.best, dec) : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium" style={{ color: colors.textMuted }}>
                    Ao5
                  </div>
                  <div
                    className="mt-0.5 text-sm sm:text-base font-semibold font-tabular"
                    style={{ fontFamily: font }}
                  >
                    {formatAvg(stats.currentAo5 ?? stats.bestAo5, dec)}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </section>
    </div>
  );
}
