import type { ViewerSection } from '../components/PedroViewport';
import type { StudioEngineId } from '../app/navigation';

export const PROJECTS_STORAGE_KEY = 'pedro_unified_studio:projects:v1';

export type StudioProjectType =
  | 'escena_3d'
  | 'video_studio'
  | 'narrativa_urbana'
  | 'micro_mundo'
  | 'subtitulos'
  | 'personaje';

export interface StudioProjectRecord {
  id: string;
  name: string;
  description: string;
  type: StudioProjectType;
  engine: StudioEngineId;
  targetSection: ViewerSection;
  createdAt: string;
  updatedAt: string;
  durationSec: number | null;
  tags: string[];
  isDemo?: boolean;
  demoKey?: 'roma' | 'ciudad' | 'hormiga';
  legacySourceKey?: string;
  payload?: Record<string, unknown>;
}

export interface CinematicDemoDefinition {
  id: string;
  demoKey: 'roma' | 'ciudad' | 'hormiga';
  title: string;
  subtitle: string;
  engine: StudioEngineId;
  targetSection: ViewerSection;
  durationSec: number;
  aspectRatio: string;
  editableProjectAvailable: boolean;
  subtitleDemoId?: 'demo_f_hormiga' | 'demo_c_ciudad_nunca_duerme';
  summary: string;
  accentColor: string;
}

export const CINEMATIC_DEMOS: readonly CinematicDemoDefinition[] = [
  {
    id: 'demo-hormiga',
    demoKey: 'hormiga',
    title: 'Del tamaño de una hormiga',
    subtitle: 'Archivo Insólito · Micro Mundo Vol. 01',
    engine: 'micro',
    targetSection: 'micro',
    durationSec: 111.2,
    aspectRatio: '9:16',
    editableProjectAvailable: true,
    subtitleDemoId: 'demo_f_hormiga',
    summary:
      'Escala 5 mm, supervivencia entre pasto gigante, tensión superficial del agua, hormiga 3D y cámara macro.',
    accentColor: '#f59e0b',
  },
  {
    id: 'demo-ciudad',
    demoKey: 'ciudad',
    title: 'La ciudad que nunca duerme',
    subtitle: 'Archivo Insólito · Episodio 01 (Motor Narrativo Urbano)',
    engine: 'urban',
    targetSection: 'narrativa',
    durationSec: 94.0,
    aspectRatio: '9:16',
    editableProjectAvailable: true,
    subtitleDemoId: 'demo_c_ciudad_nunca_duerme',
    summary:
      'Metrópoli nocturna modular, tráfico, interiores narrativos, transmisión de TV y visualización científica del sueño.',
    accentColor: '#38bdf8',
  },
  {
    id: 'demo-roma',
    demoKey: 'roma',
    title: 'El Imperio romano y la barra de jabón',
    subtitle: 'Archivo Insólito · Civilizaciones + Video Studio',
    engine: 'pedro',
    targetSection: 'video',
    durationSec: 68.0,
    aspectRatio: '9:16',
    editableProjectAvailable: true,
    summary:
      'Producción histórica humorística combinando Foro Romano, baño moderno, elenco histórico y línea temporal por tomas.',
    accentColor: '#f97316',
  },
] as const;

export const LEGACY_STORAGE_KEYS_TO_INSPECT = [
  {
    key: 'pedro3d:video-project:v1',
    name: 'Proyecto recuperado — Video Studio',
    type: 'video_studio' as const,
    engine: 'pedro' as const,
    targetSection: 'video' as const,
  },
  {
    key: 'pedro3d:urban-narrative-project:v1',
    name: 'Proyecto recuperado — Narrativa Urbana',
    type: 'narrativa_urbana' as const,
    engine: 'urban' as const,
    targetSection: 'narrativa' as const,
  },
  {
    key: 'pedro3d:custom-characters:v1',
    name: 'Colección heredada — Personajes personalizados',
    type: 'personaje' as const,
    engine: 'pedro' as const,
    targetSection: 'creador' as const,
  },
  {
    key: 'anima_subtitle_project_v1',
    name: 'Proyecto recuperado — Subtítulos ANIMA',
    type: 'subtitulos' as const,
    engine: 'subtitles' as const,
    targetSection: 'subtitulos' as const,
  },
] as const;

export function createProjectId(prefix = 'proj'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createNewStudioProject(params: {
  name: string;
  type: StudioProjectType;
  description?: string;
  durationSec?: number | null;
  tags?: string[];
  payload?: Record<string, unknown>;
}): StudioProjectRecord {
  const now = new Date().toISOString();
  const mapping: Record<StudioProjectType, { engine: StudioEngineId; section: ViewerSection }> = {
    escena_3d: { engine: 'pedro', section: 'casa' },
    video_studio: { engine: 'pedro', section: 'video' },
    narrativa_urbana: { engine: 'urban', section: 'narrativa' },
    micro_mundo: { engine: 'micro', section: 'micro' },
    subtitulos: { engine: 'subtitles', section: 'subtitulos' },
    personaje: { engine: 'pedro', section: 'creador' },
  };
  const target = mapping[params.type];
  return {
    id: createProjectId(),
    name: params.name.trim() || 'Proyecto sin título',
    description: params.description?.trim() || 'Proyecto editable creado en Unified Studio.',
    type: params.type,
    engine: target.engine,
    targetSection: target.section,
    createdAt: now,
    updatedAt: now,
    durationSec: params.durationSec ?? null,
    tags: params.tags ?? [params.type],
    payload: params.payload,
  };
}

export function renameProjectRecord(
  projects: readonly StudioProjectRecord[],
  projectId: string,
  newName: string
): StudioProjectRecord[] {
  const trimmed = newName.trim();
  if (!trimmed) return [...projects];
  const now = new Date().toISOString();
  return projects.map((p) => (p.id === projectId ? { ...p, name: trimmed, updatedAt: now } : p));
}

export function duplicateProjectRecord(
  projects: readonly StudioProjectRecord[],
  projectId: string
): { projects: StudioProjectRecord[]; duplicated: StudioProjectRecord | null } {
  const source = projects.find((p) => p.id === projectId);
  if (!source) return { projects: [...projects], duplicated: null };
  const now = new Date().toISOString();
  const copy: StudioProjectRecord = {
    ...source,
    id: createProjectId('copy'),
    name: `${source.name} (copia)`,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
    payload: source.payload ? JSON.parse(JSON.stringify(source.payload)) : undefined,
  };
  return {
    projects: [copy, ...projects],
    duplicated: copy,
  };
}

export function deleteProjectRecord(
  projects: readonly StudioProjectRecord[],
  projectId: string
): StudioProjectRecord[] {
  return projects.filter((p) => p.id !== projectId);
}

export function touchProjectRecord(
  projects: readonly StudioProjectRecord[],
  projectId: string,
  patch?: Partial<Pick<StudioProjectRecord, 'durationSec' | 'payload' | 'description'>>
): StudioProjectRecord[] {
  const now = new Date().toISOString();
  return projects.map((p) =>
    p.id === projectId
      ? {
          ...p,
          ...patch,
          updatedAt: now,
        }
      : p
  );
}

export function serializeProjectToJson(project: StudioProjectRecord): string {
  return JSON.stringify(
    {
      format: 'pedro-unified-studio-project',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      project,
    },
    null,
    2
  );
}

export function parseImportedProjectJson(rawText: string): StudioProjectRecord {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('El archivo JSON no contiene un proyecto válido.');
  }

  // Native Unified Studio format
  if (parsed.format === 'pedro-unified-studio-project' && parsed.project && typeof parsed.project === 'object') {
    const p = parsed.project as Partial<StudioProjectRecord>;
    return {
      ...createNewStudioProject({
        name: typeof p.name === 'string' ? p.name : 'Proyecto importado',
        type: isProjectType(p.type) ? p.type : 'escena_3d',
        description: typeof p.description === 'string' ? p.description : undefined,
        durationSec: typeof p.durationSec === 'number' ? p.durationSec : null,
        tags: Array.isArray(p.tags) ? p.tags.filter((t): t is string => typeof t === 'string') : ['importado'],
        payload: p.payload && typeof p.payload === 'object' ? (p.payload as Record<string, unknown>) : undefined,
      }),
      id: createProjectId('imp'),
    };
  }

  // Legacy Video Studio / Urban Narrative / Micro World / Subtitle JSON detection
  if (Array.isArray(parsed.shots)) {
    return createNewStudioProject({
      name: typeof parsed.title === 'string' ? parsed.title : 'Guion Video Studio importado',
      type: 'video_studio',
      description: 'Proyecto heredado de Video Studio importado sin pérdida de tomas.',
      tags: ['importado', 'video-studio'],
      payload: parsed,
    });
  }

  if (Array.isArray(parsed.cues) || Array.isArray(parsed.segments)) {
    return createNewStudioProject({
      name: typeof parsed.title === 'string' ? parsed.title : 'Proyecto de subtítulos importado',
      type: 'subtitulos',
      description: 'Proyecto compatible con ANIMA Subtitle Studio.',
      tags: ['importado', 'subtitulos'],
      payload: parsed,
    });
  }

  if (parsed.city || parsed.scenes) {
    return createNewStudioProject({
      name: typeof parsed.title === 'string' ? parsed.title : 'Proyecto narrativo importado',
      type: 'narrativa_urbana',
      description: 'Proyecto narrativo urbano compatible importado desde JSON.',
      tags: ['importado', 'narrativa'],
      payload: parsed,
    });
  }

  return createNewStudioProject({
    name:
      typeof parsed.name === 'string'
        ? parsed.name
        : typeof parsed.title === 'string'
          ? parsed.title
          : 'Proyecto JSON importado',
    type: 'escena_3d',
    description: 'Archivo JSON conservado íntegro en el administrador de proyectos.',
    tags: ['importado', 'json'],
    payload: parsed,
  });
}

function isProjectType(val: unknown): val is StudioProjectType {
  return (
    val === 'escena_3d' ||
    val === 'video_studio' ||
    val === 'narrativa_urbana' ||
    val === 'micro_mundo' ||
    val === 'subtitulos' ||
    val === 'personaje'
  );
}

/**
 * Non-destructively scans existing browser localStorage for legacy projects
 * so users never lose prior work when upgrading to Unified Studio.
 */
export function discoverLegacyProjects(storage?: Pick<Storage, 'getItem'>): StudioProjectRecord[] {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return [];
  const discovered: StudioProjectRecord[] = [];
  const now = new Date().toISOString();

  for (const spec of LEGACY_STORAGE_KEYS_TO_INSPECT) {
    try {
      const raw = store.getItem(spec.key);
      if (!raw || raw.length < 4) continue;
      discovered.push({
        id: `legacy-${spec.key.replace(/[^a-z0-9]/gi, '_')}`,
        name: spec.name,
        description: `Detectado automáticamente desde almacenamiento heredado (${spec.key}).`,
        type: spec.type,
        engine: spec.engine,
        targetSection: spec.targetSection,
        createdAt: now,
        updatedAt: now,
        durationSec: null,
        tags: ['heredado', spec.type],
        legacySourceKey: spec.key,
      });
    } catch {
      // Ignore storage access errors
    }
  }
  return discovered;
}

export function loadStudioProjects(): StudioProjectRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    const saved: StudioProjectRecord[] = raw ? (JSON.parse(raw) as StudioProjectRecord[]) : [];
    const validSaved = Array.isArray(saved)
      ? saved.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
      : [];
    const legacy = discoverLegacyProjects();
    const existingKeys = new Set(validSaved.map((p) => p.legacySourceKey).filter(Boolean));
    const missingLegacy = legacy.filter((l) => !existingKeys.has(l.legacySourceKey));
    return [...validSaved, ...missingLegacy];
  } catch {
    return [];
  }
}

export function saveStudioProjects(projects: readonly StudioProjectRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota
  }
}

export function formatProjectDuration(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec <= 0) return 'Escena libre';
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m > 0 ? `${m}m ${s.toString().padStart(2, '0')}s` : `${s}s`;
}
