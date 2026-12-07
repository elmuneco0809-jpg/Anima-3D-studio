import * as THREE from 'three';
import type { BirdPlumageConfig, BirdPlumagePattern } from './BirdConfig';

export interface BirdMaterialBank {
  ramp: THREE.DataTexture;
  inkMaterial: THREE.MeshBasicMaterial;
  contactPlane: THREE.PlaneGeometry;
  contactMaterial: THREE.MeshBasicMaterial;
  solidCache: Map<string, THREE.MeshToonMaterial>;
  plumageCache: Map<string, THREE.MeshToonMaterial>;
  textureCache: Map<string, THREE.Texture>;
}

let sharedBirdBank: BirdMaterialBank | null = null;

function createToonRamp(): THREE.DataTexture {
  const ramp = new THREE.DataTexture(new Uint8Array([102, 188, 255]), 3, 1, THREE.RedFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return ramp;
}

function createSoftShadowTexture(): THREE.DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const r = Math.hypot((x - 15.5) / 15.5, (y - 15.5) / 15.5);
      const alpha = Math.round(96 * Math.max(0, 1 - r) ** 1.65);
      data.set([38, 28, 24, alpha], i);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getBirdMaterialBank(): BirdMaterialBank {
  if (sharedBirdBank) return sharedBirdBank;

  const ramp = createToonRamp();
  const shadowTex = createSoftShadowTexture();

  const inkMaterial = new THREE.MeshBasicMaterial({
    color: '#251e1b',
    side: THREE.BackSide,
    toneMapped: false,
  });

  const contactMaterial = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    toneMapped: false,
  });

  sharedBirdBank = {
    ramp,
    inkMaterial,
    contactPlane: new THREE.PlaneGeometry(1, 1),
    contactMaterial,
    solidCache: new Map(),
    plumageCache: new Map(),
    textureCache: new Map(),
  };

  return sharedBirdBank;
}

export function getBirdSolidMaterial(hex: string, side: THREE.Side = THREE.FrontSide): THREE.MeshToonMaterial {
  const bank = getBirdMaterialBank();
  const key = `${hex.toLowerCase()}|${side}`;
  const existing = bank.solidCache.get(key);
  if (existing) return existing;

  const mat = new THREE.MeshToonMaterial({
    color: new THREE.Color(hex),
    gradientMap: bank.ramp,
    side,
  });
  bank.solidCache.set(key, mat);
  return mat;
}

function blendColorHex(aHex: string, bHex: string, t: number): string {
  const a = new THREE.Color(aHex);
  const b = new THREE.Color(bHex);
  a.lerp(b, Math.max(0, Math.min(1, t)));
  return `#${a.getHexString()}`;
}

/**
 * Generates an ultra-lightweight 128x128 procedural feather pattern DataTexture
 * (works identically in browser & Node unit tests, zero external assets, iPhone 11 friendly).
 */
function buildProceduralPlumageTexture(
  pattern: BirdPlumagePattern,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  intensity: number
): THREE.DataTexture {
  const size = 96;
  const data = new Uint8Array(size * size * 4);
  const c1 = new THREE.Color(primaryHex);
  const c2 = new THREE.Color(secondaryHex);
  const c3 = new THREE.Color(accentHex);
  const iridTintA = new THREE.Color('#2ce0b5');
  const iridTintB = new THREE.Color('#5a58d6');
  const tmp = new THREE.Color();
  const mixAmt = Math.max(0.15, Math.min(1, intensity));

  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      tmp.copy(c1);

      // Subtle stylized scalloped feather micro-band (low frequency, crisp toon feel)
      const scallop = Math.sin(u * Math.PI * 10 + Math.floor(v * 8) * 1.4) * 0.5 + 0.5;
      const featherShade = 0.95 + scallop * 0.07;

      switch (pattern) {
        case 'solido': {
          tmp.multiplyScalar(featherShade);
          break;
        }
        case 'bicolor': {
          const split = v > 0.52 + Math.sin(u * Math.PI * 2) * 0.05 ? 1 : 0;
          if (split) tmp.lerp(c2, 0.85 * mixAmt);
          tmp.multiplyScalar(featherShade);
          break;
        }
        case 'tricolor': {
          if (v < 0.34) {
            tmp.lerp(c2, 0.88 * mixAmt);
          } else if (v > 0.68) {
            tmp.lerp(c3, 0.88 * mixAmt);
          }
          tmp.multiplyScalar(featherShade);
          break;
        }
        case 'rayado': {
          const bar = Math.sin(v * Math.PI * 14 + Math.sin(u * Math.PI * 4) * 0.45);
          if (bar > 0.18) {
            tmp.lerp(c3, 0.72 * mixAmt);
          } else if (bar < -0.55) {
            tmp.lerp(c2, 0.42 * mixAmt);
          }
          break;
        }
        case 'moteado': {
          const gx = (u * 7) % 1;
          const gy = ((v * 7) + (Math.floor(u * 7) % 2) * 0.5) % 1;
          const dist = Math.hypot(gx - 0.5, gy - 0.5);
          if (dist < 0.24) {
            tmp.lerp(c3, 0.76 * mixAmt);
          } else if (dist < 0.34) {
            tmp.lerp(c2, 0.35 * mixAmt);
          }
          break;
        }
        case 'degradado': {
          tmp.lerp(c2, Math.pow(v, 1.15) * 0.88 * mixAmt);
          if (v > 0.72) tmp.lerp(c3, ((v - 0.72) / 0.28) * 0.55 * mixAmt);
          tmp.multiplyScalar(featherShade);
          break;
        }
        case 'iridiscente': {
          const band = 0.5 + 0.5 * Math.sin((u * 1.4 + v * 2.2) * Math.PI * 2);
          const sheen = Math.pow(band, 1.8) * 0.52 * mixAmt;
          tmp.lerp(band > 0.55 ? iridTintA : iridTintB, sheen);
          if (v > 0.65) tmp.lerp(c3, ((v - 0.65) / 0.35) * 0.45 * mixAmt);
          tmp.multiplyScalar(0.96 + band * 0.14);
          break;
        }
      }

      const idx = (y * size + x) * 4;
      data[idx] = Math.min(255, Math.max(0, Math.round(tmp.r * 255)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(tmp.g * 255)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(tmp.b * 255)));
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export type BirdPlumageRegion = 'head' | 'neck' | 'chest' | 'back' | 'wing' | 'tail';

export function getBirdRegionMaterial(
  plumage: BirdPlumageConfig,
  region: BirdPlumageRegion,
  doubleSided = false
): THREE.MeshToonMaterial {
  const bank = getBirdMaterialBank();
  const primaryHex =
    region === 'head'
      ? plumage.headColor
      : region === 'neck'
        ? plumage.neckColor
        : region === 'chest'
          ? plumage.chestColor
          : region === 'back'
            ? plumage.backColor
            : region === 'wing'
              ? plumage.wingColor
              : plumage.tailColor;

  const secondaryHex =
    region === 'wing' || region === 'tail'
      ? plumage.accentColor
      : region === 'back'
        ? plumage.chestColor
        : region === 'chest'
          ? blendColorHex(plumage.chestColor, plumage.accentColor, 0.55)
          : plumage.neckColor;

  const accentHex = plumage.accentColor;

  // Fast solid path when pattern is solid
  const side = doubleSided ? THREE.DoubleSide : THREE.FrontSide;
  if (plumage.pattern === 'solido') {
    return getBirdSolidMaterial(primaryHex, side);
  }

  const intensityKey = Math.round(plumage.patternIntensity * 20);
  const matKey = `${plumage.pattern}|${region}|${primaryHex}|${secondaryHex}|${accentHex}|${intensityKey}|${side}`;
  const cached = bank.plumageCache.get(matKey);
  if (cached) return cached;

  const texKey = `${plumage.pattern}|${primaryHex}|${secondaryHex}|${accentHex}|${intensityKey}`;
  let tex = bank.textureCache.get(texKey);
  if (!tex) {
    // Keep cache bounded on mobile Safari
    if (bank.textureCache.size > 96) {
      const oldestKey = bank.textureCache.keys().next().value;
      if (oldestKey) {
        bank.textureCache.get(oldestKey)?.dispose();
        bank.textureCache.delete(oldestKey);
      }
    }
    tex = buildProceduralPlumageTexture(
      plumage.pattern,
      primaryHex,
      secondaryHex,
      accentHex,
      plumage.patternIntensity
    );
    bank.textureCache.set(texKey, tex);
  }

  const mat = new THREE.MeshToonMaterial({
    color: new THREE.Color('#ffffff'),
    map: tex,
    gradientMap: bank.ramp,
    side,
  });

  if (plumage.pattern === 'iridiscente') {
    mat.emissive = new THREE.Color(primaryHex).lerp(new THREE.Color('#22d3a8'), 0.45);
    mat.emissiveIntensity = 0.14 * plumage.patternIntensity;
  }

  if (bank.plumageCache.size > 140) {
    const oldestMatKey = bank.plumageCache.keys().next().value;
    if (oldestMatKey) {
      bank.plumageCache.get(oldestMatKey)?.dispose();
      bank.plumageCache.delete(oldestMatKey);
    }
  }
  bank.plumageCache.set(matKey, mat);
  return mat;
}
