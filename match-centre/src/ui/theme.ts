// Design tokens. Every colour, size, radius and typeface used by the app comes
// from here, so a brand change is an edit to this one file.
//
// Look: a match-official's desk, not a dashboard. Warm graphite and bone (no
// blue), one signal colour (scoreboard amber) used sparingly for the clock and
// live state, hairline rules instead of rounded cards, condensed uppercase
// labels like a printed score sheet, and a paper white for the scoresheet.
import { create } from 'zustand';
import { useColorScheme } from 'react-native';
import { storage } from '../lib/storage';

export interface Palette {
  bg: string; surface: string; surface2: string; border: string; rule: string;
  text: string; textMuted: string; textOnPrimary: string;
  primary: string; primarySoft: string;
  accent: string; accentSoft: string;
  success: string; successSoft: string; warning: string; warningSoft: string; danger: string; dangerSoft: string; info: string;
  teamA: string; teamB: string;
  court: string; courtLine: string;
  plate: string; plateText: string;
  overlay: string;
  isDark: boolean;
}

export const dark: Palette = {
  bg: '#141311', surface: '#1C1B18', surface2: '#272520', border: '#3B3830', rule: '#2D2B26',
  text: '#EFEBE1', textMuted: '#A39D90', textOnPrimary: '#141311',
  primary: '#EFEBE1', primarySoft: '#2F2C26',
  accent: '#F0A81E', accentSoft: '#33270E',
  success: '#6DB07C', successSoft: '#1B2A1F', warning: '#D9A13B', warningSoft: '#2F2410', danger: '#DE6650', dangerSoft: '#35201C', info: '#B5AE9F',
  teamA: '#C8553D', teamB: '#D9A441',
  court: '#1E3B2D', courtLine: 'rgba(239,235,225,0.85)',
  plate: '#0B0A09', plateText: '#F4F0E6',
  overlay: 'rgba(8,7,6,0.7)',
  isDark: true,
};

export const light: Palette = {
  bg: '#E9E5DA', surface: '#F7F4EC', surface2: '#E0DBCE', border: '#C4BDAC', rule: '#D5CFC0',
  text: '#1A1814', textMuted: '#686255', textOnPrimary: '#F7F4EC',
  primary: '#1A1814', primarySoft: '#DAD5C7',
  accent: '#B26A00', accentSoft: '#F1E1BE',
  success: '#2E7041', successSoft: '#DAE8DB', warning: '#95670F', warningSoft: '#EFE0BC', danger: '#B03A27', dangerSoft: '#F0D8D1', info: '#5F5A4E',
  teamA: '#B8442E', teamB: '#C28A1B',
  court: '#2F5B43', courtLine: 'rgba(247,244,236,0.9)',
  plate: '#1A1814', plateText: '#F4F0E6',
  overlay: 'rgba(26,24,20,0.5)',
  isDark: false,
};

/** The scoresheet is paper in every theme. */
export const paper = {
  sheet: '#FCFBF6', ink: '#1C1C1A', faint: '#7C7869', rule: '#2A2A27', hair: '#B9B5A6', red: '#B3261E', yellow: '#C9970B', shade: '#EFECE1',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 2, md: 4, lg: 6, pill: 999 };
export const font = { xs: 12, sm: 14, md: 16, lg: 20, xl: 28, display: 64 };

// ---- appearance setting (Profile > Appearance), remembered on the device ----
export type ThemeMode = 'auto' | 'light' | 'dark';
interface ThemeModeState { mode: ThemeMode; set: (m: ThemeMode) => void; hydrate: () => Promise<void> }
export const useThemeMode = create<ThemeModeState>((set) => ({
  mode: 'auto',
  set: (mode) => { set({ mode }); void storage.set('themeMode', mode); },
  hydrate: async () => {
    const m = await storage.get<ThemeMode>('themeMode');
    if (m === 'auto' || m === 'light' || m === 'dark') set({ mode: m });
  },
}));

export function useTheme(): Palette {
  const scheme = useColorScheme();
  const mode = useThemeMode(s => s.mode);
  const effective = mode === 'auto' ? (scheme === 'light' ? 'light' : 'dark') : mode;
  return effective === 'light' ? light : dark;
}

// ---- typefaces (loaded in the root layout) ----
export type FontKind = 'body' | 'cond' | 'mono';
const FAMILY = {
  body: { '400': 'Barlow_400Regular', '500': 'Barlow_500Medium', '600': 'Barlow_600SemiBold', '700': 'Barlow_700Bold', '800': 'Barlow_800ExtraBold' },
  cond: { '400': 'BarlowCondensed_500Medium', '500': 'BarlowCondensed_500Medium', '600': 'BarlowCondensed_600SemiBold', '700': 'BarlowCondensed_700Bold', '800': 'BarlowCondensed_800ExtraBold' },
  mono: { '400': 'IBMPlexMono_400Regular', '500': 'IBMPlexMono_500Medium', '600': 'IBMPlexMono_600SemiBold', '700': 'IBMPlexMono_600SemiBold', '800': 'IBMPlexMono_600SemiBold' },
} as const;
export type Weight = '400' | '500' | '600' | '700' | '800';
export const family = (kind: FontKind = 'body', weight: Weight = '400'): string => FAMILY[kind][weight];

/** Readable text colour for a filled swatch (team colours can be pale or very dark). */
export function onColor(hex: string, dark = '#141311', lightC = '#FFFFFF'): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return lightC;
  const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? dark : lightC;
}

/** Colours for shot outcomes. Shape also differs, so colour is never the only cue. */
export const OUTCOME_COLOR = {
  goal: '#5FB46F', saved: '#E4DFD2', pole: '#E7A92B', close: '#E2713B', wide: '#928C80',
} as const;
