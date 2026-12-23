import { useWindowDimensions } from 'react-native';

import { Breakpoints, orderedBreakpoints, type Breakpoint } from '@/constants/breakpoints';

export type ResponsiveInfo = {
  width: number;
  height: number;
  breakpoint: Breakpoint | 'base';
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
};

export function useResponsive(): ResponsiveInfo {
  const { width, height } = useWindowDimensions();

  let breakpoint: Breakpoint | 'base' = 'base';
  for (const bp of orderedBreakpoints) {
    if (width >= Breakpoints[bp]) {
      breakpoint = bp;
    } else {
      break;
    }
  }

  return {
    width,
    height,
    breakpoint,
    isMobile: width < Breakpoints.md,
    isTablet: width >= Breakpoints.md && width < Breakpoints.lg,
    isDesktop: width >= Breakpoints.lg,
  };
}
