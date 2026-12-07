/**
 * Planet Studio v1.0 — Core Data Schemas & Types (.pedroPlanet.json v1)
 * Expansion 01/08: Physics & World Simulation
 */

import type { AstronomicalScaleMode, DayNightPhaseId } from '../physics';

export type CelestialBodyCategory =
  | 'estrella'
  | 'planeta'
  | 'planeta_enano'
  | 'satelite'
  | 'cuerpo_personalizado';

export type PlanetBaseTemplateId =
  | 'rocoso'
  | 'gigante_gaseoso'
  | 'gigante_helado'
  | 'oceanico'
  | 'desertico'
  | 'volcanico'
  | 'congelado'
  | 'habitable_ficticio'
  | 'luna_rocosa'
  | 'luna_helada'
  | 'personalizado';

export type PlanetSimulationMode = 'cientifico' | 'cinematografico';

export type PlanetQualityProfileId = 'mobile' | 'balanced' | 'cinematic';

export type AtmospherePresetId =
  | 'tierra'
  | 'marte'
  | 'venus'
  | 'gigante_gaseoso'
  | 'gigante_helado'
  | 'tenue'
  | 'densa'
  | 'sin_atmosfera';

export type RingPresetId =
  | 'ninguno'
  | 'saturno'
  | 'tenues'
  | 'rocosos_ficticios'
  | 'helados_ficticios';

export type EarthStatePresetId =
  | 'tierra_actual'
  | 'tierra_nocturna'
  | 'tierra_sin_nubes'
  | 'tierra_sin_atmosfera'
  | 'tierra_sin_oceanos'
  | 'tierra_congelada_ficticia'
  | 'tierra_extrema_ficticia'
  | 'tierra_rotacion_acelerada'
  | 'tierra_sin_rotacion'
  | 'tierra_personalizada';

export type SpaceEnvironmentPresetId =
  | 'espacio_profundo'
  | 'campo_estelar'
  | 'banda_galactica'
  | 'nebulosa_cinematografica'
  | 'orbita_terrestre'
  | 'orbita_lunar'
  | 'sistema_solar'
  | 'sistema_personalizado';

export type PlanetaryCameraPresetId =
  | 'vista_orbital'
  | 'orbita_cinematografica'
  | 'vista_polar'
  | 'vista_ecuatorial'
  | 'amanecer_espacial'
  | 'atardecer_orbital'
  | 'primer_plano_atmosferico'
  | 'vista_lunar'
  | 'comparacion_planetaria'
  | 'seguimiento_satelite'
  | 'vista_sistema_solar'
  | 'corte_transversal'
  | 'descenso_superficie';

export type InteriorViewMode = 'cerrado' | 'corte_cuna' | 'hemisferio' | 'separado';

export type WhatIfExperimentId =
  | 'ninguno'
  | 'tierra_deja_de_girar'
  | 'tierra_gira_mas_rapido'
  | 'tierra_gira_mas_lento'
  | 'tierra_cambia_inclinacion'
  | 'luna_se_aleja'
  | 'pierde_atmosfera'
  | 'menor_iluminacion_solar'
  | 'cambio_tamano_masa';

export type PlanetDemoId =
  | 'demo_01_tierra_cinematografica'
  | 'demo_02_dia_y_noche'
  | 'demo_03_sistema_solar'
  | 'demo_04_interior_terrestre'
  | 'demo_05_planeta_personalizado'
  | 'demo_06_saturno_anillos'
  | 'demo_07_eclipse'
  | 'demo_08_tierra_deja_de_girar';

export type PlanetSceneStageMode =
  | 'cuerpo_unico'
  | 'sistema_solar'
  | 'eclipse_solar'
  | 'eclipse_lunar'
  | 'comparacion';

export interface EarthLayerFlags {
  superficie: boolean;
  continentes: boolean;
  oceanos: boolean;
  relieve: boolean;
  casquetesPolares: boolean;
  atmosfera: boolean;
  nubes: boolean;
  iluminacionNocturna: boolean;
  capasInternas: boolean;
}

export interface ProceduralPlanetParams {
  seed: number;
  reliefFrequency: number; // 0.5..6
  reliefIntensity: number; // 0..1
  continentCoverage: number; // 0..1
  oceanCoverage: number; // 0..1
  craterCount: number; // 0..100
  colorVariation: number; // 0..1
  mountainHeight: number; // 0..1
  iceCoverage: number; // 0..1
  volcanicActivity: number; // 0..1
  bandIntensity: number; // 0..1 (for gas/ice giants)
  stormCount: number; // 0..6
}

export interface ProceduralTraitLocks {
  colors: boolean;
  continents: boolean;
  oceans: boolean;
  craters: boolean;
  atmosphere: boolean;
  clouds: boolean;
  rings: boolean;
}

export interface AtmosphereConfig {
  enabled: boolean;
  preset: AtmospherePresetId;
  colorHex: string;
  secondaryColorHex: string;
  density: number; // 0..1
  thickness: number; // 0.02..0.18 (relative to radius)
  glowIntensity: number; // 0..1.4
  scatterIntensity: number; // 0..1
}

export interface CloudConfig {
  enabled: boolean;
  style: 'terrestres' | 'bandas_gaseosas' | 'tormentas' | 'polares' | 'bruma_densa';
  colorHex: string;
  coverage: number; // 0..1
  altitude: number; // 0..1 (mapped to 1.012..1.045 R)
  density: number; // 0..1
  opacity: number; // 0..1
  relativeSpeedMultiplier: number; // 0..4 (independent from crust rotation!)
  retrograde: boolean;
}

export interface OceanConfig {
  enabled: boolean;
  colorHex: string;
  deepColorHex: string;
  level: number; // 0..1 (visual sea level / coverage)
  roughness: number; // 0.08..0.9
  reflectionIntensity: number; // 0..1
  frozen: boolean;
}

export interface RingConfig {
  enabled: boolean;
  preset: RingPresetId;
  innerRadiusMultiple: number; // e.g. 1.25
  outerRadiusMultiple: number; // e.g. 2.35
  tiltDeg: number;
  colorPrimaryHex: string;
  colorSecondaryHex: string;
  opacity: number; // 0..1
  bandCount: number; // 2..16
  particleDensity: number; // 0..1
  isHypothetical: boolean;
}

export interface InteriorLayerDefinition {
  id: string;
  name: string;
  radiusFraction: number; // 0..1 outer boundary of this layer
  colorHex: string;
  secondaryColorHex: string;
  stateDescription: string;
  thicknessKm: number;
  temperatureK: string;
  composition: string;
}

export interface InteriorConfig {
  mode: InteriorViewMode;
  separationAmount: number; // 0..1
  cutAngleDeg: number; // 45..180
  outerTransparency: number; // 0..0.85
  showLabels: boolean;
  layers: InteriorLayerDefinition[];
  scientificNote: string;
}

export interface OrbitConfig {
  centralBodyId: string; // 'sol', 'tierra', 'jupiter', etc.
  semiMajorAxisMeters: number;
  eccentricity: number;
  inclinationDeg: number;
  longitudeOfAscendingNodeDeg: number;
  argumentOfPeriapsisDeg: number;
  orbitalPeriodSeconds: number;
  initialMeanAnomalyDeg: number;
  retrograde: boolean;
}

export interface MoonInstanceConfig {
  id: string;
  name: string;
  catalogBodyId?: string;
  radiusMeters: number;
  massKg: number;
  primaryColorHex: string;
  secondaryColorHex: string;
  craterIntensity: number;
  icy: boolean;
  semiMajorAxisMeters: number;
  visualOrbitRadiusMultiple: number; // scene framing radius in parent planet radii
  eccentricity: number;
  inclinationDeg: number;
  orbitalPeriodHours: number;
  initialPhaseDeg: number;
  tidallyLocked: boolean;
  retrograde: boolean;
}

export interface CelestialBodyProfile {
  schemaVersion: '1.0.0';
  id: string;
  name: string;
  category: CelestialBodyCategory;
  templateId: PlanetBaseTemplateId;
  isEarthModel: boolean;
  isHypothetical: boolean;
  isCustom: boolean;
  scientificSource: string;
  summary: string;
  // Core SI Physical Parameters
  radiusMeters: number;
  equatorialRadiusMeters: number;
  massKg: number;
  /** Only differs from G*M/R^2 when simulationMode === 'cinematografico' and user overrides it */
  cinematicGravityOverrideMs2: number | null;
  meanTemperatureK: number;
  // Rotation Parameters
  rotationPeriodHours: number; // sidereal period in hours
  axialTiltDeg: number;
  retrogradeRotation: boolean;
  initialRotationDeg: number;
  rotationStopped: boolean;
  rotationSpeedMultiplier: number; // 1 = baseline
  // Visual Palette & Surface
  primaryColorHex: string;
  secondaryColorHex: string;
  tertiaryColorHex: string;
  polarIceColorHex: string;
  nightLightsColorHex: string;
  surfaceRoughness: number; // 0.2..0.98
  emissiveIntensity: number; // > 0 for Sun or lava planets
  // Layered Subsystems
  earthLayers: EarthLayerFlags;
  earthStatePreset: EarthStatePresetId;
  procedural: ProceduralPlanetParams;
  atmosphere: AtmosphereConfig;
  clouds: CloudConfig;
  ocean: OceanConfig;
  rings: RingConfig;
  interior: InteriorConfig;
  orbit: OrbitConfig;
  moons: MoonInstanceConfig[];
}

export interface SolarLightingConfig {
  sunAzimuthDeg: number; // 0..360
  sunDeclinationDeg: number; // -45..45
  sunIntensity: number; // 0..2.2
  sunColorHex: string;
  ambientSpaceFill: number; // 0..0.3 (kept low so night side stays truly dark)
  localLatitudeDeg: number;
  localLongitudeDeg: number;
  localSolarHour: number; // 0..24
  orbitalDayOfYear: number; // 0..365
  dayNightPhasePreset: DayNightPhaseId;
  showTerminatorAccent: boolean;
}

export interface OverlayVisibilityConfig {
  showAxis: boolean;
  showOrbits: boolean;
  showPeriapsisApoapsis: boolean;
  showGravityVectors: boolean;
  showInertiaVectors: boolean;
  showLabels: boolean;
  showScaleGrid: boolean;
  inertiaLatitudeMarkers: boolean;
}

export interface WhatIfScenarioConfig {
  id: WhatIfExperimentId;
  title: string;
  shortTitle: string;
  plausibility: 'plausible' | 'hipotetico_ficticio';
  plausibilityLabel: string;
  targetBodyId: string;
  summary: string;
  scientificDisclosure: string;
  transitionStartSec: number;
  transitionDurationSec: number;
  totalDurationSec: number;
  cameraPreset: PlanetaryCameraPresetId;
  enableInertiaVectors: boolean;
  enableGravityVectors: boolean;
  /** Conceptual parameter targets reached at progress = 1 */
  targetRotationMultiplier: number; // 0 = crust stopped
  targetAxialTiltDeg?: number;
  targetMoonDistanceMultiplier?: number;
  targetAtmosphereDensityMultiplier?: number;
  targetSunIntensityMultiplier?: number;
  targetMassMultiplier?: number;
  targetRadiusMultiplier?: number;
}

export interface PlanetDemoDefinition {
  id: PlanetDemoId;
  code: string; // 'DEMO 01'..'DEMO 08'
  title: string;
  subtitle: string;
  description: string;
  stageMode: PlanetSceneStageMode;
  primaryBodyId: string;
  secondaryBodyId?: string;
  scaleMode: AstronomicalScaleMode;
  simulationMode: PlanetSimulationMode;
  cameraPreset: PlanetaryCameraPresetId;
  spaceEnvironment: SpaceEnvironmentPresetId;
  whatIfId: WhatIfExperimentId;
  earthStatePreset?: EarthStatePresetId;
  interiorMode?: InteriorViewMode;
  sunAzimuthDeg: number;
  sunDeclinationDeg: number;
  timeWarp: number;
  overlays: Partial<OverlayVisibilityConfig>;
  isPriorityDemo?: boolean;
}

export interface PlanetStudioProject {
  schemaVersion: '1.0.0';
  format: 'pedroPlanet';
  id: string;
  name: string;
  updatedAt: string;
  simulationMode: PlanetSimulationMode;
  scaleMode: AstronomicalScaleMode;
  stageMode: PlanetSceneStageMode;
  spaceEnvironment: SpaceEnvironmentPresetId;
  cameraPreset: PlanetaryCameraPresetId;
  activeDemoId: PlanetDemoId | null;
  whatIfId: WhatIfExperimentId;
  lighting: SolarLightingConfig;
  overlays: OverlayVisibilityConfig;
  activeBody: CelestialBodyProfile;
  comparisonBodyId: string;
}

export interface AnimaPlanetSidecarPackage {
  format: 'anima-planet-studio-package';
  schemaVersion: '1.0.0';
  exportedAt: string;
  sourceApp: 'Pedro Unified Studio — Planet Studio v1.0';
  bodyName: string;
  bodyCategory: CelestialBodyCategory;
  glbPreservedElements: string[];
  proceduralCodeProperties: string[];
  scientificReferences: string[];
  project: PlanetStudioProject;
}
