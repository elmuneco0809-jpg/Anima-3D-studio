/**
 * INFRASTRUCTURE 3.0 — Controlador de workspaces (sustituye progresivamente los 10 booleanos de App.tsx).
 *
 * Estado único:
 * - `active`: el workspace pesado visible (exclusivo: abrir uno cierra el anterior).
 * - `retained`: workspaces que siguen MONTADOS pero ocultos porque poseen una exportación en curso. Cerrar o
 *   cambiar de área ya no desmonta (ni cancela) una exportación: la retiene hasta que termina.
 *
 * Funciones puras (probadas en workspaceController.test.ts). App.tsx las usa mediante shims de compatibilidad
 * (`xActive = state.active === 'x'`, `setXActive(v)` → open/close) para migrar sin reescribir cientos de llamadas.
 */
import type { ViewerSection } from '../components/PedroViewport';
import type { StudioAreaId } from './navigation';

export type StudioWorkspaceId =
  | 'planetStudio'
  | 'actionCinema'
  | 'frecuencia404'
  | 'algoAprendiendo'
  | 'ultimoTren'
  | 'saltoMirador'
  | 'archivoSilla'
  | 'filmoteca'
  | 'audioStudio'
  | 'voiceStudio'
  | 'musicStudio';

export const STUDIO_WORKSPACE_IDS: readonly StudioWorkspaceId[] = [
  'planetStudio',
  'actionCinema',
  'frecuencia404',
  'algoAprendiendo',
  'ultimoTren',
  'saltoMirador',
  'archivoSilla',
  'filmoteca',
  'audioStudio',
  'voiceStudio',
  'musicStudio',
];

/** Área a la que pertenece cada workspace (cambiar a otra área lo cierra, o lo retiene si exporta). */
export const WORKSPACE_HOME_AREA: Readonly<Record<StudioWorkspaceId, StudioAreaId>> = {
  planetStudio: 'taller',
  audioStudio: 'taller',
  voiceStudio: 'taller',
  musicStudio: 'taller',
  filmoteca: 'estudio',
  actionCinema: 'estudio',
  frecuencia404: 'estudio',
  algoAprendiendo: 'estudio',
  ultimoTren: 'estudio',
  saltoMirador: 'estudio',
  archivoSilla: 'estudio',
};

/**
 * Área inicial coherente con el workspace abierto por la URL (enlaces directos como `?section=filmoteca`):
 * un `area=` explícito manda; si no, el área «hogar» del workspace activo; si no hay workspace, `null`
 * (el llamador decide por sección). Evita cabecera «Estudio · Filmoteca» con el contenido del Taller.
 */
export function initialAreaForWorkspace(
  state: WorkspaceControllerState,
  explicitArea: StudioAreaId | null
): StudioAreaId | null {
  if (explicitArea) return explicitArea;
  return state.active ? WORKSPACE_HOME_AREA[state.active] : null;
}

/** Workspaces que exportan video (los únicos que pueden quedar retenidos). */
export const EXPORTING_WORKSPACES: ReadonlySet<StudioWorkspaceId> = new Set<StudioWorkspaceId>([
  'actionCinema',
  'frecuencia404',
  'algoAprendiendo',
  'ultimoTren',
  'saltoMirador',
  'archivoSilla',
]);

export const WORKSPACE_LABEL: Readonly<Record<StudioWorkspaceId, string>> = {
  planetStudio: 'Planet Studio',
  actionCinema: '«El último golpe»',
  frecuencia404: 'Frecuencia 404 / Voz Viva / Plática',
  algoAprendiendo: '«Algo está aprendiendo a ser humano»',
  ultimoTren: '«Último Tren a las 00:04»',
  saltoMirador: '«Salto en el Mirador»',
  archivoSilla: '«¿Sabías que puedes sentarte en una silla?» (Archivo Insólito 04/07)',
  filmoteca: 'Filmoteca',
  audioStudio: 'Audio Studio',
  voiceStudio: 'Voice Studio',
  musicStudio: 'Music Studio',
};

export interface WorkspaceControllerState {
  active: StudioWorkspaceId | null;
  retained: readonly StudioWorkspaceId[];
}

export type IsExporting = (id: StudioWorkspaceId) => boolean;

export const EMPTY_WORKSPACE_STATE: WorkspaceControllerState = { active: null, retained: [] };

const without = (list: readonly StudioWorkspaceId[], id: StudioWorkspaceId) => list.filter((x) => x !== id);
const withId = (list: readonly StudioWorkspaceId[], id: StudioWorkspaceId) => (list.includes(id) ? list : [...list, id]);

/** Oculta el workspace activo: lo retiene si exporta; si no, se desmonta. */
function stash(state: WorkspaceControllerState, isExporting: IsExporting): readonly StudioWorkspaceId[] {
  const prev = state.active;
  if (prev && EXPORTING_WORKSPACES.has(prev) && isExporting(prev)) return withId(state.retained, prev);
  return state.retained;
}

export function openWorkspace(
  state: WorkspaceControllerState,
  id: StudioWorkspaceId,
  isExporting: IsExporting
): WorkspaceControllerState {
  if (state.active === id) return state;
  const retained = without(stash(state, isExporting), id);
  return { active: id, retained };
}

export function closeWorkspace(
  state: WorkspaceControllerState,
  id: StudioWorkspaceId,
  isExporting: IsExporting
): WorkspaceControllerState {
  if (state.active !== id) return state;
  return { active: null, retained: stash(state, isExporting) };
}

/** Cambio de área: cierra (o retiene) el workspace activo si no pertenece a la nueva área. */
export function selectAreaWorkspace(
  state: WorkspaceControllerState,
  area: StudioAreaId,
  isExporting: IsExporting
): WorkspaceControllerState {
  if (!state.active || WORKSPACE_HOME_AREA[state.active] === area) return state;
  return { active: null, retained: stash(state, isExporting) };
}

/** Libera los workspaces retenidos cuya exportación terminó (se desmontan y liberan su WebGL). */
export function releaseFinishedExports(
  state: WorkspaceControllerState,
  isExporting: IsExporting
): WorkspaceControllerState {
  const retained = state.retained.filter((id) => id !== state.active && isExporting(id));
  return retained.length === state.retained.length ? state : { ...state, retained };
}

export function isWorkspaceMounted(state: WorkspaceControllerState, id: StudioWorkspaceId): boolean {
  return state.active === id || state.retained.includes(id);
}

/** Compatibilidad: `setXActive(v)` de los booleanos históricos. */
export function setWorkspaceActive(
  state: WorkspaceControllerState,
  id: StudioWorkspaceId,
  value: boolean,
  isExporting: IsExporting
): WorkspaceControllerState {
  return value ? openWorkspace(state, id, isExporting) : closeWorkspace(state, id, isExporting);
}

/** Estado inicial desde los parámetros de URL históricos (el primero activo, por prioridad de render). */
export function workspaceStateFromFlags(flags: Partial<Record<StudioWorkspaceId, boolean>>): WorkspaceControllerState {
  const order: StudioWorkspaceId[] = [
    'filmoteca',
    'archivoSilla',
    'saltoMirador',
    'ultimoTren',
    'algoAprendiendo',
    'frecuencia404',
    'audioStudio',
    'actionCinema',
    'voiceStudio',
    'musicStudio',
    'planetStudio',
  ];
  const active = order.find((id) => flags[id]) ?? null;
  return { active, retained: [] };
}

export type WorkspaceSwitchPlan =
  | { kind: 'proceed' }
  /** Otra producción sigue exportando: se puede continuar (queda retenida) pero se pide confirmación. */
  | { kind: 'confirm_background'; exportingIds: StudioWorkspaceId[]; message: string }
  /** La acción REMONTARÍA el workspace que exporta (otra variante/revisión): solo con cancelación confirmada. */
  | { kind: 'confirm_cancel'; exportingId: StudioWorkspaceId; message: string };

/**
 * Decide si abrir `target` necesita confirmación. `remountsTarget` = la apertura cambia la `key` del workspace
 * destino (variante de F404, relanzamiento de El Último Golpe con otra revisión).
 */
export function planWorkspaceSwitch(
  state: WorkspaceControllerState,
  target: StudioWorkspaceId,
  isExporting: IsExporting,
  opts: { remountsTarget?: boolean; progressLabel?: (id: StudioWorkspaceId) => string } = {}
): WorkspaceSwitchPlan {
  const label = (id: StudioWorkspaceId) => WORKSPACE_LABEL[id] + (opts.progressLabel ? opts.progressLabel(id) : '');
  if (opts.remountsTarget && isWorkspaceMounted(state, target) && isExporting(target)) {
    return {
      kind: 'confirm_cancel',
      exportingId: target,
      message:
        `${label(target)} está exportando. Abrir otra versión reinicia el espacio de trabajo y CANCELARÍA esa ` +
        'exportación. ¿Cancelar la exportación y continuar?',
    };
  }
  const exportingIds = [...new Set([...(state.active ? [state.active] : []), ...state.retained])].filter(
    (id) => id !== target && EXPORTING_WORKSPACES.has(id) && isExporting(id)
  );
  if (exportingIds.length > 0) {
    return {
      kind: 'confirm_background',
      exportingIds,
      message:
        `${exportingIds.map(label).join(', ')} sigue exportando. Si abres ${WORKSPACE_LABEL[target]}, la exportación ` +
        'continúa oculta en esta pestaña (usa más memoria; mantén la pestaña abierta y la pantalla encendida). ' +
        '¿Continuar?',
    };
  }
  return { kind: 'proceed' };
}

/**
 * INF3.0: dueños de exportación que NO son workspaces pesados sino secciones del Estudio (Video Studio, Subtitle
 * Studio, Narrativa Urbana). «Ver producción» del Centro de Exportación navega a su sección. Añadir un exportador
 * de sección = añadir una entrada aquí.
 */
export const SECTION_EXPORT_OWNERS: Readonly<Record<string, ViewerSection>> = {
  videoStudio: 'video',
  subtitleStudio: 'subtitulos',
  urbanNarrative: 'narrativa',
};
