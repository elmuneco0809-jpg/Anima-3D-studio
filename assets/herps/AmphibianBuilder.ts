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
  AMPHIBIAN_ANIMATION_META,
  computeAmphibianDimensions,
  findAmphibianSpecies,
  resolveCompatibleAmphibianAnimation,
} from './AmphibianCatalog';
import {
  amphibianConfigToDescriptor,
  type AmphibianAnimationId,
  type AmphibianConfig,
} from './AmphibianConfig';
import type { HerpBehaviorId, HerpSurfaceId } from './ReptileConfig';
import { createAmphibianMaterials } from './AmphibianMaterials';
import { evaluateAmphibianPose } from './AmphibianAnimations';
import { evaluateSurfaceContact } from './AnimalSurfaceLocomotion';

export interface AmphibianRigHandle {
  group: THREE.Group;
  config: AmphibianConfig;
  evaluateAtTime: (
    timeSec: number,
    options?: {
      animation?: AmphibianAnimationId;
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

function addOutlined(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  outlineMat: THREE.MeshBasicMaterial,
  outlineList: THREE.Mesh[],
  opts: {
    pos?: [number, number, number];
    rot?: [number, number, number];
    scale?: [number, number, number];
    castShadow?: boolean;
    outlineEnabled: boolean;
    outlineScale?: number;
  }
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  if (opts.pos) mesh.position.set(...opts.pos);
  if (opts.rot) mesh.rotation.set(...opts.rot);
  if (opts.scale) mesh.scale.set(...opts.scale);
  mesh.castShadow = Boolean(opts.castShadow);
  mesh.receiveShadow = true;
  parent.add(mesh);

  const out = new THREE.Mesh(geo, outlineMat);
  out.position.copy(mesh.position);
  out.rotation.copy(mesh.rotation);
  out.scale.copy(mesh.scale).multiplyScalar(opts.outlineScale ?? 1.07);
  out.visible = opts.outlineEnabled;
  parent.add(out);
  outlineList.push(out);
  return mesh;
}

export function createAmphibianRig(
  config: AmphibianConfig,
  options?: { outline?: boolean; castShadow?: boolean; applySurfaceTransform?: boolean }
): AmphibianRigHandle {
  const sp = findAmphibianSpecies(config.species);
  const materials = createAmphibianMaterials(config);
  const outlineInit = options?.outline ?? config.outlineDefault;
  const castShadow = options?.castShadow ?? false;
  const defaultApplySurface = options?.applySurfaceTransform ?? true;

  const root = new THREE.Group();
  root.name = `amphibian-rig-${config.species}`;
  const surfaceAnchor = new THREE.Group();
  root.add(surfaceAnchor);

  const actorRoot = new THREE.Group();
  surfaceAnchor.add(actorRoot);

  const outlineList: THREE.Mesh[] = [];
  const lodDetailMeshes: THREE.Object3D[] = [];
  const jointMarkers: THREE.Mesh[] = [];
  const jointMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, depthTest: false });
  let outlineWanted = outlineInit;

  const size = config.anatomy.overallSize;
  const bodyLen = config.anatomy.bodyLength;
  const bodyWid = config.anatomy.bodyWidth;
  const build = config.anatomy.build;
  const headScale = config.anatomy.headSize;
  const tailLen = config.anatomy.tailLength;
  const tailThick = config.anatomy.tailThickness;
  const limbLen = config.anatomy.limbLength;
  const gillScale = config.anatomy.gillSize;

  // Normalized comfortable display scale in studio viewport
  const S = size * (sp.hasTail ? 1.15 : 1.45);
  const isAnuran = !sp.hasTail; // Frog or Toad
  const isToad = sp.id === 'sapo';
  const isAxolotl = sp.id === 'ajolote';

  const attachJoint = (parent: THREE.Object3D, r = 0.014 * S) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), jointMat);
    m.renderOrder = 20;
    m.visible = false;
    parent.add(m);
    jointMarkers.push(m);
  };

  const bodyGroup = new THREE.Group();
  actorRoot.add(bodyGroup);
  attachJoint(bodyGroup, 0.018 * S);

  const chestGroup = new THREE.Group();
  bodyGroup.add(chestGroup);

  const headPivot = new THREE.Group();
  const jawPivot = new THREE.Group();
  const tonguePivot = new THREE.Group();
  let vocalSacMesh: THREE.Mesh | null = null;
  const tailSegments: THREE.Group[] = [];
  const leftGillStalks: THREE.Group[] = [];
  const rightGillStalks: THREE.Group[] = [];

  interface LimbRig {
    hip: THREE.Group;
    knee: THREE.Group;
    ankle: THREE.Group;
    side: -1 | 1;
    isFront: boolean;
  }
  const limbRigs: Partial<Record<'fl' | 'fr' | 'bl' | 'br', LimbRig>> = {};

  if (isAnuran) {
    // ==================== FROG & TOAD ANATOMY ====================
    const torsoRx = (isToad ? 0.145 : 0.108) * bodyWid * build * S;
    const torsoRy = (isToad ? 0.118 : 0.088) * build * S;
    const torsoRz = (isToad ? 0.165 : 0.15) * bodyLen * S;

    const torsoGeo = new THREE.DodecahedronGeometry(1, 1);
    addOutlined(chestGroup, torsoGeo, materials.body, materials.outline, outlineList, {
      rot: [-0.24, 0, 0],
      scale: [torsoRx, torsoRy, torsoRz],
      castShadow,
      outlineEnabled: outlineInit,
      outlineScale: 1.055,
    });
    // Soft pale underbelly
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.92, 10, 8), materials.belly);
    belly.position.set(0, -torsoRy * 0.22, 0.01 * S);
    belly.scale.set(torsoRx * 0.9, torsoRy * 0.78, torsoRz * 0.88);
    chestGroup.add(belly);

    // Wide rounded frog/toad head blended into shoulders
    headPivot.position.set(0, torsoRy * 0.34, torsoRz * 0.62);
    chestGroup.add(headPivot);
    attachJoint(headPivot, 0.015 * S);

    const hs = headScale * S;
    addOutlined(headPivot, new THREE.DodecahedronGeometry(0.085 * hs, 1), materials.body, materials.outline, outlineList, {
      pos: [0, 0.01 * hs, 0.048 * hs],
      scale: [1.18, 0.66, 1.08],
      castShadow,
      outlineEnabled: outlineInit,
    });

    // Hinged lower jaw
    jawPivot.position.set(0, -0.022 * hs, 0.01 * hs);
    headPivot.add(jawPivot);
    addOutlined(jawPivot, new THREE.DodecahedronGeometry(0.072 * hs, 0), materials.belly, materials.outline, outlineList, {
      pos: [0, -0.008 * hs, 0.055 * hs],
      scale: [1.12, 0.38, 1.06],
      castShadow,
      outlineEnabled: outlineInit,
    });

    // Inflatable throat Vocal Sac (Frog & Toad)
    vocalSacMesh = new THREE.Mesh(new THREE.SphereGeometry(0.058 * hs, 12, 10), materials.vocalSac);
    vocalSacMesh.position.set(0, -0.044 * hs, 0.052 * hs);
    vocalSacMesh.scale.set(0.75, 0.38, 0.72);
    headPivot.add(vocalSacMesh);

    // Prominent bulging dorsal Frog/Toad eyes with horizontal pupils!
    const eyeSocketGeo = new THREE.SphereGeometry(0.032 * hs, 10, 8);
    const eyeBallGeo = new THREE.SphereGeometry(0.026 * hs, 10, 8);
    for (const side of [-1, 1] as const) {
      const sock = addOutlined(headPivot, eyeSocketGeo, materials.body, materials.outline, outlineList, {
        pos: [side * 0.058 * hs, 0.052 * hs, 0.068 * hs],
        scale: [1.0, 1.05, 1.05],
        castShadow,
        outlineEnabled: outlineInit,
      });
      const eyeBall = new THREE.Mesh(eyeBallGeo, materials.eye);
      eyeBall.position.set(side * 0.012 * hs, 0.004 * hs, 0.012 * hs);
      eyeBall.rotation.y = side * Math.PI * 0.36;
      sock.add(eyeBall);
    }

    // Sticky shooting frog tongue
    tonguePivot.position.set(0, -0.012 * hs, 0.088 * hs);
    headPivot.add(tonguePivot);
    const tStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008 * hs, 0.01 * hs, 0.28 * hs, 6),
      materials.tongue
    );
    tStem.rotation.x = Math.PI / 2;
    tStem.position.z = 0.14 * hs;
    const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.02 * hs, 8, 6), materials.tongue);
    tTip.position.z = 0.28 * hs;
    tonguePivot.add(tStem, tTip);
    tonguePivot.visible = false;

    // Front arms
    const buildFrontArm = (side: -1 | 1): LimbRig => {
      const hip = new THREE.Group();
      hip.position.set(side * torsoRx * 0.8, -torsoRy * 0.15, torsoRz * 0.42);
      chestGroup.add(hip);
      attachJoint(hip, 0.012 * S);

      const uLen = 0.085 * limbLen * S;
      const lLen = 0.085 * limbLen * S;
      addOutlined(hip, new THREE.CylinderGeometry(0.018 * S, 0.022 * S, uLen, 7), materials.body, materials.outline, outlineList, {
        pos: [side * 0.015 * S, -uLen * 0.48, 0.01 * S],
        rot: [0.18, 0, side * 0.24],
        castShadow,
        outlineEnabled: outlineInit,
      });

      const knee = new THREE.Group();
      knee.position.set(side * 0.025 * S, -uLen * 0.85, 0.018 * S);
      hip.add(knee);
      attachJoint(knee, 0.01 * S);

      addOutlined(knee, new THREE.CylinderGeometry(0.014 * S, 0.018 * S, lLen, 7), materials.body, materials.outline, outlineList, {
        pos: [0, -lLen * 0.45, 0.012 * S],
        rot: [0.16, 0, 0],
        castShadow,
        outlineEnabled: outlineInit,
      });

      const ankle = new THREE.Group();
      ankle.position.set(0, -lLen * 0.88, 0.022 * S);
      knee.add(ankle);

      // 4 front toes
      const toeGeo = new THREE.CapsuleGeometry(0.0055 * S, 0.026 * S, 3, 5);
      toeGeo.rotateX(Math.PI / 2);
      for (let t = -1.5; t <= 1.5; t++) {
        const toe = new THREE.Mesh(toeGeo, materials.body);
        toe.position.set(t * 0.012 * S, 0.004 * S, 0.02 * S);
        toe.rotation.y = t * 0.22;
        ankle.add(toe);
      }
      return { hip, knee, ankle, side, isFront: true };
    };

    // Muscular Z-folded leaping Hind Legs with webbed toes!
    const buildHindLeg = (side: -1 | 1): LimbRig => {
      const hip = new THREE.Group();
      hip.position.set(side * torsoRx * 0.72, -torsoRy * 0.22, -torsoRz * 0.56);
      chestGroup.add(hip);
      attachJoint(hip, 0.014 * S);

      const thighLen = (isToad ? 0.115 : 0.145) * limbLen * S;
      const shinLen = (isToad ? 0.11 : 0.145) * limbLen * S;
      const footLen = (isToad ? 0.08 : 0.105) * limbLen * S;

      // Thigh pointing forward-outward in crouch
      addOutlined(hip, new THREE.CapsuleGeometry(0.032 * build * S, thighLen * 0.6, 5, 8), materials.body, materials.outline, outlineList, {
        pos: [side * 0.045 * S, -0.02 * S, thighLen * 0.42],
        rot: [Math.PI * 0.42, side * 0.36, 0],
        castShadow,
        outlineEnabled: outlineInit,
      });

      // Knee folding backward
      const knee = new THREE.Group();
      knee.position.set(side * 0.082 * S, -0.028 * S, thighLen * 0.8);
      hip.add(knee);
      attachJoint(knee, 0.012 * S);

      addOutlined(knee, new THREE.CylinderGeometry(0.017 * S, 0.024 * S, shinLen, 7), materials.body, materials.outline, outlineList, {
        pos: [0, -shinLen * 0.32, -shinLen * 0.42],
        rot: [-Math.PI * 0.32, 0, 0],
        castShadow,
        outlineEnabled: outlineInit,
      });

      // Ankle + Webbed Foot!
      const ankle = new THREE.Group();
      ankle.position.set(0, -shinLen * 0.62, -shinLen * 0.78);
      knee.add(ankle);
      attachJoint(ankle, 0.01 * S);

      const webFanGeo = new THREE.CircleGeometry(footLen * 0.78, 6, -Math.PI * 0.32, Math.PI * 0.64);
      webFanGeo.rotateX(-Math.PI / 2);
      const webMesh = new THREE.Mesh(webFanGeo, materials.webbing);
      webMesh.position.set(0, 0.004 * S, footLen * 0.25);
      webMesh.scale.set(
        0.55 + config.anatomy.webbingAmount * 0.55,
        1,
        0.9 + config.anatomy.webbingAmount * 0.3
      );
      ankle.add(webMesh);

      const toeGeo = new THREE.CylinderGeometry(0.005 * S, 0.007 * S, footLen * 0.85, 5);
      toeGeo.rotateX(Math.PI / 2);
      for (let t = -2; t <= 2; t++) {
        const ang = t * 0.24;
        const toe = new THREE.Mesh(toeGeo, materials.body);
        toe.position.set(Math.sin(ang) * footLen * 0.42, 0.007 * S, Math.cos(ang) * footLen * 0.42);
        toe.rotation.y = ang;
        ankle.add(toe);
      }
      return { hip, knee, ankle, side, isFront: false };
    };

    limbRigs.fl = buildFrontArm(-1);
    limbRigs.fr = buildFrontArm(1);
    limbRigs.bl = buildHindLeg(-1);
    limbRigs.br = buildHindLeg(1);
  } else {
    // ==================== SALAMANDER & MEXICAN AXOLOTL ANATOMY ====================
    const torsoRx = (isAxolotl ? 0.088 : 0.068) * bodyWid * build * S;
    const torsoRy = (isAxolotl ? 0.078 : 0.056) * build * S;
    const torsoLength = (isAxolotl ? 0.36 : 0.4) * bodyLen * S;

    const torsoGeo = new THREE.CapsuleGeometry(1, 1.55, 6, 10);
    torsoGeo.rotateX(Math.PI / 2);
    addOutlined(chestGroup, torsoGeo, materials.body, materials.outline, outlineList, {
      scale: [torsoRx, torsoRy, torsoLength * 0.3],
      castShadow,
      outlineEnabled: outlineInit,
      outlineScale: 1.055,
    });

    // Soft pale underbelly
    const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.84, 1.4, 5, 8), materials.belly);
    belly.rotation.x = Math.PI / 2;
    belly.position.set(0, -torsoRy * 0.24, 0);
    belly.scale.set(torsoRx * 0.88, torsoRy * 0.7, torsoLength * 0.28);
    chestGroup.add(belly);

    // Axolotl dorsal fin crest running along the back into the laterally flattened tail!
    if (sp.hasLateralTailFin) {
      const dorsalFinGeo = new THREE.PlaneGeometry(torsoLength * 0.72, 0.045 * S);
      dorsalFinGeo.rotateY(Math.PI / 2);
      const dorsalFin = new THREE.Mesh(dorsalFinGeo, materials.fin);
      dorsalFin.position.set(0, torsoRy * 1.06, -torsoLength * 0.08);
      chestGroup.add(dorsalFin);
    }

    // Broad flat salamander / axolotl head
    headPivot.position.set(0, 0.005 * S, torsoLength * 0.48);
    chestGroup.add(headPivot);
    attachJoint(headPivot, 0.015 * S);

    const hs = headScale * S;
    addOutlined(headPivot, new THREE.DodecahedronGeometry(0.084 * hs, 1), materials.body, materials.outline, outlineList, {
      pos: [0, 0.008 * hs, 0.068 * hs],
      scale: [isAxolotl ? 1.24 : 0.96, isAxolotl ? 0.62 : 0.6, 1.15],
      castShadow,
      outlineEnabled: outlineInit,
    });

    // Gentle lower jaw
    jawPivot.position.set(0, -0.018 * hs, 0.015 * hs);
    headPivot.add(jawPivot);
    addOutlined(jawPivot, new THREE.DodecahedronGeometry(0.068 * hs, 0), materials.belly, materials.outline, outlineList, {
      pos: [0, -0.006 * hs, 0.064 * hs],
      scale: [isAxolotl ? 1.18 : 0.92, 0.34, 1.06],
      castShadow,
      outlineEnabled: outlineInit,
    });

    // Wide-set glossy round eyes
    const eyeGeo = new THREE.SphereGeometry((isAxolotl ? 0.016 : 0.018) * hs, 10, 8);
    for (const side of [-1, 1] as const) {
      const eye = new THREE.Mesh(eyeGeo, materials.eye);
      eye.position.set(side * (isAxolotl ? 0.072 : 0.052) * hs, 0.022 * hs, 0.095 * hs);
      eye.rotation.y = side * Math.PI * 0.35;
      headPivot.add(eye);
    }

    // AXOLOTL SIGNATURE EXTERNAL FEATHERY GILLS (3 articulated branched stalks per side!)
    if (sp.hasExternalGills) {
      const gs = Math.max(0.65, gillScale) * hs;
      const stalkGeo = new THREE.CylinderGeometry(0.006 * gs, 0.011 * gs, 0.095 * gs, 5);
      const barbGeo = new THREE.ConeGeometry(0.0085 * gs, 0.032 * gs, 4);

      for (const side of [-1, 1] as const) {
        const list = side === -1 ? leftGillStalks : rightGillStalks;
        for (let g = 0; g < 3; g++) {
          const gillPivot = new THREE.Group();
          gillPivot.position.set(
            side * 0.088 * hs,
            (0.026 - g * 0.018) * hs,
            (0.025 - g * 0.014) * hs
          );
          gillPivot.rotation.set(
            (0.18 - g * 0.22),
            -side * (0.28 + g * 0.14),
            -side * (0.45 + g * 0.24)
          );
          headPivot.add(gillPivot);
          attachJoint(gillPivot, 0.009 * S);

          const stalk = new THREE.Mesh(stalkGeo, materials.gills);
          stalk.position.set(side * 0.044 * gs, 0.012 * gs, 0);
          stalk.rotation.z = -side * Math.PI * 0.44;
          gillPivot.add(stalk);

          // Feathery gill filaments along each stalk (low-poly cones, lightweight!)
          for (let b = 0; b < 4; b++) {
            const dist = (0.026 + b * 0.019) * gs;
            const barbTop = new THREE.Mesh(barbGeo, materials.gills);
            barbTop.position.set(side * dist, 0.026 * gs, 0);
            barbTop.rotation.z = -side * 0.35;
            const barbBack = new THREE.Mesh(barbGeo, materials.gills);
            barbBack.position.set(side * dist, 0.01 * gs, -0.016 * gs);
            barbBack.rotation.x = -Math.PI * 0.45;
            gillPivot.add(barbTop, barbBack);
            lodDetailMeshes.push(barbBack);
          }
          list.push(gillPivot);
        }
      }
    }

    // Small 4-toed salamander / axolotl limbs
    const buildSmallLimb = (side: -1 | 1, isFront: boolean): LimbRig => {
      const hip = new THREE.Group();
      hip.position.set(
        side * torsoRx * 0.84,
        -torsoRy * 0.24,
        (isFront ? 1 : -1) * torsoLength * 0.32
      );
      chestGroup.add(hip);
      attachJoint(hip, 0.011 * S);

      const uLen = (isAxolotl ? 0.068 : 0.076) * limbLen * S;
      const lLen = (isAxolotl ? 0.058 : 0.068) * limbLen * S;
      const rad = (isAxolotl ? 0.017 : 0.016) * build * S;

      addOutlined(hip, new THREE.CylinderGeometry(rad * 0.85, rad, uLen, 6), materials.body, materials.outline, outlineList, {
        pos: [side * uLen * 0.44, -uLen * 0.25, 0],
        rot: [0, 0, side * 0.92],
        castShadow,
        outlineEnabled: outlineInit,
      });

      const knee = new THREE.Group();
      knee.position.set(side * uLen * 0.72, -uLen * 0.44, 0);
      hip.add(knee);
      attachJoint(knee, 0.009 * S);

      addOutlined(knee, new THREE.CylinderGeometry(rad * 0.72, rad * 0.84, lLen, 6), materials.body, materials.outline, outlineList, {
        pos: [0, -lLen * 0.45, 0],
        castShadow,
        outlineEnabled: outlineInit,
      });

      const ankle = new THREE.Group();
      ankle.position.set(0, -lLen * 0.88, 0);
      knee.add(ankle);

      const toeGeo = new THREE.CapsuleGeometry(0.0048 * S, 0.022 * S, 3, 5);
      toeGeo.rotateX(Math.PI / 2);
      for (let t = -1.5; t <= 1.5; t++) {
        const toe = new THREE.Mesh(toeGeo, materials.body);
        toe.position.set(t * 0.01 * S, 0.003 * S, 0.018 * S);
        toe.rotation.y = t * 0.26;
        ankle.add(toe);
      }
      return { hip, knee, ankle, side, isFront };
    };

    limbRigs.fl = buildSmallLimb(-1, true);
    limbRigs.fr = buildSmallLimb(1, true);
    limbRigs.bl = buildSmallLimb(-1, false);
    limbRigs.br = buildSmallLimb(1, false);

    // 4-Segment articulated tail — laterally flattened swimming fin for Axolotl!
    const totalTailLen = (isAxolotl ? 0.44 : 0.46) * Math.max(0.5, tailLen) * S;
    const segLen = totalTailLen / 4;
    let parentTail: THREE.Object3D = chestGroup;

    for (let i = 0; i < 4; i++) {
      const segPivot = new THREE.Group();
      if (i === 0) {
        segPivot.position.set(0, 0, -torsoLength * 0.46);
      } else {
        segPivot.position.set(0, 0, -segLen * 0.92);
      }
      parentTail.add(segPivot);
      attachJoint(segPivot, 0.011 * S);

      const rStart = torsoRx * 0.62 * (1 - i * 0.21) * Math.max(0.5, tailThick);
      const rEnd = Math.max(0.006 * S, torsoRx * 0.62 * (1 - (i + 1) * 0.22) * Math.max(0.5, tailThick));
      const segGeo = new THREE.CylinderGeometry(rEnd, rStart, segLen, 7);
      segGeo.rotateX(-Math.PI / 2);
      addOutlined(segPivot, segGeo, materials.body, materials.outline, outlineList, {
        pos: [0, 0, -segLen * 0.48],
        scale: sp.hasLateralTailFin ? [0.52, 1.38, 1.02] : [0.95, 0.86, 1.02],
        castShadow,
        outlineEnabled: outlineInit,
      });

      // Signature Axolotl translucent laterally flattened dorsal + ventral fin blade!
      if (sp.hasLateralTailFin) {
        const finHeight = (0.125 - i * 0.016) * S;
        const finGeo = new THREE.PlaneGeometry(segLen * 1.15, finHeight);
        finGeo.rotateY(Math.PI / 2);
        const finMesh = new THREE.Mesh(finGeo, materials.fin);
        finMesh.position.set(0, 0.008 * S, -segLen * 0.5);
        segPivot.add(finMesh);
      }

      tailSegments.push(segPivot);
      parentTail = segPivot;
    }
  }

  // Ground rest clearance so feet always sit flush on y = 0
  actorRoot.updateMatrixWorld(true);
  const restBox = new THREE.Box3().setFromObject(actorRoot);
  const restGroundY = Number.isFinite(restBox.min.y) ? -restBox.min.y : 0.1 * S;

  const evaluateAtTime = (
    timeSec: number,
    opts?: {
      animation?: AmphibianAnimationId;
      behavior?: HerpBehaviorId;
      surface?: HerpSurfaceId;
      applySurfaceTransform?: boolean;
    }
  ) => {
    const anim = resolveCompatibleAmphibianAnimation(
      config.species,
      opts?.animation ?? config.defaultAnimation
    );
    const beh = opts?.behavior ?? config.behavior;
    const surf = opts?.surface ?? config.surface;
    const applySurf = opts?.applySurfaceTransform ?? defaultApplySurface;

    const pose = evaluateAmphibianPose(config, anim, timeSec, beh);

    if (applySurf) {
      const contact = evaluateSurfaceContact(surf, pose.alongOffset, pose.lateralOffset);
      surfaceAnchor.position.copy(contact.contactPoint);
      surfaceAnchor.quaternion.copy(contact.orientation);
    } else {
      surfaceAnchor.position.set(0, 0, 0);
      surfaceAnchor.quaternion.identity();
    }

    // Parabolic vertical height + cushioned landing compression (never sinks below surface!)
    const crouchDrop = pose.crouchCompression * (isAnuran ? 0.042 : 0.018) * S;
    const yPos = Math.max(restGroundY * 0.62, restGroundY + pose.verticalHeight - crouchDrop);
    bodyGroup.position.set(0, yPos, 0);
    bodyGroup.rotation.set(pose.bodyPitch, pose.bodyYaw, pose.bodyRoll);

    const breatheScale = 1 + (pose.breathPulse - 0.5) * 0.06;
    chestGroup.rotation.y = pose.spineFlexY;
    chestGroup.scale.set(
      breatheScale * (1 + pose.crouchCompression * 0.1),
      1 - pose.crouchCompression * 0.14,
      1
    );

    headPivot.rotation.set(pose.headPitch, pose.headYaw, 0);
    jawPivot.rotation.x = pose.jawOpenRad;

    // Frog/Toad sticky tongue & vocal sac
    if (isAnuran) {
      const showTongue = pose.tongueExtension > 0.03;
      tonguePivot.visible = showTongue;
      if (showTongue) {
        tonguePivot.scale.set(1, 1, Math.max(0.05, pose.tongueExtension));
      }
      if (vocalSacMesh) {
        const s = 1 + pose.vocalSacInflation * 1.45;
        vocalSacMesh.scale.set(0.75 * s, (0.38 + pose.vocalSacInflation * 0.82) * s, 0.72 * s);
      }
    }

    // Axolotl feathery external gill pulse
    if (sp.hasExternalGills) {
      for (let g = 0; g < 3; g++) {
        const w = pose.gillWave[g];
        const lStalk = leftGillStalks[g];
        const rStalk = rightGillStalks[g];
        if (lStalk) {
          lStalk.rotation.y = 0.28 + g * 0.14 + w;
          lStalk.rotation.z = 0.45 + g * 0.24 + w * 0.45;
        }
        if (rStalk) {
          rStalk.rotation.y = -(0.28 + g * 0.14 + w);
          rStalk.rotation.z = -(0.45 + g * 0.24 + w * 0.45);
        }
      }
    }

    // Articulated tail segments (Salamander & Axolotl)
    for (let i = 0; i < tailSegments.length; i++) {
      tailSegments[i].rotation.y = pose.tailYaw[i];
    }

    // Articulated limbs
    const applyLimb = (rig: LimbRig | undefined, lp: { swing: number; lift: number; kneeBend: number; ankleExtend: number }) => {
      if (!rig) return;
      if (isAnuran && !rig.isFront) {
        // Hind leaping leg extends dramatically backward during parabolic jump!
        rig.hip.rotation.set(lp.swing * 1.35, -rig.side * lp.ankleExtend * 0.35, -rig.side * lp.lift * 0.5);
        rig.knee.rotation.set((0.82 - lp.kneeBend) * 1.65, 0, 0);
        rig.ankle.rotation.set(lp.ankleExtend * 1.1, 0, 0);
      } else {
        rig.hip.rotation.set(lp.swing, -rig.side * lp.swing * 0.35, -rig.side * lp.lift * 0.65);
        rig.knee.rotation.set(-lp.kneeBend * 0.45, 0, 0);
        rig.ankle.rotation.set(lp.ankleExtend * 0.4, 0, 0);
      }
    };
    applyLimb(limbRigs.fl, pose.limbs.fl);
    applyLimb(limbRigs.fr, pose.limbs.fr);
    applyLimb(limbRigs.bl, pose.limbs.bl);
    applyLimb(limbRigs.br, pose.limbs.br);
  };

  evaluateAtTime(0);

  return {
    group: root,
    config,
    evaluateAtTime,
    setOutline(enabled) {
      outlineWanted = enabled;
      for (const m of outlineList) m.visible = enabled;
    },
    setJointMarkersVisible(visible) {
      for (const m of jointMarkers) m.visible = visible;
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
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      jointMat.dispose();
      materials.dispose();
      root.clear();
    },
  };
}

function mapAnimaActionToAmphibianAnimation(
  action: AnimaActionId,
  config: AmphibianConfig
): AmphibianAnimationId {
  const sp = findAmphibianSpecies(config.species);
  // 1. Honor specialized species animations directly (Requirement 13)
  if ((sp.compatibleAnimations as readonly string[]).includes(action)) {
    return action as AmphibianAnimationId;
  }
  // 2. Legacy generic AnimaActionId fallback for older scenes
  if (action === 'run') {
    return resolveCompatibleAmphibianAnimation(
      config.species,
      config.species === 'ajolote' ? 'nado_basico' : 'salto'
    );
  }
  if (action === 'walk') {
    return resolveCompatibleAmphibianAnimation(
      config.species,
      config.species === 'ajolote' ? 'caminar_fondo' : 'caminar'
    );
  }
  if (action === 'look') {
    return resolveCompatibleAmphibianAnimation(
      config.species,
      config.species === 'ajolote' ? 'mover_branquias' : 'explorar'
    );
  }
  if (action === 'tail') {
    return resolveCompatibleAmphibianAnimation(
      config.species,
      config.species === 'rana' || config.species === 'sapo' ? 'saco_vocal' : 'mover_cola'
    );
  }
  return resolveCompatibleAmphibianAnimation(config.species, 'reposo');
}

export function buildAmphibianDescriptor(config: AmphibianConfig): AnimaCharacterDescriptor {
  const sp = findAmphibianSpecies(config.species);
  const dims = computeAmphibianDimensions(config);
  const labels: Record<string, string> = {};
  for (const id of sp.compatibleAnimations) {
    labels[id] = AMPHIBIAN_ANIMATION_META[id]?.label ?? id;
  }
  return amphibianConfigToDescriptor(
    config,
    sp.name,
    dims.heightMeters,
    sp.compatibleAnimations,
    labels
  );
}

export function createAmphibianCharacterHandleFromConfig(
  config: AmphibianConfig,
  options?: AnimaCharacterOptions
): AnimaCharacterHandle {
  const descriptor = buildAmphibianDescriptor(config);
  const rig = createAmphibianRig(config, {
    outline: options?.outline ?? config.outlineDefault,
    castShadow: options?.castShadow ?? false,
    applySurfaceTransform: false,
  });

  let activeAnim: AmphibianAnimationId = mapAnimaActionToAmphibianAnimation(
    options?.action ?? 'idle',
    config
  );
  rig.evaluateAtTime(0, { animation: activeAnim, applySurfaceTransform: false });

  return {
    id: descriptor.id,
    descriptor,
    group: rig.group,
    setAction(action: AnimaActionId, timeSec: number) {
      activeAnim = mapAnimaActionToAmphibianAnimation(action, config);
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
