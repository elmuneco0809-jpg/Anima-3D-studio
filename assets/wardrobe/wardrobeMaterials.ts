import * as THREE from 'three';
import type {
  BuiltInLogoId,
  GarmentConditionId,
  GarmentMaterialId,
  PortableLogoAsset,
} from './outfitConfig';

export interface WardrobeMaterialRequest {
  color: string;
  secondaryColor?: string;
  materialId: GarmentMaterialId;
  condition: GarmentConditionId;
  conditionIntensity: number;
  pattern?: 'none' | 'stripes_pajama' | 'plaid' | 'reflective_band' | 'camo';
}

interface SharedWardrobeMaterialPool {
  ramp: THREE.DataTexture;
  inkMaterial: THREE.MeshBasicMaterial;
  glassMaterial: THREE.MeshStandardMaterial;
  materials: Map<string, THREE.Material>;
  textures: Map<string, THREE.Texture>;
  logoMaterials: Map<string, THREE.MeshBasicMaterial>;
}

let pool: SharedWardrobeMaterialPool | null = null;

function createToonRamp(): THREE.DataTexture {
  const ramp = new THREE.DataTexture(new Uint8Array([88, 176, 255]), 3, 1, THREE.RedFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return ramp;
}

function getPool(): SharedWardrobeMaterialPool {
  if (pool) return pool;
  pool = {
    ramp: createToonRamp(),
    inkMaterial: new THREE.MeshBasicMaterial({
      color: '#2e2420',
      side: THREE.BackSide,
    }),
    glassMaterial: new THREE.MeshStandardMaterial({
      color: '#bfe8f7',
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
    materials: new Map(),
    textures: new Map(),
    logoMaterials: new Map(),
  };
  return pool;
}

export function getWardrobeInkMaterial(): THREE.MeshBasicMaterial {
  return getPool().inkMaterial;
}

export function getWardrobeGlassMaterial(): THREE.MeshStandardMaterial {
  return getPool().glassMaterial;
}

/** Deterministic PRNG for procedural fabric & wear textures. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function adjustColorForCondition(
  hex: string,
  condition: GarmentConditionId,
  intensity: number
): THREE.Color {
  const c = new THREE.Color(hex);
  const k = Math.max(0, Math.min(1, intensity));
  if (condition === 'nueva' || k <= 0.01) return c;

  if (condition === 'desgastada') {
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, hsl.s * (1 - 0.42 * k), Math.min(0.86, hsl.l + 0.1 * k));
  } else if (condition === 'mojada') {
    c.multiplyScalar(1 - 0.34 * k);
  } else if (condition === 'polvorienta') {
    c.lerp(new THREE.Color('#c9bda8'), 0.42 * k);
  } else if (condition === 'sucia') {
    c.lerp(new THREE.Color('#5a4835'), 0.28 * k);
  } else if (condition === 'manchada') {
    c.multiplyScalar(1 - 0.08 * k);
  } else if (condition === 'rota') {
    c.multiplyScalar(1 - 0.14 * k);
  }
  return c;
}

function createProceduralGarmentTexture(req: WardrobeMaterialRequest): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128; // Compact 128x128 keeps iPhone 11 Safari GPU memory minimal
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const baseColor = adjustColorForCondition(req.color, req.condition, req.conditionIntensity);
  const secColor = new THREE.Color(req.secondaryColor ?? req.color);
  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(
    hashString(
      `${req.color}|${req.secondaryColor ?? ''}|${req.materialId}|${req.condition}|${req.pattern ?? 'none'}`
    )
  );

  // Material weave / finish
  if (req.materialId === 'mezclilla') {
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    for (let i = -size; i < size * 2; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
  } else if (req.materialId === 'cuero') {
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(rand() * size, rand() * size, 3 + rand() * 5, 2 + rand() * 4);
    }
  } else if (req.materialId === 'impermeable' || req.materialId === 'reflectante') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, 'rgba(255,255,255,0.16)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Optional garment patterns
  if (req.pattern === 'stripes_pajama') {
    ctx.fillStyle = `rgba(${Math.round(secColor.r * 255)}, ${Math.round(secColor.g * 255)}, ${Math.round(secColor.b * 255)}, 0.52)`;
    for (let x = 0; x < size; x += 16) {
      ctx.fillRect(x, 0, 5, size);
    }
  } else if (req.pattern === 'plaid') {
    ctx.fillStyle = `rgba(${Math.round(secColor.r * 255)}, ${Math.round(secColor.g * 255)}, ${Math.round(secColor.b * 255)}, 0.36)`;
    for (let i = 0; i < size; i += 22) {
      ctx.fillRect(i, 0, 7, size);
      ctx.fillRect(0, i, size, 7);
    }
  } else if (req.pattern === 'camo') {
    const patches = ['#36422c', '#636c49', '#2b3222'];
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = patches[i % patches.length];
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.ellipse(
        rand() * size,
        rand() * size,
        10 + rand() * 18,
        6 + rand() * 12,
        rand() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Visual condition overlays modulated by conditionIntensity
  const k = Math.max(0, Math.min(1, req.conditionIntensity));
  if (req.condition !== 'nueva' && k > 0.02) {
    if (req.condition === 'desgastada') {
      ctx.fillStyle = `rgba(245, 240, 232, ${0.26 * k})`;
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(rand() * size, rand() * size, 8 + rand() * 18, 1.5 + rand() * 2.5);
      }
      ctx.strokeStyle = `rgba(38, 30, 24, ${0.22 * k})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < 18; i++) {
        const x = rand() * size;
        const y = rand() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 18, y + (rand() - 0.5) * 10);
        ctx.stroke();
      }
    } else if (req.condition === 'sucia') {
      const count = Math.round(14 + 28 * k);
      for (let i = 0; i < count; i++) {
        const y = size * (0.28 + rand() * 0.72);
        const r = 4 + rand() * (14 * k + 4);
        ctx.fillStyle =
          rand() > 0.35
            ? `rgba(74, 53, 34, ${0.22 + 0.48 * k})`
            : `rgba(48, 38, 28, ${0.2 + 0.45 * k})`;
        ctx.beginPath();
        ctx.ellipse(rand() * size, y, r, r * (0.55 + rand() * 0.5), rand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (req.condition === 'polvorienta') {
      const count = Math.round(35 + 75 * k);
      for (let i = 0; i < count; i++) {
        const r = 2 + rand() * (10 * k + 2);
        ctx.fillStyle = `rgba(218, 206, 186, ${0.14 + 0.34 * k})`;
        ctx.beginPath();
        ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (req.condition === 'mojada') {
      // Dark water-soaked blotches + bright wet streaks
      for (let i = 0; i < Math.round(10 + 14 * k); i++) {
        ctx.fillStyle = `rgba(10, 18, 28, ${0.16 + 0.24 * k})`;
        ctx.beginPath();
        ctx.ellipse(
          rand() * size,
          rand() * size,
          10 + rand() * 18,
          12 + rand() * 20,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = `rgba(235, 248, 255, ${0.2 + 0.35 * k})`;
      for (let i = 0; i < Math.round(10 + 18 * k); i++) {
        const x = rand() * size;
        const y = rand() * size;
        ctx.fillRect(x, y, 2, 7 + rand() * 14);
      }
    } else if (req.condition === 'manchada') {
      const stainPalette = [
        [108, 30, 26],
        [68, 42, 24],
        [36, 46, 56],
      ];
      const count = Math.round(8 + 18 * k);
      for (let i = 0; i < count; i++) {
        const rgb = stainPalette[i % stainPalette.length];
        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${0.32 + 0.52 * k})`;
        const cx = rand() * size;
        const cy = rand() * size;
        const r = 4 + rand() * (12 * k + 3);
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * (0.6 + rand() * 0.6), rand() * 3, 0, Math.PI * 2);
        ctx.fill();
        // Droplets around splatter
        for (let d = 0; d < 3; d++) {
          ctx.beginPath();
          ctx.arc(cx + (rand() - 0.5) * r * 2.6, cy + (rand() - 0.5) * r * 2.6, 1.4 + rand() * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (req.condition === 'rota') {
      // Jagged dark tears + frayed lighter threads
      const tears = Math.round(3 + 6 * k);
      for (let i = 0; i < tears; i++) {
        const x = 14 + rand() * (size - 28);
        const y = 14 + rand() * (size - 28);
        const w = 12 + rand() * (18 * k + 6);
        const h = 4 + rand() * (8 * k + 2);
        ctx.fillStyle = `rgba(28, 22, 20, ${0.65 + 0.3 * k})`;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.5, y);
        ctx.lineTo(x - w * 0.15, y - h * 0.55);
        ctx.lineTo(x + w * 0.2, y - h * 0.2);
        ctx.lineTo(x + w * 0.5, y + h * 0.1);
        ctx.lineTo(x + w * 0.1, y + h * 0.55);
        ctx.lineTo(x - w * 0.25, y + h * 0.25);
        ctx.closePath();
        ctx.fill();
        // Frayed border highlight
        ctx.strokeStyle = `rgba(240, 232, 220, ${0.42 * k})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Returns a shared, cached Three.js material matching the stylized ANIMA 3D aesthetic
 * while reflecting material finish (cotton, denim, leather, waterproof, reflective, metal)
 * and visual condition (new, worn, dirty, wet, dusty, torn, stained).
 */
export function getWardrobeMaterial(req: WardrobeMaterialRequest): THREE.Material {
  const p = getPool();
  const qIntensity = Math.round(Math.max(0, Math.min(1, req.conditionIntensity)) * 10) / 10;
  const pattern = req.pattern ?? 'none';
  const key = `${req.color}|${req.secondaryColor ?? ''}|${req.materialId}|${req.condition}|${qIntensity}|${pattern}`;

  const existing = p.materials.get(key);
  if (existing) return existing;

  const needsTexture =
    pattern !== 'none' ||
    req.materialId === 'mezclilla' ||
    req.materialId === 'cuero' ||
    (req.condition !== 'nueva' && qIntensity > 0.05);

  let map: THREE.Texture | null = null;
  if (needsTexture) {
    const texKey = `tex:${key}`;
    map = p.textures.get(texKey) ?? null;
    if (!map) {
      map = createProceduralGarmentTexture({ ...req, conditionIntensity: qIntensity, pattern });
      if (map) p.textures.set(texKey, map);
    }
  }

  const colorTint = map
    ? new THREE.Color('#ffffff')
    : adjustColorForCondition(req.color, req.condition, qIntensity);

  let mat: THREE.Material;
  const isWetShiny = req.condition === 'mojada' && qIntensity >= 0.2;

  if (req.materialId === 'metalico') {
    mat = new THREE.MeshStandardMaterial({
      color: colorTint,
      map,
      roughness: isWetShiny ? 0.16 : 0.3,
      metalness: 0.62,
    });
  } else if (req.materialId === 'impermeable' || isWetShiny) {
    mat = new THREE.MeshStandardMaterial({
      color: colorTint,
      map,
      roughness: isWetShiny ? Math.max(0.14, 0.42 - qIntensity * 0.25) : 0.28,
      metalness: 0.08,
    });
  } else if (req.materialId === 'cuero') {
    mat = new THREE.MeshStandardMaterial({
      color: colorTint,
      map,
      roughness: 0.46,
      metalness: 0.05,
    });
  } else if (req.materialId === 'reflectante') {
    mat = new THREE.MeshToonMaterial({
      color: colorTint,
      map,
      gradientMap: p.ramp,
      emissive: new THREE.Color(req.color).multiplyScalar(0.24),
    });
  } else {
    // Algodón, mezclilla, poliéster -> ANIMA stylized 3-band toon shading
    mat = new THREE.MeshToonMaterial({
      color: colorTint,
      map,
      gradientMap: p.ramp,
    });
  }

  p.materials.set(key, mat);
  return mat;
}

function drawBuiltInLogoCanvas(logoId: Exclude<BuiltInLogoId, 'custom' | 'ninguno'>): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  if (logoId === 'intechnology') {
    // Authentic Pedro / IntechNology technical emblem
    ctx.fillStyle = '#0f2f54';
    ctx.beginPath();
    ctx.roundRect(10, 18, 108, 92, 16);
    ctx.fill();
    ctx.strokeStyle = '#6ec6ff';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Signal arcs
    ctx.strokeStyle = '#6ec6ff';
    ctx.lineWidth = 5;
    for (const r of [16, 28]) {
      ctx.beginPath();
      ctx.arc(64, 58, r, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 60, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('IntechNology', 64, 94);
  } else if (logoId === 'pedro_telecom') {
    ctx.fillStyle = '#1b5a9e';
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f2c94c';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P', 64, 66);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('TELECOM', 64, 92);
  } else if (logoId === 'cruz_medica') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 64, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d32f2f';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#d32f2f';
    ctx.fillRect(50, 28, 28, 72);
    ctx.fillRect(28, 50, 72, 28);
  } else if (logoId === 'estrella_policia') {
    ctx.fillStyle = '#e5be48';
    ctx.strokeStyle = '#755913';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const r = i % 2 === 0 ? 52 : 26;
      const a = (i * Math.PI) / 6 - Math.PI / 2;
      const x = 64 + Math.cos(a) * r;
      const y = 64 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1f3052';
    ctx.beginPath();
    ctx.arc(64, 64, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (logoId === 'escudo_bombero') {
    ctx.fillStyle = '#c62828';
    ctx.strokeStyle = '#f3c623';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(64, 14);
    ctx.lineTo(108, 34);
    ctx.lineTo(98, 86);
    ctx.lineTo(64, 114);
    ctx.lineTo(30, 86);
    ctx.lineTo(20, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f3c623';
    ctx.beginPath();
    ctx.moveTo(64, 34);
    ctx.quadraticCurveTo(86, 62, 64, 92);
    ctx.quadraticCurveTo(42, 62, 64, 34);
    ctx.fill();
  } else if (logoId === 'rayo_electrico') {
    ctx.fillStyle = '#f2c230';
    ctx.strokeStyle = '#232b36';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#232b36';
    ctx.beginPath();
    ctx.moveTo(72, 24);
    ctx.lineTo(40, 68);
    ctx.lineTo(62, 68);
    ctx.lineTo(54, 104);
    ctx.lineTo(88, 58);
    ctx.lineTo(66, 58);
    ctx.closePath();
    ctx.fill();
  } else if (logoId === 'hoja_eco') {
    ctx.fillStyle = '#3c7a5c';
    ctx.strokeStyle = '#e8f2ec';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8f2ec';
    ctx.beginPath();
    ctx.moveTo(36, 86);
    ctx.quadraticCurveTo(44, 34, 94, 36);
    ctx.quadraticCurveTo(88, 86, 36, 86);
    ctx.fill();
  } else if (logoId === 'ciencia_atomo') {
    ctx.fillStyle = '#1f4f73';
    ctx.beginPath();
    ctx.arc(64, 64, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7ad4f5';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(64, 64);
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.ellipse(0, 0, 36, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 64, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Returns a transparent decal MeshBasicMaterial for a built-in badge or a user-uploaded
 * portable PNG Data URL. Uses polygonOffset so decals sit flush on shirts/vests/caps without Z-fighting.
 */
export function getWardrobeLogoMaterial(
  logoId: BuiltInLogoId,
  customAsset?: PortableLogoAsset
): THREE.MeshBasicMaterial | null {
  if (logoId === 'ninguno') return null;
  const p = getPool();
  const key =
    logoId === 'custom' && customAsset
      ? `custom:${customAsset.id}:${customAsset.dataUrl.slice(-24)}`
      : `builtin:${logoId}`;

  const cached = p.logoMaterials.get(key);
  if (cached) return cached;

  let map: THREE.Texture | null = null;
  if (logoId === 'custom' && customAsset) {
    if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
      const tex = new THREE.Texture();
      tex.colorSpace = THREE.SRGBColorSpace;
      const img = new Image();
      img.onload = () => {
        tex.image = img;
        tex.needsUpdate = true;
      };
      img.src = customAsset.dataUrl;
      map = tex;
    }
  } else if (logoId !== 'custom') {
    map = drawBuiltInLogoCanvas(logoId);
  }

  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map,
    transparent: true,
    alphaTest: 0.04,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    side: THREE.DoubleSide,
  });

  p.logoMaterials.set(key, mat);
  return mat;
}
