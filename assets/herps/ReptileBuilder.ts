import * as THREE from 'three';
import type {
  AnimaActionId,
  AnimaCharacterDescriptor,
} from '../characters/animaCharactersData';
import type {
  AnimaCharacterHandle,
  AnimaCharacterOptions,
} from '../characters/AnimaCharacterBuilder';
import {
  computeReptileDimensions,
  findReptileSpecies,
  REPTILE_ANIMATION_META,
  resolveCompatibleReptileAnimation,
} from './ReptileCatalog';
import {
  reptileConfigToDescriptor,
  type HerpBehaviorId,
  type HerpSurfaceId,
  type ReptileAnimationId,
  type ReptileConfig,
} from './ReptileConfig';
import { createReptileMaterials } from './ReptileMaterials';
import { evaluateReptilePose } from './ReptileAnimations';
import { createSerpentineRig, type SerpentineRigHandle } from './SerpentineRig';
import { evaluateSurfaceContact } from './AnimalSurfaceLocomotion';

export interface ReptileRigHandle {
  group: THREE.Group;
  config: ReptileConfig;
  isSerpentine: boolean;
  /** Deterministic evaluation at any timestamp (for interactive preview AND ANIMA cinematic rendering) */
  evaluateAtTime: (
    timeSec: number,
    options?: {
      animation?: ReptileAnimationId;
      behavior?: HerpBehaviorId;
      surface?: HerpSurfaceId;
      applySurfaceTransform?: boolean;
    }
  ) => void;
  setOutline: (enabled: boolean) => void;
  setJointMarkersVisible: (visible: boolean) => void;
  applyCameraDistanceLod: (distanceMeters: number) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

interface ArticulatedLimbRefs {
  hipPivot: THREE.Group;
  kneePivot: THREE.Group;
  footPivot: THREE.Group;
  side: -1 | 1;
  isFront: boolean;
  baseHipPos: THREE.Vector3;
  baseSplayZ: number;
}

function addOutlinedMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  outlineMat: THREE.MeshBasicMaterial,
  outlineList: THREE.Mesh[],
  options: {
    pos?: [number, number, number];
    rot?: [number, number, number];
    scale?: [number, number, number];
    castShadow?: boolean;
    outlineEnabled: boolean;
    outlineScale?: number;
  }
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  if (options.pos) mesh.position.set(...options.pos);
  if (options.rot) mesh.rotation.set(...options.rot);
  if (options.scale) mesh.scale.set(...options.scale);
  mesh.castShadow = Boolean(options.castShadow);
  mesh.receiveShadow = true;
  parent.add(mesh);

  const out = new THREE.Mesh(geo, outlineMat);
  out.position.copy(mesh.position);
  out.rotation.copy(mesh.rotation);
  out.scale.copy(mesh.scale).multiplyScalar(options.outlineScale ?? 1.07);
  out.visible = options.outlineEnabled;
  parent.add(out);
  outlineList.push(out);
  return mesh;
}

function createJointMarker(radius: number, mat: THREE.MeshBasicMaterial): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), mat);
  m.renderOrder = 20;
  return m;
}

export function createReptileRig(
  config: ReptileConfig,
  options?: { outline?: boolean; castShadow?: boolean; applySurfaceTransform?: boolean }
): ReptileRigHandle {
  const sp = findReptileSpecies(config.species);
  const materials = createReptileMaterials(config);
  const outlineInit = options?.outline ?? config.outlineDefault;
  const castShadow = options?.castShadow ?? false;
  const defaultApplySurface = options?.applySurfaceTransform ?? true;

  const root = new THREE.Group();
  root.name = `reptile-rig-${config.species}`;
  const surfaceAnchor = new THREE.Group();
  surfaceAnchor.name = 'reptile-surface-anchor';
  root.add(surfaceAnchor);

  const outlineList: THREE.Mesh[] = [];
  const lodDetailMeshes: THREE.Object3D[] = [];
  let outlineWanted = outlineInit;

  // ==================== PATH A: SERPENTINE BUILDER ====================
  if (sp.group === 'serpientes') {
    const serpRig: SerpentineRigHandle = createSerpentineRig(config, materials, {
      outline: outlineInit,
      castShadow,
    });
    surfaceAnchor.add(serpRig.group);

    return {
      group: root,
      config,
      isSerpentine: true,
      evaluateAtTime(timeSec, opts) {
        const anim = resolveCompatibleReptileAnimation(
          config.species,
          opts?.animation ?? config.defaultAnimation
        );
        const beh = opts?.behavior ?? config.behavior;
        const surf = opts?.surface ?? config.surface;
        const applySurf = opts?.applySurfaceTransform ?? defaultApplySurface;

        serpRig.evaluateAtTime(anim, timeSec, beh);

        if (applySurf) {
          const contact = evaluateSurfaceContact(surf, 0, 0);
          surfaceAnchor.position.copy(contact.contactPoint);
          surfaceAnchor.quaternion.copy(contact.orientation);
        } else {
          surfaceAnchor.position.set(0, 0, 0);
          surfaceAnchor.quaternion.identity();
        }
      },
      setOutline(enabled) {
        outlineWanted = enabled;
        serpRig.setOutline(enabled);
      },
      setJointMarkersVisible(visible) {
        serpRig.setJointMarkersVisible(visible);
      },
      applyCameraDistanceLod(distanceMeters) {
        serpRig.setOutline(outlineWanted && distanceMeters < 15);
      },
      getHeadWorldPosition(out) {
        return serpRig.getHeadWorldPosition(out);
      },
      dispose() {
        serpRig.dispose();
        materials.dispose();
        root.clear();
      },
    };
  }

  // ==================== PATH B: LIMBED REPTILES (LIZARDS / CROCODILE / TURTLES) ====================
  const size = config.anatomy.overallSize;
  const bodyLen = config.anatomy.bodyLength;
  const bodyWid = config.anatomy.bodyWidth;
  const build = config.anatomy.build;
  const headScale = config.anatomy.headSize;
  const tailLen = config.anatomy.tailLength;
  const tailThick = config.anatomy.tailThickness;
  const limbLen = config.anatomy.limbLength;

  // Normalize display scale so small reptiles (gecko/chameleon) read crisply in the creator viewport
  // while preserving unmistakable species silhouettes and real-world metric metadata.
  const displayUnit =
    sp.id === 'cocodrilo'
      ? 0.42
      : sp.id === 'dragon_komodo'
        ? 0.46
        : sp.id === 'iguana_verde'
          ? 0.64
          : sp.hasShell
            ? 0.78
            : sp.id === 'camaleon'
              ? 1.1
              : 1.35;
  const S = size * displayUnit;

  const actorRoot = new THREE.Group();
  actorRoot.name = 'reptile-actor-root';
  surfaceAnchor.add(actorRoot);

  const jointMarkersGroup = new THREE.Group();
  jointMarkersGroup.visible = false;
  const jointMat = new THREE.MeshBasicMaterial({ color: 0xff6b2c, depthTest: false });
  const attachJointMarker = (parent: THREE.Object3D, radius = 0.016 * S) => {
    const marker = createJointMarker(radius, jointMat);
    marker.visible = false;
    parent.add(marker);
    jointMarkersGroup.userData.markers = jointMarkersGroup.userData.markers || [];
    (jointMarkersGroup.userData.markers as THREE.Mesh[]).push(marker);
  };

  // Species geometry parameters
  const isTurtle = sp.hasShell;
  const isAquaticTurtle = sp.id === 'tortuga_acuatica';
  const isCroc = sp.id === 'cocodrilo';
  const isChameleon = sp.id === 'camaleon';
  const isGecko = sp.id === 'gecko';
  const isKomodo = sp.id === 'dragon_komodo';
  const isIguana = sp.id === 'iguana_verde';

  const torsoLength = (isCroc ? 0.86 : isTurtle ? 0.56 : isKomodo ? 0.74 : 0.46) * bodyLen * S;
  const torsoRadiusX = (isTurtle ? 0.24 : isCroc ? 0.16 : isKomodo ? 0.17 : isChameleon ? 0.09 : 0.1) * bodyWid * build * S;
  const torsoRadiusY = (isTurtle ? 0.18 * Math.max(0.5, config.anatomy.shellDome) : isCroc ? 0.1 : isChameleon ? 0.14 : 0.082) * build * S;

  // Standing clearance height above surface so feet sit flush on y=0 (never floating, never clipping)
  const legUpperLen = (isTurtle ? 0.11 : isCroc ? 0.13 : isChameleon ? 0.14 : 0.115) * limbLen * S;
  const legLowerLen = (isTurtle ? 0.11 : isCroc ? 0.12 : isChameleon ? 0.13 : 0.11) * limbLen * S;
  const standingBodyY = isTurtle
    ? legLowerLen * 0.86 + torsoRadiusY * 0.34
    : isCroc
      ? legLowerLen * 0.78 + torsoRadiusY * 0.82
      : isChameleon
        ? legLowerLen * 0.96 + torsoRadiusY * 0.92
        : legLowerLen * 0.72 + torsoRadiusY * 0.86;

  // 1. Torso / Rigid Shell Group
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, standingBodyY, 0);
  actorRoot.add(bodyGroup);
  attachJointMarker(bodyGroup, 0.022 * S);

  // Separate flex group for lizards/crocs (turtles keep carapace 100% rigid!)
  const chestGroup = new THREE.Group();
  bodyGroup.add(chestGroup);

  if (isTurtle) {
    // RIGID CARAPACE + PLASTRON (remains completely rigid during all animations)
    const shellGeo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
    addOutlinedMesh(bodyGroup, shellGeo, materials.shell, materials.outline, outlineList, {
      pos: [0, -torsoRadiusY * 0.12, 0],
      scale: [torsoRadiusX * 1.08, torsoRadiusY * 1.18, torsoLength * 0.56],
      castShadow,
      outlineEnabled: outlineInit,
      outlineScale: 1.045,
    });
    // Marginal shell rim lip
    const rimGeo = new THREE.CylinderGeometry(1.02, 1.08, 0.22, 14);
    addOutlinedMesh(bodyGroup, rimGeo, materials.accent, materials.outline, outlineList, {
      pos: [0, -torsoRadiusY * 0.14, 0],
      scale: [torsoRadiusX * 1.06, torsoRadiusY * 0.45, torsoLength * 0.55],
      castShadow,
      outlineEnabled: outlineInit,
      outlineScale: 1.04,
    });
    // Rigid flat Plastron (underside plate)
    const plastronGeo = new THREE.CylinderGeometry(0.92, 0.88, 0.14, 12);
    addOutlinedMesh(bodyGroup, plastronGeo, materials.belly, materials.outline, outlineList, {
      pos: [0, -torsoRadiusY * 0.24, 0],
      scale: [torsoRadiusX * 0.94, torsoRadiusY * 0.45, torsoLength * 0.48],
      castShadow,
      outlineEnabled: outlineInit,
      outlineScale: 1.04,
    });
  } else {
    // Sculpted elongated torso with belly plate
    const torsoGeo = new THREE.CapsuleGeometry(1, 1.35, 6, 10);
    torsoGeo.rotateX(Math.PI / 2);
    addOutlinedMesh(chestGroup, torsoGeo, materials.body, materials.outline, outlineList, {
      scale: [torsoRadiusX, torsoRadiusY, torsoLength * 0.28],
      castShadow,
      outlineEnabled: outlineInit,
      outlineScale: 1.055,
    });
    // Lighter ventral belly underside
    const bellyGeo = new THREE.CapsuleGeometry(0.84, 1.25, 5, 8);
    bellyGeo.rotateX(Math.PI / 2);
    const bellyMesh = new THREE.Mesh(bellyGeo, materials.belly);
    bellyMesh.position.set(0, -torsoRadiusY * 0.26, 0);
    bellyMesh.scale.set(torsoRadiusX * 0.88, torsoRadiusY * 0.7, torsoLength * 0.26);
    chestGroup.add(bellyMesh);

    // Species-specific dorsal crests / osteoderms (Iguana spines, Chameleon ridge, Crocodile armor)
    if (sp.hasDorsalCrest) {
      const spineCount = isCroc ? 8 : isIguana ? 9 : 7;
      const spineGeo = new THREE.ConeGeometry(
        (isCroc ? 0.022 : 0.015) * S,
        (isIguana ? 0.085 : isCroc ? 0.042 : 0.048) * Math.max(0.4, config.anatomy.crestHeight) * S,
        4
      );
      for (let i = 0; i < spineCount; i++) {
        const u = i / (spineCount - 1);
        const z = torsoLength * (0.36 - u * 0.72);
        const arch = Math.sin(u * Math.PI);
        if (isCroc) {
          // Twin parallel crocodilian osteoderm scute rows
          for (const side of [-1, 1] as const) {
            const scute = new THREE.Mesh(spineGeo, materials.accent);
            scute.position.set(side * torsoRadiusX * 0.34, torsoRadiusY * 0.92, z);
            scute.scale.set(1.1, 0.75 + arch * 0.45, 1.45);
            chestGroup.add(scute);
            lodDetailMeshes.push(scute);
          }
        } else {
          const spike = new THREE.Mesh(spineGeo, materials.accent);
          spike.position.set(0, torsoRadiusY * 0.96 + arch * 0.014 * S, z);
          spike.rotation.x = -0.22;
          spike.scale.set(0.7, 0.55 + arch * 0.65, 1.0);
          chestGroup.add(spike);
          lodDetailMeshes.push(spike);
        }
      }
    }
  }

  // 2. Articulated Neck + Head + Hinged Jaw + Tongue + Eyes
  const neckAnchorZ = isTurtle ? torsoLength * 0.44 : torsoLength * 0.46;
  const neckAnchorY = isTurtle ? -torsoRadiusY * 0.06 : isChameleon ? torsoRadiusY * 0.2 : torsoRadiusY * 0.14;
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, neckAnchorY, neckAnchorZ);
  (isTurtle ? bodyGroup : chestGroup).add(neckPivot);
  attachJointMarker(neckPivot, 0.017 * S);

  const neckLen = (isTurtle ? 0.15 : isKomodo ? 0.16 : isCroc ? 0.14 : isChameleon ? 0.08 : 0.11) * S;
  const neckRad = (isKomodo ? 0.085 : isCroc ? 0.095 : isTurtle ? 0.056 : 0.052) * build * S;
  const neckGeo = new THREE.CylinderGeometry(neckRad * 0.88, neckRad, neckLen, 8);
  neckGeo.rotateX(Math.PI / 2);
  addOutlinedMesh(neckPivot, neckGeo, materials.body, materials.outline, outlineList, {
    pos: [0, 0, neckLen * 0.36],
    castShadow,
    outlineEnabled: outlineInit,
  });

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.012 * S, neckLen * 0.88);
  neckPivot.add(headPivot);
  attachJointMarker(headPivot, 0.017 * S);

  const hs = headScale * S;
  const jawPivot = new THREE.Group();
  headPivot.add(jawPivot);

  const leftEyeTurret = new THREE.Group();
  const rightEyeTurret = new THREE.Group();
  const tonguePivot = new THREE.Group();
  headPivot.add(leftEyeTurret, rightEyeTurret, tonguePivot);

  const teethMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.28 });

  if (isCroc) {
    // Unmistakable long flat crocodilian snout + raised eye ridges + interlocking teeth!
    const skullGeo = new THREE.BoxGeometry(0.16 * hs, 0.078 * hs, 0.18 * hs);
    addOutlinedMesh(headPivot, skullGeo, materials.body, materials.outline, outlineList, {
      pos: [0, 0.025 * hs, 0.06 * hs],
      castShadow,
      outlineEnabled: outlineInit,
    });
    const snoutGeo = new THREE.BoxGeometry(0.115 * hs, 0.054 * hs, 0.28 * hs);
    addOutlinedMesh(headPivot, snoutGeo, materials.body, materials.outline, outlineList, {
      pos: [0, 0.015 * hs, 0.26 * hs],
      castShadow,
      outlineEnabled: outlineInit,
    });
    // Raised snout tip nostrils
    const nostrilBump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058 * hs, 0.062 * hs, 0.048 * hs, 8),
      materials.body
    );
    nostrilBump.position.set(0, 0.022 * hs, 0.385 * hs);
    headPivot.add(nostrilBump);

    // Hinged lower jaw
    jawPivot.position.set(0, -0.014 * hs, 0.01 * hs);
    const lowerJawGeo = new THREE.BoxGeometry(0.11 * hs, 0.042 * hs, 0.38 * hs);
    addOutlinedMesh(jawPivot, lowerJawGeo, materials.belly, materials.outline, outlineList, {
      pos: [0, -0.012 * hs, 0.19 * hs],
      castShadow,
      outlineEnabled: outlineInit,
    });
    // Low-poly interlocking upper & lower teeth
    const toothGeo = new THREE.ConeGeometry(0.0085 * hs, 0.028 * hs, 4);
    for (let i = 0; i < 6; i++) {
      const z = 0.12 * hs + i * 0.046 * hs;
      for (const side of [-1, 1] as const) {
        const upTooth = new THREE.Mesh(toothGeo, teethMat);
        upTooth.position.set(side * 0.052 * hs, -0.016 * hs, z);
        upTooth.rotation.x = Math.PI;
        headPivot.add(upTooth);

        const lowTooth = new THREE.Mesh(toothGeo, teethMat);
        lowTooth.position.set(side * 0.046 * hs, 0.014 * hs, z - 0.02 * hs);
        jawPivot.add(lowTooth);
      }
    }
    // Raised dorsal crocodile eyes
    const eyeGeo = new THREE.SphereGeometry(0.024 * hs, 10, 8);
    leftEyeTurret.position.set(-0.062 * hs, 0.062 * hs, 0.08 * hs);
    rightEyeTurret.position.set(0.062 * hs, 0.062 * hs, 0.08 * hs);
    const le = new THREE.Mesh(eyeGeo, materials.eye);
    le.rotation.y = -Math.PI * 0.42;
    const re = new THREE.Mesh(eyeGeo, materials.eye);
    re.rotation.y = Math.PI * 0.42;
    leftEyeTurret.add(le);
    rightEyeTurret.add(re);

    // Pink interior tongue on lower jaw
    tonguePivot.position.set(0, 0.006 * hs, 0.18 * hs);
    const crocTongue = new THREE.Mesh(
      new THREE.BoxGeometry(0.072 * hs, 0.016 * hs, 0.22 * hs),
      materials.tongue
    );
    jawPivot.add(crocTongue);
    crocTongue.position.set(0, 0.01 * hs, 0.19 * hs);
  } else if (isChameleon) {
    // Iconic Chameleon head: tall pyramidal cranial casque, independent turret eyes, ballistic tongue!
    const skullGeo = new THREE.DodecahedronGeometry(0.078 * hs, 0);
    addOutlinedMesh(headPivot, skullGeo, materials.body, materials.outline, outlineList, {
      pos: [0, 0.018 * hs, 0.055 * hs],
      scale: [0.85, 0.95, 1.32],
      castShadow,
      outlineEnabled: outlineInit,
    });
    // Tall cranial casque (helmet crest)
    const casqueGeo = new THREE.ConeGeometry(0.052 * hs, 0.125 * hs, 5);
    addOutlinedMesh(headPivot, casqueGeo, materials.accent, materials.outline, outlineList, {
      pos: [0, 0.095 * hs, 0.015 * hs],
      rot: [-0.42, 0, 0],
      scale: [0.72, 1.0, 1.15],
      castShadow,
      outlineEnabled: outlineInit,
    });
    // Hinged lower jaw
    jawPivot.position.set(0, -0.02 * hs, 0.02 * hs);
    addOutlinedMesh(
      jawPivot,
      new THREE.BoxGeometry(0.062 * hs, 0.026 * hs, 0.11 * hs),
      materials.belly,
      materials.outline,
      outlineList,
      {
        pos: [0, -0.008 * hs, 0.06 * hs],
        castShadow,
        outlineEnabled: outlineInit,
      }
    );
    // Independent cone turret eyes (distinctive chameleon anatomy!)
    const turretGeo = new THREE.ConeGeometry(0.032 * hs, 0.038 * hs, 8);
    const eyeBallGeo = new THREE.SphereGeometry(0.017 * hs, 10, 8);
    leftEyeTurret.position.set(-0.056 * hs, 0.028 * hs, 0.068 * hs);
    rightEyeTurret.position.set(0.056 * hs, 0.028 * hs, 0.068 * hs);
    const lCone = new THREE.Mesh(turretGeo, materials.body);
    lCone.rotation.z = Math.PI / 2;
    const lBall = new THREE.Mesh(eyeBallGeo, materials.eye);
    lBall.position.set(-0.016 * hs, 0, 0.004 * hs);
    lBall.rotation.y = -Math.PI * 0.45;
    leftEyeTurret.add(lCone, lBall);

    const rCone = new THREE.Mesh(turretGeo, materials.body);
    rCone.rotation.z = -Math.PI / 2;
    const rBall = new THREE.Mesh(eyeBallGeo, materials.eye);
    rBall.position.set(0.016 * hs, 0, 0.004 * hs);
    rBall.rotation.y = Math.PI * 0.45;
    rightEyeTurret.add(rCone, rBall);

    // Ballistic sticky chameleon tongue (scales smoothly up to 0.46m forward!)
    tonguePivot.position.set(0, -0.01 * hs, 0.1 * hs);
    const tStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0075 * hs, 0.009 * hs, 0.44 * hs, 6),
      materials.tongue
    );
    tStem.rotation.x = Math.PI / 2;
    tStem.position.z = 0.22 * hs;
    const tClub = new THREE.Mesh(new THREE.SphereGeometry(0.021 * hs, 8, 6), materials.tongue);
    tClub.position.z = 0.44 * hs;
    tClub.scale.set(1.0, 0.85, 1.3);
    tonguePivot.add(tStem, tClub);
    tonguePivot.visible = false;
  } else {
    // Iguana, Gecko, Lagartija, Komodo, and Turtles
    const snoutFactor = isKomodo ? 1.55 : isGecko ? 1.05 : isTurtle ? 0.88 : 1.25;
    const skullGeo = new THREE.DodecahedronGeometry(0.068 * hs, 0);
    addOutlinedMesh(headPivot, skullGeo, materials.body, materials.outline, outlineList, {
      pos: [0, 0.012 * hs, 0.05 * hs],
      scale: [isGecko ? 1.12 : 0.94, isTurtle ? 0.88 : 0.74, snoutFactor],
      castShadow,
      outlineEnabled: outlineInit,
    });
    // Iguana signature throat dewlap
    if (isIguana) {
      const dewlapGeo = new THREE.ConeGeometry(0.036 * hs, 0.095 * hs, 5);
      addOutlinedMesh(headPivot, dewlapGeo, materials.accent, materials.outline, outlineList, {
        pos: [0, -0.048 * hs, 0.03 * hs],
        rot: [Math.PI, 0, 0],
        scale: [0.35, 1, 1.35],
        castShadow,
        outlineEnabled: outlineInit,
      });
    }
    // Lower jaw
    jawPivot.position.set(0, -0.015 * hs, 0.015 * hs);
    addOutlinedMesh(
      jawPivot,
      new THREE.BoxGeometry(0.072 * hs, 0.024 * hs, 0.1 * snoutFactor * hs),
      materials.belly,
      materials.outline,
      outlineList,
      {
        pos: [0, -0.008 * hs, 0.05 * snoutFactor * hs],
        castShadow,
        outlineEnabled: outlineInit,
      }
    );
    // Eyes (extra large & bright on Gecko)
    const eyeRad = (isGecko ? 0.026 : 0.018) * hs;
    const eyeGeo = new THREE.SphereGeometry(eyeRad, 10, 8);
    leftEyeTurret.position.set(-0.056 * hs, 0.026 * hs, 0.065 * hs);
    rightEyeTurret.position.set(0.056 * hs, 0.026 * hs, 0.065 * hs);
    const le = new THREE.Mesh(eyeGeo, materials.eye);
    le.rotation.y = -Math.PI * 0.42;
    const re = new THREE.Mesh(eyeGeo, materials.eye);
    re.rotation.y = Math.PI * 0.42;
    leftEyeTurret.add(le);
    rightEyeTurret.add(re);

    // Exploratory tongue
    tonguePivot.position.set(0, -0.008 * hs, 0.095 * snoutFactor * hs);
    const tMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005 * hs, 0.006 * hs, 0.08 * hs, 5),
      materials.tongue
    );
    tMesh.rotation.x = Math.PI / 2;
    tMesh.position.z = 0.04 * hs;
    tonguePivot.add(tMesh);
    tonguePivot.visible = false;
  }

  // 3. Articulated 4-Segment Tail (with Chameleon prehensile spiral curl!)
  const tailSegments: THREE.Group[] = [];
  const totalTailLen = (isTurtle ? 0.14 : isCroc ? 0.92 : isIguana ? 0.86 : 0.56) * tailLen * S;
  const segLenTail = totalTailLen / 4;
  let parentTail: THREE.Object3D = isTurtle ? bodyGroup : chestGroup;

  for (let i = 0; i < 4; i++) {
    const segPivot = new THREE.Group();
    if (i === 0) {
      segPivot.position.set(0, isTurtle ? -torsoRadiusY * 0.14 : 0, -torsoLength * 0.46);
    } else {
      segPivot.position.set(0, 0, -segLenTail * 0.92);
    }
    parentTail.add(segPivot);
    attachJointMarker(segPivot, 0.013 * S);

    const rStart = (torsoRadiusX * 0.58 * (1 - i * 0.21)) * tailThick;
    const rEnd = Math.max(0.006 * S, torsoRadiusX * 0.58 * (1 - (i + 1) * 0.22) * tailThick);
    const tGeo = new THREE.CylinderGeometry(rEnd, rStart, segLenTail, 7);
    tGeo.rotateX(-Math.PI / 2);
    addOutlinedMesh(segPivot, tGeo, materials.body, materials.outline, outlineList, {
      pos: [0, 0, -segLenTail * 0.48],
      scale: isCroc ? [0.76, 1.24, 1.02] : [1.0, 0.92, 1.02],
      castShadow,
      outlineEnabled: outlineInit,
    });
    if (isCroc && i < 3) {
      // Caudal vertical keel ridge on crocodile tail
      const fin = new THREE.Mesh(
        new THREE.ConeGeometry(0.016 * S, 0.045 * S, 4),
        materials.accent
      );
      fin.position.set(0, rStart * 1.15, -segLenTail * 0.5);
      fin.scale.set(0.5, 1, 2.2);
      segPivot.add(fin);
      lodDetailMeshes.push(fin);
    }
    tailSegments.push(segPivot);
    parentTail = segPivot;
  }

  // 4. Four Articulated Limbs (anchored cleanly to torso or inside turtle shell sockets!)
  const buildLimb = (side: -1 | 1, isFront: boolean): ArticulatedLimbRefs => {
    const hipX = side * torsoRadiusX * (isTurtle ? 0.72 : 0.82);
    const hipY = isTurtle ? -torsoRadiusY * 0.18 : -torsoRadiusY * 0.18;
    const hipZ = (isFront ? 1 : -1) * torsoLength * (isTurtle ? 0.3 : 0.33);
    const hipPivot = new THREE.Group();
    hipPivot.position.set(hipX, hipY, hipZ);
    (isTurtle ? bodyGroup : chestGroup).add(hipPivot);
    attachJointMarker(hipPivot, 0.014 * S);

    const limbRad = (isTurtle ? 0.042 : isCroc ? 0.046 : isKomodo ? 0.048 : 0.025) * build * S;
    const baseSplayZ = isChameleon ? side * 0.22 : isTurtle ? side * 0.42 : side * 0.85;

    if (isAquaticTurtle) {
      // Sculpted aquatic sea-turtle flippers (front longer wing-like, rear rudder-like)
      const flipLen = (isFront ? 0.24 : 0.15) * limbLen * S;
      const flipGeo = new THREE.CapsuleGeometry(limbRad * 0.78, flipLen, 5, 8);
      flipGeo.rotateZ(Math.PI / 2);
      addOutlinedMesh(hipPivot, flipGeo, materials.body, materials.outline, outlineList, {
        pos: [side * flipLen * 0.54, -0.02 * S, isFront ? 0.04 * S : -0.04 * S],
        rot: [0, isFront ? -side * 0.32 : side * 0.45, -side * 0.18],
        scale: [1.0, 0.34, 1.35],
        castShadow,
        outlineEnabled: outlineInit,
      });
      const kneePivot = new THREE.Group();
      const footPivot = new THREE.Group();
      hipPivot.add(kneePivot);
      kneePivot.add(footPivot);
      return { hipPivot, kneePivot, footPivot, side, isFront, baseHipPos: hipPivot.position.clone(), baseSplayZ };
    }

    // Upper limb segment
    const upperGeo = new THREE.CylinderGeometry(limbRad * 0.84, limbRad, legUpperLen, 7);
    addOutlinedMesh(hipPivot, upperGeo, materials.body, materials.outline, outlineList, {
      pos: [side * legUpperLen * 0.42, -legUpperLen * 0.32, 0],
      rot: [0, 0, baseSplayZ],
      castShadow,
      outlineEnabled: outlineInit,
    });

    // Knee / Elbow pivot
    const kneePivot = new THREE.Group();
    kneePivot.position.set(
      side * legUpperLen * (isChameleon ? 0.25 : 0.72),
      -legUpperLen * (isChameleon ? 0.84 : 0.55),
      0
    );
    hipPivot.add(kneePivot);
    attachJointMarker(kneePivot, 0.011 * S);

    const lowerGeo = new THREE.CylinderGeometry(limbRad * 0.72, limbRad * 0.84, legLowerLen, 7);
    addOutlinedMesh(kneePivot, lowerGeo, materials.body, materials.outline, outlineList, {
      pos: [0, -legLowerLen * 0.5, 0],
      castShadow,
      outlineEnabled: outlineInit,
    });

    // Foot / Paw / Adhesive Gecko Pads / Chameleon Mittens
    const footPivot = new THREE.Group();
    footPivot.position.set(0, -legLowerLen, 0);
    kneePivot.add(footPivot);

    if (isGecko) {
      // Wide fanned adhesive gecko toe pads (5 splayed lamellae pads!)
      const padGeo = new THREE.CylinderGeometry(0.014 * S, 0.01 * S, 0.008 * S, 6);
      for (let t = -2; t <= 2; t++) {
        const ang = t * 0.42;
        const pad = new THREE.Mesh(padGeo, materials.belly);
        pad.position.set(Math.sin(ang) * 0.044 * S, 0.005 * S, Math.cos(ang) * 0.044 * S);
        pad.scale.set(1.0, 1.0, 1.45);
        footPivot.add(pad);
      }
    } else if (isChameleon) {
      // Zygodactyl grasping clamp mittens tailored to wrap around branches
      const clampGeo = new THREE.BoxGeometry(0.022 * S, 0.026 * S, 0.046 * S);
      const innerClamp = new THREE.Mesh(clampGeo, materials.accent);
      innerClamp.position.set(-side * 0.014 * S, -0.006 * S, 0.01 * S);
      innerClamp.rotation.z = side * 0.35;
      const outerClamp = new THREE.Mesh(clampGeo, materials.accent);
      outerClamp.position.set(side * 0.014 * S, -0.006 * S, 0.01 * S);
      outerClamp.rotation.z = -side * 0.35;
      footPivot.add(innerClamp, outerClamp);
    } else {
      // Sculpted foot + 4 toes + claws
      const footGeo = new THREE.CylinderGeometry(limbRad * 1.1, limbRad * 1.25, 0.024 * S, 7);
      addOutlinedMesh(footPivot, footGeo, materials.body, materials.outline, outlineList, {
        pos: [0, 0.012 * S, 0.015 * S],
        scale: [1.0, 1.0, 1.25],
        castShadow,
        outlineEnabled: outlineInit,
      });
      const clawGeo = new THREE.ConeGeometry(0.0075 * S, 0.028 * S, 4);
      clawGeo.rotateX(Math.PI / 2);
      for (let t = -1.5; t <= 1.5; t += 1) {
        const claw = new THREE.Mesh(clawGeo, materials.claw);
        claw.position.set(t * 0.014 * S, 0.008 * S, 0.042 * S);
        footPivot.add(claw);
        lodDetailMeshes.push(claw);
      }
    }

    return {
      hipPivot,
      kneePivot,
      footPivot,
      side,
      isFront,
      baseHipPos: hipPivot.position.clone(),
      baseSplayZ,
    };
  };

  const limbs = {
    fl: buildLimb(-1, true),
    fr: buildLimb(1, true),
    bl: buildLimb(-1, false),
    br: buildLimb(1, false),
  };

  // Compute natural base resting offset once so feet rest cleanly at y = 0
  actorRoot.updateMatrixWorld(true);
  const restBox = new THREE.Box3().setFromObject(actorRoot);
  const footGroundCorrection = Number.isFinite(restBox.min.y) ? -restBox.min.y : 0;

  const applyLimbPose = (ref: ArticulatedLimbRefs, pose: { swing: number; lift: number; kneeBend: number; footPitch: number }) => {
    if (isAquaticTurtle) {
      ref.hipPivot.rotation.set(pose.lift * 0.65, -ref.side * pose.swing * 0.85, -ref.side * pose.lift * 0.55);
      return;
    }
    ref.hipPivot.rotation.set(pose.swing, -ref.side * pose.swing * 0.35, -ref.side * pose.lift * 0.65);
    ref.kneePivot.rotation.set(-pose.kneeBend * 0.55, 0, ref.side * pose.lift * 0.35);
    ref.footPivot.rotation.set(pose.footPitch, 0, 0);
  };

  const evaluateAtTime = (
    timeSec: number,
    opts?: {
      animation?: ReptileAnimationId;
      behavior?: HerpBehaviorId;
      surface?: HerpSurfaceId;
      applySurfaceTransform?: boolean;
    }
  ) => {
    const anim = resolveCompatibleReptileAnimation(
      config.species,
      opts?.animation ?? config.defaultAnimation
    );
    const beh = opts?.behavior ?? config.behavior;
    const surf = opts?.surface ?? config.surface;
    const applySurf = opts?.applySurfaceTransform ?? defaultApplySurface;

    const pose = evaluateReptilePose(config, anim, timeSec, beh);

    if (applySurf) {
      const contact = evaluateSurfaceContact(surf, pose.alongOffset, pose.lateralOffset);
      surfaceAnchor.position.copy(contact.contactPoint);
      surfaceAnchor.quaternion.copy(contact.orientation);
    } else {
      surfaceAnchor.position.set(0, 0, 0);
      surfaceAnchor.quaternion.identity();
    }

    // Apply body height (clamped >= 0 so animal never penetrates solid surface!)
    const clampedLift = Math.max(isTurtle ? -0.025 * S : -0.04 * S, pose.bodyLift * S);
    bodyGroup.position.set(0, Math.max(torsoRadiusY * 0.72, standingBodyY + footGroundCorrection + clampedLift), 0);
    bodyGroup.rotation.set(pose.bodyPitch, pose.bodyYaw, pose.bodyRoll);

    // Rigid shell stays strictly un-flexed for turtles; lizards/crocs flex laterally
    chestGroup.rotation.y = isTurtle ? 0 : pose.spineFlexY;
    chestGroup.scale.set(
      isTurtle ? 1 : pose.breathScale,
      isTurtle ? 1 : 1 + (pose.breathScale - 1) * 0.6,
      1
    );

    // Turtle head retraction slides neck smoothly along Z into shell socket (always connected!)
    if (isTurtle) {
      const retractDelta = (1 - pose.neckExtension) * neckLen * 1.15;
      neckPivot.position.set(0, neckAnchorY, neckAnchorZ - retractDelta);
      neckPivot.scale.set(1, 1, Math.max(0.28, pose.neckExtension));
    } else {
      neckPivot.position.set(0, neckAnchorY, neckAnchorZ);
      neckPivot.rotation.y = -pose.spineFlexY * 0.55;
    }

    headPivot.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll);
    jawPivot.rotation.x = pose.jawOpenRad;

    // Independent eye turret tracking (Chameleon)
    if (isChameleon) {
      leftEyeTurret.rotation.set(pose.leftEyePitch, pose.leftEyeYaw, 0);
      rightEyeTurret.rotation.set(pose.rightEyePitch, pose.rightEyeYaw, 0);
      materials.applyDynamicColorShift(pose.dynamicColorShift, config.skin.colorShiftTarget);
    }

    // Ballistic / exploratory tongue
    const showTongue = pose.tongueExtension > 0.025;
    tonguePivot.visible = showTongue;
    if (showTongue) {
      tonguePivot.scale.set(1, 1, Math.max(0.05, pose.tongueExtension));
    }

    // 4-Segment articulated tail (with chameleon spiral curl!)
    for (let i = 0; i < tailSegments.length; i++) {
      const curlPitch = isChameleon ? -pose.tailCurl * (0.42 + i * 0.28) : pose.tailPitch[i];
      tailSegments[i].rotation.set(curlPitch, pose.tailYaw[i], 0);
    }

    // 4 Articulated limbs
    applyLimbPose(limbs.fl, pose.limbs.fl);
    applyLimbPose(limbs.fr, pose.limbs.fr);
    applyLimbPose(limbs.bl, pose.limbs.bl);
    applyLimbPose(limbs.br, pose.limbs.br);
  };

  // Evaluate frame 0 immediately
  evaluateAtTime(0);

  return {
    group: root,
    config,
    isSerpentine: false,
    evaluateAtTime,
    setOutline(enabled) {
      outlineWanted = enabled;
      for (const m of outlineList) m.visible = enabled;
    },
    setJointMarkersVisible(visible) {
      jointMarkersGroup.visible = visible;
      const markers = (jointMarkersGroup.userData.markers ?? []) as THREE.Mesh[];
      for (const m of markers) m.visible = visible;
    },
    applyCameraDistanceLod(distanceMeters) {
      const showFine = distanceMeters < 14;
      for (const d of lodDetailMeshes) d.visible = showFine;
      for (const m of outlineList) m.visible = outlineWanted && distanceMeters < 16;
    },
    getHeadWorldPosition(out) {
      return headPivot.getWorldPosition(out);
    },
    dispose() {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
      teethMat.dispose();
      jointMat.dispose();
      materials.dispose();
      root.clear();
    },
  };
}

function mapAnimaActionToReptileAnimation(
  action: AnimaActionId,
  config: ReptileConfig
): ReptileAnimationId {
  const sp = findReptileSpecies(config.species);
  // 1. Honor specialized species animations directly (Requirement 13)
  if ((sp.compatibleAnimations as readonly string[]).includes(action)) {
    return action as ReptileAnimationId;
  }
  // 2. Legacy generic AnimaActionId fallback for older scenes
  if (sp.group === 'serpientes') {
    if (action === 'walk' || action === 'run') return 'ondulacion_lateral';
    if (action === 'lie') return 'enrollamiento';
    if (action === 'look') return 'elevacion_cabeza';
    if (action === 'tail') return sp.hasRattle ? 'vibracion_cascabel' : 'postura_defensiva';
    return resolveCompatibleReptileAnimation(config.species, config.defaultAnimation);
  }
  if (action === 'walk') return resolveCompatibleReptileAnimation(config.species, 'caminar');
  if (action === 'run') return resolveCompatibleReptileAnimation(config.species, 'correr');
  if (action === 'lie') return resolveCompatibleReptileAnimation(config.species, 'dormir');
  if (action === 'look') return resolveCompatibleReptileAnimation(config.species, 'mover_cabeza');
  if (action === 'tail') return resolveCompatibleReptileAnimation(config.species, 'mover_cola');
  return resolveCompatibleReptileAnimation(config.species, 'reposo');
}

export function buildReptileDescriptor(config: ReptileConfig): AnimaCharacterDescriptor {
  const sp = findReptileSpecies(config.species);
  const dims = computeReptileDimensions(config);
  const labels: Record<string, string> = {};
  for (const id of sp.compatibleAnimations) {
    labels[id] = REPTILE_ANIMATION_META[id]?.label ?? id;
  }
  return reptileConfigToDescriptor(
    config,
    sp.name,
    dims.heightMeters,
    sp.compatibleAnimations,
    labels
  );
}

/**
 * Adapts any saved ReptileConfig into a universal AnimaCharacterHandle so custom reptiles
 * work seamlessly inside Elenco, Casa, El Último Tren, and Estudio de Video!
 */
export function createReptileCharacterHandleFromConfig(
  config: ReptileConfig,
  options?: AnimaCharacterOptions
): AnimaCharacterHandle {
  const descriptor = buildReptileDescriptor(config);
  const rig = createReptileRig(config, {
    outline: options?.outline ?? config.outlineDefault,
    castShadow: options?.castShadow ?? false,
    applySurfaceTransform: false,
  });

  let activeAnim: ReptileAnimationId = mapAnimaActionToReptileAnimation(
    options?.action ?? 'idle',
    config
  );
  rig.evaluateAtTime(0, { animation: activeAnim, applySurfaceTransform: false });

  return {
    id: descriptor.id,
    descriptor,
    group: rig.group,
    setAction(action: AnimaActionId, timeSec: number) {
      activeAnim = mapAnimaActionToReptileAnimation(action, config);
      rig.evaluateAtTime(timeSec, { animation: activeAnim, applySurfaceTransform: false });
    },
    setOutline(enabled: boolean) {
      rig.setOutline(enabled);
    },
    getHeadWorldPosition(out: THREE.Vector3) {
      return rig.getHeadWorldPosition(out);
    },
    update(timeSec: number) {
      rig.evaluateAtTime(timeSec, { animation: activeAnim, applySurfaceTransform: false });
    },
    dispose() {
      rig.dispose();
    },
  };
}
