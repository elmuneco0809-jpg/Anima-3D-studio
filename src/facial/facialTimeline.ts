import {
  clampFacial,
  createDefaultAudioLipSyncSettings,
  createDefaultGazeTarget,
  createNeutralUniversalFacialState,
  FACIAL_ANIMATION_FORMAT,
  FACIAL_ANIMATION_SCHEMA_VERSION,
  FACIAL_ANIMATIONS_STORAGE_KEY,
  type AudioMarkerKeyframe,
  type BlinkKeyframe,
  type BrowsKeyframe,
  type ExpressionKeyframe,
  type EyesKeyframe,
  type FacialAnimationConfig,
  type FacialGestureId,
  type FacialInterpolationCurve,
  type FacialKeyframe,
  type FacialTrackId,
  type GazeKeyframe,
  type GestureKeyframe,
  type HeadKeyframe,
  type IntensityKeyframe,
  type JawKeyframe,
  type LipSyncModeId,
  type UniversalExpressionId,
  type UniversalFacialState,
  type UniversalVisemeId,
  type VisemeKeyframe,
  type VisemeMouthShape,
} from './facialTypes';
import {
  clampUniversalFacialState,
  composeExpressionBlend,
  evaluateFacialGestureDelta,
  FACIAL_GESTURE_ORDER,
  UNIVERSAL_EXPRESSION_ORDER,
  UNIVERSAL_VISEME_CATALOG,
  UNIVERSAL_VISEME_ORDER,
} from './facialCatalog';
import {
  evaluateAcousticLipSyncAtTime,
  type RichAudioAnalysisTrack,
} from './facialAudioAnalyzer';

export const FACIAL_TRACK_META: readonly {
  id: FacialTrackId;
  label: string;
  shortLabel: string;
  color: string;
}[] = [
  { id: 'audio', label: 'Audio', shortLabel: 'Audio', color: '#ea580c' },
  { id: 'visemas', label: 'Visemas', shortLabel: 'Visemas', color: '#f97316' },
  { id: 'mandibula', label: 'Mandíbula', shortLabel: 'Mandíb.', color: '#d97706' },
  { id: 'expresiones', label: 'Expresiones', shortLabel: 'Emoción', color: '#e11d48' },
  { id: 'intensidad', label: 'Intensidad emocional', shortLabel: 'Intens.', color: '#db2777' },
  { id: 'ojos', label: 'Ojos', shortLabel: 'Ojos', color: '#2563eb' },
  { id: 'cejas', label: 'Cejas', shortLabel: 'Cejas', color: '#7c3aed' },
  { id: 'parpadeos', label: 'Parpadeos', shortLabel: 'Parpad.', color: '#0284c7' },
  { id: 'mirada', label: 'Mirada', shortLabel: 'Mirada', color: '#0d9488' },
  { id: 'cabeza', label: 'Cabeza', shortLabel: 'Cabeza', color: '#475569' },
  { id: 'gestos', label: 'Gestos especiales', shortLabel: 'Gestos', color: '#16a34a' },
];

export interface FacialStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface EvaluateFacialOptions {
  /** Acoustic track for Mode A (or fallback when playing audio) */
  audioTrack?: RichAudioAnalysisTrack | null;
  /** Optional world-space gaze vector override already computed from target (character/camera/object/point) */
  resolvedGazeOverride?: { gazeX: number; gazeY: number; headYaw: number; headPitch: number } | null;
  /** Live active one-shot or looping gesture preview outside timeline keyframes */
  liveGesture?: {
    id: FacialGestureId;
    localTimeSec: number;
    durationSec: number;
    loop: boolean;
    intensity: number;
  } | null;
  /** Live manual blink trigger weight [0..1] */
  liveBlinkWeight?: number;
  /** Direct preview viseme override (when user clicks a viseme pad in Boca tab while paused) */
  livePreviewViseme?: UniversalVisemeId | null;
  /** If true, returns strict neutral face (for A/B neutral comparison mode) */
  compareNeutral?: boolean;
}

export interface EvaluatedFacialResult {
  state: UniversalFacialState;
  activeViseme: UniversalVisemeId;
  activeExpression: UniversalExpressionId;
  activeAudioLevel: number;
}

function applyCurve(t: number, curve: FacialInterpolationCurve): number {
  const c = clampFacial(t, 0, 1);
  if (curve === 'escalon') return c < 1 ? 0 : 1;
  if (curve === 'lineal') return c;
  // Smooth Hermite cubic ease-in-out
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getSortedTrackKeyframes<T extends FacialKeyframe>(
  keyframes: readonly FacialKeyframe[],
  track: T['track']
): T[] {
  return (keyframes.filter((k) => k.track === track) as T[]).sort((a, b) => a.timeSec - b.timeSec);
}

/**
 * Deterministic physiological auto-blink evaluated purely from timestamp `timeSec`
 * (so scrubbing always gives reproducible natural blinks!).
 */
export function evaluateDeterministicAutoBlink(timeSec: number, seedOffset = 0): number {
  const period = 3.85;
  const shifted = Math.max(0, timeSec + seedOffset);
  const phase = shifted % period;
  const blinkCenter = 2.9;
  const halfDur = 0.085;
  const dist = Math.abs(phase - blinkCenter);
  if (dist >= halfDur) return 0;
  const u = 1 - dist / halfDur;
  return u * u * (3 - 2 * u);
}

/**
 * Deterministic subtle eye micro-saccades for lifelike realism without jitter.
 */
export function evaluateEyeMicroMovements(timeSec: number, seedOffset = 0): { dx: number; dy: number } {
  const t = timeSec + seedOffset;
  const dx = Math.sin(t * 1.37) * 0.04 + Math.sin(t * 3.11 + 1.2) * 0.02;
  const dy = Math.cos(t * 1.13 + 0.4) * 0.025 + Math.sin(t * 2.63) * 0.014;
  return { dx, dy };
}

/**
 * Computes anatomical gazeX/gazeY + coordinated subtle headYaw/headPitch from character head
 * world position/forward toward any target world position (Camera, Other Character, Object, Stage Point).
 * Never produces cross-eyed rotations or impossible angles.
 */
export function computeGazeToWorldTarget(
  headWorldPos: [number, number, number],
  characterYawRad: number,
  targetWorldPos: [number, number, number],
  headFollow = 0.45
): { gazeX: number; gazeY: number; headYaw: number; headPitch: number } {
  const dx = targetWorldPos[0] - headWorldPos[0];
  const dy = targetWorldPos[1] - headWorldPos[1];
  const dz = targetWorldPos[2] - headWorldPos[2];

  // Transform world delta into character local space (character faces +Z when yaw = 0)
  const cosY = Math.cos(-characterYawRad);
  const sinY = Math.sin(-characterYawRad);
  const localX = dx * cosY + dz * sinY;
  const localZ = -dx * sinY + dz * cosY;
  const horiz = Math.max(0.05, Math.hypot(localX, localZ));

  // Only track cleanly within a comfortable frontal cone (±85 deg)
  const rawYaw = Math.atan2(localX, Math.max(0.08, localZ));
  const clampedYaw = clampFacial(rawYaw, -1.15, 1.15);
  const rawPitch = Math.atan2(dy, horiz);
  const clampedPitch = clampFacial(rawPitch, -0.58, 0.58);

  const follow = clampFacial(headFollow, 0, 1);
  const headYaw = clampFacial(clampedYaw * 0.44 * follow, -0.42, 0.42);
  const headPitch = clampFacial(-clampedPitch * 0.36 * follow, -0.26, 0.28);

  const remainingYaw = clampedYaw - headYaw;
  const remainingPitch = clampedPitch + headPitch;

  const gazeX = clampFacial(remainingYaw / 0.55, -1, 1);
  const gazeY = clampFacial(remainingPitch / 0.42, -1, 1);

  return { gazeX, gazeY, headYaw, headPitch };
}

function evaluateVisemeTrackAtTime(
  frames: readonly VisemeKeyframe[],
  timeSec: number
): { active: boolean; viseme: UniversalVisemeId; shape: VisemeMouthShape } {
  const silent = UNIVERSAL_VISEME_CATALOG.silencio.shape;
  if (frames.length === 0) {
    return { active: false, viseme: 'silencio', shape: { ...silent } };
  }

  // Smooth co-articulation blend window between adjacent visemes (55 ms)
  const blendWindow = 0.055;
  let totalWeight = 0;
  const acc: VisemeMouthShape = {
    jawOpen: 0,
    mouthWidth: 0,
    lipRound: 0,
    upperLipLift: 0,
    lowerLipDrop: 0,
    tongueHeight: 0,
    tongueOut: 0,
    lipPress: 0,
  };
  let dominant: UniversalVisemeId = 'silencio';
  let dominantW = 0;

  for (const kf of frames) {
    const start = kf.timeSec;
    const end = kf.timeSec + Math.max(0.04, kf.durationSec);
    if (timeSec < start - blendWindow || timeSec > end + blendWindow) continue;

    let env = 1;
    if (kf.curve !== 'escalon') {
      if (timeSec < start) {
        env = applyCurve((timeSec - (start - blendWindow)) / blendWindow, kf.curve);
      } else if (timeSec > end) {
        env = 1 - applyCurve((timeSec - end) / blendWindow, kf.curve);
      }
    } else if (timeSec < start || timeSec > end) {
      env = 0;
    }

    const w = env * clampFacial(kf.weight, 0, 1);
    if (w <= 0.001) continue;
    const shape = UNIVERSAL_VISEME_CATALOG[kf.viseme]?.shape ?? silent;

    acc.jawOpen += shape.jawOpen * w;
    acc.mouthWidth += shape.mouthWidth * w;
    acc.lipRound += shape.lipRound * w;
    acc.upperLipLift += shape.upperLipLift * w;
    acc.lowerLipDrop += shape.lowerLipDrop * w;
    acc.tongueHeight += shape.tongueHeight * w;
    acc.tongueOut += shape.tongueOut * w;
    acc.lipPress += shape.lipPress * w;
    totalWeight += w;

    if (w > dominantW) {
      dominantW = w;
      dominant = kf.viseme;
    }
  }

  if (totalWeight <= 0.001) {
    return { active: false, viseme: 'silencio', shape: { ...silent } };
  }

  const inv = totalWeight > 1 ? 1 / totalWeight : 1;
  return {
    active: true,
    viseme: dominant,
    shape: {
      jawOpen: clampFacial(acc.jawOpen * inv, 0, 1),
      mouthWidth: clampFacial(acc.mouthWidth * inv, -1, 1),
      lipRound: clampFacial(acc.lipRound * inv, 0, 1),
      upperLipLift: clampFacial(acc.upperLipLift * inv, -0.35, 1),
      lowerLipDrop: clampFacial(acc.lowerLipDrop * inv, -0.35, 1),
      tongueHeight: clampFacial(acc.tongueHeight * inv, 0, 1),
      tongueOut: clampFacial(acc.tongueOut * inv, 0, 1),
      lipPress: clampFacial(acc.lipPress * inv, 0, 1),
    },
  };
}

function sampleScalarTrack<T extends FacialKeyframe>(
  frames: readonly T[],
  timeSec: number,
  extractor: (kf: T) => number,
  fallback: number
): number {
  if (frames.length === 0) return fallback;
  if (timeSec <= frames[0].timeSec) return extractor(frames[0]);
  for (let i = 0; i < frames.length; i++) {
    const cur = frames[i];
    const next = frames[i + 1];
    if (!next) return extractor(cur);
    const holdEnd = Math.min(next.timeSec, cur.timeSec + Math.max(0, cur.durationSec * 0.6));
    if (timeSec <= holdEnd) return extractor(cur);
    if (timeSec <= next.timeSec) {
      const span = Math.max(0.001, next.timeSec - holdEnd);
      const t = applyCurve((timeSec - holdEnd) / span, cur.curve);
      return lerp(extractor(cur), extractor(next), t);
    }
  }
  return extractor(frames[frames.length - 1]);
}

/**
 * Pure, deterministic facial evaluator at ANY exact timestamp `timeSec`.
 * Combines:
 * 1. Base emotional expression + dual-emotion blend (from keyframe track or config defaults)
 * 2. Manual regional offsets (mouth, brows, eyes, cheeks, tongue, tension, head)
 * 3. Active Lip-Sync (Mode A acoustic audio, Mode B transcript visemes, or Mode C manual visemes)
 *    while preserving emotional expression in upper face & mouth corners!
 * 4. Independent timeline tracks: mandibula, ojos, cejas, parpadeos, mirada, cabeza, gestos
 * 5. Gaze target solver (camera / character / object / stage) + auto-blink + micro-movements
 */
export function evaluateFacialPerformanceAtTime(
  config: FacialAnimationConfig,
  rawTimeSec: number,
  options: EvaluateFacialOptions = {}
): EvaluatedFacialResult {
  if (options.compareNeutral) {
    return {
      state: createNeutralUniversalFacialState(),
      activeViseme: 'silencio',
      activeExpression: 'neutral',
      activeAudioLevel: 0,
    };
  }

  const timeSec = Math.max(0, Number.isFinite(rawTimeSec) ? rawTimeSec : 0);

  // 1. Intensity track (or config default)
  const intensityFrames = getSortedTrackKeyframes<IntensityKeyframe>(config.keyframes, 'intensidad');
  const activeIntensity = sampleScalarTrack(
    intensityFrames,
    timeSec,
    (k) => k.intensity,
    config.expressionIntensity
  );

  // 2. Expression track (smooth crossfade between expression keyframes)
  const exprFrames = getSortedTrackKeyframes<ExpressionKeyframe>(config.keyframes, 'expresiones');
  let activeExpression: UniversalExpressionId = config.primaryExpression;
  let state: UniversalFacialState;

  if (exprFrames.length === 0) {
    state = composeExpressionBlend(
      config.primaryExpression,
      activeIntensity,
      config.secondaryExpression,
      config.secondaryWeight
    );
  } else if (timeSec <= exprFrames[0].timeSec) {
    const f0 = exprFrames[0];
    activeExpression = f0.expression;
    state = composeExpressionBlend(
      f0.expression,
      activeIntensity,
      f0.secondaryExpression ?? 'neutral',
      f0.secondaryWeight ?? 0
    );
  } else {
    let idx = exprFrames.length - 1;
    for (let i = 0; i < exprFrames.length - 1; i++) {
      if (timeSec < exprFrames[i + 1].timeSec) {
        idx = i;
        break;
      }
    }
    const cur = exprFrames[idx];
    const next = exprFrames[idx + 1];
    activeExpression = cur.expression;
    const curState = composeExpressionBlend(
      cur.expression,
      activeIntensity,
      cur.secondaryExpression ?? 'neutral',
      cur.secondaryWeight ?? 0
    );
    if (next) {
      const holdEnd = Math.min(next.timeSec, cur.timeSec + Math.max(0.05, cur.durationSec * 0.72));
      if (timeSec > holdEnd) {
        const span = Math.max(0.001, next.timeSec - holdEnd);
        const t = applyCurve((timeSec - holdEnd) / span, cur.curve);
        const nextState = composeExpressionBlend(
          next.expression,
          activeIntensity,
          next.secondaryExpression ?? 'neutral',
          next.secondaryWeight ?? 0
        );
        const keys = Object.keys(curState) as (keyof UniversalFacialState)[];
        for (const k of keys) {
          curState[k] = lerp(curState[k], nextState[k], t);
        }
        if (t > 0.5) activeExpression = next.expression;
      }
    }
    state = curState;
  }

  // 3. Apply user manual regional offsets (from Boca / Ojos / Cejas sliders)
  const offsets = config.manualOffsets;
  if (offsets) {
    const keys = Object.keys(offsets) as (keyof UniversalFacialState)[];
    for (const k of keys) {
      const val = offsets[k];
      if (typeof val === 'number' && Number.isFinite(val)) {
        state[k] += val;
      }
    }
  }

  // 4. Lip-Sync & Viseme layer (coexists cleanly with emotion — brows, eyes, smile corners preserved!)
  const visemeFrames = getSortedTrackKeyframes<VisemeKeyframe>(config.keyframes, 'visemas');
  let activeViseme: UniversalVisemeId = 'silencio';
  let activeAudioLevel = 0;

  const audioOffset = config.audioRef?.offsetSec ?? 0;
  const audioSample =
    options.audioTrack && timeSec >= audioOffset
      ? evaluateAcousticLipSyncAtTime(options.audioTrack, timeSec - audioOffset, config.audioSettings)
      : null;

  if (audioSample) {
    activeAudioLevel = audioSample.level;
  }

  if (options.livePreviewViseme && options.livePreviewViseme !== 'silencio') {
    const shape = UNIVERSAL_VISEME_CATALOG[options.livePreviewViseme].shape;
    activeViseme = options.livePreviewViseme;
    blendSpeechMouthIntoState(state, shape, 1.0);
  } else if (config.lipSyncMode === 'audio_auto' && audioSample && audioSample.active) {
    activeViseme = audioSample.visemeHint;
    blendSpeechMouthIntoState(state, audioSample.shape, 1.0);
  } else {
    // Mode B (audio_texto) or Mode C (manual): evaluate editable viseme keyframe track
    const visEval = evaluateVisemeTrackAtTime(visemeFrames, timeSec);
    if (visEval.active) {
      activeViseme = visEval.viseme;
      // In Mode B, if real audio track is loaded, subtly modulate jaw amplitude with acoustic energy
      // while keeping transcript viseme articulation intact even when scrubbing without audio!
      const ampScale =
        config.lipSyncMode === 'audio_texto' && audioSample && audioSample.active
          ? clampFacial(0.72 + audioSample.level * 0.45, 0.55, 1.15)
          : 1.0;
      blendSpeechMouthIntoState(
        state,
        {
          ...visEval.shape,
          jawOpen: clampFacial(visEval.shape.jawOpen * ampScale, 0, 1),
        },
        1.0
      );
    } else if (config.lipSyncMode === 'audio_texto' && audioSample && audioSample.active) {
      activeViseme = audioSample.visemeHint;
      blendSpeechMouthIntoState(state, audioSample.shape, 1.0);
    }
  }

  // 5. Mandibula override track
  const jawFrames = getSortedTrackKeyframes<JawKeyframe>(config.keyframes, 'mandibula');
  if (jawFrames.length > 0) {
    const jawVal = sampleScalarTrack(jawFrames, timeSec, (k) => k.jawOpen, state.jawOpen);
    state.jawOpen = Math.max(state.jawOpen, jawVal);
  }

  // 6. Cejas track
  const browFrames = getSortedTrackKeyframes<BrowsKeyframe>(config.keyframes, 'cejas');
  if (browFrames.length > 0) {
    state.browRaiseL += sampleScalarTrack(browFrames, timeSec, (k) => k.browRaiseL, 0);
    state.browRaiseR += sampleScalarTrack(browFrames, timeSec, (k) => k.browRaiseR, 0);
    state.browTiltL += sampleScalarTrack(browFrames, timeSec, (k) => k.browTiltL, 0);
    state.browTiltR += sampleScalarTrack(browFrames, timeSec, (k) => k.browTiltR, 0);
  }

  // 7. Ojos track
  const eyeFrames = getSortedTrackKeyframes<EyesKeyframe>(config.keyframes, 'ojos');
  if (eyeFrames.length > 0) {
    state.eyeOpenL = sampleScalarTrack(eyeFrames, timeSec, (k) => k.eyeOpenL, state.eyeOpenL);
    state.eyeOpenR = sampleScalarTrack(eyeFrames, timeSec, (k) => k.eyeOpenR, state.eyeOpenR);
    state.eyeSquintL = sampleScalarTrack(eyeFrames, timeSec, (k) => k.eyeSquintL, state.eyeSquintL);
    state.eyeSquintR = sampleScalarTrack(eyeFrames, timeSec, (k) => k.eyeSquintR, state.eyeSquintR);
  }

  // 8. Mirada track + Gaze Target solver + subtle micro-saccades
  const gazeFrames = getSortedTrackKeyframes<GazeKeyframe>(config.keyframes, 'mirada');
  if (gazeFrames.length > 0) {
    state.gazeX += sampleScalarTrack(gazeFrames, timeSec, (k) => k.gazeX, 0);
    state.gazeY += sampleScalarTrack(gazeFrames, timeSec, (k) => k.gazeY, 0);
  }
  if (options.resolvedGazeOverride) {
    state.gazeX = options.resolvedGazeOverride.gazeX;
    state.gazeY = options.resolvedGazeOverride.gazeY;
    state.headYaw += options.resolvedGazeOverride.headYaw;
    state.headPitch += options.resolvedGazeOverride.headPitch;
  }
  if (config.gazeTarget.microMovements) {
    const seed = hashStringToOffset(config.characterId);
    const micro = evaluateEyeMicroMovements(timeSec, seed);
    state.gazeX += micro.dx;
    state.gazeY += micro.dy;
  }

  // 9. Cabeza track
  const headFrames = getSortedTrackKeyframes<HeadKeyframe>(config.keyframes, 'cabeza');
  if (headFrames.length > 0) {
    state.headYaw += sampleScalarTrack(headFrames, timeSec, (k) => k.headYaw, 0);
    state.headPitch += sampleScalarTrack(headFrames, timeSec, (k) => k.headPitch, 0);
    state.headRoll += sampleScalarTrack(headFrames, timeSec, (k) => k.headRoll, 0);
  }

  // 10. Gestos especiales track + live gesture preview
  const gestureFrames = getSortedTrackKeyframes<GestureKeyframe>(config.keyframes, 'gestos');
  for (const gk of gestureFrames) {
    const localT = timeSec - gk.timeSec;
    if (localT >= 0 && (gk.loop || localT <= gk.durationSec)) {
      const delta = evaluateFacialGestureDelta(gk.gesture, localT, gk.durationSec, Boolean(gk.loop), gk.intensity);
      applyAdditiveDelta(state, delta);
    }
  }
  if (options.liveGesture) {
    const lg = options.liveGesture;
    const delta = evaluateFacialGestureDelta(lg.id, lg.localTimeSec, lg.durationSec, lg.loop, lg.intensity);
    applyAdditiveDelta(state, delta);
  }

  // 11. Parpadeos track + automatic blink + manual blink trigger
  const blinkFrames = getSortedTrackKeyframes<BlinkKeyframe>(config.keyframes, 'parpadeos');
  let blinkL = 0;
  let blinkR = 0;
  for (const bk of blinkFrames) {
    const localT = timeSec - bk.timeSec;
    const dur = Math.max(0.08, bk.durationSec);
    if (localT >= 0 && localT <= dur) {
      const u = Math.sin((localT / dur) * Math.PI);
      const w = u * u;
      if (bk.side === 'ambos' || bk.side === 'izq') blinkL = Math.max(blinkL, w);
      if (bk.side === 'ambos' || bk.side === 'der') blinkR = Math.max(blinkR, w);
    }
  }
  if (config.gazeTarget.autoBlink) {
    const autoB = evaluateDeterministicAutoBlink(timeSec, hashStringToOffset(config.characterId));
    blinkL = Math.max(blinkL, autoB);
    blinkR = Math.max(blinkR, autoB);
  }
  if (options.liveBlinkWeight && options.liveBlinkWeight > 0) {
    blinkL = Math.max(blinkL, options.liveBlinkWeight);
    blinkR = Math.max(blinkR, options.liveBlinkWeight);
  }
  state.eyeOpenL *= 1 - clampFacial(blinkL, 0, 1);
  state.eyeOpenR *= 1 - clampFacial(blinkR, 0, 1);

  return {
    state: clampUniversalFacialState(state),
    activeViseme,
    activeExpression,
    activeAudioLevel,
  };
}

/**
 * Coexistence blender: lets speech visemes drive jaw, lip rounding, tongue, and upper/lower lip
 * while preserving the character's underlying emotion (smile/frown corners, cheeks, brows, eyes).
 */
function blendSpeechMouthIntoState(
  state: UniversalFacialState,
  vis: VisemeMouthShape,
  weight: number
): void {
  const w = clampFacial(weight, 0, 1);
  if (w <= 0) return;
  // Blend jaw cleanly (speech drives articulation; emotion's baseline mouth tension stays felt in corners)
  state.jawOpen = lerp(state.jawOpen, vis.jawOpen, w);
  state.mouthWidth = clampFacial(state.mouthWidth * 0.42 + vis.mouthWidth * 0.85 * w, -1, 1);
  state.lipRound = clampFacial(Math.max(state.lipRound * 0.35, vis.lipRound * w), 0, 1);
  state.upperLipLift = clampFacial(state.upperLipLift * 0.45 + vis.upperLipLift * 0.85 * w, -0.35, 1);
  state.lowerLipDrop = clampFacial(state.lowerLipDrop * 0.45 + vis.lowerLipDrop * 0.85 * w, -0.35, 1);
  state.tongueHeight = clampFacial(Math.max(state.tongueHeight, vis.tongueHeight * w), 0, 1);
  state.tongueOut = clampFacial(Math.max(state.tongueOut, vis.tongueOut * w), 0, 1);
  state.lipPress = clampFacial(Math.max(state.lipPress * 0.4, vis.lipPress * w), 0, 1);
}

function applyAdditiveDelta(state: UniversalFacialState, delta: Partial<UniversalFacialState>): void {
  const keys = Object.keys(delta) as (keyof UniversalFacialState)[];
  for (const k of keys) {
    const v = delta[k];
    if (typeof v === 'number' && Number.isFinite(v)) {
      state[k] += v;
    }
  }
}

function hashStringToOffset(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) % 1000;
  }
  return (h / 1000) * 3.1;
}

// ============================================================================
// KEYFRAME IMMUTABLE EDITORS (ADD / MOVE / DUPLICATE / RESIZE / DELETE)
// ============================================================================

let kfCounter = 1;
export function createFacialKeyframeId(track: FacialTrackId): string {
  kfCounter += 1;
  return `fkf-${track}-${Date.now().toString(36)}-${kfCounter}`;
}

export function addFacialKeyframe(
  config: FacialAnimationConfig,
  kf: FacialKeyframe
): FacialAnimationConfig {
  const clampedTime = clampFacial(kf.timeSec, 0, Math.max(0.5, config.durationSec));
  const nextKf = { ...kf, timeSec: Number(clampedTime.toFixed(3)) } as FacialKeyframe;
  return {
    ...config,
    updatedAt: new Date().toISOString(),
    keyframes: [...config.keyframes, nextKf].sort((a, b) => a.timeSec - b.timeSec),
  };
}

export function updateFacialKeyframe(
  config: FacialAnimationConfig,
  keyframeId: string,
  patch: Partial<FacialKeyframe>
): FacialAnimationConfig {
  return {
    ...config,
    updatedAt: new Date().toISOString(),
    keyframes: config.keyframes
      .map((kf) => {
        if (kf.id !== keyframeId) return kf;
        const merged = { ...kf, ...patch } as FacialKeyframe;
        merged.timeSec = Number(clampFacial(merged.timeSec, 0, Math.max(0.5, config.durationSec)).toFixed(3));
        merged.durationSec = Number(clampFacial(merged.durationSec, 0.05, config.durationSec).toFixed(3));
        return merged;
      })
      .sort((a, b) => a.timeSec - b.timeSec),
  };
}

export function duplicateFacialKeyframe(
  config: FacialAnimationConfig,
  keyframeId: string
): { config: FacialAnimationConfig; duplicatedId: string | null } {
  const found = config.keyframes.find((k) => k.id === keyframeId);
  if (!found) return { config, duplicatedId: null };
  const newId = createFacialKeyframeId(found.track);
  const offset = Math.min(config.durationSec - 0.1, found.timeSec + Math.max(0.25, found.durationSec + 0.08));
  const copy = {
    ...found,
    id: newId,
    timeSec: Number(Math.max(0, offset).toFixed(3)),
  } as FacialKeyframe;
  return {
    config: addFacialKeyframe(config, copy),
    duplicatedId: newId,
  };
}

export function deleteFacialKeyframe(
  config: FacialAnimationConfig,
  keyframeId: string
): FacialAnimationConfig {
  return {
    ...config,
    updatedAt: new Date().toISOString(),
    keyframes: config.keyframes.filter((k) => k.id !== keyframeId),
  };
}

// ============================================================================
// VALIDATION, SERIALIZATION, PORTABLE BUNDLE & STORAGE PERSISTENCE
// ============================================================================

const VALID_TRACKS = new Set<string>(FACIAL_TRACK_META.map((t) => t.id));
const VALID_VISEMES = new Set<string>(UNIVERSAL_VISEME_ORDER);
const VALID_EXPRESSIONS = new Set<string>(UNIVERSAL_EXPRESSION_ORDER);
const VALID_GESTURES = new Set<string>(FACIAL_GESTURE_ORDER);
const VALID_CURVES = new Set<string>(['suave', 'lineal', 'escalon']);
const VALID_MODES = new Set<string>(['audio_auto', 'audio_texto', 'manual']);
const VALID_GAZE_KINDS = new Set<string>(['manual', 'camara', 'personaje', 'objeto', 'escenario']);

export function cloneFacialAnimationConfig(config: FacialAnimationConfig): FacialAnimationConfig {
  return {
    ...config,
    gazeTarget: {
      ...config.gazeTarget,
      ...(config.gazeTarget.worldPosition
        ? {
            worldPosition: [
              config.gazeTarget.worldPosition[0],
              config.gazeTarget.worldPosition[1],
              config.gazeTarget.worldPosition[2],
            ],
          }
        : {}),
    },
    audioSettings: { ...config.audioSettings },
    audioRef: config.audioRef ? { ...config.audioRef } : null,
    manualOffsets: { ...config.manualOffsets },
    keyframes: config.keyframes.map((k) => ({ ...k })) as FacialKeyframe[],
  };
}

export function validateFacialAnimationConfig(
  input: unknown
): { ok: true; config: FacialAnimationConfig } | { ok: false; error: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'El archivo no contiene una actuación facial JSON válida.' };
  }
  const obj = input as Record<string, unknown>;
  if (obj.format !== FACIAL_ANIMATION_FORMAT || obj.schemaVersion !== FACIAL_ANIMATION_SCHEMA_VERSION) {
    return { ok: false, error: 'Formato o versión de FacialAnimationConfig no compatible.' };
  }
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 60) : 'Actuación importada';
  const characterId = typeof obj.characterId === 'string' && obj.characterId.trim() ? obj.characterId.trim() : 'pedro';
  const durationSec =
    typeof obj.durationSec === 'number' && Number.isFinite(obj.durationSec)
      ? clampFacial(obj.durationSec, 1, 120)
      : 6;

  const lipSyncMode: LipSyncModeId =
    typeof obj.lipSyncMode === 'string' && VALID_MODES.has(obj.lipSyncMode)
      ? (obj.lipSyncMode as LipSyncModeId)
      : 'manual';

  const primaryExpression: UniversalExpressionId =
    typeof obj.primaryExpression === 'string' && VALID_EXPRESSIONS.has(obj.primaryExpression)
      ? (obj.primaryExpression as UniversalExpressionId)
      : 'neutral';
  const secondaryExpression: UniversalExpressionId =
    typeof obj.secondaryExpression === 'string' && VALID_EXPRESSIONS.has(obj.secondaryExpression)
      ? (obj.secondaryExpression as UniversalExpressionId)
      : 'neutral';

  const rawGaze = (obj.gazeTarget ?? {}) as Record<string, unknown>;
  const gazeTarget = {
    ...createDefaultGazeTarget(),
    kind:
      typeof rawGaze.kind === 'string' && VALID_GAZE_KINDS.has(rawGaze.kind)
        ? (rawGaze.kind as FacialAnimationConfig['gazeTarget']['kind'])
        : 'manual',
    targetCharacterId: typeof rawGaze.targetCharacterId === 'string' ? rawGaze.targetCharacterId : undefined,
    targetObjectId: typeof rawGaze.targetObjectId === 'string' ? rawGaze.targetObjectId : undefined,
    worldPosition:
      Array.isArray(rawGaze.worldPosition) &&
      rawGaze.worldPosition.length === 3 &&
      rawGaze.worldPosition.every((n) => typeof n === 'number' && Number.isFinite(n))
        ? ([rawGaze.worldPosition[0], rawGaze.worldPosition[1], rawGaze.worldPosition[2]] as [number, number, number])
        : undefined,
    headFollow:
      typeof rawGaze.headFollow === 'number' && Number.isFinite(rawGaze.headFollow)
        ? clampFacial(rawGaze.headFollow, 0, 1)
        : 0.42,
    microMovements: rawGaze.microMovements !== false,
    autoBlink: rawGaze.autoBlink !== false,
  };

  const rawAudioSet = (obj.audioSettings ?? {}) as Record<string, unknown>;
  const audioSettings = {
    ...createDefaultAudioLipSyncSettings(),
    sensitivity:
      typeof rawAudioSet.sensitivity === 'number' ? clampFacial(rawAudioSet.sensitivity, 0.25, 2.5) : 1.0,
    intensity:
      typeof rawAudioSet.intensity === 'number' ? clampFacial(rawAudioSet.intensity, 0.1, 1.8) : 1.0,
    responseSpeed:
      typeof rawAudioSet.responseSpeed === 'number' ? clampFacial(rawAudioSet.responseSpeed, 0.25, 2.4) : 1.0,
    noiseGate:
      typeof rawAudioSet.noiseGate === 'number' ? clampFacial(rawAudioSet.noiseGate, 0.005, 0.45) : 0.055,
  };

  let audioRef: FacialAnimationConfig['audioRef'] = null;
  if (obj.audioRef && typeof obj.audioRef === 'object') {
    const ar = obj.audioRef as Record<string, unknown>;
    if (typeof ar.label === 'string' && ar.label.trim()) {
      audioRef = {
        label: ar.label.trim().slice(0, 80),
        durationSec: typeof ar.durationSec === 'number' ? Math.max(0, ar.durationSec) : durationSec,
        offsetSec: typeof ar.offsetSec === 'number' ? Math.max(0, ar.offsetSec) : 0,
        isSyntheticDemo: Boolean(ar.isSyntheticDemo),
        ...(typeof ar.mimeType === 'string' ? { mimeType: ar.mimeType } : {}),
        ...(typeof ar.embeddedBase64 === 'string' ? { embeddedBase64: ar.embeddedBase64 } : {}),
      };
    }
  }

  const keyframes: FacialKeyframe[] = [];
  if (Array.isArray(obj.keyframes)) {
    for (const raw of obj.keyframes) {
      if (!raw || typeof raw !== 'object') continue;
      const k = raw as Record<string, unknown>;
      if (typeof k.track !== 'string' || !VALID_TRACKS.has(k.track)) continue;
      const timeSec = typeof k.timeSec === 'number' && Number.isFinite(k.timeSec) ? clampFacial(k.timeSec, 0, durationSec) : 0;
      const dur = typeof k.durationSec === 'number' && Number.isFinite(k.durationSec) ? clampFacial(k.durationSec, 0.05, durationSec) : 0.25;
      const curve: FacialInterpolationCurve =
        typeof k.curve === 'string' && VALID_CURVES.has(k.curve)
          ? (k.curve as FacialInterpolationCurve)
          : 'suave';
      const id = typeof k.id === 'string' && k.id.trim() ? k.id : createFacialKeyframeId(k.track as FacialTrackId);
      const label = typeof k.label === 'string' ? k.label.slice(0, 40) : undefined;

      switch (k.track) {
        case 'visemas': {
          const viseme = typeof k.viseme === 'string' && VALID_VISEMES.has(k.viseme) ? (k.viseme as UniversalVisemeId) : 'A';
          const weight = typeof k.weight === 'number' ? clampFacial(k.weight, 0, 1) : 0.9;
          keyframes.push({ id, track: 'visemas', timeSec, durationSec: dur, curve, label, viseme, weight });
          break;
        }
        case 'mandibula':
          keyframes.push({ id, track: 'mandibula', timeSec, durationSec: dur, curve, label, jawOpen: typeof k.jawOpen === 'number' ? clampFacial(k.jawOpen, 0, 1) : 0.4 });
          break;
        case 'expresiones': {
          const expression = typeof k.expression === 'string' && VALID_EXPRESSIONS.has(k.expression) ? (k.expression as UniversalExpressionId) : 'neutral';
          const sec = typeof k.secondaryExpression === 'string' && VALID_EXPRESSIONS.has(k.secondaryExpression) ? (k.secondaryExpression as UniversalExpressionId) : undefined;
          keyframes.push({ id, track: 'expresiones', timeSec, durationSec: dur, curve, label, expression, secondaryExpression: sec, secondaryWeight: typeof k.secondaryWeight === 'number' ? clampFacial(k.secondaryWeight, 0, 1) : undefined });
          break;
        }
        case 'intensidad':
          keyframes.push({ id, track: 'intensidad', timeSec, durationSec: dur, curve, label, intensity: typeof k.intensity === 'number' ? clampFacial(k.intensity, 0, 1) : 0.8 });
          break;
        case 'ojos':
          keyframes.push({
            id, track: 'ojos', timeSec, durationSec: dur, curve, label,
            eyeOpenL: typeof k.eyeOpenL === 'number' ? clampFacial(k.eyeOpenL, 0, 1.35) : 1,
            eyeOpenR: typeof k.eyeOpenR === 'number' ? clampFacial(k.eyeOpenR, 0, 1.35) : 1,
            eyeSquintL: typeof k.eyeSquintL === 'number' ? clampFacial(k.eyeSquintL, 0, 1) : 0,
            eyeSquintR: typeof k.eyeSquintR === 'number' ? clampFacial(k.eyeSquintR, 0, 1) : 0,
          });
          break;
        case 'cejas':
          keyframes.push({
            id, track: 'cejas', timeSec, durationSec: dur, curve, label,
            browRaiseL: typeof k.browRaiseL === 'number' ? clampFacial(k.browRaiseL, -1, 1) : 0,
            browRaiseR: typeof k.browRaiseR === 'number' ? clampFacial(k.browRaiseR, -1, 1) : 0,
            browTiltL: typeof k.browTiltL === 'number' ? clampFacial(k.browTiltL, -1, 1) : 0,
            browTiltR: typeof k.browTiltR === 'number' ? clampFacial(k.browTiltR, -1, 1) : 0,
          });
          break;
        case 'parpadeos':
          keyframes.push({
            id, track: 'parpadeos', timeSec, durationSec: dur, curve, label,
            side: k.side === 'izq' || k.side === 'der' ? k.side : 'ambos',
          });
          break;
        case 'mirada':
          keyframes.push({
            id, track: 'mirada', timeSec, durationSec: dur, curve, label,
            gazeX: typeof k.gazeX === 'number' ? clampFacial(k.gazeX, -1, 1) : 0,
            gazeY: typeof k.gazeY === 'number' ? clampFacial(k.gazeY, -1, 1) : 0,
          });
          break;
        case 'cabeza':
          keyframes.push({
            id, track: 'cabeza', timeSec, durationSec: dur, curve, label,
            headYaw: typeof k.headYaw === 'number' ? clampFacial(k.headYaw, -0.45, 0.45) : 0,
            headPitch: typeof k.headPitch === 'number' ? clampFacial(k.headPitch, -0.32, 0.34) : 0,
            headRoll: typeof k.headRoll === 'number' ? clampFacial(k.headRoll, -0.26, 0.26) : 0,
          });
          break;
        case 'gestos': {
          const gesture = typeof k.gesture === 'string' && VALID_GESTURES.has(k.gesture) ? (k.gesture as FacialGestureId) : 'reir';
          keyframes.push({
            id, track: 'gestos', timeSec, durationSec: dur, curve, label,
            gesture,
            intensity: typeof k.intensity === 'number' ? clampFacial(k.intensity, 0, 1) : 0.85,
            loop: Boolean(k.loop),
          });
          break;
        }
        case 'audio':
          keyframes.push({
            id, track: 'audio', timeSec, durationSec: dur, curve, label,
            clipName: typeof k.clipName === 'string' ? k.clipName : 'Audio',
            offsetSec: typeof k.offsetSec === 'number' ? Math.max(0, k.offsetSec) : 0,
          } as AudioMarkerKeyframe);
          break;
      }
    }
  }

  const now = new Date().toISOString();
  const manualOffsets: Partial<UniversalFacialState> = {};
  if (obj.manualOffsets && typeof obj.manualOffsets === 'object') {
    const neutral = createNeutralUniversalFacialState();
    for (const [k, v] of Object.entries(obj.manualOffsets as Record<string, unknown>)) {
      if (k in neutral && typeof v === 'number' && Number.isFinite(v)) {
        (manualOffsets as Record<string, number>)[k] = clampFacial(v, -1.5, 1.5);
      }
    }
  }

  return {
    ok: true,
    config: {
      format: FACIAL_ANIMATION_FORMAT,
      schemaVersion: FACIAL_ANIMATION_SCHEMA_VERSION,
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `face-anim-${Date.now().toString(36)}`,
      name,
      characterId,
      durationSec,
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
      lipSyncMode,
      transcript: typeof obj.transcript === 'string' ? obj.transcript.slice(0, 600) : '',
      primaryExpression,
      expressionIntensity:
        typeof obj.expressionIntensity === 'number' ? clampFacial(obj.expressionIntensity, 0, 1) : 0.85,
      secondaryExpression,
      secondaryWeight:
        typeof obj.secondaryWeight === 'number' ? clampFacial(obj.secondaryWeight, 0, 1) : 0,
      gazeTarget,
      audioSettings,
      audioRef,
      manualOffsets,
      keyframes: keyframes.sort((a, b) => a.timeSec - b.timeSec),
    },
  };
}

export function serializeFacialAnimationConfig(
  config: FacialAnimationConfig,
  options?: { includeEmbeddedAudio?: boolean }
): string {
  const copy = cloneFacialAnimationConfig(config);
  if (!options?.includeEmbeddedAudio && copy.audioRef?.embeddedBase64) {
    delete copy.audioRef.embeddedBase64;
  }
  return JSON.stringify(copy, null, 2);
}

export function parseFacialAnimationConfigJson(
  raw: string
): { ok: true; config: FacialAnimationConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return validateFacialAnimationConfig(parsed);
  } catch {
    return { ok: false, error: 'El texto JSON de la actuación facial está dañado o incompleto.' };
  }
}

export function saveFacialAnimationsList(
  list: readonly FacialAnimationConfig[],
  storage?: FacialStorageLike
): boolean {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return false;
  try {
    // Strip large base64 blobs before saving to localStorage to stay well under quota
    const compact = list.map((item) => {
      const c = cloneFacialAnimationConfig(item);
      if (c.audioRef?.embeddedBase64) {
        delete c.audioRef.embeddedBase64;
      }
      return c;
    });
    target.setItem(FACIAL_ANIMATIONS_STORAGE_KEY, JSON.stringify(compact));
    return true;
  } catch {
    return false;
  }
}

export function loadFacialAnimationsList(storage?: FacialStorageLike): FacialAnimationConfig[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return [];
  try {
    const raw = target.getItem(FACIAL_ANIMATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: FacialAnimationConfig[] = [];
    for (const entry of parsed) {
      const res = validateFacialAnimationConfig(entry);
      if (res.ok) valid.push(res.config);
    }
    return valid;
  } catch {
    return [];
  }
}
