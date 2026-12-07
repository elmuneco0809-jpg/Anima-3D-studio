/**
 * Planet Studio v1.0 — Solar System Library, Earth Studio Presets, Planet Creator Templates,
 * Procedural Seeded Generator, What If Scenarios & 8 Mandatory Demos
 *
 * All astronomical reference parameters sourced from:
 * - NASA Planetary Fact Sheets (NSSDC)
 * - NASA JPL Solar System Dynamics (SSD / HORIZONS)
 * - CODATA 2018 / IAU 2012
 */

import {
  AU_METERS,
  EARTH_AXIAL_TILT_DEG,
  EARTH_EQUATORIAL_RADIUS_M,
  EARTH_MASS_KG,
  EARTH_MEAN_RADIUS_M,
  EARTH_MOON_SEMI_MAJOR_AXIS_M,
  EARTH_ORBITAL_PERIOD_SECONDS,
  EARTH_SIDEREAL_DAY_SECONDS,
  MOON_MASS_KG,
  MOON_MEAN_RADIUS_M,
  SECONDS_PER_DAY,
  SECONDS_PER_HOUR,
  SOLAR_MASS_KG,
  SOLAR_RADIUS_M,
  computeMassFromDensityAndRadiusKg,
  computeMassFromGravityAndRadiusKg,
  computeMeanDensityKgM3,
  computeSurfaceGravityMs2,
} from '../physics';
import type {
  AtmosphereConfig,
  AtmospherePresetId,
  CelestialBodyProfile,
  EarthLayerFlags,
  EarthStatePresetId,
  InteriorConfig,
  InteriorLayerDefinition,
  MoonInstanceConfig,
  PlanetBaseTemplateId,
  PlanetDemoDefinition,
  PlanetDemoId,
  PlanetSimulationMode,
  PlanetaryCameraPresetId,
  ProceduralPlanetParams,
  ProceduralTraitLocks,
  RingConfig,
  RingPresetId,
  SpaceEnvironmentPresetId,
  WhatIfExperimentId,
  WhatIfScenarioConfig,
} from './planetTypes';

export const DEFAULT_EARTH_LAYERS: EarthLayerFlags = {
  superficie: true,
  continentes: true,
  oceanos: true,
  relieve: true,
  casquetesPolares: true,
  atmosfera: true,
  nubes: true,
  iluminacionNocturna: true,
  capasInternas: true,
};

export const ATMOSPHERE_PRESETS: Readonly<Record<AtmospherePresetId, AtmosphereConfig & { label: string }>> = {
  tierra: {
    label: 'Tierra (N₂/O₂ Rayleigh)',
    enabled: true,
    preset: 'tierra',
    colorHex: '#4aa3ff',
    secondaryColorHex: '#93d5ff',
    density: 0.68,
    thickness: 0.068,
    glowIntensity: 0.82,
    scatterIntensity: 0.72,
  },
  marte: {
    label: 'Marte (CO₂ tenue y polvo)',
    enabled: true,
    preset: 'marte',
    colorHex: '#d98c62',
    secondaryColorHex: '#f0b892',
    density: 0.24,
    thickness: 0.042,
    glowIntensity: 0.36,
    scatterIntensity: 0.35,
  },
  venus: {
    label: 'Venus (CO₂ ultradensa)',
    enabled: true,
    preset: 'venus',
    colorHex: '#e8c47a',
    secondaryColorHex: '#fae2a8',
    density: 0.94,
    thickness: 0.095,
    glowIntensity: 0.92,
    scatterIntensity: 0.85,
  },
  gigante_gaseoso: {
    label: 'Gigante gaseoso (H₂/He)',
    enabled: true,
    preset: 'gigante_gaseoso',
    colorHex: '#d9b589',
    secondaryColorHex: '#f2d9b8',
    density: 0.62,
    thickness: 0.062,
    glowIntensity: 0.56,
    scatterIntensity: 0.5,
  },
  gigante_helado: {
    label: 'Gigante helado (Metano cian)',
    enabled: true,
    preset: 'gigante_helado',
    colorHex: '#59b5f2',
    secondaryColorHex: '#9ee4ff',
    density: 0.74,
    thickness: 0.072,
    glowIntensity: 0.72,
    scatterIntensity: 0.65,
  },
  tenue: {
    label: 'Atmósfera tenue',
    enabled: true,
    preset: 'tenue',
    colorHex: '#7cb8e8',
    secondaryColorHex: '#b3dbf7',
    density: 0.2,
    thickness: 0.036,
    glowIntensity: 0.3,
    scatterIntensity: 0.25,
  },
  densa: {
    label: 'Atmósfera densa',
    enabled: true,
    preset: 'densa',
    colorHex: '#5cc4b8',
    secondaryColorHex: '#a5f0e2',
    density: 0.92,
    thickness: 0.11,
    glowIntensity: 0.96,
    scatterIntensity: 0.85,
  },
  sin_atmosfera: {
    label: 'Sin atmósfera',
    enabled: false,
    preset: 'sin_atmosfera',
    colorHex: '#3b82f6',
    secondaryColorHex: '#93c5fd',
    density: 0,
    thickness: 0.02,
    glowIntensity: 0,
    scatterIntensity: 0,
  },
};

export const RING_PRESETS: Readonly<Record<RingPresetId, RingConfig & { label: string }>> = {
  ninguno: {
    label: 'Sin anillos',
    enabled: false,
    preset: 'ninguno',
    innerRadiusMultiple: 1.35,
    outerRadiusMultiple: 2.25,
    tiltDeg: 0,
    colorPrimaryHex: '#d9c6a3',
    colorSecondaryHex: '#9b8667',
    opacity: 0,
    bandCount: 6,
    particleDensity: 0,
    isHypothetical: false,
  },
  saturno: {
    label: 'Tipo Saturno (Hielo brillante)',
    enabled: true,
    preset: 'saturno',
    innerRadiusMultiple: 1.24,
    outerRadiusMultiple: 2.38,
    tiltDeg: 0,
    colorPrimaryHex: '#dfd1b4',
    colorSecondaryHex: '#9c8a6c',
    opacity: 0.88,
    bandCount: 12,
    particleDensity: 0.75,
    isHypothetical: false,
  },
  tenues: {
    label: 'Anillos tenues (Tipo Urano/Júpiter)',
    enabled: true,
    preset: 'tenues',
    innerRadiusMultiple: 1.48,
    outerRadiusMultiple: 2.02,
    tiltDeg: 0,
    colorPrimaryHex: '#9fb4c7',
    colorSecondaryHex: '#63768a',
    opacity: 0.34,
    bandCount: 6,
    particleDensity: 0.32,
    isHypothetical: false,
  },
  rocosos_ficticios: {
    label: 'Anillos rocosos (Ficticio)',
    enabled: true,
    preset: 'rocosos_ficticios',
    innerRadiusMultiple: 1.32,
    outerRadiusMultiple: 2.2,
    tiltDeg: 4,
    colorPrimaryHex: '#a38972',
    colorSecondaryHex: '#5c4b3d',
    opacity: 0.72,
    bandCount: 8,
    particleDensity: 0.85,
    isHypothetical: true,
  },
  helados_ficticios: {
    label: 'Anillos helados (Ficticio)',
    enabled: true,
    preset: 'helados_ficticios',
    innerRadiusMultiple: 1.28,
    outerRadiusMultiple: 2.45,
    tiltDeg: -3,
    colorPrimaryHex: '#bfe6ff',
    colorSecondaryHex: '#6ea4c9',
    opacity: 0.78,
    bandCount: 10,
    particleDensity: 0.8,
    isHypothetical: true,
  },
};

function createEarthInteriorLayers(): InteriorLayerDefinition[] {
  return [
    {
      id: 'corteza',
      name: 'Corteza terrestre',
      radiusFraction: 1.0,
      colorHex: '#6e5c4c',
      secondaryColorHex: '#3f5a75',
      stateDescription: 'Roca sólida silicatada (oceánica ~7 km, continental ~35 km).',
      thicknessKm: 35,
      temperatureK: '288–1,100 K',
      composition: 'Silicatos de aluminio, basalto y granito',
    },
    {
      id: 'manto',
      name: 'Manto (Roca sólida convectiva)',
      radiusFraction: 0.96,
      colorHex: '#b84b27',
      secondaryColorHex: '#d96b2b',
      stateDescription:
        'Roca sólida caliente que fluye plásticamente en escalas geológicas (NO es un océano de lava líquida).',
      thicknessKm: 2885,
      temperatureK: '1,100–3,700 K',
      composition: 'Peridotita y silicatos densos de hierro y magnesio',
    },
    {
      id: 'nucleo_externo',
      name: 'Núcleo externo',
      radiusFraction: 0.546,
      colorHex: '#f09a2b',
      secondaryColorHex: '#f7c148',
      stateDescription: 'Metal fundido líquido cuya convección genera el campo geomagnético.',
      thicknessKm: 2260,
      temperatureK: '4,300–5,500 K',
      composition: 'Hierro y níquel líquidos',
    },
    {
      id: 'nucleo_interno',
      name: 'Núcleo interno',
      radiusFraction: 0.192,
      colorHex: '#fff0c4',
      secondaryColorHex: '#ffd978',
      stateDescription: 'Esfera metálica sólida por presión extrema (~3.6 millones de atm).',
      thicknessKm: 1221,
      temperatureK: '~5,700 K',
      composition: 'Aleación sólida de hierro y níquel',
    },
  ];
}

function createRockyInteriorLayers(radiusKm: number): InteriorLayerDefinition[] {
  return [
    {
      id: 'corteza',
      name: 'Corteza rocosa',
      radiusFraction: 1.0,
      colorHex: '#806a59',
      secondaryColorHex: '#5e4c3f',
      stateDescription: 'Capa externa rígida de silicatos.',
      thicknessKm: Math.max(15, Math.round(radiusKm * 0.04)),
      temperatureK: '200–900 K',
      composition: 'Basalto y silicatos',
    },
    {
      id: 'manto',
      name: 'Manto silicatado sólido',
      radiusFraction: 0.94,
      colorHex: '#9e4e31',
      secondaryColorHex: '#7d3922',
      stateDescription: 'Roca silicatada sólida con convección lenta o inactiva.',
      thicknessKm: Math.round(radiusKm * 0.48),
      temperatureK: '900–2,400 K',
      composition: 'Silicatos de Mg y Fe',
    },
    {
      id: 'nucleo',
      name: 'Núcleo metálico',
      radiusFraction: 0.46,
      colorHex: '#e0a54b',
      secondaryColorHex: '#b3752b',
      stateDescription: 'Núcleo rico en hierro y azufre (parcialmente líquido o sólido).',
      thicknessKm: Math.round(radiusKm * 0.46),
      temperatureK: '2,400–4,200 K',
      composition: 'Hierro, níquel y azufre',
    },
  ];
}

function createGasGiantInteriorLayers(radiusKm: number): InteriorLayerDefinition[] {
  return [
    {
      id: 'atmosfera_molecular',
      name: 'Envoltura de hidrógeno molecular',
      radiusFraction: 1.0,
      colorHex: '#d4b48a',
      secondaryColorHex: '#b58d60',
      stateDescription: 'Gas denso que transiciona progresivamente a fluido supercrítico sin superficie sólida.',
      thicknessKm: Math.round(radiusKm * 0.22),
      temperatureK: '140–2,000 K',
      composition: 'H₂, He, trazas de NH₃ y CH₄',
    },
    {
      id: 'hidrogeno_metalico',
      name: 'Hidrógeno metálico líquido',
      radiusFraction: 0.78,
      colorHex: '#6394c4',
      secondaryColorHex: '#3f6999',
      stateDescription: 'Bajo presiones extremas el hidrógeno conduce electricidad y alimenta campos magnéticos gigantes.',
      thicknessKm: Math.round(radiusKm * 0.58),
      temperatureK: '5,000–18,000 K',
      composition: 'Hidrógeno metálico líquido y helio',
    },
    {
      id: 'nucleo_denso',
      name: 'Núcleo denso difuso',
      radiusFraction: 0.2,
      colorHex: '#f5d489',
      secondaryColorHex: '#d6a44b',
      stateDescription: 'Región central enriquecida en elementos pesados (roca y hielos comprimidos).',
      thicknessKm: Math.round(radiusKm * 0.2),
      temperatureK: '~20,000–30,000 K',
      composition: 'Roca, hielos de alta presión e hidrógeno',
    },
  ];
}

function createIceGiantInteriorLayers(radiusKm: number): InteriorLayerDefinition[] {
  return [
    {
      id: 'atmosfera_h2',
      name: 'Atmósfera externa (H₂, He, metano)',
      radiusFraction: 1.0,
      colorHex: '#66b5e8',
      secondaryColorHex: '#438bc2',
      stateDescription: 'Nubes de metano y sulfuro de hidrógeno que dan el tono azul-cian.',
      thicknessKm: Math.round(radiusKm * 0.18),
      temperatureK: '60–1,200 K',
      composition: 'H₂, He, CH₄',
    },
    {
      id: 'manto_hielos',
      name: 'Manto de fluidos «helados» calientes',
      radiusFraction: 0.82,
      colorHex: '#2569a8',
      secondaryColorHex: '#184475',
      stateDescription: 'Fluido iónico supercrítico muy caliente y denso (en ciencia planetaria llamados «hielos»).',
      thicknessKm: Math.round(radiusKm * 0.6),
      temperatureK: '2,000–5,000 K',
      composition: 'Agua, amoníaco y metano supercríticos',
    },
    {
      id: 'nucleo_rocoso',
      name: 'Núcleo rocoso-metálico',
      radiusFraction: 0.22,
      colorHex: '#94857a',
      secondaryColorHex: '#63564c',
      stateDescription: 'Núcleo compacto de silicatos y hierro-níquel.',
      thicknessKm: Math.round(radiusKm * 0.22),
      temperatureK: '~5,000–7,000 K',
      composition: 'Silicatos, hierro y níquel',
    },
  ];
}

function createIcyMoonInteriorLayers(radiusKm: number): InteriorLayerDefinition[] {
  return [
    {
      id: 'corteza_hielo',
      name: 'Corteza de hielo de agua',
      radiusFraction: 1.0,
      colorHex: '#d9ecf7',
      secondaryColorHex: '#9bc0d6',
      stateDescription: 'Caparazón rígido de hielo fracturado por mareas.',
      thicknessKm: Math.max(15, Math.round(radiusKm * 0.08)),
      temperatureK: '75–140 K',
      composition: 'Hielo H₂O y sales minerales',
    },
    {
      id: 'oceano_subsuperficial',
      name: 'Capa subsuperficial (océano/hielo tibio)',
      radiusFraction: 0.92,
      colorHex: '#2e7bb8',
      secondaryColorHex: '#1c5385',
      stateDescription: 'Capa líquida o convectiva bajo el hielo (modelo simplificado de lunas oceánicas).',
      thicknessKm: Math.round(radiusKm * 0.14),
      temperatureK: '250–273 K',
      composition: 'Agua salina líquida / hielo de alta presión',
    },
    {
      id: 'manto_rocoso',
      name: 'Manto silicatado',
      radiusFraction: 0.78,
      colorHex: '#806858',
      secondaryColorHex: '#5c493d',
      stateDescription: 'Roca silicatada sólida.',
      thicknessKm: Math.round(radiusKm * 0.45),
      temperatureK: '400–1,400 K',
      composition: 'Silicatos hidratados',
    },
    {
      id: 'nucleo_hierro',
      name: 'Núcleo metálico',
      radiusFraction: 0.33,
      colorHex: '#b8864b',
      secondaryColorHex: '#875c2c',
      stateDescription: 'Núcleo central de hierro y sulfuro de hierro.',
      thicknessKm: Math.round(radiusKm * 0.33),
      temperatureK: '1,400–2,000 K',
      composition: 'Hierro y sulfuro de hierro',
    },
  ];
}

function createSolarInteriorLayers(): InteriorLayerDefinition[] {
  return [
    {
      id: 'zona_convectiva',
      name: 'Zona convectiva y fotosfera',
      radiusFraction: 1.0,
      colorHex: '#ff9d2e',
      secondaryColorHex: '#ff6619',
      stateDescription: 'Plasma en ebullición convectiva que irradia luz solar.',
      thicknessKm: 200_000,
      temperatureK: '5,778–2,000,000 K',
      composition: 'Plasma de hidrógeno (~73%) y helio (~25%)',
    },
    {
      id: 'zona_radiativa',
      name: 'Zona radiativa',
      radiusFraction: 0.71,
      colorHex: '#ffd166',
      secondaryColorHex: '#ffb02e',
      stateDescription: 'Energía transportada por radiación de fotones a través de plasma ultradenso.',
      thicknessKm: 320_000,
      temperatureK: '2–7 millones K',
      composition: 'Plasma ionizado denso',
    },
    {
      id: 'nucleo_fusion',
      name: 'Núcleo de fusión nuclear',
      radiusFraction: 0.25,
      colorHex: '#ffffff',
      secondaryColorHex: '#fff3b0',
      stateDescription: 'Fusión termonuclear de hidrógeno en helio (cadena protón-protón).',
      thicknessKm: 174_000,
      temperatureK: '~15 millones K',
      composition: 'Hidrógeno y helio bajo fusión nuclear',
    },
  ];
}

function makeInterior(layers: InteriorLayerDefinition[], note: string): InteriorConfig {
  return {
    mode: 'cerrado',
    separationAmount: 0,
    cutAngleDeg: 95,
    outerTransparency: 0,
    showLabels: true,
    layers,
    scientificNote: note,
  };
}

function makeDefaultProcedural(partial: Partial<ProceduralPlanetParams>): ProceduralPlanetParams {
  return {
    seed: 101,
    reliefFrequency: 2.4,
    reliefIntensity: 0.45,
    continentCoverage: 0.35,
    oceanCoverage: 0,
    craterCount: 35,
    colorVariation: 0.4,
    mountainHeight: 0.4,
    iceCoverage: 0.05,
    volcanicActivity: 0,
    bandIntensity: 0,
    stormCount: 0,
    ...partial,
  };
}

const EARTH_MOON_INSTANCE: MoonInstanceConfig = {
  id: 'moon-luna',
  name: 'Luna',
  catalogBodyId: 'luna',
  radiusMeters: MOON_MEAN_RADIUS_M,
  massKg: MOON_MASS_KG,
  primaryColorHex: '#b8b6b0',
  secondaryColorHex: '#7d7b76',
  craterIntensity: 0.85,
  icy: false,
  semiMajorAxisMeters: EARTH_MOON_SEMI_MAJOR_AXIS_M,
  visualOrbitRadiusMultiple: 3.15,
  eccentricity: 0.0549,
  inclinationDeg: 5.145,
  orbitalPeriodHours: 655.728,
  initialPhaseDeg: 28,
  tidallyLocked: true,
  retrograde: false,
};

/**
 * Complete Solar System Library:
 * - 12 Primary Celestial Bodies (Sol, Mercurio, Venus, Tierra, Luna, Marte, Júpiter, Saturno, Urano, Neptuno, Plutón, Ceres)
 * - 9 Representative Natural Satellites (Ío, Europa, Ganímedes, Calisto, Titán, Encélado, Tritón, Fobos, Deimos)
 */
export const SOLAR_SYSTEM_CATALOG: readonly CelestialBodyProfile[] = [
  // 1. SOL
  {
    schemaVersion: '1.0.0',
    id: 'sol',
    name: 'Sol',
    category: 'estrella',
    templateId: 'personalizado',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Sun Fact Sheet / IAU',
    summary: 'Estrella enana amarilla tipo G2V que concentra el 99.86% de la masa del Sistema Solar.',
    radiusMeters: SOLAR_RADIUS_M,
    equatorialRadiusMeters: SOLAR_RADIUS_M,
    massKg: SOLAR_MASS_KG,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 5778,
    rotationPeriodHours: 609.12, // ~25.38 d sidereal equatorial
    axialTiltDeg: 7.25,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#ffb536',
    secondaryColorHex: '#ff6e1a',
    tertiaryColorHex: '#fff1b8',
    polarIceColorHex: '#ffd166',
    nightLightsColorHex: '#ffcf56',
    surfaceRoughness: 0.9,
    emissiveIntensity: 1.4,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, continentes: false, nubes: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 1, reliefFrequency: 3.8, reliefIntensity: 0.3, craterCount: 0, volcanicActivity: 0.9, stormCount: 4 }),
    atmosphere: {
      enabled: true,
      preset: 'densa',
      colorHex: '#ff9d2e',
      secondaryColorHex: '#ffe294',
      density: 0.85,
      thickness: 0.11,
      glowIntensity: 1.15,
      scatterIntensity: 0.8,
    },
    clouds: { enabled: false, style: 'tormentas', colorHex: '#ffe082', coverage: 0, altitude: 0.1, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#ff8800', deepColorHex: '#cc4400', level: 0, roughness: 0.9, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createSolarInteriorLayers(), 'Modelo educativo simplificado de estructura estelar solar (fotosfera, zona convectiva, radiativa y núcleo de fusión).'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 0,
      eccentricity: 0,
      inclinationDeg: 0,
      longitudeOfAscendingNodeDeg: 0,
      argumentOfPeriapsisDeg: 0,
      orbitalPeriodSeconds: 1,
      initialMeanAnomalyDeg: 0,
      retrograde: false,
    },
    moons: [],
  },
  // 2. MERCURIO
  {
    schemaVersion: '1.0.0',
    id: 'mercurio',
    name: 'Mercurio',
    category: 'planeta',
    templateId: 'rocoso',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Mercury Fact Sheet',
    summary: 'Planeta rocoso más cercano al Sol, densamente craterizado y con un núcleo metálico enorme.',
    radiusMeters: 2_439_700,
    equatorialRadiusMeters: 2_440_500,
    massKg: 3.3011e23,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 440,
    rotationPeriodHours: 1407.6,
    axialTiltDeg: 0.034,
    retrogradeRotation: false,
    initialRotationDeg: 10,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#969089',
    secondaryColorHex: '#635e58',
    tertiaryColorHex: '#b8b0a6',
    polarIceColorHex: '#c4beb6',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.92,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 11, reliefFrequency: 3.2, reliefIntensity: 0.65, craterCount: 88, colorVariation: 0.35 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createRockyInteriorLayers(2440), 'Mercurio posee un núcleo metálico desproporcionadamente grande (~85% de su radio).'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 0.387098 * AU_METERS,
      eccentricity: 0.2056,
      inclinationDeg: 7.0,
      longitudeOfAscendingNodeDeg: 48.33,
      argumentOfPeriapsisDeg: 29.12,
      orbitalPeriodSeconds: 87.969 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 40,
      retrograde: false,
    },
    moons: [],
  },
  // 3. VENUS
  {
    schemaVersion: '1.0.0',
    id: 'venus',
    name: 'Venus',
    category: 'planeta',
    templateId: 'desertico',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Venus Fact Sheet',
    summary: 'Planeta rocoso envuelto en una densa atmósfera de CO₂ con rotación retrógrada muy lenta.',
    radiusMeters: 6_051_800,
    equatorialRadiusMeters: 6_051_800,
    massKg: 4.8675e24,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 737,
    rotationPeriodHours: 5832.5,
    axialTiltDeg: 177.36,
    retrogradeRotation: true,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#cfa366',
    secondaryColorHex: '#9c6e3b',
    tertiaryColorHex: '#e8cb92',
    polarIceColorHex: '#dfc189',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.78,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 22, reliefFrequency: 2.1, reliefIntensity: 0.42, craterCount: 16, bandIntensity: 0.48, colorVariation: 0.45 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.venus },
    clouds: {
      enabled: true,
      style: 'bruma_densa',
      colorHex: '#f2dfb3',
      coverage: 0.92,
      altitude: 0.55,
      density: 0.9,
      opacity: 0.78,
      relativeSpeedMultiplier: 2.4,
      retrograde: true,
    },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createRockyInteriorLayers(6052), 'Estructura interna estimada similar a la terrestre (corteza basáltica, manto rocoso sólido y núcleo metálico).'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 0.723332 * AU_METERS,
      eccentricity: 0.0067,
      inclinationDeg: 3.39,
      longitudeOfAscendingNodeDeg: 76.68,
      argumentOfPeriapsisDeg: 54.88,
      orbitalPeriodSeconds: 224.701 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 115,
      retrograde: false,
    },
    moons: [],
  },
  // 4. TIERRA (PRIORITY ASSET — EARTH STUDIO)
  {
    schemaVersion: '1.0.0',
    id: 'tierra',
    name: 'Tierra',
    category: 'planeta',
    templateId: 'habitable_ficticio',
    isEarthModel: true,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Earth Fact Sheet / WGS84 / IAU',
    summary: 'Planeta oceánico con biosfera, atmósfera de N₂/O₂, inclinación axial de 23.44° y rotación sideral de 23.9345 h.',
    radiusMeters: EARTH_MEAN_RADIUS_M,
    equatorialRadiusMeters: EARTH_EQUATORIAL_RADIUS_M,
    massKg: EARTH_MASS_KG,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 288,
    rotationPeriodHours: EARTH_SIDEREAL_DAY_SECONDS / SECONDS_PER_HOUR, // 23.93447 h
    axialTiltDeg: EARTH_AXIAL_TILT_DEG, // 23.4393°
    retrogradeRotation: false,
    initialRotationDeg: -35, // Frames Americas / Atlantic nicely at t=0
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#3f7d47',
    secondaryColorHex: '#8d7d59',
    tertiaryColorHex: '#c2a674',
    polarIceColorHex: '#edf5fa',
    nightLightsColorHex: '#ffcf70',
    surfaceRoughness: 0.82,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS },
    earthStatePreset: 'tierra_actual',
    procedural: makeDefaultProcedural({
      seed: 33,
      reliefFrequency: 2.6,
      reliefIntensity: 0.56,
      continentCoverage: 0.29,
      oceanCoverage: 0.71,
      craterCount: 0,
      colorVariation: 0.55,
      mountainHeight: 0.62,
      iceCoverage: 0.14,
    }),
    atmosphere: { ...ATMOSPHERE_PRESETS.tierra },
    clouds: {
      enabled: true,
      style: 'terrestres',
      colorHex: '#f8fbff',
      coverage: 0.46,
      altitude: 0.34,
      density: 0.7,
      opacity: 0.68,
      relativeSpeedMultiplier: 1.24,
      retrograde: false,
    },
    ocean: {
      enabled: true,
      colorHex: '#185b9c',
      deepColorHex: '#0b2c59',
      level: 0.71,
      roughness: 0.24,
      reflectionIntensity: 0.75,
      frozen: false,
    },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(
      createEarthInteriorLayers(),
      'Basado en el modelo PREM simplificado: corteza sólida, manto de roca sólida convectiva (nunca lava líquida), núcleo externo metálico líquido y núcleo interno sólido.'
    ),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 1.0 * AU_METERS,
      eccentricity: 0.0167,
      inclinationDeg: 0.0,
      longitudeOfAscendingNodeDeg: 0,
      argumentOfPeriapsisDeg: 102.94,
      orbitalPeriodSeconds: EARTH_ORBITAL_PERIOD_SECONDS,
      initialMeanAnomalyDeg: 0,
      retrograde: false,
    },
    moons: [{ ...EARTH_MOON_INSTANCE }],
  },
  // 5. LUNA
  {
    schemaVersion: '1.0.0',
    id: 'luna',
    name: 'Luna',
    category: 'satelite',
    templateId: 'luna_rocosa',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Moon Fact Sheet / JPL',
    summary: 'Satélite natural de la Tierra en rotación sincronizada (siempre muestra la misma cara).',
    radiusMeters: MOON_MEAN_RADIUS_M,
    equatorialRadiusMeters: 1_738_100,
    massKg: MOON_MASS_KG,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 220,
    rotationPeriodHours: 655.728,
    axialTiltDeg: 6.68,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#bcbab4',
    secondaryColorHex: '#73716c',
    tertiaryColorHex: '#d4d2cc',
    polarIceColorHex: '#d8d8d4',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.95,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 44, reliefFrequency: 2.8, reliefIntensity: 0.72, craterCount: 92, colorVariation: 0.3 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createRockyInteriorLayers(1737), 'Estructura lunar basada en sismología Apolo: corteza anortosítica, manto silicatado y pequeño núcleo de hierro.'),
    orbit: {
      centralBodyId: 'tierra',
      semiMajorAxisMeters: EARTH_MOON_SEMI_MAJOR_AXIS_M,
      eccentricity: 0.0549,
      inclinationDeg: 5.145,
      longitudeOfAscendingNodeDeg: 125.08,
      argumentOfPeriapsisDeg: 318.15,
      orbitalPeriodSeconds: 27.32166 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 30,
      retrograde: false,
    },
    moons: [],
  },
  // 6. MARTE
  {
    schemaVersion: '1.0.0',
    id: 'marte',
    name: 'Marte',
    category: 'planeta',
    templateId: 'desertico',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Mars Fact Sheet / JPL',
    summary: 'Planeta rocoso rojizo con casquetes polares de hielo/CO₂, atmósfera tenue y dos pequeñas lunas.',
    radiusMeters: 3_389_500,
    equatorialRadiusMeters: 3_396_200,
    massKg: 6.4171e23,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 210,
    rotationPeriodHours: 24.6229,
    axialTiltDeg: 25.19,
    retrogradeRotation: false,
    initialRotationDeg: 15,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#c4623d',
    secondaryColorHex: '#823b24',
    tertiaryColorHex: '#de8e62',
    polarIceColorHex: '#f0ebe6',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.9,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({
      seed: 55,
      reliefFrequency: 2.4,
      reliefIntensity: 0.68,
      craterCount: 52,
      mountainHeight: 0.8,
      iceCoverage: 0.11,
      colorVariation: 0.5,
    }),
    atmosphere: { ...ATMOSPHERE_PRESETS.marte },
    clouds: {
      enabled: true,
      style: 'polares',
      colorHex: '#f0d8c8',
      coverage: 0.14,
      altitude: 0.3,
      density: 0.3,
      opacity: 0.25,
      relativeSpeedMultiplier: 1.3,
      retrograde: false,
    },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createRockyInteriorLayers(3390), 'Corteza basáltica gruesa, manto silicatado sólido y núcleo rico en hierro y elementos ligeros (misión InSight).'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 1.523679 * AU_METERS,
      eccentricity: 0.0934,
      inclinationDeg: 1.85,
      longitudeOfAscendingNodeDeg: 49.56,
      argumentOfPeriapsisDeg: 286.5,
      orbitalPeriodSeconds: 686.98 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 210,
      retrograde: false,
    },
    moons: [
      {
        id: 'moon-fobos',
        name: 'Fobos',
        catalogBodyId: 'fobos',
        radiusMeters: 11_267,
        massKg: 1.0659e16,
        primaryColorHex: '#8c8075',
        secondaryColorHex: '#595049',
        craterIntensity: 0.9,
        icy: false,
        semiMajorAxisMeters: 9_376_000,
        visualOrbitRadiusMultiple: 1.95,
        eccentricity: 0.0151,
        inclinationDeg: 1.09,
        orbitalPeriodHours: 7.65,
        initialPhaseDeg: 45,
        tidallyLocked: true,
        retrograde: false,
      },
      {
        id: 'moon-deimos',
        name: 'Deimos',
        catalogBodyId: 'deimos',
        radiusMeters: 6_200,
        massKg: 1.4762e15,
        primaryColorHex: '#9c9286',
        secondaryColorHex: '#696057',
        craterIntensity: 0.72,
        icy: false,
        semiMajorAxisMeters: 23_463_200,
        visualOrbitRadiusMultiple: 2.95,
        eccentricity: 0.0003,
        inclinationDeg: 0.93,
        orbitalPeriodHours: 30.31,
        initialPhaseDeg: 195,
        tidallyLocked: true,
        retrograde: false,
      },
    ],
  },
  // 7. JÚPITER
  {
    schemaVersion: '1.0.0',
    id: 'jupiter',
    name: 'Júpiter',
    category: 'planeta',
    templateId: 'gigante_gaseoso',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Jupiter Fact Sheet / JPL',
    summary: 'Mayor planeta del Sistema Solar, gigante gaseoso con bandas zonales, Gran Mancha Roja y rápida rotación (~9.9 h).',
    radiusMeters: 69_911_000,
    equatorialRadiusMeters: 71_492_000,
    massKg: 1.8982e27,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 165,
    rotationPeriodHours: 9.925,
    axialTiltDeg: 3.13,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#d4b08a',
    secondaryColorHex: '#9e6343',
    tertiaryColorHex: '#ebe0cc',
    polarIceColorHex: '#8d8c8f',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.72,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, continentes: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 66, reliefFrequency: 1.8, reliefIntensity: 0.15, craterCount: 0, bandIntensity: 0.92, stormCount: 4, colorVariation: 0.6 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.gigante_gaseoso },
    clouds: {
      enabled: true,
      style: 'bandas_gaseosas',
      colorHex: '#f5ead6',
      coverage: 0.55,
      altitude: 0.25,
      density: 0.6,
      opacity: 0.42,
      relativeSpeedMultiplier: 1.18,
      retrograde: false,
    },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createGasGiantInteriorLayers(69_911), 'Sin superficie sólida: envoltura de hidrógeno molecular, manto de hidrógeno metálico líquido y núcleo denso difuso (misión Juno).'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 5.2044 * AU_METERS,
      eccentricity: 0.0489,
      inclinationDeg: 1.304,
      longitudeOfAscendingNodeDeg: 100.46,
      argumentOfPeriapsisDeg: 273.87,
      orbitalPeriodSeconds: 4332.59 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 285,
      retrograde: false,
    },
    moons: [
      {
        id: 'moon-io',
        name: 'Ío',
        catalogBodyId: 'io',
        radiusMeters: 1_821_600,
        massKg: 8.9319e22,
        primaryColorHex: '#e3c85b',
        secondaryColorHex: '#b8682e',
        craterIntensity: 0.25,
        icy: false,
        semiMajorAxisMeters: 421_700_000,
        visualOrbitRadiusMultiple: 2.0,
        eccentricity: 0.0041,
        inclinationDeg: 0.05,
        orbitalPeriodHours: 42.46,
        initialPhaseDeg: 20,
        tidallyLocked: true,
        retrograde: false,
      },
      {
        id: 'moon-europa',
        name: 'Europa',
        catalogBodyId: 'europa',
        radiusMeters: 1_560_800,
        massKg: 4.7998e22,
        primaryColorHex: '#dce4eb',
        secondaryColorHex: '#a38972',
        craterIntensity: 0.15,
        icy: true,
        semiMajorAxisMeters: 671_034_000,
        visualOrbitRadiusMultiple: 2.65,
        eccentricity: 0.009,
        inclinationDeg: 0.47,
        orbitalPeriodHours: 85.23,
        initialPhaseDeg: 120,
        tidallyLocked: true,
        retrograde: false,
      },
      {
        id: 'moon-ganimedes',
        name: 'Ganímedes',
        catalogBodyId: 'ganimedes',
        radiusMeters: 2_634_100,
        massKg: 1.4819e23,
        primaryColorHex: '#a89f94',
        secondaryColorHex: '#6e655c',
        craterIntensity: 0.5,
        icy: true,
        semiMajorAxisMeters: 1_070_412_000,
        visualOrbitRadiusMultiple: 3.35,
        eccentricity: 0.0013,
        inclinationDeg: 0.2,
        orbitalPeriodHours: 171.71,
        initialPhaseDeg: 230,
        tidallyLocked: true,
        retrograde: false,
      },
      {
        id: 'moon-calisto',
        name: 'Calisto',
        catalogBodyId: 'calisto',
        radiusMeters: 2_410_300,
        massKg: 1.0759e23,
        primaryColorHex: '#786e65',
        secondaryColorHex: '#4f4740',
        craterIntensity: 0.92,
        icy: true,
        semiMajorAxisMeters: 1_882_709_000,
        visualOrbitRadiusMultiple: 4.15,
        eccentricity: 0.0074,
        inclinationDeg: 0.19,
        orbitalPeriodHours: 400.54,
        initialPhaseDeg: 320,
        tidallyLocked: true,
        retrograde: false,
      },
    ],
  },
  // 8. SATURNO
  {
    schemaVersion: '1.0.0',
    id: 'saturno',
    name: 'Saturno',
    category: 'planeta',
    templateId: 'gigante_gaseoso',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Saturn Fact Sheet / JPL',
    summary: 'Gigante gaseoso de baja densidad media (~687 kg/m³) rodeado por un espectacular sistema de anillos de hielo.',
    radiusMeters: 58_232_000,
    equatorialRadiusMeters: 60_268_000,
    massKg: 5.6834e26,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 134,
    rotationPeriodHours: 10.656,
    axialTiltDeg: 26.73,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#e3cfa3',
    secondaryColorHex: '#baa070',
    tertiaryColorHex: '#f2e6c9',
    polarIceColorHex: '#9aa8ab',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.74,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, continentes: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 77, reliefFrequency: 1.5, reliefIntensity: 0.1, craterCount: 0, bandIntensity: 0.72, stormCount: 1, colorVariation: 0.35 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.gigante_gaseoso, colorHex: '#e3cfa1', secondaryColorHex: '#f7eccd', glowIntensity: 0.52 },
    clouds: {
      enabled: true,
      style: 'bandas_gaseosas',
      colorHex: '#f5ebd1',
      coverage: 0.4,
      altitude: 0.22,
      density: 0.5,
      opacity: 0.32,
      relativeSpeedMultiplier: 1.15,
      retrograde: false,
    },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.saturno },
    interior: makeInterior(createGasGiantInteriorLayers(58_232), 'Envoltura extensa de hidrógeno molecular, capa de hidrógeno metálico líquido y núcleo denso central.'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 9.5826 * AU_METERS,
      eccentricity: 0.0565,
      inclinationDeg: 2.485,
      longitudeOfAscendingNodeDeg: 113.67,
      argumentOfPeriapsisDeg: 339.39,
      orbitalPeriodSeconds: 10759.22 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 35,
      retrograde: false,
    },
    moons: [
      {
        id: 'moon-encelado',
        name: 'Encélado',
        catalogBodyId: 'encelado',
        radiusMeters: 252_100,
        massKg: 1.0802e20,
        primaryColorHex: '#eef6fc',
        secondaryColorHex: '#b3d4eb',
        craterIntensity: 0.2,
        icy: true,
        semiMajorAxisMeters: 237_948_000,
        visualOrbitRadiusMultiple: 2.85,
        eccentricity: 0.0047,
        inclinationDeg: 0.02,
        orbitalPeriodHours: 32.89,
        initialPhaseDeg: 60,
        tidallyLocked: true,
        retrograde: false,
      },
      {
        id: 'moon-titan',
        name: 'Titán',
        catalogBodyId: 'titan',
        radiusMeters: 2_574_730,
        massKg: 1.3452e23,
        primaryColorHex: '#d99e4e',
        secondaryColorHex: '#a36e2c',
        craterIntensity: 0.1,
        icy: true,
        semiMajorAxisMeters: 1_221_870_000,
        visualOrbitRadiusMultiple: 3.85,
        eccentricity: 0.0288,
        inclinationDeg: 0.35,
        orbitalPeriodHours: 382.68,
        initialPhaseDeg: 215,
        tidallyLocked: true,
        retrograde: false,
      },
    ],
  },
  // 9. URANO
  {
    schemaVersion: '1.0.0',
    id: 'urano',
    name: 'Urano',
    category: 'planeta',
    templateId: 'gigante_helado',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Uranus Fact Sheet',
    summary: 'Gigante helado cian con una inclinación axial extrema de 97.77° y sistema de anillos tenues.',
    radiusMeters: 25_362_000,
    equatorialRadiusMeters: 25_559_000,
    massKg: 8.681e25,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 76,
    rotationPeriodHours: 17.24,
    axialTiltDeg: 97.77,
    retrogradeRotation: true,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#84d3e3',
    secondaryColorHex: '#5ca9bf',
    tertiaryColorHex: '#b3eaf5',
    polarIceColorHex: '#c7f1f7',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.68,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, continentes: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 88, reliefFrequency: 1.2, reliefIntensity: 0.08, craterCount: 0, bandIntensity: 0.38, stormCount: 0, colorVariation: 0.2 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.gigante_helado, colorHex: '#7fd7eb', secondaryColorHex: '#c2f2ff' },
    clouds: {
      enabled: true,
      style: 'bandas_gaseosas',
      colorHex: '#d4f5fc',
      coverage: 0.25,
      altitude: 0.2,
      density: 0.4,
      opacity: 0.25,
      relativeSpeedMultiplier: 1.15,
      retrograde: true,
    },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.tenues },
    interior: makeInterior(createIceGiantInteriorLayers(25_362), 'Atmósfera rica en metano sobre un manto denso de fluidos supercríticos de agua, amoníaco y metano.'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 19.201 * AU_METERS,
      eccentricity: 0.0457,
      inclinationDeg: 0.773,
      longitudeOfAscendingNodeDeg: 74.0,
      argumentOfPeriapsisDeg: 96.99,
      orbitalPeriodSeconds: 30688.5 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 150,
      retrograde: false,
    },
    moons: [],
  },
  // 10. NEPTUNO
  {
    schemaVersion: '1.0.0',
    id: 'neptuno',
    name: 'Neptuno',
    category: 'planeta',
    templateId: 'gigante_helado',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Neptune Fact Sheet / JPL',
    summary: 'Gigante helado azul profundo con vientos supersónicos y su luna retrógrada Tritón.',
    radiusMeters: 24_622_000,
    equatorialRadiusMeters: 24_764_000,
    massKg: 1.02413e26,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 72,
    rotationPeriodHours: 16.11,
    axialTiltDeg: 28.32,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#3563c4',
    secondaryColorHex: '#203f8c',
    tertiaryColorHex: '#5c8ce8',
    polarIceColorHex: '#7da8f0',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.65,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, continentes: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 99, reliefFrequency: 1.6, reliefIntensity: 0.12, craterCount: 0, bandIntensity: 0.65, stormCount: 2, colorVariation: 0.35 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.gigante_helado, colorHex: '#4b82f0', secondaryColorHex: '#9cc0ff' },
    clouds: {
      enabled: true,
      style: 'tormentas',
      colorHex: '#cfe0ff',
      coverage: 0.32,
      altitude: 0.25,
      density: 0.55,
      opacity: 0.38,
      relativeSpeedMultiplier: 1.4,
      retrograde: false,
    },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.tenues, opacity: 0.22 },
    interior: makeInterior(createIceGiantInteriorLayers(24_622), 'Manto de fluidos iónicos calientes («hielos» planetarios) sobre un núcleo rocoso compacto.'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 30.047 * AU_METERS,
      eccentricity: 0.0113,
      inclinationDeg: 1.77,
      longitudeOfAscendingNodeDeg: 131.78,
      argumentOfPeriapsisDeg: 273.19,
      orbitalPeriodSeconds: 60195 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 245,
      retrograde: false,
    },
    moons: [
      {
        id: 'moon-triton',
        name: 'Tritón',
        catalogBodyId: 'triton',
        radiusMeters: 1_353_400,
        massKg: 2.139e22,
        primaryColorHex: '#d6c8c0',
        secondaryColorHex: '#9e8a84',
        craterIntensity: 0.28,
        icy: true,
        semiMajorAxisMeters: 354_759_000,
        visualOrbitRadiusMultiple: 2.9,
        eccentricity: 0.000016,
        inclinationDeg: 156.8,
        orbitalPeriodHours: 141.04,
        initialPhaseDeg: 110,
        tidallyLocked: true,
        retrograde: true,
      },
    ],
  },
  // 11. PLUTÓN (Planeta enano)
  {
    schemaVersion: '1.0.0',
    id: 'pluton',
    name: 'Plutón',
    category: 'planeta_enano',
    templateId: 'congelado',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Pluto Fact Sheet / New Horizons',
    summary: 'Planeta enano del cinturón de Kuiper con planicies heladas de nitrógeno (Sputnik Planitia) y órbita excéntrica inclinada.',
    radiusMeters: 1_188_300,
    equatorialRadiusMeters: 1_188_300,
    massKg: 1.303e22,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 44,
    rotationPeriodHours: 153.29,
    axialTiltDeg: 122.53,
    retrogradeRotation: true,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#d4c3b2',
    secondaryColorHex: '#7d5041',
    tertiaryColorHex: '#ebe1d5',
    polarIceColorHex: '#f0ebe4',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.85,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 110, reliefFrequency: 2.0, reliefIntensity: 0.45, craterCount: 38, iceCoverage: 0.42, colorVariation: 0.55 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.tenue, colorHex: '#8cbbe0', density: 0.14, glowIntensity: 0.24 },
    clouds: { enabled: false, style: 'polares', colorHex: '#d9ecff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createIcyMoonInteriorLayers(1188), 'Corteza de hielos volátiles y agua sobre un manto helado y un núcleo rocoso grande.'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 39.482 * AU_METERS,
      eccentricity: 0.2488,
      inclinationDeg: 17.16,
      longitudeOfAscendingNodeDeg: 110.3,
      argumentOfPeriapsisDeg: 113.83,
      orbitalPeriodSeconds: 90560 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 315,
      retrograde: false,
    },
    moons: [],
  },
  // 12. CERES (Planeta enano)
  {
    schemaVersion: '1.0.0',
    id: 'ceres',
    name: 'Ceres',
    category: 'planeta_enano',
    templateId: 'rocoso',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA Dawn Mission / JPL SSD',
    summary: 'Planeta enano del cinturón principal de asteroides con cráteres oscuros y depósitos brillantes de sales.',
    radiusMeters: 469_730,
    equatorialRadiusMeters: 482_000,
    massKg: 9.3835e20,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 168,
    rotationPeriodHours: 9.074,
    axialTiltDeg: 4.0,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#7d7a76',
    secondaryColorHex: '#52504d',
    tertiaryColorHex: '#c7c5c0',
    polarIceColorHex: '#9e9c98',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.94,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 120, reliefFrequency: 3.1, reliefIntensity: 0.62, craterCount: 80, colorVariation: 0.28 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createIcyMoonInteriorLayers(470), 'Corteza rica en hielo, sales y roca sobre un manto hidratado (datos misión Dawn).'),
    orbit: {
      centralBodyId: 'sol',
      semiMajorAxisMeters: 2.7675 * AU_METERS,
      eccentricity: 0.0758,
      inclinationDeg: 10.59,
      longitudeOfAscendingNodeDeg: 80.3,
      argumentOfPeriapsisDeg: 73.6,
      orbitalPeriodSeconds: 1681.63 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 85,
      retrograde: false,
    },
    moons: [],
  },
  // --- 9 REPRESENTATIVE NATURAL SATELLITES ---
  // 13. ÍO
  {
    schemaVersion: '1.0.0',
    id: 'io',
    name: 'Ío',
    category: 'satelite',
    templateId: 'volcanico',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA JPL Planetary Satellite Physical Parameters',
    summary: 'Luna galileana de Júpiter y el cuerpo con mayor actividad volcánica del Sistema Solar por calentamiento de marea.',
    radiusMeters: 1_821_600,
    equatorialRadiusMeters: 1_829_400,
    massKg: 8.9319e22,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 110,
    rotationPeriodHours: 42.459,
    axialTiltDeg: 0.05,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#e3c754',
    secondaryColorHex: '#ba6129',
    tertiaryColorHex: '#f5eb9d',
    polarIceColorHex: '#c9a949',
    nightLightsColorHex: '#ff6622',
    surfaceRoughness: 0.88,
    emissiveIntensity: 0.06,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 131, reliefFrequency: 3.0, reliefIntensity: 0.55, craterCount: 18, volcanicActivity: 0.85, colorVariation: 0.72 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createRockyInteriorLayers(1822), 'Corteza rica en azufre y silicatos sobre manto parcialmente calentado por fuerzas de marea jovianas.'),
    orbit: {
      centralBodyId: 'jupiter',
      semiMajorAxisMeters: 421_700_000,
      eccentricity: 0.0041,
      inclinationDeg: 0.05,
      longitudeOfAscendingNodeDeg: 43.9,
      argumentOfPeriapsisDeg: 84.1,
      orbitalPeriodSeconds: 1.769138 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 20,
      retrograde: false,
    },
    moons: [],
  },
  // 14. EUROPA
  {
    schemaVersion: '1.0.0',
    id: 'europa',
    name: 'Europa',
    category: 'satelite',
    templateId: 'luna_helada',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA JPL Planetary Satellite Physical Parameters',
    summary: 'Luna helada de Júpiter surcada por fracturas rojizas sobre un océano subsuperficial de agua líquida.',
    radiusMeters: 1_560_800,
    equatorialRadiusMeters: 1_562_600,
    massKg: 4.7998e22,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 102,
    rotationPeriodHours: 85.228,
    axialTiltDeg: 0.1,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#dde5ec',
    secondaryColorHex: '#9e7c64',
    tertiaryColorHex: '#f5f8fa',
    polarIceColorHex: '#eef5fa',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.52,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 141, reliefFrequency: 2.5, reliefIntensity: 0.32, craterCount: 10, iceCoverage: 0.85, colorVariation: 0.35 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: true },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createIcyMoonInteriorLayers(1561), 'Corteza helada de 15–25 km sobre un océano global estimado de 60–150 km de profundidad.'),
    orbit: {
      centralBodyId: 'jupiter',
      semiMajorAxisMeters: 671_034_000,
      eccentricity: 0.009,
      inclinationDeg: 0.47,
      longitudeOfAscendingNodeDeg: 219.1,
      argumentOfPeriapsisDeg: 88.9,
      orbitalPeriodSeconds: 3.551181 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 110,
      retrograde: false,
    },
    moons: [],
  },
  // 15. GANÍMEDES
  {
    schemaVersion: '1.0.0',
    id: 'ganimedes',
    name: 'Ganímedes',
    category: 'satelite',
    templateId: 'luna_helada',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA JPL Planetary Satellite Physical Parameters',
    summary: 'El satélite natural más grande del Sistema Solar (mayor que Mercurio) y el único con magnetosfera intrínseca.',
    radiusMeters: 2_634_100,
    equatorialRadiusMeters: 2_634_100,
    massKg: 1.4819e23,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 110,
    rotationPeriodHours: 171.709,
    axialTiltDeg: 0.2,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#aba297',
    secondaryColorHex: '#635b52',
    tertiaryColorHex: '#d1cbc2',
    polarIceColorHex: '#d8d4ce',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.84,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 151, reliefFrequency: 2.8, reliefIntensity: 0.5, craterCount: 55, iceCoverage: 0.35, colorVariation: 0.45 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: true },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createIcyMoonInteriorLayers(2634), 'Luna diferenciada con corteza helada, océano interno salino, manto rocoso y núcleo metálico que genera campo magnético.'),
    orbit: {
      centralBodyId: 'jupiter',
      semiMajorAxisMeters: 1_070_412_000,
      eccentricity: 0.0013,
      inclinationDeg: 0.2,
      longitudeOfAscendingNodeDeg: 63.5,
      argumentOfPeriapsisDeg: 192.4,
      orbitalPeriodSeconds: 7.154553 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 200,
      retrograde: false,
    },
    moons: [],
  },
  // 16. CALISTO
  {
    schemaVersion: '1.0.0',
    id: 'calisto',
    name: 'Calisto',
    category: 'satelite',
    templateId: 'luna_rocosa',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA JPL Planetary Satellite Physical Parameters',
    summary: 'Luna joviana antigua y densamente cubierta de cráteres brillantes de hielo sobre corteza oscura.',
    radiusMeters: 2_410_300,
    equatorialRadiusMeters: 2_410_300,
    massKg: 1.0759e23,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 134,
    rotationPeriodHours: 400.536,
    axialTiltDeg: 0.19,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#73695f',
    secondaryColorHex: '#453e38',
    tertiaryColorHex: '#bdb7ae',
    polarIceColorHex: '#8c837a',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.92,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 161, reliefFrequency: 3.4, reliefIntensity: 0.72, craterCount: 96, colorVariation: 0.4 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: true },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createIcyMoonInteriorLayers(2410), 'Interior parcialmente diferenciado de hielo y roca con posible capa oceánica profunda.'),
    orbit: {
      centralBodyId: 'jupiter',
      semiMajorAxisMeters: 1_882_709_000,
      eccentricity: 0.0074,
      inclinationDeg: 0.19,
      longitudeOfAscendingNodeDeg: 298.8,
      argumentOfPeriapsisDeg: 52.6,
      orbitalPeriodSeconds: 16.689018 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 290,
      retrograde: false,
    },
    moons: [],
  },
  // 17. TITÁN
  {
    schemaVersion: '1.0.0',
    id: 'titan',
    name: 'Titán',
    category: 'satelite',
    templateId: 'desertico',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA JPL Cassini-Huygens / SSD',
    summary: 'Mayor luna de Saturno, única con atmósfera densa de nitrógeno y bruma anaranjada de hidrocarburos.',
    radiusMeters: 2_574_730,
    equatorialRadiusMeters: 2_574_730,
    massKg: 1.3452e23,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 94,
    rotationPeriodHours: 382.68,
    axialTiltDeg: 0.3,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#d99a48',
    secondaryColorHex: '#9e6926',
    tertiaryColorHex: '#f0be73',
    polarIceColorHex: '#c98e40',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.78,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 171, reliefFrequency: 1.7, reliefIntensity: 0.25, craterCount: 8, bandIntensity: 0.35, colorVariation: 0.3 }),
    atmosphere: {
      enabled: true,
      preset: 'densa',
      colorHex: '#e39e44',
      secondaryColorHex: '#f7c77c',
      density: 0.88,
      thickness: 0.1,
      glowIntensity: 0.88,
      scatterIntensity: 0.82,
    },
    clouds: {
      enabled: true,
      style: 'bruma_densa',
      colorHex: '#ebb463',
      coverage: 0.85,
      altitude: 0.5,
      density: 0.85,
      opacity: 0.65,
      relativeSpeedMultiplier: 1.5,
      retrograde: false,
    },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createIcyMoonInteriorLayers(2575), 'Corteza de hielo de agua sobre océano interno y manto de hielo de alta presión con núcleo rocoso.'),
    orbit: {
      centralBodyId: 'saturno',
      semiMajorAxisMeters: 1_221_870_000,
      eccentricity: 0.0288,
      inclinationDeg: 0.35,
      longitudeOfAscendingNodeDeg: 28.0,
      argumentOfPeriapsisDeg: 180.5,
      orbitalPeriodSeconds: 15.945 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 40,
      retrograde: false,
    },
    moons: [],
  },
  // 18. ENCÉLADO
  {
    schemaVersion: '1.0.0',
    id: 'encelado',
    name: 'Encélado',
    category: 'satelite',
    templateId: 'luna_helada',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA JPL Cassini / SSD',
    summary: 'Brillante luna helada de Saturno con géiseres criovolcánicos en su polo sur.',
    radiusMeters: 252_100,
    equatorialRadiusMeters: 256_600,
    massKg: 1.0802e20,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 75,
    rotationPeriodHours: 32.885,
    axialTiltDeg: 0.02,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#ebf4fc',
    secondaryColorHex: '#9ec4e0',
    tertiaryColorHex: '#ffffff',
    polarIceColorHex: '#d4ecff',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.44,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 181, reliefFrequency: 2.3, reliefIntensity: 0.35, craterCount: 22, iceCoverage: 0.96, colorVariation: 0.2 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: true },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createIcyMoonInteriorLayers(252), 'Corteza de hielo puro, océano global subsuperficial y núcleo silicatado poroso.'),
    orbit: {
      centralBodyId: 'saturno',
      semiMajorAxisMeters: 237_948_000,
      eccentricity: 0.0047,
      inclinationDeg: 0.02,
      longitudeOfAscendingNodeDeg: 0,
      argumentOfPeriapsisDeg: 0,
      orbitalPeriodSeconds: 1.370218 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 135,
      retrograde: false,
    },
    moons: [],
  },
  // 19. TRITÓN
  {
    schemaVersion: '1.0.0',
    id: 'triton',
    name: 'Tritón',
    category: 'satelite',
    templateId: 'luna_helada',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA JPL Voyager 2 / SSD',
    summary: 'Mayor satélite de Neptuno, probable objeto capturado del cinturón de Kuiper con órbita retrógrada.',
    radiusMeters: 1_353_400,
    equatorialRadiusMeters: 1_353_400,
    massKg: 2.139e22,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 38,
    rotationPeriodHours: 141.044,
    axialTiltDeg: 0,
    retrogradeRotation: true,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#d6c6be',
    secondaryColorHex: '#967c76',
    tertiaryColorHex: '#ede3dc',
    polarIceColorHex: '#f0dfd8',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.72,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 191, reliefFrequency: 2.9, reliefIntensity: 0.45, craterCount: 26, iceCoverage: 0.65, colorVariation: 0.4 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.tenue, colorHex: '#b3d4f0', density: 0.14, glowIntensity: 0.22 },
    clouds: { enabled: false, style: 'polares', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: true },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createIcyMoonInteriorLayers(1353), 'Corteza de nitrógeno y agua helada sobre manto de hielo y gran núcleo rocoso-metálico.'),
    orbit: {
      centralBodyId: 'neptuno',
      semiMajorAxisMeters: 354_759_000,
      eccentricity: 0.000016,
      inclinationDeg: 156.8,
      longitudeOfAscendingNodeDeg: 177.6,
      argumentOfPeriapsisDeg: 220.0,
      orbitalPeriodSeconds: 5.876854 * SECONDS_PER_DAY,
      initialMeanAnomalyDeg: 215,
      retrograde: true,
    },
    moons: [],
  },
  // 20. FOBOS
  {
    schemaVersion: '1.0.0',
    id: 'fobos',
    name: 'Fobos',
    category: 'satelite',
    templateId: 'luna_rocosa',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA JPL Mars Satellites / SSD',
    summary: 'Luna interior de Marte, muy cercana al planeta (~7.65 h de período orbital) y llena de cráteres.',
    radiusMeters: 11_267,
    equatorialRadiusMeters: 13_000,
    massKg: 1.0659e16,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 233,
    rotationPeriodHours: 7.653,
    axialTiltDeg: 0,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#8a7e73',
    secondaryColorHex: '#574e47',
    tertiaryColorHex: '#a89c90',
    polarIceColorHex: '#8a7e73',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.96,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 201, reliefFrequency: 3.6, reliefIntensity: 0.85, craterCount: 90, colorVariation: 0.25 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createRockyInteriorLayers(11), 'Cuerpo pequeño y poroso rico en carbono y silicatos (esfera media aproximada en v1.0).'),
    orbit: {
      centralBodyId: 'marte',
      semiMajorAxisMeters: 9_376_000,
      eccentricity: 0.0151,
      inclinationDeg: 1.093,
      longitudeOfAscendingNodeDeg: 0,
      argumentOfPeriapsisDeg: 0,
      orbitalPeriodSeconds: 7.653 * SECONDS_PER_HOUR,
      initialMeanAnomalyDeg: 45,
      retrograde: false,
    },
    moons: [],
  },
  // 21. DEIMOS
  {
    schemaVersion: '1.0.0',
    id: 'deimos',
    name: 'Deimos',
    category: 'satelite',
    templateId: 'luna_rocosa',
    isEarthModel: false,
    isHypothetical: false,
    isCustom: false,
    scientificSource: 'NASA JPL Mars Satellites / SSD',
    summary: 'Pequeña luna exterior de Marte de superficie lisa cubierta de regolito fino.',
    radiusMeters: 6_200,
    equatorialRadiusMeters: 7_500,
    massKg: 1.4762e15,
    cinematicGravityOverrideMs2: null,
    meanTemperatureK: 233,
    rotationPeriodHours: 30.312,
    axialTiltDeg: 0,
    retrogradeRotation: false,
    initialRotationDeg: 0,
    rotationStopped: false,
    rotationSpeedMultiplier: 1,
    primaryColorHex: '#9c9184',
    secondaryColorHex: '#696056',
    tertiaryColorHex: '#b8ad9f',
    polarIceColorHex: '#9c9184',
    nightLightsColorHex: '#000000',
    surfaceRoughness: 0.94,
    emissiveIntensity: 0,
    earthLayers: { ...DEFAULT_EARTH_LAYERS, oceanos: false, nubes: false, atmosfera: false, iluminacionNocturna: false },
    earthStatePreset: 'tierra_personalizada',
    procedural: makeDefaultProcedural({ seed: 211, reliefFrequency: 2.9, reliefIntensity: 0.58, craterCount: 54, colorVariation: 0.22 }),
    atmosphere: { ...ATMOSPHERE_PRESETS.sin_atmosfera },
    clouds: { enabled: false, style: 'terrestres', colorHex: '#ffffff', coverage: 0, altitude: 0.2, density: 0, opacity: 0, relativeSpeedMultiplier: 1, retrograde: false },
    ocean: { enabled: false, colorHex: '#1d4ed8', deepColorHex: '#0f172a', level: 0, roughness: 0.3, reflectionIntensity: 0, frozen: false },
    rings: { ...RING_PRESETS.ninguno },
    interior: makeInterior(createRockyInteriorLayers(6), 'Cuerpo pequeño carbonáceo de baja densidad media (~1,470 kg/m³).'),
    orbit: {
      centralBodyId: 'marte',
      semiMajorAxisMeters: 23_463_200,
      eccentricity: 0.00033,
      inclinationDeg: 0.93,
      longitudeOfAscendingNodeDeg: 0,
      argumentOfPeriapsisDeg: 0,
      orbitalPeriodSeconds: 30.312 * SECONDS_PER_HOUR,
      initialMeanAnomalyDeg: 180,
      retrograde: false,
    },
    moons: [],
  },
];

export function cloneBodyProfile(profile: CelestialBodyProfile): CelestialBodyProfile {
  return JSON.parse(JSON.stringify(profile)) as CelestialBodyProfile;
}

export function getSolarSystemBodyById(id: string): CelestialBodyProfile {
  const found = SOLAR_SYSTEM_CATALOG.find((b) => b.id === id);
  return cloneBodyProfile(found ?? SOLAR_SYSTEM_CATALOG[3]); // fallback Tierra
}

/**
 * 10 Earth Studio State Presets (hypothetical variants clearly marked).
 */
export interface EarthStatePresetDescriptor {
  id: EarthStatePresetId;
  label: string;
  isHypothetical: boolean;
  badge: string;
  description: string;
}

export const EARTH_STATE_PRESETS: readonly EarthStatePresetDescriptor[] = [
  { id: 'tierra_actual', label: 'Tierra actual', isHypothetical: false, badge: 'Real', description: 'Estado terrestre actual con continentes, océanos, nubes, atmósfera N₂/O₂ e iluminación nocturna.' },
  { id: 'tierra_nocturna', label: 'Tierra nocturna', isHypothetical: false, badge: 'Real', description: 'Enfoque en el hemisferio nocturno con ciudades iluminadas y terminador sutil.' },
  { id: 'tierra_sin_nubes', label: 'Tierra sin nubes', isHypothetical: false, badge: 'Vista limpia', description: 'Capa de nubes desactivada para estudiar geografía continental y relieve.' },
  { id: 'tierra_sin_atmosfera', label: 'Tierra sin atmósfera', isHypothetical: true, badge: 'Hipotético', description: 'Visualización hipotética sin dispersión atmosférica ni nubosidad; conserva parámetros físicos reales.' },
  { id: 'tierra_sin_oceanos', label: 'Tierra sin océanos', isHypothetical: true, badge: 'Hipotético', description: 'Visualización hipotética de cuencas oceánicas expuestas sin agua superficial.' },
  { id: 'tierra_congelada_ficticia', label: 'Tierra congelada ficticia', isHypothetical: true, badge: 'Ficticio', description: 'Variante visual hipotética de glaciación global («Tierra bola de nieve»); no altera la gravedad ni masa real.' },
  { id: 'tierra_extrema_ficticia', label: 'Tierra con temperaturas extremas ficticias', isHypothetical: true, badge: 'Ficticio', description: 'Variante visual hipotética árida e incandescente con bruma cálida.' },
  { id: 'tierra_rotacion_acelerada', label: 'Tierra con rotación acelerada', isHypothetical: true, badge: 'Experimento', description: 'Velocidad angular visual multiplicada (8×) para explorar días cortos e inercia ecuatorial.' },
  { id: 'tierra_sin_rotacion', label: 'Tierra sin rotación', isHypothetical: true, badge: 'Experimento', description: 'Corteza sólida detenida (rotación = 0) mientras la órbita y la gravedad (9.81 m/s²) permanecen activas.' },
  { id: 'tierra_personalizada', label: 'Tierra personalizada', isHypothetical: true, badge: 'Personalizada', description: 'Configuración libre de capas terrestres editada por el usuario.' },
];

/**
 * Applies an Earth Studio preset WITHOUT secretly altering physical mass/radius/gravity.
 */
export function applyEarthStatePreset(
  earthProfile: CelestialBodyProfile,
  presetId: EarthStatePresetId
): CelestialBodyProfile {
  const next = cloneBodyProfile(earthProfile);
  next.isEarthModel = true;
  next.earthStatePreset = presetId;
  // Reset visual overrides cleanly to real Earth defaults first
  next.primaryColorHex = '#3f7d47';
  next.secondaryColorHex = '#8d7d59';
  next.tertiaryColorHex = '#c2a674';
  next.polarIceColorHex = '#edf5fa';
  next.earthLayers = { ...DEFAULT_EARTH_LAYERS };
  next.atmosphere = { ...ATMOSPHERE_PRESETS.tierra };
  next.clouds = {
    enabled: true,
    style: 'terrestres',
    colorHex: '#f8fbff',
    coverage: 0.46,
    altitude: 0.34,
    density: 0.7,
    opacity: 0.68,
    relativeSpeedMultiplier: 1.24,
    retrograde: false,
  };
  next.ocean = {
    enabled: true,
    colorHex: '#185b9c',
    deepColorHex: '#0b2c59',
    level: 0.71,
    roughness: 0.24,
    reflectionIntensity: 0.75,
    frozen: false,
  };
  next.procedural.iceCoverage = 0.14;
  next.procedural.volcanicActivity = 0;
  next.rotationStopped = false;
  next.rotationSpeedMultiplier = 1;
  next.isHypothetical = false;

  switch (presetId) {
    case 'tierra_actual':
      break;
    case 'tierra_nocturna':
      next.earthLayers.iluminacionNocturna = true;
      next.clouds.opacity = 0.42;
      break;
    case 'tierra_sin_nubes':
      next.earthLayers.nubes = false;
      next.clouds.enabled = false;
      break;
    case 'tierra_sin_atmosfera':
      next.isHypothetical = true;
      next.earthLayers.atmosfera = false;
      next.earthLayers.nubes = false;
      next.atmosphere = { ...ATMOSPHERE_PRESETS.sin_atmosfera };
      next.clouds.enabled = false;
      break;
    case 'tierra_sin_oceanos':
      next.isHypothetical = true;
      next.earthLayers.oceanos = false;
      next.ocean.enabled = false;
      next.primaryColorHex = '#7c6f5a';
      next.secondaryColorHex = '#594b3b';
      next.tertiaryColorHex = '#9e8f76';
      next.clouds.coverage = 0.16;
      next.clouds.opacity = 0.3;
      break;
    case 'tierra_congelada_ficticia':
      next.isHypothetical = true;
      next.ocean.frozen = true;
      next.ocean.colorHex = '#b8dcf0';
      next.ocean.deepColorHex = '#8dbcd9';
      next.ocean.roughness = 0.52;
      next.primaryColorHex = '#d9eaf5';
      next.secondaryColorHex = '#9eb6c7';
      next.tertiaryColorHex = '#eef7fc';
      next.procedural.iceCoverage = 0.96;
      next.atmosphere.colorHex = '#78c5ff';
      next.clouds.opacity = 0.35;
      break;
    case 'tierra_extrema_ficticia':
      next.isHypothetical = true;
      next.earthLayers.casquetesPolares = false;
      next.earthLayers.oceanos = false;
      next.ocean.enabled = false;
      next.primaryColorHex = '#9c4b27';
      next.secondaryColorHex = '#4f2416';
      next.tertiaryColorHex = '#d97e38';
      next.procedural.iceCoverage = 0;
      next.procedural.volcanicActivity = 0.55;
      next.atmosphere.colorHex = '#e88b48';
      next.atmosphere.secondaryColorHex = '#f5ba78';
      next.atmosphere.density = 0.82;
      next.clouds.colorHex = '#e6c5a3';
      next.clouds.opacity = 0.55;
      break;
    case 'tierra_rotacion_acelerada':
      next.isHypothetical = true;
      next.rotationSpeedMultiplier = 8;
      break;
    case 'tierra_sin_rotacion':
      next.isHypothetical = true;
      next.rotationStopped = true;
      next.rotationSpeedMultiplier = 0;
      break;
    case 'tierra_personalizada':
      next.isHypothetical = true;
      break;
  }
  return next;
}

/**
 * 11 Planet Creator Base Templates
 */
export interface PlanetTemplateDescriptor {
  id: PlanetBaseTemplateId;
  label: string;
  description: string;
}

export const PLANET_BASE_TEMPLATES: readonly PlanetTemplateDescriptor[] = [
  { id: 'rocoso', label: 'Planeta rocoso', description: 'Corteza silicatada con cráteres y cordilleras.' },
  { id: 'gigante_gaseoso', label: 'Gigante gaseoso', description: 'Bandas zonales densas y tormentas anticiclónicas.' },
  { id: 'gigante_helado', label: 'Gigante helado', description: 'Atmósfera azul-cian rica en metano y anillos finos.' },
  { id: 'oceanico', label: 'Planeta oceánico', description: 'Mares globales profundos, archipiélagos y nubosidad activa.' },
  { id: 'desertico', label: 'Planeta desértico', description: 'Dunas ocres, mesetas secas y bruma polvorienta.' },
  { id: 'volcanico', label: 'Planeta volcánico', description: 'Corteza basáltica oscura con fisuras incandescentes.' },
  { id: 'congelado', label: 'Planeta congelado', description: 'Glaciares extensos, grietas heladas y albedo alto.' },
  { id: 'habitable_ficticio', label: 'Planeta habitable ficticio', description: 'Continentes verdes, océanos, casquetes y atmósfera azul.' },
  { id: 'luna_rocosa', label: 'Luna rocosa', description: 'Satélite craterizado sin atmósfera.' },
  { id: 'luna_helada', label: 'Luna helada', description: 'Satélite de corteza helada con fracturas tectónicas.' },
  { id: 'personalizado', label: 'Planeta personalizado', description: 'Plantilla libre lista para esculpir desde cero.' },
];

export function createPlanetFromTemplate(
  templateId: PlanetBaseTemplateId,
  seed = 404,
  customName?: string
): CelestialBodyProfile {
  const base = getSolarSystemBodyById('tierra');
  base.id = `custom-planet-${templateId}-${seed}`;
  base.name = customName || `Mundo ${PLANET_BASE_TEMPLATES.find((t) => t.id === templateId)?.label ?? 'Nuevo'}`;
  base.category = templateId === 'luna_rocosa' || templateId === 'luna_helada' ? 'satelite' : 'cuerpo_personalizado';
  base.templateId = templateId;
  base.isEarthModel = false;
  base.isHypothetical = true;
  base.isCustom = true;
  base.scientificSource = 'Planet Creator (cuerpo personalizado / hipotético)';
  base.earthLayers = { ...DEFAULT_EARTH_LAYERS, iluminacionNocturna: false };
  base.moons = [];
  base.procedural.seed = seed;
  base.cinematicGravityOverrideMs2 = null;
  base.emissiveIntensity = 0;

  switch (templateId) {
    case 'rocoso':
      base.radiusMeters = 5_100_000;
      base.equatorialRadiusMeters = 5_100_000;
      base.massKg = computeMassFromDensityAndRadiusKg(5200, 5_100_000);
      base.primaryColorHex = '#9a8470';
      base.secondaryColorHex = '#625245';
      base.tertiaryColorHex = '#c7b29c';
      base.ocean.enabled = false;
      base.clouds.enabled = false;
      base.atmosphere = { ...ATMOSPHERE_PRESETS.tenue };
      base.procedural = makeDefaultProcedural({ seed, craterCount: 65, reliefIntensity: 0.72, mountainHeight: 0.7, iceCoverage: 0.05 });
      base.interior = makeInterior(createRockyInteriorLayers(5100), 'Interior rocoso diferenciado.');
      break;
    case 'gigante_gaseoso':
      base.radiusMeters = 62_000_000;
      base.equatorialRadiusMeters = 64_000_000;
      base.massKg = computeMassFromDensityAndRadiusKg(1100, 62_000_000);
      base.rotationPeriodHours = 11.2;
      base.primaryColorHex = '#d1a377';
      base.secondaryColorHex = '#8c5338';
      base.tertiaryColorHex = '#f0d8b6';
      base.ocean.enabled = false;
      base.atmosphere = { ...ATMOSPHERE_PRESETS.gigante_gaseoso };
      base.clouds = { enabled: true, style: 'bandas_gaseosas', colorHex: '#f7e7cc', coverage: 0.55, altitude: 0.28, density: 0.65, opacity: 0.45, relativeSpeedMultiplier: 1.25, retrograde: false };
      base.rings = { ...RING_PRESETS.tenues };
      base.procedural = makeDefaultProcedural({ seed, craterCount: 0, bandIntensity: 0.9, stormCount: 3, reliefIntensity: 0.12 });
      base.interior = makeInterior(createGasGiantInteriorLayers(62_000), 'Modelo de gigante gaseoso.');
      break;
    case 'gigante_helado':
      base.radiusMeters = 26_000_000;
      base.equatorialRadiusMeters = 26_200_000;
      base.massKg = computeMassFromDensityAndRadiusKg(1450, 26_000_000);
      base.rotationPeriodHours = 16.8;
      base.primaryColorHex = '#49a6d6';
      base.secondaryColorHex = '#235e9c';
      base.tertiaryColorHex = '#9be0ff';
      base.ocean.enabled = false;
      base.atmosphere = { ...ATMOSPHERE_PRESETS.gigante_helado };
      base.clouds = { enabled: true, style: 'bandas_gaseosas', colorHex: '#d4f3ff', coverage: 0.35, altitude: 0.26, density: 0.5, opacity: 0.34, relativeSpeedMultiplier: 1.2, retrograde: false };
      base.rings = { ...RING_PRESETS.helados_ficticios, opacity: 0.45 };
      base.procedural = makeDefaultProcedural({ seed, craterCount: 0, bandIntensity: 0.62, stormCount: 2, reliefIntensity: 0.1 });
      base.interior = makeInterior(createIceGiantInteriorLayers(26_000), 'Modelo de gigante helado.');
      break;
    case 'oceanico':
      base.radiusMeters = 7_400_000;
      base.equatorialRadiusMeters = 7_400_000;
      base.massKg = computeMassFromDensityAndRadiusKg(4850, 7_400_000);
      base.primaryColorHex = '#3c8559';
      base.secondaryColorHex = '#699c6e';
      base.tertiaryColorHex = '#d6c79c';
      base.ocean = { enabled: true, colorHex: '#136ea8', deepColorHex: '#072a4f', level: 0.88, roughness: 0.18, reflectionIntensity: 0.85, frozen: false };
      base.atmosphere = { ...ATMOSPHERE_PRESETS.tierra, colorHex: '#3eb8f0', glowIntensity: 0.88 };
      base.clouds = { enabled: true, style: 'terrestres', colorHex: '#ffffff', coverage: 0.56, altitude: 0.38, density: 0.72, opacity: 0.7, relativeSpeedMultiplier: 1.3, retrograde: false };
      base.procedural = makeDefaultProcedural({ seed, continentCoverage: 0.14, oceanCoverage: 0.86, craterCount: 0, iceCoverage: 0.12 });
      break;
    case 'desertico':
      base.radiusMeters = 5_600_000;
      base.equatorialRadiusMeters = 5_600_000;
      base.massKg = computeMassFromDensityAndRadiusKg(4600, 5_600_000);
      base.primaryColorHex = '#d49557';
      base.secondaryColorHex = '#8f4d28';
      base.tertiaryColorHex = '#f0c68c';
      base.ocean.enabled = false;
      base.atmosphere = { ...ATMOSPHERE_PRESETS.marte, density: 0.42, glowIntensity: 0.54 };
      base.clouds = { enabled: true, style: 'polares', colorHex: '#f2dac2', coverage: 0.18, altitude: 0.3, density: 0.32, opacity: 0.28, relativeSpeedMultiplier: 1.2, retrograde: false };
      base.procedural = makeDefaultProcedural({ seed, continentCoverage: 0.9, oceanCoverage: 0, craterCount: 28, reliefIntensity: 0.68, iceCoverage: 0.04 });
      base.interior = makeInterior(createRockyInteriorLayers(5600), 'Interior planetario desértico.');
      break;
    case 'volcanico':
      base.radiusMeters = 5_900_000;
      base.equatorialRadiusMeters = 5_900_000;
      base.massKg = computeMassFromDensityAndRadiusKg(5600, 5_900_000);
      base.primaryColorHex = '#3d3634';
      base.secondaryColorHex = '#1f1b1a';
      base.tertiaryColorHex = '#ff6224';
      base.nightLightsColorHex = '#ff5919';
      base.emissiveIntensity = 0.22;
      base.ocean.enabled = false;
      base.atmosphere = { ...ATMOSPHERE_PRESETS.marte, colorHex: '#e86738', secondaryColorHex: '#ffb066', density: 0.58, glowIntensity: 0.72 };
      base.clouds = { enabled: true, style: 'bruma_densa', colorHex: '#7a5d52', coverage: 0.42, altitude: 0.42, density: 0.65, opacity: 0.48, relativeSpeedMultiplier: 1.4, retrograde: false };
      base.procedural = makeDefaultProcedural({ seed, volcanicActivity: 0.92, craterCount: 24, reliefIntensity: 0.76, iceCoverage: 0 });
      base.interior = makeInterior(createRockyInteriorLayers(5900), 'Mundo con alto flujo térmico interno.');
      break;
    case 'congelado':
      base.radiusMeters = 4_900_000;
      base.equatorialRadiusMeters = 4_900_000;
      base.massKg = computeMassFromDensityAndRadiusKg(3600, 4_900_000);
      base.primaryColorHex = '#d3e8f5';
      base.secondaryColorHex = '#8fb4cc';
      base.tertiaryColorHex = '#f2faff';
      base.ocean = { enabled: true, colorHex: '#9acbe6', deepColorHex: '#639ec2', level: 0.55, roughness: 0.48, reflectionIntensity: 0.55, frozen: true };
      base.atmosphere = { ...ATMOSPHERE_PRESETS.tenue, colorHex: '#8cd4ff', density: 0.38, glowIntensity: 0.55 };
      base.clouds = { enabled: true, style: 'polares', colorHex: '#eef8ff', coverage: 0.28, altitude: 0.3, density: 0.45, opacity: 0.36, relativeSpeedMultiplier: 1.15, retrograde: false };
      base.procedural = makeDefaultProcedural({ seed, iceCoverage: 0.92, craterCount: 22, reliefIntensity: 0.52 });
      base.interior = makeInterior(createIcyMoonInteriorLayers(4900), 'Mundo helado con manto profundo de hielo.');
      break;
    case 'luna_rocosa':
      base.radiusMeters = 1_650_000;
      base.equatorialRadiusMeters = 1_650_000;
      base.massKg = computeMassFromDensityAndRadiusKg(3340, 1_650_000);
      base.primaryColorHex = '#b3afa8';
      base.secondaryColorHex = '#6e6b66';
      base.tertiaryColorHex = '#d6d2cb';
      base.ocean.enabled = false;
      base.clouds.enabled = false;
      base.atmosphere = { ...ATMOSPHERE_PRESETS.sin_atmosfera };
      base.procedural = makeDefaultProcedural({ seed, craterCount: 86, reliefIntensity: 0.75, iceCoverage: 0 });
      base.interior = makeInterior(createRockyInteriorLayers(1650), 'Interior lunar rocoso.');
      break;
    case 'luna_helada':
      base.radiusMeters = 1_450_000;
      base.equatorialRadiusMeters = 1_450_000;
      base.massKg = computeMassFromDensityAndRadiusKg(2100, 1_450_000);
      base.primaryColorHex = '#dceaf5';
      base.secondaryColorHex = '#8aa8bf';
      base.tertiaryColorHex = '#f5fbff';
      base.ocean.enabled = false;
      base.clouds.enabled = false;
      base.atmosphere = { ...ATMOSPHERE_PRESETS.sin_atmosfera };
      base.procedural = makeDefaultProcedural({ seed, craterCount: 28, iceCoverage: 0.88, reliefIntensity: 0.42 });
      base.interior = makeInterior(createIcyMoonInteriorLayers(1450), 'Interior lunar helado.');
      break;
    case 'habitable_ficticio':
    case 'personalizado':
    default:
      base.radiusMeters = 6_850_000;
      base.equatorialRadiusMeters = 6_850_000;
      base.massKg = computeMassFromDensityAndRadiusKg(5450, 6_850_000);
      base.primaryColorHex = '#3b8c66';
      base.secondaryColorHex = '#7c8f54';
      base.tertiaryColorHex = '#c9b385';
      base.ocean = { enabled: true, colorHex: '#156a9e', deepColorHex: '#092e54', level: 0.64, roughness: 0.22, reflectionIntensity: 0.78, frozen: false };
      base.atmosphere = { ...ATMOSPHERE_PRESETS.tierra, colorHex: '#4bc2f2', secondaryColorHex: '#a3ebff' };
      base.clouds = { enabled: true, style: 'terrestres', colorHex: '#f8fcff', coverage: 0.44, altitude: 0.34, density: 0.68, opacity: 0.62, relativeSpeedMultiplier: 1.25, retrograde: false };
      base.rings = { ...RING_PRESETS.helados_ficticios, enabled: true, opacity: 0.62 };
      base.procedural = makeDefaultProcedural({ seed, continentCoverage: 0.38, oceanCoverage: 0.62, craterCount: 6, mountainHeight: 0.68, iceCoverage: 0.16 });
      break;
  }

  return base;
}

/**
 * Deterministic seeded PRNG (Mulberry32) so identical seeds ALWAYS generate identical worlds.
 */
export function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const lig = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Deterministic procedural planet generator honoring user trait locks.
 */
export function generateProceduralPlanetProfile(
  seed: number,
  baseProfile: CelestialBodyProfile,
  locks: ProceduralTraitLocks
): CelestialBodyProfile {
  const rng = createSeededRng(seed);
  const next = cloneBodyProfile(baseProfile);
  next.isEarthModel = false;
  next.isHypothetical = true;
  next.isCustom = true;
  next.procedural.seed = Math.floor(seed);

  const baseHue = rng() * 360;

  if (!locks.colors) {
    next.primaryColorHex = hslToHex(baseHue, 0.36 + rng() * 0.28, 0.38 + rng() * 0.18);
    next.secondaryColorHex = hslToHex(baseHue + 28 + rng() * 35, 0.3 + rng() * 0.25, 0.24 + rng() * 0.16);
    next.tertiaryColorHex = hslToHex(baseHue - 24, 0.28 + rng() * 0.25, 0.56 + rng() * 0.18);
    next.procedural.colorVariation = 0.25 + rng() * 0.65;
  }

  if (!locks.continents) {
    next.procedural.reliefFrequency = 1.4 + rng() * 3.2;
    next.procedural.reliefIntensity = 0.28 + rng() * 0.62;
    next.procedural.continentCoverage = 0.18 + rng() * 0.65;
    next.procedural.mountainHeight = 0.25 + rng() * 0.7;
    next.procedural.iceCoverage = rng() * 0.45;
  }

  if (!locks.oceans) {
    const hasOcean = rng() > 0.32;
    next.ocean.enabled = hasOcean;
    if (hasOcean) {
      const oceanHue = 190 + rng() * 45;
      next.ocean.colorHex = hslToHex(oceanHue, 0.65, 0.34);
      next.ocean.deepColorHex = hslToHex(oceanHue + 8, 0.72, 0.16);
      next.ocean.level = 0.35 + rng() * 0.5;
      next.procedural.oceanCoverage = next.ocean.level;
    } else {
      next.procedural.oceanCoverage = 0;
    }
  }

  if (!locks.craters) {
    next.procedural.craterCount = next.ocean.enabled ? Math.round(rng() * 18) : Math.round(20 + rng() * 75);
  }

  if (!locks.atmosphere) {
    const hasAtm = rng() > 0.18;
    next.atmosphere.enabled = hasAtm;
    if (hasAtm) {
      const atmHue = (baseHue + 165) % 360;
      next.atmosphere.colorHex = hslToHex(atmHue, 0.72, 0.62);
      next.atmosphere.secondaryColorHex = hslToHex(atmHue, 0.8, 0.8);
      next.atmosphere.density = 0.28 + rng() * 0.62;
      next.atmosphere.thickness = 0.04 + rng() * 0.06;
      next.atmosphere.glowIntensity = 0.45 + rng() * 0.55;
    }
  }

  if (!locks.clouds) {
    const hasClouds = next.atmosphere.enabled && rng() > 0.25;
    next.clouds.enabled = hasClouds;
    if (hasClouds) {
      next.clouds.coverage = 0.2 + rng() * 0.55;
      next.clouds.opacity = 0.35 + rng() * 0.45;
      next.clouds.relativeSpeedMultiplier = 0.9 + rng() * 0.8;
    }
  }

  if (!locks.rings) {
    const hasRings = rng() > 0.58;
    if (hasRings) {
      const presetPick: RingPresetId = rng() > 0.5 ? 'helados_ficticios' : 'rocosos_ficticios';
      next.rings = {
        ...RING_PRESETS[presetPick],
        enabled: true,
        innerRadiusMultiple: 1.25 + rng() * 0.22,
        outerRadiusMultiple: 2.0 + rng() * 0.55,
        opacity: 0.45 + rng() * 0.42,
      };
    } else {
      next.rings = { ...RING_PRESETS.ninguno };
    }
  }

  return next;
}

/**
 * Reconciles Mass, Radius, Density and Surface Gravity coherently.
 * - In 'cientifico' mode: always clears cinematicGravityOverrideMs2 and keeps g = GM/R^2 and rho = M/V exact.
 * - In 'cinematografico' mode: allows independent surface gravity override while explicitly flagging it.
 */
export function reconcilePhysicalParameters(
  profile: CelestialBodyProfile,
  edited:
    | { field: 'radiusMeters'; value: number }
    | { field: 'massKg'; value: number }
    | { field: 'meanDensityKgM3'; value: number }
    | { field: 'surfaceGravityMs2'; value: number },
  mode: PlanetSimulationMode
): CelestialBodyProfile {
  const next = cloneBodyProfile(profile);
  const currentDensity = computeMeanDensityKgM3(next.massKg, next.radiusMeters);

  if (mode === 'cientifico') {
    next.cinematicGravityOverrideMs2 = null;
  }

  switch (edited.field) {
    case 'radiusMeters': {
      const r = Math.max(1_000, edited.value);
      next.radiusMeters = r;
      next.equatorialRadiusMeters = r;
      // Preserve bulk density when resizing radius in scientific mode so rock stays rock
      if (mode === 'cientifico') {
        next.massKg = computeMassFromDensityAndRadiusKg(currentDensity, r);
      }
      break;
    }
    case 'massKg': {
      next.massKg = Math.max(1e12, edited.value);
      break;
    }
    case 'meanDensityKgM3': {
      const rho = Math.max(100, Math.min(25_000, edited.value));
      next.massKg = computeMassFromDensityAndRadiusKg(rho, next.radiusMeters);
      break;
    }
    case 'surfaceGravityMs2': {
      const g = Math.max(0.001, edited.value);
      if (mode === 'cientifico') {
        next.massKg = computeMassFromGravityAndRadiusKg(g, next.radiusMeters);
        next.cinematicGravityOverrideMs2 = null;
      } else {
        // Cinematic artistic override allowed and transparently tracked
        next.cinematicGravityOverrideMs2 = g;
      }
      break;
    }
  }

  // Ensure scientific consistency readout
  if (mode === 'cientifico') {
    const checkG = computeSurfaceGravityMs2(next.massKg, next.radiusMeters);
    if (!Number.isFinite(checkG)) {
      next.massKg = EARTH_MASS_KG;
      next.radiusMeters = EARTH_MEAN_RADIUS_M;
    }
  }

  return next;
}

/**
 * 8 What If Hypothetical Scenarios
 */
export const WHAT_IF_SCENARIOS: readonly WhatIfScenarioConfig[] = [
  {
    id: 'tierra_deja_de_girar',
    title: 'La Tierra deja de girar',
    shortTitle: 'Tierra sin rotación',
    plausibility: 'hipotetico_ficticio',
    plausibilityLabel: 'Premisa ficticia / Visualización conceptual',
    targetBodyId: 'tierra',
    summary:
      'La corteza sólida frena hasta detenerse mientras los vectores de inercia tangencial (~1,674 km/h en el ecuador), la atmósfera y los océanos conservan movimiento momentáneamente. La gravedad (~9.81 m/s²) y la órbita solar siguen activas.',
    scientificDisclosure:
      'Visualización educativa y cinematográfica conceptual de la inercia rotacional por latitud (v = ω·R·cos φ). No constituye una simulación hidrodinámica ni una predicción exacta de catástrofe.',
    transitionStartSec: 0.6,
    transitionDurationSec: 4.5,
    totalDurationSec: 16,
    cameraPreset: 'vista_ecuatorial',
    enableInertiaVectors: true,
    enableGravityVectors: true,
    targetRotationMultiplier: 0,
  },
  {
    id: 'tierra_gira_mas_rapido',
    title: 'La Tierra gira más rápido',
    shortTitle: 'Rotación acelerada',
    plausibility: 'hipotetico_ficticio',
    plausibilityLabel: 'Experimento hipotético',
    targetBodyId: 'tierra',
    summary: 'Aceleración progresiva de la velocidad angular terrestre (hasta 8×), acortando el ciclo día/noche y aumentando los vectores tangenciales.',
    scientificDisclosure: 'Experimento conceptual de cinemática rotacional; no modela deformación viscosa ecuatorial ni dinámica atmosférica de Coriolis.',
    transitionStartSec: 1.5,
    transitionDurationSec: 5.0,
    totalDurationSec: 16,
    cameraPreset: 'vista_orbital',
    enableInertiaVectors: true,
    enableGravityVectors: false,
    targetRotationMultiplier: 8,
  },
  {
    id: 'tierra_gira_mas_lento',
    title: 'La Tierra gira más lentamente',
    shortTitle: 'Rotación lenta',
    plausibility: 'plausible',
    plausibilityLabel: 'Plausible a escala geológica',
    targetBodyId: 'tierra',
    summary: 'Frenado gradual por disipación de marea hacia días más largos y menor velocidad tangencial ecuatorial.',
    scientificDisclosure: 'La rotación terrestre se desacelera realmente ~1.7 ms por siglo debido a la fricción de marea lunar; aquí el efecto se acelera visualmente.',
    transitionStartSec: 1.5,
    transitionDurationSec: 5.0,
    totalDurationSec: 16,
    cameraPreset: 'amanecer_espacial',
    enableInertiaVectors: true,
    enableGravityVectors: false,
    targetRotationMultiplier: 0.15,
  },
  {
    id: 'tierra_cambia_inclinacion',
    title: 'La Tierra cambia de inclinación axial',
    shortTitle: 'Cambio de oblicuidad',
    plausibility: 'hipotetico_ficticio',
    plausibilityLabel: 'Experimento hipotético',
    targetBodyId: 'tierra',
    summary: 'Transición de la inclinación axial desde 23.44° hasta 65°, mostrando cómo el eje inclinado intensifica los extremos estacionales.',
    scientificDisclosure: 'Demostración geométrica de insolación por oblicuidad axial (las estaciones dependen del ángulo del eje, no de la distancia al Sol).',
    transitionStartSec: 1.5,
    transitionDurationSec: 6.0,
    totalDurationSec: 16,
    cameraPreset: 'vista_polar',
    enableInertiaVectors: false,
    enableGravityVectors: false,
    targetRotationMultiplier: 1,
    targetAxialTiltDeg: 65,
  },
  {
    id: 'luna_se_aleja',
    title: 'La Luna se aleja',
    shortTitle: 'Recesión lunar',
    plausibility: 'plausible',
    plausibilityLabel: 'Plausible (real: ~3.8 cm/año)',
    targetBodyId: 'tierra',
    summary: 'Incremento del semieje mayor lunar (hasta 2.1× visual) observando menor tamaño aparente y mayor período orbital kepleriano.',
    scientificDisclosure: 'La Luna se aleja realmente ~3.8 cm cada año por transferencia de momento angular de marea; aquí se amplifica la distancia para observación.',
    transitionStartSec: 1.5,
    transitionDurationSec: 6.0,
    totalDurationSec: 16,
    cameraPreset: 'vista_lunar',
    enableInertiaVectors: false,
    enableGravityVectors: false,
    targetRotationMultiplier: 1,
    targetMoonDistanceMultiplier: 1.9,
  },
  {
    id: 'pierde_atmosfera',
    title: 'Planeta pierde su atmósfera',
    shortTitle: 'Pérdida atmosférica',
    plausibility: 'plausible',
    plausibilityLabel: 'Plausible a escala evolutiva',
    targetBodyId: 'tierra',
    summary: 'Disipación progresiva del halo de dispersión Rayleigh y las capas nubosas, exponiendo un cielo negro espacial hasta el horizonte.',
    scientificDisclosure: 'Visualización conceptual inspirada en el escape atmosférico planetario (como el pasado de Marte); no simula escape térmico de Jeans.',
    transitionStartSec: 1.5,
    transitionDurationSec: 5.0,
    totalDurationSec: 15,
    cameraPreset: 'primer_plano_atmosferico',
    enableInertiaVectors: false,
    enableGravityVectors: false,
    targetRotationMultiplier: 1,
    targetAtmosphereDensityMultiplier: 0,
  },
  {
    id: 'menor_iluminacion_solar',
    title: 'Menor iluminación solar',
    shortTitle: 'Sol atenuado',
    plausibility: 'hipotetico_ficticio',
    plausibilityLabel: 'Experimento hipotético',
    targetBodyId: 'tierra',
    summary: 'Reducción gradual de la irradiancia solar y avance del enfriamiento visual con luces nocturnas más contrastadas.',
    scientificDisclosure: 'Representación visual de atenuación luminosa; no calcula balance radiativo climático completo.',
    transitionStartSec: 1.5,
    transitionDurationSec: 5.5,
    totalDurationSec: 15,
    cameraPreset: 'atardecer_orbital',
    enableInertiaVectors: false,
    enableGravityVectors: false,
    targetRotationMultiplier: 1,
    targetSunIntensityMultiplier: 0.22,
  },
  {
    id: 'cambio_tamano_masa',
    title: 'Cambio de tamaño o masa',
    shortTitle: 'Gravedad variable',
    plausibility: 'hipotetico_ficticio',
    plausibilityLabel: 'Experimento hipotético',
    targetBodyId: 'tierra',
    summary: 'Duplicación progresiva de la masa planetaria observando el incremento directo de la gravedad superficial (g = GM/R²) y los vectores de campo.',
    scientificDisclosure: 'Cálculo exacto de g = GM/R² y velocidad de escape en esfera ideal; el crecimiento visual de flechas refleja el aumento de aceleración gravitacional.',
    transitionStartSec: 1.5,
    transitionDurationSec: 5.5,
    totalDurationSec: 15,
    cameraPreset: 'vista_orbital',
    enableInertiaVectors: false,
    enableGravityVectors: true,
    targetRotationMultiplier: 1,
    targetMassMultiplier: 2.2,
    targetRadiusMultiplier: 1.18,
  },
];

export function getWhatIfScenarioById(id: WhatIfExperimentId): WhatIfScenarioConfig | null {
  if (id === 'ninguno') return null;
  return WHAT_IF_SCENARIOS.find((s) => s.id === id) ?? null;
}

/**
 * 13 Specialized Planetary Camera Presets
 */
export const PLANETARY_CAMERA_PRESETS: readonly {
  id: PlanetaryCameraPresetId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'vista_orbital', label: 'Vista orbital', shortLabel: 'Orbital' },
  { id: 'orbita_cinematografica', label: 'Órbita cinematográfica', shortLabel: 'Cine' },
  { id: 'vista_polar', label: 'Vista polar', shortLabel: 'Polar' },
  { id: 'vista_ecuatorial', label: 'Vista ecuatorial', shortLabel: 'Ecuatorial' },
  { id: 'amanecer_espacial', label: 'Amanecer espacial', shortLabel: 'Amanecer' },
  { id: 'atardecer_orbital', label: 'Atardecer orbital', shortLabel: 'Atardecer' },
  { id: 'primer_plano_atmosferico', label: 'Primer plano atmosférico', shortLabel: 'Atmósfera' },
  { id: 'vista_lunar', label: 'Vista lunar', shortLabel: 'Lunar' },
  { id: 'comparacion_planetaria', label: 'Comparación planetaria', shortLabel: 'Comparar' },
  { id: 'seguimiento_satelite', label: 'Seguimiento de satélite', shortLabel: 'Satélite' },
  { id: 'vista_sistema_solar', label: 'Vista del Sistema Solar', shortLabel: 'Sist. Solar' },
  { id: 'corte_transversal', label: 'Corte transversal', shortLabel: 'Corte' },
  { id: 'descenso_superficie', label: 'Descenso hacia superficie', shortLabel: 'Descenso' },
];

export const SPACE_ENVIRONMENT_PRESETS: readonly {
  id: SpaceEnvironmentPresetId;
  label: string;
}[] = [
  { id: 'espacio_profundo', label: 'Espacio profundo' },
  { id: 'campo_estelar', label: 'Campo estelar denso' },
  { id: 'banda_galactica', label: 'Banda galáctica' },
  { id: 'nebulosa_cinematografica', label: 'Nebulosa cinematográfica' },
  { id: 'orbita_terrestre', label: 'Órbita terrestre' },
  { id: 'orbita_lunar', label: 'Órbita lunar' },
  { id: 'sistema_solar', label: 'Sistema Solar' },
  { id: 'sistema_personalizado', label: 'Sistema personalizado' },
];

/**
 * 8 Mandatory Editable Demonstrations (DEMO 01 — DEMO 08)
 */
export const PLANET_STUDIO_DEMOS: readonly PlanetDemoDefinition[] = [
  {
    id: 'demo_01_tierra_cinematografica',
    code: 'DEMO 01',
    title: 'Tierra cinematográfica',
    subtitle: 'Earth Studio · Capas independientes',
    description: 'Tierra 3D estilizada con continentes reconocibles, océanos reflectivos, nubes independientes, atmósfera Rayleigh y terminador solar real.',
    stageMode: 'cuerpo_unico',
    primaryBodyId: 'tierra',
    scaleMode: 'cinematografica',
    simulationMode: 'cientifico',
    cameraPreset: 'orbita_cinematografica',
    spaceEnvironment: 'banda_galactica',
    whatIfId: 'ninguno',
    earthStatePreset: 'tierra_actual',
    interiorMode: 'cerrado',
    sunAzimuthDeg: 102,
    sunDeclinationDeg: 14,
    timeWarp: 1,
    overlays: { showAxis: false, showOrbits: false, showGravityVectors: false, showInertiaVectors: false, showLabels: false },
  },
  {
    id: 'demo_02_dia_y_noche',
    code: 'DEMO 02',
    title: 'Día y noche',
    subtitle: 'Terminador y luces urbanas nocturnas',
    description: 'Transición en tiempo real entre hemisferio diurno iluminado y hemisferio nocturno con ciudades encendidas, amanecer espacial y control solar.',
    stageMode: 'cuerpo_unico',
    primaryBodyId: 'tierra',
    scaleMode: 'educativa',
    simulationMode: 'cientifico',
    cameraPreset: 'amanecer_espacial',
    spaceEnvironment: 'espacio_profundo',
    whatIfId: 'ninguno',
    earthStatePreset: 'tierra_nocturna',
    interiorMode: 'cerrado',
    sunAzimuthDeg: 112,
    sunDeclinationDeg: 8,
    timeWarp: 4,
    overlays: { showAxis: true, showOrbits: false, showGravityVectors: false, showInertiaVectors: false, showLabels: true },
  },
  {
    id: 'demo_03_sistema_solar',
    code: 'DEMO 03',
    title: 'Sistema Solar',
    subtitle: 'Órbitas keplerianas y escalas claras',
    description: 'Sol central y planetas orbitando mediante resolución analítica de Kepler con trayectorias elípticas, etiquetas y cambio entre escala educativa, científica y cine.',
    stageMode: 'sistema_solar',
    primaryBodyId: 'sol',
    scaleMode: 'educativa',
    simulationMode: 'cientifico',
    cameraPreset: 'vista_sistema_solar',
    spaceEnvironment: 'sistema_solar',
    whatIfId: 'ninguno',
    interiorMode: 'cerrado',
    sunAzimuthDeg: 0,
    sunDeclinationDeg: 0,
    timeWarp: 12,
    overlays: { showAxis: false, showOrbits: true, showPeriapsisApoapsis: true, showGravityVectors: false, showInertiaVectors: false, showLabels: true },
  },
  {
    id: 'demo_04_interior_terrestre',
    code: 'DEMO 04',
    title: 'Interior terrestre',
    subtitle: 'Corte transversal y capas internas',
    description: 'Corte en cuña de la Tierra mostrando corteza, manto de roca sólida convectiva, núcleo externo líquido y núcleo interno sólido con separación animable.',
    stageMode: 'cuerpo_unico',
    primaryBodyId: 'tierra',
    scaleMode: 'educativa',
    simulationMode: 'cientifico',
    cameraPreset: 'corte_transversal',
    spaceEnvironment: 'espacio_profundo',
    whatIfId: 'ninguno',
    earthStatePreset: 'tierra_sin_nubes',
    interiorMode: 'corte_cuna',
    sunAzimuthDeg: 45,
    sunDeclinationDeg: 18,
    timeWarp: 0.4,
    overlays: { showAxis: true, showOrbits: false, showGravityVectors: false, showInertiaVectors: false, showLabels: true },
  },
  {
    id: 'demo_05_planeta_personalizado',
    code: 'DEMO 05',
    title: 'Planeta personalizado',
    subtitle: 'Planet Creator + Generador por semilla',
    description: 'Exoplaneta habitable ficticio con anillos helados y semilla determinista editable en Planet Creator con bloqueo de rasgos.',
    stageMode: 'cuerpo_unico',
    primaryBodyId: 'custom_demo_exoplanet',
    scaleMode: 'cinematografica',
    simulationMode: 'cinematografico',
    cameraPreset: 'vista_orbital',
    spaceEnvironment: 'nebulosa_cinematografica',
    whatIfId: 'ninguno',
    interiorMode: 'cerrado',
    sunAzimuthDeg: 32,
    sunDeclinationDeg: 12,
    timeWarp: 1.5,
    overlays: { showAxis: false, showOrbits: false, showGravityVectors: false, showInertiaVectors: false, showLabels: false },
  },
  {
    id: 'demo_06_saturno_anillos',
    code: 'DEMO 06',
    title: 'Saturno y sus anillos',
    subtitle: 'Bandas procedurales, División de Cassini y lunas',
    description: 'Saturno con inclinación real de 26.73°, anillos multibanda con partículas instanciadas y satélites Titán y Encélado orbitando.',
    stageMode: 'cuerpo_unico',
    primaryBodyId: 'saturno',
    scaleMode: 'cinematografica',
    simulationMode: 'cientifico',
    cameraPreset: 'orbita_cinematografica',
    spaceEnvironment: 'campo_estelar',
    whatIfId: 'ninguno',
    interiorMode: 'cerrado',
    sunAzimuthDeg: 88,
    sunDeclinationDeg: 18,
    timeWarp: 2,
    overlays: { showAxis: false, showOrbits: true, showGravityVectors: false, showInertiaVectors: false, showLabels: true },
  },
  {
    id: 'demo_07_eclipse',
    code: 'DEMO 07',
    title: 'Eclipse',
    subtitle: 'Alineación Sol–Luna–Tierra y umbra',
    description: 'Alineación astronómica interactiva para explorar eclipses solares y lunares, cono de sombra y fases lunares en escala educativa.',
    stageMode: 'eclipse_solar',
    primaryBodyId: 'tierra',
    scaleMode: 'educativa',
    simulationMode: 'cientifico',
    cameraPreset: 'vista_lunar',
    spaceEnvironment: 'orbita_lunar',
    whatIfId: 'ninguno',
    earthStatePreset: 'tierra_actual',
    interiorMode: 'cerrado',
    sunAzimuthDeg: 0,
    sunDeclinationDeg: 0,
    timeWarp: 1,
    overlays: { showAxis: false, showOrbits: true, showGravityVectors: false, showInertiaVectors: false, showLabels: true },
  },
  {
    id: 'demo_08_tierra_deja_de_girar',
    code: 'DEMO 08',
    title: 'La Tierra deja de girar',
    subtitle: 'Prioritario Archivo Insólito · Inercia vs Gravedad',
    description: 'Experimento hipotético: la corteza sólida frena a 0 mientras vectores por latitud (~1,674 km/h en el ecuador), atmósfera y océanos muestran su inercia tangencial con gravedad intacta (9.81 m/s²).',
    stageMode: 'cuerpo_unico',
    primaryBodyId: 'tierra',
    scaleMode: 'educativa',
    simulationMode: 'cientifico',
    cameraPreset: 'vista_ecuatorial',
    spaceEnvironment: 'orbita_terrestre',
    whatIfId: 'tierra_deja_de_girar',
    earthStatePreset: 'tierra_actual',
    interiorMode: 'cerrado',
    sunAzimuthDeg: 88,
    sunDeclinationDeg: 12,
    timeWarp: 1,
    overlays: {
      showAxis: true,
      showOrbits: false,
      showGravityVectors: true,
      showInertiaVectors: true,
      showLabels: true,
      inertiaLatitudeMarkers: true,
    },
    isPriorityDemo: true,
  },
];

export function getPlanetDemoById(id: PlanetDemoId): PlanetDemoDefinition {
  return PLANET_STUDIO_DEMOS.find((d) => d.id === id) ?? PLANET_STUDIO_DEMOS[0];
}

export function buildDemoBodyProfile(demo: PlanetDemoDefinition): CelestialBodyProfile {
  if (demo.primaryBodyId === 'custom_demo_exoplanet') {
    const custom = createPlanetFromTemplate('habitable_ficticio', 777, 'Aurelia IX (Personalizado)');
    custom.rings = { ...RING_PRESETS.helados_ficticios, enabled: true, opacity: 0.72 };
    custom.moons = [
      {
        id: 'moon-aurelia-1',
        name: 'Aurelia-b',
        radiusMeters: 1_240_000,
        massKg: 2.1e22,
        primaryColorHex: '#c9d7e3',
        secondaryColorHex: '#7d93a8',
        craterIntensity: 0.55,
        icy: true,
        semiMajorAxisMeters: 290_000_000,
        visualOrbitRadiusMultiple: 3.1,
        eccentricity: 0.03,
        inclinationDeg: 6,
        orbitalPeriodHours: 240,
        initialPhaseDeg: 45,
        tidallyLocked: true,
        retrograde: false,
      },
    ];
    return custom;
  }

  let body = getSolarSystemBodyById(demo.primaryBodyId);
  if (body.isEarthModel && demo.earthStatePreset) {
    body = applyEarthStatePreset(body, demo.earthStatePreset);
  }
  if (demo.interiorMode) {
    body.interior.mode = demo.interiorMode;
    body.interior.separationAmount = demo.interiorMode === 'separado' ? 0.55 : 0;
  }
  return body;
}
