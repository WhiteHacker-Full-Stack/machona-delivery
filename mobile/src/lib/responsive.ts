import { useWindowDimensions } from 'react-native';

export const MOBILE_MAX_WIDTH = 480;
export const TABLET_MAX_WIDTH = 1024;

export type Breakpoint = {
  width: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
};

export const useBreakpoint = (): Breakpoint => {
  const { width } = useWindowDimensions();
  const isMobile = width <= MOBILE_MAX_WIDTH;
  const isTablet = width > MOBILE_MAX_WIDTH && width <= TABLET_MAX_WIDTH;
  const isDesktop = width > TABLET_MAX_WIDTH;

  return { width, isMobile, isTablet, isDesktop };
};

export const gridColumns = (breakpoint: Breakpoint, mobile: number, tablet: number, desktop: number) => {
  if (breakpoint.isDesktop) return desktop;
  if (breakpoint.isTablet) return tablet;
  return mobile;
};
