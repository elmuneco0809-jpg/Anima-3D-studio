/**
 * PEDRO 3D STUDIO — Historical Civilization Engine (Vol. 01: Rome & Constantinople)
 * Versioned core schemas designed to scale across future civilizations (Egypt, Greece, Medieval, etc.)
 * and export full reconstructible 3D bundles to ANIMA 3D Studio.
 */

export const CIVILIZATION_SYSTEM_VERSION = '1.0.0' as const;

export type CivilizationId = 'roma_antigua' | 'constantinopla_bizantina' | 'moderno';

export type HistoricalCharacterArchetypeId =
  | 'legionario_romano'
  | 'oficial_romano'
  | 'emperador_romano'
  | 'constructor_historico'
  | 'comerciante'
  | 'ciudadano_romano'
  | 'ciudadana_romana'
  | 'guardia_bizantino';

export type HistoricalScenarioId =
  | 'constantinopla'
  | 'foro_romano'
  | 'campamento_legiones'
  | 'construccion_historica'
  | 'bano_moderno';

export const HISTORICAL_SCENARIO_IDS: readonly HistoricalScenarioId[] = [
  'constantinopla',
  'foro_romano',
  'campamento_legiones',
  'construccion_historica',
  'bano_moderno',
];

const HISTORICAL_SCENARIO_ID_SET = new Set<string>(HISTORICAL_SCENARIO_IDS);

export function isHistoricalScenarioId(value: string): value is HistoricalScenarioId {
  return HISTORICAL_SCENARIO_ID_SET.has(value);
}

export const HISTORICAL_SCENARIO_META: Record<
  HistoricalScenarioId,
  { id: HistoricalScenarioId; label: string; shortLabel: string; civilization: string }
> = {
  constantinopla: {
    id: 'constantinopla',
    label: 'Constantinopla Imperial',
    shortLabel: 'Constantinopla',
    civilization: 'Imperio Bizantino',
  },
  foro_romano: {
    id: 'foro_romano',
    label: 'Foro Romano Clásico',
    shortLabel: 'Foro Romano',
    civilization: 'Roma Antigua',
  },
  campamento_legiones: {
    id: 'campamento_legiones',
    label: 'Campamento de Legiones',
    shortLabel: 'Legiones',
    civilization: 'Roma Antigua',
  },
  construccion_historica: {
    id: 'construccion_historica',
    label: 'Construcción Histórica',
    shortLabel: 'Construcción',
    civilization: 'Ingeniería Romana',
  },
  bano_moderno: {
    id: 'bano_moderno',
    label: 'Baño Moderno (Jabón)',
    shortLabel: 'Baño Moderno',
    civilization: 'Escenario Moderno',
  },
};

export type ConstantinopleSectorId =
  | 'murallas'
  | 'ciudad_interior'
  | 'puerto_comercial'
  | 'monumental';

export type ConstantinopleCameraId =
  | 'aerea'
  | 'general'
  | 'terrestre'
  | 'puerto'
  | 'monumental';

export type RomanForumCameraId =
  | 'general'
  | 'rostra'
  | 'templo'
  | 'arco'
  | 'formacion';

export type LegionCampCameraId =
  | 'general'
  | 'principia'
  | 'empalizada'
  | 'formacion'
  | 'fogata';

export type ConstructionCameraId =
  | 'general'
  | 'grua'
  | 'andamio'
  | 'cantera';

export type BathroomCameraId =
  | 'general'
  | 'lavabo'
  | 'espejo'
  | 'primer_plano';

export type ProgressiveStructurePresetId =
  | 'muralla_romana'
  | 'templo_romano'
  | 'basilica_bizantina';

export type ConstructionPhaseId =
  | 'terreno_vacio'
  | 'cimientos'
  | 'primeros_muros'
  | 'estructura_parcial'
  | 'torres_superiores'
  | 'edificio_terminado';

export type HistoricalAnimationCategoryId =
  | 'militares'
  | 'construccion'
  | 'comercio'
  | 'ciudadanos'
  | 'bano';

export type HistoricalAnimationId =
  // Militares (8)
  | 'marchar'
  | 'marchar_escudo'
  | 'formacion'
  | 'saludar_militar'
  | 'dar_ordenes'
  | 'girar_coordinado'
  | 'levantar_estandarte'
  | 'caminar_equipo'
  // Construcción (8)
  | 'levantar_bloque'
  | 'transportar_material'
  | 'colocar_bloque'
  | 'martillar'
  | 'usar_cincel'
  | 'tirar_cuerda'
  | 'empujar_carreta'
  | 'accionar_polea'
  // Comercio (8)
  | 'cargar_caja'
  | 'transportar_saco'
  | 'entregar_mercancia'
  | 'recibir_objeto'
  | 'contar_monedas'
  | 'negociar'
  | 'remar'
  | 'descargar_barco'
  // Ciudadanos (8)
  | 'conversar'
  | 'caminar_tranquilo'
  | 'senalar_edificio'
  | 'escuchar_discurso'
  | 'observar_mercancia'
  | 'trabajar_cotidiano'
  | 'sentarse_historico'
  | 'saludar_ciudadano'
  // Baño moderno (10)
  | 'abrir_grifo'
  | 'cerrar_grifo'
  | 'mojar_manos'
  | 'agarrar_jabon'
  | 'aplicar_jabon'
  | 'lavarse_cara'
  | 'enjuagarse_cara'
  | 'secarse_toalla'
  | 'mirarse_espejo'
  | 'mostrar_satisfaccion';

export type CrowdPresetId =
  | 'legion_rectangular'
  | 'columna_marcha'
  | 'trabajadores_construccion'
  | 'multitud_ciudadana'
  | 'comerciantes_mercado'
  | 'trabajadores_portuarios';

export type CrowdQualityId = 'baja' | 'media' | 'alta';

export type BathroomReflectionMode = 'optimizado' | 'tiempo_real';

export interface HistoricalCharacterArchetypeSpec {
  id: HistoricalCharacterArchetypeId;
  name: string;
  shortName: string;
  civilization: CivilizationId;
  recommendedBaseCharacterId: 'daniel' | 'elena-adult-f' | 'pedro' | 'leo' | 'rosa';
  uniformPresetId: string;
  defaultAction: HistoricalAnimationId;
  summary: string;
  detachableEquipment: readonly string[];
}

export interface CrowdGeneratorConfig {
  enabled: boolean;
  presetId: CrowdPresetId;
  archetypeId: HistoricalCharacterArchetypeId;
  count: number;
  rows: number;
  columns: number;
  spacingMeters: number;
  orientationDeg: number;
  speedScale: number;
  animationId: HistoricalAnimationId;
  appearanceVariation: boolean;
  temporalVariation: boolean;
  quality: CrowdQualityId;
}

export interface NavalSceneConfig {
  playing: boolean;
  waveIntensity: number;
  windStrength: number;
  rowSpeed: number;
  shipProgress: number;
  cargoTransferActive: boolean;
}

export interface BathroomSceneState {
  faucetOpen: boolean;
  activeAction: HistoricalAnimationId;
  actorCharacterId: 'daniel' | 'pedro' | 'elena-adult-f' | 'leo' | 'rosa';
  actionTimeSec: number;
  actionPlaying: boolean;
  soapFoamLevel: number;
  comicSparkleEnabled: boolean;
  reflectionMode: BathroomReflectionMode;
  waterSplashActive: boolean;
}

export interface ConstantinopleState {
  sectors: Record<ConstantinopleSectorId, boolean>;
  cameraView: ConstantinopleCameraId;
  seaWaveMotion: boolean;
}

export interface ConstructionSceneState {
  presetId: ProgressiveStructurePresetId;
  progressPct: number;
  timelapsePlaying: boolean;
  timelapseSpeed: number;
  cameraView: ConstructionCameraId;
}

export interface HistoricalCivilizationStudioState {
  constantinople: ConstantinopleState;
  forumCamera: RomanForumCameraId;
  campCamera: LegionCampCameraId;
  construction: ConstructionSceneState;
  bathroom: BathroomSceneState;
  crowd: CrowdGeneratorConfig;
  naval: NavalSceneConfig;
  renderDistanceScale: number;
  shadowsEnabled: boolean;
}

export interface TradeCityNode {
  id: string;
  name: string;
  xNorm: number; // 0..100 illustrative Mediterranean map coords
  yNorm: number;
  civilization: CivilizationId;
  specialty: string;
}

export interface TradeRouteEdge {
  id: string;
  fromCityId: string;
  toCityId: string;
  label: string;
  goods: string;
  mode: 'maritima' | 'terrestre';
  animated: boolean;
  color: string;
}

export interface TradeRouteNetwork {
  title: string;
  cities: TradeCityNode[];
  routes: TradeRouteEdge[];
}
