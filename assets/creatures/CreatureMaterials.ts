import * as THREE from 'three';
import type {
  CreatureConfig,
  CreatureMaterialTypeId,
} from './CreatureConfig';
import type { TransformationSample } from './TransformationEngine';

export interface CreatureMaterialSet {
  primary: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  clothingTop: THREE.MeshStandardMaterial;
  clothingBottom: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  eye: THREE.MeshStandardMaterial;
  eyeDark: THREE.MeshStandardMaterial;
  bone: THREE.MeshStandardMaterial;
  darkDetail: THREE.MeshStandardMaterial;
  scar: THREE.MeshStandardMaterial;
  outline: THREE.MeshBasicMaterial;
  vfxSmoke: THREE.MeshBasicMaterial;
  vfxMist: THREE.MeshBasicMaterial;
  vfxParticle: THREE.MeshBasicMaterial;
  basePrimaryColor: THREE.Color;
  baseSecondaryColor: THREE.Color;
  baseAccentColor: THREE.Color;
  baseClothingTopColor: THREE.Color;
  baseClothingBottomColor: THREE.Color;
  baseEyeColor: THREE.Color;
  baseEmissionColor: THREE.Color;
  baseOpacity: number;
  baseEmissionIntensity: number;
  baseEyeGlowIntensity: number;
  applyLiveTransform: (
    config: CreatureConfig,
    transform: TransformationSample,
    extraAlphaMultiplier: number,
    pulseWave: number
  ) => void;
  dispose: () => void;
}

const sharedPatternTextures = new Map<string, THREE.CanvasTexture>();
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpColorC = new THREE.Color();

function getProceduralBumpTexture(type: CreatureMaterialTypeId): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (
    type === 'piel_palida' ||
    type === 'transparencia_espectral' ||
    type === 'superficie_oscura' ||
    type === 'ojos_luminosos'
  ) {
    return null;
  }
  const existing = sharedPatternTextures.get(type);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);

  if (type === 'piel_agrietada') {
    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 37) % 128);
      const sy = ((i * 53) % 128);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + ((i % 3) - 1) * 24, sy + 18);
      ctx.lineTo(sx + ((i % 5) - 2) * 16, sy + 36);
      ctx.stroke();
    }
  } else if (type === 'piel_reptiliana') {
    for (let y = 0; y < 128; y += 16) {
      for (let x = 0; x < 128; x += 16) {
        const ox = (y / 16) % 2 === 0 ? 0 : 8;
        ctx.fillStyle = '#a8a8a8';
        ctx.beginPath();
        ctx.arc((x + ox) % 128, y + 8, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#484848';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  } else if (type === 'pelaje') {
    for (let i = 0; i < 140; i++) {
      const x = (i * 19) % 128;
      const y = (i * 29) % 128;
      ctx.strokeStyle = i % 2 === 0 ? '#a4a4a4' : '#525252';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y + 12);
      ctx.stroke();
    }
  } else if (type === 'hueso') {
    ctx.strokeStyle = '#686868';
    ctx.lineWidth = 1;
    for (let i = 0; i < 36; i++) {
      const x = (i * 11) % 128;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + ((i % 3) - 1) * 3, 128);
      ctx.stroke();
    }
  } else if (type === 'quitina') {
    ctx.fillStyle = '#9a9a9a';
    for (let y = 0; y < 128; y += 22) {
      ctx.fillRect(0, y, 128, 12);
      ctx.fillStyle = '#555555';
      ctx.fillRect(0, y + 12, 128, 3);
      ctx.fillStyle = '#9a9a9a';
    }
  } else if (type === 'piel_humeda' || type === 'bioluminiscencia') {
    for (let i = 0; i < 28; i++) {
      const x = (i * 43) % 128;
      const y = (i * 31) % 128;
      ctx.fillStyle = i % 3 === 0 ? '#b6b6b6' : '#6a6a6a';
      ctx.beginPath();
      ctx.arc(x, y, 5 + (i % 4) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  sharedPatternTextures.set(type, tex);
  return tex;
}

export function createCreatureMaterialSet(config: CreatureConfig): CreatureMaterialSet {
  const mat = config.material;
  const z = config.zombification;
  const snap = z.sourceSnapshot;
  const bumpMap = getProceduralBumpTexture(mat.type);

  const isTranslucent =
    mat.type === 'transparencia_espectral' ||
    mat.opacity < 0.99 ||
    config.transformation.preset === 'aparicion_fantasma' ||
    config.transformation.preset === 'humanoide_a_sombras' ||
    config.vfx.channels.transparencia_variable.enabled;

  // Base primary skin: if zombified with a human snapshot & transformation preset humano_a_infectado,
  // start from the human's healthy skin and smoothly blend toward infected skin in applyLiveTransform!
  const startingPrimaryHex =
    z.enabled && snap
      ? computeZombifiedColorHex(
          snap.baseSkinColor,
          z.skinTint,
          z.paleness,
          z.sickliness,
          config.transformation.preset === 'humano_a_infectado' ? 0 : z.intensity
        )
      : mat.primaryColor;

  const basePrimaryColor = new THREE.Color(startingPrimaryHex);
  const baseSecondaryColor = new THREE.Color(mat.secondaryColor);
  const baseAccentColor = new THREE.Color(mat.accentColor);
  const baseClothingTopColor = new THREE.Color(snap?.shirtColor ?? mat.accentColor);
  const baseClothingBottomColor = new THREE.Color(snap?.pantsColor ?? mat.secondaryColor);
  const baseEyeColor = new THREE.Color(mat.eyeColor);
  const baseEmissionColor = new THREE.Color(mat.emissionColor);

  const metalness = mat.type === 'quitina' ? 0.24 : mat.type === 'piel_humeda' ? 0.1 : 0.04;
  const roughness =
    mat.type === 'piel_humeda'
      ? Math.min(0.36, mat.roughness)
      : mat.type === 'quitina'
        ? Math.min(0.35, mat.roughness)
        : mat.roughness;

  const useFlatShading =
    mat.type !== 'piel_palida' &&
    mat.type !== 'piel_humeda' &&
    mat.type !== 'transparencia_espectral';

  const primary = new THREE.MeshStandardMaterial({
    color: basePrimaryColor.clone(),
    roughness,
    metalness,
    emissive: baseEmissionColor.clone(),
    emissiveIntensity: mat.emissionIntensity,
    ...(bumpMap
      ? {
          bumpMap,
          bumpScale: mat.type === 'piel_agrietada' ? 0.018 : 0.011,
        }
      : {}),
    transparent: isTranslucent,
    opacity: mat.opacity,
    flatShading: useFlatShading,
    depthWrite: !isTranslucent || mat.opacity > 0.72,
  });

  const secondary = new THREE.MeshStandardMaterial({
    color: baseSecondaryColor.clone(),
    roughness: Math.min(1, roughness + 0.12),
    metalness: metalness * 0.7,
    emissive: baseEmissionColor.clone(),
    emissiveIntensity: mat.emissionIntensity * 0.65,
    ...(bumpMap ? { bumpMap, bumpScale: 0.009 } : {}),
    transparent: isTranslucent,
    opacity: mat.opacity,
    flatShading: useFlatShading,
    depthWrite: !isTranslucent || mat.opacity > 0.72,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: baseAccentColor.clone(),
    roughness: Math.max(0.22, roughness - 0.1),
    metalness: metalness * 1.1,
    emissive: baseEmissionColor.clone(),
    emissiveIntensity: mat.type === 'bioluminiscencia' ? Math.max(0.45, mat.emissionIntensity) : mat.emissionIntensity * 0.4,
    transparent: isTranslucent,
    opacity: mat.opacity,
    flatShading: useFlatShading,
    depthWrite: !isTranslucent || mat.opacity > 0.72,
  });

  const clothingTop = new THREE.MeshStandardMaterial({
    color: baseClothingTopColor.clone(),
    roughness: 0.86,
    metalness: 0.02,
    transparent: isTranslucent,
    opacity: mat.opacity,
    flatShading: true,
  });

  const clothingBottom = new THREE.MeshStandardMaterial({
    color: baseClothingBottomColor.clone(),
    roughness: 0.9,
    metalness: 0.02,
    transparent: isTranslucent,
    opacity: mat.opacity,
    flatShading: true,
  });

  const hair = new THREE.MeshStandardMaterial({
    color: new THREE.Color(snap?.hairColor ?? mat.secondaryColor),
    roughness: 0.88,
    metalness: 0.02,
    transparent: isTranslucent,
    opacity: mat.opacity,
    flatShading: true,
  });

  const eye = new THREE.MeshStandardMaterial({
    color: baseEyeColor.clone(),
    emissive: baseEyeColor.clone(),
    emissiveIntensity:
      mat.type === 'ojos_luminosos'
        ? Math.max(0.9, mat.eyeGlowIntensity)
        : mat.eyeGlowIntensity,
    roughness: 0.18,
    metalness: 0.05,
    flatShading: false,
  });

  const eyeDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#141418'),
    roughness: 0.25,
    metalness: 0.05,
  });

  const bone = new THREE.MeshStandardMaterial({
    color: new THREE.Color(mat.type === 'hueso' ? mat.primaryColor : '#e4dcc9'),
    roughness: 0.72,
    metalness: 0.03,
    bumpMap: getProceduralBumpTexture('hueso') ?? undefined,
    bumpScale: 0.008,
    flatShading: true,
  });

  const darkDetail = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#272324'),
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true,
  });

  const scar = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5c4648'),
    roughness: 0.92,
    metalness: 0.02,
    transparent: true,
    opacity: z.enabled ? Math.max(0.25, z.scars * 0.85) : 0.65,
    flatShading: true,
  });

  const outline = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#181416'),
    side: THREE.BackSide,
    transparent: isTranslucent,
    opacity: isTranslucent ? Math.min(0.45, mat.opacity * 0.5) : 0.92,
  });

  const vfxSmoke = new THREE.MeshBasicMaterial({
    color: new THREE.Color(config.vfx.channels.humo_oscuro.color),
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const vfxMist = new THREE.MeshBasicMaterial({
    color: new THREE.Color(config.vfx.channels.niebla.color),
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const vfxParticle = new THREE.MeshBasicMaterial({
    color: new THREE.Color(config.vfx.channels.particulas_flotantes.color),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });

  const applyLiveTransform = (
    liveCfg: CreatureConfig,
    transform: TransformationSample,
    extraAlphaMultiplier: number,
    pulseWave: number
  ) => {
    const lm = liveCfg.material;
    const lz = liveCfg.zombification;
    const lsnap = lz.sourceSnapshot;

    // 1. Primary skin color (supports live human -> infected interpolation!)
    if (lz.enabled && lsnap && transform.active && transform.preset === 'humano_a_infectado') {
      _tmpColorA.set(lsnap.baseSkinColor);
      _tmpColorB.set(lz.skinTint || transform.skinBlendHex);
      _tmpColorA.lerp(_tmpColorB, transform.t * Math.max(0.45, lz.intensity));
      // Add subtle paleness desaturation
      _tmpColorC.set('#d2d8cc');
      _tmpColorA.lerp(_tmpColorC, transform.t * lz.paleness * 0.42);
      primary.color.copy(_tmpColorA);
    } else if (transform.active && transform.skinBlendWeight > 0.001) {
      _tmpColorA.copy(basePrimaryColor);
      _tmpColorB.set(transform.skinBlendHex);
      primary.color.copy(_tmpColorA.lerp(_tmpColorB, transform.skinBlendWeight));
    } else {
      primary.color.copy(basePrimaryColor);
    }

    // 2. Clothing wear darkening / desaturation for zombified humans
    const wearFactor = Math.min(
      1,
      (lz.enabled ? lz.clothingWear * (transform.preset === 'humano_a_infectado' ? transform.t : lz.intensity) : 0) +
        transform.clothingWearBoost * 0.55
    );
    _tmpColorA.copy(baseClothingTopColor);
    _tmpColorB.set('#46423c');
    clothingTop.color.copy(_tmpColorA.lerp(_tmpColorB, wearFactor * 0.62));
    _tmpColorA.copy(baseClothingBottomColor);
    clothingBottom.color.copy(_tmpColorA.lerp(_tmpColorB, wearFactor * 0.58));

    if (transform.active && transform.preset === 'humanoide_a_sombras') {
      _tmpColorB.set('#12141b');
      secondary.color.copy(baseSecondaryColor).lerp(_tmpColorB, transform.t);
      accent.color.copy(baseAccentColor).lerp(_tmpColorB, transform.t * 0.85);
      clothingTop.color.lerp(_tmpColorB, transform.t * 0.9);
      clothingBottom.color.lerp(_tmpColorB, transform.t * 0.9);
      hair.color.set(lsnap?.hairColor ?? lm.secondaryColor).lerp(_tmpColorB, transform.t * 0.92);
    } else {
      secondary.color.copy(baseSecondaryColor);
      accent.color.copy(baseAccentColor);
    }

    // 3. Eye color & luminescence
    const eyeGlowCh = liveCfg.vfx.channels.emision_luminosa;
    const pulseCh = liveCfg.vfx.channels.pulsaciones_luz;
    const pulseBoost = pulseCh.enabled ? (0.5 + 0.5 * pulseWave) * pulseCh.intensity * 0.75 : 0;

    if (transform.active && transform.eyeGlowBoost > 0.01) {
      _tmpColorA.copy(baseEyeColor);
      _tmpColorB.set(transform.eyeColorHex);
      eye.color.copy(_tmpColorA.lerp(_tmpColorB, transform.t));
      eye.emissive.copy(eye.color);
    } else {
      eye.color.copy(baseEyeColor);
      eye.emissive.copy(baseEyeColor);
    }
    const baseEyeGlow = lm.type === 'ojos_luminosos' ? Math.max(0.9, lm.eyeGlowIntensity) : lm.eyeGlowIntensity;
    eye.emissiveIntensity = Math.max(0, baseEyeGlow + transform.eyeGlowBoost + pulseBoost * 0.8);

    // 4. Body emission
    const emissionAdd =
      transform.emissionBoost +
      (eyeGlowCh.enabled ? eyeGlowCh.intensity * 0.55 : 0) +
      pulseBoost * 0.45;
    if (eyeGlowCh.enabled) {
      primary.emissive.set(eyeGlowCh.color);
      accent.emissive.set(eyeGlowCh.color);
    } else {
      primary.emissive.copy(baseEmissionColor);
      accent.emissive.copy(baseEmissionColor);
    }
    primary.emissiveIntensity = Math.max(0, lm.emissionIntensity + emissionAdd);
    secondary.emissiveIntensity = Math.max(0, lm.emissionIntensity * 0.6 + emissionAdd * 0.5);
    accent.emissiveIntensity = Math.max(
      0,
      (lm.type === 'bioluminiscencia' ? Math.max(0.45, lm.emissionIntensity) : lm.emissionIntensity * 0.5) +
        emissionAdd * 1.15
    );

    // 5. Variable transparency & fade
    const varAlphaCh = liveCfg.vfx.channels.transparencia_variable;
    const varAlphaMul = varAlphaCh.enabled
      ? 1 - varAlphaCh.intensity * 0.45 * (0.5 + 0.5 * Math.sin(pulseWave * Math.PI))
      : 1;
    const finalOpacity = Math.max(
      0.04,
      Math.min(1, lm.opacity * transform.opacityMultiplier * extraAlphaMultiplier * varAlphaMul)
    );
    const needsTransparent = finalOpacity < 0.99;

    for (const m of [primary, secondary, accent, clothingTop, clothingBottom, hair, bone]) {
      if (m.transparent !== needsTransparent) {
        m.transparent = needsTransparent;
        m.needsUpdate = true;
      }
      m.opacity = finalOpacity;
      m.depthWrite = !needsTransparent || finalOpacity > 0.72;
    }
    outline.opacity = needsTransparent ? Math.min(0.42, finalOpacity * 0.45) : 0.92;
    if (outline.transparent !== needsTransparent) {
      outline.transparent = needsTransparent;
      outline.needsUpdate = true;
    }

    // 6. Scars & dirt visibility during zombification
    const scarAlpha = lz.enabled
      ? Math.min(0.92, (lz.scars * 0.7 + lz.scrapes * 0.35) * (transform.preset === 'humano_a_infectado' ? transform.t : lz.intensity))
      : 0;
    scar.opacity = scarAlpha * finalOpacity;

    // 7. Sync VFX colors
    vfxSmoke.color.set(liveCfg.vfx.channels.humo_oscuro.color);
    vfxMist.color.set(liveCfg.vfx.channels.niebla.color);
    vfxParticle.color.set(liveCfg.vfx.channels.particulas_flotantes.color);
  };

  const dispose = () => {
    primary.dispose();
    secondary.dispose();
    accent.dispose();
    clothingTop.dispose();
    clothingBottom.dispose();
    hair.dispose();
    eye.dispose();
    eyeDark.dispose();
    bone.dispose();
    darkDetail.dispose();
    scar.dispose();
    outline.dispose();
    vfxSmoke.dispose();
    vfxMist.dispose();
    vfxParticle.dispose();
  };

  return {
    primary,
    secondary,
    accent,
    clothingTop,
    clothingBottom,
    hair,
    eye,
    eyeDark,
    bone,
    darkDetail,
    scar,
    outline,
    vfxSmoke,
    vfxMist,
    vfxParticle,
    basePrimaryColor,
    baseSecondaryColor,
    baseAccentColor,
    baseClothingTopColor,
    baseClothingBottomColor,
    baseEyeColor,
    baseEmissionColor,
    baseOpacity: mat.opacity,
    baseEmissionIntensity: mat.emissionIntensity,
    baseEyeGlowIntensity: mat.eyeGlowIntensity,
    applyLiveTransform,
    dispose,
  };
}

export function computeZombifiedColorHex(
  humanSkinHex: string,
  tintHex: string,
  paleness: number,
  sickliness: number,
  intensity: number
): string {
  const c = new THREE.Color(humanSkinHex);
  const tint = new THREE.Color(tintHex);
  const pale = new THREE.Color('#cfd5c9');
  const w = Math.max(0, Math.min(1, intensity));
  c.lerp(pale, w * Math.max(0, Math.min(1, paleness)) * 0.55);
  c.lerp(tint, w * Math.max(0, Math.min(1, sickliness)) * 0.72);
  return `#${c.getHexString()}`;
}
