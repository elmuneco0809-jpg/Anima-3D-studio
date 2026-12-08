/**
 * INFRASTRUCTURE 3.0 — Descriptores de producción (fuente única de identidad por producción/variante).
 *
 * Antes cada lugar repetía título, revisión, etiqueta de motor, set y reparto (y el paquete ANIMA de Voz Viva y
 * Plática salía con el set, reparto, actos y cámaras de Frecuencia 404). Ahora el workspace, el exportador ANIMA,
 * los trabajos de exportación y la Filmoteca leen el mismo descriptor. Añadir una producción = añadir un descriptor.
 */
import type { StudioWorkspaceId } from '../app/workspaceController';

export interface ProductionCastMember {
  actorId: string;
  name: string;
  voiceProfileId: string;
}

export interface ProductionDescriptor {
  /** Id estable de la producción (también el `production=` de la URL). */
  id: string;
  /** Workspace que la reproduce/exporta (dueño de sus trabajos de exportación). */
  workspaceId: StudioWorkspaceId;
  /** Variante del workspace compartido, si aplica. */
  variant?: string;
  /** Título limpio, sin etiquetas de motor. */
  title: string;
  /** Revisión vigente (lo que se muestra como «versión»). */
  revisionLabel: string;
  /** Motores con los que está hecha HOY. */
  engineBadge: string;
  setId: string;
  setLabel: string;
  cast: readonly ProductionCastMember[];
  /** Prefijo de archivos descargados (WAV, SRT, ANIMA, PNG). */
  filePrefix: string;
  /** La exportación de video exige audio (política de INF3.0). */
  requiresAudio: boolean;
}

const ELENA: ProductionCastMember = { actorId: 'elena-adult-f', name: 'Elena', voiceProfileId: 'voice-elena' };
const DANIEL: ProductionCastMember = { actorId: 'daniel', name: 'Daniel', voiceProfileId: 'voice-daniel' };
const ENTIDAD: ProductionCastMember = { actorId: 'entidad-01', name: 'ENTIDAD-01', voiceProfileId: 'voice-entidad-01' };

export const PRODUCTION_DESCRIPTORS = {
  frecuencia_404: {
    id: 'frecuencia_404',
    workspaceId: 'frecuencia404',
    variant: 'frecuencia_404',
    title: 'Frecuencia 404: El Inventario Nocturno',
    revisionLabel: 'V2.1',
    engineBadge: 'Audio Studio 2.0 · Dialogue Engine 2.1',
    setId: 'observatorio_nocturno_404',
    setLabel: 'Observatorio nocturno',
    cast: [ELENA, DANIEL, ENTIDAD],
    filePrefix: 'frecuencia_404',
    requiresAudio: true,
  },
  voz_viva: {
    id: 'voz_viva',
    workspaceId: 'frecuencia404',
    variant: 'voz_viva',
    title: 'Voz Viva',
    revisionLabel: 'V2.0',
    engineBadge: 'Voice Engine 2.0 · Dialogue Engine 2.1',
    // Reutiliza el set del observatorio (decisión de la producción, no un error).
    setId: 'observatorio_nocturno_404',
    setLabel: 'Observatorio nocturno',
    cast: [ELENA, DANIEL],
    filePrefix: 'voz_viva_v2',
    requiresAudio: true,
  },
  platica_entrada: {
    id: 'platica_entrada',
    workspaceId: 'frecuencia404',
    variant: 'platica_entrada',
    title: 'Plática antes de entrar',
    revisionLabel: 'HP2.2 r2',
    engineBadge: 'Human Presence 2.2 · Voice Engine 2.0',
    setId: 'entrada_calida_la_aurora',
    setLabel: 'Entrada de La Aurora (exterior cálido)',
    cast: [ELENA, DANIEL],
    filePrefix: 'platica_antes_de_entrar',
    requiresAudio: true,
  },
  carrera_banqueta: {
    id: 'carrera_banqueta',
    workspaceId: 'frecuencia404',
    variant: 'carrera_banqueta',
    title: 'Carrera en la banqueta',
    revisionLabel: 'HP2.3',
    engineBadge: 'Human Presence 2.3 · Voice Engine 2.0',
    // Reutiliza la banqueta de «La Aurora» (decisión de la producción).
    setId: 'entrada_calida_la_aurora',
    setLabel: 'Banqueta de La Aurora (mañana)',
    cast: [ELENA, DANIEL],
    filePrefix: 'carrera_en_la_banqueta',
    requiresAudio: true,
  },
  silla_archivo_insolito: {
    id: 'silla_archivo_insolito',
    workspaceId: 'archivoSilla',
    title: '¿Sabías que puedes sentarte en una puta silla?',
    revisionLabel: 'Archivo Insólito 04/07',
    engineBadge: 'Cinematic Timeline 1.0 · Music Engine 2.0 · Seat Interaction',
    setId: 'laboratorio_archivo_insolito',
    setLabel: 'Archivo Insólito · Laboratorio de Objetos Cotidianos',
    cast: [DANIEL, { actorId: 'cientifica', name: 'Dra. Ríos', voiceProfileId: 'sin_voz' }, { actorId: 'cientifico', name: 'Dr. Ibarra', voiceProfileId: 'sin_voz' }],
    filePrefix: 'archivo_insolito_0407_sentarte_en_una_silla',
    requiresAudio: true,
  },
} as const satisfies Record<string, ProductionDescriptor>;

export type Frecuencia404VariantId = keyof typeof PRODUCTION_DESCRIPTORS;

export function getProductionDescriptor(id: string): ProductionDescriptor | undefined {
  return (PRODUCTION_DESCRIPTORS as Record<string, ProductionDescriptor>)[id];
}

/** Título para mostrar: «Título» · Revisión (motores). */
export function productionDisplayTitle(d: ProductionDescriptor): string {
  return `«${d.title}» · ${d.engineBadge.split(' · ')[0]}`;
}
