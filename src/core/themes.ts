import {
  BackgroundMotif,
  CustomColors,
  LayoutMode,
  SurfaceStyle,
  ThemeDefinition,
  ThemeId,
  TimerFontId,
  UiFontId,
} from '../types/app';

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: 'burgundy',
    name: 'Burgundy',
    mode: 'dark',
    tagline: 'Deep wine, warm gold',
    colors: {
      bg: '#16090e',
      surface: '#210e15',
      surfaceMuted: '#2d141e',
      border: '#44202e',
      text: '#f8efe8',
      textMuted: '#c7aeb5',
      accent: '#e0a96d',
      accentFg: '#1b0b08',
      ready: '#5dd39e',
      hold: '#f2b866',
      danger: '#f27878',
    },
  },
  {
    id: 'plum',
    name: 'Plum',
    mode: 'dark',
    tagline: 'Dark plum, muted rose',
    colors: {
      bg: '#140b14',
      surface: '#1f121f',
      surfaceMuted: '#2c1a2c',
      border: '#412841',
      text: '#f6edf4',
      textMuted: '#c3acc0',
      accent: '#e28aa6',
      accentFg: '#1b0810',
      ready: '#63d297',
      hold: '#f0b86e',
      danger: '#f07178',
    },
  },
  {
    id: 'obsidian',
    name: 'Slate Blue',
    mode: 'dark',
    tagline: 'Dark slate, crisp cobalt',
    colors: {
      bg: '#0c0f14',
      surface: '#131820',
      surfaceMuted: '#1c232f',
      border: '#283242',
      text: '#f1f5f9',
      textMuted: '#9aa7b8',
      accent: '#5b9cf6',
      accentFg: '#06101f',
      ready: '#34d399',
      hold: '#fbbf24',
      danger: '#f87171',
    },
  },
  {
    id: 'carbon',
    name: 'Carbon',
    mode: 'dark',
    tagline: 'Charcoal, warm amber',
    colors: {
      bg: '#111010',
      surface: '#1a1818',
      surfaceMuted: '#252221',
      border: '#35312f',
      text: '#f5f2ee',
      textMuted: '#b0a69f',
      accent: '#f0a83c',
      accentFg: '#171004',
      ready: '#5ed394',
      hold: '#f7c95c',
      danger: '#f0726b',
    },
  },
  {
    id: 'nord',
    name: 'Nord',
    mode: 'dark',
    tagline: 'Cool polar slate, ice blue',
    colors: {
      bg: '#1a2029',
      surface: '#222936',
      surfaceMuted: '#2b3443',
      border: '#394559',
      text: '#eceff4',
      textMuted: '#b0bccd',
      accent: '#7ac2e0',
      accentFg: '#0b1922',
      ready: '#7bc992',
      hold: '#e5bc73',
      danger: '#e4747d',
    },
  },
  {
    id: 'emerald',
    name: 'Forest',
    mode: 'dark',
    tagline: 'Deep green, muted copper',
    colors: {
      bg: '#0c1512',
      surface: '#13211c',
      surfaceMuted: '#1c2f28',
      border: '#2b443b',
      text: '#edf5f1',
      textMuted: '#a2b8ae',
      accent: '#d9a46c',
      accentFg: '#160f06',
      ready: '#5ee0a4',
      hold: '#f5c058',
      danger: '#ef7676',
    },
  },
  {
    id: 'paper',
    name: 'Warm Paper',
    mode: 'light',
    tagline: 'Cream sheet, burgundy ink',
    colors: {
      bg: '#f5f0eb',
      surface: '#fdfaf7',
      surfaceMuted: '#ebe2da',
      border: '#d6c8be',
      text: '#241418',
      textMuted: '#6a4d55',
      accent: '#7f1d32',
      accentFg: '#fdf7f8',
      ready: '#166534',
      hold: '#a16207',
      danger: '#b91c1c',
    },
  },
  {
    id: 'daylight',
    name: 'Daylight',
    mode: 'light',
    tagline: 'Crisp white, competition blue',
    colors: {
      bg: '#f6f7f9',
      surface: '#ffffff',
      surfaceMuted: '#edf0f4',
      border: '#d7dde7',
      text: '#0f172a',
      textMuted: '#475569',
      accent: '#1d4ed8',
      accentFg: '#ffffff',
      ready: '#15803d',
      hold: '#b45309',
      danger: '#b91c1c',
    },
  },
] as const;

export const THEME_MAP: Record<Exclude<ThemeId, 'custom'>, ThemeDefinition> =
  THEMES.reduce(
    (acc, theme) => {
      acc[theme.id] = theme;
      return acc;
    },
    {} as Record<Exclude<ThemeId, 'custom'>, ThemeDefinition>,
  );

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

export function isValidThemeId(value: unknown): value is ThemeId {
  return value === 'custom' || (typeof value === 'string' && value in THEME_MAP);
}

export function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastTextFor(bgHex: string): string {
  if (!isHexColor(bgHex)) return '#ffffff';
  return getRelativeLuminance(bgHex) > 0.45 ? '#140c0f' : '#f8f2ee';
}

export function mixHexColors(hexA: string, hexB: string, t = 0.5): string {
  if (!isHexColor(hexA) || !isHexColor(hexB)) return isHexColor(hexA) ? hexA : '#16090e';
  const clamped = Math.max(0, Math.min(1, t));
  const parse = (hex: string) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
  const a = parse(hexA);
  const b = parse(hexB);
  const channel = (i: number) =>
    Math.round(a[i] + (b[i] - a[i]) * clamped)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

export function getThemeMode(themeId: ThemeId, customColors: CustomColors): 'dark' | 'light' {
  if (themeId === 'custom') {
    return getRelativeLuminance(customColors.bg) > 0.48 ? 'light' : 'dark';
  }
  return (THEME_MAP[themeId] ?? THEME_MAP.burgundy).mode;
}

export function getActiveColors(themeId: ThemeId, customColors: CustomColors): CustomColors {
  if (themeId === 'custom') {
    return customColors;
  }
  return (THEME_MAP[themeId] ?? THEME_MAP.burgundy).colors;
}

export function getThemeName(themeId: ThemeId): string {
  if (themeId === 'custom') return 'Custom';
  return (THEME_MAP[themeId] ?? THEME_MAP.burgundy).name;
}

export function getOppositeModeTheme(
  current: ThemeId,
  customColors: CustomColors,
): ThemeId {
  return getThemeMode(current, customColors) === 'dark' ? 'paper' : 'burgundy';
}

export const TIMER_FONT_OPTIONS: ReadonlyArray<{
  id: TimerFontId;
  label: string;
  cssFamily: string;
  vibe: string;
  sampleScale?: number;
}> = [
  { id: 'oxanium', label: 'Oxanium', cssFamily: '"Oxanium", ui-sans-serif, sans-serif', vibe: 'Angular sport chrono' },
  { id: 'jetbrains', label: 'JetBrains Mono', cssFamily: '"JetBrains Mono", ui-monospace, monospace', vibe: 'Precision coding mono' },
  { id: 'fraunces', label: 'Fraunces', cssFamily: '"Fraunces", ui-serif, Georgia, serif', vibe: 'Soft editorial serif' },
  { id: 'playfair', label: 'Playfair Display', cssFamily: '"Playfair Display", ui-serif, Georgia, serif', vibe: 'High-contrast serif' },
  { id: 'bebas', label: 'Bebas Neue', cssFamily: '"Bebas Neue", Impact, ui-sans-serif, sans-serif', vibe: 'Tall scoreboard', sampleScale: 1.25 },
  { id: 'press-start', label: 'Press Start 2P', cssFamily: '"Press Start 2P", ui-monospace, monospace', vibe: '8-bit pixel arcade', sampleScale: 0.68 },
  { id: 'vt323', label: 'VT323', cssFamily: '"VT323", ui-monospace, monospace', vibe: 'Retro CRT terminal', sampleScale: 1.38 },
  { id: 'bungee', label: 'Bungee', cssFamily: '"Bungee", ui-sans-serif, sans-serif', vibe: 'Heavy block signage', sampleScale: 0.92 },
  { id: 'orbitron', label: 'Orbitron', cssFamily: '"Orbitron", ui-sans-serif, sans-serif', vibe: 'Wide sci-fi cockpit', sampleScale: 0.88 },
  { id: 'righteous', label: 'Righteous', cssFamily: '"Righteous", ui-sans-serif, sans-serif', vibe: 'Retro Bauhaus round' },
  { id: 'russo-one', label: 'Russo One', cssFamily: '"Russo One", ui-sans-serif, sans-serif', vibe: 'Industrial heavy square' },
  { id: 'caveat', label: 'Caveat', cssFamily: '"Caveat", cursive, sans-serif', vibe: 'Hand-brushed marker', sampleScale: 1.32 },
  { id: 'syne', label: 'Syne', cssFamily: '"Syne", ui-sans-serif, sans-serif', vibe: 'Sculptural wide art', sampleScale: 0.95 },
];

export const UI_FONT_OPTIONS: ReadonlyArray<{
  id: UiFontId;
  label: string;
  cssFamily: string;
  vibe: string;
}> = [
  { id: 'dm-sans', label: 'DM Sans', cssFamily: '"DM Sans", ui-sans-serif, sans-serif', vibe: 'Clean geometric' },
  { id: 'fraunces', label: 'Fraunces', cssFamily: '"Fraunces", ui-serif, Georgia, serif', vibe: 'Editorial serif' },
  { id: 'lora', label: 'Lora', cssFamily: '"Lora", ui-serif, Georgia, serif', vibe: 'Classic book serif' },
  { id: 'bricolage', label: 'Bricolage Grotesque', cssFamily: '"Bricolage Grotesque", ui-sans-serif, sans-serif', vibe: 'Expressive grotesk' },
  { id: 'ibm-plex-mono', label: 'IBM Plex Mono', cssFamily: '"IBM Plex Mono", ui-monospace, monospace', vibe: 'Technical mono' },
  { id: 'barlow-condensed', label: 'Barlow Condensed', cssFamily: '"Barlow Condensed", ui-sans-serif, sans-serif', vibe: 'Tall condensed' },
  { id: 'chakra-petch', label: 'Chakra Petch', cssFamily: '"Chakra Petch", ui-sans-serif, sans-serif', vibe: 'Chamfered sci-fi' },
  { id: 'syne', label: 'Syne', cssFamily: '"Syne", ui-sans-serif, sans-serif', vibe: 'Bold avant-garde' },
];

export function getTimerFontFamily(id: TimerFontId): string {
  return (
    TIMER_FONT_OPTIONS.find((item) => item.id === id)?.cssFamily ??
    TIMER_FONT_OPTIONS[0].cssFamily
  );
}

export function getUiFontFamily(id: UiFontId): string {
  return (
    UI_FONT_OPTIONS.find((item) => item.id === id)?.cssFamily ??
    UI_FONT_OPTIONS[0].cssFamily
  );
}

export const LAYOUT_MODE_OPTIONS: ReadonlyArray<{
  id: LayoutMode;
  label: string;
  description: string;
}> = [
  { id: 'standard', label: 'Right Rail', description: 'Stats and solves on the right' },
  { id: 'left-rail', label: 'Left Rail', description: 'csTimer-style solve list on the left' },
  { id: 'focus', label: 'Focus', description: 'Open canvas for pure timing' },
  { id: 'split', label: 'Split', description: 'Balanced timer and stats columns' },
  { id: 'bottom-strip', label: 'Bottom Tray', description: 'Wide timer with stats underneath' },
];

export const BACKGROUND_MOTIF_OPTIONS: ReadonlyArray<{
  id: BackgroundMotif;
  label: string;
  description: string;
  category: 'space' | 'atmosphere' | 'classic';
}> = [
  { id: 'deep-space', label: 'Deep Space', description: 'Cosmic dust and crisp starlight', category: 'space' },
  { id: 'nebula', label: 'Nebula Drift', description: 'Layered gas ribbons in your accent hue', category: 'space' },
  { id: 'starfield', label: 'Milky Way', description: 'Diagonal band of distant stars', category: 'space' },
  { id: 'orbital-grid', label: 'Orbital Rings', description: 'Concentric trajectory arcs and ticks', category: 'space' },
  { id: 'eclipse', label: 'Solar Eclipse', description: 'Dark shadowed disc with corona rim', category: 'space' },
  { id: 'horizon', label: 'Planet Limb', description: 'Glowing planetary curve along the base', category: 'space' },
  { id: 'constellation', label: 'Star Chart', description: 'Plotted stars with fine sightlines', category: 'space' },
  { id: 'aurora', label: 'Aurora Veil', description: 'Slow vertical atmospheric curtains', category: 'atmosphere' },
  { id: 'topography', label: 'Contour Map', description: 'Quiet archival elevation lines', category: 'atmosphere' },
  { id: 'grain', label: 'Matte Grain', description: 'Warm paper grain with desk vignette', category: 'atmosphere' },
  { id: 'facets', label: 'Octa Facets', description: 'Geometric wash anchored behind the stage', category: 'classic' },
  { id: 'halo', label: 'Warm Halo', description: 'Soft corner spotlight tinted by accent', category: 'classic' },
  { id: 'weave', label: 'Mat Weave', description: 'Fine grid like a desk competition mat', category: 'classic' },
  { id: 'clean', label: 'Solid Matte', description: 'Pure solid canvas with no texture', category: 'classic' },
];

export const SURFACE_STYLE_OPTIONS: ReadonlyArray<{
  id: SurfaceStyle;
  label: string;
}> = [
  { id: 'hairline', label: 'Hairline' },
  { id: 'elevated', label: 'Soft Depth' },
  { id: 'borderless', label: 'Borderless Mat' },
];

export const HOLD_DELAY_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: 'Instant (0 ms)' },
  { value: 150, label: 'Fast (150 ms)' },
  { value: 300, label: 'WCA Stackmat (300 ms)' },
  { value: 550, label: 'Strict (550 ms)' },
];

export const CUSTOM_COLOR_FIELDS: ReadonlyArray<{
  key: keyof CustomColors;
  label: string;
  hint: string;
}> = [
  { key: 'bg', label: 'Canvas background', hint: 'Main desk mat color' },
  { key: 'surface', label: 'Panel surface', hint: 'Stage and sidebar cards' },
  { key: 'surfaceMuted', label: 'Secondary surface', hint: 'Inset tracks & active rows' },
  { key: 'border', label: 'Border hairline', hint: 'Subtle divider lines' },
  { key: 'text', label: 'Primary text', hint: 'Timer digits & headings' },
  { key: 'textMuted', label: 'Muted text', hint: 'Labels & metadata' },
  { key: 'accent', label: 'Accent color', hint: 'Buttons, active tabs & glow' },
  { key: 'ready', label: 'Ready signal', hint: 'Hold-to-start green' },
  { key: 'hold', label: 'Hold warning', hint: 'Inspection / hold state' },
  { key: 'danger', label: 'Penalty / DNF', hint: 'Alert & DNF state' },
];

export function generateHarmoniousColors(seedHue: number, mode: 'dark' | 'light'): CustomColors {
  const h = ((seedHue % 360) + 360) % 360;
  const accentHue = (h + 36) % 360;

  const hslToHex = (hue: number, sat: number, light: number) => {
    const s = sat / 100;
    const l = light / 100;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => {
      const k = (n + hue / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color)
        .toString(16)
        .padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  };

  if (mode === 'light') {
    const accent = hslToHex(h, 62, 34);
    return {
      bg: hslToHex(h, 24, 95),
      surface: hslToHex(h, 30, 99),
      surfaceMuted: hslToHex(h, 20, 90),
      border: hslToHex(h, 16, 82),
      text: hslToHex(h, 32, 12),
      textMuted: hslToHex(h, 16, 38),
      accent,
      accentFg: getContrastTextFor(accent),
      ready: '#166534',
      hold: '#a16207',
      danger: '#b91c1c',
    };
  }

  const accent = hslToHex(accentHue, 68, 66);
  return {
    bg: hslToHex(h, 40, 7),
    surface: hslToHex(h, 38, 11),
    surfaceMuted: hslToHex(h, 34, 16),
    border: hslToHex(h, 30, 23),
    text: hslToHex(accentHue, 34, 94),
    textMuted: hslToHex(h, 18, 70),
    accent,
    accentFg: getContrastTextFor(accent),
    ready: '#5dd39e',
    hold: '#f2b866',
    danger: '#f27878',
  };
}
