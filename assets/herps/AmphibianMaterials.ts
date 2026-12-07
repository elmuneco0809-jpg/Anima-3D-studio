import * as THREE from 'three';
import type {
  AmphibianConfig,
  AmphibianSkinFinish,
} from './AmphibianConfig';
import type { ReptilePatternId } from './ReptileConfig';
import { createProceduralEyeTexture } from './ReptileMaterials';

export interface AmphibianMaterialBundle {
  body: THREE.MeshStandardMaterial;
  belly: THREE.MeshStandardMaterial;
  gills: THREE.MeshStandardMaterial;
  fin: THREE.MeshStandardMaterial;
  webbing: THREE.MeshStandardMaterial;
  vocalSac: THREE.MeshStandardMaterial;
  eye: THREE.MeshStandardMaterial;
  tongue: THREE.MeshStandardMaterial;
  outline: THREE.MeshBasicMaterial;
  dispose: () => void;
}

const amphibianTextureCache = new Map<
  string,
  { color: THREE.CanvasTexture; bump: THREE.CanvasTexture }
>();
let sharedAmphibianOutline: THREE.MeshBasicMaterial | null = null;

function canUseCanvas2D(): boolean {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function getSharedOutline(): THREE.MeshBasicMaterial {
  if (!sharedAmphibianOutline) {
    sharedAmphibianOutline = new THREE.MeshBasicMaterial({
      color: 0x1b1e24,
      side: THREE.BackSide,
    });
  }
  return sharedAmphibianOutline;
}

function createAmphibianSkinTextures(
  finish: AmphibianSkinFinish,
  pattern: ReptilePatternId,
  primaryHex: string,
  secondaryHex: string,
  bellyHex: string
): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null {
  if (!canUseCanvas2D()) return null;

  const key = `amp|${finish}|${pattern}|${primaryHex}|${secondaryHex}|${bellyHex}`;
  const cached = amphibianTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');
  if (!ctx || !bctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  if (pattern === 'degradado') {
    grad.addColorStop(0, secondaryHex);
    grad.addColorStop(0.55, primaryHex);
    grad.addColorStop(1, bellyHex);
  } else {
    grad.addColorStop(0, primaryHex);
    grad.addColorStop(0.84, primaryHex);
    grad.addColorStop(1, bellyHex);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.fillStyle = secondaryHex;
  if (pattern === 'manchas') {
    for (let i = 0; i < 20; i++) {
      const px = ((i * 59 + 27) % 220) + 18;
      const py = ((i * 97 + 15) % 210) + 18;
      const rx = 12 + ((i * 7) % 14);
      const ry = 9 + ((i * 11) % 12);
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, (i * 0.4) % Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'moteado') {
    for (let i = 0; i < 80; i++) {
      const px = ((i * 67 + 11) % 240) + 8;
      const py = ((i * 113 + 29) % 240) + 8;
      const r = 3 + (i % 6);
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'rayas') {
    for (let i = 0; i < 5; i++) {
      ctx.globalAlpha = 0.72;
      ctx.fillRect(i * 52 + 12, 0, 18, size);
    }
  } else if (pattern === 'anillos') {
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 0.74;
      ctx.fillRect(0, i * 44 + 8, size, 16);
    }
  }
  ctx.restore();

  // Granular warts for toads vs smooth moist pores for frogs/axolotl
  if (finish === 'piel_granular') {
    for (let i = 0; i < 110; i++) {
      const px = ((i * 83 + 17) % 242) + 7;
      const py = ((i * 149 + 31) % 242) + 7;
      const r = 3.5 + ((i * 5) % 6);
      const bumpGrad = bctx.createRadialGradient(px, py, 0.5, px, py, r);
      bumpGrad.addColorStop(0, '#f2f2f2');
      bumpGrad.addColorStop(0.75, '#a8a8a8');
      bumpGrad.addColorStop(1, '#7a7a7a');
      bctx.fillStyle = bumpGrad;
      bctx.beginPath();
      bctx.arc(px, py, r, 0, Math.PI * 2);
      bctx.fill();

      ctx.fillStyle = 'rgba(0,0,0,0.09)';
      ctx.beginPath();
      ctx.arc(px + 1, py + 1, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Subtle moist organic sheen speckles
    for (let i = 0; i < 42; i++) {
      const px = ((i * 61 + 23) % 244) + 6;
      const py = ((i * 103 + 19) % 244) + 6;
      bctx.fillStyle = '#929292';
      bctx.beginPath();
      bctx.arc(px, py, 2.5, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;

  if (amphibianTextureCache.size > 36) {
    const first = amphibianTextureCache.keys().next().value;
    if (first) {
      const old = amphibianTextureCache.get(first);
      old?.color.dispose();
      old?.bump.dispose();
      amphibianTextureCache.delete(first);
    }
  }
  const bundle = { color: colorTex, bump: bumpTex };
  amphibianTextureCache.set(key, bundle);
  return bundle;
}

export function createAmphibianMaterials(config: AmphibianConfig): AmphibianMaterialBundle {
  const { skin, anatomy } = config;
  const skinTex = createAmphibianSkinTextures(
    skin.finish,
    skin.pattern,
    skin.primaryColor,
    skin.secondaryColor,
    skin.bellyColor
  );
  const eyeTex = createProceduralEyeTexture(anatomy.eyeColor, anatomy.pupilShape);

  // Moist amphibian skin has low roughness and subtle reflective specular response
  const wetnessFactor = Math.max(0.1, Math.min(1, skin.wetness));
  const roughness =
    skin.finish === 'piel_granular'
      ? 0.78 - wetnessFactor * 0.22
      : skin.finish === 'piel_satinada'
        ? 0.26 - wetnessFactor * 0.08
        : 0.34 - wetnessFactor * 0.14;

  const body = new THREE.MeshStandardMaterial({
    color: skinTex ? 0xffffff : skin.primaryColor,
    map: skinTex?.color ?? null,
    bumpMap: skinTex?.bump ?? null,
    bumpScale: skin.finish === 'piel_granular' ? 0.026 : 0.006,
    roughness: Math.max(0.14, roughness),
    metalness: 0.04,
  });

  const belly = new THREE.MeshStandardMaterial({
    color: skin.bellyColor,
    roughness: Math.max(0.22, roughness + 0.08),
    metalness: 0.02,
  });

  const gills = new THREE.MeshStandardMaterial({
    color: skin.gillColor,
    roughness: 0.34,
    metalness: 0.02,
    emissive: new THREE.Color(skin.gillColor).multiplyScalar(0.08),
  });

  const fin = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.primaryColor).lerp(new THREE.Color(skin.bellyColor), 0.32),
    roughness: 0.26,
    metalness: 0.02,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });

  const webbing = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.primaryColor).lerp(new THREE.Color(skin.bellyColor), 0.38),
    roughness: 0.38,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const vocalSac = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.bellyColor).lerp(new THREE.Color('#f4e2b8'), 0.25),
    roughness: 0.3,
    metalness: 0.02,
  });

  const eye = new THREE.MeshStandardMaterial({
    color: eyeTex ? 0xffffff : anatomy.eyeColor,
    map: eyeTex ?? null,
    roughness: 0.12,
    metalness: 0.06,
  });

  const tongue = new THREE.MeshStandardMaterial({
    color: 0xe36b7f,
    roughness: 0.22,
    metalness: 0.02,
  });

  return {
    body,
    belly,
    gills,
    fin,
    webbing,
    vocalSac,
    eye,
    tongue,
    outline: getSharedOutline(),
    dispose() {
      body.dispose();
      belly.dispose();
      gills.dispose();
      fin.dispose();
      webbing.dispose();
      vocalSac.dispose();
      eye.dispose();
      tongue.dispose();
    },
  };
}
