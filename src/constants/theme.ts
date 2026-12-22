/**
 * App theme tokens.
 * Values mirror the Figma "Roll Ball Match Centre" design system (dark-first landing).
 * NativeWind CSS variables in `src/global.css` are the source of truth for class-based styling.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0f172a',
    textSecondary: '#475569',
    textMuted: '#64748b',
    background: '#f7f8fa',
    backgroundElement: '#ffffff',
    backgroundSelected: '#eef2f7',
    surface: '#ffffff',
    surfaceAlt: '#f4f6f8',
    border: '#dde3ea',
    accent: '#3b82f6',
    accentSoft: 'rgba(59, 130, 246, 0.12)',
    accentText: '#2563eb',
  },
  dark: {
    text: '#f3f4f6',
    textSecondary: '#b6bcc7',
    textMuted: '#8a919d',
    background: '#0c0e12',
    backgroundElement: '#15181d',
    backgroundSelected: '#1a1e24',
    surface: '#15181d',
    surfaceAlt: '#1a1e24',
    border: '#272c34',
    accent: '#3b82f6',
    accentSoft: 'rgba(59, 130, 246, 0.16)',
    accentText: '#93b4fb',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 6,
  md: 8,
  lg: 12,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 1200;
