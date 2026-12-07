import * as THREE from 'three';
import type {
  AnimaActionId,
  AnimaCharacterDescriptor,
} from '../characters/animaCharactersData';
import type {
  AnimaCharacterHandle,
  AnimaCharacterOptions,
} from '../characters/AnimaCharacterBuilder';
import { findArthropodSpecies } from './ArthropodCatalog';
import {
  buildArthropodDescriptor,
  computeArthropodRealDimensions,
  resolveCompatibleArthropodAnimation,
  type ArthropodAnimationId,
  type ArthropodConfig,
  type ArthropodEnvironmentPropId,
  type ArthropodSurfaceId,
} from './ArthropodConfig';
import { createArthropodMaterialSet } from './ArthropodMaterials';
import {
  addToonMeshWithOutline,
  attachJointMarker,
  type ArthropodElytronJoint,
  type ArthropodLegJoints,
  type ArthropodPincerJoint,
  type ArthropodRigHandle,
  type ArthropodRigStructure,
  type ArthropodSegmentJoint,
  type ArthropodWingJoint,
} from './ArthropodRig';
import { evaluateArthropodRigAtTime } from './ArthropodAnimations';

// Shared low-poly geometry pool (reused across all rigs for iPhone 11 Safari performance)
const GEO_SPHERE = new THREE.SphereGeometry(0.5, 11, 8);
const GEO_SPHERE_HI = new THREE.SphereGeometry(0.5, 14, 10);
const GEO_CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const GEO_CONE = new THREE.ConeGeometry(0.5, 1, 7);
const GEO_CAPSULE = new THREE.CapsuleGeometry(0.5, 0.6, 4, 8);

function createWingBladeGeometry(
  style: 'membranous' | 'butterfly_fore' | 'butterfly_hind' | 'moth' | 'dragonfly'
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (style === 'butterfly_fore') {
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.22, 0.34, 0.78, 0.42, 1.0, 0.16);
    shape.bezierCurveTo(0.95, -0.1, 0.62, -0.26, 0.12, -0.18);
    shape.closePath();
  } else if (style === 'butterfly_hind') {
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.25, 0.12, 0.72, 0.06, 0.76, -0.22);
    shape.bezierCurveTo(0.68, -0.46, 0.25, -0.48, 0.04, -0.2);
    shape.closePath();
  } else if (style === 'moth') {
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.25, 0.28, 0.85, 0.26, 0.96, 0.02);
    shape.bezierCurveTo(0.86, -0.22, 0.45, -0.34, 0.04, -0.16);
    shape.closePath();
  } else if (style === 'dragonfly') {
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.32, 0.11, 0.82, 0.12, 1.0, 0.03);
    shape.bezierCurveTo(0.96, -0.07, 0.45, -0.11, 0, -0.04);
    shape.closePath();
  } else {
    // Bee / wasp / fly / mosquito / beetle hindwing oval membrane
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.24, 0.22, 0.82, 0.24, 1.0, 0.04);
    shape.bezierCurveTo(0.88, -0.16, 0.36, -0.2, 0, -0.05);
    shape.closePath();
  }
  const geo = new THREE.ShapeGeometry(shape, 10);
  // Normalize UVs into [0..1] for procedural CanvasTexture wing patterns
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const w = Math.max(0.001, bb.max.x - bb.min.x);
  const h = Math.max(0.001, bb.max.y - bb.min.y);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) - bb.min.x) / w;
    uvs[i * 2 + 1] = (pos.getY(i) - bb.min.y) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  // Lay wing flat in XZ plane (+X outward from root)
  geo.rotateX(-Math.PI / 2);
  return geo;
}

const WING_GEOS = {
  membranous: createWingBladeGeometry('membranous'),
  butterfly_fore: createWingBladeGeometry('butterfly_fore'),
  butterfly_hind: createWingBladeGeometry('butterfly_hind'),
  moth: createWingBladeGeometry('moth'),
  dragonfly: createWingBladeGeometry('dragonfly'),
};

const WING_BLUR_FAN_GEO = (() => {
  const g = new THREE.CircleGeometry(0.45, 12, -0.45, 0.9);
  g.rotateX(-Math.PI / 2);
  return g;
})();

function buildJointedLeg(params: {
  parent: THREE.Object3D;
  side: -1 | 1;
  index: number;
  attachPos: [number, number, number];
  restCoxaYaw: number;
  femurLen: number;
  tibiaLen: number;
  thickness: number;
  restFemurPitch: number;
  restTibiaPitch: number;
  limbMat: THREE.Material;
  accentMat: THREE.Material;
  inkMat: THREE.Material;
  outlineMeshes: THREE.Mesh[];
  jointMarkers: THREE.Mesh[];
  isForeleg?: boolean;
  isHindJumping?: boolean;
  isProleg?: boolean;
  segmentIndex?: number;
  castShadow?: boolean;
}): ArthropodLegJoints {
  const {
    parent,
    side,
    index,
    attachPos,
    restCoxaYaw,
    femurLen,
    tibiaLen,
    thickness,
    restFemurPitch,
    restTibiaPitch,
    limbMat,
    accentMat,
    inkMat,
    outlineMeshes,
    jointMarkers,
    isForeleg,
    isHindJumping,
    isProleg,
    segmentIndex,
    castShadow,
  } = params;

  const coxaPivot = new THREE.Group();
  coxaPivot.position.set(...attachPos);
  coxaPivot.rotation.y = restCoxaYaw;
  parent.add(coxaPivot);
  attachJointMarker(coxaPivot, jointMarkers, 0.75);

  const femurPivot = new THREE.Group();
  femurPivot.rotation.z = side * restFemurPitch;
  coxaPivot.add(femurPivot);

  const femurRadius = isHindJumping ? thickness * 1.95 : thickness;
  addToonMeshWithOutline(
    femurPivot,
    isHindJumping ? GEO_SPHERE : GEO_CAPSULE,
    isHindJumping ? accentMat : limbMat,
    inkMat,
    outlineMeshes,
    {
      position: [side * femurLen * 0.5, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      scale: isHindJumping
        ? [femurRadius * 1.9, femurLen * 1.05, femurRadius * 1.35]
        : [femurRadius, femurLen * 0.72, femurRadius],
      castShadow,
    }
  );

  const tibiaPivot = new THREE.Group();
  tibiaPivot.position.set(side * femurLen, 0, 0);
  tibiaPivot.rotation.z = side * restTibiaPitch;
  femurPivot.add(tibiaPivot);
  attachJointMarker(tibiaPivot, jointMarkers, 0.6);

  if (!isProleg) {
    addToonMeshWithOutline(tibiaPivot, GEO_CAPSULE, limbMat, inkMat, outlineMeshes, {
      position: [side * tibiaLen * 0.5, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      scale: [thickness * 0.76, tibiaLen * 0.76, thickness * 0.76],
      castShadow,
    });
    // Tiny tarsal foot tip for grounded readability
    addToonMeshWithOutline(tibiaPivot, GEO_SPHERE, accentMat, inkMat, outlineMeshes, {
      position: [side * tibiaLen, 0, 0],
      scale: [thickness * 1.05, thickness * 0.7, thickness * 1.05],
      skipOutline: true,
    });
  }

  return {
    side,
    index,
    isForeleg,
    isHindJumping,
    isProleg,
    coxaPivot,
    femurPivot,
    tibiaPivot,
    restCoxaYaw,
    restFemurPitch,
    restTibiaPitch,
    segmentIndex,
  };
}

/**
 * Builds a complete, silhouette-distinct procedural 3D arthropod rig for any of the 21 species.
 */
export function createArthropodRig(
  config: ArthropodConfig,
  options?: { outline?: boolean; castShadow?: boolean }
): ArthropodRigHandle {
  const sp = findArthropodSpecies(config.species);
  const anat = config.anatomy;
  const mats = createArthropodMaterialSet(config, sp.wingKind);
  const castShadow = Boolean(options?.castShadow);

  const root = new THREE.Group();
  root.name = `arthropod_root_${sp.id}`;

  const surfaceAnchor = new THREE.Group();
  surfaceAnchor.name = 'surface_anchor';
  root.add(surfaceAnchor);

  // Scale container converts normalized modeling space (~0.50m comfortable rig dimensions)
  // into true real-world relative meters (preserving authentic proportions between species & props!)
  const realDims = computeArthropodRealDimensions(config);
  const baseRigSpan = 0.5;
  const realScaleFactor = Math.max(0.018, realDims.realLengthMeters / baseRigSpan);
  const scaleContainer = new THREE.Group();
  scaleContainer.scale.setScalar(realScaleFactor);
  surfaceAnchor.add(scaleContainer);

  const bodyRoot = new THREE.Group();
  bodyRoot.name = 'body_root';
  scaleContainer.add(bodyRoot);

  const thoraxGroup = new THREE.Group();
  thoraxGroup.name = 'thorax';
  bodyRoot.add(thoraxGroup);

  const headPivot = new THREE.Group();
  headPivot.name = 'head';
  thoraxGroup.add(headPivot);

  const abdomenPivot = new THREE.Group();
  abdomenPivot.name = 'abdomen';
  thoraxGroup.add(abdomenPivot);

  const outlineMeshes: THREE.Mesh[] = [];
  const jointMarkers: THREE.Mesh[] = [];
  const detailMeshes: THREE.Object3D[] = [];
  const legs: ArthropodLegJoints[] = [];
  const wings: ArthropodWingJoint[] = [];
  const elytra: ArthropodElytronJoint[] = [];
  const pincers: ArthropodPincerJoint[] = [];
  const metasomaSegments: THREE.Group[] = [];
  const bodySegments: ArthropodSegmentJoint[] = [];

  let leftAntenna: THREE.Group | undefined;
  let rightAntenna: THREE.Group | undefined;
  let leftMandible: THREE.Group | undefined;
  let rightMandible: THREE.Group | undefined;
  let carriedLeafProp: THREE.Group | undefined;
  let silkThreadMesh: THREE.Mesh | undefined;

  attachJointMarker(bodyRoot, jointMarkers, 1.0);
  attachJointMarker(headPivot, jointMarkers, 0.85);
  attachJointMarker(abdomenPivot, jointMarkers, 0.85);

  const bLen = anat.bodyLength;
  const bWid = anat.bodyWidth;
  const hSz = anat.headSize;
  const abdSz = anat.abdomenSize;
  const legLenMul = anat.legLength;
  const limbThick = 0.022 * anat.limbThickness;
  const antLenMul = anat.antennaLength;
  const eyeMul = anat.eyeSize;
  const wingMul = anat.wingSpan;
  const segLenMul = anat.segmentLength;

  let standingHeight = 0.13;
  let previewRadius = 0.34;

  // =========================================================================
  // 1. INSECTS (14 species — distinct per-species silhouettes!)
  // =========================================================================
  if (sp.group === 'insect') {
    const isMantis = sp.id === 'mantis_religiosa';
    const isBeetle = sp.id === 'escarabajo';
    const isLadybug = sp.id === 'catarina';
    const isAnt = sp.id === 'hormiga';
    const isRoach = sp.id === 'cucaracha';
    const isDragonfly = sp.id === 'libelula';
    const isButterfly = sp.id === 'mariposa_monarca';
    const isMoth = sp.id === 'polilla';
    const isMosquito = sp.id === 'mosquito';
    const isWasp = sp.id === 'avispa';
    const isBee = sp.id === 'abeja';
    const isFly = sp.id === 'mosca';
    const isHopper = sp.id === 'saltamontes' || sp.id === 'grillo';

    // --- Thorax ---
    const thoraxW =
      (isLadybug ? 0.16 : isBeetle ? 0.17 : isBee || isMoth ? 0.14 : isMantis || isMosquito ? 0.075 : 0.115) * bWid;
    const thoraxH =
      (isLadybug ? 0.1 : isRoach ? 0.055 : isMantis ? 0.07 : isBee || isFly ? 0.125 : 0.1) * bWid;
    const thoraxL =
      (isMantis ? 0.24 : isDragonfly ? 0.14 : isLadybug ? 0.1 : isAnt ? 0.15 : 0.16) * bLen;

    addToonMeshWithOutline(thoraxGroup, GEO_SPHERE_HI, mats.primary, mats.ink, outlineMeshes, {
      scale: [thoraxW, thoraxH, thoraxL],
      castShadow,
    });

    if (isMantis) {
      // Iconic elongated slender mantis prothorax angled upward!
      const proNeck = new THREE.Group();
      proNeck.position.set(0, 0.04, thoraxL * 0.36);
      proNeck.rotation.x = -0.58;
      thoraxGroup.add(proNeck);
      addToonMeshWithOutline(proNeck, GEO_CAPSULE, mats.primary, mats.ink, outlineMeshes, {
        position: [0, 0, 0.12 * bLen],
        rotation: [Math.PI / 2, 0, 0],
        scale: [0.036 * bWid, 0.18 * bLen, 0.034 * bWid],
        castShadow,
      });
      headPivot.position.set(0, 0.17 * bLen, thoraxL * 0.36 + 0.19 * bLen);
    } else if (isRoach) {
      // Flat oval pronotum shield overhanging head
      addToonMeshWithOutline(thoraxGroup, GEO_SPHERE, mats.secondary, mats.ink, outlineMeshes, {
        position: [0, 0.02, thoraxL * 0.42],
        scale: [thoraxW * 1.28, 0.035, 0.12 * bLen],
        castShadow,
      });
      headPivot.position.set(0, -0.005, thoraxL * 0.56);
    } else if (isBeetle) {
      // Armored pronotum dome + small rhino horn crest
      addToonMeshWithOutline(thoraxGroup, GEO_SPHERE_HI, mats.secondary, mats.ink, outlineMeshes, {
        position: [0, 0.015, thoraxL * 0.45],
        scale: [thoraxW * 1.12, thoraxH * 1.12, 0.14 * bLen],
        castShadow,
      });
      headPivot.position.set(0, -0.005, thoraxL * 0.85);
    } else if (isLadybug) {
      // Compact black pronotum with twin white cheek dots
      addToonMeshWithOutline(thoraxGroup, GEO_SPHERE, mats.secondary, mats.ink, outlineMeshes, {
        position: [0, 0.01, thoraxL * 0.72],
        scale: [thoraxW * 0.74, thoraxH * 0.75, 0.085 * bLen],
        castShadow,
      });
      for (const s of [-1, 1] as const) {
        addToonMeshWithOutline(thoraxGroup, GEO_SPHERE, mats.accent, mats.ink, outlineMeshes, {
          position: [s * thoraxW * 0.25, 0.035, thoraxL * 0.76],
          scale: [0.032, 0.022, 0.032],
          skipOutline: true,
        });
      }
      headPivot.position.set(0, -0.005, thoraxL * 1.05);
    } else {
      headPivot.position.set(0, isDragonfly ? 0.025 : 0.01, thoraxL * 0.58);
    }

    // --- Head + Compound Eyes + Mouthparts + Antennae ---
    const headW = (isMantis ? 0.115 : isDragonfly ? 0.14 : isFly ? 0.11 : 0.092) * hSz;
    const headH = (isMantis ? 0.088 : isDragonfly ? 0.12 : 0.084) * hSz;
    const headL = (isMantis ? 0.068 : 0.095) * hSz;

    addToonMeshWithOutline(
      headPivot,
      isMantis ? GEO_CONE : GEO_SPHERE_HI,
      isLadybug || isButterfly ? mats.secondary : mats.primary,
      mats.ink,
      outlineMeshes,
      {
        position: [0, 0, headL * 0.35],
        rotation: isMantis ? [Math.PI, 0, 0] : [0, 0, 0],
        scale: isMantis ? [headW * 1.15, headH * 1.15, headL] : [headW, headH, headL],
        castShadow,
      }
    );

    if (isBeetle) {
      // Distinctive curved rhinoceros beetle horn on head
      addToonMeshWithOutline(headPivot, GEO_CONE, mats.secondary, mats.ink, outlineMeshes, {
        position: [0, 0.045 * hSz, headL * 0.8],
        rotation: [0.55, 0, 0],
        scale: [0.034 * hSz, 0.11 * hSz, 0.034 * hSz],
        castShadow,
      });
    }

    // Compound eyes (big & unmistakable for dragonfly, fly, mantis!)
    const eyeRad =
      (isDragonfly ? 0.072 : isFly ? 0.056 : isMantis ? 0.045 : 0.032) * hSz * eyeMul;
    for (const s of [-1, 1] as const) {
      addToonMeshWithOutline(headPivot, GEO_SPHERE, mats.eye, mats.ink, outlineMeshes, {
        position: [
          s * (headW * (isMantis ? 0.52 : 0.42)),
          headH * (isMantis ? 0.24 : 0.12),
          headL * 0.52,
        ],
        scale: [eyeRad, eyeRad * (isFly ? 1.25 : 1.08), eyeRad * 1.05],
        skipOutline: eyeRad < 0.036,
      });
    }

    // Mouthparts: needle proboscis (mosquito), coiled proboscis (butterfly), sponging (fly), mandibles (ant/mantis/beetle/wasp)
    if (isMosquito) {
      addToonMeshWithOutline(headPivot, GEO_CYL, mats.secondary, mats.ink, outlineMeshes, {
        position: [0, -0.02, headL * 1.55],
        rotation: [Math.PI / 2 + 0.18, 0, 0],
        scale: [0.008, 0.16 * hSz, 0.008],
        skipOutline: true,
      });
    } else if (isButterfly || isMoth) {
      addToonMeshWithOutline(headPivot, GEO_SPHERE, mats.secondary, mats.ink, outlineMeshes, {
        position: [0, -0.032, headL * 0.72],
        scale: [0.016, 0.036, 0.036],
        skipOutline: true,
      });
    } else {
      leftMandible = new THREE.Group();
      leftMandible.position.set(-headW * 0.22, -headH * 0.28, headL * 0.74);
      rightMandible = new THREE.Group();
      rightMandible.position.set(headW * 0.22, -headH * 0.28, headL * 0.74);
      headPivot.add(leftMandible, rightMandible);
      const mandScale = isAnt || isBeetle ? 1.45 : 1.0;
      for (const [mPivot, s] of [
        [leftMandible, -1],
        [rightMandible, 1],
      ] as const) {
        addToonMeshWithOutline(mPivot, GEO_CONE, mats.secondary, mats.ink, outlineMeshes, {
          position: [-s * 0.01 * mandScale, 0, 0.028 * mandScale],
          rotation: [Math.PI / 2, 0, s * 0.35],
          scale: [0.016 * mandScale, 0.055 * mandScale, 0.012 * mandScale],
          skipOutline: true,
        });
      }
    }

    // Carried fresh green leaf prop for Ant demo ('transportar_objeto')
    if (isAnt) {
      carriedLeafProp = new THREE.Group();
      carriedLeafProp.position.set(0, 0.14, headL * 1.18);
      const leafCarryMat = new THREE.MeshStandardMaterial({
        color: 0x4fb842,
        roughness: 0.6,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      const leafMesh = new THREE.Mesh(WING_GEOS.butterfly_fore, leafCarryMat);
      leafMesh.scale.set(0.52, 0.52, 0.52);
      leafMesh.rotation.set(0.32, 0.18, 1.05);
      carriedLeafProp.add(leafMesh);
      const leafStem = new THREE.Mesh(GEO_CYL, leafCarryMat);
      leafStem.scale.set(0.025, 0.18, 0.025);
      leafStem.position.set(0, -0.04, -0.02);
      leafStem.rotation.x = 0.4;
      carriedLeafProp.add(leafStem);
      carriedLeafProp.visible = false;
      headPivot.add(carriedLeafProp);
      detailMeshes.push(carriedLeafProp);
    }

    // Antennae (geniculate elbowed for ant, long whips for roach/cricket, clubbed for butterfly, feathered for moth)
    if (sp.hasAntennae && antLenMul > 0.05) {
      const antBaseLen =
        (isRoach || sp.id === 'grillo' ? 0.26 : isButterfly ? 0.16 : isDragonfly || isFly ? 0.04 : 0.14) *
        antLenMul;
      leftAntenna = new THREE.Group();
      leftAntenna.position.set(-headW * 0.24, headH * 0.24, headL * 0.72);
      rightAntenna = new THREE.Group();
      rightAntenna.position.set(headW * 0.24, headH * 0.24, headL * 0.72);
      headPivot.add(leftAntenna, rightAntenna);

      for (const [aPivot, s] of [
        [leftAntenna, -1],
        [rightAntenna, 1],
      ] as const) {
        addToonMeshWithOutline(aPivot, GEO_CYL, mats.secondary, mats.ink, outlineMeshes, {
          position: [s * antBaseLen * 0.22, antBaseLen * 0.22, antBaseLen * 0.4],
          rotation: [0.85, s * 0.35, -s * 0.32],
          scale: [0.011, antBaseLen, 0.011],
          skipOutline: true,
          isDetail: true,
          detailMeshes,
        });
        if (isAnt || isButterfly || isMoth) {
          addToonMeshWithOutline(aPivot, GEO_SPHERE, mats.accent, mats.ink, outlineMeshes, {
            position: [s * antBaseLen * 0.48, antBaseLen * 0.34, antBaseLen * 0.82],
            scale: isMoth
              ? [0.032, 0.018, 0.055]
              : isButterfly
                ? [0.02, 0.02, 0.03]
                : [0.01, 0.01, antBaseLen * 0.52],
            skipOutline: true,
            isDetail: true,
            detailMeshes,
          });
        }
      }
    }

    // --- Abdomen & Petiole & Stinger ---
    if (isAnt || isWasp) {
      // Narrow iconic petiole waist node
      addToonMeshWithOutline(thoraxGroup, GEO_SPHERE, mats.secondary, mats.ink, outlineMeshes, {
        position: [0, -0.005, -thoraxL * 0.56],
        scale: [0.032 * bWid, 0.032 * bWid, 0.048 * bLen],
        skipOutline: true,
      });
      abdomenPivot.position.set(0, 0.0, -thoraxL * 0.72);
    } else {
      abdomenPivot.position.set(0, 0.0, -thoraxL * 0.44);
    }

    if (isDragonfly) {
      // Ultra-long slender 7-ring iridescent dragonfly abdomen!
      const ringCount = 7;
      const ringLen = 0.055 * bLen * abdSz;
      for (let r = 0; r < ringCount; r++) {
        const taper = 1 - r * 0.065;
        addToonMeshWithOutline(
          abdomenPivot,
          GEO_CAPSULE,
          r % 2 === 0 ? mats.abdomen : mats.secondary,
          mats.ink,
          outlineMeshes,
          {
            position: [0, -0.006 * r, -(r + 0.6) * ringLen],
            rotation: [Math.PI / 2, 0, 0],
            scale: [0.036 * taper * bWid, ringLen * 0.9, 0.034 * taper * bWid],
            castShadow,
          }
        );
      }
    } else {
      const abdW =
        (isLadybug
          ? 0.26
          : isBeetle
            ? 0.22
            : isBee
              ? 0.16
              : isAnt
                ? 0.15
                : isRoach
                  ? 0.2
                  : isMosquito || isButterfly
                    ? 0.065
                    : 0.13) *
        bWid *
        abdSz;
      const abdH =
        (isLadybug
          ? 0.16
          : isBeetle
            ? 0.15
            : isRoach
              ? 0.06
              : isBee
                ? 0.14
                : isMosquito || isButterfly
                  ? 0.065
                  : 0.12) *
        bWid *
        abdSz;
      const abdL =
        (isLadybug
          ? 0.28
          : isBeetle
            ? 0.29
            : isHopper || isMantis
              ? 0.3
              : isMosquito || isButterfly
                ? 0.26
                : isAnt
                  ? 0.21
                  : 0.24) *
        bLen *
        abdSz;

      addToonMeshWithOutline(abdomenPivot, GEO_SPHERE_HI, mats.abdomen, mats.ink, outlineMeshes, {
        position: [0, isLadybug ? 0.025 : -0.005, -abdL * 0.5],
        scale: [abdW, abdH, abdL],
        castShadow,
      });

      if (sp.hasStinger) {
        addToonMeshWithOutline(abdomenPivot, GEO_CONE, mats.secondary, mats.ink, outlineMeshes, {
          position: [0, -0.015, -abdL * 1.03],
          rotation: [-Math.PI / 2, 0, 0],
          scale: [0.022, 0.062, 0.022],
          skipOutline: true,
        });
      }
    }

    // --- Split Openable Elytra (Beetle & Ladybug) ---
    if (sp.wingKind === 'elytra_beetle') {
      const elLen = (isLadybug ? 0.28 : 0.3) * bLen * abdSz;
      const elW = (isLadybug ? 0.14 : 0.125) * bWid * abdSz;
      const elH = (isLadybug ? 0.12 : 0.1) * bWid * abdSz;
      for (const s of [-1, 1] as const) {
        const elPivot = new THREE.Group();
        elPivot.position.set(s * 0.012, 0.065 * bWid, -thoraxL * 0.25);
        thoraxGroup.add(elPivot);
        addToonMeshWithOutline(elPivot, GEO_SPHERE_HI, mats.primary, mats.ink, outlineMeshes, {
          position: [s * elW * 0.45, -0.01, -elLen * 0.48],
          scale: [elW, elH, elLen],
          castShadow,
        });
        elytra.push({ side: s, pivot: elPivot, restYaw: 0, restPitch: 0 });
      }
    }

    // --- Wings (Monarch, Moth, Dragonfly, Bee, Wasp, Fly, Mosquito, Beetle hindwings) ---
    if (sp.wingKind !== 'none' && wingMul > 0.05) {
      const pairs: readonly ('fore' | 'hind')[] =
        sp.wingKind === 'membranous_2' || sp.wingKind === 'elytra_beetle'
          ? ['fore']
          : ['fore', 'hind'];

      for (const pair of pairs) {
        const isFore = pair === 'fore';
        const geo =
          sp.wingKind === 'butterfly_4'
            ? isFore
              ? WING_GEOS.butterfly_fore
              : WING_GEOS.butterfly_hind
            : sp.wingKind === 'moth_4'
              ? WING_GEOS.moth
              : sp.wingKind === 'dragonfly_4'
                ? WING_GEOS.dragonfly
                : WING_GEOS.membranous;

        const span =
          (sp.wingKind === 'butterfly_4'
            ? isFore
              ? 0.44
              : 0.36
            : sp.wingKind === 'moth_4'
              ? isFore
                ? 0.38
                : 0.3
              : sp.wingKind === 'dragonfly_4'
                ? 0.46
                : isFore
                  ? 0.29
                  : 0.22) * wingMul;

        for (const s of [-1, 1] as const) {
          const wPivot = new THREE.Group();
          wPivot.position.set(
            s * thoraxW * 0.36,
            thoraxH * 0.45,
            isFore ? thoraxL * 0.06 : -thoraxL * 0.2
          );
          thoraxGroup.add(wPivot);
          attachJointMarker(wPivot, jointMarkers, 0.65);

          const wMesh = new THREE.Mesh(geo, mats.wing);
          wMesh.scale.set(s * span, span, span * (isFore ? 1.0 : 0.9));
          wMesh.castShadow = false;
          wPivot.add(wMesh);

          // Lightweight translucent motion-blur fan for high-frequency buzzing insects
          let blurMesh: THREE.Mesh | undefined;
          if (
            sp.wingKind === 'membranous_2' ||
            sp.wingKind === 'membranous_4' ||
            sp.wingKind === 'dragonfly_4' ||
            sp.wingKind === 'elytra_beetle'
          ) {
            const blurMat = mats.wingBlur.clone();
            blurMesh = new THREE.Mesh(WING_BLUR_FAN_GEO, blurMat);
            blurMesh.scale.set(s * span * 2.1, 1, span * 1.6);
            blurMesh.visible = false;
            wPivot.add(blurMesh);
          }

          wings.push({
            side: s,
            pair,
            pivot: wPivot,
            blurMesh,
            restRoll: sp.wingKind === 'butterfly_4' ? 0.35 : 0.06,
            restYaw: isFore ? -0.14 : -0.34,
          });
        }
      }
    }

    // --- 6 Articulated Insect Legs (with raptorial forelegs for Mantis & catapult hind legs for Grasshopper/Cricket!) ---
    const legPairs = [
      { z: thoraxL * 0.3, yaw: 0.52, isFore: true, isHind: false },
      { z: 0.0, yaw: 0.0, isFore: false, isHind: false },
      { z: -thoraxL * 0.32, yaw: -0.56, isFore: false, isHind: true },
    ];
    let legIdx = 0;
    for (let p = 0; p < legPairs.length; p++) {
      const lp = legPairs[p];
      const baseFemur =
        (isMosquito
          ? 0.2
          : isMantis && lp.isFore
            ? 0.17
            : isHopper && lp.isHind
              ? 0.23
              : isLadybug
                ? 0.09
                : 0.135) * legLenMul;
      const baseTibia =
        (isMosquito
          ? 0.24
          : isMantis && lp.isFore
            ? 0.15
            : isHopper && lp.isHind
              ? 0.25
              : isLadybug
                ? 0.095
                : 0.155) * legLenMul;

      for (const s of [-1, 1] as const) {
        const leg = buildJointedLeg({
          parent: thoraxGroup,
          side: s,
          index: legIdx++,
          attachPos: [
            s * thoraxW * 0.42,
            isMantis && lp.isFore ? 0.11 * bLen : -thoraxH * 0.28,
            isMantis && lp.isFore ? thoraxL * 0.36 + 0.14 * bLen : lp.z,
          ],
          restCoxaYaw: s * lp.yaw,
          femurLen: baseFemur,
          tibiaLen: baseTibia,
          thickness: isMosquito ? limbThick * 0.52 : limbThick,
          restFemurPitch: isHopper && lp.isHind ? 0.72 : 0.36,
          restTibiaPitch: isHopper && lp.isHind ? -1.85 : -1.28,
          limbMat: mats.limb,
          accentMat: mats.accent,
          inkMat: mats.ink,
          outlineMeshes,
          jointMarkers,
          isForeleg: lp.isFore,
          isHindJumping: isHopper && lp.isHind,
          segmentIndex: p,
          castShadow,
        });
        legs.push(leg);
      }
    }
    standingHeight = Math.max(0.08, 0.14 * legLenMul);
    previewRadius = Math.max(0.32, 0.34 * Math.max(bLen, wingMul));
  }

  // =========================================================================
  // 2. ARACHNIDS (Araña doméstica, Tarántula, Viuda negra — 8 legs + pedipalps + chelicerae + simple eyes)
  // =========================================================================
  else if (sp.group === 'arachnid') {
    const isTarantula = sp.id === 'tarantula';
    const isWidow = sp.id === 'viuda_negra';

    // Prosoma (cephalothorax)
    const proW = (isTarantula ? 0.175 : isWidow ? 0.09 : 0.115) * bWid * hSz;
    const proH = (isTarantula ? 0.11 : 0.08) * bWid;
    const proL = (isTarantula ? 0.19 : 0.125) * bLen * hSz;
    addToonMeshWithOutline(thoraxGroup, GEO_SPHERE_HI, mats.primary, mats.ink, outlineMeshes, {
      position: [0, 0, 0.04],
      scale: [proW, proH, proL],
      castShadow,
    });

    headPivot.position.set(0, 0.01, 0.04 + proL * 0.45);
    // 6-8 tiny glossy simple eyes (ocelli cluster)
    const eyeR = 0.014 * hSz * eyeMul;
    const eyeCoords: [number, number, number][] = [
      [-0.018, 0.022, 0.014],
      [0.018, 0.022, 0.014],
      [-0.036, 0.014, 0.008],
      [0.036, 0.014, 0.008],
      [-0.011, 0.032, 0.004],
      [0.011, 0.032, 0.004],
    ];
    for (const [ex, ey, ez] of eyeCoords) {
      addToonMeshWithOutline(headPivot, GEO_SPHERE, mats.eye, mats.ink, outlineMeshes, {
        position: [ex * hSz, ey * hSz, ez * hSz],
        scale: [eyeR, eyeR, eyeR],
        skipOutline: true,
        isDetail: true,
        detailMeshes,
      });
    }

    // Chelicerae fangs + Pedipalps
    leftMandible = new THREE.Group();
    leftMandible.position.set(-proW * 0.18, -proH * 0.25, 0.015);
    rightMandible = new THREE.Group();
    rightMandible.position.set(proW * 0.18, -proH * 0.25, 0.015);
    headPivot.add(leftMandible, rightMandible);
    for (const [mp, s] of [
      [leftMandible, -1],
      [rightMandible, 1],
    ] as const) {
      addToonMeshWithOutline(mp, GEO_CONE, mats.secondary, mats.ink, outlineMeshes, {
        position: [0, -0.02, 0.022],
        rotation: [Math.PI * 0.88, 0, -s * 0.14],
        scale: [0.022 * hSz, 0.052 * hSz, 0.022 * hSz],
        skipOutline: true,
      });
      // Pedipalps (longer & fuzzy on tarantula)
      const palpLen = isTarantula ? 0.12 : 0.065;
      addToonMeshWithOutline(headPivot, GEO_CAPSULE, mats.limb, mats.ink, outlineMeshes, {
        position: [s * proW * 0.36, -0.012, palpLen * 0.5],
        rotation: [Math.PI / 2 - 0.22, s * 0.25, 0],
        scale: [limbThick * (isTarantula ? 1.15 : 0.72), palpLen, limbThick * (isTarantula ? 1.15 : 0.72)],
        skipOutline: !isTarantula,
      });
    }

    // Opistosoma (abdomen)
    const abdW = (isWidow ? 0.22 : isTarantula ? 0.21 : 0.155) * bWid * abdSz;
    const abdH = (isWidow ? 0.22 : isTarantula ? 0.165 : 0.135) * bWid * abdSz;
    const abdL = (isWidow ? 0.23 : isTarantula ? 0.24 : 0.185) * bLen * abdSz;
    abdomenPivot.position.set(0, 0.015, -proL * 0.38);
    addToonMeshWithOutline(abdomenPivot, GEO_SPHERE_HI, mats.abdomen, mats.ink, outlineMeshes, {
      position: [0, isWidow ? 0.04 : 0.015, -abdL * 0.52],
      scale: [abdW, abdH, abdL],
      castShadow,
    });

    // Silk suspension thread mesh (visible during 'suspenderse_hilo')
    silkThreadMesh = new THREE.Mesh(GEO_CYL, mats.silk);
    silkThreadMesh.scale.set(0.005, 0.4, 0.005);
    silkThreadMesh.visible = false;
    scaleContainer.add(silkThreadMesh);

    // 8 Articulated Arachnid Legs (4 pairs!)
    const spiderPairs = [
      { z: 0.085, yaw: 0.78, len: isWidow ? 1.24 : 1.08 },
      { z: 0.048, yaw: 0.32, len: 1.0 },
      { z: 0.01, yaw: -0.22, len: 0.94 },
      { z: -0.025, yaw: -0.74, len: isWidow ? 1.2 : 1.08 },
    ];
    let legIdx = 0;
    for (let p = 0; p < spiderPairs.length; p++) {
      const spPair = spiderPairs[p];
      for (const s of [-1, 1] as const) {
        const leg = buildJointedLeg({
          parent: thoraxGroup,
          side: s,
          index: legIdx++,
          attachPos: [s * proW * 0.42, -proH * 0.15, spPair.z],
          restCoxaYaw: s * spPair.yaw,
          femurLen: 0.175 * spPair.len * legLenMul,
          tibiaLen: 0.215 * spPair.len * legLenMul,
          thickness: limbThick * (isTarantula ? 1.35 : isWidow ? 0.65 : 0.8),
          restFemurPitch: 0.56,
          restTibiaPitch: -1.58,
          limbMat: mats.limb,
          accentMat: mats.accent,
          inkMat: mats.ink,
          outlineMeshes,
          jointMarkers,
          segmentIndex: p,
          castShadow,
        });
        legs.push(leg);
      }
    }
    standingHeight = Math.max(0.11, 0.155 * legLenMul);
    previewRadius = 0.4;
  }

  // =========================================================================
  // 3. SCORPIONS (Alacrán — 8 legs + articulated pincers + segmented mesosoma + flexible metasoma & stinger!)
  // =========================================================================
  else if (sp.group === 'scorpion') {
    const bodyW = 0.145 * bWid;
    const bodyH = 0.072 * bWid;
    const bodyL = 0.27 * bLen;

    // Armored prosoma & segmented mesosoma plates
    addToonMeshWithOutline(thoraxGroup, GEO_SPHERE_HI, mats.primary, mats.ink, outlineMeshes, {
      position: [0, 0, 0.02],
      scale: [bodyW, bodyH, bodyL],
      castShadow,
    });
    for (let r = 0; r < 4; r++) {
      addToonMeshWithOutline(thoraxGroup, GEO_SPHERE, mats.secondary, mats.ink, outlineMeshes, {
        position: [0, 0.015, 0.05 - r * 0.052 * bLen],
        scale: [bodyW * (0.98 - r * 0.05), bodyH * 0.72, 0.058 * bLen],
        castShadow,
      });
    }

    headPivot.position.set(0, 0.005, bodyL * 0.44);
    for (const s of [-1, 1] as const) {
      addToonMeshWithOutline(headPivot, GEO_SPHERE, mats.eye, mats.ink, outlineMeshes, {
        position: [s * 0.016 * hSz, 0.025, -0.01],
        scale: [0.016 * eyeMul, 0.016 * eyeMul, 0.016 * eyeMul],
        skipOutline: true,
      });
    }

    // Two articulated pedipalp pincers (chelae) with movable upper/lower claws!
    for (const s of [-1, 1] as const) {
      const armPivot = new THREE.Group();
      armPivot.position.set(s * bodyW * 0.42, 0.008, bodyL * 0.36);
      thoraxGroup.add(armPivot);
      attachJointMarker(armPivot, jointMarkers, 0.8);

      // Pedipalp arm
      addToonMeshWithOutline(armPivot, GEO_CAPSULE, mats.primary, mats.ink, outlineMeshes, {
        position: [s * 0.06, 0.005, 0.06],
        rotation: [Math.PI / 2, 0, -s * 0.72],
        scale: [0.026 * anat.limbThickness, 0.11 * legLenMul, 0.024 * anat.limbThickness],
        castShadow,
      });
      // Bulbous chela hand
      const handAnchor = new THREE.Group();
      handAnchor.position.set(s * 0.105, 0.012, 0.125 * legLenMul);
      armPivot.add(handAnchor);
      addToonMeshWithOutline(handAnchor, GEO_SPHERE_HI, mats.primary, mats.ink, outlineMeshes, {
        scale: [0.068 * hSz, 0.052 * hSz, 0.095 * hSz],
        castShadow,
      });
      // Movable pincer jaws
      const clawUpper = new THREE.Group();
      clawUpper.position.set(0, 0.004, 0.042 * hSz);
      const clawLower = new THREE.Group();
      clawLower.position.set(0, -0.004, 0.042 * hSz);
      handAnchor.add(clawUpper, clawLower);

      addToonMeshWithOutline(clawUpper, GEO_CONE, mats.secondary, mats.ink, outlineMeshes, {
        position: [-s * 0.014, 0, 0.048 * hSz],
        rotation: [Math.PI / 2, 0, s * 0.22],
        scale: [0.02 * hSz, 0.095 * hSz, 0.018 * hSz],
        castShadow,
      });
      addToonMeshWithOutline(clawLower, GEO_CONE, mats.accent, mats.ink, outlineMeshes, {
        position: [s * 0.014, 0, 0.045 * hSz],
        rotation: [Math.PI / 2, 0, -s * 0.22],
        scale: [0.018 * hSz, 0.088 * hSz, 0.016 * hSz],
        castShadow,
      });
      pincers.push({ side: s, armPivot, clawUpper, clawLower });
    }

    // Flexible 5-segment Metasoma tail + venomous Telson bulb & Stinger!
    abdomenPivot.position.set(0, 0.01, -bodyL * 0.45);
    let tailParent: THREE.Object3D = abdomenPivot;
    const segLen = 0.072 * segLenMul * abdSz;
    for (let i = 0; i < 5; i++) {
      const segPivot = new THREE.Group();
      segPivot.position.set(0, 0, i === 0 ? 0 : -segLen);
      tailParent.add(segPivot);
      attachJointMarker(segPivot, jointMarkers, 0.65);

      const taper = 1 - i * 0.1;
      addToonMeshWithOutline(
        segPivot,
        GEO_CAPSULE,
        i % 2 === 0 ? mats.primary : mats.secondary,
        mats.ink,
        outlineMeshes,
        {
          position: [0, 0, -segLen * 0.5],
          rotation: [Math.PI / 2, 0, 0],
          scale: [0.042 * taper * bWid, segLen * 0.82, 0.038 * taper * bWid],
          castShadow,
        }
      );
      metasomaSegments.push(segPivot);
      tailParent = segPivot;
    }
    // Venomous telson bulb + curved stinger tip
    const telsonGroup = new THREE.Group();
    telsonGroup.position.set(0, 0, -segLen);
    tailParent.add(telsonGroup);
    addToonMeshWithOutline(telsonGroup, GEO_SPHERE, mats.accent, mats.ink, outlineMeshes, {
      position: [0, 0, -0.025],
      scale: [0.045, 0.042, 0.056],
      castShadow,
    });
    addToonMeshWithOutline(telsonGroup, GEO_CONE, mats.secondary, mats.ink, outlineMeshes, {
      position: [0, 0.026, -0.058],
      rotation: [-Math.PI / 2 + 0.65, 0, 0],
      scale: [0.018, 0.068, 0.018],
      castShadow,
    });

    // 8 Scorpion Walking Legs
    const scorpPairs = [
      { z: 0.075, yaw: 0.42 },
      { z: 0.025, yaw: 0.14 },
      { z: -0.025, yaw: -0.18 },
      { z: -0.075, yaw: -0.48 },
    ];
    let legIdx = 0;
    for (let p = 0; p < scorpPairs.length; p++) {
      for (const s of [-1, 1] as const) {
        legs.push(
          buildJointedLeg({
            parent: thoraxGroup,
            side: s,
            index: legIdx++,
            attachPos: [s * bodyW * 0.45, -bodyH * 0.2, scorpPairs[p].z],
            restCoxaYaw: s * scorpPairs[p].yaw,
            femurLen: 0.105 * legLenMul,
            tibiaLen: 0.115 * legLenMul,
            thickness: limbThick * 0.9,
            restFemurPitch: 0.3,
            restTibiaPitch: -1.32,
            limbMat: mats.limb,
            accentMat: mats.accent,
            inkMat: mats.ink,
            outlineMeshes,
            jointMarkers,
            segmentIndex: p,
            castShadow,
          })
        );
      }
    }
    standingHeight = Math.max(0.085, 0.11 * legLenMul);
    previewRadius = 0.4;
  }

  // =========================================================================
  // 4. MYRIAPODS (Ciempiés: 1 pair/segment flat; Milpiés: 2 pairs/segment cylindrical & coilable!)
  // =========================================================================
  else if (sp.group === 'myriapod') {
    const isCentipede = sp.id === 'ciempies';
    const segCount = sp.segmentCount;
    const segStep = (isCentipede ? 0.066 : 0.058) * segLenMul * bLen;
    const segW = (isCentipede ? 0.095 : 0.088) * bWid;
    const segH = (isCentipede ? 0.044 : 0.084) * bWid;

    // Head segment at front
    headPivot.position.set(0, 0, segStep * 0.55);
    addToonMeshWithOutline(headPivot, GEO_SPHERE_HI, mats.primary, mats.ink, outlineMeshes, {
      position: [0, 0, 0.022],
      scale: [segW * 0.94 * hSz, segH * 0.88 * hSz, 0.072 * hSz],
      castShadow,
    });
    for (const s of [-1, 1] as const) {
      addToonMeshWithOutline(headPivot, GEO_SPHERE, mats.eye, mats.ink, outlineMeshes, {
        position: [s * segW * 0.36 * hSz, segH * 0.16, 0.036 * hSz],
        scale: [0.016 * eyeMul, 0.016 * eyeMul, 0.016 * eyeMul],
        skipOutline: true,
      });
    }

    // Antennae
    leftAntenna = new THREE.Group();
    leftAntenna.position.set(-segW * 0.26, 0.008, 0.052 * hSz);
    rightAntenna = new THREE.Group();
    rightAntenna.position.set(segW * 0.26, 0.008, 0.052 * hSz);
    headPivot.add(leftAntenna, rightAntenna);
    const antL = (isCentipede ? 0.16 : 0.065) * antLenMul;
    for (const [ap, s] of [
      [leftAntenna, -1],
      [rightAntenna, 1],
    ] as const) {
      addToonMeshWithOutline(ap, GEO_CYL, mats.accent, mats.ink, outlineMeshes, {
        position: [s * antL * 0.25, 0.01, antL * 0.45],
        rotation: [Math.PI / 2 - 0.14, s * 0.38, 0],
        scale: [0.011, antL, 0.011],
        skipOutline: true,
      });
    }

    // Articulated body chain centered cleanly so pivot is near middle of creature
    const chainRoot = new THREE.Group();
    chainRoot.position.set(0, 0, (segCount * segStep) * 0.42);
    thoraxGroup.add(chainRoot);
    headPivot.position.set(0, 0, (segCount * segStep) * 0.42 + segStep * 0.35);

    let chainParent: THREE.Object3D = chainRoot;
    let legIdx = 0;

    for (let i = 0; i < segCount; i++) {
      const segPivot = new THREE.Group();
      const restPos = new THREE.Vector3(0, 0, i === 0 ? 0 : -segStep);
      segPivot.position.copy(restPos);
      chainParent.add(segPivot);
      if (i % 2 === 0) attachJointMarker(segPivot, jointMarkers, 0.55);

      const endTaper = i === 0 || i === segCount - 1 ? 0.85 : 1.0;
      addToonMeshWithOutline(
        segPivot,
        GEO_SPHERE_HI,
        i % 2 === 0 ? mats.primary : mats.secondary,
        mats.ink,
        outlineMeshes,
        {
          position: [0, 0, -segStep * 0.45],
          scale: [segW * endTaper, segH * endTaper, segStep * 1.18],
          castShadow,
        }
      );

      if (isCentipede) {
        // Centipede: 1 pair of sprawling articulated legs per segment (22 legs total)
        for (const s of [-1, 1] as const) {
          legs.push(
            buildJointedLeg({
              parent: segPivot,
              side: s,
              index: legIdx++,
              attachPos: [s * segW * 0.42, -segH * 0.22, -segStep * 0.45],
              restCoxaYaw: 0,
              femurLen: 0.072 * legLenMul,
              tibiaLen: 0.078 * legLenMul,
              thickness: limbThick * 0.72,
              restFemurPitch: 0.24,
              restTibiaPitch: -1.18,
              limbMat: mats.accent,
              accentMat: mats.secondary,
              inkMat: mats.ink,
              outlineMeshes,
              jointMarkers: [], // Keep joint markers clean on torso segments
              segmentIndex: i,
              castShadow: false,
            })
          );
        }
      } else {
        // Millipede: 2 pairs of short fine ventral legs per segment (40 legs total!)
        for (const sub of [0, 1]) {
          for (const s of [-1, 1] as const) {
            legs.push(
              buildJointedLeg({
                parent: segPivot,
                side: s,
                index: legIdx++,
                attachPos: [
                  s * segW * 0.24,
                  -segH * 0.42,
                  -segStep * (0.28 + sub * 0.42),
                ],
                restCoxaYaw: 0,
                femurLen: 0.036 * legLenMul,
                tibiaLen: 0.038 * legLenMul,
                thickness: limbThick * 0.45,
                restFemurPitch: -0.25,
                restTibiaPitch: -1.05,
                limbMat: mats.accent,
                accentMat: mats.secondary,
                inkMat: mats.ink,
                outlineMeshes,
                jointMarkers: [],
                segmentIndex: i * 2 + sub,
                castShadow: false,
              })
            );
          }
        }
      }

      bodySegments.push({ index: i, pivot: segPivot, restPos });
      chainParent = segPivot;
    }

    standingHeight = isCentipede ? 0.078 * legLenMul : 0.076 * bWid;
    previewRadius = Math.max(0.38, segCount * segStep * 0.56);
  }

  // =========================================================================
  // 5. CATERPILLAR (Oruga — 9 flexible segments + 6 thoracic legs + 8 abdominal prolegs!)
  // =========================================================================
  else {
    const segCount = sp.segmentCount;
    const segStep = 0.056 * segLenMul * bLen;
    const segR = 0.078 * bWid;
    const startZ = (segCount * segStep) * 0.45;

    // Glossy head capsule
    headPivot.position.set(0, 0.005, startZ + segStep * 0.4);
    addToonMeshWithOutline(headPivot, GEO_SPHERE_HI, mats.secondary, mats.ink, outlineMeshes, {
      scale: [segR * 0.94 * hSz, segR * 0.94 * hSz, segR * 0.88 * hSz],
      castShadow,
    });
    for (const s of [-1, 1] as const) {
      addToonMeshWithOutline(headPivot, GEO_SPHERE, mats.eye, mats.ink, outlineMeshes, {
        position: [s * segR * 0.34 * hSz, 0.01, segR * 0.38 * hSz],
        scale: [0.016 * eyeMul, 0.016 * eyeMul, 0.016 * eyeMul],
        skipOutline: true,
      });
    }

    let legIdx = 0;
    for (let i = 0; i < segCount; i++) {
      const segPivot = new THREE.Group();
      const restPos = new THREE.Vector3(0, 0, startZ - i * segStep);
      segPivot.position.copy(restPos);
      thoraxGroup.add(segPivot);
      if (i % 2 === 0) attachJointMarker(segPivot, jointMarkers, 0.6);

      const taper = i === segCount - 1 ? 0.78 : i === 0 ? 0.92 : 1.0;
      addToonMeshWithOutline(
        segPivot,
        GEO_SPHERE_HI,
        i % 2 === 0 ? mats.primary : mats.abdomen,
        mats.ink,
        outlineMeshes,
        {
          scale: [segR * taper, segR * 0.96 * taper, segStep * 1.24],
          castShadow,
        }
      );
      // Decorative dorsal stripe ring/tubercles
      addToonMeshWithOutline(segPivot, GEO_SPHERE, mats.accent, mats.ink, outlineMeshes, {
        position: [0, segR * 0.44 * taper, 0],
        scale: [segR * 0.55 * taper, segR * 0.24, segStep * 0.48],
        skipOutline: true,
      });

      // Segments 0,1,2: 3 pairs of true thoracic legs (6 legs)
      // Segments 4,5,6,8: 4 pairs of stubby abdominal prolegs (8 prolegs -> 14 legs total!)
      const isThoracic = i < 3;
      const isProlegSeg = i === 4 || i === 5 || i === 6 || i === 8;
      if (isThoracic || isProlegSeg) {
        for (const s of [-1, 1] as const) {
          legs.push(
            buildJointedLeg({
              parent: segPivot,
              side: s,
              index: legIdx++,
              attachPos: [s * segR * 0.34, -segR * 0.4, 0],
              restCoxaYaw: 0,
              femurLen: (isThoracic ? 0.036 : 0.03) * legLenMul,
              tibiaLen: (isThoracic ? 0.032 : 0.015) * legLenMul,
              thickness: isThoracic ? limbThick * 0.65 : limbThick * 1.15,
              restFemurPitch: isThoracic ? -0.45 : -0.95,
              restTibiaPitch: isThoracic ? -0.9 : -0.4,
              limbMat: isThoracic ? mats.secondary : mats.primary,
              accentMat: mats.accent,
              inkMat: mats.ink,
              outlineMeshes,
              jointMarkers: [],
              isProleg: isProlegSeg,
              segmentIndex: i,
              castShadow: false,
            })
          );
        }
      }

      bodySegments.push({ index: i, pivot: segPivot, restPos });
    }

    standingHeight = Math.max(0.068, segR * 0.82);
    previewRadius = 0.36;
  }

  const structure: ArthropodRigStructure = {
    root,
    surfaceAnchor,
    bodyRoot,
    thoraxGroup,
    headPivot,
    abdomenPivot,
    leftAntenna,
    rightAntenna,
    leftMandible,
    rightMandible,
    legs,
    wings,
    elytra,
    pincers,
    metasomaSegments,
    bodySegments,
    carriedLeafProp,
    silkThreadMesh,
    outlineMeshes,
    jointMarkers,
    detailMeshes,
    previewRadius: previewRadius * realScaleFactor,
    standingHeight,
    realScaleFactor,
  };

  const setOutline = (enabled: boolean) => {
    for (const m of outlineMeshes) m.visible = enabled;
  };
  setOutline(options?.outline ?? config.outlineDefault);

  const setJointMarkersVisible = (visible: boolean) => {
    for (const m of jointMarkers) m.visible = visible;
  };

  const applyCameraDistanceLod = (cameraDistance: number) => {
    // Reduce small sensory details when the arthropod is far from the camera (Req 15)
    const showDetails = cameraDistance < Math.max(0.45, structure.previewRadius * 14);
    for (const d of detailMeshes) {
      if (d !== carriedLeafProp) {
        d.visible = showDetails;
      }
    }
  };

  // Initial deterministic pose at t = 0
  evaluateArthropodRigAtTime(config, structure, 0);

  return {
    group: root,
    config,
    speciesDef: sp,
    structure,
    materials: mats,
    evaluateAtTime(timeSec, opts) {
      evaluateArthropodRigAtTime(config, structure, timeSec, opts);
    },
    setOutline,
    setJointMarkersVisible,
    applyCameraDistanceLod,
    getHeadWorldPosition(out: THREE.Vector3) {
      root.updateMatrixWorld(true);
      return headPivot.getWorldPosition(out);
    },
    getBodyWorldCenter(out: THREE.Vector3) {
      root.updateMatrixWorld(true);
      return bodyRoot.getWorldPosition(out);
    },
    dispose() {
      for (const w of wings) {
        if (w.blurMesh) {
          (w.blurMesh.material as THREE.Material).dispose();
        }
      }
      if (carriedLeafProp) {
        carriedLeafProp.traverse((o) => {
          if (o instanceof THREE.Mesh && o.material instanceof THREE.Material) {
            o.material.dispose();
          }
        });
      }
      mats.dispose();
      root.clear();
    },
  };
}

// =========================================================================
// REUSABLE 3D ENVIRONMENT PROPS & SURFACES STAGE (Req 10 & Req 15 Instancing!)
// =========================================================================
export interface ArthropodEnvironmentStageHandle {
  group: THREE.Group;
  setActiveState: (params: {
    surface: ArthropodSurfaceId;
    prop: ArthropodEnvironmentPropId;
    showPreyInsect?: boolean;
    arthropodRealScale?: number;
  }) => void;
  update: (timeSec: number) => void;
  getPreyWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

export function createArthropodEnvironmentStage(): ArthropodEnvironmentStageHandle {
  const group = new THREE.Group();
  group.name = 'arthropod-environment-stage';

  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe4dac9, roughness: 0.92, flatShading: true }));
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa6a096, roughness: 0.88, flatShading: true }));
  const rockDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7e7970, roughness: 0.92, flatShading: true }));
  const barkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x684b34, roughness: 0.88, flatShading: true }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x48913f, roughness: 0.68, flatShading: true }));
  const petalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf47a9e, roughness: 0.56, flatShading: true }));
  const pollenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf2c229, roughness: 0.65, flatShading: true }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa47449, roughness: 0.64, flatShading: true }));
  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd6cab8, roughness: 0.86, flatShading: true }));
  const fruitMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd6363c, roughness: 0.36, flatShading: true }));
  const dropMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbcecff,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    })
  );
  const silkMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf0f4f8, transparent: true, opacity: 0.65 }));

  // Base subtle ground pad so shadows and scale read clearly
  const groundPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.18, 0.02, 24)), soilMat);
  groundPad.position.set(0, -0.01, 0);
  groundPad.receiveShadow = true;
  group.add(groundPad);

  // 1. Rock surface + surrounding micro-rocks (InstancedMesh for pebbles — kept outside central walking stage)
  const rockGroup = new THREE.Group();
  const mainRock = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.56, 0.76, 0.24, 9)), rockMat);
  mainRock.position.set(0, 0.12, 0);
  mainRock.receiveShadow = true;
  rockGroup.add(mainRock);
  const pebbleGeo = trackGeo(new THREE.DodecahedronGeometry(0.036, 0));
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, rockDarkMat, 14);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.3;
    const r = 0.29 + (i % 3) * 0.13;
    dummy.position.set(Math.cos(a) * r, 0.238 - (r * r) * 0.04, Math.sin(a) * r);
    dummy.scale.set(0.62 + (i % 3) * 0.25, 0.38, 0.72 + (i % 2) * 0.25);
    dummy.rotation.set(i * 0.4, i * 0.9, 0);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  rockGroup.add(pebbleInst);
  group.add(rockGroup);

  // 2. Branch surface (aligned with AnimalSurfaceLocomotion 'rama' y = 0.56)
  const branchGroup = new THREE.Group();
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const z = -0.95 + (i / 12) * 1.9;
    pts.push(new THREE.Vector3(0, 0.56 + Math.sin(z * 1.4) * 0.035, z));
  }
  const branchCurve = new THREE.CatmullRomCurve3(pts);
  const branchMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(branchCurve, 20, 0.055, 8, false)), barkMat);
  branchMesh.receiveShadow = true;
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.075, 0.58, 7));
  const p1 = new THREE.Mesh(postGeo, barkMat);
  p1.position.set(0, 0.28, -0.88);
  const p2 = new THREE.Mesh(postGeo, barkMat);
  p2.position.set(0, 0.28, 0.88);
  const leafBladeGeo = trackGeo(new THREE.SphereGeometry(0.052, 9, 6));
  for (let i = 0; i < 4; i++) {
    const lf = new THREE.Mesh(leafBladeGeo, leafMat);
    const s = i % 2 === 0 ? 1 : -1;
    const zPos = -0.64 + i * 0.42;
    const branchY = 0.56 + Math.sin(zPos * 1.4) * 0.035;
    lf.position.set(s * 0.085, branchY - 0.008, zPos);
    lf.rotation.set(0.12, s * 0.45, -s * 0.24);
    lf.scale.set(1.55, 0.14, 0.68);
    branchGroup.add(lf);
  }
  branchGroup.add(branchMesh, p1, p2);
  group.add(branchGroup);

  // 3. Broad Leaf surface (aligned with 'hoja' y = 0.30)
  const leafSurfaceGroup = new THREE.Group();
  const stemMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.022, 0.34, 6)), barkMat);
  stemMesh.position.set(0, 0.15, -0.36);
  stemMesh.rotation.x = 0.24;
  const leafBlade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 12)), leafMat);
  leafBlade.position.set(0, 0.285, 0);
  leafBlade.scale.set(1.0, 1.0, 1.55);
  leafBlade.receiveShadow = true;
  leafSurfaceGroup.add(stemMesh, leafBlade);
  group.add(leafSurfaceGroup);

  // 4. Flower prop / surface (crown top strictly aligned at y = 0.419 so perched bee & butterfly never sink!)
  const flowerGroup = new THREE.Group();
  const flowerStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.022, 0.41, 7)), leafMat);
  flowerStem.position.set(0, 0.2, 0);
  const flowerCenter = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 14, 9)), pollenMat);
  flowerCenter.position.set(0, 0.398, 0);
  flowerCenter.scale.set(1.0, 0.24, 1.0);
  flowerGroup.add(flowerStem, flowerCenter);
  const petalGeo = trackGeo(new THREE.SphereGeometry(0.082, 10, 7));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(Math.cos(a) * 0.115, 0.402, Math.sin(a) * 0.115);
    petal.scale.set(1.15, 0.18, 0.72);
    petal.rotation.y = -a;
    flowerGroup.add(petal);
  }
  group.add(flowerGroup);

  // 5. Fallen trunk surface (aligned with 'tronco' y = 0.30)
  const trunkGroup = new THREE.Group();
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.155, 0.165, 1.9, 10));
  trunkGeo.rotateX(Math.PI / 2);
  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  trunkMesh.position.set(0, 0.145, 0);
  trunkGroup.add(trunkMesh);
  group.add(trunkGroup);

  // 6. Inclined slope (aligned with 'inclinada')
  const slopeGroup = new THREE.Group();
  const slopeMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.1, 1.6)), rockMat);
  slopeMesh.position.set(0, 0.32, 0);
  slopeMesh.rotation.x = -THREE.MathUtils.degToRad(26);
  slopeGroup.add(slopeMesh);
  group.add(slopeGroup);

  // 7. Wall & Ceiling (aligned with 'pared' & 'techo')
  const wallGroup = new THREE.Group();
  const wallSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 1.5, 0.14)), wallMat);
  wallSlab.position.set(0, 0.75, -0.39);
  const ceilingSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.12, 1.4)), wallMat);
  ceilingSlab.position.set(0, 1.3, 0.24);
  wallGroup.add(wallSlab, ceilingSlab);
  group.add(wallGroup);

  // 8. Wooden furniture surface (aligned with 'mueble' y = 0.36)
  const furnitureGroup = new THREE.Group();
  const tableTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 0.06, 1.25)), woodMat);
  tableTop.position.set(0, 0.33, 0);
  furnitureGroup.add(tableTop);
  const legGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.32, 0.07));
  for (const [lx, lz] of [
    [-0.58, -0.54],
    [0.58, -0.54],
    [-0.58, 0.54],
    [0.58, 0.54],
  ]) {
    const leg = new THREE.Mesh(legGeo, barkMat);
    leg.position.set(lx, 0.16, lz);
    furnitureGroup.add(leg);
  }
  group.add(furnitureGroup);

  // 9. Orb Spider Web (aligned with 'telarana' plane z = -0.18, center y = 0.66)
  const webGroup = new THREE.Group();
  const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.96, 4));
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(spokeGeo, silkMat);
    spoke.position.set(0, 0.66, -0.185);
    spoke.rotation.z = (i / 6) * Math.PI;
    webGroup.add(spoke);
  }
  for (let r = 1; r <= 4; r++) {
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(r * 0.11, 0.003, 4, 18)), silkMat);
    ring.position.set(0, 0.66, -0.185);
    webGroup.add(ring);
  }
  group.add(webGroup);

  // 10. Extra reusable 3D props: Fruit, Plant Debris (InstancedMesh), Dewdrops (InstancedMesh!)
  const fruitGroup = new THREE.Group();
  const berry = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 12, 9)), fruitMat);
  berry.position.set(0.14, 0.055, 0.12);
  const berryStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.035, 5)), barkMat);
  berryStem.position.set(0.14, 0.115, 0.12);
  fruitGroup.add(berry, berryStem);
  group.add(fruitGroup);

  const debrisGeo = trackGeo(new THREE.TetrahedronGeometry(0.0055, 0));
  const debrisInst = new THREE.InstancedMesh(debrisGeo, leafMat, 18);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 0.026 + (i % 4) * 0.026;
    dummy.position.set(Math.cos(a) * r, 0.0022, Math.sin(a) * r);
    dummy.scale.set(1.25, 0.28, 0.85);
    dummy.rotation.set(0, i * 0.7, 0.08);
    dummy.updateMatrix();
    debrisInst.setMatrixAt(i, dummy.matrix);
  }
  debrisInst.instanceMatrix.needsUpdate = true;
  group.add(debrisInst);

  const dropGeo = trackGeo(new THREE.SphereGeometry(0.0052, 9, 7));
  const dropInst = new THREE.InstancedMesh(dropGeo, dropMat, 10);
  const layoutDropletsForSurface = (surface: ArthropodSurfaceId) => {
    for (let i = 0; i < 10; i++) {
      if (surface === 'rama') {
        const z = -0.34 + (i / 9) * 0.68;
        const x = (i % 2 === 0 ? 1 : -1) * 0.018;
        const y = 0.614 + Math.sin(z * 1.4) * 0.035;
        dummy.position.set(x, y, z);
        dummy.scale.set(1.0, 0.62, 1.0);
        dummy.rotation.set(0, 0, 0);
      } else {
        const a = (i / 10) * Math.PI * 2 + 0.5;
        const r = 0.055 + (i % 3) * 0.05;
        dummy.position.set(Math.cos(a) * r, 0.0035, Math.sin(a) * r);
        dummy.scale.set(1.1, 0.62, 1.1);
        dummy.rotation.set(0, 0, 0);
      }
      dummy.updateMatrix();
      dropInst.setMatrixAt(i, dummy.matrix);
    }
    dropInst.instanceMatrix.needsUpdate = true;
  };
  layoutDropletsForSurface('suelo');
  group.add(dropInst);

  // 11. Animated Prey Insect (for Demo 8: Praying Mantis capturing prey!)
  const preyGroup = new THREE.Group();
  const preyBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4832, roughness: 0.4 }));
  const preyWingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
  );
  const preyBody = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.008, 0.018, 4, 6)), preyBodyMat);
  preyBody.rotation.x = Math.PI / 2;
  const pWingGeo = trackGeo(new THREE.PlaneGeometry(0.024, 0.011));
  const pwL = new THREE.Mesh(pWingGeo, preyWingMat);
  pwL.position.set(-0.014, 0.006, 0);
  const pwR = new THREE.Mesh(pWingGeo, preyWingMat);
  pwR.position.set(0.014, 0.006, 0);
  preyGroup.add(preyBody, pwL, pwR);
  preyGroup.visible = false;
  group.add(preyGroup);

  let activeSurf: ArthropodSurfaceId = 'suelo';
  let preyActive = false;

  return {
    group,
    setActiveState({ surface, prop, showPreyInsect }) {
      activeSurf = surface;
      preyActive = Boolean(showPreyInsect);

      rockGroup.visible = surface === 'roca' || (prop === 'roca' && surface === 'suelo');
      branchGroup.visible = surface === 'rama' || (prop === 'rama' && surface === 'suelo');
      leafSurfaceGroup.visible = surface === 'hoja' || (prop === 'hoja' && surface === 'suelo');
      flowerGroup.visible = surface === 'flor' || (prop === 'flor' && surface === 'suelo');
      trunkGroup.visible = surface === 'tronco';
      slopeGroup.visible = surface === 'inclinada';
      wallGroup.visible = surface === 'pared' || surface === 'techo';
      ceilingSlab.visible = surface === 'techo';
      furnitureGroup.visible = surface === 'mueble';
      webGroup.visible = surface === 'telarana' || prop === 'telarana';
      fruitGroup.visible = prop === 'fruta';
      debrisInst.visible = prop === 'restos_vegetales';
      dropInst.visible = prop === 'gotas_agua';
      preyGroup.visible = preyActive;

      // Lift extra props cleanly onto elevated surfaces when paired
      const basePropY =
        surface === 'roca'
          ? 0.24
          : surface === 'rama'
            ? 0.61
            : surface === 'hoja'
              ? 0.3
              : surface === 'mueble'
                ? 0.36
                : surface === 'tronco'
                  ? 0.3
                  : 0;
      fruitGroup.position.y = basePropY;
      debrisInst.position.y = basePropY;
      layoutDropletsForSurface(surface);
      dropInst.position.y = surface === 'rama' ? 0 : basePropY;
    },
    update(timeSec) {
      if (preyActive) {
        const baseY = activeSurf === 'rama' ? 0.655 : activeSurf === 'roca' ? 0.29 : 0.06;
        const cycle = (timeSec % 3.4) / 3.4;
        // Hover in front of mantis, then get pulled smoothly into mantis forelegs on strike!
        const caught = cycle > 0.44 && cycle < 0.84 ? 1 : 0;
        const zPos = caught ? 0.048 : 0.115 + Math.sin(timeSec * 3.8) * 0.014;
        preyGroup.position.set(
          caught ? 0 : Math.sin(timeSec * 4.5) * 0.012,
          baseY + (caught ? -0.008 : Math.cos(timeSec * 5.2) * 0.01),
          zPos
        );
        const flap = Math.sin(timeSec * 52) * (caught ? 0.2 : 0.65);
        pwL.rotation.z = flap;
        pwR.rotation.z = -flap;
      }
    },
    getPreyWorldPosition(out) {
      return preyGroup.getWorldPosition(out);
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      group.clear();
    },
  };
}

// =========================================================================
// ANIMA UNIVERSAL CHARACTER ADAPTER (Elenco & Escenarios Integration — Req 14!)
// =========================================================================
export function resolveAnimaActionForArthropod(
  config: ArthropodConfig,
  action: AnimaActionId
): ArthropodAnimationId {
  const sp = findArthropodSpecies(config.species);
  if ((sp.compatibleAnimations as readonly string[]).includes(action)) {
    return action as ArthropodAnimationId;
  }
  switch (action) {
    case 'walk':
      return resolveCompatibleArthropodAnimation(config.species, 'caminar');
    case 'run':
      return resolveCompatibleArthropodAnimation(config.species, 'correr');
    case 'look':
      return resolveCompatibleArthropodAnimation(config.species, 'explorar');
    case 'wave':
      return resolveCompatibleArthropodAnimation(
        config.species,
        sp.hasPincers
          ? 'abrir_cerrar_pinzas'
          : sp.canFly
            ? 'abrir_cerrar_alas'
            : 'mover_antenas'
      );
    default:
      return sp.defaultAnimation;
  }
}

/**
 * ANIMA Universal Character Adapter for custom arthropods.
 * Preserves true relative dimensions (no permanent inflation of real size!).
 * In Elenco, computeAnimaCharacterCamera uses macro framing automatically for `kind === 'arthropod'`.
 */
export function createArthropodCharacterHandleFromConfig(
  config: ArthropodConfig,
  options?: AnimaCharacterOptions
): AnimaCharacterHandle {
  const descriptor: AnimaCharacterDescriptor = buildArthropodDescriptor(config);
  const rig = createArthropodRig(config, {
    outline: options?.outline ?? config.outlineDefault,
    castShadow: options?.castShadow ?? false,
  });

  let currentAction: AnimaActionId =
    options?.action ?? descriptor.supportedAnimations[0] ?? config.defaultAnimation;

  rig.evaluateAtTime(0, {
    animation: resolveAnimaActionForArthropod(config, currentAction),
    behavior: config.behavior,
    surface: 'suelo',
    applySurfaceTransform: false,
  });

  return {
    id: descriptor.id,
    descriptor,
    group: rig.group,
    setAction(action: AnimaActionId, timeSec: number) {
      currentAction = action;
      rig.evaluateAtTime(timeSec, {
        animation: resolveAnimaActionForArthropod(config, currentAction),
        behavior: config.behavior,
        surface: 'suelo',
        applySurfaceTransform: false,
      });
    },
    setOutline(enabled: boolean) {
      rig.setOutline(enabled);
    },
    getHeadWorldPosition(out: THREE.Vector3) {
      return rig.getHeadWorldPosition(out);
    },
    update(timeSec: number) {
      rig.evaluateAtTime(timeSec, {
        animation: resolveAnimaActionForArthropod(config, currentAction),
        behavior: config.behavior,
        surface: 'suelo',
        applySurfaceTransform: false,
      });
    },
    dispose() {
      rig.dispose();
    },
  };
}
