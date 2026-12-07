/**
 * FRECUENCIA 404: EL INVENTARIO NOCTURNO — Demo Short Film (Audio Studio 2.0)
 * Pedro Unified Studio · FER STUDIOS
 *
 * Cortometraje original (~82 segundos) creado específicamente para demostrar de forma integrada
 * los seis motores de AUDIO STUDIO 2.0 trabajando juntos dentro de una escena 3D real:
 *   1. Voice Engine 2.0 (voces humanas Elena y Daniel + voz sobrenatural/entidad ENTIDAD-01 con DSP)
 *   2. Music Studio 2.0 (composición evolutiva en 5 fases con 10 instrumentos incluyendo Campanas)
 *   3. Sound FX Studio 2.0 (ambiente de observatorio, lluvia, truenos, foley, ciencia ficción y humor)
 *   4. Audio Mixer 2.0 (mezcla multipista estéreo con EQ, compresor, auto-ducking y normalización)
 *   5. Dialogue Studio 2.0 (actuación facial/corporal sincronizada: labios, mandíbula, cejas, mirada, parpadeo, respiración y gestos)
 *   6. Subtitle Studio (subtítulos estilizados sincronizados y exportables a SRT/VTT/ASS/ANIMA)
 *
 * Módulo 100 % puro y determinista (sin dependencias DOM/Three) para pruebas unitarias rápidas.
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
  sampleVoiceVisemeAt,
  synthesizeSpanishVoiceCached,
  type VoiceVisemeCue,
} from '../../audio/voiceEngine';
import {
  createDefaultMusicPhases,
  renderMusicStudioComposition,
  type MusicStudioComposition,
} from '../../audio/musicEngine';
import {
  synthesizeSoundEffectStereo,
  type SoundEffectId,
} from '../../audio/soundEngine';
import {
  createDefaultAudioMixerConfig,
  renderAudioMasterMix,
  type AudioMixerConfig,
  type AudioTrackId,
  type MixerClipPlacement,
  type RenderedMasterMix,
} from '../../audio/audioMixer';
import type {
  DialogueFacialExpressionId,
  DialogueSceneScript,
  DialogueTurn,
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
import {
  validateProductionBeforeExport,
  type ProductionValidationReport,
} from '../productionValidator';

export const FRECUENCIA_404_DURATION_SEC = 82;

export interface Frecuencia404Act {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  musicPhaseLabel: string;
}

export const FRECUENCIA_404_ACTS: readonly Frecuencia404Act[] = [
  {
    id: 'acto_1',
    label: 'Acto I · Guardia en el Observatorio',
    startSec: 0,
    endSec: 20,
    musicPhaseLabel: 'Introducción tranquila',
  },
  {
    id: 'acto_2',
    label: 'Acto II · Señal en el Canal 404',
    startSec: 20,
    endSec: 46,
    musicPhaseLabel: 'Tensión creciente',
  },
  {
    id: 'acto_3',
    label: 'Acto III · Negociación Armónica',
    startSec: 46,
    endSec: 68,
    musicPhaseLabel: 'Clímax y Silencio',
  },
  {
    id: 'acto_4',
    label: 'Acto IV · El Inventario Nocturno',
    startSec: 68,
    endSec: 82,
    musicPhaseLabel: 'Resolución cálida',
  },
];

export interface Frecuencia404CameraShot {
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

export const FRECUENCIA_404_SHOTS: readonly Frecuencia404CameraShot[] = [
  {
    id: 'shot_01',
    label: 'Plano general · Cúpula nocturna',
    startSec: 0,
    endSec: 6.5,
    fromPos: [0.3, 2.35, 5.4],
    toPos: [0.1, 2.05, 4.45],
    fromTarget: [0, 1.25, -0.4],
    toTarget: [-0.45, 1.28, -0.35],
    fov: 44,
  },
  {
    id: 'shot_02',
    label: 'Plano medio · Elena en consola',
    startSec: 6.5,
    endSec: 12.5,
    fromPos: [-1.85, 1.56, 1.95],
    toPos: [-1.62, 1.52, 1.65],
    fromTarget: [-0.85, 1.38, -0.2],
    toTarget: [-0.75, 1.4, -0.25],
    fov: 38,
  },
  {
    id: 'shot_03',
    label: 'Entrada · Daniel con taza de café',
    startSec: 12.5,
    endSec: 19.5,
    fromPos: [2.45, 1.58, 2.75],
    toPos: [1.65, 1.52, 2.25],
    fromTarget: [1.05, 1.36, 0.25],
    toTarget: [0.75, 1.38, -0.1],
    fov: 40,
  },
  {
    id: 'shot_04',
    label: 'Detalle · Osciloscopio Canal 404',
    startSec: 19.5,
    endSec: 25.0,
    fromPos: [0.0, 1.68, 2.1],
    toPos: [0.0, 1.52, 1.55],
    fromTarget: [0, 1.36, -0.65],
    toTarget: [0, 1.4, -0.7],
    fov: 36,
  },
  {
    id: 'shot_05',
    label: 'Contraplano · Despierta ENTIDAD-01',
    startSec: 25.0,
    endSec: 32.0,
    fromPos: [-0.35, 1.64, 2.45],
    toPos: [0.25, 1.6, 2.1],
    fromTarget: [0, 1.48, -0.75],
    toTarget: [0, 1.48, -0.75],
    fov: 38,
  },
  {
    id: 'shot_06',
    label: 'Reacción · Daniel sorprendido',
    startSec: 32.0,
    endSec: 38.0,
    fromPos: [1.45, 1.56, 1.85],
    toPos: [1.22, 1.54, 1.58],
    fromTarget: [0.9, 1.45, -0.05],
    toTarget: [0.85, 1.46, -0.1],
    fov: 35,
  },
  {
    id: 'shot_07',
    label: 'Primer plano · Elena calibra la señal',
    startSec: 38.0,
    endSec: 45.5,
    fromPos: [-1.45, 1.55, 1.72],
    toPos: [-1.25, 1.52, 1.48],
    fromTarget: [-0.82, 1.43, -0.15],
    toTarget: [-0.78, 1.44, -0.22],
    fov: 35,
  },
  {
    id: 'shot_08',
    label: 'Plano abierto · Pulso armónico',
    startSec: 45.5,
    endSec: 52.0,
    fromPos: [0.15, 2.3, 4.1],
    toPos: [-0.15, 2.0, 3.55],
    fromTarget: [0, 1.35, -0.4],
    toTarget: [0, 1.42, -0.5],
    fov: 44,
  },
  {
    id: 'shot_09',
    label: 'Clímax · Núcleo holográfico',
    startSec: 52.0,
    endSec: 59.0,
    fromPos: [1.55, 1.75, 2.25],
    toPos: [-1.35, 1.72, 2.15],
    fromTarget: [0, 1.45, -0.68],
    toTarget: [0, 1.45, -0.68],
    fov: 40,
  },
  {
    id: 'shot_10',
    label: 'Silencio dramático · Espera en consola',
    startSec: 59.0,
    endSec: 63.5,
    fromPos: [0.0, 1.55, 2.65],
    toPos: [0.0, 1.52, 2.35],
    fromTarget: [0, 1.42, -0.35],
    toTarget: [0, 1.42, -0.35],
    fov: 38,
  },
  {
    id: 'shot_11',
    label: 'Giro cómico · El café de Daniel',
    startSec: 63.5,
    endSec: 69.0,
    fromPos: [1.35, 1.55, 1.85],
    toPos: [1.15, 1.52, 1.62],
    fromTarget: [0.88, 1.44, -0.08],
    toTarget: [0.82, 1.42, -0.12],
    fov: 36,
  },
  {
    id: 'shot_12',
    label: 'Complicidad · Elena activa subtítulos',
    startSec: 69.0,
    endSec: 74.0,
    fromPos: [-1.52, 1.56, 1.82],
    toPos: [-1.32, 1.54, 1.62],
    fromTarget: [-0.82, 1.44, -0.18],
    toTarget: [-0.6, 1.42, -0.32],
    fov: 37,
  },
  {
    id: 'shot_13',
    label: 'Despedida · Consola sincronizada',
    startSec: 74.0,
    endSec: 78.0,
    fromPos: [-0.35, 1.62, 2.95],
    toPos: [0.15, 1.72, 3.45],
    fromTarget: [0, 1.4, -0.45],
    toTarget: [0, 1.42, -0.5],
    fov: 42,
  },
  {
    id: 'shot_14',
    label: 'Plano final · Observatorio bajo estrellas',
    startSec: 78.0,
    endSec: 82.0,
    fromPos: [0.2, 1.9, 3.85],
    toPos: [0.4, 2.45, 5.1],
    fromTarget: [0, 1.38, -0.45],
    toTarget: [0, 1.55, -0.6],
    fov: 45,
  },
];

export interface Frecuencia404SfxCue {
  id: string;
  sfxId: SoundEffectId;
  startSec: number;
  durationSec?: number;
  volume: number;
  pan: number;
  pitch?: number;
  distanceMeters?: number;
  trackId: AudioTrackId;
  label: string;
}

export const FRECUENCIA_404_SFX_CUES: readonly Frecuencia404SfxCue[] = [
  { id: 'sfx_amb_obs_1', sfxId: 'ambiente_observatorio', startSec: 0, durationSec: 28, volume: 0.34, pan: 0, trackId: 'ambiente', label: 'Ambiente observatorio I' },
  { id: 'sfx_amb_obs_2', sfxId: 'ambiente_observatorio', startSec: 27, durationSec: 28, volume: 0.34, pan: 0, trackId: 'ambiente', label: 'Ambiente observatorio II' },
  { id: 'sfx_amb_obs_3', sfxId: 'ambiente_observatorio', startSec: 54, durationSec: 28, volume: 0.32, pan: 0, trackId: 'ambiente', label: 'Ambiente observatorio III' },
  { id: 'sfx_lluvia_1', sfxId: 'lluvia_nocturna', startSec: 0.5, durationSec: 18, volume: 0.24, pan: -0.25, trackId: 'ambiente', label: 'Lluvia nocturna cúpula' },
  { id: 'sfx_trueno_1', sfxId: 'trueno_lejano', startSec: 3.2, durationSec: 3.2, volume: 0.42, pan: -0.35, distanceMeters: 16, trackId: 'ambiente', label: 'Trueno lejano' },
  { id: 'sfx_consola_1', sfxId: 'consola_beeps_scifi', startSec: 6.4, volume: 0.48, pan: -0.18, pitch: 1.05, trackId: 'foley', label: 'Telemetría consola' },
  { id: 'sfx_paso_1', sfxId: 'paso_concreto', startSec: 12.6, volume: 0.42, pan: 0.45, trackId: 'foley', label: 'Paso Daniel 1' },
  { id: 'sfx_paso_2', sfxId: 'paso_concreto', startSec: 13.3, volume: 0.44, pan: 0.36, pitch: 0.96, trackId: 'foley', label: 'Paso Daniel 2' },
  { id: 'sfx_paso_3', sfxId: 'paso_concreto', startSec: 14.0, volume: 0.45, pan: 0.28, pitch: 1.02, trackId: 'foley', label: 'Paso Daniel 3' },
  { id: 'sfx_ropa_1', sfxId: 'ropa_chamarra', startSec: 14.4, volume: 0.32, pan: 0.25, trackId: 'foley', label: 'Movimiento chamarra' },
  { id: 'sfx_radar_1', sfxId: 'senal_scifi_radar', startSec: 19.6, durationSec: 1.4, volume: 0.68, pan: 0, pitch: 1.08, trackId: 'efectos', label: 'Baliza Canal 404' },
  { id: 'sfx_chispa_1', sfxId: 'chispa_electrica', startSec: 21.3, volume: 0.62, pan: 0.08, pitch: 1.12, trackId: 'efectos', label: 'Chispa en consola' },
  { id: 'sfx_sub_1', sfxId: 'golpe_subgrave_cine', startSec: 24.8, durationSec: 1.4, volume: 0.66, pan: 0, trackId: 'efectos', label: 'Despertar ENTIDAD-01' },
  { id: 'sfx_pulso_1', sfxId: 'pulso_energia_scifi', startSec: 45.6, durationSec: 1.1, volume: 0.64, pan: 0, pitch: 1.04, trackId: 'efectos', label: 'Pulso armónico' },
  { id: 'sfx_consola_2', sfxId: 'consola_beeps_scifi', startSec: 51.4, volume: 0.52, pan: -0.12, pitch: 1.18, trackId: 'foley', label: 'Calibración rápida' },
  { id: 'sfx_radar_2', sfxId: 'senal_scifi_radar', startSec: 55.2, durationSec: 1.2, volume: 0.56, pan: 0, pitch: 0.94, trackId: 'efectos', label: 'Eco armónico' },
  { id: 'sfx_suspiro_1', sfxId: 'suspiro_hondo', startSec: 60.2, volume: 0.36, pan: 0.24, trackId: 'respiracion', label: 'Suspiro Daniel' },
  { id: 'sfx_pop_1', sfxId: 'pop_burbuja_humor', startSec: 65.8, volume: 0.54, pan: 0.22, pitch: 1.08, trackId: 'foley', label: 'Acento cómico café' },
  { id: 'sfx_boing_1', sfxId: 'boing_comico', startSec: 68.4, durationSec: 0.52, volume: 0.34, pan: 0.16, pitch: 1.15, trackId: 'foley', label: 'Remate cómico suave' },
  { id: 'sfx_consola_3', sfxId: 'consola_beeps_scifi', startSec: 72.2, volume: 0.45, pan: -0.2, pitch: 1.1, trackId: 'foley', label: 'Registro en inventario' },
];

export interface Frecuencia404Project {
  id: string;
  title: string;
  subtitle: string;
  durationSec: number;
  dialogueScript: DialogueSceneScript;
  musicConfig: MusicStudioComposition;
  mixerConfig: AudioMixerConfig;
  subtitlesEnabled: boolean;
  letterboxEnabled: boolean;
  cameraMode: 'director' | 'libre_manual';
  qualityProfile: 'desktop_high' | 'mobile_iphone11';
  /** Opcional (Voice Engine 2.0 / demo «Voz Viva»): inicio del primer diálogo. Por defecto 6.5 s. */
  initialCursorSec?: number;
  /** Opcional: subconjunto de efectos de FRECUENCIA_404_SFX_CUES a renderizar. Por defecto todos. */
  sfxCueIds?: readonly string[];
  /**
   * Opcional (HP2.1): efectos propios de la producción, en tiempo real (sin escalar). Con
   * `anchor: 'after_last_dialogue'` el inicio se cuenta desde el fin real del último diálogo.
   * Si se define, sustituye a FRECUENCIA_404_SFX_CUES.
   */
  customSfxCues?: readonly (Frecuencia404SfxCue & { anchor?: 'after_last_dialogue' })[];
  /** Opcional (HP2.1): cola tras el último diálogo (s). Por defecto 2.8. */
  tailPaddingSec?: number;
}

export function createFrecuencia404DialogueScript(): DialogueSceneScript {
  const turns: DialogueTurn[] = [
    {
      id: 'f404_l01',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: 'Turno de medianoche en el observatorio. Todos los sensores en verde... menos el canal cuatrocientos cuatro.',
      emotion: 'calma',
      intensity: 0.92,
      speed: 0.96,
      pitchShiftSemitones: 0,
      startSec: 6.8,
      pauseAfterSec: 0.7,
      facialExpression: 'concentrado',
      bodyAnimation: 'senalizar_consola',
      gazeTargetId: 'consola',
    },
    {
      id: 'f404_l02',
      characterId: 'daniel',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: 'Traje café recién hecho. Si el universo llama hoy, al menos que nos encuentre despiertos.',
      emotion: 'humor',
      intensity: 1.0,
      speed: 1.0,
      pitchShiftSemitones: 0,
      startSec: 14.1,
      pauseAfterSec: 0.6,
      facialExpression: 'alegre',
      bodyAnimation: 'caminar_conversando',
      gazeTargetId: 'elena-adult-f',
    },
    {
      id: 'f404_l03',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: 'Daniel, mira el espectro. Esa señal no es estática... está modulando en español.',
      emotion: 'serio',
      intensity: 1.05,
      speed: 1.02,
      pitchShiftSemitones: 0.3,
      startSec: 20.6,
      pauseAfterSec: 0.5,
      facialExpression: 'tenso',
      bodyAnimation: 'senalizar_consola',
      gazeTargetId: 'consola',
    },
    {
      id: 'f404_l04',
      characterId: 'entidad-01',
      characterName: 'ENTIDAD-01',
      profileId: 'voice-entidad-01',
      text: 'Buenas noches, estación siete. [pausa] Llevo tres siglos en espera y su línea seguía ocupada.',
      emotion: 'calma',
      intensity: 1.1,
      speed: 0.88,
      pitchShiftSemitones: -1.5,
      startSec: 26.2,
      pauseAfterSec: 0.7,
      facialExpression: 'neutral',
      bodyAnimation: 'escuchar_atento',
      gazeTargetId: 'camara',
    },
    {
      id: 'f404_l05',
      characterId: 'daniel',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: '¡Espera un segundo! ¿Acaba de hablar la consola o ya me pasé con el espresso?',
      emotion: 'incredulo',
      intensity: 1.12,
      speed: 1.04,
      pitchShiftSemitones: 0.6,
      startSec: 32.8,
      pauseAfterSec: 0.5,
      facialExpression: 'sorpresa',
      bodyAnimation: 'reaccion_sorpresa',
      gazeTargetId: 'consola',
    },
    {
      id: 'f404_l06',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: 'Mantén la calma. Estoy ajustando la fase armónica y grabando la transmisión multipista.',
      emotion: 'serio',
      intensity: 1.04,
      speed: 1.0,
      pitchShiftSemitones: 0,
      startSec: 38.6,
      pauseAfterSec: 0.6,
      facialExpression: 'concentrado',
      bodyAnimation: 'senalizar_consola',
      gazeTargetId: 'consola',
    },
    {
      id: 'f404_l07',
      characterId: 'entidad-01',
      characterName: 'ENTIDAD-01',
      profileId: 'voice-entidad-01',
      text: 'Excelente mezcla, ingeniera Elena. [pausa] Confirmo contacto estable en el canal cuatrocientos cuatro.',
      emotion: 'calma',
      intensity: 1.12,
      speed: 0.9,
      pitchShiftSemitones: -1.0,
      startSec: 46.2,
      pauseAfterSec: 0.6,
      facialExpression: 'neutral',
      bodyAnimation: 'escuchar_atento',
      gazeTargetId: 'camara',
    },
    {
      id: 'f404_l08',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: 'Identifícate, por favor. ¿Eres una sonda interestelar o una anomalía cuántica?',
      emotion: 'serio',
      intensity: 1.08,
      speed: 1.01,
      pitchShiftSemitones: 0.2,
      startSec: 53.2,
      pauseAfterSec: 0.6,
      facialExpression: 'tenso',
      bodyAnimation: 'conversar_pie',
      gazeTargetId: 'consola',
    },
    {
      id: 'f404_l09',
      characterId: 'entidad-01',
      characterName: 'ENTIDAD-01',
      profileId: 'voice-entidad-01',
      text: 'Soy una baliza de archivo galáctico. [pausa] Y detecto que el técnico de verde necesita azúcar en su café.',
      emotion: 'provocador',
      intensity: 1.06,
      speed: 0.92,
      pitchShiftSemitones: -0.8,
      startSec: 60.8,
      pauseAfterSec: 0.5,
      facialExpression: 'alegre',
      bodyAnimation: 'escuchar_atento',
      gazeTargetId: 'daniel',
    },
    {
      id: 'f404_l10',
      characterId: 'daniel',
      characterName: 'Daniel',
      profileId: 'voice-daniel',
      text: 'Oye, mi café está perfecto. Aunque admito que tener crítica espacial en vivo es nuevo.',
      emotion: 'humor',
      intensity: 1.04,
      speed: 1.0,
      pitchShiftSemitones: 0.2,
      startSec: 66.4,
      pauseAfterSec: 0.5,
      facialExpression: 'esceptico',
      bodyAnimation: 'manipular_objeto',
      gazeTargetId: 'consola',
    },
    {
      id: 'f404_l11',
      characterId: 'elena-adult-f',
      characterName: 'Elena',
      profileId: 'voice-elena',
      text: 'Bienvenido al inventario nocturno, Entidad Cero Uno. Activo subtítulos y guardo el paquete completo.',
      emotion: 'alivio',
      intensity: 0.98,
      speed: 0.98,
      pitchShiftSemitones: 0,
      startSec: 72.1,
      pauseAfterSec: 0.6,
      facialExpression: 'alegre',
      bodyAnimation: 'senalizar_consola',
      gazeTargetId: 'daniel',
    },
  ];

  return {
    id: 'script_frecuencia_404',
    title: 'Frecuencia 404: El Inventario Nocturno',
    description:
      'Cortometraje demostrativo de Audio Studio 2.0: Elena, Daniel y ENTIDAD-01 en un observatorio nocturno con voces humanas/entidad, música en 5 fases, SFX en capas, mezcla multipista y subtítulos.',
    characterVoiceMap: {
      'elena-adult-f': 'voice-elena',
      daniel: 'voice-daniel',
      'entidad-01': 'voice-entidad-01',
    },
    turns,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

export function createDefaultFrecuencia404Project(): Frecuencia404Project {
  const phases = createDefaultMusicPhases().map((p) => {
    if (p.kind === 'intro_tranquila') return { ...p, startRatio: 0, endRatio: 0.24, intensityMul: 0.52 };
    if (p.kind === 'tension_creciente') return { ...p, startRatio: 0.24, endRatio: 0.56, intensityMul: 0.85 };
    if (p.kind === 'climax') return { ...p, startRatio: 0.56, endRatio: 0.72, intensityMul: 1.18 };
    if (p.kind === 'silencio') return { ...p, startRatio: 0.72, endRatio: 0.79, intensityMul: 0.14 };
    return { ...p, startRatio: 0.79, endRatio: 1.0, intensityMul: 0.68 };
  });

  const musicConfig: MusicStudioComposition = {
    id: 'music_frecuencia_404_main',
    name: 'Tema principal · Frecuencia 404 (5 fases)',
    genre: 'ciencia_ficcion',
    tempoBpm: 94,
    key: 'Am',
    scale: 'dorica',
    progression: 'misterio_scifi',
    rhythmStyle: 'pulso_suave',
    durationSec: FRECUENCIA_404_DURATION_SEC,
    intensity: 0.76,
    reverbWet: 0.32,
    variantSeed: 404,
    phases,
    instruments: {
      piano: 0.55,
      strings: 0.74,
      bass: 0.78,
      drums: 0.52,
      cinematic_perc: 0.62,
      guitar: 0.18,
      synth: 0.84,
      brass: 0.46,
      ambient: 0.72,
      bells: 0.66,
    },
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  const mixerConfig = createDefaultAudioMixerConfig();
  mixerConfig.masterVolume = 0.96;
  mixerConfig.autoDuckMusicOnDialogue = true;
  mixerConfig.duckAmount = 0.55;
  mixerConfig.normalizeMaster = true;
  mixerConfig.masterCompressor = 0.28;
  mixerConfig.tracks.dialogos.label = 'Diálogos (Elena y Daniel)';
  mixerConfig.tracks.dialogos.volume = 1.08;
  mixerConfig.tracks.narracion.label = 'ENTIDAD-01 (DSP Resonante)';
  mixerConfig.tracks.narracion.volume = 1.12;
  mixerConfig.tracks.narracion.eqLow = 0.25;
  mixerConfig.tracks.musica.volume = 0.46;
  mixerConfig.tracks.foley.volume = 0.74;
  mixerConfig.tracks.efectos.volume = 0.82;
  mixerConfig.tracks.respiracion.volume = 0.64;
  mixerConfig.tracks.ambiente.volume = 0.52;

  return {
    id: 'prod_frecuencia_404',
    title: 'Frecuencia 404: El Inventario Nocturno',
    subtitle: 'Cortometraje Demo · Audio Studio 2.0',
    durationSec: FRECUENCIA_404_DURATION_SEC,
    dialogueScript: createFrecuencia404DialogueScript(),
    musicConfig,
    mixerConfig,
    subtitlesEnabled: true,
    letterboxEnabled: true,
    cameraMode: 'director',
    qualityProfile: 'desktop_high',
  };
}

export interface RenderedFrecuencia404Audio {
  masterMix: RenderedMasterMix;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  subtitleCues: AudioSubtitleCueRef[];
  turnTimings: {
    turnId: string;
    characterId: string;
    characterName: string;
    startSec: number;
    endSec: number;
    text: string;
  }[];
  /** Authoritative Dialogue Engine 2.1 schedule (ZERO accidental overlaps) */
  schedulePlan: DialogueSchedulePlan;
  /** Final duration after expanding cleanly for real speech durations */
  effectiveDurationSec: number;
  /** Automatic pre-export validation report */
  validation: ProductionValidationReport;
}

/**
 * Renders the complete stereo master audio for «Frecuencia 404» using Dialogue Engine 2.1 +
 * Voice Engine 2.0 + Music Studio 2.0 + Sound FX Studio 2.0 + Audio Mixer 2.0.
 *
 * Synthesizes real audio FIRST, measures exact duration, schedules every dialogue with ZERO
 * accidental overlaps, expands total duration/music/ambience cleanly if needed, and validates
 * the entire production before returning.
 */
export function renderFrecuencia404MasterAudio(
  project: Frecuencia404Project,
  sampleRate = VOICE_SAMPLE_RATE
): RenderedFrecuencia404Audio {
  // 1. Voice Engine 2.0 — Synthesize real PCM for all turns FIRST (never guess durations!)
  const synthesizedTurns = project.dialogueScript.turns.map((turn) => {
    const synthesized = synthesizeSpanishVoiceCached({
      id: turn.id,
      characterId: turn.characterId,
      profileId: turn.profileId,
      text: turn.text,
      // Guion histórico: 1.1. Un guion/turno puede pedir Voice Engine 2.0 explícitamente.
      engine: turn.voiceEngine ?? project.dialogueScript.voiceEngine ?? 'formant_es_mx',
      emotion: turn.emotion,
      speed: turn.speed,
      pitchShiftSemitones: turn.pitchShiftSemitones,
      volume: 1.0,
      intensity: turn.intensity,
      emotionIntensity: turn.emotionIntensity,
    });
    const pan =
      turn.characterId === 'elena-adult-f'
        ? -0.24
        : turn.characterId === 'daniel'
          ? 0.24
          : 0.0;
    return { turn, synthesized, pan };
  });

  // 2. Dialogue Engine 2.1 — Authoritative non-overlapping schedule from REAL audio duration
  const schedulePlan = scheduleDialogueConversation(
    synthesizedTurns.map(({ turn, synthesized, pan }) => ({
      id: turn.id,
      characterId: turn.characterId,
      characterName: turn.characterName,
      profileId: turn.profileId,
      text: turn.text,
      emotion: turn.emotion,
      audioPcm: synthesized.pcm,
      sampleRate: synthesized.sampleRate || sampleRate,
      measuredDurationSec: synthesized.durationSec,
      requestedStartSec: turn.startSec,
      pauseAfterSec: Math.max(0.32, turn.pauseAfterSec),
      allowOverlap: Boolean(turn.allowOverlap),
      pan,
      visemes: synthesized.visemeCues,
    })),
    {
      baseDurationSec: project.durationSec,
      initialCursorSec: project.initialCursorSec ?? 6.5,
      defaultPauseSec: 0.55,
      minGapSec: 0.28,
      tailPaddingSec: project.tailPaddingSec ?? 2.8,
    }
  );

  const effectiveDurationSec = schedulePlan.requiredDurationSec;
  const timeScale = effectiveDurationSec / Math.max(1, FRECUENCIA_404_DURATION_SEC);

  const clips: MixerClipPlacement[] = [];
  const visemeMap: Record<string, VoiceVisemeCue[]> = {};
  const turnTimings: RenderedFrecuencia404Audio['turnTimings'] = [];

  for (let i = 0; i < synthesizedTurns.length; i++) {
    const { turn, synthesized, pan } = synthesizedTurns[i]!;
    const entry = schedulePlan.entries[i]!;
    visemeMap[turn.id] = synthesized.visemeCues;
    turnTimings.push({
      turnId: turn.id,
      characterId: turn.characterId,
      characterName: turn.characterName,
      startSec: entry.startSec,
      endSec: entry.endSec,
      text: turn.text,
    });

    const trackId: AudioTrackId =
      turn.characterId === 'entidad-01' ? 'narracion' : 'dialogos';

    if (synthesized.pcm) {
      clips.push({
        id: `clip_${turn.id}`,
        trackId,
        label: `${turn.characterName}: ${turn.text.slice(0, 26)}`,
        startSec: entry.startSec,
        mono: synthesized.pcm,
        gain: 1.0,
        pan,
        fadeInSec: 0.02,
        fadeOutSec: 0.05,
      });
    }
  }

  // 3. Music Studio 2.0 — Render 5-phase evolving sci-fi composition across the FULL effectiveDurationSec
  const scaledMusicConfig: MusicStudioComposition = {
    ...project.musicConfig,
    durationSec: effectiveDurationSec,
  };
  const music = renderMusicStudioComposition(scaledMusicConfig, sampleRate);
  clips.push({
    id: 'clip_music_f404',
    trackId: 'musica',
    label: project.musicConfig.name,
    startSec: 0,
    left: music.left,
    right: music.right,
    gain: 1.0,
    pan: 0,
    fadeInSec: 1.4,
    fadeOutSec: 2.2,
  });

  // 4. Sound FX Studio 2.0 — Layered observatory ambience, weather, footsteps, sci-fi & humor accents
  // Scale non-ambient cue timestamps cleanly to match expanded cinematic duration
  const customCues = project.customSfxCues;
  const cueList: readonly (Frecuencia404SfxCue & { anchor?: 'after_last_dialogue' })[] =
    customCues ?? FRECUENCIA_404_SFX_CUES;
  const lastDialogueEnd = schedulePlan.entries.reduce((m, e) => Math.max(m, e.endSec), 0);
  for (let i = 0; i < cueList.length; i++) {
    const cue = cueList[i]!;
    if (!customCues && project.sfxCueIds && !project.sfxCueIds.includes(cue.id)) continue;
    const scaledStart = customCues
      ? Number(((cue.anchor === 'after_last_dialogue' ? lastDialogueEnd : 0) + cue.startSec).toFixed(2))
      : cue.trackId === 'ambiente'
        ? cue.startSec
        : Number((cue.startSec * timeScale).toFixed(2));
    const sfx = synthesizeSoundEffectStereo({
      id: cue.sfxId,
      sampleRate,
      durationSec: cue.durationSec,
      pitch: cue.pitch ?? 1.0,
      intensity: 0.92,
      distanceMeters: cue.distanceMeters ?? 0,
      stereoPan: cue.pan,
      variantSeed: 4040 + i * 17,
      reverbWet: cue.trackId === 'ambiente' ? 0.12 : 0.2,
    });
    clips.push({
      id: cue.id,
      trackId: cue.trackId,
      label: cue.label,
      startSec: scaledStart,
      left: sfx.left,
      right: sfx.right,
      gain: cue.volume,
      pan: cue.pan,
      fadeInSec: cue.trackId === 'ambiente' ? 0.5 : 0.015,
      fadeOutSec: cue.trackId === 'ambiente' ? 0.8 : 0.06,
    });
  }

  // Add seamless observatory ambience extension if dialogues expanded past 82s
  if (effectiveDurationSec > 81) {
    let ambCursor = 80;
    let extIdx = 4;
    while (ambCursor < effectiveDurationSec - 0.5) {
      const segDur = Math.min(28, effectiveDurationSec - ambCursor + 0.5);
      const ambSfx = synthesizeSoundEffectStereo({
        id: 'ambiente_observatorio',
        sampleRate,
        durationSec: segDur,
        pitch: 1.0,
        intensity: 0.9,
        stereoPan: 0,
        variantSeed: 4040 + extIdx * 31,
        reverbWet: 0.12,
      });
      clips.push({
        id: `sfx_amb_obs_ext_${extIdx}`,
        trackId: 'ambiente',
        label: `Ambiente observatorio ext ${extIdx}`,
        startSec: ambCursor,
        left: ambSfx.left,
        right: ambSfx.right,
        gain: 0.32,
        pan: 0,
        fadeInSec: 0.6,
        fadeOutSec: 1.0,
      });
      ambCursor += Math.max(10, segDur - 1.0);
      extIdx++;
    }
  }

  // 5. Audio Mixer 2.0 — Multitrack stereo master mix (protected against silent dialogue clipping)
  const masterMix = renderAudioMasterMix({
    durationSec: effectiveDurationSec,
    sampleRate,
    clips,
    config: project.mixerConfig,
    autoExpandForDialogues: true,
  });

  // 6. Universal Production Validator — Verify zero overlaps, synced subtitles, bounds & mixer integrity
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
    turnTimings,
    schedulePlan,
    effectiveDurationSec: masterMix.durationSec,
    validation,
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(u: number): number {
  const t = clamp01(u);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  u: number
): [number, number, number] {
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

function mapDialogueExprToHuman(expr: DialogueFacialExpressionId): HumanExpressionId {
  switch (expr) {
    case 'sorpresa':
      return 'sorpresa';
    case 'alegre':
      return 'alegria';
    case 'alivio':
      return 'sonrisa';
    case 'tenso':
      return 'preocupacion';
    case 'concentrado':
      return 'sospecha';
    case 'esceptico':
      return 'incredulidad';
    default:
      return 'neutral';
  }
}

interface LightweightActorPerf {
  speaking: boolean;
  viseme: HumanVisemeId;
  jawOpen: number;
  breathPhase: number;
  headNod: number;
  headTilt: number;
  gazeYawDeg: number;
  gazePitchDeg: number;
  gestureEnergy: number;
  facialExpression: DialogueFacialExpressionId;
  bodyAnimation: DialogueTurn['bodyAnimation'];
}

function evaluateActorPerfAt(
  script: DialogueSceneScript,
  characterId: string,
  t: number,
  visemeMap: Record<string, VoiceVisemeCue[]>,
  actorIdx: number,
  scheduledDialogues?: readonly ScheduledDialogueEntry[]
): LightweightActorPerf {
  let turn: DialogueTurn | undefined;
  let turnStart = 0;
  let cues: readonly VoiceVisemeCue[] | undefined;

  if (scheduledDialogues && scheduledDialogues.length > 0) {
    const activeEntry = findActiveScheduledDialogue(scheduledDialogues, t, characterId);
    if (activeEntry) {
      turn = script.turns.find((tr) => tr.id === activeEntry.id);
      turnStart = activeEntry.startSec;
      cues = activeEntry.visemes.length > 0 ? activeEntry.visemes : visemeMap[activeEntry.id];
    }
  } else {
    turn = script.turns.find((tr) => {
      if (tr.characterId !== characterId) return false;
      const start = tr.startSec ?? 0;
      const c = visemeMap[tr.id];
      const dur =
        c && c.length > 0
          ? Math.max(0.5, c[c.length - 1]!.endSec + 0.08)
          : Math.max(2.0, Math.min(6.0, tr.text.length * 0.062));
      return t >= start && t <= start + dur;
    });
    turnStart = turn?.startSec ?? 0;
    cues = turn ? visemeMap[turn.id] : undefined;
  }

  const speaking = Boolean(turn);
  const localT = turn ? t - turnStart : -1;
  let viseme: HumanVisemeId = 'silencio';
  let jawOpen = 0;

  if (speaking && cues && cues.length > 0) {
    const sampled = sampleVoiceVisemeAt(cues as VoiceVisemeCue[], localT);
    viseme = sampled.viseme;
    jawOpen = sampled.strength;
  } else if (speaking) {
    const syll = Math.sin(t * 14 + actorIdx) * 0.5 + 0.5;
    viseme = syll > 0.65 ? 'A' : syll > 0.35 ? 'E' : 'O';
    jawOpen = 0.25 + syll * 0.55;
  }

  const breathPhase = 2 * Math.PI * (0.24 + actorIdx * 0.02) * t;
  const gestureEnergy = speaking ? 0.45 + jawOpen * 0.5 : 0.08;
  const headNod = speaking ? Math.sin(t * 4.2 + actorIdx) * 0.09 * gestureEnergy : Math.sin(t * 1.1) * 0.02;
  const headTilt = speaking ? Math.sin(t * 2.1 + actorIdx) * 0.07 : 0;
  const gazeYawDeg =
    turn?.gazeTargetId === 'consola'
      ? characterId === 'elena-adult-f'
        ? 14
        : -14
      : turn?.gazeTargetId === 'elena-adult-f'
        ? -20
        : turn?.gazeTargetId === 'daniel'
          ? 20
          : 0;
  const gazePitchDeg = turn?.gazeTargetId === 'consola' ? -6 : 2;

  return {
    speaking,
    viseme,
    jawOpen,
    breathPhase,
    headNod,
    headTilt,
    gazeYawDeg,
    gazePitchDeg,
    gestureEnergy,
    facialExpression: turn ? turn.facialExpression : 'neutral',
    bodyAnimation: turn ? turn.bodyAnimation : 'escuchar_atento',
  };
}

export interface EvaluatedFrecuencia404Actor {
  worldPos: [number, number, number];
  worldYaw: number;
  frame: PhysicalActorFrame;
  speaking: boolean;
  holdingMug: boolean;
  /** HP2.1: teléfono en la mano derecha (accesorio del viewport). */
  holdingPhone?: boolean;
}

export interface EvaluatedFrecuencia404Scene {
  timeSec: number;
  act: Frecuencia404Act;
  shot: Frecuencia404CameraShot;
  camera: {
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
    isManual: boolean;
  };
  elena: EvaluatedFrecuencia404Actor;
  daniel: EvaluatedFrecuencia404Actor;
  entityCore: {
    active: boolean;
    speaking: boolean;
    energy: number;
    colorHex: string;
    bars: number[];
    ringRotationRad: number;
  };
  activeSubtitle: {
    speaker: string;
    text: string;
    characterId: string;
  } | null;
  activeEngines: {
    voice: boolean;
    musicPhase: string;
    sfxActive: string | null;
    dialogueActor: string | null;
    subtitles: boolean;
  };
  fadeToBlackAlpha: number;
  /** HP2.1: estado del set (p. ej. puerta 0..1 en «Plática antes de entrar»). */
  setState?: { doorOpen?: number };
}

/**
 * Deterministic 60Hz scene evaluator for «Frecuencia 404: El Inventario Nocturno».
 * Drives Elena & Daniel Human Evolution 2.0 rigs + ENTIDAD-01 console + camera + subtitles.
 */
export function evaluateFrecuencia404Scene(params: {
  timeSec: number;
  project: Frecuencia404Project;
  elenaProps: HumanComputedProportions;
  danielProps: HumanComputedProportions;
  visemeMap?: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
}): EvaluatedFrecuencia404Scene {
  const {
    project,
    elenaProps,
    danielProps,
    visemeMap = {},
    scheduledDialogues,
  } = params;
  const totalDurationSec = Math.max(
    project.durationSec,
    params.effectiveDurationSec ?? project.durationSec
  );
  const t = Math.max(0, Math.min(totalDurationSec, params.timeSec));
  // Map expanded playback time cleanly onto canonical 82s visual staging (acts/shots/blocking)
  const stageT = mapExpandedTimeToBaseTimeline(t, FRECUENCIA_404_DURATION_SEC, totalDurationSec);

  const act =
    FRECUENCIA_404_ACTS.find((a) => stageT >= a.startSec && stageT < a.endSec) ??
    FRECUENCIA_404_ACTS[FRECUENCIA_404_ACTS.length - 1]!;

  const shot =
    FRECUENCIA_404_SHOTS.find((s) => stageT >= s.startSec && stageT < s.endSec) ??
    FRECUENCIA_404_SHOTS[FRECUENCIA_404_SHOTS.length - 1]!;

  const shotU = smoothstep((stageT - shot.startSec) / Math.max(0.1, shot.endSec - shot.startSec));
  const camPos = lerp3(shot.fromPos, shot.toPos, shotU);
  const camTarget = lerp3(shot.fromTarget, shot.toTarget, shotU);

  const elenaPerf = evaluateActorPerfAt(
    project.dialogueScript,
    'elena-adult-f',
    t,
    visemeMap,
    0,
    scheduledDialogues
  );
  const danielPerf = evaluateActorPerfAt(
    project.dialogueScript,
    'daniel',
    t,
    visemeMap,
    1,
    scheduledDialogues
  );
  const entityPerf = evaluateActorPerfAt(
    project.dialogueScript,
    'entidad-01',
    t,
    visemeMap,
    2,
    scheduledDialogues
  );

  const hasSchedule = Boolean(scheduledDialogues && scheduledDialogues.length > 0);
  const activeScheduled = hasSchedule
    ? findActiveScheduledDialogue(scheduledDialogues!, t)
    : undefined;

  // CRITICAL: When scheduledDialogues is active and `t` falls in a silence gap,
  // `activeTurn` MUST stay undefined (NEVER fall back to legacy unscheduled turn timings!).
  const activeTurn = hasSchedule
    ? activeScheduled
      ? project.dialogueScript.turns.find((tr) => tr.id === activeScheduled.id)
      : undefined
    : project.dialogueScript.turns.find((turn) => {
        const start = turn.startSec ?? 0;
        const cues = visemeMap[turn.id];
        const dur =
          cues && cues.length > 0
            ? Math.max(0.5, cues[cues.length - 1]!.endSec + 0.08)
            : Math.max(2.0, Math.min(6.0, turn.text.length * 0.062));
        return t >= start && t <= start + dur;
      });

  // Elena world position & animation: stands at console left (-0.82, 0, 0.24)
  const elenaX = stageT < 50 ? -0.82 : lerp(-0.82, -0.68, smoothstep((stageT - 50) / 5));
  const elenaZ = stageT < 50 ? 0.24 : lerp(0.24, 0.36, smoothstep((stageT - 50) / 5));
  const elenaYaw =
    stageT >= 13 && stageT <= 19.5
      ? lerp(0.35, 1.05, smoothstep((stageT - 13) / 1.8))
      : stageT >= 66 && stageT <= 76
        ? lerp(0.35, 0.88, smoothstep((stageT - 66) / 1.5))
        : 0.36;

  const elenaBreath = Math.sin(elenaPerf.breathPhase) * 0.012;
  const elenaGest = elenaPerf.gestureEnergy;
  const elenaOperatingConsole =
    elenaPerf.bodyAnimation === 'senalizar_consola' ||
    (stageT >= 3 && stageT <= 12) ||
    (stageT >= 38 && stageT <= 46);

  const elenaFrame: PhysicalActorFrame = {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: [0, elenaProps.hipY + elenaBreath * 0.35, 0],
    jointOverrides: {
      spine: [elenaOperatingConsole ? 0.08 : 0.02, elenaPerf.headTilt * 0.25, 0],
      chest: [elenaBreath * 0.8, 0, 0],
      neck: [elenaPerf.headNod * 0.45, (elenaPerf.gazeYawDeg * Math.PI) / 360, elenaPerf.headTilt * 0.4],
      head: [
        elenaPerf.headNod * 0.6 + (elenaOperatingConsole ? 0.1 : 0),
        (elenaPerf.gazeYawDeg * Math.PI) / 260,
        elenaPerf.headTilt * 0.7,
      ],
      shoulderL: [
        elenaOperatingConsole ? -0.62 : -0.14 - elenaGest * 0.24,
        0.08,
        0.18 + elenaGest * 0.08,
      ],
      elbowL: [elenaOperatingConsole ? -0.78 : -0.25 - elenaGest * 0.35, 0, -0.04],
      wristL: [0, 0, 0],
      shoulderR: [
        elenaOperatingConsole ? -0.68 - Math.sin(t * 4.5) * 0.08 : -0.18 - elenaGest * 0.32,
        -0.1,
        -0.18 - elenaGest * 0.08,
      ],
      elbowR: [elenaOperatingConsole ? -0.82 : -0.28 - elenaGest * 0.38, 0, 0.05],
      wristR: [0, 0, 0],
      hipL: [0, 0, 0.02],
      kneeL: [0.04, 0, 0],
      ankleL: [-0.04, 0, 0],
      hipR: [0, 0, -0.02],
      kneeR: [0.04, 0, 0],
      ankleR: [-0.04, 0, 0],
    },
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: (elenaOperatingConsole ? 'senalar' : 'abierta') as HumanHandPoseId,
    rightHandPose: (elenaOperatingConsole ? 'senalar' : elenaPerf.speaking ? 'abierta' : 'relajada') as HumanHandPoseId,
    expression: mapDialogueExprToHuman(elenaPerf.facialExpression),
    expressionWeight: elenaPerf.speaking ? 0.85 : 0.55,
    viseme: elenaPerf.viseme,
    visemeStrength: elenaPerf.speaking ? Math.max(0.25, elenaPerf.jawOpen * 1.15) : 0,
    gazeYawDeg: elenaPerf.gazeYawDeg,
    gazePitchDeg: elenaPerf.gazePitchDeg,
  };

  // Daniel enters walking from right (stageT=11.2..15.4s) carrying a coffee mug
  const danielWalkU = smoothstep((stageT - 11.2) / 4.2);
  const danielWalking = stageT >= 11.2 && stageT <= 15.4;
  const danielX = lerp(2.55, 0.86, danielWalkU);
  const danielZ = lerp(0.95, 0.28, danielWalkU);
  const danielYaw = danielWalking
    ? -1.25
    : stageT >= 31.5 && stageT <= 38.5
      ? -0.42
      : stageT >= 66 && stageT <= 72
        ? -0.78
        : -0.48;

  const walkCycle = danielWalking ? t * 6.4 : 0;
  const walkStride = danielWalking ? Math.sin(walkCycle) * 0.42 : 0;
  const walkKneeL = danielWalking ? Math.max(0, -Math.sin(walkCycle)) * 0.52 : 0.05;
  const walkKneeR = danielWalking ? Math.max(0, Math.sin(walkCycle)) * 0.52 : 0.05;
  const danielSurprise =
    stageT >= 32.0 && stageT <= 37.5
      ? smoothstep((stageT - 32.0) / 0.5) * (1 - smoothstep((stageT - 36.2) / 1.3))
      : 0;
  const danielBreath = Math.sin(danielPerf.breathPhase) * 0.013;
  const danielGest = danielPerf.gestureEnergy;

  const danielFrame: PhysicalActorFrame = {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: [
      0,
      danielProps.hipY +
        (danielWalking ? Math.abs(Math.sin(walkCycle)) * 0.035 : danielBreath * 0.35),
      0,
    ],
    jointOverrides: {
      spine: [-danielSurprise * 0.14 + 0.02, danielPerf.headTilt * 0.25, 0],
      chest: [danielBreath * 0.85, 0, 0],
      neck: [danielPerf.headNod * 0.45, (danielPerf.gazeYawDeg * Math.PI) / 360, danielPerf.headTilt * 0.4],
      head: [
        danielPerf.headNod * 0.6 - danielSurprise * 0.12,
        (danielPerf.gazeYawDeg * Math.PI) / 260,
        danielPerf.headTilt * 0.65,
      ],
      shoulderL: [
        -0.2 - danielGest * 0.3 - danielSurprise * 0.42 + (danielWalking ? -walkStride * 0.5 : 0),
        0.06,
        0.18 + danielSurprise * 0.18,
      ],
      elbowL: [-0.32 - danielGest * 0.36 - danielSurprise * 0.48, 0, -0.04],
      wristL: [0, 0, 0],
      shoulderR: [-0.52 - danielSurprise * 0.16, -0.14, -0.18],
      elbowR: [-1.05 - danielGest * 0.12, 0.12, 0.06],
      wristR: [0.1, 0, 0],
      hipL: [walkStride, 0, 0.02],
      kneeL: [walkKneeL, 0, 0],
      ankleL: [-walkKneeL * 0.35, 0, 0],
      hipR: [-walkStride, 0, -0.02],
      kneeR: [walkKneeR, 0, 0],
      ankleR: [-walkKneeR * 0.35, 0, 0],
    },
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: (danielSurprise > 0.3 ? 'abierta' : danielPerf.speaking ? 'abierta' : 'relajada') as HumanHandPoseId,
    rightHandPose: 'agarrar' as HumanHandPoseId,
    expression: mapDialogueExprToHuman(danielPerf.facialExpression),
    expressionWeight: danielPerf.speaking || danielSurprise > 0.2 ? 0.88 : 0.55,
    viseme: danielPerf.viseme,
    visemeStrength: danielPerf.speaking ? Math.max(0.25, danielPerf.jawOpen * 1.15) : 0,
    gazeYawDeg: danielPerf.gazeYawDeg,
    gazePitchDeg: danielPerf.gazePitchDeg,
  };

  // ENTIDAD-01 Holographic Signal Core (activates at stageT=19.5s or while speaking)
  const entityActive = stageT >= 19.5 || entityPerf.speaking;
  const entityBaseEnergy = entityActive
    ? stageT >= 45.5 && stageT <= 59.5
      ? 0.92
      : stageT >= 59.5 && stageT <= 63.5
        ? 0.32
        : 0.62
    : 0.12;
  const entityEnergy = clamp01(
    entityBaseEnergy + (entityPerf.speaking ? entityPerf.jawOpen * 0.45 + 0.2 : 0)
  );
  const bars: number[] = [];
  for (let b = 0; b < 9; b++) {
    const wave =
      Math.sin(t * (entityPerf.speaking ? 15 : 4.2) + b * 0.72) * 0.5 + 0.5;
    const centerBias = 1 - Math.abs(b - 4) * 0.14;
    bars.push(clamp01((0.14 + wave * 0.86 * entityEnergy) * centerBias));
  }

  const entityColorHex =
    stageT >= 60.5 && stageT <= 72
      ? '#38bdf8'
      : stageT >= 45.5 && stageT <= 59.5
        ? '#f59e0b'
        : entityActive
          ? '#a855f7'
          : '#0ea5e9';

  const activeSfx = FRECUENCIA_404_SFX_CUES.find(
    (c) =>
      c.trackId !== 'ambiente' &&
      stageT >= c.startSec &&
      stageT <= c.startSec + (c.durationSec ?? 0.9)
  );

  const fadeIn = t < 1.2 ? 1 - t / 1.2 : 0;
  const fadeOut = t > totalDurationSec - 1.8 ? (t - (totalDurationSec - 1.8)) / 1.8 : 0;
  const fadeToBlackAlpha = clamp01(Math.max(fadeIn, fadeOut));

  return {
    timeSec: t,
    act,
    shot,
    camera: {
      position: camPos,
      target: camTarget,
      fov: shot.fov,
      isManual: project.cameraMode === 'libre_manual',
    },
    elena: {
      worldPos: [elenaX, 0, elenaZ],
      worldYaw: elenaYaw,
      frame: elenaFrame,
      speaking: elenaPerf.speaking,
      holdingMug: false,
    },
    daniel: {
      worldPos: [danielX, 0, danielZ],
      worldYaw: danielYaw,
      frame: danielFrame,
      speaking: danielPerf.speaking,
      holdingMug: t >= 11.2,
    },
    entityCore: {
      active: entityActive,
      speaking: entityPerf.speaking,
      energy: entityEnergy,
      colorHex: entityColorHex,
      bars,
      ringRotationRad: t * (entityPerf.speaking ? 2.4 : 0.75),
    },
    activeSubtitle: activeTurn
      ? {
          speaker: activeTurn.characterName,
          text: cleanVoiceDirectiveText(activeTurn.text),
          characterId: activeTurn.characterId,
        }
      : null,
    activeEngines: {
      voice: elenaPerf.speaking || danielPerf.speaking || entityPerf.speaking,
      musicPhase: act.musicPhaseLabel,
      sfxActive: activeSfx ? activeSfx.label : 'Ambiente observatorio + lluvia',
      dialogueActor: activeTurn ? activeTurn.characterName : null,
      subtitles: project.subtitlesEnabled && Boolean(activeTurn),
    },
    fadeToBlackAlpha,
  };
}

/** Strips Voice Engine 2.0 inline cues like [pausa] or [respiro] for clean cinematic subtitles. */
export function cleanVoiceDirectiveText(raw: string): string {
  return raw
    .replace(/\[(?:pausa|respiro)\]/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}

/**
 * Exports «Frecuencia 404» as a self-contained ANIMA 3D Studio Audio + Scene Bundle.
 */
export function exportFrecuencia404AnimaBundle(
  project: Frecuencia404Project,
  subtitleCues: AudioSubtitleCueRef[]
): Record<string, unknown> {
  const baseAudioBundle = exportAudioProductionBundleForAnima({
    projectTitle: project.title,
    projectSummary: project.subtitle,
    durationSec: project.durationSec,
    subtitleCues,
    dialogueTimeline: project.dialogueScript,
  });

  return {
    ...baseAudioBundle,
    scene: {
      setId: 'observatorio_nocturno_404',
      cast: [
        { actorId: 'elena-adult-f', name: 'Elena', voiceProfileId: 'voice-elena' },
        { actorId: 'daniel', name: 'Daniel', voiceProfileId: 'voice-daniel' },
        { actorId: 'entidad-01', name: 'ENTIDAD-01', voiceProfileId: 'voice-entidad-01' },
      ],
      acts: FRECUENCIA_404_ACTS,
      shots: FRECUENCIA_404_SHOTS,
      sfxCues: FRECUENCIA_404_SFX_CUES,
      musicConfig: project.musicConfig,
    },
  };
}
