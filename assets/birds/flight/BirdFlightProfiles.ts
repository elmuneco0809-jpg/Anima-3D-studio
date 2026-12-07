import type { BirdAgeStage, BirdSpeciesId } from '../BirdConfig';
import type { BirdFlightProfileId, BirdFlightSurfaceType } from './BirdFlightConfig';

export interface DuckAquaticAnchorSpec {
  /** Local Y offset for water surface touchdown when aquatic locomotion is enabled later */
  waterlineOffsetY: number;
  /** Local breast buoyancy reference point [x,y,z] */
  buoyancyCenter: [number, number, number];
  /** Rear webbed paddle pivot offset [x,y,z] */
  paddleAnchorLeft: [number, number, number];
  paddleAnchorRight: [number, number, number];
}

export interface BirdFlightProfile {
  id: BirdFlightProfileId;
  label: string;
  description: string;
  /** Nominal cruise speed (m/s) */
  cruiseSpeed: number;
  minSpeed: number;
  maxSpeed: number;
  /** Acceleration / deceleration (m/s^2) */
  acceleration: number;
  deceleration: number;
  /** Max climb & descent vertical speed (m/s) */
  maxClimbRate: number;
  maxDescentRate: number;
  /** Max altitude above takeoff ground (m) */
  maxAltitude: number;
  /** Max single flight hop distance (Infinity for sustained flyers) */
  maxFlightRange: number;
  /** Preferred minimum turn radius (m) */
  minTurnRadius: number;
  /** Max banking angle during turns (rad) */
  maxBankRad: number;
  /** Base wingbeat frequency in active flight (Hz) */
  flapFreqHz: number;
  /** Wingbeat vertical stroke amplitude multiplier */
  flapAmplitude: number;
  /** 0 = always flaps, 0.75 = prolonged soaring glide */
  glidePreference: number;
  /** Duration of crouch + jump launch (sec) */
  takeoffPrepSec: number;
  takeoffLaunchSec: number;
  /** Approach deceleration distance before landing point (m) */
  approachDistance: number;
  /** Distance from touchdown where legs extend forward (m) */
  legExtendDistance: number;
  /** Post-landing balance recovery duration (sec) */
  recoverySec: number;
  /** Tail brake pitch intensity during approach/landing */
  tailBrakeGain: number;
  /** Body pitch bias in level cruise (rad; + tilts chest forward/horizontal) */
  cruiseBodyPitchRad: number;
  /** Special flight capabilities */
  canHover: boolean;
  canFlyLateral: boolean;
  canFlyBackward: boolean;
  isShortHopFlyer: boolean;
  allowedSurfaces: readonly BirdFlightSurfaceType[];
  /** Prepared anchor points for future water locomotion (ducks) */
  aquaticAnchors?: DuckAquaticAnchorSpec;
}

export const BIRD_FLIGHT_PROFILES: Record<BirdFlightProfileId, BirdFlightProfile> = {
  rapaz_planeo: {
    id: 'rapaz_planeo',
    label: 'Rapaz planeadora (Águila / Halcón)',
    description: 'Planeo prolongado, aleteos profundos, giros inclinados y descensos controlados.',
    cruiseSpeed: 5.4,
    minSpeed: 1.8,
    maxSpeed: 9.2,
    acceleration: 3.4,
    deceleration: 2.8,
    maxClimbRate: 2.8,
    maxDescentRate: 5.2,
    maxAltitude: 16.0,
    maxFlightRange: Infinity,
    minTurnRadius: 2.2,
    maxBankRad: 0.86,
    flapFreqHz: 2.35,
    flapAmplitude: 1.12,
    glidePreference: 0.74,
    takeoffPrepSec: 0.48,
    takeoffLaunchSec: 0.58,
    approachDistance: 3.2,
    legExtendDistance: 1.8,
    recoverySec: 0.65,
    tailBrakeGain: 1.15,
    cruiseBodyPitchRad: 0.42,
    canHover: false,
    canFlyLateral: false,
    canFlyBackward: false,
    isShortHopFlyer: false,
    allowedSurfaces: ['suelo', 'rama', 'percha', 'roca', 'tejado', 'mueble'],
  },
  psitacido_maniobra: {
    id: 'psitacido_maniobra',
    label: 'Psitácido ágil (Loro / Guacamaya)',
    description: 'Aleteo activo constante, maniobras entre obstáculos y aterrizaje preciso en ramas.',
    cruiseSpeed: 4.1,
    minSpeed: 1.2,
    maxSpeed: 6.4,
    acceleration: 3.8,
    deceleration: 3.5,
    maxClimbRate: 2.6,
    maxDescentRate: 3.0,
    maxAltitude: 12.0,
    maxFlightRange: Infinity,
    minTurnRadius: 0.95,
    maxBankRad: 0.68,
    flapFreqHz: 4.6,
    flapAmplitude: 0.98,
    glidePreference: 0.16,
    takeoffPrepSec: 0.36,
    takeoffLaunchSec: 0.44,
    approachDistance: 2.2,
    legExtendDistance: 1.45,
    recoverySec: 0.58,
    tailBrakeGain: 1.22,
    cruiseBodyPitchRad: 0.36,
    canHover: false,
    canFlyLateral: false,
    canFlyBackward: false,
    isShortHopFlyer: false,
    allowedSurfaces: ['suelo', 'rama', 'percha', 'roca', 'tejado', 'mueble'],
  },
  urbano_agil: {
    id: 'urbano_agil',
    label: 'Vuelo rápido y ágil (Paloma / Gorrión)',
    description: 'Despegue veloz, aleteo frecuente y cambios rápidos de dirección.',
    cruiseSpeed: 4.5,
    minSpeed: 1.4,
    maxSpeed: 7.2,
    acceleration: 4.8,
    deceleration: 4.2,
    maxClimbRate: 3.0,
    maxDescentRate: 3.6,
    maxAltitude: 13.0,
    maxFlightRange: Infinity,
    minTurnRadius: 0.78,
    maxBankRad: 0.74,
    flapFreqHz: 7.2,
    flapAmplitude: 0.92,
    glidePreference: 0.22,
    takeoffPrepSec: 0.24,
    takeoffLaunchSec: 0.36,
    approachDistance: 1.9,
    legExtendDistance: 1.1,
    recoverySec: 0.42,
    tailBrakeGain: 1.1,
    cruiseBodyPitchRad: 0.38,
    canHover: false,
    canFlyLateral: false,
    canFlyBackward: false,
    isShortHopFlyer: false,
    allowedSurfaces: ['suelo', 'rama', 'percha', 'roca', 'tejado', 'mueble'],
  },
  buho_silencioso: {
    id: 'buho_silencioso',
    label: 'Vuelo silencioso (Búho)',
    description: 'Aleteo suave y amplio, planeo controlado y aproximaciones lentas.',
    cruiseSpeed: 3.3,
    minSpeed: 1.0,
    maxSpeed: 5.2,
    acceleration: 2.5,
    deceleration: 2.9,
    maxClimbRate: 1.9,
    maxDescentRate: 2.6,
    maxAltitude: 11.0,
    maxFlightRange: Infinity,
    minTurnRadius: 1.45,
    maxBankRad: 0.56,
    flapFreqHz: 2.75,
    flapAmplitude: 1.04,
    glidePreference: 0.56,
    takeoffPrepSec: 0.44,
    takeoffLaunchSec: 0.52,
    approachDistance: 2.8,
    legExtendDistance: 1.65,
    recoverySec: 0.62,
    tailBrakeGain: 1.08,
    cruiseBodyPitchRad: 0.32,
    canHover: false,
    canFlyLateral: false,
    canFlyBackward: false,
    isShortHopFlyer: false,
    allowedSurfaces: ['suelo', 'rama', 'percha', 'roca', 'tejado', 'mueble'],
  },
  colibri_estacionario: {
    id: 'colibri_estacionario',
    label: 'Vuelo estacionario (Colibrí)',
    description: 'Flotación precisa, desplazamiento lateral, vuelo hacia atrás y virajes instantáneos.',
    cruiseSpeed: 2.4,
    minSpeed: 0.0,
    maxSpeed: 4.8,
    acceleration: 7.5,
    deceleration: 7.5,
    maxClimbRate: 3.2,
    maxDescentRate: 3.2,
    maxAltitude: 8.5,
    maxFlightRange: Infinity,
    minTurnRadius: 0.18,
    maxBankRad: 0.36,
    flapFreqHz: 18.5,
    flapAmplitude: 0.86,
    glidePreference: 0.0,
    takeoffPrepSec: 0.14,
    takeoffLaunchSec: 0.22,
    approachDistance: 0.75,
    legExtendDistance: 0.45,
    recoverySec: 0.28,
    tailBrakeGain: 0.72,
    cruiseBodyPitchRad: -0.18, // upright hovering posture!
    canHover: true,
    canFlyLateral: true,
    canFlyBackward: true,
    isShortHopFlyer: false,
    allowedSurfaces: ['rama', 'percha', 'mueble', 'suelo'],
  },
  galliforme_corto: {
    id: 'galliforme_corto',
    label: 'Aleteo y vuelo corto (Gallina / Gallo / Pavo)',
    description: 'Saltos asistidos por alas, ascensos breves a perchas elevadas y descenso controlado.',
    cruiseSpeed: 2.35,
    minSpeed: 0.8,
    maxSpeed: 3.4,
    acceleration: 3.2,
    deceleration: 3.4,
    maxClimbRate: 2.1,
    maxDescentRate: 2.4,
    maxAltitude: 2.8,
    maxFlightRange: 7.5,
    minTurnRadius: 1.6,
    maxBankRad: 0.34,
    flapFreqHz: 7.8,
    flapAmplitude: 1.05,
    glidePreference: 0.08,
    takeoffPrepSec: 0.46,
    takeoffLaunchSec: 0.54,
    approachDistance: 1.4,
    legExtendDistance: 1.15,
    recoverySec: 0.74,
    tailBrakeGain: 1.25,
    cruiseBodyPitchRad: 0.14,
    canHover: false,
    canFlyLateral: false,
    canFlyBackward: false,
    isShortHopFlyer: true,
    allowedSurfaces: ['suelo', 'percha', 'rama', 'roca', 'mueble', 'tejado'],
  },
  acuatico_pato: {
    id: 'acuatico_pato',
    label: 'Vuelo acuático-terrestre (Pato)',
    description: 'Despegue con impulso terrestre, vuelo activo sostenido y anclajes preparados para agua.',
    cruiseSpeed: 4.3,
    minSpeed: 1.5,
    maxSpeed: 6.8,
    acceleration: 3.0,
    deceleration: 2.9,
    maxClimbRate: 2.1,
    maxDescentRate: 2.8,
    maxAltitude: 10.5,
    maxFlightRange: Infinity,
    minTurnRadius: 1.75,
    maxBankRad: 0.54,
    flapFreqHz: 5.9,
    flapAmplitude: 0.96,
    glidePreference: 0.14,
    takeoffPrepSec: 0.52,
    takeoffLaunchSec: 0.62,
    approachDistance: 2.6,
    legExtendDistance: 1.35,
    recoverySec: 0.68,
    tailBrakeGain: 1.05,
    cruiseBodyPitchRad: 0.44,
    canHover: false,
    canFlyLateral: false,
    canFlyBackward: false,
    isShortHopFlyer: false,
    allowedSurfaces: ['suelo', 'roca', 'agua_anclaje', 'mueble'],
    aquaticAnchors: {
      waterlineOffsetY: 0.11,
      buoyancyCenter: [0, 0.09, 0.03],
      paddleAnchorLeft: [0.065, 0.03, -0.05],
      paddleAnchorRight: [-0.065, 0.03, -0.05],
    },
  },
};

export function getFlightProfileIdForSpecies(species: BirdSpeciesId): BirdFlightProfileId {
  switch (species) {
    case 'aguila':
    case 'halcon':
      return 'rapaz_planeo';
    case 'loro_amazonico':
    case 'guacamaya_roja':
    case 'guacamaya_azul_amarilla':
    case 'periquito':
      return 'psitacido_maniobra';
    case 'paloma':
    case 'gorrion':
      return 'urbano_agil';
    case 'buho':
      return 'buho_silencioso';
    case 'colibri':
      return 'colibri_estacionario';
    case 'gallina':
    case 'gallo':
    case 'pollito':
    case 'pavo':
      return 'galliforme_corto';
    case 'pato':
      return 'acuatico_pato';
  }
}

export function getFlightProfileForSpecies(species: BirdSpeciesId): BirdFlightProfile {
  return BIRD_FLIGHT_PROFILES[getFlightProfileIdForSpecies(species)];
}

export interface EffectiveFlightLimits {
  profile: BirdFlightProfile;
  maxAltitude: number;
  maxSpeed: number;
  cruiseSpeed: number;
  maxFlightRange: number;
  flapFreqHz: number;
  canSustainedFlight: boolean;
  limitNote: string;
}

/**
 * Computes anatomically faithful flight limits taking both species AND age stage into account!
 * E.g. Pollito can only do tiny flutter-hops; juvenile birds have reduced max altitude & speed;
 * Gallina/Gallo/Pavo are bounded to short wing-assisted flights and perch hops.
 */
export function getEffectiveFlightLimits(
  species: BirdSpeciesId,
  ageStage: BirdAgeStage
): EffectiveFlightLimits {
  const profile = getFlightProfileForSpecies(species);

  if (species === 'pollito') {
    return {
      profile,
      maxAltitude: 0.45,
      maxSpeed: 1.4,
      cruiseSpeed: 1.05,
      maxFlightRange: 1.8,
      flapFreqHz: 10.5,
      canSustainedFlight: false,
      limitNote: 'Pollito: solo pequeños saltos con aleteo (sin vuelo sostenido).',
    };
  }

  const isJuv = ageStage === 'juvenil';
  let speciesAltFactor = 1.0;
  let speciesSpeedFactor = 1.0;
  let speciesFreqFactor = 1.0;

  if (species === 'halcon') {
    speciesSpeedFactor = 1.18;
    speciesFreqFactor = 1.15;
  } else if (species === 'periquito') {
    speciesFreqFactor = 1.32;
    speciesSpeedFactor = 0.92;
  } else if (species === 'gorrion') {
    speciesFreqFactor = 1.25;
    speciesSpeedFactor = 0.9;
  } else if (species === 'pavo') {
    speciesAltFactor = 0.88;
    speciesSpeedFactor = 0.9;
    speciesFreqFactor = 0.78;
  } else if (species === 'gallo') {
    speciesAltFactor = 1.12;
  }

  const ageAltMult = isJuv ? 0.58 : 1.0;
  const ageSpeedMult = isJuv ? 0.74 : 1.0;
  const ageRangeMult = isJuv ? 0.62 : 1.0;

  const maxAltitude = Number((profile.maxAltitude * speciesAltFactor * ageAltMult).toFixed(2));
  const maxSpeed = Number((profile.maxSpeed * speciesSpeedFactor * ageSpeedMult).toFixed(2));
  const cruiseSpeed = Number((profile.cruiseSpeed * speciesSpeedFactor * ageSpeedMult).toFixed(2));
  const maxFlightRange = Number.isFinite(profile.maxFlightRange)
    ? Number((profile.maxFlightRange * ageRangeMult).toFixed(2))
    : isJuv
      ? 18
      : Infinity;

  const canSustainedFlight = !profile.isShortHopFlyer;
  const limitNote = isJuv
    ? `Juvenil: altitud máx. ${maxAltitude} m y velocidad reducida por desarrollo.`
    : profile.isShortHopFlyer
      ? `Vuelo corto asistido por alas (altitud máx. ${maxAltitude} m).`
      : profile.id === 'acuatico_pato'
        ? `Vuelo activo terrestre + anclajes acuáticos listos (y=${profile.aquaticAnchors?.waterlineOffsetY ?? 0.11} m).`
        : `${profile.label} (altitud máx. ${maxAltitude} m).`;

  return {
    profile,
    maxAltitude,
    maxSpeed,
    cruiseSpeed,
    maxFlightRange,
    flapFreqHz: Number((profile.flapFreqHz * speciesFreqFactor * (isJuv ? 1.12 : 1.0)).toFixed(2)),
    canSustainedFlight,
    limitNote,
  };
}
