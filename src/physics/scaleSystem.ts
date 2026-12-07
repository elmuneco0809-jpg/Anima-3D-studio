/**
 * Astronomical Multiscale System & Floating-Origin Precision Bridge
 *
 * Clearly distinguishes between:
 * - 'cientifica'      : True proportional scale (distances & radii mathematically consistent; warns when objects appear tiny)
 * - 'educativa'       : Compressed logarithmic orbital distances + readable relative planet radii for clear teaching
 * - 'cinematografica' : Framing-first composition for dramatic orbital/eclipse/documentary shots
 *
 * Also implements floating-origin shifting (converting large SI meter coordinates into local
 * Three.js Float32 scene units centered on the active focus body) to prevent Z-fighting & jitter,
 * and bridges cleanly with Micro Mundo (millimeter scale) for future multiscale transitions.
 */

import { AU_METERS, EARTH_MEAN_RADIUS_M } from './astronomicalConstants';
import type { Vec3Tuple } from './gravityEngine';

export type AstronomicalScaleMode = 'cientifica' | 'educativa' | 'cinematografica';

export type AstronomicalDistanceUnit = 'm' | 'km' | 'au' | 'earth_radii';

export interface ScaleModeDescriptor {
  readonly id: AstronomicalScaleMode;
  readonly label: string;
  readonly shortLabel: string;
  readonly badge: string;
  readonly description: string;
  readonly isTrueScale: boolean;
}

export const ASTRONOMICAL_SCALE_MODES: Readonly<Record<AstronomicalScaleMode, ScaleModeDescriptor>> =
  {
    cientifica: {
      id: 'cientifica',
      label: 'Escala científica',
      shortLabel: 'Científica',
      badge: 'PROPORCIONAL',
      description:
        'Conserva proporciones reales de radios y distancias en vista comparativa y cálculos SI. En vistas del Sistema Solar completo, los planetas a escala exacta resultan diminutos frente a las distancias en UA.',
      isTrueScale: true,
    },
    educativa: {
      id: 'educativa',
      label: 'Escala educativa',
      shortLabel: 'Educativa',
      badge: 'COMPRIMIDA EDUCATIVA',
      description:
        'Comprime logarítmicamente las distancias orbitales y amplifica radios pequeños para estudiar órbitas, fases, eclipses y jerarquía de tamaños con claridad.',
      isTrueScale: false,
    },
    cinematografica: {
      id: 'cinematografica',
      label: 'Escala cinematográfica',
      shortLabel: 'Cinematográfica',
      badge: 'ENCUADRE CINE',
      description:
        'Optimiza tamaños aparentes, proximidad lunar y profundidad visual para tomas documentales y planos dramáticos.',
      isTrueScale: false,
    },
  };

/**
 * Formats a distance in meters into human-readable scientific notation or chosen unit.
 */
export function formatAstronomicalDistance(
  meters: number,
  preferredUnit?: AstronomicalDistanceUnit
): string {
  const absM = Math.abs(meters);
  const unit: AstronomicalDistanceUnit =
    preferredUnit ??
    (absM >= AU_METERS * 0.1
      ? 'au'
      : absM >= 10_000
        ? 'km'
        : 'm');

  switch (unit) {
    case 'au':
      return `${(meters / AU_METERS).toFixed(3)} UA`;
    case 'km':
      if (absM >= 1e9) {
        return `${(meters / 1e9).toFixed(2)} M km`;
      }
      return `${(meters / 1_000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} km`;
    case 'earth_radii':
      return `${(meters / EARTH_MEAN_RADIUS_M).toFixed(2)} R⊕`;
    case 'm':
    default:
      return `${meters.toLocaleString('es-ES', { maximumFractionDigits: 1 })} m`;
  }
}

/**
 * Formats mass in scientific notation (e.g. 5.972 × 10²⁴ kg).
 */
export function formatMassKg(massKg: number): string {
  if (!Number.isFinite(massKg) || massKg <= 0) return '0 kg';
  const exp = Math.floor(Math.log10(massKg));
  const mantissa = massKg / Math.pow(10, exp);
  return `${mantissa.toFixed(3)} × 10^${exp} kg`;
}

/**
 * Converts a celestial body's physical radius (meters) into Three.js scene units
 * according to the active scale mode and context.
 */
export function mapBodyRadiusToSceneUnits(
  radiusMeters: number,
  scaleMode: AstronomicalScaleMode,
  context: 'single' | 'solar_system' | 'comparison'
): number {
  const earthRatio = Math.max(0.001, radiusMeters / EARTH_MEAN_RADIUS_M);

  if (context === 'single') {
    // Primary focus planet always frames comfortably around ~2.2 units while preserving gentle size feel
    if (scaleMode === 'cientifica') {
      return Math.max(1.2, Math.min(3.4, 2.2 * Math.pow(earthRatio, 0.12)));
    }
    return 2.2;
  }

  if (context === 'comparison') {
    if (scaleMode === 'cientifica') {
      // Exact linear ratio relative to Earth = 1.0 unit (clamped only against zero)
      return Math.max(0.04, Math.min(28, earthRatio * 1.1));
    }
    // Educational / cinematic compressed power curve so Pluto & Jupiter remain simultaneously visible
    return Math.max(0.28, Math.min(4.6, Math.pow(earthRatio, 0.42) * 1.15));
  }

  // Solar system multi-body layout
  if (scaleMode === 'cientifica') {
    return Math.max(0.18, Math.min(4.2, Math.pow(earthRatio, 0.35) * 0.52));
  }
  if (scaleMode === 'educativa') {
    return Math.max(0.32, Math.min(3.6, Math.pow(earthRatio, 0.34) * 0.72));
  }
  // Cinematografica
  return Math.max(0.42, Math.min(3.9, Math.pow(earthRatio, 0.3) * 0.85));
}

/**
 * Converts an orbital semi-major axis (meters) around the Sun into readable Solar System scene radius.
 */
export function mapSolarOrbitToSceneRadius(
  semiMajorAxisMeters: number,
  scaleMode: AstronomicalScaleMode
): number {
  const au = Math.max(0.01, semiMajorAxisMeters / AU_METERS);
  if (scaleMode === 'cientifica') {
    // Stronger linear-dominant spread while keeping Neptune inside Float32 camera frustum
    return 6.5 + Math.pow(au, 0.72) * 8.2;
  }
  if (scaleMode === 'educativa') {
    return 6.2 + Math.log2(au * 2.8 + 1) * 7.8;
  }
  // Cinematografica: tighter dramatic staging
  return 5.6 + Math.log2(au * 2.4 + 1) * 6.4;
}

/**
 * Floating-origin shift: subtracts high-precision double focus origin before casting into Float32 scene units.
 * Prevents vertex jitter when zooming from planetary (10^7 m) down to human (1 m) or Micro Mundo (10^-3 m).
 */
export function toFloatingOriginLocalUnits(
  worldPosMeters: Vec3Tuple,
  focusOriginMeters: Vec3Tuple,
  metersPerSceneUnit: number
): Vec3Tuple {
  const scale = Math.max(1e-6, metersPerSceneUnit);
  return {
    x: (worldPosMeters.x - focusOriginMeters.x) / scale,
    y: (worldPosMeters.y - focusOriginMeters.y) / scale,
    z: (worldPosMeters.z - focusOriginMeters.z) / scale,
  };
}
