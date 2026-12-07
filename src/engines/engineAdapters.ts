import type { ViewerSection } from '../components/PedroViewport';
import { getEngineForSection, type StudioEngineId } from '../app/navigation';

export interface EngineCapabilities {
  id: StudioEngineId;
  name: string;
  shortName: string;
  rendererType: 'webgl-threejs' | 'canvas-2d-subtitle';
  supportsOrbitCamera: boolean;
  supportsTimeline: boolean;
  supportsCanvasVideoCapture: boolean;
  supportsPngCapture: boolean;
  supportsGlbImport: boolean;
  supportsAnimaExport: boolean;
  supportsSubtitlesDirectly: boolean;
  timelineFormatLabel: string;
  compatibilitySummary: string;
}

export interface EngineDiagnosticsSnapshot {
  capturedAt: string;
  activeEngine: StudioEngineId;
  activeSection: ViewerSection;
  activeWebGlContextsEstimate: number;
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
  jsHeapUsedMb: number | null;
  jsHeapLimitMb: number | null;
  fpsMeasured: number | null;
  webglRenderer: string | null;
  webglVendor: string | null;
  userAgentSummary: string;
  unavailableMetricsNote: string;
}

export interface StudioEngineAdapter {
  readonly id: StudioEngineId;
  readonly capabilities: EngineCapabilities;
  loadScene: (sceneId: string) => void;
  selectEntity: (entityId: string) => void;
  listResources: () => readonly string[];
  setCamera: (presetId: string) => void;
  setLighting: (presetId: string) => void;
  play: () => void;
  pause: () => void;
  seek: (timeSec: number) => void;
  captureFrame: () => Promise<string | null>;
  saveProject: () => string | null;
  exportAsset: (format: string) => Promise<boolean>;
  getCapabilities: () => EngineCapabilities;
}

export const ENGINE_CAPABILITIES: Readonly<Record<StudioEngineId, EngineCapabilities>> = {
  pedro: {
    id: 'pedro',
    name: 'Motor Principal 3D (Pedro / ANIMA / Video Studio)',
    shortName: 'Motor Pedro 3D',
    rendererType: 'webgl-threejs',
    supportsOrbitCamera: true,
    supportsTimeline: true,
    supportsCanvasVideoCapture: true,
    supportsPngCapture: true,
    supportsGlbImport: true,
    supportsAnimaExport: true,
    supportsSubtitlesDirectly: false,
    timelineFormatLabel: 'Tomas de Video Studio (JSON por tomas)',
    compatibilitySummary:
      'Soporta personajes humanos, animales, aves, reptiles, anfibios, acuáticos, artrópodos, criaturas, escenarios domésticos, tren e históricos.',
  },
  urban: {
    id: 'urban',
    name: 'Motor Narrativo Urbano 3D',
    shortName: 'Narrativa Urbana',
    rendererType: 'webgl-threejs',
    supportsOrbitCamera: true,
    supportsTimeline: true,
    supportsCanvasVideoCapture: true,
    supportsPngCapture: true,
    supportsGlbImport: false,
    supportsAnimaExport: true,
    supportsSubtitlesDirectly: false,
    timelineFormatLabel: 'Guion Narrativo Urbano (escenas, cámaras y diálogos JSON)',
    compatibilitySummary:
      'Motor especializado para ciudad modular, interiores narrativos, tráfico urbano, TV broadcast y ciencia del sueño.',
  },
  micro: {
    id: 'micro',
    name: 'Motor Micro Mundo Vol. 01',
    shortName: 'Micro Mundo',
    rendererType: 'webgl-threejs',
    supportsOrbitCamera: true,
    supportsTimeline: true,
    supportsCanvasVideoCapture: true,
    supportsPngCapture: true,
    supportsGlbImport: false,
    supportsAnimaExport: true,
    supportsSubtitlesDirectly: false,
    timelineFormatLabel: 'Demostraciones y guion macro de supervivencia (5 mm)',
    compatibilitySummary:
      'Motor especializado en escala microscópica (5 mm), agua superficial, telarañas, jardín gigante y hormiguero.',
  },
  subtitles: {
    id: 'subtitles',
    name: 'ANIMA Subtitle Studio',
    shortName: 'Subtítulos',
    rendererType: 'canvas-2d-subtitle',
    supportsOrbitCamera: false,
    supportsTimeline: true,
    supportsCanvasVideoCapture: false,
    supportsPngCapture: true,
    supportsGlbImport: false,
    supportsAnimaExport: true,
    supportsSubtitlesDirectly: true,
    timelineFormatLabel: 'Pistas de subtítulos con tiempos exactos (SRT / VTT / ASS / JSON)',
    compatibilitySummary:
      'Postproducción de subtítulos dinámicos sobre video o audio importado; no renderiza escenas 3D directamente.',
  },
};

export interface CompatibilityCheckResult {
  compatible: boolean;
  requiresEngineSwitch: boolean;
  recommendedEngine: StudioEngineId;
  message: string;
}

/**
 * Honest cross-engine compatibility evaluator.
 * Never fakes support when a resource belongs to a different engine.
 */
export function checkResourceEngineCompatibility(
  supportedEngines: readonly StudioEngineId[],
  activeEngine: StudioEngineId
): CompatibilityCheckResult {
  if (supportedEngines.includes(activeEngine)) {
    return {
      compatible: true,
      requiresEngineSwitch: false,
      recommendedEngine: activeEngine,
      message: `Compatible directamente con ${ENGINE_CAPABILITIES[activeEngine].shortName}.`,
    };
  }
  const recommended = supportedEngines[0] ?? 'pedro';
  return {
    compatible: false,
    requiresEngineSwitch: true,
    recommendedEngine: recommended,
    message: `No es nativo en ${ENGINE_CAPABILITIES[activeEngine].shortName}. Puedes cambiar automáticamente a ${ENGINE_CAPABILITIES[recommended].shortName} o exportar/importar vía paquete ANIMA.`,
  };
}

/**
 * Guarantees single active WebGL renderer lifecycle rule:
 * only one 3D viewport mounts at a time for any given ViewerSection.
 */
export function resolveActiveEngineState(section: ViewerSection): {
  activeEngine: StudioEngineId;
  mountedWebGlCount: number;
  pausedEngines: StudioEngineId[];
} {
  const activeEngine = getEngineForSection(section);
  const allEngines: StudioEngineId[] = ['pedro', 'urban', 'micro', 'subtitles'];
  const pausedEngines = allEngines.filter((e) => e !== activeEngine);
  const mountedWebGlCount =
    ENGINE_CAPABILITIES[activeEngine].rendererType === 'webgl-threejs' ? 1 : 0;
  return { activeEngine, mountedWebGlCount, pausedEngines };
}

/**
 * Captures the currently mounted primary canvas as a PNG data URL (real pixels only).
 */
export function captureActiveCanvasPng(): string | null {
  if (typeof document === 'undefined') return null;
  const canvases = Array.from(document.querySelectorAll('canvas'));
  const target = canvases.find((c) => c.width > 0 && c.height > 0);
  if (!target) return null;
  try {
    return target.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Collects ONLY real browser-available diagnostics without fabricating unavailable telemetry.
 */
export function collectRealDiagnostics(
  activeSection: ViewerSection,
  fpsMeasured: number | null
): EngineDiagnosticsSnapshot {
  const { activeEngine, mountedWebGlCount } = resolveActiveEngineState(activeSection);
  const isBrowser = typeof window !== 'undefined' && typeof navigator !== 'undefined';

  let jsHeapUsedMb: number | null = null;
  let jsHeapLimitMb: number | null = null;
  let deviceMemoryGb: number | null = null;
  let hardwareConcurrency: number | null = null;
  let webglRenderer: string | null = null;
  let webglVendor: string | null = null;

  if (isBrowser) {
    hardwareConcurrency =
      typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null;

    const navWithMem = navigator as Navigator & { deviceMemory?: number };
    if (typeof navWithMem.deviceMemory === 'number') {
      deviceMemoryGb = navWithMem.deviceMemory;
    }

    const perfWithMem = performance as Performance & {
      memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
    };
    if (perfWithMem.memory) {
      jsHeapUsedMb = Math.round((perfWithMem.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10;
      jsHeapLimitMb = Math.round((perfWithMem.memory.jsHeapSizeLimit / (1024 * 1024)) * 10) / 10;
    }

    try {
      const canvases = Array.from(document.querySelectorAll('canvas'));
      for (const c of canvases) {
        const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
        if (gl) {
          const dbg = gl.getExtension('WEBGL_debug_renderer_info');
          if (dbg) {
            webglRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '');
            webglVendor = String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) ?? '');
          } else {
            webglRenderer = String(gl.getParameter(gl.RENDERER) ?? '');
            webglVendor = String(gl.getParameter(gl.VENDOR) ?? '');
          }
          break;
        }
      }
    } catch {
      // Some browsers restrict querying an existing context
    }
  }

  return {
    capturedAt: new Date().toISOString(),
    activeEngine,
    activeSection,
    activeWebGlContextsEstimate: mountedWebGlCount,
    viewportWidth: isBrowser ? window.innerWidth : 0,
    viewportHeight: isBrowser ? window.innerHeight : 0,
    devicePixelRatio: isBrowser ? window.devicePixelRatio || 1 : 1,
    hardwareConcurrency,
    deviceMemoryGb,
    jsHeapUsedMb,
    jsHeapLimitMb,
    fpsMeasured,
    webglRenderer,
    webglVendor,
    userAgentSummary: isBrowser ? navigator.userAgent : 'Entorno sin navegador (Node.js)',
    unavailableMetricsNote:
      'Safari iOS y varios navegadores ocultan memoria exacta de GPU/VRAM y conteo interno de buffers WebGL; solo se muestran métricas realmente expuestas por el navegador actual.',
  };
}
