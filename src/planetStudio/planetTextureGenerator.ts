/**
 * Procedural Equirectangular PBR Texture Generator — Planet Studio v1.0
 *
 * 100% procedural (zero external image files, zero 404s, Node-safe when document is absent).
 * Samples seamless 3D spherical coordinates (x, y, z on unit sphere) to avoid longitudinal UV seams
 * and polar pinching.
 *
 * Includes recognizable geographic continent silhouettes for Earth Studio with independent layers
 * (continentes, oceanos, relieve, casquetesPolares, iluminacionNocturna).
 */

import * as THREE from 'three';
import { createSeededRng } from './solarSystemCatalog';
import type { CelestialBodyProfile, PlanetQualityProfileId } from './planetTypes';

export interface PlanetTextureBundle {
  albedoMap: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
  nightLightsMap: THREE.CanvasTexture | null;
  cloudMap: THREE.CanvasTexture | null;
  ringMap: THREE.CanvasTexture | null;
  dispose: () => void;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function lerpColor(a: RgbColor, b: RgbColor, t: number): RgbColor {
  const k = Math.max(0, Math.min(1, t));
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  };
}

// Fast deterministic 3D hash noise on unit sphere (zero UV seams)
function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647) + Math.imul(seed, 1597334677);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise3D(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);

  const c000 = hash3(ix, iy, iz, seed);
  const c100 = hash3(ix + 1, iy, iz, seed);
  const c010 = hash3(ix, iy + 1, iz, seed);
  const c110 = hash3(ix + 1, iy + 1, iz, seed);
  const c001 = hash3(ix, iy, iz + 1, seed);
  const c101 = hash3(ix + 1, iy, iz + 1, seed);
  const c011 = hash3(ix, iy + 1, iz + 1, seed);
  const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const x00 = c000 + (c100 - c000) * fx;
  const x10 = c010 + (c110 - c010) * fx;
  const x01 = c001 + (c101 - c001) * fx;
  const x11 = c011 + (c111 - c011) * fx;
  const y0 = x00 + (x10 - x00) * fy;
  const y1 = x01 + (x11 - x01) * fy;
  return y0 + (y1 - y0) * fz;
}

function fbm3D(x: number, y: number, z: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise3D(x * freq, y * freq, z * freq, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return sum / norm;
}

// Recognizable stylized geographic polygons for Earth (lon -180..180, lat -90..90)
type LonLatPoly = ReadonlyArray<readonly [number, number]>;

const EARTH_CONTINENT_POLYGONS: readonly LonLatPoly[] = [
  // North America + Central America
  [
    [-166, 66], [-148, 70], [-125, 70], [-95, 69], [-80, 62], [-64, 59], [-55, 50],
    [-67, 44], [-75, 36], [-81, 25], [-85, 30], [-96, 28], [-97, 20], [-88, 21],
    [-84, 10], [-78, 8], [-82, 9], [-92, 14], [-105, 19], [-112, 27], [-118, 33],
    [-124, 41], [-126, 50], [-138, 59], [-152, 60], [-164, 56],
  ],
  // Greenland
  [[-52, 60], [-42, 62], [-22, 72], [-25, 81], [-50, 82], [-64, 76], [-56, 68]],
  // South America
  [
    [-79, 9], [-71, 12], [-60, 8], [-50, 1], [-35, -6], [-38, -16], [-44, -23],
    [-53, -33], [-64, -41], [-68, -54], [-73, -53], [-73, -38], [-71, -18],
    [-81, -5], [-78, 2],
  ],
  // Europe + Scandinavia
  [
    [-9, 37], [0, 38], [5, 43], [13, 45], [16, 40], [23, 38], [28, 41], [32, 47],
    [42, 47], [48, 56], [42, 67], [28, 70], [18, 69], [10, 63], [5, 60], [10, 55],
    [2, 51], [-5, 48], [-9, 43],
  ],
  // UK & Ireland
  [[-8, 51], [-1, 51], [1, 53], [-2, 58], [-6, 57]],
  // Africa
  [
    [-17, 15], [-13, 28], [-6, 35], [10, 37], [12, 33], [25, 32], [33, 31], [42, 12],
    [51, 11], [41, -2], [40, -14], [35, -24], [28, -33], [18, -34], [14, -22],
    [12, -6], [9, 4], [-7, 5], [-16, 11],
  ],
  // Madagascar
  [[44, -25], [47, -25], [50, -14], [48, -13], [44, -19]],
  // Asia + Arabian Peninsula + India + SE Asia
  [
    [28, 41], [36, 36], [35, 29], [43, 13], [54, 17], [59, 23], [50, 30], [56, 26],
    [66, 25], [72, 22], [77, 8], [82, 16], [89, 22], [97, 17], [101, 4], [105, 10],
    [109, 17], [118, 24], [122, 31], [120, 38], [129, 36], [135, 44], [142, 54],
    [160, 60], [176, 66], [168, 70], [132, 72], [104, 76], [76, 72], [58, 69],
    [45, 66], [42, 50], [32, 47],
  ],
  // Japan
  [[130, 32], [136, 34], [141, 38], [145, 44], [140, 42], [135, 36]],
  // Indonesia / Borneo / New Guinea stylized islands
  [[96, 4], [106, -6], [116, -8], [118, -2], [109, 2]],
  [[132, -2], [148, -9], [147, -4], [136, -1]],
  // Australia
  [
    [114, -22], [123, -16], [131, -12], [137, -15], [142, -11], [147, -20],
    [153, -28], [149, -37], [138, -35], [129, -32], [115, -34], [113, -26],
  ],
  // New Zealand
  [[167, -46], [174, -41], [178, -37], [173, -35], [168, -42]],
];

// Major Earth urban lighting hubs (lon, lat, radiusDeg, intensity)
const EARTH_CITY_HUBS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-74, 40.7, 9, 1.0], // US Northeast
  [-87, 41.5, 8, 0.85], // US Midwest
  [-118, 34, 7, 0.85], // California
  [-99, 19.4, 5, 0.78], // Central Mexico
  [-46.6, -23.5, 6, 0.82], // Sao Paulo / Rio
  [-58.4, -34.6, 5, 0.72], // Buenos Aires
  [2.3, 48.8, 10, 1.0], // Western Europe
  [12.5, 42, 8, 0.9], // Italy / Central Europe
  [37.6, 55.7, 7, 0.78], // Moscow
  [31.2, 30.0, 5, 0.92], // Nile Delta
  [28.0, -26.2, 4, 0.6], // Johannesburg
  [55.3, 25.2, 5, 0.75], // Persian Gulf
  [77.2, 28.6, 10, 0.96], // Northern India
  [73.0, 19.0, 7, 0.84], // Western/Southern India
  [116.4, 39.9, 10, 0.95], // Beijing / North China
  [121.5, 31.2, 9, 1.0], // Shanghai / East China
  [113.3, 23.1, 7, 0.92], // Pearl River Delta
  [139.7, 35.7, 6, 1.0], // Tokyo / Japan
  [127.0, 37.5, 5, 0.88], // Korea
  [106.8, -6.2, 5, 0.74], // Java
  [151.2, -33.8, 4, 0.65], // Sydney / SE Australia
];

function pointInPolygon(lon: number, lat: number, poly: LonLatPoly): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isEarthLand(lon: number, lat: number): boolean {
  if (lat < -68) return true; // Antarctica
  for (let i = 0; i < EARTH_CONTINENT_POLYGONS.length; i++) {
    if (pointInPolygon(lon, lat, EARTH_CONTINENT_POLYGONS[i])) return true;
  }
  return false;
}

function getResolutionForQuality(quality: PlanetQualityProfileId): { width: number; height: number } {
  switch (quality) {
    case 'mobile':
      return { width: 384, height: 192 };
    case 'cinematic':
      return { width: 768, height: 384 };
    case 'balanced':
    default:
      return { width: 512, height: 256 };
  }
}

interface CraterSeed {
  x: number;
  y: number;
  z: number;
  radius: number;
  depth: number;
}

function buildCraterList(seed: number, count: number): CraterSeed[] {
  const rng = createSeededRng(seed + 911);
  const clamped = Math.min(85, Math.max(0, Math.round(count)));
  const craters: CraterSeed[] = [];
  for (let i = 0; i < clamped; i++) {
    const u = rng();
    const v = rng();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    craters.push({
      x: Math.sin(phi) * Math.cos(theta),
      y: Math.cos(phi),
      z: Math.sin(phi) * Math.sin(theta),
      radius: 0.045 + Math.pow(rng(), 2.2) * 0.22,
      depth: 0.4 + rng() * 0.6,
    });
  }
  return craters;
}

/**
 * Generates procedural equirectangular textures for a CelestialBodyProfile.
 * Safe in Node.js (returns null textures cleanly when DOM canvas is unavailable).
 */
export function generatePlanetTextures(
  profile: CelestialBodyProfile,
  quality: PlanetQualityProfileId = 'balanced'
): PlanetTextureBundle {
  const emptyBundle: PlanetTextureBundle = {
    albedoMap: null,
    bumpMap: null,
    roughnessMap: null,
    nightLightsMap: null,
    cloudMap: null,
    ringMap: null,
    dispose: () => {},
  };

  if (typeof document === 'undefined') {
    return emptyBundle;
  }

  const { width, height } = getResolutionForQuality(quality);
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d');

  if (!albedoCtx || !bumpCtx || !roughCtx) return emptyBundle;

  const albedoImg = albedoCtx.createImageData(width, height);
  const bumpImg = bumpCtx.createImageData(width, height);
  const roughImg = roughCtx.createImageData(width, height);

  const needsNightMap =
    (profile.isEarthModel && profile.earthLayers.iluminacionNocturna) ||
    profile.procedural.volcanicActivity > 0.35;

  let nightCanvas: HTMLCanvasElement | null = null;
  let nightCtx: CanvasRenderingContext2D | null = null;
  let nightImg: ImageData | null = null;
  if (needsNightMap) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = width;
    nightCanvas.height = height;
    nightCtx = nightCanvas.getContext('2d');
    if (nightCtx) {
      nightImg = nightCtx.createImageData(width, height);
    }
  }

  const cPrimary = hexToRgb(profile.primaryColorHex);
  const cSecondary = hexToRgb(profile.secondaryColorHex);
  const cTertiary = hexToRgb(profile.tertiaryColorHex);
  const cIce = hexToRgb(profile.polarIceColorHex);
  const cOcean = hexToRgb(profile.ocean.colorHex);
  const cOceanDeep = hexToRgb(profile.ocean.deepColorHex);
  const cNight = hexToRgb(profile.nightLightsColorHex);
  const cLava: RgbColor = { r: 255, g: 102, b: 28 };

  const craters = buildCraterList(profile.procedural.seed, profile.procedural.craterCount);
  const seed = profile.procedural.seed;
  const freq = profile.procedural.reliefFrequency;
  const isGasOrIceGiant =
    profile.templateId === 'gigante_gaseoso' ||
    profile.templateId === 'gigante_helado' ||
    profile.procedural.bandIntensity > 0.55;
  const isSun = profile.category === 'estrella';

  for (let py = 0; py < height; py++) {
    const v = py / (height - 1);
    const latDeg = 90 - v * 180;
    const latRad = (latDeg * Math.PI) / 180;
    const cosLat = Math.cos(latRad);
    const sinLat = Math.sin(latRad);
    const absLat = Math.abs(latDeg) / 90;

    for (let px = 0; px < width; px++) {
      const u = px / width;
      const lonDeg = u * 360 - 180;
      const lonRad = (lonDeg * Math.PI) / 180;

      // Unit sphere direction for seamless 3D noise
      const sx = cosLat * Math.cos(lonRad);
      const sy = sinLat;
      const sz = cosLat * Math.sin(lonRad);

      const idx = (py * width + px) * 4;
      let col: RgbColor = cPrimary;
      let elevation = 0.5;
      let roughness = profile.surfaceRoughness;
      let nightIntensity = 0;

      if (isSun) {
        const gran = fbm3D(sx * 6.5, sy * 6.5, sz * 6.5, seed, 4);
        const flare = fbm3D(sx * 2.4, sy * 2.4, sz * 2.4, seed + 77, 3);
        col = lerpColor(cSecondary, cPrimary, smoothstep(gran));
        if (flare > 0.62) {
          col = lerpColor(col, cTertiary, (flare - 0.62) * 2.4);
        }
        elevation = gran;
        roughness = 0.92;
      } else if (profile.isEarthModel) {
        // Earth Studio layered geographic synthesis with smooth multi-octave organic coastlines
        const warpA = (fbm3D(sx * 3.8, sy * 3.8, sz * 3.8, seed, 3) - 0.5) * 9.5;
        const warpB = (fbm3D(sx * 9.6, sy * 9.6, sz * 9.6, seed + 41, 2) - 0.5) * 3.6;
        const warpedLon = lonDeg + warpA + warpB;
        const warpedLat = Math.max(-89.9, Math.min(89.9, latDeg + (warpA + warpB) * 0.58));

        // 5-sample coastal coverage for anti-aliased coastlines + shallow continental shelf
        let landHits = 0;
        if (profile.earthLayers.continentes) {
          if (isEarthLand(warpedLon, warpedLat)) landHits += 2;
          if (isEarthLand(warpedLon + 1.4, warpedLat)) landHits += 1;
          if (isEarthLand(warpedLon - 1.4, warpedLat)) landHits += 1;
          if (isEarthLand(warpedLon, Math.min(89.9, warpedLat + 1.2))) landHits += 1;
          if (isEarthLand(warpedLon, Math.max(-89.9, warpedLat - 1.2))) landHits += 1;
        }
        const landCoverage = landHits / 6;
        const landMask = landCoverage >= 0.45;
        const detailNoise = fbm3D(sx * freq * 2.4, sy * freq * 2.4, sz * freq * 2.4, seed + 19, 4);
        const ridgeNoise = 1 - Math.abs(fbm3D(sx * 5.6, sy * 5.6, sz * 5.6, seed + 53, 3) * 2 - 1);

        const polarThreshold = 1 - Math.max(0.05, profile.procedural.iceCoverage * 0.72);
        const isPolarCap =
          profile.earthLayers.casquetesPolares &&
          (absLat + (detailNoise - 0.5) * 0.08 > polarThreshold || (latDeg < -66 && landMask));

        if (!profile.earthLayers.superficie) {
          col = { r: 30, g: 41, b: 59 };
          elevation = 0.5;
          roughness = 0.85;
        } else if (isPolarCap) {
          col = lerpColor(cIce, { r: 215, g: 232, b: 245 }, detailNoise * 0.35);
          elevation = 0.62 + detailNoise * 0.18;
          roughness = 0.68;
        } else if (landMask) {
          // Biomes by latitude & longitude (Sahara/Arabia/Outback deserts, lush tropics, mountains)
          const desertWarmth =
            (Math.abs(latDeg - 23 + (detailNoise - 0.5) * 6) < 10.5 && lonDeg > -16 && lonDeg < 62) ||
            (latDeg < -18 && latDeg > -33 && lonDeg > 114 && lonDeg < 144) ||
            (Math.abs(latDeg - 32 + (detailNoise - 0.5) * 4) < 8 && lonDeg > -118 && lonDeg < -100);
          const highland = Math.pow(ridgeNoise, 2.1) * profile.procedural.mountainHeight;

          if (desertWarmth) {
            col = lerpColor(cTertiary, cSecondary, detailNoise * 0.65);
          } else {
            col = lerpColor(cPrimary, cSecondary, Math.min(1, detailNoise * 0.72 + absLat * 0.38));
          }
          if (highland > 0.36 && profile.earthLayers.relieve) {
            col = lerpColor(col, { r: 158, g: 148, b: 138 }, (highland - 0.36) * 1.35);
            if (highland > 0.62) {
              col = lerpColor(col, cIce, (highland - 0.62) * 2.2);
            }
          }
          // Subtle sandy/coastal transition at shoreline
          if (landCoverage < 0.85 && profile.earthLayers.oceanos && profile.ocean.enabled) {
            const coastBlend = (0.85 - landCoverage) * 1.1;
            col = lerpColor(col, { r: 162, g: 158, b: 122 }, Math.min(0.45, coastBlend));
          }
          elevation = 0.54 + (profile.earthLayers.relieve ? highland * 0.44 + detailNoise * 0.14 : 0.05);
          roughness = 0.88;

          // Volcanic extreme Earth variant
          if (profile.procedural.volcanicActivity > 0.3 && ridgeNoise > 0.72) {
            const lavaMix = (ridgeNoise - 0.72) * 3.2 * profile.procedural.volcanicActivity;
            col = lerpColor(col, cLava, lavaMix);
            nightIntensity = Math.max(nightIntensity, lavaMix);
          }

          // Earth City Lights on real land
          if (profile.earthLayers.iluminacionNocturna && profile.procedural.volcanicActivity < 0.2) {
            let hubGlow = 0;
            for (let h = 0; h < EARTH_CITY_HUBS.length; h++) {
              const [hlon, hlat, hrad, hint] = EARTH_CITY_HUBS[h];
              const dLon = lonDeg - hlon;
              const dLat = latDeg - hlat;
              const dist = Math.sqrt(dLon * dLon + dLat * dLat);
              if (dist < hrad) {
                const fall = Math.pow(1 - dist / hrad, 1.7) * hint;
                if (fall > hubGlow) hubGlow = fall;
              }
            }
            if (hubGlow > 0.06) {
              const sparkle = valueNoise3D(sx * 48, sy * 48, sz * 48, seed + 303);
              nightIntensity = Math.min(1, hubGlow * (0.55 + sparkle * 0.95));
            }
          }
        } else if (profile.earthLayers.oceanos && profile.ocean.enabled) {
          const bathy = fbm3D(sx * 3.1, sy * 3.1, sz * 3.1, seed + 88, 3);
          col = lerpColor(cOceanDeep, cOcean, 0.25 + bathy * 0.72);
          // Turquoise shallow coastal shelf right next to continents
          if (landCoverage > 0.01) {
            col = lerpColor(col, { r: 42, g: 138, b: 178 }, Math.min(0.62, landCoverage * 1.55));
          }
          elevation = 0.32;
          // Satin oceanic roughness (prevents plastic white glare spot)
          roughness = profile.ocean.frozen ? 0.56 : Math.max(0.48, profile.ocean.roughness + 0.24);
        } else {
          // Dry ocean basin (Earth without oceans)
          const basin = fbm3D(sx * 4.5, sy * 4.5, sz * 4.5, seed + 109, 4);
          col = lerpColor(cSecondary, cPrimary, basin * 0.65);
          elevation = 0.28 + basin * 0.22;
          roughness = 0.92;
        }
      } else if (isGasOrIceGiant) {
        // Zonal atmospheric bands + turbulent eddies + storms (Jupiter, Saturn, Uranus, Neptune)
        const turb = (fbm3D(sx * 3.5, sy * 3.5, sz * 3.5, seed, 4) - 0.5) * 0.22;
        const bandPhase = (sinLat * 9.5 + turb * 5.2) * (0.6 + profile.procedural.bandIntensity * 0.8);
        const bandA = 0.5 + 0.5 * Math.sin(bandPhase);
        const bandB = 0.5 + 0.5 * Math.cos(bandPhase * 1.9 + turb * 6.0);
        col = lerpColor(cPrimary, cSecondary, bandA * 0.72);
        col = lerpColor(col, cTertiary, bandB * 0.36 * profile.procedural.colorVariation);

        // Polar darkening / hexagon hue tint
        if (absLat > 0.72) {
          col = lerpColor(col, cIce, (absLat - 0.72) * 2.2);
        }

        // Anticyclonic storm (Great Red Spot style)
        if (profile.procedural.stormCount > 0) {
          const stormLon = -25;
          const stormLat = -22;
          const dLon = (lonDeg - stormLon) / 16;
          const dLat = (latDeg - stormLat) / 8.5;
          const d2 = dLon * dLon + dLat * dLat;
          if (d2 < 1) {
            const swirl = Math.pow(1 - d2, 1.3);
            const stormColor =
              profile.id === 'neptuno'
                ? { r: 22, g: 46, b: 118 }
                : { r: 196, g: 82, b: 52 };
            col = lerpColor(col, stormColor, swirl * 0.85);
          }
        }
        elevation = 0.5 + bandA * 0.08;
        roughness = profile.surfaceRoughness;
      } else {
        // Procedural Rocky, Oceanic, Desert, Volcanic, Frozen, or Moon worlds
        const baseNoise = fbm3D(sx * freq, sy * freq, sz * freq, seed, 4);
        const detail = fbm3D(sx * freq * 3.1, sy * freq * 3.1, sz * freq * 3.1, seed + 41, 3);
        const ridge = 1 - Math.abs(fbm3D(sx * freq * 2.2, sy * freq * 2.2, sz * freq * 2.2, seed + 97, 3) * 2 - 1);
        let h = baseNoise * 0.65 + detail * 0.25 + ridge * 0.2 * profile.procedural.mountainHeight;

        // Apply craters
        let craterRim = 0;
        for (let c = 0; c < craters.length; c++) {
          const cr = craters[c];
          const dot = sx * cr.x + sy * cr.y + sz * cr.z;
          const dist = Math.sqrt(Math.max(0, 2 - 2 * Math.min(1, dot)));
          if (dist < cr.radius * 1.25) {
            const rNorm = dist / cr.radius;
            if (rNorm < 1) {
              h -= (1 - rNorm * rNorm) * 0.22 * cr.depth;
            } else {
              const rim = 1 - (rNorm - 1) / 0.25;
              h += rim * 0.09 * cr.depth;
              craterRim = Math.max(craterRim, rim);
            }
          }
        }

        const isIceCap = absLat + (detail - 0.5) * 0.14 > 1 - profile.procedural.iceCoverage * 0.85;
        const oceanLevel = profile.ocean.enabled ? profile.ocean.level * 0.76 : -1;

        if (isIceCap && profile.procedural.iceCoverage > 0.04) {
          col = lerpColor(cIce, cTertiary, detail * 0.25);
          roughness = 0.58;
          elevation = Math.max(0.55, h);
        } else if (profile.ocean.enabled && h < oceanLevel) {
          const depthT = Math.max(0, Math.min(1, (oceanLevel - h) * 3.5));
          col = lerpColor(cOcean, cOceanDeep, depthT);
          elevation = oceanLevel * 0.7;
          roughness = profile.ocean.frozen ? 0.5 : profile.ocean.roughness;
        } else {
          col = lerpColor(cSecondary, cPrimary, Math.min(1, h * 1.15));
          if (detail > 0.52) {
            col = lerpColor(col, cTertiary, (detail - 0.52) * 1.4 * profile.procedural.colorVariation);
          }
          if (craterRim > 0.15) {
            col = lerpColor(col, cTertiary, craterRim * 0.45);
          }
          // Volcanic glowing fissures (Io, volcanic exoplanets)
          if (profile.procedural.volcanicActivity > 0.25 && ridge > 0.76) {
            const glow = Math.min(1, (ridge - 0.76) * 4.2 * profile.procedural.volcanicActivity);
            col = lerpColor(col, cLava, glow);
            nightIntensity = glow;
          }
          elevation = Math.max(0, Math.min(1, h));
          roughness = profile.surfaceRoughness;
        }
      }

      albedoImg.data[idx] = Math.max(0, Math.min(255, Math.round(col.r)));
      albedoImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(col.g)));
      albedoImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(col.b)));
      albedoImg.data[idx + 3] = 255;

      const bumpByte = Math.max(0, Math.min(255, Math.round(elevation * 255)));
      bumpImg.data[idx] = bumpByte;
      bumpImg.data[idx + 1] = bumpByte;
      bumpImg.data[idx + 2] = bumpByte;
      bumpImg.data[idx + 3] = 255;

      const roughByte = Math.max(12, Math.min(250, Math.round(roughness * 255)));
      roughImg.data[idx] = roughByte;
      roughImg.data[idx + 1] = roughByte;
      roughImg.data[idx + 2] = roughByte;
      roughImg.data[idx + 3] = 255;

      if (nightImg) {
        const nVal = Math.max(0, Math.min(1, nightIntensity));
        nightImg.data[idx] = Math.round(cNight.r * nVal);
        nightImg.data[idx + 1] = Math.round(cNight.g * nVal);
        nightImg.data[idx + 2] = Math.round(cNight.b * nVal);
        nightImg.data[idx + 3] = 255;
      }
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.needsUpdate = true;

  let nightLightsMap: THREE.CanvasTexture | null = null;
  if (nightCanvas && nightCtx && nightImg) {
    nightCtx.putImageData(nightImg, 0, 0);
    nightLightsMap = new THREE.CanvasTexture(nightCanvas);
    nightLightsMap.colorSpace = THREE.SRGBColorSpace;
    nightLightsMap.wrapS = THREE.RepeatWrapping;
    nightLightsMap.wrapT = THREE.ClampToEdgeWrapping;
    nightLightsMap.needsUpdate = true;
  }

  // Independent Cloud Map (alpha equirectangular texture)
  let cloudMap: THREE.CanvasTexture | null = null;
  const cloudsWanted =
    profile.clouds.enabled && (!profile.isEarthModel || profile.earthLayers.nubes);
  if (cloudsWanted) {
    const cw = Math.round(width * 0.75);
    const ch = Math.round(height * 0.75);
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = cw;
    cloudCanvas.height = ch;
    const cloudCtx = cloudCanvas.getContext('2d');
    if (cloudCtx) {
      const cImg = cloudCtx.createImageData(cw, ch);
      const cloudCol = hexToRgb(profile.clouds.colorHex);
      const threshold = 1 - Math.max(0.08, Math.min(0.95, profile.clouds.coverage));
      for (let py = 0; py < ch; py++) {
        const latRad = ((90 - (py / (ch - 1)) * 180) * Math.PI) / 180;
        const cosLat = Math.cos(latRad);
        const sinLat = Math.sin(latRad);
        for (let px = 0; px < cw; px++) {
          const lonRad = ((px / cw) * 360 - 180) * (Math.PI / 180);
          const sx = cosLat * Math.cos(lonRad);
          const sy = sinLat;
          const sz = cosLat * Math.sin(lonRad);
          const stretchY = profile.clouds.style === 'bandas_gaseosas' ? 5.2 : 2.6;
          const stretchXZ = profile.clouds.style === 'bandas_gaseosas' ? 1.8 : 3.2;
          const n = fbm3D(sx * stretchXZ, sy * stretchY, sz * stretchXZ, seed + 555, 4);
          let alpha = Math.max(0, (n - threshold) / Math.max(0.08, 1 - threshold));
          if (profile.clouds.style === 'polares') {
            alpha *= Math.min(1, Math.abs(sinLat) * 1.4);
          }
          alpha = Math.min(1, Math.pow(alpha, 1.1) * profile.clouds.density * 1.35);
          const idx = (py * cw + px) * 4;
          cImg.data[idx] = Math.round(cloudCol.r);
          cImg.data[idx + 1] = Math.round(cloudCol.g);
          cImg.data[idx + 2] = Math.round(cloudCol.b);
          cImg.data[idx + 3] = Math.round(alpha * 255);
        }
      }
      cloudCtx.putImageData(cImg, 0, 0);
      cloudMap = new THREE.CanvasTexture(cloudCanvas);
      cloudMap.colorSpace = THREE.SRGBColorSpace;
      cloudMap.wrapS = THREE.RepeatWrapping;
      cloudMap.wrapT = THREE.ClampToEdgeWrapping;
      cloudMap.needsUpdate = true;
    }
  }

  // Multi-band Procedural Planetary Ring Map (1D radial gradient in U)
  let ringMap: THREE.CanvasTexture | null = null;
  if (profile.rings.enabled) {
    const rw = 512;
    const rh = 32;
    const ringCanvas = document.createElement('canvas');
    ringCanvas.width = rw;
    ringCanvas.height = rh;
    const ringCtx = ringCanvas.getContext('2d');
    if (ringCtx) {
      const rImg = ringCtx.createImageData(rw, rh);
      const cA = hexToRgb(profile.rings.colorPrimaryHex);
      const cB = hexToRgb(profile.rings.colorSecondaryHex);
      const bands = Math.max(2, profile.rings.bandCount);
      for (let x = 0; x < rw; x++) {
        const t = x / (rw - 1); // 0 = inner edge, 1 = outer edge
        // Soft inner & outer taper
        const edgeFade = Math.min(1, t * 14) * Math.min(1, (1 - t) * 16);
        // Iconic Cassini division gap around t = 0.62..0.68 for Saturn preset
        const cassini =
          profile.rings.preset === 'saturno' && t > 0.60 && t < 0.675 ? 0.1 : 1.0;
        const fineRinglets =
          0.55 +
          0.25 * Math.sin(t * Math.PI * bands * 2.2) +
          0.2 * Math.cos(t * Math.PI * bands * 5.7);
        const col = lerpColor(cB, cA, Math.max(0, Math.min(1, fineRinglets)));
        const alpha = Math.max(0, Math.min(1, edgeFade * cassini * (0.45 + 0.55 * fineRinglets)));
        for (let y = 0; y < rh; y++) {
          const idx = (y * rw + x) * 4;
          rImg.data[idx] = Math.round(col.r);
          rImg.data[idx + 1] = Math.round(col.g);
          rImg.data[idx + 2] = Math.round(col.b);
          rImg.data[idx + 3] = Math.round(alpha * 255);
        }
      }
      ringCtx.putImageData(rImg, 0, 0);
      ringMap = new THREE.CanvasTexture(ringCanvas);
      ringMap.colorSpace = THREE.SRGBColorSpace;
      ringMap.needsUpdate = true;
    }
  }

  return {
    albedoMap,
    bumpMap,
    roughnessMap,
    nightLightsMap,
    cloudMap,
    ringMap,
    dispose: () => {
      albedoMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
      nightLightsMap?.dispose();
      cloudMap?.dispose();
      ringMap?.dispose();
    },
  };
}
