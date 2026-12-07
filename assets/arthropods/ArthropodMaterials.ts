import * as THREE from 'three';
import type {
  ArthropodConfig,
  ArthropodFinishId,
  ArthropodPatternId,
  ArthropodSpeciesId,
} from './ArthropodConfig';
import type { ArthropodWingKind } from './ArthropodCatalog';

export interface ArthropodMaterialSet {
  primary: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  abdomen: THREE.MeshStandardMaterial;
  limb: THREE.MeshStandardMaterial;
  eye: THREE.MeshStandardMaterial;
  wing: THREE.MeshStandardMaterial;
  wingBlur: THREE.MeshBasicMaterial;
  silk: THREE.MeshBasicMaterial;
  ink: THREE.MeshBasicMaterial;
  dispose: () => void;
}

const FINISH_PARAMS: Record<
  ArthropodFinishId,
  { roughness: number; metalness: number; envBoost: number }
> = {
  quitina: { roughness: 0.42, metalness: 0.12, envBoost: 0.8 },
  brillante: { roughness: 0.2, metalness: 0.22, envBoost: 1.0 },
  mate: { roughness: 0.82, metalness: 0.02, envBoost: 0.45 },
  peludo: { roughness: 0.9, metalness: 0.0, envBoost: 0.35 },
  iridiscente: { roughness: 0.22, metalness: 0.25, envBoost: 1.1 },
};

function createCanvas2D(w: number, h: number): {
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
} {
  if (typeof document === 'undefined') {
    return { canvas: null, ctx: null };
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function createExoskeletonTexture(
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  pattern: ArthropodPatternId,
  finish: ArthropodFinishId,
  hairIntensity: number,
  species: ArthropodSpeciesId
): THREE.CanvasTexture | null {
  const { canvas, ctx } = createCanvas2D(128, 128);
  if (!canvas || !ctx) return null;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 128, 128);

  if (pattern === 'degradado') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, primaryHex);
    grad.addColorStop(0.55, primaryHex);
    grad.addColorStop(1, secondaryHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  } else if (pattern === 'rayas' || pattern === 'advertencia') {
    const bandCount = species === 'abeja' || species === 'avispa' ? 6 : 7;
    const bandH = 128 / bandCount;
    for (let i = 0; i < bandCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? primaryHex : secondaryHex;
      ctx.fillRect(0, i * bandH, 128, bandH);
      if (pattern === 'advertencia' && i % 2 === 0) {
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(0, i * bandH, 128, bandH * 0.3);
        ctx.globalAlpha = 1;
      }
    }
    // Iconic red hourglass for black widow
    if (species === 'viuda_negra') {
      ctx.fillStyle = primaryHex;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = secondaryHex;
      ctx.beginPath();
      ctx.moveTo(46, 36);
      ctx.lineTo(82, 36);
      ctx.lineTo(64, 64);
      ctx.lineTo(82, 92);
      ctx.lineTo(46, 92);
      ctx.lineTo(64, 64);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'manchas') {
    const spots: [number, number, number][] =
      species === 'catarina'
        ? [
            [32, 30, 11],
            [96, 30, 11],
            [26, 66, 12],
            [102, 66, 12],
            [42, 96, 10],
            [86, 96, 10],
            [64, 46, 9],
          ]
        : [
            [28, 28, 10],
            [88, 34, 12],
            [52, 68, 14],
            [98, 86, 11],
            [24, 96, 9],
          ];
    ctx.fillStyle = secondaryHex;
    for (const [sx, sy, sr] of spots) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Simplified stylized sensory hairs via crisp micro-strokes (zero extra geometry!)
  if (finish === 'peludo' || hairIntensity > 0.22) {
    const strokeCount = Math.round(55 + hairIntensity * 110);
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.16 + hairIntensity * 0.24;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < strokeCount; i++) {
      const px = ((i * 53) % 120) + 4;
      const py = ((i * 37) % 120) + 4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + ((i % 3) - 1) * 3, py + 5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Subtle iridescent dorsal band highlight
  if (finish === 'iridiscente') {
    const irid = ctx.createLinearGradient(0, 0, 128, 128);
    irid.addColorStop(0, 'rgba(90, 240, 210, 0.24)');
    irid.addColorStop(0.5, 'rgba(90, 150, 255, 0.18)');
    irid.addColorStop(1, 'rgba(240, 210, 95, 0.22)');
    ctx.fillStyle = irid;
    ctx.fillRect(0, 0, 128, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createCompoundEyeTexture(eyeHex: string): THREE.CanvasTexture | null {
  const { canvas, ctx } = createCanvas2D(64, 64);
  if (!canvas || !ctx) return null;

  ctx.fillStyle = eyeHex;
  ctx.fillRect(0, 0, 64, 64);

  // Stylized hexagonal facet hint without creating thousands of spheres
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  for (let y = 4; y < 64; y += 8) {
    for (let x = 4; x < 64; x += 8) {
      const ox = (y / 8) % 2 === 0 ? 0 : 4;
      ctx.beginPath();
      ctx.arc(x + ox, y, 2.8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Crisp cartoon specular catchlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(20, 18, 6.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWingTexture(
  wingKind: ArthropodWingKind,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  wingHex: string
): THREE.CanvasTexture | null {
  if (wingKind === 'none') return null;
  const { canvas, ctx } = createCanvas2D(128, 128);
  if (!canvas || !ctx) return null;

  if (wingKind === 'butterfly_4') {
    // Iconic Monarch butterfly stylized stained-glass wing pattern
    ctx.fillStyle = secondaryHex;
    ctx.fillRect(0, 0, 128, 128);

    // Orange interior cells
    ctx.fillStyle = wingHex || primaryHex;
    ctx.beginPath();
    ctx.ellipse(58, 64, 48, 46, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Bold black veins radiating cleanly from wing root
    ctx.strokeStyle = secondaryHex;
    ctx.lineWidth = 5;
    const rays = [
      [10, 64, 118, 22],
      [10, 64, 120, 50],
      [10, 64, 118, 78],
      [10, 64, 108, 108],
      [14, 52, 92, 16],
    ];
    for (const [x1, y1, x2, y2] of rays) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    // Outer dark border with crisp white marginal dots
    ctx.strokeStyle = secondaryHex;
    ctx.lineWidth = 18;
    ctx.strokeRect(4, 4, 120, 120);
    ctx.fillStyle = accentHex;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(114, 16 + i * 14, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(103, 22 + i * 13, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (wingKind === 'moth_4') {
    // Dusty textured moth wing with bold protective eye-spot
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, primaryHex);
    grad.addColorStop(0.65, wingHex);
    grad.addColorStop(1, secondaryHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(76, 56, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = secondaryHex;
    ctx.beginPath();
    ctx.arc(76, 56, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(72, 52, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Translucent veined insect membrane (bee, wasp, fly, mosquito, dragonfly, beetle hindwing)
    ctx.fillStyle = wingHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(26, 36, 48, 0.42)';
    ctx.lineWidth = wingKind === 'dragonfly_4' ? 2.2 : 1.8;
    for (let i = 1; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(4, 64);
      ctx.quadraticCurveTo(56, 12 + i * 18, 124, 10 + i * 20);
      ctx.stroke();
    }
    if (wingKind === 'dragonfly_4') {
      // Cross-veins + dark pterostigma cell near tip
      for (let x = 24; x < 118; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, 14);
        ctx.lineTo(x + 4, 114);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(24, 34, 42, 0.72)';
      ctx.fillRect(96, 14, 22, 12);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createArthropodMaterialSet(
  config: ArthropodConfig,
  wingKind: ArthropodWingKind
): ArthropodMaterialSet {
  const finishSpec = FINISH_PARAMS[config.material.finish] ?? FINISH_PARAMS.quitina;
  const iridBoost = config.material.iridescence;
  const roughness = Math.max(0.16, finishSpec.roughness - iridBoost * 0.16);
  const metalness = Math.min(0.25, finishSpec.metalness + iridBoost * 0.16);

  const bodyTex = createExoskeletonTexture(
    config.material.primaryColor,
    config.material.secondaryColor,
    config.material.accentColor,
    config.material.pattern,
    config.material.finish,
    config.material.sensoryHairIntensity,
    config.species
  );
  const eyeTex = createCompoundEyeTexture(config.material.eyeColor);
  const wingTex = createWingTexture(
    wingKind,
    config.material.primaryColor,
    config.material.secondaryColor,
    config.material.accentColor,
    config.material.wingColor
  );

  const iridTint =
    iridBoost > 0.25
      ? new THREE.Color(config.material.accentColor).multiplyScalar(iridBoost * 0.18)
      : new THREE.Color(0x000000);

  const primary = new THREE.MeshStandardMaterial({
    color: bodyTex ? 0xffffff : config.material.primaryColor,
    ...(bodyTex ? { map: bodyTex } : {}),
    roughness,
    metalness,
    emissive: iridTint,
    emissiveIntensity: iridBoost > 0.25 ? 0.5 : 0,
    flatShading: true,
  });

  const secondary = new THREE.MeshStandardMaterial({
    color: config.material.secondaryColor,
    roughness: Math.min(0.92, roughness + 0.12),
    metalness: metalness * 0.7,
    flatShading: true,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: config.material.accentColor,
    roughness: Math.max(0.22, roughness - 0.06),
    metalness: metalness * 0.85,
    flatShading: true,
  });

  const abdomen = new THREE.MeshStandardMaterial({
    color: bodyTex ? 0xffffff : config.material.primaryColor,
    ...(bodyTex ? { map: bodyTex } : {}),
    roughness: Math.max(0.18, roughness - 0.04),
    metalness,
    emissive: iridTint,
    emissiveIntensity: iridBoost > 0.25 ? 0.45 : 0,
    flatShading: true,
  });

  const limb = new THREE.MeshStandardMaterial({
    color: config.material.secondaryColor,
    roughness: Math.min(0.92, roughness + 0.14),
    metalness: metalness * 0.5,
    flatShading: true,
  });

  const eye = new THREE.MeshStandardMaterial({
    color: eyeTex ? 0xffffff : config.material.eyeColor,
    ...(eyeTex ? { map: eyeTex } : {}),
    roughness: 0.14,
    metalness: 0.18,
  });

  const wingOpaque = wingKind === 'butterfly_4' || wingKind === 'moth_4';
  const wing = new THREE.MeshStandardMaterial({
    color: wingTex ? 0xffffff : config.material.wingColor,
    ...(wingTex ? { map: wingTex } : {}),
    roughness: wingOpaque ? 0.62 : 0.18,
    metalness: wingOpaque ? 0.04 : 0.14,
    transparent: !wingOpaque || config.material.wingOpacity < 0.96,
    opacity: wingOpaque
      ? Math.max(0.86, config.material.wingOpacity)
      : Math.min(0.75, config.material.wingOpacity),
    side: THREE.DoubleSide,
    depthWrite: wingOpaque,
  });

  const wingBlur = new THREE.MeshBasicMaterial({
    color: config.material.wingColor,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const silk = new THREE.MeshBasicMaterial({
    color: 0xf4f7fb,
    transparent: true,
    opacity: 0.78,
  });

  const ink = new THREE.MeshBasicMaterial({
    color: 0x16181f,
    side: THREE.BackSide,
  });

  const disposableTextures = [bodyTex, eyeTex, wingTex].filter(
    (t): t is THREE.CanvasTexture => t !== null
  );
  const disposableMaterials: THREE.Material[] = [
    primary,
    secondary,
    accent,
    abdomen,
    limb,
    eye,
    wing,
    wingBlur,
    silk,
    ink,
  ];

  return {
    primary,
    secondary,
    accent,
    abdomen,
    limb,
    eye,
    wing,
    wingBlur,
    silk,
    ink,
    dispose() {
      for (const m of disposableMaterials) m.dispose();
      for (const t of disposableTextures) t.dispose();
    },
  };
}
