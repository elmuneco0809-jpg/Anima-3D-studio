import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  birdConfigToDescriptor,
  cloneBirdConfig,
  mapAnimaActionToBirdAnimation,
  type BirdAnimationId,
  type BirdBehaviorId,
  type BirdComputedProportions,
  type BirdConfig,
  type BirdPerchSurface,
  type BirdWingPoseId,
} from './BirdConfig';
import {
  computeBirdProportions,
  findBirdSpecies,
} from './BirdCatalog';
import {
  createNeutralBirdBehaviorOffsets,
  evaluateBirdBehaviorPose,
  lerpBirdBehaviorOffsets,
} from './BirdBehavior';
import {
  evaluateBirdPose,
  resolveCompatibleBirdAnimation,
  type BirdWingJointAngles,
  type EvaluatedBirdPose,
} from './BirdAnimations';
import {
  getBirdMaterialBank,
  getBirdRegionMaterial,
  getBirdSolidMaterial,
  type BirdPlumageRegion,
} from './BirdMaterials';
import type { AnimaActionId } from '../characters/animaCharactersData';
import type { AnimaCharacterHandle, AnimaCharacterOptions } from '../characters/AnimaCharacterBuilder';

export interface BirdRigHandle {
  config: BirdConfig;
  proportions: BirdComputedProportions;
  group: THREE.Group;
  rigGroup: THREE.Group;
  jointNames: readonly string[];
  setAnimation: (animation: BirdAnimationId, timeSec: number, instant?: boolean) => void;
  setWingPose: (wingPose: BirdWingPoseId) => void;
  setBehavior: (behavior: BirdBehaviorId) => void;
  setPerchSurface: (surface: BirdPerchSurface, showPreviewPerch?: boolean) => void;
  setOutline: (enabled: boolean) => void;
  /** Toggle lightweight glowing joint markers (shoulder, elbow, wrist, head, tail, feet) for Flight Lab inspection */
  setJointMarkersVisible: (visible: boolean) => void;
  /** Apply an externally evaluated pose (e.g. Avian Flight Engine 1.0) directly to joints with zero rebuild */
  applyExternalPose: (pose: EvaluatedBirdPose) => void;
  /** Updates colors, plumage patterns, eye/beak/leg color IN-PLACE without rebuilding geometry */
  updateAppearance: (nextConfig: BirdConfig) => void;
  update: (timeSec: number) => void;
  getMinFootBottomY: () => number;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

type BirdGeomShape = 'sphere' | 'box' | 'cyl' | 'cone' | 'taper' | 'feather' | 'claw';

interface SharedBirdGeometries {
  sphere: THREE.BufferGeometry;
  box: THREE.BufferGeometry;
  cyl: THREE.BufferGeometry;
  cone: THREE.BufferGeometry;
  taper: THREE.BufferGeometry;
  feather: THREE.BufferGeometry;
  claw: THREE.BufferGeometry;
  upperLidShell: THREE.BufferGeometry;
  lowerLidShell: THREE.BufferGeometry;
}

let sharedBirdGeos: SharedBirdGeometries | null = null;

function createFeatherBladeGeometry(): THREE.BufferGeometry {
  // Stylized tapered low-poly flight feather vane extending along +X from x=0 to x=1
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.22);
  shape.quadraticCurveTo(0.45, -0.52, 0.90, -0.24);
  shape.quadraticCurveTo(1.04, 0.0, 0.90, 0.24);
  shape.quadraticCurveTo(0.45, 0.52, 0, 0.22);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: false,
    curveSegments: 5,
  });
  geo.translate(0, 0, -0.06);
  // Rotate so length is along +X, width along -Z/+Z, thin thickness along Y
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedClawGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.18, 0.48),
    new THREE.Vector3(0, -0.64, 0.84),
    new THREE.Vector3(0, -1.0, 0.62),
  ]);
  return new THREE.TubeGeometry(curve, 7, 0.14, 5, false);
}

function getSharedBirdGeometries(): SharedBirdGeometries {
  if (sharedBirdGeos) return sharedBirdGeos;
  sharedBirdGeos = {
    sphere: new THREE.SphereGeometry(0.5, 14, 10),
    box: new RoundedBoxGeometry(1, 1, 1, 1, 0.14),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
    cone: new THREE.ConeGeometry(0.5, 1, 9),
    taper: new THREE.CylinderGeometry(0.32, 0.5, 1, 10),
    feather: createFeatherBladeGeometry(),
    claw: createCurvedClawGeometry(),
    upperLidShell: new THREE.SphereGeometry(0.54, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55),
    lowerLidShell: new THREE.SphereGeometry(0.535, 10, 6, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45),
  };
  return sharedBirdGeos;
}

/**
 * Structural key containing ONLY geometry-affecting dimensions & species/age.
 * Changing plumage pattern, any of the 6 region colors, accent/eye/beak/leg colors,
 * wingPose, behavior, animation, perchSurface, or outline keeps this key identical
 * so PedroViewport updates the bird IN-PLACE with ZERO rebuild!
 */
export function getBirdStructureKey(config: BirdConfig): string {
  const a = config.anatomy;
  return [
    config.species,
    config.ageStage,
    a.overallSize.toFixed(3),
    a.build.toFixed(3),
    a.neckLength.toFixed(3),
    a.headSize.toFixed(3),
    a.beakLength.toFixed(3),
    a.beakThickness.toFixed(3),
    a.eyeSize.toFixed(3),
    a.wingLength.toFixed(3),
    a.tailLength.toFixed(3),
    a.legLength.toFixed(3),
    a.clawSize.toFixed(3),
  ].join('|');
}

const UP_Y = new THREE.Vector3(0, 1, 0);
const _segDir = new THREE.Vector3();
const _segUnit = new THREE.Vector3();

function orientLimbSegment(
  seg: THREE.Group,
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number
): void {
  _segDir.set(toX - fromX, toY - fromY, toZ - fromZ);
  const len = _segDir.length();
  seg.position.set((fromX + toX) * 0.5, (fromY + toY) * 0.5, (fromZ + toZ) * 0.5);
  seg.scale.y = Math.max(0.001, len);
  if (len > 1e-5) {
    _segUnit.copy(_segDir).divideScalar(len);
    seg.quaternion.setFromUnitVectors(UP_Y, _segUnit);
  }
}

interface BirdPartSpec {
  shape?: BirdGeomShape;
  at?: [number, number, number];
  size: [number, number, number];
  rotate?: [number, number, number];
  mat: THREE.Material;
  role?: BirdPlumageRegion | 'beak' | 'leg' | 'iris' | 'static';
  doubleSided?: boolean;
  outline?: boolean;
  name?: string;
}

export function createBirdRig(
  initialConfig: BirdConfig,
  options?: {
    outline?: boolean;
    castShadow?: boolean;
    previewMode?: boolean;
    showPreviewPerch?: boolean;
  }
): BirdRigHandle {
  let config = cloneBirdConfig(initialConfig);
  const sp = findBirdSpecies(config.species);
  const p = computeBirdProportions(config);
  const bank = getBirdMaterialBank();
  const geos = getSharedBirdGeometries();
  const castShadow = options?.castShadow ?? false;
  const previewMode = options?.previewMode ?? false;
  let showPreviewPerch = options?.showPreviewPerch ?? previewMode;
  let outlineEnabled = options?.outline ?? config.outlineDefault ?? true;

  const regionMeshes: Record<BirdPlumageRegion, { mesh: THREE.Mesh; doubleSided: boolean }[]> = {
    head: [],
    neck: [],
    chest: [],
    back: [],
    wing: [],
    tail: [],
  };
  const beakMeshes: THREE.Mesh[] = [];
  const legMeshes: THREE.Mesh[] = [];
  const irisMeshes: THREE.Mesh[] = [];
  const outlineShells: THREE.Mesh[] = [];

  const getRegionMat = (cfg: BirdConfig, region: BirdPlumageRegion, ds = false) =>
    getBirdRegionMaterial(cfg.plumage, region, ds);

  const headMat = getRegionMat(config, 'head');
  const neckMat = getRegionMat(config, 'neck');
  const chestMat = getRegionMat(config, 'chest');
  const backMat = getRegionMat(config, 'back');
  const wingMat = getRegionMat(config, 'wing', true);
  const tailMat = getRegionMat(config, 'tail', true);
  const beakMat = getBirdSolidMaterial(config.anatomy.beakColor);
  const legMat = getBirdSolidMaterial(config.anatomy.legColor);
  const irisMat = getBirdSolidMaterial(config.anatomy.eyeColor);
  const clawMat = getBirdSolidMaterial('#2b2625');
  const scleraMat = getBirdSolidMaterial('#f8f4eb');
  const pupilMat = getBirdSolidMaterial('#141214');
  const glintMat = getBirdSolidMaterial('#ffffff');
  const combMat = getBirdSolidMaterial(sp.defaultColors.combColor ?? '#c9332b');
  const macawPatchMat = getBirdSolidMaterial('#f5ece0');
  const beakInsideMat = getBirdSolidMaterial('#592c2a');
  const woodPerchMat = getBirdSolidMaterial('#7c573c');
  const woodBarkMat = getBirdSolidMaterial('#5c3e2a');
  const leafAccentMat = getBirdSolidMaterial('#4d8c4a');
  const foodSeedMat = getBirdSolidMaterial('#e6a932');

  const makePart = (spec: BirdPartSpec): THREE.Group => {
    const geom = geos[spec.shape ?? 'sphere'];
    const g = new THREE.Group();
    if (spec.name) g.name = spec.name;
    if (spec.at) g.position.set(spec.at[0], spec.at[1], spec.at[2]);
    if (spec.rotate) g.rotation.set(spec.rotate[0], spec.rotate[1], spec.rotate[2]);

    const mesh = new THREE.Mesh(geom, spec.mat);
    mesh.scale.set(spec.size[0], spec.size[1], spec.size[2]);
    mesh.castShadow = castShadow;
    g.add(mesh);

    if (
      spec.role === 'head' ||
      spec.role === 'neck' ||
      spec.role === 'chest' ||
      spec.role === 'back' ||
      spec.role === 'wing' ||
      spec.role === 'tail'
    ) {
      regionMeshes[spec.role].push({ mesh, doubleSided: Boolean(spec.doubleSided) });
    } else if (spec.role === 'beak') {
      beakMeshes.push(mesh);
    } else if (spec.role === 'leg') {
      legMeshes.push(mesh);
    } else if (spec.role === 'iris') {
      irisMeshes.push(mesh);
    }

    if (spec.outline) {
      const shell = new THREE.Mesh(geom, bank.inkMaterial);
      const minDim = Math.min(Math.abs(spec.size[0]), Math.abs(spec.size[1]), Math.abs(spec.size[2]));
      const pad = Math.min(0.011, Math.max(0.0025, minDim * 0.11));
      shell.scale.set(
        spec.size[0] + Math.sign(spec.size[0] || 1) * pad,
        spec.size[1] + Math.sign(spec.size[1] || 1) * pad,
        spec.size[2] + Math.sign(spec.size[2] || 1) * pad
      );
      shell.visible = outlineEnabled;
      outlineShells.push(shell);
      g.add(shell);
    }
    return g;
  };

  // Root container (scale boosted inside creator preview so tiny colibrí/pollito are richly inspectable)
  const root = new THREE.Group();
  root.name = config.name || sp.name;

  const scaleWrap = new THREE.Group();
  scaleWrap.name = 'bird_scale_wrap';
  if (previewMode) {
    scaleWrap.scale.setScalar(p.visualScaleFactor);
  }
  root.add(scaleWrap);

  // Soft radial contact shadow
  const shadow = new THREE.Mesh(bank.contactPlane, bank.contactMaterial);
  shadow.name = 'bird_contact_shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.003, 0);
  const shadowRad = Math.max(0.12, p.torsoLength * 1.15);
  shadow.scale.set(shadowRad, shadowRad * 1.12, 1);
  scaleWrap.add(shadow);

  // Preview wooden branch / perch stand (visible when perched on 'rama' or 'percha' in preview)
  const perchLiftLocal = 0.28 / (previewMode ? p.visualScaleFactor : 1);
  const previewBranchGroup = new THREE.Group();
  previewBranchGroup.name = 'bird_preview_perch';
  const branchBarR = Math.max(0.012, p.footLength * 0.30);
  const branchLen = Math.max(0.32, p.torsoWidth * 3.0);

  // Branch horizontal bar right at y = perchLiftLocal - branchBarR * 0.85 so toes wrap right over it!
  const branchBarY = perchLiftLocal - branchBarR * 0.85;
  previewBranchGroup.add(
    makePart({
      shape: 'cyl',
      at: [0, branchBarY, 0],
      size: [branchBarR * 2, branchLen, branchBarR * 2],
      rotate: [0, 0, Math.PI / 2],
      mat: woodPerchMat,
      outline: true,
      name: 'perch_bar',
    })
  );
  // Subtle natural bark fork + support post to ground
  previewBranchGroup.add(
    makePart({
      shape: 'cyl',
      at: [-branchLen * 0.34, branchBarY * 0.5, -branchBarR * 0.3],
      size: [branchBarR * 1.8, Math.max(0.04, branchBarY), branchBarR * 1.8],
      mat: woodBarkMat,
      outline: true,
      name: 'perch_support_post',
    })
  );
  // Small leaf twig accent on right tip of branch
  previewBranchGroup.add(
    makePart({
      shape: 'feather',
      at: [branchLen * 0.38, branchBarY + branchBarR * 0.6, 0],
      size: [branchBarR * 3.6, branchBarR * 1.2, branchBarR * 2.2],
      rotate: [0.3, 0.25, 0.45],
      mat: leafAccentMat,
      outline: false,
      name: 'perch_leaf',
    })
  );
  previewBranchGroup.visible = false;
  scaleWrap.add(previewBranchGroup);

  // Main articulated avian rig group (sits at y = 0 on ground, or y = perchLiftLocal when preview-perched)
  const rigGroup = new THREE.Group();
  rigGroup.name = 'bird_rig_root';
  scaleWrap.add(rigGroup);

  // ── 1. BODY / TORSO PIVOT ────────────────────────────────────────────────
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'torso_pivot';
  bodyPivot.position.set(0, p.standingHipY, 0);
  rigGroup.add(bodyPivot);

  const torsoVisual = new THREE.Group();
  torsoVisual.name = 'torso_visual';
  bodyPivot.add(torsoVisual);

  const tiltCos = Math.cos(p.torsoTiltRad);
  const tiltSin = Math.sin(p.torsoTiltRad);

  // Sculpted composite torso: main dorsal back + distinct contoured chest/breast + tapered rump!
  const torsoMainGroup = new THREE.Group();
  torsoMainGroup.rotation.x = -p.torsoTiltRad;
  torsoVisual.add(torsoMainGroup);

  // Back / dorsal shell
  torsoMainGroup.add(
    makePart({
      shape: 'sphere',
      at: [0, p.torsoDepth * 0.14, -p.torsoLength * 0.04],
      size: [p.torsoWidth, p.torsoDepth * 0.84, p.torsoLength],
      mat: backMat,
      role: 'back',
      outline: true,
      name: 'torso_back',
    })
  );

  // Chest / breast keel (pigeons/chickens/turkeys have prominent full breasts; raptors broad proud chests)
  const chestProminence =
    sp.archetype === 'pigeon' || sp.archetype === 'turkey'
      ? 1.14
      : sp.archetype === 'chick'
        ? 1.08
        : sp.archetype === 'hummingbird'
          ? 0.94
          : 1.02;
  torsoMainGroup.add(
    makePart({
      shape: 'sphere',
      at: [0, -p.torsoDepth * 0.05, p.torsoLength * 0.16],
      size: [
        p.torsoWidth * 0.92 * chestProminence,
        p.torsoDepth * 0.86 * chestProminence,
        p.torsoLength * 0.72,
      ],
      mat: chestMat,
      role: 'chest',
      outline: true,
      name: 'torso_chest',
    })
  );

  // Tapered rump leading into tail base
  torsoMainGroup.add(
    makePart({
      shape: 'taper',
      at: [0, p.torsoDepth * 0.04, -p.torsoLength * 0.42],
      size: [p.torsoWidth * 0.56, p.torsoLength * 0.36, p.torsoDepth * 0.56],
      rotate: [-Math.PI / 2, 0, 0],
      mat: backMat,
      role: 'back',
      outline: true,
      name: 'torso_rump',
    })
  );

  // ── 2. ARTICULATED NECK & HEAD ───────────────────────────────────────────
  const neckBaseY = p.torsoDepth * 0.18 + tiltSin * p.torsoLength * 0.36;
  const neckBaseZ = tiltCos * p.torsoLength * 0.38;

  const neckPivot = new THREE.Group();
  neckPivot.name = 'neck_pivot';
  neckPivot.position.set(0, neckBaseY, neckBaseZ);
  torsoVisual.add(neckPivot);

  const neckStretchGroup = new THREE.Group();
  neckStretchGroup.name = 'neck_stretch';
  neckPivot.add(neckStretchGroup);

  const neckMeshH = Math.max(0.018, p.neckLength);
  neckStretchGroup.add(
    makePart({
      shape: 'sphere',
      at: [0, neckMeshH * 0.36, p.neckLength * 0.05],
      size: [p.neckRadius * 2.15, neckMeshH * 1.48, p.neckRadius * 2.15],
      rotate: [0.12, 0, 0],
      mat: neckMat,
      role: 'neck',
      outline: true,
      name: 'neck_mesh',
    })
  );

  // Species neck ornament: Pigeon iridescent neck band / Turkey fleshy caruncles / Rooster hackle ruff
  if (sp.crestType === 'pigeon_neck_band') {
    neckStretchGroup.add(
      makePart({
        shape: 'sphere',
        at: [0, neckMeshH * 0.36, p.neckLength * 0.06],
        size: [p.neckRadius * 2.32, neckMeshH * 0.62, p.neckRadius * 2.32],
        rotate: [0.12, 0, 0],
        mat: neckMat,
        role: 'neck',
        outline: false,
        name: 'pigeon_neck_collar',
      })
    );
  } else if (sp.crestType === 'rooster_comb_wattle') {
    // Rooster lush feathered hackle ruff blending neck smoothly into broad chest
    neckStretchGroup.add(
      makePart({
        shape: 'sphere',
        at: [0, neckMeshH * 0.04, 0],
        size: [p.neckRadius * 2.75, neckMeshH * 1.02, p.neckRadius * 2.65],
        mat: neckMat,
        role: 'neck',
        outline: true,
        name: 'rooster_hackle',
      })
    );
  } else if (sp.crestType === 'turkey_snood_fan') {
    // Turkey throat caruncles
    for (let i = 0; i < 3; i++) {
      neckStretchGroup.add(
        makePart({
          shape: 'sphere',
          at: [
            (i - 1) * p.neckRadius * 0.45,
            neckMeshH * (0.35 + i * 0.14),
            p.neckRadius * 0.95,
          ],
          size: [p.neckRadius * 0.55, p.neckRadius * 0.65, p.neckRadius * 0.55],
          mat: combMat,
          outline: false,
          name: `turkey_caruncle_${i}`,
        })
      );
    }
  }

  // HEAD PIVOT
  const headPivot = new THREE.Group();
  headPivot.name = 'head_pivot';
  headPivot.position.set(0, neckMeshH * 0.94, p.neckLength * 0.16);
  neckStretchGroup.add(headPivot);

  // Main cranium
  headPivot.add(
    makePart({
      shape: 'sphere',
      at: [0, p.headRadiusY * 0.42, p.headRadiusZ * 0.08],
      size: [p.headRadiusX * 2.0, p.headRadiusY * 1.95, p.headRadiusZ * 2.05],
      mat: headMat,
      role: 'head',
      outline: true,
      name: 'head_cranium',
    })
  );

  // Owl facial disc + articulated ear tufts!
  const earTuftPivots: THREE.Group[] = [];
  if (sp.crestType === 'owl_ear_tufts') {
    // Heart-shaped pale facial disc on front of owl head
    for (const s of [-1, 1] as const) {
      headPivot.add(
        makePart({
          shape: 'sphere',
          at: [s * p.headRadiusX * 0.36, p.headRadiusY * 0.46, p.headRadiusZ * 0.84],
          size: [p.headRadiusX * 0.96, p.headRadiusY * 1.04, p.headRadiusZ * 0.34],
          mat: chestMat,
          role: 'chest',
          outline: false,
          name: s > 0 ? 'owl_disc_L' : 'owl_disc_R',
        })
      );
      const tuft = new THREE.Group();
      tuft.name = s > 0 ? 'owl_ear_tuft_L' : 'owl_ear_tuft_R';
      tuft.position.set(s * p.headRadiusX * 0.58, p.headRadiusY * 1.18, p.headRadiusZ * 0.12);
      tuft.add(
        makePart({
          shape: 'cone',
          at: [0, p.headRadiusY * 0.32, 0],
          size: [p.headRadiusX * 0.36, p.headRadiusY * 0.82, p.headRadiusZ * 0.32],
          rotate: [0, 0, -s * 0.32],
          mat: headMat,
          role: 'head',
          outline: true,
        })
      );
      headPivot.add(tuft);
      earTuftPivots.push(tuft);
    }
  }

  // Macaw iconic pale bare cheek patch
  if (sp.crestType === 'macaw_face_patch') {
    for (const s of [-1, 1] as const) {
      headPivot.add(
        makePart({
          shape: 'sphere',
          at: [s * p.headRadiusX * 0.72, p.headRadiusY * 0.42, p.headRadiusZ * 0.36],
          size: [p.headRadiusX * 0.42, p.headRadiusY * 0.72, p.headRadiusZ * 0.92],
          mat: macawPatchMat,
          outline: false,
          name: s > 0 ? 'macaw_patch_L' : 'macaw_patch_R',
        })
      );
    }
  }

  // Rooster & Hen Comb + Wattles
  if (sp.crestType === 'rooster_comb_wattle' || sp.crestType === 'hen_comb') {
    const isRooster = sp.crestType === 'rooster_comb_wattle';
    const combPoints = isRooster ? 5 : 3;
    const combScale = isRooster ? 1.0 : 0.56;
    for (let i = 0; i < combPoints; i++) {
      const t = combPoints > 1 ? i / (combPoints - 1) : 0.5;
      const archH = (0.75 + Math.sin(t * Math.PI) * 0.55) * p.headRadiusY * 0.72 * combScale;
      headPivot.add(
        makePart({
          shape: 'sphere',
          at: [
            0,
            p.headRadiusY * (1.16 + 0.18 * combScale) + archH * 0.28,
            p.headRadiusZ * (0.48 - t * 0.92),
          ],
          size: [p.headRadiusX * 0.24, archH, p.headRadiusZ * 0.34],
          mat: combMat,
          outline: true,
          name: `comb_lobe_${i}`,
        })
      );
    }
    // Dangling wattles beneath lower beak
    const wattleH = p.headRadiusY * (isRooster ? 0.68 : 0.34);
    for (const s of [-1, 1] as const) {
      headPivot.add(
        makePart({
          shape: 'sphere',
          at: [s * p.headRadiusX * 0.24, p.headRadiusY * 0.02 - wattleH * 0.25, p.headRadiusZ * 0.72],
          size: [p.headRadiusX * 0.22, wattleH, p.headRadiusZ * 0.28],
          mat: combMat,
          outline: true,
          name: s > 0 ? 'wattle_L' : 'wattle_R',
        })
      );
    }
  }

  // Turkey fleshy forehead snood
  if (sp.crestType === 'turkey_snood_fan') {
    headPivot.add(
      makePart({
        shape: 'taper',
        at: [0, p.headRadiusY * 0.52, p.headRadiusZ * 1.12],
        size: [p.headRadiusX * 0.28, p.headRadiusY * 0.92, p.headRadiusZ * 0.28],
        rotate: [0.22, 0, 0],
        mat: combMat,
        outline: true,
        name: 'turkey_snood',
      })
    );
  }

  // Raptor fierce supraorbital brow ridges
  if (sp.crestType === 'raptor_brow_ridge') {
    for (const s of [-1, 1] as const) {
      headPivot.add(
        makePart({
          shape: 'box',
          at: [s * p.headRadiusX * 0.68, p.headRadiusY * 0.78, p.headRadiusZ * 0.48],
          size: [p.headRadiusX * 0.36, p.headRadiusY * 0.18, p.headRadiusZ * 0.72],
          rotate: [0.12, s * 0.22, -s * 0.18],
          mat: headMat,
          role: 'head',
          outline: true,
          name: s > 0 ? 'raptor_brow_L' : 'raptor_brow_R',
        })
      );
    }
  }

  // ── 3. ARTICULATED EYES & EYELIDS (SPECIES-ACCURATE PLACEMENT!) ──────────
  let upperLidL!: THREE.Group;
  let lowerLidL!: THREE.Group;
  let upperLidR!: THREE.Group;
  let lowerLidR!: THREE.Group;

  for (const s of [-1, 1] as const) {
    const eyeSocket = new THREE.Group();
    eyeSocket.name = s > 0 ? 'bird_eye_L' : 'bird_eye_R';

    if (sp.eyePlacement === 'forward_binocular') {
      // Owls: huge forward-facing binocular eyes!
      eyeSocket.position.set(
        s * p.headRadiusX * 0.42,
        p.headRadiusY * 0.56,
        p.headRadiusZ * 0.88
      );
      eyeSocket.rotation.y = s * 0.14;
    } else if (sp.eyePlacement === 'angled_predator') {
      // Eagles & Falcons: intense forward-angled eyes
      eyeSocket.position.set(
        s * p.headRadiusX * 0.74,
        p.headRadiusY * 0.56,
        p.headRadiusZ * 0.52
      );
      eyeSocket.rotation.y = s * 0.78;
    } else {
      // Lateral avian eyes (chickens, parrots, songbirds, ducks, pigeons, hummingbirds)
      eyeSocket.position.set(
        s * p.headRadiusX * 0.86,
        p.headRadiusY * 0.56,
        p.headRadiusZ * 0.34
      );
      eyeSocket.rotation.y = s * 1.12;
    }

    const eR = p.eyeRadius;
    const sclera = new THREE.Mesh(geos.sphere, scleraMat);
    sclera.scale.set(eR * 1.9, eR * 1.9, eR * 1.55);
    eyeSocket.add(sclera);

    const iris = new THREE.Mesh(geos.sphere, irisMat);
    iris.position.set(0, 0, eR * 0.42);
    iris.scale.set(eR * 1.48, eR * 1.48, eR * 0.72);
    irisMeshes.push(iris);
    eyeSocket.add(iris);

    const pupil = new THREE.Mesh(geos.sphere, pupilMat);
    pupil.position.set(0, 0, eR * 0.68);
    pupil.scale.set(eR * 0.86, eR * 0.86, eR * 0.36);
    eyeSocket.add(pupil);

    const glint = new THREE.Mesh(geos.sphere, glintMat);
    glint.position.set(s * eR * 0.24, eR * 0.24, eR * 0.82);
    glint.scale.set(eR * 0.30, eR * 0.30, eR * 0.18);
    eyeSocket.add(glint);

    // Articulated upper & lower eyelids
    const upperLid = new THREE.Group();
    upperLid.name = s > 0 ? 'upper_eyelid_L' : 'upper_eyelid_R';
    const upperMesh = new THREE.Mesh(geos.upperLidShell, headMat);
    upperMesh.scale.set(eR * 2.02, eR * 2.02, eR * 1.66);
    regionMeshes.head.push({ mesh: upperMesh, doubleSided: false });
    upperLid.add(upperMesh);
    upperLid.rotation.x = -0.88;
    eyeSocket.add(upperLid);

    const lowerLid = new THREE.Group();
    lowerLid.name = s > 0 ? 'lower_eyelid_L' : 'lower_eyelid_R';
    const lowerMesh = new THREE.Mesh(geos.lowerLidShell, headMat);
    lowerMesh.scale.set(eR * 2.0, eR * 2.0, eR * 1.64);
    regionMeshes.head.push({ mesh: lowerMesh, doubleSided: false });
    lowerLid.add(lowerMesh);
    lowerLid.rotation.x = 0.72;
    eyeSocket.add(lowerLid);

    headPivot.add(eyeSocket);
    if (s > 0) {
      upperLidL = upperLid;
      lowerLidL = lowerLid;
    } else {
      upperLidR = upperLid;
      lowerLidR = lowerLid;
    }
  }

  // ── 4. ARTICULATED UPPER & LOWER BEAK (9 SPECIES-ACCURATE BEAK SHAPES!) ──
  const beakAnchorY = p.headRadiusY * 0.36;
  const beakAnchorZ = p.headRadiusZ * 0.92;

  const upperBeakPivot = new THREE.Group();
  upperBeakPivot.name = 'upper_beak_pivot';
  upperBeakPivot.position.set(0, beakAnchorY, beakAnchorZ);
  headPivot.add(upperBeakPivot);

  const lowerBeakPivot = new THREE.Group();
  lowerBeakPivot.name = 'lower_beak_pivot';
  lowerBeakPivot.position.set(0, beakAnchorY - p.beakHeight * 0.14, beakAnchorZ - p.beakLength * 0.04);
  headPivot.add(lowerBeakPivot);

  // Inner oral tongue/palate visible cleanly when beak opens
  lowerBeakPivot.add(
    makePart({
      shape: 'sphere',
      at: [0, p.beakHeight * 0.02, p.beakLength * 0.28],
      size: [p.beakWidth * 0.56, p.beakHeight * 0.22, p.beakLength * 0.52],
      mat: beakInsideMat,
      outline: false,
      name: 'beak_inner_tongue',
    })
  );

  if (sp.beakShape === 'flat_duck') {
    // Broad flat rounded duck bill!
    upperBeakPivot.add(
      makePart({
        shape: 'box',
        at: [0, p.beakHeight * 0.22, p.beakLength * 0.45],
        size: [p.beakWidth, p.beakHeight * 0.52, p.beakLength],
        mat: beakMat,
        role: 'beak',
        outline: true,
        name: 'duck_upper_bill',
      })
    );
    upperBeakPivot.add(
      makePart({
        shape: 'sphere',
        at: [0, p.beakHeight * 0.18, p.beakLength * 0.88],
        size: [p.beakWidth * 1.04, p.beakHeight * 0.46, p.beakLength * 0.34],
        mat: beakMat,
        role: 'beak',
        outline: true,
      })
    );
    lowerBeakPivot.add(
      makePart({
        shape: 'box',
        at: [0, -p.beakHeight * 0.12, p.beakLength * 0.42],
        size: [p.beakWidth * 0.86, p.beakHeight * 0.36, p.beakLength * 0.90],
        mat: beakMat,
        role: 'beak',
        outline: true,
        name: 'duck_lower_bill',
      })
    );
  } else if (
    sp.beakShape === 'hooked_parrot' ||
    sp.beakShape === 'raptor_hook' ||
    sp.beakShape === 'owl_hook'
  ) {
    // Dramatic curved parrot / macaw / eagle / falcon / owl hooked beak!
    const isParrot = sp.beakShape === 'hooked_parrot';
    upperBeakPivot.add(
      makePart({
        shape: 'sphere',
        at: [0, p.beakHeight * (isParrot ? 0.18 : 0.22), p.beakLength * 0.30],
        size: [p.beakWidth, p.beakHeight * (isParrot ? 0.92 : 0.74), p.beakLength * 0.72],
        mat: beakMat,
        role: 'beak',
        outline: true,
        name: 'hooked_beak_base',
      })
    );
    upperBeakPivot.add(
      makePart({
        shape: 'cone',
        at: [0, -p.beakHeight * (isParrot ? 0.22 : 0.12), p.beakLength * 0.66],
        size: [p.beakWidth * 0.66, p.beakLength * 0.76, p.beakHeight * 0.56],
        rotate: [isParrot ? Math.PI * 0.88 : Math.PI * 0.78, 0, 0],
        mat: beakMat,
        role: 'beak',
        outline: true,
        name: 'hooked_beak_tip',
      })
    );
    lowerBeakPivot.add(
      makePart({
        shape: 'sphere',
        at: [0, -p.beakHeight * 0.20, p.beakLength * 0.26],
        size: [p.beakWidth * 0.80, p.beakHeight * 0.52, p.beakLength * 0.54],
        mat: beakMat,
        role: 'beak',
        outline: true,
        name: 'hooked_lower_mandible',
      })
    );
  } else if (sp.beakShape === 'needle_long') {
    // Ultra-slender hummingbird needle beak!
    upperBeakPivot.add(
      makePart({
        shape: 'cone',
        at: [0, p.beakHeight * 0.16, p.beakLength * 0.50],
        size: [p.beakWidth, p.beakLength, p.beakHeight * 0.72],
        rotate: [Math.PI / 2 + 0.04, 0, 0],
        mat: beakMat,
        role: 'beak',
        outline: true,
        name: 'hummingbird_upper_needle',
      })
    );
    lowerBeakPivot.add(
      makePart({
        shape: 'cone',
        at: [0, -p.beakHeight * 0.08, p.beakLength * 0.46],
        size: [p.beakWidth * 0.78, p.beakLength * 0.94, p.beakHeight * 0.56],
        rotate: [Math.PI / 2 + 0.04, 0, 0],
        mat: beakMat,
        role: 'beak',
        outline: true,
        name: 'hummingbird_lower_needle',
      })
    );
  } else {
    // Classic avian conical/curved upper + lower mandibles (galliform, chick, sparrow, pigeon)
    upperBeakPivot.add(
      makePart({
        shape: 'cone',
        at: [0, p.beakHeight * 0.18, p.beakLength * 0.44],
        size: [p.beakWidth, p.beakLength, p.beakHeight * 0.72],
        rotate: [Math.PI / 2 + 0.12, 0, 0],
        mat: beakMat,
        role: 'beak',
        outline: true,
        name: 'upper_beak',
      })
    );
    lowerBeakPivot.add(
      makePart({
        shape: 'cone',
        at: [0, -p.beakHeight * 0.12, p.beakLength * 0.36],
        size: [p.beakWidth * 0.80, p.beakLength * 0.82, p.beakHeight * 0.52],
        rotate: [Math.PI / 2 - 0.04, 0, 0],
        mat: beakMat,
        role: 'beak',
        outline: true,
        name: 'lower_beak',
      })
    );
    // Pigeon fleshy cere pad at beak base
    if (sp.beakShape === 'pigeon_cere') {
      upperBeakPivot.add(
        makePart({
          shape: 'sphere',
          at: [0, p.beakHeight * 0.42, p.beakLength * 0.14],
          size: [p.beakWidth * 0.92, p.beakHeight * 0.52, p.beakLength * 0.32],
          mat: macawPatchMat,
          outline: false,
          name: 'pigeon_cere',
        })
      );
    }
  }

  // ── 5. FOUR-JOINT ARTICULATED WINGS (SHOULDER -> ELBOW -> WRIST -> PRIMARIES)
  interface WingJointChain {
    side: 1 | -1;
    shoulder: THREE.Group;
    upperVisual: THREE.Group;
    elbow: THREE.Group;
    forearmVisual: THREE.Group;
    wrist: THREE.Group;
    primaryFeathers: THREE.Group[];
    baseShoulderX: number;
    baseShoulderY: number;
    baseShoulderZ: number;
  }
  const wings: WingJointChain[] = [];

  const segUpperLen = p.wingSpanOneSide * 0.36;
  const segForearmLen = p.wingSpanOneSide * 0.34;
  const segPrimaryLen = p.wingSpanOneSide * 0.46;
  // Compact folded-length ratio so folded wings hug the torso flank naturally without sticking out past the tail!
  const foldedSpanTarget = Math.max(p.torsoLength * 0.78, p.torsoDepth * 0.95);
  const fullWingGeomLen = Math.max(0.05, segUpperLen + segForearmLen + segPrimaryLen);
  const foldedLengthScale = Math.max(0.24, Math.min(0.62, foldedSpanTarget / fullWingGeomLen));

  for (const s of [-1, 1] as const) {
    const baseShoulderX = s * (p.torsoWidth * 0.45);
    const baseShoulderY = p.torsoDepth * 0.16 + tiltSin * p.torsoLength * 0.06;
    const baseShoulderZ = tiltCos * p.torsoLength * 0.14;

    const shoulder = new THREE.Group();
    shoulder.name = s > 0 ? 'wing_shoulder_L' : 'wing_shoulder_R';
    shoulder.rotation.order = 'YXZ';
    shoulder.position.set(baseShoulderX, baseShoulderY, baseShoulderZ);
    torsoVisual.add(shoulder);

    // Upper arm (humerus) + rounded shoulder covert pad
    const upperVisual = new THREE.Group();
    upperVisual.add(
      makePart({
        shape: 'box',
        at: [s * segUpperLen * 0.5, 0, -p.wingChord * 0.08],
        size: [segUpperLen * 1.05, p.wingThickness * 1.25, p.wingChord * 0.72],
        mat: wingMat,
        role: 'wing',
        doubleSided: true,
        outline: true,
        name: s > 0 ? 'wing_upper_L' : 'wing_upper_R',
      })
    );
    shoulder.add(upperVisual);

    // ELBOW JOINT
    const elbow = new THREE.Group();
    elbow.name = s > 0 ? 'wing_elbow_L' : 'wing_elbow_R';
    elbow.position.set(s * segUpperLen, 0, 0);
    shoulder.add(elbow);

    // Forearm leading edge + 4 layered secondary feathers
    const forearmVisual = new THREE.Group();
    forearmVisual.add(
      makePart({
        shape: 'box',
        at: [s * segForearmLen * 0.5, 0, -p.wingChord * 0.04],
        size: [segForearmLen * 1.04, p.wingThickness * 1.0, p.wingChord * 0.58],
        mat: wingMat,
        role: 'wing',
        doubleSided: true,
        outline: true,
        name: s > 0 ? 'wing_forearm_L' : 'wing_forearm_R',
      })
    );

    const secondaryCount = 4;
    for (let i = 0; i < secondaryCount; i++) {
      const frac = (i + 0.5) / secondaryCount;
      forearmVisual.add(
        makePart({
          shape: 'feather',
          at: [s * segForearmLen * frac, -p.wingThickness * 0.22, -p.wingChord * 0.14],
          size: [p.wingChord * 0.82, p.wingThickness * 0.65, segForearmLen * 0.36],
          rotate: [0, Math.PI * 0.5 + s * 0.12, 0],
          mat: wingMat,
          role: 'wing',
          doubleSided: true,
          outline: true,
          name: `wing_secondary_${s > 0 ? 'L' : 'R'}_${i}`,
        })
      );
    }
    elbow.add(forearmVisual);

    // WRIST JOINT + 5 ARTICULATED PRIMARY FLIGHT FEATHERS (positive scales on BOTH sides!)
    const wrist = new THREE.Group();
    wrist.name = s > 0 ? 'wing_wrist_L' : 'wing_wrist_R';
    wrist.position.set(s * segForearmLen, 0, 0);
    elbow.add(wrist);

    const primaryFeathers: THREE.Group[] = [];
    const primaryCount = 5;
    for (let i = 0; i < primaryCount; i++) {
      const pf = new THREE.Group();
      pf.name = `wing_primary_${s > 0 ? 'L' : 'R'}_${i}`;
      const lengthFactor = 1.0 - i * 0.095;
      pf.position.set(0, -i * 0.0012, -i * p.wingChord * 0.055);
      pf.add(
        makePart({
          shape: 'feather',
          at: [0, 0, 0],
          size: [
            segPrimaryLen * lengthFactor,
            p.wingThickness * 0.62,
            p.wingChord * (0.28 - i * 0.015),
          ],
          rotate: [0, s < 0 ? Math.PI : 0, 0],
          mat: wingMat,
          role: 'wing',
          doubleSided: true,
          outline: true,
        })
      );
      wrist.add(pf);
      primaryFeathers.push(pf);
    }

    wings.push({
      side: s,
      shoulder,
      upperVisual,
      elbow,
      forearmVisual,
      wrist,
      primaryFeathers,
      baseShoulderX,
      baseShoulderY,
      baseShoulderZ,
    });
  }

  // ── 6. SPECIES-SPECIFIC ARTICULATED TAIL ─────────────────────────────────
  const tailPivot = new THREE.Group();
  tailPivot.name = 'tail_pivot';
  tailPivot.position.set(
    0,
    p.torsoDepth * 0.08 - tiltSin * p.torsoLength * 0.44,
    -tiltCos * p.torsoLength * 0.48
  );
  torsoVisual.add(tailPivot);

  const tailFanGroup = new THREE.Group();
  tailFanGroup.name = 'tail_fan_group';
  tailPivot.add(tailFanGroup);

  if (sp.tailStyle === 'turkey_fan') {
    // Iconic dramatic upright turkey tail fan (9 radiating plumes)!
    const count = 9;
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      tailFanGroup.add(
        makePart({
          shape: 'feather',
          at: [t * p.tailWidth * 0.08, p.tailLength * 0.04, -0.01],
          size: [p.tailLength * (0.86 + (1 - Math.abs(t)) * 0.16), p.wingThickness * 0.8, p.tailWidth * 0.22],
          rotate: [0, Math.PI * 0.5, -Math.PI * 0.42],
          mat: tailMat,
          role: 'tail',
          doubleSided: true,
          outline: true,
          name: `turkey_tail_${i}`,
        })
      );
      // Fan rotation around Z
      const last = tailFanGroup.children[tailFanGroup.children.length - 1];
      last.rotation.set(-0.22, Math.PI * 0.5 + t * 0.12, -Math.PI * 0.42);
      last.rotation.order = 'YXZ';
      last.rotation.y = Math.PI * 0.5;
      last.rotation.x = t * 1.18;
      last.rotation.z = -1.25;
    }
  } else if (sp.tailStyle === 'rooster_sickle') {
    // Sweeping arched rooster sickle plumes!
    const count = 5;
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      const len = p.tailLength * (1.0 - Math.abs(t) * 0.22);
      tailFanGroup.add(
        makePart({
          shape: 'feather',
          at: [t * p.tailWidth * 0.25, p.tailLength * 0.05, 0],
          size: [len, p.wingThickness * 0.72, p.tailWidth * 0.34],
          rotate: [0.28 + Math.abs(t) * 0.15, Math.PI * 0.5 + t * 0.18, -0.78 + Math.abs(t) * 0.24],
          mat: tailMat,
          role: 'tail',
          doubleSided: true,
          outline: true,
          name: `rooster_sickle_${i}`,
        })
      );
    }
  } else if (sp.tailStyle === 'tiny_fluff') {
    tailFanGroup.add(
      makePart({
        shape: 'sphere',
        at: [0, p.tailLength * 0.2, -p.tailLength * 0.38],
        size: [p.tailWidth, p.tailLength * 0.85, p.tailLength],
        mat: tailMat,
        role: 'tail',
        outline: true,
        name: 'chick_fluff_tail',
      })
    );
  } else {
    // Multi-blade fanned tail adapted to macaw lance, raptor broad, songbird forked, hummingbird swallow, hen upright!
    const count =
      sp.tailStyle === 'macaw_long_lance'
        ? 3
        : sp.tailStyle === 'hummingbird_swallow' || sp.tailStyle === 'songbird_forked'
          ? 4
          : 5;
    const baseTiltZ =
      sp.tailStyle === 'upright_plume'
        ? -0.72
        : sp.tailStyle === 'macaw_long_lance' || sp.tailStyle === 'parrot_wedge'
          ? 0.56
          : sp.tailStyle === 'owl_compact'
            ? 0.45
            : 0.18;
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
      const isForked =
        sp.tailStyle === 'hummingbird_swallow' || sp.tailStyle === 'songbird_forked';
      const lenMult = isForked
        ? 0.76 + Math.abs(t) * 0.30
        : sp.tailStyle === 'macaw_long_lance'
          ? 1.0 - Math.abs(t) * 0.26
          : 1.0 - Math.abs(t) * 0.12;
      tailFanGroup.add(
        makePart({
          shape: 'feather',
          at: [t * p.tailWidth * 0.14, 0, 0],
          size: [p.tailLength * lenMult, p.wingThickness * 0.65, p.tailWidth * (isForked ? 0.30 : 0.36)],
          rotate: [0, Math.PI * 0.5 - t * (sp.tailStyle === 'macaw_long_lance' ? 0.12 : 0.32), baseTiltZ],
          mat: tailMat,
          role: 'tail',
          doubleSided: true,
          outline: true,
          name: `tail_blade_${i}`,
        })
      );
    }
  }

  // ── 7. ARTICULATED LEGS, TOES & CLAWS (4 FOOT TYPES!) ────────────────────
  interface BirdLegChain {
    side: 1 | -1;
    hipX: number;
    thighSeg: THREE.Group;
    shinSeg: THREE.Group;
    footGroup: THREE.Group;
    frontToes: THREE.Group[];
    backToes: THREE.Group[];
    heldFoodProp: THREE.Group | null;
  }
  const legs: BirdLegChain[] = [];
  const hipSpacingX = p.torsoWidth * 0.27;
  const shinThick = Math.max(0.006, p.footLength * 0.18);
  const thighThick = Math.max(0.012, p.torsoWidth * 0.22);

  for (const s of [-1, 1] as const) {
    const hipX = s * hipSpacingX;

    // Feathered upper thigh (drumstick)
    const thighSeg = new THREE.Group();
    thighSeg.name = s > 0 ? 'thigh_L' : 'thigh_R';
    thighSeg.add(
      makePart({
        shape: 'taper',
        at: [0, 0, 0],
        size: [thighThick, 1.0, thighThick * 1.15],
        mat: chestMat,
        role: 'chest',
        outline: true,
      })
    );
    rigGroup.add(thighSeg);

    // Lower leg (tarsus / shin)
    const shinSeg = new THREE.Group();
    shinSeg.name = s > 0 ? 'shin_L' : 'shin_R';
    shinSeg.add(
      makePart({
        shape: 'cyl',
        at: [0, 0, 0],
        size: [shinThick, 1.0, shinThick],
        mat: legMat,
        role: 'leg',
        outline: true,
      })
    );
    // Rooster rear spur!
    if (config.species === 'gallo' && config.ageStage === 'adulto') {
      shinSeg.add(
        makePart({
          shape: 'cone',
          at: [0, -0.10, -shinThick * 0.85],
          size: [shinThick * 0.55, p.clawLength * 1.3, shinThick * 0.55],
          rotate: [-Math.PI * 0.62, 0, 0],
          mat: clawMat,
          outline: false,
          name: s > 0 ? 'rooster_spur_L' : 'rooster_spur_R',
        })
      );
    }
    rigGroup.add(shinSeg);

    // Articulated Foot + Toes + Claws
    const footGroup = new THREE.Group();
    footGroup.name = s > 0 ? 'foot_L' : 'foot_R';
    rigGroup.add(footGroup);

    // Ankle joint hub
    footGroup.add(
      makePart({
        shape: 'sphere',
        at: [0, shinThick * 0.45, 0],
        size: [shinThick * 1.25, shinThick * 1.0, shinThick * 1.25],
        mat: legMat,
        role: 'leg',
        outline: false,
      })
    );

    const frontToes: THREE.Group[] = [];
    const backToes: THREE.Group[] = [];

    const addToe = (
      yaw: number,
      length: number,
      isBack: boolean,
      idx: number
    ): THREE.Group => {
      const toePivot = new THREE.Group();
      toePivot.name = `toe_${s > 0 ? 'L' : 'R'}_${isBack ? 'back' : 'front'}_${idx}`;
      toePivot.position.set(0, shinThick * 0.35, 0);
      toePivot.rotation.y = yaw;

      const dirZ = isBack ? -1 : 1;
      const toeThick = Math.max(0.004, shinThick * 0.62);
      toePivot.add(
        makePart({
          shape: 'cyl',
          at: [0, 0, dirZ * length * 0.5],
          size: [toeThick, length, toeThick],
          rotate: [Math.PI / 2, 0, 0],
          mat: legMat,
          role: 'leg',
          outline: true,
        })
      );

      // Claw / Talon at toe tip!
      const clawScale = sp.footType === 'talons' ? p.clawLength * 1.25 : p.clawLength;
      toePivot.add(
        makePart({
          shape: sp.footType === 'talons' || sp.footType === 'zygodactyl' ? 'claw' : 'cone',
          at: [0, 0, dirZ * length],
          size:
            sp.footType === 'talons' || sp.footType === 'zygodactyl'
              ? [clawScale * 0.55, clawScale * 0.92, dirZ * clawScale * 0.92]
              : [toeThick * 0.72, clawScale, toeThick * 0.72],
          rotate:
            sp.footType === 'talons' || sp.footType === 'zygodactyl'
              ? [0, 0, 0]
              : [dirZ * (Math.PI * 0.58), 0, 0],
          mat: clawMat,
          outline: false,
          name: `claw_${s > 0 ? 'L' : 'R'}_${idx}`,
        })
      );

      footGroup.add(toePivot);
      return toePivot;
    };

    if (sp.footType === 'webbed') {
      // Duck webbed foot (3 forward toes + triangular webbing membrane!)
      frontToes.push(
        addToe(-0.42, p.toeLength * 0.92, false, 0),
        addToe(0, p.toeLength * 1.04, false, 1),
        addToe(0.42, p.toeLength * 0.92, false, 2)
      );
      backToes.push(addToe(0, p.toeLength * 0.35, true, 0));
      footGroup.add(
        makePart({
          shape: 'feather',
          at: [0, shinThick * 0.22, p.toeLength * 0.08],
          size: [p.toeLength * 0.95, shinThick * 0.32, p.toeLength * 0.96],
          rotate: [0, -Math.PI / 2, 0],
          mat: legMat,
          role: 'leg',
          outline: true,
          name: s > 0 ? 'duck_webbing_L' : 'duck_webbing_R',
        })
      );
    } else if (sp.footType === 'zygodactyl') {
      // Parrot / Macaw zygodactyl gripping foot (2 toes forward, 2 toes backward!)
      frontToes.push(
        addToe(-0.28, p.toeLength * 0.96, false, 0),
        addToe(0.28, p.toeLength * 0.96, false, 1)
      );
      backToes.push(
        addToe(-0.26, p.toeLength * 0.78, true, 0),
        addToe(0.26, p.toeLength * 0.78, true, 1)
      );
    } else {
      // Anisodactyl / Raptor Talons (3 forward toes + 1 strong rear hallux)
      frontToes.push(
        addToe(-0.44, p.toeLength * 0.88, false, 0),
        addToe(0, p.toeLength * 1.05, false, 1),
        addToe(0.44, p.toeLength * 0.88, false, 2)
      );
      backToes.push(addToe(0, p.toeLength * 0.62, true, 0));
    }

    // 3D held seed/fruit prop on LEFT foot for parrot/macaw `sujetar_alimento`!
    let heldFoodProp: THREE.Group | null = null;
    if (s > 0 && sp.canHoldFoodWithFoot) {
      heldFoodProp = new THREE.Group();
      heldFoodProp.name = 'held_food_prop';
      heldFoodProp.position.set(0, p.toeLength * 0.16, p.toeLength * 0.42);
      heldFoodProp.add(
        makePart({
          shape: 'sphere',
          at: [0, 0, 0],
          size: [p.beakWidth * 0.75, p.beakWidth * 0.95, p.beakWidth * 0.72],
          mat: foodSeedMat,
          outline: true,
          name: 'parrot_fruit_seed',
        })
      );
      heldFoodProp.visible = false;
      footGroup.add(heldFoodProp);
    }

    legs.push({
      side: s,
      hipX,
      thighSeg,
      shinSeg,
      footGroup,
      frontToes,
      backToes,
      heldFoodProp,
    });
  }

  // ── RUNTIME ANIMATION STATE ──────────────────────────────────────────────
  let activeAnim: BirdAnimationId = resolveCompatibleBirdAnimation(
    config.species,
    config.defaultAnimation
  );
  let activeWingPose: BirdWingPoseId = config.wingPose;
  let activeBehavior: BirdBehaviorId = config.behavior;
  let activePerch: BirdPerchSurface = config.perchSurface;
  const smoothBehavior = createNeutralBirdBehaviorOffsets();
  let lastTimeSec = 0;

  const applyWingChain = (chain: WingJointChain, angles: BirdWingJointAngles) => {
    const s = chain.side;
    const ext = Math.max(0, Math.min(1, angles.openness));
    const fold = 1 - ext;

    // Smooth avian Z-fold tuck: when folded (ext=0), wing compacts neatly against the curved flank
    // and follows the torso slope without ever protruding past the tail or floating off the body!
    const segScale = THREE.MathUtils.lerp(foldedLengthScale, 1.0, Math.pow(ext, 0.72));
    chain.upperVisual.scale.set(segScale, 1, THREE.MathUtils.lerp(0.84, 1.0, ext));
    chain.elbow.position.x = s * segUpperLen * segScale * THREE.MathUtils.lerp(0.76, 1.0, ext);
    chain.forearmVisual.scale.set(segScale, 1, THREE.MathUtils.lerp(0.84, 1.0, ext));
    chain.wrist.position.x = s * segForearmLen * segScale * THREE.MathUtils.lerp(0.72, 1.0, ext);

    // Tuck shoulder neatly onto flank when folded; step cleanly out on extension
    chain.shoulder.position.set(
      chain.baseShoulderX * THREE.MathUtils.lerp(0.96, 1.04, ext),
      chain.baseShoulderY - fold * p.torsoDepth * 0.08,
      chain.baseShoulderZ + fold * p.torsoLength * 0.04
    );

    // Shoulder rotation (order YXZ):
    // Folded: sweeps flat along the torso flank (-Z, yaw ~88°) and hugs downward against ribs!
    // Open: swings cleanly outward to ±X with natural lift & flap stroke.
    const yawFolded = s * (Math.PI * 0.49);
    const yawOpen = -s * angles.shoulderYaw;
    const rollFolded = -s * (0.34 + p.torsoTiltRad * 0.55);
    const rollOpen = s * angles.shoulderRoll;
    const pitchFolded = s * 0.02 + p.torsoTiltRad * 0.16;

    chain.shoulder.rotation.set(
      THREE.MathUtils.lerp(pitchFolded, angles.shoulderPitch, ext),
      THREE.MathUtils.lerp(yawFolded, yawOpen, ext),
      THREE.MathUtils.lerp(rollFolded, rollOpen, ext)
    );

    // Elbow & wrist curve gently INWARD around the rump when folded, straighten when extended
    chain.elbow.rotation.set(
      0,
      s * (fold * 0.14 - ext * angles.elbowBend * 0.52),
      -s * (fold * 0.08 + ext * angles.elbowBend * 0.10)
    );
    chain.wrist.rotation.set(
      0,
      s * (fold * 0.12 + ext * angles.wristBend * 0.40),
      -s * fold * 0.05
    );

    // Individual primary feathers compact into a sleek tucked blade when folded and fan cleanly when open!
    const count = chain.primaryFeathers.length;
    const primaryLenScale = THREE.MathUtils.lerp(foldedLengthScale * 0.92, 1.0, Math.pow(ext, 0.78));
    for (let i = 0; i < count; i++) {
      const pf = chain.primaryFeathers[i];
      pf.scale.set(primaryLenScale, 1, THREE.MathUtils.lerp(0.75, 1.0, ext));
      const fanSpread = (i / Math.max(1, count - 1)) * 0.62 * angles.primaryFan;
      pf.rotation.y = s * (0.02 + fanSpread);
      pf.rotation.z = -s * (0.025 * i * (1 - angles.primaryFan * 0.5));
    }
  };

  // Lightweight optional joint visualization markers (toggled via Flight Lab "Articulaciones")
  const jointMarkers: THREE.Mesh[] = [];
  const jointMarkerGeo = geos.sphere;
  const jointMarkerMatPrimary = new THREE.MeshBasicMaterial({ color: 0xff5a1f, depthTest: false });
  const jointMarkerMatSecondary = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, depthTest: false });
  const addJointMarker = (parent: THREE.Object3D, radius: number, primary: boolean, name: string) => {
    const m = new THREE.Mesh(jointMarkerGeo, primary ? jointMarkerMatPrimary : jointMarkerMatSecondary);
    m.name = `joint_marker_${name}`;
    m.scale.setScalar(radius * 2);
    m.renderOrder = 999;
    m.visible = false;
    parent.add(m);
    jointMarkers.push(m);
  };
  const jr = Math.max(0.012, p.torsoWidth * 0.14);
  addJointMarker(headPivot, jr * 1.1, false, 'head');
  addJointMarker(tailPivot, jr * 1.0, false, 'tail');
  for (const w of wings) {
    const tag = w.side > 0 ? 'L' : 'R';
    addJointMarker(w.shoulder, jr * 1.25, true, `shoulder_${tag}`);
    addJointMarker(w.elbow, jr * 1.1, true, `elbow_${tag}`);
    addJointMarker(w.wrist, jr * 0.95, true, `wrist_${tag}`);
  }
  for (const lg of legs) {
    addJointMarker(lg.footGroup, jr * 0.85, false, `foot_${lg.side > 0 ? 'L' : 'R'}`);
  }

  const applyPose = (pose: EvaluatedBirdPose, showBranch: boolean) => {
    previewBranchGroup.visible = showBranch;
    rigGroup.position.y = showBranch ? perchLiftLocal : 0;
    shadow.visible = !showBranch && showPreviewPerch;

    // 1. Torso & breathing + plumage puff
    const hipY = Math.max(0.025, p.standingHipY + pose.bodyOffsetY * p.standingHipY * 2.4);
    bodyPivot.position.set(0, hipY, pose.bodyOffsetZ);
    bodyPivot.rotation.set(pose.bodyPitch, pose.bodyYaw, pose.bodyRoll);
    const puff = 1 + pose.plumagePuff;
    torsoVisual.scale.set(
      pose.breathScale * puff,
      (1 + (pose.breathScale - 1) * 0.65) * puff,
      (1 + (pose.breathScale - 1) * 0.45) * (1 + pose.plumagePuff * 0.5)
    );

    // 2. Neck & Head
    neckPivot.rotation.set(pose.neckPitch, pose.neckYaw, pose.neckRoll);
    neckStretchGroup.scale.set(1, Math.max(0.6, Math.min(1.4, pose.neckLengthScale)), 1);
    headPivot.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll);

    // Owl ear tufts perk/flatten
    for (let i = 0; i < earTuftPivots.length; i++) {
      const s = i === 0 ? -1 : 1;
      earTuftPivots[i].rotation.z = s * (-pose.earTuftPerk * 0.35);
    }

    // 3. Upper & Lower Beak articulation
    upperBeakPivot.rotation.x = pose.upperBeakPitch;
    lowerBeakPivot.rotation.x = pose.lowerBeakPitch;

    // 4. Eyelids (blink, slow owl close, sleepy droop, wide alert)
    const applyLid = (uLid: THREE.Group, lLid: THREE.Group, openVal: number) => {
      const closeAmt = Math.max(0, Math.min(1, 1 - openVal));
      const wideAmt = Math.max(0, openVal - 1) / 0.3;
      uLid.rotation.x = THREE.MathUtils.lerp(-0.88 - wideAmt * 0.18, 0.44, closeAmt);
      lLid.rotation.x = THREE.MathUtils.lerp(0.72 + wideAmt * 0.10, -0.06, closeAmt);
    };
    applyLid(upperLidL, lowerLidL, pose.eyeOpenL);
    applyLid(upperLidR, lowerLidR, pose.eyeOpenR);

    // 5. Four-joint Wings (L & R)
    applyWingChain(wings[0], pose.wingR);
    applyWingChain(wings[1], pose.wingL);

    // 6. Tail articulation & fan
    tailPivot.rotation.set(pose.tailPitch, pose.tailYaw, 0);
    tailFanGroup.scale.set(pose.tailFanScale, 1, 1);

    // 7. Articulated Legs (exact 2-segment avian reverse-ankle IK so feet stay planted on ground/perch!)
    for (const chain of legs) {
      const lp = chain.side > 0 ? pose.legL : pose.legR;

      // Hip attachment beneath torso
      const hipAttachX = chain.hipX;
      const hipAttachY = hipY - p.torsoDepth * 0.18;
      const hipAttachZ = -p.torsoLength * 0.04 + pose.bodyOffsetZ;

      // Foot target (grounded at y = 0, lifted during stride or parrot food-hold!)
      let footX = hipAttachX + lp.hipRoll * p.shinLength * 0.55;
      let footY = Math.max(0, lp.footLiftY * p.standingHipY * 1.15);
      let footZ = lp.footForwardZ * (p.thighLength + p.shinLength) * 0.62;

      if (chain.side > 0 && pose.holdingFoodLeftFoot) {
        // Bring left foot cleanly up in front of chest/beak to feed!
        footX = hipAttachX * 0.28;
        footY = hipY + p.torsoDepth * 0.30;
        footZ = p.torsoLength * 0.42;
      }

      // Reverse avian intertarsal ("knee/ankle") joint bends slightly backward (-Z) like real birds!
      const midX = (hipAttachX + footX) * 0.5;
      const midY = (hipAttachY + footY) * 0.52;
      const dx = footX - hipAttachX;
      const dy = footY - hipAttachY;
      const dz = footZ - hipAttachZ;
      const dist = Math.hypot(dx, dy, dz);
      const maxReach = Math.max(0.02, p.thighLength + p.shinLength);
      const bendBack = Math.sqrt(Math.max(0.0001, (maxReach * 0.5) ** 2 - Math.min(dist * 0.48, maxReach * 0.48) ** 2));
      const ankleZ =
        (hipAttachZ + footZ) * 0.5 -
        (chain.side > 0 && pose.holdingFoodLeftFoot ? -bendBack * 0.35 : bendBack * 0.65);

      orientLimbSegment(chain.thighSeg, hipAttachX, hipAttachY, hipAttachZ, midX, midY, ankleZ);
      orientLimbSegment(chain.shinSeg, midX, midY, ankleZ, footX, footY + shinThick * 0.3, footZ);

      chain.footGroup.position.set(footX, footY, footZ);
      chain.footGroup.rotation.set(
        chain.side > 0 && pose.holdingFoodLeftFoot ? -0.68 : 0,
        0,
        0
      );

      // Toe & claw curl adapts cleanly to ground (flat) vs branch/perch/food (gripping!)
      const curl = lp.toeGripCurl;
      for (const ft of chain.frontToes) {
        ft.rotation.x = curl * 0.68;
      }
      for (const bt of chain.backToes) {
        bt.rotation.x = -curl * 0.62;
      }

      if (chain.heldFoodProp) {
        chain.heldFoodProp.visible = pose.holdingFoodLeftFoot;
      }
    }
  };

  const updatePose = (timeSec: number) => {
    const dt = Math.min(0.1, Math.max(0, timeSec - lastTimeSec));
    lastTimeSec = timeSec;

    const desiredBehavior = evaluateBirdBehaviorPose(activeBehavior, timeSec);
    lerpBirdBehaviorOffsets(smoothBehavior, desiredBehavior, dt > 0 ? Math.min(1, dt * 8) : 1);

    const pose = evaluateBirdPose(
      config.species,
      activeAnim,
      activeWingPose,
      smoothBehavior,
      activePerch,
      timeSec
    );

    const showBranch =
      showPreviewPerch &&
      (activePerch === 'rama' || activePerch === 'percha' || activeAnim === 'posarse_rama');
    applyPose(pose, showBranch);
  };

  // Initial pose evaluation
  updatePose(0);

  const jointNames: readonly string[] = [
    'torso_pivot',
    'neck_pivot',
    'head_pivot',
    'upper_beak_pivot',
    'lower_beak_pivot',
    'bird_eye_L',
    'bird_eye_R',
    'upper_eyelid_L',
    'upper_eyelid_R',
    'wing_shoulder_L',
    'wing_elbow_L',
    'wing_wrist_L',
    'wing_shoulder_R',
    'wing_elbow_R',
    'wing_wrist_R',
    'tail_pivot',
    'thigh_L',
    'shin_L',
    'foot_L',
    'thigh_R',
    'shin_R',
    'foot_R',
  ];

  return {
    config,
    proportions: p,
    group: root,
    rigGroup,
    jointNames,
    setAnimation(animation, timeSec) {
      activeAnim = resolveCompatibleBirdAnimation(config.species, animation);
      updatePose(timeSec);
    },
    setWingPose(wingPose) {
      activeWingPose = wingPose;
      config.wingPose = wingPose;
    },
    setBehavior(behavior) {
      activeBehavior = behavior;
      config.behavior = behavior;
    },
    setPerchSurface(surface, showPerch) {
      activePerch = surface;
      config.perchSurface = surface;
      if (typeof showPerch === 'boolean') showPreviewPerch = showPerch;
    },
    setOutline(enabled) {
      outlineEnabled = enabled;
      for (const shell of outlineShells) {
        shell.visible = enabled;
      }
    },
    setJointMarkersVisible(visible) {
      for (const marker of jointMarkers) {
        marker.visible = visible;
      }
    },
    applyExternalPose(pose) {
      applyPose(pose, false);
    },
    updateAppearance(nextConfig) {
      config = cloneBirdConfig(nextConfig);
      activeWingPose = config.wingPose;
      activeBehavior = config.behavior;
      activePerch = config.perchSurface;

      // Update every plumage region IN-PLACE with ZERO geometry rebuild!
      const regions: readonly BirdPlumageRegion[] = ['head', 'neck', 'chest', 'back', 'wing', 'tail'];
      for (const r of regions) {
        for (const item of regionMeshes[r]) {
          item.mesh.material = getRegionMat(config, r, item.doubleSided);
        }
      }
      const nextBeakMat = getBirdSolidMaterial(config.anatomy.beakColor);
      for (const m of beakMeshes) m.material = nextBeakMat;

      const nextLegMat = getBirdSolidMaterial(config.anatomy.legColor);
      for (const m of legMeshes) m.material = nextLegMat;

      const nextIrisMat = getBirdSolidMaterial(config.anatomy.eyeColor);
      for (const m of irisMeshes) m.material = nextIrisMat;
    },
    update: updatePose,
    getMinFootBottomY() {
      root.updateMatrixWorld(true);
      let minY = Infinity;
      for (const chain of legs) {
        const pos = new THREE.Vector3();
        chain.footGroup.getWorldPosition(pos);
        if (pos.y < minY) minY = pos.y;
      }
      return Number.isFinite(minY) ? minY : 0;
    },
    getHeadWorldPosition(out: THREE.Vector3) {
      root.updateMatrixWorld(true);
      return headPivot.getWorldPosition(out);
    },
    dispose() {
      // Shared bird geometries/materials stay alive; dispose only per-rig debug marker materials
      jointMarkerMatPrimary.dispose();
      jointMarkerMatSecondary.dispose();
      root.clear();
    },
  };
}

/**
 * Adapts any saved BirdConfig into a full AnimaCharacterHandle so custom birds work seamlessly
 * in Elenco, Casa (indoor/outdoor + perches/furniture), El Último Tren, and Estudio de Video!
 */
export function createBirdCharacterHandleFromConfig(
  config: BirdConfig,
  options?: AnimaCharacterOptions
): AnimaCharacterHandle {
  const sp = findBirdSpecies(config.species);
  const proportions = computeBirdProportions(config);
  const descriptor = birdConfigToDescriptor(config, sp.name, proportions.totalHeight);
  const rig = createBirdRig(config, {
    outline: options?.outline ?? config.outlineDefault ?? true,
    castShadow: options?.castShadow ?? false,
    previewMode: false,
    showPreviewPerch: false,
  });

  const initialAnim = mapAnimaActionToBirdAnimation(
    options?.action ?? 'idle',
    config.defaultAnimation
  );
  rig.setAnimation(initialAnim, 0, true);

  return {
    id: descriptor.id,
    descriptor,
    group: rig.group,
    setAction(action: AnimaActionId, timeSec: number, instant?: boolean) {
      const mapped = mapAnimaActionToBirdAnimation(action, config.defaultAnimation);
      rig.setAnimation(mapped, timeSec, instant);
    },
    setOutline(enabled: boolean) {
      rig.setOutline(enabled);
    },
    setPerchSurface(surface: BirdPerchSurface) {
      rig.setPerchSurface(surface, false);
    },
    getHeadWorldPosition(out: THREE.Vector3) {
      return rig.getHeadWorldPosition(out);
    },
    update(timeSec: number) {
      rig.update(timeSec);
    },
    dispose() {
      rig.dispose();
    },
  };
}

export function buildBirdDescriptor(config: BirdConfig) {
  const sp = findBirdSpecies(config.species);
  const props = computeBirdProportions(config);
  return birdConfigToDescriptor(config, sp.name, props.totalHeight);
}
