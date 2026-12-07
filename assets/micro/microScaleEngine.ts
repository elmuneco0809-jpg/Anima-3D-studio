import {
  ARTHROPOD_SPECIES_CATALOG,
  findArthropodSpecies,
  type ArthropodSpeciesId,
} from '../arthropods';

// ============================================================================
// §4. MULTISCALE WORLD ENGINE — Coherent Metric System (Reference Unit: Meter)
// ============================================================================

export type PhysicalUnitId = 'm' | 'cm' | 'mm' | 'um';

export type ScalePresetId =
  | 'human_normal'
  | 'human_30cm'
  | 'human_10cm'
  | 'human_1cm'
  | 'human_5mm'
  | 'human_1mm'
  | 'microscopic_illustrative'
  | 'custom';

export interface ScalePresetDefinition {
  id: ScalePresetId;
  label: string;
  shortLabel: string;
  characterHeightMeters: number;
  summary: string;
  scientificNote: string;
  /** True when the scale moves into illustrative microscopic visualization (< 0.5 mm) */
  isIllustrativeMicroscopic: boolean;
}

export const NORMAL_HUMAN_HEIGHT_M = 1.75;
export const NORMAL_HUMAN_MASS_KG = 70.0;
export const NORMAL_HUMAN_SURFACE_AREA_M2 = 1.82;
export const WATER_SURFACE_TENSION_N_PER_M = 0.0728; // Water-air at ~20°C
export const WATER_DENSITY_KG_M3 = 998;
export const AIR_DENSITY_KG_M3 = 1.225;
export const GRAVITY_M_S2 = 9.81;

export const SCALE_PRESETS: readonly ScalePresetDefinition[] = [
  {
    id: 'human_normal',
    label: 'Humano normal (1.75 m)',
    shortLabel: '1.75 m',
    characterHeightMeters: 1.75,
    summary: 'Escala humana estándar de referencia.',
    scientificNote: 'Referencia base (factor 1:1).',
    isIllustrativeMicroscopic: false,
  },
  {
    id: 'human_30cm',
    label: 'Humano de 30 cm',
    shortLabel: '30 cm',
    characterHeightMeters: 0.3,
    summary: 'Altura aproximada de una figura grande o ave mediana.',
    scientificNote: 'Relación 1:5.8 respecto a 1.75 m.',
    isIllustrativeMicroscopic: false,
  },
  {
    id: 'human_10cm',
    label: 'Humano de 10 cm',
    shortLabel: '10 cm',
    characterHeightMeters: 0.1,
    summary: 'Muebles monumentales; insectos aún más pequeños que el personaje.',
    scientificNote: 'Relación 1:17.5 respecto a 1.75 m.',
    isIllustrativeMicroscopic: false,
  },
  {
    id: 'human_1cm',
    label: 'Humano de 1 cm',
    shortLabel: '1 cm',
    characterHeightMeters: 0.01,
    summary: 'Tamaño comparable al de una hormiga grande o abeja obrera.',
    scientificNote: 'Relación 1:175; tensión superficial y fibras ya son relevantes.',
    isIllustrativeMicroscopic: false,
  },
  {
    id: 'human_5mm',
    label: 'Humano de 5 mm (Hormiga)',
    shortLabel: '5 mm',
    characterHeightMeters: 0.005,
    summary: 'Escala protagonista: una hormiga grande supera en tamaño a Daniel y las gotas son enormes.',
    scientificNote: 'Premisa ficticia 1:350; consecuencias físicas inspiradas en principios reales.',
    isIllustrativeMicroscopic: false,
  },
  {
    id: 'human_1mm',
    label: 'Humano de 1 mm',
    shortLabel: '1 mm',
    characterHeightMeters: 0.001,
    summary: 'Granos de arena y azúcar se vuelven peñascos; las fibras parecen troncos.',
    scientificNote: 'Relación 1:1,750; fuerzas capilares y viscosidad aérea dominan.',
    isIllustrativeMicroscopic: false,
  },
  {
    id: 'microscopic_illustrative',
    label: 'Escala microscópica ilustrativa (50 µm)',
    shortLabel: '50 µm',
    characterHeightMeters: 0.00005,
    summary: 'Visualización científica ilustrativa donde el polen y esporas son estructuras visibles.',
    scientificNote: 'Representación educativa ilustrativa (no simulación cuántica/molecular).',
    isIllustrativeMicroscopic: true,
  },
  {
    id: 'custom',
    label: 'Escala personalizada',
    shortLabel: 'Manual',
    characterHeightMeters: 0.005,
    summary: 'Altura física configurable libremente desde 50 µm hasta 1.75 m.',
    scientificNote: 'Conversión automática coherente en m / cm / mm / µm.',
    isIllustrativeMicroscopic: false,
  },
];

export function convertFromMeters(meters: number, unit: PhysicalUnitId): number {
  switch (unit) {
    case 'm':
      return meters;
    case 'cm':
      return meters * 100;
    case 'mm':
      return meters * 1000;
    case 'um':
      return meters * 1_000_000;
  }
}

export function convertToMeters(value: number, unit: PhysicalUnitId): number {
  switch (unit) {
    case 'm':
      return value;
    case 'cm':
      return value / 100;
    case 'mm':
      return value / 1000;
    case 'um':
      return value / 1_000_000;
  }
}

export function formatPhysicalDimension(meters: number): string {
  const abs = Math.abs(meters);
  if (abs >= 0.8) return `${meters.toFixed(2)} m`;
  if (abs >= 0.05) return `${(meters * 100).toFixed(1)} cm`;
  if (abs >= 0.0008) return `${(meters * 1000).toFixed(1)} mm`;
  return `${(meters * 1_000_000).toFixed(0)} µm`;
}

export function getScalePreset(id: ScalePresetId): ScalePresetDefinition {
  return SCALE_PRESETS.find((p) => p.id === id) ?? SCALE_PRESETS[4];
}

/**
 * Logarithmic interpolation between two physical heights so smooth zoom transitions
 * from 1.75 m -> 5 mm feel cinematically uniform across orders of magnitude.
 */
export function interpolateScaleLog(
  fromHeightMeters: number,
  toHeightMeters: number,
  t: number
): number {
  const clamped = Math.max(0, Math.min(1, t));
  const a = Math.max(1e-6, fromHeightMeters);
  const b = Math.max(1e-6, toHeightMeters);
  return Math.exp(Math.log(a) * (1 - clamped) + Math.log(b) * clamped);
}

/**
 * World-Rescaling Strategy to preserve 32-bit WebGL float precision, crisp shadows,
 * skeletal IK accuracy, and clip-free macro cameras at any scale down to micrometers.
 *
 * Instead of shrinking Daniel to 0.005 Three.js units (where depth buffer and shadows break),
 * Daniel always lives near ~1.75 local render units while the surrounding macro world and
 * arthropods scale coherently by `worldUnitsPerMeter = NORMAL_HUMAN_HEIGHT_M / characterHeightMeters`.
 */
export interface RenderScaleContext {
  characterHeightMeters: number;
  scaleFactorVsNormal: number;
  /** Number of Three.js render units corresponding to 1 physical meter */
  worldUnitsPerMeter: number;
  /** Safe perspective camera near clipping plane in render units */
  cameraNear: number;
  /** Safe perspective camera far clipping plane in render units */
  cameraFar: number;
  /** Tight directional shadow frustum half-extent in render units */
  shadowFrustumHalfSize: number;
  /** Adaptive shadow normal bias in render units */
  shadowNormalBias: number;
  /** Fog start/end in render units */
  fogNear: number;
  fogFar: number;
  /** Relative step speed in render units per second (accounts for perceived cadence) */
  strideSpeedUnitsPerSec: number;
  /** Whether microscopic-only particles (pollen detail / spores) should be visible */
  microscopicParticlesVisible: boolean;
}

export function computeRenderScaleContext(characterHeightMeters: number): RenderScaleContext {
  const h = Math.max(0.00005, Math.min(2.5, characterHeightMeters));
  const scaleFactorVsNormal = h / NORMAL_HUMAN_HEIGHT_M;
  const worldUnitsPerMeter = NORMAL_HUMAN_HEIGHT_M / h;

  // Because Daniel is kept in canonical ~1.75 render units, camera near/far and shadow
  // frustum remain numerically well-conditioned across ALL 5 orders of magnitude!
  const macroDepthBoost = h < 0.02 ? 1.0 : h < 0.2 ? 0.85 : 0.7;
  return {
    characterHeightMeters: h,
    scaleFactorVsNormal,
    worldUnitsPerMeter,
    cameraNear: 0.04,
    cameraFar: 220,
    shadowFrustumHalfSize: h < 0.05 ? 11.5 : 14.0,
    shadowNormalBias: 0.022,
    fogNear: 18 * macroDepthBoost,
    fogFar: 92 * macroDepthBoost + 24,
    strideSpeedUnitsPerSec: 1.35 * Math.pow(scaleFactorVsNormal, -0.06),
    microscopicParticlesVisible: h <= 0.002,
  };
}

/**
 * Converts a physical length in meters into Three.js render units under the active scale context.
 */
export function metersToRenderUnits(meters: number, ctx: RenderScaleContext): number {
  return meters * ctx.worldUnitsPerMeter;
}

// ============================================================================
// §5. SCALE COMPARISON SYSTEM — Species-Accurate & Everyday Objects
// ============================================================================

export type ComparisonPresetId =
  | 'daniel_vs_hormiga'
  | 'daniel_vs_moneda'
  | 'daniel_vs_gota'
  | 'daniel_vs_fibra'
  | 'daniel_vs_arana'
  | 'hormiga_vs_zapato';

export interface ScaleReferenceItem {
  id: string;
  label: string;
  category: 'human' | 'arthropod' | 'everyday_object' | 'nature';
  heightMeters: number;
  lengthMeters: number;
  widthMeters: number;
  speciesId?: ArthropodSpeciesId;
  accentColor: string;
  note: string;
}

export interface ScaleComparisonPreset {
  id: ComparisonPresetId;
  title: string;
  subtitle: string;
  left: ScaleReferenceItem;
  right: ScaleReferenceItem;
  recommendedCharacterHeightMeters: number;
  distanceMeters: number;
}

export function buildSpeciesReferenceItem(speciesId: ArthropodSpeciesId): ScaleReferenceItem {
  const sp = findArthropodSpecies(speciesId);
  return {
    id: `arthropod_${sp.id}`,
    label: sp.name,
    category: 'arthropod',
    heightMeters: sp.realHeightMeters,
    lengthMeters: sp.realLengthMeters,
    widthMeters: sp.realWidthMeters,
    speciesId: sp.id,
    accentColor: sp.defaultMaterial.primaryColor,
    note: `Dimensión real de especie: ${formatPhysicalDimension(sp.realLengthMeters)} largo × ${formatPhysicalDimension(sp.realHeightMeters)} alto.`,
  };
}

export function getAllArthropodScaleDimensions(): readonly {
  id: ArthropodSpeciesId;
  name: string;
  lengthMeters: number;
  heightMeters: number;
  formattedLength: string;
}[] {
  return ARTHROPOD_SPECIES_CATALOG.map((sp) => ({
    id: sp.id,
    name: sp.name,
    lengthMeters: sp.realLengthMeters,
    heightMeters: sp.realHeightMeters,
    formattedLength: formatPhysicalDimension(sp.realLengthMeters),
  }));
}

export function buildScaleComparisonPreset(
  presetId: ComparisonPresetId,
  characterHeightMeters = 0.005
): ScaleComparisonPreset {
  const danielItem: ScaleReferenceItem = {
    id: 'daniel_scaled',
    label: `Daniel (${formatPhysicalDimension(characterHeightMeters)})`,
    category: 'human',
    heightMeters: characterHeightMeters,
    lengthMeters: characterHeightMeters * 0.26,
    widthMeters: characterHeightMeters * 0.34,
    accentColor: '#38BDF8',
    note: 'Personaje humano reducido ficticiamente con proporciones coherentes.',
  };

  switch (presetId) {
    case 'daniel_vs_hormiga': {
      const ant = buildSpeciesReferenceItem('hormiga');
      return {
        id: presetId,
        title: 'Daniel frente a una hormiga',
        subtitle: `Daniel (${formatPhysicalDimension(characterHeightMeters)}) vs Hormiga obrera (${formatPhysicalDimension(ant.lengthMeters)} largo)`,
        left: danielItem,
        right: ant,
        recommendedCharacterHeightMeters: 0.005,
        distanceMeters: Math.max(characterHeightMeters * 1.4, ant.lengthMeters * 0.9),
      };
    }
    case 'daniel_vs_moneda':
      return {
        id: presetId,
        title: 'Daniel frente a una moneda',
        subtitle: `Daniel (${formatPhysicalDimension(characterHeightMeters)}) vs Moneda metálica (24.0 mm Ø)`,
        left: danielItem,
        right: {
          id: 'coin_24mm',
          label: 'Moneda (24 mm)',
          category: 'everyday_object',
          heightMeters: 0.024,
          lengthMeters: 0.024,
          widthMeters: 0.0022,
          accentColor: '#F59E0B',
          note: 'Moneda estándar de 24 mm de diámetro y 2.2 mm de grosor.',
        },
        recommendedCharacterHeightMeters: 0.005,
        distanceMeters: 0.014,
      };
    case 'daniel_vs_gota':
      return {
        id: presetId,
        title: 'Daniel frente a una gota de agua',
        subtitle: `Daniel (${formatPhysicalDimension(characterHeightMeters)}) vs Gota de rocío (4.2 mm)`,
        left: danielItem,
        right: {
          id: 'water_drop_4mm',
          label: 'Gota de agua (4.2 mm)',
          category: 'nature',
          heightMeters: 0.0034,
          lengthMeters: 0.0042,
          widthMeters: 0.0042,
          accentColor: '#22D3EE',
          note: 'A 5 mm la tensión superficial domina sobre la gravedad local.',
        },
        recommendedCharacterHeightMeters: 0.005,
        distanceMeters: 0.006,
      };
    case 'daniel_vs_fibra':
      return {
        id: presetId,
        title: 'Daniel junto a una fibra de alfombra',
        subtitle: `Daniel (${formatPhysicalDimension(characterHeightMeters)}) vs Fibra textil (12 mm alto)`,
        left: danielItem,
        right: {
          id: 'carpet_fiber_12mm',
          label: 'Fibra de alfombra (12 mm)',
          category: 'everyday_object',
          heightMeters: 0.012,
          lengthMeters: 0.0012,
          widthMeters: 0.0012,
          accentColor: '#C084FC',
          note: 'Una alfombra doméstica equivale a un bosque denso de 4–6 metros relativos.',
        },
        recommendedCharacterHeightMeters: 0.005,
        distanceMeters: 0.0045,
      };
    case 'daniel_vs_arana': {
      const spider = buildSpeciesReferenceItem('arana_domestica');
      return {
        id: presetId,
        title: 'Daniel junto a una araña doméstica',
        subtitle: `Daniel (${formatPhysicalDimension(characterHeightMeters)}) vs Araña doméstica (${formatPhysicalDimension(spider.lengthMeters)})`,
        left: danielItem,
        right: spider,
        recommendedCharacterHeightMeters: 0.005,
        distanceMeters: 0.018,
      };
    }
    case 'hormiga_vs_zapato': {
      const ant = buildSpeciesReferenceItem('hormiga');
      return {
        id: presetId,
        title: 'Hormiga junto a un zapato humano',
        subtitle: `Hormiga (${formatPhysicalDimension(ant.lengthMeters)}) vs Zapato deportivo (29.0 cm)`,
        left: ant,
        right: {
          id: 'human_shoe_29cm',
          label: 'Zapato humano (29 cm)',
          category: 'everyday_object',
          heightMeters: 0.11,
          lengthMeters: 0.29,
          widthMeters: 0.105,
          accentColor: '#64748B',
          note: 'Un calzado común supera 20 veces la longitud de una hormiga obrera.',
        },
        recommendedCharacterHeightMeters: 0.01,
        distanceMeters: 0.045,
      };
    }
  }
}

export const SCALE_COMPARISON_PRESET_IDS: readonly ComparisonPresetId[] = [
  'daniel_vs_hormiga',
  'daniel_vs_moneda',
  'daniel_vs_gota',
  'daniel_vs_fibra',
  'daniel_vs_arana',
  'hormiga_vs_zapato',
];

// ============================================================================
// §11. SCALE PHYSICS VISUALIZATION — Honest Calculated vs Illustrative Metrics
// ============================================================================

export type PhysicsFidelityKind =
  | 'calculated_formula'
  | 'simplified_simulation'
  | 'cinematic_illustration';

export interface ScalePhysicsReport {
  characterHeightMeters: number;
  /** Linear scale ratio r = h / 1.75 */
  linearRatio: number;
  /** Inverse linear scale (e.g., 350 for 5 mm) */
  reductionFactor: number;
  squareCube: {
    fidelity: PhysicsFidelityKind;
    heightRatio: number;
    surfaceAreaRatio: number; // r^2
    volumeRatio: number; // r^3
    estimatedSurfaceAreaM2: number;
    estimatedMassKg: number;
    estimatedMassMg: number;
    surfaceToVolumeMultiplier: number; // 1 / r
  };
  airResistance: {
    fidelity: PhysicsFidelityKind;
    normalTerminalVelocityMs: number;
    scaledTerminalVelocityMs: number;
    fallDistanceMeters: number;
    normalFallTimeSec: number;
    scaledFallTimeSec: number;
    honestDisclaimer: string;
  };
  relativeStrength: {
    fidelity: PhysicsFidelityKind;
    crossSectionToMassRatio: number; // 1 / r under ideal isometric scaling
    honestDisclaimer: string;
  };
  thermalTransfer: {
    fidelity: PhysicsFidelityKind;
    heatLossRateMultiplier: number; // proportional to area/volume = 1/r
    summary: string;
  };
  adhesionAndSurfaceTension: {
    fidelity: PhysicsFidelityKind;
    /** Bond number Bo = rho * g * L^2 / gamma (< 1 means surface tension dominates gravity) */
    bondNumber: number;
    surfaceTensionDominates: boolean;
    dropletWeightNewtons: number;
    perimeterCapillaryForceNewtons: number;
    summary: string;
  };
}

export function computeScalePhysicsReport(
  characterHeightMeters: number,
  fallHeightMeters = 2.0
): ScalePhysicsReport {
  const h = Math.max(0.00005, Math.min(2.5, characterHeightMeters));
  const r = h / NORMAL_HUMAN_HEIGHT_M;
  const invR = 1 / r;

  const areaRatio = r * r;
  const volumeRatio = r * r * r;
  const estMassKg = NORMAL_HUMAN_MASS_KG * volumeRatio;
  const estAreaM2 = NORMAL_HUMAN_SURFACE_AREA_M2 * areaRatio;

  // Simplified quadratic aerodynamic terminal velocity:
  // v_t = sqrt(2 m g / (rho * C_d * A)) -> scales with sqrt(r) for geometrically similar bodies!
  const normalCd = 1.0;
  const normalFrontalArea = 0.72; // m^2 spread-eagle posture
  const normalVt = Math.sqrt(
    (2 * NORMAL_HUMAN_MASS_KG * GRAVITY_M_S2) / (AIR_DENSITY_KG_M3 * normalCd * normalFrontalArea)
  );
  const scaledVt = Math.max(0.15, normalVt * Math.sqrt(r));

  // Simplified fall time with drag: t = (v_t / g) * acosh(exp(g * d / v_t^2))
  const computeDragFallTime = (dist: number, vt: number): number => {
    const x = (GRAVITY_M_S2 * dist) / (vt * vt);
    if (x > 20) {
      return (vt / GRAVITY_M_S2) * (x + Math.log(2));
    }
    return (vt / GRAVITY_M_S2) * Math.acosh(Math.exp(x));
  };

  // Bond number Bo = rho * g * R^2 / gamma for a droplet of characteristic radius R = 0.42 * h
  // (Water capillary length l_c = sqrt(gamma/(rho*g)) ≈ 2.72 mm -> at 5 mm scale R ≈ 2.1 mm => Bo ≈ 0.59 < 1!)
  const dropletRadius = h * 0.42;
  const bondNumber = (WATER_DENSITY_KG_M3 * GRAVITY_M_S2 * dropletRadius * dropletRadius) / WATER_SURFACE_TENSION_N_PER_M;
  const dropletVolume = (4 / 3) * Math.PI * Math.pow(dropletRadius, 3);
  const dropletWeightN = WATER_DENSITY_KG_M3 * dropletVolume * GRAVITY_M_S2;
  const capillaryForceN = 2 * Math.PI * dropletRadius * WATER_SURFACE_TENSION_N_PER_M;

  return {
    characterHeightMeters: h,
    linearRatio: r,
    reductionFactor: invR,
    squareCube: {
      fidelity: 'calculated_formula',
      heightRatio: r,
      surfaceAreaRatio: areaRatio,
      volumeRatio,
      estimatedSurfaceAreaM2: estAreaM2,
      estimatedMassKg: estMassKg,
      estimatedMassMg: estMassKg * 1_000_000,
      surfaceToVolumeMultiplier: invR,
    },
    airResistance: {
      fidelity: 'simplified_simulation',
      normalTerminalVelocityMs: normalVt,
      scaledTerminalVelocityMs: scaledVt,
      fallDistanceMeters: fallHeightMeters,
      normalFallTimeSec: computeDragFallTime(fallHeightMeters, normalVt),
      scaledFallTimeSec: computeDragFallTime(fallHeightMeters, scaledVt),
      honestDisclaimer:
        'Estimación aerodinámica simplificada (semejanza geométrica). La menor velocidad terminal reduce la energía relativa, pero no garantiza que un humano reducido sobreviviría a cualquier caída.',
    },
    relativeStrength: {
      fidelity: 'cinematic_illustration',
      crossSectionToMassRatio: invR,
      honestDisclaimer:
        'Comparación conceptual basada en área transversal muscular (∝ L²) frente a masa (∝ L³). No implica capacidades sobrehumanas garantizadas ni biología viable al reducir un organismo real.',
    },
    thermalTransfer: {
      fidelity: 'calculated_formula',
      heatLossRateMultiplier: invR,
      summary: `Con una relación superficie/volumen ${invR.toFixed(1)}× mayor, la pérdida de calor por unidad de masa se acelera drásticamente en ambientes fríos o húmedos.`,
    },
    adhesionAndSurfaceTension: {
      fidelity: 'calculated_formula',
      bondNumber,
      surfaceTensionDominates: bondNumber < 1,
      dropletWeightNewtons: dropletWeightN,
      perimeterCapillaryForceNewtons: capillaryForceN,
      summary:
        bondNumber < 1
          ? `Número de Bond = ${bondNumber.toFixed(3)} (< 1): la tensión superficial y las fuerzas de adhesión superan localmente a la gravedad, haciendo que una película de agua atrape a un cuerpo milimétrico.`
          : `Número de Bond = ${bondNumber.toFixed(2)} (≥ 1): a esta escala la gravedad domina sobre la tensión superficial.`,
    },
  };
}

/**
 * Evaluates simplified comparative fall heights at elapsed time t (for Demo B & Fall Lab).
 * Returns vertical position y in [0..fallDistanceMeters] (0 = landed).
 */
export function evaluateComparativeFallPosition(
  elapsedSec: number,
  fallDistanceMeters: number,
  terminalVelocityMs: number
): { altitudeMeters: number; velocityMs: number; landed: boolean } {
  const t = Math.max(0, elapsedSec);
  const vt = Math.max(0.15, terminalVelocityMs);
  const g = GRAVITY_M_S2;
  // Exact analytical solution for quadratic drag from rest:
  // z(t) = (vt^2 / g) * ln(cosh(g * t / vt))
  const arg = (g * t) / vt;
  const dropped =
    arg > 20
      ? ((vt * vt) / g) * (arg - Math.log(2))
      : ((vt * vt) / g) * Math.log(Math.cosh(arg));
  const velocityMs = vt * Math.tanh(arg);
  if (dropped >= fallDistanceMeters) {
    return { altitudeMeters: 0, velocityMs: 0, landed: true };
  }
  return {
    altitudeMeters: fallDistanceMeters - dropped,
    velocityMs,
    landed: false,
  };
}
