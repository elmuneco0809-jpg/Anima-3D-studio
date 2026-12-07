import {
  clampNum,
  cloneAmphibianConfig,
  generateAmphibianId,
  makeShortHerpName,
  sanitizeHex,
  type AmphibianAnatomyConfig,
  type AmphibianAnimationId,
  type AmphibianConfig,
  type AmphibianSkinConfig,
  type AmphibianSkinFinish,
  type AmphibianSpeciesId,
} from './AmphibianConfig';
import type {
  HerpBehaviorId,
  HerpSurfaceId,
  HerpTrajectoryPoint,
  ReptilePatternId,
  ReptilePupilShape,
} from './ReptileConfig';

export interface AmphibianLimits {
  overallSize: [number, number];
  bodyLength: [number, number];
  bodyWidth: [number, number];
  build: [number, number];
  headSize: [number, number];
  tailLength: [number, number];
  tailThickness: [number, number];
  limbLength: [number, number];
}

export interface AmphibianSpeciesDefinition {
  id: AmphibianSpeciesId;
  name: string;
  shortName: string;
  summary: string;
  baseLengthMeters: number;
  baseHeightMeters: number;
  hasTail: boolean;
  hasLateralTailFin: boolean;
  hasExternalGills: boolean;
  hasVocalSac: boolean;
  hasWebbedFeet: boolean;
  isAquaticCapable: boolean;
  supportsJumping: boolean;
  compatiblePupils: readonly Extract<ReptilePupilShape, 'redonda' | 'horizontal'>[];
  compatibleSurfaces: readonly HerpSurfaceId[];
  compatibleAnimations: readonly AmphibianAnimationId[];
  limits: AmphibianLimits;
  defaultAnatomy: AmphibianAnatomyConfig;
  defaultSkin: AmphibianSkinConfig;
  defaultAnimation: AmphibianAnimationId;
  defaultSurface: HerpSurfaceId;
  palettePresets: readonly Partial<AmphibianSkinConfig>[];
}

export const AMPHIBIAN_ANIMATION_META: Record<
  AmphibianAnimationId,
  { label: string; shortLabel: string; durationSec: number }
> = {
  reposo: { label: 'Reposo', shortLabel: 'Reposo', durationSec: 3.8 },
  respiracion: { label: 'Respiración', shortLabel: 'Respirar', durationSec: 3.0 },
  preparacion_salto: { label: 'Preparación de salto', shortLabel: 'Preparar', durationSec: 2.0 },
  salto: { label: 'Salto parabólico', shortLabel: 'Salto', durationSec: 2.4 },
  aterrizaje: { label: 'Aterrizaje amortiguado', shortLabel: 'Aterrizar', durationSec: 2.2 },
  caminar: { label: 'Caminar', shortLabel: 'Caminar', durationSec: 2.6 },
  capturar_lengua: { label: 'Capturar con lengua', shortLabel: 'Lengua', durationSec: 2.6 },
  saco_vocal: { label: 'Saco vocal', shortLabel: 'Canto', durationSec: 2.8 },
  ondulacion_corporal: { label: 'Ondulación corporal', shortLabel: 'Ondular', durationSec: 2.6 },
  mover_cola: { label: 'Mover cola', shortLabel: 'Cola', durationSec: 2.8 },
  explorar: { label: 'Explorar', shortLabel: 'Explorar', durationSec: 3.4 },
  mover_branquias: { label: 'Branquias externas', shortLabel: 'Branquias', durationSec: 3.2 },
  mover_extremidades: { label: 'Mover extremidades', shortLabel: 'Patas', durationSec: 2.8 },
  nado_basico: { label: 'Nado básico', shortLabel: 'Nadar', durationSec: 3.2 },
  caminar_fondo: { label: 'Desplazamiento en fondo', shortLabel: 'Fondo', durationSec: 3.0 },
};

export const AMPHIBIAN_COLOR_SWATCHES: readonly string[] = [
  '#4fa84b',
  '#7bb842',
  '#8c7654',
  '#6c583c',
  '#f2b6c6',
  '#e89bb0',
  '#2d3238',
  '#e0a62b',
  '#3e85a8',
  '#c95838',
  '#d9d2c5',
  '#564f47',
];

export const AMPHIBIAN_GILL_SWATCHES: readonly string[] = [
  '#e05a84',
  '#d93d5c',
  '#f08ca8',
  '#7c3f58',
  '#c96d3b',
  '#4b4453',
];

export const AMPHIBIAN_SPECIES_CATALOG: readonly AmphibianSpeciesDefinition[] = [
  {
    id: 'rana',
    name: 'Rana',
    shortName: 'Rana',
    summary: 'Piel húmeda brillante, patas traseras largas palmeadas, salto parabólico y saco vocal.',
    baseLengthMeters: 0.16,
    baseHeightMeters: 0.11,
    hasTail: false,
    hasLateralTailFin: false,
    hasExternalGills: false,
    hasVocalSac: true,
    hasWebbedFeet: true,
    isAquaticCapable: true,
    supportsJumping: true,
    compatiblePupils: ['horizontal', 'redonda'],
    compatibleSurfaces: ['suelo', 'roca', 'rama', 'tronco', 'inclinada'],
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'preparacion_salto',
      'salto',
      'aterrizaje',
      'caminar',
      'capturar_lengua',
      'saco_vocal',
    ],
    limits: {
      overallSize: [0.75, 1.45],
      bodyLength: [0.85, 1.2],
      bodyWidth: [0.85, 1.25],
      build: [0.8, 1.25],
      headSize: [0.9, 1.2],
      tailLength: [0, 0],
      tailThickness: [0, 0],
      limbLength: [0.85, 1.35],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.0,
      bodyWidth: 1.0,
      build: 0.96,
      headSize: 1.05,
      tailLength: 0,
      tailThickness: 0,
      limbLength: 1.12,
      eyeColor: '#e5a828',
      pupilShape: 'horizontal',
      gillSize: 0,
      webbingAmount: 1.0,
    },
    defaultSkin: {
      finish: 'piel_humeda',
      pattern: 'manchas',
      primaryColor: '#4da848',
      secondaryColor: '#29632c',
      bellyColor: '#d9e8b8',
      gillColor: '#e05a84',
      wetness: 0.88,
    },
    defaultAnimation: 'salto',
    defaultSurface: 'roca',
    palettePresets: [
      { primaryColor: '#4da848', secondaryColor: '#29632c', bellyColor: '#d9e8b8', pattern: 'manchas' },
      { primaryColor: '#3e85c6', secondaryColor: '#1e283b', bellyColor: '#98c4e6', pattern: 'moteado' },
      { primaryColor: '#e05a38', secondaryColor: '#304f8c', bellyColor: '#f2b97e', pattern: 'degradado' },
    ],
  },
  {
    id: 'sapo',
    name: 'Sapo',
    shortName: 'Sapo',
    summary: 'Complexión robusta, piel granular seca, patas más cortas y saco vocal resonante.',
    baseLengthMeters: 0.18,
    baseHeightMeters: 0.12,
    hasTail: false,
    hasLateralTailFin: false,
    hasExternalGills: false,
    hasVocalSac: true,
    hasWebbedFeet: true,
    isAquaticCapable: false,
    supportsJumping: true,
    compatiblePupils: ['horizontal'],
    compatibleSurfaces: ['suelo', 'roca', 'inclinada'],
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'preparacion_salto',
      'salto',
      'aterrizaje',
      'caminar',
      'capturar_lengua',
      'saco_vocal',
    ],
    limits: {
      overallSize: [0.8, 1.45],
      bodyLength: [0.85, 1.2],
      bodyWidth: [0.95, 1.38],
      build: [0.95, 1.4],
      headSize: [0.9, 1.25],
      tailLength: [0, 0],
      tailThickness: [0, 0],
      limbLength: [0.75, 1.1],
    },
    defaultAnatomy: {
      overallSize: 1.05,
      bodyLength: 0.96,
      bodyWidth: 1.24,
      build: 1.26,
      headSize: 1.08,
      tailLength: 0,
      tailThickness: 0,
      limbLength: 0.88,
      eyeColor: '#d98a2b',
      pupilShape: 'horizontal',
      gillSize: 0,
      webbingAmount: 0.65,
    },
    defaultSkin: {
      finish: 'piel_granular',
      pattern: 'moteado',
      primaryColor: '#826b4b',
      secondaryColor: '#4c3b27',
      bellyColor: '#d4c6a5',
      gillColor: '#e05a84',
      wetness: 0.28,
    },
    defaultAnimation: 'saco_vocal',
    defaultSurface: 'suelo',
    palettePresets: [
      { primaryColor: '#826b4b', secondaryColor: '#4c3b27', bellyColor: '#d4c6a5', pattern: 'moteado' },
      { primaryColor: '#666348', secondaryColor: '#363625', bellyColor: '#c4c0a3', pattern: 'manchas' },
      { primaryColor: '#91583b', secondaryColor: '#4d2d1d', bellyColor: '#dbb99b', pattern: 'moteado' },
    ],
  },
  {
    id: 'salamandra',
    name: 'Salamandra',
    shortName: 'Salamandra',
    group: undefined,
    summary: 'Cuerpo alargado húmedo, manchas contrastantes, cuatro patas cortas y cola larga.',
    baseLengthMeters: 0.24,
    baseHeightMeters: 0.06,
    hasTail: true,
    hasLateralTailFin: false,
    hasExternalGills: false,
    hasVocalSac: false,
    hasWebbedFeet: false,
    isAquaticCapable: true,
    supportsJumping: false,
    compatiblePupils: ['redonda'],
    compatibleSurfaces: ['suelo', 'roca', 'tronco', 'inclinada'],
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'caminar',
      'ondulacion_corporal',
      'mover_cola',
      'explorar',
    ],
    limits: {
      overallSize: [0.75, 1.4],
      bodyLength: [0.85, 1.3],
      bodyWidth: [0.8, 1.2],
      build: [0.8, 1.2],
      headSize: [0.85, 1.2],
      tailLength: [0.85, 1.35],
      tailThickness: [0.75, 1.2],
      limbLength: [0.8, 1.2],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.12,
      bodyWidth: 0.9,
      build: 0.92,
      headSize: 1.0,
      tailLength: 1.18,
      tailThickness: 0.9,
      limbLength: 0.94,
      eyeColor: '#1f2428',
      pupilShape: 'redonda',
      gillSize: 0,
      webbingAmount: 0.2,
    },
    defaultSkin: {
      finish: 'piel_humeda',
      pattern: 'manchas',
      primaryColor: '#292c30',
      secondaryColor: '#f0b429',
      bellyColor: '#484d54',
      gillColor: '#e05a84',
      wetness: 0.85,
    },
    defaultAnimation: 'ondulacion_corporal',
    defaultSurface: 'tronco',
    palettePresets: [
      { primaryColor: '#292c30', secondaryColor: '#f0b429', bellyColor: '#484d54', pattern: 'manchas' },
      { primaryColor: '#d96236', secondaryColor: '#2d231f', bellyColor: '#f0b384', pattern: 'moteado' },
      { primaryColor: '#3a5743', secondaryColor: '#a6c96a', bellyColor: '#98ad8b', pattern: 'rayas' },
    ],
  } as AmphibianSpeciesDefinition,
  {
    id: 'ajolote',
    name: 'Ajolote mexicano',
    shortName: 'Ajolote',
    summary: 'Branquias externas plumosas, cabeza ancha, extremidades pequeñas y cola aplanada lateralmente.',
    baseLengthMeters: 0.26,
    baseHeightMeters: 0.08,
    hasTail: true,
    hasLateralTailFin: true,
    hasExternalGills: true,
    hasVocalSac: false,
    hasWebbedFeet: true,
    isAquaticCapable: true,
    supportsJumping: false,
    compatiblePupils: ['redonda'],
    compatibleSurfaces: ['suelo', 'roca'],
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'mover_branquias',
      'mover_extremidades',
      'mover_cola',
      'nado_basico',
      'caminar_fondo',
    ],
    limits: {
      overallSize: [0.75, 1.45],
      bodyLength: [0.85, 1.25],
      bodyWidth: [0.85, 1.25],
      build: [0.85, 1.25],
      headSize: [0.95, 1.3],
      tailLength: [0.9, 1.35],
      tailThickness: [0.8, 1.25],
      limbLength: [0.75, 1.15],
    },
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.04,
      bodyWidth: 1.04,
      build: 1.0,
      headSize: 1.16,
      tailLength: 1.22,
      tailThickness: 0.96,
      limbLength: 0.84,
      eyeColor: '#1f2328',
      pupilShape: 'redonda',
      gillSize: 1.08,
      webbingAmount: 0.45,
    },
    defaultSkin: {
      finish: 'piel_satinada',
      pattern: 'degradado',
      primaryColor: '#f4c0ce',
      secondaryColor: '#e795ad',
      bellyColor: '#fce6ec',
      gillColor: '#e04f7b',
      wetness: 0.92,
    },
    defaultAnimation: 'nado_basico',
    defaultSurface: 'suelo',
    palettePresets: [
      { primaryColor: '#f4c0ce', secondaryColor: '#e795ad', bellyColor: '#fce6ec', gillColor: '#e04f7b', pattern: 'degradado' },
      { primaryColor: '#565947', secondaryColor: '#2d3025', bellyColor: '#989a84', gillColor: '#7a4854', pattern: 'moteado' },
      { primaryColor: '#f0ca62', secondaryColor: '#d99832', bellyColor: '#faebc2', gillColor: '#e06b5c', pattern: 'degradado' },
      { primaryColor: '#2f323a', secondaryColor: '#1b1d24', bellyColor: '#4c515e', gillColor: '#5c3c54', pattern: 'liso' },
    ],
  },
];

export function findAmphibianSpecies(species: AmphibianSpeciesId): AmphibianSpeciesDefinition {
  return (
    AMPHIBIAN_SPECIES_CATALOG.find((item) => item.id === species) ?? AMPHIBIAN_SPECIES_CATALOG[0]
  );
}

export function resolveCompatibleAmphibianAnimation(
  species: AmphibianSpeciesId,
  animation: AmphibianAnimationId
): AmphibianAnimationId {
  const sp = findAmphibianSpecies(species);
  if (sp.compatibleAnimations.includes(animation)) return animation;
  return sp.defaultAnimation;
}

export function resolveCompatibleAmphibianSurface(
  species: AmphibianSpeciesId,
  surface: HerpSurfaceId
): HerpSurfaceId {
  const sp = findAmphibianSpecies(species);
  if (sp.compatibleSurfaces.includes(surface)) return surface;
  return sp.defaultSurface;
}

export function createDefaultAmphibianTrajectory(
  species: AmphibianSpeciesId
): HerpTrajectoryPoint[] {
  if (species === 'ajolote') {
    return [
      { x: -0.75, y: 0.14, z: -0.25 },
      { x: -0.15, y: 0.22, z: 0.22 },
      { x: 0.45, y: 0.16, z: -0.18 },
      { x: 0.85, y: 0.2, z: 0.15 },
    ];
  }
  return [
    { x: -0.5, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 0.5, y: 0, z: 0 },
  ];
}

export function createDefaultAmphibianConfig(
  species: AmphibianSpeciesId,
  overrides?: { id?: string; name?: string }
): AmphibianConfig {
  const sp = findAmphibianSpecies(species);
  const now = Date.now();
  const name = overrides?.name?.trim() || sp.name;
  return {
    format: 'anima-amphibian-config',
    schemaVersion: 1,
    id: overrides?.id || generateAmphibianId(species),
    name,
    shortName: makeShortHerpName(name),
    species,
    anatomy: { ...sp.defaultAnatomy },
    skin: { ...sp.defaultSkin },
    defaultAnimation: sp.defaultAnimation,
    behavior: 'relajado',
    surface: sp.defaultSurface,
    trajectory: createDefaultAmphibianTrajectory(species),
    outlineDefault: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function computeAmphibianDimensions(config: AmphibianConfig): {
  lengthMeters: number;
  heightMeters: number;
} {
  const sp = findAmphibianSpecies(config.species);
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
      (0.75 + 0.25 * config.anatomy.limbLength)
    ).toFixed(2)
  );
  return { lengthMeters, heightMeters };
}

export function normalizeAmphibianConfig(raw: unknown): AmphibianConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.format !== 'anima-amphibian-config') return null;

  const speciesCandidate = typeof obj.species === 'string' ? obj.species : 'rana';
  const sp =
    AMPHIBIAN_SPECIES_CATALOG.find((s) => s.id === speciesCandidate) ??
    AMPHIBIAN_SPECIES_CATALOG[0];

  const rawAnat = (obj.anatomy ?? {}) as Record<string, unknown>;
  const rawSkin = (obj.skin ?? {}) as Record<string, unknown>;
  const pupilCandidate = String(
    rawAnat.pupilShape ?? sp.defaultAnatomy.pupilShape
  ) as Extract<ReptilePupilShape, 'redonda' | 'horizontal'>;
  const pupilShape = sp.compatiblePupils.includes(pupilCandidate)
    ? pupilCandidate
    : sp.compatiblePupils[0];

  const finishCandidate = String(rawSkin.finish ?? sp.defaultSkin.finish) as AmphibianSkinFinish;
  const validFinishes: AmphibianSkinFinish[] = ['piel_humeda', 'piel_granular', 'piel_satinada'];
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

  const surface = resolveCompatibleAmphibianSurface(
    sp.id,
    String(obj.surface ?? sp.defaultSurface) as HerpSurfaceId
  );
  const defaultAnimation = resolveCompatibleAmphibianAnimation(
    sp.id,
    String(obj.defaultAnimation ?? sp.defaultAnimation) as AmphibianAnimationId
  );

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
    typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateAmphibianId(sp.id);
  const now = Date.now();

  return {
    format: 'anima-amphibian-config',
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
      tailLength: sp.hasTail
        ? clampNum(
            Number(rawAnat.tailLength),
            sp.limits.tailLength[0],
            sp.limits.tailLength[1],
            sp.defaultAnatomy.tailLength
          )
        : 0,
      tailThickness: sp.hasTail
        ? clampNum(
            Number(rawAnat.tailThickness),
            sp.limits.tailThickness[0],
            sp.limits.tailThickness[1],
            sp.defaultAnatomy.tailThickness
          )
        : 0,
      limbLength: clampNum(
        Number(rawAnat.limbLength),
        sp.limits.limbLength[0],
        sp.limits.limbLength[1],
        sp.defaultAnatomy.limbLength
      ),
      eyeColor: sanitizeHex(rawAnat.eyeColor, sp.defaultAnatomy.eyeColor),
      pupilShape,
      gillSize: sp.hasExternalGills
        ? clampNum(Number(rawAnat.gillSize), 0.7, 1.45, sp.defaultAnatomy.gillSize)
        : 0,
      webbingAmount: sp.hasWebbedFeet
        ? clampNum(Number(rawAnat.webbingAmount), 0.2, 1.2, sp.defaultAnatomy.webbingAmount)
        : 0,
    },
    skin: {
      finish,
      pattern,
      primaryColor: sanitizeHex(rawSkin.primaryColor, sp.defaultSkin.primaryColor),
      secondaryColor: sanitizeHex(rawSkin.secondaryColor, sp.defaultSkin.secondaryColor),
      bellyColor: sanitizeHex(rawSkin.bellyColor, sp.defaultSkin.bellyColor),
      gillColor: sanitizeHex(rawSkin.gillColor, sp.defaultSkin.gillColor),
      wetness: clampNum(Number(rawSkin.wetness), 0.1, 1.0, sp.defaultSkin.wetness),
    },
    defaultAnimation,
    behavior,
    surface,
    trajectory: trajectory.length >= 2 ? trajectory : createDefaultAmphibianTrajectory(sp.id),
    outlineDefault: typeof obj.outlineDefault === 'boolean' ? obj.outlineDefault : true,
    createdAt: Number.isFinite(Number(obj.createdAt)) ? Number(obj.createdAt) : now,
    updatedAt: Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : now,
  };
}

export function parseAmphibianConfigJson(
  jsonText: string
): { config: AmphibianConfig; error?: undefined } | { config?: undefined; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const normalized = normalizeAmphibianConfig(parsed);
    if (!normalized) {
      return {
        error: 'El archivo JSON no tiene el formato versionado válido de AmphibianConfig.',
      };
    }
    return { config: normalized };
  } catch {
    return { error: 'No se pudo leer el archivo JSON de anfibio.' };
  }
}

export function randomizeAmphibianConfig(current: AmphibianConfig): AmphibianConfig {
  const sp = findAmphibianSpecies(current.species);
  const next = cloneAmphibianConfig(current);
  const randIn = (min: number, max: number) =>
    Number((min + Math.random() * (max - min)).toFixed(2));
  const preset = sp.palettePresets[Math.floor(Math.random() * sp.palettePresets.length)] ?? {};

  next.anatomy.overallSize = randIn(sp.limits.overallSize[0], sp.limits.overallSize[1]);
  next.anatomy.bodyLength = randIn(sp.limits.bodyLength[0], sp.limits.bodyLength[1]);
  next.anatomy.bodyWidth = randIn(sp.limits.bodyWidth[0], sp.limits.bodyWidth[1]);
  next.anatomy.build = randIn(sp.limits.build[0], sp.limits.build[1]);
  next.anatomy.headSize = randIn(sp.limits.headSize[0], sp.limits.headSize[1]);
  next.anatomy.limbLength = randIn(sp.limits.limbLength[0], sp.limits.limbLength[1]);
  if (sp.hasTail) {
    next.anatomy.tailLength = randIn(sp.limits.tailLength[0], sp.limits.tailLength[1]);
    next.anatomy.tailThickness = randIn(sp.limits.tailThickness[0], sp.limits.tailThickness[1]);
  }
  next.anatomy.pupilShape =
    sp.compatiblePupils[Math.floor(Math.random() * sp.compatiblePupils.length)];
  next.skin = {
    ...next.skin,
    ...preset,
  };
  next.updatedAt = Date.now();
  return next;
}
