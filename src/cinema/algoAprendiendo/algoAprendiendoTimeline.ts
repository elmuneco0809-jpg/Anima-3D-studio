/**
 * ALGO ESTÁ APRENDIENDO A SER HUMANO — Cortometraje Experimental de Terror Psicológico / Sci-Fi
 * Pedro Unified Studio · Voice Studio — Human & Creature Performance V1.0
 *
 * Duración: 78 segundos · SIN narrador externo · Reparto: Elena (Human Voice Engine) y ENTIDAD-01
 * (Creature Voice Engine con núcleo inquietante original preservado; nunca mostrada de cuerpo entero).
 *
 * Clímax cinematográfico: reflejo anómalo 3D independiente frente al espejo del pasillo — mientras
 * Elena retrocede aterrorizada, su reflejo permanece inmóvil en el cristal y sonríe lentamente antes
 * del corte a negro seco y la frase final «Gracias, Elena.»
 *
 * Módulo 100 % puro y determinista (sin DOM/Three) para pruebas unitarias y exportación a ANIMA 3D Studio.
 */

import type {
  HumanComputedProportions,
  HumanExpressionId,
  HumanHandPoseId,
  HumanVisemeId,
} from '../../humanStudio/humanTypes';
import type { PhysicalActorFrame } from '../../humanStudio/humanAnimationEngine';
import {
  VOICE_SAMPLE_RATE,
  encodePcmToWavBlob,
  getAllVoiceProfiles,
  loadHumanVocalIdentities,
  sampleVoiceVisemeAt,
  synthesizeSpanishVoiceCached,
  type VoiceVisemeCue,
} from '../../audio/voiceEngine';
import {
  createDefaultAudioMixerConfig,
  renderAudioMasterMix,
  type AudioMixerConfig,
  type MixerClipPlacement,
  type RenderedMasterMix,
} from '../../audio/audioMixer';
import {
  createAlgoAprendiendoDialogueScript,
  type DialogueSceneScript,
} from '../../audio/dialogueEngine';
import {
  findActiveScheduledDialogue,
  mapExpandedTimeToBaseTimeline,
  scheduleDialogueConversation,
  type DialogueSchedulePlan,
  type ScheduledDialogueEntry,
} from '../../audio/dialogueScheduler';
import {
  exportAudioProductionBundleForAnima,
  type AudioSubtitleCueRef,
} from '../../audio/audioLibrary';
import { formatSrtTime } from '../../subtitles/parsers';
import {
  validateProductionBeforeExport,
  type ProductionValidationReport,
} from '../productionValidator';
import {
  evaluateAnomalousReflection,
  evaluateFlickerIntensity,
  getHorrorLightingPreset,
  renderHorrorAmbientBed,
  synthesizeHorrorFoleyCue,
  type EvaluatedAnomalousReflection,
  type HorrorFoleyCueId,
  type HorrorLightingPresetId,
} from '../horror/horrorLibrary';

export const ALGO_APRENDIENDO_DURATION_SEC = 78;
export const ALGO_APRENDIENDO_MIRROR_Z = -2.18;
export const ALGO_APRENDIENDO_MIRROR_X = -0.35;

export interface AlgoAprendiendoAct {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  lightingPresetId: HorrorLightingPresetId;
  summary: string;
}

export const ALGO_APRENDIENDO_ACTS: readonly AlgoAprendiendoAct[] = [
  {
    id: 'acto_1',
    label: 'Acto I · Ruido en la cocina',
    startSec: 0,
    endSec: 14.8,
    lightingPresetId: 'medianoche_dormitorio',
    summary: 'Elena despierta en su dormitorio; un golpe metálico suena en la cocina y la voz la llama desde la oscuridad.',
  },
  {
    id: 'acto_2',
    label: 'Acto II · La voz en el pasillo',
    startSec: 14.8,
    endSec: 38.8,
    lightingPresetId: 'pasillo_parpadeo',
    summary: 'Diálogo tenso con ENTIDAD-01 entre silencios pesados: «Estoy aprendiendo a ser humano… ¿Cuántos huesos necesito?»',
  },
  {
    id: 'acto_3',
    label: 'Acto III · Parpadeo y el espejo',
    startSec: 38.8,
    endSec: 67.8,
    lightingPresetId: 'espejo_anomalo',
    summary: 'La luz del pasillo parpadea; la voz cambia de lado y frente al espejo el reflejo de Elena deja de moverse y sonríe.',
  },
  {
    id: 'acto_4',
    label: 'Acto IV · Corte a negro',
    startSec: 67.8,
    endSec: 78.0,
    lightingPresetId: 'corte_negro',
    summary: 'Oscuridad absoluta, silencio sofocante y la despedida final de ENTIDAD-01: «Gracias, Elena.»',
  },
];

export interface AlgoAprendiendoCameraShot {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  fromPos: [number, number, number];
  toPos: [number, number, number];
  fromTarget: [number, number, number];
  toTarget: [number, number, number];
  fov: number;
}

export const ALGO_APRENDIENDO_SHOTS: readonly AlgoAprendiendoCameraShot[] = [
  {
    id: 'shot_01',
    label: 'Dormitorio nocturno · Silencio inicial',
    startSec: 0,
    endSec: 5.5,
    fromPos: [-2.15, 1.55, 2.55],
    toPos: [-1.75, 1.48, 2.25],
    fromTarget: [-0.95, 1.25, 0.8],
    toTarget: [-0.85, 1.32, 0.65],
    fov: 42,
  },
  {
    id: 'shot_02',
    label: 'Lámpara encendida · Elena escucha la cocina',
    startSec: 5.5,
    endSec: 11.2,
    fromPos: [-1.45, 1.52, 1.95],
    toPos: [-0.75, 1.5, 1.45],
    fromTarget: [-0.55, 1.38, 0.2],
    toTarget: [0.35, 1.38, -0.8],
    fov: 40,
  },
  {
    id: 'shot_03',
    label: 'Umbral del pasillo · «Elena…»',
    startSec: 11.2,
    endSec: 15.2,
    fromPos: [-0.95, 1.54, 1.15],
    toPos: [-0.72, 1.52, 0.72],
    fromTarget: [0.55, 1.36, -1.6],
    toTarget: [0.82, 1.36, -2.4],
    fov: 38,
  },
  {
    id: 'shot_04',
    label: 'Plano medio · Elena: «¿Quién está ahí?»',
    startSec: 15.2,
    endSec: 19.6,
    fromPos: [0.65, 1.5, -0.75],
    toPos: [0.48, 1.52, -0.58],
    fromTarget: [-0.25, 1.46, 0.05],
    toTarget: [-0.25, 1.46, 0.05],
    fov: 35,
  },
  {
    id: 'shot_05',
    label: 'Oscuridad del pasillo · «Estoy aprendiendo a ser humano.»',
    startSec: 19.6,
    endSec: 25.2,
    fromPos: [-0.45, 1.52, 0.85],
    toPos: [-0.28, 1.5, 0.35],
    fromTarget: [0.65, 1.34, -2.55],
    toTarget: [0.75, 1.32, -3.15],
    fov: 36,
  },
  {
    id: 'shot_06',
    label: 'Contraplano tenso · «¿Qué quieres?»',
    startSec: 25.2,
    endSec: 29.0,
    fromPos: [0.58, 1.52, -0.95],
    toPos: [0.42, 1.52, -0.78],
    fromTarget: [-0.22, 1.46, -0.2],
    toTarget: [-0.22, 1.47, -0.22],
    fov: 34,
  },
  {
    id: 'shot_07',
    label: 'Silencio largo · «Tengo una pregunta.» / «¿Cuántos huesos necesito?»',
    startSec: 29.0,
    endSec: 39.2,
    fromPos: [-0.82, 1.54, 0.65],
    toPos: [-0.52, 1.5, 0.2],
    fromTarget: [0.25, 1.38, -2.2],
    toTarget: [0.42, 1.38, -2.85],
    fov: 38,
  },
  {
    id: 'shot_08',
    label: 'Parpadeo de luz · «¿Dónde estás?»',
    startSec: 39.2,
    endSec: 45.4,
    fromPos: [0.62, 1.56, -0.95],
    toPos: [0.5, 1.54, -0.68],
    fromTarget: [-0.26, 1.45, -0.35],
    toTarget: [-0.32, 1.45, -0.42],
    fov: 36,
  },
  {
    id: 'shot_09',
    label: 'Voz desde el lado inesperado · «Todavía no lo sé.»',
    startSec: 45.4,
    endSec: 50.2,
    fromPos: [-1.25, 1.56, 0.45],
    toPos: [-1.05, 1.52, 0.05],
    fromTarget: [-0.32, 1.44, -0.78],
    toTarget: [-0.35, 1.44, -1.65],
    fov: 40,
  },
  {
    id: 'shot_10',
    label: 'Frente al espejo · Reflejo sincronizado -> desacoplado',
    startSec: 50.2,
    endSec: 55.2,
    fromPos: [0.58, 1.54, -0.45],
    toPos: [0.52, 1.52, -0.62],
    fromTarget: [-0.35, 1.45, -2.08],
    toTarget: [-0.35, 1.46, -2.18],
    fov: 38,
  },
  {
    id: 'shot_11',
    label: 'Retroceso frente al espejo · «Ya aprendí a mover tu cara.»',
    startSec: 55.2,
    endSec: 60.4,
    fromPos: [0.64, 1.53, -0.25],
    toPos: [0.76, 1.52, 0.25],
    fromTarget: [-0.35, 1.46, -2.12],
    toTarget: [-0.35, 1.46, -2.28],
    fov: 39,
  },
  {
    id: 'shot_12',
    label: 'Clímax · El reflejo inmóvil sonríe lentamente',
    startSec: 60.4,
    endSec: 67.8,
    fromPos: [0.46, 1.51, -0.58],
    toPos: [0.16, 1.5, -1.02],
    fromTarget: [-0.35, 1.48, -2.35],
    toTarget: [-0.35, 1.5, -2.52],
    fov: 34,
  },
  {
    id: 'shot_13',
    label: 'Corte a negro · «Gracias, Elena.»',
    startSec: 67.8,
    endSec: 78.0,
    fromPos: [0.16, 1.5, -1.02],
    toPos: [0.16, 1.5, -1.02],
    fromTarget: [-0.35, 1.5, -2.52],
    toTarget: [-0.35, 1.5, -2.52],
    fov: 34,
  },
];

export interface AlgoAprendiendoProject {
  id: string;
  title: string;
  subtitle: string;
  durationSec: number;
  dialogueScript: DialogueSceneScript;
  mixerConfig: AudioMixerConfig;
  subtitlesEnabled: boolean;
  letterboxEnabled: boolean;
  cameraMode: 'director' | 'free';
  enableFlicker: boolean;
  enableAnomalousReflection: boolean;
  lightingOverride: HorrorLightingPresetId | 'auto';
}

export function createDefaultAlgoAprendiendoProject(): AlgoAprendiendoProject {
  const mixerConfig = createDefaultAudioMixerConfig();
  mixerConfig.masterVolume = 0.98;
  mixerConfig.autoDuckMusicOnDialogue = true;
  mixerConfig.duckAmount = 0.62;
  mixerConfig.normalizeMaster = true;
  mixerConfig.masterCompressor = 0.24;
  mixerConfig.tracks.dialogos.label = 'Elena (Human Voice Engine)';
  mixerConfig.tracks.dialogos.volume = 1.12;
  mixerConfig.tracks.narracion.label = 'ENTIDAD-01 (Creature Engine)';
  mixerConfig.tracks.narracion.volume = 1.15;
  mixerConfig.tracks.narracion.eqLow = 0.3;
  mixerConfig.tracks.foley.label = 'Foley espacializado (Cocina / Pasillo)';
  mixerConfig.tracks.foley.volume = 0.88;
  mixerConfig.tracks.ambiente.label = 'Silencio nocturno y subgrave';
  mixerConfig.tracks.ambiente.volume = 0.68;
  mixerConfig.tracks.efectos.label = 'Parpadeo y Espejo';
  mixerConfig.tracks.efectos.volume = 0.84;

  return {
    id: 'prod_algo_aprendiendo_humano',
    title: 'Algo está aprendiendo a ser humano',
    subtitle: 'Cortometraje de Terror Psicológico / Sci-Fi · Voice Studio V1.0',
    durationSec: ALGO_APRENDIENDO_DURATION_SEC,
    dialogueScript: createAlgoAprendiendoDialogueScript(),
    mixerConfig,
    subtitlesEnabled: true,
    letterboxEnabled: true,
    cameraMode: 'director',
    enableFlicker: true,
    enableAnomalousReflection: true,
    lightingOverride: 'auto',
  };
}

export interface RenderedAlgoAprendiendoTurn {
  turnId: string;
  characterId: string;
  characterName: string;
  profileId: string;
  emotion: string;
  startSec: number;
  endSec: number;
  pan: number;
  text: string;
  cleanText: string;
  wavBlob: Blob;
}

export interface RenderedAlgoAprendiendoAudio {
  masterMix: RenderedMasterMix;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  subtitleCues: AudioSubtitleCueRef[];
  turns: RenderedAlgoAprendiendoTurn[];
  schedulePlan: DialogueSchedulePlan;
  effectiveDurationSec: number;
  validation: ProductionValidationReport;
}

export function cleanHorrorSubtitleText(text: string): string {
  return text
    .replace(/\[(?:pausa|pausa_larga|respiro|suspiro|susurro|grito)\]/gi, ' ')
    .replace(/\s+([,.;:?!…])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const HORROR_FOLEY_TIMELINE: readonly {
  id: string;
  cueId: HorrorFoleyCueId;
  startSec: number;
  gain: number;
  pan?: number;
  track: 'foley' | 'efectos';
}[] = [
  { id: 'fx_kitchen', cueId: 'kitchen_metallic_clink', startSec: 3.4, gain: 0.92, pan: 0.62, track: 'foley' },
  { id: 'fx_lamp', cueId: 'lamp_switch_click', startSec: 5.8, gain: 0.85, pan: -0.22, track: 'foley' },
  { id: 'fx_door', cueId: 'door_creak_slow', startSec: 7.7, gain: 0.72, pan: 0.14, track: 'foley' },
  { id: 'fx_step1', cueId: 'wood_floor_creak', startSec: 10.1, gain: 0.52, pan: -0.08, track: 'foley' },
  { id: 'fx_step2', cueId: 'wood_floor_creak', startSec: 23.8, gain: 0.48, pan: -0.04, track: 'foley' },
  { id: 'fx_flicker', cueId: 'bulb_flicker_buzz', startSec: 39.2, gain: 0.78, pan: 0.04, track: 'efectos' },
  { id: 'fx_retreat1', cueId: 'wood_floor_creak', startSec: 55.0, gain: 0.62, pan: 0.1, track: 'foley' },
  { id: 'fx_retreat2', cueId: 'wood_floor_creak', startSec: 58.2, gain: 0.56, pan: 0.12, track: 'foley' },
  { id: 'fx_mirror', cueId: 'mirror_tension_sting', startSec: 60.4, gain: 0.82, pan: 0.0, track: 'efectos' },
  { id: 'fx_blackout', cueId: 'blackout_thud', startSec: 67.8, gain: 0.95, pan: 0.0, track: 'efectos' },
];

/**
 * Compiles the full stereo soundtrack for «Algo está aprendiendo a ser humano» (78 s):
 * - Human Voice Engine (Elena) + Creature Voice Engine (ENTIDAD-01 with preserved eerie core)
 * - Spatial stereo panning (ENTIDAD-01 shifts from right -> left -> behind -> mirror center -> black)
 * - Nocturnal silence pockets + subtle sub-bass tension + spatialized foley (kitchen, lamp, door, floor, flicker, mirror, blackout)
 * - NO external narrator track!
 */
export function renderAlgoAprendiendoMasterAudio(
  project: AlgoAprendiendoProject,
  sampleRate = VOICE_SAMPLE_RATE
): RenderedAlgoAprendiendoAudio {
  // 1. Synthesize real PCM FIRST so every horror line has its true acoustic duration
  const synthesizedList = project.dialogueScript.turns.map((turn) => {
    const synthesized = synthesizeSpanishVoiceCached({
      id: turn.id,
      characterId: turn.characterId,
      profileId: turn.profileId,
      text: turn.text,
      engine: 'formant_es_mx',
      emotion: turn.emotion,
      speed: turn.speed,
      pitchShiftSemitones: turn.pitchShiftSemitones,
      volume: 1.0,
      intensity: turn.intensity,
    });
    const pan =
      turn.spatialPanOverride ??
      (turn.characterId === 'elena-adult-f' ? -0.06 : 0.45);
    const cleanText = cleanHorrorSubtitleText(turn.text);
    const pcm = synthesized.pcm ?? new Float32Array(Math.round(sampleRate * 0.5));
    const requestedStartSec =
      typeof turn.startSecOverride === 'number'
        ? turn.startSecOverride
        : typeof turn.startSec === 'number'
          ? turn.startSec
          : undefined;

    return { turn, synthesized, pan, cleanText, pcm, requestedStartSec };
  });

  // 2. Schedule strictly with Dialogue Engine 2.1 (ZERO accidental overlaps, full dramatic silences preserved)
  const schedulePlan = scheduleDialogueConversation(
    synthesizedList.map(({ turn, synthesized, pan, pcm, requestedStartSec }) => ({
      id: turn.id,
      characterId: turn.characterId,
      characterName: turn.characterName,
      profileId: turn.profileId,
      text: turn.text,
      emotion: turn.emotion,
      audioPcm: pcm,
      sampleRate: synthesized.sampleRate || sampleRate,
      measuredDurationSec: synthesized.durationSec,
      requestedStartSec,
      pauseAfterSec: Math.max(0.45, turn.pauseAfterSec),
      allowOverlap: Boolean(turn.allowOverlap),
      pan,
      visemes: synthesized.visemeCues,
    })),
    {
      baseDurationSec: project.durationSec,
      initialCursorSec: 11.6,
      defaultPauseSec: 1.1,
      minGapSec: 0.35,
      tailPaddingSec: 2.2,
    }
  );

  const effectiveDurationSec = schedulePlan.requiredDurationSec;
  const timeScale = effectiveDurationSec / Math.max(1, ALGO_APRENDIENDO_DURATION_SEC);

  const clips: MixerClipPlacement[] = [];
  const visemeMap: Record<string, VoiceVisemeCue[]> = {};
  const turns: RenderedAlgoAprendiendoTurn[] = [];

  for (let i = 0; i < synthesizedList.length; i++) {
    const { turn, synthesized, pan, cleanText, pcm } = synthesizedList[i]!;
    const entry = schedulePlan.entries[i]!;

    visemeMap[turn.id] = synthesized.visemeCues;
    turns.push({
      turnId: turn.id,
      characterId: turn.characterId,
      characterName: turn.characterName,
      profileId: turn.profileId,
      emotion: turn.emotion,
      startSec: entry.startSec,
      endSec: entry.endSec,
      pan,
      text: turn.text,
      cleanText,
      wavBlob: encodePcmToWavBlob([pcm], sampleRate),
    });

    clips.push({
      id: `clip_${turn.id}`,
      trackId: turn.characterId === 'elena-adult-f' ? 'dialogos' : 'narracion',
      label: `${turn.characterName}: ${cleanText.slice(0, 28)}`,
      startSec: entry.startSec,
      gain: turn.characterId === 'elena-adult-f' ? 1.08 : 1.12,
      pan,
      mono: pcm,
    });
  }

  // Nocturnal apartment atmosphere with intentional silence pockets (no music bombast!)
  const bed = renderHorrorAmbientBed({
    durationSec: effectiveDurationSec,
    sampleRate,
    silencePockets: [
      [10.8 * timeScale, 12.2 * timeScale],
      [17.4 * timeScale, 19.6 * timeScale],
      [32.2 * timeScale, 34.9 * timeScale],
      [67.8 * timeScale, 70.4 * timeScale],
    ],
    tensionRiseWindow: [24 * timeScale, 67.6 * timeScale],
    hardCutSec: 67.8 * timeScale,
  });
  clips.push({
    id: 'clip_horror_ambient_bed',
    trackId: 'ambiente',
    label: 'Atmósfera nocturna y silencios',
    startSec: 0,
    gain: 0.92,
    pan: 0,
    left: bed.left,
    right: bed.right,
  });

  // Spatialized foley & psychological audio cues
  for (const fx of HORROR_FOLEY_TIMELINE) {
    if (fx.cueId === 'bulb_flicker_buzz' && !project.enableFlicker) continue;
    const cue = synthesizeHorrorFoleyCue(fx.cueId, sampleRate, fx.pan);
    clips.push({
      id: fx.id,
      trackId: fx.track,
      label: fx.cueId,
      startSec: Number((fx.startSec * timeScale).toFixed(2)),
      gain: fx.gain,
      pan: 0, // already panned inside stereo foley cue
      left: cue.left,
      right: cue.right,
    });
  }

  const masterMix = renderAudioMasterMix({
    durationSec: effectiveDurationSec,
    clips,
    config: project.mixerConfig,
    sampleRate,
    autoExpandForDialogues: true,
  });

  const validation = validateProductionBeforeExport({
    projectId: project.id,
    projectTitle: project.title,
    durationSec: masterMix.durationSec,
    dialogues: schedulePlan.entries,
    subtitles: schedulePlan.subtitleCues,
    mixerClips: clips,
    mixerSampleRate: sampleRate,
  });

  return {
    masterMix,
    visemeMap,
    subtitleCues: schedulePlan.subtitleCues,
    turns,
    schedulePlan,
    effectiveDurationSec: masterMix.durationSec,
    validation,
  };
}

// ============================================================================
// DETERMINISTIC 3D SCENE EVALUATOR (Elena + Anomalous 3D Mirror Reflection)
// ============================================================================

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(v: number): number {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export interface EvaluatedAlgoAprendiendoScene {
  timeSec: number;
  act: AlgoAprendiendoAct;
  shot: AlgoAprendiendoCameraShot;
  camera: {
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
    isManual: boolean;
  };
  lighting: {
    presetId: HorrorLightingPresetId;
    lampOn: boolean;
    hallBulbIntensity: number;
    flickerFactor: number;
    isBlackout: boolean;
    titleCardAlpha: number;
  };
  doorOpenAngleRad: number;
  elena: {
    worldPos: [number, number, number];
    worldYaw: number;
    frame: PhysicalActorFrame;
    speaking: boolean;
    fearLevel: number;
  };
  reflection: EvaluatedAnomalousReflection;
  entityVoice: {
    speaking: boolean;
    energy: number;
    spatialPan: number;
    directionLabel: string;
  };
  activeSubtitle: {
    speaker: string;
    text: string;
    characterId: string;
  } | null;
}

export function evaluateAlgoAprendiendoScene(params: {
  timeSec: number;
  project: AlgoAprendiendoProject;
  elenaProps: HumanComputedProportions;
  visemeMap?: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
}): EvaluatedAlgoAprendiendoScene {
  const { project, elenaProps, visemeMap = {}, scheduledDialogues } = params;
  const totalDurationSec = Math.max(
    project.durationSec,
    params.effectiveDurationSec ?? project.durationSec
  );
  const rawT = Math.max(0, Math.min(totalDurationSec, params.timeSec));
  const t = mapExpandedTimeToBaseTimeline(rawT, ALGO_APRENDIENDO_DURATION_SEC, totalDurationSec);

  const act =
    ALGO_APRENDIENDO_ACTS.find((a) => t >= a.startSec && t < a.endSec) ??
    ALGO_APRENDIENDO_ACTS[ALGO_APRENDIENDO_ACTS.length - 1]!;

  const shot =
    ALGO_APRENDIENDO_SHOTS.find((s) => t >= s.startSec && t < s.endSec) ??
    ALGO_APRENDIENDO_SHOTS[ALGO_APRENDIENDO_SHOTS.length - 1]!;

  const shotU = smoothstep((t - shot.startSec) / Math.max(0.1, shot.endSec - shot.startSec));
  const camPos = lerp3(shot.fromPos, shot.toPos, shotU);
  const camTarget = lerp3(shot.fromTarget, shot.toTarget, shotU);

  // Subtle handheld camera tension shake during flicker and mirror terror
  const handheldAmp =
    t >= 39.2 && t < 67.8 ? 0.008 + smoothstep((t - 54) / 10) * 0.01 : 0.002;
  camPos[0] += Math.sin(t * 2.7) * handheldAmp;
  camPos[1] += Math.cos(t * 3.3) * handheldAmp * 0.7;

  // Lighting & blackout state
  const isBlackout = t >= 67.8;
  const lightingPresetId: HorrorLightingPresetId = isBlackout
    ? 'corte_negro'
    : project.lightingOverride !== 'auto'
      ? project.lightingOverride
      : act.lightingPresetId;
  const preset = getHorrorLightingPreset(lightingPresetId);

  const lampOn = !isBlackout && t >= 5.8;
  const flickerWindow =
    project.enableFlicker && !isBlackout && ((t >= 39.2 && t <= 46.8) || (t >= 58.2 && t <= 61.0));
  const flickerFactor = flickerWindow ? evaluateFlickerIntensity(t, 0.94, 7.3) : 1;
  const hallBulbIntensity = isBlackout
    ? 0
    : preset.hallBulbBaseIntensity * flickerFactor * (t >= 7.5 ? 1 : 0.25);

  const titleCardAlpha = t >= 73.8 ? smoothstep((t - 73.8) / 1.4) : 0;

  // Bedroom door opens gradually at t=7.7..9.6s
  const doorOpenAngleRad = lerp(0.08, 1.32, smoothstep((t - 7.7) / 1.9));

  // Evaluate active dialogue turn from authoritative Dialogue Engine 2.1 schedule (NO external narrator!)
  let activeTurn = null as (typeof project.dialogueScript.turns)[number] | null;
  let activeTurnStart = 0;

  if (scheduledDialogues && scheduledDialogues.length > 0) {
    const activeEntry = findActiveScheduledDialogue(scheduledDialogues, rawT);
    if (activeEntry) {
      activeTurn = project.dialogueScript.turns.find((tr) => tr.id === activeEntry.id) ?? null;
      activeTurnStart = activeEntry.startSec;
    }
  } else {
    let cursor = 11.6;
    for (const turn of project.dialogueScript.turns) {
      const requested =
        typeof turn.startSecOverride === 'number'
          ? turn.startSecOverride
          : typeof turn.startSec === 'number'
            ? turn.startSec
            : cursor;
      const start = Math.max(requested, cursor);
      const cues = visemeMap[turn.id];
      const dur =
        cues && cues.length > 0
          ? Math.max(0.5, cues[cues.length - 1]!.endSec + 0.08)
          : Math.max(1.2, Math.min(4.8, cleanHorrorSubtitleText(turn.text).length * 0.072));
      cursor = start + dur + turn.pauseAfterSec;
      if (rawT >= start && rawT <= start + dur) {
        activeTurn = turn;
        activeTurnStart = start;
        break;
      }
    }
  }

  const elenaSpeaking = activeTurn?.characterId === 'elena-adult-f';
  const entitySpeaking = activeTurn?.characterId === 'entidad-01';

  let elenaViseme: HumanVisemeId = 'silencio';
  let elenaVisemeStrength = 0;
  if (elenaSpeaking && activeTurn) {
    const localT = rawT - activeTurnStart;
    const cues = visemeMap[activeTurn.id];
    if (cues && cues.length > 0) {
      const s = sampleVoiceVisemeAt(cues, localT);
      elenaViseme = s.viseme;
      elenaVisemeStrength = s.strength;
    } else {
      const cyc: HumanVisemeId[] = ['A', 'E', 'O', 'U', 'MBP'];
      elenaViseme = cyc[Math.floor(Math.max(0, localT) * 8) % cyc.length]!;
      elenaVisemeStrength = 0.55;
    }
  }

  const entityPan = activeTurn?.spatialPanOverride ?? 0;
  const entityDirectionLabel = !entitySpeaking
    ? 'Silencio en la casa'
    : entityPan > 0.35
      ? 'Desde el fondo del pasillo (derecha)'
      : entityPan < -0.45
        ? 'Detrás / costado izquierdo (inesperado)'
        : Math.abs(entityPan) <= 0.15
          ? 'Frente al espejo (centro)'
          : 'En las sombras';

  // Elena Choreography:
  // 0..7.5s: Bedroom near bed/nightstand (-1.05, 0, 1.05), turns toward hallway on kitchen clink
  // 7.5..12.2s: Walks cautiously into hallway threshold -> (-0.35, 0, 0.25) facing dark corridor (+X/-Z)
  // 12.2..39.0s: Peering down hallway, slowly steps slightly forward then stops frozen
  // 39.0..49.8s: Flicker hits; steps back & spins around searching for voice from opposite side
  // 49.8..54.0s: Approaches hallway mirror at (x=-0.35, z=-1.34) facing mirror (-Z -> yaw = Math.PI)
  // 54.0..67.8s: Terrified step-by-step RETREAT away from mirror (z: -1.34 -> -0.52) while reflection stays frozen!
  let elenaX = -1.02;
  let elenaZ = 1.02;
  let elenaYaw = 0.65; // facing nightstand/door
  let walkingSpeed = 0;
  let retreating = false;

  if (t < 6.4) {
    elenaX = -1.02;
    elenaZ = 1.02;
    elenaYaw = lerp(0.55, 2.25, smoothstep((t - 3.5) / 1.4));
  } else if (t < 11.6) {
    const u = smoothstep((t - 6.8) / 4.5);
    elenaX = lerp(-1.02, -0.32, u);
    elenaZ = lerp(1.02, 0.12, u);
    elenaYaw = lerp(2.25, 2.65, u);
    walkingSpeed = t >= 6.8 && t <= 11.2 ? 0.65 : 0;
  } else if (t < 24.5) {
    const u = smoothstep((t - 18.0) / 5.5);
    elenaX = lerp(-0.32, -0.24, u);
    elenaZ = lerp(0.12, -0.28, u);
    elenaYaw = 2.68;
    walkingSpeed = t >= 22.0 && t <= 24.2 ? 0.35 : 0;
  } else if (t < 45.2) {
    // Steps back slightly when flicker starts at 39.2s
    const backU = smoothstep((t - 39.4) / 2.2);
    elenaX = lerp(-0.24, -0.34, backU);
    elenaZ = lerp(-0.28, -0.04, backU);
    elenaYaw = lerp(2.68, 2.45, backU);
    walkingSpeed = t >= 39.4 && t <= 41.5 ? 0.4 : 0;
    retreating = t >= 39.4 && t <= 41.5;
  } else if (t < 50.0) {
    // Voice comes from unexpected left/behind -> Elena whips around nervously toward mirror wall
    const spinU = smoothstep((t - 45.6) / 2.0);
    elenaX = -0.34;
    elenaZ = lerp(-0.04, -0.78, smoothstep((t - 47.4) / 2.6));
    elenaYaw = lerp(2.45, Math.PI, spinU);
    walkingSpeed = t >= 47.4 ? 0.55 : 0;
  } else if (t < 54.0) {
    // Walks closer to the hallway mirror so reflection is clearly coupled first
    const appU = smoothstep((t - 50.0) / 3.2);
    elenaX = lerp(-0.34, ALGO_APRENDIENDO_MIRROR_X, appU);
    elenaZ = lerp(-0.78, -1.36, appU);
    elenaYaw = Math.PI; // facing straight into mirror (-Z)
    walkingSpeed = t <= 53.2 ? 0.45 : 0;
  } else {
    // CLIMAX: Elena realizes reflection didn't move -> backs away terrified!
    const retU = smoothstep((t - 54.4) / 7.8);
    elenaX = ALGO_APRENDIENDO_MIRROR_X;
    elenaZ = lerp(-1.36, -0.52, retU);
    elenaYaw = Math.PI; // eyes locked in terror onto her own reflection!
    walkingSpeed = t >= 54.4 && t <= 62.2 ? 0.52 : 0;
    retreating = t >= 54.4 && t <= 62.2;
  }

  const fearLevel = clamp01(
    t < 11.5
      ? smoothstep((t - 3.4) / 6.0) * 0.35
      : t < 38.5
        ? 0.4 + smoothstep((t - 15.0) / 22.0) * 0.32
        : 0.72 + smoothstep((t - 53.5) / 8.0) * 0.28
  );

  const breathRate = 1.9 + fearLevel * 2.8;
  const breath = Math.sin(t * breathRate) * (0.01 + fearLevel * 0.012);
  const tremble = fearLevel > 0.5 ? Math.sin(t * 23.0) * 0.012 * (fearLevel - 0.4) : 0;

  const stridePhase = walkingSpeed > 0.05 ? t * (retreating ? -4.8 : 5.2) : 0;
  const stride = walkingSpeed > 0.05 ? Math.sin(stridePhase) * 0.28 * walkingSpeed : 0;
  const kneeL = walkingSpeed > 0.05 ? Math.max(0, -Math.sin(stridePhase)) * 0.35 : 0.05;
  const kneeR = walkingSpeed > 0.05 ? Math.max(0, Math.sin(stridePhase)) * 0.35 : 0.05;

  const defensiveArms = t >= 54.0 ? smoothstep((t - 54.0) / 1.8) : fearLevel * 0.35;
  const reachingLamp = t >= 5.2 && t <= 6.5 ? Math.sin(((t - 5.2) / 1.3) * Math.PI) : 0;

  const elenaExpr: HumanExpressionId =
    fearLevel >= 0.78
      ? 'panico'
      : fearLevel >= 0.45
        ? 'miedo'
        : fearLevel >= 0.2
          ? 'preocupacion'
          : 'neutral';

  const headLookYaw =
    t >= 45.6 && t <= 48.2
      ? -0.45 * Math.sin(smoothstep((t - 45.6) / 1.4) * Math.PI)
      : t >= 11.6 && t <= 25.0
        ? 0.14 * Math.sin(t * 0.9)
        : 0;

  const elenaFrame: PhysicalActorFrame = {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: [0, elenaProps.hipY + breath * 0.3, 0],
    jointOverrides: {
      spine: [retreating ? -0.07 : 0.04, 0, tremble * 0.5],
      chest: [breath * 1.1, 0, tremble * 0.6],
      neck: [fearLevel * 0.04, headLookYaw * 0.45, tremble],
      head: [
        (elenaSpeaking ? Math.sin(t * 6.5) * 0.03 : 0) - fearLevel * 0.04,
        headLookYaw * 0.55,
        tremble * 1.4,
      ],
      shoulderL: [
        -0.12 - defensiveArms * 0.65 - stride * 0.4,
        0.08 + defensiveArms * 0.22,
        0.14 + defensiveArms * 0.18,
      ],
      elbowL: [-0.2 - defensiveArms * 1.05, 0, -0.05],
      wristL: [defensiveArms * 0.25, 0, 0],
      shoulderR: [
        -0.12 - defensiveArms * 0.62 - reachingLamp * 0.85 + stride * 0.4,
        -0.08 - defensiveArms * 0.22,
        -0.14 - defensiveArms * 0.18,
      ],
      elbowR: [-0.2 - defensiveArms * 0.98 - reachingLamp * 0.4, 0, 0.05],
      wristR: [defensiveArms * 0.25, 0, 0],
      hipL: [stride, 0, 0.02],
      kneeL: [kneeL, 0, 0],
      ankleL: [-kneeL * 0.5, 0, 0],
      hipR: [-stride, 0, -0.02],
      kneeR: [kneeR, 0, 0],
      ankleR: [-kneeR * 0.5, 0, 0],
    },
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: (fearLevel > 0.5 ? 'abierta' : 'relajada') as HumanHandPoseId,
    rightHandPose: (reachingLamp > 0.2 ? 'senalar' : fearLevel > 0.5 ? 'abierta' : 'relajada') as HumanHandPoseId,
    expression: elenaExpr,
    expressionWeight: 0.55 + fearLevel * 0.42,
    viseme: elenaViseme,
    visemeStrength: elenaSpeaking ? Math.max(0.28, elenaVisemeStrength) : fearLevel > 0.72 ? 0.16 : 0,
    gazeYawDeg: (headLookYaw * 180) / Math.PI,
    gazePitchDeg: fearLevel > 0.6 ? 2 : 0,
  };

  // Evaluate the reusable 3D Anomalous Mirror Reflection!
  // Coupled until t=53.8s, then decouples completely (reflection stays motionless at glass while Elena retreats!)
  // At t=60.2..67.6s, reflection slowly breaks into an impossible wide smile!
  const decoupleWeight = project.enableAnomalousReflection
    ? smoothstep((t - 53.8) / 0.8)
    : 0;
  const anomalousSmileWeight = project.enableAnomalousReflection
    ? smoothstep((t - 60.2) / 5.4)
    : 0;

  const reflection = evaluateAnomalousReflection({
    realPos: [elenaX, 0, elenaZ],
    realYaw: elenaYaw,
    realFrame: elenaFrame,
    mirrorPlaneZ: ALGO_APRENDIENDO_MIRROR_Z,
    mirrorCenterX: ALGO_APRENDIENDO_MIRROR_X,
    decoupleWeight,
    frozenRealPos: [ALGO_APRENDIENDO_MIRROR_X, 0, -1.36],
    frozenRealYaw: Math.PI,
    anomalousSmileWeight,
    anomalousHeadTiltRad: 0.15,
    timeSec: t,
  });

  const activeSubtitle =
    project.subtitlesEnabled && activeTurn
      ? {
          speaker: activeTurn.characterName,
          text: cleanHorrorSubtitleText(activeTurn.text),
          characterId: activeTurn.characterId,
        }
      : null;

  const entityEnergy = entitySpeaking
    ? 0.45 + 0.55 * Math.abs(Math.sin((t - activeTurnStart) * 9.5))
    : 0;

  return {
    timeSec: t,
    act,
    shot,
    camera: {
      position: camPos,
      target: camTarget,
      fov: shot.fov,
      isManual: project.cameraMode === 'free',
    },
    lighting: {
      presetId: lightingPresetId,
      lampOn,
      hallBulbIntensity,
      flickerFactor,
      isBlackout,
      titleCardAlpha,
    },
    doorOpenAngleRad,
    elena: {
      worldPos: [elenaX, 0, elenaZ],
      worldYaw: elenaYaw,
      frame: elenaFrame,
      speaking: elenaSpeaking,
      fearLevel,
    },
    reflection,
    entityVoice: {
      speaking: entitySpeaking,
      energy: entityEnergy,
      spatialPan: entityPan,
      directionLabel: entityDirectionLabel,
    },
    activeSubtitle,
  };
}

/**
 * Exports a complete ANIMA 3D Studio compatible JSON package containing:
 * - Voices (Human Vocal Identities + ENTIDAD-01 Creature Voice config)
 * - Dialogue script, timestamps, spatial pans, visemes/phonemes
 * - Facial & body acting cues + Anomalous 3D Mirror Reflection keyframes
 * - Horror lighting presets & soundtrack tracks
 */
export function buildAlgoAprendiendoSrt(cues: readonly AudioSubtitleCueRef[]): string {
  return cues
    .map((cue, idx) => {
      const start = formatSrtTime(cue.startSec);
      const end = formatSrtTime(Math.max(cue.startSec + 0.4, cue.endSec));
      return `${idx + 1}\n${start} --> ${end}\n${cue.speaker}: ${cue.text}\n`;
    })
    .join('\n');
}

export function exportAlgoAprendiendoAnimaBundle(
  project: AlgoAprendiendoProject,
  compiled: RenderedAlgoAprendiendoAudio
): Record<string, unknown> {
  const profiles = getAllVoiceProfiles();
  const entityProfile = profiles.find((p) => p.id === 'voice-entidad-01');
  const elenaProfile = profiles.find((p) => p.id === 'voice-elena');

  const baseAudioBundle = exportAudioProductionBundleForAnima({
    projectTitle: project.title,
    projectSummary:
      'Cortometraje de terror psicológico y ciencia ficción (78 s, sin narrador externo) protagonizado por Elena y ENTIDAD-01.',
    durationSec: project.durationSec,
    voicePresets: [elenaProfile, entityProfile].filter(Boolean),
    dialogueTimeline: {
      sampleRate: compiled.masterMix.sampleRate,
      mixerConfig: project.mixerConfig,
      turns: compiled.turns.map((tr) => ({
        turnId: tr.turnId,
        characterId: tr.characterId,
        characterName: tr.characterName,
        text: tr.cleanText,
        startSec: tr.startSec,
        endSec: tr.endSec,
        visemeCues: compiled.visemeMap[tr.turnId] ?? [],
      })),
    },
    subtitleCues: compiled.subtitleCues,
  });

  return {
    ...baseAudioBundle,
    format: 'anima-3d-studio-horror-production-v1',
    schemaVersion: '1.0.0',
    productionId: project.id,
    genre: 'terror_psicologico_ciencia_ficcion',
    hasExternalNarrator: false,
    characters: [
      {
        characterId: 'elena-adult-f',
        name: 'Elena',
        rigSystem: 'Human Evolution 2.0',
        voiceEngine: 'Human Voice Engine v1.2',
        permanentIdentity: loadHumanVocalIdentities().find(
          (i) => i.characterId === 'elena-adult-f'
        ),
      },
      {
        characterId: 'entidad-01',
        name: 'ENTIDAD-01',
        visibleForm: 'oculto_en_sombras_y_reflejo_anomalo',
        voiceEngine: 'Creature Voice Engine (ENTIDAD-01 núcleo original preservado)',
        voiceProfile: entityProfile ?? null,
      },
    ],
    horrorSystems: {
      acts: ALGO_APRENDIENDO_ACTS,
      shots: ALGO_APRENDIENDO_SHOTS,
      anomalousMirror: {
        mirrorPlaneZ: ALGO_APRENDIENDO_MIRROR_Z,
        mirrorCenterX: ALGO_APRENDIENDO_MIRROR_X,
        decoupleStartSec: 53.8,
        smileStartSec: 60.2,
        hardCutSec: 67.8,
      },
      spatialTurns: compiled.turns.map((tr) => ({
        turnId: tr.turnId,
        characterId: tr.characterId,
        profileId: tr.profileId,
        emotion: tr.emotion,
        startSec: tr.startSec,
        endSec: tr.endSec,
        spatialPan: tr.pan,
        text: tr.cleanText,
      })),
    },
  };
}
