import type {
  ArthropodAnimationId,
  ArthropodBehaviorId,
  ArthropodCameraPresetId,
  ArthropodEnvironmentPropId,
  ArthropodSpeciesId,
  ArthropodSurfaceId,
} from './ArthropodConfig';

export interface ArthropodFunctionalDemo {
  id: string;
  index: number;
  title: string;
  shortLabel: string;
  description: string;
  species: ArthropodSpeciesId;
  animation: ArthropodAnimationId;
  behavior: ArthropodBehaviorId;
  surface: ArthropodSurfaceId;
  environmentProp: ArthropodEnvironmentPropId;
  cameraPreset: ArthropodCameraPresetId;
  macroDistance: number;
  showPreyInsect?: boolean;
}

/**
 * All 9 mandatory functional demonstrations for Arthropod Engine 1.0 (Section 16).
 */
export const ARTHROPOD_FUNCTIONAL_DEMOS: readonly ArthropodFunctionalDemo[] = [
  {
    id: 'demo_hormiga_alimento',
    index: 1,
    title: '1. Hormiga transportando alimento',
    shortLabel: '1. Hormiga',
    description: 'Hormiga recolectora con marcha trípode cargando una hoja con sus mandíbulas.',
    species: 'hormiga',
    animation: 'transportar_objeto',
    behavior: 'busqueda_alimento',
    surface: 'suelo',
    environmentProp: 'restos_vegetales',
    cameraPreset: 'macro_3_4',
    macroDistance: 0.95,
  },
  {
    id: 'demo_abeja_flor',
    index: 2,
    title: '2. Abeja volando hacia una flor',
    shortLabel: '2. Abeja en flor',
    description: 'Abeja aproximándose con vuelo ágil y posándose sobre una flor tridimensional.',
    species: 'abeja',
    animation: 'posarse_flor',
    behavior: 'busqueda_alimento',
    surface: 'flor',
    environmentProp: 'flor',
    cameraPreset: 'macro_3_4',
    macroDistance: 1.15,
  },
  {
    id: 'demo_mariposa_alas',
    index: 3,
    title: '3. Mariposa monarca desplegando sus alas',
    shortLabel: '3. Monarca',
    description: 'Mariposa monarca abriendo y cerrando sus alas naranjas y negras sobre una flor.',
    species: 'mariposa_monarca',
    animation: 'abrir_cerrar_alas',
    behavior: 'reposo',
    surface: 'flor',
    environmentProp: 'flor',
    cameraPreset: 'macro_3_4',
    macroDistance: 1.05,
  },
  {
    id: 'demo_tarantula_caminando',
    index: 4,
    title: '4. Tarántula caminando por una superficie',
    shortLabel: '4. Tarántula',
    description: 'Tarántula de 8 patas coordinadas en marcha tetrápoda sobre superficie rocosa.',
    species: 'tarantula',
    animation: 'caminar',
    behavior: 'exploracion',
    surface: 'roca',
    environmentProp: 'roca',
    cameraPreset: 'macro_3_4',
    macroDistance: 1.0,
  },
  {
    id: 'demo_alacran_pinzas',
    index: 5,
    title: '5. Alacrán moviendo sus pinzas',
    shortLabel: '5. Alacrán',
    description: 'Alacrán abriendo sus pinzas articuladas con el metasoma y aguijón elevados.',
    species: 'alacran',
    animation: 'abrir_cerrar_pinzas',
    behavior: 'defensa',
    surface: 'roca',
    environmentProp: 'roca',
    cameraPreset: 'macro_3_4',
    macroDistance: 0.98,
  },
  {
    id: 'demo_ciempies_rocas',
    index: 6,
    title: '6. Ciempiés desplazándose entre rocas',
    shortLabel: '6. Ciempiés',
    description: 'Ciempiés articulado con ondas coordinadas de patas desplazándose entre rocas.',
    species: 'ciempies',
    animation: 'caminar_ondas',
    behavior: 'exploracion',
    surface: 'roca',
    environmentProp: 'roca',
    cameraPreset: 'macro_3_4',
    macroDistance: 1.15,
  },
  {
    id: 'demo_oruga_rama',
    index: 7,
    title: '7. Oruga trepando por una rama',
    shortLabel: '7. Oruga en rama',
    description: 'Oruga segmentada avanzando por contracción y extensión a lo largo de una rama.',
    species: 'oruga',
    animation: 'desplazarse_oruga',
    behavior: 'alimentacion',
    surface: 'rama',
    environmentProp: 'rama',
    cameraPreset: 'macro_lateral',
    macroDistance: 1.0,
  },
  {
    id: 'demo_mantis_presa',
    index: 8,
    title: '8. Mantis religiosa capturando una presa',
    shortLabel: '8. Mantis presa',
    description: 'Mantis en rama girando la cabeza y extendiendo sus patas raptoras sobre una presa.',
    species: 'mantis_religiosa',
    animation: 'capturar_presa',
    behavior: 'alerta',
    surface: 'rama',
    environmentProp: 'rama',
    cameraPreset: 'macro_3_4',
    macroDistance: 1.05,
    showPreyInsect: true,
  },
  {
    id: 'demo_libelula_estacionario',
    index: 9,
    title: '9. Libélula realizando vuelo estacionario',
    shortLabel: '9. Libélula',
    description: 'Libélula iridiscente en vuelo estacionario con 4 alas desfasadas y desplazamientos laterales.',
    species: 'libelula',
    animation: 'vuelo_estacionario',
    behavior: 'alerta',
    surface: 'rama',
    environmentProp: 'gotas_agua',
    cameraPreset: 'macro_3_4',
    macroDistance: 1.18,
  },
];

export function findArthropodDemo(id: string): ArthropodFunctionalDemo | undefined {
  return ARTHROPOD_FUNCTIONAL_DEMOS.find((d) => d.id === id);
}
