import { CSSProperties } from 'react';
import { getActiveColors, getThemeMode } from '../core/themes';
import { CubeSettings, CustomColors, PuzzleEvent } from '../types/app';

interface SplitThemeBackdropProps {
  ftoSettings: CubeSettings;
  cubeSettings: CubeSettings;
  hoveredPuzzle: PuzzleEvent | null;
}

function buildPaneStyle(
  colors: CustomColors,
  glowStrength: number,
  anchorPct: string,
): CSSProperties {
  const glowOpacity = (glowStrength / 100) * 0.28;
  return {
    ['--ot-bg' as string]: colors.bg,
    ['--ot-surface' as string]: colors.surface,
    ['--ot-surface-muted' as string]: colors.surfaceMuted,
    ['--ot-border' as string]: colors.border,
    ['--ot-text' as string]: colors.text,
    ['--ot-accent' as string]: colors.accent,
    ['--ot-ready' as string]: colors.ready,
    ['--ot-hold' as string]: colors.hold,
    ['--ot-glow-opacity' as string]: String(glowOpacity),
    ['--ot-pane-anchor' as string]: anchorPct,
  };
}

function buildCornerGlow(colors: CustomColors, side: 'left' | 'right', glowStrength: number): string {
  const intensity = (glowStrength / 100) * 0.28;
  const xPrimary = side === 'left' ? '6%' : '94%';
  const xWash = side === 'left' ? '22%' : '78%';
  return [
    `radial-gradient(760px 620px at ${xPrimary} 14%, color-mix(in srgb, ${colors.accent} ${Math.round(intensity * 150 + 12)}%, transparent) 0%, color-mix(in srgb, ${colors.accent} ${Math.round(intensity * 70 + 4)}%, transparent) 32%, transparent 70%)`,
    `radial-gradient(880px 700px at ${xWash} 42%, color-mix(in srgb, ${colors.ready} ${Math.round(intensity * 48 + 4)}%, transparent) 0%, color-mix(in srgb, ${colors.accent} ${Math.round(intensity * 30)}%, transparent) 40%, transparent 72%)`,
    `radial-gradient(720px 560px at ${xPrimary} 96%, color-mix(in srgb, ${colors.surfaceMuted} 64%, transparent) 0%, transparent 66%)`,
  ].join(', ');
}

export function SplitThemeBackdrop({
  ftoSettings,
  cubeSettings,
  hoveredPuzzle,
}: SplitThemeBackdropProps) {
  const ftoColors = getActiveColors(ftoSettings.theme, ftoSettings.customColors);
  const cubeColors = getActiveColors(cubeSettings.theme, cubeSettings.customColors);
  const ftoMode = getThemeMode(ftoSettings.theme, ftoSettings.customColors);
  const cubeMode = getThemeMode(cubeSettings.theme, cubeSettings.customColors);

  const splitPct = hoveredPuzzle === 'fto' ? 58 : hoveredPuzzle === '3x3' ? 42 : 50;

  return (
    <div
      aria-hidden="true"
      data-testid="split-theme-backdrop"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Left world: FTO independent theme */}
      <div
        className="ot-split-pane"
        data-motif={ftoSettings.backgroundMotif}
        data-mode={ftoMode}
        style={buildPaneStyle(ftoColors, ftoSettings.accentGlowStrength, '26%')}
      >
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: buildCornerGlow(ftoColors, 'left', ftoSettings.accentGlowStrength),
            opacity: hoveredPuzzle === '3x3' ? 0.68 : 1,
          }}
        />
        {ftoSettings.backgroundMotif !== 'clean' && (
          <div className="absolute inset-0 overflow-hidden">
            {[
              { x: '8%', y: '18%', s: 2.4, dur: '13s', delay: '0s' },
              { x: '17%', y: '34%', s: 1.8, dur: '17s', delay: '-4s' },
              { x: '29%', y: '14%', s: 2, dur: '15s', delay: '-7s' },
              { x: '13%', y: '56%', s: 1.6, dur: '19s', delay: '-2s' },
            ].map((m, idx) => (
              <span
                key={`fto-${idx}`}
                className="ot-mote absolute rounded-full"
                style={{
                  left: m.x,
                  top: m.y,
                  width: `${m.s}px`,
                  height: `${m.s}px`,
                  backgroundColor: ftoColors.accent,
                  boxShadow: `0 0 8px ${ftoColors.accent}`,
                  ['--mote-dur' as string]: m.dur,
                  ['--mote-delay' as string]: m.delay,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Right world: 3x3 independent theme smoothly feathered across the center */}
      <div
        className="ot-split-pane ot-split-mask-right"
        data-motif={cubeSettings.backgroundMotif}
        data-mode={cubeMode}
        style={{
          ...buildPaneStyle(cubeColors, cubeSettings.accentGlowStrength, '74%'),
          ['--ot-split' as string]: `${splitPct}%`,
        }}
      >
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: buildCornerGlow(cubeColors, 'right', cubeSettings.accentGlowStrength),
            opacity: hoveredPuzzle === 'fto' ? 0.68 : 1,
          }}
        />
        {cubeSettings.backgroundMotif !== 'clean' && (
          <div className="absolute inset-0 overflow-hidden">
            {[
              { x: '91%', y: '18%', s: 2.4, dur: '14s', delay: '-1s' },
              { x: '82%', y: '36%', s: 1.8, dur: '18s', delay: '-5s' },
              { x: '71%', y: '16%', s: 2, dur: '16s', delay: '-8s' },
              { x: '86%', y: '58%', s: 1.6, dur: '20s', delay: '-3s' },
            ].map((m, idx) => (
              <span
                key={`3x3-${idx}`}
                className="ot-mote absolute rounded-full"
                style={{
                  left: m.x,
                  top: m.y,
                  width: `${m.s}px`,
                  height: `${m.s}px`,
                  backgroundColor: cubeColors.accent,
                  boxShadow: `0 0 8px ${cubeColors.accent}`,
                  ['--mote-dur' as string]: m.dur,
                  ['--mote-delay' as string]: m.delay,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Whisper-subtle atmospheric confluence where the two themes meet */}
      <div
        className="ot-split-seam-glow absolute inset-y-0 w-[26vw] min-w-[200px] max-w-[380px] -translate-x-1/2"
        style={{
          left: `${splitPct}%`,
          background: `radial-gradient(ellipse 46% 52% at 44% 46%, color-mix(in srgb, ${ftoColors.accent} 12%, transparent), transparent 72%), radial-gradient(ellipse 46% 52% at 56% 46%, color-mix(in srgb, ${cubeColors.accent} 12%, transparent), transparent 72%)`,
        }}
      />

      {/* Soft balanced vignette framing both halves */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to right, color-mix(in srgb, ${ftoColors.bg} 42%, transparent) 0%, transparent 16%, transparent 84%, color-mix(in srgb, ${cubeColors.bg} 42%, transparent) 100%)`,
        }}
      />
    </div>
  );
}
