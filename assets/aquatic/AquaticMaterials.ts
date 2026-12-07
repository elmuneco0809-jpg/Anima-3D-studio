import * as THREE from 'three';
import type { AquaticConfig } from './AquaticConfig';
import { findAquaticSpecies } from './AquaticCatalog';

export interface AquaticMaterialBundle {
  body: THREE.MeshStandardMaterial;
  belly: THREE.MeshStandardMaterial;
  fin: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  eye: THREE.MeshStandardMaterial;
  tooth: THREE.MeshStandardMaterial;
  sucker: THREE.MeshStandardMaterial;
  outline: THREE.MeshBasicMaterial;
  applyOctopusColorShift: (shiftAmount: number, targetHex?: string) => void;
  setBioluminescencePulse: (factor: number) => void;
  dispose: () => void;
}

const textureCache = new Map<string, THREE.CanvasTexture>();

function getOrCreateCanvasTexture(
  cacheKey: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  if (textureCache.size > 80) {
    const oldest = textureCache.keys().next().value;
    if (oldest) {
      textureCache.get(oldest)?.dispose();
      textureCache.delete(oldest);
    }
  }
  textureCache.set(cacheKey, tex);
  return tex;
}

function buildBodyAlbedoTexture(config: AquaticConfig): THREE.CanvasTexture | null {
  const { skin, species } = config;
  const key = `aq-body-${species}-${skin.finish}-${skin.pattern}-${skin.primaryColor}-${skin.secondaryColor}-${skin.bellyColor}-${Math.round(skin.scaleDensity * 10)}-${Math.round(skin.iridescence * 10)}`;

  return getOrCreateCanvasTexture(key, 256, 256, (ctx, w, h) => {
    // Base countershading gradient (dorsal primary -> ventral belly)
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, skin.primaryColor);
    grad.addColorStop(0.62, skin.primaryColor);
    grad.addColorStop(0.84, skin.bellyColor);
    grad.addColorStop(1, skin.bellyColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Species & pattern markings
    if (species === 'pez_payaso' && skin.pattern === 'rayado') {
      // Iconic three white clownfish bands edged in crisp black
      const bands = [
        { x: 46, bw: 26 },
        { x: 122, bw: 32 },
        { x: 204, bw: 20 },
      ];
      for (const b of bands) {
        ctx.fillStyle = '#14171a';
        ctx.fillRect(b.x - 4, 0, b.bw + 8, h);
        ctx.fillStyle = skin.secondaryColor;
        ctx.fillRect(b.x, 0, b.bw, h);
      }
    } else if (species === 'orca' && skin.pattern === 'manchas') {
      // Iconic black & white killer whale saddle + white eye/flank patches
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(0, 0, w, h * 0.72);
      ctx.fillStyle = skin.secondaryColor;
      ctx.beginPath();
      ctx.ellipse(w * 0.24, h * 0.34, 24, 12, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w * 0.72, h * 0.68, 42, 18, -0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (species === 'cirujano_azul' && skin.pattern === 'manchas') {
      // Royal blue tang black palette dorsal band
      ctx.fillStyle = skin.secondaryColor;
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.24, w * 0.34, h * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin.pattern === 'rayado') {
      ctx.fillStyle = skin.secondaryColor;
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(i * (w / 6) + 8, 0, 14, h * 0.78);
      }
      ctx.globalAlpha = 1;
    } else if (skin.pattern === 'manchas') {
      ctx.fillStyle = skin.secondaryColor;
      const patches = [
        [0.24, 0.25, 34, 22],
        [0.54, 0.34, 42, 26],
        [0.8, 0.28, 30, 20],
        [0.36, 0.54, 24, 16],
        [0.68, 0.56, 26, 16],
      ];
      for (const [px, py, rx, ry] of patches) {
        ctx.beginPath();
        ctx.ellipse(px * w, py * h, rx, ry, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (skin.pattern === 'moteado') {
      ctx.fillStyle = skin.secondaryColor;
      ctx.globalAlpha = 0.65;
      for (let i = 0; i < 36; i++) {
        const px = ((i * 73 + 19) % 236) + 10;
        const py = ((i * 47 + 11) % 180) + 10;
        const r = 4 + (i % 5) * 2.2;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (skin.pattern === 'degradado') {
      const dGrad = ctx.createLinearGradient(0, 0, w, h * 0.75);
      dGrad.addColorStop(0, skin.secondaryColor);
      dGrad.addColorStop(0.55, skin.primaryColor);
      dGrad.addColorStop(1, skin.bellyColor);
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = dGrad;
      ctx.fillRect(0, 0, w, h * 0.82);
      ctx.globalAlpha = 1;
    }

    // Stylized overlapping fish scales (procedural texture — zero extra geometry!)
    if (skin.finish === 'escamas' || (skin.scaleDensity > 0.25 && skin.finish !== 'piel_lisa')) {
      const step = Math.max(14, Math.round(30 - skin.scaleDensity * 14));
      ctx.strokeStyle = 'rgba(18, 28, 38, 0.22)';
      ctx.lineWidth = 1.4;
      for (let row = 0; row < h / step + 1; row++) {
        const offsetX = row % 2 === 0 ? 0 : step * 0.5;
        for (let col = -1; col < w / step + 1; col++) {
          ctx.beginPath();
          ctx.arc(col * step + offsetX, row * step, step * 0.52, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
    }

    // Subtle iridescent shimmer band
    if (skin.iridescence > 0.15 || skin.finish === 'iridiscente') {
      const irGrad = ctx.createLinearGradient(0, h * 0.18, w, h * 0.52);
      irGrad.addColorStop(0, 'rgba(120, 245, 255, 0)');
      irGrad.addColorStop(0.5, `rgba(180, 255, 248, ${(0.22 + skin.iridescence * 0.24).toFixed(2)})`);
      irGrad.addColorStop(1, 'rgba(255, 180, 255, 0)');
      ctx.fillStyle = irGrad;
      ctx.fillRect(0, h * 0.15, w, h * 0.4);
    }

    // Bioluminescent radial veins for jellyfish / glowing variants
    if (skin.bioluminescence > 0.15 || skin.finish === 'bioluminiscente') {
      ctx.strokeStyle = skin.secondaryColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const x = (i + 0.5) * (w / 8);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  });
}

function buildFinTexture(finColor: string, accentColor: string): THREE.CanvasTexture | null {
  const key = `aq-fin-${finColor}-${accentColor}`;
  return getOrCreateCanvasTexture(key, 128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, finColor);
    grad.addColorStop(0.75, finColor);
    grad.addColorStop(1, accentColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle procedural fin rays
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 8; i++) {
      const y = (i / 8) * h;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
}

function buildAquaticEyeTexture(irisHex: string, horizontalPupil: boolean): THREE.CanvasTexture | null {
  const key = `aq-eye-${irisHex}-${horizontalPupil ? 'h' : 'r'}`;
  return getOrCreateCanvasTexture(key, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#eef4f7';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = irisHex;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, w * 0.36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0c0f14';
    if (horizontalPupil) {
      // Iconic octopus horizontal slit pupil
      ctx.fillRect(w * 0.25, h * 0.43, w * 0.5, h * 0.14);
    } else {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, w * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp specular highlight dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w * 0.38, h * 0.37, w * 0.08, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function createAquaticMaterials(config: AquaticConfig): AquaticMaterialBundle {
  const sp = findAquaticSpecies(config.species);
  const { skin } = config;
  const bodyTex = buildBodyAlbedoTexture(config);
  const finTex = buildFinTexture(skin.finColor, skin.secondaryColor);
  const eyeTex = buildAquaticEyeTexture(skin.eyeColor, sp.archetype === 'octopus');

  const isTranslucent =
    skin.finish === 'semitransparente' ||
    skin.finish === 'bioluminiscente' ||
    skin.transparency > 0.12;

  const baseRoughness =
    skin.finish === 'piel_rugosa'
      ? 0.78
      : skin.finish === 'piel_lisa'
        ? 0.34
        : skin.finish === 'iridiscente'
          ? 0.22
          : skin.finish === 'bioluminiscente'
            ? 0.26
            : 0.42;

  const baseMetalness =
    skin.finish === 'iridiscente' ? 0.32 + skin.iridescence * 0.28 : skin.iridescence * 0.22;

  const emissiveColor = new THREE.Color(
    skin.bioluminescence > 0.05 || skin.finish === 'bioluminiscente'
      ? skin.secondaryColor
      : '#000000'
  );
  const baseEmissiveIntensity =
    skin.finish === 'bioluminiscente'
      ? Math.max(0.42, skin.bioluminescence * 0.95)
      : skin.bioluminescence * 0.75;

  const body = new THREE.MeshStandardMaterial({
    color: bodyTex ? 0xffffff : skin.primaryColor,
    ...(bodyTex ? { map: bodyTex } : {}),
    roughness: baseRoughness,
    metalness: baseMetalness,
    transparent: isTranslucent,
    opacity: isTranslucent ? Math.max(0.32, 1 - skin.transparency * 0.72) : 1.0,
    emissive: emissiveColor,
    emissiveIntensity: baseEmissiveIntensity,
    flatShading: sp.archetype !== 'dolphin' && sp.archetype !== 'orca' && sp.archetype !== 'blue_whale',
  });

  const belly = new THREE.MeshStandardMaterial({
    color: skin.bellyColor,
    roughness: Math.min(0.85, baseRoughness + 0.08),
    metalness: baseMetalness * 0.5,
    transparent: isTranslucent,
    opacity: body.opacity,
    flatShading: body.flatShading,
  });

  const finOpacity = Math.max(
    0.42,
    1 - Math.max(skin.transparency, sp.supportsTransparency ? 0.22 : 0.06) * 0.58
  );
  const fin = new THREE.MeshStandardMaterial({
    color: finTex ? 0xffffff : skin.finColor,
    ...(finTex ? { map: finTex } : {}),
    roughness: 0.34,
    metalness: skin.iridescence * 0.24,
    transparent: finOpacity < 0.96,
    opacity: finOpacity,
    side: THREE.DoubleSide,
    emissive: emissiveColor,
    emissiveIntensity: baseEmissiveIntensity * 0.85,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: skin.secondaryColor,
    roughness: baseRoughness,
    metalness: baseMetalness,
    emissive: emissiveColor,
    emissiveIntensity: baseEmissiveIntensity * 0.7,
    flatShading: true,
  });

  const eye = new THREE.MeshStandardMaterial({
    color: eyeTex ? 0xffffff : skin.eyeColor,
    ...(eyeTex ? { map: eyeTex } : {}),
    roughness: 0.16,
    metalness: 0.08,
  });

  const tooth = new THREE.MeshStandardMaterial({
    color: '#f5f2e8',
    roughness: 0.35,
    metalness: 0.05,
  });

  const sucker = new THREE.MeshStandardMaterial({
    color: '#f2cfc0',
    roughness: 0.55,
    metalness: 0.04,
  });

  const outline = new THREE.MeshBasicMaterial({
    color: sp.archetype === 'jellyfish' ? skin.secondaryColor : 0x16202a,
    side: THREE.BackSide,
    transparent: sp.archetype === 'jellyfish',
    opacity: sp.archetype === 'jellyfish' ? 0.32 : 1.0,
  });

  const baseTint = new THREE.Color(bodyTex ? 0xffffff : skin.primaryColor);
  const shiftTint = new THREE.Color(skin.octopusShiftColor || skin.secondaryColor);
  const workingColor = new THREE.Color();

  return {
    body,
    belly,
    fin,
    accent,
    eye,
    tooth,
    sucker,
    outline,
    applyOctopusColorShift(shiftAmount: number, targetHex?: string) {
      const clamped = Math.max(0, Math.min(1, shiftAmount));
      if (targetHex && /^#[0-9a-fA-F]{6}$/.test(targetHex)) {
        shiftTint.set(targetHex);
      }
      workingColor.copy(baseTint).lerp(shiftTint, clamped * 0.78);
      body.color.copy(workingColor);
      fin.color.copy(workingColor);
    },
    setBioluminescencePulse(factor: number) {
      if (baseEmissiveIntensity <= 0.01) return;
      const clamped = Math.max(0.4, Math.min(1.5, factor));
      body.emissiveIntensity = baseEmissiveIntensity * clamped;
      fin.emissiveIntensity = baseEmissiveIntensity * 0.85 * clamped;
    },
    dispose() {
      body.dispose();
      belly.dispose();
      fin.dispose();
      accent.dispose();
      eye.dispose();
      tooth.dispose();
      sucker.dispose();
      outline.dispose();
    },
  };
}
