import {
  BackgroundMotif,
  CubeSettings,
  CustomColors,
  DecimalPrecision,
  LayoutMode,
  PuzzleEvent,
  StatsCardId,
  StatsChartStyle,
  StatsColorScheme,
  StatsColumns,
  StatsPreferences,
  StatsRange,
  SurfaceStyle,
  ThemeId,
  TimerFontId,
  UiDensity,
  UiFontId,
  UserPreferences,
  WidgetVisibility,
} from '../types/app';
import { isHexColor, isValidThemeId, THEME_MAP } from './themes';

export const PREFERENCES_STORAGE_KEY = 'octatimer.preferences.v2';
export const SESSION_CUBE_PICKED_KEY = 'octatimer.sessionCubePicked.v1';

export const ALL_STATS_CARDS: readonly StatsCardId[] = [
  'best-ever',
  'recent-solves',
  'personal-bests',
  'distribution',
  'consistency',
  'goal',
  'practice',
  'sub-x',
  'time-of-day',
  'solve-log',
];

export const DEFAULT_STATS_PREFERENCES: StatsPreferences = {
  visibleCards: {
    'best-ever': true,
    'recent-solves': true,
    'personal-bests': true,
    distribution: true,
    consistency: true,
    goal: true,
    practice: true,
    'sub-x': true,
    'time-of-day': true,
    'solve-log': true,
  },
  cardOrder: [...ALL_STATS_CARDS],
  defaultRange: 'all',
  distributionBins: 0,
  showMedianLine: true,
  chartStyle: 'area',
  colorScheme: 'classic',
  columns: 'auto',
  heatmapWeeks: 0,
  goalMs3x3: 15000,
  goalMsFto: 25000,
};

export const DEFAULT_WIDGETS: WidgetVisibility = {
  showScramble: true,
  showScramblePreview: true,
  showStatsRail: true,
  showSolveList: true,
  showGreeting: true,
  showShortcutHints: true,
  showGeometryArt: true,
};

export function createDefaultCubeSettings(event: PuzzleEvent): CubeSettings {
  const isFto = event === 'fto';
  const theme: ThemeId = isFto ? 'burgundy' : 'obsidian';
  return {
    theme,
    customColors: { ...THEME_MAP[theme].colors },
    mainCube: isFto ? 'Primary FTO' : 'Primary 3x3',
    layoutMode: 'standard',
    timerFont: isFto ? 'oxanium' : 'jetbrains',
    uiFont: 'dm-sans',
    timerSizePx: 108,
    timerWeight: 600,
    timerTracking: -0.02,
    scrambleSizePx: 18,
    cornerRadiusPx: 10,
    backgroundMotif: isFto ? 'facets' : 'deep-space',
    surfaceStyle: 'hairline',
    accentGlowStrength: 55,
    panelOpacity: 74,
    decimals: 2,
    density: 'comfortable',
    widgets: { ...DEFAULT_WIDGETS },
    stats: {
      ...DEFAULT_STATS_PREFERENCES,
      visibleCards: { ...DEFAULT_STATS_PREFERENCES.visibleCards },
      cardOrder: [...DEFAULT_STATS_PREFERENCES.cardOrder],
    },
    inspectionEnabled: true,
    inspectionAudio: true,
    inspectionVoice: true,
    solveAudio: true,
    soundVolume: 0.7,
    holdDelayMs: 300,
    hideUiWhileTiming: true,
    reducedMotion: false,
  };
}

export const DEFAULT_CUBE_SETTINGS: Record<PuzzleEvent, CubeSettings> = {
  fto: createDefaultCubeSettings('fto'),
  '3x3': createDefaultCubeSettings('3x3'),
};

function cloneCubeSettings(settings: CubeSettings): CubeSettings {
  return {
    ...settings,
    customColors: { ...settings.customColors },
    widgets: { ...settings.widgets },
    stats: {
      ...settings.stats,
      visibleCards: { ...settings.stats.visibleCards },
      cardOrder: [...settings.stats.cardOrder],
    },
  };
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  ...cloneCubeSettings(DEFAULT_CUBE_SETTINGS.fto),
  activeEvent: 'fto',
  activeSessionId: 'default-fto',
  cuberName: '',
  mainCube3x3: DEFAULT_CUBE_SETTINGS['3x3'].mainCube,
  mainCubeFto: DEFAULT_CUBE_SETTINGS.fto.mainCube,
  cubeSettings: {
    fto: cloneCubeSettings(DEFAULT_CUBE_SETTINGS.fto),
    '3x3': cloneCubeSettings(DEFAULT_CUBE_SETTINGS['3x3']),
  },
};

const VALID_EVENTS: readonly PuzzleEvent[] = ['3x3', 'fto'];
const VALID_LAYOUTS: readonly LayoutMode[] = [
  'standard',
  'left-rail',
  'focus',
  'split',
  'bottom-strip',
];
const VALID_TIMER_FONTS: readonly TimerFontId[] = [
  'oxanium',
  'jetbrains',
  'fraunces',
  'playfair',
  'bebas',
  'press-start',
  'vt323',
  'bungee',
  'orbitron',
  'righteous',
  'russo-one',
  'caveat',
  'syne',
];
const VALID_UI_FONTS: readonly UiFontId[] = [
  'dm-sans',
  'fraunces',
  'lora',
  'bricolage',
  'ibm-plex-mono',
  'barlow-condensed',
  'chakra-petch',
  'syne',
];
const VALID_MOTIFS: readonly BackgroundMotif[] = [
  'facets',
  'weave',
  'halo',
  'clean',
  'deep-space',
  'nebula',
  'starfield',
  'orbital-grid',
  'eclipse',
  'aurora',
  'constellation',
  'topography',
  'horizon',
  'grain',
];
const VALID_SURFACES: readonly SurfaceStyle[] = ['hairline', 'elevated', 'borderless'];
const VALID_DECIMALS: readonly DecimalPrecision[] = [2, 3];
const VALID_DENSITIES: readonly UiDensity[] = ['comfortable', 'compact'];
const VALID_WEIGHTS = new Set([400, 500, 600, 700]);
const VALID_HOLD_DELAYS = new Set([0, 150, 300, 550]);
const VALID_STATS_RANGES: readonly StatsRange[] = ['all', '7d', '30d', 'last-25', 'last-50', 'last-100'];
const VALID_STATS_BINS = new Set<number>([0, 6, 10, 16, 24]);
const VALID_CHART_STYLES: readonly StatsChartStyle[] = ['area', 'line', 'step'];
const VALID_COLOR_SCHEMES: readonly StatsColorScheme[] = ['classic', 'theme', 'mono'];
const VALID_COLUMNS: readonly StatsColumns[] = ['auto', 'single', 'double'];
const VALID_HEATMAP_WEEKS = new Set<number>([0, 8, 12, 20]);

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function sanitizeCustomColors(raw: unknown, fallback: CustomColors): CustomColors {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const input = raw as Partial<Record<keyof CustomColors, unknown>>;
  return {
    bg: isHexColor(input.bg) ? input.bg : fallback.bg,
    surface: isHexColor(input.surface) ? input.surface : fallback.surface,
    surfaceMuted: isHexColor(input.surfaceMuted) ? input.surfaceMuted : fallback.surfaceMuted,
    border: isHexColor(input.border) ? input.border : fallback.border,
    text: isHexColor(input.text) ? input.text : fallback.text,
    textMuted: isHexColor(input.textMuted) ? input.textMuted : fallback.textMuted,
    accent: isHexColor(input.accent) ? input.accent : fallback.accent,
    accentFg: isHexColor(input.accentFg) ? input.accentFg : fallback.accentFg,
    ready: isHexColor(input.ready) ? input.ready : fallback.ready,
    hold: isHexColor(input.hold) ? input.hold : fallback.hold,
    danger: isHexColor(input.danger) ? input.danger : fallback.danger,
  };
}

function sanitizeWidgets(raw: unknown, fallback: WidgetVisibility = DEFAULT_WIDGETS): WidgetVisibility {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const input = raw as Partial<Record<keyof WidgetVisibility, unknown>>;
  return {
    showScramble:
      typeof input.showScramble === 'boolean' ? input.showScramble : fallback.showScramble,
    showScramblePreview:
      typeof input.showScramblePreview === 'boolean'
        ? input.showScramblePreview
        : fallback.showScramblePreview,
    showStatsRail:
      typeof input.showStatsRail === 'boolean' ? input.showStatsRail : fallback.showStatsRail,
    showSolveList:
      typeof input.showSolveList === 'boolean' ? input.showSolveList : fallback.showSolveList,
    showGreeting:
      typeof input.showGreeting === 'boolean' ? input.showGreeting : fallback.showGreeting,
    showShortcutHints:
      typeof input.showShortcutHints === 'boolean'
        ? input.showShortcutHints
        : fallback.showShortcutHints,
    showGeometryArt:
      typeof input.showGeometryArt === 'boolean'
        ? input.showGeometryArt
        : fallback.showGeometryArt,
  };
}

export function sanitizeStatsPreferences(raw: unknown): StatsPreferences {
  const def = DEFAULT_STATS_PREFERENCES;
  if (!raw || typeof raw !== 'object') {
    return {
      ...def,
      visibleCards: { ...def.visibleCards },
      cardOrder: [...def.cardOrder],
    };
  }
  const input = raw as Partial<Record<keyof StatsPreferences, unknown>>;
  const rawVisible =
    input.visibleCards && typeof input.visibleCards === 'object'
      ? (input.visibleCards as Partial<Record<StatsCardId, unknown>>)
      : {};
  const visibleCards = {} as Record<StatsCardId, boolean>;
  for (const id of ALL_STATS_CARDS) {
    visibleCards[id] =
      typeof rawVisible[id] === 'boolean' ? (rawVisible[id] as boolean) : def.visibleCards[id];
  }

  const seen = new Set<StatsCardId>();
  const cardOrder: StatsCardId[] = [];
  if (Array.isArray(input.cardOrder)) {
    for (const item of input.cardOrder) {
      if (
        typeof item === 'string' &&
        (ALL_STATS_CARDS as readonly string[]).includes(item) &&
        !seen.has(item as StatsCardId)
      ) {
        seen.add(item as StatsCardId);
        cardOrder.push(item as StatsCardId);
      }
    }
  }
  for (const id of ALL_STATS_CARDS) {
    if (!seen.has(id)) cardOrder.push(id);
  }

  const defaultRange =
    typeof input.defaultRange === 'string' &&
    VALID_STATS_RANGES.includes(input.defaultRange as StatsRange)
      ? (input.defaultRange as StatsRange)
      : def.defaultRange;

  const distributionBins =
    typeof input.distributionBins === 'number' && VALID_STATS_BINS.has(input.distributionBins)
      ? (input.distributionBins as StatsPreferences['distributionBins'])
      : def.distributionBins;

  const chartStyle =
    typeof input.chartStyle === 'string' &&
    VALID_CHART_STYLES.includes(input.chartStyle as StatsChartStyle)
      ? (input.chartStyle as StatsChartStyle)
      : def.chartStyle;

  const colorScheme =
    typeof input.colorScheme === 'string' &&
    VALID_COLOR_SCHEMES.includes(input.colorScheme as StatsColorScheme)
      ? (input.colorScheme as StatsColorScheme)
      : def.colorScheme;

  const columns =
    typeof input.columns === 'string' && VALID_COLUMNS.includes(input.columns as StatsColumns)
      ? (input.columns as StatsColumns)
      : def.columns;

  const heatmapWeeks =
    typeof input.heatmapWeeks === 'number' && VALID_HEATMAP_WEEKS.has(input.heatmapWeeks)
      ? (input.heatmapWeeks as StatsPreferences['heatmapWeeks'])
      : def.heatmapWeeks;

  return {
    visibleCards,
    cardOrder,
    defaultRange,
    distributionBins,
    showMedianLine:
      typeof input.showMedianLine === 'boolean' ? input.showMedianLine : def.showMedianLine,
    chartStyle,
    colorScheme,
    columns,
    heatmapWeeks,
    goalMs3x3: Math.round(clampNumber(input.goalMs3x3, 1000, 600000, def.goalMs3x3)),
    goalMsFto: Math.round(clampNumber(input.goalMsFto, 1000, 600000, def.goalMsFto)),
  };
}

export function sanitizeCubeSettings(
  raw: unknown,
  event: PuzzleEvent,
  fallbackBase?: CubeSettings,
): CubeSettings {
  const def = fallbackBase ? cloneCubeSettings(fallbackBase) : createDefaultCubeSettings(event);
  if (!raw || typeof raw !== 'object') return def;
  const input = raw as Partial<Record<keyof CubeSettings, unknown>>;

  const theme = isValidThemeId(input.theme) ? input.theme : def.theme;
  const themeFallbackColors =
    theme !== 'custom' && theme in THEME_MAP ? THEME_MAP[theme].colors : def.customColors;

  const layoutMode =
    typeof input.layoutMode === 'string' && VALID_LAYOUTS.includes(input.layoutMode as LayoutMode)
      ? (input.layoutMode as LayoutMode)
      : def.layoutMode;

  const timerFont =
    typeof input.timerFont === 'string' &&
    VALID_TIMER_FONTS.includes(input.timerFont as TimerFontId)
      ? (input.timerFont as TimerFontId)
      : def.timerFont;

  const uiFont =
    typeof input.uiFont === 'string' && VALID_UI_FONTS.includes(input.uiFont as UiFontId)
      ? (input.uiFont as UiFontId)
      : def.uiFont;

  const backgroundMotif =
    typeof input.backgroundMotif === 'string' &&
    VALID_MOTIFS.includes(input.backgroundMotif as BackgroundMotif)
      ? (input.backgroundMotif as BackgroundMotif)
      : def.backgroundMotif;

  const surfaceStyle =
    typeof input.surfaceStyle === 'string' &&
    VALID_SURFACES.includes(input.surfaceStyle as SurfaceStyle)
      ? (input.surfaceStyle as SurfaceStyle)
      : def.surfaceStyle;

  const decimals =
    typeof input.decimals === 'number' &&
    VALID_DECIMALS.includes(input.decimals as DecimalPrecision)
      ? (input.decimals as DecimalPrecision)
      : def.decimals;

  const density =
    typeof input.density === 'string' && VALID_DENSITIES.includes(input.density as UiDensity)
      ? (input.density as UiDensity)
      : def.density;

  const timerWeight =
    typeof input.timerWeight === 'number' && VALID_WEIGHTS.has(input.timerWeight)
      ? input.timerWeight
      : def.timerWeight;

  const holdDelayMs =
    typeof input.holdDelayMs === 'number' && VALID_HOLD_DELAYS.has(input.holdDelayMs)
      ? input.holdDelayMs
      : def.holdDelayMs;

  return {
    theme,
    customColors: sanitizeCustomColors(input.customColors, themeFallbackColors),
    mainCube:
      typeof input.mainCube === 'string' && input.mainCube.trim()
        ? input.mainCube.slice(0, 48)
        : def.mainCube,
    layoutMode,
    timerFont,
    uiFont,
    timerSizePx: Math.round(clampNumber(input.timerSizePx, 44, 180, def.timerSizePx)),
    timerWeight,
    timerTracking: Number(clampNumber(input.timerTracking, -0.06, 0.08, def.timerTracking).toFixed(3)),
    scrambleSizePx: Math.round(clampNumber(input.scrambleSizePx, 14, 30, def.scrambleSizePx)),
    cornerRadiusPx: Math.round(clampNumber(input.cornerRadiusPx, 0, 24, def.cornerRadiusPx)),
    backgroundMotif,
    surfaceStyle,
    accentGlowStrength: Math.round(
      clampNumber(input.accentGlowStrength, 0, 100, def.accentGlowStrength),
    ),
    panelOpacity: Math.round(clampNumber(input.panelOpacity, 35, 100, def.panelOpacity)),
    decimals,
    density,
    widgets: sanitizeWidgets(input.widgets, def.widgets),
    stats: sanitizeStatsPreferences(input.stats),
    inspectionEnabled:
      typeof input.inspectionEnabled === 'boolean'
        ? input.inspectionEnabled
        : def.inspectionEnabled,
    inspectionAudio:
      typeof input.inspectionAudio === 'boolean' ? input.inspectionAudio : def.inspectionAudio,
    inspectionVoice:
      typeof input.inspectionVoice === 'boolean' ? input.inspectionVoice : def.inspectionVoice,
    solveAudio: typeof input.solveAudio === 'boolean' ? input.solveAudio : def.solveAudio,
    soundVolume: clampNumber(input.soundVolume, 0, 1, def.soundVolume),
    holdDelayMs,
    hideUiWhileTiming:
      typeof input.hideUiWhileTiming === 'boolean'
        ? input.hideUiWhileTiming
        : def.hideUiWhileTiming,
    reducedMotion:
      typeof input.reducedMotion === 'boolean' ? input.reducedMotion : def.reducedMotion,
  };
}

export function getCubeSettings(prefs: UserPreferences, event: PuzzleEvent): CubeSettings {
  return prefs.cubeSettings?.[event] ?? createDefaultCubeSettings(event);
}

/**
 * Returns a flattened UserPreferences object reflecting the active cube's own independent settings.
 */
export function resolveActivePreferences(prefs: UserPreferences): UserPreferences {
  const active = cloneCubeSettings(getCubeSettings(prefs, prefs.activeEvent));
  const fto = getCubeSettings(prefs, 'fto');
  const cube = getCubeSettings(prefs, '3x3');
  return {
    ...active,
    activeEvent: prefs.activeEvent,
    activeSessionId: prefs.activeSessionId,
    cuberName: prefs.cuberName,
    mainCubeFto: fto.mainCube,
    mainCube3x3: cube.mainCube,
    cubeSettings: prefs.cubeSettings,
  };
}

/**
 * Applies a partial settings update strictly to ONE cube (no sharing between FTO and 3x3).
 */
export function applyCubeSettingsPatch(
  prefs: UserPreferences,
  event: PuzzleEvent,
  patch: Partial<CubeSettings>,
): UserPreferences {
  const current = getCubeSettings(prefs, event);
  const nextCube: CubeSettings = {
    ...current,
    ...patch,
    ...(patch.customColors ? { customColors: { ...patch.customColors } } : {}),
    ...(patch.widgets ? { widgets: { ...patch.widgets } } : {}),
    ...(patch.stats
      ? {
          stats: {
            ...current.stats,
            ...patch.stats,
            visibleCards: patch.stats.visibleCards
              ? { ...patch.stats.visibleCards }
              : { ...current.stats.visibleCards },
            cardOrder: patch.stats.cardOrder
              ? [...patch.stats.cardOrder]
              : [...current.stats.cardOrder],
          },
        }
      : {}),
  };
  const nextCubeSettings: Record<PuzzleEvent, CubeSettings> = {
    fto: prefs.cubeSettings.fto,
    '3x3': prefs.cubeSettings['3x3'],
    [event]: nextCube,
  };
  return resolveActivePreferences({
    ...prefs,
    cubeSettings: nextCubeSettings,
  });
}

export function getEffectiveTheme(
  prefs: UserPreferences,
  event: PuzzleEvent,
): { theme: ThemeId; customColors: CustomColors; isOverride: boolean } {
  const settings = getCubeSettings(prefs, event);
  return {
    theme: settings.theme,
    customColors: settings.customColors,
    isOverride: true,
  };
}

export function sanitizePreferences(raw: unknown): UserPreferences {
  if (!raw || typeof raw !== 'object') {
    return resolveActivePreferences(DEFAULT_PREFERENCES);
  }

  const input = raw as Record<string, unknown>;
  const activeEvent: PuzzleEvent =
    typeof input.activeEvent === 'string' &&
    VALID_EVENTS.includes(input.activeEvent as PuzzleEvent)
      ? (input.activeEvent as PuzzleEvent)
      : DEFAULT_PREFERENCES.activeEvent;

  const rawSessionId =
    typeof input.activeSessionId === 'string' && input.activeSessionId.trim().length > 0
      ? input.activeSessionId.slice(0, 64)
      : `default-${activeEvent}`;
  const activeSessionId = rawSessionId.startsWith('practice-')
    ? `default-${activeEvent}`
    : rawSessionId;

  const cuberName = typeof input.cuberName === 'string' ? input.cuberName.slice(0, 40) : '';

  const rawCubeSettings =
    input.cubeSettings && typeof input.cubeSettings === 'object'
      ? (input.cubeSettings as Partial<Record<PuzzleEvent, unknown>>)
      : null;

  let cubeSettings: Record<PuzzleEvent, CubeSettings>;

  if (rawCubeSettings) {
    cubeSettings = {
      fto: sanitizeCubeSettings(rawCubeSettings.fto, 'fto'),
      '3x3': sanitizeCubeSettings(rawCubeSettings['3x3'], '3x3'),
    };
  } else {
    // Seamless one-time migration from legacy flat preferences + optional puzzleThemes overrides
    const legacyThemes =
      input.puzzleThemes && typeof input.puzzleThemes === 'object'
        ? (input.puzzleThemes as Partial<Record<PuzzleEvent, Record<string, unknown>>>)
        : undefined;

    const buildLegacyFor = (event: PuzzleEvent): CubeSettings => {
      const baseDefault = createDefaultCubeSettings(event);
      const override = legacyThemes?.[event];
      const legacyMain =
        event === 'fto'
          ? typeof input.mainCubeFto === 'string'
            ? input.mainCubeFto
            : baseDefault.mainCube
          : typeof input.mainCube3x3 === 'string'
            ? input.mainCube3x3
            : baseDefault.mainCube;

      const seed: Record<string, unknown> = {
        ...input,
        mainCube: legacyMain,
      };
      if (override && typeof override === 'object') {
        if (override.theme !== undefined) seed.theme = override.theme;
        if (override.customColors !== undefined) seed.customColors = override.customColors;
      } else if (event === '3x3' && input.theme === undefined) {
        // Keep distinct default look for 3x3 if no theme was saved
        seed.theme = baseDefault.theme;
        seed.customColors = baseDefault.customColors;
      }
      return sanitizeCubeSettings(seed, event, baseDefault);
    };

    cubeSettings = {
      fto: buildLegacyFor('fto'),
      '3x3': buildLegacyFor('3x3'),
    };
  }

  return resolveActivePreferences({
    ...cubeSettings[activeEvent],
    activeEvent,
    activeSessionId,
    cuberName,
    mainCubeFto: cubeSettings.fto.mainCube,
    mainCube3x3: cubeSettings['3x3'].mainCube,
    cubeSettings,
  });
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return sanitizePreferences(null);
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return sanitizePreferences(null);
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function exportThemeJson(settings: CubeSettings, event?: PuzzleEvent): string {
  return JSON.stringify(
    {
      name: settings.theme === 'custom' ? `Custom ${event ? event.toUpperCase() : 'OctaTimer'} Theme` : settings.theme,
      ...(event ? { event } : {}),
      theme: settings.theme,
      customColors: settings.customColors,
      timerFont: settings.timerFont,
      uiFont: settings.uiFont,
      timerSizePx: settings.timerSizePx,
      timerWeight: settings.timerWeight,
      timerTracking: settings.timerTracking,
      cornerRadiusPx: settings.cornerRadiusPx,
      backgroundMotif: settings.backgroundMotif,
      surfaceStyle: settings.surfaceStyle,
      accentGlowStrength: settings.accentGlowStrength,
      panelOpacity: settings.panelOpacity,
    },
    null,
    2,
  );
}
