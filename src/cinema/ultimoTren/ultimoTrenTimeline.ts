/**
 * ÚLTIMO TREN A LAS 00:04 — Cortometraje Cinematográfico de 1 Minuto (60.0 s)
 * Pedro Unified Studio · Showcase de Humanos Low-Poly Realistas + Animación Biomecánica + IK
 *
 * Protagonistas: Elena y Daniel (rig realistic low-poly con proporciones de 7.4 cabezas,
 * facetas craneofaciales, iris procedural, ropa con textura tejida y marcha biomecánica con
 * desfase torácico-pélvico y péndulo de muñeca).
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
import { plantedGaitFromRootPath, type PlantedGaitFields } from '../../humanStudio/humanPlantedGait';

const mix3 = (a: readonly [number, number, number], b: readonly [number, number, number], k: number): [number, number, number] => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
import {
  validateProductionBeforeExport,
  type ProductionValidationReport,
} from '../productionValidator';

export const ULTIMO_TREN_DURATION_SEC = 60.0;
export const ULTIMO_TREN_HANDOFF_SEC = 32.0;
export const ULTIMO_TREN_SIGNAL_GREEN_SEC = 38.0;
export const ULTIMO_TREN_ARRIVAL_START_SEC = 46.5;

export interface UltimoTrenAct {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  summary: string;
}

export const ULTIMO_TREN_ACTS: readonly UltimoTrenAct[] = [
  {
    id: 'acto_1',
    label: 'Acto I · Andén 04',
    startSec: 0,
    endSec: 15.0,
    summary:
      'Elena espera bajo las lámparas de sodio en el andén húmedo; Daniel llega caminando con paso firme y el maletín sellado.',
  },
  {
    id: 'acto_2',
    label: 'Acto II · El Archivo Sellado',
    startSec: 15.0,
    endSec: 36.0,
    summary:
      'Primeros planos expresivos de Elena y Daniel y transferencia real del maletín con cinemática inversa de dos huesos.',
  },
  {
    id: 'acto_3',
    label: 'Acto III · Señal Verde',
    startSec: 36.0,
    endSec: 47.5,
    summary:
      'El semáforo ferroviario cambia a verde esmeralda; ambos giran hacia las vías mientras se aproxima el Expreso Norte.',
  },
  {
    id: 'acto_4',
    label: 'Acto IV · 00:04',
    startSec: 47.5,
    endSec: 60.0,
    summary:
      'Los faros dorados del expreso barren el andén; Elena avanza hacia el vagón iluminado con el archivo a salvo.',
  },
];

export interface UltimoTrenCameraShot {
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

export const ULTIMO_TREN_SHOTS: readonly UltimoTrenCameraShot[] = [
  {
    id: 'shot_01_wide_platform',
    label: 'Plano general · Estación Mirador 00:03',
    startSec: 0,
    endSec: 6.5,
    fromPos: [-3.9, 2.55, 4.7],
    toPos: [-2.65, 1.85, 3.85],
    fromTarget: [0.35, 1.28, -0.35],
    toTarget: [0.25, 1.24, -0.25],
    fov: 42,
  },
  {
    id: 'shot_02_daniel_walk',
    label: 'Tracking bajo · Llegada de Daniel',
    startSec: 6.5,
    endSec: 15.0,
    fromPos: [2.25, 1.32, 3.55],
    toPos: [0.85, 1.44, 2.75],
    fromTarget: [1.55, 1.22, -0.25],
    toTarget: [0.0, 1.32, -0.2],
    fov: 38,
  },
  {
    id: 'shot_03_elena_closeup',
    label: 'Primer plano · Elena',
    startSec: 15.0,
    endSec: 22.5,
    fromPos: [0.18, 1.54, 0.72],
    toPos: [0.06, 1.53, 0.62],
    fromTarget: [-0.66, 1.47, -0.18],
    toTarget: [-0.66, 1.48, -0.18],
    fov: 30,
  },
  {
    id: 'shot_04_daniel_closeup',
    label: 'Primer plano · Daniel',
    startSec: 22.5,
    endSec: 29.8,
    fromPos: [-0.22, 1.6, 0.76],
    toPos: [-0.08, 1.59, 0.65],
    fromTarget: [0.64, 1.54, -0.18],
    toTarget: [0.64, 1.55, -0.18],
    fov: 30,
  },
  {
    id: 'shot_05_handoff_twoshot',
    label: 'Plano medio · Entrega IK del maletín',
    startSec: 29.8,
    endSec: 36.2,
    fromPos: [0.0, 1.38, 2.48],
    toPos: [-0.08, 1.34, 2.18],
    fromTarget: [0.0, 1.16, -0.16],
    toTarget: [-0.02, 1.18, -0.16],
    fov: 35,
  },
  {
    id: 'shot_06_signal_turn',
    label: 'Cambio de señal · Verde en vía 4',
    startSec: 36.2,
    endSec: 42.5,
    fromPos: [-1.75, 1.52, 2.15],
    toPos: [-1.45, 1.48, 1.85],
    fromTarget: [0.75, 1.45, -1.35],
    toTarget: [1.15, 1.48, -2.2],
    fov: 38,
  },
  {
    id: 'shot_07_profile_headlights',
    label: 'Perfil en el andén · Faros lejanos',
    startSec: 42.5,
    endSec: 47.5,
    fromPos: [1.95, 1.48, 1.42],
    toPos: [1.65, 1.46, 1.18],
    fromTarget: [-0.45, 1.4, -0.55],
    toTarget: [-0.75, 1.38, -0.85],
    fov: 36,
  },
  {
    id: 'shot_08_train_arrival',
    label: 'Clímax · Llegada del Expreso 00:04',
    startSec: 47.5,
    endSec: 54.5,
    fromPos: [-2.15, 1.56, 2.38],
    toPos: [-1.05, 1.52, 2.75],
    fromTarget: [-0.2, 1.38, -1.95],
    toTarget: [0.35, 1.38, -2.55],
    fov: 42,
  },
  {
    id: 'shot_09_departure_wide',
    label: 'Final · Abordaje y despedida',
    startSec: 54.5,
    endSec: 60.0,
    fromPos: [2.15, 1.72, 3.05],
    toPos: [3.25, 2.08, 4.15],
    fromTarget: [-0.55, 1.32, -0.95],
    toTarget: [-0.65, 1.36, -1.35],
    fov: 42,
  },
];

export function createUltimoTrenDialogueScript(): DialogueSceneScript {
  const turns: DialogueTurn[] = [
    {
      id: 'ut_t01_elena',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: 'Pensé que no llegarías antes del cierre.',
      emotion: 'nerviosismo',
      speed: 1.0,
      pitchShiftSemitones: 0,
      intensity: 0.72,
      pauseAfterSec: 0.65,
      startSecOverride: 4.4,
      spatialPanOverride: -0.28,
      facialExpression: 'tenso',
      bodyAnimation: 'conversar_pie',
    },
    {
      id: 'ut_t02_daniel',
      characterId: 'daniel-adult-m',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: 'El puente sur estaba cerrado. Tuve que cruzar a pie.',
      emotion: 'serio',
      speed: 0.99,
      pitchShiftSemitones: 0,
      intensity: 0.76,
      pauseAfterSec: 0.75,
      startSecOverride: 9.0,
      spatialPanOverride: 0.28,
      facialExpression: 'concentrado',
      bodyAnimation: 'caminar_conversando',
    },
    {
      id: 'ut_t03_elena',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: '¿Traes los planos completos?',
      emotion: 'serio',
      speed: 1.0,
      pitchShiftSemitones: 0,
      intensity: 0.74,
      pauseAfterSec: 0.65,
      startSecOverride: 15.2,
      spatialPanOverride: -0.22,
      facialExpression: 'concentrado',
      bodyAnimation: 'conversar_pie',
    },
    {
      id: 'ut_t04_daniel',
      characterId: 'daniel-adult-m',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: 'Cada firma y el sello original. Nadie más conoce esta copia.',
      emotion: 'calma',
      speed: 0.98,
      pitchShiftSemitones: 0,
      intensity: 0.78,
      pauseAfterSec: 0.7,
      startSecOverride: 19.3,
      spatialPanOverride: 0.24,
      facialExpression: 'concentrado',
      bodyAnimation: 'conversar_pie',
    },
    {
      id: 'ut_t05_elena',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: 'Si alguien los intercepta esta noche, todo se termina.',
      emotion: 'nerviosismo',
      speed: 0.99,
      pitchShiftSemitones: 0,
      intensity: 0.76,
      pauseAfterSec: 0.65,
      startSecOverride: 25.4,
      spatialPanOverride: -0.2,
      facialExpression: 'tenso',
      bodyAnimation: 'conversar_pie',
    },
    {
      id: 'ut_t06_daniel',
      characterId: 'daniel-adult-m',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: 'Tómalo. Ya está en tus manos.',
      emotion: 'calma',
      speed: 0.97,
      pitchShiftSemitones: 0,
      intensity: 0.74,
      pauseAfterSec: 0.8,
      startSecOverride: 30.8,
      spatialPanOverride: 0.18,
      facialExpression: 'alivio',
      bodyAnimation: 'manipular_objeto',
    },
    {
      id: 'ut_t07_elena',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: 'Señal verde. El expreso de las cero cuatro llegó puntual.',
      emotion: 'alivio',
      speed: 1.01,
      pitchShiftSemitones: 0,
      intensity: 0.8,
      pauseAfterSec: 0.65,
      startSecOverride: 38.2,
      spatialPanOverride: -0.22,
      facialExpression: 'sorpresa',
      bodyAnimation: 'reaccion_sorpresa',
    },
    {
      id: 'ut_t08_daniel',
      characterId: 'daniel-adult-m',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: 'Sube y no mires atrás. Nos vemos al amanecer.',
      emotion: 'alivio',
      speed: 0.97,
      pitchShiftSemitones: 0,
      intensity: 0.82,
      pauseAfterSec: 0.8,
      startSecOverride: 43.2,
      spatialPanOverride: 0.24,
      facialExpression: 'alivio',
      bodyAnimation: 'conversar_pie',
    },
  ];

  return {
    id: 'script_ultimo_tren_0004',
    title: 'Último Tren a las 00:04',
    description:
      'Encuentro nocturno en el Andén 04 de Estación Mirador entre Elena y Daniel antes de la llegada del Expreso Norte.',
    characterVoiceMap: {
      'elena-adult-f': 'voice-elena',
      'daniel-adult-m': 'voice-daniel',
    },
    turns,
    createdAt: '2026-12-05T00:00:00.000Z',
  };
}

export interface UltimoTrenProject {
  id: string;
  title: string;
  subtitle: string;
  durationSec: number;
  dialogueScript: DialogueSceneScript;
  mixerConfig: AudioMixerConfig;
  subtitlesEnabled: boolean;
  letterboxEnabled: boolean;
  rainEnabled: boolean;
  headlightSweepEnabled: boolean;
  cameraMode: 'director' | 'free';
}

export function createDefaultUltimoTrenProject(): UltimoTrenProject {
  const mixerConfig = createDefaultAudioMixerConfig();
  mixerConfig.masterVolume = 0.96;
  mixerConfig.autoDuckMusicOnDialogue = true;
  mixerConfig.duckAmount = 0.56;
  mixerConfig.normalizeMaster = true;
  mixerConfig.masterCompressor = 0.22;
  mixerConfig.tracks.dialogos.label = 'Voces (Elena y Daniel)';
  mixerConfig.tracks.dialogos.volume = 1.14;
  mixerConfig.tracks.musica.label = 'Partitura Nocturna Sintética';
  mixerConfig.tracks.musica.volume = 0.62;
  mixerConfig.tracks.ambiente.label = 'Lluvia fina y estación nocturna';
  mixerConfig.tracks.ambiente.volume = 0.54;
  mixerConfig.tracks.foley.label = 'Pasos, maletín y señal';
  mixerConfig.tracks.foley.volume = 0.82;
  mixerConfig.tracks.efectos.label = 'Expreso Norte 00:04';
  mixerConfig.tracks.efectos.volume = 0.88;

  return {
    id: 'prod_ultimo_tren_0004',
    title: 'Último Tren a las 00:04',
    subtitle: 'Episodio de 1 minuto · Humanos Low-Poly Realistas + Animación Biomecánica',
    durationSec: ULTIMO_TREN_DURATION_SEC,
    dialogueScript: createUltimoTrenDialogueScript(),
    mixerConfig,
    subtitlesEnabled: true,
    letterboxEnabled: true,
    rainEnabled: true,
    headlightSweepEnabled: true,
    cameraMode: 'director',
  };
}

export interface RenderedUltimoTrenTurn {
  turnId: string;
  characterId: string;
  characterName: string;
  profileId: string;
  emotion: VoiceEmotionId;
  startSec: number;
  endSec: number;
  pan: number;
  text: string;
  cleanText: string;
  wavBlob: Blob;
}

export interface RenderedUltimoTrenAudio {
  masterMix: RenderedMasterMix;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  subtitleCues: AudioSubtitleCueRef[];
  turns: RenderedUltimoTrenTurn[];
  schedulePlan: DialogueSchedulePlan;
  effectiveDurationSec: number;
  validation: ProductionValidationReport;
}

export function cleanUltimoTrenSubtitleText(text: string): string {
  return text
    .replace(/\[(?:pausa|pausa_larga|respiro|suspiro|susurro|grito)\]/gi, ' ')
    .replace(/\s+([,.;:?!…])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ============================================================================
// PROCEDURAL STEREO SOUNDTRACK & RAILWAY SFX (100 % Deterministic, Zero Clipping)
// ============================================================================

function seededNoise(i: number, seed: number): number {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function renderNightStationScoreStereo(
  durationSec: number,
  sampleRate: number
): { left: Float32Array; right: Float32Array } {
  const totalSamples = Math.max(1, Math.round(durationSec * sampleRate));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  // Melancholic D-minor cinematic chord progression (Dm9 -> Bbmaj7 -> Gm7 -> A7sus4)
  const chords = [
    [73.42, 146.83, 220.0, 261.63, 329.63],
    [58.27, 116.54, 174.61, 220.0, 293.66],
    [49.0, 98.0, 146.83, 174.61, 233.08],
    [55.0, 110.0, 164.81, 220.0, 293.66],
  ];
  // Sparse electric-piano motif notes (seconds, freq Hz, duration)
  const motif: readonly [number, number, number][] = [
    [1.8, 587.33, 2.2],
    [3.6, 523.25, 1.9],
    [7.4, 440.0, 2.4],
    [13.4, 523.25, 2.1],
    [17.6, 659.25, 2.4],
    [23.2, 587.33, 2.3],
    [28.8, 523.25, 2.2],
    [34.2, 440.0, 2.5],
    [39.8, 587.33, 2.2],
    [45.8, 659.25, 2.8],
    [49.2, 880.0, 3.2],
    [53.4, 587.33, 3.6],
  ];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / 7.5) % chords.length;
    const chord = chords[chordIdx]!;
    const localChordT = t % 7.5;
    const chordEnv =
      Math.min(1, localChordT / 1.1) * Math.min(1, Math.max(0, (7.5 - localChordT) / 0.9));

    // Fade in/out overall score smoothly + swell subtly at Act IV train arrival
    const masterEnv =
      Math.min(1, t / 2.2) * Math.min(1, Math.max(0, (durationSec - t) / 2.6));
    const climaxSwell = t >= 46.5 ? 1 + Math.min(0.45, (t - 46.5) * 0.08) : 1.0;

    // Warm analog pad + pulsing sub-cello
    let padL = 0;
    let padR = 0;
    for (let k = 0; k < chord.length; k++) {
      const f = chord[k]!;
      const detune = k % 2 === 0 ? 1.0018 : 0.9982;
      const w = k === 0 ? 0.24 : 0.095;
      padL += Math.sin(2 * Math.PI * f * t) * w;
      padR += Math.sin(2 * Math.PI * f * detune * t + 0.35 * k) * w;
    }
    const pulse = 0.72 + 0.28 * Math.sin(2 * Math.PI * 0.65 * t);
    const baseGain = 0.26 * chordEnv * masterEnv * climaxSwell * pulse;

    let l = padL * baseGain;
    let r = padR * baseGain;

    // Sparse Rhodes-like bell piano motif
    for (let m = 0; m < motif.length; m++) {
      const [start, freq, dur] = motif[m]!;
      const dt = t - start;
      if (dt >= 0 && dt < dur) {
        const env = Math.min(1, dt / 0.018) * Math.exp(-dt * 1.45);
        const tone =
          (Math.sin(2 * Math.PI * freq * dt) * 0.72 +
            Math.sin(2 * Math.PI * freq * 2 * dt) * 0.2 +
            Math.sin(2 * Math.PI * freq * 3 * dt) * 0.08 * Math.exp(-dt * 4)) *
          env *
          0.16 *
          masterEnv;
        const pan = m % 2 === 0 ? -0.22 : 0.22;
        l += tone * (1 - Math.max(0, pan));
        r += tone * (1 + Math.min(0, pan));
      }
    }

    left[i] = Math.max(-0.85, Math.min(0.85, l));
    right[i] = Math.max(-0.85, Math.min(0.85, r));
  }

  return { left, right };
}

function renderNightRainAmbienceStereo(
  durationSec: number,
  sampleRate: number,
  rainEnabled: boolean
): { left: Float32Array; right: Float32Array } {
  const totalSamples = Math.max(1, Math.round(durationSec * sampleRate));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  let lpL = 0;
  let lpR = 0;
  let hpPrevL = 0;
  let hpPrevR = 0;
  const rainLevel = rainEnabled ? 0.058 : 0.018;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t / 1.5) * Math.min(1, Math.max(0, (durationSec - t) / 1.8));
    const nL = seededNoise(i, 11);
    const nR = seededNoise(i, 29);

    // Band-shaped drizzle + distant low station hum (55 Hz)
    lpL = lpL * 0.86 + nL * 0.14;
    lpR = lpR * 0.86 + nR * 0.14;
    const drizzleL = (lpL - hpPrevL * 0.45) * rainLevel;
    const drizzleR = (lpR - hpPrevR * 0.45) * rainLevel;
    hpPrevL = lpL;
    hpPrevR = lpR;

    const windSwell = 0.82 + 0.18 * Math.sin(2 * Math.PI * 0.14 * t);
    const stationHum = Math.sin(2 * Math.PI * 60 * t) * 0.012;

    left[i] = (drizzleL * windSwell + stationHum) * env;
    right[i] = (drizzleR * windSwell + stationHum) * env;
  }
  return { left, right };
}

function renderExpressTrainArrivalStereo(
  durationSec: number,
  sampleRate: number
): { left: Float32Array; right: Float32Array } {
  const totalSamples = Math.max(1, Math.round(durationSec * sampleRate));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  let lp = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    // Approaches from left-far (-0.65) -> sweeps across platform -> stops gently around t=10.5s
    const approach = Math.min(1, t / 3.8);
    const decel = t < 9.5 ? 1 : Math.max(0.08, 1 - (t - 9.5) / 3.4);
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 1.4));
    const pan = Math.max(-0.65, Math.min(0.45, -0.65 + (t / Math.max(1, durationSec)) * 1.05));

    // Rail clack cadence slowing down with train deceleration
    const cadenceHz = t < 8.5 ? 4.8 - (t / 8.5) * 2.4 : Math.max(0.5, 2.4 - (t - 8.5) * 0.7);
    const clack = Math.pow(Math.max(0, Math.sin(2 * Math.PI * cadenceHz * t)), 10) * 0.22;

    // Low electric locomotive rumble
    const n = seededNoise(i, 71);
    lp = lp * 0.94 + n * 0.06;
    const rumble =
      (lp * 0.48 +
        Math.sin(2 * Math.PI * 46 * t) * 0.18 +
        Math.sin(2 * Math.PI * 92 * t) * 0.09) *
      approach *
      decel;

    // Warm distant twin-tone commuter train horn at local t = 1.6..3.3s
    let horn = 0;
    if (t >= 1.6 && t <= 3.5) {
      const hT = t - 1.6;
      const hEnv = Math.min(1, hT / 0.18) * Math.min(1, Math.max(0, (1.9 - hT) / 0.35));
      horn =
        (Math.sin(2 * Math.PI * 293.66 * t) * 0.55 +
          Math.sin(2 * Math.PI * 369.99 * t) * 0.45) *
        hEnv *
        0.22;
    }

    // Hydraulic air brake hiss at local t = 7.4..10.8s
    let brake = 0;
    if (t >= 7.4 && t <= 10.8) {
      const bT = t - 7.4;
      const bEnv = Math.min(1, bT / 0.25) * Math.min(1, Math.max(0, (3.4 - bT) / 0.8));
      brake = seededNoise(i, 97) * bEnv * 0.11;
    }

    const mono = (rumble + clack * approach * decel + horn + brake) * fadeOut;
    left[i] = Math.max(-0.88, Math.min(0.88, mono * (0.5 - pan * 0.42) * 1.45));
    right[i] = Math.max(-0.88, Math.min(0.88, mono * (0.5 + pan * 0.42) * 1.45));
  }
  return { left, right };
}

function renderShortFoleyPulse(
  kind: 'footstep' | 'latch' | 'signal_chime',
  sampleRate: number
): Float32Array {
  const dur = kind === 'signal_chime' ? 1.15 : kind === 'latch' ? 0.24 : 0.14;
  const n = Math.max(1, Math.round(dur * sampleRate));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    if (kind === 'footstep') {
      const env = Math.exp(-t * 36);
      out[i] = (seededNoise(i, 19) * 0.45 + Math.sin(2 * Math.PI * 118 * t) * 0.55) * env * 0.34;
    } else if (kind === 'latch') {
      const env = Math.exp(-t * 28);
      out[i] =
        (Math.sin(2 * Math.PI * 1320 * t) * 0.45 +
          Math.sin(2 * Math.PI * 2180 * t) * 0.28 +
          seededNoise(i, 41) * 0.27) *
        env *
        0.42;
    } else {
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 3.1);
      out[i] =
        (Math.sin(2 * Math.PI * 880 * t) * 0.52 +
          Math.sin(2 * Math.PI * 1318.5 * t) * 0.38) *
        env *
        0.38;
    }
  }
  return out;
}

export function renderUltimoTrenMasterAudio(
  project: UltimoTrenProject,
  sampleRate = VOICE_SAMPLE_RATE
): RenderedUltimoTrenAudio {
  // 1. Synthesize real Spanish voices via Human Voice Engine FIRST to measure exact durations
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
      turn.spatialPanOverride ?? (turn.characterId === 'elena-adult-f' ? -0.24 : 0.24);
    const cleanText = cleanUltimoTrenSubtitleText(turn.text);
    const pcm = synthesized.pcm ?? new Float32Array(Math.round(sampleRate * 0.5));
    const requestedStartSec =
      typeof turn.startSecOverride === 'number'
        ? turn.startSecOverride
        : typeof turn.startSec === 'number'
          ? turn.startSec
          : undefined;

    return { turn, synthesized, pan, cleanText, pcm, requestedStartSec };
  });

  // 2. Schedule strictly with Dialogue Engine 2.1 (ZERO accidental overlaps!)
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
      initialCursorSec: 4.4,
      defaultPauseSec: 0.7,
      minGapSec: 0.35,
      tailPaddingSec: 2.0,
    }
  );

  const effectiveDurationSec = schedulePlan.requiredDurationSec;
  const timeScale = effectiveDurationSec / Math.max(1, ULTIMO_TREN_DURATION_SEC);

  const clips: MixerClipPlacement[] = [];
  const visemeMap: Record<string, VoiceVisemeCue[]> = {};
  const turns: RenderedUltimoTrenTurn[] = [];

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
      trackId: 'dialogos',
      label: `${turn.characterName}: ${cleanText.slice(0, 28)}`,
      startSec: entry.startSec,
      gain: 1.12,
      pan,
      mono: pcm,
    });
  }

  // 3. Procedural night station score & rain bed
  const score = renderNightStationScoreStereo(effectiveDurationSec, sampleRate);
  clips.push({
    id: 'clip_ut_score',
    trackId: 'musica',
    label: 'Partitura nocturna (Andén 04)',
    startSec: 0,
    gain: 0.82,
    pan: 0,
    left: score.left,
    right: score.right,
  });

  const rainBed = renderNightRainAmbienceStereo(
    effectiveDurationSec,
    sampleRate,
    project.rainEnabled
  );
  clips.push({
    id: 'clip_ut_rain',
    trackId: 'ambiente',
    label: 'Lluvia nocturna y andén',
    startSec: 0,
    gain: 0.92,
    pan: 0,
    left: rainBed.left,
    right: rainBed.right,
  });

  // 4. Spatialized foley: Daniel's footsteps, briefcase latch handoff, railway green signal chime
  const stepPcm = renderShortFoleyPulse('footstep', sampleRate);
  const stepTimes = [7.2, 7.85, 8.5, 9.15, 9.8, 10.45, 11.1, 11.75, 12.4, 13.05, 55.2, 55.8, 56.4, 57.0, 57.6];
  stepTimes.forEach((st, idx) => {
    clips.push({
      id: `fx_step_${idx}`,
      trackId: 'foley',
      label: 'Paso sobre andén húmedo',
      startSec: Number((st * timeScale).toFixed(2)),
      gain: st > 50 ? 0.55 : 0.65,
      pan: st > 50 ? -0.35 : Math.max(0.1, 0.55 - idx * 0.04),
      mono: stepPcm,
    });
  });

  clips.push({
    id: 'fx_briefcase_latch',
    trackId: 'foley',
    label: 'Cierre metálico del maletín',
    startSec: Number((ULTIMO_TREN_HANDOFF_SEC * timeScale).toFixed(2)),
    gain: 0.92,
    pan: 0,
    mono: renderShortFoleyPulse('latch', sampleRate),
  });

  clips.push({
    id: 'fx_signal_green',
    trackId: 'foley',
    label: 'Campana de señal verde',
    startSec: Number((ULTIMO_TREN_SIGNAL_GREEN_SEC * timeScale).toFixed(2)),
    gain: 0.95,
    pan: 0.42,
    mono: renderShortFoleyPulse('signal_chime', sampleRate),
  });

  // 5. Hero Express Train arrival (46.5..59.5s)
  const trainDur = Math.max(4, effectiveDurationSec - ULTIMO_TREN_ARRIVAL_START_SEC * timeScale);
  const trainSfx = renderExpressTrainArrivalStereo(trainDur, sampleRate);
  clips.push({
    id: 'fx_express_train',
    trackId: 'efectos',
    label: 'Llegada del Expreso Norte 00:04',
    startSec: Number((ULTIMO_TREN_ARRIVAL_START_SEC * timeScale).toFixed(2)),
    gain: 0.96,
    pan: 0,
    left: trainSfx.left,
    right: trainSfx.right,
  });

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
// DETERMINISTIC 3D SCENE EVALUATOR (Biomechanical Motion + 2-Bone IK Handoff)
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

export interface EvaluatedUltimoTrenActor {
  worldPos: [number, number, number];
  worldYaw: number;
  frame: PhysicalActorFrame;
  speaking: boolean;
  isWalking: boolean;
}

export interface EvaluatedUltimoTrenScene {
  timeSec: number;
  act: UltimoTrenAct;
  shot: UltimoTrenCameraShot;
  camera: {
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
    isManual: boolean;
  };
  elena: EvaluatedUltimoTrenActor;
  daniel: EvaluatedUltimoTrenActor;
  briefcaseAttachment: 'daniel_hand_r' | 'elena_hand_r';
  handoffWeight: number;
  signalGreen: boolean;
  train: {
    xPos: number;
    speedNorm: number;
    headlightIntensity: number;
    headlightSweepX: number;
    doorsOpenWeight: number;
  };
  titleCardAlpha: number;
  activeSubtitle: {
    speaker: string;
    text: string;
    characterId: string;
  } | null;
}

export function evaluateUltimoTrenScene(params: {
  timeSec: number;
  project: UltimoTrenProject;
  elenaProps: HumanComputedProportions;
  danielProps: HumanComputedProportions;
  visemeMap?: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
}): EvaluatedUltimoTrenScene {
  const { project, elenaProps, danielProps, visemeMap = {}, scheduledDialogues } = params;
  const totalDurationSec = Math.max(
    project.durationSec,
    params.effectiveDurationSec ?? project.durationSec
  );
  const rawT = Math.max(0, Math.min(totalDurationSec, params.timeSec));
  const t = mapExpandedTimeToBaseTimeline(rawT, ULTIMO_TREN_DURATION_SEC, totalDurationSec);

  const act =
    ULTIMO_TREN_ACTS.find((a) => t >= a.startSec && t < a.endSec) ??
    ULTIMO_TREN_ACTS[ULTIMO_TREN_ACTS.length - 1]!;
  const shot =
    ULTIMO_TREN_SHOTS.find((s) => t >= s.startSec && t < s.endSec) ??
    ULTIMO_TREN_SHOTS[ULTIMO_TREN_SHOTS.length - 1]!;

  const shotU = smoothstep((t - shot.startSec) / Math.max(0.1, shot.endSec - shot.startSec));
  const camPos = lerp3(shot.fromPos, shot.toPos, shotU);
  const camTarget = lerp3(shot.fromTarget, shot.toTarget, shotU);

  // Subtle realistic camera breathing + slight vibration as the Express Train passes (48..54s)
  const trainVibration =
    t >= 48.0 && t <= 54.5
      ? Math.sin(smoothstep((t - 48.0) / 6.5) * Math.PI) * 0.011
      : 0.002;
  camPos[0] += Math.sin(t * 14.5) * trainVibration;
  camPos[1] += Math.cos(t * 18.2) * trainVibration * 0.7;

  // Active dialogue turn & visemes
  let activeTurn: DialogueTurn | null = null;
  let activeTurnStart = 0;

  if (scheduledDialogues && scheduledDialogues.length > 0) {
    const activeEntry = findActiveScheduledDialogue(scheduledDialogues, rawT);
    if (activeEntry) {
      activeTurn = project.dialogueScript.turns.find((tr) => tr.id === activeEntry.id) ?? null;
      activeTurnStart = activeEntry.startSec;
    }
  } else {
    let cursor = 4.4;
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
          : Math.max(1.4, Math.min(4.2, cleanUltimoTrenSubtitleText(turn.text).length * 0.068));
      cursor = start + dur + turn.pauseAfterSec;
      if (rawT >= start && rawT <= start + dur) {
        activeTurn = turn;
        activeTurnStart = start;
        break;
      }
    }
  }

  const elenaSpeaking = activeTurn?.characterId === 'elena-adult-f';
  const danielSpeaking = activeTurn?.characterId === 'daniel-adult-m';

  const sampleActorViseme = (
    speaking: boolean
  ): { viseme: HumanVisemeId; strength: number } => {
    if (!speaking || !activeTurn) return { viseme: 'silencio', strength: 0 };
    const localT = rawT - activeTurnStart;
    const cues = visemeMap[activeTurn.id];
    if (cues && cues.length > 0) {
      return sampleVoiceVisemeAt(cues, localT);
    }
    const cyc: HumanVisemeId[] = ['A', 'E', 'O', 'U', 'MBP'];
    return { viseme: cyc[Math.floor(Math.max(0, localT) * 8) % cyc.length]!, strength: 0.56 };
  };

  const elenaSpeech = sampleActorViseme(elenaSpeaking);
  const danielSpeech = sampleActorViseme(danielSpeaking);

  // =========================================================================
  // WORLD CHOREOGRAPHY: PLATFORM RUNS ALONG X AXIS; TRACKS AT Z = -2.45
  // =========================================================================
  // Elena: waits at (-0.68, 0, -0.18) facing +X (yaw = +1.35) toward incoming Daniel,
  // turns toward tracks on green signal, then walks at t=54.6..59.4s toward open carriage door (-2.4, 0, -1.22).
  // Trayectorias de la raíz como funciones puras: alimentan la posición Y la marcha con pie plantado (fase por distancia)
  const elenaDepartPos = (tt: number): [number, number] => {
    const u = smoothstep((tt - 54.4) / 4.8);
    return [lerp(-0.68, -2.55, u), lerp(-0.18, -1.16, u)];
  };
  const danielArrivePos = (tt: number): [number, number] => {
    const u = smoothstep((tt - 1.2) / 12.0);
    return [lerp(5.6, 0.64, u), lerp(-0.34, -0.18, u)];
  };
  let elenaX = -0.68;
  let elenaZ = -0.18;
  let elenaYaw = 1.32;
  let elenaWalkSpeed = 0;

  if (t < 37.5) {
    elenaX = -0.68;
    elenaZ = -0.18;
    // Slight subtle body turn as Daniel arrives
    elenaYaw = lerp(1.05, 1.48, smoothstep((t - 5.2) / 4.2));
  } else if (t < 54.4) {
    elenaX = -0.68;
    elenaZ = -0.18;
    // Turns partly toward tracks (-Z) when green signal chimes at 38s, then briefly glances back at Daniel (43..47s)
    const lookTracks = smoothstep((t - 38.0) / 1.4);
    const glanceBack =
      t >= 43.0 && t <= 47.2 ? Math.sin(smoothstep((t - 43.0) / 4.2) * Math.PI) * 0.65 : 0;
    elenaYaw = lerp(1.48, 2.52, lookTracks) - glanceBack;
  } else {
    // Walks smoothly toward the illuminated open train door along platform edge
    [elenaX, elenaZ] = elenaDepartPos(t);
    elenaYaw = lerp(2.52, -2.18, smoothstep((t - 54.4) / 1.0));
    elenaWalkSpeed = t >= 54.5 && t <= 59.1 ? 0.92 : 0;
  }

  // Daniel: enters striding along platform from x = +5.4 -> +0.64 (t = 1.2..13.2s) carrying briefcase,
  // halts cleanly facing Elena (yaw = -1.48), turns toward tracks at t=38.2s, watches Elena board at 54.5..60s.
  let danielX = 0.64;
  let danielZ = -0.18;
  let danielYaw = -1.48;
  let danielWalkSpeed = 0;

  if (t < 13.4) {
    [danielX, danielZ] = danielArrivePos(t);
    danielYaw = -1.52;
    danielWalkSpeed = t >= 1.3 && t <= 12.9 ? 1.0 : 0;
  } else if (t < 38.0) {
    danielX = 0.64;
    danielZ = -0.18;
    danielYaw = -1.48;
  } else if (t < 54.4) {
    danielX = 0.64;
    danielZ = -0.18;
    const lookTracks = smoothstep((t - 38.2) / 1.5);
    const lookElena =
      t >= 43.0 && t <= 47.4 ? Math.sin(smoothstep((t - 43.0) / 4.4) * Math.PI) * 0.72 : 0;
    danielYaw = lerp(-1.48, -2.42, lookTracks) + lookElena;
  } else {
    danielX = 0.64;
    danielZ = -0.18;
    danielYaw = lerp(-2.42, -1.88, smoothstep((t - 54.4) / 1.6));
  }

  // =========================================================================
  // REAL 2-BONE IK BRIEFCASE HANDOFF (t = 29.8..34.4s, transfer at t = 32.0s)
  // =========================================================================
  const handoffRampIn = smoothstep((t - 29.8) / 1.6);
  const handoffRampOut = 1 - smoothstep((t - 32.8) / 1.6);
  const handoffWeight = t >= 29.8 && t <= 34.6 ? handoffRampIn * handoffRampOut : 0;
  const briefcaseAttachment: 'daniel_hand_r' | 'elena_hand_r' =
    t < ULTIMO_TREN_HANDOFF_SEC ? 'daniel_hand_r' : 'elena_hand_r';

  // Elena checks her watch gently in Act I (t = 1.6..4.0s) before spotting Daniel
  const watchCheckWeight =
    t >= 1.5 && t <= 4.3 ? Math.sin(smoothstep((t - 1.5) / 2.8) * Math.PI) : 0;

  // =========================================================================
  // BIOMECHANICAL GAIT + CONTRAPPOSTO IDLE + CONVERSATIONAL ACTING
  // =========================================================================
  const buildActorFrame = (opts: {
    props: HumanComputedProportions;
    walkSpeed: number;
    /** HP2.2: marcha plantada desde la trayectoria real (helper compartido plantedGaitFromRootPath). */
    gait?: PlantedGaitFields;
    speaking: boolean;
    hasBriefcase: boolean;
    handoffW: number;
    watchW: number;
    expression: HumanExpressionId;
    exprWeight: number;
    viseme: HumanVisemeId;
    visemeStrength: number;
    gazeYawDeg: number;
    gazePitchDeg: number;
    headLookYawRad: number;
    phaseOffset: number;
  }): PhysicalActorFrame => {
    const breath = Math.sin(t * 1.65 + opts.phaseOffset) * 0.014;
    const sway = Math.sin(t * 0.58 + opts.phaseOffset) * 0.015;
    const talkAmp = opts.speaking ? 1 : 0;
    const talkCadence = Math.sin(t * 5.2 + opts.phaseOffset);
    const talkSub = Math.cos(t * 3.4 + opts.phaseOffset);

    let pelvisY = opts.props.hipY + breath * 0.16;
    let pelvisX = sway;
    let spine: [number, number, number] = [0.025 + breath * 0.35, -sway * 1.4, -sway * 1.5];
    let chest: [number, number, number] = [breath * 0.9, talkAmp * talkSub * 0.045, 0];
    let shoulderL: [number, number, number] = [
      -0.06 - talkAmp * (0.14 + talkCadence * 0.08),
      0.06 + talkAmp * 0.08,
      0.11 + talkAmp * 0.05,
    ];
    let elbowL: [number, number, number] = [
      -0.22 - talkAmp * (0.68 + Math.max(0, talkCadence) * 0.22),
      0,
      -0.04,
    ];
    let wristL: [number, number, number] = [talkAmp * talkSub * 0.14, 0, 0];

    let shoulderR: [number, number, number] = [
      opts.hasBriefcase ? -0.05 : -0.06 - talkAmp * (0.12 - talkCadence * 0.07),
      -0.06 - talkAmp * 0.06,
      opts.hasBriefcase ? -0.16 : -0.11 - talkAmp * 0.04,
    ];
    let elbowR: [number, number, number] = [
      opts.hasBriefcase ? -0.14 : -0.2 - talkAmp * (0.58 + Math.max(0, -talkCadence) * 0.18),
      0,
      0.04,
    ];
    let wristR: [number, number, number] = [
      opts.hasBriefcase ? 0.05 : talkAmp * talkCadence * 0.14,
      0,
      0,
    ];

    let hipL: [number, number, number] = [0.02, 0, 0.028];
    let kneeL: [number, number, number] = [0.04, 0, 0];
    let ankleL: [number, number, number] = [-0.02, 0, 0];
    let hipR: [number, number, number] = [-0.045, 0, -0.024];
    let kneeR: [number, number, number] = [0.095, 0, 0];
    let ankleR: [number, number, number] = [-0.05, 0, 0];

    // Mezcla continua reposo ↔ marcha según la velocidad real (sin saltos al arrancar/frenar)
    const gaitK = opts.gait ? opts.gait.locomotionBlend : opts.walkSpeed > 0.05 ? 1 : 0;
    if (gaitK > 0.003) {
      const gait = evaluateBiomechanicalLocomotion({
        mode: 'caminar_normal',
        timeSec: t,
        props: opts.props,
        speedMul: opts.walkSpeed,
        strideScale: 1.0,
        armSwing: 1.0,
        fatigue: 0.08,
        locomotionWeight: 1.0,
        armsWeight: 1.0,
        torsoWeight: 1.0,
        seedOffset: opts.phaseOffset,
        phaseCycles: opts.gait?.locomotionPhase,
        groundSpeed: opts.gait?.locomotionSpeed,
      });
      pelvisY = lerp(pelvisY, gait.pelvisPos[1], gaitK);
      pelvisX = lerp(pelvisX, gait.pelvisPos[0], gaitK);
      spine = mix3(spine, gait.spineRot, gaitK);
      chest = mix3(chest, [gait.chestRot[0] + breath * 0.4, gait.chestRot[1], gait.chestRot[2]], gaitK);
      shoulderL = mix3(shoulderL, gait.shoulderL, gaitK);
      elbowL = mix3(elbowL, gait.elbowL, gaitK);
      if (gait.wristL) wristL = mix3(wristL, gait.wristL, gaitK);

      if (opts.hasBriefcase) {
        // Carry arm slightly damped with realistic briefcase weight
        shoulderR = mix3(shoulderR, [gait.shoulderR[0] * 0.35 - 0.04, 0, -0.17], gaitK);
        elbowR = mix3(elbowR, [-0.14, 0, 0.04], gaitK);
        wristR = mix3(wristR, [0.04, 0, 0], gaitK);
      } else {
        shoulderR = mix3(shoulderR, gait.shoulderR, gaitK);
        elbowR = mix3(elbowR, gait.elbowR, gaitK);
        if (gait.wristR) wristR = mix3(wristR, gait.wristR, gaitK);
      }

      hipL = mix3(hipL, gait.hipL, gaitK);
      kneeL = mix3(kneeL, gait.kneeL, gaitK);
      ankleL = mix3(ankleL, gait.ankleL, gaitK);
      hipR = mix3(hipR, gait.hipR, gaitK);
      kneeR = mix3(kneeR, gait.kneeR, gaitK);
      ankleR = mix3(ankleR, gait.ankleR, gaitK);
    }

    // Watch-check left arm IK / pose during Act I
    const leftArmIK =
      opts.watchW > 0.08
        ? {
            x: 0.14,
            y: opts.props.shoulderY - 0.14,
            z: lerp(0.18, 0.34, opts.watchW),
          }
        : null;

    // 2-bone right-arm IK target for briefcase handoff
    const rightArmIK =
      opts.handoffW > 0.08
        ? {
            x: -0.08,
            y: lerp(opts.props.hipY + 0.05, opts.props.shoulderY - 0.2, opts.handoffW),
            z: lerp(0.22, 0.46, opts.handoffW),
          }
        : null;

    const neckPitch =
      (opts.watchW > 0.1 ? opts.watchW * 0.24 : 0) +
      (opts.speaking ? Math.sin(t * 4.8 + opts.phaseOffset) * 0.025 : 0);
    const headPitch =
      (opts.watchW > 0.1 ? opts.watchW * 0.2 : 0) +
      (opts.speaking ? Math.sin(t * 6.2 + opts.phaseOffset) * 0.032 : 0);

    return {
      rootPos: [0, 0, 0],
      rootRotY: 0,
      pelvisPos: [pelvisX, pelvisY, 0],
      jointOverrides: {
        spine,
        chest,
        neck: [neckPitch, opts.headLookYawRad * 0.42, 0],
        head: [headPitch, opts.headLookYawRad * 0.58, sway * 0.6],
        shoulderL,
        elbowL,
        wristL,
        shoulderR,
        elbowR,
        wristR,
        hipL,
        kneeL,
        ankleL,
        hipR,
        kneeR,
        ankleR,
      },
      leftArmIK,
      rightArmIK,
      leftHandPose: (opts.speaking ? 'abierta' : 'relajada') as HumanHandPoseId,
      rightHandPose: (opts.hasBriefcase || opts.handoffW > 0.2
        ? 'agarre'
        : opts.speaking
          ? 'abierta'
          : 'relajada') as HumanHandPoseId,
      expression: opts.expression,
      expressionWeight: opts.exprWeight,
      viseme: opts.viseme,
      visemeStrength: opts.speaking ? Math.max(0.26, opts.visemeStrength) : 0,
      gazeYawDeg: opts.gazeYawDeg,
      gazePitchDeg: opts.gazePitchDeg,
    };
  };

  // Track signal & Express Train arrival kinematics
  const signalGreen = t >= ULTIMO_TREN_SIGNAL_GREEN_SEC;
  // Train glides visibly across station tracks from x = -34 -> stops cleanly at x = +2.6 (doors aligned at x=-2.6!)
  const trainU = smoothstep((t - ULTIMO_TREN_ARRIVAL_START_SEC) / 8.5);
  const trainXPos = lerp(-34.0, 2.6, trainU);
  const trainSpeedNorm =
    t >= ULTIMO_TREN_ARRIVAL_START_SEC && t < 55.2
      ? Math.sin(trainU * Math.PI)
      : 0;
  const headlightIntensity =
    project.headlightSweepEnabled && t >= 42.5
      ? smoothstep((t - 42.5) / 5.5) * (t >= 55.5 ? 0.65 : 1.0)
      : 0;
  const headlightSweepX = trainXPos + 9.2;
  const doorsOpenWeight = smoothstep((t - 54.4) / 1.4);

  // Expressive acting states
  const elenaExpr: HumanExpressionId =
    t < 15.0
      ? 'preocupacion'
      : t < 31.0
        ? 'concentracion'
        : t < 38.0
          ? 'determinacion'
          : t < 54.0
            ? 'sorpresa'
            : 'sonrisa';

  const danielExpr: HumanExpressionId =
    t < 15.0
      ? 'concentracion'
      : t < 31.0
        ? 'determinacion'
        : t < 43.0
          ? 'concentracion'
          : 'alivio';

  // Head look toward approaching train on tracks during Act III & IV
  const trainLookFactor =
    t >= 38.0 && t <= 53.5
      ? smoothstep((t - 38.0) / 1.2) * (1 - smoothstep((t - 52.0) / 1.5))
      : 0;

  const elenaFrame = buildActorFrame({
    props: elenaProps,
    walkSpeed: elenaWalkSpeed,
    gait: t >= 54.4 && t <= 59.4 ? plantedGaitFromRootPath(elenaProps, elenaDepartPos, 54.4, t) : undefined,
    speaking: elenaSpeaking,
    hasBriefcase: briefcaseAttachment === 'elena_hand_r',
    handoffW: handoffWeight,
    watchW: watchCheckWeight,
    expression: elenaExpr,
    exprWeight: t >= 54.0 ? 0.58 : 0.72,
    viseme: elenaSpeech.viseme,
    visemeStrength: elenaSpeech.strength,
    gazeYawDeg: trainLookFactor * -18 + (watchCheckWeight > 0.2 ? -10 : 0),
    gazePitchDeg: watchCheckWeight * -14,
    headLookYawRad: trainLookFactor * -0.24,
    phaseOffset: 0.4,
  });

  const danielFrame = buildActorFrame({
    props: danielProps,
    walkSpeed: danielWalkSpeed,
    gait: t >= 1.2 && t <= 13.4 ? plantedGaitFromRootPath(danielProps, danielArrivePos, 1.2, t) : undefined,
    speaking: danielSpeaking,
    hasBriefcase: briefcaseAttachment === 'daniel_hand_r',
    handoffW: handoffWeight,
    watchW: 0,
    expression: danielExpr,
    exprWeight: 0.7,
    viseme: danielSpeech.viseme,
    visemeStrength: danielSpeech.strength,
    gazeYawDeg: trainLookFactor * 16,
    gazePitchDeg: 0,
    headLookYawRad: trainLookFactor * 0.22,
    phaseOffset: 2.1,
  });

  const titleCardAlpha = t >= 57.6 ? smoothstep((t - 57.6) / 1.8) : 0;

  const activeSubtitle =
    project.subtitlesEnabled && activeTurn
      ? {
          speaker: activeTurn.characterName,
          text: cleanUltimoTrenSubtitleText(activeTurn.text),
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
      worldPos: [elenaX, 0, elenaZ],
      worldYaw: elenaYaw,
      frame: elenaFrame,
      speaking: elenaSpeaking,
      isWalking: elenaWalkSpeed > 0.05,
    },
    daniel: {
      worldPos: [danielX, 0, danielZ],
      worldYaw: danielYaw,
      frame: danielFrame,
      speaking: danielSpeaking,
      isWalking: danielWalkSpeed > 0.05,
    },
    briefcaseAttachment,
    handoffWeight,
    signalGreen,
    train: {
      xPos: trainXPos,
      speedNorm: trainSpeedNorm,
      headlightIntensity,
      headlightSweepX,
      doorsOpenWeight,
    },
    titleCardAlpha,
    activeSubtitle,
  };
}

export function buildUltimoTrenSrt(cues: readonly AudioSubtitleCueRef[]): string {
  return cues
    .map((cue, idx) => {
      const start = formatSrtTime(cue.startSec);
      const end = formatSrtTime(Math.max(cue.startSec + 0.4, cue.endSec));
      return `${idx + 1}\n${start} --> ${end}\n${cue.speaker}: ${cue.text}\n`;
    })
    .join('\n');
}
