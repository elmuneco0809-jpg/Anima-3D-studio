/**
 * Analytical Keplerian Orbital Mechanics Engine (Shared Physics Core)
 *
 * Honest scope:
 * - Analytical two-body Keplerian orbits (elliptical, 0 <= e < 0.99).
 * - NOT a numerical N-body gravitational integrator.
 * - Designed with clean interfaces so future Space Studio expansions can swap or extend
 *   orbit evaluation with perturbed/N-body integrators without breaking callers.
 */

import { GRAVITATIONAL_CONSTANT_G } from './astronomicalConstants';
import type { Vec3Tuple } from './gravityEngine';

export interface KeplerianOrbitParams {
  /** Semi-major axis in meters */
  semiMajorAxisMeters: number;
  /** Orbital eccentricity (0 = circular, < 0.95 supported stably) */
  eccentricity: number;
  /** Orbital inclination relative to reference ecliptic plane in degrees */
  inclinationDeg: number;
  /** Longitude of ascending node (Omega) in degrees */
  longitudeOfAscendingNodeDeg: number;
  /** Argument of periapsis (omega) in degrees */
  argumentOfPeriapsisDeg: number;
  /** Orbital period in seconds */
  orbitalPeriodSeconds: number;
  /** Initial mean anomaly at t = 0 in degrees */
  initialMeanAnomalyDeg: number;
  /** True for retrograde orbit (-1 angular sense) */
  retrograde?: boolean;
  /** Central body mass in kg (used for vis-viva orbital velocity readout) */
  centralMassKg: number;
}

export interface KeplerOrbitSample {
  /** 3D position in meters (Y-up Three.js convention: orbital plane is XZ when inclination = 0) */
  positionMeters: Vec3Tuple;
  /** Unitless normalized position divided by semiMajorAxis (useful for educational/cinematic scene scaling) */
  normalizedPosition: Vec3Tuple;
  /** Instantaneous distance from central focus in meters */
  distanceMeters: number;
  /** Instantaneous orbital speed via vis-viva equation in m/s */
  orbitalSpeedMs: number;
  /** True anomaly in radians */
  trueAnomalyRad: number;
  /** Mean anomaly in radians */
  meanAnomalyRad: number;
  /** Eccentric anomaly in radians */
  eccentricAnomalyRad: number;
  /** Periapsis distance a*(1-e) in meters */
  periapsisMeters: number;
  /** Apoapsis distance a*(1+e) in meters */
  apoapsisMeters: number;
  /** Instantaneous unit velocity tangent vector in Three.js Y-up coordinates */
  velocityDirection: Vec3Tuple;
}

export const ORBITAL_MODEL_DISCLOSURE =
  'Órbitas keplerianas analíticas de dos cuerpos (resolución de la ecuación de Kepler + ecuación vis-viva). No es un integrador gravitacional de N cuerpos.';

const DEG2RAD = Math.PI / 180;

/**
 * Solves Kepler's Equation M = E - e * sin(E) for eccentric anomaly E using Newton-Raphson.
 */
export function solveKeplerEquation(meanAnomalyRad: number, eccentricity: number): number {
  const e = Math.max(0, Math.min(0.95, eccentricity));
  // Normalize M to [-pi, pi] for fast, reliable convergence
  let M = ((meanAnomalyRad + Math.PI) % (2 * Math.PI));
  if (M < 0) M += 2 * Math.PI;
  M -= Math.PI;

  let E = e < 0.8 ? M : Math.sign(M || 1) * Math.PI;
  for (let iter = 0; iter < 12; iter++) {
    const f = E - e * Math.sin(E) - M;
    const fPrime = 1 - e * Math.cos(E);
    const delta = f / Math.max(1e-9, fPrime);
    E -= delta;
    if (Math.abs(delta) < 1e-10) break;
  }
  return E;
}

/**
 * Transforms 2D perifocal coordinates (xOrb, zOrb) into 3D Y-up scene coordinates
 * using (Omega = ascending node, i = inclination, omega = argument of periapsis).
 */
function perifocalToThreeYUp(
  xOrb: number,
  zOrb: number,
  inclinationRad: number,
  ascendingNodeRad: number,
  argPeriapsisRad: number
): Vec3Tuple {
  // Rotate in orbital plane by argument of periapsis
  const cosW = Math.cos(argPeriapsisRad);
  const sinW = Math.sin(argPeriapsisRad);
  const x1 = xOrb * cosW - zOrb * sinW;
  const z1 = xOrb * sinW + zOrb * cosW;

  // Tilt orbital plane around X axis by inclination i
  const cosI = Math.cos(inclinationRad);
  const sinI = Math.sin(inclinationRad);
  const x2 = x1;
  const y2 = z1 * sinI;
  const z2 = z1 * cosI;

  // Rotate around Y axis by longitude of ascending node
  const cosO = Math.cos(ascendingNodeRad);
  const sinO = Math.sin(ascendingNodeRad);
  return {
    x: x2 * cosO + z2 * sinO,
    y: y2,
    z: -x2 * sinO + z2 * cosO,
  };
}

/**
 * Computes orbital period from Kepler's Third Law: T = 2*pi * sqrt(a^3 / (G * M)).
 */
export function computeKeplerPeriodSeconds(
  semiMajorAxisMeters: number,
  centralMassKg: number
): number {
  const a = Math.max(1, semiMajorAxisMeters);
  const mu = GRAVITATIONAL_CONSTANT_G * Math.max(1, centralMassKg);
  return 2 * Math.PI * Math.sqrt((a * a * a) / mu);
}

/**
 * Evaluates an analytical Keplerian orbit at simulation time `timeSeconds`.
 * Deterministic: identical inputs always produce identical 3D coordinates.
 */
export function evaluateKeplerOrbit(
  params: KeplerianOrbitParams,
  timeSeconds: number
): KeplerOrbitSample {
  const a = Math.max(1, params.semiMajorAxisMeters);
  const e = Math.max(0, Math.min(0.95, params.eccentricity));
  const period = Math.max(1, params.orbitalPeriodSeconds);
  const dirSign = params.retrograde ? -1 : 1;

  const meanMotion = (2 * Math.PI) / period;
  const meanAnomalyRad =
    params.initialMeanAnomalyDeg * DEG2RAD + dirSign * meanMotion * timeSeconds;

  const E = solveKeplerEquation(meanAnomalyRad, e);
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const sqrtOneMinusE2 = Math.sqrt(Math.max(1e-6, 1 - e * e));

  const trueAnomalyRad = Math.atan2(sqrtOneMinusE2 * sinE, cosE - e);

  // Perifocal coordinates (focus at origin, periapsis on +X)
  const xOrb = a * (cosE - e);
  // Negative Z yields counter-clockwise prograde motion when viewed from +Y (north ecliptic pole)
  const zOrb = -a * sqrtOneMinusE2 * sinE;

  // Derivative with respect to E for instantaneous velocity direction
  const vxOrb = -dirSign * sinE;
  const vzOrb = -dirSign * sqrtOneMinusE2 * cosE;

  const incRad = params.inclinationDeg * DEG2RAD;
  const ascRad = params.longitudeOfAscendingNodeDeg * DEG2RAD;
  const argRad = params.argumentOfPeriapsisDeg * DEG2RAD;

  const positionMeters = perifocalToThreeYUp(xOrb, zOrb, incRad, ascRad, argRad);
  const rawVel = perifocalToThreeYUp(vxOrb, vzOrb, incRad, ascRad, argRad);
  const velLen = Math.hypot(rawVel.x, rawVel.y, rawVel.z) || 1;

  const distanceMeters = Math.max(1, a * (1 - e * cosE));
  const mu = GRAVITATIONAL_CONSTANT_G * Math.max(0, params.centralMassKg);
  const visVivaTerm = Math.max(0, 2 / distanceMeters - 1 / a);
  const orbitalSpeedMs = Math.sqrt(mu * visVivaTerm);

  return {
    positionMeters,
    normalizedPosition: {
      x: positionMeters.x / a,
      y: positionMeters.y / a,
      z: positionMeters.z / a,
    },
    distanceMeters,
    orbitalSpeedMs,
    trueAnomalyRad,
    meanAnomalyRad,
    eccentricAnomalyRad: E,
    periapsisMeters: a * (1 - e),
    apoapsisMeters: a * (1 + e),
    velocityDirection: {
      x: rawVel.x / velLen,
      y: rawVel.y / velLen,
      z: rawVel.z / velLen,
    },
  };
}

/**
 * Samples closed ellipse points + explicit periapsis & apoapsis coordinates for 3D orbital overlays.
 */
export function sampleKeplerOrbitCurve(
  params: KeplerianOrbitParams,
  segments = 96
): {
  pointsMeters: Vec3Tuple[];
  normalizedPoints: Vec3Tuple[];
  periapsisNormalized: Vec3Tuple;
  apoapsisNormalized: Vec3Tuple;
} {
  const a = Math.max(1, params.semiMajorAxisMeters);
  const e = Math.max(0, Math.min(0.95, params.eccentricity));
  const sqrtOneMinusE2 = Math.sqrt(Math.max(1e-6, 1 - e * e));
  const incRad = params.inclinationDeg * DEG2RAD;
  const ascRad = params.longitudeOfAscendingNodeDeg * DEG2RAD;
  const argRad = params.argumentOfPeriapsisDeg * DEG2RAD;

  const pointsMeters: Vec3Tuple[] = [];
  const normalizedPoints: Vec3Tuple[] = [];

  for (let i = 0; i <= segments; i++) {
    const E = (i / segments) * Math.PI * 2;
    const xOrb = a * (Math.cos(E) - e);
    const zOrb = -a * sqrtOneMinusE2 * Math.sin(E);
    const p = perifocalToThreeYUp(xOrb, zOrb, incRad, ascRad, argRad);
    pointsMeters.push(p);
    normalizedPoints.push({ x: p.x / a, y: p.y / a, z: p.z / a });
  }

  const periM = perifocalToThreeYUp(a * (1 - e), 0, incRad, ascRad, argRad);
  const apoM = perifocalToThreeYUp(-a * (1 + e), 0, incRad, ascRad, argRad);

  return {
    pointsMeters,
    normalizedPoints,
    periapsisNormalized: { x: periM.x / a, y: periM.y / a, z: periM.z / a },
    apoapsisNormalized: { x: apoM.x / a, y: apoM.y / a, z: apoM.z / a },
  };
}
