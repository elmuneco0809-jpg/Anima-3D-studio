import type { AnimaActionId } from '../../assets/characters';
import type { FacialExpressionId } from '../character/pedroFaceRig';
import type { PedroPoseId } from '../character/pedroPose';
import {
  createDefaultShotOverlay,
  type VideoOverlayStyle,
  type VideoShotOverlay,
} from './videoCompositor';

export { createDefaultShotOverlay };
export type { VideoOverlayStyle, VideoShotOverlay };

export const VIDEO_PROJECT_FORMAT = 'anima-video-project' as const;
export const VIDEO_PROJECT_SCHEMA_VERSION = 2 as const;
export const VIDEO_PROJECT_STORAGE_KEY = 'pedro_visor_video_project_v2';
const LEGACY_VIDEO_PROJECT_STORAGE_KEY = 'pedro_visor_video_project_v1';

export type VideoStageId =
  | 'pedro'
  | 'personajes'
  | 'creador'
  | 'casa'
  | 'ultimo_tren'
  | 'constantinopla'
  | 'foro_romano'
  | 'campamento_legiones'
  | 'construccion_historica'
  | 'bano_moderno'
  | 'puerto_comercial'
  | 'mapa_mediterraneo'
  | 'tesoro_jabon'
  | 'consejo_imperial'
  | 'animales'
  | 'vuelo'
  | 'criaturas'
  | 'anatomia_humana'
  | 'anatomia_veterinaria'
  | 'anatomia_comparada'
  | 'objetos';

export type VideoStageGroupId =
  | 'personajes'
  | 'escenarios'
  | 'civilizaciones'
  | 'fauna'
  | 'anatomia'
  | 'extras';
export type VideoAspectRatioId = '16:9' | '9:16';
export type VideoResolutionId = '720p' | '1080p';
export type VideoEasingId = 'suave' | 'lineal';
export type VideoTransitionId = 'corte' | 'fundido';
export type VideoMotionPresetId =
  | 'estatica'
  | 'acercamiento'
  | 'alejamiento'
  | 'paneo_der'
  | 'orbita'
  | 'rostro_pedro';

export type VideoTemplateId =
  | 'corto_tren_15s'
  | 'imperio_romano_jabon'
  | 'documental_completo'
  | 'anatomia_veterinaria'
  | 'fauna_vuelo'
  | 'archivo_insolito_terror'
  | 'personajes_escenarios';

export type VideoAnimalSubMode =
  | 'actual'
  | 'mammals'
  | 'birds'
  | 'herps'
  | 'aquatic'
  | 'arthropods';

export type VideoComparativePresetId =
  | 'actual'
  | 'humano_gato'
  | 'perro_gallina_resp'
  | 'vaca_caballo_dig'
  | 'humano_caballo_ext';

export interface VideoShotStageContext {
  anatomyDemoId?: string;
  vetDemoId?: string;
  comparativePresetId?: VideoComparativePresetId;
  comparativeScaleMode?: 'real_relativa' | 'normalizada';
  animalMode?: VideoAnimalSubMode;
  creatureSpecies?: string;
  creatureStage?: string;
  creatureAnim?: string;
  propId?: string;
  historicalAction?: string;
  historicalArchetype?: string;
  constantinopleSectors?: string[];
  constructionProgress?: number;
  constructionProgressStart?: number;
  constructionProgressEnd?: number;
  timelapseCycle?: boolean;
  chestOpenProgressStart?: number;
  chestOpenProgressEnd?: number;
  soapSpotlightMode?: boolean;
  councilMode?: 'estudio' | 'diplomacia';
  bathroomFaucetOn?: boolean;
  bathroomMirrorMode?: 'optimizado' | 'tiempo_real';
  bathroomDirtyFace?: boolean;
  disableComicSparkle?: boolean;
  bathroomWaterSplash?: boolean;
  bathroomSoapFoam?: number;
  crowdPreset?: string;
  crowdCount?: number;
  shipProgressStart?: number;
  shipProgressEnd?: number;
  lightingMood?: 'golden_epic' | 'warm_dawn' | 'dramatic_spotlight' | 'bathroom_natural' | 'diplomatic_tense';
  /** Optional smooth horizontal orbital sweep in degrees around camera target during the shot */
  cameraOrbitDeg?: number;
}

export interface VideoCameraKeyframe {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface VideoShot {
  id: string;
  label: string;
  stage: VideoStageId;
  stageContext?: VideoShotStageContext;
  overlay: VideoShotOverlay;
  durationSec: number;
  startCamera: VideoCameraKeyframe;
  endCamera: VideoCameraKeyframe;
  easing: VideoEasingId;
  transition: VideoTransitionId;
  pedroPose: PedroPoseId;
  pedroExpression: FacialExpressionId;
  companionAction: AnimaActionId;
}

export interface VideoAudioSettings {
  includeAudio: boolean;
  syncLipSync: boolean;
  audioOffsetSec: number;
  volume: number;
}

export interface VideoProject {
  format: typeof VIDEO_PROJECT_FORMAT;
  schemaVersion: typeof VIDEO_PROJECT_SCHEMA_VERSION;
  /** Default/fallback stage (tracks active shot stage for compatibility) */
  stage: VideoStageId;
  aspectRatio: VideoAspectRatioId;
  resolution: VideoResolutionId;
  showSafeGrid: boolean;
  shots: VideoShot[];
  audio: VideoAudioSettings;
}

export interface EvaluatedTimelineFrame {
  timeSec: number;
  totalDurationSec: number;
  shotIndex: number;
  shot: VideoShot;
  stage: VideoStageId;
  stageContext: VideoShotStageContext | undefined;
  overlay: VideoShotOverlay;
  shotLocalTimeSec: number;
  shotProgress: number;
  camera: VideoCameraKeyframe;
  fadeToBlackAlpha: number;
  pedroPose: PedroPoseId;
  pedroExpression: FacialExpressionId;
  companionAction: AnimaActionId;
  audioTimeSec: number | null;
}

export interface SafeFrameRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface VideoStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface VideoStageMeta {
  id: VideoStageId;
  label: string;
  shortLabel: string;
  group: VideoStageGroupId;
  defaultStartCamera: VideoCameraKeyframe;
  defaultEndCamera: VideoCameraKeyframe;
}

export const VIDEO_STAGE_GROUPS: readonly { id: VideoStageGroupId; label: string }[] = [
  { id: 'personajes', label: 'Personajes' },
  { id: 'escenarios', label: 'Escenarios' },
  { id: 'civilizaciones', label: 'Civilizaciones e Historia' },
  { id: 'fauna', label: 'Fauna, vuelo y criaturas' },
  { id: 'anatomia', label: 'Anatomía 3D' },
  { id: 'extras', label: 'Objetos y utilería' },
];

export const VIDEO_STAGES: readonly VideoStageMeta[] = [
  {
    id: 'pedro',
    label: 'Estudio Pedro',
    shortLabel: 'Pedro',
    group: 'personajes',
    defaultStartCamera: { position: [0.45, 1.18, 2.95], target: [0, 1.0, 0], fov: 38 },
    defaultEndCamera: { position: [0.16, 1.46, 1.65], target: [0, 1.45, 0], fov: 35 },
  },
  {
    id: 'personajes',
    label: 'Elenco ANIMA',
    shortLabel: 'Elenco',
    group: 'personajes',
    defaultStartCamera: { position: [0.45, 1.08, 3.3], target: [0, 0.94, 0], fov: 38 },
    defaultEndCamera: { position: [-0.45, 1.12, 2.85], target: [0, 0.96, 0], fov: 37 },
  },
  {
    id: 'creador',
    label: 'Personaje Personalizado',
    shortLabel: 'Creador',
    group: 'personajes',
    defaultStartCamera: { position: [0.55, 1.08, 3.2], target: [0, 0.92, 0], fov: 38 },
    defaultEndCamera: { position: [-0.45, 1.14, 2.75], target: [0, 0.96, 0], fov: 36 },
  },
  {
    id: 'casa',
    label: 'Casa y patio',
    shortLabel: 'Casa',
    group: 'escenarios',
    defaultStartCamera: { position: [9.2, 6.2, 10.6], target: [0.2, 1.0, 0.2], fov: 44 },
    defaultEndCamera: { position: [6.4, 4.4, 8.8], target: [0.0, 1.1, 0.4], fov: 42 },
  },
  {
    id: 'ultimo_tren',
    label: 'El Último Tren',
    shortLabel: 'Tren',
    group: 'escenarios',
    defaultStartCamera: { position: [12.5, 4.2, 11.2], target: [0.0, 1.8, -1.5], fov: 46 },
    defaultEndCamera: { position: [8.4, 3.1, 7.6], target: [0.0, 1.9, -0.8], fov: 42 },
  },
  {
    id: 'constantinopla',
    label: 'Constantinopla Imperial',
    shortLabel: 'Constantinopla',
    group: 'civilizaciones',
    defaultStartCamera: { position: [15.0, 8.5, 17.5], target: [0.0, 1.8, 0.0], fov: 45 },
    defaultEndCamera: { position: [6.2, 5.2, 10.5], target: [-0.8, 2.8, -4.5], fov: 43 },
  },
  {
    id: 'foro_romano',
    label: 'Foro Romano Clásico',
    shortLabel: 'Foro Romano',
    group: 'civilizaciones',
    defaultStartCamera: { position: [12.4, 7.0, 14.8], target: [0.0, 2.0, -0.5], fov: 44 },
    defaultEndCamera: { position: [3.6, 2.7, 6.6], target: [-0.4, 1.7, 0.2], fov: 40 },
  },
  {
    id: 'campamento_legiones',
    label: 'Campamento de Legiones',
    shortLabel: 'Legiones',
    group: 'civilizaciones',
    defaultStartCamera: { position: [13.8, 7.8, 15.6], target: [0.0, 1.4, 0.0], fov: 44 },
    defaultEndCamera: { position: [1.2, 3.8, 9.6], target: [0.0, 1.1, 0.4], fov: 42 },
  },
  {
    id: 'construccion_historica',
    label: 'Construcción Progresiva',
    shortLabel: 'Construcción',
    group: 'civilizaciones',
    defaultStartCamera: { position: [12.2, 7.8, 13.4], target: [0.0, 2.0, 0.0], fov: 44 },
    defaultEndCamera: { position: [6.5, 4.5, 7.8], target: [1.6, 2.5, 0.8], fov: 42 },
  },
  {
    id: 'bano_moderno',
    label: 'Baño Moderno (Lavabo y Jabón)',
    shortLabel: 'Baño',
    group: 'civilizaciones',
    defaultStartCamera: { position: [1.75, 1.62, 1.95], target: [0.0, 1.05, -0.15], fov: 44 },
    defaultEndCamera: { position: [0.46, 1.54, 1.16], target: [0.0, 1.38, -0.45], fov: 38 },
  },
  {
    id: 'puerto_comercial',
    label: 'Puerto Comercial del Bósforo',
    shortLabel: 'Puerto',
    group: 'civilizaciones',
    defaultStartCamera: { position: [14.2, 5.4, 13.8], target: [7.8, 1.2, 2.4], fov: 44 },
    defaultEndCamera: { position: [10.4, 3.8, 9.8], target: [7.2, 1.0, 1.8], fov: 41 },
  },
  {
    id: 'mapa_mediterraneo',
    label: 'Mapa 3D del Mediterráneo',
    shortLabel: 'Mapa 3D',
    group: 'civilizaciones',
    defaultStartCamera: { position: [-1.2, 4.1, 3.9], target: [0.2, 1.1, 0.0], fov: 44 },
    defaultEndCamera: { position: [1.3, 3.3, 3.1], target: [0.5, 1.1, -0.2], fov: 40 },
  },
  {
    id: 'tesoro_jabon',
    label: 'Cofre Imperial y Barra de Jabón',
    shortLabel: 'Cofre Jabón',
    group: 'civilizaciones',
    defaultStartCamera: { position: [0.1, 1.9, 2.55], target: [0.0, 1.1, 0.0], fov: 42 },
    defaultEndCamera: { position: [0.0, 1.48, 0.95], target: [0.0, 1.1, 0.0], fov: 34 },
  },
  {
    id: 'consejo_imperial',
    label: 'Consejo Imperial y Diplomacia',
    shortLabel: 'Consejo',
    group: 'civilizaciones',
    defaultStartCamera: { position: [0.0, 2.1, 3.45], target: [0.0, 1.18, -0.1], fov: 42 },
    defaultEndCamera: { position: [0.35, 1.62, 2.25], target: [0.0, 1.18, -0.05], fov: 38 },
  },
  {
    id: 'animales',
    label: 'Fauna 3D (Mamíferos, Aves, Reptiles, Marinos, Artrópodos)',
    shortLabel: 'Fauna',
    group: 'fauna',
    defaultStartCamera: { position: [1.65, 0.95, 1.95], target: [0, 0.45, 0], fov: 36 },
    defaultEndCamera: { position: [0.95, 0.85, 2.15], target: [0, 0.48, 0], fov: 35 },
  },
  {
    id: 'vuelo',
    label: 'Motor de Vuelo Aviar',
    shortLabel: 'Vuelo',
    group: 'fauna',
    defaultStartCamera: { position: [6.4, 4.1, 7.8], target: [0, 2.2, 0], fov: 44 },
    defaultEndCamera: { position: [-3.8, 3.5, 6.8], target: [0, 2.3, 0], fov: 42 },
  },
  {
    id: 'criaturas',
    label: 'Criaturas y Monstruos (Archivo Insólito)',
    shortLabel: 'Criatura',
    group: 'fauna',
    defaultStartCamera: { position: [1.9, 1.35, 3.8], target: [0, 1.05, 0], fov: 38 },
    defaultEndCamera: { position: [0.55, 1.48, 2.45], target: [0, 1.25, 0], fov: 35 },
  },
  {
    id: 'anatomia_humana',
    label: 'Anatomía Humana 3D',
    shortLabel: 'Humana',
    group: 'anatomia',
    defaultStartCamera: { position: [0.55, 1.02, 2.95], target: [0, 0.96, 0], fov: 34 },
    defaultEndCamera: { position: [-0.35, 1.16, 2.35], target: [0, 1.08, 0], fov: 34 },
  },
  {
    id: 'anatomia_veterinaria',
    label: 'Anatomía Veterinaria 3D',
    shortLabel: 'Veterinaria',
    group: 'anatomia',
    defaultStartCamera: { position: [1.95, 0.92, 1.85], target: [0, 0.48, 0], fov: 34 },
    defaultEndCamera: { position: [1.45, 0.82, 2.1], target: [0, 0.48, 0], fov: 34 },
  },
  {
    id: 'anatomia_comparada',
    label: 'Anatomía Comparada (Lado a lado)',
    shortLabel: 'Comparada',
    group: 'anatomia',
    defaultStartCamera: { position: [0.0, 1.05, 4.45], target: [0, 0.82, 0], fov: 34 },
    defaultEndCamera: { position: [0.32, 1.02, 3.95], target: [0, 0.82, 0], fov: 34 },
  },
  {
    id: 'objetos',
    label: 'Objetos y Utilería 3D',
    shortLabel: 'Objetos',
    group: 'extras',
    defaultStartCamera: { position: [2.2, 1.4, 2.6], target: [0, 0.55, 0], fov: 38 },
    defaultEndCamera: { position: [-1.4, 1.3, 2.4], target: [0, 0.55, 0], fov: 36 },
  },
];

export interface VideoTemplateSpec {
  id: VideoTemplateId;
  label: string;
  shortLabel: string;
  description: string;
  defaultAspectRatio?: VideoAspectRatioId;
  recommendedSoundtrackId?: 'archivo_insolito_15s';
  featured?: boolean;
}

export const VIDEO_TEMPLATES: readonly VideoTemplateSpec[] = [
  {
    id: 'imperio_romano_jabon',
    label: 'El Imperio Romano y la Barra de Jabón (9:16)',
    shortLabel: 'Roma & Jabón (9:16)',
    description:
      'Comedia absurda 9:16: ¿para qué reconstruir Roma, sus legiones y Constantinopla si solo querías lavarte la cara?',
    defaultAspectRatio: '9:16',
    featured: true,
  },
  {
    id: 'corto_tren_15s',
    label: 'Corto 15s · El Último Tren (9:16)',
    shortLabel: 'Corto 15s (9:16)',
    description:
      'Corto vertical de 15.0 s: misterio en El Último Tren, apariciones en la niebla y banda sonora procedural sincronizada.',
    defaultAspectRatio: '9:16',
    recommendedSoundtrackId: 'archivo_insolito_15s',
    featured: true,
  },
  {
    id: 'documental_completo',
    label: 'Documental Completo',
    shortLabel: 'Documental',
    description: 'Montaje mixto: Pedro presentador, anatomía humana, veterinaria comparada y escenario.',
    defaultAspectRatio: '16:9',
  },
  {
    id: 'anatomia_veterinaria',
    label: 'Anatomía y Veterinaria',
    shortLabel: 'Anatomía',
    description: 'Recorrido educativo por anatomía humana, perro, vaca, gallina y comparada con etiquetas.',
    defaultAspectRatio: '16:9',
  },
  {
    id: 'fauna_vuelo',
    label: 'Fauna y Vuelo',
    shortLabel: 'Fauna y vuelo',
    description: 'Fauna terrestre, vuelo procedural aviar, vida acuática y respiración de aves.',
    defaultAspectRatio: '16:9',
  },
  {
    id: 'archivo_insolito_terror',
    label: 'Archivo Insólito — Terror',
    shortLabel: 'Terror',
    description: 'El Último Tren, criatura en estación abandonada, transformación y reacción de Pedro.',
    defaultAspectRatio: '16:9',
  },
  {
    id: 'personajes_escenarios',
    label: 'Personajes y Escenarios',
    shortLabel: 'Personajes',
    description: 'Estudio Pedro, Elenco ANIMA, Creador personalizado, Casa y patio y Objetos.',
    defaultAspectRatio: '16:9',
  },
];

export const VIDEO_ANIMAL_SUBMODES: readonly { id: VideoAnimalSubMode; label: string }[] = [
  { id: 'actual', label: 'Usar fauna activa del visor' },
  { id: 'mammals', label: 'Mamíferos 3D' },
  { id: 'birds', label: 'Aves 3D' },
  { id: 'herps', label: 'Reptiles y Anfibios' },
  { id: 'aquatic', label: 'Vida Acuática' },
  { id: 'arthropods', label: 'Artrópodos e Insectos' },
];

export const VIDEO_COMPARATIVE_PRESETS: readonly { id: VideoComparativePresetId; label: string }[] = [
  { id: 'actual', label: 'Usar comparación activa' },
  { id: 'humano_gato', label: 'Humano vs Gato (Esqueletos)' },
  { id: 'perro_gallina_resp', label: 'Perro vs Gallina (Respiratorio)' },
  { id: 'vaca_caballo_dig', label: 'Vaca vs Caballo (Digestivo)' },
  { id: 'humano_caballo_ext', label: 'Humano vs Caballo (Extremidades)' },
];

export const VIDEO_MOTION_PRESETS: readonly { id: VideoMotionPresetId; label: string }[] = [
  { id: 'estatica', label: 'Estática' },
  { id: 'acercamiento', label: 'Acercamiento' },
  { id: 'alejamiento', label: 'Alejamiento' },
  { id: 'paneo_der', label: 'Paneo suave' },
  { id: 'orbita', label: 'Órbita 40°' },
  { id: 'rostro_pedro', label: 'Rostro Pedro' },
];

export const VIDEO_COMPANION_ACTIONS: readonly { id: AnimaActionId; label: string }[] = [
  { id: 'idle', label: 'Reposo' },
  { id: 'walk', label: 'Caminar' },
  { id: 'wave', label: 'Saludar' },
  { id: 'point', label: 'Señalar' },
  { id: 'look', label: 'Observar' },
  { id: 'sit', label: 'Sentarse' },
  { id: 'stand', label: 'De pie' },
  { id: 'pocket-check', label: 'Revisar' },
];

const FADE_HALF_WINDOW_SEC = 0.35;

export function getVideoStageMeta(stage: VideoStageId): VideoStageMeta {
  return VIDEO_STAGES.find((s) => s.id === stage) ?? VIDEO_STAGES[0];
}

export function isAnatomyVideoStage(stage: VideoStageId): boolean {
  return (
    stage === 'anatomia_humana' ||
    stage === 'anatomia_veterinaria' ||
    stage === 'anatomia_comparada'
  );
}

export function getVideoAspectValue(aspectRatio: VideoAspectRatioId): number {
  return aspectRatio === '9:16' ? 9 / 16 : 16 / 9;
}

export function getVideoOutputDimensions(
  aspectRatio: VideoAspectRatioId,
  resolution: VideoResolutionId
): { width: number; height: number } {
  if (aspectRatio === '9:16') {
    return resolution === '1080p'
      ? { width: 1080, height: 1920 }
      : { width: 720, height: 1280 };
  }
  return resolution === '1080p'
    ? { width: 1920, height: 1080 }
    : { width: 1280, height: 720 };
}

export function computeSafeFrameRect(
  viewportWidth: number,
  viewportHeight: number,
  aspectRatio: VideoAspectRatioId
): SafeFrameRect {
  const safeW = Math.max(1, viewportWidth);
  const safeH = Math.max(1, viewportHeight);
  const targetAspect = getVideoAspectValue(aspectRatio);
  const currentAspect = safeW / safeH;

  if (currentAspect > targetAspect) {
    const height = safeH;
    const width = Math.round(height * targetAspect);
    return {
      x: Math.round((safeW - width) / 2),
      y: 0,
      width,
      height,
    };
  }
  const width = safeW;
  const height = Math.round(width / targetAspect);
  return {
    x: 0,
    y: Math.round((safeH - height) / 2),
    width,
    height,
  };
}

export function clampShotDuration(sec: number): number {
  if (!Number.isFinite(sec)) return 3.5;
  return Math.round(Math.max(1, Math.min(12, sec)) * 10) / 10;
}

export function getTotalTimelineDuration(shots: readonly VideoShot[]): number {
  return shots.reduce((sum, s) => sum + Math.max(0.5, s.durationSec), 0);
}

export function getShotTimeRange(
  shots: readonly VideoShot[],
  index: number
): { startSec: number; endSec: number } {
  let start = 0;
  for (let i = 0; i < shots.length; i++) {
    const dur = Math.max(0.5, shots[i].durationSec);
    if (i === index) {
      return { startSec: start, endSec: start + dur };
    }
    start += dur;
  }
  return { startSec: start, endSec: start };
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function interpolateCameraKeyframe(
  start: VideoCameraKeyframe,
  end: VideoCameraKeyframe,
  t: number,
  easing: VideoEasingId
): VideoCameraKeyframe {
  const k = easing === 'suave' ? easeInOutCubic(t) : Math.max(0, Math.min(1, t));
  return {
    position: [
      lerp(start.position[0], end.position[0], k),
      lerp(start.position[1], end.position[1], k),
      lerp(start.position[2], end.position[2], k),
    ],
    target: [
      lerp(start.target[0], end.target[0], k),
      lerp(start.target[1], end.target[1], k),
      lerp(start.target[2], end.target[2], k),
    ],
    fov: lerp(start.fov, end.fov, k),
  };
}

export function evaluateTimelineAtTime(
  project: VideoProject,
  rawTimeSec: number
): EvaluatedTimelineFrame {
  const shots = project.shots.length > 0 ? project.shots : createStarterSequence(project.stage);
  const totalDurationSec = getTotalTimelineDuration(shots);
  const timeSec = Math.max(
    0,
    Math.min(totalDurationSec, Number.isFinite(rawTimeSec) ? rawTimeSec : 0)
  );

  let cursor = 0;
  let shotIndex = shots.length - 1;
  let shotLocalTimeSec = Math.max(0.5, shots[shotIndex].durationSec);

  for (let i = 0; i < shots.length; i++) {
    const dur = Math.max(0.5, shots[i].durationSec);
    if (timeSec < cursor + dur || i === shots.length - 1) {
      shotIndex = i;
      shotLocalTimeSec = Math.max(0, Math.min(dur, timeSec - cursor));
      break;
    }
    cursor += dur;
  }

  const shot = shots[shotIndex];
  const dur = Math.max(0.5, shot.durationSec);
  const shotProgress = dur > 0 ? Math.max(0, Math.min(1, shotLocalTimeSec / dur)) : 0;
  const camera = interpolateCameraKeyframe(
    shot.startCamera,
    shot.endCamera,
    shotProgress,
    shot.easing
  );

  const orbitDeg = shot.stageContext?.cameraOrbitDeg;
  if (typeof orbitDeg === 'number' && Number.isFinite(orbitDeg) && Math.abs(orbitDeg) > 0.01) {
    const k = shot.easing === 'suave' ? easeInOutCubic(shotProgress) : Math.max(0, Math.min(1, shotProgress));
    const rad = ((orbitDeg * Math.PI) / 180) * k;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = camera.position[0] - camera.target[0];
    const dz = camera.position[2] - camera.target[2];
    camera.position = [
      camera.target[0] + dx * cos - dz * sin,
      camera.position[1],
      camera.target[2] + dx * sin + dz * cos,
    ];
  }

  let fadeToBlackAlpha = 0;
  const halfFade = Math.min(FADE_HALF_WINDOW_SEC, dur * 0.35);
  if (shot.transition === 'fundido' && shotIndex < shots.length - 1) {
    const remaining = dur - shotLocalTimeSec;
    if (remaining < halfFade) {
      fadeToBlackAlpha = Math.max(
        fadeToBlackAlpha,
        1 - remaining / Math.max(0.001, halfFade)
      );
    }
  }
  if (shotIndex > 0 && shots[shotIndex - 1].transition === 'fundido') {
    if (shotLocalTimeSec < halfFade) {
      fadeToBlackAlpha = Math.max(
        fadeToBlackAlpha,
        1 - shotLocalTimeSec / Math.max(0.001, halfFade)
      );
    }
  }

  const offset = Math.max(0, project.audio.audioOffsetSec);
  const audioTimeSec = timeSec >= offset ? timeSec - offset : null;
  const stage = shot.stage || project.stage;

  return {
    timeSec,
    totalDurationSec,
    shotIndex,
    shot,
    stage,
    stageContext: shot.stageContext,
    overlay: shot.overlay ?? createDefaultShotOverlay(),
    shotLocalTimeSec,
    shotProgress,
    camera,
    fadeToBlackAlpha: Math.max(0, Math.min(1, fadeToBlackAlpha)),
    pedroPose: shot.pedroPose,
    pedroExpression: shot.pedroExpression,
    companionAction: shot.companionAction,
    audioTimeSec,
  };
}

export function applyCameraMotionPreset(
  start: VideoCameraKeyframe,
  preset: VideoMotionPresetId,
  pedroHeadPos?: [number, number, number]
): VideoCameraKeyframe {
  const [px, py, pz] = start.position;
  const [tx, ty, tz] = start.target;
  const dx = px - tx;
  const dy = py - ty;
  const dz = pz - tz;

  if (preset === 'estatica') {
    return {
      position: [px, py, pz],
      target: [tx, ty, tz],
      fov: start.fov,
    };
  }

  if (preset === 'acercamiento') {
    return {
      position: [tx + dx * 0.72, ty + dy * 0.78, tz + dz * 0.72],
      target: [tx, ty, tz],
      fov: Math.max(28, start.fov - 3),
    };
  }

  if (preset === 'alejamiento') {
    return {
      position: [tx + dx * 1.32, ty + dy * 1.18, tz + dz * 1.32],
      target: [tx, ty, tz],
      fov: Math.min(62, start.fov + 3),
    };
  }

  if (preset === 'paneo_der') {
    const horizLen = Math.hypot(dx, dz) || 1;
    const rightX = -dz / horizLen;
    const rightZ = dx / horizLen;
    const panDist = Math.max(0.65, Math.min(2.4, horizLen * 0.25));
    return {
      position: [px + rightX * panDist, py, pz + rightZ * panDist],
      target: [tx + rightX * panDist * 0.55, ty, tz + rightZ * panDist * 0.55],
      fov: start.fov,
    };
  }

  if (preset === 'orbita') {
    const angle = (40 * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    return {
      position: [tx + rx, py, tz + rz],
      target: [tx, ty, tz],
      fov: start.fov,
    };
  }

  // 'rostro_pedro'
  const head = pedroHeadPos ?? [0, 1.54, 0];
  const dist = Math.hypot(dx, dz);
  const dirX = dist > 0.001 ? dx / dist : 0.2;
  const dirZ = dist > 0.001 ? dz / dist : 0.98;
  return {
    position: [head[0] + dirX * 1.15, head[1] + 0.04, head[2] + dirZ * 1.15],
    target: [head[0], head[1] - 0.03, head[2]],
    fov: 36,
  };
}

let shotCounter = 1;

export function createShotId(): string {
  shotCounter += 1;
  return `shot-${Date.now().toString(36)}-${shotCounter.toString(36)}`;
}

export function cloneCameraKeyframe(cam: VideoCameraKeyframe): VideoCameraKeyframe {
  return {
    position: [cam.position[0], cam.position[1], cam.position[2]],
    target: [cam.target[0], cam.target[1], cam.target[2]],
    fov: cam.fov,
  };
}

export function createDefaultCamerasForStage(
  stage: VideoStageId,
  pedroHeadPos?: [number, number, number]
): { startCamera: VideoCameraKeyframe; endCamera: VideoCameraKeyframe } {
  const meta = getVideoStageMeta(stage);
  if (stage === 'pedro' && pedroHeadPos) {
    return {
      startCamera: cloneCameraKeyframe(meta.defaultStartCamera),
      endCamera: {
        position: [pedroHeadPos[0] + 0.16, pedroHeadPos[1] - 0.06, pedroHeadPos[2] + 1.55],
        target: [pedroHeadPos[0], pedroHeadPos[1] - 0.06, pedroHeadPos[2]],
        fov: 35,
      },
    };
  }
  return {
    startCamera: cloneCameraKeyframe(meta.defaultStartCamera),
    endCamera: cloneCameraKeyframe(meta.defaultEndCamera),
  };
}

export function createTemplateSequence(
  templateId: VideoTemplateId,
  pedroHeadPos?: [number, number, number]
): VideoShot[] {
  const head = pedroHeadPos ?? [0, 1.54, 0];

  if (templateId === 'imperio_romano_jabon') {
    // Full 25-shot / 9-scene vertical 9:16 documentary comedy synchronized to master 32.76s narration
    // Redesigned shot-by-shot with varied framing (OTS, macro detail, low-angle dolly, orbital crane, lateral tracking)
    return [
      // ── ESCENA 01 — INTRODUCCIÓN COTIDIANA (0.00 - 3.55s) ──────────────────
      {
        id: 'roma-p01',
        label: 'P01 · Plano medio 3/4 en baño con profundidad (Daniel frente al espejo)',
        stage: 'bano_moderno',
        stageContext: {
          historicalAction: 'mirarse_espejo',
          bathroomFaucetOn: false,
          bathroomWaterSplash: false,
          bathroomSoapFoam: 0,
          disableComicSparkle: true,
          bathroomDirtyFace: true,
          bathroomMirrorMode: 'optimizado',
          lightingMood: 'bathroom_natural',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.55,
        // Over-the-shoulder / 3/4 establishing dolly-in framing potted plant, vanity, full uncropped head & lit mirror
        startCamera: { position: [0.96, 1.52, 1.12], target: [-0.04, 1.32, 0.14], fov: 56 },
        endCamera: { position: [0.88, 1.48, 0.84], target: [-0.02, 1.35, 0.22], fov: 52 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p02',
        label: 'P02 · Primer plano íntimo desde el espejo (rostro de Daniel)',
        stage: 'bano_moderno',
        stageContext: {
          historicalAction: 'mirarse_espejo',
          bathroomFaucetOn: false,
          bathroomWaterSplash: false,
          bathroomSoapFoam: 0,
          disableComicSparkle: true,
          bathroomDirtyFace: true,
          bathroomMirrorMode: 'optimizado',
          lightingMood: 'bathroom_natural',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.1,
        // Mirror-side front-3/4 close-up push-in synced to "lavarte la puta cara" (full uncropped head & shoulders)
        startCamera: { position: [0.86, 1.58, -0.42], target: [0.0, 1.53, 0.45], fov: 50 },
        endCamera: { position: [0.76, 1.56, -0.38], target: [0.0, 1.53, 0.45], fov: 46 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p03',
        label: 'P03 · Plano detalle travelling lateral (grifo cromado a barra de jabón)',
        stage: 'bano_moderno',
        stageContext: {
          historicalAction: 'mirarse_espejo',
          bathroomFaucetOn: false,
          bathroomWaterSplash: false,
          bathroomSoapFoam: 0,
          disableComicSparkle: true,
          bathroomDirtyFace: true,
          bathroomMirrorMode: 'optimizado',
          lightingMood: 'bathroom_natural',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 0.9,
        // Macro lateral slide from chrome faucet across tumbler directly onto beveled pink soap bar
        startCamera: { position: [0.22, 1.16, 0.26], target: [0.02, 0.90, -0.22], fov: 36 },
        endCamera: { position: [0.62, 1.10, 0.14], target: [0.34, 0.88, -0.20], fov: 32 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },

      // ── ESCENA 02 — REVELACIÓN MONUMENTAL DE ROMA (3.55 - 5.80s) ───────────
      {
        id: 'roma-p04',
        label: 'P04 · Grúa orbital descendente revelando el Foro Romano',
        stage: 'foro_romano',
        stageContext: {
          historicalArchetype: 'emperador_romano',
          historicalAction: 'dar_ordenes',
          crowdPreset: 'multitud_ciudadana',
          crowdCount: 16,
          lightingMood: 'golden_epic',
          cameraOrbitDeg: 16,
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.2,
        // Aerial orbital crane descent sweeping over open Forum piazza (unobstructed Arch, Fountain, Emperor & Temple)
        startCamera: { position: [-9.2, 9.6, 18.8], target: [-0.4, 2.2, -1.2], fov: 50 },
        endCamera: { position: [-3.4, 5.8, 13.6], target: [-0.4, 2.3, -2.0], fov: 46 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p05',
        label: 'P05 · Contrapicado heroico dolly-in sobre el Emperador en la Rostra',
        stage: 'foro_romano',
        stageContext: {
          historicalArchetype: 'emperador_romano',
          historicalAction: 'dar_ordenes',
          crowdPreset: 'multitud_ciudadana',
          crowdCount: 16,
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.05,
        // Heroic low-angle dolly-in framed by glowing bronze braziers & SPQR Aquila standards, unobstructed Emperor
        startCamera: { position: [2.35, 1.55, 5.35], target: [-0.4, 1.48, 1.8], fov: 44 },
        endCamera: { position: [0.85, 1.72, 3.85], target: [-0.4, 1.52, 1.8], fov: 40 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },

      // ── ESCENA 03 — REORGANIZACIÓN DE LAS LEGIONES (5.80 - 7.45s) ──────────
      {
        id: 'roma-p06',
        label: 'P06 · Grúa orbital alta sobre las legiones en formación',
        stage: 'campamento_legiones',
        stageContext: {
          historicalArchetype: 'oficial_romano',
          historicalAction: 'dar_ordenes',
          crowdPreset: 'legion_rectangular',
          crowdCount: 24,
          lightingMood: 'golden_epic',
          cameraOrbitDeg: 18,
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 0.6,
        startCamera: { position: [10.8, 6.8, 12.6], target: [0.0, 1.2, 0.4], fov: 48 },
        endCamera: { position: [7.8, 5.4, 10.8], target: [0.0, 1.2, 0.6], fov: 45 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p07',
        label: 'P07 · Travelling lateral rasante frente a escudos y lanzas',
        stage: 'campamento_legiones',
        stageContext: {
          historicalArchetype: 'legionario_romano',
          historicalAction: 'marchar_escudo',
          crowdPreset: 'columna_marcha',
          crowdCount: 20,
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 0.55,
        // Kinetic low-angle lateral tracking skimming shields and pilum spears
        startCamera: { position: [3.6, 1.38, 7.6], target: [0.0, 1.15, 1.4], fov: 44 },
        endCamera: { position: [-2.4, 1.45, 7.2], target: [0.0, 1.18, 2.2], fov: 42 },
        easing: 'lineal',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p08',
        label: 'P08 · Primer plano contrapicado del Oficial alzando el estandarte',
        stage: 'campamento_legiones',
        stageContext: {
          historicalArchetype: 'oficial_romano',
          historicalAction: 'levantar_estandarte',
          crowdPreset: 'legion_rectangular',
          crowdCount: 20,
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 0.5,
        startCamera: { position: [1.55, 1.35, 7.75], target: [0.35, 1.45, 5.4], fov: 40 },
        endCamera: { position: [1.05, 1.48, 7.05], target: [0.35, 1.52, 5.4], fov: 36 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },

      // ── ESCENA 04 — MURALLAS DE CONSTANTINOPLA (7.45 - 9.60s) ──────────────
      {
        id: 'roma-p09',
        label: 'P09 · Dolly-in contrapicado entre bloques y constructores martillando',
        stage: 'construccion_historica',
        stageContext: {
          historicalArchetype: 'constructor_historico',
          historicalAction: 'martillar',
          crowdPreset: 'trabajadores_construccion',
          crowdCount: 14,
          constructionProgressStart: 42,
          constructionProgressEnd: 78,
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 0.7,
        startCamera: { position: [11.2, 4.4, 13.4], target: [0.4, 2.3, 0.2], fov: 46 },
        endCamera: { position: [8.4, 3.8, 10.6], target: [0.6, 2.6, 0.2], fov: 43 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p10',
        label: 'P10 · Grúa diagonal ascendente siguiendo la polea romana',
        stage: 'construccion_historica',
        stageContext: {
          historicalArchetype: 'constructor_historico',
          historicalAction: 'accionar_polea',
          crowdPreset: 'trabajadores_construccion',
          crowdCount: 14,
          constructionProgressStart: 78,
          constructionProgressEnd: 96,
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 0.7,
        startCamera: { position: [9.4, 2.6, 8.8], target: [3.2, 2.1, 1.6], fov: 44 },
        endCamera: { position: [7.6, 4.6, 7.4], target: [2.8, 3.3, 1.2], fov: 41 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p11',
        label: 'P11 · Dolly-out monumental revelando murallas y Santa Sofía',
        stage: 'constantinopla',
        stageContext: {
          historicalArchetype: 'guardia_bizantino',
          historicalAction: 'levantar_estandarte',
          constantinopleSectors: ['murallas', 'ciudad_interior', 'puerto_comercial', 'monumental'],
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 0.75,
        startCamera: { position: [-9.8, 4.8, 18.8], target: [-2.8, 2.9, 0.4], fov: 48 },
        endCamera: { position: [-3.6, 8.8, 22.8], target: [-1.0, 3.8, -3.5], fov: 46 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },

      // ── ESCENA 05 — RUTAS COMERCIALES EN EL MEDITERRÁNEO (9.60 - 13.75s) ───
      {
        id: 'roma-p12',
        label: 'P12 · Barrido orbital sobre el mapa 3D del Mediterráneo',
        stage: 'mapa_mediterraneo',
        stageContext: {
          lightingMood: 'golden_epic',
          cameraOrbitDeg: 26,
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.15,
        // Smooth orbital swoop past flickering brass corner lamps & parchment from Rome to Constantinople
        startCamera: { position: [-2.1, 3.85, 3.9], target: [-0.35, 1.12, -0.05], fov: 46 },
        endCamera: { position: [0.6, 3.05, 3.1], target: [0.48, 1.14, -0.22], fov: 40 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p13',
        label: 'P13 · Travelling náutico rasante junto a galera mercante',
        stage: 'puerto_comercial',
        stageContext: {
          historicalArchetype: 'comerciante',
          historicalAction: 'remar',
          constantinopleSectors: ['murallas', 'puerto_comercial', 'monumental'],
          shipProgressStart: 0.14,
          shipProgressEnd: 0.44,
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.0,
        startCamera: { position: [19.8, 4.1, 27.6], target: [8.6, 1.7, 16.4], fov: 46 },
        endCamera: { position: [15.4, 3.4, 23.2], target: [6.8, 1.7, 15.2], fov: 43 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p14',
        label: 'P14 · Descenso en grúa diagonal sobre el muelle y descarga',
        stage: 'puerto_comercial',
        stageContext: {
          historicalArchetype: 'comerciante',
          historicalAction: 'descargar_barco',
          constantinopleSectors: ['murallas', 'puerto_comercial', 'ciudad_interior'],
          crowdPreset: 'trabajadores_portuarios',
          crowdCount: 12,
          shipProgressStart: 0.44,
          shipProgressEnd: 0.72,
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.0,
        startCamera: { position: [19.5, 6.8, 22.8], target: [9.8, 1.7, 11.8], fov: 47 },
        endCamera: { position: [15.2, 3.8, 17.6], target: [10.2, 1.8, 9.8], fov: 43 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p15',
        label: 'P15 · Plano medio sobre el hombro en el muelle comercial',
        stage: 'puerto_comercial',
        stageContext: {
          historicalArchetype: 'comerciante',
          historicalAction: 'entregar_mercancia',
          constantinopleSectors: ['murallas', 'puerto_comercial'],
          crowdPreset: 'comerciantes_mercado',
          crowdCount: 10,
          shipProgressStart: 0.72,
          shipProgressEnd: 0.88,
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.0,
        startCamera: { position: [11.6, 2.72, 10.6], target: [8.6, 2.22, 7.0], fov: 42 },
        endCamera: { position: [10.4, 2.68, 9.4], target: [8.4, 2.28, 7.0], fov: 39 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },

      // ── ESCENA 06 — LA BARRA DE JABÓN (13.75 - 16.05s) ─────────────────────
      {
        id: 'roma-p16',
        label: 'P16 · Dolly-in contrapicado abriendo el cofre con oro y candelabro',
        stage: 'tesoro_jabon',
        stageContext: {
          chestOpenProgressStart: 0.05,
          chestOpenProgressEnd: 1.0,
          soapSpotlightMode: false,
          lightingMood: 'golden_epic',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 0.63,
        startCamera: { position: [0.35, 1.62, 3.45], target: [0.0, 1.20, -0.10], fov: 46 },
        endCamera: { position: [0.08, 1.54, 2.72], target: [0.0, 1.15, -0.05], fov: 42 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p17',
        label: 'P17 · Empuje diagonal picado revelando la barra de jabón',
        stage: 'tesoro_jabon',
        stageContext: {
          chestOpenProgressStart: 1.0,
          chestOpenProgressEnd: 1.0,
          soapSpotlightMode: true,
          lightingMood: 'dramatic_spotlight',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 0.6,
        startCamera: { position: [-0.28, 1.88, 1.48], target: [0.0, 1.09, 0.0], fov: 42 },
        endCamera: { position: [-0.10, 1.62, 1.12], target: [0.0, 1.09, 0.0], fov: 38 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p18',
        label: 'P18 · Órbita macro solemne sobre la barra de jabón (pausa 1.07s)',
        stage: 'tesoro_jabon',
        stageContext: {
          chestOpenProgressStart: 1.0,
          chestOpenProgressEnd: 1.0,
          soapSpotlightMode: true,
          lightingMood: 'dramatic_spotlight',
          cameraOrbitDeg: 14,
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.07,
        startCamera: { position: [-0.08, 1.54, 1.06], target: [0.0, 1.09, 0.0], fov: 38 },
        endCamera: { position: [-0.06, 1.34, 0.64], target: [0.0, 1.09, 0.0], fov: 33 },
        easing: 'lineal',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },

      // ── ESCENA 07 — ADVERTENCIA HISTÓRICA: VARIAS DÉCADAS (16.05 - 20.65s) ─
      {
        id: 'roma-p19',
        label: 'P19 · Travelling lateral tras columna de mármol (Emperador estudiando)',
        stage: 'consejo_imperial',
        stageContext: {
          councilMode: 'estudio',
          lightingMood: 'warm_dawn',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 2.2,
        // Glides smoothly past foreground fluted marble pillar onto Emperor studying scrolls & wall maquette
        startCamera: { position: [1.55, 1.82, 3.42], target: [0.0, 1.24, -0.35], fov: 45 },
        endCamera: { position: [-0.62, 1.72, 2.68], target: [0.02, 1.30, -0.45], fov: 41 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p20',
        label: 'P20 · Grúa orbital timelapse (varias décadas del alba a la luna)',
        stage: 'construccion_historica',
        stageContext: {
          historicalArchetype: 'constructor_historico',
          historicalAction: 'colocar_bloque',
          crowdPreset: 'trabajadores_construccion',
          crowdCount: 16,
          constructionProgressStart: 12,
          constructionProgressEnd: 100,
          timelapseCycle: true,
          cameraOrbitDeg: -34,
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 2.4,
        startCamera: { position: [14.2, 8.6, 16.4], target: [0.0, 2.2, 0.0], fov: 49 },
        endCamera: { position: [11.6, 6.8, 14.2], target: [0.0, 2.6, 0.0], fov: 46 },
        easing: 'lineal',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },

      // ── ESCENA 08 — CONFLICTOS DIPLOMÁTICOS (20.65 - 24.45s) ───────────────
      {
        id: 'roma-p21',
        label: 'P21 · Dolly-in simétrico contrapicado sobre ambos gobernantes y el jabón',
        stage: 'consejo_imperial',
        stageContext: {
          councilMode: 'diplomacia',
          lightingMood: 'diplomatic_tense',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 2.0,
        startCamera: { position: [0.0, 1.68, 4.12], target: [0.0, 1.26, -0.18], fov: 47 },
        endCamera: { position: [0.0, 1.56, 3.28], target: [0.0, 1.22, -0.12], fov: 43 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p22',
        label: 'P22 · Plano sobre el hombro tenso del Emperador hacia la Emperatriz',
        stage: 'consejo_imperial',
        stageContext: {
          councilMode: 'diplomacia',
          lightingMood: 'diplomatic_tense',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.8,
        // Over-the-shoulder reverse framing Emperor's shoulder foreground-left, Soap Bar center, Empress right
        startCamera: { position: [-1.42, 1.58, 0.62], target: [0.48, 1.32, -0.52], fov: 42 },
        endCamera: { position: [-1.12, 1.54, 0.36], target: [0.58, 1.38, -0.62], fov: 38 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },

      // ── ESCENA 09 — RESOLUCIÓN COTIDIANA ABSURDA (24.45 - 32.76s) ──────────
      {
        id: 'roma-p23',
        label: 'P23 · Corte seco al baño luminoso y apertura de la llave',
        stage: 'bano_moderno',
        stageContext: {
          historicalAction: 'abrir_grifo',
          bathroomFaucetOn: true,
          bathroomWaterSplash: true,
          bathroomSoapFoam: 0.14,
          disableComicSparkle: true,
          bathroomDirtyFace: false,
          bathroomMirrorMode: 'optimizado',
          lightingMood: 'bathroom_natural',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 4.35,
        startCamera: { position: [0.96, 1.52, 1.04], target: [-0.02, 1.28, 0.14], fov: 54 },
        endCamera: { position: [0.88, 1.32, 0.62], target: [0.0, 1.06, -0.02], fov: 45 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p24',
        label: 'P24 · Tilt ascendente desde manos enjabonadas al rostro de Daniel',
        stage: 'bano_moderno',
        stageContext: {
          historicalAction: 'aplicar_jabon',
          bathroomFaucetOn: true,
          bathroomWaterSplash: true,
          bathroomSoapFoam: 0.55,
          disableComicSparkle: true,
          bathroomDirtyFace: false,
          bathroomMirrorMode: 'optimizado',
          lightingMood: 'bathroom_natural',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 2.0,
        startCamera: { position: [0.86, 1.32, 0.24], target: [0.0, 1.14, 0.18], fov: 44 },
        endCamera: { position: [0.76, 1.48, 0.08], target: [0.0, 1.38, 0.32], fov: 41 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'roma-p25',
        label: 'P25 · Primer plano 3/4 limpio sin oclusión (corte seco final)',
        stage: 'bano_moderno',
        stageContext: {
          historicalAction: 'lavarse_cara',
          bathroomFaucetOn: true,
          bathroomWaterSplash: true,
          bathroomSoapFoam: 0.72,
          disableComicSparkle: true,
          bathroomDirtyFace: false,
          bathroomMirrorMode: 'optimizado',
          lightingMood: 'bathroom_natural',
        },
        overlay: createDefaultShotOverlay({ title: '', subtitle: '', style: 'cinematico', showAnatomyLabels: false }),
        durationSec: 1.96,
        // Clean mirror-side front-3/4 close-up framing fully lit uncropped face & both washing hands
        startCamera: { position: [0.86, 1.58, -0.44], target: [0.0, 1.50, 0.44], fov: 52 },
        endCamera: { position: [0.78, 1.56, -0.40], target: [0.0, 1.51, 0.44], fov: 48 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
    ];
  }

  if (templateId === 'corto_tren_15s') {
    // 5-shot vertical 9:16 thriller short: 3.0 + 3.2 + 3.0 + 3.0 + 2.8 = 15.0 s exact
    return [
      {
        id: 'short15-1',
        label: '1 · El Último Tren',
        stage: 'ultimo_tren',
        overlay: createDefaultShotOverlay({
          title: 'Archivo Insólito · 03:17 AM',
          subtitle: 'El último tren se detuvo en medio del bosque sin explicación.',
          style: 'cinematico',
          showAnatomyLabels: false,
        }),
        durationSec: 3.0,
        // Front 3/4 vertical sweep centering locomotive nose, headlamp, cab, rails & towering pines
        startCamera: { position: [14.2, 2.05, 8.8], target: [2.1, 2.15, -0.15], fov: 48 },
        endCamera: { position: [10.8, 2.75, 7.2], target: [1.4, 2.25, 0.0], fov: 45 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'idle',
      },
      {
        id: 'short15-2',
        label: '2 · El Testigo',
        stage: 'ultimo_tren',
        overlay: createDefaultShotOverlay({
          title: '',
          subtitle: 'Pedro bajó a revisar las vías… pero algo ya lo observaba.',
          style: 'cinematico',
          showAnatomyLabels: false,
        }),
        durationSec: 3.2,
        // Vertical 9:16 push-in on Pedro standing at 'vias' spot (0.55, -0.295, 3.355, yaw 0.28)
        startCamera: { position: [1.38, 1.05, 5.85], target: [0.55, 0.96, 3.36], fov: 42 },
        endCamera: { position: [0.98, 1.22, 4.82], target: [0.55, 1.15, 3.36], fov: 36 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'look',
      },
      {
        id: 'short15-3',
        label: '3 · La Aparición',
        stage: 'criaturas',
        stageContext: {
          creatureSpecies: 'entidad_sombras',
          creatureStage: 'habitacion_abandonada',
          creatureAnim: 'acechar',
        },
        overlay: createDefaultShotOverlay({
          title: 'Expediente 07 · Presencia',
          subtitle: 'Una silueta sin rostro apareció detrás del vagón de carga.',
          style: 'cinematico',
          showAnatomyLabels: false,
        }),
        durationSec: 3.0,
        // Tall centered vertical framing for 2.12m shadow entity with headroom under cinematic title
        startCamera: { position: [0.95, 1.24, 4.75], target: [0.0, 1.18, 0.0], fov: 43 },
        endCamera: { position: [0.34, 1.4, 3.65], target: [0.0, 1.28, 0.0], fov: 39 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'idle',
      },
      {
        id: 'short15-4',
        label: '4 · El Estruendo',
        stage: 'criaturas',
        stageContext: {
          creatureSpecies: 'acechador_bosque',
          creatureStage: 'bosque_nocturno',
          creatureAnim: 'rugir',
        },
        overlay: createDefaultShotOverlay({
          title: '',
          subtitle: 'Las luces parpadearon un segundo antes del estruendo.',
          style: 'cinematico',
          showAnatomyLabels: false,
        }),
        durationSec: 3.0,
        // Dramatic upward vertical push-in framing full 2.18m roaring forest stalker & glowing eyes
        startCamera: { position: [-1.05, 1.22, 5.15], target: [0.0, 1.32, 0.0], fov: 44 },
        endCamera: { position: [0.28, 1.46, 3.95], target: [0.0, 1.42, 0.0], fov: 40 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'idle',
      },
      {
        id: 'short15-5',
        label: '5 · Desaparición',
        stage: 'ultimo_tren',
        overlay: createDefaultShotOverlay({
          title: 'Archivo Insólito',
          subtitle: 'Al amanecer… el tren y las huellas habían desaparecido.',
          style: 'cinematico',
          showAnatomyLabels: false,
        }),
        durationSec: 2.8,
        // Haunting slow vertical crane pull-back from locomotive nose into the misty pine forest
        startCamera: { position: [10.4, 2.55, 7.6], target: [1.2, 2.1, -0.1], fov: 45 },
        endCamera: { position: [17.2, 6.6, 13.8], target: [0.2, 2.0, -0.4], fov: 50 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'idle',
      },
    ];
  }

  if (templateId === 'anatomia_veterinaria') {
    return [
      {
        id: 'tpl-anat-1',
        label: '1 · Anatomía Humana',
        stage: 'anatomia_humana',
        stageContext: { anatomyDemoId: 'corazon_circulacion' },
        overlay: createDefaultShotOverlay({
          title: 'Sistema Circulatorio Humano',
          subtitle: 'Corazón de cuatro cámaras y flujo arterial y venoso en tiempo real.',
          style: 'documental',
          showAnatomyLabels: true,
        }),
        durationSec: 4.0,
        startCamera: { position: [0.42, 1.18, 2.55], target: [0, 1.12, 0], fov: 34 },
        endCamera: { position: [-0.28, 1.24, 1.95], target: [0, 1.18, 0], fov: 34 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'tpl-anat-2',
        label: '2 · Esqueleto Canino',
        stage: 'anatomia_veterinaria',
        stageContext: { vetDemoId: 'perro_esqueleto_caminando' },
        overlay: createDefaultShotOverlay({
          title: 'Locomoción Digitígrada · Perro',
          subtitle: 'Las articulaciones permanecen conectadas durante el ciclo completo de marcha.',
          style: 'documental',
          showAnatomyLabels: true,
        }),
        durationSec: 4.0,
        startCamera: { position: [2.05, 0.86, 1.85], target: [0, 0.44, 0], fov: 34 },
        endCamera: { position: [1.35, 0.78, 2.15], target: [0, 0.44, 0], fov: 34 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'tpl-anat-3',
        label: '3 · Digestivo Rumiante',
        stage: 'anatomia_veterinaria',
        stageContext: { vetDemoId: 'vaca_digestivo' },
        overlay: createDefaultShotOverlay({
          title: 'Estómago Poligástrico · Vaca',
          subtitle: 'Rumen, retículo, omaso y abomaso especializados en fermentación vegetal.',
          style: 'documental',
          showAnatomyLabels: true,
        }),
        durationSec: 4.5,
        startCamera: { position: [3.2, 1.45, 2.95], target: [0, 0.88, 0], fov: 34 },
        endCamera: { position: [2.45, 1.28, 3.25], target: [0, 0.86, 0], fov: 34 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'tpl-anat-4',
        label: '4 · Comparada Respiratoria',
        stage: 'anatomia_comparada',
        stageContext: {
          comparativePresetId: 'perro_gallina_resp',
          comparativeScaleMode: 'normalizada',
        },
        overlay: createDefaultShotOverlay({
          title: 'Anatomía Comparada · Mamífero vs Ave',
          subtitle: 'Diafragma muscular canino frente a sacos aéreos unidireccionales en la gallina.',
          style: 'documental',
          showAnatomyLabels: true,
        }),
        durationSec: 4.5,
        startCamera: { position: [0.0, 1.0, 4.35], target: [0, 0.78, 0], fov: 34 },
        endCamera: { position: [0.25, 0.96, 3.85], target: [0, 0.78, 0], fov: 34 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
    ];
  }

  if (templateId === 'fauna_vuelo') {
    return [
      {
        id: 'tpl-fauna-1',
        label: '1 · Fauna Terrestre',
        stage: 'animales',
        stageContext: { animalMode: 'mammals' },
        overlay: createDefaultShotOverlay({
          title: 'Biología en Movimiento',
          subtitle: 'Observación directa de postura, musculatura y locomoción procedural en 3D.',
          style: 'documental',
          showAnatomyLabels: false,
        }),
        durationSec: 3.5,
        startCamera: { position: [0.98, 0.44, 1.18], target: [0, 0.25, 0], fov: 35 },
        endCamera: { position: [0.46, 0.39, 1.28], target: [0, 0.25, 0], fov: 34 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'tpl-fauna-2',
        label: '2 · Vuelo Aviar',
        stage: 'vuelo',
        overlay: createDefaultShotOverlay({
          title: 'Motor de Vuelo Aviar',
          subtitle: 'Transición continua entre aleteo activo, planeo y giro con control de altitud.',
          style: 'documental',
          showAnatomyLabels: false,
        }),
        durationSec: 4.5,
        startCamera: { position: [6.2, 4.0, 7.6], target: [0, 2.1, 0], fov: 44 },
        endCamera: { position: [-3.4, 3.4, 6.6], target: [0, 2.2, 0], fov: 42 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'tpl-fauna-3',
        label: '3 · Vida Acuática',
        stage: 'animales',
        stageContext: { animalMode: 'aquatic' },
        overlay: createDefaultShotOverlay({
          title: 'Locomoción Acuática',
          subtitle: 'Propulsión ondulatoria en entorno submarino con iluminación volumétrica.',
          style: 'documental',
          showAnatomyLabels: false,
        }),
        durationSec: 3.5,
        startCamera: { position: [2.1, 0.85, 2.4], target: [0, 0.4, 0], fov: 38 },
        endCamera: { position: [1.2, 0.72, 2.7], target: [0, 0.4, 0], fov: 36 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'tpl-fauna-4',
        label: '4 · Sacos Aéreos Aviar',
        stage: 'anatomia_veterinaria',
        stageContext: { vetDemoId: 'gallina_respiracion_sacos' },
        overlay: createDefaultShotOverlay({
          title: 'El Secreto del Vuelo · Sacos Aéreos',
          subtitle: 'Las aves ventilan sus pulmones rígidos mediante flujo continuo de sacos aéreos.',
          style: 'documental',
          showAnatomyLabels: true,
        }),
        durationSec: 4.0,
        startCamera: { position: [1.32, 0.65, 1.25], target: [0, 0.34, 0], fov: 34 },
        endCamera: { position: [0.95, 0.62, 1.42], target: [0, 0.34, 0], fov: 34 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
    ];
  }

  if (templateId === 'archivo_insolito_terror') {
    return [
      {
        id: 'tpl-terror-1',
        label: '1 · El Último Tren',
        stage: 'ultimo_tren',
        overlay: createDefaultShotOverlay({
          title: 'ARCHIVO INSÓLITO · EXPEDIENTE 07',
          subtitle: 'Nadie supo por qué la locomotora se detuvo en mitad del bosque aquella noche.',
          style: 'cinematico',
          showAnatomyLabels: false,
        }),
        durationSec: 4.0,
        startCamera: { position: [12.4, 4.1, 10.8], target: [0.0, 1.8, -1.4], fov: 46 },
        endCamera: { position: [8.2, 3.0, 7.2], target: [0.0, 1.9, -0.8], fov: 42 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'idle',
      },
      {
        id: 'tpl-terror-2',
        label: '2 · Aparición',
        stage: 'criaturas',
        stageContext: {
          creatureStage: 'habitacion_abandonada',
          creatureAnim: 'acechar',
        },
        overlay: createDefaultShotOverlay({
          title: 'Presencia No Identificada',
          subtitle: 'Una silueta emergió entre la niebla justo detrás del vagón de carga.',
          style: 'cinematico',
          showAnatomyLabels: false,
        }),
        durationSec: 4.0,
        startCamera: { position: [2.1, 1.35, 4.1], target: [0, 1.05, 0], fov: 38 },
        endCamera: { position: [0.85, 1.42, 2.75], target: [0, 1.2, 0], fov: 35 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'idle',
      },
      {
        id: 'tpl-terror-3',
        label: '3 · Amenaza',
        stage: 'criaturas',
        stageContext: {
          creatureStage: 'bosque_nocturno',
          creatureAnim: 'rugir',
        },
        overlay: createDefaultShotOverlay({
          title: '',
          subtitle: 'Las luces parpadearon un segundo antes del estruendo.',
          style: 'cinematico',
          showAnatomyLabels: false,
        }),
        durationSec: 3.5,
        startCamera: { position: [-0.9, 1.25, 2.65], target: [0, 1.22, 0], fov: 36 },
        endCamera: { position: [0.25, 1.45, 2.05], target: [0, 1.3, 0], fov: 34 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'idle',
      },
      {
        id: 'tpl-terror-4',
        label: '4 · Testigo',
        stage: 'pedro',
        overlay: createDefaultShotOverlay({
          title: 'ANIMA 3D STUDIO',
          subtitle: 'Al amanecer solo quedaron las huellas junto a las vías.',
          style: 'cinematico',
          showAnatomyLabels: false,
        }),
        durationSec: 3.5,
        startCamera: { position: [0.24, 1.54, 1.35], target: [0, 1.5, 0], fov: 35 },
        endCamera: { position: [-0.12, 1.52, 1.15], target: [0, 1.5, 0], fov: 34 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'idle',
      },
    ];
  }

  if (templateId === 'personajes_escenarios') {
    return [
      {
        id: 'tpl-char-1',
        label: '1 · Presentación Pedro',
        stage: 'pedro',
        overlay: createDefaultShotOverlay({
          title: 'Pedro · Presentador 3D',
          subtitle: 'Expresiones faciales en vivo y sincronización labial con pista de voz.',
          style: 'minimal',
          showAnatomyLabels: false,
        }),
        durationSec: 3.5,
        startCamera: { position: [0.55, 1.14, 3.05], target: [0, 0.98, 0], fov: 38 },
        endCamera: { position: [0.16, 1.48, 1.55], target: [0, 1.48, 0], fov: 35 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'sonrisa',
        companionAction: 'idle',
      },
      {
        id: 'tpl-char-2',
        label: '2 · Elenco ANIMA',
        stage: 'personajes',
        overlay: createDefaultShotOverlay({
          title: 'Elenco ANIMA',
          subtitle: 'Personajes articulados con acciones listas para montaje.',
          style: 'minimal',
          showAnatomyLabels: false,
        }),
        durationSec: 3.5,
        startCamera: { position: [0.5, 1.08, 3.25], target: [0, 0.94, 0], fov: 38 },
        endCamera: { position: [-0.45, 1.12, 2.8], target: [0, 0.96, 0], fov: 37 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'wave',
      },
      {
        id: 'tpl-char-3',
        label: '3 · Creador Humano',
        stage: 'creador',
        overlay: createDefaultShotOverlay({
          title: 'Personaje Personalizado',
          subtitle: 'Proporciones, rostro y vestuario creados a medida en el estudio.',
          style: 'minimal',
          showAnatomyLabels: false,
        }),
        durationSec: 3.5,
        startCamera: { position: [0.6, 1.08, 3.15], target: [0, 0.94, 0], fov: 38 },
        endCamera: { position: [-0.45, 1.15, 2.7], target: [0, 0.96, 0], fov: 36 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'sonrisa',
        companionAction: 'walk',
      },
      {
        id: 'tpl-char-4',
        label: '4 · Casa y Patio',
        stage: 'casa',
        overlay: createDefaultShotOverlay({
          title: 'Escenario Casa y Patio',
          subtitle: 'Integración completa de personajes, iluminación y entorno interactivo.',
          style: 'minimal',
          showAnatomyLabels: false,
        }),
        durationSec: 4.0,
        startCamera: { position: [9.0, 6.0, 10.2], target: [0.2, 1.0, 0.2], fov: 44 },
        endCamera: {
          position: [head[0] + 1.5, head[1] + 0.2, head[2] + 2.4],
          target: [head[0], head[1] - 0.15, head[2]],
          fov: 40,
        },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'sonrisa',
        companionAction: 'wave',
      },
    ];
  }

  // Default: 'documental_completo' (Multi-world flagship montage)
  return [
    {
      id: 'tpl-doc-1',
      label: '1 · Intro Pedro',
      stage: 'pedro',
      overlay: createDefaultShotOverlay({
        title: 'ANIMA 3D · Documental Interactivo',
        subtitle: 'Hoy exploramos cómo funciona el cuerpo por dentro en humanos y animales.',
        style: 'documental',
        showAnatomyLabels: false,
      }),
      durationSec: 3.5,
      startCamera: { position: [0.45, 1.24, 2.65], target: [0, 1.12, 0], fov: 37 },
      endCamera: { position: [0.14, 1.5, 1.48], target: [0, 1.48, 0], fov: 35 },
      easing: 'suave',
      transition: 'fundido',
      pedroPose: 'relajado',
      pedroExpression: 'sonrisa',
      companionAction: 'idle',
    },
    {
      id: 'tpl-doc-2',
      label: '2 · Anatomía Humana',
      stage: 'anatomia_humana',
      stageContext: { anatomyDemoId: 'corazon_circulacion' },
      overlay: createDefaultShotOverlay({
        title: 'Anatomía Humana 3D',
        subtitle: 'Visualización por capas de esqueleto, órganos vitales y flujo sanguíneo.',
        style: 'documental',
        showAnatomyLabels: true,
      }),
      durationSec: 4.0,
      startCamera: { position: [0.45, 1.16, 2.55], target: [0, 1.1, 0], fov: 34 },
      endCamera: { position: [-0.3, 1.22, 2.05], target: [0, 1.15, 0], fov: 34 },
      easing: 'suave',
      transition: 'fundido',
      pedroPose: 'relajado',
      pedroExpression: 'neutral',
      companionAction: 'idle',
    },
    {
      id: 'tpl-doc-3',
      label: '3 · Veterinaria Comparada',
      stage: 'anatomia_comparada',
      stageContext: {
        comparativePresetId: 'humano_gato',
        comparativeScaleMode: 'normalizada',
      },
      overlay: createDefaultShotOverlay({
        title: 'Anatomía Comparada · Humano vs Gato',
        subtitle: 'Contraste directo entre postura bípeda plantígrada y cuadrúpeda digitígrada.',
        style: 'documental',
        showAnatomyLabels: true,
      }),
      durationSec: 4.5,
      startCamera: { position: [0.0, 1.05, 4.45], target: [0, 0.82, 0], fov: 34 },
      endCamera: { position: [0.35, 1.0, 3.95], target: [0, 0.82, 0], fov: 34 },
      easing: 'suave',
      transition: 'fundido',
      pedroPose: 'relajado',
      pedroExpression: 'neutral',
      companionAction: 'idle',
    },
    {
      id: 'tpl-doc-4',
      label: '4 · Cierre en Escenario',
      stage: 'casa',
      overlay: createDefaultShotOverlay({
        title: 'Pedro 3D Studio',
        subtitle: 'Todos los mundos y laboratorios integrados en una sola línea de tiempo.',
        style: 'documental',
        showAnatomyLabels: false,
      }),
      durationSec: 3.5,
      startCamera: { position: [8.4, 5.4, 9.8], target: [0.1, 1.0, 0.2], fov: 44 },
      endCamera: { position: [5.8, 3.8, 7.8], target: [0.0, 1.1, 0.3], fov: 42 },
      easing: 'suave',
      transition: 'corte',
      pedroPose: 'relajado',
      pedroExpression: 'sonrisa',
      companionAction: 'wave',
    },
  ];
}

export function createStarterSequence(
  stage: VideoStageId,
  pedroHeadPos?: [number, number, number]
): VideoShot[] {
  const head = pedroHeadPos ?? [0, 1.54, 0];

  if (stage === 'casa') {
    return [
      {
        id: 'shot-casa-1',
        label: 'Toma 1 · Vista general',
        stage: 'casa',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 4.0,
        startCamera: { position: [9.2, 6.2, 10.6], target: [0.2, 1.0, 0.2], fov: 44 },
        endCamera: { position: [6.4, 4.4, 8.8], target: [0.0, 1.1, 0.4], fov: 42 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'shot-casa-2',
        label: 'Toma 2 · Plano a Pedro',
        stage: 'casa',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 4.5,
        startCamera: {
          position: [head[0] + 1.5, head[1] + 0.15, head[2] + 2.2],
          target: [head[0], head[1] - 0.15, head[2]],
          fov: 40,
        },
        endCamera: {
          position: [head[0] + 0.45, head[1] + 0.05, head[2] + 1.25],
          target: [head[0], head[1] - 0.03, head[2]],
          fov: 36,
        },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'sonrisa',
        companionAction: 'wave',
      },
      {
        id: 'shot-casa-3',
        label: 'Toma 3 · Cierre de patio',
        stage: 'casa',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 3.5,
        startCamera: { position: [-4.8, 3.2, 7.6], target: [0.0, 1.2, -0.4], fov: 44 },
        endCamera: { position: [-2.2, 3.8, 9.6], target: [0.4, 1.1, 0.0], fov: 44 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'sonrisa',
        companionAction: 'look',
      },
    ];
  }

  if (stage === 'ultimo_tren') {
    return [
      {
        id: 'shot-tren-1',
        label: 'Toma 1 · Locomotora en bosque',
        stage: 'ultimo_tren',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 4.0,
        startCamera: { position: [12.5, 4.2, 11.2], target: [0.0, 1.8, -1.5], fov: 46 },
        endCamera: { position: [8.4, 3.1, 7.6], target: [0.0, 1.9, -0.8], fov: 42 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'preocupacion',
        companionAction: 'idle',
      },
      {
        id: 'shot-tren-2',
        label: 'Toma 2 · Pedro junto a vías',
        stage: 'ultimo_tren',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 4.5,
        startCamera: {
          position: [head[0] + 1.8, head[1] + 0.1, head[2] + 2.3],
          target: [head[0], head[1] - 0.12, head[2]],
          fov: 40,
        },
        endCamera: {
          position: [head[0] + 0.6, head[1] + 0.04, head[2] + 1.3],
          target: [head[0], head[1] - 0.03, head[2]],
          fov: 36,
        },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'duda',
        companionAction: 'look',
      },
      {
        id: 'shot-tren-3',
        label: 'Toma 3 · Paneo lateral',
        stage: 'ultimo_tren',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 3.5,
        startCamera: { position: [10.8, 2.8, -6.5], target: [0.0, 1.8, -2.5], fov: 44 },
        endCamera: { position: [11.8, 3.2, 4.5], target: [0.0, 1.8, 1.5], fov: 44 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
    ];
  }

  if (stage === 'personajes') {
    return [
      {
        id: 'shot-elenco-1',
        label: 'Toma 1 · Plano entero',
        stage: 'personajes',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 3.5,
        startCamera: { position: [0.45, 1.08, 3.3], target: [0.0, 0.92, 0.0], fov: 38 },
        endCamera: { position: [-0.45, 1.12, 2.85], target: [0.0, 0.96, 0.0], fov: 37 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'wave',
      },
      {
        id: 'shot-elenco-2',
        label: 'Toma 2 · Giro de personaje',
        stage: 'personajes',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 4.0,
        startCamera: { position: [-1.4, 1.15, 2.2], target: [0.0, 0.96, 0.0], fov: 36 },
        endCamera: { position: [1.4, 1.2, 2.2], target: [0.0, 1.0, 0.0], fov: 36 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'sonrisa',
        companionAction: 'walk',
      },
    ];
  }

  if (stage === 'pedro') {
    return [
      {
        id: 'shot-pedro-1',
        label: 'Toma 1 · Presentación',
        stage: 'pedro',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 3.0,
        startCamera: { position: [0.55, 1.12, 3.15], target: [0.0, 0.96, 0.0], fov: 38 },
        endCamera: { position: [0.18, 1.44, 1.65], target: [0.0, 1.46, 0.0], fov: 35 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'sonrisa',
        companionAction: 'idle',
      },
      {
        id: 'shot-pedro-2',
        label: 'Toma 2 · Primer plano voz',
        stage: 'pedro',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 4.5,
        startCamera: { position: [0.16, 1.54, 1.18], target: [0.0, 1.52, 0.0], fov: 34 },
        endCamera: { position: [-0.14, 1.54, 1.08], target: [0.0, 1.52, 0.0], fov: 34 },
        easing: 'suave',
        transition: 'fundido',
        pedroPose: 'relajado',
        pedroExpression: 'neutral',
        companionAction: 'idle',
      },
      {
        id: 'shot-pedro-3',
        label: 'Toma 3 · Cierre amable',
        stage: 'pedro',
        overlay: createDefaultShotOverlay({ showAnatomyLabels: false }),
        durationSec: 2.5,
        startCamera: { position: [-0.35, 1.38, 1.75], target: [0.0, 1.32, 0.0], fov: 36 },
        endCamera: { position: [0.0, 1.24, 2.45], target: [0.0, 1.1, 0.0], fov: 38 },
        easing: 'suave',
        transition: 'corte',
        pedroPose: 'relajado',
        pedroExpression: 'sonrisa',
        companionAction: 'wave',
      },
    ];
  }

  // Any of the newly integrated studio stages: build a clean 2-shot showcase sequence
  const meta = getVideoStageMeta(stage);
  const cam1 = cloneCameraKeyframe(meta.defaultStartCamera);
  const cam2 = cloneCameraKeyframe(meta.defaultEndCamera);
  return [
    {
      id: `shot-${stage}-1`,
      label: `Toma 1 · ${meta.shortLabel}`,
      stage,
      overlay: createDefaultShotOverlay({
        title: meta.label,
        subtitle: '',
        style: 'documental',
        showAnatomyLabels: isAnatomyVideoStage(stage),
      }),
      durationSec: 4.0,
      startCamera: cam1,
      endCamera: cam2,
      easing: 'suave',
      transition: 'fundido',
      pedroPose: 'relajado',
      pedroExpression: 'neutral',
      companionAction: 'idle',
    },
    {
      id: `shot-${stage}-2`,
      label: `Toma 2 · Detalle ${meta.shortLabel}`,
      stage,
      overlay: createDefaultShotOverlay({
        title: '',
        subtitle: '',
        style: 'documental',
        showAnatomyLabels: isAnatomyVideoStage(stage),
      }),
      durationSec: 3.5,
      startCamera: cam2,
      endCamera: applyCameraMotionPreset(cam2, 'orbita'),
      easing: 'suave',
      transition: 'corte',
      pedroPose: 'relajado',
      pedroExpression: 'neutral',
      companionAction: 'walk',
    },
  ];
}

export function createFeaturedShort15sProject(
  pedroHeadPos?: [number, number, number]
): VideoProject {
  const shots = createTemplateSequence('corto_tren_15s', pedroHeadPos);
  return {
    format: VIDEO_PROJECT_FORMAT,
    schemaVersion: VIDEO_PROJECT_SCHEMA_VERSION,
    stage: shots[0]?.stage ?? 'ultimo_tren',
    aspectRatio: '9:16',
    resolution: '720p',
    showSafeGrid: false,
    shots,
    audio: {
      includeAudio: true,
      syncLipSync: false,
      audioOffsetSec: 0,
      volume: 0.9,
    },
  };
}

export function createHistoricalComedy9x16Project(
  pedroHeadPos?: [number, number, number]
): VideoProject {
  const shots = createTemplateSequence('imperio_romano_jabon', pedroHeadPos);
  return {
    format: VIDEO_PROJECT_FORMAT,
    schemaVersion: VIDEO_PROJECT_SCHEMA_VERSION,
    stage: shots[0]?.stage ?? 'bano_moderno',
    aspectRatio: '9:16',
    resolution: '1080p',
    showSafeGrid: false,
    shots,
    audio: {
      includeAudio: true,
      syncLipSync: false,
      audioOffsetSec: 0,
      volume: 1.0,
    },
  };
}

export function createDefaultVideoProject(
  stage: VideoStageId = 'pedro',
  pedroHeadPos?: [number, number, number]
): VideoProject {
  const shots =
    stage === 'pedro'
      ? createTemplateSequence('documental_completo', pedroHeadPos)
      : createStarterSequence(stage, pedroHeadPos);
  return {
    format: VIDEO_PROJECT_FORMAT,
    schemaVersion: VIDEO_PROJECT_SCHEMA_VERSION,
    stage: shots[0]?.stage ?? stage,
    aspectRatio: '16:9',
    resolution: '720p',
    showSafeGrid: false,
    shots,
    audio: {
      includeAudio: true,
      syncLipSync: true,
      audioOffsetSec: 0,
      volume: 1.0,
    },
  };
}

export function formatTimecode(seconds: number): string {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped - Math.floor(clamped)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatVideoFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isFiniteTuple3(v: unknown): v is [number, number, number] {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

function isValidKeyframe(v: unknown): v is VideoCameraKeyframe {
  if (!v || typeof v !== 'object') return false;
  const obj = v as Record<string, unknown>;
  return (
    isFiniteTuple3(obj.position) &&
    isFiniteTuple3(obj.target) &&
    typeof obj.fov === 'number' &&
    Number.isFinite(obj.fov) &&
    obj.fov >= 18 &&
    obj.fov <= 90
  );
}

const VALID_STAGES = new Set<string>(VIDEO_STAGES.map((s) => s.id));
const VALID_ASPECTS = new Set<string>(['16:9', '9:16']);
const VALID_RES = new Set<string>(['720p', '1080p']);
const VALID_EASINGS = new Set<string>(['suave', 'lineal']);
const VALID_TRANSITIONS = new Set<string>(['corte', 'fundido']);
const VALID_POSES = new Set<string>(['tpose', 'relajado']);
const VALID_EXPRESSIONS = new Set<string>(['neutral', 'sonrisa', 'duda', 'preocupacion']);
const VALID_ANIMAL_MODES = new Set<string>([
  'actual',
  'mammals',
  'birds',
  'herps',
  'aquatic',
  'arthropods',
]);
const VALID_COMP_PRESETS = new Set<string>([
  'actual',
  'humano_gato',
  'perro_gallina_resp',
  'vaca_caballo_dig',
  'humano_caballo_ext',
]);

function sanitizeStageContext(raw: unknown): VideoShotStageContext | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const ctx: VideoShotStageContext = {};
  if (typeof obj.anatomyDemoId === 'string' && obj.anatomyDemoId.trim()) {
    ctx.anatomyDemoId = obj.anatomyDemoId.trim().slice(0, 60);
  }
  if (typeof obj.vetDemoId === 'string' && obj.vetDemoId.trim()) {
    ctx.vetDemoId = obj.vetDemoId.trim().slice(0, 60);
  }
  if (typeof obj.comparativePresetId === 'string' && VALID_COMP_PRESETS.has(obj.comparativePresetId)) {
    ctx.comparativePresetId = obj.comparativePresetId as VideoComparativePresetId;
  }
  if (obj.comparativeScaleMode === 'real_relativa' || obj.comparativeScaleMode === 'normalizada') {
    ctx.comparativeScaleMode = obj.comparativeScaleMode;
  }
  if (typeof obj.animalMode === 'string' && VALID_ANIMAL_MODES.has(obj.animalMode)) {
    ctx.animalMode = obj.animalMode as VideoAnimalSubMode;
  }
  if (typeof obj.creatureSpecies === 'string' && obj.creatureSpecies.trim()) {
    ctx.creatureSpecies = obj.creatureSpecies.trim().slice(0, 48);
  }
  if (typeof obj.creatureStage === 'string' && obj.creatureStage.trim()) {
    ctx.creatureStage = obj.creatureStage.trim().slice(0, 40);
  }
  if (typeof obj.creatureAnim === 'string' && obj.creatureAnim.trim()) {
    ctx.creatureAnim = obj.creatureAnim.trim().slice(0, 40);
  }
  if (typeof obj.propId === 'string' && obj.propId.trim()) {
    ctx.propId = obj.propId.trim().slice(0, 48);
  }
  if (typeof obj.historicalAction === 'string' && obj.historicalAction.trim()) {
    ctx.historicalAction = obj.historicalAction.trim().slice(0, 48);
  }
  if (typeof obj.historicalArchetype === 'string' && obj.historicalArchetype.trim()) {
    ctx.historicalArchetype = obj.historicalArchetype.trim().slice(0, 48);
  }
  if (Array.isArray(obj.constantinopleSectors)) {
    const cleanSectors = obj.constantinopleSectors
      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      .map((s) => s.trim().slice(0, 32))
      .slice(0, 6);
    if (cleanSectors.length > 0) ctx.constantinopleSectors = cleanSectors;
  }
  if (typeof obj.constructionProgress === 'number' && Number.isFinite(obj.constructionProgress)) {
    ctx.constructionProgress = Math.max(0, Math.min(100, Math.round(obj.constructionProgress)));
  }
  if (typeof obj.constructionProgressStart === 'number' && Number.isFinite(obj.constructionProgressStart)) {
    ctx.constructionProgressStart = Math.max(0, Math.min(100, obj.constructionProgressStart));
  }
  if (typeof obj.constructionProgressEnd === 'number' && Number.isFinite(obj.constructionProgressEnd)) {
    ctx.constructionProgressEnd = Math.max(0, Math.min(100, obj.constructionProgressEnd));
  }
  if (typeof obj.timelapseCycle === 'boolean') {
    ctx.timelapseCycle = obj.timelapseCycle;
  }
  if (typeof obj.chestOpenProgressStart === 'number' && Number.isFinite(obj.chestOpenProgressStart)) {
    ctx.chestOpenProgressStart = Math.max(0, Math.min(1, obj.chestOpenProgressStart));
  }
  if (typeof obj.chestOpenProgressEnd === 'number' && Number.isFinite(obj.chestOpenProgressEnd)) {
    ctx.chestOpenProgressEnd = Math.max(0, Math.min(1, obj.chestOpenProgressEnd));
  }
  if (typeof obj.soapSpotlightMode === 'boolean') {
    ctx.soapSpotlightMode = obj.soapSpotlightMode;
  }
  if (obj.councilMode === 'estudio' || obj.councilMode === 'diplomacia') {
    ctx.councilMode = obj.councilMode;
  }
  if (typeof obj.bathroomFaucetOn === 'boolean') {
    ctx.bathroomFaucetOn = obj.bathroomFaucetOn;
  }
  if (obj.bathroomMirrorMode === 'optimizado' || obj.bathroomMirrorMode === 'tiempo_real') {
    ctx.bathroomMirrorMode = obj.bathroomMirrorMode;
  }
  if (typeof obj.bathroomDirtyFace === 'boolean') {
    ctx.bathroomDirtyFace = obj.bathroomDirtyFace;
  }
  if (typeof obj.disableComicSparkle === 'boolean') {
    ctx.disableComicSparkle = obj.disableComicSparkle;
  }
  if (typeof obj.bathroomWaterSplash === 'boolean') {
    ctx.bathroomWaterSplash = obj.bathroomWaterSplash;
  }
  if (typeof obj.bathroomSoapFoam === 'number' && Number.isFinite(obj.bathroomSoapFoam)) {
    ctx.bathroomSoapFoam = Math.max(0, Math.min(1, obj.bathroomSoapFoam));
  }
  if (typeof obj.crowdPreset === 'string' && obj.crowdPreset.trim()) {
    ctx.crowdPreset = obj.crowdPreset.trim().slice(0, 48);
  }
  if (typeof obj.crowdCount === 'number' && Number.isFinite(obj.crowdCount)) {
    ctx.crowdCount = Math.max(1, Math.min(48, Math.round(obj.crowdCount)));
  }
  if (typeof obj.shipProgressStart === 'number' && Number.isFinite(obj.shipProgressStart)) {
    ctx.shipProgressStart = Math.max(0, Math.min(1, obj.shipProgressStart));
  }
  if (typeof obj.shipProgressEnd === 'number' && Number.isFinite(obj.shipProgressEnd)) {
    ctx.shipProgressEnd = Math.max(0, Math.min(1, obj.shipProgressEnd));
  }
  if (
    obj.lightingMood === 'golden_epic' ||
    obj.lightingMood === 'warm_dawn' ||
    obj.lightingMood === 'dramatic_spotlight' ||
    obj.lightingMood === 'bathroom_natural' ||
    obj.lightingMood === 'diplomatic_tense'
  ) {
    ctx.lightingMood = obj.lightingMood;
  }
  if (typeof obj.cameraOrbitDeg === 'number' && Number.isFinite(obj.cameraOrbitDeg)) {
    ctx.cameraOrbitDeg = Math.max(-180, Math.min(180, obj.cameraOrbitDeg));
  }
  return Object.keys(ctx).length > 0 ? ctx : undefined;
}

export function validateVideoProject(
  input: unknown
): { ok: true; project: VideoProject } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'El archivo no contiene un proyecto de video válido.' };
  }
  const obj = input as Record<string, unknown>;
  if (
    obj.format !== VIDEO_PROJECT_FORMAT ||
    (obj.schemaVersion !== 1 && obj.schemaVersion !== VIDEO_PROJECT_SCHEMA_VERSION)
  ) {
    return { ok: false, error: 'Formato o versión de proyecto de video no compatible.' };
  }
  const projectFallbackStage: VideoStageId =
    typeof obj.stage === 'string' && VALID_STAGES.has(obj.stage)
      ? (obj.stage as VideoStageId)
      : 'pedro';

  if (typeof obj.aspectRatio !== 'string' || !VALID_ASPECTS.has(obj.aspectRatio)) {
    return { ok: false, error: 'Relación de aspecto no válida (usa 16:9 o 9:16).' };
  }
  if (typeof obj.resolution !== 'string' || !VALID_RES.has(obj.resolution)) {
    return { ok: false, error: 'Resolución no válida (usa 720p o 1080p).' };
  }
  if (!Array.isArray(obj.shots) || obj.shots.length === 0) {
    return { ok: false, error: 'El proyecto debe incluir al menos una toma.' };
  }

  const shots: VideoShot[] = [];
  for (let i = 0; i < obj.shots.length; i++) {
    const raw = obj.shots[i] as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: `Toma ${i + 1} inválida.` };
    }
    if (!isValidKeyframe(raw.startCamera) || !isValidKeyframe(raw.endCamera)) {
      return { ok: false, error: `Cámara inválida en la toma ${i + 1}.` };
    }
    const dur = typeof raw.durationSec === 'number' ? raw.durationSec : NaN;
    if (!Number.isFinite(dur) || dur < 0.5 || dur > 30) {
      return { ok: false, error: `Duración inválida en la toma ${i + 1}.` };
    }
    const shotStage: VideoStageId =
      typeof raw.stage === 'string' && VALID_STAGES.has(raw.stage)
        ? (raw.stage as VideoStageId)
        : projectFallbackStage;

    const rawOverlay =
      raw.overlay && typeof raw.overlay === 'object'
        ? (raw.overlay as Partial<VideoShotOverlay>)
        : undefined;

    const sanitizedStageContext = sanitizeStageContext(raw.stageContext);

    shots.push({
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : createShotId(),
      label:
        typeof raw.label === 'string' && raw.label.trim()
          ? raw.label.trim().slice(0, 60)
          : `Toma ${i + 1}`,
      stage: shotStage,
      ...(sanitizedStageContext ? { stageContext: sanitizedStageContext } : {}),
      overlay: createDefaultShotOverlay({
        title: rawOverlay?.title,
        subtitle: rawOverlay?.subtitle,
        style: rawOverlay?.style,
        showAnatomyLabels:
          rawOverlay?.showAnatomyLabels !== undefined
            ? rawOverlay.showAnatomyLabels
            : isAnatomyVideoStage(shotStage),
      }),
      durationSec: clampShotDuration(dur),
      startCamera: cloneCameraKeyframe(raw.startCamera),
      endCamera: cloneCameraKeyframe(raw.endCamera),
      easing:
        typeof raw.easing === 'string' && VALID_EASINGS.has(raw.easing)
          ? (raw.easing as VideoEasingId)
          : 'suave',
      transition:
        typeof raw.transition === 'string' && VALID_TRANSITIONS.has(raw.transition)
          ? (raw.transition as VideoTransitionId)
          : 'corte',
      pedroPose:
        typeof raw.pedroPose === 'string' && VALID_POSES.has(raw.pedroPose)
          ? (raw.pedroPose as PedroPoseId)
          : 'relajado',
      pedroExpression:
        typeof raw.pedroExpression === 'string' && VALID_EXPRESSIONS.has(raw.pedroExpression)
          ? (raw.pedroExpression as FacialExpressionId)
          : 'neutral',
      companionAction:
        typeof raw.companionAction === 'string' && raw.companionAction.trim()
          ? (raw.companionAction as AnimaActionId)
          : 'idle',
    });
  }

  const audioObj = (obj.audio ?? {}) as Record<string, unknown>;
  const project: VideoProject = {
    format: VIDEO_PROJECT_FORMAT,
    schemaVersion: VIDEO_PROJECT_SCHEMA_VERSION,
    stage: shots[0]?.stage ?? projectFallbackStage,
    aspectRatio: obj.aspectRatio as VideoAspectRatioId,
    resolution: obj.resolution as VideoResolutionId,
    showSafeGrid: Boolean(obj.showSafeGrid),
    shots,
    audio: {
      includeAudio: audioObj.includeAudio !== false,
      syncLipSync: audioObj.syncLipSync !== false,
      audioOffsetSec:
        typeof audioObj.audioOffsetSec === 'number' && Number.isFinite(audioObj.audioOffsetSec)
          ? Math.max(0, Math.min(30, audioObj.audioOffsetSec))
          : 0,
      volume:
        typeof audioObj.volume === 'number' && Number.isFinite(audioObj.volume)
          ? Math.max(0, Math.min(1, audioObj.volume))
          : 1,
    },
  };

  return { ok: true, project };
}

export function serializeVideoProject(project: VideoProject): string {
  return JSON.stringify(project, null, 2);
}

export function parseVideoProjectJson(
  raw: string
): { ok: true; project: VideoProject } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return validateVideoProject(parsed);
  } catch {
    return { ok: false, error: 'El texto JSON del guion está dañado o incompleto.' };
  }
}

export function saveVideoProject(
  project: VideoProject,
  storage?: VideoStorageLike
): boolean {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return false;
  try {
    target.setItem(VIDEO_PROJECT_STORAGE_KEY, JSON.stringify(project));
    return true;
  } catch {
    return false;
  }
}

export function loadVideoProject(storage?: VideoStorageLike): VideoProject | null {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return null;
  try {
    const raw =
      target.getItem(VIDEO_PROJECT_STORAGE_KEY) ??
      target.getItem(LEGACY_VIDEO_PROJECT_STORAGE_KEY);
    if (!raw) return null;
    const res = parseVideoProjectJson(raw);
    return res.ok ? res.project : null;
  } catch {
    return null;
  }
}
