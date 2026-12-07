/**
 * SALTO EN EL MIRADOR — Cortometraje Cinematográfico de 1 Minuto (60.0 s)
 * Pedro Unified Studio · Showcase de Humanos Estilizados + Animaciones Complejas (Parkour · Escalada · IK · Expresiones)
 *
 * Protagonistas: Elena y Daniel (rediseño estilizado low-poly tipo cine animado:
 * ojos expresivos con doble brillo y ojos felices ^ ^, boca "O" de sorpresa,
 * ropa con pliegues sutiles, coleta y mechones esculpidos, y 8 acciones biomecánicas complejas).
 *
 * Módulo 100 % puro y determinista (sin DOM/Three) para pruebas unitarias, sincronización
 * exacta con Dialogue Engine 2.1 y exportación por Universal Export Engine 2.0.
 */

import type {
  HumanComputedProportions,
  HumanExpressionId,
  HumanHandPoseId,
  HumanVisemeId,
} from '../../humanStudio/humanTypes';
import {
  evaluateBiomechanicalLocomotion,
  evaluateComplexActionPose,
  type ComplexActionId,
  type PhysicalActorFrame,
} from '../../humanStudio/humanAnimationEngine';
import {
  VOICE_SAMPLE_RATE,
  encodePcmToWavBlob,
  sampleVoiceVisemeAt,
  synthesizeSpanishVoiceCached,
  type VoiceEmotionId,
  type VoiceVisemeCue,
} from '../../audio/voiceEngine';
import {
  createDefaultAudioMixerConfig,
  renderAudioMasterMix,
  type AudioMixerConfig,
  type MixerClipPlacement,
  type RenderedMasterMix,
} from '../../audio/audioMixer';
import type { DialogueSceneScript, DialogueTurn } from '../../audio/dialogueEngine';
import {
  findActiveScheduledDialogue,
  mapExpandedTimeToBaseTimeline,
  scheduleDialogueConversation,
  type DialogueSchedulePlan,
  type ScheduledDialogueEntry,
} from '../../audio/dialogueScheduler';
import type { AudioSubtitleCueRef } from '../../audio/audioLibrary';
import { formatSrtTime } from '../../subtitles/parsers';
import { blendGaitIntoPose, plantedGaitFromRootPath, type PlantedGaitFields } from '../../humanStudio/humanPlantedGait';
import {
  validateProductionBeforeExport,
  type ProductionValidationReport,
} from '../productionValidator';

export const SALTO_MIRADOR_DURATION_SEC = 60.0;
export const SALTO_MIRADOR_VAULT_START_SEC = 5.4;
export const SALTO_MIRADOR_VAULT_END_SEC = 8.4;
export const SALTO_MIRADOR_CLIMB_START_SEC = 16.0;
export const SALTO_MIRADOR_CLIMB_END_SEC = 20.4;
export const SALTO_MIRADOR_KNEEL_START_SEC = 21.0;
export const SALTO_MIRADOR_KNEEL_END_SEC = 27.4;
export const SALTO_MIRADOR_PUSH_START_SEC = 29.4;
export const SALTO_MIRADOR_PUSH_END_SEC = 35.4;
export const SALTO_MIRADOR_THROW_START_SEC = 37.2;
export const SALTO_MIRADOR_THROW_RELEASE_SEC = 38.75;
export const SALTO_MIRADOR_CATCH_APEX_SEC = 40.35;
export const SALTO_MIRADOR_BEACON_IGNITE_SEC = 46.8;
export const SALTO_MIRADOR_HIGHFIVE_START_SEC = 50.2;
export const SALTO_MIRADOR_HIGHFIVE_END_SEC = 55.6;

export interface SaltoMiradorAct {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  summary: string;
}

export const SALTO_MIRADOR_ACTS: readonly SaltoMiradorAct[] = [
  {
    id: 'acto_1',
    label: 'Acto I · Salto de Barrera',
    startSec: 0,
    endSec: 15.0,
    summary:
      'Atardecer dorado en la terraza del Mirador; Daniel corre y ejecuta un salto parkour (vault) sobre la barrera mientras Elena reacciona con sorpresa y alegría.',
  },
  {
    id: 'acto_2',
    label: 'Acto II · Escalada e Inspección',
    startSec: 15.0,
    endSec: 29.0,
    summary:
      'Elena escala la plataforma de carga con IK bilateral; Daniel se arrodilla a una pierna para inspeccionar el riel atascado de la consola solar.',
  },
  {
    id: 'acto_3',
    label: 'Acto III · Empuje y Pase Aéreo',
    startSec: 29.0,
    endSec: 44.0,
    summary:
      'Elena y Daniel empujan juntos la consola pesada sobre sus rieles; Elena lanza el núcleo solar en arco y Daniel lo atrapa en el aire con salto IK.',
  },
  {
    id: 'acto_4',
    label: 'Acto IV · Faro Encendido y Choca 5',
    startSec: 44.0,
    endSec: 60.0,
    summary:
      'Daniel gira y acopla el núcleo en el Faro Solar; los anillos dorados iluminan el horizonte y ambos celebran con un salto y choca esos cinco.',
  },
];

export interface SaltoMiradorCameraShot {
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

export const SALTO_MIRADOR_SHOTS: readonly SaltoMiradorCameraShot[] = [
  {
    id: 'shot_01_terrace_wide',
    label: 'Plano general · Terraza del Mirador al ocaso',
    startSec: 0,
    endSec: 5.2,
    fromPos: [-4.6, 2.55, 5.1],
    toPos: [-3.2, 1.95, 4.15],
    fromTarget: [-0.8, 1.25, -0.35],
    toTarget: [-1.2, 1.22, -0.15],
    fov: 42,
  },
  {
    id: 'shot_02_parkour_vault',
    label: 'Ángulo dinámico · Salto Parkour (Vault) de Daniel',
    startSec: 5.2,
    endSec: 9.8,
    fromPos: [-1.35, 1.18, 3.35],
    toPos: [-0.15, 1.38, 3.05],
    fromTarget: [-2.05, 1.25, 0.0],
    toTarget: [-0.65, 1.28, 0.05],
    fov: 40,
  },
  {
    id: 'shot_03_elena_surprise_joy',
    label: 'Primer plano expresivo · Elena (Sorpresa O → Alegre ^ ^)',
    startSec: 9.8,
    endSec: 15.2,
    fromPos: [-0.75, 1.48, 1.62],
    toPos: [-0.55, 1.49, 1.45],
    fromTarget: [0.18, 1.38, 0.32],
    toTarget: [0.18, 1.4, 0.32],
    fov: 31,
  },
  {
    id: 'shot_04_elena_climb',
    label: 'Plano medio · Elena escala la plataforma de carga',
    startSec: 15.2,
    endSec: 21.0,
    fromPos: [1.65, 1.55, 1.45],
    toPos: [1.35, 1.85, 1.15],
    fromTarget: [-0.35, 1.15, -1.25],
    toTarget: [-0.35, 1.45, -1.35],
    fov: 38,
  },
  {
    id: 'shot_05_daniel_kneel_inspect',
    label: 'Primer plano · Daniel arrodillado inspecciona el riel',
    startSec: 21.0,
    endSec: 28.8,
    fromPos: [-0.48, 1.12, 1.48],
    toPos: [-0.22, 1.05, 1.24],
    fromTarget: [0.68, 0.78, -0.35],
    toTarget: [0.76, 0.76, -0.42],
    fov: 35,
  },
  {
    id: 'shot_06_coop_push',
    label: 'Plano lateral · Empuje cooperativo de la consola solar',
    startSec: 28.8,
    endSec: 36.2,
    fromPos: [0.25, 1.48, 3.05],
    toPos: [1.55, 1.52, 2.95],
    fromTarget: [0.55, 1.05, -0.52],
    toTarget: [1.65, 1.05, -0.52],
    fov: 39,
  },
  {
    id: 'shot_07_throw_and_catch',
    label: 'Barrido aéreo · Lanzamiento de Elena y atrapada en salto',
    startSec: 36.2,
    endSec: 43.4,
    fromPos: [-0.75, 1.65, 4.05],
    toPos: [1.65, 1.75, 4.15],
    fromTarget: [0.35, 1.44, 0.08],
    toTarget: [1.55, 1.48, 0.02],
    fov: 43,
  },
  {
    id: 'shot_08_beacon_ignite',
    label: 'Clímax · Giro, activación y encendido del Faro Solar',
    startSec: 43.4,
    endSec: 49.8,
    fromPos: [1.35, 1.58, 2.55],
    toPos: [0.85, 2.15, 3.25],
    fromTarget: [2.95, 1.58, -0.45],
    toTarget: [3.2, 1.95, -0.52],
    fov: 42,
  },
  {
    id: 'shot_09_celebration_highfive',
    label: 'Celebración · Salto y choca esos cinco (^ ^)',
    startSec: 49.8,
    endSec: 55.8,
    fromPos: [1.55, 1.62, 3.65],
    toPos: [1.55, 1.68, 3.25],
    fromTarget: [1.55, 1.48, 0.05],
    toTarget: [1.55, 1.54, 0.05],
    fov: 40,
  },
  {
    id: 'shot_10_crane_finale',
    label: 'Final · Grúa sobre el Mirador iluminado',
    startSec: 55.8,
    endSec: 60.0,
    fromPos: [1.85, 1.95, 3.55],
    toPos: [3.85, 3.15, 6.25],
    fromTarget: [1.75, 1.48, -0.25],
    toTarget: [1.65, 1.62, -0.35],
    fov: 43,
  },
];

export function createSaltoMiradorDialogueScript(): DialogueSceneScript {
  const turns: DialogueTurn[] = [
    {
      id: 'sm_t01_elena',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: 'El sol está bajando. Si encendemos el faro ahora, el mirador volverá a brillar.',
      emotion: 'alegria',
      speed: 1.02,
      pitchShiftSemitones: 0,
      intensity: 0.78,
      pauseAfterSec: 0.55,
      startSecOverride: 1.4,
      spatialPanOverride: -0.22,
      facialExpression: 'alegre',
      bodyAnimation: 'conversar_pie',
    },
    {
      id: 'sm_t02_daniel',
      characterId: 'daniel-adult-m',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: '¡Toma ese salto! La barrera ya quedó atrás, Elena.',
      emotion: 'alegria',
      speed: 1.04,
      pitchShiftSemitones: 0,
      intensity: 0.84,
      pauseAfterSec: 0.55,
      startSecOverride: 8.6,
      spatialPanOverride: 0.24,
      facialExpression: 'alegre',
      bodyAnimation: 'conversar_pie',
    },
    {
      id: 'sm_t03_elena',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: '¡Qué aterrizaje! Yo subo a la plataforma por el núcleo solar.',
      emotion: 'alegria',
      speed: 1.03,
      pitchShiftSemitones: 0,
      intensity: 0.82,
      pauseAfterSec: 0.55,
      startSecOverride: 13.4,
      spatialPanOverride: -0.2,
      facialExpression: 'sorpresa',
      bodyAnimation: 'reaccion_sorpresa',
    },
    {
      id: 'sm_t04_daniel',
      characterId: 'daniel-adult-m',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: 'El riel de abajo está atascado. Necesitamos empujar esta consola juntos.',
      emotion: 'serio',
      speed: 1.0,
      pitchShiftSemitones: 0,
      intensity: 0.76,
      pauseAfterSec: 0.6,
      startSecOverride: 21.8,
      spatialPanOverride: 0.22,
      facialExpression: 'concentrado',
      bodyAnimation: 'manipular_objeto',
    },
    {
      id: 'sm_t05_elena',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: '¡A la cuenta de tres! ¡Empujemos con todo hacia el faro!',
      emotion: 'esfuerzo',
      speed: 1.02,
      pitchShiftSemitones: 0,
      intensity: 0.86,
      pauseAfterSec: 0.55,
      startSecOverride: 29.8,
      spatialPanOverride: -0.24,
      facialExpression: 'concentrado',
      bodyAnimation: 'manipular_objeto',
    },
    {
      id: 'sm_t06_elena',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: '¡Núcleo listo! ¡Daniel, atrápalo en el aire!',
      emotion: 'alegria',
      speed: 1.05,
      pitchShiftSemitones: 0,
      intensity: 0.88,
      pauseAfterSec: 0.55,
      startSecOverride: 36.6,
      spatialPanOverride: -0.32,
      facialExpression: 'alegre',
      bodyAnimation: 'senalizar_consola',
    },
    {
      id: 'sm_t07_daniel',
      characterId: 'daniel-adult-m',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: '¡Lo tengo! Acoplando el núcleo solar ahora mismo.',
      emotion: 'alegria',
      speed: 1.04,
      pitchShiftSemitones: 0,
      intensity: 0.88,
      pauseAfterSec: 0.55,
      startSecOverride: 43.4,
      spatialPanOverride: 0.3,
      facialExpression: 'alegre',
      bodyAnimation: 'manipular_objeto',
    },
    {
      id: 'sm_t08_elena',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: '¡Lo logramos, Daniel! ¡Choca esos cinco!',
      emotion: 'risa',
      speed: 1.02,
      pitchShiftSemitones: 0,
      intensity: 0.9,
      pauseAfterSec: 0.6,
      startSecOverride: 50.6,
      spatialPanOverride: 0.0,
      facialExpression: 'alegre',
      bodyAnimation: 'conversar_pie',
    },
  ];

  return {
    id: 'salto_mirador_script',
    title: 'Salto en el Mirador',
    description:
      'Episodio de 1 minuto al atardecer dorado donde Elena y Daniel ejecutan parkour vault, escalada, empuje cooperativo, lanzamiento con atrapada IK y celebración con los humanos estilizados.',
    characterVoiceMap: {
      'elena-adult-f': 'voice-elena',
      'daniel-adult-m': 'voice-daniel',
    },
    turns,
    createdAt: '2026-12-05T00:00:00.000Z',
  };
}

export interface SaltoMiradorProject {
  id: string;
  title: string;
  durationSec: number;
  subtitlesEnabled: boolean;
  goldenRaysEnabled: boolean;
  cameraMode: 'cinematic' | 'free';
  dialogueScript: DialogueSceneScript;
  mixerConfig: AudioMixerConfig;
}

export function createDefaultSaltoMiradorProject(): SaltoMiradorProject {
  const mixerConfig = createDefaultAudioMixerConfig();
  mixerConfig.tracks.dialogos.volume = 1.15;
  mixerConfig.tracks.musica.volume = 0.44;
  mixerConfig.tracks.efectos.volume = 0.72;
  mixerConfig.tracks.ambiente.volume = 0.34;
  mixerConfig.duckAmount = 0.56;
  return {
    id: 'prod_salto_mirador',
    title: 'Salto en el Mirador',
    durationSec: SALTO_MIRADOR_DURATION_SEC,
    subtitlesEnabled: true,
    goldenRaysEnabled: true,
    cameraMode: 'cinematic',
    dialogueScript: createSaltoMiradorDialogueScript(),
    mixerConfig,
  };
}

export function cleanSaltoMiradorSubtitleText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Deterministic PRNG for warm rooftop breeze & crisp foley SFX */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an upbeat Pixar-style golden-hour adventure score (warm acoustic marimba/piano arpeggio +
 * lush synth pads + uplifting climax chord swell when the Solar Beacon ignites at t=46.8s).
 */
function synthesizeSaltoMiradorMusic(durationSec: number): Float32Array {
  const sr = VOICE_SAMPLE_RATE;
  const total = Math.floor(durationSec * sr);
  const out = new Float32Array(total);

  // Uplifting major-9th progression: Fmaj7 -> G6 -> Em7 -> Am7 -> Dmaj7 -> Gmaj9
  const chords = [
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 329.63], // G6
    [164.81, 196.0, 246.94, 293.66], // Em7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [146.83, 220.0, 293.66, 369.99], // Dmaj7 (bright lift!)
    [196.0, 246.94, 293.66, 440.0], // Gmaj9 (celebration!)
  ];

  const arpPattern = [0, 1, 2, 3, 2, 1, 3, 2];

  for (let i = 0; i < total; i++) {
    const t = i / sr;
    const barDur = 3.75;
    const chordIdx =
      t >= SALTO_MIRADOR_BEACON_IGNITE_SEC
        ? 5
        : Math.floor(t / barDur) % 5;
    const chord = chords[chordIdx]!;

    // Warm pad
    let pad = 0;
    for (let k = 0; k < chord.length; k++) {
      const f = chord[k]!;
      pad += Math.sin(2 * Math.PI * f * t + k * 0.4) * 0.055;
      pad += Math.sin(2 * Math.PI * f * 2 * t) * 0.015;
    }

    // Playful marimba/kalimba eighth-note pulse
    const stepDur = 0.25;
    const stepIdx = Math.floor(t / stepDur);
    const localT = t - stepIdx * stepDur;
    const arpNote = chord[arpPattern[stepIdx % arpPattern.length]!]! * 2;
    const pluckEnv = Math.exp(-localT * 11.5);
    const pluck =
      (Math.sin(2 * Math.PI * arpNote * localT) +
        0.25 * Math.sin(2 * Math.PI * arpNote * 2 * localT)) *
      pluckEnv *
      0.068;

    // Gentle rhythmic kick/pulse on upbeat beats
    const beatT = t % 0.5;
    const pulse = Math.sin(2 * Math.PI * (82 * Math.exp(-beatT * 16)) * beatT) * Math.exp(-beatT * 18) * 0.08;

    // Triumphant brassy shimmer after Solar Beacon ignition (t >= 46.8s)
    const climaxBoost = smoothstep((t - 46.6) / 1.2) * (1 - smoothstep((t - 58.2) / 1.8));
    const shimmer =
      climaxBoost *
      (Math.sin(2 * Math.PI * 587.33 * t) * 0.045 +
        Math.sin(2 * Math.PI * 783.99 * t) * 0.04 +
        Math.sin(2 * Math.PI * 1174.66 * t) * 0.02);

    const fadeIn = smoothstep(t / 1.4);
    const fadeOut = 1 - smoothstep((t - (durationSec - 2.0)) / 2.0);
    out[i] = clamp((pad + pluck + pulse + shimmer) * fadeIn * fadeOut, -0.85, 0.85);
  }

  return out;
}

/** Warm breezy golden-hour rooftop ambience */
function synthesizeRooftopAmbience(durationSec: number): Float32Array {
  const sr = VOICE_SAMPLE_RATE;
  const total = Math.floor(durationSec * sr);
  const out = new Float32Array(total);
  const rand = mulberry32(4042026);
  let lp = 0;
  for (let i = 0; i < total; i++) {
    const t = i / sr;
    const w = rand() * 2 - 1;
    lp = lp * 0.965 + w * 0.035;
    const gust = 0.65 + 0.35 * Math.sin(t * 0.45) * Math.sin(t * 0.19 + 1.1);
    out[i] = lp * 0.11 * gust;
  }
  return out;
}

/** Synthesizes action-synchronized SFX: vault whoosh, landing thuds, console slide, toss, catch, beacon ignite, high-five slap */
function synthesizeActionSfx(durationSec: number): Float32Array {
  const sr = VOICE_SAMPLE_RATE;
  const total = Math.floor(durationSec * sr);
  const out = new Float32Array(total);
  const rand = mulberry32(99123);

  const addWhoosh = (startSec: number, durSec: number, peakFreq: number, gain: number) => {
    const s0 = Math.floor(startSec * sr);
    const len = Math.floor(durSec * sr);
    let bp = 0;
    for (let i = 0; i < len; i++) {
      const idx = s0 + i;
      if (idx < 0 || idx >= total) continue;
      const u = i / len;
      const env = Math.sin(u * Math.PI);
      const n = rand() * 2 - 1;
      bp = bp * 0.82 + n * 0.18;
      const tone = Math.sin(2 * Math.PI * (peakFreq * (0.5 + u)) * (i / sr)) * 0.25;
      out[idx] += (bp * 0.8 + tone) * env * gain;
    }
  };

  const addThud = (startSec: number, freq: number, gain: number) => {
    const s0 = Math.floor(startSec * sr);
    const len = Math.floor(0.22 * sr);
    for (let i = 0; i < len; i++) {
      const idx = s0 + i;
      if (idx < 0 || idx >= total) continue;
      const lt = i / sr;
      const env = Math.exp(-lt * 22);
      out[idx] += Math.sin(2 * Math.PI * freq * Math.exp(-lt * 8) * lt) * env * gain;
    }
  };

  const addClap = (startSec: number, gain: number) => {
    const s0 = Math.floor(startSec * sr);
    const len = Math.floor(0.16 * sr);
    for (let i = 0; i < len; i++) {
      const idx = s0 + i;
      if (idx < 0 || idx >= total) continue;
      const lt = i / sr;
      const env = Math.exp(-lt * 34);
      const snap = (rand() * 2 - 1) * 0.75 + Math.sin(2 * Math.PI * 980 * lt) * 0.25;
      out[idx] += snap * env * gain;
    }
  };

  const addBeaconChord = (startSec: number, durSec: number, gain: number) => {
    const s0 = Math.floor(startSec * sr);
    const len = Math.floor(durSec * sr);
    const freqs = [293.66, 440.0, 587.33, 880.0, 1174.66];
    for (let i = 0; i < len; i++) {
      const idx = s0 + i;
      if (idx < 0 || idx >= total) continue;
      const lt = i / sr;
      const env = smoothstep(lt / 0.35) * Math.exp(-Math.max(0, lt - 0.5) * 0.65);
      let s = 0;
      for (const f of freqs) s += Math.sin(2 * Math.PI * f * lt) * 0.2;
      out[idx] += s * env * gain;
    }
  };

  // Vault whoosh & cushioned landing
  addWhoosh(6.1, 1.2, 420, 0.34);
  addThud(7.85, 115, 0.38);

  // Elena climb grip & platform step
  addThud(17.4, 145, 0.25);
  addThud(19.6, 125, 0.28);

  // Heavy console rail slide rumble (t = 29.8..35.2)
  const slideS0 = Math.floor(29.8 * sr);
  const slideLen = Math.floor(5.2 * sr);
  let rumble = 0;
  for (let i = 0; i < slideLen; i++) {
    const idx = slideS0 + i;
    if (idx < 0 || idx >= total) continue;
    const u = i / slideLen;
    const env = Math.sin(u * Math.PI);
    rumble = rumble * 0.94 + (rand() * 2 - 1) * 0.06;
    out[idx] += (rumble * 0.6 + Math.sin(2 * Math.PI * 68 * (i / sr)) * 0.14) * env * 0.24;
  }
  addThud(35.15, 95, 0.36); // metallic lock clunk!

  // Power core throw whoosh & leaping catch clap
  addWhoosh(38.6, 1.35, 620, 0.36);
  addClap(40.35, 0.42);
  addThud(41.4, 110, 0.32);

  // Solar Beacon ignition chord!
  addBeaconChord(SALTO_MIRADOR_BEACON_IGNITE_SEC, 4.2, 0.38);

  // High-five celebratory slap!
  addWhoosh(51.4, 0.65, 520, 0.22);
  addClap(52.55, 0.55);

  for (let i = 0; i < total; i++) {
    out[i] = clamp(out[i]!, -0.92, 0.92);
  }
  return out;
}

export interface RenderedSaltoMiradorAudio {
  masterMix: RenderedMasterMix;
  schedulePlan: DialogueSchedulePlan;
  turns: readonly ScheduledDialogueEntry[];
  visemeMap: Record<string, VoiceVisemeCue[]>;
  subtitles: AudioSubtitleCueRef[];
  effectiveDurationSec: number;
  validation: ProductionValidationReport;
}

export function renderSaltoMiradorMasterAudio(
  project: SaltoMiradorProject
): RenderedSaltoMiradorAudio {
  const synthEntries = project.dialogueScript.turns.map((turn) => {
    const synth = synthesizeSpanishVoiceCached({
      id: turn.id,
      characterId: turn.characterId,
      profileId: turn.profileId,
      text: turn.text,
      engine: 'formant_es_mx',
      emotion: turn.emotion as VoiceEmotionId,
      speed: turn.speed,
      pitchShiftSemitones: turn.pitchShiftSemitones,
      volume: 1.0,
      intensity: turn.intensity,
    });
    const pcm = synth.pcm ?? new Float32Array(Math.round(VOICE_SAMPLE_RATE * 0.5));
    const pan =
      turn.spatialPanOverride ?? (turn.characterId === 'elena-adult-f' ? -0.22 : 0.22);
    return {
      turn,
      pcm,
      sampleRate: synth.sampleRate || VOICE_SAMPLE_RATE,
      durationSec: synth.durationSec,
      visemes: synth.visemeCues,
      pan,
      wavBlob: encodePcmToWavBlob([pcm], synth.sampleRate || VOICE_SAMPLE_RATE),
    };
  });

  const schedulePlan = scheduleDialogueConversation(
    synthEntries.map((entry) => ({
      id: entry.turn.id,
      characterId: entry.turn.characterId,
      characterName: entry.turn.characterName,
      profileId: entry.turn.profileId,
      text: entry.turn.text,
      emotion: entry.turn.emotion,
      audioPcm: entry.pcm,
      sampleRate: entry.sampleRate,
      measuredDurationSec: entry.durationSec,
      requestedStartSec: entry.turn.startSecOverride ?? 0,
      pauseAfterSec: Math.max(0.42, entry.turn.pauseAfterSec),
      allowOverlap: Boolean(entry.turn.allowOverlap),
      pan: entry.pan,
      visemes: entry.visemes,
    })),
    {
      baseDurationSec: project.durationSec,
      initialCursorSec: 2.2,
      defaultPauseSec: 0.65,
      minGapSec: 0.35,
      tailPaddingSec: 1.8,
    }
  );

  const effectiveDurationSec = Math.max(project.durationSec, schedulePlan.requiredDurationSec);

  const clips: MixerClipPlacement[] = [];
  const visemeMap: Record<string, VoiceVisemeCue[]> = {};
  const subtitles: AudioSubtitleCueRef[] = [];

  for (let i = 0; i < synthEntries.length; i++) {
    const entry = synthEntries[i]!;
    const sched = schedulePlan.entries[i]!;
    visemeMap[entry.turn.id] = entry.visemes;
    clips.push({
      id: entry.turn.id,
      trackId: 'dialogos',
      label: `${entry.turn.characterName}: ${entry.turn.text.slice(0, 24)}`,
      mono: entry.pcm,
      startSec: sched.startSec,
      gain: 1.08,
      pan: entry.pan,
    });
    subtitles.push({
      id: entry.turn.id,
      speaker: entry.turn.characterName,
      text: cleanSaltoMiradorSubtitleText(entry.turn.text),
      startSec: sched.startSec,
      endSec: sched.endSec,
    });
  }

  clips.push({
    id: 'sm_music_bed',
    trackId: 'musica',
    label: 'Banda sonora atardecer dorado',
    mono: synthesizeSaltoMiradorMusic(effectiveDurationSec),
    startSec: 0,
    gain: 0.92,
    pan: 0,
  });

  clips.push({
    id: 'sm_rooftop_ambience',
    trackId: 'ambiente',
    label: 'Brisa terraza del Mirador',
    mono: synthesizeRooftopAmbience(effectiveDurationSec),
    startSec: 0,
    gain: 0.78,
    pan: 0,
  });

  clips.push({
    id: 'sm_action_sfx',
    trackId: 'efectos',
    label: 'Efectos de parkour, consola y faro',
    mono: synthesizeActionSfx(effectiveDurationSec),
    startSec: 0,
    gain: 0.96,
    pan: 0,
  });

  const masterMix = renderAudioMasterMix({
    durationSec: effectiveDurationSec,
    clips,
    config: project.mixerConfig,
    sampleRate: VOICE_SAMPLE_RATE,
    autoExpandForDialogues: true,
  });

  const validation = validateProductionBeforeExport({
    projectId: project.id,
    projectTitle: project.title,
    durationSec: masterMix.durationSec,
    dialogues: schedulePlan.entries,
    subtitles,
    mixerClips: clips,
    mixerSampleRate: VOICE_SAMPLE_RATE,
  });

  return {
    masterMix,
    schedulePlan,
    turns: schedulePlan.entries,
    visemeMap,
    subtitles,
    effectiveDurationSec: masterMix.durationSec,
    validation,
  };
}

export type PowerCoreState =
  | { mode: 'platform_pedestal'; worldPos: [number, number, number] }
  | { mode: 'elena_hand_r' }
  | { mode: 'flying'; worldPos: [number, number, number]; spinRad: number }
  | { mode: 'daniel_hands' }
  | { mode: 'beacon_socket'; worldPos: [number, number, number]; pulse: number };

export interface EvaluatedSaltoMiradorScene {
  timeSec: number;
  act: SaltoMiradorAct;
  shot: SaltoMiradorCameraShot;
  camera: {
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
    isManual: boolean;
  };
  elena: {
    worldPos: [number, number, number];
    worldYaw: number;
    frame: PhysicalActorFrame;
    speaking: boolean;
    activeAction: ComplexActionId | 'locomotion' | 'idle';
  };
  daniel: {
    worldPos: [number, number, number];
    worldYaw: number;
    frame: PhysicalActorFrame;
    speaking: boolean;
    activeAction: ComplexActionId | 'locomotion' | 'idle';
  };
  relayConsoleX: number;
  powerCore: PowerCoreState;
  beaconIgnition: number; // 0..1
  beaconRingAngleRad: number;
  titleCardAlpha: number;
  activeSubtitle: {
    speaker: string;
    text: string;
    characterId: string;
  } | null;
}

// HP2.2: trayectorias PURAS (x, z) de los tramos caminados: la fase de la marcha sale de la distancia recorrida
// (plantedGaitFromRootPath, compartido) y el pie de apoyo queda fijo en el suelo. Deben coincidir con las posiciones
// que usa buildTimelineState en cada tramo.
const relayConsoleXAt = (tt: number) =>
  lerp(0.65, 1.95, smoothstep((tt - SALTO_MIRADOR_PUSH_START_SEC) / (SALTO_MIRADOR_PUSH_END_SEC - SALTO_MIRADOR_PUSH_START_SEC)));
const elenaWalkToClimb = (tt: number): [number, number] => {
  const u = smoothstep((tt - 15.0) / 1.0);
  return [lerp(0.22, -0.35, u), lerp(0.34, -0.68, u)];
};
const elenaWalkFromConsole = (tt: number): [number, number] => {
  const u = smoothstep((tt - SALTO_MIRADOR_PUSH_END_SEC) / (SALTO_MIRADOR_THROW_START_SEC - SALTO_MIRADOR_PUSH_END_SEC));
  return [lerp(relayConsoleXAt(tt) - 0.64, -0.45, u), lerp(-0.3, 0.32, u)];
};
const elenaWalkToHighFive = (tt: number): [number, number] => {
  const u = smoothstep((tt - 45.2) / 4.4);
  return [lerp(-0.45, 1.08, u), lerp(0.32, 0.14, u)];
};
const danielWalkToKneel = (tt: number): [number, number] => {
  const u = smoothstep((tt - 15.8) / (SALTO_MIRADOR_KNEEL_START_SEC - 15.8));
  return [lerp(-0.78, 0.58, u), lerp(0.0, 0.16, u)];
};
const danielWalkToConsole = (tt: number): [number, number] => {
  const u = smoothstep((tt - SALTO_MIRADOR_KNEEL_END_SEC) / (SALTO_MIRADOR_PUSH_START_SEC - SALTO_MIRADOR_KNEEL_END_SEC));
  return [lerp(0.58, relayConsoleXAt(tt) - 0.64, u), lerp(0.16, -0.82, u)];
};

function buildIdleOrWalkFrame(opts: {
  timeSec: number;
  props: HumanComputedProportions;
  walkMode: 'idle' | 'walk' | 'run';
  walkSpeed: number;
  speaking: boolean;
  expression: HumanExpressionId;
  exprWeight: number;
  viseme: HumanVisemeId;
  visemeStrength: number;
  gazeYawDeg: number;
  gazePitchDeg: number;
  headLookYawRad: number;
  phaseOffset: number;
  /** HP2.2: marcha plantada desde la trayectoria real (helper compartido plantedGaitFromRootPath). */
  gait?: PlantedGaitFields;
}): PhysicalActorFrame {
  const t = opts.timeSec;
  const breath = Math.sin(t * 1.85 + opts.phaseOffset) * 0.015;
  const sway = Math.sin(t * 0.65 + opts.phaseOffset) * 0.014;
  const talkAmp = opts.speaking ? 1 : 0;
  const talkCad = Math.sin(t * 5.6 + opts.phaseOffset);
  const talkSub = Math.cos(t * 3.8 + opts.phaseOffset);

  // Pose de reposo/conversación; la marcha se MEZCLA encima (capa compartida blendGaitIntoPose) con el peso que da la
  // velocidad real de la trayectoria: arrancar y frenar son continuos (antes conmutaba reposo ↔ ciclo por tiempo).
  const pose: { pelvisPos: [number, number, number]; joints: Record<string, [number, number, number]> } = {
    pelvisPos: [sway, opts.props.hipY + breath * 0.16, 0],
    joints: {
      spine: [0.025 + breath * 0.32, -sway * 1.2, -sway * 1.3],
      chest: [breath * 0.85, talkAmp * talkSub * 0.05, 0],
      neck: [talkAmp * Math.sin(t * 4.5) * 0.03, opts.headLookYawRad * 0.45, 0],
      head: [talkAmp * Math.sin(t * 6.0) * 0.035, opts.headLookYawRad * 0.55, sway * 0.7],
      shoulderL: [-0.06 - talkAmp * (0.18 + talkCad * 0.09), 0.06, 0.12 + talkAmp * 0.06],
      elbowL: [-0.22 - talkAmp * (0.72 + Math.max(0, talkCad) * 0.24), 0, -0.04],
      wristL: [talkAmp * talkSub * 0.15, 0, 0],
      shoulderR: [-0.06 - talkAmp * (0.16 - talkCad * 0.08), -0.06, -0.12 - talkAmp * 0.05],
      elbowR: [-0.20 - talkAmp * (0.64 + Math.max(0, -talkCad) * 0.2), 0, 0.04],
      wristR: [talkAmp * talkCad * 0.15, 0, 0],
      hipL: [0.02, 0, 0.03],
      kneeL: [0.04, 0, 0],
      ankleL: [-0.02, 0, 0],
      hipR: [-0.04, 0, -0.025],
      kneeR: [0.08, 0, 0],
      ankleR: [-0.04, 0, 0],
    },
  };
  const gaitK = opts.walkMode === 'idle' ? 0 : opts.gait ? opts.gait.locomotionBlend : opts.walkSpeed > 0.05 ? 1 : 0;
  if (gaitK > 0.003) {
    const run = opts.walkMode === 'run';
    const gait = evaluateBiomechanicalLocomotion({
      mode: run ? 'correr_rapido' : 'caminar_normal',
      timeSec: t,
      props: opts.props,
      speedMul: opts.walkSpeed,
      strideScale: run ? 1.15 : 1.0,
      armSwing: 1.05,
      fatigue: 0.04,
      locomotionWeight: 1.0,
      armsWeight: 1.0,
      torsoWeight: 1.0,
      seedOffset: opts.phaseOffset,
      phaseCycles: run ? undefined : opts.gait?.locomotionPhase,
      groundSpeed: run ? undefined : opts.gait?.locomotionSpeed,
    });
    blendGaitIntoPose(pose, { ...gait, chestRot: [gait.chestRot[0] + breath * 0.4, gait.chestRot[1], gait.chestRot[2]] }, gaitK);
    const k = Math.min(1, gaitK);
    pose.joints.neck = [pose.joints.neck![0] * (1 - k), opts.headLookYawRad * (0.45 - 0.05 * k), 0];
    pose.joints.head = [pose.joints.head![0] * (1 - k), opts.headLookYawRad * (0.55 + 0.05 * k), sway * (0.7 - 0.2 * k)];
  }
  const walking = gaitK > 0.5;
  const run = walking && opts.walkMode === 'run';
  return {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: pose.pelvisPos,
    jointOverrides: pose.joints,
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: (run ? 'puno' : walking ? 'relajada' : opts.speaking ? 'abierta' : 'relajada') as HumanHandPoseId,
    rightHandPose: (run ? 'puno' : walking ? 'relajada' : opts.speaking ? 'abierta' : 'relajada') as HumanHandPoseId,
    expression: opts.expression,
    expressionWeight: opts.exprWeight,
    viseme: opts.viseme,
    visemeStrength: opts.speaking ? Math.max(0.28, opts.visemeStrength) : 0,
    gazeYawDeg: opts.gazeYawDeg,
    gazePitchDeg: opts.gazePitchDeg,
  };
}

export function evaluateSaltoMiradorScene(params: {
  timeSec: number;
  project: SaltoMiradorProject;
  elenaProps: HumanComputedProportions;
  danielProps: HumanComputedProportions;
  visemeMap?: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
}): EvaluatedSaltoMiradorScene {
  const { project, elenaProps, danielProps, visemeMap = {}, scheduledDialogues } = params;
  const effDur = params.effectiveDurationSec ?? project.durationSec;
  const rawT = clamp(params.timeSec, 0, effDur);
  const t = mapExpandedTimeToBaseTimeline(rawT, effDur, project.durationSec);

  const act =
    SALTO_MIRADOR_ACTS.find((a) => t >= a.startSec && t < a.endSec) ??
    SALTO_MIRADOR_ACTS[SALTO_MIRADOR_ACTS.length - 1]!;
  const shot =
    SALTO_MIRADOR_SHOTS.find((s) => t >= s.startSec && t < s.endSec) ??
    SALTO_MIRADOR_SHOTS[SALTO_MIRADOR_SHOTS.length - 1]!;
  const shotU = smoothstep((t - shot.startSec) / Math.max(0.001, shot.endSec - shot.startSec));

  const camPos: [number, number, number] = [
    lerp(shot.fromPos[0], shot.toPos[0], shotU),
    lerp(shot.fromPos[1], shot.toPos[1], shotU),
    lerp(shot.fromPos[2], shot.toPos[2], shotU),
  ];
  const camTarget: [number, number, number] = [
    lerp(shot.fromTarget[0], shot.toTarget[0], shotU),
    lerp(shot.fromTarget[1], shot.toTarget[1], shotU),
    lerp(shot.fromTarget[2], shot.toTarget[2], shotU),
  ];

  // Active dialogue & real lip-sync viseme sampling
  let activeTurn: DialogueTurn | null = null;
  let activeLocalSec = 0;
  if (scheduledDialogues && scheduledDialogues.length > 0) {
    const found = findActiveScheduledDialogue(scheduledDialogues, rawT);
    if (found) {
      activeTurn = project.dialogueScript.turns.find((tr) => tr.id === found.id) ?? null;
      activeLocalSec = Math.max(0, rawT - found.startSec);
    }
  } else {
    for (const tr of project.dialogueScript.turns) {
      const start = tr.startSecOverride ?? 0;
      const approxDur = Math.max(1.8, Math.min(4.6, tr.text.length * 0.056));
      if (t >= start && t <= start + approxDur) {
        activeTurn = tr;
        activeLocalSec = t - start;
        break;
      }
    }
  }

  const elenaSpeaking = activeTurn?.characterId === 'elena-adult-f';
  const danielSpeaking = activeTurn?.characterId === 'daniel-adult-m';
  const elenaSpeech =
    elenaSpeaking && activeTurn && visemeMap[activeTurn.id]
      ? sampleVoiceVisemeAt(visemeMap[activeTurn.id]!, activeLocalSec)
      : { viseme: (elenaSpeaking ? 'A' : 'silencio') as HumanVisemeId, strength: elenaSpeaking ? 0.6 : 0 };
  const danielSpeech =
    danielSpeaking && activeTurn && visemeMap[activeTurn.id]
      ? sampleVoiceVisemeAt(visemeMap[activeTurn.id]!, activeLocalSec)
      : { viseme: (danielSpeaking ? 'A' : 'silencio') as HumanVisemeId, strength: danielSpeaking ? 0.6 : 0 };

  // Movable Solar Relay Console X coordinate along steel floor rails (0.65 -> 1.95 during push)
  const pushProgress = smoothstep(
    (t - SALTO_MIRADOR_PUSH_START_SEC) /
      (SALTO_MIRADOR_PUSH_END_SEC - SALTO_MIRADOR_PUSH_START_SEC)
  );
  const relayConsoleX = lerp(0.65, 1.95, pushProgress);

  // Solar Beacon ignition & ring spin
  const beaconIgnition = smoothstep((t - SALTO_MIRADOR_BEACON_IGNITE_SEC) / 1.4);
  const beaconRingAngleRad =
    t * 0.45 + Math.max(0, t - SALTO_MIRADOR_BEACON_IGNITE_SEC) * 2.85;

  // =========================================================================
  // ELENA CHOREOGRAPHY (Surprise/Joy -> Ledge Climb -> Coop Push -> Throw -> High-Five)
  // =========================================================================
  let elenaPos: [number, number, number] = [0.22, 0, 0.34];
  let elenaYaw = -1.25;
  let elenaAction: ComplexActionId | 'locomotion' | 'idle' = 'idle';
  let elenaFrame: PhysicalActorFrame;

  if (t < 15.0) {
    // Watching Daniel approach and vault barrier: Sorpresa ("O" mouth!) during vault -> Alegre (^ ^ eyes!) after landing!
    elenaPos = [0.22, 0, 0.34];
    elenaYaw = lerp(-1.35, -0.78, smoothstep((t - 6.0) / 3.5));
    const elenaExpr: HumanExpressionId =
      t >= 5.6 && t < 11.4
        ? 'sorpresa'
        : t >= 11.4
          ? 'alegria'
          : 'sonrisa';
    const elenaW = t >= 5.6 && t < 11.4 ? 0.96 : t >= 11.4 ? 0.94 : 0.72;
    elenaFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: elenaProps,
      walkMode: 'idle',
      walkSpeed: 0,
      speaking: elenaSpeaking,
      expression: elenaExpr,
      exprWeight: elenaW,
      viseme: elenaSpeech.viseme,
      visemeStrength: elenaSpeech.strength,
      gazeYawDeg: t < 8.5 ? -14 : 6,
      gazePitchDeg: t >= 5.8 && t < 8.2 ? 12 : 0,
      headLookYawRad: t < 8.5 ? -0.18 : 0.08,
      phaseOffset: 0.3,
    });
  } else if (t < SALTO_MIRADOR_CLIMB_START_SEC) {
    // Jogging toward stepped cargo terrace
    const u = smoothstep((t - 15.0) / 1.0);
    elenaPos = [lerp(0.22, -0.35, u), 0, lerp(0.34, -0.68, u)];
    elenaYaw = Math.PI; // facing -Z toward cargo block
    elenaAction = 'locomotion';
    elenaFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: elenaProps,
      walkMode: 'walk',
      gait: plantedGaitFromRootPath(elenaProps, elenaWalkToClimb, 15.0, t),
      walkSpeed: 1.15,
      speaking: elenaSpeaking,
      expression: 'determinacion',
      exprWeight: 0.82,
      viseme: elenaSpeech.viseme,
      visemeStrength: elenaSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 6,
      headLookYawRad: 0,
      phaseOffset: 0.3,
    });
  } else if (t < SALTO_MIRADOR_CLIMB_END_SEC) {
    // COMPLEX ACTION #2: Ledge Climb-Up onto stepped cargo terrace!
    const u = clamp(
      (t - SALTO_MIRADOR_CLIMB_START_SEC) /
        (SALTO_MIRADOR_CLIMB_END_SEC - SALTO_MIRADOR_CLIMB_START_SEC),
      0,
      1
    );
    elenaPos = [-0.35, 0, lerp(-0.68, -1.22, smoothstep((u - 0.3) / 0.55))];
    elenaYaw = Math.PI;
    elenaAction = 'escalar_bloque';
    elenaFrame = evaluateComplexActionPose({
      action: 'escalar_bloque',
      progress: u,
      timeSec: t,
      props: elenaProps,
      expressionOverride: u > 0.78 ? 'alegria' : 'determinacion',
      expressionWeight: 0.88,
    });
  } else if (t < 26.8) {
    // Standing atop cargo terrace retrieving glowing Solar Power Core & looking down at Daniel
    elenaPos = [-0.35, 0.56, -1.22];
    elenaYaw = 0.65;
    elenaFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: elenaProps,
      walkMode: 'idle',
      walkSpeed: 0,
      speaking: elenaSpeaking,
      expression: 'curiosidad',
      exprWeight: 0.82,
      viseme: elenaSpeech.viseme,
      visemeStrength: elenaSpeech.strength,
      gazeYawDeg: 10,
      gazePitchDeg: -14,
      headLookYawRad: 0.14,
      phaseOffset: 0.5,
    });
  } else if (t < SALTO_MIRADOR_PUSH_START_SEC) {
    // Hopping down cleanly from terrace to console left push side
    const u = smoothstep((t - 26.8) / (SALTO_MIRADOR_PUSH_START_SEC - 26.8));
    const hopArc = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) * 0.24 : 0;
    const dropY = lerp(0.56, 0, smoothstep(u / 0.48)) + hopArc;
    elenaPos = [lerp(-0.35, relayConsoleX - 0.68, u), dropY, lerp(-1.22, -0.32, u)];
    elenaYaw = Math.PI * 0.5; // facing +X toward console
    elenaAction = 'locomotion';
    elenaFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: elenaProps,
      walkMode: 'walk',
      walkSpeed: 1.05,
      speaking: elenaSpeaking,
      expression: 'determinacion',
      exprWeight: 0.86,
      viseme: elenaSpeech.viseme,
      visemeStrength: elenaSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 0,
      headLookYawRad: 0,
      phaseOffset: 0.4,
    });
  } else if (t < SALTO_MIRADOR_PUSH_END_SEC) {
    // COMPLEX ACTION #4: Cooperative Heavy Relay-Console Push!
    const u = clamp(
      (t - SALTO_MIRADOR_PUSH_START_SEC) /
        (SALTO_MIRADOR_PUSH_END_SEC - SALTO_MIRADOR_PUSH_START_SEC),
      0,
      1
    );
    elenaPos = [relayConsoleX - 0.64, 0, -0.30];
    elenaYaw = Math.PI * 0.5;
    elenaAction = 'empujar_cooperativo';
    elenaFrame = evaluateComplexActionPose({
      action: 'empujar_cooperativo',
      progress: u,
      timeSec: t,
      props: elenaProps,
      expressionOverride: 'determinacion',
      expressionWeight: 0.94,
    });
    if (elenaSpeaking) {
      elenaFrame.viseme = elenaSpeech.viseme;
      elenaFrame.visemeStrength = Math.max(0.32, elenaSpeech.strength);
    }
  } else if (t < SALTO_MIRADOR_THROW_START_SEC) {
    // Stepping back to throw stance holding the glowing Solar Power Core!
    const u = smoothstep((t - SALTO_MIRADOR_PUSH_END_SEC) / (SALTO_MIRADOR_THROW_START_SEC - SALTO_MIRADOR_PUSH_END_SEC));
    elenaPos = [lerp(relayConsoleX - 0.64, -0.45, u), 0, lerp(-0.30, 0.32, u)];
    elenaYaw = Math.PI * 0.46;
    elenaAction = 'locomotion';
    elenaFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: elenaProps,
      walkMode: 'walk',
      gait: plantedGaitFromRootPath(elenaProps, elenaWalkFromConsole, SALTO_MIRADOR_PUSH_END_SEC, t),
      walkSpeed: 1.0,
      speaking: elenaSpeaking,
      expression: 'alegria',
      exprWeight: 0.85,
      viseme: elenaSpeech.viseme,
      visemeStrength: elenaSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 0,
      headLookYawRad: 0,
      phaseOffset: 0.4,
    });
  } else if (t < 40.4) {
    // COMPLEX ACTION #5: Athletic Wind-Up Throw launching the Solar Power Core across rooftop!
    const u = clamp((t - SALTO_MIRADOR_THROW_START_SEC) / 3.2, 0, 1);
    elenaPos = [-0.45, 0, 0.32];
    elenaYaw = Math.PI * 0.46;
    elenaAction = 'lanzar_objeto';
    elenaFrame = evaluateComplexActionPose({
      action: 'lanzar_objeto',
      progress: u,
      timeSec: t,
      props: elenaProps,
      expressionOverride: u > 0.5 ? 'alegria' : 'determinacion',
      expressionWeight: 0.92,
    });
  } else if (t < SALTO_MIRADOR_HIGHFIVE_START_SEC) {
    // Running happily toward center terrace to meet Daniel as Beacon lights up!
    const u = smoothstep((t - 45.2) / 4.4);
    elenaPos = [lerp(-0.45, 1.08, u), 0, lerp(0.32, 0.14, u)];
    elenaYaw = Math.PI * 0.5;
    const isMoving = t >= 45.2 && t < 49.6;
    elenaAction = isMoving ? 'locomotion' : 'idle';
    elenaFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: elenaProps,
      walkMode: 'walk',
      walkSpeed: 0.95,
      // HP2.2: 1.5 m en 4.4 s es caminar (pico ≈0.5 m/s), no correr: antes ciclo de carrera a paso de paseo.
      gait: plantedGaitFromRootPath(elenaProps, elenaWalkToHighFive, 45.2, t),
      speaking: elenaSpeaking,
      expression: t >= SALTO_MIRADOR_BEACON_IGNITE_SEC ? 'alegria' : 'sorpresa',
      exprWeight: 0.92,
      viseme: elenaSpeech.viseme,
      visemeStrength: elenaSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: t >= 46.8 ? 10 : 0,
      headLookYawRad: 0,
      phaseOffset: 0.3,
    });
  } else if (t < SALTO_MIRADOR_HIGHFIVE_END_SEC) {
    // COMPLEX ACTION #8: Celebratory Jump + Synchronized High-Five (^ ^ Happy Eyes!)
    const u = clamp(
      (t - SALTO_MIRADOR_HIGHFIVE_START_SEC) /
        (SALTO_MIRADOR_HIGHFIVE_END_SEC - SALTO_MIRADOR_HIGHFIVE_START_SEC),
      0,
      1
    );
    elenaPos = [1.08, 0, 0.14];
    elenaYaw = Math.PI * 0.48;
    elenaAction = 'salto_celebracion_choca_cinco';
    elenaFrame = evaluateComplexActionPose({
      action: 'salto_celebracion_choca_cinco',
      progress: u,
      timeSec: t,
      props: elenaProps,
      handSide: 'right',
      expressionOverride: 'alegria',
      expressionWeight: 0.98,
    });
    if (elenaSpeaking) {
      elenaFrame.viseme = elenaSpeech.viseme;
      elenaFrame.visemeStrength = Math.max(0.35, elenaSpeech.strength);
    }
  } else {
    // Triumphant warm smile facing golden horizon & camera
    elenaPos = [1.08, 0, 0.14];
    elenaYaw = lerp(Math.PI * 0.48, 0.25, smoothstep((t - SALTO_MIRADOR_HIGHFIVE_END_SEC) / 1.8));
    elenaFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: elenaProps,
      walkMode: 'idle',
      walkSpeed: 0,
      speaking: elenaSpeaking,
      expression: 'alegria',
      exprWeight: 0.94,
      viseme: elenaSpeech.viseme,
      visemeStrength: elenaSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 4,
      headLookYawRad: 0,
      phaseOffset: 0.3,
    });
  }

  // =========================================================================
  // DANIEL CHOREOGRAPHY (Sprint + Parkour Vault -> Kneel Inspect -> Coop Push -> Leaping Catch -> Spin Ignite -> High-Five)
  // =========================================================================
  let danielPos: [number, number, number] = [-4.2, 0, 0.0];
  let danielYaw = Math.PI * 0.5;
  let danielAction: ComplexActionId | 'locomotion' | 'idle' = 'idle';
  let danielFrame: PhysicalActorFrame;

  if (t < SALTO_MIRADOR_VAULT_START_SEC) {
    // Athletic sprint approach toward the yellow-black parkour hurdle barrier at x = -1.65!
    const runU = smoothstep((t - 1.2) / (SALTO_MIRADOR_VAULT_START_SEC - 1.2));
    danielPos = [lerp(-4.35, -2.35, runU), 0, 0.0];
    danielYaw = Math.PI * 0.5;
    danielAction = t >= 1.2 ? 'locomotion' : 'idle';
    danielFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: danielProps,
      walkMode: t >= 1.2 ? 'run' : 'idle',
      walkSpeed: t >= 1.2 ? 1.25 : 0,
      speaking: danielSpeaking,
      expression: 'determinacion',
      exprWeight: 0.88,
      viseme: danielSpeech.viseme,
      visemeStrength: danielSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 0,
      headLookYawRad: 0,
      phaseOffset: 1.7,
    });
  } else if (t < SALTO_MIRADOR_VAULT_END_SEC) {
    // COMPLEX ACTION #1: Explosive Parkour Hurdle Vault over barrier at x = -1.65!
    const u = clamp(
      (t - SALTO_MIRADOR_VAULT_START_SEC) /
        (SALTO_MIRADOR_VAULT_END_SEC - SALTO_MIRADOR_VAULT_START_SEC),
      0,
      1
    );
    danielPos = [lerp(-2.35, -0.78, smoothstep((u - 0.14) / 0.72)), 0, 0.0];
    danielYaw = Math.PI * 0.5;
    danielAction = 'salto_obstaculo';
    danielFrame = evaluateComplexActionPose({
      action: 'salto_obstaculo',
      progress: u,
      timeSec: t,
      props: danielProps,
      handSide: 'right',
      expressionOverride: u > 0.78 ? 'alegria' : 'determinacion',
      expressionWeight: 0.92,
    });
  } else if (t < 15.8) {
    // Confident post-landing grin chatting with Elena
    danielPos = [-0.78, 0, 0.0];
    danielYaw = lerp(Math.PI * 0.5, 1.18, smoothstep((t - 8.4) / 1.2));
    danielFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: danielProps,
      walkMode: 'idle',
      walkSpeed: 0,
      speaking: danielSpeaking,
      expression: t < 12.6 ? 'alegria' : 'determinacion',
      exprWeight: 0.92,
      viseme: danielSpeech.viseme,
      visemeStrength: danielSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 0,
      headLookYawRad: 0.08,
      phaseOffset: 1.7,
    });
  } else if (t < SALTO_MIRADOR_KNEEL_START_SEC) {
    // Walking over to inspect the jammed Solar Relay Console at x = 0.65, z = -0.55
    const u = smoothstep((t - 15.8) / (SALTO_MIRADOR_KNEEL_START_SEC - 15.8));
    danielPos = [lerp(-0.78, 0.58, u), 0, lerp(0.0, 0.16, u)];
    danielYaw = lerp(1.18, Math.PI, u); // facing -Z toward console
    danielAction = 'locomotion';
    danielFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: danielProps,
      walkMode: 'walk',
      gait: plantedGaitFromRootPath(danielProps, danielWalkToKneel, 15.8, t),
      walkSpeed: 1.0,
      speaking: danielSpeaking,
      expression: 'curiosidad',
      exprWeight: 0.82,
      viseme: danielSpeech.viseme,
      visemeStrength: danielSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: -8,
      headLookYawRad: 0,
      phaseOffset: 1.7,
    });
  } else if (t < SALTO_MIRADOR_KNEEL_END_SEC) {
    // COMPLEX ACTION #3: One-Knee Kneel & Precision IK Inspection of jammed rail!
    const u = clamp(
      (t - SALTO_MIRADOR_KNEEL_START_SEC) /
        (SALTO_MIRADOR_KNEEL_END_SEC - SALTO_MIRADOR_KNEEL_START_SEC),
      0,
      1
    );
    danielPos = [0.58, 0, 0.16];
    danielYaw = Math.PI;
    danielAction = 'arrodillarse_inspeccionar';
    danielFrame = evaluateComplexActionPose({
      action: 'arrodillarse_inspeccionar',
      progress: u,
      timeSec: t,
      props: danielProps,
      expressionOverride: 'curiosidad',
      expressionWeight: 0.9,
    });
    if (danielSpeaking) {
      danielFrame.viseme = danielSpeech.viseme;
      danielFrame.visemeStrength = Math.max(0.32, danielSpeech.strength);
    }
  } else if (t < SALTO_MIRADOR_PUSH_START_SEC) {
    // Moving beside Elena behind the console left face
    const u = smoothstep((t - SALTO_MIRADOR_KNEEL_END_SEC) / (SALTO_MIRADOR_PUSH_START_SEC - SALTO_MIRADOR_KNEEL_END_SEC));
    danielPos = [lerp(0.58, relayConsoleX - 0.64, u), 0, lerp(0.16, -0.82, u)];
    danielYaw = lerp(Math.PI, Math.PI * 0.5, u);
    danielAction = 'locomotion';
    danielFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: danielProps,
      walkMode: 'walk',
      gait: plantedGaitFromRootPath(danielProps, danielWalkToConsole, SALTO_MIRADOR_KNEEL_END_SEC, t),
      walkSpeed: 1.0,
      speaking: danielSpeaking,
      expression: 'determinacion',
      exprWeight: 0.86,
      viseme: danielSpeech.viseme,
      visemeStrength: danielSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 0,
      headLookYawRad: 0,
      phaseOffset: 1.7,
    });
  } else if (t < SALTO_MIRADOR_PUSH_END_SEC) {
    // COMPLEX ACTION #4: Cooperative Heavy Relay-Console Push (parallel to Elena!)
    const u = clamp(
      (t - SALTO_MIRADOR_PUSH_START_SEC) /
        (SALTO_MIRADOR_PUSH_END_SEC - SALTO_MIRADOR_PUSH_START_SEC),
      0,
      1
    );
    danielPos = [relayConsoleX - 0.64, 0, -0.82];
    danielYaw = Math.PI * 0.5;
    danielAction = 'empujar_cooperativo';
    danielFrame = evaluateComplexActionPose({
      action: 'empujar_cooperativo',
      progress: u,
      timeSec: t,
      props: danielProps,
      expressionOverride: 'determinacion',
      expressionWeight: 0.94,
    });
  } else if (t < 38.9) {
    // Running into catching zone near the Beacon Tower & turning to face Elena!
    const u = smoothstep((t - SALTO_MIRADOR_PUSH_END_SEC) / 2.8);
    danielPos = [lerp(relayConsoleX - 0.64, 2.35, u), 0, lerp(-0.82, 0.16, u)];
    danielYaw = lerp(Math.PI * 0.5, -Math.PI * 0.52, smoothstep((u - 0.45) / 0.55));
    danielAction = u < 0.85 ? 'locomotion' : 'idle';
    danielFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: danielProps,
      walkMode: u < 0.85 ? 'run' : 'idle',
      walkSpeed: u < 0.85 ? 1.05 : 0,
      speaking: danielSpeaking,
      expression: 'sorpresa',
      exprWeight: 0.78,
      viseme: danielSpeech.viseme,
      visemeStrength: danielSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 10,
      headLookYawRad: 0,
      phaseOffset: 1.7,
    });
  } else if (t < 42.5) {
    // COMPLEX ACTION #6: Athletic Leaping Mid-Air Catch with Bilateral 2-Bone IK!
    const u = clamp((t - 38.9) / 3.6, 0, 1);
    danielPos = [2.35, 0, 0.16];
    danielYaw = -Math.PI * 0.52;
    danielAction = 'atrapar_en_salto';
    danielFrame = evaluateComplexActionPose({
      action: 'atrapar_en_salto',
      progress: u,
      timeSec: t,
      props: danielProps,
      expressionOverride: u > 0.55 ? 'alegria' : 'sorpresa',
      expressionWeight: 0.95,
    });
  } else if (t < 48.0) {
    // COMPLEX ACTION #7: Dynamic Spin-Turn & Solar Beacon Activation!
    const u = clamp((t - 42.5) / 5.5, 0, 1);
    danielPos = [lerp(2.35, 2.75, smoothstep(u / 0.55)), 0, lerp(0.16, -0.35, smoothstep(u / 0.55))];
    danielYaw = lerp(-Math.PI * 0.52, Math.PI * 0.58, smoothstep(u / 0.45));
    danielAction = 'giro_senalar';
    danielFrame = evaluateComplexActionPose({
      action: 'giro_senalar',
      progress: u,
      timeSec: t,
      props: danielProps,
      expressionOverride: t >= SALTO_MIRADOR_BEACON_IGNITE_SEC ? 'alegria' : 'determinacion',
      expressionWeight: 0.92,
    });
    if (danielSpeaking) {
      danielFrame.viseme = danielSpeech.viseme;
      danielFrame.visemeStrength = Math.max(0.32, danielSpeech.strength);
    }
  } else if (t < SALTO_MIRADOR_HIGHFIVE_START_SEC) {
    // Jogging happily back toward Elena for celebratory high-five!
    const u = smoothstep((t - 48.0) / (SALTO_MIRADOR_HIGHFIVE_START_SEC - 48.0));
    danielPos = [lerp(2.75, 2.02, u), 0, lerp(-0.35, 0.14, u)];
    danielYaw = -Math.PI * 0.48;
    danielAction = 'locomotion';
    danielFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: danielProps,
      walkMode: 'run',
      walkSpeed: 0.95,
      speaking: danielSpeaking,
      expression: 'alegria',
      exprWeight: 0.95,
      viseme: danielSpeech.viseme,
      visemeStrength: danielSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 0,
      headLookYawRad: 0,
      phaseOffset: 1.7,
    });
  } else if (t < SALTO_MIRADOR_HIGHFIVE_END_SEC) {
    // COMPLEX ACTION #8: Celebratory Jump + Synchronized High-Five (^ ^ Happy Eyes!)
    const u = clamp(
      (t - SALTO_MIRADOR_HIGHFIVE_START_SEC) /
        (SALTO_MIRADOR_HIGHFIVE_END_SEC - SALTO_MIRADOR_HIGHFIVE_START_SEC),
      0,
      1
    );
    danielPos = [2.02, 0, 0.14];
    danielYaw = -Math.PI * 0.48;
    danielAction = 'salto_celebracion_choca_cinco';
    danielFrame = evaluateComplexActionPose({
      action: 'salto_celebracion_choca_cinco',
      progress: u,
      timeSec: t,
      props: danielProps,
      handSide: 'left',
      expressionOverride: 'alegria',
      expressionWeight: 0.98,
    });
  } else {
    // Joyful finale smile facing camera
    danielPos = [2.02, 0, 0.14];
    danielYaw = lerp(-Math.PI * 0.48, -0.25, smoothstep((t - SALTO_MIRADOR_HIGHFIVE_END_SEC) / 1.8));
    danielFrame = buildIdleOrWalkFrame({
      timeSec: t,
      props: danielProps,
      walkMode: 'idle',
      walkSpeed: 0,
      speaking: danielSpeaking,
      expression: 'alegria',
      exprWeight: 0.95,
      viseme: danielSpeech.viseme,
      visemeStrength: danielSpeech.strength,
      gazeYawDeg: 0,
      gazePitchDeg: 4,
      headLookYawRad: 0,
      phaseOffset: 1.7,
    });
  }

  // =========================================================================
  // SOLAR POWER CORE STATE MACHINE (Pedestal -> Elena Hand -> Parabolic Flight -> Daniel Catch -> Beacon Socket)
  // =========================================================================
  let powerCore: PowerCoreState;
  if (t < 21.6) {
    powerCore = {
      mode: 'platform_pedestal',
      worldPos: [-0.35, 1.08 + Math.sin(t * 3.0) * 0.04, -1.55],
    };
  } else if (t < SALTO_MIRADOR_THROW_RELEASE_SEC) {
    powerCore = { mode: 'elena_hand_r' };
  } else if (t < SALTO_MIRADOR_CATCH_APEX_SEC) {
    const fu = clamp(
      (t - SALTO_MIRADOR_THROW_RELEASE_SEC) /
        (SALTO_MIRADOR_CATCH_APEX_SEC - SALTO_MIRADOR_THROW_RELEASE_SEC),
      0,
      1
    );
    const fx = lerp(-0.12, 2.02, fu);
    const fz = lerp(0.30, 0.16, fu);
    const fy = lerp(1.52, 1.84, fu) + Math.sin(fu * Math.PI) * 1.12;
    powerCore = {
      mode: 'flying',
      worldPos: [fx, fy, fz],
      spinRad: fu * Math.PI * 5.0,
    };
  } else if (t < SALTO_MIRADOR_BEACON_IGNITE_SEC) {
    powerCore = { mode: 'daniel_hands' };
  } else {
    powerCore = {
      mode: 'beacon_socket',
      worldPos: [3.35, 1.92, -0.55],
      pulse: 0.7 + 0.3 * Math.sin(t * 6.0),
    };
  }

  const titleCardAlpha = t >= 57.4 ? smoothstep((t - 57.4) / 1.8) : 0;
  const activeSubtitle =
    project.subtitlesEnabled && activeTurn
      ? {
          speaker: activeTurn.characterName,
          text: cleanSaltoMiradorSubtitleText(activeTurn.text),
          characterId: activeTurn.characterId,
        }
      : null;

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
    elena: {
      worldPos: elenaPos,
      worldYaw: elenaYaw,
      frame: elenaFrame,
      speaking: elenaSpeaking,
      activeAction: elenaAction,
    },
    daniel: {
      worldPos: danielPos,
      worldYaw: danielYaw,
      frame: danielFrame,
      speaking: danielSpeaking,
      activeAction: danielAction,
    },
    relayConsoleX,
    powerCore,
    beaconIgnition,
    beaconRingAngleRad,
    titleCardAlpha,
    activeSubtitle,
  };
}

export function buildSaltoMiradorSrt(cues: readonly AudioSubtitleCueRef[]): string {
  return cues
    .map((cue, idx) => {
      const start = formatSrtTime(cue.startSec);
      const end = formatSrtTime(Math.max(cue.startSec + 0.4, cue.endSec));
      return `${idx + 1}\n${start} --> ${end}\n${cue.speaker}: ${cue.text}\n`;
    })
    .join('\n');
}
