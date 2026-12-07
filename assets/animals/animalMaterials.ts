import * as THREE from 'three';
import type { AnimalCoatConfig, AnimalSpeciesId } from './animalConfig';

export interface AnimalSharedMaterialBank {
  ramp: THREE.DataTexture;
  inkMaterial: THREE.MeshBasicMaterial;
  contactPlane: THREE.PlaneGeometry;
  contactMaterial: THREE.MeshBasicMaterial;
  solidMaterials: Map<string, THREE.MeshToonMaterial>;
  coatMaterials: Map<string, THREE.MeshToonMaterial>;
  coatTextures: Map<string, THREE.CanvasTexture>;
}

const MAX_CACHED_COAT_MATERIALS = 96;

let sharedBank: AnimalSharedMaterialBank | null = null;

function createSeededRandom(seedStr: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const c1 = new THREE.Color(hexA);
  const c2 = new THREE.Color(hexB);
  c1.lerp(c2, Math.max(0, Math.min(1, t)));
  return `#${c1.getHexString()}`;
}

export function getAnimalMaterialBank(): AnimalSharedMaterialBank {
  if (sharedBank) return sharedBank;

  // 3-step toon gradient ramp matching Pedro & ANIMA characters
  const ramp = new THREE.DataTexture(new Uint8Array([92, 178, 255]), 3, 1, THREE.RedFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;

  // Soft elliptical ground contact shadow
  const shadowData = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const i = (y * 32 + x) * 4;
      const radius = Math.hypot((x - 15.5) / 15.5, (y - 15.5) / 15.5);
      const alpha = Math.round(110 * Math.max(0, 1 - radius) ** 1.45);
      shadowData.set([42, 28, 24, alpha], i);
    }
  }
  const shadowMap = new THREE.DataTexture(shadowData, 32, 32, THREE.RGBAFormat);
  shadowMap.minFilter = THREE.LinearFilter;
  shadowMap.magFilter = THREE.LinearFilter;
  shadowMap.colorSpace = THREE.SRGBColorSpace;
  shadowMap.needsUpdate = true;

  sharedBank = {
    ramp,
    inkMaterial: new THREE.MeshBasicMaterial({
      color: '#2d231f',
      side: THREE.BackSide,
      toneMapped: false,
    }),
    contactPlane: new THREE.PlaneGeometry(1, 1),
    contactMaterial: new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      toneMapped: false,
    }),
    solidMaterials: new Map(),
    coatMaterials: new Map(),
    coatTextures: new Map(),
  };

  return sharedBank;
}

export function getAnimalSolidMaterial(hexColor: string): THREE.MeshToonMaterial {
  const bank = getAnimalMaterialBank();
  const key = hexColor.toLowerCase();
  let mat = bank.solidMaterials.get(key);
  if (!mat) {
    mat = new THREE.MeshToonMaterial({
      color: key,
      gradientMap: bank.ramp,
      toneMapped: false,
    });
    bank.solidMaterials.set(key, mat);
  }
  return mat;
}

export function getAnimalCoatCacheKey(
  coat: AnimalCoatConfig,
  speciesHint?: AnimalSpeciesId
): string {
  const hint = speciesHint === 'tigre' || speciesHint === 'vaca' || speciesHint === 'perro'
    ? speciesHint
    : 'std';
  return `${hint}|${coat.coatType}|${coat.pattern}|${coat.primaryColor.toLowerCase()}|${coat.secondaryColor.toLowerCase()}|${coat.tertiaryColor.toLowerCase()}`;
}

function drawProceduralCoatTexture(
  coat: AnimalCoatConfig,
  speciesHint?: AnimalSpeciesId
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rand = createSeededRandom(getAnimalCoatCacheKey(coat, speciesHint));

  // Base fill
  ctx.fillStyle = coat.primaryColor;
  ctx.fillRect(0, 0, size, size);

  // ── Pattern Layer ──────────────────────────────────────────────────────────
  if (coat.pattern === 'atigrado') {
    // Organic curved tabby mackerel stripes
    ctx.strokeStyle = coat.secondaryColor;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const xBase = (i / 14) * size + (rand() - 0.5) * 8;
      ctx.lineWidth = 5 + rand() * 5;
      ctx.beginPath();
      ctx.moveTo(xBase, 0);
      for (let y = 0; y <= size; y += 24) {
        const wave = Math.sin(y * 0.045 + i * 0.9) * 11;
        ctx.lineTo(xBase + wave, y);
      }
      ctx.stroke();
    }
    // Subtle dark spine line
    ctx.fillStyle = coat.secondaryColor;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, 0, size, 24);
    ctx.globalAlpha = 1;
  } else if (coat.pattern === 'rayado') {
    // Sharp bold tiger-like tapering vertical bands without bottom UV seam bleeding onto cylinders
    ctx.fillStyle = coat.secondaryColor;
    const stripeCount = 13;
    for (let i = 0; i < stripeCount; i++) {
      const cx = (i + 0.5) * (size / stripeCount) + (rand() - 0.5) * 6;
      const topW = 5 + rand() * 7;
      const depth = size * (0.48 + rand() * 0.36);
      ctx.beginPath();
      ctx.moveTo(cx - topW, 0);
      ctx.lineTo(cx + topW, 0);
      ctx.quadraticCurveTo(cx + topW * 0.7 + Math.sin(i) * 8, depth * 0.55, cx + (rand() - 0.5) * 8, depth);
      ctx.quadraticCurveTo(cx - topW * 0.7 + Math.sin(i) * 8, depth * 0.5, cx - topW, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (coat.pattern === 'manchado') {
    // Bold organic patches (Holstein cow / Dalmatian / spotted dogs)
    const isSmallSpots = speciesHint === 'perro';
    const count = isSmallSpots ? 28 : 11;
    ctx.fillStyle = coat.secondaryColor;
    for (let i = 0; i < count; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rx = isSmallSpots ? 7 + rand() * 11 : 22 + rand() * 34;
      const ry = rx * (0.65 + rand() * 0.6);
      const rot = rand() * Math.PI;
      // Draw tiled across horizontal wrap so seam stays clean
      for (const ox of [-size, 0, size]) {
        ctx.save();
        ctx.translate(cx + ox, cy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  } else if (coat.pattern === 'bicolor') {
    // Smooth dorsal coat transitioning cleanly to pale ventral fur without hard cylinder seam
    const grad = ctx.createLinearGradient(0, size * 0.48, 0, size * 0.88);
    grad.addColorStop(0, coat.primaryColor);
    grad.addColorStop(0.65, coat.primaryColor);
    grad.addColorStop(1, coat.secondaryColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle organic wave along lower flanks
    ctx.fillStyle = coat.secondaryColor;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.74);
    for (let x = 0; x <= size; x += 16) {
      const y = size * 0.74 + Math.sin((x / size) * Math.PI * 2) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(size, size);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (coat.pattern === 'tricolor') {
    // Primary base + ventral secondary + dorsal tertiary saddle patches
    ctx.fillStyle = coat.secondaryColor;
    ctx.fillRect(0, size * 0.62, size, size * 0.38);

    ctx.fillStyle = coat.tertiaryColor;
    for (let i = 0; i < 8; i++) {
      const cx = rand() * size;
      const cy = size * (0.14 + rand() * 0.42);
      const rx = 20 + rand() * 28;
      const ry = 16 + rand() * 22;
      for (const ox of [-size, 0, size]) {
        ctx.beginPath();
        ctx.ellipse(cx + ox, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (coat.pattern === 'moteado') {
    // Soft dappled speckles (fawn / spotted coat)
    ctx.fillStyle = coat.secondaryColor;
    for (let i = 0; i < 48; i++) {
      const cx = rand() * size;
      const cy = size * (0.1 + rand() * 0.65);
      const r = 3.5 + rand() * 6.5;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (coat.pattern === 'degradado') {
    // Rich smooth gradient from darker dorsal ridge to lighter belly/points
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, coat.secondaryColor);
    grad.addColorStop(0.45, coat.primaryColor);
    grad.addColorStop(1, mixHex(coat.primaryColor, coat.tertiaryColor, 0.7));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // ── Coat Texture Micro-Detail Layer ────────────────────────────────────────
  const darkTint = mixHex(coat.primaryColor, '#1c1512', 0.28);
  const lightTint = mixHex(coat.primaryColor, '#fff8ef', 0.25);

  if (coat.coatType === 'lana') {
    // Soft clustered wool curls
    for (let i = 0; i < 190; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const r = 6 + rand() * 9;
      ctx.strokeStyle = i % 2 === 0 ? darkTint : lightTint;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, rand() * 2, rand() * 2 + 4.4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (coat.coatType === 'pelo_largo' || coat.coatType === 'pelo_abundante') {
    // Flowing layered fur strands
    const count = coat.coatType === 'pelo_abundante' ? 320 : 240;
    const len = coat.coatType === 'pelo_largo' ? 22 : 16;
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.strokeStyle = i % 3 === 0 ? lightTint : darkTint;
      ctx.globalAlpha = 0.16 + rand() * 0.12;
      ctx.lineWidth = 1.6 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 6, y + len * 0.5, x + (rand() - 0.5) * 5, y + len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (coat.coatType === 'pelo_corto') {
    // Crisp fine directional fur ticks
    ctx.lineCap = 'round';
    for (let i = 0; i < 220; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.strokeStyle = i % 2 === 0 ? lightTint : darkTint;
      ctx.globalAlpha = 0.13;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 2.5, y + 6 + rand() * 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else {
    // 'sin_pelo': subtle smooth skin fold tone variations
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = darkTint;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 18; i++) {
      const y = (i / 18) * size + rand() * 8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.33, y + 4, size * 0.66, y - 4, size, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function getAnimalCoatMaterial(
  coat: AnimalCoatConfig,
  speciesHint?: AnimalSpeciesId
): THREE.MeshToonMaterial {
  const bank = getAnimalMaterialBank();
  const key = getAnimalCoatCacheKey(coat, speciesHint);
  const existing = bank.coatMaterials.get(key);
  if (existing) {
    // Refresh LRU position
    bank.coatMaterials.delete(key);
    bank.coatMaterials.set(key, existing);
    return existing;
  }

  // Evict oldest entry if cache is full
  if (bank.coatMaterials.size >= MAX_CACHED_COAT_MATERIALS) {
    const oldestKey = bank.coatMaterials.keys().next().value;
    if (oldestKey) {
      bank.coatMaterials.get(oldestKey)?.dispose();
      bank.coatMaterials.delete(oldestKey);
      bank.coatTextures.get(oldestKey)?.dispose();
      bank.coatTextures.delete(oldestKey);
    }
  }

  const texture = drawProceduralCoatTexture(coat, speciesHint);
  const mat = new THREE.MeshToonMaterial({
    color: texture ? '#ffffff' : coat.primaryColor,
    ...(texture ? { map: texture } : {}),
    gradientMap: bank.ramp,
    toneMapped: false,
  });

  if (texture) {
    bank.coatTextures.set(key, texture);
  }
  bank.coatMaterials.set(key, mat);
  return mat;
}
