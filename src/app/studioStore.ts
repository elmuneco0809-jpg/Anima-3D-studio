import type { ViewerSection } from '../components/PedroViewport';
import type {
  SmartPanelState,
  StudioAreaId,
  StudioExperienceMode,
  StudioTheme,
} from './navigation';

export const UNIFIED_STUDIO_STORAGE_KEY = 'pedro_unified_studio:prefs:v1';
export const STUDIO_VERSION = '2026.12 · Unified Studio 1.0';

export interface LastWorkspaceSnapshot {
  area: StudioAreaId;
  section: ViewerSection;
  updatedAt: string;
}

export interface UnifiedStudioPreferences {
  theme: StudioTheme;
  experienceMode: StudioExperienceMode;
  panelStateByWorkspace: Record<string, SmartPanelState>;
  desktopLibraryOpen: boolean;
  desktopInspectorOpen: boolean;
  desktopTimelineOpen: boolean;
  favoriteResourceIds: string[];
  recentResourceIds: string[];
  lastWorkspace: LastWorkspaceSnapshot | null;
  activeProjectId: string | null;
}

export function createDefaultStudioPreferences(): UnifiedStudioPreferences {
  return {
    theme: 'dark',
    experienceMode: 'simple',
    panelStateByWorkspace: {
      taller: 'compact',
      estudio: 'compact',
      recursos: 'medium',
      exportar: 'medium',
    },
    desktopLibraryOpen: true,
    desktopInspectorOpen: true,
    desktopTimelineOpen: false,
    favoriteResourceIds: [
      'human:pedro',
      'human:daniel',
      'human:elena-adult-f',
      'arthropod:ant',
      'scenario:micro_jardin',
    ],
    recentResourceIds: ['human:pedro', 'arthropod:ant', 'scenario:casa'],
    lastWorkspace: null,
    activeProjectId: null,
  };
}

function isValidPanelState(val: unknown): val is SmartPanelState {
  return val === 'closed' || val === 'compact' || val === 'medium' || val === 'expanded';
}

export function parseStudioPreferences(raw: string | null): UnifiedStudioPreferences {
  const fallback = createDefaultStudioPreferences();
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<UnifiedStudioPreferences>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const panelStateByWorkspace: Record<string, SmartPanelState> = {
      ...fallback.panelStateByWorkspace,
    };
    if (parsed.panelStateByWorkspace && typeof parsed.panelStateByWorkspace === 'object') {
      for (const [k, v] of Object.entries(parsed.panelStateByWorkspace)) {
        if (isValidPanelState(v)) {
          panelStateByWorkspace[k] = v;
        }
      }
    }

    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      experienceMode: parsed.experienceMode === 'pro' ? 'pro' : 'simple',
      panelStateByWorkspace,
      desktopLibraryOpen:
        typeof parsed.desktopLibraryOpen === 'boolean'
          ? parsed.desktopLibraryOpen
          : fallback.desktopLibraryOpen,
      desktopInspectorOpen:
        typeof parsed.desktopInspectorOpen === 'boolean'
          ? parsed.desktopInspectorOpen
          : fallback.desktopInspectorOpen,
      desktopTimelineOpen:
        typeof parsed.desktopTimelineOpen === 'boolean'
          ? parsed.desktopTimelineOpen
          : fallback.desktopTimelineOpen,
      favoriteResourceIds: Array.isArray(parsed.favoriteResourceIds)
        ? parsed.favoriteResourceIds.filter((x): x is string => typeof x === 'string').slice(0, 80)
        : fallback.favoriteResourceIds,
      recentResourceIds: Array.isArray(parsed.recentResourceIds)
        ? parsed.recentResourceIds.filter((x): x is string => typeof x === 'string').slice(0, 24)
        : fallback.recentResourceIds,
      lastWorkspace:
        parsed.lastWorkspace &&
        typeof parsed.lastWorkspace === 'object' &&
        typeof parsed.lastWorkspace.area === 'string' &&
        typeof parsed.lastWorkspace.section === 'string'
          ? parsed.lastWorkspace
          : null,
      activeProjectId: typeof parsed.activeProjectId === 'string' ? parsed.activeProjectId : null,
    };
  } catch {
    return fallback;
  }
}

export function loadStudioPreferences(): UnifiedStudioPreferences {
  if (typeof window === 'undefined') return createDefaultStudioPreferences();
  try {
    return parseStudioPreferences(window.localStorage.getItem(UNIFIED_STUDIO_STORAGE_KEY));
  } catch {
    return createDefaultStudioPreferences();
  }
}

export function saveStudioPreferences(prefs: UnifiedStudioPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UNIFIED_STUDIO_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private mode
  }
}

export function toggleFavoriteResource(
  prefs: UnifiedStudioPreferences,
  resourceId: string
): UnifiedStudioPreferences {
  const exists = prefs.favoriteResourceIds.includes(resourceId);
  return {
    ...prefs,
    favoriteResourceIds: exists
      ? prefs.favoriteResourceIds.filter((id) => id !== resourceId)
      : [resourceId, ...prefs.favoriteResourceIds].slice(0, 80),
  };
}

export function pushRecentResource(
  prefs: UnifiedStudioPreferences,
  resourceId: string
): UnifiedStudioPreferences {
  return {
    ...prefs,
    recentResourceIds: [
      resourceId,
      ...prefs.recentResourceIds.filter((id) => id !== resourceId),
    ].slice(0, 24),
  };
}

export function setWorkspacePanelState(
  prefs: UnifiedStudioPreferences,
  workspaceKey: string,
  state: SmartPanelState
): UnifiedStudioPreferences {
  return {
    ...prefs,
    panelStateByWorkspace: {
      ...prefs.panelStateByWorkspace,
      [workspaceKey]: state,
    },
  };
}

export function applyThemeToDocument(theme: StudioTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}
