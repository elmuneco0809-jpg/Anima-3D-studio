/**
 * ComparativeAnatomy.ts
 * Dual-species 3D Comparative Anatomy Laboratory stage supporting side-by-side
 * comparisons across Humano + all 5 veterinary species (Perro, Gato, Caballo, Vaca, Gallina),
 * 8 focused anatomical comparisons, and explicit Real Relative Scale vs Normalized Scale.
 */

import * as THREE from 'three';
import {
  BUILTIN_ANATOMY_CHARACTERS,
  createDefaultAnatomyConfig,
  type AnatomyConfig,
  type AnatomyLayerId,
} from '../anatomy/AnatomyConfig';
import { buildHumanAnatomyRig, type AnatomyRigHandle } from '../anatomy/HumanAnatomyBuilder';
import { buildVeterinaryAnatomyRig, type VeterinaryRigHandle } from './AnimalAnatomyBuilder';
import { getComparativeSpeciesHeight } from './VeterinaryAnatomyCatalog';
import {
  createDefaultVeterinaryAnatomyConfig,
  createDefaultVeterinaryLayerMap,
  type ComparativeAnatomyConfig,
  type ComparativeFocusId,
  type ComparativeSpeciesId,
  type VeterinaryAnatomyConfig,
  type VeterinaryLayerId,
  type VeterinarySpeciesId,
} from './VeterinaryAnatomyConfig';

const NORMALIZED_TARGET_HEIGHT = 1.38; // meters — comfortable shared comparison height

interface ComparativeSpecimenSlot {
  species: ComparativeSpeciesId;
  holder: THREE.Group;
  humanRig?: AnatomyRigHandle;
  vetRig?: VeterinaryRigHandle;
  realHeight: number;
  realWidthSpan: number;
}

export interface ComparativeScaleInfo {
  leftRealHeightM: number;
  rightRealHeightM: number;
  leftAppliedScale: number;
  rightAppliedScale: number;
  separationMeters: number;
  framingHeightMeters: number;
  totalWidthMeters: number;
}

export interface ComparativeAnatomyStageHandle {
  root: THREE.Group;
  applyConfig: (config: ComparativeAnatomyConfig) => ComparativeScaleInfo;
  evaluateAt: (timeSec: number, config: ComparativeAnatomyConfig) => void;
  getSpecimenAnchors: () => {
    left: { species: ComparativeSpeciesId; worldPos: THREE.Vector3 };
    right: { species: ComparativeSpeciesId; worldPos: THREE.Vector3 };
  };
  dispose: () => void;
}

function buildHumanConfigForFocus(
  focus: ComparativeFocusId,
  viewStyle: ComparativeAnatomyConfig['viewStyle'],
): AnatomyConfig {
  const cfg = createDefaultAnatomyConfig();
  cfg.viewMode = viewStyle === 'rayos_x' ? 'rayos_x' : 'piel_transparente';
  cfg.animation.posture = 'respiracion_lenta';
  cfg.selectedOrganId = null;

  for (const k of Object.keys(cfg.layers) as AnatomyLayerId[]) {
    cfg.layers[k] = { visible: false, opacity: 0 };
  }
  const skinOp = viewStyle === 'solido' ? 0.25 : 0.12;
  cfg.layers.piel = { visible: true, opacity: skinOp };
  cfg.layers.esqueleto = { visible: true, opacity: 0.94 };

  switch (focus) {
    case 'esqueletos':
      cfg.selectedOrganId = 'columna_vertebral';
      break;
    case 'extremidades':
      cfg.selectedOrganId = 'femur';
      break;
    case 'craneos':
      cfg.selectedOrganId = 'craneo';
      break;
    case 'denticion':
      cfg.selectedOrganId = 'mandibula';
      break;
    case 'digestivo':
      cfg.layers.esqueleto = { visible: true, opacity: 0.34 };
      cfg.layers.organos_internos = { visible: true, opacity: 1 };
      cfg.layers.sistema_digestivo = { visible: true, opacity: 1 };
      cfg.selectedOrganId = 'estomago';
      break;
    case 'respiratorio':
      cfg.layers.esqueleto = { visible: true, opacity: 0.34 };
      cfg.layers.organos_internos = { visible: true, opacity: 1 };
      cfg.layers.sistema_respiratorio = { visible: true, opacity: 1 };
      cfg.selectedOrganId = 'pulmones';
      break;
    case 'corazones':
      cfg.layers.esqueleto = { visible: true, opacity: 0.3 };
      cfg.layers.organos_internos = { visible: true, opacity: 1 };
      cfg.layers.sistema_circulatorio = { visible: true, opacity: 1 };
      cfg.selectedOrganId = 'corazon';
      break;
    case 'cerebros':
      cfg.layers.esqueleto = { visible: true, opacity: 0.34 };
      cfg.layers.organos_internos = { visible: true, opacity: 1 };
      cfg.layers.sistema_nervioso = { visible: true, opacity: 1 };
      cfg.selectedOrganId = 'cerebro';
      break;
  }
  return cfg;
}

function buildVetConfigForFocus(
  species: VeterinarySpeciesId,
  focus: ComparativeFocusId,
  viewStyle: ComparativeAnatomyConfig['viewStyle'],
): VeterinaryAnatomyConfig {
  const cfg = createDefaultVeterinaryAnatomyConfig(species);
  cfg.viewMode = viewStyle === 'rayos_x' ? 'rayos_x' : 'transparencia_corporal';
  cfg.selectedOrganId = null;

  const layers = createDefaultVeterinaryLayerMap();
  for (const k of Object.keys(layers) as VeterinaryLayerId[]) {
    layers[k] = { visible: false, opacity: 0 };
  }
  const outerOp = viewStyle === 'solido' ? 0.26 : 0.12;
  layers.pelaje_plumaje = { visible: true, opacity: outerOp };
  layers.piel = { visible: true, opacity: outerOp * 0.7 };
  layers.esqueleto = { visible: true, opacity: 0.96 };

  switch (focus) {
    case 'esqueletos':
      cfg.selectedOrganId = 'columna_vertebral';
      break;
    case 'extremidades':
      cfg.selectedOrganId = species === 'gallina' ? 'alas_oseas' : species === 'caballo' ? 'casco_falanges' : 'extremidades_anteriores';
      break;
    case 'craneos':
      cfg.selectedOrganId = 'craneo';
      break;
    case 'denticion':
      cfg.selectedOrganId = species === 'gallina' ? 'pico_oseo' : 'mandibula';
      break;
    case 'digestivo':
      layers.esqueleto = { visible: true, opacity: 0.32 };
      layers.organos_internos = { visible: true, opacity: 1 };
      layers.sistema_digestivo = { visible: true, opacity: 1 };
      cfg.selectedOrganId =
        species === 'vaca'
          ? 'rumen'
          : species === 'gallina'
            ? 'molleja'
            : species === 'caballo'
              ? 'ciego_desarrollado'
              : 'estomago';
      break;
    case 'respiratorio':
      layers.esqueleto = { visible: true, opacity: 0.32 };
      layers.organos_internos = { visible: true, opacity: 1 };
      layers.sistema_respiratorio = { visible: true, opacity: 1 };
      cfg.selectedOrganId = species === 'gallina' ? 'sacos_aereos' : 'pulmones';
      break;
    case 'corazones':
      layers.esqueleto = { visible: true, opacity: 0.3 };
      layers.organos_internos = { visible: true, opacity: 1 };
      layers.sistema_circulatorio = { visible: true, opacity: 1 };
      cfg.selectedOrganId = 'corazon';
      break;
    case 'cerebros':
      layers.esqueleto = { visible: true, opacity: 0.32 };
      layers.organos_internos = { visible: true, opacity: 1 };
      layers.sistema_nervioso = { visible: true, opacity: 1 };
      cfg.selectedOrganId = 'cerebro';
      break;
  }

  cfg.layers = layers;
  return cfg;
}

function getComparativeRealSpan(species: ComparativeSpeciesId): number {
  if (species === 'humano') return 0.68;
  switch (species) {
    case 'caballo':
      return 2.28;
    case 'vaca':
      return 2.18;
    case 'perro':
      return 0.96;
    case 'gato':
      return 0.56;
    case 'gallina':
      return 0.44;
  }
}

export function computeComparativeScales(
  leftSpecies: ComparativeSpeciesId,
  rightSpecies: ComparativeSpeciesId,
  scaleMode: ComparativeAnatomyConfig['scaleMode'],
): ComparativeScaleInfo {
  const leftRealHeightM = getComparativeSpeciesHeight(leftSpecies);
  const rightRealHeightM = getComparativeSpeciesHeight(rightSpecies);
  const leftSpan = getComparativeRealSpan(leftSpecies);
  const rightSpan = getComparativeRealSpan(rightSpecies);

  // In normalized mode, match height cleanly while capping long quadrupeds so they don't overshoot horizontally
  const normScale = (sp: ComparativeSpeciesId, h: number, span: number) => {
    const byHeight = NORMALIZED_TARGET_HEIGHT / h;
    if (sp === 'humano') return byHeight;
    const maxBySpan = 1.55 / Math.max(0.4, span);
    const maxByHead = 1.15 / h; // quadruped head sits ~1.35x above shoulder height
    return Math.min(byHeight, maxBySpan, maxByHead);
  };

  const leftAppliedScale =
    scaleMode === 'normalizada' ? normScale(leftSpecies, leftRealHeightM, leftSpan) : 1.0;
  const rightAppliedScale =
    scaleMode === 'normalizada' ? normScale(rightSpecies, rightRealHeightM, rightSpan) : 1.0;

  const leftVisH = leftRealHeightM * leftAppliedScale * (leftSpecies === 'humano' ? 1.0 : 1.32);
  const rightVisH = rightRealHeightM * rightAppliedScale * (rightSpecies === 'humano' ? 1.0 : 1.32);
  const framingHeightMeters = Math.max(leftVisH, rightVisH);

  const leftVisW = leftSpan * leftAppliedScale;
  const rightVisW = rightSpan * rightAppliedScale;
  const separationMeters = Math.max(0.95, (leftVisW + rightVisW) * 0.56 + 0.42);
  const totalWidthMeters = separationMeters + (leftVisW + rightVisW) * 0.6;

  return {
    leftRealHeightM,
    rightRealHeightM,
    leftAppliedScale,
    rightAppliedScale,
    separationMeters,
    framingHeightMeters,
    totalWidthMeters,
  };
}

export function buildComparativeAnatomyStage(
  initialConfig: ComparativeAnatomyConfig,
): ComparativeAnatomyStageHandle {
  const root = new THREE.Group();
  root.name = 'comparative_anatomy_stage';

  let leftSlot: ComparativeSpecimenSlot | null = null;
  let rightSlot: ComparativeSpecimenSlot | null = null;
  let lastLeftHumanCfg: AnatomyConfig | null = null;
  let lastRightHumanCfg: AnatomyConfig | null = null;
  let lastLeftVetCfg: VeterinaryAnatomyConfig | null = null;
  let lastRightVetCfg: VeterinaryAnatomyConfig | null = null;
  let lastScaleInfo: ComparativeScaleInfo = computeComparativeScales(
    initialConfig.leftSpecies,
    initialConfig.rightSpecies,
    initialConfig.scaleMode,
  );

  // Clean reference height bar pedestal markers under left & right specimens
  const discGeo = new THREE.CylinderGeometry(0.45, 0.48, 0.024, 28);
  const leftDiscMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
  const rightDiscMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
  const leftDisc = new THREE.Mesh(discGeo, leftDiscMat);
  leftDisc.position.set(-0.85, -0.012, 0);
  const rightDisc = new THREE.Mesh(discGeo, rightDiscMat);
  rightDisc.position.set(0.85, -0.012, 0);
  root.add(leftDisc, rightDisc);

  function disposeSlot(slot: ComparativeSpecimenSlot | null) {
    if (!slot) return;
    root.remove(slot.holder);
    slot.humanRig?.dispose();
    slot.vetRig?.dispose();
  }

  function createSlot(
    species: ComparativeSpeciesId,
    quality: ComparativeAnatomyConfig['quality'],
    isRightSide: boolean,
  ): ComparativeSpecimenSlot {
    const holder = new THREE.Group();
    holder.name = `comparative_slot_${species}_${isRightSide ? 'R' : 'L'}`;
    if (species === 'humano') {
      const humanRig = buildHumanAnatomyRig(quality);
      // Slight 3/4 turn inward for clear comparative silhouette
      humanRig.root.rotation.y = isRightSide ? -0.25 : 0.25;
      holder.add(humanRig.root);
      root.add(holder);
      return {
        species,
        holder,
        humanRig,
        realHeight: 1.75,
        realWidthSpan: 0.65,
      };
    } else {
      const vetRig = buildVeterinaryAnatomyRig(species, quality, false);
      // Turn quadrupeds/birds cleanly in lateral profile facing slightly toward center!
      vetRig.root.rotation.y = isRightSide ? -Math.PI * 0.44 : Math.PI * 0.44;
      holder.add(vetRig.root);
      root.add(holder);
      return {
        species,
        holder,
        vetRig,
        realHeight: vetRig.build.heightMeters,
        realWidthSpan: vetRig.build.bodyLengthMeters,
      };
    }
  }

  function applyConfig(config: ComparativeAnatomyConfig): ComparativeScaleInfo {
    if (!leftSlot || leftSlot.species !== config.leftSpecies) {
      disposeSlot(leftSlot);
      leftSlot = createSlot(config.leftSpecies, config.quality, false);
    }
    if (!rightSlot || rightSlot.species !== config.rightSpecies) {
      disposeSlot(rightSlot);
      rightSlot = createSlot(config.rightSpecies, config.quality, true);
    }

    const scaleInfo = computeComparativeScales(
      config.leftSpecies,
      config.rightSpecies,
      config.scaleMode,
    );
    lastScaleInfo = scaleInfo;

    const halfSep = scaleInfo.separationMeters * 0.52;
    leftSlot.holder.scale.setScalar(scaleInfo.leftAppliedScale);
    rightSlot.holder.scale.setScalar(scaleInfo.rightAppliedScale);

    leftSlot.holder.position.set(-halfSep, 0, 0);
    rightSlot.holder.position.set(halfSep, 0, 0);

    leftDisc.position.set(leftSlot.holder.position.x, -0.012, 0);
    rightDisc.position.set(rightSlot.holder.position.x, -0.012, 0);
    const isDark = config.viewStyle === 'rayos_x';
    leftDiscMat.color.setHex(isDark ? 0x1e293b : 0xcbd5e1);
    rightDiscMat.color.setHex(isDark ? 0x1e293b : 0xcbd5e1);

    const refHumanChar = BUILTIN_ANATOMY_CHARACTERS[0];

    if (leftSlot.humanRig) {
      lastLeftHumanCfg = buildHumanConfigForFocus(config.focus, config.viewStyle);
      lastLeftVetCfg = null;
      leftSlot.humanRig.applyConfig(lastLeftHumanCfg, refHumanChar);
    } else if (leftSlot.vetRig) {
      lastLeftVetCfg = buildVetConfigForFocus(leftSlot.species as VeterinarySpeciesId, config.focus, config.viewStyle);
      lastLeftHumanCfg = null;
      leftSlot.vetRig.applyConfig(lastLeftVetCfg);
    }

    if (rightSlot.humanRig) {
      lastRightHumanCfg = buildHumanConfigForFocus(config.focus, config.viewStyle);
      lastRightVetCfg = null;
      rightSlot.humanRig.applyConfig(lastRightHumanCfg, refHumanChar);
    } else if (rightSlot.vetRig) {
      lastRightVetCfg = buildVetConfigForFocus(rightSlot.species as VeterinarySpeciesId, config.focus, config.viewStyle);
      lastRightHumanCfg = null;
      rightSlot.vetRig.applyConfig(lastRightVetCfg);
    }

    return scaleInfo;
  }

  function evaluateAt(timeSec: number, config: ComparativeAnatomyConfig) {
    if (leftSlot?.humanRig && lastLeftHumanCfg) {
      leftSlot.humanRig.evaluateAt(timeSec, lastLeftHumanCfg);
    } else if (leftSlot?.vetRig && lastLeftVetCfg) {
      leftSlot.vetRig.evaluateAt(timeSec, lastLeftVetCfg);
    }

    if (rightSlot?.humanRig && lastRightHumanCfg) {
      rightSlot.humanRig.evaluateAt(timeSec, lastRightHumanCfg);
    } else if (rightSlot?.vetRig && lastRightVetCfg) {
      rightSlot.vetRig.evaluateAt(timeSec, lastRightVetCfg);
    }
    void config;
  }

  function getSpecimenAnchors() {
    const lx = leftSlot?.holder.position.x ?? -0.8;
    const rx = rightSlot?.holder.position.x ?? 0.8;
    const lh =
      (leftSlot?.realHeight ?? 1.4) *
      lastScaleInfo.leftAppliedScale *
      (leftSlot?.species === 'humano' ? 1.04 : 1.38);
    const rh =
      (rightSlot?.realHeight ?? 1.4) *
      lastScaleInfo.rightAppliedScale *
      (rightSlot?.species === 'humano' ? 1.04 : 1.38);
    return {
      left: {
        species: leftSlot?.species ?? 'humano',
        worldPos: new THREE.Vector3(lx, lh + 0.08, 0),
      },
      right: {
        species: rightSlot?.species ?? 'gato',
        worldPos: new THREE.Vector3(rx, rh + 0.08, 0),
      },
    };
  }

  function dispose() {
    disposeSlot(leftSlot);
    disposeSlot(rightSlot);
    leftSlot = null;
    rightSlot = null;
    discGeo.dispose();
    leftDiscMat.dispose();
    rightDiscMat.dispose();
  }

  // Build initial pair immediately
  applyConfig(initialConfig);

  return {
    root,
    applyConfig,
    evaluateAt,
    getSpecimenAnchors,
    dispose,
  };
}
