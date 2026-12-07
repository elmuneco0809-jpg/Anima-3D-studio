import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { HumanBodyProportions } from '../characters/characterConfig';
import {
  WARDROBE_SLOTS,
  type OutfitConfig,
  type PortableLogoAsset,
  type WardrobeSlotEntry,
  type WardrobeSlotId,
} from './outfitConfig';
import {
  getWardrobeGlassMaterial,
  getWardrobeInkMaterial,
  getWardrobeLogoMaterial,
  getWardrobeMaterial,
} from './wardrobeMaterials';
import {
  buildHistoricalWardrobeSlot,
  isHistoricalWardrobeItemId,
} from '../civilizations';

export interface WardrobeAnchorMap {
  head: THREE.Object3D;
  pelvis: THREE.Object3D;
  torso: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  forearmL: THREE.Object3D;
  forearmR: THREE.Object3D;
  handL: THREE.Object3D;
  handR: THREE.Object3D;
  upperLegL: THREE.Object3D;
  upperLegR: THREE.Object3D;
  lowerLegL: THREE.Object3D;
  lowerLegR: THREE.Object3D;
  footL: THREE.Object3D;
  footR: THREE.Object3D;
}

export interface WardrobeCoverageState {
  coversTorsoInner: boolean;
  coversTorsoOuter: boolean;
  coversWaist: boolean;
  coversLegs: boolean;
  coversFeet: boolean;
  coversHands: boolean;
  coversHead: boolean;
  coversFace: boolean;
  coversNeck: boolean;
}

export interface WardrobeRigConfig {
  rigKind: 'custom' | 'pedro';
  proportions: HumanBodyProportions;
  anchors: WardrobeAnchorMap;
  initialOutline: boolean;
  castShadow: boolean;
  /** Optional local coordinate offsets per anchor (used to calibrate Pedro's rig). */
  offsets?: {
    headY?: number;
    torsoBaseY?: number;
    waistY?: number;
    backZOffset?: number;
    armAxis?: 'down-y' | 'side-x';
    armUpperScale?: number;
    armForeScale?: number;
    handOffsetX?: number;
    handOffsetY?: number;
    legMode?: 'normalized-y' | 'world-height';
    legUpperY?: number;
    legLowerY?: number;
    footBottomY?: number;
  };
  onCoverageChange?: (coverage: WardrobeCoverageState) => void;
}

export interface WardrobeRigController {
  applyOutfit: (outfit: OutfitConfig | null) => WardrobeCoverageState;
  setOutline: (enabled: boolean) => void;
  updateDynamicParts: (sitW: number, walkW: number, runW: number, gait: number) => void;
  getEquippedSlotIds: () => WardrobeSlotId[];
  dispose: () => void;
}

type SharedGeoKind =
  | 'box'
  | 'plank'
  | 'round'
  | 'disk'
  | 'cone'
  | 'ring'
  | 'arc'
  | 'plane'
  | 'capsule';

let sharedGeos: Record<SharedGeoKind, THREE.BufferGeometry> | null = null;

function getSharedGeos(): Record<SharedGeoKind, THREE.BufferGeometry> {
  if (sharedGeos) return sharedGeos;
  sharedGeos = {
    box: new RoundedBoxGeometry(1, 1, 1, 1, 0.1),
    plank: new THREE.BoxGeometry(1, 1, 1),
    round: new THREE.SphereGeometry(0.5, 16, 12),
    disk: new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
    cone: new THREE.ConeGeometry(0.5, 1, 16),
    ring: new THREE.TorusGeometry(0.38, 0.08, 8, 24),
    arc: new THREE.TorusGeometry(0.42, 0.065, 8, 18, Math.PI * 1.15),
    plane: new THREE.PlaneGeometry(1, 1),
    capsule: new THREE.CapsuleGeometry(0.35, 0.3, 6, 12),
  };
  return sharedGeos;
}

interface BuiltSlotRecord {
  signature: string;
  nodes: THREE.Object3D[];
  outlines: THREE.Mesh[];
  skirtPanels: THREE.Object3D[];
  backPacks: THREE.Object3D[];
}

function serializeSlotSignature(
  entry: WardrobeSlotEntry | undefined,
  customLogos: Record<string, PortableLogoAsset>
): string {
  if (!entry || !entry.visible) return '';
  const logoData =
    entry.logo?.logoId === 'custom' && entry.logo.customLogoId
      ? customLogos[entry.logo.customLogoId]?.dataUrl.slice(-24) ?? ''
      : '';
  return JSON.stringify([
    entry.itemId,
    entry.primaryColor,
    entry.secondaryColor,
    entry.material,
    entry.size,
    entry.length,
    entry.visible,
    entry.anchorPoint,
    entry.condition,
    Math.round(entry.conditionIntensity * 20),
    entry.logo?.logoId ?? 'ninguno',
    entry.logo?.placement ?? '',
    entry.logo?.scale ?? 1,
    logoData,
  ]);
}

function darkenHex(hex: string, factor = 0.78): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

/**
 * Reusable incremental 3D Wardrobe Controller for ANIMA 3D Studio & Pedro Visualizador 3D.
 * Mounts ONLY equipped slots directly to skeletal joints, reuses shared geometries & materials,
 * and swaps individual slots without reconstructing the character rig or resetting animations.
 */
export function createWardrobeRigController(config: WardrobeRigConfig): WardrobeRigController {
  const geos = getSharedGeos();
  const inkMat = getWardrobeInkMaterial();
  const glassMat = getWardrobeGlassMaterial();
  const props = config.proportions;
  const neckR = props.headW * 0.19;
  const off = config.offsets ?? {};
  const isPedro = config.rigKind === 'pedro';
  const armAxis = off.armAxis ?? 'down-y';
  const legMode = off.legMode ?? 'normalized-y';

  let outlineEnabled = config.initialOutline;
  const mountedBySlot = new Map<WardrobeSlotId, BuiltSlotRecord>();

  const makePart = (
    parent: THREE.Object3D,
    record: BuiltSlotRecord,
    params: {
      geo?: SharedGeoKind;
      at?: [number, number, number];
      size: [number, number, number];
      rot?: [number, number, number];
      mat: THREE.Material;
      outline?: boolean;
      name?: string;
    }
  ): THREE.Group => {
    const g = new THREE.Group();
    if (params.name) g.name = params.name;
    const at = params.at ?? [0, 0, 0];
    g.position.set(at[0], at[1], at[2]);
    if (params.rot) g.rotation.set(params.rot[0], params.rot[1], params.rot[2]);

    const geometry = geos[params.geo ?? 'box'];
    const mesh = new THREE.Mesh(geometry, params.mat);
    mesh.scale.set(params.size[0], params.size[1], params.size[2]);
    mesh.castShadow = config.castShadow;
    mesh.receiveShadow = true;
    g.add(mesh);

    if (params.outline) {
      const shell = new THREE.Mesh(geometry, inkMat);
      shell.scale.set(
        params.size[0] + Math.min(0.008, params.size[0] * 0.085),
        params.size[1] + Math.min(0.008, params.size[1] * 0.085),
        params.size[2] + Math.min(0.008, params.size[2] * 0.085)
      );
      shell.visible = outlineEnabled;
      record.outlines.push(shell);
      g.add(shell);
    }

    parent.add(g);
    return g;
  };

  /** Adds lightweight 3D fray/tear patches when condition === 'rota'. */
  const addTearGeometry = (
    parent: THREE.Object3D,
    record: BuiltSlotRecord,
    width: number,
    height: number,
    depth: number,
    centerY: number,
    entry: WardrobeSlotEntry
  ) => {
    if (entry.condition !== 'rota' || entry.conditionIntensity < 0.15) return;
    const darkTear = getWardrobeMaterial({
      color: '#251d1a',
      materialId: 'algodon',
      condition: 'nueva',
      conditionIntensity: 0,
    });
    const frayMat = getWardrobeMaterial({
      color: darkenHex(entry.primaryColor, 0.85),
      materialId: entry.material,
      condition: 'desgastada',
      conditionIntensity: 0.7,
    });
    const count = entry.conditionIntensity > 0.6 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const y = centerY + (i - 0.6) * height * 0.22;
      const x = side * width * 0.22;
      makePart(parent, record, {
        geo: 'plank',
        at: [x, y, depth * 0.51],
        size: [width * (0.2 + 0.1 * entry.conditionIntensity), 0.014, 0.008],
        rot: [0, 0, side * 0.28],
        mat: darkTear,
      });
      makePart(parent, record, {
        geo: 'plank',
        at: [x + side * 0.01, y - 0.016, depth * 0.525],
        size: [width * 0.12, 0.022, 0.006],
        rot: [0.22, 0, -side * 0.35],
        mat: frayMat,
      });
    }
  };

  const attachLogoDecal = (
    parent: THREE.Object3D,
    record: BuiltSlotRecord,
    entry: WardrobeSlotEntry,
    customLogos: Record<string, PortableLogoAsset>,
    coords: {
      pos: [number, number, number];
      rot?: [number, number, number];
      baseSize: number;
    }
  ) => {
    if (!entry.logo || entry.logo.logoId === 'ninguno') return;
    const customAsset =
      entry.logo.logoId === 'custom' && entry.logo.customLogoId
        ? customLogos[entry.logo.customLogoId]
        : undefined;
    const logoMat = getWardrobeLogoMaterial(entry.logo.logoId, customAsset);
    if (!logoMat) return;
    const s = coords.baseSize * (entry.logo.scale || 1);
    const decal = new THREE.Mesh(geos.plane, logoMat);
    decal.name = `Logo_${entry.logo.logoId}`;
    decal.position.set(coords.pos[0], coords.pos[1], coords.pos[2]);
    if (coords.rot) decal.rotation.set(coords.rot[0], coords.rot[1], coords.rot[2]);
    decal.scale.set(s, s, 1);
    decal.renderOrder = 2;
    parent.add(decal);
  };

  const createSlotRoot = (anchor: THREE.Object3D, slot: WardrobeSlotId, suffix: string, record: BuiltSlotRecord): THREE.Group => {
    const g = new THREE.Group();
    g.name = `Wardrobe_${slot}_${suffix}`;
    anchor.add(g);
    record.nodes.push(g);
    return g;
  };

  /** Helper to place sleeve segments on left/right arms respecting both CustomHuman (down-y) and Pedro (side-x) axes. */
  const addSleeveSegment = (
    side: -1 | 1,
    segment: 'upper' | 'forearm',
    fraction: number,
    radiusMult: number,
    mat: THREE.Material,
    cuffMat: THREE.Material | null,
    slot: WardrobeSlotId,
    record: BuiltSlotRecord
  ) => {
    const anchor =
      segment === 'upper'
        ? side < 0
          ? config.anchors.armL
          : config.anchors.armR
        : side < 0
          ? config.anchors.forearmL
          : config.anchors.forearmR;

    const root = createSlotRoot(anchor, slot, `${segment}_${side < 0 ? 'L' : 'R'}`, record);
    const armThick = (segment === 'upper' ? props.armThickness : props.armThickness * 0.88) * radiusMult;

    if (armAxis === 'side-x') {
      // Pedro T-pose arms extend along +/- X (left = +X, right = -X in PedroCharacter.ts! Check signs: side = -1 -> L (+X), side = +1 -> R (-X))
      const dirX = side < 0 ? 1 : -1;
      const segLen =
        (segment === 'upper' ? props.upperArmLen : props.forearmLen) *
        (segment === 'upper' ? off.armUpperScale ?? 1 : off.armForeScale ?? 1) *
        fraction;
      makePart(root, record, {
        geo: 'disk',
        at: [dirX * segLen * 0.5, 0, 0],
        size: [armThick * 1.12, segLen * 1.04, armThick * 1.12],
        rot: [0, 0, Math.PI / 2],
        mat,
        outline: !isPedro,
      });
      if (cuffMat) {
        makePart(root, record, {
          geo: 'disk',
          at: [dirX * segLen * 0.94, 0, 0],
          size: [armThick * 1.2, Math.max(0.025, segLen * 0.16), armThick * 1.2],
          rot: [0, 0, Math.PI / 2],
          mat: cuffMat,
        });
      }
    } else {
      // CustomHuman arms extend downward along -Y
      const segLen = (segment === 'upper' ? props.upperArmLen : props.forearmLen) * fraction;
      if (segment === 'upper') {
        // Matching rounded shoulder cap so sleeves blend cleanly over the shoulder joint
        makePart(root, record, {
          geo: 'round',
          at: [0, 0, 0],
          size: [armThick * 1.18, armThick * 1.12, armThick * 1.18],
          mat,
          outline: true,
        });
      }
      makePart(root, record, {
        geo: 'box',
        at: [0, -segLen * 0.5, 0],
        size: [armThick, segLen * 1.04, armThick],
        mat,
        outline: true,
      });
      if (cuffMat) {
        makePart(root, record, {
          geo: 'box',
          at: [0, -segLen * 0.92, 0],
          size: [armThick * 1.1, Math.max(0.024, segLen * 0.16), armThick * 1.1],
          mat: cuffMat,
        });
      }
    }
  };

  // ── SLOT BUILDERS ──────────────────────────────────────────────────────────

  const buildHeadSlot = (
    entry: WardrobeSlotEntry,
    customLogos: Record<string, PortableLogoAsset>,
    record: BuiltSlotRecord
  ) => {
    const root = createSlotRoot(config.anchors.head, 'cabeza', entry.itemId, record);
    const hw = props.headW * entry.size;
    const hh = props.headH * entry.size;
    const hd = props.headD * entry.size;
    const yOff = off.headY ?? 0;
    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      secondaryColor: entry.secondaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    if (entry.itemId === 'casco_construccion') {
      // Hard hat: dome + reinforced center crest + front brim + rear lip
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.34, 0],
        size: [hw * 1.24, hh * 0.62, hd * 1.26],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.58, 0],
        size: [hw * 0.24, hh * 0.22, hd * 1.12],
        mat: mat2,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.22, hd * 0.06],
        size: [hw * 1.38, 0.024, hd * 1.46],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.22, hd * 0.64],
        size: [hw * 0.94, 0.024, hd * 0.36],
        rot: [0.1, 0, 0],
        mat: mat1,
      });
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [0, yOff + hh * 0.42, hd * 0.65],
        baseSize: hw * 0.34,
      });
    } else if (entry.itemId === 'casco_bombero') {
      // Firefighter helmet: tall shell + high crest + wide rear neck guard + brass front shield + clear visor
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.36, -hd * 0.02],
        size: [hw * 1.26, hh * 0.66, hd * 1.28],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.64, -hd * 0.02],
        size: [hw * 0.2, hh * 0.24, hd * 1.18],
        mat: mat1,
        outline: !isPedro,
      });
      // Extended brim & rear neck guard
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.2, -hd * 0.14],
        size: [hw * 1.48, 0.026, hd * 1.72],
        rot: [-0.14, 0, 0],
        mat: mat1,
        outline: !isPedro,
      });
      // Front badge shield
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.44, hd * 0.62],
        size: [hw * 0.42, hh * 0.34, 0.024],
        rot: [-0.18, 0, 0],
        mat: mat2,
        outline: !isPedro,
      });
      // Clear protective visor
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.1, hd * 0.64],
        size: [hw * 0.92, hh * 0.26, 0.018],
        mat: glassMat,
      });
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [0, yOff + hh * 0.44, hd * 0.655],
        rot: [-0.18, 0, 0],
        baseSize: hw * 0.34,
      });
    } else if (entry.itemId === 'gorra_policia') {
      // Peaked officer cap with crown, band, shiny visor & gold emblem
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.44, -hd * 0.02],
        size: [hw * 1.24, hh * 0.34, hd * 1.24],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.29, 0],
        size: [hw * 1.14, hh * 0.14, hd * 1.14],
        mat: mat2,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.24, hd * 0.56],
        size: [hw * 0.94, 0.02, hd * 0.52],
        rot: [0.18, 0, 0],
        mat: getWardrobeMaterial({
          color: '#181c24',
          materialId: 'cuero',
          condition: entry.condition,
          conditionIntensity: entry.conditionIntensity,
        }),
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.45, hd * 0.6],
        size: [hw * 0.24, hh * 0.22, 0.025],
        mat: mat2,
      });
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [0, yOff + hh * 0.45, hd * 0.63],
        baseSize: hw * 0.28,
      });
    } else if (entry.itemId === 'casco_militar') {
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.3, -hd * 0.04],
        size: [hw * 1.28, hh * 0.72, hd * 1.3],
        mat: getWardrobeMaterial({
          color: entry.primaryColor,
          secondaryColor: entry.secondaryColor,
          materialId: entry.material,
          condition: entry.condition,
          conditionIntensity: entry.conditionIntensity,
          pattern: 'camo',
        }),
        outline: !isPedro,
      });
      // Strap & mount
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.32, hd * 0.63],
        size: [hw * 0.26, hh * 0.16, 0.032],
        mat: mat2,
      });
    } else if (entry.itemId === 'gorro_cirujano') {
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.34, -hd * 0.02],
        size: [hw * 1.18, hh * 0.56, hd * 1.2],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.24, -hd * 0.02],
        size: [hw * 1.19, hh * 0.12, hd * 1.21],
        mat: mat2,
      });
    } else if (entry.itemId === 'gorro_chef') {
      // Classic pleated toque blanche
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.38, 0],
        size: [hw * 1.16, hh * 0.36, hd * 1.16],
        mat: mat1,
        outline: !isPedro,
      });
      for (const [ox, oz] of [
        [0, 0],
        [-0.26, 0.18],
        [0.26, 0.18],
        [-0.22, -0.22],
        [0.22, -0.22],
      ]) {
        makePart(root, record, {
          geo: 'round',
          at: [ox * hw, yOff + hh * 0.76 * entry.length, oz * hd],
          size: [hw * 0.72, hh * 0.54 * entry.length, hd * 0.72],
          mat: mat1,
          outline: !isPedro,
        });
      }
    } else if (entry.itemId === 'sombrero_explorador') {
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.34, 0],
        size: [hw * 2.02, 0.024, hd * 2.02],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.55, 0],
        size: [hw * 1.12, hh * 0.44, hd * 1.12],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.4, 0],
        size: [hw * 1.16, hh * 0.1, hd * 1.16],
        mat: mat2,
      });
    } else if (entry.itemId === 'gorro_invierno') {
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.36, -hd * 0.02],
        size: [hw * 1.18, hh * 0.62, hd * 1.18],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.24, -hd * 0.02],
        size: [hw * 1.24, hh * 0.18, hd * 1.24],
        mat: mat2,
        outline: !isPedro,
      });
      // Pom-pom
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.72, -hd * 0.04],
        size: [hw * 0.34, hw * 0.34, hw * 0.34],
        mat: mat2,
        outline: !isPedro,
      });
    } else if (entry.itemId === 'capucha_impermeable') {
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.12, -hd * 0.12],
        size: [hw * 1.38, hh * 1.22, hd * 1.28],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.5, hd * 0.46],
        size: [hw * 1.06, 0.03, hd * 0.34],
        rot: [0.22, 0, 0],
        mat: mat2,
      });
    } else if (entry.itemId === 'banda_deportiva') {
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.28, 0],
        size: [hw * 1.14, hh * 0.18, hd * 1.14],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'disk',
        at: [0, yOff + hh * 0.28, 0],
        size: [hw * 1.16, hh * 0.055, hd * 1.16],
        mat: mat2,
      });
    } else {
      // Baseball / Telecom Cap ('gorra' | 'gorra_telecom')
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.34, -hd * 0.02],
        size: [hw * 1.18, hh * 0.58, hd * 1.18],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.26, hd * 0.58],
        size: [hw * 0.96, 0.024, hd * 0.58],
        rot: [0.12, 0, 0],
        mat: mat2,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'round',
        at: [0, yOff + hh * 0.64, -hd * 0.02],
        size: [0.026, 0.016, 0.026],
        mat: mat2,
      });
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [0, yOff + hh * 0.42, hd * 0.6],
        baseSize: hw * 0.36,
      });
    }
  };

  const buildFaceSlot = (entry: WardrobeSlotEntry, record: BuiltSlotRecord) => {
    const root = createSlotRoot(config.anchors.head, 'rostro', entry.itemId, record);
    const hw = props.headW * entry.size;
    const hh = props.headH * entry.size;
    const hd = props.headD * entry.size;
    const yOff = off.headY ?? 0;
    const frontZ = hd * 0.51;
    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    if (entry.itemId === 'cubrebocas') {
      // Surgical mask over nose & mouth + left/right ear loops
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff - hh * 0.14, frontZ + 0.018],
        size: [hw * 0.62, hh * 0.34, 0.028],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'plank',
        at: [0, yOff - hh * 0.01, frontZ + 0.024],
        size: [hw * 0.38, 0.01, 0.014],
        mat: mat2,
      });
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'plank',
          at: [side * hw * 0.44, yOff - hh * 0.12, hd * 0.22],
          size: [0.01, 0.01, hd * 0.56],
          rot: [0, side * 0.24, 0],
          mat: mat2,
        });
      }
    } else if (entry.itemId === 'lentes_proteccion') {
      // Wrap-around clear safety goggles with brow bar & side shields
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.07, frontZ + 0.026],
        size: [hw * 0.86, hh * 0.24, 0.02],
        mat: glassMat,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.19, frontZ + 0.024],
        size: [hw * 0.9, 0.02, 0.032],
        mat: mat1,
      });
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'plank',
          at: [side * hw * 0.48, yOff + hh * 0.08, hd * 0.22],
          size: [0.014, hh * 0.16, hd * 0.58],
          mat: mat1,
        });
      }
    } else if (entry.itemId === 'mascara_bombero') {
      // Respirator facepiece + twin filter canisters
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff - hh * 0.1, frontZ + 0.028],
        size: [hw * 0.66, hh * 0.4, 0.06],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, yOff + hh * 0.09, frontZ + 0.028],
        size: [hw * 0.78, hh * 0.22, 0.02],
        mat: glassMat,
      });
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'disk',
          at: [side * hw * 0.28, yOff - hh * 0.18, frontZ + 0.062],
          size: [hw * 0.22, 0.045, hw * 0.22],
          rot: [Math.PI / 2, 0, side * 0.3],
          mat: mat2,
        });
      }
    } else {
      // Classic glasses or sunglasses
      const isDark = entry.itemId === 'gafas_sol';
      const lensMat = isDark
        ? getWardrobeMaterial({
            color: entry.secondaryColor,
            materialId: 'impermeable',
            condition: 'nueva',
            conditionIntensity: 0,
          })
        : glassMat;
      const eyeX = hw * 0.21;
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'box',
          at: [side * eyeX, yOff + hh * 0.06, frontZ + 0.024],
          size: [hw * 0.34, hh * 0.2, 0.016],
          mat: mat1,
        });
        makePart(root, record, {
          geo: 'plank',
          at: [side * eyeX, yOff + hh * 0.06, frontZ + 0.028],
          size: [hw * 0.27, hh * 0.14, 0.012],
          mat: lensMat,
        });
        makePart(root, record, {
          geo: 'plank',
          at: [side * hw * 0.48, yOff + hh * 0.07, hd * 0.22],
          size: [0.012, 0.012, hd * 0.56],
          mat: mat1,
        });
      }
      makePart(root, record, {
        geo: 'plank',
        at: [0, yOff + hh * 0.08, frontZ + 0.024],
        size: [hw * 0.14, 0.014, 0.014],
        mat: mat1,
      });
    }
  };

  const buildNeckSlot = (entry: WardrobeSlotEntry, record: BuiltSlotRecord) => {
    const root = createSlotRoot(config.anchors.torso, 'cuello', entry.itemId, record);
    const baseY = off.torsoBaseY ?? 0;
    const neckY = baseY + props.torsoH * 0.94;
    const chestZ = props.chestD * 0.54;
    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: 'metalico',
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    if (entry.itemId === 'estetoscopio') {
      // Draped stethoscope tubing around neck + dual front tubes + metallic diaphragm chestpiece
      makePart(root, record, {
        geo: 'ring',
        at: [0, neckY - 0.01, 0],
        size: [neckR * 3.8 * entry.size, neckR * 3.6 * entry.size, 0.15],
        rot: [Math.PI / 2 + 0.22, 0, 0],
        mat: mat1,
        outline: !isPedro,
      });
      // Left & right draped front hoses
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'disk',
          at: [side * props.chestW * 0.23, neckY - props.torsoH * 0.23, chestZ + 0.015],
          size: [0.016, props.torsoH * 0.42 * entry.length, 0.016],
          rot: [0.08, 0, side * 0.1],
          mat: mat1,
        });
      }
      // Left metal bell / diaphragm chestpiece
      makePart(root, record, {
        geo: 'disk',
        at: [props.chestW * 0.22, neckY - props.torsoH * 0.44 * entry.length, chestZ + 0.025],
        size: [0.056 * entry.size, 0.018, 0.056 * entry.size],
        rot: [Math.PI / 2, 0, 0],
        mat: mat2,
        outline: !isPedro,
      });
      // Right binaural ear tips resting on chest
      makePart(root, record, {
        geo: 'disk',
        at: [-props.chestW * 0.22, neckY - props.torsoH * 0.42 * entry.length, chestZ + 0.024],
        size: [0.018, 0.052, 0.018],
        rot: [0, 0, 0.25],
        mat: mat2,
      });
    } else if (entry.itemId === 'corbata') {
      makePart(root, record, {
        geo: 'box',
        at: [0, neckY - 0.02, chestZ + 0.018],
        size: [0.045 * entry.size, 0.042, 0.024],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, neckY - props.torsoH * 0.32 * entry.length, chestZ + 0.022],
        size: [0.056 * entry.size, props.torsoH * 0.54 * entry.length, 0.018],
        mat: mat1,
        outline: !isPedro,
      });
    } else if (entry.itemId === 'bufanda') {
      makePart(root, record, {
        geo: 'disk',
        at: [0, neckY, 0],
        size: [neckR * 3.6 * entry.size, 0.085, neckR * 3.6 * entry.size],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [props.chestW * 0.16, neckY - props.torsoH * 0.28 * entry.length, chestZ + 0.032],
        size: [props.chestW * 0.22, props.torsoH * 0.44 * entry.length, 0.032],
        rot: [0, 0, -0.08],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [props.chestW * 0.16, neckY - props.torsoH * 0.48 * entry.length, chestZ + 0.034],
        size: [props.chestW * 0.23, 0.03, 0.034],
        mat: mat2,
      });
    } else if (entry.itemId === 'panuelo_explorador') {
      makePart(root, record, {
        geo: 'disk',
        at: [0, neckY - 0.01, 0],
        size: [neckR * 3.2 * entry.size, 0.055, neckR * 3.2 * entry.size],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'cone',
        at: [0, neckY - 0.09, chestZ + 0.018],
        size: [props.chestW * 0.34, 0.14 * entry.length, 0.035],
        rot: [Math.PI, 0, 0],
        mat: mat1,
        outline: !isPedro,
      });
    } else if (entry.itemId === 'gafete_identificacion') {
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'plank',
          at: [side * props.chestW * 0.12, neckY - props.torsoH * 0.18, chestZ + 0.018],
          size: [0.012, props.torsoH * 0.34, 0.008],
          rot: [0, 0, side * 0.28],
          mat: mat1,
        });
      }
      makePart(root, record, {
        geo: 'box',
        at: [0, neckY - props.torsoH * 0.37, chestZ + 0.025],
        size: [0.072 * entry.size, 0.095 * entry.size, 0.012],
        mat: mat2,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'plank',
        at: [0, neckY - props.torsoH * 0.34, chestZ + 0.032],
        size: [0.058 * entry.size, 0.024, 0.004],
        mat: mat1,
      });
    } else {
      // Silbato
      makePart(root, record, {
        geo: 'ring',
        at: [0, neckY - 0.08, chestZ * 0.55],
        size: [neckR * 3.2, props.torsoH * 0.34, 0.08],
        rot: [0.45, 0, 0],
        mat: mat1,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, neckY - props.torsoH * 0.28, chestZ + 0.026],
        size: [0.036, 0.026, 0.052],
        mat: mat2,
        outline: !isPedro,
      });
    }
  };

  const buildTorsoInnerSlot = (
    entry: WardrobeSlotEntry,
    customLogos: Record<string, PortableLogoAsset>,
    record: BuiltSlotRecord
  ) => {
    const root = createSlotRoot(config.anchors.torso, 'torso_interior', entry.itemId, record);
    const baseY = off.torsoBaseY ?? 0;
    const isPajama = entry.itemId === 'camisa_pijama';
    const isPlaid = entry.itemId === 'camisa_cuadros';
    const isTank = entry.itemId === 'camiseta_sin_mangas' || entry.itemId === 'top_vestido';
    const isLongSleeve =
      entry.itemId === 'camisa_formal' ||
      entry.itemId === 'camisa_pijama' ||
      entry.itemId === 'sueter_invierno' ||
      entry.itemId === 'camisa_cuadros';

    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      secondaryColor: entry.secondaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
      pattern: isPajama ? 'stripes_pajama' : isPlaid ? 'plaid' : 'none',
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    const wScale = 1.045 * entry.size;
    const dScale = 1.055 * entry.size;
    const lenScale = entry.length;

    // Lower torso & upper chest shell fitted cleanly to body proportions
    makePart(root, record, {
      geo: 'box',
      at: [0, baseY + props.torsoH * (0.34 - (lenScale - 1) * 0.14), 0],
      size: [props.waistW * wScale, props.torsoH * 0.58 * lenScale, props.torsoD * dScale],
      mat: mat1,
      outline: !isPedro,
    });
    makePart(root, record, {
      geo: 'box',
      at: [0, baseY + props.torsoH * 0.69, props.chestD * 0.04],
      size: [props.chestW * wScale, props.torsoH * 0.46, props.chestD * dScale],
      mat: mat1,
      outline: !isPedro,
    });

    // Collar / placket / stripes accents
    if (entry.itemId === 'polo_tecnico' || entry.itemId === 'camisa_formal' || entry.itemId === 'camisa_cuadros' || isPajama) {
      makePart(root, record, {
        geo: 'disk',
        at: [0, baseY + props.torsoH * 0.93, 0],
        size: [neckR * 2.9, 0.042, neckR * 2.9],
        mat: mat2,
      });
      makePart(root, record, {
        geo: 'plank',
        at: [0, baseY + props.torsoH * 0.56, props.chestD * 0.545 * entry.size],
        size: [0.026, props.torsoH * 0.66, 0.012],
        mat: mat2,
      });
    } else if (entry.itemId === 'filipina_medica') {
      // V-neck scrub collar & lower pockets
      makePart(root, record, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.86, props.chestD * 0.52 * entry.size],
        size: [props.chestW * 0.28, 0.06, 0.018],
        mat: mat2,
      });
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'box',
          at: [side * props.waistW * 0.26, baseY + props.torsoH * 0.24, props.torsoD * 0.54 * entry.size],
          size: [props.waistW * 0.28, props.torsoH * 0.18, 0.016],
          mat: mat2,
        });
      }
    } else if (entry.itemId === 'camiseta_deportiva') {
      // Athletic chest stripe
      makePart(root, record, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.62, props.chestD * 0.545 * entry.size],
        size: [props.chestW * wScale * 0.98, props.torsoH * 0.14, 0.014],
        mat: mat2,
      });
    } else if (entry.itemId === 'sueter_invierno') {
      // Ribbed hem & turtleneck
      makePart(root, record, {
        geo: 'disk',
        at: [0, baseY + props.torsoH * 0.96, 0],
        size: [neckR * 2.8, 0.08, neckR * 2.8],
        mat: mat2,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.08, 0],
        size: [props.waistW * (wScale + 0.02), 0.055, props.torsoD * (dScale + 0.02)],
        mat: mat2,
      });
    }

    // Articulated sleeves mounted directly onto upper arms (and forearms for long sleeves)
    if (!isTank) {
      for (const side of [-1, 1] as const) {
        addSleeveSegment(
          side,
          'upper',
          isLongSleeve ? 1.0 : 0.66,
          1.17 * entry.size,
          mat1,
          isLongSleeve ? null : mat2,
          'torso_interior',
          record
        );
        if (isLongSleeve) {
          addSleeveSegment(side, 'forearm', 0.92, 1.12 * entry.size, mat1, mat2, 'torso_interior', record);
        }
      }
    }

    addTearGeometry(root, record, props.chestW, props.torsoH, props.chestD * dScale, baseY + props.torsoH * 0.52, entry);

    // Logo decal placement
    const placement = entry.logo?.placement ?? 'pecho_izq';
    if (placement === 'espalda') {
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [0, baseY + props.torsoH * 0.66, -props.chestD * 0.55 * entry.size],
        rot: [0, Math.PI, 0],
        baseSize: props.chestW * 0.48,
      });
    } else if (placement === 'pecho_centro') {
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [0, baseY + props.torsoH * 0.66, props.chestD * 0.56 * entry.size],
        baseSize: props.chestW * 0.42,
      });
    } else {
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [props.chestW * 0.22, baseY + props.torsoH * 0.72, props.chestD * 0.56 * entry.size],
        baseSize: props.chestW * 0.24,
      });
    }
  };

  const buildTorsoOuterSlot = (
    entry: WardrobeSlotEntry,
    customLogos: Record<string, PortableLogoAsset>,
    record: BuiltSlotRecord
  ) => {
    const root = createSlotRoot(config.anchors.torso, 'torso_exterior', entry.itemId, record);
    const baseY = off.torsoBaseY ?? 0;
    const isVest =
      entry.itemId === 'chaleco_reflectante' ||
      entry.itemId === 'chaleco_tactico' ||
      entry.itemId === 'chaleco_acolchado';
    const isLongCoat =
      entry.itemId === 'bata_medica' ||
      entry.itemId === 'bata_laboratorio' ||
      entry.itemId === 'bata_casa' ||
      entry.itemId === 'abrigo_largo' ||
      entry.itemId === 'impermeable_lluvia';
    const isOpenFront =
      isLongCoat ||
      entry.itemId === 'saco_formal' ||
      entry.itemId === 'chamarra_cuero' ||
      entry.itemId === 'chaleco_reflectante';
    const isOveralls = entry.itemId === 'overol_peto';

    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      secondaryColor: entry.secondaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
      pattern: entry.itemId === 'chamarra_militar' ? 'camo' : 'none',
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: entry.itemId === 'chaleco_reflectante' || entry.itemId === 'chamarra_bombero' ? 'reflectante' : entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    const wScale = 1.13 * entry.size;
    const dScale = 1.14 * entry.size;

    if (isOveralls) {
      // Denim/work overalls bib + shoulder straps + brass buckles + front pocket
      makePart(root, record, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.36, props.torsoD * 0.52 * entry.size],
        size: [props.chestW * 0.72 * entry.size, props.torsoH * 0.56, 0.04],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.42, props.torsoD * 0.56 * entry.size],
        size: [props.chestW * 0.4 * entry.size, props.torsoH * 0.22, 0.024],
        mat: mat1,
      });
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'box',
          at: [side * props.chestW * 0.26, baseY + props.torsoH * 0.76, props.chestD * 0.48 * entry.size],
          size: [0.046 * entry.size, props.torsoH * 0.36, 0.025],
          mat: mat1,
          outline: !isPedro,
        });
        makePart(root, record, {
          geo: 'box',
          at: [side * props.chestW * 0.26, baseY + props.torsoH * 0.64, props.chestD * 0.54 * entry.size],
          size: [0.036, 0.032, 0.018],
          mat: mat2,
        });
        // Back cross strap
        makePart(root, record, {
          geo: 'box',
          at: [side * props.chestW * 0.22, baseY + props.torsoH * 0.56, -props.chestD * 0.5 * entry.size],
          size: [0.046 * entry.size, props.torsoH * 0.68, 0.025],
          rot: [0, 0, side * 0.18],
          mat: mat1,
        });
      }
    } else if (isOpenFront) {
      // Back shell + left/right open lapels so inner shirt/tie/stethoscope stay crisp & visible!
      makePart(root, record, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.52, -props.chestD * 0.14],
        size: [props.chestW * wScale, props.torsoH * 0.88, props.chestD * 0.84 * entry.size],
        mat: mat1,
        outline: !isPedro,
      });
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'box',
          at: [side * props.chestW * 0.34 * entry.size, baseY + props.torsoH * 0.51, props.chestD * 0.34 * entry.size],
          size: [props.chestW * 0.44 * entry.size, props.torsoH * 0.88, props.chestD * 0.46 * entry.size],
          mat: mat1,
          outline: !isPedro,
        });
      }
      // Lapels for lab coat / suit jacket
      if (isLongCoat || entry.itemId === 'saco_formal') {
        for (const side of [-1, 1]) {
          makePart(root, record, {
            geo: 'plank',
            at: [side * props.chestW * 0.17, baseY + props.torsoH * 0.72, props.chestD * 0.59 * entry.size],
            size: [props.chestW * 0.16, props.torsoH * 0.34, 0.018],
            rot: [0, 0, -side * 0.2],
            mat: mat2,
          });
        }
      }
    } else {
      // Closed jacket / vest / chef coat / hoodie
      makePart(root, record, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.52, props.chestD * 0.03],
        size: [props.chestW * wScale, props.torsoH * 0.9, props.chestD * dScale],
        mat: mat1,
        outline: !isPedro,
      });
    }

    // Specific iconic details per outer garment
    if (entry.itemId === 'chaleco_reflectante' || entry.itemId === 'chamarra_bombero') {
      // Horizontal + vertical high-visibility reflective bands
      for (const yRatio of [0.22, 0.44]) {
        makePart(root, record, {
          geo: 'box',
          at: [0, baseY + props.torsoH * yRatio, 0],
          size: [props.chestW * (wScale + 0.03), 0.048, props.chestD * (dScale + 0.04)],
          mat: mat2,
        });
      }
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'box',
          at: [side * props.chestW * 0.26, baseY + props.torsoH * 0.68, props.chestD * 0.58 * entry.size],
          size: [0.044, props.torsoH * 0.44, 0.016],
          mat: mat2,
        });
      }
    } else if (entry.itemId === 'chaleco_tactico') {
      for (const side of [-1, 1]) {
        for (const row of [0.28, 0.54]) {
          makePart(root, record, {
            geo: 'box',
            at: [side * props.chestW * 0.24, baseY + props.torsoH * row, props.chestD * 0.6 * entry.size],
            size: [props.chestW * 0.3, props.torsoH * 0.16, 0.036],
            mat: mat2,
            outline: !isPedro,
          });
        }
      }
    } else if (entry.itemId === 'filipina_chef') {
      // Double-breasted black button columns
      for (const side of [-1, 1]) {
        for (const r of [0.34, 0.52, 0.7]) {
          makePart(root, record, {
            geo: 'round',
            at: [side * props.chestW * 0.12, baseY + props.torsoH * r, props.chestD * 0.6 * entry.size],
            size: [0.02, 0.02, 0.016],
            mat: mat2,
          });
        }
      }
    } else if (entry.itemId === 'chamarra_policia') {
      // Gold badge & shoulder epaulettes
      makePart(root, record, {
        geo: 'round',
        at: [props.chestW * 0.22, baseY + props.torsoH * 0.72, props.chestD * 0.6 * entry.size],
        size: [0.055, 0.055, 0.018],
        mat: mat2,
      });
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'box',
          at: [side * props.chestW * 0.4, baseY + props.torsoH * 0.96, 0],
          size: [props.chestW * 0.24, 0.024, 0.052],
          mat: mat2,
        });
      }
    } else if (entry.itemId === 'sudadera_deportiva') {
      // Kangaroo pocket + rear hood resting on shoulders
      makePart(root, record, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.24, props.chestD * 0.58 * entry.size],
        size: [props.waistW * 0.66, props.torsoH * 0.22, 0.034],
        mat: mat2,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'round',
        at: [0, baseY + props.torsoH * 0.88, -props.chestD * 0.56 * entry.size],
        size: [props.chestW * 0.56, 0.12, 0.12],
        mat: mat1,
        outline: !isPedro,
      });
    }

    // Lower coat skirt panel (rotates smoothly forward during sitting/walking/running!)
    if (isLongCoat) {
      const skirtPivot = new THREE.Group();
      skirtPivot.name = `CoatSkirt_${entry.itemId}`;
      skirtPivot.position.set(0, baseY + props.torsoH * 0.08, 0);
      root.add(skirtPivot);
      record.skirtPanels.push(skirtPivot);

      const coatTailLen = Math.min(props.legLength * 0.62, props.torsoH * 0.88) * entry.length;
      // Back coat tail
      makePart(skirtPivot, record, {
        geo: 'box',
        at: [0, -coatTailLen * 0.48, -props.pelvisD * 0.2],
        size: [props.pelvisW * 1.18 * entry.size, coatTailLen, props.pelvisD * 0.88 * entry.size],
        mat: mat1,
        outline: !isPedro,
      });
      // Left & right open front coat flaps
      for (const side of [-1, 1]) {
        makePart(skirtPivot, record, {
          geo: 'box',
          at: [side * props.pelvisW * 0.34 * entry.size, -coatTailLen * 0.48, props.pelvisD * 0.36 * entry.size],
          size: [props.pelvisW * 0.46 * entry.size, coatTailLen, props.pelvisD * 0.48 * entry.size],
          mat: mat1,
          outline: !isPedro,
        });
      }
      if (entry.itemId === 'bata_casa') {
        // Tie sash around waist
        makePart(skirtPivot, record, {
          geo: 'box',
          at: [0, 0.02, 0],
          size: [props.waistW * 1.18 * entry.size, 0.048, props.torsoD * 1.2 * entry.size],
          mat: mat2,
        });
      }
    }

    // Articulated outer sleeves for jackets/coats/hoodies (not vests or overalls)
    if (!isVest && !isOveralls) {
      const cuffMat =
        entry.itemId === 'chamarra_bombero' || entry.itemId === 'chamarra_invierno' || entry.itemId === 'impermeable_lluvia'
          ? mat2
          : null;
      for (const side of [-1, 1] as const) {
        addSleeveSegment(side, 'upper', 1.0, 1.24 * entry.size, mat1, null, 'torso_exterior', record);
        addSleeveSegment(side, 'forearm', 0.94, 1.2 * entry.size, mat1, cuffMat, 'torso_exterior', record);
      }
    }

    addTearGeometry(root, record, props.chestW * 1.08, props.torsoH, props.chestD * dScale, baseY + props.torsoH * 0.5, entry);

    // Logo decal on outer garment
    const placement = entry.logo?.placement ?? 'pecho_izq';
    if (placement === 'espalda') {
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [0, baseY + props.torsoH * 0.64, -props.chestD * 0.6 * entry.size],
        rot: [0, Math.PI, 0],
        baseSize: props.chestW * 0.52,
      });
    } else if (placement === 'pecho_centro') {
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [0, baseY + props.torsoH * 0.64, props.chestD * 0.61 * entry.size],
        baseSize: props.chestW * 0.42,
      });
    } else {
      attachLogoDecal(root, record, entry, customLogos, {
        pos: [props.chestW * 0.25, baseY + props.torsoH * 0.72, props.chestD * 0.61 * entry.size],
        baseSize: props.chestW * 0.24,
      });
    }
  };

  const buildHandsSlot = (entry: WardrobeSlotEntry, record: BuiltSlotRecord) => {
    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: entry.material === 'algodon' ? 'algodon' : 'metalico',
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    const isGloves =
      entry.itemId === 'guantes_medicos' ||
      entry.itemId === 'guantes_trabajo' ||
      entry.itemId === 'guantes_bombero';

    const hx = off.handOffsetX ?? 0;
    const hy = off.handOffsetY ?? 0;

    if (isGloves) {
      for (const side of [-1, 1] as const) {
        const anchor = side < 0 ? config.anchors.handL : config.anchors.handR;
        const root = createSlotRoot(anchor, 'manos', `${entry.itemId}_${side < 0 ? 'L' : 'R'}`, record);
        const dirX = armAxis === 'side-x' ? (side < 0 ? 1 : -1) : 0;
        const s = props.handRadius * 2.35 * entry.size;
        makePart(root, record, {
          geo: 'round',
          at: [dirX * hx, hy, 0],
          size: [s * (armAxis === 'side-x' ? 1.3 : 1.02), s * (armAxis === 'side-x' ? 0.95 : 1.25), s * 0.96],
          mat: mat1,
          outline: !isPedro,
        });
        // Glove cuff at wrist
        makePart(root, record, {
          geo: 'disk',
          at: [dirX * (hx - 0.04), armAxis === 'side-x' ? hy : hy + 0.04, 0],
          size: [s * 0.86, 0.042, s * 0.86],
          rot: armAxis === 'side-x' ? [0, 0, Math.PI / 2] : [0, 0, 0],
          mat: mat2,
        });
      }
      return;
    }

    const useLeft = entry.anchorPoint === 'mano_izq';
    const anchor = useLeft ? config.anchors.handL : config.anchors.handR;
    const root = createSlotRoot(anchor, 'manos', entry.itemId, record);
    const dirX = armAxis === 'side-x' ? (useLeft ? 1 : -1) : 0;
    const grip = new THREE.Group();
    grip.position.set(dirX * (hx + 0.02), hy - (armAxis === 'side-x' ? 0.02 : 0.01), 0.04);
    const sc = entry.size * Math.max(0.75, Math.min(1.18, props.totalHeight / 1.72));
    grip.scale.setScalar(sc);
    root.add(grip);

    if (entry.itemId === 'martillo') {
      // Wooden handle + steel claw head
      makePart(grip, record, {
        geo: 'disk',
        at: [0, 0.06, 0.08],
        size: [0.026, 0.28 * entry.length, 0.026],
        rot: [Math.PI / 2 - 0.35, 0, 0],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(grip, record, {
        geo: 'box',
        at: [0, 0.11, 0.2],
        size: [0.036, 0.12, 0.044],
        rot: [0.2, 0, 0],
        mat: mat2,
        outline: !isPedro,
      });
    } else if (entry.itemId === 'llave_inglesa') {
      // Steel shaft + open wrench jaw head
      makePart(grip, record, {
        geo: 'box',
        at: [0, 0.03, 0.09],
        size: [0.026, 0.016, 0.26 * entry.length],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(grip, record, {
        geo: 'box',
        at: [0, 0.03, 0.22 * entry.length],
        size: [0.066, 0.022, 0.056],
        mat: mat2,
        outline: !isPedro,
      });
      makePart(grip, record, {
        geo: 'box',
        at: [0, 0.03, 0.245 * entry.length],
        size: [0.028, 0.024, 0.03],
        mat: getWardrobeMaterial({
          color: '#1f252d',
          materialId: 'metalico',
          condition: 'nueva',
          conditionIntensity: 0,
        }),
      });
    } else if (entry.itemId === 'linterna') {
      // Tactical flashlight tube + flared head + warm glowing lens
      makePart(grip, record, {
        geo: 'disk',
        at: [0, 0.01, 0.08],
        size: [0.034, 0.2 * entry.length, 0.034],
        rot: [Math.PI / 2, 0, 0],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(grip, record, {
        geo: 'disk',
        at: [0, 0.01, 0.18 * entry.length],
        size: [0.054, 0.04, 0.054],
        rot: [Math.PI / 2, 0, 0],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(grip, record, {
        geo: 'disk',
        at: [0, 0.01, 0.202 * entry.length],
        size: [0.044, 0.008, 0.044],
        rot: [Math.PI / 2, 0, 0],
        mat: getWardrobeMaterial({
          color: entry.secondaryColor,
          materialId: 'reflectante',
          condition: 'nueva',
          conditionIntensity: 0,
        }),
      });
    } else if (entry.itemId === 'radio_portatil') {
      // Handheld walkie-talkie body + speaker grille + antenna + status LED
      makePart(grip, record, {
        geo: 'box',
        at: [0, 0.04, 0.03],
        size: [0.064, 0.145, 0.038],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(grip, record, {
        geo: 'disk',
        at: [0.018, 0.16, 0.03],
        size: [0.01, 0.13 * entry.length, 0.01],
        mat: mat1,
      });
      makePart(grip, record, {
        geo: 'plank',
        at: [0, 0.06, 0.052],
        size: [0.042, 0.042, 0.006],
        mat: mat2,
      });
    } else if (entry.itemId === 'portapapeles') {
      // Wooden clipboard + white paper sheet + steel top clip
      makePart(grip, record, {
        geo: 'box',
        at: [0, 0.03, 0.11],
        size: [0.21, 0.28 * entry.length, 0.014],
        rot: [-0.45, 0, 0],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(grip, record, {
        geo: 'plank',
        at: [0, 0.026, 0.118],
        size: [0.18, 0.23 * entry.length, 0.006],
        rot: [-0.45, 0, 0],
        mat: mat2,
      });
      makePart(grip, record, {
        geo: 'box',
        at: [0, 0.13, 0.065],
        size: [0.075, 0.026, 0.018],
        rot: [-0.45, 0, 0],
        mat: getWardrobeMaterial({
          color: '#a8b4c0',
          materialId: 'metalico',
          condition: 'nueva',
          conditionIntensity: 0,
        }),
      });
    } else if (entry.itemId === 'telefono') {
      // Smartphone body + glowing blue display
      makePart(grip, record, {
        geo: 'box',
        at: [0, 0.03, 0.05],
        size: [0.074, 0.142, 0.014],
        rot: [-0.42, 0, 0],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(grip, record, {
        geo: 'plank',
        at: [0, 0.032, 0.058],
        size: [0.062, 0.122, 0.004],
        rot: [-0.42, 0, 0],
        mat: getWardrobeMaterial({
          color: entry.secondaryColor,
          materialId: 'reflectante',
          condition: 'nueva',
          conditionIntensity: 0,
        }),
      });
    } else {
      // Reloj de pulsera
      makePart(root, record, {
        geo: 'disk',
        at: [dirX * (hx - 0.02), armAxis === 'side-x' ? hy : hy + 0.055, 0],
        size: [props.armThickness * 1.14, 0.024, props.armThickness * 1.14],
        rot: armAxis === 'side-x' ? [0, 0, Math.PI / 2] : [0, 0, 0],
        mat: mat1,
      });
      makePart(root, record, {
        geo: 'box',
        at: [dirX * (hx - 0.02), armAxis === 'side-x' ? hy + 0.024 : hy + 0.055, armAxis === 'side-x' ? 0 : props.armThickness * 0.56],
        size: [0.032, 0.018, 0.032],
        mat: mat2,
      });
    }
  };

  const buildWaistSlot = (entry: WardrobeSlotEntry, record: BuiltSlotRecord) => {
    const root = createSlotRoot(config.anchors.pelvis, 'cintura', entry.itemId, record);
    const waistY = off.waistY ?? props.torsoH * 0.12;
    const w = props.pelvisW * 1.09 * entry.size;
    const d = props.pelvisD * 1.12 * entry.size;
    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: 'metalico',
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    // Main belt strap
    makePart(root, record, {
      geo: 'box',
      at: [0, waistY, 0],
      size: [w, 0.055, d],
      mat: mat1,
      outline: !isPedro,
    });
    // Front buckle
    makePart(root, record, {
      geo: 'box',
      at: [0, waistY, d * 0.51],
      size: [0.068, 0.062, 0.024],
      mat: mat2,
      outline: !isPedro,
    });

    if (entry.itemId === 'cinturon_herramientas') {
      // Dual leather tool pouches + hanging metal wrench/hammer handles
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'box',
          at: [side * w * 0.48, waistY - 0.055, d * 0.12],
          size: [0.085, 0.125, 0.11],
          mat: mat1,
          outline: !isPedro,
        });
        makePart(root, record, {
          geo: 'box',
          at: [side * w * 0.5, waistY + 0.015, d * 0.16],
          size: [0.028, 0.07, 0.024],
          mat: mat2,
        });
      }
      // Rear pouch
      makePart(root, record, {
        geo: 'box',
        at: [0, waistY - 0.04, -d * 0.52],
        size: [w * 0.44, 0.09, 0.06],
        mat: mat1,
        outline: !isPedro,
      });
    } else if (entry.itemId === 'cinturon_tactico') {
      // Tactical hip holster + radio pouch + flashlight clip
      makePart(root, record, {
        geo: 'box',
        at: [w * 0.5, waistY - 0.05, d * 0.04],
        size: [0.072, 0.13, 0.085],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [-w * 0.5, waistY - 0.02, d * 0.08],
        size: [0.06, 0.11, 0.065],
        mat: mat2,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'disk',
        at: [-w * 0.5, waistY + 0.08, d * 0.08],
        size: [0.012, 0.09, 0.012],
        mat: mat1,
      });
    } else if (entry.itemId === 'delantal_cocina') {
      // Hanging kitchen / workshop apron panel that rotates smoothly when sitting
      const apronPivot = new THREE.Group();
      apronPivot.position.set(0, waistY, d * 0.49);
      root.add(apronPivot);
      record.skirtPanels.push(apronPivot);
      const apronLen = Math.min(props.legLength * 0.62, props.torsoH * 0.85) * entry.length;
      makePart(apronPivot, record, {
        geo: 'box',
        at: [0, -apronLen * 0.5, 0],
        size: [w * 0.88, apronLen, 0.022],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(apronPivot, record, {
        geo: 'box',
        at: [0, -apronLen * 0.34, 0.016],
        size: [w * 0.5, apronLen * 0.24, 0.014],
        mat: mat2,
      });
    } else if (entry.itemId === 'rinonera_campo') {
      makePart(root, record, {
        geo: 'box',
        at: [w * 0.18, waistY - 0.01, d * 0.54],
        size: [w * 0.58, 0.105, 0.085],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'plank',
        at: [w * 0.18, waistY - 0.01, d * 0.585],
        size: [w * 0.24, 0.036, 0.01],
        mat: mat2,
      });
    }
  };

  const buildLegsSlot = (entry: WardrobeSlotEntry, record: BuiltSlotRecord) => {
    const isSkirt = entry.itemId === 'falda_casual' || entry.itemId === 'falda_vestido';
    const isShorts = entry.itemId === 'pantalon_corto';
    const isPajama = entry.itemId === 'pantalon_pijama';
    const isFire = entry.itemId === 'pantalon_bombero';
    const isCargo = entry.itemId === 'pantalon_cargo';
    const isTrack = entry.itemId === 'pantalon_deportivo';

    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      secondaryColor: entry.secondaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
      pattern: isPajama ? 'stripes_pajama' : 'none',
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: isFire ? 'reflectante' : entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    // Pelvis trouser / skirt waist wrap
    const pelvisRoot = createSlotRoot(config.anchors.pelvis, 'piernas', `${entry.itemId}_pelvis`, record);
    const waistY = off.waistY ?? props.torsoH * 0.04;
    const pelvisH = Math.max(0.12, props.torsoH * 0.3);
    makePart(pelvisRoot, record, {
      geo: 'box',
      at: [0, waistY, 0],
      size: [props.pelvisW * 1.05 * entry.size, pelvisH, props.pelvisD * 1.06 * entry.size],
      mat: mat1,
      outline: !isPedro,
    });

    if (isSkirt) {
      const skirtPivot = new THREE.Group();
      skirtPivot.position.set(0, waistY - pelvisH * 0.2, 0);
      pelvisRoot.add(skirtPivot);
      record.skirtPanels.push(skirtPivot);

      const baseLen = entry.itemId === 'falda_vestido' ? props.legLength * 0.78 : props.legLength * 0.52;
      const skirtLen = baseLen * entry.length;
      makePart(skirtPivot, record, {
        geo: 'disk',
        at: [0, -skirtLen * 0.28, 0],
        size: [props.pelvisW * 1.2 * entry.size, skirtLen * 0.6, props.pelvisD * 1.24 * entry.size],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(skirtPivot, record, {
        geo: 'disk',
        at: [0, -skirtLen * 0.66, 0],
        size: [props.pelvisW * 1.4 * entry.size, skirtLen * 0.56, props.pelvisD * 1.42 * entry.size],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(skirtPivot, record, {
        geo: 'disk',
        at: [0, -skirtLen * 0.92, 0],
        size: [props.pelvisW * 1.43 * entry.size, 0.024, props.pelvisD * 1.45 * entry.size],
        mat: mat2,
      });
      return;
    }

    // Articulated upper & lower trouser tubes on left & right legs
    const thighW = props.thighW * 1.08 * entry.size;
    const shinW = props.shinW * 1.08 * entry.size;

    for (const side of [-1, 1] as const) {
      const upAnchor = side < 0 ? config.anchors.upperLegL : config.anchors.upperLegR;
      const loAnchor = side < 0 ? config.anchors.lowerLegL : config.anchors.lowerLegR;

      const upRoot = createSlotRoot(upAnchor, 'piernas', `up_${side < 0 ? 'L' : 'R'}`, record);
      const upperLen = legMode === 'normalized-y' ? 1.04 : props.legLength * 0.5;
      const upperY = legMode === 'normalized-y' ? 0 : off.legUpperY ?? 0;

      if (isShorts) {
        makePart(upRoot, record, {
          geo: 'box',
          at: [0, upperY + (legMode === 'normalized-y' ? 0.14 : upperLen * 0.14), 0],
          size: [thighW * 1.06, upperLen * 0.72 * entry.length, thighW * 1.08],
          mat: mat1,
          outline: !isPedro,
        });
      } else {
        makePart(upRoot, record, {
          geo: legMode === 'normalized-y' ? 'box' : 'disk',
          at: [0, upperY, 0],
          size: [thighW, upperLen, thighW * 1.04],
          mat: mat1,
          outline: !isPedro,
        });
        if (isCargo) {
          makePart(upRoot, record, {
            geo: 'box',
            at: [side * thighW * 0.52, upperY, 0],
            size: [0.032, upperLen * 0.34, thighW * 0.65],
            mat: mat2,
            outline: !isPedro,
          });
        }
        if (isTrack) {
          makePart(upRoot, record, {
            geo: 'plank',
            at: [side * thighW * 0.52, upperY, 0],
            size: [0.012, upperLen * 0.96, 0.022],
            mat: mat2,
          });
        }

        // Lower trouser leg
        const loRoot = createSlotRoot(loAnchor, 'piernas', `lo_${side < 0 ? 'L' : 'R'}`, record);
        const lowerLen = legMode === 'normalized-y' ? 1.02 : props.legLength * 0.48;
        const lowerY = legMode === 'normalized-y' ? 0 : off.legLowerY ?? 0;
        makePart(loRoot, record, {
          geo: legMode === 'normalized-y' ? 'box' : 'disk',
          at: [0, lowerY, 0],
          size: [shinW, lowerLen * Math.min(1.05, entry.length), shinW * 1.04],
          mat: mat1,
          outline: !isPedro,
        });
        if (isFire) {
          // Bright reflective calf bands on firefighter bunker pants
          makePart(loRoot, record, {
            geo: legMode === 'normalized-y' ? 'box' : 'disk',
            at: [0, lowerY - lowerLen * 0.24, 0],
            size: [shinW * 1.08, lowerLen * 0.16, shinW * 1.1],
            mat: mat2,
          });
        } else if (entry.itemId === 'pantalon_mezclilla' || entry.itemId === 'pantalon_overol') {
          makePart(loRoot, record, {
            geo: legMode === 'normalized-y' ? 'box' : 'disk',
            at: [0, lowerY - lowerLen * 0.42, 0],
            size: [shinW * 1.08, lowerLen * 0.14, shinW * 1.08],
            mat: mat2,
          });
        }
        if (isTrack) {
          makePart(loRoot, record, {
            geo: 'plank',
            at: [side * shinW * 0.52, lowerY, 0],
            size: [0.012, lowerLen * 0.96, 0.022],
            mat: mat2,
          });
        }
      }
    }
  };

  const buildFeetSlot = (entry: WardrobeSlotEntry, record: BuiltSlotRecord) => {
    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: entry.itemId === 'botas_bombero' ? 'reflectante' : entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    const isTallBoot =
      entry.itemId === 'botas_trabajo' ||
      entry.itemId === 'botas_bombero' ||
      entry.itemId === 'botas_militares' ||
      entry.itemId === 'botas_senderismo' ||
      entry.itemId === 'botas_lluvia';

    const footLen = Math.max(0.15, props.totalHeight * 0.148) * entry.size;
    const footW = Math.max(0.084, props.shinW * 1.18) * entry.size;
    const soleH = props.footHeight * 0.3;
    const upperH = props.footHeight - soleH;
    const bottomY = off.footBottomY ?? -props.footHalfH;

    for (const side of [-1, 1] as const) {
      const footAnchor = side < 0 ? config.anchors.footL : config.anchors.footR;
      const root = createSlotRoot(footAnchor, 'pies', `${entry.itemId}_${side < 0 ? 'L' : 'R'}`, record);

      // Sole strictly grounded at bottomY so feet NEVER sink into floor or float!
      makePart(root, record, {
        geo: 'box',
        at: [0, bottomY + soleH * 0.5, footLen * 0.18],
        size: [footW * 1.08, soleH, footLen * 1.04],
        mat: mat2,
        outline: !isPedro,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, bottomY + soleH + upperH * 0.52, footLen * 0.16],
        size: [footW * 1.02, upperH * 1.04, footLen * 0.96],
        mat: mat1,
        outline: !isPedro,
      });

      if (entry.itemId === 'botas_bombero' || entry.itemId === 'tenis_deportivos') {
        // Highlight toe cap
        makePart(root, record, {
          geo: 'box',
          at: [0, bottomY + soleH + upperH * 0.38, footLen * 0.54],
          size: [footW * 1.02, upperH * 0.62, footLen * 0.24],
          mat: mat2,
        });
      }

      if (isTallBoot) {
        const loAnchor = side < 0 ? config.anchors.lowerLegL : config.anchors.lowerLegR;
        const shaftRoot = createSlotRoot(loAnchor, 'pies', `bootShaft_${side < 0 ? 'L' : 'R'}`, record);
        const shaftH =
          (legMode === 'normalized-y' ? 0.54 : props.legLength * 0.24) * entry.length;
        const shaftY =
          legMode === 'normalized-y' ? -0.24 : (off.legLowerY ?? 0) - props.legLength * 0.12;
        makePart(shaftRoot, record, {
          geo: legMode === 'normalized-y' ? 'box' : 'disk',
          at: [0, shaftY, 0],
          size: [props.shinW * 1.2 * entry.size, shaftH, props.shinW * 1.22 * entry.size],
          mat: mat1,
          outline: !isPedro,
        });
        if (entry.itemId === 'botas_bombero' || entry.itemId === 'botas_lluvia') {
          makePart(shaftRoot, record, {
            geo: legMode === 'normalized-y' ? 'box' : 'disk',
            at: [0, shaftY + shaftH * 0.36, 0],
            size: [props.shinW * 1.24 * entry.size, shaftH * 0.18, props.shinW * 1.26 * entry.size],
            mat: mat2,
          });
        }
      }
    }
  };

  const buildBackSlot = (entry: WardrobeSlotEntry, record: BuiltSlotRecord) => {
    const root = createSlotRoot(config.anchors.torso, 'espalda', entry.itemId, record);
    const baseY = off.torsoBaseY ?? 0;
    const backZ = -(props.chestD * 0.56 + (off.backZOffset ?? 0));
    const mat1 = getWardrobeMaterial({
      color: entry.primaryColor,
      materialId: entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });
    const mat2 = getWardrobeMaterial({
      color: entry.secondaryColor,
      materialId: entry.itemId === 'tanque_oxigeno_bombero' ? 'metalico' : entry.material,
      condition: entry.condition,
      conditionIntensity: entry.conditionIntensity,
    });

    const packGroup = new THREE.Group();
    packGroup.position.set(0, baseY + props.torsoH * 0.54, backZ);
    root.add(packGroup);
    record.backPacks.push(packGroup);

    const s = entry.size;
    if (entry.itemId === 'tanque_oxigeno_bombero') {
      // SCBA Firefighter twin/central yellow oxygen cylinders + harness + pressure valve
      makePart(packGroup, record, {
        geo: 'box',
        at: [0, 0, -0.02],
        size: [props.chestW * 0.72 * s, props.torsoH * 0.72, 0.04],
        mat: mat2,
        outline: !isPedro,
      });
      for (const side of [-1, 1]) {
        makePart(packGroup, record, {
          geo: 'capsule',
          at: [side * props.chestW * 0.18 * s, 0.02, -0.095],
          size: [0.11 * s, props.torsoH * 0.74 * entry.length, 0.11 * s],
          mat: mat1,
          outline: !isPedro,
        });
        // Valve cap
        makePart(packGroup, record, {
          geo: 'disk',
          at: [side * props.chestW * 0.18 * s, props.torsoH * 0.38 * entry.length, -0.095],
          size: [0.042, 0.055, 0.042],
          mat: mat2,
        });
      }
      // Harness straps over shoulders
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'box',
          at: [side * props.chestW * 0.3, baseY + props.torsoH * 0.62, props.chestD * 0.56],
          size: [0.045, props.torsoH * 0.66, 0.02],
          mat: mat2,
        });
      }
    } else if (entry.itemId === 'maletin_cruzado') {
      // Crossbody messenger bag resting at hip/back + diagonal strap across chest
      makePart(packGroup, record, {
        geo: 'box',
        at: [props.chestW * 0.42, -props.torsoH * 0.32, 0.02],
        size: [0.1 * s, props.torsoH * 0.44, props.chestD * 1.15 * s],
        mat: mat1,
        outline: !isPedro,
      });
      makePart(packGroup, record, {
        geo: 'box',
        at: [props.chestW * 0.47, -props.torsoH * 0.24, 0.02],
        size: [0.025, props.torsoH * 0.18, props.chestD * 1.1 * s],
        mat: mat2,
      });
      makePart(root, record, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.56, props.chestD * 0.57],
        size: [0.042, props.torsoH * 0.94, 0.018],
        rot: [0, 0, -0.58],
        mat: mat2,
      });
    } else {
      // School backpack, hiking rucksack, or tool backpack
      const isHiking = entry.itemId === 'mochila_excursion';
      const w = props.chestW * (isHiking ? 0.92 : 0.82) * s;
      const h = props.torsoH * (isHiking ? 0.94 : 0.72) * entry.length;
      const d = (isHiking ? 0.22 : 0.16) * s;

      makePart(packGroup, record, {
        geo: 'box',
        at: [0, isHiking ? 0.04 : -0.02, -d * 0.52],
        size: [w, h, d],
        mat: mat1,
        outline: !isPedro,
      });
      // Outer zipper pocket
      makePart(packGroup, record, {
        geo: 'box',
        at: [0, -h * 0.2, -d * 1.02],
        size: [w * 0.76, h * 0.44, d * 0.32],
        mat: mat2,
        outline: !isPedro,
      });
      if (isHiking) {
        // Rolled sleeping mat strapped on top of hiking backpack
        makePart(packGroup, record, {
          geo: 'disk',
          at: [0, h * 0.56, -d * 0.52],
          size: [0.11 * s, w * 1.06, 0.11 * s],
          rot: [0, 0, Math.PI / 2],
          mat: mat2,
          outline: !isPedro,
        });
      }
      // Front shoulder straps
      for (const side of [-1, 1]) {
        makePart(root, record, {
          geo: 'box',
          at: [side * props.chestW * 0.32, baseY + props.torsoH * 0.62, props.chestD * 0.56],
          size: [0.042, props.torsoH * 0.64, 0.018],
          mat: mat2,
        });
      }
    }
  };

  const unmountSlot = (slot: WardrobeSlotId) => {
    const existing = mountedBySlot.get(slot);
    if (!existing) return;
    for (const node of existing.nodes) {
      node.parent?.remove(node);
    }
    mountedBySlot.delete(slot);
  };

  const mountSlot = (
    slot: WardrobeSlotId,
    entry: WardrobeSlotEntry,
    customLogos: Record<string, PortableLogoAsset>,
    signature: string
  ) => {
    const record: BuiltSlotRecord = {
      signature,
      nodes: [],
      outlines: [],
      skirtPanels: [],
      backPacks: [],
    };
    if (isHistoricalWardrobeItemId(entry.itemId)) {
      buildHistoricalWardrobeSlot(slot, {
        entry,
        props,
        anchors: config.anchors,
        offsets: off,
        castShadow: config.castShadow,
        record,
        geos,
        getMaterial: getWardrobeMaterial,
      });
      mountedBySlot.set(slot, record);
      return;
    }
    if (slot === 'cabeza') buildHeadSlot(entry, customLogos, record);
    else if (slot === 'rostro') buildFaceSlot(entry, record);
    else if (slot === 'cuello') buildNeckSlot(entry, record);
    else if (slot === 'torso_interior') buildTorsoInnerSlot(entry, customLogos, record);
    else if (slot === 'torso_exterior') buildTorsoOuterSlot(entry, customLogos, record);
    else if (slot === 'manos') buildHandsSlot(entry, record);
    else if (slot === 'cintura') buildWaistSlot(entry, record);
    else if (slot === 'piernas') buildLegsSlot(entry, record);
    else if (slot === 'pies') buildFeetSlot(entry, record);
    else if (slot === 'espalda') buildBackSlot(entry, record);

    mountedBySlot.set(slot, record);
  };

  const emitCoverage = (): WardrobeCoverageState => {
    const coverage: WardrobeCoverageState = {
      coversTorsoInner: mountedBySlot.has('torso_interior'),
      coversTorsoOuter: mountedBySlot.has('torso_exterior'),
      coversWaist: mountedBySlot.has('cintura'),
      coversLegs: mountedBySlot.has('piernas'),
      coversFeet: mountedBySlot.has('pies'),
      coversHands: mountedBySlot.has('manos'),
      coversHead: mountedBySlot.has('cabeza'),
      coversFace: mountedBySlot.has('rostro'),
      coversNeck: mountedBySlot.has('cuello'),
    };
    config.onCoverageChange?.(coverage);
    return coverage;
  };

  const applyOutfit = (outfit: OutfitConfig | null): WardrobeCoverageState => {
    if (!outfit) {
      for (const s of WARDROBE_SLOTS) {
        unmountSlot(s.id);
      }
      return emitCoverage();
    }

    const customLogos = outfit.customLogos ?? {};
    for (const s of WARDROBE_SLOTS) {
      const entry = outfit.slots[s.id];
      const nextSig = serializeSlotSignature(entry, customLogos);
      const prev = mountedBySlot.get(s.id);

      // Incremental diff: skip untouched slots completely!
      if (prev && prev.signature === nextSig) continue;

      unmountSlot(s.id);
      if (entry && entry.visible && nextSig) {
        mountSlot(s.id, entry, customLogos, nextSig);
      }
    }
    return emitCoverage();
  };

  const setOutline = (enabled: boolean) => {
    outlineEnabled = enabled;
    for (const record of mountedBySlot.values()) {
      for (const shell of record.outlines) {
        shell.visible = enabled;
      }
    }
  };

  const updateDynamicParts = (sitW: number, walkW: number, runW: number, gait: number) => {
    const stride = Math.sin(gait);
    const bounce = Math.abs(Math.cos(gait));
    for (const record of mountedBySlot.values()) {
      for (const skirt of record.skirtPanels) {
        skirt.rotation.x =
          -sitW * 0.48 + walkW * stride * 0.06 + runW * stride * 0.14;
      }
      for (const pack of record.backPacks) {
        pack.rotation.x = runW * (0.06 + bounce * 0.05) + walkW * bounce * 0.025;
      }
    }
  };

  return {
    applyOutfit,
    setOutline,
    updateDynamicParts,
    getEquippedSlotIds: () => Array.from(mountedBySlot.keys()),
    dispose: () => {
      for (const s of WARDROBE_SLOTS) {
        unmountSlot(s.id);
      }
    },
  };
}
