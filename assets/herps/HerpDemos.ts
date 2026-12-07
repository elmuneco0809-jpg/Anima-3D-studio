import type { AmphibianAnimationId, AmphibianSpeciesId } from './AmphibianConfig';
import type {
  HerpBehaviorId,
  HerpCameraViewId,
  HerpSurfaceId,
  ReptileAnimationId,
  ReptileSpeciesId,
} from './ReptileConfig';

export type HerpDemoId =
  | 'cascabel_enrollar'
  | 'cobra_defensiva'
  | 'camaleon_insecto'
  | 'gecko_pared'
  | 'cocodrilo_mandibula'
  | 'tortuga_caminando'
  | 'rana_saltando'
  | 'ajolote_nadando';

export interface HerpDemoPreset {
  id: HerpDemoId;
  index: number;
  title: string;
  shortLabel: string;
  description: string;
  kind: 'reptile' | 'amphibian';
  species: ReptileSpeciesId | AmphibianSpeciesId;
  animation: ReptileAnimationId | AmphibianAnimationId;
  behavior: HerpBehaviorId;
  surface: HerpSurfaceId;
  cameraView: HerpCameraViewId;
  showInsect?: boolean;
  showWaterBed?: boolean;
}

/**
 * Exact 8 functional demonstrations requested for Actualización 08 — Reptile & Amphibian Engine 1.0.
 */
export const HERP_FUNCTIONAL_DEMOS: readonly HerpDemoPreset[] = [
  {
    id: 'cascabel_enrollar',
    index: 1,
    title: '1. Serpiente de cascabel desplazándose y enrollándose',
    shortLabel: '1. Cascabel',
    description: 'Enrollamiento con longitud constante y vibración activa del cascabel.',
    kind: 'reptile',
    species: 'serpiente_cascabel',
    animation: 'enrollamiento',
    behavior: 'defensivo',
    surface: 'suelo',
    cameraView: 'tres_cuartos',
  },
  {
    id: 'cobra_defensiva',
    index: 2,
    title: '2. Cobra adoptando postura defensiva',
    shortLabel: '2. Cobra',
    description: 'Elevación corporal en S, despliegue de capucha cervical y lengua bífida.',
    kind: 'reptile',
    species: 'cobra',
    animation: 'despliegue_capucha',
    behavior: 'defensivo',
    surface: 'suelo',
    cameraView: 'frontal',
  },
  {
    id: 'camaleon_insecto',
    index: 3,
    title: '3. Camaleón capturando un insecto',
    shortLabel: '3. Camaleón',
    description: 'Agarre sobre rama, ojos independientes convergentes y disparo balístico de lengua.',
    kind: 'reptile',
    species: 'camaleon',
    animation: 'capturar_insecto',
    behavior: 'buscando_alimento',
    surface: 'rama',
    cameraView: 'lateral',
    showInsect: true,
  },
  {
    id: 'gecko_pared',
    index: 4,
    title: '4. Gecko trepando por una pared',
    shortLabel: '4. Gecko',
    description: 'Orientación mediante normal vertical y contacto de almohadillas adhesivas.',
    kind: 'reptile',
    species: 'gecko',
    animation: 'trepar_pared',
    behavior: 'curioso',
    surface: 'pared',
    cameraView: 'tres_cuartos',
  },
  {
    id: 'cocodrilo_mandibula',
    index: 5,
    title: '5. Cocodrilo abriendo la mandíbula',
    shortLabel: '5. Cocodrilo',
    description: 'Mandíbula dentada articulada, osteodermos dorsales y contrapeso caudal.',
    kind: 'reptile',
    species: 'cocodrilo',
    animation: 'apertura_mandibula',
    behavior: 'alerta',
    surface: 'suelo',
    cameraView: 'tres_cuartos',
  },
  {
    id: 'tortuga_caminando',
    index: 6,
    title: '6. Tortuga caminando',
    shortLabel: '6. Tortuga',
    description: 'Marcha pesada manteniendo el caparazón rígido y las patas firmemente ancladas.',
    kind: 'reptile',
    species: 'tortuga_terrestre',
    animation: 'caminar',
    behavior: 'relajado',
    surface: 'suelo',
    cameraView: 'tres_cuartos',
  },
  {
    id: 'rana_saltando',
    index: 7,
    title: '7. Rana saltando',
    shortLabel: '7. Rana',
    description: 'Salto parabólico con extensión trasera completa y amortiguación al aterrizar.',
    kind: 'amphibian',
    species: 'rana',
    animation: 'salto',
    behavior: 'alerta',
    surface: 'roca',
    cameraView: 'lateral',
  },
  {
    id: 'ajolote_nadando',
    index: 8,
    title: '8. Ajolote nadando lentamente',
    shortLabel: '8. Ajolote',
    description: 'Nado suave con branquias externas plumosas y cola aplanada lateralmente.',
    kind: 'amphibian',
    species: 'ajolote',
    animation: 'nado_basico',
    behavior: 'relajado',
    surface: 'suelo',
    cameraView: 'tres_cuartos',
    showWaterBed: true,
  },
];

export function findHerpDemo(id: HerpDemoId): HerpDemoPreset {
  return HERP_FUNCTIONAL_DEMOS.find((d) => d.id === id) ?? HERP_FUNCTIONAL_DEMOS[0];
}
