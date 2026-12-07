/**
 * VeterinaryMaterials.ts
 * Shared PBR & stylized X-Ray material bank for the Veterinary Anatomy Engine (12.2).
 * Supports 12 independent anatomical layers, per-layer opacity, clipping planes,
 * active muscle contraction emissive boost, and clean GPU disposal.
 */

import * as THREE from 'three';
import type { VeterinaryLayerId } from './VeterinaryAnatomyConfig';

export type VetMaterialKey =
  | 'skin'
  | 'coat'
  | 'coat_accent'
  | 'adipose'
  | 'muscle_superficial'
  | 'muscle_active'
  | 'muscle_deep'
  | 'tendon'
  | 'bone'
  | 'bone_cartilage'
  | 'hoof'
  | 'beak'
  | 'tooth'
  | 'esophagus'
  | 'stomach'
  | 'rumen'
  | 'reticulum'
  | 'omasum'
  | 'abomasum'
  | 'crop'
  | 'gizzard'
  | 'liver'
  | 'pancreas'
  | 'small_intestine'
  | 'cecum'
  | 'large_intestine'
  | 'bolus'
  | 'fermentation_particle'
  | 'trachea'
  | 'syrinx'
  | 'lung'
  | 'diaphragm'
  | 'air_sac'
  | 'airflow_particle'
  | 'heart'
  | 'artery'
  | 'vein'
  | 'blood_oxygenated'
  | 'blood_deoxygenated'
  | 'brain'
  | 'cerebellum'
  | 'spinal_cord'
  | 'nerve'
  | 'neural_pulse'
  | 'kidney'
  | 'ureter'
  | 'bladder'
  | 'cloaca'
  | 'urine_particle'
  | 'sensory_sclera'
  | 'sensory_cornea'
  | 'sensory_iris'
  | 'sensory_pupil'
  | 'sensory_lens'
  | 'sensory_retina'
  | 'sensory_tapetum'
  | 'sensory_pecten'
  | 'sensory_cartilage'
  | 'sensory_mucosa'
  | 'sensory_ossicle'
  | 'highlight_organ';

interface VetMatSpec {
  layer: VeterinaryLayerId;
  color: number;
  roughness: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  opacity?: number;
  side?: THREE.Side;
}

const VET_MATERIAL_SPECS: Record<VetMaterialKey, VetMatSpec> = {
  skin: { layer: 'piel', color: 0xd4a88c, roughness: 0.72, opacity: 0.24 },
  coat: { layer: 'pelaje_plumaje', color: 0xb68352, roughness: 0.84, opacity: 0.3 },
  coat_accent: { layer: 'pelaje_plumaje', color: 0x3b2a20, roughness: 0.82, opacity: 0.35 },
  adipose: { layer: 'tejido_adiposo', color: 0xebd076, roughness: 0.62, opacity: 0.4 },
  muscle_superficial: { layer: 'musculatura_superficial', color: 0xb84042, roughness: 0.56, metalness: 0.04 },
  muscle_active: {
    layer: 'musculatura_superficial',
    color: 0xd44644,
    roughness: 0.5,
    metalness: 0.05,
    emissive: 0x7a1c18,
    emissiveIntensity: 0.16,
  },
  muscle_deep: { layer: 'musculatura_profunda', color: 0x892b30, roughness: 0.58, metalness: 0.04 },
  tendon: { layer: 'musculatura_superficial', color: 0xe0d5c3, roughness: 0.46, metalness: 0.04 },
  bone: { layer: 'esqueleto', color: 0xede5d3, roughness: 0.52, metalness: 0.04 },
  bone_cartilage: { layer: 'esqueleto', color: 0xc8dbe0, roughness: 0.45, metalness: 0.04 },
  hoof: { layer: 'esqueleto', color: 0x4a433d, roughness: 0.38, metalness: 0.08 },
  beak: { layer: 'esqueleto', color: 0xdba03b, roughness: 0.36, metalness: 0.06 },
  tooth: { layer: 'esqueleto', color: 0xf7f4eb, roughness: 0.24, metalness: 0.05 },

  esophagus: { layer: 'sistema_digestivo', color: 0xc9736b, roughness: 0.5 },
  stomach: { layer: 'sistema_digestivo', color: 0xd48063, roughness: 0.45 },
  rumen: { layer: 'sistema_digestivo', color: 0xc28a6c, roughness: 0.54 },
  reticulum: { layer: 'sistema_digestivo', color: 0xb97659, roughness: 0.52 },
  omasum: { layer: 'sistema_digestivo', color: 0xcf9368, roughness: 0.48 },
  abomasum: { layer: 'sistema_digestivo', color: 0xd87c6a, roughness: 0.44 },
  crop: { layer: 'sistema_digestivo', color: 0xde9e76, roughness: 0.48 },
  gizzard: { layer: 'sistema_digestivo', color: 0xa64642, roughness: 0.42 },
  liver: { layer: 'sistema_digestivo', color: 0x7c342d, roughness: 0.38, metalness: 0.06 },
  pancreas: { layer: 'sistema_digestivo', color: 0xdfb86e, roughness: 0.54 },
  small_intestine: { layer: 'sistema_digestivo', color: 0xdb9e87, roughness: 0.48 },
  cecum: { layer: 'sistema_digestivo', color: 0x997954, roughness: 0.54 },
  large_intestine: { layer: 'sistema_digestivo', color: 0xb67763, roughness: 0.52 },
  bolus: { layer: 'sistema_digestivo', color: 0xf6c94c, roughness: 0.3, emissive: 0x80550b, emissiveIntensity: 0.45 },
  fermentation_particle: {
    layer: 'sistema_digestivo',
    color: 0x84cc16,
    roughness: 0.28,
    emissive: 0x3f6212,
    emissiveIntensity: 0.55,
  },

  trachea: { layer: 'sistema_respiratorio', color: 0xc7dce3, roughness: 0.44 },
  syrinx: { layer: 'sistema_respiratorio', color: 0xe3b874, roughness: 0.42 },
  lung: { layer: 'sistema_respiratorio', color: 0xde8e9d, roughness: 0.56 },
  diaphragm: { layer: 'sistema_respiratorio', color: 0xa64b4e, roughness: 0.52 },
  air_sac: {
    layer: 'sistema_respiratorio',
    color: 0x7dd3fc,
    roughness: 0.28,
    emissive: 0x0369a1,
    emissiveIntensity: 0.22,
    opacity: 0.62,
  },
  airflow_particle: {
    layer: 'sistema_respiratorio',
    color: 0x38bdf8,
    roughness: 0.22,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
  },

  heart: { layer: 'sistema_circulatorio', color: 0xb62632, roughness: 0.38, metalness: 0.05 },
  artery: { layer: 'sistema_circulatorio', color: 0xd9353f, roughness: 0.42 },
  vein: { layer: 'sistema_circulatorio', color: 0x366db8, roughness: 0.44 },
  blood_oxygenated: {
    layer: 'sistema_circulatorio',
    color: 0xff4752,
    roughness: 0.24,
    emissive: 0x9b131c,
    emissiveIntensity: 0.62,
  },
  blood_deoxygenated: {
    layer: 'sistema_circulatorio',
    color: 0x458cff,
    roughness: 0.24,
    emissive: 0x13408a,
    emissiveIntensity: 0.55,
  },

  brain: { layer: 'sistema_nervioso', color: 0xe5b5a4, roughness: 0.52 },
  cerebellum: { layer: 'sistema_nervioso', color: 0xc79086, roughness: 0.58 },
  spinal_cord: {
    layer: 'sistema_nervioso',
    color: 0xf1d779,
    roughness: 0.44,
    emissive: 0x524008,
    emissiveIntensity: 0.16,
  },
  nerve: {
    layer: 'sistema_nervioso',
    color: 0xe7c85d,
    roughness: 0.46,
    emissive: 0x453608,
    emissiveIntensity: 0.12,
  },
  neural_pulse: {
    layer: 'sistema_nervioso',
    color: 0xfff078,
    roughness: 0.18,
    emissive: 0xffcc22,
    emissiveIntensity: 0.95,
  },

  kidney: { layer: 'sistema_urinario', color: 0x8f4338, roughness: 0.42 },
  ureter: { layer: 'sistema_urinario', color: 0xd6a575, roughness: 0.48 },
  bladder: { layer: 'sistema_urinario', color: 0xc97e6c, roughness: 0.46 },
  cloaca: { layer: 'sistema_urinario', color: 0xb67063, roughness: 0.5 },
  urine_particle: {
    layer: 'sistema_urinario',
    color: 0xf3d258,
    roughness: 0.26,
    emissive: 0x7c610c,
    emissiveIntensity: 0.45,
  },

  // Sensory magnified stage materials (independent of body fade)
  sensory_sclera: { layer: 'organos_internos', color: 0xf2eee6, roughness: 0.42, side: THREE.DoubleSide },
  sensory_cornea: {
    layer: 'organos_internos',
    color: 0xbbe8fa,
    roughness: 0.12,
    metalness: 0.05,
    opacity: 0.42,
    side: THREE.DoubleSide,
  },
  sensory_iris: { layer: 'organos_internos', color: 0xd49c36, roughness: 0.4, side: THREE.DoubleSide },
  sensory_pupil: { layer: 'organos_internos', color: 0x111827, roughness: 0.2 },
  sensory_lens: {
    layer: 'organos_internos',
    color: 0xe0f2fe,
    roughness: 0.14,
    opacity: 0.78,
  },
  sensory_retina: { layer: 'organos_internos', color: 0xd97562, roughness: 0.5, side: THREE.DoubleSide },
  sensory_tapetum: {
    layer: 'organos_internos',
    color: 0x34d399,
    roughness: 0.22,
    metalness: 0.25,
    emissive: 0x065f46,
    emissiveIntensity: 0.45,
    side: THREE.DoubleSide,
  },
  sensory_pecten: { layer: 'organos_internos', color: 0x7c2d12, roughness: 0.46 },
  sensory_cartilage: { layer: 'organos_internos', color: 0xd6b09a, roughness: 0.56, side: THREE.DoubleSide },
  sensory_mucosa: { layer: 'organos_internos', color: 0xd67c7a, roughness: 0.46, side: THREE.DoubleSide },
  sensory_ossicle: { layer: 'organos_internos', color: 0xf3ebd8, roughness: 0.36 },

  highlight_organ: {
    layer: 'organos_internos',
    color: 0x5eead4,
    roughness: 0.3,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.72,
  },
};

export interface VetMaterialRecord {
  key: VetMaterialKey;
  layer: VeterinaryLayerId;
  material: THREE.MeshStandardMaterial;
  baseColorHex: number;
  baseEmissiveHex: number;
  baseEmissiveIntensity: number;
  baseOpacity: number;
}

export interface VeterinaryMaterialBank {
  records: Record<VetMaterialKey, VetMaterialRecord>;
  get: (key: VetMaterialKey) => THREE.MeshStandardMaterial;
  setSpeciesColors: (skinHex: string, coatHex: string, accentHex?: string) => void;
  applyLayerOpacity: (layer: VeterinaryLayerId, opacity: number) => void;
  setActiveMusclePulse: (intensity: number) => void;
  setSensoryOuterTransparency: (transparency: number) => void;
  applyXRayMode: (enabled: boolean) => void;
  applyClippingPlanes: (planes: THREE.Plane[], sensoryOnly?: boolean) => void;
  dispose: () => void;
}

export function createVeterinaryMaterialBank(): VeterinaryMaterialBank {
  const records = {} as Record<VetMaterialKey, VetMaterialRecord>;

  for (const key of Object.keys(VET_MATERIAL_SPECS) as VetMaterialKey[]) {
    const spec = VET_MATERIAL_SPECS[key];
    const baseOpacity = spec.opacity ?? 1;
    const mat = new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: spec.roughness,
      metalness: spec.metalness ?? 0.03,
      emissive: spec.emissive ?? 0x000000,
      emissiveIntensity: spec.emissiveIntensity ?? 0,
      transparent: baseOpacity < 0.99,
      opacity: baseOpacity,
      depthWrite: baseOpacity >= 0.95,
      side: spec.side ?? THREE.FrontSide,
    });
    records[key] = {
      key,
      layer: spec.layer,
      material: mat,
      baseColorHex: spec.color,
      baseEmissiveHex: spec.emissive ?? 0x000000,
      baseEmissiveIntensity: spec.emissiveIntensity ?? 0,
      baseOpacity,
    };
  }

  let isXRay = false;
  const layerOpacities: Partial<Record<VeterinaryLayerId, number>> = {};

  function applyEffective(rec: VetMaterialRecord) {
    if (rec.key === 'highlight_organ' || rec.key.startsWith('sensory_')) return;
    const layerOp = layerOpacities[rec.layer] ?? 1;
    const targetOpacity =
      rec.key === 'air_sac' ? Math.min(0.75, layerOp * 0.65) : Math.min(1, layerOp);

    if (isXRay) {
      if (rec.layer === 'piel' || rec.layer === 'pelaje_plumaje' || rec.layer === 'tejido_adiposo') {
        rec.material.color.setHex(0x4bd6ea);
        rec.material.emissive.setHex(0x13596e);
        rec.material.emissiveIntensity = 0.52;
        rec.material.opacity = Math.min(0.2, Math.max(0.06, targetOpacity * 0.4));
      } else if (rec.layer === 'esqueleto') {
        rec.material.color.setHex(0xcff6ff);
        rec.material.emissive.setHex(0x3a9eb8);
        rec.material.emissiveIntensity = 0.52;
        rec.material.opacity = Math.min(0.88, Math.max(0.28, targetOpacity * 0.88));
      } else if (rec.layer === 'sistema_circulatorio') {
        rec.material.color.setHex(0xfb7185);
        rec.material.emissive.setHex(0x9f1239);
        rec.material.emissiveIntensity = 0.58;
        rec.material.opacity = Math.min(0.92, Math.max(0.28, targetOpacity * 0.85));
      } else {
        rec.material.color.setHex(0x6ec3ff);
        rec.material.emissive.setHex(0x1c5ea8);
        rec.material.emissiveIntensity = 0.44;
        rec.material.opacity = Math.min(0.7, Math.max(0.18, targetOpacity * 0.62));
      }
      rec.material.transparent = true;
      rec.material.depthWrite = false;
      return;
    }

    rec.material.color.setHex(rec.baseColorHex);
    rec.material.emissive.setHex(rec.baseEmissiveHex);
    rec.material.emissiveIntensity = rec.baseEmissiveIntensity;
    rec.material.opacity = targetOpacity;
    const isTrans = targetOpacity < 0.985;
    if (rec.material.transparent !== isTrans) {
      rec.material.transparent = isTrans;
      rec.material.needsUpdate = true;
    }
    rec.material.depthWrite = targetOpacity >= 0.92;
  }

  return {
    records,
    get(key) {
      return records[key].material;
    },
    setSpeciesColors(skinHex: string, coatHex: string, accentHex?: string) {
      records.skin.baseColorHex = new THREE.Color(skinHex).getHex();
      records.coat.baseColorHex = new THREE.Color(coatHex).getHex();
      if (accentHex) {
        records.coat_accent.baseColorHex = new THREE.Color(accentHex).getHex();
      }
      applyEffective(records.skin);
      applyEffective(records.coat);
      applyEffective(records.coat_accent);
    },
    applyLayerOpacity(layer, opacity) {
      layerOpacities[layer] = Math.max(0, Math.min(1, opacity));
      for (const key of Object.keys(records) as VetMaterialKey[]) {
        if (records[key].layer === layer) {
          applyEffective(records[key]);
        }
      }
    },
    setActiveMusclePulse(intensity: number) {
      if (isXRay) return;
      const clamped = Math.max(0, Math.min(1, intensity));
      records.muscle_active.material.emissive.setHex(0x9a2018);
      records.muscle_active.material.emissiveIntensity = 0.1 + clamped * 0.55;
    },
    setSensoryOuterTransparency(transparency: number) {
      const t = Math.max(0, Math.min(1, transparency));
      const sclera = records.sensory_sclera.material;
      const op = 1 - t * 0.65;
      sclera.opacity = op;
      sclera.transparent = op < 0.98;
      sclera.depthWrite = op >= 0.92;

      const cart = records.sensory_cartilage.material;
      const cop = 1 - t * 0.62;
      cart.opacity = cop;
      cart.transparent = cop < 0.98;
      cart.depthWrite = cop >= 0.92;
    },
    applyXRayMode(enabled) {
      if (isXRay === enabled) return;
      isXRay = enabled;
      for (const key of Object.keys(records) as VetMaterialKey[]) {
        applyEffective(records[key]);
      }
    },
    applyClippingPlanes(planes, sensoryOnly = false) {
      for (const key of Object.keys(records) as VetMaterialKey[]) {
        const isSensory = key.startsWith('sensory_');
        if (sensoryOnly && !isSensory) continue;
        if (!sensoryOnly && isSensory) continue;
        const mat = records[key].material;
        mat.clippingPlanes = planes.length > 0 ? planes : null;
        mat.clipShadows = planes.length > 0;
        if (!isSensory) {
          mat.side = planes.length > 0 ? THREE.DoubleSide : VET_MATERIAL_SPECS[key].side ?? THREE.FrontSide;
        }
      }
    },
    dispose() {
      for (const key of Object.keys(records) as VetMaterialKey[]) {
        records[key].material.dispose();
      }
    },
  };
}
