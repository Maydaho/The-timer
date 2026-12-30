import { useRef, useState } from 'react';
import {
  Dices,
  Download,
  Keyboard,
  LayoutGrid,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Type,
  Upload,
  User,
  Volume2,
} from 'lucide-react';
import { speakInspectionCue } from '../../core/audio';
import { exportThemeJson, sanitizeCubeSettings } from '../../core/preferences';
import {
  BACKGROUND_MOTIF_OPTIONS,
  CUSTOM_COLOR_FIELDS,
  generateHarmoniousColors,
  getActiveColors,
  getContrastTextFor,
  getThemeMode,
  getTimerFontFamily,
  HOLD_DELAY_OPTIONS,
  LAYOUT_MODE_OPTIONS,
  SURFACE_STYLE_OPTIONS,
  THEMES,
  TIMER_FONT_OPTIONS,
  UI_FONT_OPTIONS,
} from '../../core/themes';
import {
  CubeSettings,
  CustomColors,
  DecimalPrecision,
  PuzzleEvent,
  ThemeId,
  UiDensity,
  WidgetVisibility,
} from '../../types/app';

interface SettingsViewProps {
  activeEvent: PuzzleEvent;
  cuberName: string;
  settings: CubeSettings;
  onChangeEvent: (event: PuzzleEvent) => void;
  onUpdateCuberName: (name: string) => void;
  onUpdateSettings: (patch: Partial<CubeSettings>) => void;
  onResetCubeSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenAccount: () => void;
  onOpenImport: () => void;
  accountSignedIn?: boolean;
}

type SettingsTab = 'theme' | 'fonts' | 'layout' | 'timing';

const TAB_ITEMS: ReadonlyArray<{ id: SettingsTab; label: string; icon: typeof Palette }> = [
  { id: 'theme', label: 'Theme', icon: Palette },
  { id: 'fonts', label: 'Fonts', icon: Type },
  { id: 'layout', label: 'Layout', icon: LayoutGrid },
  { id: 'timing', label: 'Timing', icon: SlidersHorizontal },
];

const WIDGET_CONTROLS: ReadonlyArray<{ key: keyof WidgetVisibility; label: string; desc: string }> = [
  { key: 'showGreeting', label: 'Greeting', desc: 'Time-of-day note with your name' },
  { key: 'showGeometryArt', label: '3D puzzle stage', desc: 'Theme-lit 3D puzzle behind the timer' },
  { key: 'showScramble', label: 'Scramble banner', desc: 'Active scramble above the digits' },
  { key: 'showScramblePreview', label: 'Scramble net', desc: 'Clickable 2D face net widget' },
  { key: 'showStatsRail', label: 'Session pulse', desc: 'Best, Mean, Ao5, and Ao12 card' },
  { key: 'showSolveList', label: 'Recent solves', desc: 'Scrollable solve history panel' },
  { key: 'showShortcutHints', label: 'Shortcut hints', desc: 'Key tips along the bottom' },
];

export function SettingsView({
  activeEvent,
  cuberName,
  settings,
  onChangeEvent,
  onUpdateCuberName,
  onUpdateSettings,
  onResetCubeSettings,
  onOpenShortcuts,
  onOpenAccount,
  onOpenImport,
  accountSignedIn = false,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>('theme');

  const eventLabel = activeEvent === 'fto' ? 'FTO' : '3x3';
  const activeColors = getActiveColors(settings.theme, settings.customColors);
  const currentMode = getThemeMode(settings.theme, settings.customColors);

  const applyThemeSelection = (theme: ThemeId, customColors: CustomColors) => {
    onUpdateSettings({ theme, customColors });
  };

  const handleColorChange = (key: keyof CustomColors, value: string) => {
    const next: CustomColors = { ...activeColors, [key]: value };
    if (key === 'accent') {
      next.accentFg = getContrastTextFor(value);
    }
    applyThemeSelection('custom', next);
  };

  const handleRemix = (mode: 'dark' | 'light') => {
    const seed = Math.floor(Math.random() * 360);
    applyThemeSelection('custom', generateHarmoniousColors(seed, mode));
  };

  const handleExportTheme = () => {
    const blob = new Blob([exportThemeJson(settings, activeEvent)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `octatimer-${activeEvent}-theme-${settings.theme}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportTheme = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<CubeSettings>;
      const safe = sanitizeCubeSettings({ ...settings, ...parsed }, activeEvent, settings);
      onUpdateSettings({
        theme: safe.theme,
        customColors: safe.customColors,
        timerFont: safe.timerFont,
        uiFont: safe.uiFont,
        timerSizePx: safe.timerSizePx,
        timerWeight: safe.timerWeight,
        timerTracking: safe.timerTracking,
        cornerRadiusPx: safe.cornerRadiusPx,
        backgroundMotif: safe.backgroundMotif,
        surfaceStyle: safe.surfaceStyle,
        accentGlowStrength: safe.accentGlowStrength,
        panelOpacity: safe.panelOpacity,
      });
      setImportNotice(`Imported into ${eventLabel}.`);
    } catch {
      setImportNotice('Could not read theme JSON file.');
    }
  };

  return (
    <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 pt-5 pb-24 sm:px-6">
      {/* Top header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ot-border)] pb-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ot-text)]">
              {eventLabel} Settings
            </h1>
            <p className="text-xs text-[var(--ot-text-muted)]">
              Independent setup for {activeEvent === 'fto' ? 'Face-Turning Octahedron' : "3x3 Rubik's Cube"} only.
            </p>
          </div>

          <div
            role="group"
            aria-label="Choose cube settings to edit"
            className="inline-flex items-center rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] p-0.5"
          >
            {(['fto', '3x3'] as const).map((ev) => {
              const selected = activeEvent === ev;
              return (
                <button
                  key={ev}
                  type="button"
                  data-testid={`settings-event-${ev}`}
                  aria-pressed={selected}
                  onClick={() => onChangeEvent(ev)}
                  className={`min-h-[30px] rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--ot-accent)] text-[var(--ot-accent-fg)]'
                      : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                  }`}
                >
                  {ev === 'fto' ? 'FTO' : '3x3'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenAccount}
            data-testid="settings-account-button"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-2.5 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <User
              className="h-3.5 w-3.5"
              style={{ color: accountSignedIn ? 'var(--ot-ready)' : 'var(--ot-accent)' }}
              aria-hidden="true"
            />
            <span>{accountSignedIn ? 'Account synced' : 'Account'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-2.5 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-[var(--ot-accent)]" aria-hidden="true" />
            <span>Import solves</span>
          </button>
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-2.5 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Keyboard className="h-3.5 w-3.5 text-[var(--ot-accent)]" aria-hidden="true" />
            <span>Shortcuts</span>
          </button>
          <button
            type="button"
            onClick={handleExportTheme}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-2.5 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-2.5 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              void handleImportTheme(e.target.files?.[0]);
              e.currentTarget.value = '';
            }}
          />
          <button
            type="button"
            onClick={onResetCubeSettings}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-2.5 text-xs font-medium text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset {eventLabel}</span>
          </button>
        </div>
      </header>

      {importNotice && (
        <p className="mt-2 text-xs font-medium text-[var(--ot-accent)]" role="status">
          {importNotice}
        </p>
      )}

      {/* Centered category tab bar */}
      <div className="mt-4 flex justify-center">
        <div
          role="tablist"
          aria-label="Settings categories"
          className="ot-panel inline-flex items-center gap-1 p-1"
        >
          {TAB_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`settings-tab-${id}`}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--ot-accent)] text-[var(--ot-accent-fg)]'
                    : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Centered 3D Cube Stage flanked by Left & Right frosted control rails */}
      <div className="mt-5 grid flex-1 items-start gap-5 lg:grid-cols-[minmax(310px,380px)_1fr_minmax(310px,380px)]">
        {/* LEFT RAIL */}
        <aside className="ot-panel p-5 space-y-5 order-2 lg:order-1">
          {activeTab === 'theme' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-[var(--font-display)] text-sm font-semibold text-[var(--ot-text)]">
                    Color themes
                  </h2>
                  <p className="text-[11px] text-[var(--ot-text-muted)]">
                    Applies only to {eventLabel}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleRemix('dark')}
                    className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--ot-accent)] px-2 text-[11px] font-semibold text-[var(--ot-accent-fg)] hover:opacity-90 cursor-pointer"
                  >
                    <Dices className="h-3 w-3" aria-hidden="true" />
                    <span>Dark</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemix('light')}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--ot-border)] px-2 text-[11px] font-semibold text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] cursor-pointer"
                  >
                    <Dices className="h-3 w-3" aria-hidden="true" />
                    <span>Light</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {THEMES.map((theme) => {
                  const selected = settings.theme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => applyThemeSelection(theme.id, { ...theme.colors })}
                      className={`flex flex-col rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                          : 'border-[var(--ot-border)] bg-[var(--ot-bg)]/35 hover:bg-[var(--ot-surface-muted)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[var(--ot-text)] truncate">
                          {theme.name}
                        </span>
                        <span className="text-[10px] text-[var(--ot-text-muted)] capitalize">
                          {theme.mode}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center gap-1" aria-hidden="true">
                        <span className="h-3.5 w-6 rounded-sm border border-white/10" style={{ backgroundColor: theme.colors.bg }} />
                        <span className="h-3.5 w-6 rounded-sm border border-white/10" style={{ backgroundColor: theme.colors.surface }} />
                        <span className="h-3.5 w-6 rounded-sm border border-white/10" style={{ backgroundColor: theme.colors.accent }} />
                        <span className="h-3.5 w-3.5 rounded-full border border-white/10" style={{ backgroundColor: theme.colors.text }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'fonts' && (
            <div>
              <div className="flex items-baseline justify-between mb-3">
                <h2 id="studio-type-heading" className="font-[var(--font-display)] text-sm font-semibold text-[var(--ot-text)]">
                  Timer digit font ({TIMER_FONT_OPTIONS.length})
                </h2>
                <span className="text-[11px] text-[var(--ot-text-muted)]">{eventLabel} only</span>
              </div>
              <div className="grid gap-1.5">
                {TIMER_FONT_OPTIONS.map((font) => {
                  const active = settings.timerFont === font.id;
                  const specimenPx = Math.round(19 * (font.sampleScale ?? 1));
                  return (
                    <button
                      key={font.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ timerFont: font.id })}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left transition-colors cursor-pointer min-h-[42px] ${
                        active
                          ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                          : 'border-[var(--ot-border)] bg-[var(--ot-bg)]/35 hover:bg-[var(--ot-surface-muted)]'
                      }`}
                    >
                      <div className="min-w-0 pr-1">
                        <div className="text-xs font-semibold text-[var(--ot-text)] truncate">{font.label}</div>
                        <div className="text-[10px] text-[var(--ot-text-muted)] truncate">{font.vibe}</div>
                      </div>
                      <span
                        className="font-semibold font-tabular shrink-0 leading-none text-[var(--ot-text)]"
                        style={{
                          fontFamily: font.cssFamily,
                          fontSize: `${specimenPx}px`,
                        }}
                      >
                        8.74
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'layout' && (
            <>
              <div>
                <h2 className="font-[var(--font-display)] text-sm font-semibold text-[var(--ot-text)] mb-2.5">
                  Workspace layout
                </h2>
                <div className="grid gap-2">
                  {LAYOUT_MODE_OPTIONS.map((mode) => {
                    const active = settings.layoutMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({ layoutMode: mode.id })}
                        className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                            : 'border-[var(--ot-border)] bg-[var(--ot-bg)]/35 hover:bg-[var(--ot-surface-muted)]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[var(--ot-text)]">{mode.label}</div>
                        <div className="mt-0.5 text-[11px] text-[var(--ot-text-muted)]">{mode.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                  Background design ({BACKGROUND_MOTIF_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {BACKGROUND_MOTIF_OPTIONS.map((m) => {
                    const active = settings.backgroundMotif === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({ backgroundMotif: m.id })}
                        className={`flex flex-col gap-1.5 rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                            : 'border-[var(--ot-border)] bg-[var(--ot-bg)]/30 text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          data-motif={m.id}
                          className="ot-motif-swatch block h-9 w-full rounded border border-white/10 bg-cover bg-center"
                        />
                        <div className="text-[11px] font-semibold truncate">{m.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab === 'timing' && (
            <div className="space-y-4">
              <h2 className="font-[var(--font-display)] text-sm font-semibold text-[var(--ot-text)]">
                Timer &amp; audio ({eventLabel})
              </h2>
              <div>
                <label htmlFor="pref-hold-delay" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1.5">
                  Hold-to-ready delay
                </label>
                <select
                  id="pref-hold-delay"
                  value={settings.holdDelayMs}
                  onChange={(e) => onUpdateSettings({ holdDelayMs: Number(e.target.value) })}
                  className="h-10 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)] px-3 text-sm text-[var(--ot-text)] cursor-pointer"
                >
                  {HOLD_DELAY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pref-density" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1.5">
                  Density
                </label>
                <select
                  id="pref-density"
                  value={settings.density}
                  onChange={(e) => onUpdateSettings({ density: e.target.value as UiDensity })}
                  className="h-10 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)] px-3 text-sm text-[var(--ot-text)] cursor-pointer"
                >
                  <option value="comfortable">Comfortable</option>
                  <option value="compact">Compact</option>
                </select>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="pref-volume" className="font-semibold text-[var(--ot-text-muted)]">
                    Audio cue volume
                  </label>
                  <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                    {Math.round(settings.soundVolume * 100)}%
                  </span>
                </div>
                <input
                  id="pref-volume"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.soundVolume * 100)}
                  onChange={(e) => onUpdateSettings({ soundVolume: Number(e.target.value) / 100 })}
                  className="ot-slider w-full"
                />
              </div>
            </div>
          )}
        </aside>

        {/* OPEN CENTER WINDOW — LIVE 3D CUBE SITS DEAD CENTER HERE */}
        <section
          aria-label="Live centered cube preview"
          data-testid="settings-preview-card"
          className="order-1 lg:order-2 flex flex-col items-center justify-between min-h-[260px] lg:min-h-[660px] py-2 text-center pointer-events-none"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-3 py-1 text-[11px] font-medium text-[var(--ot-text-muted)]">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--ot-accent)' }}
            />
            <span>{settings.mainCube}</span>
          </div>

          <div className="mt-auto rounded-2xl border border-[var(--ot-border)] bg-[var(--ot-surface-panel)] px-6 py-3.5 pointer-events-auto">
            <p
              className="font-medium text-[var(--ot-text)]/90"
              style={{
                fontFamily: getTimerFontFamily(settings.timerFont),
                fontSize: `clamp(12px, 1.3vw, ${Math.min(settings.scrambleSizePx, 19)}px)`,
              }}
            >
              {activeEvent === '3x3'
                ? "R U2 F' D L2 B' R' U'"
                : "R U' F BR L' D B' BL"}
            </p>
            <div
              className="mt-1.5 leading-none font-tabular text-[var(--ot-text)]"
              style={{
                fontFamily: getTimerFontFamily(settings.timerFont),
                fontSize: `clamp(34px, 4.4vw, ${Math.min(settings.timerSizePx, 66)}px)`,
                fontWeight: settings.timerWeight,
                letterSpacing: `${settings.timerTracking}em`,
              }}
            >
              {settings.decimals === 3 ? '12.486' : '12.49'}
            </div>
            <div className="mt-2 flex items-center justify-center gap-4 text-[11px] font-medium">
              <span style={{ color: 'var(--ot-ready)' }}>Ready</span>
              <span style={{ color: 'var(--ot-hold)' }}>Hold</span>
              <span style={{ color: 'var(--ot-danger)' }}>DNF</span>
            </div>
          </div>
        </section>

        {/* RIGHT RAIL */}
        <aside className="ot-panel p-5 space-y-5 order-3">
          {activeTab === 'theme' && (
            <>
              <div>
                <h2 className="font-[var(--font-display)] text-sm font-semibold text-[var(--ot-text)]">
                  Identity
                </h2>
                <div className="mt-3 space-y-3">
                  <div>
                    <label htmlFor="pref-name" className="block text-[11px] font-semibold text-[var(--ot-text-muted)] mb-1">
                      Your name
                    </label>
                    <input
                      id="pref-name"
                      type="text"
                      maxLength={40}
                      placeholder="e.g. Alex"
                      value={cuberName}
                      onChange={(e) => onUpdateCuberName(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/70 px-3 text-xs text-[var(--ot-text)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pref-main-cube" className="block text-[11px] font-semibold text-[var(--ot-text-muted)] mb-1">
                      Main {eventLabel} hardware
                    </label>
                    <input
                      id="pref-main-cube"
                      type="text"
                      maxLength={48}
                      placeholder={activeEvent === 'fto' ? 'e.g. DianSheng FTO' : 'e.g. GAN 12 MagLev'}
                      value={settings.mainCube}
                      onChange={(e) => onUpdateSettings({ mainCube: e.target.value })}
                      className="h-9 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/70 px-3 text-xs text-[var(--ot-text)]"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-[var(--ot-border)] pt-4">
                <h3 className="font-[var(--font-display)] text-sm font-semibold text-[var(--ot-text)]">
                  Custom color workshop
                </h3>
                <p className="mt-0.5 text-[11px] text-[var(--ot-text-muted)]">
                  Mode: {currentMode === 'dark' ? 'Dark' : 'Light'}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {CUSTOM_COLOR_FIELDS.map((field) => (
                    <label
                      key={field.key}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/35 px-2.5 py-2 cursor-pointer hover:bg-[var(--ot-surface-muted)] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold leading-tight text-[var(--ot-text)]">{field.label}</div>
                        <div className="font-mono text-[10px] uppercase text-[var(--ot-text-muted)] font-tabular">
                          {activeColors[field.key]}
                        </div>
                      </div>
                      <input
                        type="color"
                        value={activeColors[field.key]}
                        onChange={(e) => handleColorChange(field.key, e.target.value)}
                        aria-label={field.label}
                        className="h-6 w-8 rounded border border-[var(--ot-border)] bg-transparent p-0.5 shrink-0 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'fonts' && (
            <>
              <div>
                <h2 className="font-[var(--font-display)] text-sm font-semibold text-[var(--ot-text)] mb-2.5">
                  Interface font ({UI_FONT_OPTIONS.length})
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {UI_FONT_OPTIONS.map((f) => {
                    const active = settings.uiFont === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({ uiFont: f.id })}
                        className={`flex flex-col rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                            : 'border-[var(--ot-border)] bg-[var(--ot-bg)]/35 hover:bg-[var(--ot-surface-muted)]'
                        }`}
                      >
                        <span
                          className="text-xs font-semibold text-[var(--ot-text)] truncate"
                          style={{ fontFamily: f.cssFamily }}
                        >
                          {f.label}
                        </span>
                        <span className="text-[10px] text-[var(--ot-text-muted)] truncate">
                          {f.vibe}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[var(--ot-border)] pt-4 space-y-3.5">
                <div>
                  <label htmlFor="pref-decimals" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1">
                    Decimal precision
                  </label>
                  <select
                    id="pref-decimals"
                    value={settings.decimals}
                    onChange={(e) =>
                      onUpdateSettings({ decimals: Number(e.target.value) as DecimalPrecision })
                    }
                    className="h-9 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)] px-2.5 text-xs text-[var(--ot-text)] cursor-pointer"
                  >
                    <option value={2}>2 decimals (0.00)</option>
                    <option value={3}>3 decimals (0.000)</option>
                  </select>
                </div>

                {[
                  { id: 'pref-timer-size', label: 'Timer font size', min: 48, max: 172, step: 1, val: settings.timerSizePx, out: `${settings.timerSizePx} px`, onChange: (v: number) => onUpdateSettings({ timerSizePx: v }) },
                  { id: 'pref-timer-weight', label: 'Timer weight', min: 400, max: 700, step: 100, val: settings.timerWeight, out: `${settings.timerWeight}`, onChange: (v: number) => onUpdateSettings({ timerWeight: v }) },
                  { id: 'pref-tracking', label: 'Digit tracking', min: -0.06, max: 0.08, step: 0.01, val: settings.timerTracking, out: `${settings.timerTracking.toFixed(2)} em`, onChange: (v: number) => onUpdateSettings({ timerTracking: v }) },
                  { id: 'pref-scramble-size', label: 'Scramble size', min: 14, max: 28, step: 1, val: settings.scrambleSizePx, out: `${settings.scrambleSizePx} px`, onChange: (v: number) => onUpdateSettings({ scrambleSizePx: v }) },
                  { id: 'pref-radius', label: 'Panel roundness', min: 0, max: 24, step: 1, val: settings.cornerRadiusPx, out: `${settings.cornerRadiusPx} px`, onChange: (v: number) => onUpdateSettings({ cornerRadiusPx: v }) },
                ].map((s) => (
                  <div key={s.id}>
                    <div className="flex justify-between text-xs mb-1">
                      <label htmlFor={s.id} className="font-semibold text-[var(--ot-text)]">
                        {s.label}
                      </label>
                      <span className="font-mono text-[var(--ot-text-muted)] font-tabular">{s.out}</span>
                    </div>
                    <input
                      id={s.id}
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={s.val}
                      onChange={(e) => s.onChange(Number(e.target.value))}
                      className="ot-slider w-full"
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === 'layout' && (
            <>
              <div className="space-y-3.5">
                <div>
                  <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                    Surface finish
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SURFACE_STYLE_OPTIONS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={settings.surfaceStyle === s.id}
                        onClick={() => onUpdateSettings({ surfaceStyle: s.id })}
                        className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                          settings.surfaceStyle === s.id
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                            : 'border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="pref-glow" className="font-semibold text-[var(--ot-text-muted)]">
                      Ambient glow
                    </label>
                    <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                      {settings.accentGlowStrength}%
                    </span>
                  </div>
                  <input
                    id="pref-glow"
                    type="range"
                    min={0}
                    max={100}
                    value={settings.accentGlowStrength}
                    onChange={(e) => onUpdateSettings({ accentGlowStrength: Number(e.target.value) })}
                    className="ot-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="pref-panel-opacity" className="font-semibold text-[var(--ot-text-muted)]">
                      Panel opacity
                    </label>
                    <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                      {settings.panelOpacity}%
                    </span>
                  </div>
                  <input
                    id="pref-panel-opacity"
                    type="range"
                    min={35}
                    max={100}
                    value={settings.panelOpacity}
                    onChange={(e) => onUpdateSettings({ panelOpacity: Number(e.target.value) })}
                    className="ot-slider w-full"
                  />
                </div>
              </div>

              <div className="border-t border-[var(--ot-border)] pt-3 divide-y divide-[var(--ot-border)]">
                {WIDGET_CONTROLS.map((w) => (
                  <label
                    key={w.key}
                    className="flex items-center justify-between gap-3 py-2.5 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-medium text-[var(--ot-text)]">{w.label}</div>
                      <div className="text-[11px] text-[var(--ot-text-muted)]">{w.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.widgets[w.key]}
                      onChange={(e) =>
                        onUpdateSettings({
                          widgets: { ...settings.widgets, [w.key]: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[var(--ot-accent)] shrink-0 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </>
          )}

          {activeTab === 'timing' && (
            <div className="divide-y divide-[var(--ot-border)]">
              {[
                { key: 'inspectionEnabled' as const, title: 'WCA 15-second inspection', desc: 'Automatic +2 at 15s and DNF at 17s.' },
                { key: 'inspectionAudio' as const, title: 'Inspection cues (8s / 12s)', desc: 'Audio tones at WCA warning marks.' },
                { key: 'inspectionVoice' as const, title: 'Voice inspection alerts', desc: 'Spoken "8 seconds", "12 seconds", "+2", and "DNF".' },
                { key: 'solveAudio' as const, title: 'Timer & PB feedback tones', desc: 'Ready, start, stop, and PB chimes.' },
                { key: 'hideUiWhileTiming' as const, title: 'Zen mode while timing', desc: 'Fade panels during active solves.' },
                { key: 'reducedMotion' as const, title: 'Reduced motion', desc: 'Pause geometric drift and transitions.' },
              ].map((item) => (
                <label key={item.key} className="flex items-center justify-between gap-3 py-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-[var(--ot-text)]">{item.title}</div>
                    <div className="text-[11px] text-[var(--ot-text-muted)]">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    data-testid={`setting-toggle-${item.key}`}
                    checked={settings[item.key]}
                    onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                    className="h-4 w-4 accent-[var(--ot-accent)] shrink-0 cursor-pointer"
                  />
                </label>
              ))}
              <div className="pt-3 flex items-center justify-between gap-3">
                <span className="text-[11px] text-[var(--ot-text-muted)]">
                  Preview spoken callout at current volume
                </span>
                <button
                  type="button"
                  data-testid="test-voice-alert"
                  onClick={() => speakInspectionCue('test', Math.max(0.25, settings.soundVolume))}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-muted)]/60 px-3 text-xs font-semibold text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[var(--ot-accent)]" aria-hidden="true" />
                  <span>Test voice</span>
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
