/**
 * DIALOGUE ENGINE 2.0 — Pedro Unified Studio (Audio Studio 2.0)
 *
 * Motor de actuaciones habladas, identidad vocal permanente por personaje y sincronización
 * completa de rostro + cuerpo (mandíbula, labios/visemas, cejas, mirada, parpadeo, respiración,
 * gestos, movimiento de cabeza y animaciones corporales como caminar o manipular objetos mientras hablan).
 */

import type { HumanVisemeId } from '../humanStudio/humanTypes';
import {
  encodePcmToWavBlob,
  getVoiceProfileById,
  sampleVoiceVisemeAt,
  synthesizeSpanishVoiceCached,
  VOICE_SAMPLE_RATE,
  type GeneratedVoiceAsset,
  type VoiceEmotionId,
  type VoiceEngineProviderId,
  type VoiceVisemeCue,
} from './voiceEngine';
import type { ActingIntensityLevel } from './voiceEngine2/performance';
import type { AudioSubtitleCueRef } from './audioLibrary';
import {
  cleanDialogueDisplayText,
  scheduleDialogueConversation,
  type DialogueSchedulePlan,
} from './dialogueScheduler';

export {
  scheduleDialogueConversation,
  detectDialogueOverlaps,
  findActiveScheduledDialogue,
  mapExpandedTimeToBaseTimeline,
  type DialogueScheduleInputItem,
  type ScheduledDialogueEntry,
  type DialogueSchedulePlan,
  type DialogueOverlapIssue,
} from './dialogueScheduler';

export type DialogueFacialExpressionId =
  | 'neutral'
  | 'concentrado'
  | 'sorpresa'
  | 'alegre'
  | 'esceptico'
  | 'tenso'
  | 'alivio'
  | 'miedo'
  | 'paralisis'
  | 'sonrisa_anomala';

export type DialogueBodyAnimationId =
  | 'conversar_pie'
  | 'caminar_conversando'
  | 'sentado_hablando'
  | 'manipular_objeto'
  | 'senalizar_consola'
  | 'reaccion_sorpresa'
  | 'escuchar_atento'
  | 'caminar_pasillo_lento'
  | 'retroceso_asustado'
  | 'observar_espejo';

export interface DialogueCharacterRosterItem {
  characterId: string;
  name: string;
  role: string;
  defaultProfileId: string;
  defaultPan: number; // -0.5..+0.5
}

export const DIALOGUE_CHARACTER_ROSTER: readonly DialogueCharacterRosterItem[] = [
  { characterId: 'elena-adult-f', name: 'Elena', role: 'Protagonista femenina / Human Studio', defaultProfileId: 'voice-elena', defaultPan: -0.18 },
  { characterId: 'daniel', name: 'Daniel', role: 'Protagonista juvenil / Human Studio', defaultProfileId: 'voice-daniel', defaultPan: 0.22 },
  { characterId: 'pedro', name: 'Pedro', role: 'Protagonista / Narrador', defaultProfileId: 'voice-pedro', defaultPan: 0.0 },
  { characterId: 'mateo', name: 'Mateo', role: 'Veterano calmado (voz humana)', defaultProfileId: 'voice-mateo', defaultPan: -0.25 },
  { characterId: 'bruno', name: 'Bruno', role: 'Impulsivo provocador', defaultProfileId: 'voice-bruno', defaultPan: 0.25 },
  { characterId: 'entidad-01', name: 'ENTIDAD-01', role: 'Voz artificial inquietante original', defaultProfileId: 'voice-entidad-01', defaultPan: 0.28 },
  { characterId: 'entidad-02', name: 'ENTIDAD-02', role: 'Presencia sobrenatural profunda', defaultProfileId: 'voice-entidad-02', defaultPan: -0.28 },
  { characterId: 'criatura_imitador', name: 'IMITADOR', role: 'Criatura imitando habla humana', defaultProfileId: 'voice-imitador', defaultPan: 0.16 },
  { characterId: 'criatura_parasito', name: 'PARÁSITO', role: 'Voz débil e irregular', defaultProfileId: 'voice-parasito', defaultPan: -0.22 },
  { characterId: 'alien_transmision_09', name: 'TRANSMISIÓN-09', role: 'Comunicación extraterrestre', defaultProfileId: 'voice-transmision-09', defaultPan: 0.0 },
  { characterId: 'ia_maquina', name: 'MÁQUINA', role: 'Inteligencia artificial', defaultProfileId: 'voice-maquina', defaultPan: 0.12 },
  { characterId: 'entidad_echo', name: 'ECHO', role: 'Voz con múltiples capas', defaultProfileId: 'voice-echo', defaultPan: 0.0 },
  { characterId: 'objeto_electrodomestico', name: 'ELECTRODOMÉSTICO', role: 'Voz artificial humorística', defaultProfileId: 'voice-electrodomestico', defaultPan: -0.14 },
];

export const DIALOGUE_FACIAL_EXPRESSIONS: readonly {
  id: DialogueFacialExpressionId;
  label: string;
  browBias: number;
}[] = [
  { id: 'neutral', label: 'Neutral atenta', browBias: 0.0 },
  { id: 'concentrado', label: 'Concentrada / técnica', browBias: -0.22 },
  { id: 'sorpresa', label: 'Sorpresa / asombro', browBias: 0.65 },
  { id: 'alegre', label: 'Alegre / sonrisa', browBias: 0.24 },
  { id: 'esceptico', label: 'Escéptica / sarcástica', browBias: -0.14 },
  { id: 'tenso', label: 'Tensa / alerta', browBias: -0.35 },
  { id: 'alivio', label: 'Alivio / complicidad', browBias: 0.14 },
  { id: 'miedo', label: 'Miedo / terror contenido', browBias: 0.52 },
  { id: 'paralisis', label: 'Parálisis / mirada fija', browBias: 0.35 },
  { id: 'sonrisa_anomala', label: 'Sonrisa anómala (reflejo)', browBias: -0.18 },
];

export const DIALOGUE_BODY_ANIMATIONS: readonly {
  id: DialogueBodyAnimationId;
  label: string;
}[] = [
  { id: 'conversar_pie', label: 'Conversando de pie (gestos naturales)' },
  { id: 'caminar_conversando', label: 'Caminando mientras conversa' },
  { id: 'manipular_objeto', label: 'Manipulando objeto / taza / lámpara' },
  { id: 'senalizar_consola', label: 'Operando consola / señalando pantalla' },
  { id: 'sentado_hablando', label: 'Sentado dialogando' },
  { id: 'reaccion_sorpresa', label: 'Reacción corporal de sorpresa' },
  { id: 'escuchar_atento', label: 'Escuchando con asentimiento' },
  { id: 'caminar_pasillo_lento', label: 'Avance cauteloso por pasillo oscuro' },
  { id: 'retroceso_asustado', label: 'Retroceso asustado (miedo)' },
  { id: 'observar_espejo', label: 'Frente al espejo (inmóvil / tensión)' },
];

export interface DialogueTurn {
  id: string;
  characterId: string;
  characterName: string;
  profileId: string;
  text: string;
  emotion: VoiceEmotionId;
  intensity: number; // 0.5..1.4
  speed: number; // 0.7..1.35
  pitchShiftSemitones: number;
  /** Optional explicit start time (if undefined, chains after previous turn + pauseAfterSec) */
  startSec?: number;
  /** Optional explicit start time override used by cinematic/horror timelines */
  startSecOverride?: number;
  pauseAfterSec: number;
  facialExpression: DialogueFacialExpressionId;
  bodyAnimation: DialogueBodyAnimationId;
  gazeTargetId?: string;
  /** Optional stereo spatial pan override (-1 left .. +1 right) for directional horror/cinema audio */
  spatialPanOverride?: number;
  /** Dialogue Engine 2.1: ONLY when explicitly true may this turn overlap the previous turn */
  allowOverlap?: boolean;
  /** Voice Engine 2.0: motor de voz de este turno (si falta: el del guion; si falta: 1.1 histórico). */
  voiceEngine?: VoiceEngineProviderId;
  /** Voice Engine 2.0: nivel de actuación (sutil / moderada / intensa o 0..1). */
  emotionIntensity?: ActingIntensityLevel | number;
}

export interface DialogueSceneScript {
  id: string;
  title: string;
  description: string;
  characterVoiceMap: Record<string, string>;
  turns: DialogueTurn[];
  createdAt: string;
  /** Voice Engine 2.0: motor por defecto del guion. Los guiones históricos no lo definen → 1.1. */
  voiceEngine?: VoiceEngineProviderId;
}

export interface RenderedDialogueTurn {
  turn: DialogueTurn;
  startSec: number;
  endSec: number;
  durationSec: number;
  wasShifted?: boolean;
  shiftDeltaSec?: number;
  pan: number;
  asset: GeneratedVoiceAsset;
}

export interface RenderedDialogueConversation {
  scriptId: string;
  title: string;
  sampleRate: number;
  durationSec: number;
  left: Float32Array;
  right: Float32Array;
  wavBlob: Blob;
  turns: RenderedDialogueTurn[];
  subtitleCues: AudioSubtitleCueRef[];
  schedulePlan: DialogueSchedulePlan;
}

export interface ActorPerformanceFrame {
  characterId: string;
  characterName: string;
  speaking: boolean;
  activeText: string | null;
  viseme: HumanVisemeId;
  visemeStrength: number;
  jawOpen: number; // 0..1
  lipRound: number; // 0..1
  lipSpread: number; // 0..1
  browRaise: number; // -1..+1
  gazeYaw: number; // -0.6..+0.6 rad
  gazePitch: number; // -0.3..+0.3 rad
  blink: number; // 0..1 (1 = eyes closed)
  breathPhase: number; // 0..1
  headNod: number; // -0.25..+0.25 rad
  headTilt: number; // -0.2..+0.2 rad
  gestureEnergy: number; // 0..1
  facialExpression: DialogueFacialExpressionId;
  bodyAnimation: DialogueBodyAnimationId;
}

const CHARACTER_VOICE_STORAGE_KEY = 'pedro_audio_studio_character_voices_v2';

export function loadCharacterVoiceMap(): Record<string, string> {
  const defaults: Record<string, string> = {};
  for (const item of DIALOGUE_CHARACTER_ROSTER) {
    defaults[item.characterId] = item.defaultProfileId;
  }
  if (typeof window === 'undefined' || !window.localStorage) return defaults;
  try {
    const raw = window.localStorage.getItem(CHARACTER_VOICE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? { ...defaults, ...parsed } : defaults;
  } catch {
    return defaults;
  }
}

export function saveCharacterVoiceBinding(
  characterId: string,
  profileId: string
): Record<string, string> {
  const next = { ...loadCharacterVoiceMap(), [characterId]: profileId };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CHARACTER_VOICE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Non-fatal
    }
  }
  return next;
}

export function createObservatoryDemoDialogueScript(): DialogueSceneScript {
  const voiceMap = loadCharacterVoiceMap();
  return {
    id: 'dlg-frecuencia-404',
    title: 'Diálogo — Frecuencia 404 (Observatorio Nocturno)',
    description:
      'Conversación entre Elena, Daniel y ENTIDAD-01 con actuación facial, movimiento corporal y voces sincronizadas.',
    characterVoiceMap: voiceMap,
    turns: [
      {
        id: 't-1',
        characterId: 'elena-adult-f',
        characterName: 'Elena',
        profileId: voiceMap['elena-adult-f'] ?? 'voice-elena',
        text: 'Daniel, deja la taza un segundo. La antena norte volvió a captar el pulso.',
        emotion: 'serio',
        intensity: 1.0,
        speed: 0.98,
        pitchShiftSemitones: 0,
        pauseAfterSec: 0.45,
        facialExpression: 'concentrado',
        bodyAnimation: 'senalizar_consola',
        gazeTargetId: 'daniel',
      },
      {
        id: 't-2',
        characterId: 'daniel',
        characterName: 'Daniel',
        profileId: voiceMap['daniel'] ?? 'voice-daniel',
        text: 'Es medianoche, Elena. Seguro es el microondas del pasillo otra vez.',
        emotion: 'humor',
        intensity: 1.0,
        speed: 1.02,
        pitchShiftSemitones: 0,
        pauseAfterSec: 0.5,
        facialExpression: 'esceptico',
        bodyAnimation: 'caminar_conversando',
        gazeTargetId: 'elena-adult-f',
      },
      {
        id: 't-3',
        characterId: 'entidad-01',
        characterName: 'ENTIDAD-01',
        profileId: voiceMap['entidad-01'] ?? 'voice-entidad-01',
        text: 'Negativo, Daniel. [pausa] Un microondas no sabe contar tus cuatro tazas de café.',
        emotion: 'serio',
        intensity: 1.05,
        speed: 0.88,
        pitchShiftSemitones: 0,
        pauseAfterSec: 0.6,
        facialExpression: 'concentrado',
        bodyAnimation: 'conversar_pie',
        gazeTargetId: 'daniel',
      },
      {
        id: 't-4',
        characterId: 'daniel',
        characterName: 'Daniel',
        profileId: voiceMap['daniel'] ?? 'voice-daniel',
        text: '¡Ay! Okay… retiro lo del microondas. ¿Quién está en el canal cuatro cero cuatro?',
        emotion: 'incredulo',
        intensity: 1.08,
        speed: 1.05,
        pitchShiftSemitones: 0.5,
        pauseAfterSec: 0.42,
        facialExpression: 'sorpresa',
        bodyAnimation: 'reaccion_sorpresa',
        gazeTargetId: 'entidad-01',
      },
      {
        id: 't-5',
        characterId: 'elena-adult-f',
        characterName: 'Elena',
        profileId: voiceMap['elena-adult-f'] ?? 'voice-elena',
        text: 'Tranquilo. Graba la señal y activa los subtítulos; acabamos de hacer historia.',
        emotion: 'alivio',
        intensity: 1.02,
        speed: 0.96,
        pitchShiftSemitones: 0,
        pauseAfterSec: 0.4,
        facialExpression: 'alegre',
        bodyAnimation: 'manipular_objeto',
        gazeTargetId: 'entidad-01',
      },
    ],
    createdAt: new Date().toISOString(),
  };
}

/**
 * Synthesizes an entire multi-actor conversation using cached synthesis (`synthesizeSpanishVoiceCached`),
 * mixes every turn into a stereo conversation track with natural actor panning, and outputs
 * synchronized subtitle cues and viseme timelines.
 */
export function synthesizeDialogueScript(
  script: DialogueSceneScript,
  sampleRate = VOICE_SAMPLE_RATE
): RenderedDialogueConversation {
  // Step 1: Synthesize real audio FIRST so every line has its exact real duration
  const synthesized = script.turns.map((turn) => {
    const profileId =
      turn.profileId || script.characterVoiceMap[turn.characterId] || 'voice-pedro';
    const profile = getVoiceProfileById(profileId);
    const asset = synthesizeSpanishVoiceCached(
      {
        id: `dlg-${script.id}-${turn.id}`,
        characterId: turn.characterId,
        profileId: profile.id,
        text: turn.text,
        engine: turn.voiceEngine ?? script.voiceEngine ?? 'formant_es_mx',
        emotion: turn.emotion,
        speed: turn.speed,
        pitchShiftSemitones: turn.pitchShiftSemitones,
        volume: 1.0,
        intensity: turn.intensity,
        emotionIntensity: turn.emotionIntensity,
      },
      profile
    );
    const rosterEntry = DIALOGUE_CHARACTER_ROSTER.find(
      (r) => r.characterId === turn.characterId
    );
    const pan =
      typeof turn.spatialPanOverride === 'number'
        ? Math.max(-1, Math.min(1, turn.spatialPanOverride))
        : (rosterEntry?.defaultPan ?? 0);
    const explicitStart =
      typeof turn.startSecOverride === 'number'
        ? turn.startSecOverride
        : typeof turn.startSec === 'number'
          ? turn.startSec
          : undefined;

    return { turn, profile, asset, pan, explicitStart };
  });

  // Step 2: Schedule strictly from REAL audio duration (zero accidental overlaps!)
  const schedulePlan = scheduleDialogueConversation(
    synthesized.map(({ turn, profile, asset, pan, explicitStart }) => ({
      id: turn.id,
      characterId: turn.characterId,
      characterName: turn.characterName,
      profileId: profile.id,
      text: turn.text,
      emotion: turn.emotion,
      audioPcm: asset.pcm,
      sampleRate: asset.sampleRate || sampleRate,
      measuredDurationSec: asset.durationSec,
      requestedStartSec: explicitStart,
      pauseAfterSec: Math.max(0.12, turn.pauseAfterSec),
      allowOverlap: Boolean(turn.allowOverlap),
      pan,
      visemes: asset.visemeCues,
    })),
    {
      baseDurationSec: 1.5,
      initialCursorSec: 0.25,
      tailPaddingSec: 0.45,
      minGapSec: 0.1,
    }
  );

  const renderedTurns: RenderedDialogueTurn[] = synthesized.map((s, idx) => {
    const entry = schedulePlan.entries[idx]!;
    return {
      turn: s.turn,
      startSec: entry.startSec,
      endSec: entry.endSec,
      durationSec: entry.realDurationSec,
      wasShifted: entry.wasShifted,
      shiftDeltaSec: entry.shiftDeltaSec,
      pan: entry.pan,
      asset: s.asset,
    };
  });

  const totalDur = Math.max(1.5, schedulePlan.requiredDurationSec);
  const totalSamples = Math.ceil(totalDur * sampleRate);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  for (const rt of renderedTurns) {
    const pcm = rt.asset.pcm;
    if (!pcm) continue;
    const gL = Math.cos(((rt.pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((rt.pan + 1) * Math.PI) / 4);
    const i0 = Math.max(0, Math.floor(rt.startSec * sampleRate));
    for (let i = 0; i < pcm.length && i0 + i < totalSamples; i++) {
      left[i0 + i] += pcm[i]! * gL;
      right[i0 + i] += pcm[i]! * gR;
    }
  }

  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.tanh(left[i]! * 1.02) * 0.94;
    right[i] = Math.tanh(right[i]! * 1.02) * 0.94;
  }

  return {
    scriptId: script.id,
    title: script.title,
    sampleRate,
    durationSec: Number(totalDur.toFixed(3)),
    left,
    right,
    wavBlob: encodePcmToWavBlob([left, right], sampleRate),
    turns: renderedTurns,
    subtitleCues: schedulePlan.subtitleCues,
    schedulePlan,
  };
}

function visemeToMouthShape(
  viseme: HumanVisemeId,
  strength: number
): { jawOpen: number; lipRound: number; lipSpread: number } {
  const s = Math.max(0, Math.min(1, strength));
  switch (viseme) {
    case 'A':
      return { jawOpen: 0.85 * s, lipRound: 0.15 * s, lipSpread: 0.25 * s };
    case 'E':
      return { jawOpen: 0.45 * s, lipRound: 0.1 * s, lipSpread: 0.72 * s };
    case 'I':
      return { jawOpen: 0.25 * s, lipRound: 0.05 * s, lipSpread: 0.85 * s };
    case 'O':
      return { jawOpen: 0.62 * s, lipRound: 0.82 * s, lipSpread: 0.05 * s };
    case 'U':
      return { jawOpen: 0.32 * s, lipRound: 0.95 * s, lipSpread: 0.02 * s };
    case 'MBP':
      return { jawOpen: 0.04, lipRound: 0.2 * s, lipSpread: 0.15 * s };
    case 'FV':
      return { jawOpen: 0.16 * s, lipRound: 0.1 * s, lipSpread: 0.45 * s };
    case 'TDN':
      return { jawOpen: 0.28 * s, lipRound: 0.12 * s, lipSpread: 0.35 * s };
    default:
      return { jawOpen: 0.02, lipRound: 0, lipSpread: 0 };
  }
}

/**
 * Evaluates full facial + body acting synchronization for every participating character
 * at `timeSec` (jaw, lips, brows, gaze, blinks, breathing, gestures, head nod/tilt, body state).
 */
export function evaluateDialoguePerformanceAtTime(
  rendered: RenderedDialogueConversation,
  timeSec: number
): ActorPerformanceFrame[] {
  const actorMap = new Map<string, string>();
  for (const rt of rendered.turns) {
    actorMap.set(rt.turn.characterId, rt.turn.characterName);
  }
  const activeTurn = rendered.turns.find(
    (rt) => timeSec >= rt.startSec && timeSec <= rt.endSec
  );

  const frames: ActorPerformanceFrame[] = [];
  let actorIdx = 0;

  for (const [characterId, characterName] of actorMap.entries()) {
    const isSpeaking = Boolean(activeTurn && activeTurn.turn.characterId === characterId);
    const localTime = isSpeaking && activeTurn ? timeSec - activeTurn.startSec : -1;
    const sampled =
      isSpeaking && activeTurn
        ? sampleVoiceVisemeAt(activeTurn.asset.visemeCues, localTime)
        : { viseme: 'silencio' as HumanVisemeId, strength: 0 };

    const mouth = visemeToMouthShape(sampled.viseme, sampled.strength);
    const exprId: DialogueFacialExpressionId = isSpeaking && activeTurn
      ? activeTurn.turn.facialExpression
      : activeTurn
        ? 'neutral'
        : 'neutral';
    const exprMeta =
      DIALOGUE_FACIAL_EXPRESSIONS.find((e) => e.id === exprId) ?? DIALOGUE_FACIAL_EXPRESSIONS[0]!;

    // Natural asynchronous blink every ~3.4s per character
    const blinkPeriod = 3.2 + (actorIdx % 3) * 0.55;
    const blinkCycle = (timeSec + actorIdx * 1.13) % blinkPeriod;
    const blink = blinkCycle < 0.14 ? Math.sin((blinkCycle / 0.14) * Math.PI) : 0;

    // Continuous calm breathing (~0.26 Hz)
    const breathPhase = 0.5 + 0.5 * Math.sin(2 * Math.PI * (0.24 + actorIdx * 0.02) * timeSec);

    // Expressive brows, head & gestures driven by speech energy
    const speechPulse = isSpeaking ? sampled.strength : 0;
    const browRaise = Math.max(
      -1,
      Math.min(1, exprMeta.browBias + speechPulse * 0.24 * Math.sin(timeSec * 4.5 + actorIdx))
    );
    const headNod = isSpeaking
      ? Math.sin(timeSec * 5.2 + actorIdx) * 0.1 * (0.35 + speechPulse)
      : activeTurn
        ? Math.sin(timeSec * 2.1 + actorIdx) * 0.04
        : 0;
    const headTilt = isSpeaking
      ? Math.sin(timeSec * 2.4 + actorIdx * 1.7) * 0.09
      : Math.sin(timeSec * 0.9 + actorIdx) * 0.03;

    // Gaze subtly tracks the active speaker or target
    const gazeYaw = isSpeaking
      ? Math.sin(timeSec * 1.4) * 0.12
      : activeTurn
        ? (actorIdx % 2 === 0 ? 0.24 : -0.24)
        : Math.sin(timeSec * 0.7 + actorIdx) * 0.08;
    const gazePitch = isSpeaking ? 0.04 * Math.sin(timeSec * 2.2) : 0.02;

    const bodyAnim: DialogueBodyAnimationId = isSpeaking && activeTurn
      ? activeTurn.turn.bodyAnimation
      : activeTurn
        ? 'escuchar_atento'
        : 'conversar_pie';

    frames.push({
      characterId,
      characterName,
      speaking: isSpeaking,
      activeText: isSpeaking && activeTurn ? cleanDialogueDisplayText(activeTurn.turn.text) : null,
      viseme: sampled.viseme,
      visemeStrength: Number(sampled.strength.toFixed(3)),
      jawOpen: Number(mouth.jawOpen.toFixed(3)),
      lipRound: Number(mouth.lipRound.toFixed(3)),
      lipSpread: Number(mouth.lipSpread.toFixed(3)),
      browRaise: Number(browRaise.toFixed(3)),
      gazeYaw: Number(gazeYaw.toFixed(3)),
      gazePitch: Number(gazePitch.toFixed(3)),
      blink: Number(blink.toFixed(3)),
      breathPhase: Number(breathPhase.toFixed(3)),
      headNod: Number(headNod.toFixed(3)),
      headTilt: Number(headTilt.toFixed(3)),
      gestureEnergy: Number(
        (isSpeaking ? 0.35 + 0.65 * Math.min(1, speechPulse + 0.2 * Math.abs(Math.sin(timeSec * 3.8))) : 0.1).toFixed(3)
      ),
      facialExpression: exprId,
      bodyAnimation: bodyAnim,
    });
    actorIdx++;
  }

  return frames;
}

export function buildSingleTurnVisemePreview(cues: readonly VoiceVisemeCue[]): number {
  return cues.length;
}

/** Exports a single rendered dialogue turn as a standalone 24 kHz mono WAV Blob. */
export function exportDialogueTurnWavBlob(
  renderedTurn: RenderedDialogueTurn,
  sampleRate = VOICE_SAMPLE_RATE
): Blob | null {
  if (!renderedTurn.asset.pcm) return null;
  return encodePcmToWavBlob([renderedTurn.asset.pcm], sampleRate);
}

/** Built-in psychological horror screenplay dialogue: «Algo está aprendiendo a ser humano» */
export function createAlgoAprendiendoDialogueScript(): DialogueSceneScript {
  const voiceMap = loadCharacterVoiceMap();
  return {
    id: 'dlg-algo-aprendiendo',
    title: 'Guion — «Algo está aprendiendo a ser humano» (Terror Psicológico)',
    description:
      'Conversación nocturna entre Elena (Human Voice Engine) y ENTIDAD-01 (Creature Voice Engine) con silencios, tensión espacial y espejo anómalo.',
    characterVoiceMap: voiceMap,
    turns: [
      {
        id: 'aa-1',
        characterId: 'entidad-01',
        characterName: 'ENTIDAD-01',
        profileId: 'voice-entidad-01',
        text: 'Elena…',
        emotion: 'calma_inquietante',
        intensity: 1.0,
        speed: 0.78,
        pitchShiftSemitones: 0,
        startSec: 12.6,
        pauseAfterSec: 1.1,
        facialExpression: 'paralisis',
        bodyAnimation: 'escuchar_atento',
        spatialPanOverride: 0.62,
      },
      {
        id: 'aa-2',
        characterId: 'elena-adult-f',
        characterName: 'Elena',
        profileId: voiceMap['elena-adult-f'] ?? 'voice-elena',
        text: '[respiro] ¿Quién está ahí?',
        emotion: 'nerviosismo',
        intensity: 1.05,
        speed: 0.94,
        pitchShiftSemitones: 0,
        startSec: 16.0,
        pauseAfterSec: 2.3,
        facialExpression: 'tenso',
        bodyAnimation: 'caminar_pasillo_lento',
        spatialPanOverride: -0.06,
      },
      {
        id: 'aa-3',
        characterId: 'entidad-01',
        characterName: 'ENTIDAD-01',
        profileId: 'voice-entidad-01',
        text: 'Estoy aprendiendo a ser humano.',
        emotion: 'imitacion_humana',
        intensity: 1.08,
        speed: 0.82,
        pitchShiftSemitones: -0.5,
        startSec: 20.8,
        pauseAfterSec: 1.8,
        facialExpression: 'paralisis',
        bodyAnimation: 'escuchar_atento',
        spatialPanOverride: 0.48,
      },
      {
        id: 'aa-4',
        characterId: 'elena-adult-f',
        characterName: 'Elena',
        profileId: voiceMap['elena-adult-f'] ?? 'voice-elena',
        text: '¿Qué quieres?',
        emotion: 'miedo',
        intensity: 1.08,
        speed: 0.92,
        pitchShiftSemitones: 0.3,
        startSec: 26.8,
        pauseAfterSec: 1.4,
        facialExpression: 'miedo',
        bodyAnimation: 'caminar_pasillo_lento',
        spatialPanOverride: -0.05,
      },
      {
        id: 'aa-5',
        characterId: 'entidad-01',
        characterName: 'ENTIDAD-01',
        profileId: 'voice-entidad-01',
        text: 'Tengo una pregunta.',
        emotion: 'curiosidad',
        intensity: 1.02,
        speed: 0.84,
        pitchShiftSemitones: 0,
        startSec: 30.2,
        pauseAfterSec: 3.1,
        facialExpression: 'paralisis',
        bodyAnimation: 'escuchar_atento',
        spatialPanOverride: -0.45,
      },
      {
        id: 'aa-6',
        characterId: 'entidad-01',
        characterName: 'ENTIDAD-01',
        profileId: 'voice-entidad-01',
        text: '¿Cuántos huesos necesito?',
        emotion: 'calma_inquietante',
        intensity: 1.15,
        speed: 0.8,
        pitchShiftSemitones: -1.0,
        startSec: 36.2,
        pauseAfterSec: 2.2,
        facialExpression: 'paralisis',
        bodyAnimation: 'escuchar_atento',
        spatialPanOverride: 0.32,
      },
      {
        id: 'aa-7',
        characterId: 'elena-adult-f',
        characterName: 'Elena',
        profileId: voiceMap['elena-adult-f'] ?? 'voice-elena',
        text: '[respiro] ¿Dónde estás?',
        emotion: 'miedo',
        intensity: 1.22,
        speed: 0.96,
        pitchShiftSemitones: 0.8,
        startSec: 42.6,
        pauseAfterSec: 1.4,
        facialExpression: 'miedo',
        bodyAnimation: 'retroceso_asustado',
        spatialPanOverride: -0.08,
      },
      {
        id: 'aa-8',
        characterId: 'entidad-01',
        characterName: 'ENTIDAD-01',
        profileId: 'voice-entidad-01',
        text: 'Todavía no lo sé.',
        emotion: 'confusion_criatura',
        intensity: 1.06,
        speed: 0.82,
        pitchShiftSemitones: 0,
        startSec: 46.8,
        pauseAfterSec: 2.6,
        facialExpression: 'paralisis',
        bodyAnimation: 'escuchar_atento',
        spatialPanOverride: -0.72,
      },
      {
        id: 'aa-9',
        characterId: 'entidad-01',
        characterName: 'ENTIDAD-01',
        profileId: 'voice-entidad-01',
        text: 'Pero creo que ya aprendí [pausa] a mover tu cara.',
        emotion: 'distorsion_progresiva',
        intensity: 1.18,
        speed: 0.8,
        pitchShiftSemitones: -0.6,
        startSec: 55.6,
        pauseAfterSec: 4.5,
        facialExpression: 'sonrisa_anomala',
        bodyAnimation: 'observar_espejo',
        spatialPanOverride: 0.0,
      },
      {
        id: 'aa-10',
        characterId: 'entidad-01',
        characterName: 'ENTIDAD-01',
        profileId: 'voice-entidad-01',
        text: 'Gracias, [pausa] Elena.',
        emotion: 'calma_inquietante',
        intensity: 1.1,
        speed: 0.74,
        pitchShiftSemitones: -1.2,
        startSec: 70.6,
        pauseAfterSec: 2.2,
        facialExpression: 'sonrisa_anomala',
        bodyAnimation: 'observar_espejo',
        spatialPanOverride: 0.0,
      },
    ],
    createdAt: new Date().toISOString(),
  };
}
