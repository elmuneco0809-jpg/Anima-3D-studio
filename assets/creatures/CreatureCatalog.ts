import {
  CREATURE_ANIMATION_CONFIG_FORMAT,
  CREATURE_ANIMATION_CONFIG_SCHEMA_VERSION,
  CREATURE_CONFIG_FORMAT,
  CREATURE_CONFIG_SCHEMA_VERSION,
  clampNum,
  cloneCreatureConfig,
  createDefaultAnimationConfig,
  createDefaultBehaviorConfig,
  createDefaultFaceControls,
  createDefaultTransformationConfig,
  createDefaultVfxConfig,
  createDefaultZombificationConfig,
  generateCreatureId,
  makeShortCreatureName,
  sanitizeHexColor,
  type CreatureAnatomyConfig,
  type CreatureAnimationId,
  type CreatureAttachmentItem,
  type CreatureCategoryId,
  type CreatureConfig,
  type CreatureMaterialConfig,
  type CreatureSpeciesId,
  type CreatureStageId,
  type CreatureTemplateId,
  type ZombifiedHumanSnapshot,
} from './CreatureConfig';
import { ANIMA_CHARACTERS_CATALOG } from '../characters/animaCharactersData';
import type { CharacterConfig } from '../characters/characterConfig';

export interface CreatureSpeciesPreset {
  id: CreatureSpeciesId;
  name: string;
  shortName: string;
  category: CreatureCategoryId;
  template: CreatureTemplateId;
  description: string;
  silhouetteTag:
    | 'zombie'
    | 'skeleton_human'
    | 'skeleton_canine'
    | 'skeleton_alien'
    | 'elongated'
    | 'forest_stalker'
    | 'faceless'
    | 'pale_crawler'
    | 'giant'
    | 'werewolf'
    | 'quadruped_beast'
    | 'mutant'
    | 'reptilian'
    | 'insectoid'
    | 'ghost'
    | 'shadow'
    | 'luminous'
    | 'floating_orb'
    | 'alien_grey'
    | 'alien_multiarm'
    | 'alien_quadruped';
  useHumanoidFaceRig: boolean;
  anatomy: CreatureAnatomyConfig;
  material: CreatureMaterialConfig;
  defaultAttachments: Omit<CreatureAttachmentItem, 'id'>[];
  defaultAnimation: CreatureAnimationId;
  supportedAnimations: readonly CreatureAnimationId[];
  defaultStage: CreatureStageId;
  defaultVfx?: Partial<Record<'humo_oscuro' | 'niebla' | 'particulas_flotantes' | 'emision_luminosa' | 'distorsion_estilizada' | 'transparencia_variable' | 'pulsaciones_luz' | 'rastros_espectrales', { intensity: number; color?: string }>>;
}

const ZOMBIE_ANIMS: readonly CreatureAnimationId[] = [
  'tambalear',
  'caminar_lento',
  'caminar_irregular',
  'arrastrar_pierna',
  'extender_brazos',
  'arrastrarse',
  'levantarse_suelo',
  'correr_irregular',
  'temblar',
  'respirar_agitado',
  'girar_cabeza',
  'caer',
  'levantarse',
  'postura_amenazante',
];

const SKELETON_ANIMS: readonly CreatureAnimationId[] = [
  'caminar_lento',
  'caminar_irregular',
  'girar_articulaciones',
  'caer',
  'desmontarse',
  'reconstruirse',
  'levantarse_suelo',
  'acechar',
  'temblar',
  'postura_amenazante',
  'inmovil',
];

const HUMANOID_HORROR_ANIMS: readonly CreatureAnimationId[] = [
  'acechar',
  'caminar_lento',
  'caminar_irregular',
  'correr',
  'agachado',
  'gatear',
  'girar_cabeza',
  'respirar_agitado',
  'temblar',
  'contorsionarse',
  'aparecer',
  'desaparecer',
  'postura_amenazante',
  'inmovil',
];

const BEAST_ANIMS: readonly CreatureAnimationId[] = [
  'acechar',
  'caminar_cuatro_patas',
  'correr',
  'saltar',
  'rugir',
  'postura_defensiva',
  'agachado',
  'respirar_agitado',
  'postura_amenazante',
  'caminar_lento',
];

const SUPERNATURAL_ANIMS: readonly CreatureAnimationId[] = [
  'flotar',
  'desplazar_silencio',
  'desvanecerse',
  'materializarse',
  'oscilar',
  'emitir_particulas',
  'aparecer',
  'desaparecer',
  'acechar',
  'girar_cabeza',
  'inmovil',
];

const ALIEN_ANIMS: readonly CreatureAnimationId[] = [
  'observar_objetivo',
  'caminar_lento',
  'extremidades_independientes',
  'interactuar_objeto',
  'acechar',
  'girar_cabeza',
  'correr',
  'postura_amenazante',
  'inmovil',
];

export const CREATURE_CATALOG: readonly CreatureSpeciesPreset[] = [
  // ── 1. ZOMBIS E INFECTADOS (5) ─────────────────────────────────────────────
  {
    id: 'zombi_clasico',
    name: 'Zombi clásico',
    shortName: 'Zombi',
    category: 'zombis',
    template: 'bipedo_humanoide',
    description: 'Paso tambaleante, piel grisácea y brazos extendidos.',
    silhouetteTag: 'zombie',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 1.74, build: 0.96, bodyLength: 1.0, headScale: 1.02, neckLength: 1.0,
      shoulderWidth: 0.98, armLength: 1.08, legLength: 0.98, fingerLength: 1.12,
      spineCurvature: 0.42, postureLean: 0.34, jawSize: 1.04, eyeSize: 1.02, eyeSpacing: 1.0, tailLength: 0,
    },
    material: {
      type: 'piel_agrietada', primaryColor: '#8d9b85', secondaryColor: '#4c5449',
      accentColor: '#5b564b', eyeColor: '#d9e3c8', emissionColor: '#a3b18a',
      emissionIntensity: 0, eyeGlowIntensity: 0.15, opacity: 1, roughness: 0.88,
    },
    defaultAttachments: [],
    defaultAnimation: 'tambalear',
    supportedAnimations: ZOMBIE_ANIMS,
    defaultStage: 'pasillo_laboratorio',
  },
  {
    id: 'infectado_reciente',
    name: 'Infectado reciente',
    shortName: 'Reciente',
    category: 'zombis',
    template: 'bipedo_humanoide',
    description: 'Etapa temprana con ojeras marcadas, palidez y temblor.',
    silhouetteTag: 'zombie',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 1.76, build: 1.0, bodyLength: 1.0, headScale: 1.0, neckLength: 1.0,
      shoulderWidth: 1.0, armLength: 1.02, legLength: 1.0, fingerLength: 1.04,
      spineCurvature: 0.22, postureLean: 0.18, jawSize: 1.0, eyeSize: 1.04, eyeSpacing: 1.0, tailLength: 0,
    },
    material: {
      type: 'piel_palida', primaryColor: '#b9bfae', secondaryColor: '#56645a',
      accentColor: '#5c6670', eyeColor: '#c9d4ba', emissionColor: '#94a3b8',
      emissionIntensity: 0, eyeGlowIntensity: 0.1, opacity: 1, roughness: 0.78,
    },
    defaultAttachments: [],
    defaultAnimation: 'caminar_irregular',
    supportedAnimations: ZOMBIE_ANIMS,
    defaultStage: 'pasillo_laboratorio',
  },
  {
    id: 'infectado_deteriorado',
    name: 'Infectado deteriorado',
    shortName: 'Deteriorado',
    category: 'zombis',
    template: 'bipedo_humanoide',
    description: 'Postura muy encorvada, piel agrietada y placas óseas expuestas.',
    silhouetteTag: 'zombie',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 1.68, build: 0.82, bodyLength: 1.04, headScale: 1.04, neckLength: 1.15,
      shoulderWidth: 0.9, armLength: 1.16, legLength: 0.94, fingerLength: 1.25,
      spineCurvature: 0.68, postureLean: 0.48, jawSize: 1.1, eyeSize: 1.08, eyeSpacing: 1.02, tailLength: 0,
    },
    material: {
      type: 'piel_agrietada', primaryColor: '#767a69', secondaryColor: '#3f3d36',
      accentColor: '#4c463f', eyeColor: '#e2e8d0', emissionColor: '#84cc16',
      emissionIntensity: 0.05, eyeGlowIntensity: 0.35, opacity: 1, roughness: 0.93,
    },
    defaultAttachments: [
      { type: 'protuberancias', anchor: 'hombros', size: 0.78, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#61574c', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'arrastrar_pierna',
    supportedAnimations: ZOMBIE_ANIMS,
    defaultStage: 'habitacion_abandonada',
  },
  {
    id: 'infectado_corredor',
    name: 'Infectado corredor',
    shortName: 'Corredor',
    category: 'zombis',
    template: 'bipedo_humanoide',
    description: 'Ágil, inclinado hacia adelante con zancada frenética.',
    silhouetteTag: 'zombie',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 1.72, build: 0.84, bodyLength: 1.06, headScale: 0.96, neckLength: 1.12,
      shoulderWidth: 0.94, armLength: 1.14, legLength: 1.12, fingerLength: 1.22,
      spineCurvature: 0.52, postureLean: 0.54, jawSize: 1.12, eyeSize: 1.06, eyeSpacing: 0.98, tailLength: 0,
    },
    material: {
      type: 'piel_humeda', primaryColor: '#8c897d', secondaryColor: '#4a3d39',
      accentColor: '#3b4248', eyeColor: '#f87171', emissionColor: '#ef4444',
      emissionIntensity: 0, eyeGlowIntensity: 0.5, opacity: 1, roughness: 0.38,
    },
    defaultAttachments: [
      { type: 'garras', anchor: 'manos', size: 0.85, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#2b2524', symmetrical: true, count: 3 },
    ],
    defaultAnimation: 'correr_irregular',
    supportedAnimations: ZOMBIE_ANIMS,
    defaultStage: 'pasillo_laboratorio',
  },
  {
    id: 'infectado_cuadrupedo',
    name: 'Infectado cuadrúpedo',
    shortName: 'Cuadrúpedo',
    category: 'zombis',
    template: 'cuadrupedo',
    description: 'Acechador infectado que corre y gatea en cuatro extremidades.',
    silhouetteTag: 'pale_crawler',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 1.18, build: 0.84, bodyLength: 1.26, headScale: 1.06, neckLength: 1.25,
      shoulderWidth: 0.96, armLength: 1.22, legLength: 1.18, fingerLength: 1.32,
      spineCurvature: 0.58, postureLean: 0.42, jawSize: 1.16, eyeSize: 1.12, eyeSpacing: 1.04, tailLength: 0,
    },
    material: {
      type: 'piel_agrietada', primaryColor: '#919082', secondaryColor: '#4a4a42',
      accentColor: '#393733', eyeColor: '#d9f99d', emissionColor: '#a3e635',
      emissionIntensity: 0.04, eyeGlowIntensity: 0.45, opacity: 1, roughness: 0.88,
    },
    defaultAttachments: [
      { type: 'espinas_dorsales', anchor: 'torso_espalda', size: 0.72, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#5c554c', symmetrical: false, count: 4 },
    ],
    defaultAnimation: 'caminar_cuatro_patas',
    supportedAnimations: [...BEAST_ANIMS, 'arrastrarse', 'gatear'],
    defaultStage: 'habitacion_abandonada',
  },

  // ── 2. ESQUELETOS (3) ──────────────────────────────────────────────────────
  {
    id: 'esqueleto_humano',
    name: 'Esqueleto humano',
    shortName: 'Esqueleto',
    category: 'esqueletos',
    template: 'bipedo_humanoide',
    description: 'Caja torácica, vértebras, cráneo articulado y desmontaje estilizado.',
    silhouetteTag: 'skeleton_human',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 1.76, build: 0.78, bodyLength: 1.0, headScale: 1.02, neckLength: 1.12,
      shoulderWidth: 0.96, armLength: 1.04, legLength: 1.04, fingerLength: 1.16,
      spineCurvature: 0.16, postureLean: 0.08, jawSize: 1.04, eyeSize: 1.22, eyeSpacing: 1.0, tailLength: 0,
    },
    material: {
      type: 'hueso', primaryColor: '#e5decb', secondaryColor: '#b7ae99',
      accentColor: '#8f8674', eyeColor: '#38bdf8', emissionColor: '#38bdf8',
      emissionIntensity: 0.06, eyeGlowIntensity: 0.4, opacity: 1, roughness: 0.72,
    },
    defaultAttachments: [],
    defaultAnimation: 'caminar_lento',
    supportedAnimations: SKELETON_ANIMS,
    defaultStage: 'habitacion_abandonada',
  },
  {
    id: 'esqueleto_canino',
    name: 'Esqueleto canino',
    shortName: 'Esq. canino',
    category: 'esqueletos',
    template: 'cuadrupedo',
    description: 'Sabueso óseo cuadrúpedo con costillas y cola vertebral.',
    silhouetteTag: 'skeleton_canine',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 0.98, build: 0.8, bodyLength: 1.28, headScale: 1.05, neckLength: 1.18,
      shoulderWidth: 0.88, armLength: 1.06, legLength: 1.08, fingerLength: 1.1,
      spineCurvature: 0.14, postureLean: 0.08, jawSize: 1.22, eyeSize: 1.18, eyeSpacing: 0.96, tailLength: 0.95,
    },
    material: {
      type: 'hueso', primaryColor: '#dfd6c2', secondaryColor: '#a89f8b',
      accentColor: '#7d7565', eyeColor: '#fb923c', emissionColor: '#f97316',
      emissionIntensity: 0.05, eyeGlowIntensity: 0.55, opacity: 1, roughness: 0.74,
    },
    defaultAttachments: [
      { type: 'colmillos', anchor: 'mandibula', size: 0.85, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#f3eee2', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'caminar_cuatro_patas',
    supportedAnimations: [...SKELETON_ANIMS, 'caminar_cuatro_patas', 'correr', 'rugir'],
    defaultStage: 'bosque_nocturno',
  },
  {
    id: 'esqueleto_ficticio',
    name: 'Esqueleto humanoide ficticio',
    shortName: 'Esq. ficticio',
    category: 'esqueletos',
    template: 'bipedo_humanoide',
    description: 'Cráneo alargado, cuernos óseos y proporciones ancestrales.',
    silhouetteTag: 'skeleton_alien',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 2.08, build: 0.76, bodyLength: 1.14, headScale: 1.12, neckLength: 1.32,
      shoulderWidth: 1.12, armLength: 1.3, legLength: 1.18, fingerLength: 1.48,
      spineCurvature: 0.24, postureLean: 0.16, jawSize: 1.18, eyeSize: 1.32, eyeSpacing: 1.14, tailLength: 0.85,
    },
    material: {
      type: 'hueso', primaryColor: '#d7d1c5', secondaryColor: '#8d8780',
      accentColor: '#5b5652', eyeColor: '#a855f7', emissionColor: '#a855f7',
      emissionIntensity: 0.12, eyeGlowIntensity: 0.8, opacity: 1, roughness: 0.65,
    },
    defaultAttachments: [
      { type: 'cuernos', anchor: 'cabeza', size: 1.15, pitchDeg: -10, yawDeg: 0, rollDeg: 0, color: '#cbc4b4', symmetrical: true, count: 2 },
      { type: 'espinas_dorsales', anchor: 'torso_espalda', size: 0.9, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#cfc8b8', symmetrical: false, count: 5 },
    ],
    defaultAnimation: 'girar_articulaciones',
    supportedAnimations: SKELETON_ANIMS,
    defaultStage: 'habitacion_abandonada',
  },

  // ── 3. CRIATURAS HUMANOIDES (5) ────────────────────────────────────────────
  {
    id: 'humanoide_alargado',
    name: 'Humanoide de extremidades alargadas',
    shortName: 'Alargado',
    category: 'humanoides',
    template: 'bipedo_humanoide',
    description: 'Silueta alta y esbelta con brazos y dedos descomunalmente largos.',
    silhouetteTag: 'elongated',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 2.38, build: 0.64, bodyLength: 1.16, headScale: 0.92, neckLength: 1.48,
      shoulderWidth: 0.88, armLength: 1.62, legLength: 1.38, fingerLength: 1.85,
      spineCurvature: 0.32, postureLean: 0.22, jawSize: 1.06, eyeSize: 0.86, eyeSpacing: 1.08, tailLength: 0,
    },
    material: {
      type: 'piel_palida', primaryColor: '#c9c8c2', secondaryColor: '#565963',
      accentColor: '#2c303a', eyeColor: '#18181b', emissionColor: '#94a3b8',
      emissionIntensity: 0, eyeGlowIntensity: 0.1, opacity: 1, roughness: 0.82,
    },
    defaultAttachments: [
      { type: 'garras', anchor: 'manos', size: 1.18, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#27272a', symmetrical: true, count: 3 },
    ],
    defaultAnimation: 'acechar',
    supportedAnimations: HUMANOID_HORROR_ANIMS,
    defaultStage: 'bosque_nocturno',
  },
  {
    id: 'acechador_bosque',
    name: 'Acechador del bosque',
    shortName: 'Acechador',
    category: 'humanoides',
    template: 'bipedo_humanoide',
    description: 'Depredador forestal con cornamenta, piel corteza y ojos ámbar.',
    silhouetteTag: 'forest_stalker',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 2.18, build: 0.88, bodyLength: 1.12, headScale: 1.04, neckLength: 1.24,
      shoulderWidth: 1.18, armLength: 1.38, legLength: 1.22, fingerLength: 1.55,
      spineCurvature: 0.44, postureLean: 0.32, jawSize: 1.15, eyeSize: 1.15, eyeSpacing: 1.12, tailLength: 0.45,
    },
    material: {
      type: 'piel_agrietada', primaryColor: '#48453d', secondaryColor: '#2d332a',
      accentColor: '#695c48', eyeColor: '#f59e0b', emissionColor: '#f59e0b',
      emissionIntensity: 0.08, eyeGlowIntensity: 0.9, opacity: 1, roughness: 0.92,
    },
    defaultAttachments: [
      { type: 'cuernos', anchor: 'cabeza', size: 1.45, pitchDeg: -8, yawDeg: 0, rollDeg: 0, color: '#6b5e4e', symmetrical: true, count: 2 },
      { type: 'espinas_dorsales', anchor: 'torso_espalda', size: 0.92, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#3b372f', symmetrical: false, count: 5 },
      { type: 'garras', anchor: 'manos', size: 1.12, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#1f1d1a', symmetrical: true, count: 3 },
    ],
    defaultAnimation: 'acechar',
    supportedAnimations: HUMANOID_HORROR_ANIMS,
    defaultStage: 'bosque_nocturno',
    defaultVfx: { niebla: { intensity: 0.55, color: '#64748b' } },
  },
  {
    id: 'criatura_sin_rostro',
    name: 'Criatura sin rostro',
    shortName: 'Sin rostro',
    category: 'humanoides',
    template: 'bipedo_humanoide',
    description: 'Figura estilizada y perturbadora con cráneo liso sin facciones.',
    silhouetteTag: 'faceless',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 2.08, build: 0.74, bodyLength: 1.08, headScale: 1.06, neckLength: 1.32,
      shoulderWidth: 0.96, armLength: 1.34, legLength: 1.24, fingerLength: 1.5,
      spineCurvature: 0.14, postureLean: 0.12, jawSize: 0.85, eyeSize: 0.5, eyeSpacing: 1.0, tailLength: 0,
    },
    material: {
      type: 'piel_palida', primaryColor: '#e4e1db', secondaryColor: '#202229',
      accentColor: '#16181f', eyeColor: '#e4e1db', emissionColor: '#e2e8f0',
      emissionIntensity: 0.04, eyeGlowIntensity: 0, opacity: 1, roughness: 0.65,
    },
    defaultAttachments: [
      { type: 'tentaculos', anchor: 'torso_espalda', size: 1.15, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#1b1d24', symmetrical: true, count: 4 },
    ],
    defaultAnimation: 'girar_cabeza',
    supportedAnimations: HUMANOID_HORROR_ANIMS,
    defaultStage: 'pasillo_laboratorio',
  },
  {
    id: 'humanoide_palido',
    name: 'Humanoide pálido',
    shortName: 'Pálido',
    category: 'humanoides',
    template: 'bipedo_humanoide',
    description: 'Entidad cavernícola pálida, encorvada y de movimientos nerviosos.',
    silhouetteTag: 'pale_crawler',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 1.62, build: 0.72, bodyLength: 1.02, headScale: 1.08, neckLength: 1.18,
      shoulderWidth: 0.86, armLength: 1.28, legLength: 1.02, fingerLength: 1.42,
      spineCurvature: 0.72, postureLean: 0.52, jawSize: 1.12, eyeSize: 1.24, eyeSpacing: 1.1, tailLength: 0,
    },
    material: {
      type: 'piel_humeda', primaryColor: '#d7dad5', secondaryColor: '#8e9691',
      accentColor: '#69706d', eyeColor: '#eef2ff', emissionColor: '#cbd5e1',
      emissionIntensity: 0.05, eyeGlowIntensity: 0.6, opacity: 1, roughness: 0.34,
    },
    defaultAttachments: [
      { type: 'orejas_puntiagudas', anchor: 'cabeza', size: 1.08, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#cfd3ce', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'agachado',
    supportedAnimations: HUMANOID_HORROR_ANIMS,
    defaultStage: 'habitacion_abandonada',
  },
  {
    id: 'gigante',
    name: 'Gigante',
    shortName: 'Gigante',
    category: 'humanoides',
    template: 'bipedo_humanoide',
    description: 'Coloso humanoide de 2.85 m, espalda masiva y paso pesado.',
    silhouetteTag: 'giant',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 2.85, build: 1.48, bodyLength: 1.16, headScale: 0.86, neckLength: 0.76,
      shoulderWidth: 1.52, armLength: 1.24, legLength: 1.08, fingerLength: 1.22,
      spineCurvature: 0.34, postureLean: 0.2, jawSize: 1.38, eyeSize: 0.85, eyeSpacing: 1.08, tailLength: 0,
    },
    material: {
      type: 'piel_agrietada', primaryColor: '#7f7870', secondaryColor: '#4c4640',
      accentColor: '#5c5246', eyeColor: '#f97316', emissionColor: '#ea580c',
      emissionIntensity: 0, eyeGlowIntensity: 0.35, opacity: 1, roughness: 0.9,
    },
    defaultAttachments: [
      { type: 'placas_oseas', anchor: 'hombros', size: 1.32, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#9c9284', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'caminar_lento',
    supportedAnimations: HUMANOID_HORROR_ANIMS,
    defaultStage: 'bosque_nocturno',
  },

  // ── 4. BESTIAS Y MUTANTES (5) ──────────────────────────────────────────────
  {
    id: 'hombre_lobo',
    name: 'Hombre lobo',
    shortName: 'Hombre lobo',
    category: 'bestias',
    template: 'bipedo_humanoide',
    description: 'Licántropo erguido con hocico lupino, pelaje oscuro, garras y cola.',
    silhouetteTag: 'werewolf',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 2.16, build: 1.28, bodyLength: 1.12, headScale: 1.14, neckLength: 0.96,
      shoulderWidth: 1.36, armLength: 1.26, legLength: 1.12, fingerLength: 1.42,
      spineCurvature: 0.38, postureLean: 0.28, jawSize: 1.46, eyeSize: 1.08, eyeSpacing: 1.04, tailLength: 1.15,
    },
    material: {
      type: 'pelaje', primaryColor: '#3f3834', secondaryColor: '#26211f',
      accentColor: '#695d54', eyeColor: '#f59e0b', emissionColor: '#f59e0b',
      emissionIntensity: 0.04, eyeGlowIntensity: 0.85, opacity: 1, roughness: 0.95,
    },
    defaultAttachments: [
      { type: 'orejas_puntiagudas', anchor: 'cabeza', size: 1.25, pitchDeg: 8, yawDeg: 0, rollDeg: 0, color: '#3a332f', symmetrical: true, count: 2 },
      { type: 'colmillos', anchor: 'mandibula', size: 1.08, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#f2ece0', symmetrical: true, count: 2 },
      { type: 'garras', anchor: 'manos', size: 1.2, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#1c1917', symmetrical: true, count: 3 },
    ],
    defaultAnimation: 'rugir',
    supportedAnimations: [...BEAST_ANIMS, 'caminar_lento'],
    defaultStage: 'bosque_nocturno',
  },
  {
    id: 'bestia_cuadrupeda',
    name: 'Bestia cuadrúpeda',
    shortName: 'Bestia 4P',
    category: 'bestias',
    template: 'cuadrupedo',
    description: 'Depredador cuadrúpedo musculoso con espinas dorsales y galope feroz.',
    silhouetteTag: 'quadruped_beast',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 1.28, build: 1.24, bodyLength: 1.38, headScale: 1.18, neckLength: 1.05,
      shoulderWidth: 1.28, armLength: 1.12, legLength: 1.18, fingerLength: 1.3,
      spineCurvature: 0.22, postureLean: 0.14, jawSize: 1.48, eyeSize: 1.05, eyeSpacing: 1.06, tailLength: 1.25,
    },
    material: {
      type: 'pelaje', primaryColor: '#352e2d', secondaryColor: '#1f1b1c',
      accentColor: '#6b453e', eyeColor: '#ef4444', emissionColor: '#ef4444',
      emissionIntensity: 0.06, eyeGlowIntensity: 0.9, opacity: 1, roughness: 0.88,
    },
    defaultAttachments: [
      { type: 'cuernos', anchor: 'cabeza', size: 1.1, pitchDeg: -14, yawDeg: 0, rollDeg: 0, color: '#272020', symmetrical: true, count: 2 },
      { type: 'espinas_dorsales', anchor: 'torso_espalda', size: 1.0, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#2b2424', symmetrical: false, count: 6 },
      { type: 'colmillos', anchor: 'mandibula', size: 1.15, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#eee7d8', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'correr',
    supportedAnimations: BEAST_ANIMS,
    defaultStage: 'bosque_nocturno',
  },
  {
    id: 'mutante_humanoide',
    name: 'Mutante humanoide',
    shortName: 'Mutante',
    category: 'bestias',
    template: 'bipedo_humanoide',
    description: 'Asimetría corporal, protuberancias orgánicas y mandíbula sobredimensionada.',
    silhouetteTag: 'mutant',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 1.98, build: 1.26, bodyLength: 1.08, headScale: 1.06, neckLength: 0.9,
      shoulderWidth: 1.32, armLength: 1.28, legLength: 1.04, fingerLength: 1.35,
      spineCurvature: 0.5, postureLean: 0.34, jawSize: 1.34, eyeSize: 1.16, eyeSpacing: 1.12, tailLength: 0,
    },
    material: {
      type: 'piel_humeda', primaryColor: '#7c766d', secondaryColor: '#584448',
      accentColor: '#967c6a', eyeColor: '#bef264', emissionColor: '#84cc16',
      emissionIntensity: 0.14, eyeGlowIntensity: 0.75, opacity: 1, roughness: 0.34,
    },
    defaultAttachments: [
      { type: 'protuberancias', anchor: 'hombros', size: 1.2, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#6b4f52', symmetrical: false, count: 3 },
      { type: 'ojos_adicionales', anchor: 'cabeza', size: 0.92, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#bef264', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'postura_amenazante',
    supportedAnimations: [...HUMANOID_HORROR_ANIMS, 'rugir'],
    defaultStage: 'pasillo_laboratorio',
  },
  {
    id: 'criatura_reptiliana',
    name: 'Criatura reptiliana',
    shortName: 'Reptiliana',
    category: 'bestias',
    template: 'bipedo_humanoide',
    description: 'Escamas verdes oscuras, hocico reptiliano, cresta dorsal y cola larga.',
    silhouetteTag: 'reptilian',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 1.92, build: 1.08, bodyLength: 1.14, headScale: 1.06, neckLength: 1.16,
      shoulderWidth: 1.12, armLength: 1.12, legLength: 1.1, fingerLength: 1.32,
      spineCurvature: 0.34, postureLean: 0.26, jawSize: 1.44, eyeSize: 1.14, eyeSpacing: 1.12, tailLength: 1.55,
    },
    material: {
      type: 'piel_reptiliana', primaryColor: '#405e45', secondaryColor: '#283d2c',
      accentColor: '#8f9b63', eyeColor: '#eab308', emissionColor: '#eab308',
      emissionIntensity: 0.04, eyeGlowIntensity: 0.65, opacity: 1, roughness: 0.52,
    },
    defaultAttachments: [
      { type: 'espinas_dorsales', anchor: 'torso_espalda', size: 0.95, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#6b7d53', symmetrical: false, count: 6 },
      { type: 'garras', anchor: 'manos', size: 1.06, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#262b22', symmetrical: true, count: 3 },
    ],
    defaultAnimation: 'acechar',
    supportedAnimations: [...BEAST_ANIMS, 'caminar_lento'],
    defaultStage: 'bosque_nocturno',
  },
  {
    id: 'criatura_insectoide',
    name: 'Criatura insectoide',
    shortName: 'Insectoide',
    category: 'bestias',
    template: 'hexapodo',
    description: 'Exoesqueleto quitinoso, 6 extremidades, antenas y mandíbulas dobles.',
    silhouetteTag: 'insectoid',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 1.65, build: 0.92, bodyLength: 1.32, headScale: 1.08, neckLength: 1.08,
      shoulderWidth: 1.12, armLength: 1.34, legLength: 1.24, fingerLength: 1.4,
      spineCurvature: 0.42, postureLean: 0.32, jawSize: 1.24, eyeSize: 1.45, eyeSpacing: 1.18, tailLength: 0.65,
    },
    material: {
      type: 'quitina', primaryColor: '#2d3740', secondaryColor: '#1a2026',
      accentColor: '#52796f', eyeColor: '#22d3ee', emissionColor: '#06b6d4',
      emissionIntensity: 0.14, eyeGlowIntensity: 0.78, opacity: 1, roughness: 0.3,
    },
    defaultAttachments: [
      { type: 'antenas', anchor: 'cabeza', size: 1.2, pitchDeg: 10, yawDeg: 0, rollDeg: 0, color: '#273038', symmetrical: true, count: 2 },
      { type: 'mandibulas_extra', anchor: 'mandibula', size: 1.08, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#39464f', symmetrical: true, count: 2 },
      { type: 'alas_membranosas', anchor: 'torso_espalda', size: 0.92, pitchDeg: 12, yawDeg: 0, rollDeg: 0, color: '#475569', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'extremidades_independientes',
    supportedAnimations: [...BEAST_ANIMS, 'extremidades_independientes'],
    defaultStage: 'pasillo_laboratorio',
  },

  // ── 5. ENTIDADES SOBRENATURALES (4) ────────────────────────────────────────
  {
    id: 'fantasma',
    name: 'Fantasma',
    shortName: 'Fantasma',
    category: 'sobrenaturales',
    template: 'flotante',
    description: 'Aparición espectral translúcida con sudario flotante y niebla fría.',
    silhouetteTag: 'ghost',
    useHumanoidFaceRig: true,
    anatomy: {
      heightMeters: 1.82, build: 0.86, bodyLength: 1.18, headScale: 1.0, neckLength: 1.08,
      shoulderWidth: 0.94, armLength: 1.14, legLength: 1.0, fingerLength: 1.26,
      spineCurvature: 0.18, postureLean: 0.12, jawSize: 0.96, eyeSize: 1.15, eyeSpacing: 1.0, tailLength: 0,
    },
    material: {
      type: 'transparencia_espectral', primaryColor: '#cfe6f5', secondaryColor: '#8eb5d1',
      accentColor: '#e0f2fe', eyeColor: '#e0f2fe', emissionColor: '#7dd3fc',
      emissionIntensity: 0.48, eyeGlowIntensity: 0.85, opacity: 0.62, roughness: 0.36,
    },
    defaultAttachments: [],
    defaultAnimation: 'flotar',
    supportedAnimations: SUPERNATURAL_ANIMS,
    defaultStage: 'habitacion_abandonada',
    defaultVfx: {
      niebla: { intensity: 0.65, color: '#bae6fd' },
      particulas_flotantes: { intensity: 0.55, color: '#e0f2fe' },
      transparencia_variable: { intensity: 0.5, color: '#bae6fd' },
    },
  },
  {
    id: 'entidad_sombras',
    name: 'Entidad de sombras',
    shortName: 'Sombras',
    category: 'sobrenaturales',
    template: 'flotante',
    description: 'Silueta de humo negro denso con ojos luminosos y zarcillos oscuros.',
    silhouetteTag: 'shadow',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 2.12, build: 0.92, bodyLength: 1.22, headScale: 1.04, neckLength: 1.24,
      shoulderWidth: 1.18, armLength: 1.44, legLength: 1.1, fingerLength: 1.65,
      spineCurvature: 0.24, postureLean: 0.18, jawSize: 1.0, eyeSize: 1.26, eyeSpacing: 1.06, tailLength: 0,
    },
    material: {
      type: 'superficie_oscura', primaryColor: '#13151b', secondaryColor: '#0b0c10',
      accentColor: '#252936', eyeColor: '#f8fafc', emissionColor: '#6366f1',
      emissionIntensity: 0.14, eyeGlowIntensity: 1.0, opacity: 0.86, roughness: 0.9,
    },
    defaultAttachments: [
      { type: 'tentaculos', anchor: 'torso_espalda', size: 1.2, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#111318', symmetrical: true, count: 4 },
    ],
    defaultAnimation: 'materializarse',
    supportedAnimations: SUPERNATURAL_ANIMS,
    defaultStage: 'habitacion_abandonada',
    defaultVfx: {
      humo_oscuro: { intensity: 0.82, color: '#14161f' },
      rastros_espectrales: { intensity: 0.6, color: '#312e81' },
      particulas_flotantes: { intensity: 0.45, color: '#818cf8' },
    },
  },
  {
    id: 'aparicion_luminosa',
    name: 'Aparición luminosa',
    shortName: 'Luminosa',
    category: 'sobrenaturales',
    template: 'flotante',
    description: 'Entidad radiante con pulsaciones de luz y halo bioluminiscente.',
    silhouetteTag: 'luminous',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 1.94, build: 0.82, bodyLength: 1.16, headScale: 1.02, neckLength: 1.18,
      shoulderWidth: 0.98, armLength: 1.2, legLength: 1.0, fingerLength: 1.25,
      spineCurvature: 0.06, postureLean: 0.04, jawSize: 0.9, eyeSize: 1.12, eyeSpacing: 1.0, tailLength: 0,
    },
    material: {
      type: 'bioluminiscencia', primaryColor: '#e0f2fe', secondaryColor: '#7dd3fc',
      accentColor: '#fef08a', eyeColor: '#ffffff', emissionColor: '#38bdf8',
      emissionIntensity: 0.88, eyeGlowIntensity: 1.0, opacity: 0.78, roughness: 0.25,
    },
    defaultAttachments: [
      { type: 'alas_emplumadas', anchor: 'torso_espalda', size: 1.15, pitchDeg: 8, yawDeg: 0, rollDeg: 0, color: '#e0f2fe', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'emitir_particulas',
    supportedAnimations: SUPERNATURAL_ANIMS,
    defaultStage: 'bosque_nocturno',
    defaultVfx: {
      emision_luminosa: { intensity: 0.85, color: '#38bdf8' },
      pulsaciones_luz: { intensity: 0.75, color: '#fef08a' },
      particulas_flotantes: { intensity: 0.78, color: '#bae6fd' },
    },
  },
  {
    id: 'entidad_flotante',
    name: 'Entidad flotante',
    shortName: 'Flotante',
    category: 'sobrenaturales',
    template: 'flotante',
    description: 'Presencia etérea con anillos levitantes y oscilación hipnótica.',
    silhouetteTag: 'floating_orb',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 1.96, build: 0.9, bodyLength: 1.12, headScale: 1.22, neckLength: 1.1,
      shoulderWidth: 1.06, armLength: 1.26, legLength: 0.9, fingerLength: 1.38,
      spineCurvature: 0.1, postureLean: 0.06, jawSize: 0.85, eyeSize: 1.4, eyeSpacing: 1.1, tailLength: 0,
    },
    material: {
      type: 'transparencia_espectral', primaryColor: '#7c6fb0', secondaryColor: '#3d3363',
      accentColor: '#c4b5fd', eyeColor: '#f0abfc', emissionColor: '#a855f7',
      emissionIntensity: 0.52, eyeGlowIntensity: 0.95, opacity: 0.74, roughness: 0.32,
    },
    defaultAttachments: [
      { type: 'ojos_adicionales', anchor: 'torso_pecho', size: 1.1, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#f0abfc', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'oscilar',
    supportedAnimations: SUPERNATURAL_ANIMS,
    defaultStage: 'pasillo_laboratorio',
    defaultVfx: {
      distorsion_estilizada: { intensity: 0.7, color: '#a855f7' },
      particulas_flotantes: { intensity: 0.65, color: '#e9d5ff' },
    },
  },

  // ── 6. EXTRATERRESTRES (3) ─────────────────────────────────────────────────
  {
    id: 'extraterrestre_humanoide',
    name: 'Extraterrestre humanoide',
    shortName: 'Alien gris',
    category: 'extraterrestres',
    template: 'bipedo_humanoide',
    description: 'Visitante grácil de cabeza voluminosa, cuello fino y grandes ojos almendrados.',
    silhouetteTag: 'alien_grey',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 1.58, build: 0.64, bodyLength: 0.98, headScale: 1.42, neckLength: 1.42,
      shoulderWidth: 0.78, armLength: 1.26, legLength: 1.08, fingerLength: 1.62,
      spineCurvature: 0.12, postureLean: 0.08, jawSize: 0.74, eyeSize: 1.82, eyeSpacing: 1.18, tailLength: 0,
    },
    material: {
      type: 'piel_humeda', primaryColor: '#98a39e', secondaryColor: '#6b7571',
      accentColor: '#4c5755', eyeColor: '#0f172a', emissionColor: '#38bdf8',
      emissionIntensity: 0.06, eyeGlowIntensity: 0.25, opacity: 1, roughness: 0.36,
    },
    defaultAttachments: [],
    defaultAnimation: 'observar_objetivo',
    supportedAnimations: ALIEN_ANIMS,
    defaultStage: 'pasillo_laboratorio',
    defaultVfx: {
      pulsaciones_luz: { intensity: 0.35, color: '#38bdf8' },
    },
  },
  {
    id: 'extraterrestre_multibrazos',
    name: 'Extraterrestre de extremidades múltiples',
    shortName: 'Multibrazos',
    category: 'extraterrestres',
    template: 'hexapodo',
    description: 'Ser alienígena bioluminiscente con 4 brazos articulados independientes.',
    silhouetteTag: 'alien_multiarm',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 2.02, build: 0.84, bodyLength: 1.18, headScale: 1.18, neckLength: 1.3,
      shoulderWidth: 1.12, armLength: 1.32, legLength: 1.12, fingerLength: 1.5,
      spineCurvature: 0.16, postureLean: 0.1, jawSize: 0.88, eyeSize: 1.38, eyeSpacing: 1.16, tailLength: 0.4,
    },
    material: {
      type: 'bioluminiscencia', primaryColor: '#3a556a', secondaryColor: '#233442',
      accentColor: '#38bdf8', eyeColor: '#7dd3fc', emissionColor: '#22d3ee',
      emissionIntensity: 0.34, eyeGlowIntensity: 0.9, opacity: 1, roughness: 0.38,
    },
    defaultAttachments: [
      { type: 'antenas', anchor: 'cabeza', size: 1.05, pitchDeg: 6, yawDeg: 0, rollDeg: 0, color: '#38bdf8', symmetrical: true, count: 2 },
      { type: 'ojos_adicionales', anchor: 'cabeza', size: 0.82, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#7dd3fc', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'extremidades_independientes',
    supportedAnimations: ALIEN_ANIMS,
    defaultStage: 'pasillo_laboratorio',
    defaultVfx: {
      particulas_flotantes: { intensity: 0.5, color: '#38bdf8' },
    },
  },
  {
    id: 'alienigena_cuadrupedo',
    name: 'Organismo alienígena cuadrúpedo',
    shortName: 'Alien 4P',
    category: 'extraterrestres',
    template: 'cuadrupedo',
    description: 'Organismo exobiológico cuadrúpedo con cresta craneal y cola látigo.',
    silhouetteTag: 'alien_quadruped',
    useHumanoidFaceRig: false,
    anatomy: {
      heightMeters: 1.24, build: 0.88, bodyLength: 1.46, headScale: 1.14, neckLength: 1.26,
      shoulderWidth: 1.04, armLength: 1.2, legLength: 1.24, fingerLength: 1.38,
      spineCurvature: 0.24, postureLean: 0.14, jawSize: 1.26, eyeSize: 1.2, eyeSpacing: 1.18, tailLength: 1.6,
    },
    material: {
      type: 'quitina', primaryColor: '#29323c', secondaryColor: '#181e26',
      accentColor: '#10b981', eyeColor: '#34d399', emissionColor: '#10b981',
      emissionIntensity: 0.22, eyeGlowIntensity: 0.85, opacity: 1, roughness: 0.26,
    },
    defaultAttachments: [
      { type: 'espinas_dorsales', anchor: 'torso_espalda', size: 0.9, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#10b981', symmetrical: false, count: 5 },
      { type: 'mandibulas_extra', anchor: 'mandibula', size: 0.95, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#334155', symmetrical: true, count: 2 },
    ],
    defaultAnimation: 'acechar',
    supportedAnimations: [...ALIEN_ANIMS, 'caminar_cuatro_patas', 'saltar'],
    defaultStage: 'bosque_nocturno',
  },
];

export function findCreatureSpecies(id: CreatureSpeciesId | string): CreatureSpeciesPreset {
  return CREATURE_CATALOG.find((s) => s.id === id) ?? CREATURE_CATALOG[0];
}

export function getCreaturesByCategory(category: CreatureCategoryId): CreatureSpeciesPreset[] {
  return CREATURE_CATALOG.filter((s) => s.category === category);
}

export function resolveCompatibleCreatureAnimation(
  speciesId: CreatureSpeciesId,
  animId: CreatureAnimationId
): CreatureAnimationId {
  const sp = findCreatureSpecies(speciesId);
  if (sp.supportedAnimations.includes(animId)) return animId;
  return animId;
}

export function createDefaultCreatureConfig(
  speciesId: CreatureSpeciesId = 'zombi_clasico',
  overrides?: Partial<CreatureConfig>
): CreatureConfig {
  const sp = findCreatureSpecies(speciesId);
  const now = Date.now();
  const vfx = createDefaultVfxConfig('movil');
  if (sp.defaultVfx) {
    for (const [k, val] of Object.entries(sp.defaultVfx)) {
      const ch = vfx.channels[k as keyof typeof vfx.channels];
      if (ch && val) {
        ch.enabled = true;
        ch.intensity = val.intensity;
        if (val.color) ch.color = val.color;
      }
    }
  }
  const base: CreatureConfig = {
    format: CREATURE_CONFIG_FORMAT,
    schemaVersion: CREATURE_CONFIG_SCHEMA_VERSION,
    id: generateCreatureId(sp.id),
    name: sp.name,
    shortName: sp.shortName,
    category: sp.category,
    species: sp.id,
    template: sp.template,
    anatomy: { ...sp.anatomy },
    attachments: sp.defaultAttachments.map((a, idx) => ({
      ...a,
      id: `att-${sp.id}-${idx + 1}`,
    })),
    material: { ...sp.material },
    zombification: createDefaultZombificationConfig(),
    face: createDefaultFaceControls(sp.useHumanoidFaceRig),
    animation: createDefaultAnimationConfig(sp.defaultAnimation),
    behavior: createDefaultBehaviorConfig(),
    transformation: createDefaultTransformationConfig(),
    vfx,
    stage: sp.defaultStage,
    audioRef: '',
    createdAt: now,
    updatedAt: now,
  };
  return overrides ? { ...base, ...overrides } : base;
}

export interface ZombifiableHumanSource {
  id: string;
  name: string;
  snapshot: ZombifiedHumanSnapshot;
}

export function listZombifiableHumans(
  customHumans: readonly CharacterConfig[] = []
): ZombifiableHumanSource[] {
  const list: ZombifiableHumanSource[] = [
    {
      id: 'pedro',
      name: 'Pedro',
      snapshot: {
        sourceId: 'pedro',
        sourceName: 'Pedro',
        heightMeters: 1.76,
        baseSkinColor: '#e4b48c',
        hairStyle: 'corto',
        hairColor: '#2c221e',
        shirtColor: '#f97316',
        pantsColor: '#2e3a4d',
        shoesColor: '#3a3430',
        eyeColor: '#2b211c',
      },
    },
  ];

  for (const ch of ANIMA_CHARACTERS_CATALOG) {
    if (ch.kind !== 'human') continue;
    list.push({
      id: ch.id,
      name: ch.name,
      snapshot: {
        sourceId: ch.id,
        sourceName: ch.name,
        heightMeters: ch.heightMeters,
        baseSkinColor: ch.palette.skin,
        hairStyle:
          ch.id === 'elena-adult-f'
            ? 'largo_lacio'
            : ch.id === 'rosa'
              ? 'mono'
              : 'corto',
        hairColor: ch.palette.hair,
        shirtColor: ch.palette.shirt,
        pantsColor: ch.palette.pants,
        shoesColor: ch.palette.shoes,
        eyeColor: '#2d231f',
        isChild: ch.id === 'leo',
        isOlder: ch.id === 'rosa',
      },
    });
  }

  for (const ch of customHumans) {
    list.push({
      id: ch.id,
      name: ch.name,
      snapshot: {
        sourceId: ch.id,
        sourceName: ch.name,
        heightMeters: ch.body.heightMeters,
        baseSkinColor: ch.body.skinColor,
        hairStyle: ch.hair.style,
        hairColor: ch.hair.color,
        shirtColor: ch.clothing.torsoColor,
        pantsColor: ch.clothing.legsColor,
        shoesColor: ch.clothing.footwearColor,
        eyeColor: ch.face.eyeColor,
        isChild: ch.body.template === 'nino' || ch.body.template === 'nina',
        isOlder: ch.body.template === 'adulto_mayor',
      },
    });
  }

  return list;
}

export function createZombifiedCreatureFromHuman(
  source: ZombifiableHumanSource,
  stage: 1 | 2 | 3 = 2
): CreatureConfig {
  const speciesId: CreatureSpeciesId =
    stage === 1
      ? 'infectado_reciente'
      : stage === 2
        ? 'zombi_clasico'
        : 'infectado_deteriorado';
  const cfg = createDefaultCreatureConfig(speciesId);
  const stageFactor = stage === 1 ? 0.36 : stage === 2 ? 0.68 : 0.96;

  cfg.id = generateCreatureId(`zombi-${source.id}`);
  cfg.name = `${source.name} (Infectado E${stage})`;
  cfg.shortName = makeShortCreatureName(`${source.name} Z${stage}`);
  cfg.anatomy.heightMeters = source.snapshot.heightMeters;
  cfg.anatomy.spineCurvature = 0.16 + stageFactor * 0.5;
  cfg.anatomy.postureLean = 0.12 + stageFactor * 0.36;
  cfg.material.type = stage === 1 ? 'piel_palida' : 'piel_agrietada';
  cfg.material.primaryColor =
    stage === 1 ? '#b7beac' : stage === 2 ? '#8f9c86' : '#737c68';
  cfg.material.secondaryColor = source.snapshot.pantsColor;
  cfg.material.accentColor = source.snapshot.shirtColor;
  cfg.material.eyeColor =
    stage === 1 ? '#d4dcc6' : stage === 2 ? '#dce7c8' : '#e2f0a8';
  cfg.material.eyeGlowIntensity = stage === 3 ? 0.42 : stage === 2 ? 0.18 : 0.05;

  cfg.zombification = {
    enabled: true,
    stage,
    paleness: clampNum(0.32 + stageFactor * 0.58, 0, 1, 0.6),
    skinTint: stage === 1 ? '#b6beaa' : stage === 2 ? '#8b9982' : '#6c7763',
    darkCircles: clampNum(0.38 + stageFactor * 0.55, 0, 1, 0.7),
    sickliness: clampNum(0.28 + stageFactor * 0.65, 0, 1, 0.6),
    dirt: clampNum(0.2 + stageFactor * 0.65, 0, 1, 0.5),
    scars: clampNum(0.15 + stageFactor * 0.68, 0, 1, 0.45),
    scrapes: clampNum(0.18 + stageFactor * 0.68, 0, 1, 0.45),
    clothingWear: clampNum(0.22 + stageFactor * 0.66, 0, 1, 0.5),
    eyeAppearance: stage === 1 ? 'inyectado' : stage === 2 ? 'turbio' : 'luminoso',
    hunch: clampNum(0.18 + stageFactor * 0.62, 0, 1, 0.45),
    asymmetry: clampNum(0.16 + stageFactor * 0.58, 0, 1, 0.38),
    intensity: stageFactor,
    sourceSnapshot: { ...source.snapshot },
  };
  cfg.animation.animationId =
    stage === 1 ? 'caminar_irregular' : stage === 2 ? 'tambalear' : 'arrastrar_pierna';
  cfg.animation.asymmetry = cfg.zombification.asymmetry;
  return cfg;
}

export function randomizeCreatureConfig(current?: CreatureConfig): CreatureConfig {
  const sp = CREATURE_CATALOG[Math.floor(Math.random() * CREATURE_CATALOG.length)];
  const cfg = createDefaultCreatureConfig(sp.id);
  const jitter = (v: number, spread: number, min: number, max: number) =>
    Number(clampNum(v + (Math.random() * 2 - 1) * spread, min, max, v).toFixed(2));
  cfg.anatomy.heightMeters = jitter(cfg.anatomy.heightMeters, 0.25, 0.85, 3.0);
  cfg.anatomy.build = jitter(cfg.anatomy.build, 0.2, 0.6, 1.55);
  cfg.anatomy.armLength = jitter(cfg.anatomy.armLength, 0.18, 0.75, 1.75);
  cfg.anatomy.spineCurvature = jitter(cfg.anatomy.spineCurvature, 0.16, 0, 0.9);
  if (current?.stage) cfg.stage = current.stage;
  cfg.name = `${sp.name} #${Math.floor(10 + Math.random() * 89)}`;
  cfg.shortName = makeShortCreatureName(cfg.name, sp.shortName);
  return cfg;
}

export function normalizeCreatureConfig(raw: unknown): CreatureConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const root =
    obj.format === 'anima-creature-bundle' && obj.creature && typeof obj.creature === 'object'
      ? (obj.creature as Record<string, unknown>)
      : obj;

  if (root.format !== CREATURE_CONFIG_FORMAT && typeof root.species !== 'string') {
    return null;
  }

  const sp = findCreatureSpecies(typeof root.species === 'string' ? root.species : 'zombi_clasico');
  const base = createDefaultCreatureConfig(sp.id);
  const rawAnat = (root.anatomy ?? {}) as Record<string, unknown>;
  const rawMat = (root.material ?? {}) as Record<string, unknown>;
  const rawZ = (root.zombification ?? {}) as Record<string, unknown>;
  const rawFace = (root.face ?? {}) as Record<string, unknown>;
  const rawAnim = (root.animation ?? {}) as Record<string, unknown>;
  const rawBeh = (root.behavior ?? {}) as Record<string, unknown>;
  const rawTrans = (root.transformation ?? {}) as Record<string, unknown>;
  const rawVfx = (root.vfx ?? {}) as Record<string, unknown>;

  const name =
    typeof root.name === 'string' && root.name.trim() ? root.name.trim().slice(0, 48) : base.name;
  const template =
    typeof root.template === 'string' &&
    ['bipedo_humanoide', 'cuadrupedo', 'hexapodo', 'serpentino', 'alado', 'flotante'].includes(
      root.template
    )
      ? (root.template as CreatureTemplateId)
      : base.template;

  const attachments: CreatureAttachmentItem[] = Array.isArray(root.attachments)
    ? root.attachments
        .slice(0, 14)
        .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
        .map((a, idx) => ({
          id: typeof a.id === 'string' ? a.id : `att-${idx + 1}`,
          type: (typeof a.type === 'string' ? a.type : 'cuernos') as CreatureAttachmentItem['type'],
          anchor: (typeof a.anchor === 'string'
            ? a.anchor
            : 'cabeza') as CreatureAttachmentItem['anchor'],
          size: clampNum(Number(a.size), 0.35, 2.2, 1.0),
          pitchDeg: clampNum(Number(a.pitchDeg), -90, 90, 0),
          yawDeg: clampNum(Number(a.yawDeg), -180, 180, 0),
          rollDeg: clampNum(Number(a.rollDeg), -90, 90, 0),
          color: sanitizeHexColor(a.color, '#3b3532'),
          symmetrical: Boolean(a.symmetrical),
          count: Math.round(clampNum(Number(a.count), 1, 8, 2)),
        }))
    : base.attachments;

  const normalizedVfx = createDefaultVfxConfig(
    rawVfx.quality === 'equilibrado' || rawVfx.quality === 'alto' ? rawVfx.quality : 'movil'
  );
  if (rawVfx.channels && typeof rawVfx.channels === 'object') {
    for (const [k, v] of Object.entries(rawVfx.channels as Record<string, unknown>)) {
      const target = normalizedVfx.channels[k as keyof typeof normalizedVfx.channels];
      if (target && v && typeof v === 'object') {
        const ch = v as Record<string, unknown>;
        target.enabled = Boolean(ch.enabled);
        target.intensity = clampNum(Number(ch.intensity), 0, 1, target.intensity);
        target.durationSec = clampNum(Number(ch.durationSec), 0.5, 20, target.durationSec);
        target.color = sanitizeHexColor(ch.color, target.color);
      }
    }
  }

  return cloneCreatureConfig({
    ...base,
    id: typeof root.id === 'string' && root.id.trim() ? root.id.trim() : base.id,
    name,
    shortName: makeShortCreatureName(
      typeof root.shortName === 'string' ? root.shortName : name,
      sp.shortName
    ),
    template,
    anatomy: {
      heightMeters: clampNum(Number(rawAnat.heightMeters), 0.75, 3.2, base.anatomy.heightMeters),
      build: clampNum(Number(rawAnat.build), 0.55, 1.65, base.anatomy.build),
      bodyLength: clampNum(Number(rawAnat.bodyLength), 0.7, 1.65, base.anatomy.bodyLength),
      headScale: clampNum(Number(rawAnat.headScale), 0.65, 1.6, base.anatomy.headScale),
      neckLength: clampNum(Number(rawAnat.neckLength), 0.55, 1.85, base.anatomy.neckLength),
      shoulderWidth: clampNum(Number(rawAnat.shoulderWidth), 0.65, 1.65, base.anatomy.shoulderWidth),
      armLength: clampNum(Number(rawAnat.armLength), 0.7, 1.85, base.anatomy.armLength),
      legLength: clampNum(Number(rawAnat.legLength), 0.7, 1.85, base.anatomy.legLength),
      fingerLength: clampNum(Number(rawAnat.fingerLength), 0.7, 2.0, base.anatomy.fingerLength),
      spineCurvature: clampNum(Number(rawAnat.spineCurvature), -0.35, 1.0, base.anatomy.spineCurvature),
      postureLean: clampNum(Number(rawAnat.postureLean), -0.25, 0.85, base.anatomy.postureLean),
      jawSize: clampNum(Number(rawAnat.jawSize), 0.6, 1.65, base.anatomy.jawSize),
      eyeSize: clampNum(Number(rawAnat.eyeSize), 0.45, 1.9, base.anatomy.eyeSize),
      eyeSpacing: clampNum(Number(rawAnat.eyeSpacing), 0.65, 1.45, base.anatomy.eyeSpacing),
      tailLength: clampNum(Number(rawAnat.tailLength), 0, 1.8, base.anatomy.tailLength),
    },
    attachments,
    material: {
      type: (typeof rawMat.type === 'string'
        ? rawMat.type
        : base.material.type) as CreatureMaterialConfig['type'],
      primaryColor: sanitizeHexColor(rawMat.primaryColor, base.material.primaryColor),
      secondaryColor: sanitizeHexColor(rawMat.secondaryColor, base.material.secondaryColor),
      accentColor: sanitizeHexColor(rawMat.accentColor, base.material.accentColor),
      eyeColor: sanitizeHexColor(rawMat.eyeColor, base.material.eyeColor),
      emissionColor: sanitizeHexColor(rawMat.emissionColor, base.material.emissionColor),
      emissionIntensity: clampNum(Number(rawMat.emissionIntensity), 0, 1.5, base.material.emissionIntensity),
      eyeGlowIntensity: clampNum(Number(rawMat.eyeGlowIntensity), 0, 1.5, base.material.eyeGlowIntensity),
      opacity: clampNum(Number(rawMat.opacity), 0.12, 1, base.material.opacity),
      roughness: clampNum(Number(rawMat.roughness), 0.12, 1, base.material.roughness),
    },
    zombification: {
      ...base.zombification,
      enabled: Boolean(rawZ.enabled),
      stage: rawZ.stage === 2 ? 2 : rawZ.stage === 3 ? 3 : 1,
      paleness: clampNum(Number(rawZ.paleness), 0, 1, base.zombification.paleness),
      skinTint: sanitizeHexColor(rawZ.skinTint, base.zombification.skinTint),
      darkCircles: clampNum(Number(rawZ.darkCircles), 0, 1, base.zombification.darkCircles),
      sickliness: clampNum(Number(rawZ.sickliness), 0, 1, base.zombification.sickliness),
      dirt: clampNum(Number(rawZ.dirt), 0, 1, base.zombification.dirt),
      scars: clampNum(Number(rawZ.scars), 0, 1, base.zombification.scars),
      scrapes: clampNum(Number(rawZ.scrapes), 0, 1, base.zombification.scrapes),
      clothingWear: clampNum(Number(rawZ.clothingWear), 0, 1, base.zombification.clothingWear),
      eyeAppearance: (typeof rawZ.eyeAppearance === 'string'
        ? rawZ.eyeAppearance
        : base.zombification.eyeAppearance) as CreatureConfig['zombification']['eyeAppearance'],
      hunch: clampNum(Number(rawZ.hunch), 0, 1, base.zombification.hunch),
      asymmetry: clampNum(Number(rawZ.asymmetry), 0, 1, base.zombification.asymmetry),
      intensity: clampNum(Number(rawZ.intensity), 0, 1, base.zombification.intensity),
      sourceSnapshot:
        rawZ.sourceSnapshot && typeof rawZ.sourceSnapshot === 'object'
          ? { ...(rawZ.sourceSnapshot as ZombifiedHumanSnapshot) }
          : null,
    },
    face: {
      ...base.face,
      useHumanoidFaceRig:
        typeof rawFace.useHumanoidFaceRig === 'boolean'
          ? rawFace.useHumanoidFaceRig
          : base.face.useHumanoidFaceRig,
      expression: (typeof rawFace.expression === 'string'
        ? rawFace.expression
        : base.face.expression) as CreatureConfig['face']['expression'],
      jawOpen: clampNum(Number(rawFace.jawOpen), 0, 1, base.face.jawOpen),
      lipSpread: clampNum(Number(rawFace.lipSpread), -1, 1, base.face.lipSpread),
      lipPucker: clampNum(Number(rawFace.lipPucker), 0, 1, base.face.lipPucker),
      eyeYaw: clampNum(Number(rawFace.eyeYaw), -1, 1, base.face.eyeYaw),
      eyePitch: clampNum(Number(rawFace.eyePitch), -1, 1, base.face.eyePitch),
      independentEyes: Boolean(rawFace.independentEyes),
      eyeYawR: clampNum(Number(rawFace.eyeYawR), -1, 1, base.face.eyeYawR),
      eyePitchR: clampNum(Number(rawFace.eyePitchR), -1, 1, base.face.eyePitchR),
      blink: clampNum(Number(rawFace.blink), 0, 1, base.face.blink),
      roarIntensity: clampNum(Number(rawFace.roarIntensity), 0, 1, base.face.roarIntensity),
      lipSyncEnabled: Boolean(rawFace.lipSyncEnabled),
      lipSyncLevel: clampNum(Number(rawFace.lipSyncLevel), 0, 1, base.face.lipSyncLevel),
      nonHumanoidMandibleFlare: clampNum(
        Number(rawFace.nonHumanoidMandibleFlare),
        0,
        1,
        base.face.nonHumanoidMandibleFlare
      ),
    },
    animation: {
      format: CREATURE_ANIMATION_CONFIG_FORMAT,
      schemaVersion: CREATURE_ANIMATION_CONFIG_SCHEMA_VERSION,
      animationId: (typeof rawAnim.animationId === 'string'
        ? rawAnim.animationId
        : base.animation.animationId) as CreatureAnimationId,
      speed: clampNum(Number(rawAnim.speed), 0.2, 2.5, base.animation.speed),
      intensity: clampNum(Number(rawAnim.intensity), 0.1, 1.5, base.animation.intensity),
      asymmetry: clampNum(Number(rawAnim.asymmetry), 0, 1, base.animation.asymmetry),
      loop: rawAnim.loop !== false,
      audioCueRef: typeof rawAnim.audioCueRef === 'string' ? rawAnim.audioCueRef : '',
    },
    behavior: {
      ...base.behavior,
      mode: (typeof rawBeh.mode === 'string'
        ? rawBeh.mode
        : base.behavior.mode) as CreatureConfig['behavior']['mode'],
      manualControl: Boolean(rawBeh.manualControl),
      manualProgress: clampNum(Number(rawBeh.manualProgress), 0, 1, 0),
      targetX: clampNum(Number(rawBeh.targetX), -8, 8, base.behavior.targetX),
      targetZ: clampNum(Number(rawBeh.targetZ), -8, 8, base.behavior.targetZ),
      soundX: clampNum(Number(rawBeh.soundX), -8, 8, base.behavior.soundX),
      soundZ: clampNum(Number(rawBeh.soundZ), -8, 8, base.behavior.soundZ),
      soundPulseTime: clampNum(Number(rawBeh.soundPulseTime), 0, 30, base.behavior.soundPulseTime),
      speedFactor: clampNum(Number(rawBeh.speedFactor), 0.2, 2.5, base.behavior.speedFactor),
      waypoints: Array.isArray(rawBeh.waypoints) && rawBeh.waypoints.length >= 2
        ? rawBeh.waypoints.slice(0, 8).map((w, i) => ({
            id: typeof (w as Record<string, unknown>)?.id === 'string' ? String((w as Record<string, unknown>).id) : `wp-${i + 1}`,
            x: clampNum(Number((w as Record<string, unknown>)?.x), -6, 6, 0),
            z: clampNum(Number((w as Record<string, unknown>)?.z), -6, 6, 0),
          }))
        : base.behavior.waypoints,
    },
    transformation: {
      ...base.transformation,
      preset: (typeof rawTrans.preset === 'string'
        ? rawTrans.preset
        : base.transformation.preset) as CreatureConfig['transformation']['preset'],
      progress: clampNum(Number(rawTrans.progress), 0, 1, base.transformation.progress),
      durationSec: clampNum(Number(rawTrans.durationSec), 1, 20, base.transformation.durationSec),
      autoPlay: Boolean(rawTrans.autoPlay),
      pingPong: rawTrans.pingPong !== false,
      targetColor: sanitizeHexColor(rawTrans.targetColor, base.transformation.targetColor),
      targetEyeColor: sanitizeHexColor(rawTrans.targetEyeColor, base.transformation.targetEyeColor),
      targetHunch: clampNum(Number(rawTrans.targetHunch), 0, 1, base.transformation.targetHunch),
    },
    vfx: normalizedVfx,
    stage:
      typeof root.stage === 'string' &&
      ['estudio', 'bosque_nocturno', 'habitacion_abandonada', 'pasillo_laboratorio'].includes(
        root.stage
      )
        ? (root.stage as CreatureStageId)
        : base.stage,
    audioRef: typeof root.audioRef === 'string' ? root.audioRef : '',
    createdAt: Number.isFinite(Number(root.createdAt)) ? Number(root.createdAt) : base.createdAt,
    updatedAt: Number.isFinite(Number(root.updatedAt)) ? Number(root.updatedAt) : Date.now(),
  });
}

export function parseCreatureConfigJson(
  jsonText: string
): { ok: true; config: CreatureConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const normalized = normalizeCreatureConfig(parsed);
    if (!normalized) {
      return { ok: false, error: 'El archivo JSON no contiene un CreatureConfig válido.' };
    }
    return { ok: true, config: normalized };
  } catch {
    return { ok: false, error: 'No se pudo interpretar el archivo JSON de la criatura.' };
  }
}
