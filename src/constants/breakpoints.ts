export const Breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const;

export type Breakpoint = keyof typeof Breakpoints;

export const orderedBreakpoints: Breakpoint[] = ['sm', 'md', 'lg', 'xl', '2xl'];
