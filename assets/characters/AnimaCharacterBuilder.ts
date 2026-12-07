import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  actionAt,
  ease,
  evaluateBlinkWeight,
  evaluatePocketCheckWeight,
  findAnimaCharacter,
  HUMAN_ANIMATIONS,
  resolveCharacterAction,
  type AnimaActionCue,
  type AnimaActionId,
  type AnimaCharacterDescriptor,
  type AnimaCharacterId,
} from './animaCharactersData';
import {
  characterConfigToDescriptor,
  type CharacterConfig,
  type HumanBodyProportions,
} from './characterConfig';
import {
  buildCustomHumanCharacter,
  type SharedAnimaBuilderContext,
} from './CustomHumanBuilder';
import { createAnimalCharacterHandleFromConfig } from '../animals/AnimalBuilder';
import { createBirdCharacterHandleFromConfig } from '../birds/BirdBuilder';
import { createReptileCharacterHandleFromConfig } from '../herps/ReptileBuilder';
import { createAmphibianCharacterHandleFromConfig } from '../herps/AmphibianBuilder';
import { createAquaticCharacterHandleFromConfig } from '../aquatic/AquaticBuilder';
import { createArthropodCharacterHandleFromConfig } from '../arthropods/ArthropodBuilder';
import { createCreatureCharacterHandleFromConfig } from '../creatures/CreatureBuilder';
import type { BirdPerchSurface } from '../birds/BirdConfig';
import {
  createWardrobeRigController,
  type OutfitConfig,
  type WardrobeRigController,
} from '../wardrobe';
import {
  applyHistoricalPoseToHumanRig,
  evaluateHistoricalAnimationPose,
  type HistoricalAnimationId,
} from '../civilizations';
import {
  applyUrbanPoseToHumanRig,
  type UrbanPerformanceInput,
} from '../../src/narrative/urbanRigAdapter';
import {
  applyUniversalFacialStateToAnimaFace,
  buildAnimaArticulatedFaceRig,
  createNeutralUniversalFacialState,
  type UniversalFacialState,
} from '../../src/facial';
import {
  computeCharacterSeedOffset,
  evaluateQuickStudioLocomotion,
  type HumanLocomotionFrame,
  type HumanProportions,
} from '../../src/locomotion';
import { buildStylizedHumanRig } from '../../src/humanStudio/StylizedHumanBuilder';
import {
  createDanielProfile,
  createElenaProfile,
  createHumanProfileFromBaseMesh,
  createHumanProfileFromLegacyCharacterConfig,
} from '../../src/humanStudio/humanPresets';
import type { HumanCharacterProfile } from '../../src/humanStudio/humanTypes';

export interface AnimaCharacterOptions {
  outline?: boolean;
  action?: AnimaActionId;
  castShadow?: boolean;
  legacyStyle?: boolean;
}

export interface AnimaCharacterHandle {
  id: AnimaCharacterId;
  descriptor: AnimaCharacterDescriptor;
  group: THREE.Group;
  setAction: (action: AnimaActionId, timeSec: number, instant?: boolean) => void;
  setHistoricalAction?: (actionId: HistoricalAnimationId | null, timeSec: number) => void;
  setUrbanPerformance?: (input: UrbanPerformanceInput | null, timeSec: number) => void;
  setOutline: (enabled: boolean) => void;
  setOutfit?: (outfit: OutfitConfig | null) => void;
  setPerchSurface?: (surface: BirdPerchSurface) => void;
  setFacialState?: (state: UniversalFacialState | null) => void;
  getHeadWorldPosition?: (out: THREE.Vector3) => THREE.Vector3;
  applyLocomotionFrame?: (
    frame: HumanLocomotionFrame,
    options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => void;
  getLocomotionProportions?: () => HumanProportions;
  update: (timeSec: number) => void;
  dispose: () => void;
}

type ToonShape =
  | 'round'
  | 'box'
  | 'plank'
  | 'disk'
  | 'cone'
  | 'leafy'
  | 'ring'
  | 'arc'
  | 'sparkle';

interface SharedAnimaAssets {
  ramp: THREE.DataTexture;
  geometries: Record<ToonShape, THREE.BufferGeometry>;
  elenaHair: {
    crown: THREE.BufferGeometry;
    back: THREE.BufferGeometry;
    swept: THREE.BufferGeometry;
    tucked: THREE.BufferGeometry;
  };
  inkMaterial: THREE.MeshBasicMaterial;
  contactPlane: THREE.PlaneGeometry;
  contactMaterial: THREE.MeshBasicMaterial;
  shadowMap: THREE.DataTexture;
  materials: Map<string, THREE.MeshToonMaterial>;
}

let sharedAssets: SharedAnimaAssets | null = null;

function createHairGeometry(positions: number[], triangles: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

function buildElenaCrown(): THREE.BufferGeometry {
  const sides = 32;
  const rings = 8;
  const top = [0.011, 0.151, -0.009];
  const positions = [...top];
  const triangles: number[] = [];

  for (let ring = 1; ring <= rings; ring++) {
    const t = ring / rings;
    for (let side = 0; side < sides; side++) {
      const angle = (side / sides) * Math.PI * 2 - Math.PI;
      const across = Math.min(1, Math.abs(angle) / 1.42);
      const hairline =
        1.12 +
        1.04 * THREE.MathUtils.smoothstep(across, 0.28, 1) +
        0.075 * Math.sin(angle * 2);
      const latitude = hairline * t;
      const radius = Math.sin(latitude);
      positions.push(
        0.011 * (1 - t) + Math.sin(angle) * 0.128 * radius,
        Math.cos(latitude) * 0.146 + 0.005,
        Math.cos(angle) * 0.12 * radius - 0.009
      );
      const current = 1 + (ring - 1) * sides + side;
      const next = 1 + (ring - 1) * sides + ((side + 1) % sides);
      if (ring === 1) {
        triangles.push(0, current, next);
      } else {
        triangles.push(current - sides, current, next - sides, next - sides, current, next);
      }
    }
  }

  const inset = positions.length / 3;
  positions.push(0, 0.011, -0.013);
  const bottom = 1 + (rings - 1) * sides;
  for (let side = 0; side < sides; side++) {
    triangles.push(inset, bottom + ((side + 1) % sides), bottom + side);
  }
  return createHairGeometry(positions, triangles);
}

function buildElenaLock(
  sections: ReadonlyArray<readonly [number, number, number, number, number]>
): THREE.BufferGeometry {
  const sides = 12;
  const positions: number[] = [];
  const triangles: number[] = [];
  const centers = sections.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const front = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  const sideAxis = new THREE.Vector3();
  const depthAxis = new THREE.Vector3();

  sections.forEach(([, , , width, depth], row) => {
    const center = centers[row];
    tangent
      .subVectors(
        centers[Math.min(row + 1, centers.length - 1)],
        centers[Math.max(0, row - 1)]
      )
      .normalize();
    sideAxis.crossVectors(front, tangent).normalize();
    depthAxis.crossVectors(tangent, sideAxis).normalize();

    for (let side = 0; side < sides; side++) {
      const angle = (side / sides) * Math.PI * 2;
      const u = Math.cos(angle) * width;
      const v = Math.sin(angle) * depth;
      positions.push(
        center.x + sideAxis.x * u + depthAxis.x * v,
        center.y + sideAxis.y * u + depthAxis.y * v,
        center.z + sideAxis.z * u + depthAxis.z * v
      );
      if (row + 1 === centers.length) continue;
      const current = row * sides + side;
      const next = row * sides + ((side + 1) % sides);
      triangles.push(current, next, current + sides, next, next + sides, current + sides);
    }
  });

  const last = (sections.length - 1) * sides;
  for (let side = 1; side < sides - 1; side++) {
    triangles.push(0, side + 1, side, last, last + side, last + side + 1);
  }
  return createHairGeometry(positions, triangles);
}

function getSharedAssets(): SharedAnimaAssets {
  if (sharedAssets) return sharedAssets;

  const ramp = new THREE.DataTexture(new Uint8Array([85, 174, 255]), 3, 1, THREE.RedFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;

  const shadowData = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const i = (y * 32 + x) * 4;
      const radius = Math.hypot((x - 15.5) / 15.5, (y - 15.5) / 15.5);
      shadowData.set([45, 29, 26, Math.round(112 * Math.max(0, 1 - radius) ** 1.45)], i);
    }
  }
  const shadowMap = new THREE.DataTexture(shadowData, 32, 32, THREE.RGBAFormat);
  shadowMap.minFilter = THREE.LinearFilter;
  shadowMap.magFilter = THREE.LinearFilter;
  shadowMap.colorSpace = THREE.SRGBColorSpace;
  shadowMap.needsUpdate = true;

  const contactMaterial = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    toneMapped: false,
  });

  sharedAssets = {
    ramp,
    geometries: {
      round: new THREE.SphereGeometry(0.5, 16, 11),
      box: new RoundedBoxGeometry(1, 1, 1, 1, 0.09),
      plank: new THREE.BoxGeometry(1, 1, 1),
      disk: new THREE.CylinderGeometry(0.5, 0.5, 1, 32),
      cone: new THREE.ConeGeometry(0.5, 1, 3),
      leafy: new THREE.IcosahedronGeometry(0.5, 1),
      ring: new THREE.TorusGeometry(0.36, 0.07, 8, 28),
      arc: new THREE.TorusGeometry(0.4, 0.065, 7, 14, Math.PI * 0.75),
      sparkle: new THREE.OctahedronGeometry(0.5),
    },
    elenaHair: {
      crown: buildElenaCrown(),
      back: buildElenaLock([
        [0, 0.1, -0.06, 0.043, 0.04],
        [-0.001, 0.056, -0.068, 0.106, 0.076],
        [-0.004, -0.02, -0.077, 0.129, 0.077],
        [-0.01, -0.111, -0.104, 0.137, 0.068],
        [-0.012, -0.217, -0.13, 0.155, 0.057],
        [-0.008, -0.322, -0.139, 0.15, 0.047],
        [0.005, -0.418, -0.126, 0.117, 0.039],
        [0.014, -0.466, -0.111, 0.082, 0.025],
        [0.029, -0.487, -0.103, 0.033, 0.013],
      ]),
      swept: buildElenaLock([
        [0.032, 0.126, 0.049, 0.018, 0.016],
        [-0.029, 0.104, 0.083, 0.034, 0.02],
        [-0.078, 0.069, 0.087, 0.033, 0.025],
        [-0.107, 0.017, 0.071, 0.03, 0.026],
        [-0.126, -0.068, 0.038, 0.032, 0.028],
        [-0.145, -0.166, 0.046, 0.036, 0.032],
        [-0.137, -0.247, 0.087, 0.04, 0.025],
        [-0.116, -0.328, 0.124, 0.032, 0.021],
        [-0.092, -0.391, 0.133, 0.015, 0.012],
        [-0.087, -0.411, 0.133, 0.004, 0.004],
      ]),
      tucked: buildElenaLock([
        [0.064, 0.107, 0.034, 0.026, 0.022],
        [0.1, 0.077, 0.048, 0.031, 0.02],
        [0.119, 0.003, 0.023, 0.028, 0.025],
        [0.129, -0.078, 0.002, 0.033, 0.027],
        [0.145, -0.163, -0.012, 0.034, 0.029],
        [0.151, -0.25, 0.005, 0.037, 0.029],
        [0.145, -0.32, 0.045, 0.032, 0.023],
        [0.128, -0.38, 0.066, 0.021, 0.014],
        [0.114, -0.411, 0.078, 0.005, 0.006],
      ]),
    },
    inkMaterial: new THREE.MeshBasicMaterial({
      color: '#302622',
      side: THREE.BackSide,
      toneMapped: false,
    }),
    contactPlane: new THREE.PlaneGeometry(1, 1),
    contactMaterial,
    shadowMap,
    materials: new Map(),
  };

  return sharedAssets;
}

function getToonMaterial(assets: SharedAnimaAssets, color: string): THREE.MeshToonMaterial {
  let mat = assets.materials.get(color);
  if (!mat) {
    mat = new THREE.MeshToonMaterial({
      color,
      gradientMap: assets.ramp,
      toneMapped: false,
    });
    assets.materials.set(color, mat);
  }
  return mat;
}

interface ToonPartParams {
  shape?: ToonShape;
  geometry?: THREE.BufferGeometry;
  at?: [number, number, number];
  size: [number, number, number];
  color: string;
  rotate?: [number, number, number];
  outline?: boolean;
  castShadow?: boolean;
  name?: string;
}

function createToonPart(
  assets: SharedAnimaAssets,
  outlineList: THREE.Mesh[],
  initialOutlineEnabled: boolean,
  params: ToonPartParams
): THREE.Group {
  const {
    shape = 'round',
    geometry = assets.geometries[shape],
    at = [0, 0, 0],
    size,
    color,
    rotate,
    outline = false,
    castShadow = false,
    name,
  } = params;

  const group = new THREE.Group();
  if (name) group.name = name;
  group.position.set(at[0], at[1], at[2]);
  if (rotate) group.rotation.set(rotate[0], rotate[1], rotate[2]);

  const mesh = new THREE.Mesh(geometry, getToonMaterial(assets, color));
  mesh.scale.set(size[0], size[1], size[2]);
  mesh.castShadow = castShadow;
  group.add(mesh);

  if (outline) {
    const shell = new THREE.Mesh(geometry, assets.inkMaterial);
    shell.scale.set(
      size[0] + Math.min(0.01, size[0] * 0.11),
      size[1] + Math.min(0.01, size[1] * 0.11),
      size[2] + Math.min(0.01, size[2] * 0.11)
    );
    shell.visible = initialOutlineEnabled;
    outlineList.push(shell);
    group.add(shell);
  }

  return group;
}

const UP_Y = new THREE.Vector3(0, 1, 0);
const tmpDir = new THREE.Vector3();
const tmpUnit = new THREE.Vector3();

function pointSegment(
  segment: THREE.Group | undefined,
  fromY: number,
  fromZ: number,
  toY: number,
  toZ: number
): void {
  if (!segment) return;
  tmpDir.set(0, toY - fromY, toZ - fromZ);
  const len = tmpDir.length();
  segment.position.set(0, (fromY + toY) * 0.5, (fromZ + toZ) * 0.5);
  segment.scale.y = Math.max(0.0001, len);
  if (len > 1e-5) {
    tmpUnit.copy(tmpDir).divideScalar(len);
    segment.quaternion.setFromUnitVectors(UP_Y, tmpUnit);
  }
}

function pointSegment3D(
  segment: THREE.Object3D | undefined,
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number
): void {
  if (!segment) return;
  tmpDir.set(toX - fromX, toY - fromY, toZ - fromZ);
  const len = tmpDir.length();
  segment.position.set(
    (fromX + toX) * 0.5,
    (fromY + toY) * 0.5,
    (fromZ + toZ) * 0.5
  );
  segment.scale.y = Math.max(0.0001, len);
  if (len > 1e-5) {
    tmpUnit.copy(tmpDir).divideScalar(len);
    segment.quaternion.setFromUnitVectors(UP_Y, tmpUnit);
  }
}

function buildHumanCharacter(
  assets: SharedAnimaAssets,
  descriptor: AnimaCharacterDescriptor,
  outlineList: THREE.Mesh[],
  initialOutline: boolean,
  castShadow: boolean
): {
  rigGroup: THREE.Group;
  update: (cues: readonly AnimaActionCue[], time: number) => void;
  wardrobe: WardrobeRigController;
  setHistoricalAction: (actionId: HistoricalAnimationId | null, timeSec: number) => void;
  setUrbanPerformance: (input: UrbanPerformanceInput | null, timeSec: number) => void;
  setFacialState: (state: UniversalFacialState | null) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  applyLocomotionFrame: (
    frame: HumanLocomotionFrame,
    options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => void;
  getLocomotionProportions: () => HumanProportions;
} {
  const { skin, hair, shirt, pants, shoes } = descriptor.palette;
  const child = descriptor.id === 'leo';
  const older = descriptor.id === 'rosa';
  const elena = descriptor.id === 'elena-adult-f';

  const h = descriptor.heightMeters;
  const hip = h * (child ? 0.46 : 0.5);
  const torso = h * (child ? 0.34 : 0.355);
  const headW = child ? 0.268 : elena ? 0.227 : 0.245;
  const headH = child ? 0.265 : 0.254;
  const width = child ? 0.278 : elena ? 0.326 : older ? 0.35 : 0.404;
  const shoulder = width * 0.47;
  const armLength = h * 0.158;
  const footHeight = 0.047;
  const legColOffset = width * 0.235;
  const legTotal = Math.max(0.28, hip - footHeight);

  const locoProps: HumanProportions = {
    heightMeters: h,
    hipY: hip,
    hipHalfWidth: legColOffset,
    thighLength: legTotal * 0.505,
    shinLength: legTotal * 0.495,
    footHeight,
    footLength: h * 0.126,
    shoulderHalfWidth: shoulder,
    armLength: armLength * 1.85,
    ageGroup: child ? 'child' : older ? 'elder' : 'adult',
    seedOffset: computeCharacterSeedOffset(descriptor.id),
  };

  const part = (p: ToonPartParams) =>
    createToonPart(assets, outlineList, initialOutline, { castShadow, ...p });

  const rigGroup = new THREE.Group();
  rigGroup.name = `Rig humano ${descriptor.name}`;

  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  rigGroup.add(pelvis);

  pelvis.add(
    part({
      shape: 'box',
      at: [0, 0.04, 0],
      size: [width * 0.85, 0.18, 0.198],
      color: pants,
      outline: true,
    })
  );

  // Articulated Spine pivot inside Pelvis so upper torso counter-rotates cleanly against hip twist!
  const spine = new THREE.Group();
  spine.name = 'Spine';
  spine.position.set(0, 0.11, 0);
  pelvis.add(spine);

  const spineBody = new THREE.Group();
  spineBody.position.set(0, -0.11, 0);
  spine.add(spineBody);

  spineBody.add(
    part({
      shape: 'box',
      at: [0, torso * 0.47, 0],
      size: [width, torso * 0.89, width * 0.56],
      color: shirt,
      outline: true,
    })
  );
  spineBody.add(
    part({
      at: [0, torso * 0.89, 0.013],
      size: [width * 0.3, 0.161, 0.125],
      color: skin,
      outline: false,
    })
  );

  // Arms & forearms mounted on articulated spine
  const arms: THREE.Group[] = [];
  const wardrobeArmAnchors: THREE.Group[] = [];
  const forearms: THREE.Group[] = [];
  const hands: THREE.Group[] = [];
  const nativeArmShoulderCaps: THREE.Object3D[] = [];
  [-1, 1].forEach((s, i) => {
    const arm = new THREE.Group();
    arm.position.set(s * shoulder, torso * 0.78, 0);
    spineBody.add(arm);
    arms[i] = arm;

    const armAnchor = new THREE.Group();
    armAnchor.position.set(s * 0.042, 0, 0);
    arm.add(armAnchor);
    wardrobeArmAnchors[i] = armAnchor;

    const sleeveCap = part({
      at: [s * 0.037, -0.048, 0],
      size: [0.134, 0.155, 0.143],
      color: shirt,
      outline: true,
    });
    arm.add(sleeveCap);
    nativeArmShoulderCaps.push(sleeveCap);
    arm.add(
      part({
        at: [s * 0.042, -armLength * 0.56, 0],
        size: [0.087, armLength, 0.089],
        color: skin,
        outline: true,
      })
    );

    const forearm = new THREE.Group();
    forearm.position.set(s * 0.044, -armLength, 0);
    arm.add(forearm);
    forearms[i] = forearm;

    forearm.add(
      part({
        at: [0, -armLength * 0.34, 0],
        size: [0.077, armLength * 0.85, 0.082],
        color: skin,
        outline: true,
      })
    );
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -armLength * 0.79, 0.011);
    handGroup.add(
      part({
        at: [0, 0, 0],
        size: [0.088, 0.115, 0.073],
        color: skin,
        outline: true,
      })
    );
    forearm.add(handGroup);
    hands[i] = handGroup;
  });

  // Head mounted on articulated spine
  const head = new THREE.Group();
  head.position.set(0, h - hip - headH * 0.53, 0.023);
  spineBody.add(head);

  head.add(
    part({
      size: [headW, headH, headW * 0.9],
      color: skin,
      outline: true,
    })
  );

  if (elena) {
    const hairGroup = new THREE.Group();
    hairGroup.name = 'Cabello largo de Elena';
    const unit: [number, number, number] = [1, 1, 1];
    hairGroup.add(
      part({ geometry: assets.elenaHair.back, size: unit, color: hair, outline: true }),
      part({ geometry: assets.elenaHair.crown, size: unit, color: hair, outline: true }),
      part({ geometry: assets.elenaHair.swept, size: unit, color: '#6d493b', outline: true }),
      part({ geometry: assets.elenaHair.tucked, size: unit, color: '#604137', outline: true })
    );
    head.add(hairGroup);
  } else {
    head.add(
      part({
        at: [0, headH * 0.207, -headW * 0.15],
        size: [headW * 1.04, headH * 0.73, headW * 0.91],
        color: hair,
        outline: true,
      })
    );
  }

  if (older) {
    head.add(
      part({
        at: [0, headH * 0.223, -headW * 0.49],
        size: [0.127, 0.13, 0.117],
        color: hair,
        outline: true,
      })
    );
  }

  if (child) {
    head.add(
      part({
        at: [-0.044, headH * 0.33, 0.039],
        rotate: [0, 0.2, 0.4],
        size: [0.136, 0.073, 0.138],
        color: hair,
        outline: true,
      })
    );
  }

  // Ears & glasses (Rosa)
  [-1, 1].forEach((s) => {
    head.add(
      part({
        at: [s * headW * 0.474, -0.012, -0.009],
        size: [0.053, 0.071, 0.064],
        color: skin,
        outline: true,
      })
    );

    if (older) {
      head.add(
        part({
          shape: 'ring',
          at: [s * headW * 0.195, 0.005, headW * 0.462],
          size: [0.095, 0.075, 0.037],
          color: '#684e4a',
          outline: false,
        })
      );
    }
  });

  if (older) {
    head.add(
      part({
        shape: 'box',
        at: [0, 0.009, headW * 0.475],
        size: [0.026, 0.009, 0.017],
        color: '#684e4a',
        outline: false,
      })
    );
  }

  // Nose
  head.add(
    part({
      at: [0, -0.019, headW * 0.445],
      size: [0.035, 0.044, 0.044],
      color: skin,
      outline: false,
    })
  );

  // Articulated 3D universal face rig (eyeballs, upper/lower eyelids, independent brows, cheeks, jaw, lips, teeth, tongue)
  const faceRig = buildAnimaArticulatedFaceRig(head, {
    headW,
    headH,
    headD: headW * 0.9,
    faceFrontZ: headW * 0.445,
    skinColor: skin,
    lipColor: '#6d3f3a',
    scleraColor: '#fff4e4',
    eyeColor: '#372b28',
    browColor: hair,
    eyebrowShape: elena ? 'suave' : 'natural',
    eyeSize: child ? 1.06 : 1.0,
    mouthSize: child ? 0.94 : 1.0,
    isChild: child,
    isOlder: older,
    isStylizedBuiltIn: true,
    getToonMaterial: (color: string) => getToonMaterial(assets, color),
    castShadow,
  });

  let activeFacialState: UniversalFacialState | null = null;
  const idleFaceState = createNeutralUniversalFacialState();
  idleFaceState.smileL = 0.16;
  idleFaceState.smileR = 0.16;

  // Legs (IK segments) & feet
  const upper: THREE.Group[] = [];
  const lower: THREE.Group[] = [];
  const feet: THREE.Group[] = [];
  const nativeShoeMeshes: THREE.Object3D[] = [];
  [-1, 1].forEach((s, i) => {
    const legCol = new THREE.Group();
    legCol.position.set(s * width * 0.235, 0, 0);
    rigGroup.add(legCol);

    const up = new THREE.Group();
    up.add(
      part({
        shape: 'box',
        size: [width * 0.379, 1.16, width * 0.48],
        color: pants,
        outline: true,
      })
    );
    legCol.add(up);
    upper[i] = up;

    const lo = new THREE.Group();
    lo.add(
      part({
        shape: 'box',
        size: [width * 0.315, 1.17, width * 0.36],
        color: pants,
        outline: true,
      })
    );
    legCol.add(lo);
    lower[i] = lo;

    const ft = new THREE.Group();
    const shoePart = part({
      shape: 'box',
      size: [width * 0.34, 0.094, h * 0.126],
      color: shoes,
      outline: true,
    });
    ft.add(shoePart);
    nativeShoeMeshes.push(shoePart);
    legCol.add(ft);
    feet[i] = ft;
  });

  const wardrobeProps: HumanBodyProportions = {
    totalHeight: h,
    footHeight: 0.094,
    footHalfH: footHeight,
    legLength: legTotal,
    hipY: hip,
    torsoH: torso,
    torsoW: width,
    torsoD: width * 0.56,
    chestW: width,
    chestD: width * 0.56,
    waistW: width * 0.9,
    pelvisW: width * 0.85,
    pelvisD: 0.198,
    shoulderHalfW: shoulder,
    shoulderY: hip + torso * 0.78,
    neckH: 0.1,
    headY: h - headH * 0.53,
    headW,
    headH,
    headD: headW * 0.9,
    legColX: legColOffset,
    thighW: width * 0.379,
    shinW: width * 0.315,
    upperArmLen: armLength,
    forearmLen: armLength * 0.85,
    armThickness: 0.087,
    handRadius: 0.044,
    strideLength: legTotal * 0.28,
    stepLift: legTotal * 0.125,
    gaitFreq: child ? 5.2 : older ? 3.9 : 4.55,
    postureTilt: older ? 0.075 : 0.015,
    sitDrop: legTotal * 0.34,
    isChildScale: child,
    isOlderPosture: older,
  };

  // Built-in humans use i=0 as Right (-X) and i=1 as Left (+X)
  const wardrobe = createWardrobeRigController({
    rigKind: 'custom',
    proportions: wardrobeProps,
    anchors: {
      head,
      pelvis,
      torso: spineBody,
      armL: wardrobeArmAnchors[1],
      armR: wardrobeArmAnchors[0],
      forearmL: forearms[1],
      forearmR: forearms[0],
      handL: hands[1],
      handR: hands[0],
      upperLegL: upper[1],
      upperLegR: upper[0],
      lowerLegL: lower[1],
      lowerLegR: lower[0],
      footL: feet[1],
      footR: feet[0],
    },
    initialOutline,
    castShadow,
    offsets: {
      footBottomY: -footHeight,
    },
    onCoverageChange: (coverage) => {
      const hidesShoulder = coverage.coversTorsoInner || coverage.coversTorsoOuter;
      for (const cap of nativeArmShoulderCaps) {
        cap.visible = !hidesShoulder;
      }
      for (const shoe of nativeShoeMeshes) {
        shoe.visible = !coverage.coversFeet;
      }
    },
  });

  let activeHistoricalAction: HistoricalAnimationId | null = null;
  const setHistoricalAction = (actionId: HistoricalAnimationId | null, timeSec: number) => {
    activeHistoricalAction = actionId;
    if (!actionId) return;
    const pose = evaluateHistoricalAnimationPose(actionId, timeSec, locoProps.seedOffset);
    applyHistoricalPoseToHumanRig(
      {
        rigGroup,
        pelvis,
        spine,
        head,
        arms,
        forearms,
        upperLegs: upper,
        lowerLegs: lower,
        feet,
        hipY: hip,
        legLength: legTotal,
        footHalfH: footHeight,
        legColX: legColOffset,
        footZOffset: 0.033,
        pointSegment3D,
      },
      pose,
      timeSec
    );
    wardrobe.updateDynamicParts(pose.sitWeight, pose.walkAmplitude, 0, timeSec * pose.walkFreq);
    if (activeFacialState) {
      applyUniversalFacialStateToAnimaFace(faceRig, activeFacialState);
    } else {
      const blink = evaluateBlinkWeight(timeSec + locoProps.seedOffset * 0.4);
      idleFaceState.eyeOpenL = 1 - blink;
      idleFaceState.eyeOpenR = 1 - blink;
      applyUniversalFacialStateToAnimaFace(faceRig, idleFaceState);
    }
  };

  const setUrbanPerformance = (input: UrbanPerformanceInput | null, timeSec: number) => {
    if (!input) return;
    applyUrbanPoseToHumanRig(
      {
        rigGroup,
        pelvis,
        spine,
        head,
        arms,
        forearms,
        upperLegs: upper,
        lowerLegs: lower,
        feet,
        hipY: hip,
        legLength: legTotal,
        footHalfH: footHeight,
        legColX: legColOffset,
        footZOffset: 0.033,
        pointSegment3D,
      },
      input,
      timeSec
    );
    wardrobe.updateDynamicParts(
      input.pose.sitWeight,
      input.pose.walkAmplitude,
      0,
      timeSec * input.pose.walkFreq
    );
    if (input.facialState) {
      applyUniversalFacialStateToAnimaFace(faceRig, input.facialState);
    }
  };

  const locoFaceState = createNeutralUniversalFacialState();

  const applyLocomotionFrame = (
    frame: HumanLocomotionFrame,
    options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => {
    if (options?.applyRootTransform !== false) {
      rigGroup.position.set(frame.rootPos.x, frame.rootPos.y, frame.rootPos.z);
      rigGroup.rotation.y = frame.rootYaw;
    }

    pelvis.position.set(
      frame.pelvisLocalPos.x,
      frame.pelvisLocalPos.y,
      frame.pelvisLocalPos.z
    );
    pelvis.rotation.set(frame.pelvisRot.x, frame.pelvisRot.y, frame.pelvisRot.z);
    pelvis.scale.y = 1 + frame.breathLiftY * 1.4;

    spine.rotation.set(frame.spineRot.x, frame.spineRot.y, frame.spineRot.z);

    const faceHeadYaw = activeFacialState ? activeFacialState.headYaw : 0;
    const faceHeadPitch = activeFacialState ? activeFacialState.headPitch : 0;
    const faceHeadRoll = activeFacialState ? activeFacialState.headRoll : 0;
    head.rotation.set(
      frame.headRot.x + faceHeadPitch,
      frame.headRot.y + faceHeadYaw,
      frame.headRot.z + faceHeadRoll
    );

    // Legs: i=0 is Right (-X), i=1 is Left (+X)
    const legStates = [frame.rightLeg, frame.leftLeg] as const;
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const colX = s * legColOffset;
      const leg = legStates[i];
      pointSegment3D(
        upper[i],
        leg.hipLocal.x - colX,
        leg.hipLocal.y,
        leg.hipLocal.z,
        leg.kneeLocal.x - colX,
        leg.kneeLocal.y,
        leg.kneeLocal.z
      );
      pointSegment3D(
        lower[i],
        leg.kneeLocal.x - colX,
        leg.kneeLocal.y,
        leg.kneeLocal.z,
        leg.ankleLocal.x - colX,
        leg.ankleLocal.y,
        leg.ankleLocal.z
      );
      feet[i].position.set(
        leg.ankleLocal.x - colX,
        leg.ankleLocal.y,
        leg.ankleLocal.z + 0.033
      );
      feet[i].rotation.order = 'YXZ';
      feet[i].rotation.set(leg.anklePitch, leg.ankleYaw, leg.ankleRoll);
    }

    // Arms: i=0 is Right (-X), i=1 is Left (+X)
    const armStates = [frame.rightArm, frame.leftArm] as const;
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const a = armStates[i];
      arms[i].rotation.set(a.shoulderPitch, a.shoulderYaw, s * a.shoulderOut);
      forearms[i].rotation.set(-a.elbowFlex, 0, a.wristRoll);
    }

    if (activeFacialState) {
      applyUniversalFacialStateToAnimaFace(faceRig, activeFacialState);
    } else if (options?.applyFacialLayer !== false) {
      const f = frame.facial;
      const smileVal =
        f.expression === 'sonrisa'
          ? 0.72
          : f.expression === 'miedo'
            ? -0.35
            : f.expression === 'sorpresa'
              ? 0.05
              : Math.max(0.14, f.talkSmile);
      const openBase =
        f.expression === 'miedo' || f.expression === 'sorpresa' ? 1.24 : 1;
      const eyeOpen = Math.max(0, openBase * (1 - f.blink));
      locoFaceState.eyeOpenL = eyeOpen;
      locoFaceState.eyeOpenR = eyeOpen;
      locoFaceState.eyeSquintL = f.expression === 'sonrisa' ? 0.32 : f.expression === 'concentracion' ? 0.25 : 0;
      locoFaceState.eyeSquintR = locoFaceState.eyeSquintL;
      locoFaceState.jawOpen =
        f.expression === 'sorpresa' ? Math.max(f.talkJawOpen, 0.34) : f.talkJawOpen;
      locoFaceState.lowerLipDrop = locoFaceState.jawOpen * 0.45;
      locoFaceState.lipRound =
        f.expression === 'sorpresa' ? Math.max(f.talkLipRound, 0.42) : f.talkLipRound;
      locoFaceState.smileL = smileVal;
      locoFaceState.smileR = smileVal;
      locoFaceState.cheekL = Math.max(0, smileVal * 0.55);
      locoFaceState.cheekR = locoFaceState.cheekL;
      locoFaceState.browRaiseL =
        f.expression === 'miedo' || f.expression === 'sorpresa'
          ? 0.72
          : f.expression === 'concentracion'
            ? -0.22
            : 0;
      locoFaceState.browRaiseR = locoFaceState.browRaiseL;
      locoFaceState.browTiltL =
        f.expression === 'concentracion' ? 0.55 : f.expression === 'miedo' ? -0.58 : 0;
      locoFaceState.browTiltR = locoFaceState.browTiltL;
      locoFaceState.tension = f.expression === 'miedo' ? 0.5 : f.expression === 'concentracion' ? 0.3 : 0;
      applyUniversalFacialStateToAnimaFace(faceRig, locoFaceState);
    }
  };

  const update = (cues: readonly AnimaActionCue[], time: number) => {
    if (activeHistoricalAction) {
      setHistoricalAction(activeHistoricalAction, time);
      return;
    }
    const { action, previous, blend, elapsed } = actionAt(cues, time);
    const weight = (key: AnimaActionId) =>
      action === key ? blend : previous === key ? 1 - blend : 0;

    const walkWeight = weight('walk');
    const runWeight = weight('run');
    const locoWeight = Math.min(1, walkWeight + runWeight);

    // Pure walk/run in Elenco/Casa/Tren/Video automatically uses Human Locomotion Engine 2.0!
    if (locoWeight > 0.96 && weight('sit') < 0.02 && weight('pocket-check') < 0.02 && weight('wave') < 0.02 && weight('point') < 0.02) {
      rigGroup.position.set(0, 0, 0);
      rigGroup.rotation.y = 0;
      const frame = evaluateQuickStudioLocomotion(
        runWeight >= walkWeight ? 'run' : 'walk',
        locoProps,
        time
      );
      applyLocomotionFrame(frame, { applyRootTransform: false, applyFacialLayer: !activeFacialState });
      return;
    }

    rigGroup.position.set(0, 0, 0);
    rigGroup.rotation.y = 0;

    const pocketWeight = weight('pocket-check');
    let pocket = 0;
    if (pocketWeight > 0) {
      // Loop pocket-check cycle gently every 2.1s when inspected continuously
      const cycleElapsed = action === 'pocket-check' ? elapsed % 2.1 : elapsed;
      pocket = evaluatePocketCheckWeight(cycleElapsed) * pocketWeight;
    }

    const sit = action === 'stand' && previous === 'sit' ? 1 - blend : weight('sit');
    const seated =
      action === 'stand' && previous !== 'sit'
        ? (1 - ease(elapsed / 0.64)) * 0.85
        : sit;

    const bend = seated * hip * 0.47;
    const secT = time + locoProps.seedOffset;
    const breathWave = Math.sin(secT * 1.55);
    const idleSwayX = Math.sin(secT * 0.72) * 0.012 * (1 - seated);

    if (locoWeight > 0.02) {
      const locoFrame = evaluateQuickStudioLocomotion(
        runWeight >= walkWeight ? 'run' : 'walk',
        locoProps,
        time
      );
      pelvis.position.set(
        THREE.MathUtils.lerp(idleSwayX, locoFrame.pelvisLocalPos.x, locoWeight),
        THREE.MathUtils.lerp(hip - bend, locoFrame.pelvisLocalPos.y, locoWeight),
        THREE.MathUtils.lerp(0, locoFrame.pelvisLocalPos.z, locoWeight)
      );
      pelvis.rotation.set(
        THREE.MathUtils.lerp(older ? 0.075 : -seated * 0.09, locoFrame.pelvisRot.x, locoWeight),
        THREE.MathUtils.lerp(0, locoFrame.pelvisRot.y, locoWeight),
        THREE.MathUtils.lerp(0, locoFrame.pelvisRot.z, locoWeight)
      );
      spine.rotation.set(
        THREE.MathUtils.lerp(0, locoFrame.spineRot.x, locoWeight),
        THREE.MathUtils.lerp(0, locoFrame.spineRot.y, locoWeight),
        THREE.MathUtils.lerp(0, locoFrame.spineRot.z, locoWeight)
      );
      pelvis.scale.y = 1 + breathWave * 0.009;

      const legStates = [locoFrame.rightLeg, locoFrame.leftLeg] as const;
      const armStates = [locoFrame.rightArm, locoFrame.leftArm] as const;
      for (let i = 0; i < 2; i++) {
        const s = i === 0 ? -1 : 1;
        const colX = s * legColOffset;
        const leg = legStates[i];
        const idleHipY = hip - bend;
        const idleKneeY = (idleHipY + footHeight) * 0.5 + seated * h * 0.083;
        const idleKneeZ = seated * h * 0.19 * 0.6 + seated * h * 0.09 + 0.034;
        const idleFootZ = seated * h * 0.19;

        const hx = THREE.MathUtils.lerp(0, leg.hipLocal.x - colX, locoWeight);
        const hy = THREE.MathUtils.lerp(idleHipY, leg.hipLocal.y, locoWeight);
        const hz = THREE.MathUtils.lerp(0, leg.hipLocal.z, locoWeight);
        const kx = THREE.MathUtils.lerp(0, leg.kneeLocal.x - colX, locoWeight);
        const ky = THREE.MathUtils.lerp(idleKneeY, leg.kneeLocal.y, locoWeight);
        const kz = THREE.MathUtils.lerp(idleKneeZ, leg.kneeLocal.z, locoWeight);
        const ax = THREE.MathUtils.lerp(0, leg.ankleLocal.x - colX, locoWeight);
        const ay = THREE.MathUtils.lerp(footHeight, leg.ankleLocal.y, locoWeight);
        const az = THREE.MathUtils.lerp(idleFootZ, leg.ankleLocal.z, locoWeight);

        pointSegment3D(upper[i], hx, hy, hz, kx, ky, kz);
        pointSegment3D(lower[i], kx, ky, kz, ax, ay, az);
        feet[i].position.set(ax, ay, az + 0.033);
        feet[i].rotation.set(
          leg.anklePitch * locoWeight,
          leg.ankleYaw * locoWeight,
          leg.ankleRoll * locoWeight
        );

        const a = armStates[i];
        arms[i].rotation.set(
          THREE.MathUtils.lerp(-seated * 0.51, a.shoulderPitch, locoWeight),
          a.shoulderYaw * locoWeight,
          s * THREE.MathUtils.lerp(0.11, a.shoulderOut, locoWeight)
        );
        forearms[i].rotation.set(
          THREE.MathUtils.lerp(-0.14, -a.elbowFlex, locoWeight),
          0,
          0
        );
      }
    } else {
      pelvis.position.set(idleSwayX, hip - bend, 0);
      pelvis.rotation.set(older ? 0.075 : -seated * 0.09, 0, -idleSwayX * 0.8);
      spine.rotation.set(breathWave * 0.012, 0, idleSwayX * 0.6);
      pelvis.scale.y = 1 + breathWave * 0.009;

      for (let i = 0; i < 2; i++) {
        const legY = hip - bend;
        const pawY = footHeight;
        const pawZ = seated * h * 0.19;
        const kneeY = (legY + pawY) * 0.5 + seated * h * 0.083;
        const kneeZ = pawZ * 0.6 + seated * h * 0.09 + 0.034;

        pointSegment(upper[i], legY, 0, kneeY, kneeZ);
        pointSegment(lower[i], kneeY, kneeZ, pawY, pawZ);
        feet[i].position.set(0, pawY, pawZ + 0.033);
        feet[i].rotation.set(0, (i === 0 ? -1 : 1) * 0.05, 0);

        const arm = arms[i];
        const forearm = forearms[i];
        const point = i === 1 ? weight('point') : 0;
        const wave = i === 1 ? weight('wave') : 0;
        const pocketHand = i === 1 ? pocket : 0;

        arm.rotation.set(
          -point * 1.48 - seated * 0.51 - wave * 0.57 - pocketHand * 0.2,
          0,
          (i === 0 ? -1 : 1) * (0.11 + wave * 1.95 + point * 0.19) - pocketHand * 0.27
        );
        forearm.rotation.set(
          -0.14 - point * 0.13 - wave * 0.41 - pocketHand * 0.31,
          0,
          wave * (-0.46 + Math.sin(time * 8) * 0.49) - pocketHand * 0.13
        );
      }
    }

    const faceHeadYaw = activeFacialState ? activeFacialState.headYaw : 0;
    const faceHeadPitch = activeFacialState ? activeFacialState.headPitch : 0;
    const faceHeadRoll = activeFacialState ? activeFacialState.headRoll : 0;

    head.rotation.y = Math.sin(time * 1.55) * 0.6 * weight('look') + faceHeadYaw;
    head.rotation.x =
      Math.sin(secT * 1.13) * 0.025 +
      (older ? 0.05 : 0) +
      pocket * 0.48 -
      runWeight * 0.06 +
      faceHeadPitch;
    head.rotation.z = faceHeadRoll;

    if (activeFacialState) {
      applyUniversalFacialStateToAnimaFace(faceRig, activeFacialState);
    } else {
      const blink = evaluateBlinkWeight(time + locoProps.seedOffset * 0.4);
      idleFaceState.eyeOpenL = 1 - blink;
      idleFaceState.eyeOpenR = 1 - blink;
      applyUniversalFacialStateToAnimaFace(faceRig, idleFaceState);
    }
  };

  const setFacialState = (state: UniversalFacialState | null) => {
    activeFacialState = state;
    if (state) {
      applyUniversalFacialStateToAnimaFace(faceRig, state);
    } else {
      idleFaceState.eyeOpenL = 1;
      idleFaceState.eyeOpenR = 1;
      applyUniversalFacialStateToAnimaFace(faceRig, idleFaceState);
    }
  };

  const getHeadWorldPosition = (out: THREE.Vector3) => {
    head.getWorldPosition(out);
    return out;
  };

  const getLocomotionProportions = (): HumanProportions => ({ ...locoProps });

  return {
    rigGroup,
    update,
    wardrobe,
    setHistoricalAction,
    setUrbanPerformance,
    setFacialState,
    getHeadWorldPosition,
    applyLocomotionFrame,
    getLocomotionProportions,
  };
}

function buildPetCharacter(
  assets: SharedAnimaAssets,
  descriptor: AnimaCharacterDescriptor,
  outlineList: THREE.Mesh[],
  initialOutline: boolean,
  castShadow: boolean
): { rigGroup: THREE.Group; update: (cues: readonly AnimaActionCue[], time: number) => void } {
  const cat = descriptor.kind === 'cat';
  const { skin: fur, hair: dark, shirt: cream, pants: iris, shoes: paws } = descriptor.palette;
  const breathRate = cat ? 2.2 : 2.7;

  const part = (p: ToonPartParams) =>
    createToonPart(assets, outlineList, initialOutline, { castShadow, ...p });

  const rigGroup = new THREE.Group();
  rigGroup.name = cat ? 'Rig cuadrúpedo gato' : 'Rig cuadrúpedo perro';
  rigGroup.scale.setScalar(cat ? 1 : 1.03);

  // Body
  const body = new THREE.Group();
  rigGroup.add(body);
  body.add(
    part({
      size: [cat ? 0.268 : 0.337, 0.286, cat ? 0.566 : 0.61],
      color: fur,
      outline: true,
    }),
    part({
      at: [0, -0.05, 0.095],
      size: [0.25, 0.24, 0.364],
      color: cream,
      outline: false,
    })
  );

  if (cat) {
    for (const s of [-1, 1]) {
      body.add(
        part({
          at: [s * 0.123, 0.019, -0.118],
          rotate: [0.25, 0, s * 0.12],
          size: [0.034, 0.132, 0.066],
          color: dark,
          outline: false,
        }),
        part({
          at: [s * 0.121, 0.035, -0.035],
          rotate: [0.27, 0, s * 0.12],
          size: [0.031, 0.122, 0.052],
          color: dark,
          outline: false,
        })
      );
    }
  } else {
    body.add(
      part({
        at: [0.137, 0.058, -0.108],
        size: [0.08, 0.19, 0.255],
        color: dark,
        outline: false,
      })
    );
  }
  body.add(
    part({
      at: [0, 0.02, 0.202],
      size: [0.26, 0.284, 0.216],
      color: fur,
      outline: false,
    })
  );

  // Head
  const head = new THREE.Group();
  rigGroup.add(head);
  head.add(
    part({
      size: [cat ? 0.322 : 0.341, 0.276, 0.262],
      color: fur,
      outline: true,
    })
  );

  const eyes: THREE.Group[] = [];
  [-1, 1].forEach((s, i) => {
    if (cat) {
      head.add(
        part({
          shape: 'cone',
          at: [s * 0.114, 0.139, -0.014],
          rotate: [0.08, 0, -s * 0.26],
          size: [0.148, 0.199, 0.104],
          color: fur,
          outline: true,
        }),
        part({
          shape: 'cone',
          at: [s * 0.114, 0.146, 0.013],
          rotate: [0.08, 0, -s * 0.26],
          size: [0.096, 0.131, 0.066],
          color: '#d88b78',
          outline: false,
        })
      );
    } else {
      head.add(
        part({
          at: [s * 0.163, 0.032, -0.009],
          rotate: [0.1, 0, s * 0.33],
          size: [0.113, 0.239, 0.127],
          color: dark,
          outline: true,
        })
      );
    }

    const eye = new THREE.Group();
    eye.position.set(s * 0.075, 0.016, 0.112);
    eye.rotation.set(0, s * 0.24, 0);
    eye.add(
      part({
        size: [0.082, cat ? 0.1 : 0.078, 0.035],
        color: cat ? '#ebedc7' : '#fff1d6',
        outline: true,
      }),
      part({ at: [0, 0, 0.013], size: [0.064, 0.073, 0.024], color: iris, outline: false }),
      part({
        at: [0, -0.002, 0.024],
        size: [cat ? 0.028 : 0.04, 0.056, 0.012],
        color: '#262623',
        outline: false,
      }),
      part({
        at: [-0.011, 0.018, 0.027],
        size: [0.017, 0.017, 0.009],
        color: '#fff8e9',
        outline: false,
      })
    );
    head.add(eye);
    eyes[i] = eye;

    if (cat) {
      head.add(
        part({
          at: [s * 0.042, -0.041, 0.131],
          size: [0.107, 0.077, 0.077],
          color: cream,
          outline: false,
        })
      );
    }
  });

  if (cat) {
    head.add(
      part({
        at: [0, 0.086, 0.101],
        size: [0.042, 0.072, 0.035],
        rotate: [0.28, 0, 0],
        color: dark,
        outline: false,
      }),
      part({
        shape: 'cone',
        at: [0, -0.026, 0.173],
        rotate: [0, 0, Math.PI],
        size: [0.057, 0.042, 0.036],
        color: '#854d4d',
        outline: false,
      }),
      part({
        shape: 'arc',
        at: [-0.017, -0.057, 0.17],
        rotate: [0, 0, 3.59],
        size: [0.051, 0.045, 0.02],
        color: '#634237',
        outline: false,
      }),
      part({
        shape: 'arc',
        at: [0.017, -0.057, 0.17],
        rotate: [0, 0, 3.46],
        size: [0.051, 0.045, 0.02],
        color: '#634237',
        outline: false,
      })
    );
  } else {
    head.add(
      part({
        at: [0, -0.04, 0.147],
        size: [0.201, 0.126, 0.169],
        color: cream,
        outline: true,
      }),
      part({
        at: [0, -0.021, 0.211],
        size: [0.09, 0.058, 0.059],
        color: '#332b26',
        outline: true,
      }),
      part({
        shape: 'arc',
        at: [0, -0.072, 0.21],
        rotate: [0, 0, 3.55],
        size: [0.087, 0.049, 0.025],
        color: '#775343',
        outline: false,
      })
    );
  }

  // Four legs
  const upper: THREE.Group[] = [];
  const lower: THREE.Group[] = [];
  const feet: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const legCol = new THREE.Group();
    legCol.position.set((i % 2 === 0 ? -1 : 1) * (cat ? 0.09 : 0.114), 0, 0);
    rigGroup.add(legCol);

    const up = new THREE.Group();
    up.add(
      part({
        size: [i < 2 ? 0.079 : 0.128, 1.27, i < 2 ? 0.087 : 0.152],
        color: fur,
        outline: true,
      })
    );
    legCol.add(up);
    upper[i] = up;

    const lo = new THREE.Group();
    lo.add(
      part({
        size: [0.07, 1.26, 0.077],
        color: fur,
        outline: true,
      })
    );
    legCol.add(lo);
    lower[i] = lo;

    const ft = new THREE.Group();
    ft.add(
      part({
        at: [0, 0, 0.01],
        size: [0.084, 0.062, 0.109],
        color: paws,
        outline: true,
      })
    );
    legCol.add(ft);
    feet[i] = ft;
  }

  // 4-segment articulated tail
  const tail: THREE.Group[] = [];
  const t0 = new THREE.Group();
  t0.add(part({ at: [0, 0, -0.056], size: [0.072, 0.074, 0.157], color: fur, outline: true }));
  rigGroup.add(t0);
  tail[0] = t0;

  const t1 = new THREE.Group();
  t1.position.set(0, 0, -0.105);
  t1.add(part({ at: [0, 0, -0.053], size: [0.064, 0.063, 0.145], color: fur, outline: true }));
  t0.add(t1);
  tail[1] = t1;

  const t2 = new THREE.Group();
  t2.position.set(0, 0, -0.099);
  t2.add(part({ at: [0, 0, -0.048], size: [0.055, 0.055, 0.13], color: fur, outline: true }));
  t1.add(t2);
  tail[2] = t2;

  const t3 = new THREE.Group();
  t3.position.set(0, 0, -0.09);
  t3.add(part({ at: [0, 0, -0.033], size: [0.048, 0.048, 0.096], color: dark, outline: true }));
  t2.add(t3);
  tail[3] = t3;

  const update = (cues: readonly AnimaActionCue[], time: number) => {
    const { action, previous, blend, elapsed } = actionAt(cues, time);
    const phase = time * (cat ? 6.8 : 7.5);
    const breath = Math.sin(time * breathRate) * 0.009;
    const seated = (key: AnimaActionId) => (key === 'sit' || key === 'groom' ? 1 : 0);

    const walk = action === 'walk' ? blend : previous === 'walk' ? 1 - blend : 0;
    const sitting = THREE.MathUtils.lerp(seated(previous), seated(action), blend);
    const lying = action === 'lie' ? blend : previous === 'lie' ? 1 - blend : 0;
    const groom = action === 'groom' ? blend : previous === 'groom' ? 1 - blend : 0;
    const swipe = (Math.sin(time * 4.7) + 1) * 0.5;
    const look = action === 'look' ? blend : 0;

    const bodyY = 0.302 - sitting * 0.075 - lying * 0.145 + breath;
    body.position.set(0, bodyY, -0.036);
    body.scale.set(1 + breath, 1 + breath, 1);
    body.rotation.x = sitting * -0.28;

    head.position.set(0, 0.43 - sitting * 0.014 - lying * 0.15 + breath, 0.208 + lying * 0.03);
    head.rotation.set(
      groom * (0.15 + swipe * 0.16) + lying * 0.1,
      look * Math.sin(elapsed * 1.7) * 0.6,
      groom * -0.12
    );

    const blink = Math.max(
      evaluateBlinkWeight(time),
      action === 'blink' ? Math.max(0, Math.cos(elapsed * 3)) ** 18 : 0,
      groom * swipe * 0.3
    );
    const eyeScaleY = Math.max(0.13, 1 - blink * 0.92);
    for (const eye of eyes) {
      eye.scale.y = eyeScaleY;
    }

    tail[0].position.set(0, bodyY + 0.022, -0.291);
    tail[0].rotation.set(
      0.75 - lying * 0.45,
      Math.sin(time * (action === 'tail' ? 7 : 2.15)) * (action === 'tail' ? 0.56 : 0.25),
      0.09
    );
    for (let i = 1; i < tail.length; i++) {
      tail[i].rotation.x = cat ? 0.25 + i * 0.09 : 0.36;
      tail[i].rotation.y = Math.sin(time * 2.8 - i * 0.64) * 0.12;
    }

    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      const step = phase + (i === 0 || i === 3 ? 0 : Math.PI);
      const hipY = bodyY + (front ? 0.023 + sitting * 0.04 : 0.005 - sitting * 0.049);
      const hipZ = front ? 0.15 : -0.222;
      const pawY =
        0.031 +
        Math.max(0, Math.sin(step)) * walk * 0.101 +
        (i === 1 ? groom * (0.292 + swipe * 0.075) : 0);
      const pawZ =
        hipZ +
        (front ? 0.035 : sitting * 0.1) -
        Math.cos(step) * walk * 0.089 +
        (lying ? lying * (front ? 0.18 : -0.077) : 0) +
        (i === 1 ? groom * (0.12 + swipe * 0.035) : 0);
      const kneeY = (hipY + pawY) * 0.48 + 0.014;
      const kneeZ = (hipZ + pawZ) * 0.5 + (front ? -0.062 : 0.084);

      pointSegment(upper[i], hipY, hipZ, kneeY, kneeZ);
      pointSegment(lower[i], kneeY, kneeZ, pawY, pawZ);
      feet[i].position.set(0, pawY, pawZ);
    }
  };

  return { rigGroup, update };
}

function createBuilderContext(assets: SharedAnimaAssets): SharedAnimaBuilderContext {
  return {
    geometries: assets.geometries,
    elenaHair: assets.elenaHair,
    inkMaterial: assets.inkMaterial,
    getToonMaterial: (color: string) => getToonMaterial(assets, color),
  };
}

function wrapBuiltCharacterHandle(
  assets: SharedAnimaAssets,
  descriptor: AnimaCharacterDescriptor,
  built: {
    rigGroup: THREE.Group;
    update: (cues: readonly AnimaActionCue[], time: number) => void;
    wardrobe?: WardrobeRigController;
    setHistoricalAction?: (actionId: HistoricalAnimationId | null, timeSec: number) => void;
    setUrbanPerformance?: (input: UrbanPerformanceInput | null, timeSec: number) => void;
    setFacialState?: (state: UniversalFacialState | null) => void;
    getHeadWorldPosition?: (out: THREE.Vector3) => THREE.Vector3;
    applyLocomotionFrame?: (
      frame: HumanLocomotionFrame,
      options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
    ) => void;
    getLocomotionProportions?: () => HumanProportions;
  },
  outlineList: THREE.Mesh[],
  initialAction: AnimaActionId,
  resolveAction: (action: AnimaActionId) => AnimaActionId
): AnimaCharacterHandle {
  const human = descriptor.kind === 'human';
  const root = new THREE.Group();
  root.name = descriptor.name;

  // Soft contact shadow directly beneath character origin
  const shadow = new THREE.Mesh(assets.contactPlane, assets.contactMaterial);
  shadow.position.set(0, 0.006, 0);
  shadow.rotation.set(-Math.PI / 2, 0, 0);
  const shadowScale = human
    ? Math.max(0.58, Math.min(1.08, descriptor.heightMeters / 1.72))
    : 1;
  shadow.scale.set((human ? 0.78 : 0.82) * shadowScale, (human ? 0.6 : 1.1) * shadowScale, 1);
  root.add(shadow);
  root.add(built.rigGroup);

  let cues: AnimaActionCue[] = [{ animation: initialAction, start: 0 }];
  let currentAction: AnimaActionId = initialAction;

  built.update(cues, 0);

  return {
    id: descriptor.id,
    descriptor,
    group: root,
    setAction: (nextAction: AnimaActionId, timeSec: number, instant = false) => {
      built.setHistoricalAction?.(null, timeSec);
      const resolved = resolveAction(nextAction);
      if (instant) {
        cues = [{ animation: resolved, start: 0 }];
        currentAction = resolved;
        built.update(cues, timeSec);
        return;
      }
      if (resolved === currentAction) return;
      cues = [
        { animation: currentAction, start: Math.max(0, timeSec - 1) },
        { animation: resolved, start: timeSec },
      ];
      currentAction = resolved;
      built.update(cues, timeSec);
    },
    setHistoricalAction: built.setHistoricalAction,
    setUrbanPerformance: built.setUrbanPerformance,
    setOutline: (enabled: boolean) => {
      for (const mesh of outlineList) {
        mesh.visible = enabled;
      }
      built.wardrobe?.setOutline(enabled);
    },
    setOutfit: built.wardrobe
      ? (outfit: OutfitConfig | null) => {
          built.wardrobe?.applyOutfit(outfit);
        }
      : undefined,
    setFacialState: built.setFacialState,
    getHeadWorldPosition: built.getHeadWorldPosition,
    applyLocomotionFrame: built.applyLocomotionFrame
      ? (frame, options) => {
          if (options?.applyRootTransform !== false) {
            root.position.set(frame.rootPos.x, frame.rootPos.y, frame.rootPos.z);
            root.rotation.y = frame.rootYaw;
            shadow.position.set(
              frame.pelvisLocalPos.x,
              Math.max(0.005, -frame.rootPos.y + Math.min(frame.leftLeg.groundY, frame.rightLeg.groundY) + 0.006),
              frame.pelvisLocalPos.z
            );
          }
          built.applyLocomotionFrame?.(frame, {
            ...options,
            applyRootTransform: false,
          });
        }
      : undefined,
    getLocomotionProportions: built.getLocomotionProportions,
    update: (timeSec: number) => {
      shadow.position.set(0, 0.006, 0);
      built.update(cues, timeSec);
    },
    dispose: () => {
      built.wardrobe?.dispose();
      // Geometries and materials are shared across character instances for instant switching;
      // detach root cleanly from any parent scene.
      root.parent?.remove(root);
    },
  };
}

function buildBuiltInHumanProfile(descriptor: AnimaCharacterDescriptor): HumanCharacterProfile {
  if (descriptor.id === 'elena-adult-f') return createElenaProfile();
  if (descriptor.id === 'daniel') return createDanielProfile();
  if (descriptor.id === 'leo') {
    const p = createHumanProfileFromBaseMesh('nino', descriptor.name);
    p.builtInId = 'leo';
    p.isBuiltInProtagonist = true;
    p.identity.id = descriptor.id;
    p.identity.shortName = descriptor.shortName;
    p.body.heightMeters = descriptor.heightMeters;
    p.identity.heightMeters = descriptor.heightMeters;
    p.skin.skinColor = descriptor.palette.skin;
    p.skin.freckles = 0.25;
    p.hair.style = 'corto_despeinado';
    p.hair.color = descriptor.palette.hair;
    p.eyes.browColor = descriptor.palette.hair;
    if (p.outfits[0]) {
      p.outfits[0].topStyle = 'camiseta';
      p.outfits[0].topColor = descriptor.palette.shirt;
      p.outfits[0].bottomStyle = 'jeans';
      p.outfits[0].bottomColor = descriptor.palette.pants;
      p.outfits[0].footwearStyle = 'tenis';
      p.outfits[0].footwearColor = descriptor.palette.shoes;
    }
    return p;
  }
  const p = createHumanProfileFromBaseMesh('adulto_mayor_f', descriptor.name);
  p.builtInId = 'rosa';
  p.isBuiltInProtagonist = true;
  p.identity.id = descriptor.id;
  p.identity.shortName = descriptor.shortName;
  p.body.heightMeters = descriptor.heightMeters;
  p.identity.heightMeters = descriptor.heightMeters;
  p.skin.skinColor = descriptor.palette.skin;
  p.hair.style = 'chongo';
  p.hair.color = descriptor.palette.hair;
  p.eyes.browColor = descriptor.palette.hair;
  if (p.outfits[0]) {
    p.outfits[0].topStyle = 'blusa';
    p.outfits[0].topColor = descriptor.palette.shirt;
    p.outfits[0].bottomStyle = 'pantalon_recto';
    p.outfits[0].bottomColor = descriptor.palette.pants;
    p.outfits[0].footwearStyle = 'zapatos';
    p.outfits[0].footwearColor = descriptor.palette.shoes;
  }
  return p;
}

function wrapStylizedHumanAsAnimaHandle(
  assets: SharedAnimaAssets,
  descriptor: AnimaCharacterDescriptor,
  profile: HumanCharacterProfile,
  options: AnimaCharacterOptions | undefined,
  initialAction: AnimaActionId,
  resolveAction: (action: AnimaActionId) => AnimaActionId
): AnimaCharacterHandle {
  const rig = buildStylizedHumanRig(profile, {
    lod: 0,
    castShadow: options?.castShadow ?? false,
    outline: options?.outline ?? false,
  });

  const handle = wrapBuiltCharacterHandle(
    assets,
    descriptor,
    {
      rigGroup: rig.root,
      update: (cues, time) => rig.updateAnimaCues(cues, time),
      wardrobe: rig.wardrobe,
      setHistoricalAction: (actionId, timeSec) => rig.setHistoricalAction(actionId, timeSec),
      setUrbanPerformance: (input, timeSec) => rig.setUrbanPerformance(input, timeSec),
      setFacialState: (state) => rig.setFacialState(state),
      getHeadWorldPosition: (out) => rig.getHeadWorldPosition(out),
      applyLocomotionFrame: (frame, opts) => rig.applyLocomotionFrame(frame, opts),
      getLocomotionProportions: () => rig.getLocomotionProportions(),
    },
    [],
    initialAction,
    resolveAction
  );

  const origDispose = handle.dispose;
  return {
    ...handle,
    setOutline: (enabled: boolean) => {
      rig.setOutline(enabled);
      rig.wardrobe.setOutline(enabled);
    },
    dispose: () => {
      rig.dispose();
      origDispose();
    },
  };
}

export function createCharacterFromConfig(
  config: CharacterConfig,
  options?: AnimaCharacterOptions
): AnimaCharacterHandle {
  const assets = getSharedAssets();
  const descriptor = characterConfigToDescriptor(config);
  const resolveHumanAction = (action: AnimaActionId): AnimaActionId =>
    HUMAN_ANIMATIONS.includes(action) ? action : 'idle';
  const initialAction = resolveHumanAction(options?.action ?? config.defaultAction ?? 'idle');

  if (!options?.legacyStyle) {
    const profile = createHumanProfileFromLegacyCharacterConfig(config);
    return wrapStylizedHumanAsAnimaHandle(
      assets,
      descriptor,
      profile,
      options,
      initialAction,
      resolveHumanAction
    );
  }

  const initialOutline = options?.outline ?? config.materials.outlineDefault ?? true;
  const castShadow = options?.castShadow ?? false;

  const outlineList: THREE.Mesh[] = [];
  const built = buildCustomHumanCharacter(
    createBuilderContext(assets),
    config,
    outlineList,
    initialOutline,
    castShadow
  );

  return wrapBuiltCharacterHandle(
    assets,
    descriptor,
    built,
    outlineList,
    initialAction,
    resolveHumanAction
  );
}

export function createAnimaCharacter(
  id: AnimaCharacterId,
  options?: AnimaCharacterOptions
): AnimaCharacterHandle {
  const descriptor = findAnimaCharacter(id);
  if (descriptor.isCustom && descriptor.creatureConfig) {
    return createCreatureCharacterHandleFromConfig(descriptor.creatureConfig, options);
  }
  if (descriptor.isCustom && descriptor.arthropodConfig) {
    return createArthropodCharacterHandleFromConfig(descriptor.arthropodConfig, options);
  }
  if (descriptor.isCustom && descriptor.aquaticConfig) {
    return createAquaticCharacterHandleFromConfig(descriptor.aquaticConfig, options);
  }
  if (descriptor.isCustom && descriptor.reptileConfig) {
    return createReptileCharacterHandleFromConfig(descriptor.reptileConfig, options);
  }
  if (descriptor.isCustom && descriptor.amphibianConfig) {
    return createAmphibianCharacterHandleFromConfig(descriptor.amphibianConfig, options);
  }
  if (descriptor.isCustom && descriptor.birdConfig) {
    return createBirdCharacterHandleFromConfig(descriptor.birdConfig, options);
  }
  if (descriptor.isCustom && descriptor.animalConfig) {
    return createAnimalCharacterHandleFromConfig(descriptor.animalConfig, options);
  }
  if (descriptor.isCustom && descriptor.config) {
    return createCharacterFromConfig(descriptor.config, options);
  }

  const assets = getSharedAssets();
  const human = descriptor.kind === 'human';
  const initialAction = resolveCharacterAction(id, options?.action ?? 'idle');

  if (human && !options?.legacyStyle) {
    const profile = buildBuiltInHumanProfile(descriptor);
    return wrapStylizedHumanAsAnimaHandle(
      assets,
      descriptor,
      profile,
      options,
      initialAction,
      (next) => resolveCharacterAction(id, next)
    );
  }

  const initialOutline = options?.outline ?? true;
  const castShadow = options?.castShadow ?? false;

  const outlineList: THREE.Mesh[] = [];
  const built = human
    ? buildHumanCharacter(assets, descriptor, outlineList, initialOutline, castShadow)
    : buildPetCharacter(assets, descriptor, outlineList, initialOutline, castShadow);

  return wrapBuiltCharacterHandle(
    assets,
    descriptor,
    built,
    outlineList,
    initialAction,
    (next) => resolveCharacterAction(id, next)
  );
}
