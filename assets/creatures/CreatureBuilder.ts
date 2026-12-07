import * as THREE from 'three';
import {
  CREATURE_QUALITY_LIMITS,
  buildCreatureDescriptor,
  type CreatureAnimationId,
  type CreatureConfig,
} from './CreatureConfig';
import { findCreatureSpecies } from './CreatureCatalog';
import { createCreatureMaterialSet, type CreatureMaterialSet } from './CreatureMaterials';
import {
  createEmptyAnchorMap,
  type CreatureRigJoints,
  type LimbJointChain,
  type SkeletonDetachablePart,
  type WingJointPair,
} from './CreatureRig';
import { mountCreatureAttachments } from './CreatureAttachments';
import { evaluateCreatureBehaviorAtTime } from './CreatureBehavior';
import { evaluateTransformationAtTime } from './TransformationEngine';
import { applyCreaturePoseToRig, evaluateCreaturePoseAtTime } from './CreatureAnimations';
import { buildAnimaArticulatedFaceRig } from '../../src/facial';
import type {
  AnimaActionId,
  AnimaCharacterHandle,
  AnimaCharacterOptions,
} from '../characters';

export interface CreatureRigHandle {
  group: THREE.Group;
  rig: CreatureRigJoints;
  materials: CreatureMaterialSet;
  setOutline: (enabled: boolean) => void;
  evaluateAtTime: (timeSec: number, liveConfig?: CreatureConfig) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

interface SharedCreatureGeos {
  sphere: THREE.SphereGeometry;
  smoothSphere: THREE.SphereGeometry;
  box: THREE.BoxGeometry;
  cyl: THREE.CylinderGeometry;
  cone: THREE.ConeGeometry;
  ring: THREE.TorusGeometry;
  plane: THREE.PlaneGeometry;
  ico: THREE.IcosahedronGeometry;
}

let sharedGeos: SharedCreatureGeos | null = null;
const _vfxDummy = new THREE.Object3D();
const _shadowTexCache: { tex: THREE.DataTexture | null } = { tex: null };

function getSharedGeos(): SharedCreatureGeos {
  if (sharedGeos) return sharedGeos;
  sharedGeos = {
    sphere: new THREE.SphereGeometry(0.5, 11, 8),
    smoothSphere: new THREE.SphereGeometry(0.5, 18, 14),
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    cone: new THREE.ConeGeometry(0.5, 1, 7),
    ring: new THREE.TorusGeometry(0.5, 0.045, 6, 20),
    plane: new THREE.PlaneGeometry(1, 1),
    ico: new THREE.IcosahedronGeometry(0.5, 0),
  };
  return sharedGeos;
}

function getContactShadowTexture(): THREE.DataTexture {
  if (_shadowTexCache.tex) return _shadowTexCache.tex;
  const data = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const i = (y * 32 + x) * 4;
      const r = Math.hypot((x - 15.5) / 15.5, (y - 15.5) / 15.5);
      data.set([20, 18, 22, Math.round(118 * Math.max(0, 1 - r) ** 1.55)], i);
    }
  }
  const tex = new THREE.DataTexture(data, 32, 32, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _shadowTexCache.tex = tex;
  return tex;
}

export function createCreatureRig(
  config: CreatureConfig,
  options?: { outline?: boolean; castShadow?: boolean }
): CreatureRigHandle {
  const outlineEnabledInit = options?.outline ?? true;
  const castShadow = options?.castShadow ?? true;
  const sp = findCreatureSpecies(config.species);
  const geos = getSharedGeos();
  const mats = createCreatureMaterialSet(config);
  const outlineMeshes: THREE.Mesh[] = [];
  const extraDisposables: (THREE.Material | THREE.BufferGeometry)[] = [];

  const a = config.anatomy;
  const scaleH = a.heightMeters / 1.75;
  const build = a.build;
  const isQuad = config.template === 'cuadrupedo';
  const isHex = config.template === 'hexapodo';
  const isSerp = config.template === 'serpentino';
  const isWinged = config.template === 'alado';
  const isFloat = config.template === 'flotante';
  const isSkeleton =
    sp.silhouetteTag === 'skeleton_human' ||
    sp.silhouetteTag === 'skeleton_canine' ||
    sp.silhouetteTag === 'skeleton_alien';
  const isZombie = sp.silhouetteTag === 'zombie' || config.zombification.enabled;
  const hasHumanClothes =
    isZombie ||
    sp.silhouetteTag === 'faceless';
  const zSnap = config.zombification.sourceSnapshot;

  const group = new THREE.Group();
  group.name = `Creature_${config.id}`;

  // Contact shadow disc grounded at y = 0.008
  const contactMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    opacity: isFloat ? 0.42 : 0.72,
  });
  extraDisposables.push(contactMat);
  const contactShadow = new THREE.Mesh(geos.plane, contactMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.008;
  contactShadow.scale.setScalar(Math.max(0.75, scaleH * 1.15 * Math.sqrt(build)));
  group.add(contactShadow);

  const root = new THREE.Group();
  root.name = 'CreatureRoot';
  group.add(root);

  const addPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    size: [number, number, number],
    rot?: [number, number, number],
    withOutline = true
  ): THREE.Group => {
    const holder = new THREE.Group();
    holder.position.set(pos[0], pos[1], pos[2]);
    if (rot) holder.rotation.set(rot[0], rot[1], rot[2]);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(size[0], size[1], size[2]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    holder.add(mesh);
    if (withOutline) {
      const shell = new THREE.Mesh(geo, mats.outline);
      shell.scale.set(
        size[0] * 1.07 + 0.004,
        size[1] * 1.07 + 0.004,
        size[2] * 1.07 + 0.004
      );
      shell.visible = outlineEnabledInit;
      outlineMeshes.push(shell);
      holder.add(shell);
    }
    parent.add(holder);
    return holder;
  };

  // Core metric dimensions derived strictly from anatomy controls
  const legLen = (isQuad ? 0.62 : isSerp ? 0.1 : 0.82) * scaleH * a.legLength;
  const torsoLen = 0.56 * scaleH * a.bodyLength;
  const shoulderHalf = 0.21 * scaleH * a.shoulderWidth * Math.sqrt(build);
  const torsoW = 0.34 * scaleH * build * Math.sqrt(a.shoulderWidth);
  const torsoD = 0.22 * scaleH * build;
  const neckLen = 0.11 * scaleH * a.neckLength;
  const headR = 0.135 * scaleH * a.headScale;
  const armLen = 0.62 * scaleH * a.armLength;
  const pelvisRestY = isFloat ? 0.92 * scaleH : isSerp ? 0.26 * scaleH : Math.max(0.32, legLen);

  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, pelvisRestY, 0);
  root.add(pelvis);

  const spineLower = new THREE.Group();
  spineLower.name = 'SpineLower';
  pelvis.add(spineLower);

  const spineUpper = new THREE.Group();
  spineUpper.name = 'SpineUpper';
  spineLower.add(spineUpper);

  const chest = new THREE.Group();
  chest.name = 'Chest';
  spineUpper.add(chest);

  const neck = new THREE.Group();
  neck.name = 'Neck';
  chest.add(neck);

  const head = new THREE.Group();
  head.name = 'Head';
  neck.add(head);

  const jawPivot = new THREE.Group();
  jawPivot.name = 'JawPivot';
  head.add(jawPivot);

  const leftEye = new THREE.Group();
  const rightEye = new THREE.Group();
  const leftEyelid = new THREE.Group();
  const rightEyelid = new THREE.Group();
  head.add(leftEye, rightEye);
  leftEye.add(leftEyelid);
  rightEye.add(rightEyelid);

  const anchors = createEmptyAnchorMap();
  const skeletonDetachables: SkeletonDetachablePart[] = [];
  const registerDetachable = (
    node: THREE.Group,
    scatterX: number,
    scatterY: number,
    scatterZ: number
  ) => {
    if (!isSkeleton) return;
    skeletonDetachables.push({
      node,
      restPos: node.position.clone(),
      restRot: node.rotation.clone(),
      scatterOffset: new THREE.Vector3(scatterX, scatterY, scatterZ),
      scatterRot: new THREE.Euler(scatterZ * 2.2, scatterX * 3.1, scatterY * 2.4),
    });
  };

  // ── 1. TORSO, SPINE & PELVIS BY TEMPLATE & SILHOUETTE ─────────────────────
  if (isQuad) {
    // Horizontal quadruped body axis along Z (+Z front, -Z rear)
    spineLower.position.set(0, 0, -torsoLen * 0.18);
    spineUpper.position.set(0, 0.02 * scaleH, torsoLen * 0.56);
    chest.position.set(0, 0.02 * scaleH, torsoLen * 0.28);
    neck.position.set(0, 0.08 * scaleH, torsoLen * 0.24);
    head.position.set(0, neckLen * 0.68, neckLen * 0.52);

    if (isSkeleton) {
      addPart(pelvis, geos.box, mats.bone, [0, 0, -torsoLen * 0.22], [torsoW * 0.85, torsoD * 0.58, torsoLen * 0.34]);
      for (let i = 0; i < 6; i++) {
        const z = -torsoLen * 0.1 + i * (torsoLen * 0.14);
        const v = addPart(spineLower, geos.cyl, mats.bone, [0, 0.06 * scaleH, z], [0.065 * scaleH, 0.08 * scaleH, 0.065 * scaleH], [Math.PI / 2, 0, 0]);
        registerDetachable(v, (i % 2 === 0 ? 1 : -1) * 0.25, -0.35, (i - 3) * 0.12);
        if (i >= 2) {
          const rib = addPart(spineLower, geos.ring, mats.bone, [0, -0.02 * scaleH, z], [torsoW * 0.82, torsoD * 0.85, 0.04 * scaleH]);
          registerDetachable(rib, (i % 2 === 0 ? -1 : 1) * 0.38, -0.3, 0.18);
        }
      }
    } else {
      addPart(pelvis, geos.sphere, mats.secondary, [0, 0, -torsoLen * 0.24], [torsoW * 0.92, torsoD * 0.95, torsoLen * 0.58]);
      addPart(spineLower, geos.sphere, mats.primary, [0, 0.02 * scaleH, torsoLen * 0.24], [torsoW * 0.95, torsoD * 0.98, torsoLen * 0.65]);
      addPart(chest, geos.sphere, mats.primary, [0, 0.04 * scaleH, 0], [torsoW * 1.12, torsoD * 1.14, torsoLen * 0.58]);
      addPart(neck, geos.cyl, mats.primary, [0, neckLen * 0.3, neckLen * 0.2], [headR * 0.95, neckLen * 1.15, headR * 0.95], [0.55, 0, 0]);
    }
    anchors.cadera.position.set(0, 0, -torsoLen * 0.42);
    pelvis.add(anchors.cadera);
    anchors.torso_espalda.position.set(0, torsoD * 0.54, torsoLen * 0.15);
    spineLower.add(anchors.torso_espalda);
    anchors.torso_pecho.position.set(0, -torsoD * 0.32, torsoLen * 0.2);
    chest.add(anchors.torso_pecho);
    anchors.hombros.position.set(0, torsoD * 0.2, torsoLen * 0.12);
    chest.add(anchors.hombros);
  } else {
    // Vertical spine (bipedo_humanoide, hexapodo, serpentino, alado, flotante)
    spineLower.position.set(0, torsoLen * 0.12, 0);
    spineUpper.position.set(0, torsoLen * 0.38, 0);
    chest.position.set(0, torsoLen * 0.26, 0);
    neck.position.set(0, torsoLen * 0.28, 0);
    head.position.set(0, neckLen + headR * 0.78, 0);

    if (isSkeleton) {
      // Iconic articulated low-poly skeleton: pelvic bowl, stacked vertebrae, curved ribcage!
      const pelvMesh = addPart(pelvis, geos.box, mats.bone, [0, 0, 0], [torsoW * 0.92, 0.12 * scaleH, torsoD * 0.68]);
      registerDetachable(pelvMesh, 0, -0.32, 0.08);
      for (let i = 0; i < 6; i++) {
        const y = i * (torsoLen * 0.14);
        const vert = addPart(spineLower, geos.cyl, mats.bone, [0, y, -0.02 * scaleH], [0.068 * scaleH, 0.072 * scaleH, 0.068 * scaleH]);
        registerDetachable(vert, (i % 2 === 0 ? 1 : -1) * 0.22, -0.45 - i * 0.04, 0.15);
      }
      // 4 pairs of ribs + sternum
      for (let r = 0; r < 4; r++) {
        const ry = -torsoLen * 0.04 + r * (torsoLen * 0.1);
        const rw = torsoW * (0.76 + Math.sin((r / 3) * Math.PI) * 0.24);
        const rib = addPart(chest, geos.ring, mats.bone, [0, ry, 0.01 * scaleH], [rw, torsoD * 0.78, 0.036 * scaleH], [Math.PI / 2, 0, 0]);
        registerDetachable(rib, (r % 2 === 0 ? -1 : 1) * 0.35, -0.55, 0.22);
      }
      addPart(chest, geos.box, mats.bone, [0, torsoLen * 0.08, torsoD * 0.38], [0.055 * scaleH, torsoLen * 0.36, 0.032 * scaleH]);
      // Clavicles
      addPart(chest, geos.cyl, mats.bone, [0, torsoLen * 0.24, 0.02 * scaleH], [0.042 * scaleH, shoulderHalf * 1.92, 0.042 * scaleH], [0, 0, Math.PI / 2]);
      addPart(neck, geos.cyl, mats.bone, [0, neckLen * 0.5, 0], [0.055 * scaleH, neckLen, 0.055 * scaleH]);
    } else {
      const pelvisMat = hasHumanClothes ? mats.clothingBottom : mats.secondary;
      const torsoMat = hasHumanClothes ? mats.clothingTop : mats.primary;
      const chestMat = hasHumanClothes ? mats.clothingTop : sp.silhouetteTag === 'werewolf' ? mats.secondary : mats.primary;

      addPart(pelvis, geos.box, pelvisMat, [0, 0, 0], [torsoW * 0.88, torsoLen * 0.28, torsoD * 0.9]);
      addPart(spineLower, geos.box, torsoMat, [0, torsoLen * 0.18, 0], [torsoW * 0.84, torsoLen * 0.42, torsoD * 0.86]);
      addPart(chest, geos.box, chestMat, [0, torsoLen * 0.08, 0], [torsoW * 1.06, torsoLen * 0.44, torsoD * 1.02]);

      // Tattered zombie shirt hem / torn coat flaps
      if (isZombie) {
        const wear = config.zombification.enabled ? config.zombification.clothingWear : 0.6;
        if (wear > 0.15) {
          for (let f = 0; f < 5; f++) {
            const fx = (f - 2) * (torsoW * 0.21);
            addPart(
              spineLower,
              geos.cone,
              mats.clothingTop,
              [fx, -torsoLen * 0.06, (f % 2 === 0 ? 1 : -1) * torsoD * 0.44],
              [torsoW * 0.2, torsoLen * (0.14 + wear * 0.12), 0.03 * scaleH],
              [Math.PI, 0, (f - 2) * 0.08],
              false
            );
          }
        }
        // Subtle stylized scar/scrape accents on chest & arms
        addPart(chest, geos.box, mats.scar, [torsoW * 0.18, torsoLen * 0.1, torsoD * 0.52], [0.08 * scaleH, 0.024 * scaleH, 0.015 * scaleH], [0, 0, 0.42], false);
      }

      // Werewolf / Forest stalker shoulder ruff
      if (sp.silhouetteTag === 'werewolf' || sp.silhouetteTag === 'forest_stalker') {
        addPart(chest, geos.ico, mats.secondary, [0, torsoLen * 0.22, -0.02 * scaleH], [torsoW * 1.26, torsoLen * 0.28, torsoD * 1.18]);
      }

      // Bioluminescent chest core for luminous / multi-arm alien / floating orb
      if (
        sp.silhouetteTag === 'luminous' ||
        sp.silhouetteTag === 'alien_multiarm' ||
        sp.silhouetteTag === 'floating_orb'
      ) {
        addPart(chest, geos.ico, mats.accent, [0, torsoLen * 0.09, torsoD * 0.46], [torsoW * 0.36, torsoLen * 0.22, 0.06 * scaleH], undefined, false);
      }

      // Insectoid segmented thorax armor
      if (sp.silhouetteTag === 'insectoid') {
        addPart(chest, geos.sphere, mats.secondary, [0, torsoLen * 0.12, -0.03 * scaleH], [torsoW * 1.15, torsoLen * 0.48, torsoD * 1.18]);
      }

      addPart(neck, geos.cyl, mats.primary, [0, neckLen * 0.5, 0], [headR * 0.68, neckLen * 1.05, headR * 0.68]);
    }

    anchors.cadera.position.set(0, 0, -torsoD * 0.35);
    pelvis.add(anchors.cadera);
    anchors.torso_espalda.position.set(0, torsoLen * 0.08, -torsoD * 0.48);
    chest.add(anchors.torso_espalda);
    anchors.torso_pecho.position.set(0, torsoLen * 0.08, torsoD * 0.48);
    chest.add(anchors.torso_pecho);
    anchors.hombros.position.set(0, torsoLen * 0.22, 0);
    chest.add(anchors.hombros);
  }

  // ── 2. HEAD, SKULL, SNOUT, FACE RIG & HAIR (ZERO DOUBLE CHIN!) ────────────
  let humanFaceRig = null;
  const headW = headR * (sp.silhouetteTag === 'alien_grey' ? 2.15 : 1.92);
  const headH = headR * (sp.silhouetteTag === 'alien_grey' ? 2.38 : 2.12);
  const headD = headR * (sp.silhouetteTag === 'werewolf' || sp.silhouetteTag === 'reptilian' || sp.silhouetteTag === 'quadruped_beast' ? 2.18 : 1.94);

  if (isSkeleton) {
    const cranium = addPart(head, geos.sphere, mats.bone, [0, headH * 0.12, 0], [headW, headH * 0.82, headD]);
    registerDetachable(cranium, 0.15, -0.82, 0.28);
    // Recessed dark eye sockets
    const eyeSep = headW * 0.22 * a.eyeSpacing;
    const eyeSz = headR * 0.34 * a.eyeSize;
    addPart(head, geos.sphere, mats.eyeDark, [-eyeSep, headH * 0.1, headD * 0.42], [eyeSz, eyeSz * 0.9, eyeSz * 0.5], undefined, false);
    addPart(head, geos.sphere, mats.eyeDark, [eyeSep, headH * 0.1, headD * 0.42], [eyeSz, eyeSz * 0.9, eyeSz * 0.5], undefined, false);
    // Glowing inner eye points inside sockets
    leftEye.position.set(-eyeSep, headH * 0.1, headD * 0.46);
    rightEye.position.set(eyeSep, headH * 0.1, headD * 0.46);
    addPart(leftEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz * 0.42, eyeSz * 0.42, eyeSz * 0.42], undefined, false);
    addPart(rightEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz * 0.42, eyeSz * 0.42, eyeSz * 0.42], undefined, false);
    // Nasal cavity
    addPart(head, geos.cone, mats.eyeDark, [0, -headH * 0.04, headD * 0.46], [headR * 0.18, headR * 0.24, 0.03 * scaleH], undefined, false);
    // Clean hinged bone jaw (single mandible — never double chin!)
    jawPivot.position.set(0, -headH * 0.16, headD * 0.04);
    const snoutLen = sp.silhouetteTag === 'skeleton_canine' ? headD * 0.85 : headD * 0.56;
    addPart(jawPivot, geos.box, mats.bone, [0, -headH * 0.12, snoutLen * 0.45], [headW * 0.56 * a.jawSize, headH * 0.22, snoutLen]);
    // Upper teeth row
    addPart(head, geos.box, mats.bone, [0, -headH * 0.18, snoutLen * 0.72], [headW * 0.46, headH * 0.09, snoutLen * 0.28], undefined, false);
  } else if (sp.silhouetteTag === 'faceless') {
    // Eerie smooth pale cranial mask with subtle cheekbone contour and zero eyes/mouth
    addPart(head, geos.sphere, mats.primary, [0, headH * 0.06, 0], [headW * 0.95, headH * 1.08, headD * 0.98]);
    jawPivot.position.set(0, -headH * 0.24, headD * 0.15);
  } else if (
    sp.silhouetteTag === 'werewolf' ||
    sp.silhouetteTag === 'quadruped_beast' ||
    sp.silhouetteTag === 'reptilian' ||
    sp.silhouetteTag === 'alien_quadruped'
  ) {
    // Beast/Predator cranium + upper snout + hinged lower jaw
    addPart(head, geos.sphere, mats.primary, [0, headH * 0.08, -headD * 0.06], [headW * 0.96, headH * 0.82, headD * 0.88]);
    const snoutLen = headD * 0.65 * a.jawSize;
    addPart(head, geos.box, mats.primary, [0, headH * 0.02, headD * 0.42], [headW * 0.52, headH * 0.34, snoutLen]);
    addPart(head, geos.sphere, mats.darkDetail, [0, headH * 0.08, headD * 0.42 + snoutLen * 0.48], [headR * 0.24, headR * 0.18, headR * 0.18], undefined, false);
    jawPivot.position.set(0, -headH * 0.12, headD * 0.24);
    addPart(jawPivot, geos.box, mats.secondary, [0, -headH * 0.06, snoutLen * 0.42], [headW * 0.44 * a.jawSize, headH * 0.18, snoutLen * 0.88]);

    const eyeSep = headW * 0.27 * a.eyeSpacing;
    const eyeSz = headR * 0.32 * a.eyeSize;
    leftEye.position.set(-eyeSep, headH * 0.18, headD * 0.35);
    rightEye.position.set(eyeSep, headH * 0.18, headD * 0.35);
    addPart(leftEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz, eyeSz * 0.85, eyeSz * 0.8], undefined, false);
    addPart(rightEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz, eyeSz * 0.85, eyeSz * 0.8], undefined, false);
    addPart(leftEye, geos.sphere, mats.eyeDark, [0, 0, eyeSz * 0.44], [eyeSz * 0.28, eyeSz * 0.68, eyeSz * 0.2], undefined, false);
    addPart(rightEye, geos.sphere, mats.eyeDark, [0, 0, eyeSz * 0.44], [eyeSz * 0.28, eyeSz * 0.68, eyeSz * 0.2], undefined, false);
  } else if (sp.silhouetteTag === 'alien_grey' || sp.silhouetteTag === 'alien_multiarm') {
    // Classic teardrop alien cranium + large tilted almond eyes!
    addPart(head, geos.sphere, mats.primary, [0, headH * 0.16, -headD * 0.04], [headW * 1.05, headH * 0.92, headD * 1.06]);
    addPart(head, geos.cone, mats.primary, [0, -headH * 0.16, headD * 0.08], [headW * 0.62, headH * 0.56, headD * 0.62], [Math.PI, 0, 0]);
    const eyeSep = headW * 0.24 * a.eyeSpacing;
    const eyeSz = headR * 0.46 * a.eyeSize;
    leftEye.position.set(-eyeSep, headH * 0.02, headD * 0.43);
    rightEye.position.set(eyeSep, headH * 0.02, headD * 0.43);
    addPart(leftEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz * 1.15, eyeSz * 0.68, eyeSz * 0.35], [0, -0.24, -0.32], false);
    addPart(rightEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz * 1.15, eyeSz * 0.68, eyeSz * 0.35], [0, 0.24, 0.32], false);
    jawPivot.position.set(0, -headH * 0.22, headD * 0.2);
  } else if (sp.silhouetteTag === 'shadow' || sp.silhouetteTag === 'luminous' || sp.silhouetteTag === 'floating_orb' || sp.silhouetteTag === 'forest_stalker' || sp.silhouetteTag === 'insectoid') {
    // Non-humanoid stylized supernatural/forest/insectoid head with glowing eyes
    addPart(head, geos.sphere, mats.primary, [0, headH * 0.08, 0], [headW * 0.92, headH * 1.02, headD * 0.94]);
    const eyeSep = headW * 0.23 * a.eyeSpacing;
    const eyeSz = headR * 0.32 * a.eyeSize;
    leftEye.position.set(-eyeSep, headH * 0.12, headD * 0.42);
    rightEye.position.set(eyeSep, headH * 0.12, headD * 0.42);
    addPart(leftEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz * 1.2, eyeSz * 0.62, eyeSz * 0.45], [0, 0, -0.18], false);
    addPart(rightEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz * 1.2, eyeSz * 0.62, eyeSz * 0.45], [0, 0, 0.18], false);
    jawPivot.position.set(0, -headH * 0.18, headD * 0.24);
    if (sp.silhouetteTag === 'forest_stalker' || sp.silhouetteTag === 'insectoid') {
      addPart(jawPivot, geos.box, mats.secondary, [0, -headH * 0.06, headD * 0.14], [headW * 0.42 * a.jawSize, headH * 0.16, headD * 0.36]);
    }
  } else {
    // Humanoid creature / Zombie / Infected / Ghost / Mutant / Giant —
    // Reuses clean Facial Animation Engine 1.0 rig (ZERO double chin!)
    addPart(head, geos.smoothSphere, mats.primary, [0, 0, 0], [headW, headH, headD]);

    // Dark circles under eyes for zombies/infected
    if (isZombie && config.zombification.darkCircles > 0.1) {
      const dcMat = new THREE.MeshBasicMaterial({
        color: '#342c33',
        transparent: true,
        opacity: Math.min(0.42, config.zombification.darkCircles * 0.42),
        depthWrite: false,
      });
      extraDisposables.push(dcMat);
      const sep = headW * 0.21 * a.eyeSpacing;
      addPart(head, geos.sphere, dcMat, [-sep, headH * 0.03, headD * 0.44], [headR * 0.34, headR * 0.2, 0.012 * scaleH], undefined, false);
      addPart(head, geos.sphere, dcMat, [sep, headH * 0.03, headD * 0.44], [headR * 0.34, headR * 0.2, 0.012 * scaleH], undefined, false);
    }

    if (config.face.useHumanoidFaceRig) {
      const faceMatMap = new Map<string, THREE.MeshStandardMaterial>();
      const getFaceMat = (hex: string) => {
        const key = hex.toLowerCase();
        if (key === config.material.primaryColor.toLowerCase()) return mats.primary;
        if (key === config.material.eyeColor.toLowerCase()) return mats.eye;
        let existing = faceMatMap.get(key);
        if (!existing) {
          existing = new THREE.MeshStandardMaterial({
            color: new THREE.Color(hex),
            roughness: 0.72,
          });
          faceMatMap.set(key, existing);
          extraDisposables.push(existing);
        }
        return existing;
      };

      humanFaceRig = buildAnimaArticulatedFaceRig(head, {
        headW,
        headH,
        headD,
        faceFrontZ: headD * 0.46,
        skinColor: config.material.primaryColor,
        eyeColor: config.material.eyeColor,
        browColor: zSnap?.hairColor ?? config.material.secondaryColor,
        scleraColor:
          config.zombification.enabled && config.zombification.eyeAppearance === 'inyectado'
            ? '#ebd0ce'
            : config.zombification.enabled && config.zombification.eyeAppearance === 'turbio'
              ? '#cfd6c5'
              : '#f6f4ef',
        eyeSize: a.eyeSize,
        eyeSpacing: a.eyeSpacing,
        jawWidth: a.jawSize,
        getToonMaterial: getFaceMat,
        castShadow: false,
      });
    } else {
      const eyeSep = headW * 0.22 * a.eyeSpacing;
      const eyeSz = headR * 0.28 * a.eyeSize;
      leftEye.position.set(-eyeSep, headH * 0.08, headD * 0.46);
      rightEye.position.set(eyeSep, headH * 0.08, headD * 0.46);
      addPart(leftEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz, eyeSz, eyeSz * 0.6], undefined, false);
      addPart(rightEye, geos.sphere, mats.eye, [0, 0, 0], [eyeSz, eyeSz, eyeSz * 0.6], undefined, false);
    }

    // Preserved hair silhouette for zombified human copies!
    if (zSnap && zSnap.hairStyle !== 'calvo') {
      addPart(head, geos.sphere, mats.hair, [0, headH * 0.22, -headD * 0.08], [headW * 1.07, headH * 0.66, headD * 1.06]);
      if (zSnap.hairStyle === 'largo_lacio' || zSnap.hairStyle === 'largo_ondulado') {
        addPart(head, geos.box, mats.hair, [0, -headH * 0.35, -headD * 0.42], [headW * 1.08, headH * 1.22, headD * 0.32]);
        addPart(head, geos.box, mats.hair, [-headW * 0.48, -headH * 0.25, 0.02], [headW * 0.22, headH * 0.96, headD * 0.42]);
        addPart(head, geos.box, mats.hair, [headW * 0.48, -headH * 0.25, 0.02], [headW * 0.22, headH * 0.96, headD * 0.42]);
      } else if (zSnap.hairStyle === 'mono' || zSnap.hairStyle === 'coleta') {
        addPart(head, geos.sphere, mats.hair, [0, headH * 0.16, -headD * 0.56], [headR * 0.82, headR * 0.82, headR * 0.82]);
      }
    }
    jawPivot.position.set(0, -headH * 0.22, headD * 0.18);
  }

  anchors.cabeza.position.set(0, headH * 0.2, 0);
  head.add(anchors.cabeza);
  anchors.mandibula.position.set(0, -headH * 0.14, headD * 0.34);
  jawPivot.add(anchors.mandibula);

  // ── 3. LIMBS BY TEMPLATE ───────────────────────────────────────────────────
  const buildLimbChain = (
    parent: THREE.Object3D,
    pos: [number, number, number],
    upperLen: number,
    lowerLen: number,
    thickness: number,
    upperMat: THREE.Material,
    lowerMat: THREE.Material,
    endMat: THREE.Material,
    side: -1 | 1,
    index: number,
    isArm: boolean
  ): LimbJointChain => {
    const hipOrShoulder = new THREE.Group();
    hipOrShoulder.position.set(pos[0], pos[1], pos[2]);
    parent.add(hipOrShoulder);

    const kneeOrElbow = new THREE.Group();
    kneeOrElbow.position.set(0, -upperLen, 0);
    hipOrShoulder.add(kneeOrElbow);

    const endEffector = new THREE.Group();
    endEffector.position.set(0, -lowerLen, 0);
    kneeOrElbow.add(endEffector);

    if (isSkeleton) {
      const upperBone = addPart(hipOrShoulder, geos.cyl, mats.bone, [0, -upperLen * 0.5, 0], [thickness * 0.56, upperLen, thickness * 0.56]);
      addPart(hipOrShoulder, geos.sphere, mats.bone, [0, 0, 0], [thickness * 0.82, thickness * 0.82, thickness * 0.82]);
      const lowerBone = addPart(kneeOrElbow, geos.cyl, mats.bone, [0, -lowerLen * 0.5, 0], [thickness * 0.48, lowerLen, thickness * 0.48]);
      addPart(kneeOrElbow, geos.sphere, mats.bone, [0, 0, 0], [thickness * 0.72, thickness * 0.72, thickness * 0.72]);
      registerDetachable(upperBone, side * 0.45, -0.4, 0.25);
      registerDetachable(lowerBone, side * 0.65, -0.62, -0.18);
    } else {
      addPart(hipOrShoulder, geos.cyl, upperMat, [0, -upperLen * 0.5, 0], [thickness, upperLen, thickness]);
      addPart(kneeOrElbow, geos.cyl, lowerMat, [0, -lowerLen * 0.5, 0], [thickness * 0.84, lowerLen, thickness * 0.84]);
    }

    if (isArm) {
      const fingerLen = 0.08 * scaleH * a.fingerLength;
      addPart(endEffector, geos.box, endMat, [0, -fingerLen * 0.42, 0], [thickness * 0.92, fingerLen, thickness * 0.68]);
    } else {
      addPart(endEffector, geos.box, endMat, [0, -0.04 * scaleH, 0.045 * scaleH], [thickness * 1.05, 0.08 * scaleH, 0.18 * scaleH]);
    }

    return {
      hipOrShoulder,
      kneeOrElbow,
      endEffector,
      side,
      index,
      basePos: new THREE.Vector3(pos[0], pos[1], pos[2]),
    };
  };

  let leftArm: LimbJointChain | null = null;
  let rightArm: LimbJointChain | null = null;
  let leftLeg: LimbJointChain | null = null;
  let rightLeg: LimbJointChain | null = null;
  const extraLimbs: LimbJointChain[] = [];

  const armThick = 0.082 * scaleH * Math.sqrt(build);
  const legThick = 0.115 * scaleH * Math.sqrt(build);
  const armUpperMat = hasHumanClothes ? mats.clothingTop : mats.primary;
  const armLowerMat = sp.silhouetteTag === 'faceless' ? mats.clothingTop : mats.primary;
  const legMat = hasHumanClothes ? mats.clothingBottom : mats.secondary;
  const footMat = hasHumanClothes && zSnap ? mats.darkDetail : mats.secondary;

  if (isQuad) {
    // 4 quadruped legs
    const frontX = shoulderHalf * 0.86;
    const rearX = torsoW * 0.36;
    leftArm = buildLimbChain(chest, [-frontX, -torsoD * 0.25, torsoLen * 0.14], legLen * 0.52, legLen * 0.48, legThick * 0.92, mats.primary, mats.secondary, mats.darkDetail, -1, 0, false);
    rightArm = buildLimbChain(chest, [frontX, -torsoD * 0.25, torsoLen * 0.14], legLen * 0.52, legLen * 0.48, legThick * 0.92, mats.primary, mats.secondary, mats.darkDetail, 1, 1, false);
    leftLeg = buildLimbChain(pelvis, [-rearX, -torsoD * 0.2, -torsoLen * 0.24], legLen * 0.52, legLen * 0.48, legThick, mats.secondary, mats.secondary, mats.darkDetail, -1, 2, false);
    rightLeg = buildLimbChain(pelvis, [rearX, -torsoD * 0.2, -torsoLen * 0.24], legLen * 0.52, legLen * 0.48, legThick, mats.secondary, mats.secondary, mats.darkDetail, 1, 3, false);
  } else {
    // Mutant asymmetry: slightly bulkier right arm on mutant_humanoide
    const mutantBoost = sp.silhouetteTag === 'mutant' ? 1.28 : 1.0;
    leftArm = buildLimbChain(chest, [-shoulderHalf, torsoLen * 0.2, 0], armLen * 0.5, armLen * 0.5, armThick, armUpperMat, armLowerMat, mats.primary, -1, 0, true);
    rightArm = buildLimbChain(chest, [shoulderHalf, torsoLen * 0.2, 0], armLen * 0.5 * mutantBoost, armLen * 0.5 * mutantBoost, armThick * mutantBoost, armUpperMat, armLowerMat, mats.primary, 1, 1, true);

    if (!isFloat && !isSerp) {
      const hipX = torsoW * 0.26;
      leftLeg = buildLimbChain(pelvis, [-hipX, -0.04 * scaleH, 0], legLen * 0.52, legLen * 0.48, legThick, legMat, legMat, footMat, -1, 2, false);
      rightLeg = buildLimbChain(pelvis, [hipX, -0.04 * scaleH, 0], legLen * 0.52, legLen * 0.48, legThick, legMat, legMat, footMat, 1, 3, false);
    }

    // Hexapod / Multi-limbed extra pair of articulated arms!
    if (isHex) {
      extraLimbs.push(
        buildLimbChain(spineLower, [-shoulderHalf * 0.92, torsoLen * 0.24, 0.02], armLen * 0.46, armLen * 0.46, armThick * 0.85, mats.secondary, mats.primary, mats.accent, -1, 4, true),
        buildLimbChain(spineLower, [shoulderHalf * 0.92, torsoLen * 0.24, 0.02], armLen * 0.46, armLen * 0.46, armThick * 0.85, mats.secondary, mats.primary, mats.accent, 1, 5, true)
      );
    }
  }

  // Mount hand & arm anchors properly
  if (rightArm) {
    rightArm.endEffector.add(anchors.manos);
    rightArm.kneeOrElbow.add(anchors.brazos);
  } else {
    chest.add(anchors.manos, anchors.brazos);
  }

  // ── 4. INTEGRATED WINGS (ALADO TEMPLATE) ───────────────────────────────────
  let wingLeft: WingJointPair | null = null;
  let wingRight: WingJointPair | null = null;
  if (isWinged) {
    const buildWing = (side: -1 | 1): WingJointPair => {
      const inner = new THREE.Group();
      inner.position.set(side * shoulderHalf * 0.6, torsoLen * 0.18, -torsoD * 0.48);
      chest.add(inner);
      addPart(inner, geos.box, mats.secondary, [side * 0.26 * scaleH, 0.08 * scaleH, 0], [0.54 * scaleH, 0.34 * scaleH, 0.03 * scaleH]);
      const outer = new THREE.Group();
      outer.position.set(side * 0.5 * scaleH, 0.1 * scaleH, 0);
      inner.add(outer);
      addPart(outer, geos.cone, mats.accent, [side * 0.28 * scaleH, -0.02 * scaleH, 0], [0.36 * scaleH, 0.62 * scaleH, 0.025 * scaleH], [0, 0, -side * Math.PI * 0.52]);
      return { inner, outer, side };
    };
    wingLeft = buildWing(-1);
    wingRight = buildWing(1);
  }

  // ── 5. TAIL / SERPENTINE BODY CHAIN ────────────────────────────────────────
  const tailSegments: THREE.Group[] = [];
  const effectiveTailLen = isSerp ? Math.max(1.5, a.tailLength + 1.2) : a.tailLength;
  if (effectiveTailLen > 0.08) {
    const segCount = isSerp ? 8 : 5;
    let parentNode: THREE.Object3D = pelvis;
    for (let i = 0; i < segCount; i++) {
      const seg = new THREE.Group();
      const segLen = (effectiveTailLen * 0.22 * scaleH);
      seg.position.set(
        0,
        i === 0 ? (isSerp ? -0.08 * scaleH : -0.02 * scaleH) : 0,
        i === 0 ? -torsoD * 0.45 : -segLen * 0.88
      );
      parentNode.add(seg);
      const taper = Math.max(0.24, 1 - (i / segCount) * 0.72);
      const r = (isSerp ? torsoW * 0.42 : 0.095 * scaleH) * taper;
      addPart(seg, geos.sphere, isSkeleton ? mats.bone : i % 2 === 0 ? mats.primary : mats.secondary, [0, 0, -segLen * 0.44], [r * 1.15, r, segLen * 1.15]);
      tailSegments.push(seg);
      parentNode = seg;
    }
  }

  // ── 6. FLOATING SHROUD & ORBITING RINGS (FLOTANTE TEMPLATE) ────────────────
  const cloakSegments: THREE.Group[] = [];
  const floatingRings: THREE.Group[] = [];
  if (isFloat) {
    const tailCount = 5;
    for (let i = 0; i < tailCount; i++) {
      const ang = (i / tailCount) * Math.PI * 2;
      const strip = new THREE.Group();
      strip.position.set(Math.cos(ang) * torsoW * 0.34, -torsoLen * 0.06, Math.sin(ang) * torsoD * 0.36);
      pelvis.add(strip);
      addPart(strip, geos.cone, i % 2 === 0 ? mats.primary : mats.secondary, [0, -0.34 * scaleH, 0], [torsoW * 0.46, 0.74 * scaleH, torsoD * 0.42], [Math.PI, 0, 0]);
      cloakSegments.push(strip);
    }
    if (sp.silhouetteTag === 'floating_orb' || sp.silhouetteTag === 'luminous') {
      for (let r = 0; r < 2; r++) {
        const ringHolder = new THREE.Group();
        ringHolder.position.set(0, torsoLen * 0.22, 0);
        chest.add(ringHolder);
        addPart(ringHolder, geos.ring, mats.accent, [0, 0, 0], [(0.55 + r * 0.22) * scaleH, (0.55 + r * 0.22) * scaleH, 0.06 * scaleH], [Math.PI * 0.35 + r * 0.4, 0, 0], false);
        floatingRings.push(ringHolder);
      }
    }
  }

  // ── 7. LIGHTWEIGHT INSTANCED VFX RIG (iPhone 11 Safari friendly!) ──────────
  const vfxRoot = new THREE.Group();
  vfxRoot.name = 'CreatureVfxRoot';
  root.add(vfxRoot);

  const qLimits = CREATURE_QUALITY_LIMITS[config.vfx.quality];
  const smokeCount = Math.max(6, Math.round(qLimits.maxParticles * 0.45));
  const particleCount = qLimits.maxParticles;

  const smokeInst = new THREE.InstancedMesh(geos.ico, mats.vfxSmoke, smokeCount);
  smokeInst.frustumCulled = false;
  vfxRoot.add(smokeInst);

  const particleInst = new THREE.InstancedMesh(geos.sphere, mats.vfxParticle, particleCount);
  particleInst.frustumCulled = false;
  vfxRoot.add(particleInst);

  const mistRing = new THREE.Mesh(geos.ring, mats.vfxMist);
  mistRing.rotation.x = Math.PI / 2;
  mistRing.position.y = 0.14;
  mistRing.scale.set(1.6 * scaleH, 1.6 * scaleH, 1.8);
  vfxRoot.add(mistRing);

  const trailCount = qLimits.trailSegments;
  const trailInst = new THREE.InstancedMesh(geos.cone, mats.vfxSmoke, trailCount);
  trailInst.frustumCulled = false;
  vfxRoot.add(trailInst);

  const rig: CreatureRigJoints = {
    template: config.template,
    root,
    pelvis,
    spineLower,
    spineUpper,
    chest,
    neck,
    head,
    jawPivot,
    leftEye,
    rightEye,
    leftEyelid,
    rightEyelid,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    extraLimbs,
    wingLeft,
    wingRight,
    tailSegments,
    cloakSegments,
    floatingRings,
    skeletonDetachables,
    anchors,
    attachmentRoots: [],
    humanFaceRig,
    vfxRoot,
    pelvisRestY,
    headWorldHeight: pelvisRestY + torsoLen + neckLen + headR,
  };

  // Mount all modular anatomical attachments directly onto joint anchors
  const mountedAtts = mountCreatureAttachments(rig, config, castShadow);
  extraDisposables.push(...mountedAtts.disposables);

  let currentOutline = outlineEnabledInit;
  const setOutline = (enabled: boolean) => {
    currentOutline = enabled;
    for (const m of outlineMeshes) m.visible = enabled;
  };

  const evaluateAtTime = (timeSec: number, liveConfig?: CreatureConfig) => {
    const cfg = liveConfig ?? config;
    const transform = evaluateTransformationAtTime(cfg, timeSec);
    const behavior = evaluateCreatureBehaviorAtTime(cfg.behavior, timeSec, cfg.anatomy.heightMeters);
    const pose = evaluateCreaturePoseAtTime(cfg, cfg.animation.animationId, timeSec, behavior, transform);

    applyCreaturePoseToRig(rig, cfg, pose, behavior, transform, timeSec);

    const pulseWave = Math.sin(timeSec * 3.4);
    mats.applyLiveTransform(cfg, transform, pose.alphaMultiplier, pulseWave);

    // Update contact shadow position to follow creature smoothly on ground
    contactShadow.position.x = behavior.offsetX;
    contactShadow.position.z = behavior.offsetZ;

    // Update lightweight InstancedMesh VFX (zero allocations!)
    const smokeCh = cfg.vfx.channels.humo_oscuro;
    const mistCh = cfg.vfx.channels.niebla;
    const partCh = cfg.vfx.channels.particulas_flotantes;
    const trailCh = cfg.vfx.channels.rastros_espectrales;

    const smokeStrength = Math.max(
      smokeCh.enabled ? smokeCh.intensity : 0,
      transform.veilSmokeBoost
    );
    smokeInst.visible = smokeStrength > 0.02;
    if (smokeInst.visible) {
      mats.vfxSmoke.opacity = Math.min(0.55, smokeStrength * 0.42);
      for (let i = 0; i < smokeCount; i++) {
        const cycle = ((timeSec * 0.42 + i / smokeCount) % 1 + 1) % 1;
        const angle = i * 2.3999 + timeSec * 0.5;
        const radius = (0.28 + cycle * 0.55) * scaleH;
        const s = (0.14 + Math.sin(cycle * Math.PI) * 0.26) * scaleH * smokeStrength;
        _vfxDummy.position.set(
          Math.cos(angle) * radius,
          0.18 + cycle * cfg.anatomy.heightMeters * 0.92,
          Math.sin(angle) * radius
        );
        _vfxDummy.scale.setScalar(s);
        _vfxDummy.rotation.set(timeSec * 0.4 + i, i, 0);
        _vfxDummy.updateMatrix();
        smokeInst.setMatrixAt(i, _vfxDummy.matrix);
      }
      smokeInst.instanceMatrix.needsUpdate = true;
    }

    mistRing.visible = mistCh.enabled && mistCh.intensity > 0.02;
    if (mistRing.visible) {
      mats.vfxMist.opacity = mistCh.intensity * 0.3;
      const spread = (1.35 + Math.sin(timeSec * 1.1) * 0.18) * scaleH;
      mistRing.scale.set(spread, spread, 1.5);
      mistRing.rotation.z = timeSec * 0.22;
    }

    particleInst.visible = partCh.enabled && partCh.intensity > 0.02;
    if (particleInst.visible) {
      mats.vfxParticle.opacity = Math.min(0.9, partCh.intensity * 0.85);
      for (let i = 0; i < particleCount; i++) {
        const cycle = ((timeSec * 0.55 + i / particleCount) % 1 + 1) % 1;
        const ang = i * 1.618 * Math.PI + timeSec * 0.9;
        const rad = (0.24 + (i % 4) * 0.16) * scaleH;
        const ps = (0.022 + Math.sin(cycle * Math.PI) * 0.032) * scaleH;
        _vfxDummy.position.set(
          Math.cos(ang) * rad,
          0.12 + cycle * cfg.anatomy.heightMeters * 1.12,
          Math.sin(ang) * rad
        );
        _vfxDummy.scale.setScalar(ps);
        _vfxDummy.rotation.set(0, 0, 0);
        _vfxDummy.updateMatrix();
        particleInst.setMatrixAt(i, _vfxDummy.matrix);
      }
      particleInst.instanceMatrix.needsUpdate = true;
    }

    trailInst.visible = trailCh.enabled && trailCh.intensity > 0.02;
    if (trailInst.visible) {
      for (let i = 0; i < trailCount; i++) {
        const lag = (i + 1) * 0.24;
        _vfxDummy.position.set(
          Math.sin(timeSec * 2 - i) * 0.09,
          pelvisRestY * 0.95,
          -lag * scaleH
        );
        const s = Math.max(0.2, 0.65 - i * 0.12) * scaleH * trailCh.intensity;
        _vfxDummy.scale.set(s * 0.6, s * 1.45, s * 0.4);
        _vfxDummy.rotation.set(0, 0, 0);
        _vfxDummy.updateMatrix();
        trailInst.setMatrixAt(i, _vfxDummy.matrix);
      }
      trailInst.instanceMatrix.needsUpdate = true;
    }
  };

  // Initial evaluation at t = 0
  evaluateAtTime(0, config);

  const getHeadWorldPosition = (out: THREE.Vector3): THREE.Vector3 => {
    head.getWorldPosition(out);
    return out;
  };

  const dispose = () => {
    mats.dispose();
    for (const d of extraDisposables) d.dispose();
  };

  return {
    group,
    rig,
    materials: mats,
    setOutline,
    evaluateAtTime,
    getHeadWorldPosition,
    dispose,
  };
}

/**
 * Adapter so saved creatures plug seamlessly into ANIMA's Cast (Elenco) & Scenarios (Casa / El Último Tren)!
 */
export function createCreatureCharacterHandleFromConfig(
  config: CreatureConfig,
  options?: AnimaCharacterOptions
): AnimaCharacterHandle {
  const descriptor = buildCreatureDescriptor(config);
  const rigHandle = createCreatureRig(config, {
    outline: options?.outline ?? true,
    castShadow: options?.castShadow ?? true,
  });

  let activeAnim: CreatureAnimationId = config.animation.animationId;
  const runtimeCfg: CreatureConfig = {
    ...config,
    animation: { ...config.animation },
    behavior: { ...config.behavior, mode: 'ninguno' }, // Stay at scenario anchor in Casa / Elenco
  };

  const setAction = (action: AnimaActionId) => {
    if (action === 'idle') {
      activeAnim = config.animation.animationId;
    } else if (action === 'walk') {
      activeAnim = 'caminar_lento';
    } else if (action === 'run') {
      activeAnim = 'correr';
    } else {
      activeAnim = action as CreatureAnimationId;
    }
    runtimeCfg.animation.animationId = activeAnim;
  };

  if (options?.action) {
    setAction(options.action);
  }

  return {
    id: config.id,
    descriptor,
    group: rigHandle.group,
    setAction,
    setOutline: rigHandle.setOutline,
    getHeadWorldPosition: rigHandle.getHeadWorldPosition,
    update: (timeSec: number) => {
      rigHandle.evaluateAtTime(timeSec, runtimeCfg);
    },
    dispose: rigHandle.dispose,
  };
}
