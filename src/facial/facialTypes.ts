/**
 * Facial Animation Engine 1.0 — Core Types & Versioned Schema
 * Framework-agnostic, zero-DOM definitions designed for reuse in ANIMA 3D Studio.
 */

export const FACIAL_ANIMATION_FORMAT = 'anima-facial-animation-config' as const;
export const FACIAL_ANIMATION_SCHEMA_VERSION = 1 as const;
export const FACIAL_ANIMATIONS_STORAGE_KEY = 'pedro_visor_facial_animations_v1';

/**
 * 15 Spanish Latin-American visemes covering silence, vowels, and visually grouped consonants.
 */
export type UniversalVisemeId =
  | 'silencio'
  | 'A'
  | 'E'
  | 'I'
  | 'O'
  | 'U'
  | 'MPB'
  | 'F'
  | 'L'
  | 'TDN'
  | 'SZ'
  | 'CH'
  | 'KGJ'
  | 'RR'
  | 'NY';

/**
 * 20 full-face emotional expressions (each drives brows, eyes, cheeks, mouth, and head posture).
 */
export type UniversalExpressionId =
  | 'neutral'
  | 'felicidad'
  | 'sonrisa_leve'
  | 'risa'
  | 'tristeza'
  | 'llanto'
  | 'enojo'
  | 'miedo'
  | 'terror'
  | 'sorpresa'
  | 'confusion'
  | 'preocupacion'
  | 'asco'
  | 'dolor'
  | 'cansancio'
  | 'aburrimiento'
  | 'verguenza'
  | 'desconfianza'
  | 'concentracion'
  | 'alivio';

/**
 * 14 complete procedural facial gestures with smooth ease-in/out envelopes.
 */
export type FacialGestureId =
  | 'reir'
  | 'sollozar'
  | 'bostezar'
  | 'suspirar'
  | 'tragar'
  | 'respirar_boca'
  | 'fruncir_ceno'
  | 'morder_labio'
  | 'inflar_mejillas'
  | 'sonreir_progresivo'
  | 'apretar_dientes'
  | 'reaccion_sorpresa'
  | 'mirar_nervioso'
  | 'cerrar_ojos_lento';

export type LipSyncModeId = 'audio_auto' | 'audio_texto' | 'manual';

export type GazeTargetKind = 'manual' | 'camara' | 'personaje' | 'objeto' | 'escenario';

export type FacialLabCameraViewId = 'primer_plano' | 'frontal' | 'tres_cuartos' | 'lateral';

export type FacialInterpolationCurve = 'suave' | 'lineal' | 'escalon';

export type FacialTrackId =
  | 'audio'
  | 'visemas'
  | 'mandibula'
  | 'expresiones'
  | 'intensidad'
  | 'ojos'
  | 'cejas'
  | 'parpadeos'
  | 'mirada'
  | 'cabeza'
  | 'gestos';

export type FacialLabDemoId =
  | 'conversacion_cotidiana'
  | 'personaje_asustado'
  | 'personaje_llorando'
  | 'explicando_entusiasmo'
  | 'conversacion_dos_personajes';

/**
 * Complete, deterministic facial pose state for ANY human character (Pedro, Elena, Daniel, Leo, Rosa, or Custom).
 * All numeric values are normalized to clear anatomical bounds.
 */
export interface UniversalFacialState {
  /** Coordinated jaw drop [0 = closed, 1 = wide open] */
  jawOpen: number;
  /** Horizontal mouth width [-1 = narrow/pursed, 0 = neutral, +1 = wide stretch] */
  mouthWidth: number;
  /** Lip funneling / rounding [0 = flat, 1 = full O/U funnel] */
  lipRound: number;
  /** Upper lip elevation [-0.35 = pressed down/tuck, 0 = neutral, 1 = raised showing upper teeth] */
  upperLipLift: number;
  /** Lower lip drop [-0.35 = tucked under upper teeth (F/bite), 0 = neutral, 1 = dropped] */
  lowerLipDrop: number;
  /** Left mouth corner elevation [-1 = frown, 0 = neutral, +1 = high smile] */
  smileL: number;
  /** Right mouth corner elevation [-1 = frown, 0 = neutral, +1 = high smile] */
  smileR: number;
  /** Left cheek elevation / fullness [-0.5 = sucked in, 0 = neutral, +1 = raised/puffed] */
  cheekL: number;
  /** Right cheek elevation / fullness [-0.5 = sucked in, 0 = neutral, +1 = raised/puffed] */
  cheekR: number;
  /** Tongue vertical height inside cavity [0 = resting floor, 1 = tip touching palate (L/T/D/N/R/Ñ)] */
  tongueHeight: number;
  /** Tongue forward protrusion [0 = resting inside, 1 = forward near teeth] */
  tongueOut: number;
  /** Left eyebrow vertical height [-1 = lowered, 0 = neutral, +1 = raised] */
  browRaiseL: number;
  /** Right eyebrow vertical height [-1 = lowered, 0 = neutral, +1 = raised] */
  browRaiseR: number;
  /** Left eyebrow tilt [-1 = inner up worried/sad, 0 = neutral, +1 = inner down angry/focused] */
  browTiltL: number;
  /** Right eyebrow tilt [-1 = inner up worried/sad, 0 = neutral, +1 = inner down angry/focused] */
  browTiltR: number;
  /** Left eye openness [0 = closed/wink, 0.5 = squint, 1 = neutral open, 1.35 = wide open surprise/terror] */
  eyeOpenL: number;
  /** Right eye openness [0 = closed/wink, 0.5 = squint, 1 = neutral open, 1.35 = wide open surprise/terror] */
  eyeOpenR: number;
  /** Left lower-lid squint / smile warmth [0..1] */
  eyeSquintL: number;
  /** Right lower-lid squint / smile warmth [0..1] */
  eyeSquintR: number;
  /** Horizontal eye gaze [-1 = character right, +1 = character left] */
  gazeX: number;
  /** Vertical eye gaze [-1 = down, +1 = up] */
  gazeY: number;
  /** Overall facial tension / jaw clench [0..1] */
  tension: number;
  /** Subtle coordinated head yaw (radians, clamped to anatomical range) */
  headYaw: number;
  /** Subtle coordinated head pitch (radians, positive = tilt down, negative = tilt up) */
  headPitch: number;
  /** Subtle coordinated head roll (radians) */
  headRoll: number;
  /** Optional lip press / bite factor [0..1] for M/P/B, F, morder labio, apretar dientes */
  lipPress: number;
  /** Optional cheek puff inflation [0..1] for inflar mejillas */
  cheekPuff: number;
  /** Optional teeth clench reveal [0..1] for apretar dientes / dolor / asco */
  teethClench: number;
}

export interface VisemeMouthShape {
  jawOpen: number;
  mouthWidth: number;
  lipRound: number;
  upperLipLift: number;
  lowerLipDrop: number;
  tongueHeight: number;
  tongueOut: number;
  lipPress: number;
}

export interface UniversalVisemeMeta {
  id: UniversalVisemeId;
  label: string;
  shortLabel: string;
  sounds: string;
  example: string;
  shape: VisemeMouthShape;
}

export interface UniversalExpressionMeta {
  id: UniversalExpressionId;
  label: string;
  shortLabel: string;
  category: 'positivas' | 'negativas' | 'neutras_cognitivas';
  description: string;
  state: Partial<UniversalFacialState>;
}

export interface FacialGestureMeta {
  id: FacialGestureId;
  label: string;
  shortLabel: string;
  defaultDurationSec: number;
  description: string;
}

export interface GazeTargetConfig {
  kind: GazeTargetKind;
  /** Target character ID when kind === 'personaje' */
  targetCharacterId?: string;
  /** Target prop/object label or ID when kind === 'objeto' */
  targetObjectId?: string;
  /** World-space position when kind === 'escenario' */
  worldPosition?: [number, number, number];
  /** Head/neck follow amount [0..1] */
  headFollow: number;
  /** Enable subtle physiological micro-saccades */
  microMovements: boolean;
  /** Enable natural automatic blinking */
  autoBlink: boolean;
}

export interface AudioLipSyncSettings {
  /** Detection sensitivity [0.3..2.2] */
  sensitivity: number;
  /** Movement intensity multiplier [0.2..1.6] */
  intensity: number;
  /** Response speed [0.3..2.0] (higher = snappier, lower = smoother) */
  responseSpeed: number;
  /** Background noise gate threshold [0.01..0.28] */
  noiseGate: number;
}

export interface FacialKeyframeBase {
  id: string;
  track: FacialTrackId;
  timeSec: number;
  durationSec: number;
  curve: FacialInterpolationCurve;
  label?: string;
}

export interface VisemeKeyframe extends FacialKeyframeBase {
  track: 'visemas';
  viseme: UniversalVisemeId;
  weight: number;
}

export interface JawKeyframe extends FacialKeyframeBase {
  track: 'mandibula';
  jawOpen: number;
}

export interface ExpressionKeyframe extends FacialKeyframeBase {
  track: 'expresiones';
  expression: UniversalExpressionId;
  secondaryExpression?: UniversalExpressionId;
  secondaryWeight?: number;
}

export interface IntensityKeyframe extends FacialKeyframeBase {
  track: 'intensidad';
  intensity: number;
}

export interface EyesKeyframe extends FacialKeyframeBase {
  track: 'ojos';
  eyeOpenL: number;
  eyeOpenR: number;
  eyeSquintL: number;
  eyeSquintR: number;
}

export interface BrowsKeyframe extends FacialKeyframeBase {
  track: 'cejas';
  browRaiseL: number;
  browRaiseR: number;
  browTiltL: number;
  browTiltR: number;
}

export interface BlinkKeyframe extends FacialKeyframeBase {
  track: 'parpadeos';
  side: 'ambos' | 'izq' | 'der';
}

export interface GazeKeyframe extends FacialKeyframeBase {
  track: 'mirada';
  gazeX: number;
  gazeY: number;
  targetKind?: GazeTargetKind;
}

export interface HeadKeyframe extends FacialKeyframeBase {
  track: 'cabeza';
  headYaw: number;
  headPitch: number;
  headRoll: number;
}

export interface GestureKeyframe extends FacialKeyframeBase {
  track: 'gestos';
  gesture: FacialGestureId;
  intensity: number;
  loop?: boolean;
}

export interface AudioMarkerKeyframe extends FacialKeyframeBase {
  track: 'audio';
  clipName: string;
  offsetSec: number;
}

export type FacialKeyframe =
  | VisemeKeyframe
  | JawKeyframe
  | ExpressionKeyframe
  | IntensityKeyframe
  | EyesKeyframe
  | BrowsKeyframe
  | BlinkKeyframe
  | GazeKeyframe
  | HeadKeyframe
  | GestureKeyframe
  | AudioMarkerKeyframe;

export interface FacialAudioReference {
  /** File name or label (e.g. 'dialogo-elena.wav') */
  label: string;
  /** Duration in seconds */
  durationSec: number;
  /** Offset in seconds relative to timeline t=0 */
  offsetSec: number;
  /** True when generated by built-in synthetic demo voice */
  isSyntheticDemo: boolean;
  /** Optional MIME type when bundled for portable export */
  mimeType?: string;
  /** Optional base64 payload when exported as a portable bundle */
  embeddedBase64?: string;
}

/**
 * Versioned, portable configuration for a single character's facial animation performance.
 */
export interface FacialAnimationConfig {
  format: typeof FACIAL_ANIMATION_FORMAT;
  schemaVersion: typeof FACIAL_ANIMATION_SCHEMA_VERSION;
  id: string;
  name: string;
  characterId: string;
  durationSec: number;
  createdAt: string;
  updatedAt: string;
  lipSyncMode: LipSyncModeId;
  transcript: string;
  primaryExpression: UniversalExpressionId;
  expressionIntensity: number;
  secondaryExpression: UniversalExpressionId;
  secondaryWeight: number;
  gazeTarget: GazeTargetConfig;
  audioSettings: AudioLipSyncSettings;
  audioRef: FacialAudioReference | null;
  manualOffsets: Partial<UniversalFacialState>;
  keyframes: FacialKeyframe[];
}

/**
 * Multi-character facial scene container (e.g. Daniel & Elena speaking in turn with independent states).
 */
export interface MultiCharacterDialogueConfig {
  id: string;
  name: string;
  description: string;
  durationSec: number;
  actors: FacialAnimationConfig[];
}

export function clampFacial(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function createNeutralUniversalFacialState(): UniversalFacialState {
  return {
    jawOpen: 0,
    mouthWidth: 0,
    lipRound: 0,
    upperLipLift: 0,
    lowerLipDrop: 0,
    smileL: 0.08,
    smileR: 0.08,
    cheekL: 0,
    cheekR: 0,
    tongueHeight: 0,
    tongueOut: 0,
    browRaiseL: 0,
    browRaiseR: 0,
    browTiltL: 0,
    browTiltR: 0,
    eyeOpenL: 1,
    eyeOpenR: 1,
    eyeSquintL: 0.04,
    eyeSquintR: 0.04,
    gazeX: 0,
    gazeY: 0,
    tension: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    lipPress: 0,
    cheekPuff: 0,
    teethClench: 0,
  };
}

export function createDefaultAudioLipSyncSettings(): AudioLipSyncSettings {
  return {
    sensitivity: 1.0,
    intensity: 1.0,
    responseSpeed: 1.0,
    noiseGate: 0.055,
  };
}

export function createDefaultGazeTarget(): GazeTargetConfig {
  return {
    kind: 'manual',
    headFollow: 0.42,
    microMovements: true,
    autoBlink: true,
  };
}
