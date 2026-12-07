/**
 * AnatomyMaterials.ts
 * Reusable PBR & X-Ray material bank for the Human Anatomy Laboratory.
 * Supports per-layer opacity, clipping planes, highlight emissive state, and clean disposal.
 */

import * as THREE from 'three';
import type { AnatomyLayerId } from './AnatomyConfig';

export type AnatomyMaterialKey =
  | 'skin'
  | 'adipose'
  | 'muscle_superficial'
  | 'muscle_deep'
  | 'tendon'
  | 'bone'
  | 'bone_cartilage'
  | 'oral_mucosa'
  | 'salivary'
  | 'esophagus'
  | 'stomach'
  | 'liver'
  | 'gallbladder'
  | 'pancreas'
  | 'small_intestine'
  | 'large_intestine'
  | 'bolus'
  | 'bile_particle'
  | 'trachea_cartilage'
  | 'bronchi'
  | 'lung'
  | 'diaphragm'
  | 'alveoli_wall'
  | 'oxygen_particle'
  | 'co2_particle'
  | 'heart_muscle'
  | 'artery'
  | 'vein'
  | 'valve'
  | 'blood_oxygenated'
  | 'blood_deoxygenated'
  | 'brain_frontal'
  | 'brain_parietal'
  | 'brain_temporal'
  | 'brain_occipital'
  | 'cerebellum'
  | 'brainstem'
  | 'spinal_cord'
  | 'nerve'
  | 'myelin'
  | 'neural_pulse'
  | 'kidney'
  | 'ureter'
  | 'bladder'
  | 'urine_particle'
  | 'nephron_tubule'
  | 'xray_shell'
  | 'xray_bone'
  | 'xray_organ'
  | 'highlight_organ';

export interface AnatomyMaterialRecord {
  key: AnatomyMaterialKey;
  layer: AnatomyLayerId;
  material: THREE.MeshStandardMaterial;
  baseColorHex: number;
  baseEmissiveHex: number;
  baseEmissiveIntensity: number;
  baseRoughness: number;
  baseMetalness: number;
  baseOpacity: number;
}

export interface AnatomyMaterialBank {
  records: Record<AnatomyMaterialKey, AnatomyMaterialRecord>;
  get: (key: AnatomyMaterialKey) => THREE.MeshStandardMaterial;
  setSkinColor: (hex: string) => void;
  applyLayerOpacity: (layer: AnatomyLayerId, opacity: number) => void;
  applyXRayMode: (enabled: boolean) => void;
  applyClippingPlanes: (planes: THREE.Plane[]) => void;
  dispose: () => void;
}

interface Spec {
  layer: AnatomyLayerId;
  color: number;
  roughness: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  opacity?: number;
  side?: THREE.Side;
}

const MATERIAL_SPECS: Record<AnatomyMaterialKey, Spec> = {
  skin: { layer: 'piel', color: 0xd9b194, roughness: 0.68, metalness: 0.02, opacity: 0.25, side: THREE.FrontSide },
  adipose: { layer: 'tejido_adiposo', color: 0xe9c86a, roughness: 0.62, metalness: 0.02, opacity: 0.45 },
  muscle_superficial: { layer: 'musculatura_superficial', color: 0xb63f40, roughness: 0.56, metalness: 0.04 },
  muscle_deep: { layer: 'musculatura_profunda', color: 0x892b30, roughness: 0.58, metalness: 0.04 },
  tendon: { layer: 'musculatura_superficial', color: 0xd9cbb8, roughness: 0.5, metalness: 0.04 },
  bone: { layer: 'esqueleto', color: 0xeae2d0, roughness: 0.54, metalness: 0.04 },
  bone_cartilage: { layer: 'esqueleto', color: 0xc9d8de, roughness: 0.46, metalness: 0.05 },

  oral_mucosa: { layer: 'sistema_digestivo', color: 0xd47676, roughness: 0.46 },
  salivary: { layer: 'sistema_digestivo', color: 0xe3b87d, roughness: 0.52 },
  esophagus: { layer: 'sistema_digestivo', color: 0xc9736b, roughness: 0.5 },
  stomach: { layer: 'sistema_digestivo', color: 0xd47f63, roughness: 0.44 },
  liver: { layer: 'sistema_digestivo', color: 0x7d352e, roughness: 0.38, metalness: 0.06 },
  gallbladder: { layer: 'sistema_digestivo', color: 0x4f8c54, roughness: 0.42 },
  pancreas: { layer: 'sistema_digestivo', color: 0xddb66e, roughness: 0.56 },
  small_intestine: { layer: 'sistema_digestivo', color: 0xd99b84, roughness: 0.48 },
  large_intestine: { layer: 'sistema_digestivo', color: 0xb57563, roughness: 0.52 },
  bolus: { layer: 'sistema_digestivo', color: 0xf4c44e, roughness: 0.35, emissive: 0x7c510a, emissiveIntensity: 0.45 },
  bile_particle: { layer: 'sistema_digestivo', color: 0x70d46a, roughness: 0.3, emissive: 0x1c6920, emissiveIntensity: 0.5 },

  trachea_cartilage: { layer: 'sistema_respiratorio', color: 0xc7dce3, roughness: 0.46 },
  bronchi: { layer: 'sistema_respiratorio', color: 0xb78898, roughness: 0.52 },
  lung: { layer: 'sistema_respiratorio', color: 0xd98c9a, roughness: 0.58 },
  diaphragm: { layer: 'sistema_respiratorio', color: 0xa44b4d, roughness: 0.54 },
  alveoli_wall: { layer: 'sistema_respiratorio', color: 0xebb0ba, roughness: 0.48, opacity: 0.85 },
  oxygen_particle: { layer: 'sistema_respiratorio', color: 0xff5a5f, roughness: 0.25, emissive: 0xa3161b, emissiveIntensity: 0.6 },
  co2_particle: { layer: 'sistema_respiratorio', color: 0x56a8ff, roughness: 0.25, emissive: 0x134b99, emissiveIntensity: 0.55 },

  heart_muscle: { layer: 'sistema_circulatorio', color: 0xb32632, roughness: 0.4, metalness: 0.05 },
  artery: { layer: 'sistema_circulatorio', color: 0xd9343e, roughness: 0.42, metalness: 0.05 },
  vein: { layer: 'sistema_circulatorio', color: 0x356cb8, roughness: 0.44, metalness: 0.05 },
  valve: { layer: 'sistema_circulatorio', color: 0xeed8cf, roughness: 0.46 },
  blood_oxygenated: { layer: 'sistema_circulatorio', color: 0xff4650, roughness: 0.24, emissive: 0x99121b, emissiveIntensity: 0.6 },
  blood_deoxygenated: { layer: 'sistema_circulatorio', color: 0x458cff, roughness: 0.24, emissive: 0x123e88, emissiveIntensity: 0.55 },

  brain_frontal: { layer: 'sistema_nervioso', color: 0xe6b6a5, roughness: 0.52 },
  brain_parietal: { layer: 'sistema_nervioso', color: 0xdfb1a6, roughness: 0.52 },
  brain_temporal: { layer: 'sistema_nervioso', color: 0xd7a89a, roughness: 0.52 },
  brain_occipital: { layer: 'sistema_nervioso', color: 0xd1a196, roughness: 0.52 },
  cerebellum: { layer: 'sistema_nervioso', color: 0xc58f85, roughness: 0.58 },
  brainstem: { layer: 'sistema_nervioso', color: 0xdac3a2, roughness: 0.5 },
  spinal_cord: { layer: 'sistema_nervioso', color: 0xf0d678, roughness: 0.44, emissive: 0x524008, emissiveIntensity: 0.16 },
  nerve: { layer: 'sistema_nervioso', color: 0xe8ca60, roughness: 0.46, emissive: 0x473808, emissiveIntensity: 0.12 },
  myelin: { layer: 'sistema_nervioso', color: 0xf4e8c4, roughness: 0.36 },
  neural_pulse: { layer: 'sistema_nervioso', color: 0xfff078, roughness: 0.18, emissive: 0xffcc22, emissiveIntensity: 0.95 },

  kidney: { layer: 'sistema_urinario', color: 0x8f4338, roughness: 0.42 },
  ureter: { layer: 'sistema_urinario', color: 0xd5a474, roughness: 0.48 },
  bladder: { layer: 'sistema_urinario', color: 0xc77d6b, roughness: 0.46 },
  urine_particle: { layer: 'sistema_urinario', color: 0xf2d156, roughness: 0.26, emissive: 0x7c610c, emissiveIntensity: 0.45 },
  nephron_tubule: { layer: 'sistema_urinario', color: 0xdeb277, roughness: 0.44 },

  xray_shell: { layer: 'piel', color: 0x4dd0e1, roughness: 0.25, emissive: 0x165e73, emissiveIntensity: 0.5, opacity: 0.16 },
  xray_bone: { layer: 'esqueleto', color: 0xb2ebf2, roughness: 0.3, emissive: 0x2c8da6, emissiveIntensity: 0.48, opacity: 0.65 },
  xray_organ: { layer: 'organos_internos', color: 0x64b5f6, roughness: 0.32, emissive: 0x1b5294, emissiveIntensity: 0.42, opacity: 0.52 },
  highlight_organ: {
    layer: 'organos_internos',
    color: 0x5eead4,
    roughness: 0.3,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.72,
    opacity: 1,
  },
};

export function createAnatomyMaterialBank(): AnatomyMaterialBank {
  const records = {} as Record<AnatomyMaterialKey, AnatomyMaterialRecord>;

  for (const key of Object.keys(MATERIAL_SPECS) as AnatomyMaterialKey[]) {
    const spec = MATERIAL_SPECS[key];
    const baseOpacity = spec.opacity ?? 1;
    const mat = new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: spec.roughness,
      metalness: spec.metalness ?? 0.03,
      emissive: spec.emissive ?? 0x000000,
      emissiveIntensity: spec.emissiveIntensity ?? 0,
      transparent: baseOpacity < 0.99,
      opacity: baseOpacity,
      depthWrite: baseOpacity >= 0.96,
      side: spec.side ?? THREE.FrontSide,
    });
    records[key] = {
      key,
      layer: spec.layer,
      material: mat,
      baseColorHex: spec.color,
      baseEmissiveHex: spec.emissive ?? 0x000000,
      baseEmissiveIntensity: spec.emissiveIntensity ?? 0,
      baseRoughness: spec.roughness,
      baseMetalness: spec.metalness ?? 0.03,
      baseOpacity,
    };
  }

  let isXRay = false;
  const layerOpacities: Partial<Record<AnatomyLayerId, number>> = {};

  function applyEffectiveMaterial(rec: AnatomyMaterialRecord) {
    if (rec.key === 'highlight_organ' || rec.key.startsWith('xray_')) return;
    const targetOpacity = layerOpacities[rec.layer] ?? rec.baseOpacity;

    if (isXRay) {
      if (rec.layer === 'piel' || rec.layer === 'tejido_adiposo') {
        rec.material.color.setHex(0x4bd6ea);
        rec.material.emissive.setHex(0x13596e);
        rec.material.emissiveIntensity = 0.55;
        rec.material.opacity = Math.min(0.22, Math.max(0.08, targetOpacity * 0.45));
      } else if (rec.layer === 'esqueleto') {
        rec.material.color.setHex(0xc8f4ff);
        rec.material.emissive.setHex(0x3a9eb8);
        rec.material.emissiveIntensity = 0.52;
        rec.material.opacity = Math.min(0.86, Math.max(0.25, targetOpacity * 0.85));
      } else {
        rec.material.color.setHex(0x6ec3ff);
        rec.material.emissive.setHex(0x1c5ea8);
        rec.material.emissiveIntensity = 0.44;
        rec.material.opacity = Math.min(0.68, Math.max(0.18, targetOpacity * 0.58));
      }
      rec.material.transparent = true;
      rec.material.depthWrite = false;
      rec.material.needsUpdate = false;
      return;
    }

    rec.material.color.setHex(rec.baseColorHex);
    rec.material.emissive.setHex(rec.baseEmissiveHex);
    rec.material.emissiveIntensity = rec.baseEmissiveIntensity;
    rec.material.opacity = targetOpacity;
    const isTransparent = targetOpacity < 0.985;
    if (rec.material.transparent !== isTransparent) {
      rec.material.transparent = isTransparent;
      rec.material.needsUpdate = true;
    }
    rec.material.depthWrite = targetOpacity >= 0.92;
  }

  return {
    records,
    get(key) {
      return records[key].material;
    },
    setSkinColor(hex: string) {
      const col = new THREE.Color(hex || '#d9b194');
      records.skin.baseColorHex = col.getHex();
      applyEffectiveMaterial(records.skin);
    },
    applyLayerOpacity(layer, opacity) {
      layerOpacities[layer] = Math.max(0, Math.min(1, opacity));
      for (const key of Object.keys(records) as AnatomyMaterialKey[]) {
        const rec = records[key];
        if (rec.layer === layer) {
          applyEffectiveMaterial(rec);
        }
      }
    },
    applyXRayMode(enabled) {
      if (isXRay === enabled) return;
      isXRay = enabled;
      for (const key of Object.keys(records) as AnatomyMaterialKey[]) {
        applyEffectiveMaterial(records[key]);
      }
    },
    applyClippingPlanes(planes) {
      for (const key of Object.keys(records) as AnatomyMaterialKey[]) {
        const mat = records[key].material;
        mat.clippingPlanes = planes.length > 0 ? planes : null;
        mat.clipShadows = planes.length > 0;
        mat.side = planes.length > 0 ? THREE.DoubleSide : MATERIAL_SPECS[key].side ?? THREE.FrontSide;
      }
    },
    dispose() {
      for (const key of Object.keys(records) as AnatomyMaterialKey[]) {
        records[key].material.dispose();
      }
    },
  };
}
