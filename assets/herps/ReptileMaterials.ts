import * as THREE from 'three';
import type {
  ReptileConfig,
  ReptilePatternId,
  ReptilePupilShape,
  ReptileSkinFinish,
} from './ReptileConfig';

export interface ReptileMaterialBundle {
  body: THREE.MeshStandardMaterial;
  belly: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  shell: THREE.MeshStandardMaterial;
  eye: THREE.MeshStandardMaterial;
  tongue: THREE.MeshStandardMaterial;
  claw: THREE.MeshStandardMaterial;
  rattle: THREE.MeshStandardMaterial;
  outline: THREE.MeshBasicMaterial;
  /** Updates chameleon dynamic tint without rebuilding materials */
  applyDynamicColorShift: (shiftAmount: number, targetHex: string) => void;
  dispose: () => void;
}

const textureCache = new Map<string, { color: THREE.CanvasTexture; bump: THREE.CanvasTexture }>();
const eyeTextureCache = new Map<string, THREE.CanvasTexture>();
let sharedOutlineMat: THREE.MeshBasicMaterial | null = null;
let sharedClawMat: THREE.MeshStandardMaterial | null = null;
let sharedRattleMat: THREE.MeshStandardMaterial | null = null;

function canUseCanvas2D(): boolean {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function getSharedOutlineMaterial(): THREE.MeshBasicMaterial {
  if (!sharedOutlineMat) {
    sharedOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x1b1e24,
      side: THREE.BackSide,
    });
  }
  return sharedOutlineMat;
}

function getSharedClawMaterial(): THREE.MeshStandardMaterial {
  if (!sharedClawMat) {
    sharedClawMat = new THREE.MeshStandardMaterial({
      color: 0x2c2924,
      roughness: 0.45,
      metalness: 0.08,
    });
  }
  return sharedClawMat;
}

function getSharedRattleMaterial(): THREE.MeshStandardMaterial {
  if (!sharedRattleMat) {
    sharedRattleMat = new THREE.MeshStandardMaterial({
      color: 0xd8c39b,
      roughness: 0.72,
      metalness: 0.04,
      flatShading: true,
    });
  }
  return sharedRattleMat;
}

function createReptileSkinTextures(
  finish: ReptileSkinFinish,
  pattern: ReptilePatternId,
  primaryHex: string,
  secondaryHex: string,
  bellyHex: string,
  scaleSize: number
): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null {
  if (!canUseCanvas2D()) return null;

  const key = `${finish}|${pattern}|${primaryHex}|${secondaryHex}|${bellyHex}|${scaleSize.toFixed(2)}`;
  const cached = textureCache.get(key);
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

  // Base dorsal-to-belly gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  if (pattern === 'degradado') {
    grad.addColorStop(0, secondaryHex);
    grad.addColorStop(0.55, primaryHex);
    grad.addColorStop(1, bellyHex);
  } else {
    grad.addColorStop(0, primaryHex);
    grad.addColorStop(0.82, primaryHex);
    grad.addColorStop(1, bellyHex);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Pattern layer
  ctx.save();
  ctx.fillStyle = secondaryHex;
  if (pattern === 'rayas') {
    const stripeCount = 6;
    const step = size / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      ctx.globalAlpha = 0.78;
      ctx.fillRect(i * step + step * 0.16, 0, step * 0.36, size);
    }
  } else if (pattern === 'anillos') {
    const bandCount = 6;
    const step = size / bandCount;
    for (let i = 0; i < bandCount; i++) {
      ctx.globalAlpha = 0.84;
      ctx.fillRect(0, i * step + step * 0.15, size, step * 0.38);
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = bellyHex;
      ctx.fillRect(0, i * step + step * 0.54, size, step * 0.08);
      ctx.fillStyle = secondaryHex;
    }
  } else if (pattern === 'manchas') {
    // Diamond/saddle organic patches (great for rattlesnake, boa, croc, turtle)
    const rows = 4;
    const cols = 4;
    const rw = size / cols;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + (r % 2 === 0 ? 0.5 : 0.0)) * rw;
        const cy = (r + 0.5) * rh;
        ctx.globalAlpha = 0.82;
        ctx.beginPath();
        ctx.moveTo(cx, cy - rh * 0.38);
        ctx.lineTo(cx + rw * 0.38, cy);
        ctx.lineTo(cx, cy + rh * 0.38);
        ctx.lineTo(cx - rw * 0.38, cy);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = bellyHex;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
  } else if (pattern === 'moteado') {
    for (let i = 0; i < 64; i++) {
      const px = ((i * 73 + 19) % 240) + 8;
      const py = ((i * 137 + 41) % 240) + 8;
      const rad = 4 + ((i * 11) % 8);
      ctx.globalAlpha = 0.68;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Procedural scale / scute micro-relief on BOTH albedo outline and bump map (zero extra meshes!)
  const cell = Math.max(10, Math.round(18 * scaleSize));
  if (finish === 'caparazon') {
    // Hexagonal/polygonal carapace scutes
    const scuteStep = Math.max(36, Math.round(52 * scaleSize));
    ctx.strokeStyle = 'rgba(20,16,12,0.42)';
    ctx.lineWidth = 3;
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 4;
    for (let y = -scuteStep; y < size + scuteStep; y += scuteStep * 0.85) {
      const rowIdx = Math.round(y / (scuteStep * 0.85));
      for (let x = -scuteStep; x < size + scuteStep; x += scuteStep) {
        const cx = x + (rowIdx % 2 === 0 ? 0 : scuteStep * 0.5);
        const cy = y;
        const r = scuteStep * 0.48;
        ctx.beginPath();
        bctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + Math.PI / 6;
          const vx = cx + Math.cos(a) * r;
          const vy = cy + Math.sin(a) * r;
          if (k === 0) {
            ctx.moveTo(vx, vy);
            bctx.moveTo(vx, vy);
          } else {
            ctx.lineTo(vx, vy);
            bctx.lineTo(vx, vy);
          }
        }
        ctx.closePath();
        bctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.stroke();

        bctx.fillStyle = '#c8c8c8';
        bctx.fill();
        bctx.stroke();

        // Concentric growth ring on carapace scute
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
        ctx.strokeStyle = secondaryHex;
        ctx.globalAlpha = 0.48;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(20,16,12,0.42)';
      }
    }
  } else {
    // Overlapping stylized diamond/hex scales
    const reliefAlpha =
      finish === 'escamas_dorsales' ? 0.24 : finish === 'escamas_rugosas' ? 0.19 : 0.11;
    const bumpBright =
      finish === 'escamas_dorsales' ? '#dcdcdc' : finish === 'escamas_rugosas' ? '#c2c2c2' : '#9c9c9c';
    const bumpEdge =
      finish === 'escamas_dorsales' ? '#363636' : finish === 'escamas_rugosas' ? '#4a4a4a' : '#6a6a6a';

    for (let row = 0; row * (cell * 0.72) <= size + cell; row++) {
      const y = row * (cell * 0.72);
      const offsetX = row % 2 === 0 ? 0 : cell * 0.5;
      for (let x = -cell; x <= size + cell; x += cell) {
        const cx = x + offsetX;
        ctx.beginPath();
        ctx.arc(cx, y, cell * 0.46, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.strokeStyle = `rgba(15,15,15,${reliefAlpha})`;
        ctx.lineWidth = finish === 'escamas_dorsales' ? 2 : 1.25;
        ctx.stroke();

        bctx.beginPath();
        bctx.arc(cx, y, cell * 0.44, 0, Math.PI * 2);
        bctx.fillStyle = bumpBright;
        bctx.fill();
        bctx.strokeStyle = bumpEdge;
        bctx.lineWidth = finish === 'escamas_dorsales' ? 2.2 : 1.4;
        bctx.stroke();
      }
    }
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.repeat.set(2, 2);

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(2, 2);

  if (textureCache.size > 48) {
    const firstKey = textureCache.keys().next().value;
    if (firstKey) {
      const old = textureCache.get(firstKey);
      old?.color.dispose();
      old?.bump.dispose();
      textureCache.delete(firstKey);
    }
  }
  const bundle = { color: colorTex, bump: bumpTex };
  textureCache.set(key, bundle);
  return bundle;
}

export function createProceduralEyeTexture(
  irisHex: string,
  pupilShape: ReptilePupilShape
): THREE.CanvasTexture | null {
  if (!canUseCanvas2D()) return null;
  const key = `${irisHex}|${pupilShape}`;
  const cached = eyeTextureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const irisGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.48);
  irisGrad.addColorStop(0, irisHex);
  irisGrad.addColorStop(0.72, irisHex);
  irisGrad.addColorStop(1, '#1a1a1a');
  ctx.fillStyle = irisGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle iris fibers
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16);
    ctx.lineTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    ctx.stroke();
  }

  // Pupil shape
  ctx.fillStyle = '#0c0d10';
  ctx.beginPath();
  if (pupilShape === 'vertical') {
    ctx.ellipse(cx, cy, size * 0.085, size * 0.34, 0, 0, Math.PI * 2);
  } else if (pupilShape === 'horizontal') {
    ctx.ellipse(cx, cy, size * 0.3, size * 0.12, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
  }
  ctx.fill();

  // Crisp stylized specular highlight
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.arc(cx - 14, cy - 15, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  eyeTextureCache.set(key, tex);
  return tex;
}

export function createReptileMaterials(config: ReptileConfig): ReptileMaterialBundle {
  const { skin, anatomy } = config;
  const skinTex = createReptileSkinTextures(
    skin.finish,
    skin.pattern,
    skin.primaryColor,
    skin.secondaryColor,
    skin.bellyColor,
    skin.scaleSize
  );
  const shellTex =
    skin.finish === 'caparazon'
      ? skinTex
      : createReptileSkinTextures(
          'caparazon',
          skin.pattern,
          skin.primaryColor,
          skin.secondaryColor,
          skin.bellyColor,
          skin.scaleSize
        );
  const eyeTex = createProceduralEyeTexture(anatomy.eyeColor, anatomy.pupilShape);

  const roughness =
    skin.finish === 'escamas_lisas'
      ? 0.42
      : skin.finish === 'caparazon'
        ? 0.52
        : skin.finish === 'escamas_dorsales'
          ? 0.72
          : 0.68;
  const bumpScale =
    skin.finish === 'escamas_dorsales'
      ? 0.022
      : skin.finish === 'escamas_rugosas'
        ? 0.016
        : skin.finish === 'caparazon'
          ? 0.018
          : 0.008;

  const baseWhite = new THREE.Color(0xffffff);
  const basePrimary = new THREE.Color(skin.primaryColor);
  const shiftTarget = new THREE.Color(skin.colorShiftTarget);

  const body = new THREE.MeshStandardMaterial({
    color: skinTex ? 0xffffff : skin.primaryColor,
    map: skinTex?.color ?? null,
    bumpMap: skinTex?.bump ?? null,
    bumpScale,
    roughness,
    metalness: 0.04,
    flatShading: false,
  });

  const belly = new THREE.MeshStandardMaterial({
    color: skin.bellyColor,
    roughness: Math.min(0.85, roughness + 0.1),
    metalness: 0.02,
    flatShading: true,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: skin.secondaryColor,
    roughness: Math.max(0.35, roughness - 0.05),
    metalness: 0.05,
    flatShading: true,
  });

  const shell = new THREE.MeshStandardMaterial({
    color: shellTex ? 0xffffff : skin.primaryColor,
    map: shellTex?.color ?? null,
    bumpMap: shellTex?.bump ?? null,
    bumpScale: 0.02,
    roughness: 0.48,
    metalness: 0.05,
  });

  const eye = new THREE.MeshStandardMaterial({
    color: eyeTex ? 0xffffff : anatomy.eyeColor,
    map: eyeTex ?? null,
    roughness: 0.16,
    metalness: 0.06,
  });

  const tongue = new THREE.MeshStandardMaterial({
    color: config.species === 'serpiente_cascabel' || config.species === 'cobra' ? 0x9e2330 : 0xd96678,
    roughness: 0.25,
    metalness: 0.02,
  });

  const _tmpColor = new THREE.Color();
  const applyDynamicColorShift = (shiftAmount: number, targetHex: string) => {
    const t = Math.max(0, Math.min(1, shiftAmount));
    shiftTarget.set(targetHex);
    if (skinTex) {
      // Tint albedo smoothly from neutral white toward target hue for chameleon mood/manual color shifts
      _tmpColor.copy(baseWhite).lerp(shiftTarget, t * 0.78);
      body.color.copy(_tmpColor);
    } else {
      _tmpColor.copy(basePrimary).lerp(shiftTarget, t);
      body.color.copy(_tmpColor);
    }
    accent.color.set(skin.secondaryColor).lerp(shiftTarget, t * 0.55);
  };

  if (skin.colorShiftAmount > 0.001) {
    applyDynamicColorShift(skin.colorShiftAmount, skin.colorShiftTarget);
  }

  return {
    body,
    belly,
    accent,
    shell,
    eye,
    tongue,
    claw: getSharedClawMaterial(),
    rattle: getSharedRattleMaterial(),
    outline: getSharedOutlineMaterial(),
    applyDynamicColorShift,
    dispose() {
      body.dispose();
      belly.dispose();
      accent.dispose();
      shell.dispose();
      eye.dispose();
      tongue.dispose();
    },
  };
}
