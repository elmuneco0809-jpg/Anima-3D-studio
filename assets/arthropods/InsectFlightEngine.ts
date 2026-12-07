import type { ArthropodFlightProfileId } from './ArthropodCatalog';
import { findArthropodSpecies } from './ArthropodCatalog';
import type { ArthropodAnimationId, ArthropodSpeciesId } from './ArthropodConfig';

export type InsectFlightStateId =
  | 'reposo'
  | 'despegue'
  | 'aleteo'
  | 'ascenso'
  | 'descenso'
  | 'estacionario'
  | 'giro_rapido'
  | 'aproximacion'
  | 'aterrizaje';

export interface InsectFlightSample {
  state: InsectFlightStateId;
  isAirborne: boolean;
  /** Local position offset relative to surface contact origin */
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  yawRad: number;
  pitchRad: number;
  rollRad: number;
  /** Forewing vertical flap angle (radians) */
  foreWingFlapRad: number;
  /** Hindwing vertical flap angle (radians, phase-shifted for dragonflies!) */
  hindWingFlapRad: number;
  /** Wing sweep pitch twist for figure-8 lift stroke */
  wingPitchRad: number;
  /** Elytra open factor [0 = closed shell, 1 = wide open for beetle/ladybug flight] */
  elytraOpen: number;
  /** Translucent motion-blur fan opacity [0..0.55] representing high-frequency buzzing wings */
  wingBlurOpacity: number;
  /** Legs tuck factor [0 = extended for landing, 1 = tucked cleanly in flight] */
  legTuck: number;
}

export interface InsectFlightProfileSpec {
  id: ArthropodFlightProfileId;
  visualFlapHz: number;
  flapAmpRad: number;
  baseFlapCenterRad: number;
  hindPhaseOffsetRad: number;
  hoverStability: number;
  lateralAgility: number;
  blurStrength: number;
  usesElytra: boolean;
}

export const INSECT_FLIGHT_PROFILES: Record<ArthropodFlightProfileId, InsectFlightProfileSpec> = {
  none: {
    id: 'none',
    visualFlapHz: 0,
    flapAmpRad: 0,
    baseFlapCenterRad: 0,
    hindPhaseOffsetRad: 0,
    hoverStability: 0,
    lateralAgility: 0,
    blurStrength: 0,
    usesElytra: false,
  },
  mariposa: {
    id: 'mariposa',
    visualFlapHz: 3.4,
    flapAmpRad: 1.05,
    baseFlapCenterRad: 0.25,
    hindPhaseOffsetRad: 0.14,
    hoverStability: 0.35,
    lateralAgility: 0.65,
    blurStrength: 0.0,
    usesElytra: false,
  },
  polilla: {
    id: 'polilla',
    visualFlapHz: 6.2,
    flapAmpRad: 0.78,
    baseFlapCenterRad: 0.12,
    hindPhaseOffsetRad: 0.18,
    hoverStability: 0.52,
    lateralAgility: 0.55,
    blurStrength: 0.16,
    usesElytra: false,
  },
  abeja: {
    id: 'abeja',
    visualFlapHz: 15.0,
    flapAmpRad: 0.52,
    baseFlapCenterRad: 0.28,
    hindPhaseOffsetRad: 0.1,
    hoverStability: 0.85,
    lateralAgility: 0.8,
    blurStrength: 0.44,
    usesElytra: false,
  },
  avispa: {
    id: 'avispa',
    visualFlapHz: 16.5,
    flapAmpRad: 0.56,
    baseFlapCenterRad: 0.26,
    hindPhaseOffsetRad: 0.12,
    hoverStability: 0.82,
    lateralAgility: 0.92,
    blurStrength: 0.46,
    usesElytra: false,
  },
  mosca: {
    id: 'mosca',
    visualFlapHz: 18.0,
    flapAmpRad: 0.54,
    baseFlapCenterRad: 0.24,
    hindPhaseOffsetRad: 0,
    hoverStability: 0.78,
    lateralAgility: 1.0,
    blurStrength: 0.5,
    usesElytra: false,
  },
  mosquito: {
    id: 'mosquito',
    visualFlapHz: 19.5,
    flapAmpRad: 0.46,
    baseFlapCenterRad: 0.3,
    hindPhaseOffsetRad: 0,
    hoverStability: 0.88,
    lateralAgility: 0.72,
    blurStrength: 0.42,
    usesElytra: false,
  },
  libelula: {
    id: 'libelula',
    visualFlapHz: 11.5,
    flapAmpRad: 0.42,
    baseFlapCenterRad: 0.04,
    // Iconic out-of-phase 4-wing hover stroke of dragonflies!
    hindPhaseOffsetRad: Math.PI * 0.72,
    hoverStability: 0.98,
    lateralAgility: 1.0,
    blurStrength: 0.34,
    usesElytra: false,
  },
  escarabajo: {
    id: 'escarabajo',
    visualFlapHz: 13.5,
    flapAmpRad: 0.58,
    baseFlapCenterRad: 0.18,
    hindPhaseOffsetRad: 0,
    hoverStability: 0.62,
    lateralAgility: 0.52,
    blurStrength: 0.38,
    usesElytra: true,
  },
};

function smoothstep01(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic, frame-rate independent Insect Flight Engine.
 * Evaluates takeoff, flapping, ascent, descent, hover, agile darting turns, flower approach,
 * landing, and beetle elytra deployment at any time `timeSec`.
 */
export function evaluateInsectFlightAtTime(
  species: ArthropodSpeciesId,
  animation: ArthropodAnimationId,
  timeSec: number
): InsectFlightSample {
  const sp = findArthropodSpecies(species);
  const profile = INSECT_FLIGHT_PROFILES[sp.flightProfile];

  if (profile.id === 'none' || (!sp.canFly && animation !== 'abrir_elitros')) {
    return {
      state: 'reposo',
      isAirborne: false,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      yawRad: 0,
      pitchRad: 0,
      rollRad: 0,
      foreWingFlapRad: 0,
      hindWingFlapRad: 0,
      wingPitchRad: 0,
      elytraOpen: 0,
      wingBlurOpacity: 0,
      legTuck: 0,
    };
  }

  // Grounded wing display animations (Monarch butterfly opening/closing wings, beetle opening elytra)
  if (animation === 'abrir_cerrar_alas') {
    const wave = 0.5 - 0.5 * Math.cos(timeSec * 1.9);
    const openAngle = -0.15 + wave * 1.38;
    return {
      state: 'reposo',
      isAirborne: false,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      yawRad: Math.sin(timeSec * 0.7) * 0.08,
      pitchRad: -0.04 * wave,
      rollRad: 0,
      foreWingFlapRad: openAngle,
      hindWingFlapRad: openAngle * 0.92,
      wingPitchRad: 0.1 * wave,
      elytraOpen: profile.usesElytra ? wave * 0.85 : 0,
      wingBlurOpacity: 0,
      legTuck: 0,
    };
  }

  if (animation === 'abrir_elitros') {
    const cycle = (timeSec % 3.6) / 3.6;
    const open =
      cycle < 0.25
        ? smoothstep01(cycle / 0.25)
        : cycle < 0.78
          ? 1
          : 1 - smoothstep01((cycle - 0.78) / 0.22);
    const wingBuzz = open > 0.65 ? Math.sin(timeSec * profile.visualFlapHz * Math.PI * 2) * 0.32 * open : 0;
    return {
      state: open > 0.6 ? 'despegue' : 'reposo',
      isAirborne: false,
      offsetX: 0,
      offsetY: open > 0.8 ? 0.012 * Math.sin(timeSec * 18) : 0,
      offsetZ: 0,
      yawRad: 0,
      pitchRad: -0.12 * open,
      rollRad: 0,
      foreWingFlapRad: wingBuzz,
      hindWingFlapRad: wingBuzz,
      wingPitchRad: 0.18 * open,
      elytraOpen: open,
      wingBlurOpacity: open > 0.7 ? profile.blurStrength * 0.55 * open : 0,
      legTuck: 0,
    };
  }

  const omega = profile.visualFlapHz * Math.PI * 2;
  const foreOsc = Math.sin(timeSec * omega);
  const hindOsc = Math.sin(timeSec * omega + profile.hindPhaseOffsetRad);

  // Flower pollination approach & perch (Demo 2: Bee flying to flower!)
  if (animation === 'posarse_flor') {
    const period = 5.4;
    const u = (timeSec % period) / period;
    // 0..0.42: agile curved approach to flower crown; 0.42..0.72: perched sipping nectar; 0.72..1.0: takeoff hover arc
    let state: InsectFlightStateId = 'aproximacion';
    let offsetX = 0;
    let offsetY = 0;
    let offsetZ = 0;
    let yawRad = 0;
    let pitchRad = 0;
    let rollRad = 0;
    let airFactor = 1;

    if (u < 0.42) {
      const t = smoothstep01(u / 0.42);
      state = t > 0.72 ? 'aterrizaje' : 'aproximacion';
      const arcAngle = (1 - t) * Math.PI * 0.85;
      offsetX = Math.sin(arcAngle) * 0.26 * (1 - t);
      offsetZ = -0.32 * (1 - t) + Math.sin(t * Math.PI) * 0.06;
      offsetY = 0.26 * (1 - t) + Math.sin(t * Math.PI) * 0.07;
      yawRad = Math.atan2(-offsetX, -offsetZ + 0.001) * (1 - t);
      pitchRad = -0.16 * (1 - t);
      rollRad = -Math.sin(arcAngle) * 0.22 * (1 - t);
      airFactor = 1 - smoothstep01((t - 0.82) / 0.18);
    } else if (u < 0.72) {
      state = 'reposo';
      airFactor = 0;
      const sip = Math.sin((u - 0.42) * 28);
      offsetY = 0;
      pitchRad = 0.14 + sip * 0.05;
      yawRad = Math.sin((u - 0.42) * 14) * 0.14;
    } else {
      const t = smoothstep01((u - 0.72) / 0.28);
      state = t < 0.45 ? 'despegue' : 'ascenso';
      airFactor = smoothstep01(t / 0.25);
      offsetX = -Math.sin(t * Math.PI) * 0.2;
      offsetZ = -0.32 * t;
      offsetY = 0.26 * t;
      yawRad = -0.5 * Math.sin(t * Math.PI);
      pitchRad = -0.22 * airFactor;
      rollRad = 0.2 * Math.sin(t * Math.PI);
    }

    const wingAmp = profile.flapAmpRad * airFactor;
    return {
      state,
      isAirborne: airFactor > 0.08,
      offsetX,
      offsetY,
      offsetZ,
      yawRad,
      pitchRad,
      rollRad,
      foreWingFlapRad:
        airFactor > 0.05
          ? profile.baseFlapCenterRad + foreOsc * wingAmp
          : profile.id === 'mariposa'
            ? 0.45 + Math.sin(timeSec * 2.4) * 0.35
            : 0.14,
      hindWingFlapRad:
        airFactor > 0.05
          ? profile.baseFlapCenterRad + hindOsc * wingAmp
          : profile.id === 'mariposa'
            ? 0.42 + Math.sin(timeSec * 2.4) * 0.32
            : 0.12,
      wingPitchRad: Math.cos(timeSec * omega) * 0.25 * airFactor,
      elytraOpen: profile.usesElytra ? airFactor : 0,
      wingBlurOpacity: profile.blurStrength * airFactor,
      legTuck: airFactor * 0.75,
    };
  }

  // Hovering flight (Demo 9: Dragonfly crisp hover + micro-lateral dart!)
  if (animation === 'vuelo_estacionario') {
    const isDragonfly = profile.id === 'libelula';
    const dartCycle = (timeSec % 4.0) / 4.0;
    const lateralShift = isDragonfly
      ? dartCycle < 0.35
        ? 0
        : dartCycle < 0.55
          ? smoothstep01((dartCycle - 0.35) / 0.2) * 0.18
          : dartCycle < 0.8
            ? 0.18
            : (1 - smoothstep01((dartCycle - 0.8) / 0.2)) * 0.18
      : Math.sin(timeSec * 1.9) * 0.06;

    const bob = isDragonfly
      ? Math.sin(timeSec * 3.2) * 0.014
      : Math.sin(timeSec * 4.1) * 0.03 * (1.2 - profile.hoverStability * 0.7);
    const dartVel = isDragonfly && ((dartCycle > 0.35 && dartCycle < 0.55) || dartCycle > 0.8) ? 1 : 0;

    return {
      state: dartVel > 0 ? 'giro_rapido' : 'estacionario',
      isAirborne: true,
      offsetX: lateralShift - (isDragonfly ? 0.09 : 0),
      offsetY: 0.26 + bob,
      offsetZ: Math.cos(timeSec * 1.4) * (isDragonfly ? 0.025 : 0.045),
      yawRad: isDragonfly ? Math.sin(timeSec * 0.8) * 0.18 : Math.sin(timeSec * 1.3) * 0.24,
      pitchRad: isDragonfly ? -0.04 : -0.14,
      rollRad: isDragonfly
        ? (dartCycle > 0.35 && dartCycle < 0.55 ? -0.22 : dartCycle > 0.8 ? 0.22 : Math.sin(timeSec * 2.1) * 0.04)
        : Math.sin(timeSec * 1.9) * 0.12,
      foreWingFlapRad: profile.baseFlapCenterRad + foreOsc * profile.flapAmpRad,
      hindWingFlapRad: profile.baseFlapCenterRad + hindOsc * profile.flapAmpRad,
      wingPitchRad: Math.cos(timeSec * omega) * 0.24,
      elytraOpen: profile.usesElytra ? 1 : 0,
      wingBlurOpacity: profile.blurStrength,
      legTuck: 0.85,
    };
  }

  // Takeoff & Landing cycle
  if (animation === 'despegar' || animation === 'aterrizar_vuelo') {
    const cycle = (timeSec % 3.2) / 3.2;
    const raw = animation === 'despegar' ? cycle : 1 - cycle;
    const elytraOpen = profile.usesElytra ? smoothstep01(raw / 0.28) : 0;
    const airFactor = smoothstep01((raw - (profile.usesElytra ? 0.22 : 0.08)) / 0.72);
    return {
      state: animation === 'despegar' ? (airFactor < 0.35 ? 'despegue' : 'ascenso') : (airFactor > 0.25 ? 'descenso' : 'aterrizaje'),
      isAirborne: airFactor > 0.06,
      offsetX: Math.sin(airFactor * Math.PI) * 0.08,
      offsetY: airFactor * 0.3,
      offsetZ: airFactor * 0.18,
      yawRad: Math.sin(airFactor * Math.PI) * 0.25,
      pitchRad: (animation === 'despegar' ? -0.28 : 0.16) * airFactor,
      rollRad: Math.sin(airFactor * Math.PI) * 0.14,
      foreWingFlapRad: profile.baseFlapCenterRad + foreOsc * profile.flapAmpRad * Math.max(0.15, airFactor),
      hindWingFlapRad: profile.baseFlapCenterRad + hindOsc * profile.flapAmpRad * Math.max(0.15, airFactor),
      wingPitchRad: Math.cos(timeSec * omega) * 0.24 * airFactor,
      elytraOpen,
      wingBlurOpacity: profile.blurStrength * airFactor,
      legTuck: airFactor * 0.85,
    };
  }

  // Free active flight ('volar') with differentiated figure-8 / darting / undulating paths
  const speed =
    profile.id === 'mosca' || profile.id === 'avispa'
      ? 1.55
      : profile.id === 'mariposa'
        ? 0.92
        : 1.18;
  const p = timeSec * speed;
  const radiusX = profile.id === 'mariposa' ? 0.28 : 0.26;
  const radiusZ = profile.id === 'mariposa' ? 0.22 : 0.2;

  // Figure-8 Lissajous loop produces realistic sharp turns & banked sweeps
  const offsetX = Math.sin(p) * radiusX;
  const offsetZ = Math.sin(p * 2) * radiusZ * 0.55;
  const vx = Math.cos(p) * radiusX * speed;
  const vz = Math.cos(p * 2) * radiusZ * 1.1 * speed;
  const yawRad = Math.atan2(vx, vz);

  // Butterflies bob noticeably with each downstroke; flies/dragonflies fly flatter with quick banks
  const flutterBob =
    profile.id === 'mariposa'
      ? -foreOsc * 0.048 + Math.sin(p * 1.7) * 0.035
      : Math.sin(p * 2.3) * 0.028;

  const turnBank = -Math.sin(p) * 0.38 * profile.lateralAgility;

  return {
    state: Math.abs(turnBank) > 0.24 ? 'giro_rapido' : 'aleteo',
    isAirborne: true,
    offsetX,
    offsetY: 0.26 + flutterBob,
    offsetZ,
    yawRad,
    pitchRad: profile.id === 'escarabajo' ? -0.32 : -0.14 + Math.cos(p * 2) * 0.08,
    rollRad: turnBank,
    foreWingFlapRad: profile.baseFlapCenterRad + foreOsc * profile.flapAmpRad,
    hindWingFlapRad: profile.baseFlapCenterRad + hindOsc * profile.flapAmpRad,
    wingPitchRad: Math.cos(timeSec * omega) * 0.28,
    elytraOpen: profile.usesElytra ? 1 : 0,
    wingBlurOpacity: profile.blurStrength,
    legTuck: 0.88,
  };
}
