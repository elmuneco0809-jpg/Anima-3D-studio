/**
 * PEDRO 3D STUDIO — Human Locomotion Engine 2.0
 * Core types, biomechanical profiles, presets, and versioned JSON serialization
 * designed for universal human characters and future ANIMA 3D Studio integration.
 */

export const LOCOMOTION_CONFIG_FORMAT = 'anima-human-locomotion' as const;
export const LOCOMOTION_SCHEMA_VERSION = 1 as const;

export type LocomotionCategoryId =
  | 'caminata'
  | 'carrera'
  | 'giros'
  | 'saltos'
  | 'transiciones';

export type WalkVariantId =
  | 'normal'
  | 'lenta'
  | 'rapida'
  | 'relajada'
  | 'cansada'
  | 'nerviosa'
  | 'decidida'
  | 'sigilosa'
  | 'encorvada'
  | 'cojeando'
  | 'infantil'
  | 'adulto_mayor';

export type RunVariantId =
  | 'trote_ligero'
  | 'carrera_normal'
  | 'carrera_rapida'
  | 'sprint'
  | 'carrera_cansada'
  | 'carrera_asustada';

export type TurnVariantId =
  | 'giro_45'
  | 'giro_90'
  | 'giro_180'
  | 'giro_caminando'
  | 'giro_corriendo'
  | 'cambio_lateral'
  | 'retroceso'
  | 'desplazamiento_lateral';

export type JumpVariantId =
  | 'salto_vertical'
  | 'salto_adelante'
  | 'salto_corto'
  | 'salto_elevado'
  | 'aterrizaje_suave'
  | 'aterrizaje_intenso'
  | 'recuperacion_equilibrio';

export type TransitionVariantId =
  | 'reposo_a_caminata'
  | 'caminata_a_trote'
  | 'trote_a_carrera'
  | 'carrera_a_sprint'
  | 'carrera_a_reposo'
  | 'reposo_a_carrera_progresiva';

export type LocomotionMotionId =
  | WalkVariantId
  | RunVariantId
  | TurnVariantId
  | JumpVariantId
  | TransitionVariantId;

export type DisplacementMode = 'fijo' | 'controlador' | 'root_motion';

export type TestCourseId =
  | 'plano'
  | 'pasillo'
  | 'pendiente'
  | 'escaleras'
  | 'plataforma'
  | 'obstaculos'
  | 'circular';

export type LocomotionCompareMode =
  | 'v2_unico'
  | 'comparar_v1_v2'
  | 'pareja_velocidades';

export type LocomotionCameraViewId =
  | 'tres_cuartos'
  | 'frontal'
  | 'lateral'
  | 'posterior';

export type LocomotionFacialExpressionId =
  | 'neutral'
  | 'miedo'
  | 'sonrisa'
  | 'concentracion'
  | 'sorpresa';

export type LocomotionArmOverrideId =
  | 'ninguno'
  | 'saludar'
  | 'senalar'
  | 'proteger';

export type LocomotionCharacterId =
  | 'pedro'
  | 'elena-adult-f'
  | 'daniel'
  | 'leo'
  | 'rosa'
  | (string & {});

export type HumanAgeGroup = 'child' | 'adult' | 'elder';

export interface HumanProportions {
  heightMeters: number;
  hipY: number;
  hipHalfWidth: number;
  thighLength: number;
  shinLength: number;
  footHeight: number;
  footLength: number;
  shoulderHalfWidth: number;
  armLength: number;
  ageGroup: HumanAgeGroup;
  /** Deterministic per-character phase offset so multiple humans never move identically */
  seedOffset: number;
}

export interface LocomotionParameters {
  speedScale: number;
  strideLengthScale: number;
  cadenceScale: number;
  armSwingScale: number;
  torsoLeanDeg: number;
  intensity: number;
  gravity: number;
  ikEnabled: boolean;
  displacementMode: DisplacementMode;
}

export interface LocomotionLayerConfig {
  talking: boolean;
  facialExpression: LocomotionFacialExpressionId;
  headLookEnabled: boolean;
  headLookYawDeg: number;
  headLookPitchDeg: number;
  armOverride: LocomotionArmOverrideId;
  secondaryEnabled: boolean;
}

export interface LocomotionLabConfig {
  characterId: LocomotionCharacterId;
  secondaryCharacterId: LocomotionCharacterId;
  category: LocomotionCategoryId;
  motionId: LocomotionMotionId;
  params: LocomotionParameters;
  layers: LocomotionLayerConfig;
  courseId: TestCourseId;
  compareMode: LocomotionCompareMode;
  secondarySpeedScale: number;
  cameraView: LocomotionCameraViewId;
  showJoints: boolean;
  showContacts: boolean;
}

export interface SerializedLocomotionConfig {
  format: typeof LOCOMOTION_CONFIG_FORMAT;
  schemaVersion: typeof LOCOMOTION_SCHEMA_VERSION;
  exportedAt: string;
  config: LocomotionLabConfig;
}

export interface MotionCatalogEntry {
  id: LocomotionMotionId;
  category: LocomotionCategoryId;
  label: string;
  shortLabel: string;
  summary: string;
  recommendedCourse: TestCourseId;
  defaultDurationSec: number;
}

export const LOCOMOTION_CATEGORIES: readonly {
  id: LocomotionCategoryId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'caminata', label: 'Caminata (12)', shortLabel: 'Caminata' },
  { id: 'carrera', label: 'Carrera y trote (6)', shortLabel: 'Carrera' },
  { id: 'giros', label: 'Giros y dirección (8)', shortLabel: 'Giros' },
  { id: 'saltos', label: 'Saltos y aterrizajes (7)', shortLabel: 'Saltos' },
  { id: 'transiciones', label: 'Aceleración (6)', shortLabel: 'Transic.' },
] as const;

export const LOCOMOTION_MOTION_CATALOG: readonly MotionCatalogEntry[] = [
  // ── 12 Walk Variants ───────────────────────────────────────────────────────
  {
    id: 'normal',
    category: 'caminata',
    label: 'Caminata normal',
    shortLabel: 'Normal',
    summary: 'Marcha equilibrada de 7 fases con transferencia natural de peso.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 4.0,
  },
  {
    id: 'lenta',
    category: 'caminata',
    label: 'Caminata lenta',
    shortLabel: 'Lenta',
    summary: 'Paso pausado, apoyo prolongado y balanceo sereno.',
    recommendedCourse: 'plano',
    defaultDurationSec: 5.0,
  },
  {
    id: 'rapida',
    category: 'caminata',
    label: 'Caminata rápida',
    shortLabel: 'Rápida',
    summary: 'Zancada amplia, mayor inclinación y brazada enérgica.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 3.6,
  },
  {
    id: 'relajada',
    category: 'caminata',
    label: 'Caminata relajada',
    shortLabel: 'Relajada',
    summary: 'Hombros sueltos, vaivén suave de cadera y brazos distendidos.',
    recommendedCourse: 'plano',
    defaultDurationSec: 4.4,
  },
  {
    id: 'cansada',
    category: 'caminata',
    label: 'Caminata cansada',
    shortLabel: 'Cansada',
    summary: 'Torso caído, pasos cortos, rodillas fatigadas y brazos pesados.',
    recommendedCourse: 'plano',
    defaultDurationSec: 5.0,
  },
  {
    id: 'nerviosa',
    category: 'caminata',
    label: 'Caminata nerviosa',
    shortLabel: 'Nerviosa',
    summary: 'Cadencia irregular, hombros tensos y micro-giros alerta de cabeza.',
    recommendedCourse: 'plano',
    defaultDurationSec: 4.0,
  },
  {
    id: 'decidida',
    category: 'caminata',
    label: 'Caminata decidida',
    shortLabel: 'Decidida',
    summary: 'Pecho firme, pisada marcada, paso largo y mirada fija.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 3.8,
  },
  {
    id: 'sigilosa',
    category: 'caminata',
    label: 'Caminata sigilosa',
    shortLabel: 'Sigilosa',
    summary: 'Centro de masa bajo, rodillas flexionadas y apoyo silencioso en punta.',
    recommendedCourse: 'obstaculos',
    defaultDurationSec: 4.8,
  },
  {
    id: 'encorvada',
    category: 'caminata',
    label: 'Caminata encorvada',
    shortLabel: 'Encorvada',
    summary: 'Espalda flexionada hacia delante, brazos bajos y centro adelantado.',
    recommendedCourse: 'plano',
    defaultDurationSec: 4.6,
  },
  {
    id: 'cojeando',
    category: 'caminata',
    label: 'Caminata cojeando',
    shortLabel: 'Cojeando',
    summary: 'Asimetría real izquierda/derecha con descarga de peso y compensación.',
    recommendedCourse: 'plano',
    defaultDurationSec: 4.6,
  },
  {
    id: 'infantil',
    category: 'caminata',
    label: 'Caminata infantil',
    shortLabel: 'Infantil',
    summary: 'Pasos ágiles con rebote vivo, cadencia rápida y brazos abiertos.',
    recommendedCourse: 'plano',
    defaultDurationSec: 3.6,
  },
  {
    id: 'adulto_mayor',
    category: 'caminata',
    label: 'Caminata adulto mayor',
    shortLabel: 'Adulto mayor',
    summary: 'Base amplia de estabilidad, zancada prudente y apoyo doble extendido.',
    recommendedCourse: 'plano',
    defaultDurationSec: 5.2,
  },

  // ── 6 Run & Jog Variants ───────────────────────────────────────────────────
  {
    id: 'trote_ligero',
    category: 'carrera',
    label: 'Trote ligero',
    shortLabel: 'Trote',
    summary: 'Ritmo aeróbico con breve fase aérea y amortiguación elástica.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 3.2,
  },
  {
    id: 'carrera_normal',
    category: 'carrera',
    label: 'Carrera normal',
    shortLabel: 'Normal',
    summary: 'Inclinación progresiva, flexión de codos y fase aérea marcada.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 3.0,
  },
  {
    id: 'carrera_rapida',
    category: 'carrera',
    label: 'Carrera rápida',
    shortLabel: 'Rápida',
    summary: 'Mayor elevación de rodilla, empuje trasero y contrarrotación activa.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 2.8,
  },
  {
    id: 'sprint',
    category: 'carrera',
    label: 'Sprint máximo',
    shortLabel: 'Sprint',
    summary: 'Inclinación agresiva, impulso explosivo y brazada cerrada a 95°.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 2.5,
  },
  {
    id: 'carrera_cansada',
    category: 'carrera',
    label: 'Carrera cansada',
    shortLabel: 'Cansada',
    summary: 'Zancada recortada, menor vuelo, torso pesado y oscilación lateral.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 3.4,
  },
  {
    id: 'carrera_asustada',
    category: 'carrera',
    label: 'Carrera asustada',
    shortLabel: 'Asustada',
    summary: 'Cadencia precipitada, brazos rígidos, miradas rápidas hacia atrás.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 3.0,
  },

  // ── 8 Turns & Directional Motions ──────────────────────────────────────────
  {
    id: 'giro_45',
    category: 'giros',
    label: 'Giro de 45°',
    shortLabel: 'Giro 45°',
    summary: 'Paso de pivote con anticipación de cabeza y acompañamiento de pies.',
    recommendedCourse: 'plano',
    defaultDurationSec: 2.6,
  },
  {
    id: 'giro_90',
    category: 'giros',
    label: 'Giro de 90°',
    shortLabel: 'Giro 90°',
    summary: 'Rotación en dos pasos coordinados con transferencia de apoyo.',
    recommendedCourse: 'plano',
    defaultDurationSec: 3.0,
  },
  {
    id: 'giro_180',
    category: 'giros',
    label: 'Giro de 180°',
    shortLabel: 'Giro 180°',
    summary: 'Media vuelta completa con pivote de talón-punta y reequilibrio.',
    recommendedCourse: 'plano',
    defaultDurationSec: 3.4,
  },
  {
    id: 'giro_caminando',
    category: 'giros',
    label: 'Giro progresivo caminando',
    shortLabel: 'Curva cam.',
    summary: 'Trayectoria circular fluida con leve inclinación hacia el interior.',
    recommendedCourse: 'circular',
    defaultDurationSec: 6.0,
  },
  {
    id: 'giro_corriendo',
    category: 'giros',
    label: 'Giro progresivo corriendo',
    shortLabel: 'Curva corr.',
    summary: 'Carrera en curva con peralte corporal y mirada anticipada.',
    recommendedCourse: 'circular',
    defaultDurationSec: 5.0,
  },
  {
    id: 'cambio_lateral',
    category: 'giros',
    label: 'Cambio de dirección lateral',
    shortLabel: 'Corte lat.',
    summary: 'Apoyo de frenado lateral, desplazamiento de cadera y salida cruzada.',
    recommendedCourse: 'plano',
    defaultDurationSec: 3.2,
  },
  {
    id: 'retroceso',
    category: 'giros',
    label: 'Retroceso',
    shortLabel: 'Retroceso',
    summary: 'Caminata hacia atrás con apoyo inicial en punta y control postural.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 4.0,
  },
  {
    id: 'desplazamiento_lateral',
    category: 'giros',
    label: 'Desplazamiento lateral',
    shortLabel: 'Lateral',
    summary: 'Pasos laterales continuos con rodillas activas y cadera estable.',
    recommendedCourse: 'plano',
    defaultDurationSec: 3.6,
  },

  // ── 7 Jumps & Landings ─────────────────────────────────────────────────────
  {
    id: 'salto_vertical',
    category: 'saltos',
    label: 'Salto vertical',
    shortLabel: 'Vertical',
    summary: '7 fases completas: preparación, flexión, impulso, vuelo y amortiguación.',
    recommendedCourse: 'plano',
    defaultDurationSec: 2.6,
  },
  {
    id: 'salto_adelante',
    category: 'saltos',
    label: 'Salto hacia delante',
    shortLabel: 'Adelante',
    summary: 'Impulso parabólico con proyección de brazos y recepción amortiguada.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 2.8,
  },
  {
    id: 'salto_corto',
    category: 'saltos',
    label: 'Salto corto',
    shortLabel: 'Corto',
    summary: 'Brinco ágil de baja altura con recuperación rápida.',
    recommendedCourse: 'obstaculos',
    defaultDurationSec: 2.2,
  },
  {
    id: 'salto_elevado',
    category: 'saltos',
    label: 'Salto desde plataforma',
    shortLabel: 'Plataforma',
    summary: 'Despegue desde 0.62 m con caída controlada por gravedad y flexión profunda.',
    recommendedCourse: 'plataforma',
    defaultDurationSec: 3.0,
  },
  {
    id: 'aterrizaje_suave',
    category: 'saltos',
    label: 'Aterrizaje suave',
    shortLabel: 'Aterr. suave',
    summary: 'Contacto punta-talón progresivo con absorción elástica de rodillas.',
    recommendedCourse: 'plano',
    defaultDurationSec: 2.4,
  },
  {
    id: 'aterrizaje_intenso',
    category: 'saltos',
    label: 'Aterrizaje intenso',
    shortLabel: 'Aterr. fuerte',
    summary: 'Descenso profundo de pelvis, brazos estabilizadores y recuperación firme.',
    recommendedCourse: 'plataforma',
    defaultDurationSec: 2.8,
  },
  {
    id: 'recuperacion_equilibrio',
    category: 'saltos',
    label: 'Recuperación de equilibrio',
    shortLabel: 'Equilibrio',
    summary: 'Paso correctivo tras impacto con contrapeso de brazos y estabilización.',
    recommendedCourse: 'plano',
    defaultDurationSec: 2.8,
  },

  // ── 6 Acceleration / Deceleration Transitions ──────────────────────────────
  {
    id: 'reposo_a_caminata',
    category: 'transiciones',
    label: 'Reposo → Caminata',
    shortLabel: 'Rep→Cam',
    summary: 'Inicio orgánico con inclinación previa y aumento progresivo de zancada.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 4.5,
  },
  {
    id: 'caminata_a_trote',
    category: 'transiciones',
    label: 'Caminata → Trote',
    shortLabel: 'Cam→Trote',
    summary: 'Transición continua hacia fase aérea corta y flexión progresiva de codos.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 4.5,
  },
  {
    id: 'trote_a_carrera',
    category: 'transiciones',
    label: 'Trote → Carrera',
    shortLabel: 'Trote→Corr',
    summary: 'Aumento de impulso trasero, frecuencia y proyección del torso.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 4.5,
  },
  {
    id: 'carrera_a_sprint',
    category: 'transiciones',
    label: 'Carrera → Sprint',
    shortLabel: 'Corr→Sprint',
    summary: 'Aceleración explosiva con ataque frontal y cadencia máxima.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 4.5,
  },
  {
    id: 'carrera_a_reposo',
    category: 'transiciones',
    label: 'Carrera → Reposo',
    shortLabel: 'Corr→Rep',
    summary: 'Frenado gradual con pasos de desaceleración hasta detención estable.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 4.8,
  },
  {
    id: 'reposo_a_carrera_progresiva',
    category: 'transiciones',
    label: 'Reposo → Caminata → Carrera',
    shortLabel: 'Rep→Corr',
    summary: 'Aceleración completa continua sin cortes bruscos.',
    recommendedCourse: 'pasillo',
    defaultDurationSec: 6.0,
  },
] as const;

export const TEST_COURSES: readonly {
  id: TestCourseId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'plano', label: 'Suelo plano', shortLabel: 'Plano' },
  { id: 'pasillo', label: 'Pasillo recto', shortLabel: 'Pasillo' },
  { id: 'pendiente', label: 'Pendiente', shortLabel: 'Pendiente' },
  { id: 'escaleras', label: 'Escaleras', shortLabel: 'Escaleras' },
  { id: 'plataforma', label: 'Plataforma elevada', shortLabel: 'Plataforma' },
  { id: 'obstaculos', label: 'Obstáculos pequeños', shortLabel: 'Obstáculos' },
  { id: 'circular', label: 'Trayectoria circular', shortLabel: 'Circular' },
] as const;

export const LOCOMOTION_CAMERA_VIEWS: readonly {
  id: LocomotionCameraViewId;
  label: string;
}[] = [
  { id: 'tres_cuartos', label: '3/4' },
  { id: 'frontal', label: 'Frontal' },
  { id: 'lateral', label: 'Lateral' },
  { id: 'posterior', label: 'Posterior' },
] as const;

export const DISPLACEMENT_MODES: readonly {
  id: DisplacementMode;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'fijo', label: 'Posición fija', shortLabel: 'Fijo' },
  { id: 'controlador', label: 'Controlador', shortLabel: 'Control.' },
  { id: 'root_motion', label: 'Root Motion', shortLabel: 'Root M.' },
] as const;

export interface LocomotionValidationPreset {
  id: string;
  label: string;
  patch: Omit<Partial<LocomotionLabConfig>, 'params' | 'layers'> & {
    params?: Partial<LocomotionParameters>;
    layers?: Partial<LocomotionLayerConfig>;
  };
}

export const LOCOMOTION_VALIDATION_PRESETS: readonly LocomotionValidationPreset[] = [
  {
    id: 'pedro_walk',
    label: 'Pedro caminando',
    patch: {
      characterId: 'pedro',
      category: 'caminata',
      motionId: 'normal',
      courseId: 'pasillo',
      compareMode: 'v2_unico',
      params: { displacementMode: 'root_motion', ikEnabled: true, speedScale: 1.0 },
      layers: { talking: false, facialExpression: 'neutral', armOverride: 'ninguno' },
    },
  },
  {
    id: 'elena_run',
    label: 'Elena corriendo',
    patch: {
      characterId: 'elena-adult-f',
      category: 'carrera',
      motionId: 'carrera_normal',
      courseId: 'pasillo',
      compareMode: 'v2_unico',
      params: { displacementMode: 'root_motion', ikEnabled: true, speedScale: 1.0 },
      layers: { talking: false, facialExpression: 'concentracion', armOverride: 'ninguno' },
    },
  },
  {
    id: 'daniel_turn',
    label: 'Daniel girando',
    patch: {
      characterId: 'daniel',
      category: 'giros',
      motionId: 'giro_90',
      courseId: 'plano',
      compareMode: 'v2_unico',
      params: { displacementMode: 'root_motion', ikEnabled: true, speedScale: 1.0 },
      layers: { talking: false, facialExpression: 'neutral', armOverride: 'ninguno' },
    },
  },
  {
    id: 'stairs_climb',
    label: 'Subiendo escaleras',
    patch: {
      category: 'caminata',
      motionId: 'decidida',
      courseId: 'escaleras',
      compareMode: 'v2_unico',
      params: { displacementMode: 'root_motion', ikEnabled: true, speedScale: 0.92 },
      layers: { talking: false, facialExpression: 'concentracion', armOverride: 'ninguno' },
    },
  },
  {
    id: 'jump_land',
    label: 'Salto y aterrizaje',
    patch: {
      characterId: 'pedro',
      category: 'saltos',
      motionId: 'salto_elevado',
      courseId: 'plataforma',
      compareMode: 'v2_unico',
      params: { displacementMode: 'root_motion', ikEnabled: true, gravity: 9.81 },
      layers: { talking: false, facialExpression: 'concentracion', armOverride: 'ninguno' },
    },
  },
  {
    id: 'walk_talk',
    label: 'Caminar hablando',
    patch: {
      characterId: 'pedro',
      category: 'caminata',
      motionId: 'relajada',
      courseId: 'pasillo',
      compareMode: 'v2_unico',
      params: { displacementMode: 'root_motion', ikEnabled: true, speedScale: 0.95 },
      layers: {
        talking: true,
        facialExpression: 'sonrisa',
        headLookEnabled: true,
        headLookYawDeg: 18,
        headLookPitchDeg: -2,
        armOverride: 'ninguno',
        secondaryEnabled: true,
      },
    },
  },
  {
    id: 'pair_speeds',
    label: 'Dos velocidades',
    patch: {
      characterId: 'pedro',
      secondaryCharacterId: 'elena-adult-f',
      category: 'caminata',
      motionId: 'normal',
      courseId: 'pasillo',
      compareMode: 'pareja_velocidades',
      secondarySpeedScale: 1.42,
      params: { displacementMode: 'root_motion', ikEnabled: true, speedScale: 0.88 },
      layers: { talking: false, facialExpression: 'neutral', secondaryEnabled: true },
    },
  },
  {
    id: 'idle_to_run',
    label: 'Reposo → Carrera',
    patch: {
      characterId: 'daniel',
      category: 'transiciones',
      motionId: 'reposo_a_carrera_progresiva',
      courseId: 'pasillo',
      compareMode: 'v2_unico',
      params: { displacementMode: 'root_motion', ikEnabled: true, speedScale: 1.0 },
      layers: { talking: false, facialExpression: 'concentracion', armOverride: 'ninguno' },
    },
  },
  {
    id: 'compare_v1_v2',
    label: 'Comparar v1 vs v2',
    patch: {
      characterId: 'elena-adult-f',
      category: 'caminata',
      motionId: 'normal',
      courseId: 'plano',
      compareMode: 'comparar_v1_v2',
      params: { displacementMode: 'fijo', ikEnabled: true, speedScale: 1.0 },
      layers: { talking: false, facialExpression: 'neutral', secondaryEnabled: true },
    },
  },
] as const;

export function findMotionEntry(motionId: LocomotionMotionId): MotionCatalogEntry {
  return (
    LOCOMOTION_MOTION_CATALOG.find((m) => m.id === motionId) ??
    LOCOMOTION_MOTION_CATALOG[0]
  );
}

export function getMotionsByCategory(
  category: LocomotionCategoryId
): readonly MotionCatalogEntry[] {
  return LOCOMOTION_MOTION_CATALOG.filter((m) => m.category === category);
}

export function createDefaultLocomotionParams(): LocomotionParameters {
  return {
    speedScale: 1.0,
    strideLengthScale: 1.0,
    cadenceScale: 1.0,
    armSwingScale: 1.0,
    torsoLeanDeg: 0,
    intensity: 1.0,
    gravity: 9.81,
    ikEnabled: true,
    displacementMode: 'root_motion',
  };
}

export function createDefaultLocomotionLayers(): LocomotionLayerConfig {
  return {
    talking: false,
    facialExpression: 'neutral',
    headLookEnabled: false,
    headLookYawDeg: 0,
    headLookPitchDeg: 0,
    armOverride: 'ninguno',
    secondaryEnabled: true,
  };
}

export function createDefaultLocomotionLabConfig(): LocomotionLabConfig {
  return {
    characterId: 'pedro',
    secondaryCharacterId: 'elena-adult-f',
    category: 'caminata',
    motionId: 'normal',
    params: createDefaultLocomotionParams(),
    layers: createDefaultLocomotionLayers(),
    courseId: 'pasillo',
    compareMode: 'v2_unico',
    secondarySpeedScale: 1.38,
    cameraView: 'tres_cuartos',
    showJoints: false,
    showContacts: true,
  };
}

/**
 * Deterministic string hash -> phase offset in [0, 2*PI) so every human
 * character breathes and shifts weight on an independent phase.
 */
export function computeCharacterSeedOffset(characterId: string): number {
  let h = 2166136261;
  for (let i = 0; i < characterId.length; i++) {
    h ^= characterId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 6283) / 1000;
}

/**
 * Returns canonical biomechanical proportions for built-in humans and scales
 * cleanly for any custom human character height / age stage.
 */
export function getBuiltInHumanProportions(
  characterId: LocomotionCharacterId,
  overrideHeightMeters?: number,
  overrideAgeGroup?: HumanAgeGroup
): HumanProportions {
  const seedOffset = computeCharacterSeedOffset(characterId);
  if (characterId === 'pedro') {
    return {
      heightMeters: 1.75,
      hipY: 0.875,
      hipHalfWidth: 0.106,
      thighLength: 0.405,
      shinLength: 0.37,
      footHeight: 0.1,
      footLength: 0.255,
      shoulderHalfWidth: 0.188,
      armLength: 0.546,
      ageGroup: 'adult',
      seedOffset,
    };
  }
  if (characterId === 'elena-adult-f') {
    return {
      heightMeters: 1.7,
      hipY: 0.905,
      hipHalfWidth: 0.088,
      thighLength: 0.432,
      shinLength: 0.426,
      footHeight: 0.048,
      footLength: 0.22,
      shoulderHalfWidth: 0.17,
      armLength: 0.56,
      ageGroup: 'adult',
      seedOffset,
    };
  }
  if (characterId === 'daniel') {
    return {
      heightMeters: 1.78,
      hipY: 0.945,
      hipHalfWidth: 0.095,
      thighLength: 0.452,
      shinLength: 0.445,
      footHeight: 0.05,
      footLength: 0.24,
      shoulderHalfWidth: 0.205,
      armLength: 0.585,
      ageGroup: 'adult',
      seedOffset,
    };
  }
  if (characterId === 'leo') {
    return {
      heightMeters: 1.22,
      hipY: 0.625,
      hipHalfWidth: 0.072,
      thighLength: 0.292,
      shinLength: 0.285,
      footHeight: 0.042,
      footLength: 0.175,
      shoulderHalfWidth: 0.145,
      armLength: 0.405,
      ageGroup: 'child',
      seedOffset,
    };
  }
  if (characterId === 'rosa') {
    return {
      heightMeters: 1.62,
      hipY: 0.85,
      hipHalfWidth: 0.092,
      thighLength: 0.405,
      shinLength: 0.398,
      footHeight: 0.046,
      footLength: 0.215,
      shoulderHalfWidth: 0.175,
      armLength: 0.53,
      ageGroup: 'elder',
      seedOffset,
    };
  }

  const h = Math.max(0.95, Math.min(2.25, overrideHeightMeters ?? 1.72));
  const s = h / 1.72;
  const ageGroup: HumanAgeGroup =
    overrideAgeGroup ?? (h < 1.38 ? 'child' : 'adult');
  const hipY = h * (ageGroup === 'child' ? 0.505 : 0.525);
  const footHeight = 0.048 * s;
  const legTotal = Math.max(0.32, hipY - footHeight);
  return {
    heightMeters: h,
    hipY,
    hipHalfWidth: 0.092 * s,
    thighLength: legTotal * 0.51,
    shinLength: legTotal * 0.49,
    footHeight,
    footLength: 0.23 * s,
    shoulderHalfWidth: 0.185 * s,
    armLength: 0.56 * s,
    ageGroup,
    seedOffset,
  };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeLocomotionLabConfig(
  raw: Partial<LocomotionLabConfig> | null | undefined
): LocomotionLabConfig {
  const base = createDefaultLocomotionLabConfig();
  if (!raw || typeof raw !== 'object') return base;

  const validMotion =
    LOCOMOTION_MOTION_CATALOG.find((m) => m.id === raw.motionId) ??
    LOCOMOTION_MOTION_CATALOG[0];

  const validCourse =
    TEST_COURSES.find((c) => c.id === raw.courseId)?.id ?? base.courseId;

  const validCamera =
    LOCOMOTION_CAMERA_VIEWS.find((c) => c.id === raw.cameraView)?.id ??
    base.cameraView;

  const validDisp =
    DISPLACEMENT_MODES.find((d) => d.id === raw.params?.displacementMode)?.id ??
    base.params.displacementMode;

  const validCompare: LocomotionCompareMode =
    raw.compareMode === 'comparar_v1_v2' ||
    raw.compareMode === 'pareja_velocidades' ||
    raw.compareMode === 'v2_unico'
      ? raw.compareMode
      : base.compareMode;

  const rawExpr = raw.layers?.facialExpression;
  const validExpr: LocomotionFacialExpressionId =
    rawExpr === 'miedo' ||
    rawExpr === 'sonrisa' ||
    rawExpr === 'concentracion' ||
    rawExpr === 'sorpresa' ||
    rawExpr === 'neutral'
      ? rawExpr
      : base.layers.facialExpression;

  const rawArm = raw.layers?.armOverride;
  const validArm: LocomotionArmOverrideId =
    rawArm === 'saludar' ||
    rawArm === 'senalar' ||
    rawArm === 'proteger' ||
    rawArm === 'ninguno'
      ? rawArm
      : base.layers.armOverride;

  return {
    characterId:
      typeof raw.characterId === 'string' && raw.characterId.trim()
        ? raw.characterId.trim()
        : base.characterId,
    secondaryCharacterId:
      typeof raw.secondaryCharacterId === 'string' &&
      raw.secondaryCharacterId.trim()
        ? raw.secondaryCharacterId.trim()
        : base.secondaryCharacterId,
    category: validMotion.category,
    motionId: validMotion.id,
    params: {
      speedScale: clampNum(raw.params?.speedScale, 0.3, 2.0, base.params.speedScale),
      strideLengthScale: clampNum(
        raw.params?.strideLengthScale,
        0.5,
        1.5,
        base.params.strideLengthScale
      ),
      cadenceScale: clampNum(
        raw.params?.cadenceScale,
        0.5,
        1.6,
        base.params.cadenceScale
      ),
      armSwingScale: clampNum(
        raw.params?.armSwingScale,
        0.0,
        1.8,
        base.params.armSwingScale
      ),
      torsoLeanDeg: clampNum(
        raw.params?.torsoLeanDeg,
        -15,
        30,
        base.params.torsoLeanDeg
      ),
      intensity: clampNum(raw.params?.intensity, 0.2, 1.5, base.params.intensity),
      gravity: clampNum(raw.params?.gravity, 4.0, 18.0, base.params.gravity),
      ikEnabled:
        typeof raw.params?.ikEnabled === 'boolean'
          ? raw.params.ikEnabled
          : base.params.ikEnabled,
      displacementMode: validDisp,
    },
    layers: {
      talking:
        typeof raw.layers?.talking === 'boolean'
          ? raw.layers.talking
          : base.layers.talking,
      facialExpression: validExpr,
      headLookEnabled:
        typeof raw.layers?.headLookEnabled === 'boolean'
          ? raw.layers.headLookEnabled
          : base.layers.headLookEnabled,
      headLookYawDeg: clampNum(
        raw.layers?.headLookYawDeg,
        -55,
        55,
        base.layers.headLookYawDeg
      ),
      headLookPitchDeg: clampNum(
        raw.layers?.headLookPitchDeg,
        -30,
        30,
        base.layers.headLookPitchDeg
      ),
      armOverride: validArm,
      secondaryEnabled:
        typeof raw.layers?.secondaryEnabled === 'boolean'
          ? raw.layers.secondaryEnabled
          : base.layers.secondaryEnabled,
    },
    courseId: validCourse,
    compareMode: validCompare,
    secondarySpeedScale: clampNum(
      raw.secondarySpeedScale,
      0.4,
      2.0,
      base.secondarySpeedScale
    ),
    cameraView: validCamera,
    showJoints:
      typeof raw.showJoints === 'boolean' ? raw.showJoints : base.showJoints,
    showContacts:
      typeof raw.showContacts === 'boolean'
        ? raw.showContacts
        : base.showContacts,
  };
}

export function serializeLocomotionConfig(config: LocomotionLabConfig): string {
  const payload: SerializedLocomotionConfig = {
    format: LOCOMOTION_CONFIG_FORMAT,
    schemaVersion: LOCOMOTION_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    config: normalizeLocomotionLabConfig(config),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseLocomotionConfigJson(
  jsonText: string
): { ok: true; config: LocomotionLabConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<SerializedLocomotionConfig> &
      Partial<LocomotionLabConfig>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'El archivo JSON no contiene un objeto válido.' };
    }
    if (
      parsed.format !== undefined &&
      parsed.format !== LOCOMOTION_CONFIG_FORMAT
    ) {
      return {
        ok: false,
        error: `Formato no compatible: "${String(parsed.format)}".`,
      };
    }
    if (
      parsed.schemaVersion !== undefined &&
      parsed.schemaVersion > LOCOMOTION_SCHEMA_VERSION
    ) {
      return {
        ok: false,
        error: `Versión de esquema no soportada (${String(parsed.schemaVersion)}).`,
      };
    }
    const candidate =
      parsed.config && typeof parsed.config === 'object'
        ? parsed.config
        : (parsed as Partial<LocomotionLabConfig>);
    return { ok: true, config: normalizeLocomotionLabConfig(candidate) };
  } catch {
    return { ok: false, error: 'No se pudo leer el archivo JSON de locomoción.' };
  }
}
