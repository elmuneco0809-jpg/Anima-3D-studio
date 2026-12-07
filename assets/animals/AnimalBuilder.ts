import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  animalConfigToDescriptor,
  cloneAnimalConfig,
  mapAnimaActionToAnimalAnimation,
  type AnimalAnimationId,
  type AnimalBehaviorId,
  type AnimalComputedProportions,
  type AnimalConfig,
} from './animalConfig';
import {
  computeAnimalProportions,
  findBreedPreset,
  findSpeciesDefinition,
  sanitizeAccessoriesForSpecies,
} from './animalCatalog';
import {
  animWeight,
  getSupportedAnimationsForSpecies,
  resolveCompatibleAnimalAnimation,
  sampleAnimalAnimCue,
  type AnimalAnimCue,
} from './animalAnimations';
import { evaluateBehaviorPose, type AnimalBehaviorPoseOffsets } from './animalBehavior';
import {
  getAnimalCoatMaterial,
  getAnimalMaterialBank,
  getAnimalSolidMaterial,
} from './animalMaterials';
import type {
  AnimaActionId,
  AnimaCharacterDescriptor,
} from '../characters/animaCharactersData';
import type { AnimaCharacterHandle, AnimaCharacterOptions } from '../characters/AnimaCharacterBuilder';

export interface AnimalRigHandle {
  config: AnimalConfig;
  proportions: AnimalComputedProportions;
  group: THREE.Group;
  rigGroup: THREE.Group;
  jointNames: readonly string[];
  setAnimation: (animation: AnimalAnimationId, timeSec: number, instant?: boolean) => void;
  setBehavior: (behavior: AnimalBehaviorId) => void;
  setOutline: (enabled: boolean) => void;
  updateAppearance: (nextConfig: AnimalConfig) => void;
  updateAccessories: (nextConfig: AnimalConfig) => void;
  update: (timeSec: number) => void;
  /** Inspect lowest world Y of all four paws/hooves at current pose (for testing/grounding verification) */
  getMinFootBottomY: () => number;
  dispose: () => void;
}

type AnimalGeomShape = 'sphere' | 'box' | 'cyl' | 'cone' | 'taper' | 'torus' | 'puff';

interface SharedAnimalGeometries {
  sphere: THREE.BufferGeometry;
  box: THREE.BufferGeometry;
  cyl: THREE.BufferGeometry;
  cone: THREE.BufferGeometry;
  taper: THREE.BufferGeometry;
  torus: THREE.BufferGeometry;
  puff: THREE.BufferGeometry;
}

let sharedGeoms: SharedAnimalGeometries | null = null;

function getSharedAnimalGeometries(): SharedAnimalGeometries {
  if (sharedGeoms) return sharedGeoms;
  sharedGeoms = {
    sphere: new THREE.SphereGeometry(0.5, 16, 12),
    box: new RoundedBoxGeometry(1, 1, 1, 1, 0.14),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
    cone: new THREE.ConeGeometry(0.5, 1, 10),
    taper: new THREE.CylinderGeometry(0.32, 0.5, 1, 12),
    torus: new THREE.TorusGeometry(0.5, 0.12, 8, 24),
    puff: new THREE.IcosahedronGeometry(0.5, 1),
  };
  return sharedGeoms;
}

const UP_Y = new THREE.Vector3(0, 1, 0);
const tmpSegDir = new THREE.Vector3();
const tmpSegUnit = new THREE.Vector3();

function orientSegmentYZ(
  seg: THREE.Group,
  fromY: number,
  fromZ: number,
  toY: number,
  toZ: number
): void {
  tmpSegDir.set(0, toY - fromY, toZ - fromZ);
  const len = tmpSegDir.length();
  seg.position.set(0, (fromY + toY) * 0.5, (fromZ + toZ) * 0.5);
  seg.scale.y = Math.max(0.0005, len);
  if (len > 1e-5) {
    tmpSegUnit.copy(tmpSegDir).divideScalar(len);
    seg.quaternion.setFromUnitVectors(UP_Y, tmpSegUnit);
  }
}

function evaluateAnimalBlink(time: number): number {
  const period = 4.6;
  const local = (((time + 0.9) % period) + period) % period;
  const start = 4.24;
  const dur = 0.18;
  if (local < start || local > start + dur) return 0;
  return Math.sin(((local - start) / dur) * Math.PI);
}

/**
 * Returns a deterministic signature for structural geometry properties only.
 * Changing coat colors/patterns, eye color, accessories, animation, behavior, or outline
 * keeps the exact same signature so PedroViewport updates the animal IN-PLACE without rebuilding!
 */
export function getAnimalStructureKey(config: AnimalConfig): string {
  const a = config.anatomy;
  return [
    config.species,
    config.breedId,
    config.ageStage,
    config.coat.coatType,
    a.overallSize.toFixed(3),
    a.build.toFixed(3),
    a.bodyLength.toFixed(3),
    a.torsoWidth.toFixed(3),
    a.headSize.toFixed(3),
    a.neckLength.toFixed(3),
    a.limbLength.toFixed(3),
    a.pawSize.toFixed(3),
    a.snoutLength.toFixed(3),
    a.earSize.toFixed(3),
    a.earOrientation,
    a.tailLength.toFixed(3),
    a.tailThickness.toFixed(3),
  ].join('|');
}

function lerpPoseOffsets(
  target: AnimalBehaviorPoseOffsets,
  desired: AnimalBehaviorPoseOffsets,
  alpha: number
): void {
  target.crouchFrac += (desired.crouchFrac - target.crouchFrac) * alpha;
  target.spinePitch += (desired.spinePitch - target.spinePitch) * alpha;
  target.spineArch += (desired.spineArch - target.spineArch) * alpha;
  target.neckPitch += (desired.neckPitch - target.neckPitch) * alpha;
  target.headPitch += (desired.headPitch - target.headPitch) * alpha;
  target.headRoll += (desired.headRoll - target.headRoll) * alpha;
  target.earPitch += (desired.earPitch - target.earPitch) * alpha;
  target.earSpread += (desired.earSpread - target.earSpread) * alpha;
  target.tailLift += (desired.tailLift - target.tailLift) * alpha;
  target.tailWagBoost += (desired.tailWagBoost - target.tailWagBoost) * alpha;
  target.jawOpen += (desired.jawOpen - target.jawOpen) * alpha;
  target.eyeOpenScale += (desired.eyeOpenScale - target.eyeOpenScale) * alpha;
  target.breathRateMult += (desired.breathRateMult - target.breathRateMult) * alpha;
}

interface PartSpec {
  shape?: AnimalGeomShape;
  at?: [number, number, number];
  size: [number, number, number];
  rotate?: [number, number, number];
  mat: THREE.Material;
  role?: 'coat' | 'secondary' | 'tertiary' | 'iris' | 'static';
  outline?: boolean;
  name?: string;
}

export function createAnimalRig(
  initialConfig: AnimalConfig,
  options?: { outline?: boolean; castShadow?: boolean }
): AnimalRigHandle {
  let config = cloneAnimalConfig(initialConfig);
  const p = computeAnimalProportions(config);
  const sp = findSpeciesDefinition(config.species);
  const bank = getAnimalMaterialBank();
  const geoms = getSharedAnimalGeometries();
  const castShadow = options?.castShadow ?? false;
  let outlineEnabled = options?.outline ?? config.outlineDefault ?? true;

  const coatMeshes: THREE.Mesh[] = [];
  const secondaryMeshes: THREE.Mesh[] = [];
  const tertiaryMeshes: THREE.Mesh[] = [];
  const irisMeshes: THREE.Mesh[] = [];
  const outlineShells: THREE.Mesh[] = [];
  const accessoryOutlineShells: THREE.Mesh[] = [];

  const getCoatMat = (cfg: AnimalConfig) => getAnimalCoatMaterial(cfg.coat, cfg.species);
  const getSecondaryMat = (cfg: AnimalConfig) => getAnimalSolidMaterial(cfg.coat.secondaryColor);
  const getTertiaryMat = (cfg: AnimalConfig) => getAnimalSolidMaterial(cfg.coat.tertiaryColor);
  const getIrisMat = (cfg: AnimalConfig) => getAnimalSolidMaterial(cfg.anatomy.eyeColor);

  const coatMat = getCoatMat(config);
  const secondaryMat = getSecondaryMat(config);
  const tertiaryMat = getTertiaryMat(config);
  const irisMat = getIrisMat(config);

  const darkNoseHex =
    config.species === 'cerdo'
      ? '#d88284'
      : config.species === 'gato' || config.species === 'conejo'
        ? '#b86c6d'
        : config.species === 'vaca'
          ? '#d69994'
          : '#2b2421';
  const noseMat = getAnimalSolidMaterial(darkNoseHex);
  const earInnerMat = getAnimalSolidMaterial(
    config.species === 'gato' || config.species === 'conejo' || config.species === 'cerdo'
      ? '#d99890'
      : '#564139'
  );
  const hoofMat = getAnimalSolidMaterial('#302a27');
  const hornMat = getAnimalSolidMaterial('#dfd3bd');
  const antlerMat = getAnimalSolidMaterial('#8d7253');
  const udderMat = getAnimalSolidMaterial('#e6b0ab');
  const scleraMat = getAnimalSolidMaterial('#f7f1e3');
  const pupilMat = getAnimalSolidMaterial('#1c1a1c');
  const glintMat = getAnimalSolidMaterial('#fffdf7');
  const tongueMat = getAnimalSolidMaterial('#cf6c72');
  const mouthInsideMat = getAnimalSolidMaterial('#4d2828');

  // Helper to assemble a sculpted part with optional toon ink outline
  const makePart = (spec: PartSpec, trackInAccessories = false): THREE.Group => {
    const geom = geoms[spec.shape ?? 'sphere'];
    const g = new THREE.Group();
    if (spec.name) g.name = spec.name;
    if (spec.at) g.position.set(spec.at[0], spec.at[1], spec.at[2]);
    if (spec.rotate) g.rotation.set(spec.rotate[0], spec.rotate[1], spec.rotate[2]);

    const mesh = new THREE.Mesh(geom, spec.mat);
    mesh.scale.set(spec.size[0], spec.size[1], spec.size[2]);
    mesh.castShadow = castShadow;
    g.add(mesh);

    if (spec.role === 'coat') coatMeshes.push(mesh);
    else if (spec.role === 'secondary') secondaryMeshes.push(mesh);
    else if (spec.role === 'tertiary') tertiaryMeshes.push(mesh);
    else if (spec.role === 'iris') irisMeshes.push(mesh);

    if (spec.outline) {
      const shell = new THREE.Mesh(geom, bank.inkMaterial);
      const pad = Math.min(0.014, Math.min(spec.size[0], spec.size[1], spec.size[2]) * 0.12);
      shell.scale.set(spec.size[0] + pad, spec.size[1] + pad, spec.size[2] + pad);
      shell.visible = outlineEnabled;
      if (trackInAccessories) accessoryOutlineShells.push(shell);
      else outlineShells.push(shell);
      g.add(shell);
    }
    return g;
  };

  // Root & contact shadow scaled to quadruped footprint
  const root = new THREE.Group();
  root.name = config.name;

  const shadow = new THREE.Mesh(bank.contactPlane, bank.contactMaterial);
  shadow.position.set(0, 0.005, 0);
  shadow.rotation.set(-Math.PI / 2, 0, 0);
  shadow.scale.set(
    Math.max(0.32, p.bodyWidth * 2.15),
    Math.max(0.45, p.bodyLength * 1.48),
    1
  );
  root.add(shadow);

  const rigGroup = new THREE.Group();
  rigGroup.name = `Rig cuadrúpedo ${sp.name}`;
  root.add(rigGroup);

  // ── SPINE ROOT (Chest + Mid-back + Rump) ───────────────────────────────────
  const spineRoot = new THREE.Group();
  spineRoot.name = 'animal_spine';
  spineRoot.position.set(0, p.bodyCenterY, 0);
  rigGroup.add(spineRoot);

  const chestGroup = new THREE.Group();
  chestGroup.name = 'animal_chest';
  spineRoot.add(chestGroup);

  const rumpGroup = new THREE.Group();
  rumpGroup.name = 'animal_rump';
  spineRoot.add(rumpGroup);

  // Sculpted 3-part torso (ribcage + waist + hindquarters) for genuine mammal silhouettes
  const isSheep = config.species === 'oveja';
  const isPig = config.species === 'cerdo';
  const isRabbit = config.species === 'conejo';
  const isBear = config.species === 'oso';
  const isFeline = p.rigFamily === 'felido';
  const isEquid = p.rigFamily === 'equido';
  const isCow = config.species === 'vaca';
  const isFox = config.species === 'zorro';
  const isDeer = config.species === 'venado';

  // Core barrel/mid-torso
  spineRoot.add(
    makePart({
      shape: isCow ? 'box' : 'sphere',
      at: [0, 0, 0],
      size: [p.bodyWidth * (isCow ? 0.94 : 0.96), p.chestHeight * 0.96, p.bodyLength * 0.86],
      mat: coatMat,
      role: 'coat',
      outline: true,
    })
  );

  // Ventral belly / chest highlight (tertiary color for natural animal countershading)
  if (config.coat.pattern !== 'solido' || isFox || isDeer || isFeline || config.species === 'perro') {
    chestGroup.add(
      makePart({
        shape: 'sphere',
        at: [0, -p.chestHeight * 0.2, p.bodyLength * 0.14],
        size: [p.bodyWidth * 0.72, p.chestHeight * 0.62, p.bodyLength * 0.6],
        mat: isFox ? secondaryMat : tertiaryMat,
        role: isFox ? 'secondary' : 'tertiary',
        outline: false,
      })
    );
  }

  // Front chest/shoulders
  chestGroup.add(
    makePart({
      shape: 'sphere',
      at: [0, p.chestHeight * 0.04, p.bodyLength * 0.28],
      size: [
        p.bodyWidth * (isFeline || isBear ? 1.04 : isRabbit ? 0.86 : 0.98),
        p.chestHeight * (isEquid || isCow ? 1.04 : 0.96),
        p.bodyLength * 0.44,
      ],
      mat: coatMat,
      role: 'coat',
      outline: true,
    })
  );

  // Hindquarters / rump (bigger haunches for rabbits, rounded croup for horses, muscular for felines)
  rumpGroup.add(
    makePart({
      shape: 'sphere',
      at: [0, p.chestHeight * (isRabbit ? -0.02 : 0.03), -p.bodyLength * 0.29],
      size: [
        p.rumpWidth * (isRabbit ? 1.06 : 0.98),
        p.chestHeight * (isRabbit ? 1.08 : 0.95),
        p.bodyLength * (isRabbit ? 0.48 : 0.44),
      ],
      mat: coatMat,
      role: 'coat',
      outline: true,
    })
  );

  // Bear shoulder hump
  if (p.hasShoulderHump) {
    chestGroup.add(
      makePart({
        shape: 'sphere',
        at: [0, p.chestHeight * 0.44, p.bodyLength * 0.22],
        size: [p.bodyWidth * 0.72, p.chestHeight * 0.42, p.bodyLength * 0.34],
        mat: coatMat,
        role: 'coat',
        outline: true,
      })
    );
  }

  // Sheep / Wool fleece cloud puffs
  if (p.hasWoolFleece) {
    const puffCoords: readonly [number, number, number, number][] = [
      [0, p.chestHeight * 0.42, p.bodyLength * 0.12, 0.54],
      [0, p.chestHeight * 0.4, -p.bodyLength * 0.16, 0.56],
      [-p.bodyWidth * 0.42, p.chestHeight * 0.12, p.bodyLength * 0.16, 0.46],
      [p.bodyWidth * 0.42, p.chestHeight * 0.12, p.bodyLength * 0.16, 0.46],
      [-p.bodyWidth * 0.44, p.chestHeight * 0.1, -p.bodyLength * 0.16, 0.48],
      [p.bodyWidth * 0.44, p.chestHeight * 0.1, -p.bodyLength * 0.16, 0.48],
      [0, p.chestHeight * 0.22, p.bodyLength * 0.38, 0.42],
      [0, p.chestHeight * 0.16, -p.bodyLength * 0.42, 0.44],
    ];
    for (const [px, py, pz, s] of puffCoords) {
      spineRoot.add(
        makePart({
          shape: 'puff',
          at: [px, py, pz],
          size: [p.bodyWidth * s, p.chestHeight * s, p.bodyWidth * s],
          mat: coatMat,
          role: 'coat',
          outline: true,
        })
      );
    }
  }

  // Cow udder (anatomical signature on adult/juvenile cows)
  if (p.hasUdder) {
    const udderGroup = new THREE.Group();
    udderGroup.position.set(0, -p.chestHeight * 0.46, -p.bodyLength * 0.2);
    udderGroup.add(
      makePart({
        shape: 'sphere',
        size: [p.bodyWidth * 0.42, p.chestHeight * 0.32, p.bodyLength * 0.22],
        mat: udderMat,
        outline: true,
      })
    );
    for (const tx of [-0.055, 0.055]) {
      for (const tz of [-0.045, 0.045]) {
        udderGroup.add(
          makePart({
            shape: 'cyl',
            at: [tx * (p.bodyWidth / 0.68), -p.chestHeight * 0.16, tz * (p.bodyLength / 1.72)],
            size: [p.bodyWidth * 0.045, p.chestHeight * 0.11, p.bodyWidth * 0.045],
            mat: udderMat,
            outline: false,
          })
        );
      }
    }
    rumpGroup.add(udderGroup);
  }

  // ── NECK PIVOT ─────────────────────────────────────────────────────────────
  const neckPivot = new THREE.Group();
  neckPivot.name = 'animal_neck';
  const neckAnchorY = p.chestHeight * (isPig || isBear ? 0.08 : 0.22);
  const neckAnchorZ = p.bodyLength * (isEquid || isDeer ? 0.34 : 0.36);
  neckPivot.position.set(0, neckAnchorY, neckAnchorZ);
  chestGroup.add(neckPivot);

  const neckCos = Math.cos(p.neckBasePitch);
  const neckSin = Math.sin(p.neckBasePitch);
  const neckEndY = neckSin * p.neckLength;
  const neckEndZ = neckCos * p.neckLength;

  // Neck cylinder tilted cleanly from chest to skull base
  neckPivot.add(
    makePart({
      shape: 'taper',
      at: [0, neckEndY * 0.5, neckEndZ * 0.5],
      rotate: [Math.PI * 0.5 - p.neckBasePitch, 0, 0],
      size: [p.neckRadius * 1.95, Math.max(p.neckLength * 1.18, p.neckRadius * 1.2), p.neckRadius * 2.15],
      mat: isSheep ? coatMat : coatMat,
      role: 'coat',
      outline: true,
    })
  );

  // Horse & Donkey sculpted dorsal mane along the neck crest
  const horseManePivots: THREE.Group[] = [];
  if (p.hasHorseMane) {
    const maneMat = secondaryMat;
    const lockCount = config.species === 'caballo' ? 6 : 5;
    for (let i = 0; i < lockCount; i++) {
      const frac = (i + 0.3) / lockCount;
      const lockPivot = new THREE.Group();
      lockPivot.position.set(
        0,
        neckEndY * frac + p.neckRadius * 0.86,
        neckEndZ * frac - p.neckRadius * 0.38
      );
      const lockLen = p.neckLength * (config.species === 'caballo' ? 0.32 : 0.16) * (0.7 + p.maneScale * 0.3);
      lockPivot.add(
        makePart({
          shape: config.species === 'caballo' ? 'sphere' : 'box',
          at: [config.species === 'caballo' ? p.neckRadius * 0.22 : 0, 0, -p.neckRadius * 0.16],
          rotate: [0.35, 0, config.species === 'caballo' ? -0.35 : 0],
          size: [
            p.neckRadius * (config.species === 'caballo' ? 0.72 : 0.42),
            lockLen,
            p.neckRadius * (config.species === 'caballo' ? 0.95 : 0.65),
          ],
          mat: maneMat,
          role: 'secondary',
          outline: true,
        })
      );
      neckPivot.add(lockPivot);
      horseManePivots.push(lockPivot);
    }
  }

  // Lion grand sculpted mane framing neck & head (scales by ageStage!)
  if (p.hasLionMane && p.maneScale > 0.2) {
    const maneR = Math.max(p.headW, p.neckRadius * 2) * (0.74 + p.maneScale * 0.48);
    const maneGroup = new THREE.Group();
    maneGroup.position.set(0, neckEndY * 0.85, neckEndZ * 0.76);
    maneGroup.add(
      makePart({
        shape: 'puff',
        at: [0, 0.02 * maneR, -0.08 * maneR],
        size: [maneR * 1.62, maneR * 1.66, maneR * 1.18],
        mat: secondaryMat,
        role: 'secondary',
        outline: true,
      }),
      makePart({
        shape: 'puff',
        at: [0, -maneR * 0.46, maneR * 0.18],
        size: [maneR * 1.12, maneR * 0.95, maneR * 0.82],
        mat: secondaryMat,
        role: 'secondary',
        outline: true,
      })
    );
    neckPivot.add(maneGroup);
  }

  // ── HEAD PIVOT ─────────────────────────────────────────────────────────────
  const headPivot = new THREE.Group();
  headPivot.name = 'animal_head';
  headPivot.position.set(0, neckEndY + p.headH * 0.08, neckEndZ + p.headD * 0.26);
  neckPivot.add(headPivot);

  // Sheep face uses secondary color (classic dark-faced sheep) while body is woolly primary
  const faceMat = isSheep ? secondaryMat : coatMat;
  const faceRole: PartSpec['role'] = isSheep ? 'secondary' : 'coat';

  // Cranium
  headPivot.add(
    makePart({
      shape: 'sphere',
      at: [0, 0, 0],
      size: [p.headW, p.headH, p.headD],
      mat: faceMat,
      role: faceRole,
      outline: true,
    })
  );

  // Sheep fluffy wool crown tuft on forehead
  if (isSheep) {
    headPivot.add(
      makePart({
        shape: 'puff',
        at: [0, p.headH * 0.46, -p.headD * 0.05],
        size: [p.headW * 0.88, p.headH * 0.45, p.headD * 0.75],
        mat: coatMat,
        role: 'coat',
        outline: true,
      })
    );
  }

  // Horse forelock tuft between ears
  if (config.species === 'caballo') {
    headPivot.add(
      makePart({
        shape: 'cone',
        at: [0, p.headH * 0.48, p.headD * 0.24],
        rotate: [0.85, 0, 0],
        size: [p.headW * 0.34, p.headH * 0.56, p.headW * 0.28],
        mat: secondaryMat,
        role: 'secondary',
        outline: true,
      })
    );
  }

  // Cheek ruffs (Tiger, Wolf, Fox, Husky, Golden, Persian, Maine Coon)
  if (p.hasCheekRuff) {
    const ruffMat =
      config.species === 'zorro'
        ? secondaryMat
        : config.species === 'tigre'
          ? tertiaryMat
          : coatMat;
    const ruffRole: PartSpec['role'] =
      config.species === 'zorro'
        ? 'secondary'
        : config.species === 'tigre'
          ? 'tertiary'
          : 'coat';
    const ruffScale = config.species === 'tigre' ? 0.84 : 1.0;
    for (const s of [-1, 1]) {
      headPivot.add(
        makePart({
          shape: 'sphere',
          at: [s * p.headW * 0.43, -p.headH * 0.14, -p.headD * 0.03],
          rotate: [0, s * 0.2, s * -0.22],
          size: [
            p.headW * 0.34 * ruffScale,
            p.headH * 0.42 * ruffScale,
            p.headD * 0.46 * ruffScale,
          ],
          mat: ruffMat,
          role: ruffRole,
          outline: true,
        })
      );
    }
  }

  // ── SNOUT & ARTICULATED LOWER JAW ──────────────────────────────────────────
  const snoutZ = p.headD * 0.42 + p.snoutL * 0.42;
  const snoutMat =
    config.species === 'vaca'
      ? noseMat
      : config.species === 'burro' || config.species === 'gato' || config.species === 'tigre' || config.species === 'leon'
        ? tertiaryMat
        : faceMat;
  const snoutRole: PartSpec['role'] =
    config.species === 'vaca'
      ? 'static'
      : config.species === 'burro' || config.species === 'gato' || config.species === 'tigre' || config.species === 'leon'
        ? 'tertiary'
        : faceRole;

  if (p.hasPigSnout) {
    // Iconic pig cylindrical flat snout with twin dark nostrils
    headPivot.add(
      makePart({
        shape: 'cyl',
        at: [0, p.snoutDropY, snoutZ],
        rotate: [Math.PI * 0.5, 0, 0],
        size: [p.snoutW, p.snoutL * 1.08, p.snoutH],
        mat: coatMat,
        role: 'coat',
        outline: true,
      }),
      makePart({
        shape: 'cyl',
        at: [0, p.snoutDropY, snoutZ + p.snoutL * 0.54],
        rotate: [Math.PI * 0.5, 0, 0],
        size: [p.snoutW * 0.96, p.snoutL * 0.16, p.snoutH * 0.92],
        mat: noseMat,
        outline: true,
      })
    );
    for (const s of [-1, 1]) {
      headPivot.add(
        makePart({
          shape: 'sphere',
          at: [s * p.snoutW * 0.22, p.snoutDropY, snoutZ + p.snoutL * 0.62],
          size: [p.snoutW * 0.16, p.snoutH * 0.26, p.snoutL * 0.08],
          mat: pupilMat,
          outline: false,
        })
      );
    }
  } else if (isFeline) {
    // Feline short bridge + plump twin whisker pads + crisp triangle nose
    headPivot.add(
      makePart({
        shape: 'sphere',
        at: [0, p.snoutDropY + p.snoutH * 0.15, p.headD * 0.4 + p.snoutL * 0.28],
        size: [p.snoutW * 0.95, p.snoutH * 0.82, p.snoutL * 0.92],
        mat: faceMat,
        role: faceRole,
        outline: true,
      })
    );
    for (const s of [-1, 1]) {
      headPivot.add(
        makePart({
          shape: 'sphere',
          at: [s * p.snoutW * 0.34, p.snoutDropY - p.snoutH * 0.16, p.headD * 0.42 + p.snoutL * 0.45],
          size: [p.snoutW * 0.64, p.snoutH * 0.62, p.snoutL * 0.72],
          mat: snoutMat,
          role: snoutRole,
          outline: false,
        })
      );
    }
    headPivot.add(
      makePart({
        shape: 'cone',
        at: [0, p.snoutDropY + p.snoutH * 0.05, p.headD * 0.44 + p.snoutL * 0.78],
        rotate: [0, 0, Math.PI],
        size: [p.snoutW * 0.46, p.snoutH * 0.42, p.snoutL * 0.42],
        mat: noseMat,
        outline: false,
      })
    );
  } else {
    // Upper muzzle for canines, equids, ruminants, bears, rabbits
    headPivot.add(
      makePart({
        shape: isCow ? 'box' : 'sphere',
        at: [0, p.snoutDropY, snoutZ],
        rotate: [isEquid || isDeer ? 0.16 : 0.04, 0, 0],
        size: [p.snoutW * (isEquid ? 1.06 : 1), p.snoutH * (isEquid ? 1.06 : 1), p.snoutL * 1.18],
        mat: snoutMat,
        role: snoutRole,
        outline: true,
      })
    );
    // Nose tip / nostrils
    if (isCow || isEquid) {
      for (const s of [-1, 1]) {
        headPivot.add(
          makePart({
            shape: 'sphere',
            at: [s * p.snoutW * 0.26, p.snoutDropY + p.snoutH * 0.04, snoutZ + p.snoutL * 0.56],
            size: [p.snoutW * 0.14, p.snoutH * 0.18, p.snoutL * 0.1],
            mat: pupilMat,
            outline: false,
          })
        );
      }
    } else {
      headPivot.add(
        makePart({
          shape: 'sphere',
          at: [0, p.snoutDropY + p.snoutH * 0.16, snoutZ + p.snoutL * 0.52],
          size: [p.snoutW * 0.48, p.snoutH * 0.42, p.snoutW * 0.38],
          mat: noseMat,
          outline: false,
        })
      );
    }
  }

  // Articulated Lower Jaw Pivot (for barking, panting, eating, grazing, chewing cud, defensive snarl)
  const jawPivot = new THREE.Group();
  jawPivot.name = 'animal_jaw';
  jawPivot.position.set(0, p.snoutDropY - p.snoutH * 0.34, p.headD * 0.32);
  headPivot.add(jawPivot);

  jawPivot.add(
    makePart({
      shape: 'sphere',
      at: [0, -p.snoutH * 0.1, p.snoutL * 0.48],
      size: [p.snoutW * 0.78, p.snoutH * 0.46, p.snoutL * 0.92],
      mat: snoutMat,
      role: snoutRole,
      outline: true,
    }),
    makePart({
      shape: 'sphere',
      at: [0, p.snoutH * 0.05, p.snoutL * 0.44],
      size: [p.snoutW * 0.55, p.snoutH * 0.18, p.snoutL * 0.7],
      mat: mouthInsideMat,
      outline: false,
    })
  );

  // Panting tongue (visible during jadear / defensive / ladrar)
  const tongueMesh = makePart({
    shape: 'sphere',
    at: [0, p.snoutH * 0.03, p.snoutL * 0.78],
    rotate: [0.35, 0, 0],
    size: [p.snoutW * 0.34, p.snoutH * 0.16, p.snoutL * 0.44],
    mat: tongueMat,
    outline: false,
  });
  tongueMesh.visible = false;
  jawPivot.add(tongueMesh);

  // Goat chin beard attached to jawPivot so it moves naturally when chewing!
  if (p.hasChinBeard) {
    jawPivot.add(
      makePart({
        shape: 'cone',
        at: [0, -p.snoutH * 0.72, p.snoutL * 0.58],
        rotate: [Math.PI + 0.15, 0, 0],
        size: [p.snoutW * 0.58, p.snoutH * 1.15, p.snoutW * 0.52],
        mat: secondaryMat,
        role: 'secondary',
        outline: true,
      })
    );
  }

  // ── EYES (Species-appropriate side placement & pupil geometry) ─────────────
  const eyes: THREE.Group[] = [];
  const eyeBaseR = Math.min(p.headW, p.headH) * 0.22 * p.eyeScale;
  const eyeZ = p.headD * (0.45 - p.eyeSideOffset * 0.28);
  const eyeY = p.headH * 0.12;
  const eyeX = p.headW * p.eyeSideOffset;
  const isSlitPupil = config.species === 'gato';

  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.name = s < 0 ? 'animal_eye_l' : 'animal_eye_r';
    eye.position.set(s * eyeX, eyeY, eyeZ);
    eye.rotation.set(0, s * (p.eyeSideOffset * 1.65), 0);

    eye.add(
      makePart({
        shape: 'sphere',
        size: [eyeBaseR * 1.18, eyeBaseR * 1.24, eyeBaseR * 0.56],
        mat: scleraMat,
        outline: false,
      }),
      makePart({
        shape: 'sphere',
        at: [0, 0, eyeBaseR * 0.22],
        size: [eyeBaseR * 0.88, eyeBaseR * 0.94, eyeBaseR * 0.36],
        mat: irisMat,
        role: 'iris',
        outline: false,
      }),
      makePart({
        shape: 'sphere',
        at: [0, 0, eyeBaseR * 0.36],
        size: [
          eyeBaseR * (isSlitPupil ? 0.3 : 0.52),
          eyeBaseR * (isSlitPupil ? 0.78 : 0.56),
          eyeBaseR * 0.2,
        ],
        mat: pupilMat,
        outline: false,
      }),
      makePart({
        shape: 'sphere',
        at: [-eyeBaseR * 0.16, eyeBaseR * 0.2, eyeBaseR * 0.42],
        size: [eyeBaseR * 0.24, eyeBaseR * 0.24, eyeBaseR * 0.14],
        mat: glintMat,
        outline: false,
      })
    );
    headPivot.add(eye);
    eyes.push(eye);
  }

  // ── ARTICULATED EARS (Left & Right Pivots) ─────────────────────────────────
  const earPivots: THREE.Group[] = [];
  const earBaseAngles = (side: -1 | 1): [number, number, number] => {
    if (p.earOrientation === 'caidas') {
      return [0.22, side * 0.18, side * -2.62];
    }
    if (p.earOrientation === 'semicaidas') {
      return [0.36, side * 0.16, side * -1.48];
    }
    if (p.earOrientation === 'laterales') {
      return [0.06, side * -0.12, side * -1.18];
    }
    // 'erguidas'
    return [0.08, side * 0.12, side * -0.24];
  };

  const earRestRotations: [number, number, number][] = [];
  for (const s of [-1, 1] as const) {
    const earPivot = new THREE.Group();
    earPivot.name = s < 0 ? 'animal_ear_l' : 'animal_ear_r';
    const mountY =
      p.earOrientation === 'laterales' ? p.headH * 0.22 : p.headH * 0.36;
    const mountX = p.headW * (p.earOrientation === 'laterales' ? 0.44 : 0.34);
    earPivot.position.set(s * mountX, mountY, -p.headD * 0.1);
    const restRot = earBaseAngles(s);
    earPivot.rotation.set(restRot[0], restRot[1], restRot[2]);
    earRestRotations.push(restRot);

    const earOuterMat =
      config.species === 'zorro' || config.species === 'oveja'
        ? secondaryMat
        : coatMat;
    const earOuterRole: PartSpec['role'] =
      config.species === 'zorro' || config.species === 'oveja' ? 'secondary' : 'coat';

    if (p.earShape === 'pointed' || p.earShape === 'tufted') {
      earPivot.add(
        makePart({
          shape: 'cone',
          at: [0, p.earLen * 0.5, 0],
          size: [p.earWidth, p.earLen, p.earDepth],
          mat: earOuterMat,
          role: earOuterRole,
          outline: true,
        }),
        makePart({
          shape: 'cone',
          at: [0, p.earLen * 0.46, p.earDepth * 0.22],
          size: [p.earWidth * 0.62, p.earLen * 0.68, p.earDepth * 0.48],
          mat: earInnerMat,
          outline: false,
        })
      );
      if (p.earShape === 'tufted') {
        earPivot.add(
          makePart({
            shape: 'cone',
            at: [0, p.earLen * 1.06, 0],
            size: [p.earWidth * 0.28, p.earLen * 0.34, p.earDepth * 0.32],
            mat: secondaryMat,
            role: 'secondary',
            outline: false,
          })
        );
      }
    } else if (p.earShape === 'rounded') {
      earPivot.add(
        makePart({
          shape: 'sphere',
          at: [0, p.earLen * 0.44, 0],
          size: [p.earWidth, p.earLen, p.earDepth],
          mat: earOuterMat,
          role: earOuterRole,
          outline: true,
        }),
        makePart({
          shape: 'sphere',
          at: [0, p.earLen * 0.42, p.earDepth * 0.24],
          size: [p.earWidth * 0.62, p.earLen * 0.62, p.earDepth * 0.45],
          mat: earInnerMat,
          outline: false,
        })
      );
    } else {
      // 'long' (rabbit/donkey), 'floppy' (dogs/pig), 'lateral' (cow/goat/sheep)
      earPivot.add(
        makePart({
          shape: 'sphere',
          at: [0, p.earLen * 0.48, 0],
          size: [p.earWidth, p.earLen, p.earDepth],
          mat: earOuterMat,
          role: earOuterRole,
          outline: true,
        }),
        makePart({
          shape: 'sphere',
          at: [0, p.earLen * 0.46, p.earDepth * 0.24],
          size: [p.earWidth * 0.58, p.earLen * 0.72, p.earDepth * 0.4],
          mat: earInnerMat,
          outline: false,
        })
      );
    }

    headPivot.add(earPivot);
    earPivots.push(earPivot);
  }

  // ── HORNS & ANTLERS (Cow, Goat, Deer — scaled naturally by ageStage) ──────
  if (p.hasHorns === 'cow' && p.hornScale > 0.1) {
    const hLen = p.headW * 0.65 * p.hornScale;
    for (const s of [-1, 1]) {
      const hornBase = new THREE.Group();
      hornBase.position.set(s * p.headW * 0.36, p.headH * 0.42, -p.headD * 0.08);
      hornBase.rotation.set(0.18, 0, s * -0.95);
      hornBase.add(
        makePart({
          shape: 'taper',
          at: [0, hLen * 0.45, 0],
          size: [p.headW * 0.15 * p.hornScale, hLen, p.headW * 0.15 * p.hornScale],
          mat: hornMat,
          outline: true,
        }),
        makePart({
          shape: 'cone',
          at: [s * -hLen * 0.22, hLen * 1.12, hLen * 0.12],
          rotate: [0.22, 0, s * 0.56],
          size: [p.headW * 0.11 * p.hornScale, hLen * 0.72, p.headW * 0.11 * p.hornScale],
          mat: hornMat,
          outline: true,
        })
      );
      headPivot.add(hornBase);
    }
  } else if (p.hasHorns === 'goat' && p.hornScale > 0.1) {
    const hLen = p.headW * 0.92 * p.hornScale;
    for (const s of [-1, 1]) {
      const hornBase = new THREE.Group();
      hornBase.position.set(s * p.headW * 0.22, p.headH * 0.46, -p.headD * 0.06);
      hornBase.rotation.set(-0.62, 0, s * -0.22);
      hornBase.add(
        makePart({
          shape: 'taper',
          at: [0, hLen * 0.45, 0],
          size: [p.headW * 0.16 * p.hornScale, hLen, p.headW * 0.18 * p.hornScale],
          mat: hornMat,
          outline: true,
        }),
        makePart({
          shape: 'cone',
          at: [0, hLen * 1.05, -hLen * 0.22],
          rotate: [-0.65, 0, 0],
          size: [p.headW * 0.11 * p.hornScale, hLen * 0.62, p.headW * 0.12 * p.hornScale],
          mat: hornMat,
          outline: true,
        })
      );
      headPivot.add(hornBase);
    }
  } else if (p.hasAntlers && p.antlerScale > 0.25) {
    const aScale = p.headW * 1.75 * p.antlerScale;
    for (const s of [-1, 1]) {
      const antler = new THREE.Group();
      antler.position.set(s * p.headW * 0.24, p.headH * 0.45, -p.headD * 0.08);
      antler.rotation.set(-0.24, 0, s * -0.42);
      const thick = p.headW * 0.095 * p.antlerScale;
      antler.add(
        // Main beam
        makePart({
          shape: 'taper',
          at: [0, aScale * 0.48, 0],
          size: [thick, aScale, thick],
          mat: antlerMat,
          outline: true,
        }),
        // Brow tine
        makePart({
          shape: 'cone',
          at: [0, aScale * 0.46, aScale * 0.26],
          rotate: [0.92, 0, 0],
          size: [thick * 0.78, aScale * 0.56, thick * 0.78],
          mat: antlerMat,
          outline: true,
        }),
        // Outer crown tine
        makePart({
          shape: 'cone',
          at: [s * aScale * 0.2, aScale * 1.02, -aScale * 0.08],
          rotate: [-0.2, 0, s * -0.45],
          size: [thick * 0.72, aScale * 0.62, thick * 0.72],
          mat: antlerMat,
          outline: true,
        }),
        // Inner crown tine
        makePart({
          shape: 'cone',
          at: [s * -aScale * 0.1, aScale * 0.96, aScale * 0.16],
          rotate: [0.4, 0, s * 0.24],
          size: [thick * 0.68, aScale * 0.52, thick * 0.68],
          mat: antlerMat,
          outline: true,
        })
      );
      headPivot.add(antler);
    }
  }

  // ── ARTICULATED TAIL CHAIN ─────────────────────────────────────────────────
  const tailPivots: THREE.Group[] = [];
  const segCount = Math.max(1, p.tailSegments);
  const segLen = p.tailLength / segCount;

  let parentTailNode: THREE.Group = rumpGroup;
  for (let i = 0; i < segCount; i++) {
    const tPivot = new THREE.Group();
    tPivot.name = `animal_tail_${i}`;
    if (i === 0) {
      tPivot.position.set(0, p.chestHeight * 0.16, -p.bodyLength * 0.44);
    } else {
      tPivot.position.set(0, 0, -segLen * 0.88);
    }
    parentTailNode.add(tPivot);
    tailPivots.push(tPivot);
    parentTailNode = tPivot;

    const isTip = i === segCount - 1;
    const isPlume = p.tailStyle === 'plume';
    const isHorseTail = p.tailStyle === 'horse';
    const isTufted = p.tailStyle === 'tufted';
    const isPom = p.tailStyle === 'pom';

    const taper = isPom
      ? 1.15
      : isPlume
        ? i === 0
          ? 0.95
          : isTip
            ? 0.92
            : 1.38
        : isHorseTail
          ? 1.05 - i * 0.08
          : 1 - (i / segCount) * 0.34;
    const rad = p.tailBaseRadius * taper;

    const segMat =
      isHorseTail
        ? secondaryMat
        : isTip && (isFox || isPlume)
          ? secondaryMat
          : isTip && isTufted
            ? secondaryMat
            : coatMat;
    const segRole: PartSpec['role'] =
      isHorseTail || (isTip && (isFox || isPlume || isTufted)) ? 'secondary' : 'coat';

    tPivot.add(
      makePart({
        shape: isPom ? 'puff' : 'sphere',
        at: [0, 0, -segLen * 0.46],
        size: [
          rad * 2,
          rad * (isHorseTail ? 2.2 : 2),
          Math.max(rad * 1.9, segLen * 1.24),
        ],
        mat: segMat,
        role: segRole,
        outline: true,
      })
    );

    // End brush tuft on Lion, Cow, Donkey
    if (isTip && isTufted) {
      tPivot.add(
        makePart({
          shape: 'sphere',
          at: [0, 0, -segLen * 0.95],
          size: [rad * 3.4, rad * 3.4, Math.max(rad * 4.2, segLen * 0.9)],
          mat: secondaryMat,
          role: 'secondary',
          outline: true,
        })
      );
    }
  }

  // ── FOUR ARTICULATED 2-SEGMENT IK LEGS ─────────────────────────────────────
  // Index order: 0 = FL, 1 = FR, 2 = HL, 3 = HR
  const legCols: THREE.Group[] = [];
  const upperLegs: THREE.Group[] = [];
  const lowerLegs: THREE.Group[] = [];
  const footGroups: THREE.Group[] = [];

  for (let i = 0; i < 4; i++) {
    const front = i < 2;
    const side = i % 2 === 0 ? -1 : 1;
    const legCol = new THREE.Group();
    legCol.name = front
      ? side < 0
        ? 'animal_leg_fl'
        : 'animal_leg_fr'
      : side < 0
        ? 'animal_leg_hl'
        : 'animal_leg_hr';
    legCol.position.set(side * (front ? p.frontLegSpreadX : p.hindLegSpreadX), 0, 0);
    rigGroup.add(legCol);
    legCols.push(legCol);

    const legMat = isSheep ? secondaryMat : isFox ? tertiaryMat : coatMat;
    const legRole: PartSpec['role'] = isSheep ? 'secondary' : isFox ? 'tertiary' : 'coat';
    const upThick = front ? p.upperLegThick : p.upperLegThick * (isRabbit ? 1.48 : 1.22);

    const up = new THREE.Group();
    up.add(
      makePart({
        shape: 'sphere',
        size: [upThick * 1.06, 1.38, upThick * (front ? 1.14 : 1.32)],
        mat: coatMat,
        role: 'coat',
        outline: true,
      })
    );
    legCol.add(up);
    upperLegs.push(up);

    const lo = new THREE.Group();
    lo.add(
      makePart({
        shape: 'cyl',
        size: [p.lowerLegThick, 1.18, p.lowerLegThick * 1.05],
        mat: legMat,
        role: legRole,
        outline: true,
      })
    );
    legCol.add(lo);
    lowerLegs.push(lo);

    // Species-authentic foot (hoof, cloven hoof, bear clawed paw, long rabbit hind foot, cat/dog paw)
    const ft = new THREE.Group();
    ft.name = `${legCol.name}_foot`;
    if (p.footType === 'hoof' || p.footType === 'cloven') {
      ft.add(
        makePart({
          shape: 'taper',
          at: [0, 0, p.pawL * 0.08],
          size: [p.pawW, p.pawH, p.pawL],
          mat: hoofMat,
          outline: true,
        })
      );
    } else if (p.footType === 'bear_paw') {
      ft.add(
        makePart({
          shape: 'box',
          at: [0, 0, p.pawL * 0.16],
          size: [p.pawW, p.pawH, p.pawL],
          mat: secondaryMat,
          role: 'secondary',
          outline: true,
        })
      );
      for (const cx of [-0.28, 0, 0.28]) {
        ft.add(
          makePart({
            shape: 'cone',
            at: [cx * p.pawW, -p.pawH * 0.15, p.pawL * 0.66],
            rotate: [Math.PI * 0.5, 0, 0],
            size: [p.pawW * 0.16, p.pawL * 0.26, p.pawH * 0.36],
            mat: hornMat,
            outline: false,
          })
        );
      }
    } else if (p.footType === 'rabbit_paw') {
      const lenMult = front ? 0.65 : 1.38;
      ft.add(
        makePart({
          shape: 'sphere',
          at: [0, 0, p.pawL * 0.18 * lenMult],
          size: [p.pawW, p.pawH, p.pawL * lenMult],
          mat: tertiaryMat,
          role: 'tertiary',
          outline: true,
        })
      );
    } else {
      const pawMat = tertiaryMat;
      const pawRole: PartSpec['role'] = 'tertiary';
      ft.add(
        makePart({
          shape: 'sphere',
          at: [0, 0, p.pawL * 0.15],
          size: [p.pawW, p.pawH, p.pawL],
          mat: pawMat,
          role: pawRole,
          outline: true,
        })
      );
    }
    legCol.add(ft);
    footGroups.push(ft);
  }

  // ── ARTICULATED ACCESSORY MOUNT GROUPS ─────────────────────────────────────
  const neckAccMount = new THREE.Group();
  neckAccMount.name = 'animal_acc_neck';
  neckPivot.add(neckAccMount);

  const chestAccMount = new THREE.Group();
  chestAccMount.name = 'animal_acc_chest';
  chestGroup.add(chestAccMount);

  const headAccMount = new THREE.Group();
  headAccMount.name = 'animal_acc_head';
  headPivot.add(headAccMount);

  const clearGroup = (g: THREE.Group) => {
    while (g.children.length > 0) {
      g.remove(g.children[0]);
    }
  };

  const buildAccessories = (cfg: AnimalConfig) => {
    clearGroup(neckAccMount);
    clearGroup(chestAccMount);
    clearGroup(headAccMount);
    accessoryOutlineShells.length = 0;

    const acc = sanitizeAccessoriesForSpecies(cfg.species, cfg.accessories);
    const buckleMat = getAnimalSolidMaterial('#c9b37e');

    // 1. Collar (+ 2. Placa de identificación) mounted on neckPivot
    if (acc.collar) {
      const collarMat = getAnimalSolidMaterial(acc.collarColor);
      const colR = p.neckRadius * 1.12;
      const colGroup = new THREE.Group();
      colGroup.position.set(0, neckEndY * 0.34, neckEndZ * 0.34);
      colGroup.rotation.set(Math.PI * 0.5 - p.neckBasePitch, 0, 0);

      colGroup.add(
        makePart(
          {
            shape: 'torus',
            rotate: [Math.PI * 0.5, 0, 0],
            size: [colR * 2.02, colR * 2.12, Math.max(0.018, p.neckRadius * 0.42)],
            mat: collarMat,
            outline: true,
          },
          true
        )
      );

      // ID Tag hanging beneath the collar
      if (acc.tag) {
        const tagMat = getAnimalSolidMaterial(acc.tagColor);
        const tagR = Math.max(0.022, p.neckRadius * 0.44);
        colGroup.add(
          makePart(
            {
              shape: 'cyl',
              at: [0, -tagR * 0.45, colR + tagR * 0.36],
              rotate: [Math.PI * 0.5, 0, 0],
              size: [tagR, tagR * 0.25, tagR],
              mat: tagMat,
              outline: true,
            },
            true
          )
        );
      }
      neckAccMount.add(colGroup);
    }

    // 3. Arnés mounted on chestGroup
    if (acc.harness) {
      const hMat = getAnimalSolidMaterial(acc.harnessColor);
      const strapThick = Math.max(0.016, p.bodyWidth * 0.11);
      // Girth strap around ribcage
      chestAccMount.add(
        makePart(
          {
            shape: 'torus',
            at: [0, 0, p.bodyLength * 0.18],
            size: [p.bodyWidth * 1.06, p.chestHeight * 1.05, strapThick * 1.8],
            mat: hMat,
            outline: true,
          },
          true
        ),
        // Front chest strap
        makePart(
          {
            shape: 'torus',
            at: [0, -p.chestHeight * 0.04, p.bodyLength * 0.34],
            rotate: [Math.PI * 0.44, 0, 0],
            size: [p.bodyWidth * 0.94, p.bodyLength * 0.34, strapThick * 1.6],
            mat: hMat,
            outline: true,
          },
          true
        ),
        // Dorsal D-ring
        makePart(
          {
            shape: 'torus',
            at: [0, p.chestHeight * 0.54, p.bodyLength * 0.18],
            rotate: [0, Math.PI * 0.5, 0],
            size: [strapThick * 2.4, strapThick * 2.4, strapThick * 0.9],
            mat: buckleMat,
            outline: false,
          },
          true
        )
      );
    }

    // 4. Montura (Saddle + blanket + girth + stirrups) mounted on chestGroup (Caballo / Burro)
    if (acc.saddle) {
      const sMat = getAnimalSolidMaterial(acc.saddleColor);
      const padMat = getAnimalSolidMaterial('#e6dfd2');
      const saddleZ = -p.bodyLength * 0.02;
      const topY = p.chestHeight * 0.48;

      // Saddle pad blanket
      chestAccMount.add(
        makePart(
          {
            shape: 'box',
            at: [0, topY - p.chestHeight * 0.06, saddleZ],
            size: [p.bodyWidth * 1.08, p.chestHeight * 0.32, p.bodyLength * 0.46],
            mat: padMat,
            outline: true,
          },
          true
        ),
        // Sculpted leather seat
        makePart(
          {
            shape: 'box',
            at: [0, topY + p.chestHeight * 0.07, saddleZ],
            size: [p.bodyWidth * 0.94, p.chestHeight * 0.16, p.bodyLength * 0.36],
            mat: sMat,
            outline: true,
          },
          true
        ),
        // Front pommel
        makePart(
          {
            shape: 'sphere',
            at: [0, topY + p.chestHeight * 0.16, saddleZ + p.bodyLength * 0.14],
            size: [p.bodyWidth * 0.54, p.chestHeight * 0.18, p.bodyLength * 0.11],
            mat: sMat,
            outline: true,
          },
          true
        ),
        // Rear cantle
        makePart(
          {
            shape: 'sphere',
            at: [0, topY + p.chestHeight * 0.18, saddleZ - p.bodyLength * 0.16],
            size: [p.bodyWidth * 0.62, p.chestHeight * 0.22, p.bodyLength * 0.12],
            mat: sMat,
            outline: true,
          },
          true
        ),
        // Belly girth cinch strap
        makePart(
          {
            shape: 'torus',
            at: [0, 0, saddleZ + p.bodyLength * 0.04],
            size: [p.bodyWidth * 1.05, p.chestHeight * 1.04, p.bodyWidth * 0.12],
            mat: sMat,
            outline: true,
          },
          true
        )
      );

      // Left & right saddle flaps + stirrups
      for (const s of [-1, 1]) {
        chestAccMount.add(
          makePart(
            {
              shape: 'box',
              at: [s * p.bodyWidth * 0.54, topY - p.chestHeight * 0.26, saddleZ],
              rotate: [0, 0, s * -0.14],
              size: [p.bodyWidth * 0.08, p.chestHeight * 0.44, p.bodyLength * 0.24],
              mat: sMat,
              outline: true,
            },
            true
          ),
          // Stirrup leather strap
          makePart(
            {
              shape: 'box',
              at: [s * p.bodyWidth * 0.58, topY - p.chestHeight * 0.56, saddleZ + p.bodyLength * 0.02],
              size: [p.bodyWidth * 0.045, p.chestHeight * 0.52, p.bodyLength * 0.035],
              mat: sMat,
              outline: false,
            },
            true
          ),
          // Metal stirrup iron
          makePart(
            {
              shape: 'torus',
              at: [s * p.bodyWidth * 0.59, topY - p.chestHeight * 0.85, saddleZ + p.bodyLength * 0.02],
              rotate: [0, Math.PI * 0.5, 0],
              size: [p.bodyWidth * 0.18, p.bodyWidth * 0.22, p.bodyWidth * 0.06],
              mat: buckleMat,
              outline: false,
            },
            true
          )
        );
      }
    }

    // 5. Cabestro (Halter) mounted on headPivot
    if (acc.halter) {
      const hlMat = getAnimalSolidMaterial(acc.halterColor);
      const strapW = Math.max(0.014, p.headW * 0.11);
      // Noseband around muzzle
      headAccMount.add(
        makePart(
          {
            shape: 'torus',
            at: [0, p.snoutDropY, snoutZ + p.snoutL * 0.12],
            size: [p.snoutW * 1.12, p.snoutH * 1.16, strapW * 1.4],
            mat: hlMat,
            outline: true,
          },
          true
        ),
        // Crownpiece behind ears
        makePart(
          {
            shape: 'torus',
            at: [0, p.headH * 0.02, -p.headD * 0.16],
            size: [p.headW * 1.06, p.headH * 1.04, strapW * 1.4],
            mat: hlMat,
            outline: true,
          },
          true
        ),
        // Chin metal lead ring
        makePart(
          {
            shape: 'torus',
            at: [0, p.snoutDropY - p.snoutH * 0.64, snoutZ + p.snoutL * 0.1],
            rotate: [Math.PI * 0.5, 0, 0],
            size: [strapW * 2.1, strapW * 2.1, strapW * 0.8],
            mat: buckleMat,
            outline: false,
          },
          true
        )
      );
      // Cheek straps connecting noseband to crownpiece
      for (const s of [-1, 1]) {
        headAccMount.add(
          makePart(
            {
              shape: 'box',
              at: [s * p.headW * 0.46, p.snoutDropY * 0.5, snoutZ * 0.45],
              rotate: [0.16, s * -0.18, 0],
              size: [strapW * 0.75, strapW * 0.9, p.headD * 0.78 + p.snoutL * 0.42],
              mat: hlMat,
              outline: false,
            },
            true
          )
        );
      }
    }

    // 6. Correa (Leash) anchored cleanly to harness, halter, or collar
    if (acc.leash) {
      const lMat = getAnimalSolidMaterial(acc.leashColor);
      const ropeThick = Math.max(0.012, p.bodyWidth * 0.065);
      const ropeLen = Math.max(0.28, p.legLength * 0.92);
      const targetMount = acc.harness ? chestAccMount : acc.halter ? headAccMount : neckAccMount;
      const startPos: [number, number, number] = acc.harness
        ? [0, p.chestHeight * 0.54, p.bodyLength * 0.18]
        : acc.halter
          ? [0, p.snoutDropY - p.snoutH * 0.66, snoutZ + p.snoutL * 0.1]
          : [0, neckEndY * 0.46 + p.neckRadius * 0.8, neckEndZ * 0.42];

      const leashGroup = new THREE.Group();
      leashGroup.position.set(startPos[0], startPos[1], startPos[2]);
      leashGroup.add(
        makePart(
          {
            shape: 'cyl',
            at: [ropeLen * 0.14, -ropeLen * 0.28, ropeLen * 0.12],
            rotate: [0.28, 0, 0.36],
            size: [ropeThick, ropeLen * 0.66, ropeThick],
            mat: lMat,
            outline: true,
          },
          true
        ),
        makePart(
          {
            shape: 'cyl',
            at: [ropeLen * 0.32, -ropeLen * 0.52, ropeLen * 0.36],
            rotate: [0.85, 0, 0.25],
            size: [ropeThick, ropeLen * 0.52, ropeThick],
            mat: lMat,
            outline: true,
          },
          true
        ),
        // Handle loop at end
        makePart(
          {
            shape: 'torus',
            at: [ropeLen * 0.44, -ropeLen * 0.62, ropeLen * 0.56],
            rotate: [0.5, 0.2, 0],
            size: [ropeThick * 5.2, ropeThick * 5.2, ropeThick * 1.1],
            mat: lMat,
            outline: false,
          },
          true
        )
      );
      targetMount.add(leashGroup);
    }
  };

  buildAccessories(config);

  // ── ANIMATION & BEHAVIOR STATE ─────────────────────────────────────────────
  let currentAnim: AnimalAnimationId = resolveCompatibleAnimalAnimation(
    config.species,
    config.defaultAnimation
  );
  let animCues: AnimalAnimCue[] = [{ animation: currentAnim, start: 0 }];
  let targetBehavior: AnimalBehaviorId = config.behavior;
  let currentPose: AnimalBehaviorPoseOffsets = evaluateBehaviorPose(targetBehavior, p.rigFamily);
  let lastTimeSec = 0;

  // Store last computed foot bottom Y for grounding validation
  const lastFootBottoms = [0, 0, 0, 0];

  const update = (timeSec: number) => {
    const dt = Math.max(0.001, Math.min(0.1, Math.abs(timeSec - lastTimeSec) || 0.016));
    lastTimeSec = timeSec;

    // Smoothly blend naturalistic behavior pose
    const desiredPose = evaluateBehaviorPose(targetBehavior, p.rigFamily);
    lerpPoseOffsets(currentPose, desiredPose, Math.min(1, dt * 8.5));

    const sample = sampleAnimalAnimCue(animCues, timeSec);
    const w = (id: AnimalAnimationId) => animWeight(sample, id);

    const wReposo = w('reposo');
    const wRespirar = w('respirar');
    const wCaminar = w('caminar');
    const wTrotar = w('trotar');
    const wCorrer = w('correr');
    const wGalopar = w('galopar');
    const wDormir = w('dormir');
    const wAcostarse = w('acostarse');
    const wLevantarse = w('levantarse');
    const wComer = w('comer');
    const wBeber = w('beber');
    const wPastar = w('pastar');
    const wRumiar = w('rumiar');
    const wMirar = w('mirar_alrededor');
    const wOlfatear = w('olfatear');
    const wRascarse = w('rascarse');
    const wSacudirse = w('sacudirse');
    const wAcicalarse = w('acicalarse');
    const wArquear = w('arquear_lomo');
    const wAcechar = w('acechar');
    const wSaltar = w('saltar');
    const wMoverCola = w('mover_cola');
    const wSentarse = w('sentarse');
    const wJadear = w('jadear');
    const wLadrar = w('ladrar');
    const wExcavar = w('excavar');
    const wSacudirCrin = w('sacudir_crin');
    const wMoverOrejas = w('mover_orejas');

    // Rising cycle for 'levantarse' (starts low, stands smoothly over 1.2s, loops gently every 2.8s)
    const risePhase = (sample.elapsed % 2.8) / 2.8;
    const riseLow = wLevantarse * (risePhase < 0.45 ? 1 - risePhase / 0.45 : 0);

    const lieTotal = Math.min(1, wDormir + wAcostarse + riseLow * 0.72);
    const sitTotal = Math.min(1, wSentarse + wAcicalarse + wRascarse * 0.85);
    const feedTotal = Math.min(1, wComer + wBeber + wPastar);
    const moveSpeedScale = p.ageGaitSpeed / Math.max(0.55, Math.pow(p.legLength / 0.42, 0.38));

    // Breathing
    const breathFreq = (2.1 + wRespirar * 0.6 + wJadear * 5.2) * currentPose.breathRateMult;
    const breathAmp = (0.012 + wRespirar * 0.036 + wJadear * 0.022) * (1 - wDormir * 0.35);
    const breath = Math.sin(timeSec * breathFreq) * breathAmp;

    // Jump arc (crouch -> launch -> air -> land every 1.45s)
    const jumpCycle = (timeSec % 1.45) / 1.45;
    let jumpY = 0;
    let jumpPitch = 0;
    let jumpCrouch = 0;
    if (wSaltar > 0.001) {
      if (jumpCycle < 0.25) {
        jumpCrouch = Math.sin((jumpCycle / 0.25) * Math.PI) * 0.26 * wSaltar;
        jumpPitch = 0.14 * jumpCrouch;
      } else if (jumpCycle < 0.78) {
        const airT = (jumpCycle - 0.25) / 0.53;
        jumpY = Math.sin(airT * Math.PI) * p.legLength * (isRabbit ? 1.15 : 0.78) * wSaltar;
        jumpPitch = Math.cos(airT * Math.PI) * -0.34 * wSaltar;
      } else {
        const landT = (jumpCycle - 0.78) / 0.22;
        jumpCrouch = Math.sin(landT * Math.PI) * 0.16 * wSaltar;
      }
    }

    // Locomotion phases
    const walkPhase = timeSec * 5.2 * moveSpeedScale;
    const trotPhase = timeSec * 8.4 * moveSpeedScale;
    const runPhase = timeSec * 11.2 * moveSpeedScale;
    const gallopPhase = timeSec * 12.6 * moveSpeedScale;
    const stalkPhase = timeSec * 2.8 * moveSpeedScale;

    const gaitBounce =
      Math.abs(Math.sin(walkPhase)) * wCaminar * p.legLength * 0.05 +
      Math.abs(Math.sin(trotPhase)) * wTrotar * p.legLength * 0.1 +
      Math.sin(runPhase) * wCorrer * p.legLength * 0.14 +
      Math.sin(gallopPhase) * wGalopar * p.legLength * 0.17;

    const stalkCrouch = wAcechar * 0.34;
    const archAmount = wArquear * 0.55 + currentPose.spineArch;
    const excavateCrouch = wExcavar * 0.22;

    // Spine root height & orientation
    const lieDropY = lieTotal * Math.max(0, p.legLength * 0.78);
    const sitDropY = sitTotal * p.legLength * 0.22;
    const behaviorCrouchY = currentPose.crouchFrac * p.legLength;
    const bodyY = Math.max(
      p.chestHeight * 0.52 + p.footHalfH,
      p.bodyCenterY -
        lieDropY -
        sitDropY -
        behaviorCrouchY -
        (stalkCrouch + jumpCrouch + excavateCrouch + p.agePostureDrop) * p.legLength +
        gaitBounce +
        jumpY +
        archAmount * p.chestHeight * 0.16
    );

    const shakeWave = wSacudirse * Math.sin(timeSec * 24) * 0.32;
    const spinePitch =
      -sitTotal * 0.36 +
      currentPose.spinePitch +
      wExcavar * 0.22 +
      wAcechar * 0.08 +
      jumpPitch +
      Math.cos(runPhase) * wCorrer * 0.16 +
      Math.cos(gallopPhase) * wGalopar * 0.22;

    spineRoot.position.set(0, bodyY, 0);
    spineRoot.rotation.set(
      spinePitch,
      wMoverCola * Math.sin(timeSec * 9.5) * 0.06,
      shakeWave * 0.55 + wRascarse * 0.18
    );
    spineRoot.scale.set(1 + breath, 1 + breath * 1.15, 1);

    // Chest & Rump arch / flex
    chestGroup.position.y = archAmount * p.chestHeight * 0.14;
    chestGroup.rotation.x = archAmount * 0.32;
    chestGroup.rotation.z = shakeWave * 0.75;
    rumpGroup.position.y = archAmount * p.chestHeight * 0.12 - sitTotal * p.legLength * 0.14;
    rumpGroup.rotation.x = -archAmount * 0.36;
    rumpGroup.rotation.z = shakeWave * 0.4;

    // ── NECK & HEAD KINEMATICS ───────────────────────────────────────────────
    const feedDip =
      feedTotal * (0.95 + (isEquid || isCow || isDeer ? 0.42 : 0.18)) +
      wOlfatear * 0.68;
    const maneShake = wSacudirCrin * Math.sin(timeSec * 16);
    const barkBurst = wLadrar * Math.pow(Math.max(0, Math.sin(timeSec * 7.5)), 4);
    const groomSwipe = (Math.sin(timeSec * 5.2) + 1) * 0.5;

    const neckPitchTarget =
      -currentPose.neckPitch +
      feedDip +
      wDormir * 0.55 +
      wAcostarse * 0.18 -
      sitTotal * 0.14 +
      wAcechar * 0.32 -
      barkBurst * 0.28 +
      wPastar * Math.sin(timeSec * 1.9) * 0.1 +
      wComer * Math.sin(timeSec * 5.4) * 0.08 +
      wBeber * Math.sin(timeSec * 6.8) * 0.05 +
      wOlfatear * Math.sin(timeSec * 8.5) * 0.07 +
      Math.sin(gallopPhase) * wGalopar * 0.14;

    const neckYawTarget =
      wMirar * Math.sin(timeSec * 1.45) * 0.42 +
      wPastar * Math.sin(timeSec * 0.9) * 0.28 +
      wOlfatear * Math.sin(timeSec * 3.1) * 0.26 +
      wDormir * 0.36 +
      maneShake * 0.24;

    neckPivot.rotation.set(
      neckPitchTarget,
      neckYawTarget,
      shakeWave * 0.9 + maneShake * 0.18 + wRascarse * -0.26
    );

    headPivot.rotation.set(
      currentPose.headPitch +
        wAcicalarse * (0.28 + groomSwipe * 0.22) +
        wDormir * 0.26 -
        wAcechar * 0.24 -
        barkBurst * 0.18 +
        Math.sin(timeSec * 1.4) * wReposo * 0.03,
      wMirar * Math.sin(timeSec * 1.45 + 0.3) * 0.45 +
        wOlfatear * Math.sin(timeSec * 5.2) * 0.18 +
        wAcicalarse * -0.22 +
        maneShake * 0.32,
      currentPose.headRoll +
        shakeWave * 1.15 +
        maneShake * 0.22 +
        wDormir * 0.24
    );

    // Horse mane ripple
    for (let i = 0; i < horseManePivots.length; i++) {
      horseManePivots[i].rotation.z =
        (wSacudirCrin * Math.sin(timeSec * 18 - i * 0.7) * 0.45) +
        ((wGalopar + wCorrer) * Math.sin(gallopPhase - i * 0.6) * 0.18);
    }

    // Jaw aperture & tongue
    const chewOsc = (Math.sin(timeSec * 6.5) + 1) * 0.5;
    const rumiarOsc = Math.sin(timeSec * 4.4);
    const pantOsc = (Math.sin(timeSec * 11) + 1) * 0.5;
    const jawAngle =
      currentPose.jawOpen +
      wComer * chewOsc * 0.24 +
      wPastar * chewOsc * 0.18 +
      wBeber * ((Math.sin(timeSec * 8) + 1) * 0.5) * 0.16 +
      wRumiar * Math.abs(rumiarOsc) * 0.18 +
      wJadear * (0.28 + pantOsc * 0.14) +
      barkBurst * 0.42;
    jawPivot.rotation.x = Math.min(0.65, jawAngle);
    jawPivot.rotation.y = wRumiar * rumiarOsc * 0.08;

    tongueMesh.visible = jawAngle > 0.2 || wJadear > 0.15 || wBeber > 0.2;
    if (tongueMesh.visible) {
      tongueMesh.scale.z = 1 + wJadear * (0.25 + pantOsc * 0.25) + wBeber * 0.2;
    }

    // Eyes blink & alertness aperture
    const blink = wDormir > 0.5 ? 0.94 : Math.max(evaluateAnimalBlink(timeSec), wSacudirse * 0.65);
    const eyeScaleY = Math.max(0.1, currentPose.eyeOpenScale * (1 - blink * 0.9));
    for (const eye of eyes) {
      eye.scale.y = eyeScaleY;
    }

    // Articulated Ears
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const [rx, ry, rz] = earRestRotations[i];
      const earRadar =
        wMoverOrejas * Math.sin(timeSec * (i === 0 ? 5.2 : 4.1) + i * 1.7) * 0.48 +
        wMirar * Math.sin(timeSec * 2.2 + i) * 0.18 +
        Math.sin(timeSec * 1.1 + i * 2.3) * 0.04;
      earPivots[i].rotation.set(
        rx + currentPose.earPitch + earRadar * 0.65 - wArquear * 0.5 - wDormir * 0.28,
        ry + earRadar * 0.55,
        rz + side * -currentPose.earSpread + side * (wSacudirse * Math.sin(timeSec * 24) * 0.35)
      );
    }

    // ── ARTICULATED TAIL CHAIN ───────────────────────────────────────────────
    const baseTailPitch =
      p.tailStyle === 'horse'
        ? -0.95
        : p.tailStyle === 'curled'
          ? 1.15
          : p.tailStyle === 'stub' || p.tailStyle === 'pom'
            ? 0.42
            : isFeline
              ? 0.62
              : 0.32;
    const wagRate = (wMoverCola > 0.1 ? 10.5 : 2.6) * Math.max(0.6, currentPose.tailWagBoost);
    const wagAmp =
      (0.16 + wMoverCola * 0.62 + wExcavar * 0.24) *
      currentPose.tailWagBoost *
      (1 - wDormir * 0.85);
    const tailPitch0 =
      baseTailPitch +
      currentPose.tailLift +
      wArquear * 0.85 -
      wAcechar * 0.55 -
      lieTotal * 0.42 +
      (wCorrer + wGalopar) * 0.35;

    for (let i = 0; i < tailPivots.length; i++) {
      if (i === 0) {
        tailPivots[0].rotation.set(
          tailPitch0,
          Math.sin(timeSec * wagRate) * wagAmp,
          shakeWave * 0.65
        );
      } else {
        const curlSeg =
          p.tailStyle === 'curled'
            ? 0.58
            : p.tailStyle === 'corkscrew'
              ? 0.92
              : p.tailStyle === 'horse'
                ? -0.18
                : isFeline
                  ? 0.22 + i * 0.06
                  : 0.14;
        tailPivots[i].rotation.set(
          curlSeg + wArquear * 0.18 - wAcechar * 0.12,
          Math.sin(timeSec * wagRate - i * 0.68) * (wagAmp * 0.52),
          p.tailStyle === 'corkscrew' ? 0.65 : 0
        );
      }
    }

    // ── FOUR 2-SEGMENT IK LEGS (STRICTLY GROUNDED pawY >= footHalfH) ────────
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      const isRight = i % 2 === 1;

      // Gait phase offsets per locomotion mode:
      // Walk: 4-beat lateral (LH 0, LF 0.25, RH 0.5, RF 0.75)
      const walkOff = i === 2 ? 0 : i === 0 ? Math.PI * 0.5 : i === 3 ? Math.PI : Math.PI * 1.5;
      // Trot: 2-beat diagonal (LF+RH vs RF+LH)
      const trotOff = i === 0 || i === 3 ? 0 : Math.PI;
      // Run: bounding (front pair vs hind pair)
      const runOff = front ? (isRight ? 0.35 : 0) : (isRight ? Math.PI + 0.35 : Math.PI);
      // Gallop: 3-beat asymmetric equid lead
      const gallopOff = i === 2 ? 0 : i === 3 ? 0.75 : i === 0 ? 2.3 : 3.2;

      const strideBase = p.legLength * 0.34;
      const liftBase = p.legLength * 0.22;

      const stepZ =
        -Math.cos(walkPhase + walkOff) * wCaminar * strideBase * 0.78 +
        -Math.cos(trotPhase + trotOff) * wTrotar * strideBase * 1.05 +
        -Math.cos(runPhase + runOff) * wCorrer * strideBase * 1.38 +
        -Math.cos(gallopPhase + gallopOff) * wGalopar * strideBase * 1.55 +
        -Math.cos(stalkPhase + walkOff) * wAcechar * strideBase * 0.56;

      const stepLift =
        Math.max(0, Math.sin(walkPhase + walkOff)) * wCaminar * liftBase * 0.65 +
        Math.max(0, Math.sin(trotPhase + trotOff)) * wTrotar * liftBase * 0.95 +
        Math.max(0, Math.sin(runPhase + runOff)) * wCorrer * liftBase * 1.3 +
        Math.max(0, Math.sin(gallopPhase + gallopOff)) * wGalopar * liftBase * 1.48 +
        Math.max(0, Math.sin(stalkPhase + walkOff)) * wAcechar * liftBase * 0.4;

      // Hip attachment tracks spineRoot height & pitch smoothly
      const hipZBase = front ? p.frontHipZ : p.hindHipZ;
      const hipY =
        bodyY -
        p.chestHeight * 0.16 -
        Math.sin(spinePitch) * hipZBase +
        (front ? sitTotal * p.legLength * 0.12 : -sitTotal * p.legLength * 0.26);
      const hipZ = hipZBase * Math.cos(spinePitch);

      // Special single-leg animations: groom (RF), scratch (HR), dig (FL/FR)
      const groomLiftY = i === 1 ? wAcicalarse * (p.legLength * 0.68 + groomSwipe * p.legLength * 0.16) : 0;
      const groomFwdZ = i === 1 ? wAcicalarse * (p.bodyLength * 0.24 + groomSwipe * p.bodyLength * 0.06) : 0;

      const scratchOsc = (Math.sin(timeSec * 14) + 1) * 0.5;
      const scratchLiftY = i === 3 ? wRascarse * (p.legLength * 0.56 + scratchOsc * p.legLength * 0.18) : 0;
      const scratchFwdZ = i === 3 ? wRascarse * (p.bodyLength * 0.34 + scratchOsc * p.bodyLength * 0.08) : 0;

      const digPhase = timeSec * 12 + (isRight ? Math.PI : 0);
      const digLiftY = front ? wExcavar * Math.max(0, Math.sin(digPhase)) * p.legLength * 0.3 : 0;
      const digFwdZ = front ? wExcavar * Math.cos(digPhase) * p.legLength * 0.32 : 0;

      // Jump leg tuck while airborne
      const airTuckY =
        jumpY > 0.005 ? jumpY * 0.86 + (front ? 0.12 : 0.18) * jumpY : 0;
      const airSpreadZ =
        jumpY > 0.005 ? (front ? p.legLength * 0.28 : -p.legLength * 0.32) * Math.min(1, jumpY / (p.legLength * 0.4 + 0.01)) : 0;

      // Compute foot position with strict floor clamp >= p.footHalfH
      const rawPawY = p.footHalfH + stepLift + groomLiftY + scratchLiftY + digLiftY + airTuckY;
      const pawY = Math.max(p.footHalfH, rawPawY);

      const sitPawZ = front ? p.bodyLength * 0.06 * sitTotal : p.bodyLength * 0.26 * sitTotal;
      const liePawZ = front ? p.legLength * 0.42 * lieTotal : -p.legLength * 0.18 * lieTotal;
      const pawZ =
        hipZBase +
        stepZ +
        sitPawZ +
        liePawZ +
        groomFwdZ +
        scratchFwdZ +
        digFwdZ +
        airSpreadZ;

      // Anatomical knee (front bends slightly back at elbow, hind bends forward at stifle/backward at hock)
      const bendDir = front ? -1 : 1;
      const extraFold = (lieTotal + sitTotal * (front ? 0.15 : 0.95) + stalkCrouch + jumpCrouch) * p.legLength * 0.22;
      const kneeY = Math.max(
        p.footHalfH + p.lowerLegThick * 0.5,
        (hipY + pawY) * 0.5 + p.legLength * 0.04
      );
      const kneeZ = (hipZ + pawZ) * 0.5 + bendDir * (p.legLength * 0.14 + extraFold);

      orientSegmentYZ(upperLegs[i], hipY, hipZ, kneeY, kneeZ);
      orientSegmentYZ(lowerLegs[i], kneeY, kneeZ, pawY, pawZ);
      footGroups[i].position.set(0, pawY, pawZ);
      footGroups[i].rotation.x =
        (i === 1 ? wAcicalarse * -0.6 : 0) +
        (jumpY > 0.01 ? (front ? 0.35 : -0.35) : 0);

      lastFootBottoms[i] = pawY - p.footHalfH;
    }
  };

  // Run initial frame at t = 0 so bounding boxes and grounding are immediately valid
  update(0);

  const jointNames: readonly string[] = [
    'animal_spine',
    'animal_chest',
    'animal_rump',
    'animal_neck',
    'animal_head',
    'animal_jaw',
    'animal_ear_l',
    'animal_ear_r',
    'animal_leg_fl',
    'animal_leg_fr',
    'animal_leg_hl',
    'animal_leg_hr',
    ...tailPivots.map((t) => t.name),
  ];

  return {
    config,
    proportions: p,
    group: root,
    rigGroup,
    jointNames,
    setAnimation: (nextAnim: AnimalAnimationId, timeSec: number, instant = false) => {
      const resolved = resolveCompatibleAnimalAnimation(config.species, nextAnim);
      if (instant) {
        animCues = [{ animation: resolved, start: 0 }];
        currentAnim = resolved;
        update(timeSec);
        return;
      }
      if (resolved === currentAnim) return;
      animCues = [
        { animation: currentAnim, start: Math.max(0, timeSec - 1) },
        { animation: resolved, start: timeSec },
      ];
      currentAnim = resolved;
      update(timeSec);
    },
    setBehavior: (nextBehavior: AnimalBehaviorId) => {
      targetBehavior = nextBehavior;
      config.behavior = nextBehavior;
    },
    setOutline: (enabled: boolean) => {
      outlineEnabled = enabled;
      for (const s of outlineShells) s.visible = enabled;
      for (const s of accessoryOutlineShells) s.visible = enabled;
    },
    updateAppearance: (nextConfig: AnimalConfig) => {
      config = cloneAnimalConfig(nextConfig);
      const nextCoatMat = getCoatMat(config);
      const nextSecondaryMat = getSecondaryMat(config);
      const nextTertiaryMat = getTertiaryMat(config);
      const nextIrisMat = getIrisMat(config);

      for (const m of coatMeshes) m.material = nextCoatMat;
      for (const m of secondaryMeshes) m.material = nextSecondaryMat;
      for (const m of tertiaryMeshes) m.material = nextTertiaryMat;
      for (const m of irisMeshes) m.material = nextIrisMat;
    },
    updateAccessories: (nextConfig: AnimalConfig) => {
      config = cloneAnimalConfig(nextConfig);
      buildAccessories(config);
    },
    update,
    getMinFootBottomY: () => Math.min(...lastFootBottoms),
    dispose: () => {
      clearGroup(neckAccMount);
      clearGroup(chestAccMount);
      clearGroup(headAccMount);
      root.parent?.remove(root);
    },
  };
}

/**
 * Helper to convert an AnimalConfig into a full AnimaCharacterDescriptor
 * for registration in Personajes (Elenco) and Escenarios (Casa / Patio).
 */
export function buildAnimalDescriptor(config: AnimalConfig): AnimaCharacterDescriptor {
  const sp = findSpeciesDefinition(config.species);
  const breed = findBreedPreset(config.breedId);
  const proportions = computeAnimalProportions(config);
  const supported = getSupportedAnimationsForSpecies(config.species);
  return animalConfigToDescriptor(
    config,
    proportions.totalHeight,
    sp.name,
    breed?.name ?? null,
    supported
  );
}

/**
 * Adapter that wraps any AnimalConfig as a standard AnimaCharacterHandle
 * so saved custom animals work natively inside Personajes (Elenco), Casa/Patio,
 * and Video Studio with zero extra boilerplate.
 */
export function createAnimalCharacterHandleFromConfig(
  config: AnimalConfig,
  options?: AnimaCharacterOptions
): AnimaCharacterHandle {
  const descriptor = buildAnimalDescriptor(config);
  const supported = getSupportedAnimationsForSpecies(config.species);
  const rig = createAnimalRig(config, {
    outline: options?.outline ?? config.outlineDefault,
    castShadow: options?.castShadow ?? false,
  });

  if (options?.action) {
    const mapped = mapAnimaActionToAnimalAnimation(options.action, supported);
    rig.setAnimation(mapped, 0, true);
  }

  return {
    id: descriptor.id,
    descriptor,
    group: rig.group,
    setAction: (action: AnimaActionId, timeSec: number, instant = false) => {
      const mapped = mapAnimaActionToAnimalAnimation(action, supported);
      rig.setAnimation(mapped, timeSec, instant);
    },
    setOutline: (enabled: boolean) => {
      rig.setOutline(enabled);
    },
    update: (timeSec: number) => {
      rig.update(timeSec);
    },
    dispose: () => {
      rig.dispose();
    },
  };
}
