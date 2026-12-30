export type AppView = 'timer' | 'stats' | 'trainer' | 'settings';

export type PuzzleEvent = '3x3' | 'fto';

export type StudioThemeScope = 'both' | PuzzleEvent;

export type Penalty = 'ok' | '+2' | 'dnf';

export type ThemeId =
  | 'burgundy'
  | 'obsidian'
  | 'daylight'
  | 'carbon'
  | 'nord'
  | 'paper'
  | 'emerald'
  | 'plum'
  | 'custom';

export type TimerFontId =
  | 'oxanium'
  | 'jetbrains'
  | 'fraunces'
  | 'playfair'
  | 'bebas'
  | 'press-start'
  | 'vt323'
  | 'bungee'
  | 'orbitron'
  | 'righteous'
  | 'russo-one'
  | 'caveat'
  | 'syne';

export type UiFontId =
  | 'dm-sans'
  | 'fraunces'
  | 'lora'
  | 'bricolage'
  | 'ibm-plex-mono'
  | 'barlow-condensed'
  | 'chakra-petch'
  | 'syne';

export type LayoutMode = 'standard' | 'left-rail' | 'focus' | 'split' | 'bottom-strip';

export type BackgroundMotif =
  | 'facets'
  | 'weave'
  | 'halo'
  | 'clean'
  | 'deep-space'
  | 'nebula'
  | 'starfield'
  | 'orbital-grid'
  | 'eclipse'
  | 'aurora'
  | 'constellation'
  | 'topography'
  | 'horizon'
  | 'grain';

export type SurfaceStyle = 'hairline' | 'elevated' | 'borderless';

export type DecimalPrecision = 2 | 3;

export type UiDensity = 'comfortable' | 'compact';

export type StatsCardId =
  | 'best-ever'
  | 'recent-solves'
  | 'personal-bests'
  | 'distribution'
  | 'consistency'
  | 'goal'
  | 'practice'
  | 'sub-x'
  | 'time-of-day'
  | 'solve-log';

export type StatsRange = 'all' | '7d' | '30d' | 'last-25' | 'last-50' | 'last-100';
export type StatsChartStyle = 'area' | 'line' | 'step';
export type StatsColorScheme = 'classic' | 'theme' | 'mono';
export type StatsColumns = 'auto' | 'single' | 'double';

export interface StatsPreferences {
  visibleCards: Record<StatsCardId, boolean>;
  cardOrder: StatsCardId[];
  defaultRange: StatsRange;
  distributionBins: 0 | 6 | 10 | 16 | 24;
  showMedianLine: boolean;
  chartStyle: StatsChartStyle;
  colorScheme: StatsColorScheme;
  columns: StatsColumns;
  heatmapWeeks: 0 | 8 | 12 | 20;
  goalMs3x3: number;
  goalMsFto: number;
}

export interface CustomColors {
  bg: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentFg: string;
  ready: string;
  hold: string;
  danger: string;
}

export interface WidgetVisibility {
  showScramble: boolean;
  showScramblePreview: boolean;
  showStatsRail: boolean;
  showSolveList: boolean;
  showGreeting: boolean;
  showShortcutHints: boolean;
  showGeometryArt: boolean;
}

export interface PuzzleThemeOverride {
  theme: ThemeId;
  customColors: CustomColors;
}

export interface CubeSettings {
  theme: ThemeId;
  customColors: CustomColors;
  mainCube: string;
  layoutMode: LayoutMode;
  timerFont: TimerFontId;
  uiFont: UiFontId;
  timerSizePx: number; // 44..180
  timerWeight: number; // 400 | 500 | 600 | 700
  timerTracking: number; // -0.06 .. 0.08 em
  scrambleSizePx: number; // 14..30
  cornerRadiusPx: number; // 0..24
  backgroundMotif: BackgroundMotif;
  surfaceStyle: SurfaceStyle;
  accentGlowStrength: number; // 0..100
  panelOpacity: number; // 35..100
  decimals: DecimalPrecision;
  density: UiDensity;
  widgets: WidgetVisibility;
  stats: StatsPreferences;
  inspectionEnabled: boolean;
  inspectionAudio: boolean;
  inspectionVoice: boolean;
  solveAudio: boolean;
  soundVolume: number; // 0..1
  holdDelayMs: number; // 0 | 150 | 300 | 550
  hideUiWhileTiming: boolean;
  reducedMotion: boolean;
}

export interface UserPreferences extends Omit<CubeSettings, 'mainCube'> {
  activeEvent: PuzzleEvent;
  activeSessionId: string;
  cuberName: string;
  mainCube3x3: string;
  mainCubeFto: string;
  cubeSettings: Record<PuzzleEvent, CubeSettings>;
}

export interface ThemeDefinition {
  id: Exclude<ThemeId, 'custom'>;
  name: string;
  mode: 'dark' | 'light';
  tagline: string;
  colors: CustomColors;
}

export interface ShortcutDefinition {
  id: string;
  category: 'Navigation' | 'Timer' | 'Session' | 'View';
  keys: string[];
  label: string;
  description: string;
}

export interface SolveRecord {
  id: string;
  event: PuzzleEvent;
  sessionId: string;
  rawMs: number;
  penalty: Penalty;
  scramble: string;
  timestamp: number;
  comment?: string;
}

export interface SessionMeta {
  id: string;
  name: string;
  event: PuzzleEvent;
  createdAt: number;
}
