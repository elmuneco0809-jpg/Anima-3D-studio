/**
 * Solar Lighting, Day/Night Controller & Seasons Adapter (Shared Physics Core)
 *
 * Bridges Planet Studio planetary illumination with terrestrial scenes (Casa, Narrativa Urbana,
 * Visor Pedro) via normalized solar direction, color temperature, and sky/phase classification.
 *
 * Scientific accuracy note:
 * - Seasons are driven by planetary axial obliquity (Earth ~23.44°), NOT Earth-Sun distance.
 */

import type { Vec3Tuple } from './gravityEngine';

export type DayNightPhaseId =
  | 'amanecer'
  | 'manana'
  | 'mediodia'
  | 'tarde'
  | 'atardecer'
  | 'crepusculo'
  | 'noche';

export interface LocalSolarState {
  phaseId: DayNightPhaseId;
  phaseLabel: string;
  /** Solar elevation angle above local horizon in degrees (-90..+90) */
  solarElevationDeg: number;
  /** Solar azimuth angle in degrees (0 = North, 90 = East, 180 = South, 270 = West) */
  solarAzimuthDeg: number;
  /** Solar declination due to axial tilt & orbital day of year in degrees */
  solarDeclinationDeg: number;
  /** Normalized 3D sun direction vector in Y-up scene coordinates */
  sunDirection: Vec3Tuple;
  /** Suggested directional light intensity multiplier (0..1.5) */
  sunIntensity: number;
  /** Suggested sunlight hex tint for terrestrial / planetary lighting */
  sunColorHex: string;
  /** Suggested season label in the active hemisphere */
  seasonLabel: string;
  /** Scientific note clarifying axial tilt cause of seasons */
  seasonExplanation: string;
}

export const DAY_NIGHT_PRESET_HOURS: Readonly<Record<DayNightPhaseId, number>> = {
  amanecer: 6.25,
  manana: 9.5,
  mediodia: 12.0,
  tarde: 15.75,
  atardecer: 18.1,
  crepusculo: 19.2,
  noche: 23.0,
};

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Evaluates solar declination from axial obliquity and orbital day of year (0..365).
 * Day 80 ≈ March equinox, Day 172 ≈ June solstice, Day 266 ≈ Sept equinox, Day 355 ≈ Dec solstice.
 */
export function computeSolarDeclinationDeg(
  axialTiltDeg: number,
  orbitalDayOfYear: number
): number {
  const clampedDay = ((orbitalDayOfYear % 365.25) + 365.25) % 365.25;
  const orbitalAngleRad = ((clampedDay - 80) / 365.25) * 2 * Math.PI;
  return axialTiltDeg * Math.sin(orbitalAngleRad);
}

/**
 * Computes local solar elevation, azimuth, normalized direction, phase label, and season
 * for any latitude, longitude, local solar hour (0..24), axial tilt, and day of year.
 * Reusable directly by Planet Studio AND future terrestrial/urban lighting adapters.
 */
export function computeLocalSolarState(params: {
  latitudeDeg: number;
  longitudeDeg: number;
  localSolarHour: number;
  axialTiltDeg: number;
  orbitalDayOfYear: number;
}): LocalSolarState {
  const latDeg = Math.max(-89.9, Math.min(89.9, params.latitudeDeg));
  const hour = ((params.localSolarHour % 24) + 24) % 24;
  const declDeg = computeSolarDeclinationDeg(params.axialTiltDeg, params.orbitalDayOfYear);

  const latRad = latDeg * DEG2RAD;
  const declRad = declDeg * DEG2RAD;
  // Hour angle H = 15° * (hour - 12); negative in morning (East), positive in afternoon (West)
  const hourAngleRad = (hour - 12) * 15 * DEG2RAD;

  const sinElev =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
  const elevRad = Math.asin(Math.max(-1, Math.min(1, sinElev)));
  const solarElevationDeg = elevRad * RAD2DEG;

  const cosElev = Math.max(1e-5, Math.cos(elevRad));
  const sinAz = (-Math.cos(declRad) * Math.sin(hourAngleRad)) / cosElev;
  const cosAz =
    (Math.sin(declRad) - Math.sin(latRad) * sinElev) / Math.max(1e-5, Math.cos(latRad) * cosElev);
  let solarAzimuthDeg = Math.atan2(sinAz, cosAz) * RAD2DEG;
  if (solarAzimuthDeg < 0) solarAzimuthDeg += 360;

  // Convert (elevation, azimuth) into Y-up 3D direction vector (+X East, +Y Up, -Z North)
  const azRad = solarAzimuthDeg * DEG2RAD;
  const sunDirection: Vec3Tuple = {
    x: Math.cos(elevRad) * Math.sin(azRad),
    y: Math.sin(elevRad),
    z: -Math.cos(elevRad) * Math.cos(azRad),
  };

  let phaseId: DayNightPhaseId;
  let phaseLabel: string;
  let sunColorHex: string;
  let sunIntensity: number;

  if (solarElevationDeg < -12) {
    phaseId = 'noche';
    phaseLabel = 'Noche';
    sunColorHex = '#4b6b99';
    sunIntensity = 0.08;
  } else if (solarElevationDeg < -1.5) {
    phaseId = 'crepusculo';
    phaseLabel = 'Crepúsculo';
    sunColorHex = '#7c8db5';
    sunIntensity = 0.25;
  } else if (solarElevationDeg < 10) {
    if (hour < 12) {
      phaseId = 'amanecer';
      phaseLabel = 'Amanecer';
      sunColorHex = '#ffb476';
    } else {
      phaseId = 'atardecer';
      phaseLabel = 'Atardecer';
      sunColorHex = '#ff8b54';
    }
    sunIntensity = 0.72;
  } else if (solarElevationDeg < 35) {
    if (hour < 12) {
      phaseId = 'manana';
      phaseLabel = 'Mañana';
      sunColorHex = '#ffe7c2';
    } else {
      phaseId = 'tarde';
      phaseLabel = 'Tarde';
      sunColorHex = '#ffd8a4';
    }
    sunIntensity = 1.15;
  } else {
    phaseId = 'mediodia';
    phaseLabel = 'Mediodía';
    sunColorHex = '#fff8ec';
    sunIntensity = 1.45;
  }

  const northHemisphere = latDeg >= 0;
  let seasonLabel = 'Equinoccio';
  if (Math.abs(params.axialTiltDeg) < 1.5) {
    seasonLabel = 'Sin estaciones marcadas (inclinación ≈ 0°)';
  } else if (declDeg > params.axialTiltDeg * 0.45) {
    seasonLabel = northHemisphere ? 'Verano (Hemisferio Norte)' : 'Invierno (Hemisferio Sur)';
  } else if (declDeg < -params.axialTiltDeg * 0.45) {
    seasonLabel = northHemisphere ? 'Invierno (Hemisferio Norte)' : 'Verano (Hemisferio Sur)';
  } else {
    const dayMod = ((params.orbitalDayOfYear % 365.25) + 365.25) % 365.25;
    if (dayMod < 172) {
      seasonLabel = northHemisphere ? 'Primavera (H. Norte)' : 'Otoño (H. Sur)';
    } else {
      seasonLabel = northHemisphere ? 'Otoño (H. Norte)' : 'Primavera (H. Sur)';
    }
  }

  return {
    phaseId,
    phaseLabel,
    solarElevationDeg,
    solarAzimuthDeg,
    solarDeclinationDeg: declDeg,
    sunDirection,
    sunIntensity,
    sunColorHex,
    seasonLabel,
    seasonExplanation: `Las estaciones dependen de la inclinación axial (${params.axialTiltDeg.toFixed(2)}°), que cambia el ángulo de incidencia solar y la duración del día, no de la distancia Tierra-Sol.`,
  };
}

/**
 * Computes global 3D solar light direction in Planet Studio space from azimuth/declination.
 */
export function computePlanetarySunDirection(
  sunAzimuthDeg: number,
  sunDeclinationDeg: number
): Vec3Tuple {
  const az = sunAzimuthDeg * DEG2RAD;
  const dec = sunDeclinationDeg * DEG2RAD;
  const cosD = Math.cos(dec);
  return {
    x: cosD * Math.cos(az),
    y: Math.sin(dec),
    z: cosD * Math.sin(az),
  };
}
