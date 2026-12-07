/**
 * «EL ÚLTIMO GOLPE» — PRODUCCIÓN CINEMATOGRÁFICA 01/01
 * Pedro Unified Studio — Human Evolution 2.0 Action, Physics & Voice Engine
 *
 * Cortometraje animado de acción completo (102 segundos, 5 escenas) totalmente editable:
 * - Protagonistas Human Evolution 2.0: Mateo (Personaje A) y Bruno (Personaje B), intercambiables
 *   en 1 clic por Elena, Daniel o Pedro para comprobar reutilización universal.
 * - Guion íntegro con las 5 escenas y el desenlace humorístico de los tacos.
 * - Coreografía sincronizada (Cinematic Combat Engine 1.0), física rígida horneada
 *   (World Physics 1.0), VFX desactivables (Effects Engine 1.0), voces reales ES-MX
 *   (Voice Engine 1.0), 17 categorías SFX/Foley (Sound Engine 1.0), música de 7 fases
 *   (Music Engine 1.0) y mezcla estéreo WAV de 7 pistas (Audio Mixer 1.0).
 */

import {
  computeStylizedHumanProportions,
  createDanielProfile,
  createDefaultAccessories,
  createElenaProfile,
  createPedroProfile,
} from '../../humanStudio/humanPresets';
import {
  HUMAN_STUDIO_FORMAT,
  HUMAN_STUDIO_SCHEMA_VERSION,
  type HumanCharacterProfile,
  type HumanComputedProportions,
  type HumanExpressionId,
  type HumanVisemeId,
} from '../../humanStudio/humanTypes';
import {
  bakeWorldPhysicsTimeline,
  sampleBakedWorldPhysics,
  type BakedWorldPhysicsTimeline,
  type WorldPhysicsBodyDef,
  type WorldPhysicsBodyState,
  type WorldPhysicsImpulseEvent,
} from '../../physics/worldPhysics';
import {
  blendCombatFrames,
  evaluateCombatAction,
  evaluateSynchronizedCombatExchange,
  type CombatActionId,
  type CombatActorFrame,
} from '../combatEngine';
import {
  createDefaultEffectsConfig,
  evaluateEffectsAtTime,
  type EffectsEngineConfig,
  type EvaluatedVfxState,
  type SlowMotionWindow,
  type VfxTriggerEvent,
} from '../effectsEngine';
import {
  BUILT_IN_VOICE_PROFILES,
  sampleVoiceVisemeAt,
  synthesizeSpanishFormantVoice,
  VOICE_SAMPLE_RATE,
  type GeneratedVoiceAsset,
  type VoiceCharacterProfile,
  type VoiceEmotionId,
  type VoiceEngineProviderId,
  type VoiceVisemeCue,
} from '../../audio/voiceEngine';
import { synthesizeSoundEffect, type SoundEffectId } from '../../audio/soundEngine';
import {
  DEFAULT_EL_ULTIMO_GOLPE_MUSIC_PLAN,
  renderCinematicMusicTrack,
  renderMusicStudioComposition,
  type MusicSectionCue,
  type MusicStudioComposition,
} from '../../audio/musicEngine';
import {
  createDefaultAudioMixerConfig,
  renderAudioMasterMix,
  type AudioMixerConfig,
  type AudioTrackId,
  type MixerClipPlacement,
  type RenderedMasterMix,
} from '../../audio/audioMixer';
import { computeGroundedPelvisY } from '../../humanStudio/humanIK';
import {
  findActiveScheduledDialogue,
  mapExpandedTimeToBaseTimeline,
  scheduleDialogueConversation,
  type DialogueSchedulePlan,
  type ScheduledDialogueEntry,
} from '../../audio/dialogueScheduler';
import {
  validateProductionBeforeExport,
  type ProductionValidationReport,
} from '../productionValidator';

export const EL_ULTIMO_GOLPE_DURATION_SEC = 102;
export const EL_ULTIMO_GOLPE_FORMAT = 'pedro-cinematic-production' as const;
export const EL_ULTIMO_GOLPE_SCHEMA_VERSION = 1 as const;

export type CastCharacterId = 'mateo' | 'bruno' | 'elena-adult-f' | 'daniel' | 'pedro';

export type CinemaSceneId =
  | 'escena_01_confrontacion'
  | 'escena_02_enfrentamiento'
  | 'escena_03_almacen'
  | 'escena_04_ultimo_golpe'
  | 'escena_05_desenlace';

export type CinemaCameraModeId =
  | 'director_auto'
  | 'plano_general'
  | 'combate_amplio'
  | 'primer_plano_a'
  | 'primer_plano_b'
  | 'angulo_bajo'
  | 'orbital'
  | 'libre_manual';

export interface CinemaSceneSpec {
  id: CinemaSceneId;
  number: string;
  title: string;
  startSec: number;
  endSec: number;
  summary: string;
}

export const EL_ULTIMO_GOLPE_SCENES: readonly CinemaSceneSpec[] = [
  {
    id: 'escena_01_confrontacion',
    number: '01',
    title: 'La Confrontación',
    startSec: 0,
    endSec: 24,
    summary: 'Silencio industrial, diálogo tenso, Mateo deja su chamarra en la caja y ambos toman guardia.',
  },
  {
    id: 'escena_02_enfrentamiento',
    number: '02',
    title: 'El Primer Enfrentamiento',
    startSec: 24,
    endSec: 48,
    summary: 'Coreografía amplia y legible de golpes, bloqueos, esquivas y empujón con réplica seca.',
  },
  {
    id: 'escena_03_almacen',
    number: '03',
    title: 'El Almacén',
    startSec: 48,
    endSec: 70,
    summary: 'Física dinámica de cajas y silla metálica; Mateo tropieza, cae y se levanta adolorido.',
  },
  {
    id: 'escena_04_ultimo_golpe',
    number: '04',
    title: 'El Último Golpe',
    startSec: 70,
    endSec: 84,
    summary: 'Clímax con fatiga real, intercambio en cámara lenta, caída agotada y corte abrupto a silencio.',
  },
  {
    id: 'escena_05_desenlace',
    number: '05',
    title: 'El Desenlace',
    startSec: 84,
    endSec: 102,
    summary: 'Sentados contra las cajas: propuesta de tacos, incredulidad, risas, chamarra y salida al sol.',
  },
];

export interface DialogueCueItem {
  id: string;
  sceneId: CinemaSceneId;
  speakerRole: 'A' | 'B';
  speakerLabel: string;
  startSec: number;
  endSec: number;
  text: string;
  emotion: VoiceEmotionId;
  expression: HumanExpressionId;
  engine: VoiceEngineProviderId;
  profileId: string;
  speed: number;
  pitchShiftSemitones: number;
  volume: number;
  reactionEffect: 'none' | 'suspiro' | 'quejido' | 'risa_corta' | 'jadeo';
  /** Solo si es explícitamente true se permite solapamiento intencional con la línea anterior */
  allowOverlap?: boolean;
  /** Optional imported PCM audio from user recording */
  importedPcm?: Float32Array | null;
  importedSampleRate?: number;
}

export interface SoundCueEvent {
  id: string;
  timeSec: number;
  effectId: SoundEffectId;
  trackId: AudioTrackId;
  gain: number;
  pitch?: number;
  pan?: number;
  durationSec?: number;
  variantSeed?: number;
}

export interface DirectorCameraShot {
  id: string;
  startSec: number;
  endSec: number;
  label: string;
  shotType: 'wide' | 'medium' | 'closeup_a' | 'closeup_b' | 'ots' | 'low_angle' | 'orbital' | 'slowmo';
  posStart: [number, number, number];
  posEnd: [number, number, number];
  targetStart: [number, number, number];
  targetEnd: [number, number, number];
  fov: number;
}

export type ProductionRevisionId = 'original_v1' | 'revision_01';

export interface ElUltimoGolpeProject {
  format: typeof EL_ULTIMO_GOLPE_FORMAT;
  schemaVersion: typeof EL_ULTIMO_GOLPE_SCHEMA_VERSION;
  id: string;
  title: string;
  subtitle: string;
  /** Historical preservation: switch freely between Producción 01 Original and Revisión 01 */
  productionRevision?: ProductionRevisionId;
  durationSec: number;
  castA: CastCharacterId;
  castB: CastCharacterId;
  combatIntensity: number; // 0.6..1.4
  combatExaggeration: number; // 0.6..1.4
  physicsGravityY: number; // default -9.81
  physicsEnabled: boolean;
  subtitlesEnabled: boolean;
  letterboxEnabled: boolean;
  cameraMode: CinemaCameraModeId;
  qualityProfile: 'mobile_iphone11' | 'balanced' | 'cinematic_high';
  effectsConfig: EffectsEngineConfig;
  mixerConfig: AudioMixerConfig;
  musicPlan: MusicSectionCue[];
  /** Optional custom score sent from Music Studio 1.1 */
  customMusicComposition?: MusicStudioComposition | null;
  dialogues: DialogueCueItem[];
  voiceProfiles: VoiceCharacterProfile[];
  updatedAt: string;
}

/**
 * PROTAGONIST A — MATEO (Human Evolution 2.0)
 * Adult male, 1.81m, calm, observant, dry humor. Dark slate field jacket over warm off-white tee,
 * charcoal cargo pants, brown boots, light stubble, zero black outlines.
 */
export function createMateoProfile(jacketRemoved = false): HumanCharacterProfile {
  const now = '2026-12-03T00:00:00.000Z';
  const jacketOutfit = {
    id: 'mateo-almacen-chamarra',
    name: 'Almacén (Con chamarra)',
    theme: 'casual' as const,
    topStyle: 'chamarra' as const,
    topColor: '#2e3e4f',
    innerShirtColor: '#e7e1d6',
    topRoughness: 0.78,
    topFit: 1.03,
    bottomStyle: 'pantalon_cargo' as const,
    bottomColor: '#3a3f47',
    bottomCuffed: false,
    bottomRoughness: 0.84,
    footwearStyle: 'botas' as const,
    footwearColor: '#5c4132',
    soleColor: '#281e19',
    accessories: createDefaultAccessories({
      belt: true,
      beltColor: '#3d2d23',
      beltBuckleColor: '#9aa4b2',
      watch: true,
      watchColor: '#2c3540',
    }),
  };
  const undershirtOutfit = {
    ...jacketOutfit,
    id: 'mateo-almacen-playera',
    name: 'Almacén (Sin chamarra)',
    topStyle: 'camiseta' as const,
    topColor: '#dcd5c7',
    topFit: 0.98,
  };

  return {
    format: HUMAN_STUDIO_FORMAT,
    schemaVersion: HUMAN_STUDIO_SCHEMA_VERSION,
    isBuiltInProtagonist: false,
    createdAt: now,
    updatedAt: now,
    identity: {
      id: 'mateo',
      name: 'Mateo',
      shortName: 'Mateo',
      narrativeAge: 31,
      visualAge: 'adultez',
      heightMeters: 1.81,
      description: 'Protagonista A de «El último golpe». Sereno, práctico y con humor seco.',
      profession: 'Ex técnico de logística / luchador táctico',
      voiceProfile: 'voice-mateo',
      accentColor: '#3b82f6',
      group: 'El último golpe',
      castRole: 'Protagonista A',
      relations: [
        { targetId: 'bruno', relation: 'companeros', familiarity: 0.85, preferredDistanceMeters: 1.1, greetingStyle: 'cercano' },
      ],
      productionNotes: 'Se quita la chamarra en la Escena 01 y la recoge en la Escena 05.',
    },
    body: {
      baseMesh: 'hombre_adulto',
      complexion: 'atletica',
      heightMeters: 1.81,
      headScale: 1.02,
      neckLength: 1.02,
      neckWidth: 1.02,
      shoulderWidth: 1.08,
      chestWidth: 1.05,
      backWidth: 1.06,
      torsoLength: 1.02,
      waistWidth: 0.96,
      hipWidth: 0.96,
      armLength: 1.01,
      armThickness: 1.04,
      forearmThickness: 1.02,
      handSize: 1.04,
      legLength: 1.02,
      thighThickness: 1.04,
      calfThickness: 1.0,
      footSize: 1.04,
      basePosture: 0.2,
    },
    face: {
      faceShape: 'cuadrado',
      headHeight: 1.03,
      headWidth: 1.0,
      headDepth: 1.0,
      foreheadHeight: 1.0,
      cheekVolume: 0.94,
      cheekboneHeight: 1.04,
      jawWidth: 1.06,
      jawLength: 1.02,
      jawRoundness: 0.42,
      chinLength: 1.04,
      chinWidth: 0.98,
      chinProjection: 1.04,
      noseLength: 1.02,
      noseWidth: 0.96,
      noseBridge: 1.04,
      noseTip: 1.0,
      noseHeight: 1.0,
      noseTilt: -0.02,
      mouthWidth: 1.02,
      lipThickness: 0.9,
      mouthHeight: 1.0,
      mouthCorners: 0.05,
      neutralOpenness: 0,
      earSize: 1.0,
      earHeight: 1.0,
      earProtrusion: 0.98,
    },
    eyes: {
      eyeSize: 1.04,
      eyeSpacing: 1.0,
      eyeHeight: 1.0,
      eyeTilt: -0.02,
      irisColor: '#4a3122',
      pupilDiameter: 0.5,
      eyelidOpenness: 0.95,
      upperLashLength: 0.28,
      lowerLashLength: 0.08,
      lashThickness: 0.42,
      browShape: 'recta',
      browThickness: 1.24,
      browColor: '#2a1f1b',
    },
    skin: {
      skinColor: '#d79b72',
      undertone: 'calido',
      freckles: 0,
      moles: 0.08,
      blush: 0.06,
      darkCircles: 0.14,
      wrinkles: 0.12,
      dirt: 0.06,
      sweat: 0.12,
      stubble: 0.35,
    },
    hair: {
      style: 'corto_volumen',
      color: '#2d231e',
      highlightColor: '#483931',
      tieColor: '#1f2937',
      length: 0.98,
      topVolume: 1.06,
      sideVolume: 0.94,
      backLength: 0.94,
      strandSeparation: 0.68,
      curvature: 0.45,
      wave: 0.22,
      curl: 0.08,
      orientation: 0.25,
      gloss: 0.24,
      roughness: 0.56,
      secondaryMotion: {
        enabled: true,
        stiffness: 0.82,
        damping: 0.76,
        gravity: 0.7,
        motionInfluence: 0.42,
        windInfluence: 0.45,
      },
    },
    facialHair: {
      style: 'barba_incipiente',
      color: '#2b211c',
      length: 0.85,
      density: 0.52,
    },
    hands: { leftPose: 'relajada', rightPose: 'relajada' },
    activeOutfitId: jacketRemoved ? undershirtOutfit.id : jacketOutfit.id,
    outfits: [jacketOutfit, undershirtOutfit],
    personality: {
      enabled: true,
      traits: ['tranquilo', 'serio', 'valiente', 'analitico'],
      postureBias: 0.16,
      walkSpeedBias: 0.98,
      gestureFrequency: 0.85,
      emotionalIntensity: 0.9,
      eyeContactBias: 0.88,
      handExpressiveness: 0.9,
      headTiltBias: 0.05,
      breathingRate: 0.96,
    },
    performance: {
      expressions: { concentracion: 0.45 },
      microexpressionsEnabled: true,
      microexpressionFrequency: 0.9,
      microexpressionIntensity: 0.85,
      viseme: 'silencio',
      visemeStrength: 0,
      lipSyncSource: 'phoneme_cues',
      gazeTarget: 'otro_personaje',
      gazeBehavior: 'contacto_visual',
      gazeYawDeg: 0,
      gazePitchDeg: 0,
      locomotion: 'reposo',
      locomotionSpeed: 1,
      strideScale: 1,
      armSwing: 1,
      bodyLean: 0,
      fatigue: 0,
      posePreset: 'neutral',
      jointOffsets: {},
      layerWeights: {
        locomotion: 1,
        torso: 1,
        arms: 1,
        hands: 1,
        head: 1,
        gaze: 1,
        expression: 1,
        viseme: 1,
        breathing: 1,
        hair: 1,
      },
    },
    customClips: [],
    outlineDefault: false,
  };
}

/**
 * PROTAGONIST B — BRUNO (Human Evolution 2.0)
 * Adult male, 1.77m, agile, energetic, provocative grin. Rust-terracotta open shirt/jacket over charcoal tee,
 * dark indigo jeans, sturdy tactical sneakers, tousled chestnut-dark hair, goatee, zero black outlines.
 */
export function createBrunoProfile(): HumanCharacterProfile {
  const now = '2026-12-03T00:00:00.000Z';
  const streetOutfit = {
    id: 'bruno-almacen-urbano',
    name: 'Almacén (Urbano)',
    theme: 'casual' as const,
    topStyle: 'camisa_abierta_playera' as const,
    topColor: '#944332',
    innerShirtColor: '#272c34',
    topRoughness: 0.8,
    topFit: 0.98,
    bottomStyle: 'jeans' as const,
    bottomColor: '#2b364d',
    bottomCuffed: true,
    bottomRoughness: 0.82,
    footwearStyle: 'tenis' as const,
    footwearColor: '#363b42',
    soleColor: '#d8d4cb',
    accessories: createDefaultAccessories({
      belt: true,
      beltColor: '#2f2724',
      beltBuckleColor: '#9ca3af',
      bracelet: true,
      braceletColor: '#6b4c35',
    }),
  };

  return {
    format: HUMAN_STUDIO_FORMAT,
    schemaVersion: HUMAN_STUDIO_SCHEMA_VERSION,
    isBuiltInProtagonist: false,
    createdAt: now,
    updatedAt: now,
    identity: {
      id: 'bruno',
      name: 'Bruno',
      shortName: 'Bruno',
      narrativeAge: 28,
      visualAge: 'juventud',
      heightMeters: 1.77,
      description: 'Protagonista B de «El último golpe». Impulsivo, ágil, provocador y amante de los tacos.',
      profession: 'Repartidor urbano / acróbata callejero',
      voiceProfile: 'voice-bruno',
      accentColor: '#d97706',
      group: 'El último golpe',
      castRole: 'Protagonista B',
      relations: [
        { targetId: 'mateo', relation: 'companeros', familiarity: 0.85, preferredDistanceMeters: 1.0, greetingStyle: 'cercano' },
      ],
      productionNotes: 'Silueta contrastada con Mateo (terracota/oscuro vs azul pizarra/arena).',
    },
    body: {
      baseMesh: 'hombre_joven',
      complexion: 'promedio',
      heightMeters: 1.77,
      headScale: 1.04,
      neckLength: 1.0,
      neckWidth: 0.96,
      shoulderWidth: 1.01,
      chestWidth: 0.99,
      backWidth: 1.0,
      torsoLength: 0.99,
      waistWidth: 0.92,
      hipWidth: 0.94,
      armLength: 1.0,
      armThickness: 0.98,
      forearmThickness: 0.96,
      handSize: 1.01,
      legLength: 1.02,
      thighThickness: 0.98,
      calfThickness: 0.96,
      footSize: 1.02,
      basePosture: 0.12,
    },
    face: {
      faceShape: 'ovalado',
      headHeight: 1.01,
      headWidth: 0.99,
      headDepth: 1.0,
      foreheadHeight: 1.0,
      cheekVolume: 0.96,
      cheekboneHeight: 1.02,
      jawWidth: 0.95,
      jawLength: 1.0,
      jawRoundness: 0.52,
      chinLength: 1.0,
      chinWidth: 0.92,
      chinProjection: 1.03,
      noseLength: 0.98,
      noseWidth: 0.94,
      noseBridge: 1.0,
      noseTip: 1.04,
      noseHeight: 1.0,
      noseTilt: 0.06,
      mouthWidth: 1.06,
      lipThickness: 0.92,
      mouthHeight: 1.0,
      mouthCorners: 0.28,
      neutralOpenness: 0,
      earSize: 1.01,
      earHeight: 1.0,
      earProtrusion: 1.0,
    },
    eyes: {
      eyeSize: 1.08,
      eyeSpacing: 1.0,
      eyeHeight: 1.0,
      eyeTilt: 0.04,
      irisColor: '#573a21',
      pupilDiameter: 0.52,
      eyelidOpenness: 1.02,
      upperLashLength: 0.3,
      lowerLashLength: 0.08,
      lashThickness: 0.44,
      browShape: 'arqueada',
      browThickness: 1.18,
      browColor: '#3a271c',
    },
    skin: {
      skinColor: '#c98a5f',
      undertone: 'oliva',
      freckles: 0,
      moles: 0.04,
      blush: 0.1,
      darkCircles: 0.06,
      wrinkles: 0.05,
      dirt: 0.04,
      sweat: 0.14,
      stubble: 0.18,
    },
    hair: {
      style: 'daniel_tousled',
      color: '#3f2b20',
      highlightColor: '#664632',
      tieColor: '#1f2937',
      length: 1.06,
      topVolume: 1.18,
      sideVolume: 1.04,
      backLength: 1.05,
      strandSeparation: 0.78,
      curvature: 0.58,
      wave: 0.34,
      curl: 0.14,
      orientation: -0.22,
      gloss: 0.28,
      roughness: 0.52,
      secondaryMotion: {
        enabled: true,
        stiffness: 0.74,
        damping: 0.7,
        gravity: 0.75,
        motionInfluence: 0.55,
        windInfluence: 0.52,
      },
    },
    facialHair: {
      style: 'perilla',
      color: '#3a271c',
      length: 0.9,
      density: 0.62,
    },
    hands: { leftPose: 'relajada', rightPose: 'relajada' },
    activeOutfitId: streetOutfit.id,
    outfits: [streetOutfit],
    personality: {
      enabled: true,
      traits: ['energetico', 'impulsivo', 'confiado', 'expresivo'],
      postureBias: 0.18,
      walkSpeedBias: 1.12,
      gestureFrequency: 1.25,
      emotionalIntensity: 1.2,
      eyeContactBias: 0.85,
      handExpressiveness: 1.2,
      headTiltBias: -0.1,
      breathingRate: 1.08,
    },
    performance: {
      expressions: { sonrisa: 0.35 },
      microexpressionsEnabled: true,
      microexpressionFrequency: 1.15,
      microexpressionIntensity: 0.95,
      viseme: 'silencio',
      visemeStrength: 0,
      lipSyncSource: 'phoneme_cues',
      gazeTarget: 'otro_personaje',
      gazeBehavior: 'contacto_visual',
      gazeYawDeg: 0,
      gazePitchDeg: 0,
      locomotion: 'reposo',
      locomotionSpeed: 1,
      strideScale: 1,
      armSwing: 1,
      bodyLean: 0,
      fatigue: 0,
      posePreset: 'neutral',
      jointOffsets: {},
      layerWeights: {
        locomotion: 1,
        torso: 1,
        arms: 1,
        hands: 1,
        head: 1,
        gaze: 1,
        expression: 1,
        viseme: 1,
        breathing: 1,
        hair: 1,
      },
    },
    customClips: [],
    outlineDefault: false,
  };
}

export function resolveCastCharacterProfile(
  castId: CastCharacterId,
  options?: { jacketRemoved?: boolean }
): HumanCharacterProfile {
  switch (castId) {
    case 'mateo':
      return createMateoProfile(Boolean(options?.jacketRemoved));
    case 'bruno':
      return createBrunoProfile();
    case 'elena-adult-f':
      return createElenaProfile();
    case 'daniel':
      return createDanielProfile();
    case 'pedro':
      return createPedroProfile();
    default:
      return createMateoProfile(Boolean(options?.jacketRemoved));
  }
}

export const EL_ULTIMO_GOLPE_CAST_OPTIONS: readonly {
  id: CastCharacterId;
  label: string;
  roleHint: string;
}[] = [
  { id: 'mateo', label: 'Mateo (Original A)', roleHint: 'Calmado / humor seco' },
  { id: 'bruno', label: 'Bruno (Original B)', roleHint: 'Ágil / provocador' },
  { id: 'elena-adult-f', label: 'Elena (Human Studio)', roleHint: 'Reutilización universal' },
  { id: 'daniel', label: 'Daniel (Human Studio)', roleHint: 'Reutilización universal' },
  { id: 'pedro', label: 'Pedro (Human Studio)', roleHint: 'Reutilización universal' },
];

/**
 * Dynamic warehouse rigid bodies simulated by World Physics 1.0.
 */
export function createWarehousePhysicsBodies(): WorldPhysicsBodyDef[] {
  return [
    // Stacked crate tower on the right side (knocked down in Scene 03!)
    {
      id: 'crate-stack-bottom',
      label: 'Caja madera base',
      propType: 'crate_wood',
      shape: 'box',
      halfExtents: [0.36, 0.34, 0.36],
      mass: 12.0,
      materialId: 'wood_crate',
      initialPosition: [2.35, 0.34, -0.45],
      initialRotation: [0, 0.14, 0],
    },
    {
      id: 'crate-stack-mid',
      label: 'Caja madera media',
      propType: 'crate_wood',
      shape: 'box',
      halfExtents: [0.32, 0.3, 0.32],
      mass: 8.5,
      materialId: 'wood_crate',
      initialPosition: [2.38, 0.98, -0.42],
      initialRotation: [0, -0.22, 0],
    },
    {
      id: 'crate-stack-top',
      label: 'Caja madera superior',
      propType: 'crate_small',
      shape: 'box',
      halfExtents: [0.24, 0.22, 0.24],
      mass: 4.8,
      materialId: 'wood_crate',
      initialPosition: [2.34, 1.5, -0.46],
      initialRotation: [0, 0.32, 0],
    },
    // Foreground stray crate Mateo trips over in Scene 03!
    {
      id: 'crate-trip',
      label: 'Caja deslizable (tropiezo)',
      propType: 'crate_small',
      shape: 'box',
      halfExtents: [0.25, 0.22, 0.25],
      mass: 5.5,
      materialId: 'wood_crate',
      initialPosition: [1.55, 0.22, 0.72],
      initialRotation: [0, 0.45, 0],
    },
    // Folding metal chair near workshop table (rattled & toppled in Scene 03)
    {
      id: 'chair-metal-1',
      label: 'Silla plegable metálica',
      propType: 'chair_folding',
      shape: 'box',
      halfExtents: [0.24, 0.43, 0.24],
      mass: 4.4,
      materialId: 'metal_light',
      initialPosition: [2.95, 0.43, 1.05],
      initialRotation: [0, -0.68, 0],
    },
    // Heavy workshop table (nudged slightly on impact)
    {
      id: 'table-workshop-1',
      label: 'Mesa metálica de taller',
      propType: 'table_workshop',
      shape: 'box',
      halfExtents: [0.78, 0.42, 0.42],
      mass: 38.0,
      materialId: 'metal_light',
      initialPosition: [4.15, 0.42, 0.55],
      initialRotation: [0, -0.15, 0],
    },
    // Toolbox sitting on the workshop table (clatters off in Scene 03!)
    {
      id: 'toolbox-1',
      label: 'Caja de herramientas',
      propType: 'toolbox',
      shape: 'box',
      halfExtents: [0.22, 0.13, 0.14],
      mass: 3.4,
      materialId: 'metal_light',
      initialPosition: [3.72, 0.97, 0.42],
      initialRotation: [0, 0.28, 0],
    },
    // Industrial drums framing warehouse corners
    {
      id: 'drum-metal-1',
      label: 'Tambor industrial azul',
      propType: 'drum_metal',
      shape: 'cylinder',
      halfExtents: [0.29, 0.45, 0.29],
      mass: 19.0,
      materialId: 'metal_drum',
      initialPosition: [-3.95, 0.45, -2.65],
      initialRotation: [0, 0.4, 0],
    },
    {
      id: 'drum-metal-2',
      label: 'Tambor industrial óxido',
      propType: 'drum_metal',
      shape: 'cylinder',
      halfExtents: [0.29, 0.45, 0.29],
      mass: 18.0,
      materialId: 'metal_drum',
      initialPosition: [4.65, 0.45, -2.55],
      initialRotation: [0, -0.3, 0],
    },
  ];
}

export function createWarehousePhysicsImpulses(): WorldPhysicsImpulseEvent[] {
  return [
    // Scene 03 (50.2s): Combat pushes into crate stack — top & mid crates tumble forward!
    {
      id: 'imp-crate-top-1',
      timeSec: 50.2,
      bodyId: 'crate-stack-top',
      impulse: [-15.5, 9.2, 11.4],
      contactOffset: [0.14, 0.16, -0.12],
      label: 'Derribo caja superior',
    },
    {
      id: 'imp-crate-mid-1',
      timeSec: 50.28,
      bodyId: 'crate-stack-mid',
      impulse: [-19.0, 5.4, 14.5],
      contactOffset: [0.18, 0.18, -0.15],
      label: 'Derribo caja media',
    },
    {
      id: 'imp-crate-bot-1',
      timeSec: 50.34,
      bodyId: 'crate-stack-bottom',
      impulse: [-14.0, 1.2, 8.0],
      contactOffset: [0.1, 0.12, 0],
      label: 'Desplazamiento caja base',
    },
    // Scene 03 (52.7s): Chair & workshop table rattled during wide warehouse clash
    {
      id: 'imp-chair-knock',
      timeSec: 52.7,
      bodyId: 'chair-metal-1',
      impulse: [12.5, 5.8, 10.2],
      contactOffset: [-0.12, 0.25, -0.08],
      label: 'Golpe a silla metálica',
    },
    {
      id: 'imp-toolbox-fall',
      timeSec: 52.95,
      bodyId: 'toolbox-1',
      impulse: [-9.2, 4.5, 5.6],
      contactOffset: [0.1, 0.08, 0],
      label: 'Caída caja de herramientas',
    },
    // Scene 03 (54.6s): Stray crate slides into Mateo's foot path before trip/fall
    {
      id: 'imp-crate-trip',
      timeSec: 54.6,
      bodyId: 'crate-trip',
      impulse: [-13.5, 1.8, -4.4],
      contactOffset: [0.12, 0.05, 0.08],
      label: 'Caja desliza bajo pie de Mateo',
    },
    // Scene 04 (78.95s): Subtle shockwave nudge on nearby fallen crate during climax
    {
      id: 'imp-climax-nudge',
      timeSec: 78.95,
      bodyId: 'crate-stack-top',
      impulse: [-4.2, 1.6, 2.8],
      contactOffset: [0.06, 0.06, 0],
      label: 'Vibración final en almacén',
    },
  ];
}

export function createDefaultDialogues(): DialogueCueItem[] {
  return [
    // ESCENA 01 — LA CONFRONTACIÓN (0–24s)
    {
      id: 'dlg-01',
      sceneId: 'escena_01_confrontacion',
      speakerRole: 'A',
      speakerLabel: 'Mateo',
      startSec: 4.8,
      endSec: 7.4,
      text: 'Todavía estás a tiempo de irte.',
      emotion: 'calma',
      expression: 'concentracion',
      engine: 'formant_es_mx',
      profileId: 'voice-mateo',
      speed: 0.94,
      pitchShiftSemitones: 0,
      volume: 1.0,
      reactionEffect: 'none',
    },
    {
      id: 'dlg-02',
      sceneId: 'escena_01_confrontacion',
      speakerRole: 'B',
      speakerLabel: 'Bruno',
      startSec: 7.8,
      endSec: 11.0,
      text: '¿Después de todo lo que pasó? Ni madres.',
      emotion: 'provocador',
      expression: 'desprecio',
      engine: 'formant_es_mx',
      profileId: 'voice-bruno',
      speed: 1.04,
      pitchShiftSemitones: 0,
      volume: 1.05,
      reactionEffect: 'none',
    },
    {
      id: 'dlg-03',
      sceneId: 'escena_01_confrontacion',
      speakerRole: 'A',
      speakerLabel: 'Mateo',
      startSec: 14.8,
      endSec: 17.8,
      text: 'Bueno… luego no digas que no te avisé.',
      emotion: 'calma',
      expression: 'determinacion',
      engine: 'formant_es_mx',
      profileId: 'voice-mateo',
      speed: 0.93,
      pitchShiftSemitones: 0,
      volume: 1.0,
      reactionEffect: 'suspiro',
    },
    {
      id: 'dlg-04',
      sceneId: 'escena_01_confrontacion',
      speakerRole: 'B',
      speakerLabel: 'Bruno',
      startSec: 18.2,
      endSec: 20.4,
      text: 'Hablas demasiado.',
      emotion: 'provocador',
      expression: 'sonrisa',
      engine: 'formant_es_mx',
      profileId: 'voice-bruno',
      speed: 1.08,
      pitchShiftSemitones: 0.5,
      volume: 1.05,
      reactionEffect: 'none',
    },
    // ESCENA 02 — EL PRIMER ENFRENTAMIENTO (24–48s)
    {
      id: 'dlg-05',
      sceneId: 'escena_02_enfrentamiento',
      speakerRole: 'B',
      speakerLabel: 'Bruno',
      startSec: 34.6,
      endSec: 36.8,
      text: '¿Eso es todo?',
      emotion: 'provocador',
      expression: 'sonrisa',
      engine: 'formant_es_mx',
      profileId: 'voice-bruno',
      speed: 1.06,
      pitchShiftSemitones: 0.5,
      volume: 1.08,
      reactionEffect: 'none',
    },
    {
      id: 'dlg-06',
      sceneId: 'escena_02_enfrentamiento',
      speakerRole: 'A',
      speakerLabel: 'Mateo',
      startSec: 37.2,
      endSec: 39.8,
      text: 'Apenas estoy calentando.',
      emotion: 'serio',
      expression: 'determinacion',
      engine: 'formant_es_mx',
      profileId: 'voice-mateo',
      speed: 0.96,
      pitchShiftSemitones: -0.5,
      volume: 1.04,
      reactionEffect: 'jadeo',
    },
    // ESCENA 03 — EL ALMACÉN (48–70s)
    {
      id: 'dlg-07',
      sceneId: 'escena_03_almacen',
      speakerRole: 'A',
      speakerLabel: 'Mateo',
      startSec: 57.2,
      endSec: 58.7,
      text: '¡Carajo!',
      emotion: 'esfuerzo',
      expression: 'dolor_estilizado',
      engine: 'formant_es_mx',
      profileId: 'voice-mateo',
      speed: 1.05,
      pitchShiftSemitones: 1.0,
      volume: 1.15,
      reactionEffect: 'quejido',
    },
    {
      id: 'dlg-08',
      sceneId: 'escena_03_almacen',
      speakerRole: 'B',
      speakerLabel: 'Bruno',
      startSec: 59.2,
      endSec: 61.3,
      text: '¿Ya te cansaste?',
      emotion: 'provocador',
      expression: 'sonrisa',
      engine: 'formant_es_mx',
      profileId: 'voice-bruno',
      speed: 1.02,
      pitchShiftSemitones: 0,
      volume: 1.05,
      reactionEffect: 'jadeo',
    },
    {
      id: 'dlg-09',
      sceneId: 'escena_03_almacen',
      speakerRole: 'A',
      speakerLabel: 'Mateo',
      startSec: 62.2,
      endSec: 66.4,
      text: 'No… pero me está empezando a doler todo.',
      emotion: 'cansado',
      expression: 'cansancio',
      engine: 'formant_es_mx',
      profileId: 'voice-mateo',
      speed: 0.9,
      pitchShiftSemitones: -0.5,
      volume: 1.04,
      reactionEffect: 'jadeo',
    },
    // ESCENA 05 — EL DESENLACE (84–102s)
    {
      id: 'dlg-10',
      sceneId: 'escena_05_desenlace',
      speakerRole: 'B',
      speakerLabel: 'Bruno',
      startSec: 85.2,
      endSec: 86.5,
      text: 'Oye…',
      emotion: 'cansado',
      expression: 'agotamiento',
      engine: 'formant_es_mx',
      profileId: 'voice-bruno',
      speed: 0.88,
      pitchShiftSemitones: -0.5,
      volume: 0.98,
      reactionEffect: 'jadeo',
    },
    {
      id: 'dlg-11',
      sceneId: 'escena_05_desenlace',
      speakerRole: 'A',
      speakerLabel: 'Mateo',
      startSec: 86.7,
      endSec: 87.8,
      text: '¿Qué?',
      emotion: 'cansado',
      expression: 'cansancio',
      engine: 'formant_es_mx',
      profileId: 'voice-mateo',
      speed: 0.9,
      pitchShiftSemitones: -0.5,
      volume: 0.98,
      reactionEffect: 'none',
    },
    {
      id: 'dlg-12',
      sceneId: 'escena_05_desenlace',
      speakerRole: 'B',
      speakerLabel: 'Bruno',
      startSec: 88.1,
      endSec: 90.3,
      text: '¿Y si mejor vamos por unos tacos?',
      emotion: 'humor',
      expression: 'curiosidad',
      engine: 'formant_es_mx',
      profileId: 'voice-bruno',
      speed: 0.96,
      pitchShiftSemitones: 0.5,
      volume: 1.04,
      reactionEffect: 'none',
    },
    {
      id: 'dlg-13',
      sceneId: 'escena_05_desenlace',
      speakerRole: 'A',
      speakerLabel: 'Mateo',
      startSec: 90.6,
      endSec: 94.3,
      text: '¿Me estás diciendo que hicimos todo este desmadre para terminar comiendo tacos?',
      emotion: 'incredulo',
      expression: 'incredulidad',
      engine: 'formant_es_mx',
      profileId: 'voice-mateo',
      speed: 0.98,
      pitchShiftSemitones: 0.2,
      volume: 1.08,
      reactionEffect: 'none',
    },
    {
      id: 'dlg-14',
      sceneId: 'escena_05_desenlace',
      speakerRole: 'B',
      speakerLabel: 'Bruno',
      startSec: 94.5,
      endSec: 95.8,
      text: 'Pues… sí.',
      emotion: 'alivio',
      expression: 'sonrisa',
      engine: 'formant_es_mx',
      profileId: 'voice-bruno',
      speed: 0.92,
      pitchShiftSemitones: 0.5,
      volume: 1.04,
      reactionEffect: 'risa_corta',
    },
    {
      id: 'dlg-15',
      sceneId: 'escena_05_desenlace',
      speakerRole: 'A',
      speakerLabel: 'Mateo',
      startSec: 96.2,
      endSec: 98.1,
      text: 'Tú invitas, cabrón.',
      emotion: 'risa',
      expression: 'risa',
      engine: 'formant_es_mx',
      profileId: 'voice-mateo',
      speed: 0.98,
      pitchShiftSemitones: 0.4,
      volume: 1.08,
      reactionEffect: 'risa_corta',
    },
  ];
}

export const EL_ULTIMO_GOLPE_SLOW_MO_WINDOWS: readonly SlowMotionWindow[] = [
  {
    id: 'slowmo-final-blow',
    startSec: 77.6,
    endSec: 80.3,
    timeScale: 0.36,
    label: 'Cámara lenta — El último golpe',
  },
];

export const EL_ULTIMO_GOLPE_VFX_EVENTS: readonly VfxTriggerEvent[] = [
  // Scene 02 stylized combat contacts & dust scuffs
  { id: 'vfx-1', timeSec: 25.45, durationSec: 0.42, type: 'impact_block', position: [0.05, 1.38, 0.0], intensity: 0.85, cameraShakeTrauma: 0.25 },
  { id: 'vfx-2', timeSec: 27.6, durationSec: 0.35, type: 'motion_slash', position: [-0.25, 1.32, 0.1], direction: [1, 0.1, 0], intensity: 0.9 },
  { id: 'vfx-3', timeSec: 29.85, durationSec: 0.44, type: 'impact_block', position: [0.15, 1.3, -0.05], intensity: 0.92, cameraShakeTrauma: 0.3 },
  { id: 'vfx-4', timeSec: 32.55, durationSec: 0.55, type: 'impact_hit', position: [-0.45, 1.24, 0.05], intensity: 1.1, cameraShakeTrauma: 0.52, exposurePulse: 0.14 },
  { id: 'vfx-5', timeSec: 33.1, durationSec: 0.75, type: 'dust_burst', position: [-1.15, 0.12, 0.05], intensity: 0.8 },
  { id: 'vfx-6', timeSec: 41.6, durationSec: 0.45, type: 'impact_hit', position: [0.35, 1.34, -0.15], intensity: 0.95, cameraShakeTrauma: 0.38 },
  { id: 'vfx-7', timeSec: 44.3, durationSec: 0.42, type: 'impact_block', position: [0.55, 1.28, -0.1], intensity: 0.9, cameraShakeTrauma: 0.32 },
  { id: 'vfx-8', timeSec: 46.5, durationSec: 0.52, type: 'impact_hit', position: [0.85, 1.18, -0.25], intensity: 1.05, cameraShakeTrauma: 0.45, exposurePulse: 0.12 },

  // Scene 03 warehouse crate crashes, chair knock & Mateo fall
  { id: 'vfx-9', timeSec: 50.22, durationSec: 1.15, type: 'crate_debris', position: [2.25, 0.95, -0.35], intensity: 1.22, cameraShakeTrauma: 0.58, exposurePulse: 0.14 },
  { id: 'vfx-10', timeSec: 50.7, durationSec: 1.35, type: 'dust_burst', position: [1.55, 0.25, 0.15], intensity: 1.25 },
  { id: 'vfx-11', timeSec: 52.75, durationSec: 0.95, type: 'dust_burst', position: [2.95, 0.35, 1.05], intensity: 0.95, cameraShakeTrauma: 0.36 },
  { id: 'vfx-12', timeSec: 55.62, durationSec: 1.25, type: 'body_fall_dust', position: [0.65, 0.15, 0.52], intensity: 1.18, cameraShakeTrauma: 0.55 },

  // Scene 04 climactic final blow & double collapse
  { id: 'vfx-13', timeSec: 72.6, durationSec: 0.5, type: 'impact_block', position: [0.05, 1.34, -0.8], intensity: 0.95, cameraShakeTrauma: 0.4 },
  { id: 'vfx-14', timeSec: 75.4, durationSec: 0.48, type: 'motion_slash', position: [-0.2, 1.32, -0.95], direction: [1, 0.15, -0.2], intensity: 1.05 },
  { id: 'vfx-15', timeSec: 78.85, durationSec: 0.95, type: 'impact_hit', position: [0.0, 1.34, -1.15], intensity: 1.45, cameraShakeTrauma: 0.85, exposurePulse: 0.28, colorHex: '#ffe39a' },
  { id: 'vfx-16', timeSec: 81.25, durationSec: 1.35, type: 'body_fall_dust', position: [-0.8, 0.14, -1.85], intensity: 1.0, cameraShakeTrauma: 0.42 },
  { id: 'vfx-17', timeSec: 81.55, durationSec: 1.35, type: 'body_fall_dust', position: [0.85, 0.14, -1.85], intensity: 1.0, cameraShakeTrauma: 0.42 },
];

export const EL_ULTIMO_GOLPE_SOUND_CUES: readonly SoundCueEvent[] = [
  // Continuous warehouse room tone & industrial wind gusts
  { id: 'sfx-amb-1', timeSec: 0, effectId: 'ambiente_almacen', trackId: 'ambiente', gain: 0.48, durationSec: 26 },
  { id: 'sfx-amb-2', timeSec: 25, effectId: 'ambiente_almacen', trackId: 'ambiente', gain: 0.42, durationSec: 28 },
  { id: 'sfx-amb-3', timeSec: 52, effectId: 'ambiente_almacen', trackId: 'ambiente', gain: 0.44, durationSec: 28 },
  { id: 'sfx-amb-4', timeSec: 79, effectId: 'ambiente_almacen', trackId: 'ambiente', gain: 0.56, durationSec: 23 },
  { id: 'sfx-wind-1', timeSec: 0.5, effectId: 'viento_industrial', trackId: 'ambiente', gain: 0.55, durationSec: 4.5, pan: -0.35 },
  { id: 'sfx-creak-1', timeSec: 2.1, effectId: 'viga_metal_crujido', trackId: 'ambiente', gain: 0.45, pan: 0.42, pitch: 0.92 },
  { id: 'sfx-wind-2', timeSec: 81.8, effectId: 'viento_industrial', trackId: 'ambiente', gain: 0.46, durationSec: 3.8, pan: -0.25 },

  // Scene 01 footsteps & jacket Foley
  { id: 'sfx-step-1', timeSec: 0.9, effectId: 'paso_concreto', trackId: 'foley', gain: 0.72, pan: -0.35, variantSeed: 1 },
  { id: 'sfx-step-2', timeSec: 1.55, effectId: 'paso_concreto', trackId: 'foley', gain: 0.75, pan: -0.3, variantSeed: 2 },
  { id: 'sfx-step-3', timeSec: 2.2, effectId: 'paso_concreto', trackId: 'foley', gain: 0.78, pan: -0.25, variantSeed: 3 },
  { id: 'sfx-step-4', timeSec: 2.85, effectId: 'paso_concreto', trackId: 'foley', gain: 0.76, pan: -0.2, variantSeed: 4 },
  { id: 'sfx-step-5', timeSec: 3.5, effectId: 'paso_concreto', trackId: 'foley', gain: 0.7, pan: -0.18, variantSeed: 5 },
  { id: 'sfx-sigh-1', timeSec: 11.4, effectId: 'suspiro_hondo', trackId: 'respiracion', gain: 0.85, pan: -0.22 },
  { id: 'sfx-cloth-1', timeSec: 12.1, effectId: 'ropa_chamarra', trackId: 'foley', gain: 0.88, pan: -0.28, durationSec: 0.9 },
  { id: 'sfx-cloth-2', timeSec: 13.25, effectId: 'ropa_chamarra', trackId: 'foley', gain: 0.76, pan: -0.35, durationSec: 0.65, pitch: 0.88 },
  { id: 'sfx-slide-1', timeSec: 21.3, effectId: 'deslizamiento_calzado', trackId: 'foley', gain: 0.72, pan: -0.2 },
  { id: 'sfx-slide-2', timeSec: 22.0, effectId: 'deslizamiento_calzado', trackId: 'foley', gain: 0.72, pan: 0.22, pitch: 1.08 },

  // Scene 02 choreographed combat SFX
  { id: 'sfx-wh-1', timeSec: 25.2, effectId: 'whoosh_golpe', trackId: 'efectos', gain: 0.8, pan: 0.1 },
  { id: 'sfx-blk-1', timeSec: 25.45, effectId: 'bloqueo_antebrazo', trackId: 'efectos', gain: 0.92, pan: 0.0 },
  { id: 'sfx-wh-2', timeSec: 27.35, effectId: 'whoosh_golpe', trackId: 'efectos', gain: 0.86, pan: -0.15, pitch: 0.92 },
  { id: 'sfx-slide-3', timeSec: 27.7, effectId: 'deslizamiento_calzado', trackId: 'foley', gain: 0.75, pan: 0.15 },
  { id: 'sfx-wh-3', timeSec: 29.6, effectId: 'whoosh_golpe', trackId: 'efectos', gain: 0.88, pan: 0.12, pitch: 1.05 },
  { id: 'sfx-blk-2', timeSec: 29.85, effectId: 'bloqueo_antebrazo', trackId: 'efectos', gain: 0.95, pan: 0.05, pitch: 0.96 },
  { id: 'sfx-grunt-1', timeSec: 32.3, effectId: 'reaccion_esfuerzo', trackId: 'respiracion', gain: 0.78, pan: 0.18, pitch: 1.12 },
  { id: 'sfx-hit-1', timeSec: 32.55, effectId: 'impacto_estilizado', trackId: 'efectos', gain: 1.0, pan: -0.15 },
  { id: 'sfx-slide-4', timeSec: 33.0, effectId: 'deslizamiento_calzado', trackId: 'foley', gain: 0.85, pan: -0.3 },
  { id: 'sfx-breath-1', timeSec: 36.8, effectId: 'respiracion_agitada', trackId: 'respiracion', gain: 0.72, pan: -0.2 },
  { id: 'sfx-wh-4', timeSec: 41.35, effectId: 'whoosh_golpe', trackId: 'efectos', gain: 0.88, pan: -0.1 },
  { id: 'sfx-hit-2', timeSec: 41.6, effectId: 'impacto_estilizado', trackId: 'efectos', gain: 0.95, pan: 0.15, pitch: 1.06 },
  { id: 'sfx-blk-3', timeSec: 44.3, effectId: 'bloqueo_antebrazo', trackId: 'efectos', gain: 0.94, pan: 0.18 },
  { id: 'sfx-hit-3', timeSec: 46.5, effectId: 'impacto_estilizado', trackId: 'efectos', gain: 1.02, pan: 0.25, pitch: 0.92 },

  // Scene 03 warehouse physics chaos & Mateo's fall
  { id: 'sfx-crate-1', timeSec: 50.25, effectId: 'caja_madera_caida', trackId: 'efectos', gain: 1.05, pan: 0.35, variantSeed: 11 },
  { id: 'sfx-crate-2', timeSec: 50.68, effectId: 'caja_madera_caida', trackId: 'efectos', gain: 0.92, pan: 0.22, pitch: 1.15, variantSeed: 12 },
  { id: 'sfx-drag-1', timeSec: 50.9, effectId: 'caja_arrastre', trackId: 'foley', gain: 0.82, pan: 0.28 },
  { id: 'sfx-chair-1', timeSec: 52.72, effectId: 'silla_metal_golpe', trackId: 'efectos', gain: 0.98, pan: 0.45 },
  { id: 'sfx-tool-1', timeSec: 53.35, effectId: 'silla_metal_golpe', trackId: 'efectos', gain: 0.86, pan: 0.5, pitch: 1.28 },
  { id: 'sfx-drag-2', timeSec: 54.65, effectId: 'caja_arrastre', trackId: 'foley', gain: 0.8, pan: 0.15 },
  { id: 'sfx-fall-1', timeSec: 55.6, effectId: 'caida_cuerpo_concreto', trackId: 'efectos', gain: 1.08, pan: 0.1 },
  { id: 'sfx-breath-2', timeSec: 61.5, effectId: 'respiracion_agitada', trackId: 'respiracion', gain: 0.88, pan: -0.1 },
  { id: 'sfx-cloth-3', timeSec: 63.0, effectId: 'ropa_chamarra', trackId: 'foley', gain: 0.65, pan: -0.05 },

  // Scene 04 climactic exhaustion, slow-mo hit & abrupt silence breathing
  { id: 'sfx-breath-3', timeSec: 70.6, effectId: 'respiracion_agitada', trackId: 'respiracion', gain: 0.86, pan: -0.15 },
  { id: 'sfx-blk-4', timeSec: 72.6, effectId: 'bloqueo_antebrazo', trackId: 'efectos', gain: 0.98, pan: 0.0 },
  { id: 'sfx-grunt-2', timeSec: 75.2, effectId: 'reaccion_esfuerzo', trackId: 'respiracion', gain: 0.88, pan: -0.12, pitch: 0.94 },
  { id: 'sfx-wh-slow', timeSec: 77.9, effectId: 'whoosh_golpe', trackId: 'efectos', gain: 0.95, durationSec: 0.95, pitch: 0.62 },
  { id: 'sfx-hit-final', timeSec: 78.85, effectId: 'impacto_estilizado', trackId: 'efectos', gain: 1.2, pitch: 0.74, durationSec: 0.58 },
  { id: 'sfx-fall-a', timeSec: 81.2, effectId: 'caida_cuerpo_concreto', trackId: 'efectos', gain: 0.96, pan: -0.25 },
  { id: 'sfx-fall-b', timeSec: 81.55, effectId: 'caida_cuerpo_concreto', trackId: 'efectos', gain: 0.94, pan: 0.25, pitch: 1.06 },
  // Heavy breathing filling the sudden dramatic silence!
  { id: 'sfx-pant-1', timeSec: 82.1, effectId: 'respiracion_agitada', trackId: 'respiracion', gain: 0.95, pan: -0.22, durationSec: 1.1 },
  { id: 'sfx-pant-2', timeSec: 82.8, effectId: 'respiracion_agitada', trackId: 'respiracion', gain: 0.9, pan: 0.22, pitch: 1.12, durationSec: 1.0 },
  { id: 'sfx-pant-3', timeSec: 83.7, effectId: 'respiracion_agitada', trackId: 'respiracion', gain: 0.85, pan: -0.2, durationSec: 1.05 },

  // Scene 05 jacket pick-up & walking out toward tacos
  { id: 'sfx-cloth-4', timeSec: 98.9, effectId: 'ropa_chamarra', trackId: 'foley', gain: 0.82, pan: -0.25 },
  { id: 'sfx-door-exit', timeSec: 99.6, effectId: 'puerta_almacen', trackId: 'foley', gain: 0.58, pan: 0.35 },
  { id: 'sfx-walk-out-1', timeSec: 99.9, effectId: 'paso_concreto', trackId: 'foley', gain: 0.62, pan: 0.1 },
  { id: 'sfx-walk-out-2', timeSec: 100.5, effectId: 'paso_concreto', trackId: 'foley', gain: 0.55, pan: 0.2 },
  { id: 'sfx-walk-out-3', timeSec: 101.1, effectId: 'paso_concreto', trackId: 'foley', gain: 0.45, pan: 0.28 },
];

/**
 * 19 crafted cinematic director camera shots covering all 5 scenes.
 */
export const DIRECTOR_CAMERA_SHOTS: readonly DirectorCameraShot[] = [
  // Scene 01 — Confrontation
  { id: 'cam-01', startSec: 0, endSec: 4.8, label: 'Plano general almacén', shotType: 'wide', posStart: [-0.8, 2.3, 6.2], posEnd: [-0.2, 1.9, 5.1], targetStart: [-0.4, 1.25, 0.2], targetEnd: [-0.2, 1.32, 0.1], fov: 44 },
  { id: 'cam-02', startSec: 4.8, endSec: 7.7, label: 'Primer plano Mateo', shotType: 'closeup_a', posStart: [-0.55, 1.62, 1.45], posEnd: [-0.62, 1.6, 1.35], targetStart: [-1.45, 1.54, 0.15], targetEnd: [-1.45, 1.54, 0.15], fov: 36 },
  { id: 'cam-03', startSec: 7.7, endSec: 11.2, label: 'Plano medio Bruno', shotType: 'closeup_b', posStart: [0.45, 1.58, 1.55], posEnd: [0.55, 1.58, 1.42], targetStart: [1.35, 1.5, 0.15], targetEnd: [1.35, 1.5, 0.15], fov: 36 },
  { id: 'cam-04', startSec: 11.2, endSec: 18.0, label: 'Mateo deja la chamarra', shotType: 'medium', posStart: [-1.15, 1.52, 2.85], posEnd: [-1.55, 1.46, 2.45], targetStart: [-2.15, 1.28, 0.45], targetEnd: [-2.15, 1.32, 0.4], fov: 40 },
  { id: 'cam-05', startSec: 18.0, endSec: 20.6, label: 'Sonrisa provocadora Bruno', shotType: 'closeup_b', posStart: [0.3, 1.56, 1.5], posEnd: [0.35, 1.56, 1.35], targetStart: [1.2, 1.48, 0.1], targetEnd: [1.2, 1.48, 0.1], fov: 35 },
  { id: 'cam-06', startSec: 20.6, endSec: 24.0, label: 'Toma contrapicada guardia', shotType: 'low_angle', posStart: [0.0, 0.95, 4.35], posEnd: [0.15, 1.05, 3.85], targetStart: [0.0, 1.28, 0.0], targetEnd: [0.0, 1.3, 0.0], fov: 44 },

  // Scene 02 — First Fight (wide clear martial arts coverage!)
  { id: 'cam-07', startSec: 24.0, endSec: 32.0, label: 'Combate plano amplio', shotType: 'wide', posStart: [-0.4, 1.72, 4.45], posEnd: [0.5, 1.68, 4.25], targetStart: [0.0, 1.18, 0.0], targetEnd: [0.1, 1.18, 0.0], fov: 46 },
  { id: 'cam-08', startSec: 32.0, endSec: 36.9, label: 'Empujón y réplica Bruno', shotType: 'medium', posStart: [-0.2, 1.48, 3.35], posEnd: [0.4, 1.52, 2.75], targetStart: [-0.25, 1.26, 0.05], targetEnd: [0.55, 1.42, 0.05], fov: 42 },
  { id: 'cam-09', startSec: 36.9, endSec: 40.0, label: 'Mateo recupera el aire', shotType: 'closeup_a', posStart: [-0.2, 1.55, 1.72], posEnd: [-0.35, 1.56, 1.55], targetStart: [-1.25, 1.5, 0.05], targetEnd: [-1.25, 1.5, 0.05], fov: 36 },
  { id: 'cam-10', startSec: 40.0, endSec: 48.0, label: 'Intercambio dinámico', shotType: 'wide', posStart: [0.2, 1.65, 4.5], posEnd: [1.35, 1.7, 3.95], targetStart: [0.45, 1.18, -0.1], targetEnd: [0.9, 1.15, -0.15], fov: 46 },

  // Scene 03 — Warehouse Physics & Mateo Fall
  { id: 'cam-11', startSec: 48.0, endSec: 54.4, label: 'Impacto en cajas y taller', shotType: 'wide', posStart: [0.3, 1.85, 4.45], posEnd: [1.25, 1.65, 4.15], targetStart: [1.85, 1.05, 0.0], targetEnd: [2.15, 0.92, 0.25], fov: 46 },
  { id: 'cam-12', startSec: 54.4, endSec: 59.0, label: 'Tropiezo y caída Mateo', shotType: 'low_angle', posStart: [-0.75, 0.92, 2.85], posEnd: [-0.45, 0.78, 2.35], targetStart: [0.75, 0.65, 0.45], targetEnd: [0.65, 0.48, 0.5], fov: 42 },
  { id: 'cam-13', startSec: 59.0, endSec: 61.6, label: 'Bruno provoca desde arriba', shotType: 'closeup_b', posStart: [0.8, 1.15, 1.85], posEnd: [0.9, 1.25, 1.72], targetStart: [1.65, 1.48, -0.05], targetEnd: [1.65, 1.48, -0.05], fov: 38 },
  { id: 'cam-14', startSec: 61.6, endSec: 70.0, label: 'Mateo se levanta adolorido', shotType: 'medium', posStart: [-0.3, 1.25, 2.75], posEnd: [0.1, 1.48, 3.25], targetStart: [0.65, 0.92, 0.35], targetEnd: [0.65, 1.28, -0.15], fov: 42 },

  // Scene 04 — Final Blow & Slow Motion Climax
  { id: 'cam-15', startSec: 70.0, endSec: 77.4, label: 'Clímax cansancio', shotType: 'orbital', posStart: [-1.4, 1.58, 2.6], posEnd: [1.6, 1.52, 2.25], targetStart: [0.0, 1.24, -1.0], targetEnd: [0.0, 1.24, -1.0], fov: 42 },
  { id: 'cam-16', startSec: 77.4, endSec: 81.0, label: 'Cámara lenta — Último golpe', shotType: 'slowmo', posStart: [1.65, 1.46, 1.65], posEnd: [-1.55, 1.38, 1.55], targetStart: [0.0, 1.28, -1.15], targetEnd: [0.0, 1.26, -1.15], fov: 38 },
  { id: 'cam-17', startSec: 81.0, endSec: 84.0, label: 'Caída agotada al silencio', shotType: 'wide', posStart: [0.0, 2.05, 2.65], posEnd: [0.0, 1.75, 2.15], targetStart: [0.0, 0.65, -1.85], targetEnd: [0.0, 0.55, -1.95], fov: 46 },

  // Scene 05 — Tacos Comedy Ending
  { id: 'cam-18', startSec: 84.0, endSec: 90.5, label: 'Sentados agotados (tacos)', shotType: 'medium', posStart: [0.1, 1.12, 0.85], posEnd: [0.15, 1.08, 0.55], targetStart: [0.0, 0.72, -1.92], targetEnd: [0.0, 0.72, -1.92], fov: 42 },
  { id: 'cam-19', startSec: 90.5, endSec: 94.6, label: 'Incredulidad de Mateo', shotType: 'closeup_a', posStart: [-0.2, 0.96, -0.58], posEnd: [-0.26, 0.96, -0.72], targetStart: [-0.82, 0.86, -1.92], targetEnd: [-0.82, 0.86, -1.92], fov: 34 },
  { id: 'cam-20', startSec: 94.6, endSec: 98.2, label: 'Risas y trato cerrado', shotType: 'medium', posStart: [0.0, 1.15, 0.65], posEnd: [0.0, 1.28, 1.15], targetStart: [0.0, 0.82, -1.92], targetEnd: [0.0, 0.95, -1.92], fov: 42 },
  { id: 'cam-21', startSec: 98.2, endSec: 102.0, label: 'Salida del almacén hacia tacos', shotType: 'wide', posStart: [-0.4, 1.65, 1.85], posEnd: [0.4, 1.72, 2.45], targetStart: [1.3, 1.25, -3.1], targetEnd: [2.8, 1.32, -5.2], fov: 46 },
];

/**
 * 21 audited & refined Director Camera Shots for Production 01 — Revision 01.
 * Improves 3/4 facial framing on Mateo & Bruno close-ups, keeps action readable,
 * and pairs with smoothstep cinematic camera easing.
 */
export const DIRECTOR_CAMERA_SHOTS_REV01: readonly DirectorCameraShot[] = [
  // Scene 01 — Confrontation (true 3/4 front facial close-ups!)
  { id: 'cam-01', startSec: 0, endSec: 4.8, label: 'Plano general almacén (Rev 01)', shotType: 'wide', posStart: [-0.95, 2.18, 5.9], posEnd: [-0.18, 1.82, 4.85], targetStart: [-0.55, 1.24, 0.22], targetEnd: [-0.15, 1.32, 0.14], fov: 43 },
  { id: 'cam-02', startSec: 4.8, endSec: 7.7, label: 'Primer plano 3/4 Mateo', shotType: 'closeup_a', posStart: [-0.28, 1.59, 1.06], posEnd: [-0.36, 1.58, 0.96], targetStart: [-1.52, 1.54, 0.15], targetEnd: [-1.52, 1.54, 0.15], fov: 34 },
  { id: 'cam-03', startSec: 7.7, endSec: 11.2, label: 'Primer plano 3/4 Bruno', shotType: 'closeup_b', posStart: [0.18, 1.55, 1.08], posEnd: [0.26, 1.55, 0.98], targetStart: [1.38, 1.5, 0.15], targetEnd: [1.38, 1.5, 0.15], fov: 34 },
  { id: 'cam-04', startSec: 11.2, endSec: 18.0, label: 'Mateo deja la chamarra', shotType: 'medium', posStart: [-1.05, 1.54, 2.75], posEnd: [-1.42, 1.48, 2.38], targetStart: [-2.02, 1.24, 0.42], targetEnd: [-1.85, 1.32, 0.3], fov: 39 },
  { id: 'cam-05', startSec: 18.0, endSec: 20.6, label: 'Sonrisa provocadora Bruno', shotType: 'closeup_b', posStart: [0.08, 1.54, 1.06], posEnd: [0.16, 1.54, 0.96], targetStart: [1.26, 1.49, 0.15], targetEnd: [1.26, 1.49, 0.15], fov: 33 },
  { id: 'cam-06', startSec: 20.6, endSec: 24.0, label: 'Toma contrapicada guardia', shotType: 'low_angle', posStart: [-0.1, 0.98, 4.1], posEnd: [0.12, 1.08, 3.65], targetStart: [0.0, 1.26, 0.08], targetEnd: [0.0, 1.28, 0.08], fov: 42 },

  // Scene 02 — First Fight (fluid tracking, balanced headroom, zero clipped limbs)
  { id: 'cam-07', startSec: 24.0, endSec: 32.0, label: 'Combate plano amplio', shotType: 'wide', posStart: [-0.45, 1.66, 4.35], posEnd: [0.48, 1.62, 4.15], targetStart: [0.0, 1.18, 0.04], targetEnd: [0.08, 1.18, 0.02], fov: 45 },
  { id: 'cam-08', startSec: 32.0, endSec: 36.9, label: 'Empujón y réplica Bruno', shotType: 'medium', posStart: [-0.24, 1.46, 3.25], posEnd: [0.22, 1.52, 2.45], targetStart: [-0.22, 1.24, 0.05], targetEnd: [0.58, 1.44, 0.05], fov: 40 },
  { id: 'cam-09', startSec: 36.9, endSec: 40.0, label: 'Mateo recupera el aire', shotType: 'closeup_a', posStart: [-0.08, 1.54, 1.18], posEnd: [-0.18, 1.54, 1.06], targetStart: [-1.25, 1.48, 0.05], targetEnd: [-1.25, 1.48, 0.05], fov: 34 },
  { id: 'cam-10', startSec: 40.0, endSec: 48.0, label: 'Intercambio dinámico', shotType: 'wide', posStart: [0.15, 1.64, 4.35], posEnd: [1.3, 1.66, 3.85], targetStart: [0.42, 1.18, -0.08], targetEnd: [0.88, 1.16, -0.15], fov: 45 },

  // Scene 03 — Warehouse Physics & Mateo Fall
  { id: 'cam-11', startSec: 48.0, endSec: 54.4, label: 'Impacto en cajas y taller', shotType: 'wide', posStart: [0.35, 1.8, 4.35], posEnd: [1.22, 1.62, 4.05], targetStart: [1.75, 1.06, 0.0], targetEnd: [2.05, 0.94, 0.25], fov: 45 },
  { id: 'cam-12', startSec: 54.4, endSec: 59.0, label: 'Tropiezo y caída Mateo', shotType: 'low_angle', posStart: [-0.65, 0.98, 2.75], posEnd: [-0.35, 0.84, 2.25], targetStart: [0.75, 0.72, 0.45], targetEnd: [0.65, 0.52, 0.48], fov: 41 },
  { id: 'cam-13', startSec: 59.0, endSec: 61.6, label: 'Bruno provoca desde arriba', shotType: 'closeup_b', posStart: [0.62, 1.24, 1.38], posEnd: [0.72, 1.3, 1.26], targetStart: [1.8, 1.48, -0.08], targetEnd: [1.8, 1.48, -0.08], fov: 36 },
  { id: 'cam-14', startSec: 61.6, endSec: 70.0, label: 'Mateo se levanta adolorido', shotType: 'medium', posStart: [-0.32, 1.24, 2.65], posEnd: [0.12, 1.48, 3.18], targetStart: [0.68, 0.9, 0.35], targetEnd: [0.45, 1.24, -0.18], fov: 41 },

  // Scene 04 — Final Blow & Slow Motion Climax
  { id: 'cam-15', startSec: 70.0, endSec: 77.4, label: 'Clímax cansancio orbital', shotType: 'orbital', posStart: [-1.35, 1.56, 2.55], posEnd: [1.52, 1.5, 2.18], targetStart: [0.0, 1.22, -1.02], targetEnd: [0.0, 1.22, -1.02], fov: 41 },
  { id: 'cam-16', startSec: 77.4, endSec: 81.0, label: 'Cámara lenta — Último golpe', shotType: 'slowmo', posStart: [1.58, 1.44, 1.52], posEnd: [-1.48, 1.38, 1.44], targetStart: [0.0, 1.26, -1.15], targetEnd: [0.0, 1.24, -1.15], fov: 36 },
  { id: 'cam-17', startSec: 81.0, endSec: 84.0, label: 'Caída agotada al silencio', shotType: 'wide', posStart: [0.0, 1.98, 2.55], posEnd: [0.0, 1.66, 2.02], targetStart: [0.0, 0.68, -1.85], targetEnd: [0.0, 0.58, -1.92], fov: 45 },

  // Scene 05 — Tacos Comedy Ending
  { id: 'cam-18', startSec: 84.0, endSec: 90.5, label: 'Sentados agotados (tacos)', shotType: 'medium', posStart: [0.08, 1.06, 0.78], posEnd: [0.1, 1.02, 0.45], targetStart: [0.0, 0.74, -1.92], targetEnd: [0.0, 0.74, -1.92], fov: 40 },
  { id: 'cam-19', startSec: 90.5, endSec: 94.6, label: 'Incredulidad de Mateo', shotType: 'closeup_a', posStart: [-0.36, 0.94, -0.58], posEnd: [-0.42, 0.94, -0.7], targetStart: [-0.82, 0.85, -1.92], targetEnd: [-0.82, 0.85, -1.92], fov: 32 },
  { id: 'cam-20', startSec: 94.6, endSec: 98.2, label: 'Risas y trato cerrado', shotType: 'medium', posStart: [0.0, 1.12, 0.58], posEnd: [0.0, 1.26, 1.08], targetStart: [0.0, 0.82, -1.92], targetEnd: [0.0, 0.96, -1.92], fov: 40 },
  { id: 'cam-21', startSec: 98.2, endSec: 102.0, label: 'Salida del almacén hacia tacos', shotType: 'wide', posStart: [-0.35, 1.62, 1.75], posEnd: [0.42, 1.7, 2.38], targetStart: [1.35, 1.26, -3.15], targetEnd: [2.85, 1.32, -5.2], fov: 45 },
];

export function createDefaultElUltimoGolpeProject(): ElUltimoGolpeProject {
  return {
    format: EL_ULTIMO_GOLPE_FORMAT,
    schemaVersion: EL_ULTIMO_GOLPE_SCHEMA_VERSION,
    id: 'prod-el-ultimo-golpe-01-rev01',
    title: 'El último golpe',
    subtitle: 'Producción 01 — Revisión 01 (Voice 1.1 · Music 1.1 · Animación y Exportación)',
    productionRevision: 'revision_01',
    durationSec: EL_ULTIMO_GOLPE_DURATION_SEC,
    castA: 'mateo',
    castB: 'bruno',
    combatIntensity: 1.0,
    combatExaggeration: 1.0,
    physicsGravityY: -9.81,
    physicsEnabled: true,
    subtitlesEnabled: true,
    letterboxEnabled: true,
    cameraMode: 'director_auto',
    qualityProfile: 'balanced',
    effectsConfig: createDefaultEffectsConfig(),
    mixerConfig: createDefaultAudioMixerConfig(),
    musicPlan: DEFAULT_EL_ULTIMO_GOLPE_MUSIC_PLAN.map((m) => ({ ...m })),
    customMusicComposition: null,
    dialogues: createDefaultDialogues(),
    voiceProfiles: BUILT_IN_VOICE_PROFILES.map((v) => ({ ...v })),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Historical preservation factory: reconstructs Producción 01 — Original (Voice 1.0, Music 1.0,
 * original cameras and timing) so users can directly compare Original vs Revisión 01.
 */
export function createOriginalElUltimoGolpeProject(): ElUltimoGolpeProject {
  const base = createDefaultElUltimoGolpeProject();
  return {
    ...base,
    id: 'prod-el-ultimo-golpe-01-original',
    subtitle: 'Producción 01 — Original (Histórico v1.0 para comparación)',
    productionRevision: 'original_v1',
    dialogues: createDefaultDialogues().map((d) => ({
      ...d,
      engine: 'formant_es_mx_v1',
    })),
  };
}

export interface EvaluatedProductionFrame {
  timeSec: number;
  scene: CinemaSceneSpec;
  actorA: {
    frame: CombatActorFrame;
    worldPos: [number, number, number];
    worldYaw: number;
    wearingJacket: boolean;
  };
  actorB: {
    frame: CombatActorFrame;
    worldPos: [number, number, number];
    worldYaw: number;
  };
  foldedJacketOnCrateVisible: boolean;
  physicsBodies: Record<string, WorldPhysicsBodyState>;
  vfxState: EvaluatedVfxState;
  camera: {
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
    shotLabel: string;
    isManual: boolean;
  };
  activeDialogue: DialogueCueItem | null;
  fadeToBlackAlpha: number; // 0..1 at end
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / Math.max(1e-5, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Evaluates a natural standing conversational or grounded walking frame with organic weight-shift,
 * realistic stride articulation, expressive hand gestures, and eye/head engagement.
 */
function makeStandingActingFrame(params: {
  props: HumanComputedProportions;
  timeSec: number;
  expression: HumanExpressionId;
  expressionWeight: number;
  viseme: HumanVisemeId;
  visemeStrength: number;
  gazeYawDeg?: number;
  gazePitchDeg?: number;
  walking?: boolean;
  talking?: boolean;
  fatigue?: number;
  armGesture?: 'neutral' | 'shrug' | 'point' | 'hands_hips';
}): CombatActorFrame {
  const fatigue = params.fatigue ?? 0;
  const f = evaluateCombatAction('guardia_defensiva', 0.5, params.timeSec, params.props, {
    intensity: 0.4,
    fatigue,
    expressionOverride: params.expression,
    expressionWeight: params.expressionWeight,
    viseme: params.viseme,
    visemeStrength: params.visemeStrength,
    gazeYawDeg: params.gazeYawDeg ?? 0,
    gazePitchDeg: params.gazePitchDeg ?? 0,
    locomotionOverride: params.walking ? 'caminar_seguro' : undefined,
  });

  const t = params.timeSec;
  const breath = Math.sin(t * (2.1 + fatigue * 2.6)) * (0.016 + fatigue * 0.032);
  const weightSway = Math.sin(t * 0.85) * 0.024;
  const talkWave = params.talking ? Math.sin(t * 4.8) * 0.14 : 0;
  const talkNod = params.talking ? Math.sin(t * 3.4) * 0.055 : Math.sin(t * 0.7) * 0.015;

  let hipL: [number, number, number] = [0.02, 0.03, 0.04];
  let kneeL: [number, number, number] = [0.06, 0, 0];
  let ankleL: [number, number, number] = [-0.06, 0, 0];
  let hipR: [number, number, number] = [-0.02, -0.04, -0.04];
  let kneeR: [number, number, number] = [0.05, 0, 0];
  let ankleR: [number, number, number] = [-0.05, 0, 0];
  let pelvisYaw = weightSway * 1.4;
  let pelvisRoll = weightSway * 0.6;
  let walkArmL = 0;
  let walkArmR = 0;
  let desiredPelvisY = params.props.hipY;

  if (params.walking) {
    // True rhythmic bipedal walk cycle with knee lift, ankle push-off & opposite arm swing
    const wFreq = 5.4 - fatigue * 1.1;
    const phase = t * wFreq;
    const sL = Math.sin(phase);
    const sR = Math.sin(phase + Math.PI);
    const liftL = Math.max(0, Math.cos(phase));
    const liftR = Math.max(0, Math.cos(phase + Math.PI));

    hipL = [-sL * 0.42, 0, 0.04];
    kneeL = [Math.max(0.04, 0.08 + liftL * 0.56), 0, 0];
    ankleL = [sL * 0.18 - liftL * 0.14, 0, 0];

    hipR = [-sR * 0.42, 0, -0.04];
    kneeR = [Math.max(0.04, 0.08 + liftR * 0.56), 0, 0];
    ankleR = [sR * 0.18 - liftR * 0.14, 0, 0];

    pelvisYaw = sL * 0.1;
    pelvisRoll = Math.cos(phase) * 0.045;
    walkArmL = sR * 0.36;
    walkArmR = sL * 0.36;
    desiredPelvisY = params.props.hipY - 0.028 + Math.abs(Math.cos(phase)) * 0.032;
  }

  const groundedY = computeGroundedPelvisY({
    thighLength: params.props.thighLength,
    shinLength: params.props.shinLength,
    footHeight: params.props.footHeight,
    footLength: params.props.footLength,
    leftHipRx: hipL[0],
    leftKneeRx: kneeL[0],
    leftAnkleRx: ankleL[0],
    rightHipRx: hipR[0],
    rightKneeRx: kneeR[0],
    rightAnkleRx: ankleR[0],
    desiredPelvisY,
  });

  f.pelvisPos = [params.walking ? 0 : weightSway * 0.9, groundedY, 0];
  f.jointOverrides = {
    pelvis: [0.02, pelvisYaw, pelvisRoll],
    spine: [0.03 + breath + fatigue * 0.09, -pelvisYaw * 0.5, -pelvisRoll * 0.6],
    chest: [breath * 0.85, params.talking ? Math.sin(t * 2.1) * 0.05 : -pelvisYaw * 0.3, 0],
    neck: [-0.02, 0, 0],
    head: [talkNod, params.talking ? Math.sin(t * 1.9) * 0.06 : 0, params.talking ? Math.sin(t * 1.4) * 0.03 : 0],
    shoulderL: [
      params.walking
        ? walkArmL
        : params.armGesture === 'shrug'
          ? -0.34
          : params.talking
            ? -0.36 + talkWave * 0.45
            : 0.04 + breath * 0.5,
      params.talking ? 0.16 : 0,
      params.armGesture === 'hands_hips' ? 0.5 : 0.18,
    ],
    elbowL: [
      params.walking
        ? -0.22 - Math.max(0, -walkArmL) * 0.4
        : params.armGesture === 'hands_hips'
          ? -0.35
          : params.talking
            ? -0.84 + talkWave
            : -0.16,
      0,
      params.armGesture === 'hands_hips' ? -1.15 : -0.04,
    ],
    wristL: [params.talking ? 0.12 * Math.sin(t * 4.8) : 0, 0, 0],
    shoulderR: [
      params.walking
        ? walkArmR
        : params.armGesture === 'point'
          ? -1.04
          : params.talking
            ? -0.4 - talkWave * 0.5
            : 0.04 + breath * 0.5,
      params.talking ? -0.16 : 0,
      params.armGesture === 'hands_hips' ? -0.5 : -0.18,
    ],
    elbowR: [
      params.walking
        ? -0.22 - Math.max(0, -walkArmR) * 0.4
        : params.armGesture === 'point'
          ? -0.18
          : params.armGesture === 'hands_hips'
            ? -0.35
            : params.talking
              ? -0.9 - talkWave
              : -0.16,
      0,
      params.armGesture === 'hands_hips' ? 1.15 : 0.04,
    ],
    wristR: [params.talking ? -0.12 * Math.sin(t * 4.8) : 0, 0, 0],
    hipL,
    kneeL,
    ankleL,
    hipR,
    kneeR,
    ankleR,
  };
  f.leftHandPose = params.talking ? 'abierta' : 'relajada';
  f.rightHandPose = params.armGesture === 'point' ? 'senalar' : params.talking ? 'abierta' : 'relajada';
  f.rootOffsetLocal = [0, 0, 0];
  f.rootYawOffsetRad = 0;
  f.impactApexWeight = 0;
  return f;
}

const CHOREOGRAPHY_BEAT_BOUNDARIES: readonly number[] = [
  4.5, 11.2, 14.8, 20.6, 24.0, 26.8, 29.0, 31.6, 34.4, 40.0, 43.2, 45.6,
  48.0, 51.6, 54.4, 59.0, 67.2, 70.0, 74.0, 77.4, 80.7, 84.0, 97.8, 99.7,
];

/**
 * Evaluates the complete 102-second «El último golpe» production deterministically at ANY `timeSec`.
 */
export function evaluateElUltimoGolpeFrame(params: {
  timeSec: number;
  project: ElUltimoGolpeProject;
  propsA: HumanComputedProportions;
  propsB: HumanComputedProportions;
  bakedPhysics: BakedWorldPhysicsTimeline;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  scheduledDialogues?: readonly ScheduledDialogueEntry[];
  effectiveDurationSec?: number;
}): EvaluatedProductionFrame {
  const { project, propsA, propsB, bakedPhysics, visemeMap, scheduledDialogues } = params;
  const effDuration = Math.max(
    project.durationSec,
    params.effectiveDurationSec ?? project.durationSec
  );
  const liveT = clamp(params.timeSec, 0, effDuration);
  const t =
    effDuration > project.durationSec + 0.05
      ? mapExpandedTimeToBaseTimeline(liveT, project.durationSec, effDuration)
      : liveT;
  const intensity = project.combatIntensity;
  const exag = project.combatExaggeration;

  const scene =
    EL_ULTIMO_GOLPE_SCENES.find((s) => t >= s.startSec && t < s.endSec) ??
    EL_ULTIMO_GOLPE_SCENES[EL_ULTIMO_GOLPE_SCENES.length - 1]!;

  // Active dialogue & syllable lip-sync lookup driven by Dialogue Engine 2.1 schedule when available
  let activeDialogue: DialogueCueItem | null = null;
  let activeDialogueStartSec = 0;

  if (scheduledDialogues && scheduledDialogues.length > 0) {
    const sched = findActiveScheduledDialogue(scheduledDialogues, liveT);
    if (sched) {
      const orig = project.dialogues.find((d) => d.id === sched.id) ?? null;
      if (orig) {
        activeDialogue = {
          ...orig,
          startSec: sched.startSec,
          endSec: sched.endSec,
        };
        activeDialogueStartSec = sched.startSec;
      }
    }
  } else {
    activeDialogue = project.dialogues.find((d) => liveT >= d.startSec && liveT <= d.endSec) ?? null;
    activeDialogueStartSec = activeDialogue?.startSec ?? 0;
  }

  let visA: { viseme: HumanVisemeId; strength: number } = { viseme: 'silencio', strength: 0 };
  let visB: { viseme: HumanVisemeId; strength: number } = { viseme: 'silencio', strength: 0 };
  if (activeDialogue) {
    const cues = visemeMap[activeDialogue.id] ?? [];
    const localT = liveT - activeDialogueStartSec;
    const sampled = sampleVoiceVisemeAt(cues, localT);
    if (activeDialogue.speakerRole === 'A') visA = sampled;
    else visB = sampled;
  }

  // Jacket state: Mateo takes off his jacket at t=13.4s and puts it back on at t=99.1s!
  const foldedJacketOnCrateVisible = t >= 13.4 && t < 99.1;
  const wearingJacketA = !foldedJacketOnCrateVisible;

  const isRevision01 = (project.productionRevision ?? 'revision_01') === 'revision_01';

  // Helper to evaluate a synchronized combat segment cleanly at any time `evalT`
  const evalSyncAt = (
    evalT: number,
    tStart: number,
    tEnd: number,
    attackerRole: 'A' | 'B',
    attAct: CombatActionId,
    defAct: CombatActionId,
    anchorXZ: [number, number],
    axisYawRad: number,
    contactDist: number,
    fatigueVal: number,
    lag = 0.08
  ) => {
    const u = clamp((evalT - tStart) / Math.max(0.1, tEnd - tStart), 0, 1);
    const res = evaluateSynchronizedCombatExchange(
      {
        id: `${attAct}-${defAct}`,
        label: attAct,
        attackerAction: attAct,
        defenderAction: defAct,
        contactDistanceMeters: contactDist,
        defenderReactionLag: lag,
        anchorXZ,
        axisYawRad: attackerRole === 'A' ? axisYawRad : axisYawRad + Math.PI,
        intensity,
        fatigue: fatigueVal,
      },
      u,
      evalT,
      attackerRole === 'A' ? propsA : propsB,
      attackerRole === 'A' ? propsB : propsA
    );
    if (attackerRole === 'A') {
      return {
        frameA: res.attackerFrame,
        posA: res.attackerWorldPos,
        yawA: res.attackerWorldYaw,
        frameB: res.defenderFrame,
        posB: res.defenderWorldPos,
        yawB: res.defenderWorldYaw,
      };
    }
    return {
      frameA: res.defenderFrame,
      posA: res.defenderWorldPos,
      yawA: res.defenderWorldYaw,
      frameB: res.attackerFrame,
      posB: res.attackerWorldPos,
      yawB: res.attackerWorldYaw,
    };
  };

  const evaluateActorsAt = (evalT: number) => {
    const evalSync = (
      tStart: number,
      tEnd: number,
      attackerRole: 'A' | 'B',
      attAct: CombatActionId,
      defAct: CombatActionId,
      anchorXZ: [number, number],
      axisYawRad: number,
      contactDist: number,
      fatigueVal: number,
      lag = 0.08
    ) =>
      evalSyncAt(
        evalT,
        tStart,
        tEnd,
        attackerRole,
        attAct,
        defAct,
        anchorXZ,
        axisYawRad,
        contactDist,
        fatigueVal,
        lag
      );
    const t = evalT;
    let frameA: CombatActorFrame;
    let frameB: CombatActorFrame;
    let posA: [number, number, number] = [-1.45, 0, 0.15];
    let yawA = Math.PI / 2;
    let posB: [number, number, number] = [1.35, 0, 0.15];
    let yawB = -Math.PI / 2;

  // ═══════════════════════════════════════════════════════════
  // ESCENA 01 — LA CONFRONTACIÓN (0 – 24s)
  // ═══════════════════════════════════════════════════════════
  if (t < 4.5) {
    // Mateo walks in calmly toward confrontation spot; Bruno waits arms slightly loose & confident
    const u = smoothstep(0.4, 4.2, t);
    posA = [lerp(-4.2, -1.55, u), 0, lerp(0.55, 0.15, u)];
    yawA = Math.PI / 2;
    posB = [1.45, 0, 0.15];
    yawB = -Math.PI / 2;
    frameA = makeStandingActingFrame({
      props: propsA,
      timeSec: t,
      expression: 'concentracion',
      expressionWeight: 0.6,
      viseme: visA.viseme,
      visemeStrength: visA.strength,
      walking: t > 0.45 && t < 4.0,
    });
    frameB = makeStandingActingFrame({
      props: propsB,
      timeSec: t,
      expression: 'desprecio',
      expressionWeight: 0.55,
      viseme: visB.viseme,
      visemeStrength: visB.strength,
      armGesture: 'hands_hips',
    });
  } else if (t < 11.2) {
    // First exchange of dialogue: Mateo warns, Bruno refuses
    posA = [-1.55, 0, 0.15];
    yawA = Math.PI / 2;
    posB = [1.4, 0, 0.15];
    yawB = -Math.PI / 2;
    frameA = makeStandingActingFrame({
      props: propsA,
      timeSec: t,
      expression: activeDialogue?.speakerRole === 'A' ? 'concentracion' : 'neutral',
      expressionWeight: 0.72,
      viseme: visA.viseme,
      visemeStrength: visA.strength,
      talking: activeDialogue?.speakerRole === 'A',
    });
    frameB = makeStandingActingFrame({
      props: propsB,
      timeSec: t,
      expression: activeDialogue?.speakerRole === 'B' ? 'desprecio' : 'sospecha',
      expressionWeight: 0.78,
      viseme: visB.viseme,
      visemeStrength: visB.strength,
      talking: activeDialogue?.speakerRole === 'B',
      armGesture: activeDialogue?.speakerRole === 'B' ? 'shrug' : 'hands_hips',
    });
  } else if (t < 14.8) {
    // Mateo sighs, steps slightly toward the wooden crate, takes off jacket & sets it down!
    const u = (t - 11.2) / 3.6;
    const stepCrate = Math.sin(clamp(u, 0, 1) * Math.PI);
    posA = [lerp(-1.55, -2.35, stepCrate), 0, lerp(0.15, 0.52, stepCrate)];
    yawA = Math.PI / 2;
    posB = [1.35, 0, 0.15];
    yawB = -Math.PI / 2;
    frameA = evaluateCombatAction('quitarse_chamarra', u, t, propsA, {
      intensity: 1.0,
      exaggeration: exag,
      viseme: visA.viseme,
      visemeStrength: visA.strength,
    });
    frameB = makeStandingActingFrame({
      props: propsB,
      timeSec: t,
      expression: 'sonrisa',
      expressionWeight: 0.65,
      viseme: visB.viseme,
      visemeStrength: visB.strength,
      gazeYawDeg: 10,
    });
  } else if (t < 20.6) {
    // Mateo: "Bueno... luego no digas que no te avisé." / Bruno: "Hablas demasiado."
    posA = [-1.52, 0, 0.15];
    yawA = Math.PI / 2;
    posB = [1.28, 0, 0.15];
    yawB = -Math.PI / 2;
    frameA = makeStandingActingFrame({
      props: propsA,
      timeSec: t,
      expression: 'determinacion',
      expressionWeight: 0.8,
      viseme: visA.viseme,
      visemeStrength: visA.strength,
      talking: activeDialogue?.speakerRole === 'A',
    });
    frameB = makeStandingActingFrame({
      props: propsB,
      timeSec: t,
      expression: 'sonrisa',
      expressionWeight: 0.82,
      viseme: visB.viseme,
      visemeStrength: visB.strength,
      talking: activeDialogue?.speakerRole === 'B',
      armGesture: activeDialogue?.speakerRole === 'B' ? 'point' : 'neutral',
    });
  } else if (t < 24.0) {
    // Both step forward & settle into athletic defensive stances
    const u = smoothstep(20.6, 23.6, t);
    posA = [lerp(-1.52, -0.78, u), 0, 0.08];
    yawA = Math.PI / 2;
    posB = [lerp(1.28, 0.78, u), 0, 0.08];
    yawB = -Math.PI / 2;
    const standA = makeStandingActingFrame({ props: propsA, timeSec: t, expression: 'determinacion', expressionWeight: 0.8, viseme: 'silencio', visemeStrength: 0 });
    const guardA = evaluateCombatAction('guardia_defensiva', 0.5, t, propsA, { intensity, exaggeration: exag });
    const standB = makeStandingActingFrame({ props: propsB, timeSec: t, expression: 'determinacion', expressionWeight: 0.8, viseme: 'silencio', visemeStrength: 0 });
    const guardB = evaluateCombatAction('guardia_defensiva', 0.5, t, propsB, { intensity, exaggeration: exag, mirrored: true });
    frameA = blendCombatFrames(standA, guardA, u);
    frameB = blendCombatFrames(standB, guardB, u);
  }
  // ═══════════════════════════════════════════════════════════
  // ESCENA 02 — EL PRIMER ENFRENTAMIENTO (24 – 48s)
  // ═══════════════════════════════════════════════════════════
  else if (t < 26.8) {
    const r = evalSync(24.0, 26.8, 'B', 'jab_rapido', 'bloqueo_alto', [0.0, 0.05], Math.PI / 2, 1.32, 0.05);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 29.0) {
    const r = evalSync(26.8, 29.0, 'A', 'gancho_lateral', 'esquiva_lateral', [0.0, 0.05], Math.PI / 2, 1.32, 0.08);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 31.6) {
    const r = evalSync(29.0, 31.6, 'B', 'golpe_cruzado', 'bloqueo_cruzado', [0.08, 0.0], Math.PI / 2, 1.35, 0.12);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 34.4) {
    // Bruno shoves Mateo cleanly back across concrete
    const r = evalSync(31.6, 34.4, 'B', 'empujon_pecho', 'retroceso_impacto', [-0.1, 0.05], Math.PI / 2, 1.24, 0.15, 0.12);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 40.0) {
    // Dialogue pause mid-fight: Bruno "¿Eso es todo?" / Mateo "Apenas estoy calentando."
    posA = [-1.25, 0, 0.05];
    yawA = Math.PI / 2;
    posB = [0.65, 0, 0.05];
    yawB = -Math.PI / 2;
    frameA = evaluateCombatAction('guardia_defensiva', 0.5, t, propsA, {
      intensity: 0.85,
      fatigue: 0.22,
      expressionOverride: activeDialogue?.speakerRole === 'A' ? 'determinacion' : 'concentracion',
      expressionWeight: 0.88,
      viseme: visA.viseme,
      visemeStrength: visA.strength,
    });
    frameB = makeStandingActingFrame({
      props: propsB,
      timeSec: t,
      expression: 'sonrisa',
      expressionWeight: 0.85,
      viseme: visB.viseme,
      visemeStrength: visB.strength,
      talking: activeDialogue?.speakerRole === 'B',
      armGesture: activeDialogue?.speakerRole === 'B' ? 'shrug' : 'neutral',
      fatigue: 0.15,
    });
  } else if (t < 43.2) {
    // Mateo counters hard with jab + cross stepping forward
    const r = evalSync(40.0, 43.2, 'A', 'golpe_cruzado', 'retroceso_impacto', [0.25, -0.1], Math.PI / 2, 1.32, 0.24, 0.14);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 45.6) {
    const r = evalSync(43.2, 45.6, 'B', 'gancho_lateral', 'bloqueo_alto', [0.65, -0.15], Math.PI / 2, 1.3, 0.28);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 48.0) {
    const r = evalSync(45.6, 48.0, 'A', 'patada_frontal', 'retroceso_impacto', [0.95, -0.2], Math.PI / 2, 1.38, 0.32, 0.15);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  }
  // ═══════════════════════════════════════════════════════════
  // ESCENA 03 — EL ALMACÉN (48 – 70s)
  // ═══════════════════════════════════════════════════════════
  else if (t < 51.6) {
    // Fight collides right beside the crate stack (physics knocks stack over at t=50.2s!)
    const r = evalSync(48.0, 51.6, 'A', 'empujon_pecho', 'retroceso_impacto', [1.45, -0.25], Math.PI / 2, 1.28, 0.38, 0.12);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 54.4) {
    // Bruno drives back near folding chair & workshop table (chair clatters at t=52.7s!)
    const r = evalSync(51.6, 54.4, 'B', 'patada_frontal', 'esquiva_atras', [1.55, 0.45], Math.PI / 2, 1.42, 0.42);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 59.0) {
    // Mateo trips over sliding crate & falls onto concrete: "¡Carajo!"
    const uFall = clamp((t - 54.4) / 2.2, 0, 1);
    posA = [0.65, 0, 0.52];
    yawA = Math.PI / 2 - 0.18;
    posB = [1.85, 0, -0.05];
    yawB = -Math.PI / 2 - 0.25;
    frameA = evaluateCombatAction('tropezar_caer', uFall, t, propsA, {
      intensity: 1.05,
      exaggeration: exag,
      fatigue: 0.48,
      expressionOverride: 'dolor_estilizado',
      expressionWeight: 0.94,
      viseme: visA.viseme,
      visemeStrength: visA.strength,
    });
    frameB = evaluateCombatAction('guardia_defensiva', 0.5, t, propsB, {
      intensity: 0.72,
      fatigue: 0.42,
      expressionOverride: 'sonrisa',
      expressionWeight: 0.78,
      viseme: visB.viseme,
      visemeStrength: visB.strength,
    });
  } else if (t < 67.2) {
    // Bruno: "¿Ya te cansaste?" / Mateo slowly gets up wincing: "No… pero me está empezando a doler todo."
    const uRise = clamp((t - 61.2) / 5.4, 0, 1);
    posA = [0.65, 0, 0.42];
    yawA = Math.PI / 2 - 0.25;
    posB = [1.8, 0, -0.1];
    yawB = -Math.PI / 2 - 0.2;
    frameA = evaluateCombatAction('levantarse_cansado', uRise, t, propsA, {
      intensity: 1.0,
      fatigue: 0.62,
      expressionOverride: activeDialogue?.speakerRole === 'A' ? 'cansancio' : uRise > 0.78 ? 'dolor_estilizado' : 'cansancio',
      expressionWeight: 0.88,
      viseme: visA.viseme,
      visemeStrength: visA.strength,
    });
    frameB = makeStandingActingFrame({
      props: propsB,
      timeSec: t,
      expression: 'sonrisa',
      expressionWeight: 0.76,
      viseme: visB.viseme,
      visemeStrength: visB.strength,
      talking: activeDialogue?.speakerRole === 'B',
      armGesture: 'hands_hips',
      fatigue: 0.45,
    });
  } else if (t < 70.0) {
    // Both reposition toward center-back for the final climactic clash
    const u = smoothstep(67.2, 70.0, t);
    posA = [lerp(0.65, -0.78, u), 0, lerp(0.42, -1.0, u)];
    yawA = Math.PI / 2;
    posB = [lerp(1.8, 0.78, u), 0, lerp(-0.1, -1.0, u)];
    yawB = -Math.PI / 2;
    frameA = evaluateCombatAction('guardia_defensiva', 0.5, t, propsA, { intensity: 0.85, fatigue: 0.6 });
    frameB = evaluateCombatAction('guardia_defensiva', 0.5, t, propsB, { intensity: 0.85, fatigue: 0.58, mirrored: true });
  }
  // ═══════════════════════════════════════════════════════════
  // ESCENA 04 — EL ÚLTIMO GOLPE (70 – 84s)
  // ═══════════════════════════════════════════════════════════
  else if (t < 74.0) {
    const r = evalSync(70.0, 74.0, 'A', 'gancho_lateral', 'bloqueo_alto', [0.0, -1.0], Math.PI / 2, 1.32, 0.72);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 77.4) {
    const r = evalSync(74.0, 77.4, 'B', 'golpe_cruzado', 'esquiva_lateral', [0.0, -1.05], Math.PI / 2, 1.3, 0.82);
    frameA = r.frameA; posA = r.posA; yawA = r.yawA;
    frameB = r.frameB; posB = r.posB; yawB = r.yawB;
  } else if (t < 80.7) {
    // CLIMAX SLOW-MOTION SIMULTANEOUS FINAL BLOW (77.4 – 80.7s)
    const u = clamp((t - 77.4) / 3.3, 0, 1);
    posA = [-0.62, 0, -1.15];
    yawA = Math.PI / 2;
    posB = [0.62, 0, -1.15];
    yawB = -Math.PI / 2;
    frameA = evaluateCombatAction('golpe_cruzado', u, t, propsA, {
      intensity: intensity * 1.15,
      exaggeration: exag * 1.12,
      fatigue: 0.88,
      expressionOverride: 'frustracion',
      expressionWeight: 0.96,
    });
    frameB = evaluateCombatAction('gancho_lateral', u, t, propsB, {
      intensity: intensity * 1.15,
      exaggeration: exag * 1.12,
      fatigue: 0.88,
      mirrored: true,
      expressionOverride: 'enojo',
      expressionWeight: 0.96,
    });
    posA = [posA[0] + frameA.rootOffsetLocal[2], 0, posA[2]];
    posB = [posB[0] - frameB.rootOffsetLocal[2], 0, posB[2]];
  } else if (t < 84.0) {
    // Both exhaust momentum & fall back toward resting crates; abrupt music silence at 81.2s!
    const u = clamp((t - 80.7) / 2.2, 0, 1);
    posA = [lerp(-0.52, -0.82, u), 0, lerp(-1.25, -1.92, u)];
    yawA = Math.PI * 0.14;
    posB = [lerp(0.52, 0.82, u), 0, lerp(-1.25, -1.92, u)];
    yawB = -Math.PI * 0.14;
    const fallA = evaluateCombatAction('tropezar_caer', u, t, propsA, { fatigue: 0.95, expressionOverride: 'agotamiento', expressionWeight: 0.95 });
    const fallB = evaluateCombatAction('tropezar_caer', clamp(u - 0.08, 0, 1), t, propsB, { fatigue: 0.95, expressionOverride: 'agotamiento', expressionWeight: 0.95 });
    const sitA = evaluateCombatAction('sentado_agotado', 0.5, t, propsA, { fatigue: 0.95, expressionOverride: 'agotamiento', expressionWeight: 0.95 });
    const sitB = evaluateCombatAction('sentado_agotado', 0.5, t, propsB, { fatigue: 0.95, expressionOverride: 'agotamiento', expressionWeight: 0.95 });
    const settle = smoothstep(0.68, 1.0, (t - 80.7) / 3.3);
    frameA = blendCombatFrames(fallA, sitA, settle);
    frameB = blendCombatFrames(fallB, sitB, settle);
  }
  // ═══════════════════════════════════════════════════════════
  // ESCENA 05 — EL DESENLACE (84 – 102s)
  // ═══════════════════════════════════════════════════════════
  else if (t < 97.8) {
    // Sitting leaning against wooden crates: tacos dialogue, deadpan turn, laughter!
    posA = [-0.82, 0, -1.92];
    yawA = 0.18; // facing forward/slightly right
    posB = [0.82, 0, -1.92];
    yawB = -0.18;

    // Mateo slowly turns head toward Bruno at t=90.3s in pure disbelief ("¿Me estás diciendo... tacos?")
    const disbeliefTurn = smoothstep(90.1, 91.2, t) * (1 - smoothstep(96.0, 97.2, t) * 0.45);
    const laughing = t >= 95.6;

    const exprA: HumanExpressionId = laughing
      ? 'risa'
      : t >= 90.4
        ? 'incredulidad'
        : 'agotamiento';
    const exprB: HumanExpressionId = laughing
      ? 'risa'
      : t >= 94.4
        ? 'alivio'
        : t >= 88.0
          ? 'curiosidad'
          : 'agotamiento';

    frameA = evaluateCombatAction('sentado_agotado', 0.5, t, propsA, {
      fatigue: laughing ? 0.35 : 0.82,
      expressionOverride: exprA,
      expressionWeight: laughing ? 0.96 : 0.86,
      viseme: visA.viseme,
      visemeStrength: visA.strength,
      gazeYawDeg: -disbeliefTurn * 58,
      gazePitchDeg: laughing ? -6 : 4,
    });
    frameB = evaluateCombatAction('sentado_agotado', 0.5, t, propsB, {
      fatigue: laughing ? 0.35 : 0.8,
      expressionOverride: exprB,
      expressionWeight: laughing ? 0.95 : 0.82,
      viseme: visB.viseme,
      visemeStrength: visB.strength,
      gazeYawDeg: 42,
      gazePitchDeg: laughing ? -8 : 2,
    });
  } else if (t < 99.7) {
    // Mutual help standing up (ayudar_levantarse_duo) + Mateo grabs jacket from crate
    const u = clamp((t - 97.8) / 1.9, 0, 1);
    posA = [lerp(-0.76, -1.15, smoothstep(0.65, 1, u)), 0, lerp(-1.88, -1.15, smoothstep(0.65, 1, u))];
    yawA = lerp(0.55, 0.35, u);
    posB = [lerp(0.76, 0.65, smoothstep(0.65, 1, u)), 0, lerp(-1.88, -1.65, smoothstep(0.65, 1, u))];
    yawB = lerp(-0.55, -0.35, u);

    frameA = evaluateCombatAction('ayudar_levantarse_duo', u, t, propsA, {
      fatigue: 0.3,
      expressionOverride: 'sonrisa',
      expressionWeight: 0.85,
      viseme: visA.viseme,
      visemeStrength: visA.strength,
    });
    frameB = evaluateCombatAction('ayudar_levantarse_duo', u, t, propsB, {
      fatigue: 0.3,
      mirrored: true,
      expressionOverride: 'alegria',
      expressionWeight: 0.85,
      viseme: visB.viseme,
      visemeStrength: visB.strength,
    });
  } else {
    // Walking together toward sunlit exit shutter door → fade to black!
    const u = clamp((t - 99.7) / 2.3, 0, 1);
    posA = [lerp(-0.45, 2.7, u), 0, lerp(-1.6, -5.3, u)];
    yawA = Math.atan2(3.15, -3.7);
    posB = [lerp(0.65, 3.65, u), 0, lerp(-1.75, -5.45, u)];
    yawB = Math.atan2(3.0, -3.7);

    frameA = makeStandingActingFrame({
      props: propsA,
      timeSec: t,
      expression: 'alegria',
      expressionWeight: 0.84,
      viseme: 'silencio',
      visemeStrength: 0,
      walking: true,
      fatigue: 0.25,
    });
    frameB = makeStandingActingFrame({
      props: propsB,
      timeSec: t,
      expression: 'risa',
      expressionWeight: 0.86,
      viseme: 'silencio',
      visemeStrength: 0,
      walking: true,
      fatigue: 0.25,
    });
  }

    return { frameA, frameB, posA, yawA, posB, yawB };
  };

  // Smooth cross-fade across every choreography beat boundary in Revision 01 (eliminates snapping!)
  let actorState = evaluateActorsAt(t);
  if (isRevision01) {
    const halfBlend = 0.15;
    for (let bi = 0; bi < CHOREOGRAPHY_BEAT_BOUNDARIES.length; bi++) {
      const b = CHOREOGRAPHY_BEAT_BOUNDARIES[bi]!;
      if (Math.abs(t - b) < halfBlend) {
        const prev = evaluateActorsAt(Math.max(0, b - 0.005));
        const next = evaluateActorsAt(Math.min(project.durationSec, b + 0.005));
        const alpha = smoothstep(b - halfBlend, b + halfBlend, t);
        actorState = {
          frameA: blendCombatFrames(prev.frameA, next.frameA, alpha),
          frameB: blendCombatFrames(prev.frameB, next.frameB, alpha),
          posA: lerp3(prev.posA, next.posA, alpha),
          posB: lerp3(prev.posB, next.posB, alpha),
          yawA: lerpAngle(prev.yawA, next.yawA, alpha),
          yawB: lerpAngle(prev.yawB, next.yawB, alpha),
        };
        break;
      }
    }
  }

  const { frameA, frameB, posA, yawA, posB, yawB } = actorState;

  // Physics snapshot (frozen at t=0 if user toggles physics off)
  const physicsBodies = sampleBakedWorldPhysics(bakedPhysics, project.physicsEnabled ? t : 0);

  // VFX state (shake, exposure, slow-mo)
  const vfxState = evaluateEffectsAtTime({
    timeSec: t,
    config: project.effectsConfig,
    events: EL_ULTIMO_GOLPE_VFX_EVENTS,
    slowMoWindows: EL_ULTIMO_GOLPE_SLOW_MO_WINDOWS,
  });

  // Camera resolution (uses audited DIRECTOR_CAMERA_SHOTS_REV01 + smoothstep easing in Revision 01)
  let camPos: [number, number, number] = [0, 1.85, 5.1];
  let camTarget: [number, number, number] = [0, 1.2, 0];
  let camFov = 44;
  let shotLabel = 'Director automático';
  let isManual = false;

  const midX = (posA[0] + posB[0]) * 0.5;
  const midZ = (posA[2] + posB[2]) * 0.5;

  switch (project.cameraMode) {
    case 'director_auto': {
      const shotList = isRevision01 ? DIRECTOR_CAMERA_SHOTS_REV01 : DIRECTOR_CAMERA_SHOTS;
      const shot =
        shotList.find((s) => t >= s.startSec && t < s.endSec) ??
        shotList[shotList.length - 1]!;
      const rawU = clamp((t - shot.startSec) / Math.max(0.1, shot.endSec - shot.startSec), 0, 1);
      const u = isRevision01 ? smoothstep(0, 1, rawU) : rawU;
      camPos = lerp3(shot.posStart, shot.posEnd, u);
      camTarget = lerp3(shot.targetStart, shot.targetEnd, u);
      camFov = shot.fov;
      shotLabel = shot.label;
      break;
    }
    case 'plano_general':
      camPos = [midX * 0.4, 2.35, 5.4];
      camTarget = [midX * 0.65, 1.15, midZ * 0.65];
      camFov = 46;
      shotLabel = 'Plano general almacén';
      break;
    case 'combate_amplio':
      camPos = [midX, 1.65, midZ + 4.2];
      camTarget = [midX, 1.15, midZ];
      camFov = 46;
      shotLabel = 'Plano amplio de combate';
      break;
    case 'primer_plano_a':
      camPos = [posA[0] + 0.95, 1.54, posA[2] + 1.35];
      camTarget = [posA[0], Math.max(0.85, frameA.pelvisPos[1] + 0.64), posA[2]];
      camFov = 35;
      shotLabel = 'Primer plano Personaje A';
      break;
    case 'primer_plano_b':
      camPos = [posB[0] - 0.95, 1.54, posB[2] + 1.35];
      camTarget = [posB[0], Math.max(0.85, frameB.pelvisPos[1] + 0.64), posB[2]];
      camFov = 35;
      shotLabel = 'Primer plano Personaje B';
      break;
    case 'angulo_bajo':
      camPos = [midX, 0.85, midZ + 3.5];
      camTarget = [midX, 1.32, midZ];
      camFov = 44;
      shotLabel = 'Ángulo contrapicado';
      break;
    case 'orbital': {
      const ang = t * 0.35;
      camPos = [midX + Math.sin(ang) * 3.8, 1.85, midZ + Math.cos(ang) * 3.8];
      camTarget = [midX, 1.2, midZ];
      camFov = 44;
      shotLabel = 'Cámara orbital cinematográfica';
      break;
    }
    case 'libre_manual':
      isManual = true;
      shotLabel = 'Cámara manual libre';
      break;
  }

  // Apply VFX trauma shake to non-manual cameras
  if (!isManual) {
    camPos = [
      camPos[0] + vfxState.cameraShakeOffset[0],
      camPos[1] + vfxState.cameraShakeOffset[1],
      camPos[2] + vfxState.cameraShakeOffset[2],
    ];
  }

  // Final fade to black (last 1.45s of live timeline)
  const fadeToBlackAlpha = smoothstep(effDuration - 1.45, effDuration, liveT);

  return {
    timeSec: liveT,
    scene,
    actorA: {
      frame: frameA,
      worldPos: posA,
      worldYaw: yawA,
      wearingJacket: wearingJacketA,
    },
    actorB: {
      frame: frameB,
      worldPos: posB,
      worldYaw: yawB,
    },
    foldedJacketOnCrateVisible,
    physicsBodies,
    vfxState,
    camera: {
      position: camPos,
      target: camTarget,
      fov: camFov,
      shotLabel,
      isManual,
    },
    activeDialogue,
    fadeToBlackAlpha,
  };
}

/**
 * Bakes World Physics 1.0 timeline for «El último golpe» (deterministic 60Hz sim sampled at 30Hz).
 */
export function bakeElUltimoGolpePhysics(gravityY = -9.81): BakedWorldPhysicsTimeline {
  return bakeWorldPhysicsTimeline({
    durationSec: EL_ULTIMO_GOLPE_DURATION_SEC,
    sampleRateHz: 30,
    config: {
      gravityY,
      fixedStepSec: 1 / 60,
      solverIterations: 3,
      bounds: { floorY: 0, minX: -7.4, maxX: 7.4, minZ: -6.4, maxZ: 6.4 },
    },
    bodies: createWarehousePhysicsBodies(),
    impulses: createWarehousePhysicsImpulses(),
  });
}

export interface ProductionAudioBundle {
  masterMix: RenderedMasterMix;
  voiceAssets: Record<string, GeneratedVoiceAsset>;
  visemeMap: Record<string, VoiceVisemeCue[]>;
  schedulePlan: DialogueSchedulePlan;
  scheduledDialogues: ScheduledDialogueEntry[];
  effectiveDurationSec: number;
  validation: ProductionValidationReport;
}

/**
 * Synthesizes EVERY dialogue line FIRST, schedules all 15 turns strictly from real audio
 * durations via Dialogue Engine 2.1 (preventing any accidental overlap), then synthesizes SFX,
 * Foley, Breath, Ambience, and 7-phase Music, mixes all 7 tracks without truncating voices,
 * and runs the Universal Production Validator.
 */
export function synthesizeProductionAudioBundle(
  project: ElUltimoGolpeProject
): ProductionAudioBundle {
  const sr = VOICE_SAMPLE_RATE;
  const clips: MixerClipPlacement[] = [];
  const voiceAssets: Record<string, GeneratedVoiceAsset> = {};
  const visemeMap: Record<string, VoiceVisemeCue[]> = {};

  // 1. Synthesize or load real PCM for all dialogues FIRST (never estimate duration from text)
  const synthEntries: {
    dlg: DialogueCueItem;
    asset: GeneratedVoiceAsset;
    pcm: Float32Array | null;
    pan: number;
  }[] = [];

  for (const dlg of project.dialogues) {
    const profile =
      project.voiceProfiles.find((v) => v.id === dlg.profileId) ??
      BUILT_IN_VOICE_PROFILES[0]!;
    const pan = dlg.speakerRole === 'A' ? -0.18 : 0.18;

    if (dlg.engine === 'imported_audio' && dlg.importedPcm && dlg.importedPcm.length > 0) {
      const pcm = dlg.importedPcm;
      const cueDuration = pcm.length / (dlg.importedSampleRate ?? sr);
      const asset: GeneratedVoiceAsset = {
        requestId: dlg.id,
        characterId: dlg.speakerRole === 'A' ? project.castA : project.castB,
        profileId: profile.id,
        text: dlg.text,
        engine: 'imported_audio',
        sampleRate: dlg.importedSampleRate ?? sr,
        durationSec: cueDuration,
        pcm,
        visemeCues: [],
        lipSyncMethod: 'audio_amplitude_approx',
        exportableToVideo: true,
        honestNotice: 'Audio grabado importado con lip-sync aproximado por amplitud.',
        createdAt: new Date().toISOString(),
      };
      voiceAssets[dlg.id] = asset;
      visemeMap[dlg.id] = asset.visemeCues;
      synthEntries.push({ dlg, asset, pcm, pan });
    } else {
      const isOriginalRev = project.productionRevision === 'original_v1';
      const voiceEngineId: VoiceEngineProviderId =
        isOriginalRev
          ? 'formant_es_mx_v1'
          : dlg.engine === 'formant_es_mx_v1'
            ? 'formant_es_mx_v1'
            : 'formant_es_mx';

      const asset = synthesizeSpanishFormantVoice(
        {
          id: dlg.id,
          characterId: dlg.speakerRole === 'A' ? project.castA : project.castB,
          profileId: profile.id,
          text: dlg.text,
          engine: voiceEngineId,
          emotion: dlg.emotion,
          speed: dlg.speed,
          pitchShiftSemitones: dlg.pitchShiftSemitones,
          volume: dlg.volume,
          reactionEffect: dlg.reactionEffect,
        },
        profile
      );
      voiceAssets[dlg.id] = asset;
      visemeMap[dlg.id] = asset.visemeCues;
      synthEntries.push({ dlg, asset, pcm: asset.pcm ?? null, pan });
    }
  }

  // 1b. Schedule all dialogues sequentially from REAL PCM durations (Dialogue Engine 2.1)
  const schedulePlan = scheduleDialogueConversation(
    synthEntries.map(({ dlg, asset, pcm, pan }) => ({
      id: dlg.id,
      characterId: dlg.speakerRole === 'A' ? project.castA : project.castB,
      characterName: dlg.speakerLabel,
      profileId: dlg.profileId,
      text: dlg.text,
      emotion: dlg.emotion,
      audioPcm: pcm,
      sampleRate: asset.sampleRate || sr,
      measuredDurationSec: asset.durationSec,
      requestedStartSec: dlg.startSec,
      pauseAfterSec: 0.28,
      allowOverlap: Boolean(dlg.allowOverlap),
      pan,
      visemes: asset.visemeCues,
    })),
    {
      baseDurationSec: project.durationSec,
      defaultPauseSec: 0.28,
      minGapSec: 0.22,
      tailPaddingSec: 3.5,
    }
  );

  const scheduledMap = new Map(schedulePlan.entries.map((e) => [e.id, e]));
  for (const { dlg, pcm, pan } of synthEntries) {
    const sched = scheduledMap.get(dlg.id);
    if (pcm && pcm.length > 0 && sched) {
      clips.push({
        id: `mix-${dlg.id}`,
        trackId: 'dialogos',
        startSec: sched.startSec,
        mono: pcm,
        gain: dlg.volume,
        pan,
      });
    }
  }

  const effectiveDurationSec = Math.max(project.durationSec, schedulePlan.requiredDurationSec);
  const timeScaleRatio = effectiveDurationSec / Math.max(1, project.durationSec);

  // 2. SFX, Foley, Breathing & Ambience (Sound Engine 1.1)
  for (const sfx of EL_ULTIMO_GOLPE_SOUND_CUES) {
    const scaledStart =
      timeScaleRatio > 1.005 ? Number((sfx.timeSec * timeScaleRatio).toFixed(3)) : sfx.timeSec;
    const pcm = synthesizeSoundEffect({
      id: sfx.effectId,
      sampleRate: sr,
      durationSec: sfx.durationSec,
      pitch: sfx.pitch ?? 1.0,
      variantSeed: sfx.variantSeed ?? 1,
      intensity: 1.0,
    });
    clips.push({
      id: sfx.id,
      trackId: sfx.trackId,
      startSec: scaledStart,
      mono: pcm,
      gain: sfx.gain,
      pan: sfx.pan ?? 0,
    });
  }

  // 3. Procedural Cinematic Score extended cleanly if dialogues expanded total duration
  const scaledMusicPlan: MusicSectionCue[] = project.musicPlan.map((sec, idx) => {
    const isLast = idx === project.musicPlan.length - 1;
    if (timeScaleRatio <= 1.005) return sec;
    return {
      ...sec,
      startSec: Number((sec.startSec * timeScaleRatio).toFixed(2)),
      endSec: isLast
        ? effectiveDurationSec
        : Number((sec.endSec * timeScaleRatio).toFixed(2)),
    };
  });

  const isOriginalRev = project.productionRevision === 'original_v1';
  const music =
    project.customMusicComposition && !isOriginalRev
      ? renderMusicStudioComposition(
          { ...project.customMusicComposition, durationSec: effectiveDurationSec },
          sr
        )
      : renderCinematicMusicTrack({
          durationSec: effectiveDurationSec,
          sampleRate: sr,
          sections: scaledMusicPlan,
          masterGain: 0.68,
          engineVersion: isOriginalRev ? 'v1' : 'v1_1',
        });
  clips.push({
    id: 'mix-music-master',
    trackId: 'musica',
    startSec: 0,
    left: music.left,
    right: music.right,
    gain: 1.0,
    pan: 0,
  });

  // 4. Master 7-track mix with auto-ducking & auto-expansion guard (Audio Mixer 1.1)
  const masterMix = renderAudioMasterMix({
    durationSec: effectiveDurationSec,
    sampleRate: sr,
    config: project.mixerConfig,
    clips,
    autoExpandForDialogues: true,
  });

  // 5. Universal Production Validator pre-export integrity check
  const validation = validateProductionBeforeExport({
    projectId: project.id,
    projectTitle: project.title,
    durationSec: masterMix.durationSec,
    dialogues: schedulePlan.entries,
    subtitles: schedulePlan.subtitleCues,
    mixerClips: clips,
    mixerSampleRate: sr,
    requiredResourceIds: [
      { id: project.castA, label: `Personaje A (${project.castA})`, present: true },
      { id: project.castB, label: `Personaje B (${project.castB})`, present: true },
    ],
  });

  return {
    masterMix,
    voiceAssets,
    visemeMap,
    schedulePlan,
    scheduledDialogues: schedulePlan.entries,
    effectiveDurationSec: masterMix.durationSec,
    validation,
  };
}

/**
 * Exports «El último golpe» as a portable ANIMA 3D Studio v2 JSON package (honestly tagged as
 * structured bundle pending real import verification inside ANIMA 3D Studio).
 */
export function exportElUltimoGolpeAnimaBundle(project: ElUltimoGolpeProject): Record<string, unknown> {
  const actorA = resolveCastCharacterProfile(project.castA);
  const actorB = resolveCastCharacterProfile(project.castB);
  return {
    format: 'anima-3d-studio-production-bundle',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    compatibilityNotice:
      'Paquete estructurado portable generado por Pedro Unified Studio. La compatibilidad total con ANIMA 3D Studio depende de pruebas reales de importación dentro de ANIMA.',
    production: {
      id: project.id,
      title: project.title,
      durationSec: project.durationSec,
      scenes: EL_ULTIMO_GOLPE_SCENES,
      cameraShots: DIRECTOR_CAMERA_SHOTS,
      slowMoWindows: EL_ULTIMO_GOLPE_SLOW_MO_WINDOWS,
      vfxEvents: EL_ULTIMO_GOLPE_VFX_EVENTS,
      soundCues: EL_ULTIMO_GOLPE_SOUND_CUES,
      musicPlan: project.musicPlan,
      dialogues: project.dialogues.map(({ importedPcm: _pcm, ...rest }) => rest),
    },
    cast: [
      { role: 'A', characterId: project.castA, profile: actorA },
      { role: 'B', characterId: project.castB, profile: actorB },
    ],
    physics: {
      engine: 'world-physics-1.0',
      gravityY: project.physicsGravityY,
      bodies: createWarehousePhysicsBodies(),
      impulses: createWarehousePhysicsImpulses(),
    },
  };
}

export function getCastProportions(castId: CastCharacterId): HumanComputedProportions {
  return computeStylizedHumanProportions(resolveCastCharacterProfile(castId));
}
