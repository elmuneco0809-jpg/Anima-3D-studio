import type { BirdAgeStage, BirdSpeciesId } from '../BirdConfig';
import {
  BIRD_FLIGHT_CONFIG_FORMAT,
  BIRD_FLIGHT_CONFIG_VERSION,
  cloneBirdFlightConfig,
  type BirdFlightConfig,
  type BirdFlightEnvironmentId,
  type BirdFlightWaypoint,
} from './BirdFlightConfig';
import { bakeFlightConfigForExport } from './BirdFlightEngine';
import { getFlightProfileForSpecies, getFlightProfileIdForSpecies } from './BirdFlightProfiles';

export type BirdFlightDemoId =
  | 'demo_aguila_bosque'
  | 'demo_guacamaya_rama'
  | 'demo_gallina_percha'
  | 'demo_paloma_trayectoria'
  | 'demo_colibri_flor'
  | 'demo_buho_descenso';

export interface BirdFlightDemoSpec {
  id: BirdFlightDemoId;
  title: string;
  shortTitle: string;
  description: string;
  species: BirdSpeciesId;
  buildConfig: () => BirdFlightConfig;
}

export type BirdFlightManeuverId =
  | 'despegue_ascenso'
  | 'planeo_amplio'
  | 'giro_inclinado'
  | 'descenso_aterrizaje'
  | 'estacionario_lateral_reversa'
  | 'salto_percha';

export const BIRD_FLIGHT_MANEUVERS: readonly {
  id: BirdFlightManeuverId;
  label: string;
  description: string;
}[] = [
  { id: 'despegue_ascenso', label: 'Despegue y ascenso', description: 'Preparación, impulso y ascenso limpio desde rama o suelo.' },
  { id: 'planeo_amplio', label: 'Planeo circular', description: 'Planeo prolongado con alas extendidas y giros suaves.' },
  { id: 'giro_inclinado', label: 'Giro inclinado', description: 'Curvas cerradas con alabeo corporal y cola direccional.' },
  { id: 'descenso_aterrizaje', label: 'Descenso y aterrizaje', description: 'Aproximación con frenado, extensión de patas y plegado de alas.' },
  { id: 'estacionario_lateral_reversa', label: 'Estacionario / Lateral / Reversa', description: 'Flotación, desplazamiento lateral y retroceso (óptimo en colibrí).' },
  { id: 'salto_percha', label: 'Salto asistido a percha', description: 'Impulso con aleteo rápido hacia una percha elevada.' },
];

function makeBaseConfig(params: {
  id: string;
  name: string;
  species: BirdSpeciesId;
  ageStage?: BirdAgeStage;
  environment?: BirdFlightEnvironmentId;
  waypoints: BirdFlightWaypoint[];
  loop?: boolean;
  takeoffSurface?: BirdFlightConfig['takeoffSurface'];
  landingSurface?: BirdFlightConfig['landingSurface'];
  speedMultiplier?: number;
}): BirdFlightConfig {
  const now = '2026-11-27T00:00:00.000Z';
  const profile = getFlightProfileForSpecies(params.species);
  const first = params.waypoints[0];
  const last = params.waypoints[params.waypoints.length - 1];

  const cfg: BirdFlightConfig = {
    format: BIRD_FLIGHT_CONFIG_FORMAT,
    version: BIRD_FLIGHT_CONFIG_VERSION,
    id: params.id,
    name: params.name,
    birdId: `species:${params.species}`,
    species: params.species,
    ageStage: params.ageStage ?? 'adulto',
    profileId: getFlightProfileIdForSpecies(params.species),
    environment: params.environment ?? 'bosque',
    waypoints: params.waypoints,
    speedMultiplier: params.speedMultiplier ?? 1.0,
    altitudeOffset: 0,
    flapFrequencyScale: 1.0,
    flapAmplitudeScale: 1.0,
    turnRadiusPreference: profile.minTurnRadius,
    durationSec: 10,
    loop: params.loop ?? true,
    takeoffSurface: params.takeoffSurface ?? first?.surface ?? 'rama',
    landingSurface: params.landingSurface ?? last?.surface ?? 'rama',
    takeoffPoint: first ? [...first.position] : [0, 0, 0],
    landingPoint: last ? [...last.position] : [0, 0, 0],
    autonomousMode: 'ninguno',
    autonomousZoneRadius: 4.5,
    autonomousTarget: last ? [...last.position] : [0, 1.5, 0],
    transitions: [],
    keyframes: [],
    createdAt: now,
    updatedAt: now,
  };
  return bakeFlightConfigForExport(cfg, 4);
}

export const BIRD_FLIGHT_DEMOS: readonly BirdFlightDemoSpec[] = [
  {
    id: 'demo_aguila_bosque',
    title: 'Águila planeando sobre un bosque',
    shortTitle: 'Águila planeando',
    description: 'Planeo prolongado en círculos amplios con giros inclinados sobre los pinos.',
    species: 'aguila',
    buildConfig: () =>
      makeBaseConfig({
        id: 'demo_aguila_bosque',
        name: 'Águila planeando sobre bosque',
        species: 'aguila',
        environment: 'bosque',
        loop: true,
        takeoffSurface: 'rama',
        landingSurface: 'rama',
        waypoints: [
          { id: 'e1', label: 'Planeo norte', position: [-3.8, 4.9, -2.8], segmentSpeed: 4.6, locomotion: 'planeo', holdSec: 0 },
          { id: 'e2', label: 'Giro este', position: [3.6, 5.4, -2.2], segmentSpeed: 4.9, locomotion: 'planeo', holdSec: 0 },
          { id: 'e3', label: 'Aleteo sur', position: [4.2, 4.7, 2.8], segmentSpeed: 4.4, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'e4', label: 'Planeo claro', position: [-0.2, 4.2, 3.6], segmentSpeed: 4.8, locomotion: 'planeo', holdSec: 0 },
          { id: 'e5', label: 'Ascenso oeste', position: [-4.4, 5.1, 1.2], segmentSpeed: 4.5, locomotion: 'vuelo_activo', holdSec: 0 },
        ],
      }),
  },
  {
    id: 'demo_guacamaya_rama',
    title: 'Guacamaya despegando y aterrizando en rama',
    shortTitle: 'Guacamaya en rama',
    description: 'Despegue desde rama oeste, aleteo activo sorteando el claro y aterrizaje en rama este.',
    species: 'guacamaya_roja',
    buildConfig: () =>
      makeBaseConfig({
        id: 'demo_guacamaya_rama',
        name: 'Guacamaya entre ramas',
        species: 'guacamaya_roja',
        environment: 'bosque',
        loop: true,
        takeoffSurface: 'rama',
        landingSurface: 'rama',
        waypoints: [
          { id: 'm1', label: 'Rama oeste', position: [-3.1, 1.72, -0.5], segmentSpeed: 3.4, locomotion: 'vuelo_activo', holdSec: 0, surface: 'rama' },
          { id: 'm2', label: 'Ascenso inicial', position: [-1.4, 3.15, -1.7], segmentSpeed: 3.9, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'm3', label: 'Curva central', position: [1.1, 3.35, -1.2], segmentSpeed: 4.1, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'm4', label: 'Aproximación rama', position: [2.25, 2.68, 0.15], segmentSpeed: 2.4, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'm5', label: 'Rama este', position: [3.0, 2.22, 0.4], segmentSpeed: 1.6, locomotion: 'vuelo_activo', holdSec: 0, surface: 'rama' },
        ],
      }),
  },
  {
    id: 'demo_gallina_percha',
    title: 'Gallina subiendo a una percha',
    shortTitle: 'Gallina a percha',
    description: 'Preparación en suelo, salto asistido por alas con aleteo enérgico y posado en percha.',
    species: 'gallina',
    buildConfig: () =>
      makeBaseConfig({
        id: 'demo_gallina_percha',
        name: 'Gallina subiendo a percha',
        species: 'gallina',
        environment: 'bosque',
        loop: true,
        takeoffSurface: 'suelo',
        landingSurface: 'percha',
        waypoints: [
          { id: 'h1', label: 'Suelo claro', position: [-0.85, 0.0, 0.65], segmentSpeed: 2.1, locomotion: 'salto_asistido', holdSec: 0, surface: 'suelo' },
          { id: 'h2', label: 'Impulso con alas', position: [0.15, 1.48, 0.12], segmentSpeed: 2.4, locomotion: 'salto_asistido', holdSec: 0 },
          { id: 'h3', label: 'Aproximación percha', position: [0.88, 1.56, -0.22], segmentSpeed: 1.7, locomotion: 'salto_asistido', holdSec: 0 },
          { id: 'h4', label: 'Percha elevada', position: [1.15, 1.25, -0.35], segmentSpeed: 1.2, locomotion: 'salto_asistido', holdSec: 0, surface: 'percha' },
        ],
      }),
  },
  {
    id: 'demo_paloma_trayectoria',
    title: 'Paloma recorriendo una trayectoria aérea',
    shortTitle: 'Paloma en ruta',
    description: 'Despegue veloz desde roca, virajes ágiles en S y aterrizaje controlado en el claro.',
    species: 'paloma',
    buildConfig: () =>
      makeBaseConfig({
        id: 'demo_paloma_trayectoria',
        name: 'Paloma en trayectoria aérea',
        species: 'paloma',
        environment: 'bosque',
        loop: true,
        takeoffSurface: 'roca',
        landingSurface: 'suelo',
        waypoints: [
          { id: 'p1', label: 'Roca inicial', position: [-0.8, 0.95, 2.05], segmentSpeed: 3.6, locomotion: 'vuelo_activo', holdSec: 0, surface: 'roca' },
          { id: 'p2', label: 'Viraje oeste', position: [-2.8, 2.75, 0.9], segmentSpeed: 4.4, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'p3', label: 'Cruce norte', position: [0.2, 3.3, -2.3], segmentSpeed: 4.6, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'p4', label: 'Curva este', position: [2.7, 2.55, -0.4], segmentSpeed: 4.2, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'p5', label: 'Aproximación suelo', position: [1.1, 1.05, 0.75], segmentSpeed: 2.3, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'p6', label: 'Claro central', position: [0.0, 0.0, 0.4], segmentSpeed: 1.5, locomotion: 'vuelo_activo', holdSec: 0, surface: 'suelo' },
        ],
      }),
  },
  {
    id: 'demo_colibri_flor',
    title: 'Colibrí permaneciendo frente a una flor',
    shortTitle: 'Colibrí en flor',
    description: 'Vuelo estacionario de alta frecuencia, desplazamiento lateral y retroceso frente a la flor.',
    species: 'colibri',
    buildConfig: () =>
      makeBaseConfig({
        id: 'demo_colibri_flor',
        name: 'Colibrí frente a la flor',
        species: 'colibri',
        environment: 'bosque',
        loop: true,
        takeoffSurface: 'rama',
        landingSurface: 'rama',
        waypoints: [
          { id: 'c1', label: 'Acercamiento', position: [-1.1, 1.58, 0.75], segmentSpeed: 2.2, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'c2', label: 'Estacionario flor', position: [-0.34, 1.44, 0.32], segmentSpeed: 1.4, locomotion: 'estacionario', holdSec: 2.4 },
          { id: 'c3', label: 'Vuelo hacia atrás', position: [-0.95, 1.52, 0.85], segmentSpeed: 1.5, locomotion: 'reversa', holdSec: 0.4 },
          { id: 'c4', label: 'Desplazamiento lateral', position: [0.35, 1.50, 0.82], segmentSpeed: 1.8, locomotion: 'lateral', holdSec: 0.4 },
          { id: 'c5', label: 'Estacionario pétalo', position: [0.24, 1.46, 0.34], segmentSpeed: 1.4, locomotion: 'estacionario', holdSec: 1.8 },
        ],
      }),
  },
  {
    id: 'demo_buho_descenso',
    title: 'Búho realizando un descenso controlado',
    shortTitle: 'Búho en descenso',
    description: 'Despegue silencioso desde rama alta de pino, planeo suave y aterrizaje pausado en rama oeste.',
    species: 'buho',
    buildConfig: () =>
      makeBaseConfig({
        id: 'demo_buho_descenso',
        name: 'Búho en descenso controlado',
        species: 'buho',
        environment: 'bosque',
        loop: true,
        takeoffSurface: 'rama',
        landingSurface: 'rama',
        waypoints: [
          { id: 'b1', label: 'Rama alta pino', position: [-3.4, 3.85, -3.1], segmentSpeed: 2.5, locomotion: 'planeo', holdSec: 0, surface: 'rama' },
          { id: 'b2', label: 'Planeo silencioso', position: [0.4, 3.35, -2.0], segmentSpeed: 3.1, locomotion: 'planeo', holdSec: 0 },
          { id: 'b3', label: 'Espiral descenso', position: [1.5, 2.55, 0.6], segmentSpeed: 2.6, locomotion: 'planeo', holdSec: 0 },
          { id: 'b4', label: 'Aproximación lenta', position: [-1.45, 2.10, 0.25], segmentSpeed: 1.8, locomotion: 'vuelo_activo', holdSec: 0 },
          { id: 'b5', label: 'Rama oeste', position: [-3.1, 1.72, -0.5], segmentSpeed: 1.2, locomotion: 'vuelo_activo', holdSec: 0, surface: 'rama' },
        ],
      }),
  },
];

export function createDemoFlightConfig(demoId: BirdFlightDemoId): BirdFlightConfig {
  const found = BIRD_FLIGHT_DEMOS.find((d) => d.id === demoId) ?? BIRD_FLIGHT_DEMOS[0];
  return cloneBirdFlightConfig(found.buildConfig());
}

/**
 * Adapts a flight trajectory cleanly to the selected scenario environment (Bosque, Casa, El Último Tren)
 * using real world coordinates & solid obstacle clearance!
 */
export function buildEnvironmentPresetFlight(
  base: BirdFlightConfig,
  envId: BirdFlightEnvironmentId
): BirdFlightConfig {
  const profile = getFlightProfileForSpecies(base.species);
  const spd = profile.cruiseSpeed;

  if (envId === 'casa') {
    const waypoints: BirdFlightWaypoint[] = [
      { id: 'casa-1', label: 'Rama patio', position: [13.85, 1.42, -0.35], segmentSpeed: spd * 0.85, locomotion: 'vuelo_activo', holdSec: 0, surface: 'rama' },
      { id: 'casa-2', label: 'Ascenso patio', position: [12.4, 3.8, 0.9], segmentSpeed: spd, locomotion: 'vuelo_activo', holdSec: 0 },
      { id: 'casa-3', label: 'Sobre tejado', position: [6.8, 4.45, -1.1], segmentSpeed: spd, locomotion: profile.glidePreference > 0.35 ? 'planeo' : 'vuelo_activo', holdSec: 0 },
      { id: 'casa-4', label: 'Aproximación tejado', position: [4.2, 3.85, -0.8], segmentSpeed: spd * 0.6, locomotion: 'vuelo_activo', holdSec: 0 },
      { id: 'casa-5', label: 'Tejado casa', position: [3.8, 3.42, -0.8], segmentSpeed: spd * 0.45, locomotion: 'vuelo_activo', holdSec: 0, surface: 'tejado' },
    ];
    return bakeFlightConfigForExport({
      ...cloneBirdFlightConfig(base),
      environment: 'casa',
      waypoints,
      takeoffSurface: 'rama',
      landingSurface: 'tejado',
      takeoffPoint: [...waypoints[0].position],
      landingPoint: [...waypoints[waypoints.length - 1].position],
      autonomousTarget: [...waypoints[waypoints.length - 1].position],
    }, 4);
  }

  if (envId === 'ultimo_tren') {
    const waypoints: BirdFlightWaypoint[] = [
      { id: 'tr-1', label: 'Rama pino vías', position: [2.95, 1.45, 3.65], segmentSpeed: spd * 0.85, locomotion: 'vuelo_activo', holdSec: 0, surface: 'rama' },
      { id: 'tr-2', label: 'Cruce locomotora', position: [1.8, 5.2, 1.4], segmentSpeed: spd, locomotion: profile.glidePreference > 0.35 ? 'planeo' : 'vuelo_activo', holdSec: 0 },
      { id: 'tr-3', label: 'Sobre vagón', position: [-4.2, 5.4, -0.4], segmentSpeed: spd, locomotion: profile.glidePreference > 0.35 ? 'planeo' : 'vuelo_activo', holdSec: 0 },
      { id: 'tr-4', label: 'Aproximación vagón', position: [-4.4, 4.65, 0.1], segmentSpeed: spd * 0.55, locomotion: 'vuelo_activo', holdSec: 0 },
      { id: 'tr-5', label: 'Techo vagón', position: [-4.5, 4.18, 0.0], segmentSpeed: spd * 0.4, locomotion: 'vuelo_activo', holdSec: 0, surface: 'tejado' },
    ];
    return bakeFlightConfigForExport({
      ...cloneBirdFlightConfig(base),
      environment: 'ultimo_tren',
      waypoints,
      takeoffSurface: 'rama',
      landingSurface: 'tejado',
      takeoffPoint: [...waypoints[0].position],
      landingPoint: [...waypoints[waypoints.length - 1].position],
      autonomousTarget: [...waypoints[waypoints.length - 1].position],
    }, 4);
  }

  // Bosque default preset tailored to species
  const demoMatch = BIRD_FLIGHT_DEMOS.find((d) => d.species === base.species);
  if (demoMatch) {
    const built = demoMatch.buildConfig();
    return {
      ...built,
      id: base.id,
      name: base.name,
      birdId: base.birdId,
      species: base.species,
      ageStage: base.ageStage,
    };
  }
  const fallback = createDemoFlightConfig('demo_guacamaya_rama');
  return bakeFlightConfigForExport({
    ...fallback,
    id: base.id,
    name: base.name,
    birdId: base.birdId,
    species: base.species,
    ageStage: base.ageStage,
    profileId: getFlightProfileIdForSpecies(base.species),
  }, 4);
}

/**
 * Applies a quick maneuver template to the current bird while keeping its species & environment.
 */
export function applyManeuverTemplate(
  base: BirdFlightConfig,
  maneuver: BirdFlightManeuverId
): BirdFlightConfig {
  const profile = getFlightProfileForSpecies(base.species);
  const spd = profile.cruiseSpeed;
  let waypoints: BirdFlightWaypoint[];
  let takeoffSurface = base.takeoffSurface;
  let landingSurface = base.landingSurface;

  switch (maneuver) {
    case 'despegue_ascenso':
      takeoffSurface = 'suelo';
      landingSurface = 'rama';
      waypoints = [
        { id: 'mn-1', label: 'Despegue suelo', position: [0.0, 0.0, 1.2], segmentSpeed: spd * 0.8, locomotion: 'vuelo_activo', holdSec: 0, surface: 'suelo' },
        { id: 'mn-2', label: 'Ascenso medio', position: [1.5, 2.2, 0.0], segmentSpeed: spd, locomotion: 'vuelo_activo', holdSec: 0 },
        { id: 'mn-3', label: 'Cima ascenso', position: [3.0, 3.6, -1.2], segmentSpeed: spd, locomotion: 'vuelo_activo', holdSec: 0 },
        { id: 'mn-4', label: 'Posado rama', position: [3.0, 2.22, 0.4], segmentSpeed: spd * 0.55, locomotion: 'vuelo_activo', holdSec: 0, surface: 'rama' },
      ];
      break;
    case 'planeo_amplio':
      waypoints = [
        { id: 'mn-1', label: 'Planeo 1', position: [-3.8, 4.4, -2.5], segmentSpeed: spd, locomotion: 'planeo', holdSec: 0 },
        { id: 'mn-2', label: 'Planeo 2', position: [3.6, 4.6, -2.2], segmentSpeed: spd, locomotion: 'planeo', holdSec: 0 },
        { id: 'mn-3', label: 'Planeo 3', position: [3.8, 4.2, 2.6], segmentSpeed: spd, locomotion: 'planeo', holdSec: 0 },
        { id: 'mn-4', label: 'Planeo 4', position: [-3.6, 4.5, 2.4], segmentSpeed: spd, locomotion: 'planeo', holdSec: 0 },
      ];
      break;
    case 'giro_inclinado':
      waypoints = [
        { id: 'mn-1', label: 'Entrada giro', position: [-3.2, 3.2, 1.8], segmentSpeed: spd * 1.1, locomotion: 'vuelo_activo', holdSec: 0 },
        { id: 'mn-2', label: 'Ápice cerrado 1', position: [2.4, 3.6, 1.6], segmentSpeed: spd * 1.15, locomotion: 'planeo', holdSec: 0 },
        { id: 'mn-3', label: 'Ápice cerrado 2', position: [1.8, 3.1, -2.4], segmentSpeed: spd * 1.15, locomotion: 'planeo', holdSec: 0 },
        { id: 'mn-4', label: 'Salida viraje', position: [-2.8, 3.4, -1.8], segmentSpeed: spd * 1.05, locomotion: 'vuelo_activo', holdSec: 0 },
      ];
      break;
    case 'descenso_aterrizaje':
      takeoffSurface = 'rama';
      landingSurface = 'suelo';
      waypoints = [
        { id: 'mn-1', label: 'Inicio alto', position: [-3.4, 3.85, -3.1], segmentSpeed: spd * 0.85, locomotion: 'planeo', holdSec: 0, surface: 'rama' },
        { id: 'mn-2', label: 'Descenso', position: [-0.8, 2.4, -1.2], segmentSpeed: spd * 0.78, locomotion: 'planeo', holdSec: 0 },
        { id: 'mn-3', label: 'Aproximación', position: [0.3, 1.05, 0.1], segmentSpeed: spd * 0.5, locomotion: 'vuelo_activo', holdSec: 0 },
        { id: 'mn-4', label: 'Aterrizaje', position: [0.0, 0.0, 0.4], segmentSpeed: spd * 0.35, locomotion: 'vuelo_activo', holdSec: 0, surface: 'suelo' },
      ];
      break;
    case 'estacionario_lateral_reversa':
      waypoints = [
        { id: 'mn-1', label: 'Estacionario', position: [-0.35, 1.5, 0.35], segmentSpeed: 1.5, locomotion: 'estacionario', holdSec: 2.0 },
        { id: 'mn-2', label: 'Reversa', position: [-1.1, 1.6, 0.9], segmentSpeed: 1.5, locomotion: 'reversa', holdSec: 0.4 },
        { id: 'mn-3', label: 'Lateral', position: [0.45, 1.55, 0.85], segmentSpeed: 1.8, locomotion: 'lateral', holdSec: 0.4 },
        { id: 'mn-4', label: 'Retorno flor', position: [0.22, 1.48, 0.36], segmentSpeed: 1.4, locomotion: 'estacionario', holdSec: 1.5 },
      ];
      break;
    case 'salto_percha':
      takeoffSurface = 'suelo';
      landingSurface = 'percha';
      waypoints = [
        { id: 'mn-1', label: 'Suelo', position: [-0.85, 0.0, 0.65], segmentSpeed: 2.1, locomotion: 'salto_asistido', holdSec: 0, surface: 'suelo' },
        { id: 'mn-2', label: 'Salto asistido', position: [0.25, 1.5, 0.08], segmentSpeed: 2.3, locomotion: 'salto_asistido', holdSec: 0 },
        { id: 'mn-3', label: 'Percha', position: [1.15, 1.25, -0.35], segmentSpeed: 1.3, locomotion: 'salto_asistido', holdSec: 0, surface: 'percha' },
      ];
      break;
  }

  return bakeFlightConfigForExport({
    ...cloneBirdFlightConfig(base),
    autonomousMode: 'ninguno',
    waypoints,
    takeoffSurface,
    landingSurface,
    takeoffPoint: [...waypoints[0].position],
    landingPoint: [...waypoints[waypoints.length - 1].position],
  }, 4);
}
