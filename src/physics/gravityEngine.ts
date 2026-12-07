/**
 * Gravity Engine — Foundations (Shared Physics Core)
 *
 * Reusable gravitational calculation module designed for Planet Studio (Exp. 01)
 * and future Physics & World Simulation expansions (Water, Atmospheric, Physics Sandbox,
 * Destruction, Human Physical Reactions, Geological, Space Studio).
 *
 * Documented physical assumptions & simplifications:
 * - Idealized spherically symmetric body (Gauss's law / point-mass equivalence outside R).
 * - Ignores J2 oblateness harmonics, centrifugal reduction at the equator, and N-body perturbations.
 * - Valid for educational visualization, scientific reference telemetry, and deterministic local fields.
 */

import { GRAVITATIONAL_CONSTANT_G, SECONDS_PER_HOUR } from './astronomicalConstants';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface GravityFieldSample {
  /** Radial distance from center of body in meters */
  distanceMeters: number;
  /** Altitude above spherical surface in meters (can be negative inside body) */
  altitudeMeters: number;
  /** Acceleration magnitude in m/s^2 */
  magnitudeMs2: number;
  /** Acceleration vector pointing toward body center in m/s^2 */
  vectorMs2: Vec3Tuple;
  /** Normalized unit direction pointing toward body center */
  direction: Vec3Tuple;
  /** True if sampled inside the spherical radius (uses uniform-density linear interior approximation) */
  isInterior: boolean;
}

export interface PlanetaryDerivedPhysics {
  surfaceGravityMs2: number;
  surfaceGravityEarthG: number;
  meanDensityKgM3: number;
  escapeVelocityMs: number;
  lowOrbitVelocityMs: number;
  volumeM3: number;
  equatorialTangentialSpeedMs: number;
  equatorialTangentialSpeedKmh: number;
  angularVelocityRadS: number;
}

export const GRAVITY_MODEL_SIMPLIFICATIONS: readonly string[] = [
  'Cuerpo esférico ideal con distribución radial simétrica (sin armónicos J2 ni achatamiento polar).',
  'Gravedad superficial calculada mediante g = G·M / R² sin restar la pequeña aceleración centrífuga ecuatorial (~0.034 m/s² en la Tierra).',
  'Dentro del radio planetario (r < R), el campo usa aproximación de densidad uniforme lineal (a(r) = g·r/R) para visualización educativa.',
  'No incluye perturbaciones gravitacionales de N cuerpos ni mareas dinámicas acopladas.',
];

/**
 * Volume of a sphere in m^3.
 */
export function computeSphereVolumeM3(radiusMeters: number): number {
  const r = Math.max(1, radiusMeters);
  return (4 / 3) * Math.PI * r * r * r;
}

/**
 * Mean bulk density in kg/m^3: rho = M / ((4/3) * pi * R^3).
 */
export function computeMeanDensityKgM3(massKg: number, radiusMeters: number): number {
  const vol = computeSphereVolumeM3(radiusMeters);
  return Math.max(0, massKg) / vol;
}

/**
 * Mass in kg from mean density (kg/m^3) and radius (m).
 */
export function computeMassFromDensityAndRadiusKg(
  meanDensityKgM3: number,
  radiusMeters: number
): number {
  return Math.max(0, meanDensityKgM3) * computeSphereVolumeM3(radiusMeters);
}

/**
 * Surface gravitational acceleration in m/s^2: g = G * M / R^2.
 */
export function computeSurfaceGravityMs2(massKg: number, radiusMeters: number): number {
  const r = Math.max(1, radiusMeters);
  return (GRAVITATIONAL_CONSTANT_G * Math.max(0, massKg)) / (r * r);
}

/**
 * Inverse solver: mass in kg required to produce surface gravity g at radius R.
 */
export function computeMassFromGravityAndRadiusKg(
  surfaceGravityMs2: number,
  radiusMeters: number
): number {
  const r = Math.max(1, radiusMeters);
  return (Math.max(0, surfaceGravityMs2) * r * r) / GRAVITATIONAL_CONSTANT_G;
}

/**
 * Gravitational acceleration magnitude at distance r from body center (m/s^2).
 * Outside surface (r >= R): a = G * M / r^2.
 * Inside surface (0 <= r < R): uniform-density linear interior approximation a = g * (r / R).
 */
export function computeGravitationalAccelerationAtDistance(
  massKg: number,
  distanceMeters: number,
  bodyRadiusMeters = 0
): number {
  const safeDist = Math.max(0, distanceMeters);
  if (bodyRadiusMeters > 0 && safeDist < bodyRadiusMeters) {
    const surfaceG = computeSurfaceGravityMs2(massKg, bodyRadiusMeters);
    return surfaceG * (safeDist / bodyRadiusMeters);
  }
  const r = Math.max(1, safeDist);
  return (GRAVITATIONAL_CONSTANT_G * Math.max(0, massKg)) / (r * r);
}

/**
 * Circular orbital velocity at orbital radius r from central mass center (m/s):
 * v_c = sqrt(G * M / r).
 */
export function computeCircularOrbitalVelocityMs(
  centralMassKg: number,
  orbitalRadiusMeters: number
): number {
  const r = Math.max(1, orbitalRadiusMeters);
  return Math.sqrt((GRAVITATIONAL_CONSTANT_G * Math.max(0, centralMassKg)) / r);
}

/**
 * Escape velocity at distance r from mass center (m/s):
 * v_e = sqrt(2 * G * M / r).
 */
export function computeEscapeVelocityMs(massKg: number, radiusMeters: number): number {
  const r = Math.max(1, radiusMeters);
  return Math.sqrt((2 * GRAVITATIONAL_CONSTANT_G * Math.max(0, massKg)) / r);
}

/**
 * Evaluates the 3D gravitational acceleration vector at an arbitrary 3D position (in meters)
 * relative to a spherical body located at bodyCenterMeters.
 */
export function sampleGravityVector3D(
  positionMeters: Vec3Tuple,
  bodyCenterMeters: Vec3Tuple,
  massKg: number,
  bodyRadiusMeters: number
): GravityFieldSample {
  const dx = bodyCenterMeters.x - positionMeters.x;
  const dy = bodyCenterMeters.y - positionMeters.y;
  const dz = bodyCenterMeters.z - positionMeters.z;
  const distanceMeters = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (distanceMeters < 1e-6) {
    return {
      distanceMeters: 0,
      altitudeMeters: -bodyRadiusMeters,
      magnitudeMs2: 0,
      vectorMs2: { x: 0, y: 0, z: 0 },
      direction: { x: 0, y: 0, z: 0 },
      isInterior: true,
    };
  }

  const nx = dx / distanceMeters;
  const ny = dy / distanceMeters;
  const nz = dz / distanceMeters;
  const isInterior = distanceMeters < bodyRadiusMeters;
  const magnitudeMs2 = computeGravitationalAccelerationAtDistance(
    massKg,
    distanceMeters,
    bodyRadiusMeters
  );

  return {
    distanceMeters,
    altitudeMeters: distanceMeters - bodyRadiusMeters,
    magnitudeMs2,
    vectorMs2: {
      x: nx * magnitudeMs2,
      y: ny * magnitudeMs2,
      z: nz * magnitudeMs2,
    },
    direction: { x: nx, y: ny, z: nz },
    isInterior,
  };
}

/**
 * Computes tangential rotational speed at a given latitude (degrees, -90..+90):
 * v(phi) = |omega| * R * cos(phi).
 * Note: uses equatorial/mean radius R; Earth sidereal period 23.9345 h gives ~465.1 m/s (~1674 km/h) at equator.
 */
export function computeTangentialVelocityAtLatitude(
  rotationPeriodHours: number,
  radiusMeters: number,
  latitudeDeg: number,
  isStopped = false
): { speedMs: number; speedKmh: number; angularVelocityRadS: number } {
  if (isStopped || !Number.isFinite(rotationPeriodHours) || Math.abs(rotationPeriodHours) < 1e-6) {
    return { speedMs: 0, speedKmh: 0, angularVelocityRadS: 0 };
  }
  const periodSec = Math.abs(rotationPeriodHours) * SECONDS_PER_HOUR;
  const angularVelocityRadS = (2 * Math.PI) / periodSec;
  const latRad = (Math.max(-90, Math.min(90, latitudeDeg)) * Math.PI) / 180;
  const speedMs = angularVelocityRadS * Math.max(0, radiusMeters) * Math.cos(latRad);
  return {
    speedMs,
    speedKmh: speedMs * 3.6,
    angularVelocityRadS,
  };
}

/**
 * Generates radial gravity falloff points from surface (1R) out to maxMultipleR * R.
 */
export function sampleGravityFalloffCurve(
  massKg: number,
  radiusMeters: number,
  maxMultipleR = 5,
  steps = 16
): Array<{ multipleR: number; altitudeKm: number; gravityMs2: number; percentOfSurface: number }> {
  const surfaceG = computeSurfaceGravityMs2(massKg, radiusMeters);
  const results: Array<{
    multipleR: number;
    altitudeKm: number;
    gravityMs2: number;
    percentOfSurface: number;
  }> = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const multipleR = 1 + t * Math.max(0.5, maxMultipleR - 1);
    const dist = multipleR * radiusMeters;
    const gravityMs2 = computeGravitationalAccelerationAtDistance(massKg, dist, radiusMeters);
    results.push({
      multipleR,
      altitudeKm: ((multipleR - 1) * radiusMeters) / 1000,
      gravityMs2,
      percentOfSurface: surfaceG > 0 ? (gravityMs2 / surfaceG) * 100 : 0,
    });
  }
  return results;
}

/**
 * Computes complete derived physical telemetry for a celestial body.
 */
export function computePlanetaryDerivedPhysics(
  massKg: number,
  radiusMeters: number,
  rotationPeriodHours: number,
  rotationStopped = false,
  equatorialRadiusMeters?: number
): PlanetaryDerivedPhysics {
  const surfaceGravityMs2 = computeSurfaceGravityMs2(massKg, radiusMeters);
  const meanDensityKgM3 = computeMeanDensityKgM3(massKg, radiusMeters);
  const escapeVelocityMs = computeEscapeVelocityMs(massKg, radiusMeters);
  // Reference low orbit at 1.05 * R (e.g. ~318 km above Earth)
  const lowOrbitVelocityMs = computeCircularOrbitalVelocityMs(massKg, radiusMeters * 1.05);
  const eq = computeTangentialVelocityAtLatitude(
    rotationPeriodHours,
    equatorialRadiusMeters ?? radiusMeters,
    0,
    rotationStopped
  );

  return {
    surfaceGravityMs2,
    surfaceGravityEarthG: surfaceGravityMs2 / 9.80665,
    meanDensityKgM3,
    escapeVelocityMs,
    lowOrbitVelocityMs,
    volumeM3: computeSphereVolumeM3(radiusMeters),
    equatorialTangentialSpeedMs: eq.speedMs,
    equatorialTangentialSpeedKmh: eq.speedKmh,
    angularVelocityRadS: eq.angularVelocityRadS,
  };
}
