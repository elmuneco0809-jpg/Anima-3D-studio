/**
 * Shared Astronomical & Physical Constants — Physics & World Simulation Core
 *
 * Scientific reference sources:
 * - CODATA 2018/2022 Recommended Values of the Fundamental Physical Constants (NIST)
 * - IAU 2012 Resolution B2 (Astronomical Unit exact definition)
 * - NASA Planetary Fact Sheets (NSSDC / Goddard Space Flight Center)
 * - NASA JPL Solar System Dynamics (SSD / HORIZONS)
 *
 * All base calculations use SI units (m, kg, s, rad, K) unless explicitly labeled.
 */

export const GRAVITATIONAL_CONSTANT_G = 6.67430e-11; // m^3 kg^-1 s^-2 (CODATA 2018)
export const AU_METERS = 149_597_870_700; // m (IAU 2012 exact definition)
export const SPEED_OF_LIGHT_MS = 299_792_458; // m/s (exact)

export const SOLAR_MASS_KG = 1.98847e30; // kg (IAU / NASA)
export const SOLAR_RADIUS_M = 696_340_000; // m (mean photospheric radius)

export const EARTH_MASS_KG = 5.9722e24; // kg (NASA Fact Sheet)
export const EARTH_MEAN_RADIUS_M = 6_371_000; // m (volumetric mean radius, NASA)
export const EARTH_EQUATORIAL_RADIUS_M = 6_378_137; // m (WGS84 / NASA)
export const EARTH_STANDARD_GRAVITY_MS2 = 9.80665; // m/s^2 (standard gravity)
export const EARTH_SIDEREAL_DAY_SECONDS = 86_164.0905; // s (23h 56m 4.0905s)
export const EARTH_SOLAR_DAY_SECONDS = 86_400; // s (24h)
export const EARTH_AXIAL_TILT_DEG = 23.4393; // deg (J2000 obliquity)
export const EARTH_ORBITAL_PERIOD_SECONDS = 31_558_149.8; // s (sidereal year ~365.25636 d)

export const MOON_MASS_KG = 7.342e22; // kg (NASA)
export const MOON_MEAN_RADIUS_M = 1_737_400; // m (NASA)
export const EARTH_MOON_SEMI_MAJOR_AXIS_M = 384_400_000; // m (NASA)

export const SECONDS_PER_HOUR = 3_600;
export const SECONDS_PER_DAY = 86_400;
export const SECONDS_PER_JULIAN_YEAR = 365.25 * 86_400;

export interface ScientificSourceMetadata {
  readonly id: string;
  readonly organization: string;
  readonly title: string;
  readonly notes: string;
}

export const SCIENTIFIC_REFERENCE_SOURCES: readonly ScientificSourceMetadata[] = [
  {
    id: 'nasa_nssdc',
    organization: 'NASA NSSDC',
    title: 'Planetary Fact Sheets (Goddard Space Flight Center)',
    notes: 'Masas, radios volumétricos medios, densidades, períodos de rotación, inclinaciones axiales y parámetros orbitales.',
  },
  {
    id: 'jpl_ssd',
    organization: 'NASA JPL',
    title: 'Solar System Dynamics / HORIZONS & Planetary Satellite Physical Parameters',
    notes: 'Parámetros físicos y orbitales de satélites naturales (Luna, Ío, Europa, Ganímedes, Calisto, Titán, Encélado, Tritón, Fobos, Deimos) y planetas enanos (Plutón, Ceres).',
  },
  {
    id: 'codata_iau',
    organization: 'CODATA / IAU',
    title: 'CODATA 2018 & IAU 2012 Resolution B2',
    notes: 'Constante gravitacional G = 6.67430×10⁻¹¹ m³·kg⁻¹·s⁻² y Unidad Astronómica exacta 1 UA = 149,597,870.7 km.',
  },
];
