import { useEffect, useState } from 'react';

export const COMPACT_WIDTH_BREAKPOINT = 640;
export const COMPACT_LANDSCAPE_MAX_HEIGHT = 460;

export interface ViewportComfortProfile {
  isCompact: boolean;
  isLandscapeCompact: boolean;
}

export interface OverlayDrawersState {
  partsOpen: boolean;
  glbDrawerOpen: boolean;
  houseCompanionsOpen: boolean;
  trainGroupsDrawerOpen: boolean;
  mobileToolsOpen: boolean;
}

export function isCompactViewportSize(width: number, height: number): boolean {
  return width < COMPACT_WIDTH_BREAKPOINT || height <= COMPACT_LANDSCAPE_MAX_HEIGHT;
}

export function isLandscapeCompactViewport(width: number, height: number): boolean {
  return width > height && height <= COMPACT_LANDSCAPE_MAX_HEIGHT;
}

export function getViewportComfortProfile(
  width: number,
  height: number
): ViewportComfortProfile {
  return {
    isCompact: isCompactViewportSize(width, height),
    isLandscapeCompact: isLandscapeCompactViewport(width, height),
  };
}

export function resolveInitialDockExpanded(isCompact: boolean): boolean {
  return !isCompact;
}

export function shouldAutoCollapseOnViewportChange(
  prev: ViewportComfortProfile,
  next: ViewportComfortProfile
): boolean {
  if (!prev.isCompact && next.isCompact) return true;
  if (!prev.isLandscapeCompact && next.isLandscapeCompact) return true;
  return false;
}

export function closeAllOverlayDrawers(): OverlayDrawersState {
  return {
    partsOpen: false,
    glbDrawerOpen: false,
    houseCompanionsOpen: false,
    trainGroupsDrawerOpen: false,
    mobileToolsOpen: false,
  };
}

export function applyCleanScreenTransition(
  nextCleanScreen: boolean,
  currentDrawers: OverlayDrawersState
): { cleanScreen: boolean; drawers: OverlayDrawersState } {
  if (nextCleanScreen) {
    return {
      cleanScreen: true,
      drawers: closeAllOverlayDrawers(),
    };
  }
  return {
    cleanScreen: false,
    drawers: currentDrawers,
  };
}

export function applyDockCollapseTransition(
  nextExpanded: boolean,
  currentDrawers: OverlayDrawersState
): { dockExpanded: boolean; drawers: OverlayDrawersState } {
  if (!nextExpanded) {
    return {
      dockExpanded: false,
      drawers: {
        ...currentDrawers,
        houseCompanionsOpen: false,
        trainGroupsDrawerOpen: false,
        mobileToolsOpen: false,
      },
    };
  }
  return {
    dockExpanded: true,
    drawers: {
      ...currentDrawers,
      mobileToolsOpen: false,
    },
  };
}

export function readWindowViewportProfile(): ViewportComfortProfile {
  if (typeof window === 'undefined') {
    return { isCompact: false, isLandscapeCompact: false };
  }
  return getViewportComfortProfile(window.innerWidth, window.innerHeight);
}

export function useCompactViewport(): ViewportComfortProfile {
  const [profile, setProfile] = useState<ViewportComfortProfile>(readWindowViewportProfile);

  useEffect(() => {
    const update = () => {
      const next = readWindowViewportProfile();
      setProfile((prev) =>
        prev.isCompact === next.isCompact && prev.isLandscapeCompact === next.isLandscapeCompact
          ? prev
          : next
      );
    };

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return profile;
}
