import {
  clampNum,
  cloneReptileConfig,
  generateReptileId,
  makeShortHerpName,
  sanitizeHex,
  type HerpBehaviorId,
  type HerpSurfaceId,
  type HerpTrajectoryPoint,
  type ReptileAnatomyConfig,
  type ReptileAnimationId,
  type ReptileConfig,
  type ReptileGroupId,
  type ReptilePatternId,
  type ReptilePupilShape,
  type ReptileSkinConfig,
  type ReptileSkinFinish,
  type ReptileSpeciesId,
} from './ReptileConfig';

export interface ReptileLimits {
  overallSize: [number, number];
  bodyLength: [number, number];
  bodyWidth: [number, number];
  build: [number, number];
  headSize: [number, number];
  tailLength: [number, number];
  tailThickness: [number, number];
  limbLength: [number, number];
  scaleSize: [number, number];
}

export interface ReptileSpeciesDefinition {
  id: ReptileSpeciesId;
  name: string;
  shortName: string;
  group: ReptileGroupId;
  summary: string;
  /** Real-world base reference length in meters */
  baseLengthMeters: number;
  /** Real-world standing/resting height in meters */
  baseHeightMeters: number;
  hasLimbs: boolean;
  hasShell: boolean;
  hasRattle: boolean;
  hasHood: boolean;
  hasDorsalCrest: boolean;
  hasCasque: boolean;
  hasIndependentEyes: boolean;
  hasStickyPads: boolean;
  hasFlippers: boolean;
  hasOsteoderms: boolean;
  canRetractHead: boolean;
  supportsColorShift: boolean;
  supportsBasking: boolean;
  compatiblePupils: readonly ReptilePupilShape[];
  compatibleSurfaces: readonly HerpSurfaceId[];
  compatibleAnimations: readonly ReptileAnimationId[];
  limits: ReptileLimits;
  defaultAnatomy: ReptileAnatomyConfig;
  defaultSkin: ReptileSkinConfig;
  defaultAnimation: ReptileAnimationId;
  defaultSurface: HerpSurfaceId;
  palettePresets: readonly Partial<ReptileSkinConfig>[];
}

export const REPTILE_GROUPS: readonly { id: ReptileGroupId; label: string }[] = [
  { id: 'serpientes', label: 'Serpientes (3)' },
  { id: 'lagartos', label: 'Lagartos (5)' },
  { id: 'otros_reptiles', label: 'Cocodrilo y tortugas (3)' },
];

export const REPTILE_ANIMATION_META: Record<
  ReptileAnimationId,
  { label: string; shortLabel: string; durationSec: number }
> = {
  reposo: { label: 'Reposo', shortLabel: 'Reposo', durationSec: 4.0 },
  caminar: { label: 'Caminar', shortLabel: 'Caminar', durationSec: 2.4 },
  correr: { label: 'Correr', shortLabel: 'Correr', durationSec: 1.4 },
  girar: { label: 'Girar', shortLabel: 'Girar', durationSec: 2.8 },
  trepar: { label: 'Trepar', shortLabel: 'Trepar', durationSec: 2.6 },
  mover_cabeza: { label: 'Mover cabeza', shortLabel: 'Cabeza', durationSec: 3.0 },
  mover_cola: { label: 'Mover cola', shortLabel: 'Cola', durationSec: 2.6 },
  explorar: { label: 'Explorar', shortLabel: 'Explorar', durationSec: 3.6 },
  comer: { label: 'Comer', shortLabel: 'Comer', durationSec: 2.4 },
  beber: { label: 'Beber', shortLabel: 'Beber', durationSec: 2.8 },
  dormir: { label: 'Dormir', shortLabel: 'Dormir', durationSec: 4.5 },
  postura_defensiva: { label: 'Postura defensiva', shortLabel: 'Defensiva', durationSec: 3.2 },
  ondulacion_lateral: { label: 'Ondulación lateral', shortLabel: 'Ondular', durationSec: 3.0 },
  desplazamiento_rectilineo: { label: 'Desplazamiento rectilíneo', shortLabel: 'Rectilíneo', durationSec: 3.6 },
  movimiento_lateral: { label: 'Desplazamiento lateral', shortLabel: 'Sidewinding', durationSec: 2.8 },
  enrollamiento: { label: 'Enrollamiento', shortLabel: 'Enrollar', durationSec: 4.0 },
  elevacion_cabeza: { label: 'Elevación de cabeza', shortLabel: 'Elevar cabeza', durationSec: 3.2 },
  lengua_bifida: { label: 'Lengua bífida', shortLabel: 'Lengua', durationSec: 2.4 },
  apertura_mandibula: { label: 'Apertura de mandíbula', shortLabel: 'Mandíbula', durationSec: 2.6 },
  despliegue_capucha: { label: 'Despliegue de capucha', shortLabel: 'Capucha', durationSec: 3.4 },
  vibracion_cascabel: { label: 'Vibración de cascabel', shortLabel: 'Cascabel', durationSec: 2.4 },
  capturar_insecto: { label: 'Capturar insecto', shortLabel: 'Lengua', durationSec: 3.2 },
  trepar_pared: { label: 'Trepar pared', shortLabel: 'Pared', durationSec: 2.8 },
  caminar_techo: { label: 'Caminar en techo', shortLabel: 'Techo', durationSec: 2.8 },
  arrastre_bajo: { label: 'Arrastre bajo', shortLabel: 'Arrastre', durationSec: 3.2 },
  ondulacion_cola: { label: 'Ondulación de cola', shortLabel: 'Cola', durationSec: 2.8 },
  retraer_cabeza: { label: 'Retraer y extender cabeza', shortLabel: 'Retraer cabeza', durationSec: 3.4 },
  mover_extremidades: { label: 'Mover extremidades', shortLabel: 'Patas', durationSec: 2.6 },
  nadar_basico: { label: 'Nado básico', shortLabel: 'Nadar', durationSec: 2.8 },
};

const SNAKE_BASE_ANIMS: readonly ReptileAnimationId[] = [
  'reposo',
  'ondulacion_lateral',
  'desplazamiento_rectilineo',
  'enrollamiento',
  'elevacion_cabeza',
  'postura_defensiva',
  'explorar',
  'lengua_bifida',
  'apertura_mandibula',
];

const LIZARD_BASE_ANIMS: readonly ReptileAnimationId[] = [
  'reposo',
  'caminar',
  'correr',
  'girar',
  'trepar',
  'mover_cabeza',
  'mover_cola',
  'explorar',
  'comer',
  'beber',
  'dormir',
  'postura_defensiva',
];

export const REPTILE_COLOR_SWATCHES: readonly string[] = [
  '#5d7b47',
  '#3f8f4f',
  '#8c7352',
  '#b48c58',
  '#6c5840',
  '#46543d',
  '#d98b32',
  '#2d8784',
  '#525b66',
  '#303538',
  '#c9b38c',
  '#a64d36',
];

export const REPTILE_EYE_SWATCHES: readonly string[] = [
  '#e8b931',
  '#d96b27',
  '#7bc242',
  '#a63429',
  '#3b82f6',
  '#1f2428',
];

export const REPTILE_SPECIES_CATALOG: readonly ReptileSpeciesDefinition[] = [
  // ======================== SERPIENTES ========================
  {
    id: 'serpiente_cascabel',
    name: 'Serpiente de cascabel',
    shortName: 'Cascabel',
    group: 'serpientes',
    summary: 'Cabeza triangular, patrones romboidales y cascabel articulado vibrante.',
    baseLengthMeters: 1.45,
    baseHeightMeters: 0.28,
    hasLimbs: false,
    hasShell: false,
    hasRattle: true,
    hasHood: false,
    hasDorsalCrest: false,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: false,
    hasFlippers: false,
    hasOsteoderms: false,
    canRetractHead: false,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['vertical'],
    compatibleSurfaces: ['suelo', 'roca', 'inclinada'],
    compatibleAnimations: [
      ...SNAKE_BASE_ANIMS,
      'movimiento_lateral',
      'vibracion_cascabel',
    ],
    limits: {
      overallSize: [0.7, 1.45],
      bodyLength: [0.75, 1.35],
      bodyWidth: [0.75, 1.3],
      build: [0.8, 1.25],
      headSize: [0.85, 1.3],
      tailLength: [0.75, 1.25],
      tailThickness: [0.8, 1.25],
      limbLength: [0, 0],
      scaleSize: [0.6, 1.5],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.0,
      bodyWidth: 1.0,
      build: 1.0,
      headSize: 1.06,
      tailLength: 0.95,
      tailThickness: 0.95,
      limbLength: 0,
      eyeColor: '#d89b38',
      pupilShape: 'vertical',
      crestHeight: 0,
      shellDome: 0,
    },
    defaultSkin: {
      finish: 'escamas_rugosas',
      pattern: 'manchas',
      primaryColor: '#a68c65',
      secondaryColor: '#4c3825',
      bellyColor: '#e2d2b5',
      scaleSize: 1.0,
      colorShiftAmount: 0,
      colorShiftTarget: '#c29248',
    },
    defaultAnimation: 'ondulacion_lateral',
    defaultSurface: 'suelo',
    palettePresets: [
      { primaryColor: '#a68c65', secondaryColor: '#4c3825', bellyColor: '#e2d2b5', pattern: 'manchas' },
      { primaryColor: '#8d7f6a', secondaryColor: '#2d261f', bellyColor: '#d9ceb8', pattern: 'anillos' },
      { primaryColor: '#b97b4c', secondaryColor: '#562f1c', bellyColor: '#ecd4b5', pattern: 'manchas' },
    ],
  },
  {
    id: 'cobra',
    name: 'Cobra',
    shortName: 'Cobra',
    group: 'serpientes',
    summary: 'Cuerpo esbelto con capucha cervical desplegable en postura defensiva.',
    baseLengthMeters: 1.75,
    baseHeightMeters: 0.56,
    hasLimbs: false,
    hasShell: false,
    hasRattle: false,
    hasHood: true,
    hasDorsalCrest: false,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: false,
    hasFlippers: false,
    hasOsteoderms: false,
    canRetractHead: false,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['redonda'],
    compatibleSurfaces: ['suelo', 'roca', 'inclinada'],
    compatibleAnimations: [...SNAKE_BASE_ANIMS, 'despliegue_capucha'],
    limits: {
      overallSize: [0.75, 1.45],
      bodyLength: [0.8, 1.35],
      bodyWidth: [0.75, 1.25],
      build: [0.8, 1.2],
      headSize: [0.85, 1.25],
      tailLength: [0.8, 1.3],
      tailThickness: [0.75, 1.2],
      limbLength: [0, 0],
      scaleSize: [0.6, 1.4],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.05,
      bodyWidth: 0.92,
      build: 0.94,
      headSize: 1.0,
      tailLength: 1.05,
      tailThickness: 0.88,
      limbLength: 0,
      eyeColor: '#e6b830',
      pupilShape: 'redonda',
      crestHeight: 0,
      shellDome: 0,
    },
    defaultSkin: {
      finish: 'escamas_lisas',
      pattern: 'anillos',
      primaryColor: '#5d4a34',
      secondaryColor: '#d9bc7a',
      bellyColor: '#e5d4a5',
      scaleSize: 0.9,
      colorShiftAmount: 0,
      colorShiftTarget: '#4a3a28',
    },
    defaultAnimation: 'despliegue_capucha',
    defaultSurface: 'suelo',
    palettePresets: [
      { primaryColor: '#5d4a34', secondaryColor: '#d9bc7a', bellyColor: '#e5d4a5', pattern: 'anillos' },
      { primaryColor: '#2d3033', secondaryColor: '#a48d56', bellyColor: '#c9bd9c', pattern: 'degradado' },
      { primaryColor: '#7b683b', secondaryColor: '#312817', bellyColor: '#dfd3aa', pattern: 'rayas' },
    ],
  },
  {
    id: 'boa_constrictora',
    name: 'Boa constrictora',
    shortName: 'Boa',
    group: 'serpientes',
    summary: 'Serpiente robusta y musculosa con monturas oscuras y desplazamiento rectilíneo.',
    baseLengthMeters: 2.25,
    baseHeightMeters: 0.24,
    hasLimbs: false,
    hasShell: false,
    hasRattle: false,
    hasHood: false,
    hasDorsalCrest: false,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: false,
    hasFlippers: false,
    hasOsteoderms: false,
    canRetractHead: false,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['vertical'],
    compatibleSurfaces: ['suelo', 'roca', 'rama', 'tronco', 'inclinada'],
    compatibleAnimations: [...SNAKE_BASE_ANIMS],
    limits: {
      overallSize: [0.75, 1.5],
      bodyLength: [0.8, 1.4],
      bodyWidth: [0.9, 1.45],
      build: [0.95, 1.4],
      headSize: [0.85, 1.25],
      tailLength: [0.7, 1.15],
      tailThickness: [0.85, 1.3],
      limbLength: [0, 0],
      scaleSize: [0.65, 1.45],
    },
    defaultAnatomy: {
      overallSize: 1.05,
      bodyLength: 1.1,
      bodyWidth: 1.22,
      build: 1.22,
      headSize: 0.98,
      tailLength: 0.88,
      tailThickness: 1.1,
      limbLength: 0,
      eyeColor: '#c69952',
      pupilShape: 'vertical',
      crestHeight: 0,
      shellDome: 0,
    },
    defaultSkin: {
      finish: 'escamas_lisas',
      pattern: 'manchas',
      primaryColor: '#b89a72',
      secondaryColor: '#5c3322',
      bellyColor: '#e6d7be',
      scaleSize: 1.05,
      colorShiftAmount: 0,
      colorShiftTarget: '#8c5a3c',
    },
    defaultAnimation: 'desplazamiento_rectilineo',
    defaultSurface: 'tronco',
    palettePresets: [
      { primaryColor: '#b89a72', secondaryColor: '#5c3322', bellyColor: '#e6d7be', pattern: 'manchas' },
      { primaryColor: '#8f7d64', secondaryColor: '#3a241b', bellyColor: '#d9ccb6', pattern: 'anillos' },
      { primaryColor: '#596b45', secondaryColor: '#2c3d22', bellyColor: '#ced6b0', pattern: 'moteado' },
    ],
  },

  // ======================== LAGARTOS ========================
  {
    id: 'iguana_verde',
    name: 'Iguana verde',
    shortName: 'Iguana',
    group: 'lagartos',
    summary: 'Cresta dorsal espinosa, papada gular y cola larga anillada.',
    baseLengthMeters: 1.25,
    baseHeightMeters: 0.34,
    hasLimbs: true,
    hasShell: false,
    hasRattle: false,
    hasHood: false,
    hasDorsalCrest: true,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: false,
    hasFlippers: false,
    hasOsteoderms: false,
    canRetractHead: false,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['redonda'],
    compatibleSurfaces: ['suelo', 'roca', 'rama', 'tronco', 'inclinada'],
    compatibleAnimations: [...LIZARD_BASE_ANIMS],
    limits: {
      overallSize: [0.7, 1.4],
      bodyLength: [0.85, 1.25],
      bodyWidth: [0.8, 1.25],
      build: [0.8, 1.25],
      headSize: [0.85, 1.2],
      tailLength: [0.85, 1.45],
      tailThickness: [0.75, 1.2],
      limbLength: [0.85, 1.25],
      scaleSize: [0.6, 1.4],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.0,
      bodyWidth: 0.98,
      build: 1.0,
      headSize: 1.0,
      tailLength: 1.25,
      tailThickness: 0.9,
      limbLength: 1.02,
      eyeColor: '#d89b2b',
      pupilShape: 'redonda',
      crestHeight: 1.0,
      shellDome: 0,
    },
    defaultSkin: {
      finish: 'escamas_dorsales',
      pattern: 'anillos',
      primaryColor: '#4e9649',
      secondaryColor: '#2d5730',
      bellyColor: '#98c77f',
      scaleSize: 1.0,
      colorShiftAmount: 0,
      colorShiftTarget: '#d98a36',
    },
    defaultAnimation: 'reposo',
    defaultSurface: 'rama',
    palettePresets: [
      { primaryColor: '#4e9649', secondaryColor: '#2d5730', bellyColor: '#98c77f', pattern: 'anillos' },
      { primaryColor: '#3a8b87', secondaryColor: '#1f4d52', bellyColor: '#88c6c2', pattern: 'anillos' },
      { primaryColor: '#c96f32', secondaryColor: '#6b361a', bellyColor: '#e0b082', pattern: 'rayas' },
    ],
  },
  {
    id: 'camaleon',
    name: 'Camaleón',
    shortName: 'Camaleón',
    group: 'lagartos',
    summary: 'Casco craneal, ojos independientes en torreta, cola prensil espiral y lengua balística.',
    baseLengthMeters: 0.44,
    baseHeightMeters: 0.22,
    hasLimbs: true,
    hasShell: false,
    hasRattle: false,
    hasHood: false,
    hasDorsalCrest: true,
    hasCasque: true,
    hasIndependentEyes: true,
    hasStickyPads: false,
    hasFlippers: false,
    hasOsteoderms: false,
    canRetractHead: false,
    supportsColorShift: true,
    supportsBasking: true,
    compatiblePupils: ['redonda'],
    compatibleSurfaces: ['rama', 'tronco', 'suelo', 'roca'],
    compatibleAnimations: [...LIZARD_BASE_ANIMS, 'capturar_insecto'],
    limits: {
      overallSize: [0.75, 1.4],
      bodyLength: [0.85, 1.2],
      bodyWidth: [0.75, 1.15],
      build: [0.85, 1.2],
      headSize: [0.9, 1.25],
      tailLength: [0.85, 1.3],
      tailThickness: [0.8, 1.2],
      limbLength: [0.85, 1.25],
      scaleSize: [0.6, 1.35],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 0.96,
      bodyWidth: 0.84,
      build: 1.05,
      headSize: 1.08,
      tailLength: 1.05,
      tailThickness: 0.9,
      limbLength: 1.06,
      eyeColor: '#e5a828',
      pupilShape: 'redonda',
      crestHeight: 0.9,
      shellDome: 0,
    },
    defaultSkin: {
      finish: 'escamas_rugosas',
      pattern: 'rayas',
      primaryColor: '#4ea346',
      secondaryColor: '#2c6d73',
      bellyColor: '#b7d67a',
      scaleSize: 0.85,
      colorShiftAmount: 0.15,
      colorShiftTarget: '#e07a2f',
    },
    defaultAnimation: 'capturar_insecto',
    defaultSurface: 'rama',
    palettePresets: [
      { primaryColor: '#4ea346', secondaryColor: '#2c6d73', bellyColor: '#b7d67a', colorShiftTarget: '#e07a2f', pattern: 'rayas' },
      { primaryColor: '#2b9396', secondaryColor: '#e0583e', bellyColor: '#98d7cc', colorShiftTarget: '#f0b429', pattern: 'rayas' },
      { primaryColor: '#7ea838', secondaryColor: '#475c24', bellyColor: '#d4df93', colorShiftTarget: '#d94848', pattern: 'moteado' },
    ],
  },
  {
    id: 'gecko',
    name: 'Gecko',
    shortName: 'Gecko',
    group: 'lagartos',
    summary: 'Cuerpo ágil, grandes ojos de pupila vertical y almohadillas adhesivas para paredes y techos.',
    baseLengthMeters: 0.28,
    baseHeightMeters: 0.09,
    hasLimbs: true,
    hasShell: false,
    hasRattle: false,
    hasHood: false,
    hasDorsalCrest: false,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: true,
    hasFlippers: false,
    hasOsteoderms: false,
    canRetractHead: false,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['vertical', 'redonda'],
    compatibleSurfaces: ['suelo', 'roca', 'tronco', 'pared', 'inclinada', 'techo'],
    compatibleAnimations: [...LIZARD_BASE_ANIMS, 'trepar_pared', 'caminar_techo'],
    limits: {
      overallSize: [0.75, 1.45],
      bodyLength: [0.85, 1.25],
      bodyWidth: [0.8, 1.25],
      build: [0.8, 1.25],
      headSize: [0.9, 1.25],
      tailLength: [0.75, 1.25],
      tailThickness: [0.85, 1.45],
      limbLength: [0.85, 1.25],
      scaleSize: [0.55, 1.3],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.0,
      bodyWidth: 1.02,
      build: 0.96,
      headSize: 1.12,
      tailLength: 0.96,
      tailThickness: 1.18,
      limbLength: 1.0,
      eyeColor: '#d98a24',
      pupilShape: 'vertical',
      crestHeight: 0,
      shellDome: 0,
    },
    defaultSkin: {
      finish: 'escamas_lisas',
      pattern: 'moteado',
      primaryColor: '#5ea155',
      secondaryColor: '#d9573b',
      bellyColor: '#d6e3be',
      scaleSize: 0.75,
      colorShiftAmount: 0,
      colorShiftTarget: '#e3b341',
    },
    defaultAnimation: 'trepar_pared',
    defaultSurface: 'pared',
    palettePresets: [
      { primaryColor: '#5ea155', secondaryColor: '#d9573b', bellyColor: '#d6e3be', pattern: 'moteado' },
      { primaryColor: '#e2aa44', secondaryColor: '#3f3026', bellyColor: '#f4e5c3', pattern: 'moteado' },
      { primaryColor: '#6f9eb5', secondaryColor: '#d97836', bellyColor: '#dce6ec', pattern: 'manchas' },
    ],
  },
  {
    id: 'lagartija',
    name: 'Lagartija',
    shortName: 'Lagartija',
    group: 'lagartos',
    summary: 'Silueta fina y veloz, cabeza puntiaguda y cola muy esbelta.',
    baseLengthMeters: 0.24,
    baseHeightMeters: 0.07,
    hasLimbs: true,
    hasShell: false,
    hasRattle: false,
    hasHood: false,
    hasDorsalCrest: false,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: false,
    hasFlippers: false,
    hasOsteoderms: false,
    canRetractHead: false,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['redonda'],
    compatibleSurfaces: ['suelo', 'roca', 'tronco', 'pared', 'inclinada'],
    compatibleAnimations: [...LIZARD_BASE_ANIMS],
    limits: {
      overallSize: [0.75, 1.4],
      bodyLength: [0.85, 1.25],
      bodyWidth: [0.75, 1.15],
      build: [0.75, 1.15],
      headSize: [0.85, 1.15],
      tailLength: [0.9, 1.45],
      tailThickness: [0.65, 1.05],
      limbLength: [0.85, 1.25],
      scaleSize: [0.55, 1.25],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.04,
      bodyWidth: 0.84,
      build: 0.82,
      headSize: 0.96,
      tailLength: 1.32,
      tailThickness: 0.72,
      limbLength: 1.05,
      eyeColor: '#2d241d',
      pupilShape: 'redonda',
      crestHeight: 0,
      shellDome: 0,
    },
    defaultSkin: {
      finish: 'escamas_lisas',
      pattern: 'rayas',
      primaryColor: '#8d7a58',
      secondaryColor: '#3f3425',
      bellyColor: '#d9cfb8',
      scaleSize: 0.7,
      colorShiftAmount: 0,
      colorShiftTarget: '#6b8e4e',
    },
    defaultAnimation: 'correr',
    defaultSurface: 'roca',
    palettePresets: [
      { primaryColor: '#8d7a58', secondaryColor: '#3f3425', bellyColor: '#d9cfb8', pattern: 'rayas' },
      { primaryColor: '#698a4a', secondaryColor: '#2d4223', bellyColor: '#c9d6a5', pattern: 'degradado' },
      { primaryColor: '#5c6670', secondaryColor: '#2b5878', bellyColor: '#c9d2db', pattern: 'rayas' },
    ],
  },
  {
    id: 'dragon_komodo',
    name: 'Dragón de Komodo',
    shortName: 'Komodo',
    group: 'lagartos',
    summary: 'Lagarto masivo de cuello grueso, extremidades poderosas, piel rugosa y cola pesada.',
    baseLengthMeters: 2.55,
    baseHeightMeters: 0.62,
    hasLimbs: true,
    hasShell: false,
    hasRattle: false,
    hasHood: false,
    hasDorsalCrest: false,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: false,
    hasFlippers: false,
    hasOsteoderms: true,
    canRetractHead: false,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['redonda'],
    compatibleSurfaces: ['suelo', 'roca', 'inclinada'],
    compatibleAnimations: [...LIZARD_BASE_ANIMS],
    limits: {
      overallSize: [0.75, 1.35],
      bodyLength: [0.85, 1.25],
      bodyWidth: [0.9, 1.35],
      build: [0.95, 1.35],
      headSize: [0.9, 1.25],
      tailLength: [0.85, 1.25],
      tailThickness: [0.9, 1.35],
      limbLength: [0.85, 1.2],
      scaleSize: [0.85, 1.6],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.08,
      bodyWidth: 1.2,
      build: 1.26,
      headSize: 1.08,
      tailLength: 1.06,
      tailThickness: 1.22,
      limbLength: 0.96,
      eyeColor: '#8d6432',
      pupilShape: 'redonda',
      crestHeight: 0,
      shellDome: 0,
    },
    defaultSkin: {
      finish: 'escamas_rugosas',
      pattern: 'moteado',
      primaryColor: '#696255',
      secondaryColor: '#3f3a31',
      bellyColor: '#9b917e',
      scaleSize: 1.3,
      colorShiftAmount: 0,
      colorShiftTarget: '#544e44',
    },
    defaultAnimation: 'caminar',
    defaultSurface: 'suelo',
    palettePresets: [
      { primaryColor: '#696255', secondaryColor: '#3f3a31', bellyColor: '#9b917e', pattern: 'moteado' },
      { primaryColor: '#565c4b', secondaryColor: '#2e3328', bellyColor: '#8d927c', pattern: 'manchas' },
      { primaryColor: '#7a634b', secondaryColor: '#453526', bellyColor: '#a89378', pattern: 'degradado' },
    ],
  },

  // ======================== OTROS REPTILES ========================
  {
    id: 'cocodrilo',
    name: 'Cocodrilo',
    shortName: 'Cocodrilo',
    group: 'otros_reptiles',
    summary: 'Hocico alargado dentado, osteodermos dorsales, patas robustas y cola poderosa.',
    baseLengthMeters: 2.9,
    baseHeightMeters: 0.52,
    hasLimbs: true,
    hasShell: false,
    hasRattle: false,
    hasHood: false,
    hasDorsalCrest: true,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: false,
    hasFlippers: false,
    hasOsteoderms: true,
    canRetractHead: false,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['vertical'],
    compatibleSurfaces: ['suelo', 'roca', 'inclinada'],
    compatibleAnimations: [
      'reposo',
      'caminar',
      'arrastre_bajo',
      'apertura_mandibula',
      'ondulacion_cola',
      'postura_defensiva',
      'explorar',
    ],
    limits: {
      overallSize: [0.7, 1.35],
      bodyLength: [0.85, 1.3],
      bodyWidth: [0.85, 1.3],
      build: [0.85, 1.3],
      headSize: [0.9, 1.25],
      tailLength: [0.9, 1.35],
      tailThickness: [0.9, 1.35],
      limbLength: [0.8, 1.15],
      scaleSize: [0.85, 1.6],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.12,
      bodyWidth: 1.16,
      build: 1.18,
      headSize: 1.12,
      tailLength: 1.22,
      tailThickness: 1.2,
      limbLength: 0.88,
      eyeColor: '#c9a63a',
      pupilShape: 'vertical',
      crestHeight: 0.9,
      shellDome: 0,
    },
    defaultSkin: {
      finish: 'escamas_dorsales',
      pattern: 'manchas',
      primaryColor: '#4c5c40',
      secondaryColor: '#2c3624',
      bellyColor: '#b7b08a',
      scaleSize: 1.35,
      colorShiftAmount: 0,
      colorShiftTarget: '#3c4a32',
    },
    defaultAnimation: 'apertura_mandibula',
    defaultSurface: 'suelo',
    palettePresets: [
      { primaryColor: '#4c5c40', secondaryColor: '#2c3624', bellyColor: '#b7b08a', pattern: 'manchas' },
      { primaryColor: '#5e5b44', secondaryColor: '#333122', bellyColor: '#c5bc97', pattern: 'rayas' },
      { primaryColor: '#3b4a3e', secondaryColor: '#1f2922', bellyColor: '#a6ad98', pattern: 'moteado' },
    ],
  },
  {
    id: 'tortuga_terrestre',
    name: 'Tortuga terrestre',
    shortName: 'Tortuga terr.',
    group: 'otros_reptiles',
    summary: 'Caparazón rígido abovedado con placas, cuello retráctil y patas columnares.',
    baseLengthMeters: 0.62,
    baseHeightMeters: 0.34,
    hasLimbs: true,
    hasShell: true,
    hasRattle: false,
    hasHood: false,
    hasDorsalCrest: false,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: false,
    hasFlippers: false,
    hasOsteoderms: false,
    canRetractHead: true,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['redonda'],
    compatibleSurfaces: ['suelo', 'roca', 'inclinada'],
    compatibleAnimations: [
      'reposo',
      'caminar',
      'retraer_cabeza',
      'mover_extremidades',
      'dormir',
      'comer',
    ],
    limits: {
      overallSize: [0.7, 1.45],
      bodyLength: [0.85, 1.2],
      bodyWidth: [0.85, 1.25],
      build: [0.85, 1.25],
      headSize: [0.85, 1.2],
      tailLength: [0.7, 1.25],
      tailThickness: [0.8, 1.2],
      limbLength: [0.8, 1.2],
      scaleSize: [0.7, 1.4],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.0,
      bodyWidth: 1.06,
      build: 1.12,
      headSize: 0.96,
      tailLength: 0.75,
      tailThickness: 0.85,
      limbLength: 0.94,
      eyeColor: '#2a221c',
      pupilShape: 'redonda',
      crestHeight: 0,
      shellDome: 1.05,
    },
    defaultSkin: {
      finish: 'caparazon',
      pattern: 'manchas',
      primaryColor: '#6d583c',
      secondaryColor: '#c9a662',
      bellyColor: '#b99c6d',
      scaleSize: 1.1,
      colorShiftAmount: 0,
      colorShiftTarget: '#856b48',
    },
    defaultAnimation: 'caminar',
    defaultSurface: 'suelo',
    palettePresets: [
      { primaryColor: '#6d583c', secondaryColor: '#c9a662', bellyColor: '#b99c6d', pattern: 'manchas' },
      { primaryColor: '#4c573c', secondaryColor: '#988c5e', bellyColor: '#a69d79', pattern: 'anillos' },
      { primaryColor: '#473c32', secondaryColor: '#b58d46', bellyColor: '#9e8f75', pattern: 'moteado' },
    ],
  },
  {
    id: 'tortuga_acuatica',
    name: 'Tortuga acuática',
    shortName: 'Tortuga ac.',
    group: 'otros_reptiles',
    summary: 'Caparazón hidrodinámico plano, aletas delanteras largas y cuello ágil.',
    baseLengthMeters: 0.78,
    baseHeightMeters: 0.24,
    hasLimbs: true,
    hasShell: true,
    hasRattle: false,
    hasHood: false,
    hasDorsalCrest: false,
    hasCasque: false,
    hasIndependentEyes: false,
    hasStickyPads: false,
    hasFlippers: true,
    hasOsteoderms: false,
    canRetractHead: true,
    supportsColorShift: false,
    supportsBasking: true,
    compatiblePupils: ['redonda'],
    compatibleSurfaces: ['suelo', 'roca', 'inclinada'],
    compatibleAnimations: [
      'reposo',
      'caminar',
      'nadar_basico',
      'retraer_cabeza',
      'mover_extremidades',
      'dormir',
      'comer',
    ],
    limits: {
      overallSize: [0.7, 1.45],
      bodyLength: [0.85, 1.25],
      bodyWidth: [0.85, 1.25],
      build: [0.8, 1.2],
      headSize: [0.85, 1.2],
      tailLength: [0.75, 1.25],
      tailThickness: [0.75, 1.15],
      limbLength: [0.85, 1.3],
      scaleSize: [0.7, 1.35],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.05,
      bodyWidth: 1.08,
      build: 0.92,
      headSize: 0.95,
      tailLength: 0.82,
      tailThickness: 0.8,
      limbLength: 1.12,
      eyeColor: '#2c3d38',
      pupilShape: 'redonda',
      crestHeight: 0,
      shellDome: 0.58,
    },
    defaultSkin: {
      finish: 'caparazon',
      pattern: 'moteado',
      primaryColor: '#3d6352',
      secondaryColor: '#98a65a',
      bellyColor: '#d4cc99',
      scaleSize: 1.0,
      colorShiftAmount: 0,
      colorShiftTarget: '#2e5948',
    },
    defaultAnimation: 'nadar_basico',
    defaultSurface: 'suelo',
    palettePresets: [
      { primaryColor: '#3d6352', secondaryColor: '#98a65a', bellyColor: '#d4cc99', pattern: 'moteado' },
      { primaryColor: '#485a48', secondaryColor: '#c9883b', bellyColor: '#d9cf9e', pattern: 'rayas' },
      { primaryColor: '#2d5763', secondaryColor: '#7ea89f', bellyColor: '#c9d9d4', pattern: 'manchas' },
    ],
  },
];

export function findReptileSpecies(species: ReptileSpeciesId): ReptileSpeciesDefinition {
  return (
    REPTILE_SPECIES_CATALOG.find((item) => item.id === species) ?? REPTILE_SPECIES_CATALOG[0]
  );
}

export function resolveCompatibleReptileAnimation(
  species: ReptileSpeciesId,
  animation: ReptileAnimationId
): ReptileAnimationId {
  const sp = findReptileSpecies(species);
  if (sp.compatibleAnimations.includes(animation)) return animation;
  return sp.defaultAnimation;
}

export function resolveCompatibleReptileSurface(
  species: ReptileSpeciesId,
  surface: HerpSurfaceId
): HerpSurfaceId {
  const sp = findReptileSpecies(species);
  if (sp.compatibleSurfaces.includes(surface)) return surface;
  return sp.defaultSurface;
}

export function createDefaultReptileTrajectory(species: ReptileSpeciesId): HerpTrajectoryPoint[] {
  const sp = findReptileSpecies(species);
  if (sp.group === 'serpientes') {
    return [
      { x: -0.9, y: 0, z: -0.4 },
      { x: -0.25, y: 0, z: 0.35 },
      { x: 0.45, y: 0, z: -0.2 },
      { x: 1.05, y: 0, z: 0.25 },
    ];
  }
  return [
    { x: -0.6, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 0.6, y: 0, z: 0 },
  ];
}

export function createDefaultReptileConfig(
  species: ReptileSpeciesId,
  overrides?: { id?: string; name?: string }
): ReptileConfig {
  const sp = findReptileSpecies(species);
  const now = Date.now();
  const name = overrides?.name?.trim() || sp.name;
  return {
    format: 'anima-reptile-config',
    schemaVersion: 1,
    id: overrides?.id || generateReptileId(species),
    name,
    shortName: makeShortHerpName(name),
    species,
    anatomy: { ...sp.defaultAnatomy },
    skin: { ...sp.defaultSkin },
    defaultAnimation: sp.defaultAnimation,
    behavior: 'relajado',
    surface: sp.defaultSurface,
    trajectory: createDefaultReptileTrajectory(species),
    outlineDefault: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function computeReptileDimensions(config: ReptileConfig): {
  lengthMeters: number;
  heightMeters: number;
} {
  const sp = findReptileSpecies(config.species);
  const lengthMeters = Number(
    (
      sp.baseLengthMeters *
      config.anatomy.overallSize *
      (0.65 + 0.35 * config.anatomy.bodyLength)
    ).toFixed(2)
  );
  const heightMeters = Number(
    (
      sp.baseHeightMeters *
      config.anatomy.overallSize *
      (sp.hasLimbs ? 0.72 + 0.28 * config.anatomy.limbLength : 1)
    ).toFixed(2)
  );
  return { lengthMeters, heightMeters };
}

export function normalizeReptileConfig(raw: unknown): ReptileConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.format !== 'anima-reptile-config') return null;

  const speciesCandidate = typeof obj.species === 'string' ? obj.species : 'serpiente_cascabel';
  const sp =
    REPTILE_SPECIES_CATALOG.find((s) => s.id === speciesCandidate) ?? REPTILE_SPECIES_CATALOG[0];

  const rawAnat = (obj.anatomy ?? {}) as Record<string, unknown>;
  const rawSkin = (obj.skin ?? {}) as Record<string, unknown>;
  const pupilCandidate = String(rawAnat.pupilShape ?? sp.defaultAnatomy.pupilShape) as ReptilePupilShape;
  const pupilShape = sp.compatiblePupils.includes(pupilCandidate)
    ? pupilCandidate
    : sp.compatiblePupils[0];

  const finishCandidate = String(rawSkin.finish ?? sp.defaultSkin.finish) as ReptileSkinFinish;
  const validFinishes: ReptileSkinFinish[] = [
    'escamas_lisas',
    'escamas_rugosas',
    'escamas_dorsales',
    'caparazon',
  ];
  const finish = validFinishes.includes(finishCandidate) ? finishCandidate : sp.defaultSkin.finish;

  const patternCandidate = String(rawSkin.pattern ?? sp.defaultSkin.pattern) as ReptilePatternId;
  const validPatterns: ReptilePatternId[] = [
    'liso',
    'moteado',
    'rayas',
    'anillos',
    'manchas',
    'degradado',
  ];
  const pattern = validPatterns.includes(patternCandidate)
    ? patternCandidate
    : sp.defaultSkin.pattern;

  const behaviorCandidate = String(obj.behavior ?? 'relajado') as HerpBehaviorId;
  const validBehaviors: HerpBehaviorId[] = [
    'relajado',
    'curioso',
    'alerta',
    'defensivo',
    'asustado',
    'descansando',
    'buscando_alimento',
    'tomando_sol',
  ];
  const behavior: HerpBehaviorId = validBehaviors.includes(behaviorCandidate)
    ? behaviorCandidate
    : 'relajado';

  const surfaceCandidate = String(obj.surface ?? sp.defaultSurface) as HerpSurfaceId;
  const surface = resolveCompatibleReptileSurface(sp.id, surfaceCandidate);

  const animCandidate = String(obj.defaultAnimation ?? sp.defaultAnimation) as ReptileAnimationId;
  const defaultAnimation = resolveCompatibleReptileAnimation(sp.id, animCandidate);

  const rawTrajectory = Array.isArray(obj.trajectory) ? obj.trajectory : [];
  const trajectory: HerpTrajectoryPoint[] = rawTrajectory
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p) => ({
      x: clampNum(Number(p.x), -6, 6, 0),
      y: clampNum(Number(p.y), -2, 4, 0),
      z: clampNum(Number(p.z), -6, 6, 0),
    }));

  const name =
    typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 40) : sp.name;
  const id =
    typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateReptileId(sp.id);
  const now = Date.now();

  return {
    format: 'anima-reptile-config',
    schemaVersion: 1,
    id,
    name,
    shortName:
      typeof obj.shortName === 'string' && obj.shortName.trim()
        ? obj.shortName.trim().slice(0, 14)
        : makeShortHerpName(name),
    species: sp.id,
    anatomy: {
      overallSize: clampNum(
        Number(rawAnat.overallSize),
        sp.limits.overallSize[0],
        sp.limits.overallSize[1],
        sp.defaultAnatomy.overallSize
      ),
      bodyLength: clampNum(
        Number(rawAnat.bodyLength),
        sp.limits.bodyLength[0],
        sp.limits.bodyLength[1],
        sp.defaultAnatomy.bodyLength
      ),
      bodyWidth: clampNum(
        Number(rawAnat.bodyWidth),
        sp.limits.bodyWidth[0],
        sp.limits.bodyWidth[1],
        sp.defaultAnatomy.bodyWidth
      ),
      build: clampNum(
        Number(rawAnat.build),
        sp.limits.build[0],
        sp.limits.build[1],
        sp.defaultAnatomy.build
      ),
      headSize: clampNum(
        Number(rawAnat.headSize),
        sp.limits.headSize[0],
        sp.limits.headSize[1],
        sp.defaultAnatomy.headSize
      ),
      tailLength: clampNum(
        Number(rawAnat.tailLength),
        sp.limits.tailLength[0],
        sp.limits.tailLength[1],
        sp.defaultAnatomy.tailLength
      ),
      tailThickness: clampNum(
        Number(rawAnat.tailThickness),
        sp.limits.tailThickness[0],
        sp.limits.tailThickness[1],
        sp.defaultAnatomy.tailThickness
      ),
      limbLength: sp.hasLimbs
        ? clampNum(
            Number(rawAnat.limbLength),
            sp.limits.limbLength[0],
            sp.limits.limbLength[1],
            sp.defaultAnatomy.limbLength
          )
        : 0,
      eyeColor: sanitizeHex(rawAnat.eyeColor, sp.defaultAnatomy.eyeColor),
      pupilShape,
      crestHeight: sp.hasDorsalCrest
        ? clampNum(Number(rawAnat.crestHeight), 0.4, 1.5, sp.defaultAnatomy.crestHeight)
        : 0,
      shellDome: sp.hasShell
        ? clampNum(Number(rawAnat.shellDome), 0.45, 1.35, sp.defaultAnatomy.shellDome)
        : 0,
    },
    skin: {
      finish,
      pattern,
      primaryColor: sanitizeHex(rawSkin.primaryColor, sp.defaultSkin.primaryColor),
      secondaryColor: sanitizeHex(rawSkin.secondaryColor, sp.defaultSkin.secondaryColor),
      bellyColor: sanitizeHex(rawSkin.bellyColor, sp.defaultSkin.bellyColor),
      scaleSize: clampNum(
        Number(rawSkin.scaleSize),
        sp.limits.scaleSize[0],
        sp.limits.scaleSize[1],
        sp.defaultSkin.scaleSize
      ),
      colorShiftAmount: sp.supportsColorShift
        ? clampNum(Number(rawSkin.colorShiftAmount), 0, 1, sp.defaultSkin.colorShiftAmount)
        : 0,
      colorShiftTarget: sanitizeHex(rawSkin.colorShiftTarget, sp.defaultSkin.colorShiftTarget),
    },
    defaultAnimation,
    behavior,
    surface,
    trajectory: trajectory.length >= 2 ? trajectory : createDefaultReptileTrajectory(sp.id),
    outlineDefault: typeof obj.outlineDefault === 'boolean' ? obj.outlineDefault : true,
    createdAt: Number.isFinite(Number(obj.createdAt)) ? Number(obj.createdAt) : now,
    updatedAt: Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : now,
  };
}

export function parseReptileConfigJson(
  jsonText: string
): { config: ReptileConfig; error?: undefined } | { config?: undefined; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const normalized = normalizeReptileConfig(parsed);
    if (!normalized) {
      return {
        error: 'El archivo JSON no tiene el formato versionado válido de ReptileConfig.',
      };
    }
    return { config: normalized };
  } catch {
    return { error: 'No se pudo leer el archivo JSON de reptil.' };
  }
}

export function randomizeReptileConfig(current: ReptileConfig): ReptileConfig {
  const sp = findReptileSpecies(current.species);
  const next = cloneReptileConfig(current);
  const randIn = (min: number, max: number) =>
    Number((min + Math.random() * (max - min)).toFixed(2));
  const preset = sp.palettePresets[Math.floor(Math.random() * sp.palettePresets.length)] ?? {};

  next.anatomy.overallSize = randIn(sp.limits.overallSize[0], sp.limits.overallSize[1]);
  next.anatomy.bodyLength = randIn(sp.limits.bodyLength[0], sp.limits.bodyLength[1]);
  next.anatomy.bodyWidth = randIn(sp.limits.bodyWidth[0], sp.limits.bodyWidth[1]);
  next.anatomy.build = randIn(sp.limits.build[0], sp.limits.build[1]);
  next.anatomy.headSize = randIn(sp.limits.headSize[0], sp.limits.headSize[1]);
  next.anatomy.tailLength = randIn(sp.limits.tailLength[0], sp.limits.tailLength[1]);
  next.anatomy.tailThickness = randIn(sp.limits.tailThickness[0], sp.limits.tailThickness[1]);
  if (sp.hasLimbs) {
    next.anatomy.limbLength = randIn(sp.limits.limbLength[0], sp.limits.limbLength[1]);
  }
  next.anatomy.pupilShape =
    sp.compatiblePupils[Math.floor(Math.random() * sp.compatiblePupils.length)];
  next.skin = {
    ...next.skin,
    ...preset,
    scaleSize: randIn(sp.limits.scaleSize[0], sp.limits.scaleSize[1]),
    colorShiftAmount: sp.supportsColorShift ? randIn(0, 0.85) : 0,
  };
  next.updatedAt = Date.now();
  return next;
}
