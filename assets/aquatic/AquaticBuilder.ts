import * as THREE from 'three';
import type { AnimaActionId } from '../characters/animaCharactersData';
import type {
  AnimaCharacterHandle,
  AnimaCharacterOptions,
} from '../characters/AnimaCharacterBuilder';
import { enforceConstantSpineLength } from '../herps/SerpentineRig';
import { createDefaultAmphibianConfig } from '../herps/AmphibianCatalog';
import { createAmphibianRig } from '../herps/AmphibianBuilder';
import { createDefaultReptileConfig } from '../herps/ReptileCatalog';
import { createReptileRig } from '../herps/ReptileBuilder';
import { createDefaultBirdConfig } from '../birds/BirdCatalog';
import { createBirdRig } from '../birds/BirdBuilder';
import {
  type AquaticAnimationId,
  type AquaticBehaviorId,
  type AquaticConfig,
  type AquaticCrossSpeciesId,
} from './AquaticConfig';
import {
  buildAquaticDescriptor,
  findAquaticSpecies,
  resolveCompatibleAquaticAnimation,
} from './AquaticCatalog';
import { createAquaticMaterials } from './AquaticMaterials';
import {
  evaluateAquaticPose,
  evaluateCrossSpeciesAquaticDrive,
  type AquaticPoseSample,
} from './AquaticAnimations';
import type { SwimmingStateSample } from './SwimmingEngine';

export interface AquaticRigHandle {
  group: THREE.Group;
  config: AquaticConfig;
  bodyRadiusY: number;
  evaluateAtTime: (
    timeSec: number,
    options?: {
      animation?: AquaticAnimationId;
      behavior?: AquaticBehaviorId;
      swimState?: SwimmingStateSample;
      undulationFreqMult?: number;
      undulationAmpMult?: number;
      applySwimTransform?: boolean;
    }
  ) => AquaticPoseSample;
  setOutline: (enabled: boolean) => void;
  setJointMarkersVisible: (visible: boolean) => void;
  applyCameraDistanceLod: (distanceMeters: number) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

export interface CrossSpeciesAquaticRigHandle {
  group: THREE.Group;
  species: AquaticCrossSpeciesId;
  bodyRadiusY: number;
  evaluateAtTime: (
    timeSec: number,
    swimState: SwimmingStateSample,
    options?: { applySwimTransform?: boolean }
  ) => void;
  setOutline: (enabled: boolean) => void;
  setJointMarkersVisible: (visible: boolean) => void;
  applyCameraDistanceLod: (distanceMeters: number) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

const EEL_SEGMENTS = 22;
const EEL_RING_SIDES = 8;
const _tmpTan = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpUp = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

function createFinBladeGeo(
  points: [number, number][],
  thickness = 0.014
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 4,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function addMeshWithOutline(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  outlineMat: THREE.MeshBasicMaterial,
  outlineList: THREE.Mesh[],
  geos: THREE.BufferGeometry[],
  opts: {
    pos?: [number, number, number];
    rot?: [number, number, number];
    scale?: [number, number, number];
    outlineEnabled: boolean;
    outlineScale?: number;
    skipOutline?: boolean;
    castShadow?: boolean;
  }
): THREE.Mesh {
  geos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  if (opts.pos) mesh.position.set(...opts.pos);
  if (opts.rot) mesh.rotation.set(...opts.rot);
  if (opts.scale) mesh.scale.set(...opts.scale);
  mesh.castShadow = Boolean(opts.castShadow);
  mesh.receiveShadow = true;
  parent.add(mesh);

  if (!opts.skipOutline) {
    const out = new THREE.Mesh(geo, outlineMat);
    out.position.copy(mesh.position);
    out.rotation.copy(mesh.rotation);
    out.scale.copy(mesh.scale).multiplyScalar(opts.outlineScale ?? 1.07);
    out.visible = opts.outlineEnabled;
    parent.add(out);
    outlineList.push(out);
  }
  return mesh;
}

function makeJointSphere(
  radius: number,
  mat: THREE.MeshBasicMaterial,
  geos: THREE.BufferGeometry[],
  list: THREE.Mesh[]
): THREE.Mesh {
  const g = new THREE.SphereGeometry(radius, 8, 6);
  geos.push(g);
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 22;
  m.visible = false;
  list.push(m);
  return m;
}

/**
 * Builds an articulated, stylized 3D procedural rig for any of the 20 aquatic species.
 * Forward faces +Z, dorsal faces +Y, lateral left/right faces +/-X.
 */
export function createAquaticRig(
  config: AquaticConfig,
  options?: { outline?: boolean; castShadow?: boolean }
): AquaticRigHandle {
  const sp = findAquaticSpecies(config.species);
  const materials = createAquaticMaterials(config);
  const outlineInit = options?.outline ?? config.outlineDefault;
  const castShadow = options?.castShadow ?? false;
  let outlineWanted = outlineInit;

  const s = sp.previewScale * config.anatomy.overallSize;
  const lenK = config.anatomy.bodyLength;
  const buildK = config.anatomy.build;
  const headK = config.anatomy.headSize;
  const eyeK = config.anatomy.eyeSize;
  const finLenK = config.anatomy.finLength;
  const finWidK = config.anatomy.finWidth;
  const tailK = config.anatomy.tailSize;
  const armK = config.anatomy.armTentacleLength;

  const root = new THREE.Group();
  root.name = `aquatic-rig-${config.species}`;
  const swimAnchor = new THREE.Group();
  root.add(swimAnchor);
  const actorGroup = new THREE.Group();
  swimAnchor.add(actorGroup);

  const outlineList: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const lodDetails: THREE.Object3D[] = [];
  const jointMarkers: THREE.Mesh[] = [];
  const jointMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false });
  const extraMaterials: THREE.Material[] = [jointMat];

  // Shared animation pivot slots (populated per archetype)
  let headPivot = new THREE.Group();
  let jawPivot: THREE.Group | null = null;
  let operculumL: THREE.Group | null = null;
  let operculumR: THREE.Group | null = null;
  const spinePivots: THREE.Group[] = [];
  let tailPivot: THREE.Group | null = null;
  let dorsalPivot: THREE.Group | null = null;
  let pecL: THREE.Group | null = null;
  let pecR: THREE.Group | null = null;

  // Manta ray 3-segment wing pivots
  let mantaWings: {
    lInner: THREE.Group;
    lMid: THREE.Group;
    lOuter: THREE.Group;
    rInner: THREE.Group;
    rMid: THREE.Group;
    rOuter: THREE.Group;
  } | null = null;

  // Cetacean blowhole spray group
  let blowholeMist: THREE.Group | null = null;

  // Octopus & jellyfish articulated arms/tentacles + mantle/bell
  let mantleOrBellGroup: THREE.Group | null = null;
  const armChains: { seg1: THREE.Group; seg2: THREE.Group; seg3: THREE.Group; baseAngle: number }[] = [];

  // Moray eel continuous deformable tube references
  let eelTube: {
    bodyGeo: THREE.BufferGeometry;
    outlineGeo: THREE.BufferGeometry;
    crestGeo: THREE.BufferGeometry;
    points: THREE.Vector3[];
    totalLength: number;
    baseRadius: number;
    headAnchor: THREE.Group;
  } | null = null;

  const attachJoint = (parent: THREE.Object3D, radius = 0.022 * s) => {
    const j = makeJointSphere(radius, jointMat, geometries, jointMarkers);
    parent.add(j);
  };

  let bodyRadiusY = 0.16 * s * buildK;

  // ═══════════════════════════════════════════════════════════════════════════
  // ARCHETYPE BUILDERS (16 distinct silhouettes across 20 species)
  // ═══════════════════════════════════════════════════════════════════════════
  if (sp.archetype === 'moray_eel') {
    // ── MORAY EEL: Continuous deformable tube (reusing SerpentineRig arc-length solver!)
    const totalLength = 1.25 * s * lenK;
    const baseRadius = 0.044 * s * buildK;
    bodyRadiusY = baseRadius * 1.6;

    const vertCount = EEL_SEGMENTS * (EEL_RING_SIDES + 1);
    const posArr = new Float32Array(vertCount * 3);
    const outArr = new Float32Array(vertCount * 3);
    const uvArr = new Float32Array(vertCount * 2);
    const idxArr: number[] = [];

    for (let i = 0; i < EEL_SEGMENTS; i++) {
      const v = i / (EEL_SEGMENTS - 1);
      for (let r = 0; r <= EEL_RING_SIDES; r++) {
        const idx = i * (EEL_RING_SIDES + 1) + r;
        uvArr[idx * 2] = r / EEL_RING_SIDES;
        uvArr[idx * 2 + 1] = v * 4;
      }
    }
    for (let i = 0; i < EEL_SEGMENTS - 1; i++) {
      for (let r = 0; r < EEL_RING_SIDES; r++) {
        const a = i * (EEL_RING_SIDES + 1) + r;
        const b = (i + 1) * (EEL_RING_SIDES + 1) + r;
        const c = (i + 1) * (EEL_RING_SIDES + 1) + (r + 1);
        const d = i * (EEL_RING_SIDES + 1) + (r + 1);
        // Outward-facing CCW winding
        idxArr.push(a, d, b, b, d, c);
      }
    }

    const bodyGeo = new THREE.BufferGeometry();
    bodyGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    bodyGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    bodyGeo.setIndex(idxArr);
    geometries.push(bodyGeo);

    const outlineGeo = new THREE.BufferGeometry();
    outlineGeo.setAttribute('position', new THREE.BufferAttribute(outArr, 3));
    outlineGeo.setIndex(idxArr);
    geometries.push(outlineGeo);

    const bodyMesh = new THREE.Mesh(bodyGeo, materials.body);
    bodyMesh.castShadow = castShadow;
    actorGroup.add(bodyMesh);

    const outMesh = new THREE.Mesh(outlineGeo, materials.outline);
    outMesh.visible = outlineInit;
    actorGroup.add(outMesh);
    outlineList.push(outMesh);

    // Continuous dorsal ribbon fin crest along top of moray eel
    const crestPos = new Float32Array(EEL_SEGMENTS * 2 * 3);
    const crestIdx: number[] = [];
    for (let i = 0; i < EEL_SEGMENTS - 1; i++) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2 + 1;
      const d = (i + 1) * 2;
      crestIdx.push(a, b, c, a, c, d);
    }
    const crestGeo = new THREE.BufferGeometry();
    crestGeo.setAttribute('position', new THREE.BufferAttribute(crestPos, 3));
    crestGeo.setIndex(crestIdx);
    geometries.push(crestGeo);
    const crestMesh = new THREE.Mesh(crestGeo, materials.fin);
    actorGroup.add(crestMesh);

    // Sculpted Moray Eel Head + Hinged Toothed Jaw + Circular Gill Openings
    headPivot = new THREE.Group();
    actorGroup.add(headPivot);
    attachJoint(headPivot, 0.022 * s);

    addMeshWithOutline(
      headPivot,
      new THREE.ConeGeometry(0.055 * s * headK, 0.22 * s * headK, 7),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, 0.018 * s, 0.095 * s * headK],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.78, 1.0, 0.92],
        outlineEnabled: outlineInit,
        castShadow,
      }
    );

    jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.012 * s, 0.015 * s);
    headPivot.add(jawPivot);
    addMeshWithOutline(
      jawPivot,
      new THREE.ConeGeometry(0.044 * s * headK, 0.19 * s * headK, 6),
      materials.belly,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, -0.01 * s, 0.08 * s * headK],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.75, 1.0, 0.62],
        outlineEnabled: outlineInit,
      }
    );

    // Sharp needle teeth inside moray jaws
    const toothGeo = new THREE.ConeGeometry(0.005 * s, 0.022 * s, 4);
    geometries.push(toothGeo);
    for (let ti = 0; ti < 4; ti++) {
      const tz = (0.045 + ti * 0.032) * s * headK;
      for (const side of [-1, 1]) {
        const ut = new THREE.Mesh(toothGeo, materials.tooth);
        ut.position.set(side * 0.02 * s * headK, 0.002 * s, tz);
        ut.rotation.x = Math.PI;
        headPivot.add(ut);
        const lt = new THREE.Mesh(toothGeo, materials.tooth);
        lt.position.set(side * 0.018 * s * headK, 0.003 * s, tz - 0.01 * s);
        jawPivot.add(lt);
        lodDetails.push(ut, lt);
      }
    }

    // Bright yellow/golden eel eyes
    const eyeGeo = new THREE.SphereGeometry(0.016 * s * eyeK, 10, 8);
    geometries.push(eyeGeo);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, materials.eye);
      eye.position.set(side * 0.035 * s * headK, 0.026 * s * headK, 0.092 * s * headK);
      eye.rotation.y = side * Math.PI * 0.45;
      headPivot.add(eye);
    }

    const points = Array.from({ length: EEL_SEGMENTS }, (_, i) => {
      const u = i / (EEL_SEGMENTS - 1);
      return new THREE.Vector3(0, 0, (0.45 - u) * totalLength);
    });

    eelTube = {
      bodyGeo,
      outlineGeo,
      crestGeo,
      points,
      totalLength,
      baseRadius,
      headAnchor: headPivot,
    };
  } else if (sp.archetype === 'manta_ray') {
    // ── MANTA RAY: Broad diamond body + 3-segment undulating pectoral wings + cephalic lobes + whip tail
    bodyRadiusY = 0.14 * s;
    const torso = new THREE.Group();
    actorGroup.add(torso);
    attachJoint(torso, 0.025 * s);

    // Central flattened diamond disc
    addMeshWithOutline(
      torso,
      new THREE.OctahedronGeometry(0.28 * s, 1),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        scale: [1.15 * buildK, 0.28, 1.38 * lenK],
        outlineEnabled: outlineInit,
        castShadow,
      }
    );
    // Pale ventral underside plate
    addMeshWithOutline(
      torso,
      new THREE.SphereGeometry(0.24 * s, 10, 8),
      materials.belly,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, -0.024 * s, 0.02 * s],
        scale: [1.05 * buildK, 0.18, 1.24 * lenK],
        outlineEnabled: outlineInit,
        skipOutline: true,
      }
    );

    // Head + forward cephalic horn lobes
    headPivot = new THREE.Group();
    headPivot.position.set(0, 0, 0.3 * s * lenK);
    torso.add(headPivot);

    const lobeGeo = new THREE.ConeGeometry(0.038 * s * headK, 0.22 * s * headK, 6);
    for (const side of [-1, 1]) {
      addMeshWithOutline(
        headPivot,
        lobeGeo.clone(),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [side * 0.115 * s * headK, -0.005 * s, 0.1 * s * headK],
          rot: [Math.PI * 0.52, side * -0.14, 0],
          scale: [0.65, 1, 1.2],
          outlineEnabled: outlineInit,
        }
      );
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017 * s * eyeK, 8, 8), materials.eye);
      geometries.push(eye.geometry);
      eye.position.set(side * 0.165 * s * headK, 0.016 * s, 0.02 * s);
      eye.rotation.y = side * Math.PI * 0.45;
      headPivot.add(eye);
    }

    // 3-segment articulated left & right underwater-flight wings
    const buildWing = (side: -1 | 1) => {
      const inner = new THREE.Group();
      inner.position.set(side * 0.22 * s * buildK, 0, 0.04 * s);
      torso.add(inner);
      attachJoint(inner, 0.02 * s);

      const seg1Geo = createFinBladeGeo(
        [
          [0, 0.24 * s * finWidK],
          [side * 0.34 * s * finLenK, 0.16 * s * finWidK],
          [side * 0.34 * s * finLenK, -0.22 * s * finWidK],
          [0, -0.26 * s * finWidK],
        ],
        0.036 * s
      );
      seg1Geo.rotateX(Math.PI / 2);
      addMeshWithOutline(inner, seg1Geo, materials.body, materials.outline, outlineList, geometries, {
        outlineEnabled: outlineInit,
        castShadow,
      });

      const mid = new THREE.Group();
      mid.position.set(side * 0.33 * s * finLenK, 0, -0.02 * s);
      inner.add(mid);
      attachJoint(mid, 0.018 * s);

      const seg2Geo = createFinBladeGeo(
        [
          [0, 0.16 * s * finWidK],
          [side * 0.32 * s * finLenK, 0.06 * s * finWidK],
          [side * 0.32 * s * finLenK, -0.18 * s * finWidK],
          [0, -0.22 * s * finWidK],
        ],
        0.024 * s
      );
      seg2Geo.rotateX(Math.PI / 2);
      addMeshWithOutline(mid, seg2Geo, materials.body, materials.outline, outlineList, geometries, {
        outlineEnabled: outlineInit,
        castShadow,
      });

      const outer = new THREE.Group();
      outer.position.set(side * 0.31 * s * finLenK, 0, -0.04 * s);
      mid.add(outer);

      const seg3Geo = createFinBladeGeo(
        [
          [0, 0.06 * s * finWidK],
          [side * 0.26 * s * finLenK, -0.08 * s * finWidK],
          [0, -0.17 * s * finWidK],
        ],
        0.016 * s
      );
      seg3Geo.rotateX(Math.PI / 2);
      addMeshWithOutline(outer, seg3Geo, materials.fin, materials.outline, outlineList, geometries, {
        outlineEnabled: outlineInit,
      });

      return { inner, mid, outer };
    };

    const wl = buildWing(-1);
    const wr = buildWing(1);
    mantaWings = {
      lInner: wl.inner,
      lMid: wl.mid,
      lOuter: wl.outer,
      rInner: wr.inner,
      rMid: wr.mid,
      rOuter: wr.outer,
    };

    // Long slender whip tail
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.34 * s * lenK);
    torso.add(tailPivot);
    attachJoint(tailPivot, 0.018 * s);
    addMeshWithOutline(
      tailPivot,
      new THREE.ConeGeometry(0.022 * s, 0.72 * s * tailK, 6),
      materials.accent,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, 0, -0.36 * s * tailK],
        rot: [-Math.PI / 2, 0, 0],
        outlineEnabled: outlineInit,
      }
    );
  } else if (sp.archetype === 'octopus') {
    // ── OCTOPUS: Bulbous mantle + horizontal-pupil eyes + 8 articulated sucker arms
    bodyRadiusY = 0.22 * s;
    const baseGroup = new THREE.Group();
    actorGroup.add(baseGroup);
    attachJoint(baseGroup, 0.024 * s);

    mantleOrBellGroup = new THREE.Group();
    mantleOrBellGroup.position.set(0, 0.14 * s, -0.02 * s);
    baseGroup.add(mantleOrBellGroup);

    // Bulbous organic mantle dome tilted slightly backward
    addMeshWithOutline(
      mantleOrBellGroup,
      new THREE.DodecahedronGeometry(0.22 * s * headK, 1),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, 0.1 * s * headK, -0.04 * s],
        rot: [-0.28, 0, 0],
        scale: [0.96 * buildK, 1.24, 1.12 * lenK],
        outlineEnabled: outlineInit,
        castShadow,
      }
    );

    // Head base + protruding horizontal-pupil eyes + siphon
    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.06 * s, 0.06 * s);
    baseGroup.add(headPivot);

    addMeshWithOutline(
      headPivot,
      new THREE.SphereGeometry(0.14 * s * headK, 10, 8),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      { scale: [1.12, 0.84, 1.0], outlineEnabled: outlineInit }
    );

    const eyeGeo = new THREE.SphereGeometry(0.036 * s * eyeK, 12, 10);
    geometries.push(eyeGeo);
    for (const side of [-1, 1]) {
      const brow = addMeshWithOutline(
        headPivot,
        new THREE.SphereGeometry(0.044 * s * eyeK, 8, 6),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [side * 0.095 * s * headK, 0.062 * s * headK, 0.06 * s],
          scale: [1.05, 0.72, 1.1],
          outlineEnabled: outlineInit,
        }
      );
      void brow;
      const eye = new THREE.Mesh(eyeGeo, materials.eye);
      eye.position.set(side * 0.105 * s * headK, 0.045 * s * headK, 0.072 * s * headK);
      eye.rotation.y = side * Math.PI * 0.32;
      headPivot.add(eye);
    }

    // Siphon funnel on side
    addMeshWithOutline(
      headPivot,
      new THREE.CylinderGeometry(0.022 * s, 0.032 * s, 0.085 * s, 7),
      materials.fin,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0.115 * s * headK, -0.015 * s, -0.02 * s],
        rot: [0, 0, -0.9],
        outlineEnabled: outlineInit,
      }
    );

    // 8 articulated 3-segment arms with ventral pale suckers
    const segLen1 = 0.19 * s * armK;
    const segLen2 = 0.17 * s * armK;
    const segLen3 = 0.16 * s * armK;
    const suckerGeo = new THREE.CylinderGeometry(0.014 * s, 0.016 * s, 0.012 * s, 6);
    geometries.push(suckerGeo);

    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const armRoot = new THREE.Group();
      armRoot.position.set(Math.cos(angle) * 0.1 * s, -0.02 * s, Math.sin(angle) * 0.1 * s);
      armRoot.rotation.y = -angle + Math.PI / 2;
      baseGroup.add(armRoot);

      const seg1 = new THREE.Group();
      armRoot.add(seg1);
      attachJoint(seg1, 0.016 * s);
      addMeshWithOutline(
        seg1,
        new THREE.CylinderGeometry(0.034 * s * buildK, 0.048 * s * buildK, segLen1, 7),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, 0, segLen1 * 0.5],
          rot: [Math.PI / 2, 0, 0],
          outlineEnabled: outlineInit,
          castShadow,
        }
      );

      // Ventral suckers on segment 1
      for (let sk = 0; sk < 2; sk++) {
        const su = new THREE.Mesh(suckerGeo, materials.sucker);
        su.position.set(0, -0.036 * s * buildK, (0.32 + sk * 0.42) * segLen1);
        seg1.add(su);
        lodDetails.push(su);
      }

      const seg2 = new THREE.Group();
      seg2.position.set(0, 0, segLen1);
      seg1.add(seg2);
      addMeshWithOutline(
        seg2,
        new THREE.CylinderGeometry(0.022 * s * buildK, 0.034 * s * buildK, segLen2, 7),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, 0, segLen2 * 0.5],
          rot: [Math.PI / 2, 0, 0],
          outlineEnabled: outlineInit,
        }
      );
      for (let sk = 0; sk < 2; sk++) {
        const su = new THREE.Mesh(suckerGeo, materials.sucker);
        su.position.set(0, -0.024 * s * buildK, (0.3 + sk * 0.44) * segLen2);
        su.scale.setScalar(0.8);
        seg2.add(su);
        lodDetails.push(su);
      }

      const seg3 = new THREE.Group();
      seg3.position.set(0, 0, segLen2);
      seg2.add(seg3);
      addMeshWithOutline(
        seg3,
        new THREE.ConeGeometry(0.022 * s * buildK, segLen3, 6),
        materials.fin,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, 0, segLen3 * 0.5],
          rot: [Math.PI / 2, 0, 0],
          outlineEnabled: outlineInit,
        }
      );

      armChains.push({ seg1, seg2, seg3, baseAngle: angle });
    }
  } else if (sp.archetype === 'jellyfish') {
    // ── JELLYFISH: Translucent bioluminescent dome bell + 4 oral arms + 8 trailing tentacles
    bodyRadiusY = 0.28 * s;
    mantleOrBellGroup = new THREE.Group();
    mantleOrBellGroup.position.set(0, 0.14 * s, 0);
    actorGroup.add(mantleOrBellGroup);
    headPivot = mantleOrBellGroup;
    attachJoint(mantleOrBellGroup, 0.024 * s);

    // Translucent hemisphere bell dome
    const bellGeo = new THREE.SphereGeometry(0.24 * s * headK, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
    addMeshWithOutline(
      mantleOrBellGroup,
      bellGeo,
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        scale: [1.08 * buildK, 0.92 * lenK, 1.08 * buildK],
        outlineEnabled: outlineInit,
      }
    );

    // Inner glowing bioluminescent core/gonad crown
    addMeshWithOutline(
      mantleOrBellGroup,
      new THREE.OctahedronGeometry(0.11 * s * headK, 1),
      materials.accent,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, 0.04 * s, 0],
        scale: [1.0, 0.72, 1.0],
        outlineEnabled: outlineInit,
        skipOutline: true,
      }
    );

    // Scalloped glowing bell margin ring
    addMeshWithOutline(
      mantleOrBellGroup,
      new THREE.TorusGeometry(0.235 * s * headK * buildK, 0.018 * s, 6, 18),
      materials.fin,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, -0.02 * s, 0],
        rot: [Math.PI / 2, 0, 0],
        outlineEnabled: outlineInit,
        skipOutline: true,
      }
    );

    // 4 inner frilly oral arms + 8 outer trailing tentacles
    const tLen = 0.24 * s * armK;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? 0.17 * s * buildK : 0.08 * s * buildK;
      const isOral = i % 2 === 1;
      const anchor = new THREE.Group();
      anchor.position.set(Math.cos(ang) * rad, -0.02 * s, Math.sin(ang) * rad);
      mantleOrBellGroup.add(anchor);

      const seg1 = new THREE.Group();
      anchor.add(seg1);
      addMeshWithOutline(
        seg1,
        new THREE.CylinderGeometry(
          (isOral ? 0.022 : 0.008) * s,
          (isOral ? 0.016 : 0.007) * s,
          tLen,
          5
        ),
        isOral ? materials.fin : materials.accent,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, -tLen * 0.5, 0],
          outlineEnabled: outlineInit,
          skipOutline: true,
        }
      );

      const seg2 = new THREE.Group();
      seg2.position.set(0, -tLen, 0);
      seg1.add(seg2);
      addMeshWithOutline(
        seg2,
        new THREE.CylinderGeometry(
          (isOral ? 0.016 : 0.007) * s,
          (isOral ? 0.01 : 0.005) * s,
          tLen * 0.95,
          5
        ),
        materials.fin,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, -tLen * 0.475, 0],
          outlineEnabled: outlineInit,
          skipOutline: true,
        }
      );

      const seg3 = new THREE.Group();
      seg3.position.set(0, -tLen * 0.95, 0);
      seg2.add(seg3);
      addMeshWithOutline(
        seg3,
        new THREE.ConeGeometry((isOral ? 0.012 : 0.005) * s, tLen * 0.8, 5),
        materials.fin,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, -tLen * 0.4, 0],
          rot: [Math.PI, 0, 0],
          outlineEnabled: outlineInit,
          skipOutline: true,
        }
      );

      armChains.push({ seg1, seg2, seg3, baseAngle: ang });
    }
  } else if (sp.archetype === 'seahorse') {
    // ── SEAHORSE: Upright S-shaped armored torso + tubular snout + curled prehensile tail + fluttering dorsal fin
    bodyRadiusY = 0.28 * s;
    const torsoGroup = new THREE.Group();
    actorGroup.add(torsoGroup);
    attachJoint(torsoGroup, 0.02 * s);

    // Armored curved belly/chest rings
    const ringCount = 6;
    for (let i = 0; i < ringCount; i++) {
      const u = i / (ringCount - 1);
      const y = (0.16 - u * 0.34) * s * lenK;
      const z = Math.sin(u * Math.PI) * 0.075 * s;
      const rx = (0.045 + Math.sin(u * Math.PI) * 0.045) * s * buildK;
      const rz = (0.055 + Math.sin(u * Math.PI) * 0.065) * s * buildK;
      addMeshWithOutline(
        torsoGroup,
        new THREE.DodecahedronGeometry(1, 0),
        i % 2 === 0 ? materials.body : materials.belly,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, y, z],
          scale: [rx, 0.055 * s, rz],
          outlineEnabled: outlineInit,
          castShadow,
        }
      );
    }

    // Rapid-fluttering dorsal propulsion fin on back (-Z side)
    dorsalPivot = new THREE.Group();
    dorsalPivot.position.set(0, -0.02 * s, -0.048 * s * buildK);
    torsoGroup.add(dorsalPivot);
    const dorsalGeo = createFinBladeGeo(
      [
        [0, 0.08 * s * finWidK],
        [-0.12 * s * finLenK, 0.05 * s * finWidK],
        [-0.12 * s * finLenK, -0.06 * s * finWidK],
        [0, -0.08 * s * finWidK],
      ],
      0.01 * s
    );
    dorsalGeo.rotateY(Math.PI / 2);
    addMeshWithOutline(dorsalPivot, dorsalGeo, materials.fin, materials.outline, outlineList, geometries, {
      outlineEnabled: outlineInit,
      skipOutline: true,
    });

    // Horse-like head + coronet crest + elongated tubular snout
    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.22 * s * lenK, 0.02 * s);
    torsoGroup.add(headPivot);
    attachJoint(headPivot, 0.018 * s);

    addMeshWithOutline(
      headPivot,
      new THREE.DodecahedronGeometry(0.072 * s * headK, 0),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      { pos: [0, 0.03 * s, 0.02 * s], scale: [0.85, 1.05, 1.15], outlineEnabled: outlineInit, castShadow }
    );
    // Coronet crown
    addMeshWithOutline(
      headPivot,
      new THREE.ConeGeometry(0.038 * s * headK, 0.068 * s * headK, 5),
      materials.accent,
      materials.outline,
      outlineList,
      geometries,
      { pos: [0, 0.1 * s * headK, -0.01 * s], rot: [-0.25, 0, 0], outlineEnabled: outlineInit }
    );
    // Tubular snout pointing forward (+Z)
    addMeshWithOutline(
      headPivot,
      new THREE.CylinderGeometry(0.016 * s * headK, 0.028 * s * headK, 0.145 * s * headK, 7),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, 0.008 * s, 0.115 * s * headK],
        rot: [Math.PI * 0.54, 0, 0],
        outlineEnabled: outlineInit,
      }
    );

    // Tiny ear-like pectoral fins & eyes
    const eyeGeo = new THREE.SphereGeometry(0.018 * s * eyeK, 10, 8);
    geometries.push(eyeGeo);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, materials.eye);
      eye.position.set(side * 0.056 * s * headK, 0.042 * s * headK, 0.048 * s * headK);
      eye.rotation.y = side * Math.PI * 0.42;
      headPivot.add(eye);
    }

    pecL = new THREE.Group();
    pecL.position.set(-0.055 * s * headK, 0.015 * s, -0.025 * s);
    headPivot.add(pecL);
    pecR = new THREE.Group();
    pecR.position.set(0.055 * s * headK, 0.015 * s, -0.025 * s);
    headPivot.add(pecR);
    const earFin = createFinBladeGeo(
      [
        [0, 0.025 * s],
        [0.055 * s * finLenK, 0.015 * s],
        [0.055 * s * finLenK, -0.022 * s],
        [0, -0.022 * s],
      ],
      0.008 * s
    );
    addMeshWithOutline(pecL, earFin.clone(), materials.fin, materials.outline, outlineList, geometries, {
      rot: [0, Math.PI, 0],
      outlineEnabled: outlineInit,
      skipOutline: true,
    });
    addMeshWithOutline(pecR, earFin.clone(), materials.fin, materials.outline, outlineList, geometries, {
      outlineEnabled: outlineInit,
      skipOutline: true,
    });

    // Curled prehensile spiral tail
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, -0.18 * s * lenK, -0.01 * s);
    torsoGroup.add(tailPivot);
    attachJoint(tailPivot, 0.016 * s);

    let prev = tailPivot;
    for (let tIdx = 0; tIdx < 7; tIdx++) {
      const seg = new THREE.Group();
      const segL = (0.068 - tIdx * 0.005) * s * tailK;
      const rad = (0.032 - tIdx * 0.0034) * s * buildK;
      seg.position.set(0, tIdx === 0 ? 0 : -segL * 0.9, 0);
      seg.rotation.x = 0.44 + tIdx * 0.08;
      prev.add(seg);
      addMeshWithOutline(
        seg,
        new THREE.CylinderGeometry(rad * 0.85, rad, segL, 6),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        { pos: [0, -segL * 0.5, 0], outlineEnabled: outlineInit }
      );
      prev = seg;
    }
  } else if (
    sp.archetype === 'dolphin' ||
    sp.archetype === 'orca' ||
    sp.archetype === 'blue_whale'
  ) {
    // ── CETACEANS (DOLPHIN, ORCA, BLUE WHALE): Dorso-ventral articulated spine + HORIZONTAL FLUKES + BLOWHOLE MIST!
    const isWhale = sp.archetype === 'blue_whale';
    const isOrca = sp.archetype === 'orca';
    bodyRadiusY = (isWhale ? 0.24 : isOrca ? 0.22 : 0.17) * s * buildK;

    const chest = new THREE.Group();
    actorGroup.add(chest);
    attachJoint(chest, 0.028 * s);

    // Main anterior torso
    addMeshWithOutline(
      chest,
      new THREE.SphereGeometry(0.2 * s, 14, 10),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        scale: [
          (isWhale ? 1.18 : isOrca ? 1.12 : 0.86) * buildK,
          (isWhale ? 0.95 : isOrca ? 1.04 : 0.9) * buildK,
          (isWhale ? 2.15 : 1.72) * lenK,
        ],
        outlineEnabled: outlineInit,
        castShadow,
      }
    );

    // Ventral pale belly / throat pleats (blue whale has sculpted rorqual throat grooves!)
    addMeshWithOutline(
      chest,
      new THREE.SphereGeometry(0.185 * s, 12, 8),
      materials.belly,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, -0.055 * s * buildK, 0.06 * s * lenK],
        scale: [
          (isWhale ? 1.08 : 0.82) * buildK,
          0.62 * buildK,
          (isWhale ? 1.95 : 1.48) * lenK,
        ],
        outlineEnabled: outlineInit,
        skipOutline: true,
      }
    );

    // Sculpted Dorsal Fin (tall male blade on Orca, curved falcate on Dolphin, small rear dorsal on Blue Whale)
    dorsalPivot = new THREE.Group();
    dorsalPivot.position.set(
      0,
      (isWhale ? 0.15 : 0.16) * s * buildK,
      (isWhale ? -0.34 : -0.04) * s * lenK
    );
    chest.add(dorsalPivot);
    const dorsalPts: [number, number][] = isOrca
      ? [
          [0, 0],
          [-0.08 * s, 0.36 * s * finLenK],
          [-0.2 * s * finWidK, 0.32 * s * finLenK],
          [-0.24 * s * finWidK, 0],
        ]
      : isWhale
        ? [
            [0, 0],
            [-0.07 * s, 0.085 * s * finLenK],
            [-0.14 * s * finWidK, 0],
          ]
        : [
            [0, 0],
            [-0.08 * s, 0.19 * s * finLenK],
            [-0.19 * s * finWidK, 0.12 * s * finLenK],
            [-0.2 * s * finWidK, 0],
          ];
    const dorsalGeo = createFinBladeGeo(dorsalPts, 0.026 * s);
    dorsalGeo.rotateY(-Math.PI / 2);
    addMeshWithOutline(dorsalPivot, dorsalGeo, materials.fin, materials.outline, outlineList, geometries, {
      outlineEnabled: outlineInit,
      castShadow,
    });

    // Head + Blowhole + Animated Mist Plume + Species Rostrum
    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.01 * s, (isWhale ? 0.34 : 0.25) * s * lenK);
    chest.add(headPivot);
    attachJoint(headPivot, 0.022 * s);

    if (isWhale) {
      // Colossal broad flat U-shaped rostrum
      addMeshWithOutline(
        headPivot,
        new THREE.SphereGeometry(0.18 * s * headK, 12, 8),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, 0.02 * s, 0.22 * s * headK],
          scale: [1.15 * buildK, 0.56, 1.95],
          outlineEnabled: outlineInit,
          castShadow,
        }
      );
    } else if (isOrca) {
      // Blunt conical hydrodynamic orca head + iconic white eye patch
      addMeshWithOutline(
        headPivot,
        new THREE.SphereGeometry(0.165 * s * headK, 12, 8),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, 0.01 * s, 0.14 * s * headK],
          scale: [0.96, 0.88, 1.48],
          outlineEnabled: outlineInit,
          castShadow,
        }
      );
      for (const side of [-1, 1]) {
        addMeshWithOutline(
          headPivot,
          new THREE.SphereGeometry(0.055 * s * headK, 8, 6),
          materials.belly,
          materials.outline,
          outlineList,
          geometries,
          {
            pos: [side * 0.125 * s * headK, 0.028 * s, 0.1 * s * headK],
            scale: [0.35, 0.62, 1.55],
            outlineEnabled: outlineInit,
            skipOutline: true,
          }
        );
      }
    } else {
      // Classic dolphin rounded melon + distinct elongated rostrum/beak!
      addMeshWithOutline(
        headPivot,
        new THREE.SphereGeometry(0.14 * s * headK, 12, 8),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, 0.028 * s, 0.1 * s * headK],
          scale: [0.88, 0.88, 1.18],
          outlineEnabled: outlineInit,
          castShadow,
        }
      );
      addMeshWithOutline(
        headPivot,
        new THREE.ConeGeometry(0.048 * s * headK, 0.22 * s * headK, 8),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, -0.02 * s, 0.26 * s * headK],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.95, 1.0, 0.68],
          outlineEnabled: outlineInit,
        }
      );
    }

    // Articulated Lower Jaw
    jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.045 * s, 0.08 * s * headK);
    headPivot.add(jawPivot);
    addMeshWithOutline(
      jawPivot,
      new THREE.ConeGeometry(
        (isWhale ? 0.17 : isOrca ? 0.11 : 0.042) * s * headK,
        (isWhale ? 0.42 : isOrca ? 0.24 : 0.2) * s * headK,
        8
      ),
      materials.belly,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, -0.014 * s, (isWhale ? 0.18 : 0.11) * s * headK],
        rot: [Math.PI / 2, 0, 0],
        scale: [1.0, 1.0, 0.48],
        outlineEnabled: outlineInit,
      }
    );

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.018 * s * eyeK, 10, 8);
    geometries.push(eyeGeo);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, materials.eye);
      eye.position.set(
        side * (isWhale ? 0.19 : isOrca ? 0.135 : 0.105) * s * headK,
        -0.008 * s,
        (isWhale ? 0.16 : 0.14) * s * headK
      );
      eye.rotation.y = side * Math.PI * 0.45;
      headPivot.add(eye);
    }

    // Top Blowhole + Animated Mist Spray Plume (activates cleanly when breaching surface!)
    addMeshWithOutline(
      headPivot,
      new THREE.CylinderGeometry(0.02 * s, 0.024 * s, 0.012 * s, 7),
      materials.outline,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, (isWhale ? 0.125 : 0.145) * s * headK, 0.04 * s],
        outlineEnabled: outlineInit,
        skipOutline: true,
      }
    );

    blowholeMist = new THREE.Group();
    blowholeMist.position.set(0, (isWhale ? 0.14 : 0.16) * s * headK, 0.04 * s);
    blowholeMist.visible = false;
    headPivot.add(blowholeMist);
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xeafbff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    extraMaterials.push(mistMat);
    const mistGeo = new THREE.IcosahedronGeometry(0.042 * s, 0);
    geometries.push(mistGeo);
    for (let mi = 0; mi < 5; mi++) {
      const puff = new THREE.Mesh(mistGeo, mistMat);
      puff.position.set(
        ((mi % 3) - 1) * 0.032 * s * (mi * 0.35 + 0.5),
        (0.08 + mi * 0.085) * s,
        -mi * 0.018 * s
      );
      puff.scale.setScalar(0.65 + mi * 0.25);
      blowholeMist.add(puff);
    }

    // Articulated Pectoral Flippers
    const buildFlipper = (side: -1 | 1) => {
      const piv = new THREE.Group();
      piv.position.set(side * (isWhale ? 0.19 : 0.14) * s * buildK, -0.06 * s, 0.12 * s * lenK);
      chest.add(piv);
      attachJoint(piv, 0.018 * s);
      const flGeo = createFinBladeGeo(
        [
          [0, 0.05 * s],
          [side * (isWhale ? 0.36 : 0.24) * s * finLenK, -0.08 * s * finWidK],
          [side * (isWhale ? 0.28 : 0.16) * s * finLenK, -0.15 * s * finWidK],
          [0, -0.08 * s],
        ],
        0.022 * s
      );
      flGeo.rotateX(Math.PI / 2);
      addMeshWithOutline(piv, flGeo, materials.fin, materials.outline, outlineList, geometries, {
        outlineEnabled: outlineInit,
        castShadow,
      });
      return piv;
    };
    pecL = buildFlipper(-1);
    pecR = buildFlipper(1);

    // Articulated Posterior Spine (3 pitching segments) -> HORIZONTAL TAIL FLUKES!
    const seg1 = new THREE.Group();
    seg1.position.set(0, 0, -(isWhale ? 0.34 : 0.24) * s * lenK);
    chest.add(seg1);
    attachJoint(seg1, 0.02 * s);
    addMeshWithOutline(
      seg1,
      new THREE.CylinderGeometry(0.115 * s * buildK, 0.175 * s * buildK, 0.32 * s * lenK, 10),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      { pos: [0, 0, -0.15 * s * lenK], rot: [Math.PI / 2, 0, 0], outlineEnabled: outlineInit, castShadow }
    );

    const seg2 = new THREE.Group();
    seg2.position.set(0, 0, -0.29 * s * lenK);
    seg1.add(seg2);
    attachJoint(seg2, 0.018 * s);
    addMeshWithOutline(
      seg2,
      new THREE.CylinderGeometry(0.058 * s * buildK, 0.115 * s * buildK, 0.28 * s * lenK, 10),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      { pos: [0, 0, -0.13 * s * lenK], rot: [Math.PI / 2, 0, 0], outlineEnabled: outlineInit }
    );

    spinePivots.push(chest, seg1, seg2);

    // HORIZONTAL Cetacean Tail Flukes (wide across X, flat in Y, pitched via tailPitch!)
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.26 * s * lenK);
    seg2.add(tailPivot);
    attachJoint(tailPivot, 0.02 * s);
    const flukeW = (isWhale ? 0.44 : isOrca ? 0.36 : 0.28) * s * tailK;
    const flukeL = (isWhale ? 0.22 : 0.18) * s * tailK;
    const flukeGeo = createFinBladeGeo(
      [
        [0, 0.04 * s],
        [flukeW, -flukeL * 0.72],
        [flukeW * 0.62, -flukeL],
        [0, -flukeL * 0.38],
        [-flukeW * 0.62, -flukeL],
        [-flukeW, -flukeL * 0.72],
      ],
      0.02 * s
    );
    flukeGeo.rotateX(-Math.PI / 2);
    addMeshWithOutline(tailPivot, flukeGeo, materials.fin, materials.outline, outlineList, geometries, {
      outlineEnabled: outlineInit,
      castShadow,
    });
  } else if (sp.archetype === 'shark_white' || sp.archetype === 'shark_hammerhead') {
    // ── SHARKS (WHITE SHARK & HAMMERHEAD): 5 gill slits + toothed jaw + tall dorsal + VERTICAL HETEROCERCAL TAIL!
    const isHammer = sp.archetype === 'shark_hammerhead';
    bodyRadiusY = 0.22 * s * buildK;

    const chest = new THREE.Group();
    actorGroup.add(chest);
    attachJoint(chest, 0.026 * s);

    addMeshWithOutline(
      chest,
      new THREE.SphereGeometry(0.18 * s, 12, 10),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        scale: [0.92 * buildK, 0.96 * buildK, 1.95 * lenK],
        outlineEnabled: outlineInit,
        castShadow,
      }
    );
    // Countershaded pale shark belly
    addMeshWithOutline(
      chest,
      new THREE.SphereGeometry(0.165 * s, 10, 8),
      materials.belly,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, -0.045 * s * buildK, 0.04 * s],
        scale: [0.86 * buildK, 0.62 * buildK, 1.72 * lenK],
        outlineEnabled: outlineInit,
        skipOutline: true,
      }
    );

    // 5 authentic lateral gill slits on each flank
    const slitGeo = new THREE.BoxGeometry(0.012 * s, 0.088 * s * buildK, 0.008 * s);
    geometries.push(slitGeo);
    for (let g = 0; g < 5; g++) {
      for (const side of [-1, 1]) {
        const slit = new THREE.Mesh(slitGeo, materials.outline);
        slit.position.set(side * 0.155 * s * buildK, -0.005 * s, (0.21 - g * 0.036) * s * lenK);
        chest.add(slit);
        lodDetails.push(slit);
      }
    }

    // Iconic tall shark first dorsal fin
    dorsalPivot = new THREE.Group();
    dorsalPivot.position.set(0, 0.155 * s * buildK, 0.02 * s);
    chest.add(dorsalPivot);
    const dorsalGeo = createFinBladeGeo(
      [
        [0, 0],
        [-0.08 * s, 0.28 * s * finLenK],
        [-0.22 * s * finWidK, 0.2 * s * finLenK],
        [-0.22 * s * finWidK, 0],
      ],
      0.022 * s
    );
    dorsalGeo.rotateY(-Math.PI / 2);
    addMeshWithOutline(dorsalPivot, dorsalGeo, materials.fin, materials.outline, outlineList, geometries, {
      outlineEnabled: outlineInit,
      castShadow,
    });

    // Head: pointed white shark snout OR wide Hammerhead cephalofoil!
    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.01 * s, 0.28 * s * lenK);
    chest.add(headPivot);
    attachJoint(headPivot, 0.022 * s);

    if (isHammer) {
      // Narrow neck bridge + wide lateral T-shaped cephalofoil hammer bar with eyes on outer tips!
      addMeshWithOutline(
        headPivot,
        new THREE.BoxGeometry(0.46 * s * headK, 0.055 * s * headK, 0.125 * s * headK),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        { pos: [0, 0.02 * s, 0.16 * s * headK], outlineEnabled: outlineInit, castShadow }
      );
      addMeshWithOutline(
        headPivot,
        new THREE.CylinderGeometry(0.08 * s * headK, 0.13 * s * headK, 0.18 * s * headK, 8),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        { pos: [0, 0.012 * s, 0.06 * s * headK], rot: [Math.PI / 2, 0, 0], outlineEnabled: outlineInit }
      );
      const eyeGeo = new THREE.SphereGeometry(0.02 * s * eyeK, 10, 8);
      geometries.push(eyeGeo);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, materials.eye);
        eye.position.set(side * 0.232 * s * headK, 0.022 * s, 0.16 * s * headK);
        eye.rotation.y = side * Math.PI * 0.48;
        headPivot.add(eye);
      }
    } else {
      // Great White Shark conical pointed snout
      addMeshWithOutline(
        headPivot,
        new THREE.ConeGeometry(0.155 * s * headK, 0.34 * s * headK, 8),
        materials.body,
        materials.outline,
        outlineList,
        geometries,
        {
          pos: [0, 0.02 * s, 0.16 * s * headK],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.95, 1.0, 0.78],
          outlineEnabled: outlineInit,
          castShadow,
        }
      );
      const eyeGeo = new THREE.SphereGeometry(0.018 * s * eyeK, 10, 8);
      geometries.push(eyeGeo);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, materials.eye);
        eye.position.set(side * 0.115 * s * headK, 0.026 * s, 0.13 * s * headK);
        eye.rotation.y = side * Math.PI * 0.45;
        headPivot.add(eye);
      }
    }

    // Ventral Shark Jaw + Triangular Serrated Teeth!
    jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.045 * s, 0.04 * s * headK);
    headPivot.add(jawPivot);
    addMeshWithOutline(
      jawPivot,
      new THREE.ConeGeometry(0.115 * s * headK, 0.22 * s * headK, 7),
      materials.belly,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, -0.014 * s, 0.1 * s * headK],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.95, 1.0, 0.48],
        outlineEnabled: outlineInit,
      }
    );
    const sharkToothGeo = new THREE.ConeGeometry(0.011 * s, 0.026 * s, 4);
    geometries.push(sharkToothGeo);
    for (let ti = -2; ti <= 2; ti++) {
      const ut = new THREE.Mesh(sharkToothGeo, materials.tooth);
      ut.position.set(ti * 0.026 * s * headK, -0.032 * s, (0.14 - Math.abs(ti) * 0.022) * s * headK);
      ut.rotation.x = Math.PI;
      headPivot.add(ut);
      const lt = new THREE.Mesh(sharkToothGeo, materials.tooth);
      lt.position.set(ti * 0.022 * s * headK, 0.005 * s, (0.12 - Math.abs(ti) * 0.02) * s * headK);
      jawPivot.add(lt);
      lodDetails.push(ut, lt);
    }

    // Swept Shark Pectoral Fins
    const buildPec = (side: -1 | 1) => {
      const piv = new THREE.Group();
      piv.position.set(side * 0.14 * s * buildK, -0.075 * s, 0.1 * s * lenK);
      chest.add(piv);
      const g = createFinBladeGeo(
        [
          [0, 0.06 * s],
          [side * 0.34 * s * finLenK, -0.1 * s * finWidK],
          [side * 0.2 * s * finLenK, -0.18 * s * finWidK],
          [0, -0.08 * s],
        ],
        0.02 * s
      );
      g.rotateX(Math.PI / 2);
      addMeshWithOutline(piv, g, materials.fin, materials.outline, outlineList, geometries, {
        outlineEnabled: outlineInit,
        castShadow,
      });
      return piv;
    };
    pecL = buildPec(-1);
    pecR = buildPec(1);

    // 2 Posterior Lateral Spine Segments + Small Second Dorsal + VERTICAL HETEROCERCAL TAIL!
    const seg1 = new THREE.Group();
    seg1.position.set(0, 0, -0.28 * s * lenK);
    chest.add(seg1);
    attachJoint(seg1, 0.02 * s);
    addMeshWithOutline(
      seg1,
      new THREE.CylinderGeometry(0.095 * s * buildK, 0.155 * s * buildK, 0.32 * s * lenK, 9),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      { pos: [0, 0, -0.15 * s * lenK], rot: [Math.PI / 2, 0, 0], outlineEnabled: outlineInit, castShadow }
    );

    const seg2 = new THREE.Group();
    seg2.position.set(0, 0, -0.29 * s * lenK);
    seg1.add(seg2);
    attachJoint(seg2, 0.018 * s);
    addMeshWithOutline(
      seg2,
      new THREE.CylinderGeometry(0.048 * s * buildK, 0.095 * s * buildK, 0.26 * s * lenK, 8),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      { pos: [0, 0, -0.12 * s * lenK], rot: [Math.PI / 2, 0, 0], outlineEnabled: outlineInit }
    );
    // Small second dorsal fin
    const d2Geo = createFinBladeGeo(
      [
        [0, 0],
        [-0.04 * s, 0.085 * s],
        [-0.1 * s, 0],
      ],
      0.014 * s
    );
    d2Geo.rotateY(-Math.PI / 2);
    addMeshWithOutline(seg2, d2Geo, materials.fin, materials.outline, outlineList, geometries, {
      pos: [0, 0.068 * s * buildK, -0.05 * s],
      outlineEnabled: outlineInit,
    });

    spinePivots.push(chest, seg1, seg2);

    // Authentic VERTICAL Heterocercal Shark Tail (tall upper lobe, shorter lower lobe)
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.24 * s * lenK);
    seg2.add(tailPivot);
    attachJoint(tailPivot, 0.02 * s);
    const sharkTailGeo = createFinBladeGeo(
      [
        [0, 0.05 * s],
        [-0.34 * s * tailK, 0.34 * s * tailK],
        [-0.22 * s * tailK, 0.06 * s],
        [-0.14 * s * tailK, -0.01 * s],
        [-0.24 * s * tailK, -0.21 * s * tailK],
        [0, -0.04 * s],
      ],
      0.018 * s
    );
    sharkTailGeo.rotateY(-Math.PI / 2);
    addMeshWithOutline(tailPivot, sharkTailGeo, materials.fin, materials.outline, outlineList, geometries, {
      outlineEnabled: outlineInit,
      castShadow,
    });
  } else {
    // ── BONY FISH ARCHETYPES (6 distinct body/fin silhouettes: classic, fancy_veil, deep_disc, torpedo, catfish, piranha)
    const isVeil = sp.archetype === 'fish_fancy_veil';
    const isDisc = sp.archetype === 'fish_deep_disc';
    const isTorpedo = sp.archetype === 'fish_torpedo';
    const isCatfish = sp.archetype === 'fish_catfish';
    const isPiranha = sp.archetype === 'fish_piranha';

    const widthScale = (isCatfish ? 1.15 : isDisc || isPiranha ? 0.56 : isTorpedo ? 0.72 : 0.74) * buildK;
    const heightScale = (isDisc || isPiranha ? 1.48 : isCatfish ? 0.76 : isTorpedo ? 0.88 : 1.06) * buildK;
    const bodyLen = (isTorpedo ? 1.55 : isCatfish ? 1.38 : isDisc || isPiranha ? 0.98 : 1.18) * lenK;
    bodyRadiusY = 0.18 * s * heightScale;

    const chest = new THREE.Group();
    actorGroup.add(chest);
    attachJoint(chest, 0.02 * s);

    // Sculpted anterior body
    addMeshWithOutline(
      chest,
      new THREE.SphereGeometry(0.18 * s, 12, 10),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        scale: [widthScale, heightScale, bodyLen * 1.18],
        outlineEnabled: outlineInit,
        castShadow,
      }
    );

    // Distinct red piranha belly / light ventral keel
    addMeshWithOutline(
      chest,
      new THREE.SphereGeometry(0.155 * s, 10, 8),
      materials.belly,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, -0.055 * s * heightScale, 0.02 * s],
        scale: [widthScale * 0.92, heightScale * 0.65, bodyLen * 1.02],
        outlineEnabled: outlineInit,
        skipOutline: true,
      }
    );

    // Head + Hinged Jaw + Eyes + Opercula + Species Features (barbels / teeth)
    headPivot = new THREE.Group();
    headPivot.position.set(0, 0, 0.14 * s * bodyLen);
    chest.add(headPivot);
    attachJoint(headPivot, 0.018 * s);

    addMeshWithOutline(
      headPivot,
      new THREE.SphereGeometry(0.135 * s * headK, 10, 8),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, isPiranha ? 0.02 * s : 0, 0.065 * s * headK],
        scale: [
          (isCatfish ? 1.24 : widthScale * 1.04),
          (isCatfish ? 0.68 : heightScale * 0.88),
          isTorpedo ? 1.32 : 1.04,
        ],
        outlineEnabled: outlineInit,
      }
    );

    // Articulated Lower Jaw (prominent underbite for Piranha!)
    jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.042 * s * heightScale, 0.08 * s * headK);
    headPivot.add(jawPivot);
    addMeshWithOutline(
      jawPivot,
      new THREE.BoxGeometry(
        (isCatfish ? 0.15 : 0.095) * s * headK * widthScale,
        0.042 * s * headK,
        (isPiranha ? 0.125 : 0.095) * s * headK
      ),
      materials.belly,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, -0.01 * s, (isPiranha ? 0.058 : 0.042) * s * headK],
        rot: [isPiranha ? -0.18 : 0, 0, 0],
        outlineEnabled: outlineInit,
      }
    );

    // Piranha interlocking razor teeth
    if (sp.hasTeeth) {
      const tGeo = new THREE.ConeGeometry(0.009 * s, 0.024 * s, 4);
      geometries.push(tGeo);
      for (let ti = -2; ti <= 2; ti++) {
        const lt = new THREE.Mesh(tGeo, materials.tooth);
        lt.position.set(ti * 0.014 * s * headK, 0.018 * s, 0.095 * s * headK);
        jawPivot.add(lt);
        lodDetails.push(lt);
      }
    }

    // Catfish & Koi sensory barbels (whiskers)
    if (sp.hasBarbels) {
      const bLen = (isCatfish ? 0.24 : 0.085) * s * armK;
      const bGeo = new THREE.ConeGeometry(0.008 * s, bLen, 5);
      geometries.push(bGeo);
      for (const side of [-1, 1]) {
        const bUpper = new THREE.Mesh(bGeo, materials.accent);
        bUpper.position.set(side * 0.095 * s * headK, -0.012 * s, 0.15 * s * headK);
        bUpper.rotation.set(0.35, side * 0.45, side * -1.15);
        headPivot.add(bUpper);
        if (isCatfish) {
          const bLower = new THREE.Mesh(bGeo, materials.accent);
          bLower.position.set(side * 0.068 * s * headK, -0.036 * s, 0.145 * s * headK);
          bLower.scale.setScalar(0.74);
          bLower.rotation.set(0.65, side * 0.35, side * -0.95);
          headPivot.add(bLower);
          lodDetails.push(bLower);
        }
        lodDetails.push(bUpper);
      }
    }

    // Hinged Gill Opercula (left & right gill covers pulsing with respiration!)
    if (sp.hasOperculum) {
      const buildOp = (side: -1 | 1) => {
        const op = new THREE.Group();
        op.position.set(side * 0.128 * s * widthScale, 0, 0.06 * s * headK);
        headPivot.add(op);
        addMeshWithOutline(
          op,
          new THREE.BoxGeometry(0.018 * s, 0.125 * s * heightScale, 0.075 * s * headK),
          materials.accent,
          materials.outline,
          outlineList,
          geometries,
          { pos: [0, 0, -0.034 * s * headK], outlineEnabled: outlineInit, skipOutline: true }
        );
        return op;
      };
      operculumL = buildOp(-1);
      operculumR = buildOp(1);
    }

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.026 * s * eyeK, 10, 8);
    geometries.push(eyeGeo);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, materials.eye);
      eye.position.set(
        side * (isCatfish ? 0.125 : 0.095 * widthScale + 0.025) * s * headK,
        0.042 * s * heightScale,
        0.115 * s * headK
      );
      eye.rotation.y = side * Math.PI * 0.42;
      headPivot.add(eye);
    }

    // Dorsal Fin (dramatic flowing veil for Betta/Goldfish, tall spiny arch for Tilapia/Tang/Piranha, sleek blade for Tuna)
    dorsalPivot = new THREE.Group();
    dorsalPivot.position.set(0, 0.15 * s * heightScale, 0.03 * s);
    chest.add(dorsalPivot);
    const dorsalPts: [number, number][] = isVeil
      ? [
          [0.05 * s, 0],
          [-0.08 * s, 0.25 * s * finLenK],
          [-0.28 * s * finWidK, 0.28 * s * finLenK],
          [-0.32 * s * finWidK, 0.06 * s],
          [-0.18 * s, -0.02 * s],
        ]
      : isTorpedo
        ? [
            [0.04 * s, 0],
            [-0.05 * s, 0.15 * s * finLenK],
            [-0.14 * s * finWidK, 0.06 * s],
            [-0.16 * s * finWidK, 0],
          ]
        : [
            [0.06 * s, 0],
            [-0.02 * s, 0.14 * s * finLenK],
            [-0.22 * s * finWidK, 0.12 * s * finLenK],
            [-0.24 * s * finWidK, 0],
          ];
    const dorsalGeo = createFinBladeGeo(dorsalPts, 0.014 * s);
    dorsalGeo.rotateY(-Math.PI / 2);
    addMeshWithOutline(dorsalPivot, dorsalGeo, materials.fin, materials.outline, outlineList, geometries, {
      outlineEnabled: outlineInit,
      castShadow,
    });

    // Ventral / Anal Fin (flowing veil on Betta!)
    const analPts: [number, number][] = isVeil
      ? [
          [0.04 * s, 0],
          [-0.1 * s, -0.24 * s * finLenK],
          [-0.28 * s * finWidK, -0.2 * s * finLenK],
          [-0.24 * s, 0.02 * s],
        ]
      : [
          [0.02 * s, 0],
          [-0.08 * s, -0.1 * s * finLenK],
          [-0.16 * s * finWidK, -0.06 * s],
          [-0.14 * s, 0],
        ];
    const analGeo = createFinBladeGeo(analPts, 0.012 * s);
    analGeo.rotateY(-Math.PI / 2);
    addMeshWithOutline(chest, analGeo, materials.fin, materials.outline, outlineList, geometries, {
      pos: [0, -0.14 * s * heightScale, -0.04 * s],
      outlineEnabled: outlineInit,
    });

    // Articulated Pectoral Fins
    const buildFishPec = (side: -1 | 1) => {
      const piv = new THREE.Group();
      piv.position.set(side * 0.13 * s * widthScale, -0.04 * s * heightScale, 0.05 * s);
      chest.add(piv);
      attachJoint(piv, 0.014 * s);
      const pGeo = createFinBladeGeo(
        [
          [0, 0.03 * s],
          [side * 0.18 * s * finLenK, -0.02 * s],
          [side * 0.16 * s * finLenK, -0.1 * s * finWidK],
          [0, -0.06 * s],
        ],
        0.01 * s
      );
      pGeo.rotateX(Math.PI * 0.42);
      addMeshWithOutline(piv, pGeo, materials.fin, materials.outline, outlineList, geometries, {
        outlineEnabled: outlineInit,
      });
      return piv;
    };
    pecL = buildFishPec(-1);
    pecR = buildFishPec(1);

    // Posterior Articulated Body Segments -> VERTICAL CAUDAL FIN!
    const seg1 = new THREE.Group();
    seg1.position.set(0, 0, -0.15 * s * bodyLen);
    chest.add(seg1);
    attachJoint(seg1, 0.016 * s);
    addMeshWithOutline(
      seg1,
      new THREE.CylinderGeometry(
        0.078 * s * widthScale,
        0.135 * s * widthScale,
        0.2 * s * bodyLen,
        9
      ),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, 0, -0.095 * s * bodyLen],
        rot: [Math.PI / 2, 0, 0],
        scale: [1, 1, heightScale / Math.max(0.4, widthScale)],
        outlineEnabled: outlineInit,
      }
    );

    const seg2 = new THREE.Group();
    seg2.position.set(0, 0, -0.18 * s * bodyLen);
    seg1.add(seg2);
    attachJoint(seg2, 0.014 * s);
    addMeshWithOutline(
      seg2,
      new THREE.CylinderGeometry(
        0.036 * s * widthScale,
        0.075 * s * widthScale,
        0.15 * s * bodyLen,
        8
      ),
      materials.body,
      materials.outline,
      outlineList,
      geometries,
      {
        pos: [0, 0, -0.07 * s * bodyLen],
        rot: [Math.PI / 2, 0, 0],
        scale: [1, 1, heightScale / Math.max(0.4, widthScale)],
        outlineEnabled: outlineInit,
      }
    );

    spinePivots.push(chest, seg1, seg2);

    // VERTICAL Caudal Tail Fin (distinct shape: veil fan, crescent tuna, forked classic)
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.14 * s * bodyLen);
    seg2.add(tailPivot);
    attachJoint(tailPivot, 0.016 * s);

    const tailPts: [number, number][] = isVeil
      ? [
          [0, 0.05 * s],
          [-0.26 * s * tailK, 0.28 * s * tailK],
          [-0.36 * s * tailK, 0.14 * s * tailK],
          [-0.26 * s * tailK, 0],
          [-0.36 * s * tailK, -0.16 * s * tailK],
          [-0.24 * s * tailK, -0.28 * s * tailK],
          [0, -0.05 * s],
        ]
      : isTorpedo
        ? [
            [0, 0.03 * s],
            [-0.22 * s * tailK, 0.28 * s * tailK],
            [-0.14 * s * tailK, 0.04 * s],
            [-0.14 * s * tailK, -0.04 * s],
            [-0.22 * s * tailK, -0.28 * s * tailK],
            [0, -0.03 * s],
          ]
        : [
            [0, 0.04 * s],
            [-0.22 * s * tailK, 0.2 * s * tailK],
            [-0.14 * s * tailK, 0],
            [-0.22 * s * tailK, -0.2 * s * tailK],
            [0, -0.04 * s],
          ];
    const tailGeo = createFinBladeGeo(tailPts, 0.014 * s);
    tailGeo.rotateY(-Math.PI / 2);
    addMeshWithOutline(tailPivot, tailGeo, materials.fin, materials.outline, outlineList, geometries, {
      outlineEnabled: outlineInit,
      castShadow,
    });
  }

  // ── Per-frame procedural moray eel tube updater (ZERO allocations!)
  const updateMorayTube = (pose: AquaticPoseSample, timeSec: number) => {
    if (!eelTube) return;
    const { bodyGeo, outlineGeo, crestGeo, points, totalLength, baseRadius, headAnchor } = eelTube;
    const freq = 3.8 * (0.7 + 0.3 * Math.abs(pose.spineYaw[1]) * 3);
    const waveAmp = 0.095 * s + Math.abs(pose.spineYaw[2]) * 0.24 * s;

    for (let i = 0; i < EEL_SEGMENTS; i++) {
      const u = i / (EEL_SEGMENTS - 1);
      const z = (0.42 - u) * totalLength;
      const x = Math.sin(u * Math.PI * 2.6 - timeSec * freq) * waveAmp * (0.25 + 0.75 * u);
      const y = Math.cos(u * Math.PI * 1.4 - timeSec * 1.8) * 0.025 * s;
      points[i].set(x, y, z);
    }
    enforceConstantSpineLength(points, totalLength);

    const posAttr = bodyGeo.attributes.position as THREE.BufferAttribute;
    const outAttr = outlineGeo.attributes.position as THREE.BufferAttribute;
    const crestAttr = crestGeo.attributes.position as THREE.BufferAttribute;
    const outThick = 0.0045 * s;

    for (let i = 0; i < EEL_SEGMENTS; i++) {
      const u = i / (EEL_SEGMENTS - 1);
      const center = points[i];
      if (i === 0) _tmpTan.subVectors(points[0], points[1]);
      else if (i === EEL_SEGMENTS - 1) _tmpTan.subVectors(points[i - 1], points[i]);
      else _tmpTan.subVectors(points[i - 1], points[i + 1]);
      if (_tmpTan.lengthSq() < 1e-6) _tmpTan.set(0, 0, 1);
      else _tmpTan.normalize();

      _tmpRight.crossVectors(_tmpTan, _worldUp);
      if (_tmpRight.lengthSq() < 1e-5) _tmpRight.set(1, 0, 0);
      else _tmpRight.normalize();
      _tmpUp.crossVectors(_tmpRight, _tmpTan).normalize();

      const taper = u < 0.1 ? 0.85 + u * 1.5 : 1 - Math.pow((u - 0.1) / 0.9, 1.3) * 0.72;
      const rx = Math.max(0.005, baseRadius * taper * 0.78);
      const ry = Math.max(0.006, baseRadius * taper * 1.12);

      for (let r = 0; r <= EEL_RING_SIDES; r++) {
        const ang = (r / EEL_RING_SIDES) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const vx = center.x + _tmpRight.x * ca * rx + _tmpUp.x * sa * ry;
        const vy = center.y + _tmpRight.y * ca * rx + _tmpUp.y * sa * ry;
        const vz = center.z + _tmpRight.z * ca * rx + _tmpUp.z * sa * ry;
        const idx = i * (EEL_RING_SIDES + 1) + r;
        posAttr.setXYZ(idx, vx, vy, vz);
        const nx = _tmpRight.x * ca + _tmpUp.x * sa;
        const ny = _tmpRight.y * ca + _tmpUp.y * sa;
        const nz = _tmpRight.z * ca + _tmpUp.z * sa;
        outAttr.setXYZ(idx, vx + nx * outThick, vy + ny * outThick, vz + nz * outThick);
      }

      // Dorsal ribbon crest vertices
      const crestH = (0.042 * finLenK * s) * (1 - u * 0.55);
      const waveOff = Math.sin(u * Math.PI * 3 - timeSec * 5) * 0.014 * s;
      crestAttr.setXYZ(i * 2, center.x, center.y + ry * 0.85, center.z);
      crestAttr.setXYZ(
        i * 2 + 1,
        center.x + _tmpRight.x * waveOff,
        center.y + ry * 0.85 + crestH,
        center.z + _tmpRight.z * waveOff
      );
    }

    posAttr.needsUpdate = true;
    outAttr.needsUpdate = true;
    crestAttr.needsUpdate = true;
    bodyGeo.computeVertexNormals();
    crestGeo.computeVertexNormals();

    headAnchor.position.copy(points[0]);
    headAnchor.rotation.set(pose.headPitch, pose.spineYaw[0] * 0.8 + pose.headYaw, 0);
  };

  // ── Per-frame evaluation applying AquaticPoseSample + optional SwimmingStateSample
  const evaluateAtTime = (
    timeSec: number,
    evalOpts?: {
      animation?: AquaticAnimationId;
      behavior?: AquaticBehaviorId;
      swimState?: SwimmingStateSample;
      undulationFreqMult?: number;
      undulationAmpMult?: number;
      applySwimTransform?: boolean;
    }
  ): AquaticPoseSample => {
    const anim = resolveCompatibleAquaticAnimation(
      config.species,
      evalOpts?.animation ?? config.defaultAnimation
    );
    const beh = evalOpts?.behavior ?? config.behavior;
    const pose = evaluateAquaticPose(config, anim, timeSec, beh, {
      undulationFreqMult: evalOpts?.undulationFreqMult,
      undulationAmpMult: evalOpts?.undulationAmpMult,
      swimState: evalOpts?.swimState,
    });

    // Apply world swimming transform (position + orientation) when enabled
    if (evalOpts?.swimState && evalOpts.applySwimTransform !== false) {
      const st = evalOpts.swimState;
      swimAnchor.position.set(st.position.x, st.position.y + pose.bodyBobY, st.position.z);
      swimAnchor.rotation.set(st.pitchRad, st.yawRad, st.rollRad + pose.bodyRoll, 'YXZ');
    } else {
      swimAnchor.position.set(0, pose.bodyBobY, 0);
      swimAnchor.rotation.set(0, 0, pose.bodyRoll, 'YXZ');
    }

    // Apply archetype joint articulations
    if (eelTube) {
      updateMorayTube(pose, timeSec);
    } else if (mantaWings) {
      mantaWings.lInner.rotation.z = pose.mantaWingInner;
      mantaWings.lMid.rotation.z = pose.mantaWingMid - pose.mantaWingInner * 0.45;
      mantaWings.lOuter.rotation.z = pose.mantaWingOuter - pose.mantaWingMid * 0.45;
      mantaWings.rInner.rotation.z = -pose.mantaWingInner;
      mantaWings.rMid.rotation.z = -(pose.mantaWingMid - pose.mantaWingInner * 0.45);
      mantaWings.rOuter.rotation.z = -(pose.mantaWingOuter - pose.mantaWingMid * 0.45);
      if (tailPivot) {
        tailPivot.rotation.x = pose.tailPitch;
        tailPivot.rotation.y = pose.tailYaw;
      }
    } else if (sp.archetype === 'octopus') {
      if (mantleOrBellGroup) {
        mantleOrBellGroup.scale.set(pose.bellScaleXZ, pose.bellScaleY, pose.bellScaleXZ);
      }
      for (let i = 0; i < armChains.length; i++) {
        const ch = armChains[i];
        const wave = pose.armAngles[i % 8];
        const curl = pose.armCurl[i % 8];
        ch.seg1.rotation.x = 0.25 + (1 - pose.armSpread) * 0.85 + wave * 0.45;
        ch.seg1.rotation.y = wave * 0.55;
        ch.seg2.rotation.x = curl * 0.65 + wave * 0.35;
        ch.seg3.rotation.x = curl * 0.95 - wave * 0.4;
      }
      materials.applyOctopusColorShift(pose.octopusColorShift, config.skin.octopusShiftColor);
    } else if (sp.archetype === 'jellyfish') {
      if (mantleOrBellGroup) {
        mantleOrBellGroup.scale.set(pose.bellScaleXZ, pose.bellScaleY, pose.bellScaleXZ);
      }
      for (let i = 0; i < armChains.length; i++) {
        const ch = armChains[i];
        const w = pose.armAngles[i % 8];
        ch.seg1.rotation.z = pose.tentacleSway + w * 0.45;
        ch.seg1.rotation.x = Math.cos(timeSec * 1.4 + i) * 0.16;
        ch.seg2.rotation.z = -w * 0.55 + pose.tentacleSway * 0.4;
        ch.seg3.rotation.z = w * 0.72;
      }
      materials.setBioluminescencePulse(pose.biolumPulse);
    } else if (sp.archetype === 'seahorse') {
      if (dorsalPivot) {
        dorsalPivot.rotation.y = pose.dorsalFlutter;
      }
      if (pecL) pecL.rotation.y = pose.pectoralLeftFlap;
      if (pecR) pecR.rotation.y = -pose.pectoralRightFlap;
      if (tailPivot) tailPivot.rotation.x = pose.tailPitch;
      headPivot.rotation.set(pose.headPitch, pose.headYaw, 0);
    } else {
      // Fish, Sharks & Cetaceans articulated spine
      const isCetacean = sp.locomotion === 'cola_vertical_cetaceo';
      for (let i = 0; i < spinePivots.length; i++) {
        if (isCetacean) {
          spinePivots[i].rotation.x = pose.spinePitch[Math.min(3, i)];
          spinePivots[i].rotation.y = pose.spineYaw[Math.min(3, i)] * 0.25;
        } else {
          spinePivots[i].rotation.y = pose.spineYaw[Math.min(3, i)];
          spinePivots[i].rotation.x = pose.spinePitch[Math.min(3, i)] * 0.2;
        }
      }
      if (tailPivot) {
        if (isCetacean) {
          tailPivot.rotation.x = pose.tailPitch;
          tailPivot.rotation.y = 0;
        } else {
          tailPivot.rotation.y = pose.tailYaw;
          tailPivot.rotation.x = 0;
        }
      }
      if (dorsalPivot) {
        dorsalPivot.rotation.z = pose.dorsalWave;
      }
      if (pecL) {
        pecL.rotation.z = pose.pectoralLeftFlap;
        pecL.rotation.y = pose.pectoralSweep;
      }
      if (pecR) {
        pecR.rotation.z = -pose.pectoralRightFlap;
        pecR.rotation.y = -pose.pectoralSweep;
      }
      headPivot.rotation.set(pose.headPitch, pose.headYaw, 0);
    }

    // Shared jaw, opercula & cetacean blowhole spray
    if (jawPivot) {
      jawPivot.rotation.x = pose.jawOpenRad;
    }
    if (operculumL && operculumR) {
      operculumL.rotation.y = -0.05 - pose.operculumFlare * 0.24;
      operculumR.rotation.y = 0.05 + pose.operculumFlare * 0.24;
    }
    if (blowholeMist) {
      const showMist = pose.blowholeSpray > 0.04;
      blowholeMist.visible = showMist;
      if (showMist) {
        const sc = 0.45 + pose.blowholeSpray * 1.15;
        blowholeMist.scale.set(sc * 0.85, sc * 1.35, sc * 0.85);
      }
    }

    return pose;
  };

  // Initialize pose at t=0 so bounding boxes are valid immediately
  evaluateAtTime(0);

  return {
    group: root,
    config,
    bodyRadiusY,
    evaluateAtTime,
    setOutline(enabled: boolean) {
      outlineWanted = enabled;
      for (const m of outlineList) {
        m.visible = enabled;
      }
    },
    setJointMarkersVisible(visible: boolean) {
      for (const m of jointMarkers) {
        m.visible = visible;
      }
    },
    applyCameraDistanceLod(distanceMeters: number) {
      const showFine = distanceMeters < 6.5;
      for (const d of lodDetails) {
        d.visible = showFine;
      }
      const showOutline = outlineWanted && distanceMeters < 11;
      for (const m of outlineList) {
        m.visible = showOutline;
      }
    },
    getHeadWorldPosition(out: THREE.Vector3) {
      return headPivot.getWorldPosition(out);
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of extraMaterials) m.dispose();
      materials.dispose();
      root.clear();
    },
  };
}

/**
 * Integrates existing previous-update animals (Axolotl, Aquatic Turtle, Crocodile, Duck)
 * directly with SwimmingEngine WITHOUT rebuilding or removing their original builders/animations!
 */
export function createCrossSpeciesAquaticRig(
  species: AquaticCrossSpeciesId,
  options?: { outline?: boolean }
): CrossSpeciesAquaticRigHandle {
  const root = new THREE.Group();
  root.name = `aquatic-cross-rig-${species}`;
  const swimAnchor = new THREE.Group();
  root.add(swimAnchor);
  const outline = options?.outline ?? true;

  if (species === 'ajolote') {
    const cfg = createDefaultAmphibianConfig('ajolote');
    const rig = createAmphibianRig(cfg, { outline, applySurfaceTransform: false });
    rig.group.scale.setScalar(1.35);
    swimAnchor.add(rig.group);
    return {
      group: root,
      species,
      bodyRadiusY: 0.14,
      evaluateAtTime(timeSec, swimState, opts) {
        const drive = evaluateCrossSpeciesAquaticDrive('ajolote', timeSec, swimState);
        rig.evaluateAtTime(timeSec, {
          animation: drive.nativeAnimation as 'nado_basico' | 'mover_branquias',
          behavior: 'curioso',
          applySurfaceTransform: false,
        });
        if (opts?.applySwimTransform !== false) {
          swimAnchor.position.set(swimState.position.x, swimState.position.y + drive.bobY, swimState.position.z);
          swimAnchor.rotation.set(drive.bodyPitchRad, swimState.yawRad, drive.bodyRollRad, 'YXZ');
        }
      },
      setOutline: (e) => rig.setOutline(e),
      setJointMarkersVisible: (v) => rig.setJointMarkersVisible(v),
      applyCameraDistanceLod: (d) => rig.applyCameraDistanceLod(d),
      getHeadWorldPosition: (out) => rig.getHeadWorldPosition(out),
      dispose: () => {
        rig.dispose();
        root.clear();
      },
    };
  }

  if (species === 'tortuga_acuatica' || species === 'cocodrilo') {
    const cfg = createDefaultReptileConfig(species);
    const rig = createReptileRig(cfg, { outline, applySurfaceTransform: false });
    rig.group.scale.setScalar(species === 'tortuga_acuatica' ? 1.15 : 0.78);
    swimAnchor.add(rig.group);
    return {
      group: root,
      species,
      bodyRadiusY: species === 'tortuga_acuatica' ? 0.16 : 0.18,
      evaluateAtTime(timeSec, swimState, opts) {
        const drive = evaluateCrossSpeciesAquaticDrive(species, timeSec, swimState);
        rig.evaluateAtTime(timeSec, {
          animation: drive.nativeAnimation as 'nadar_basico' | 'ondulacion_cola' | 'caminar',
          behavior: 'curioso',
          applySurfaceTransform: false,
        });
        if (opts?.applySwimTransform !== false) {
          swimAnchor.position.set(swimState.position.x, swimState.position.y + drive.bobY, swimState.position.z);
          swimAnchor.rotation.set(drive.bodyPitchRad, swimState.yawRad, drive.bodyRollRad, 'YXZ');
        }
      },
      setOutline: (e) => rig.setOutline(e),
      setJointMarkersVisible: (v) => rig.setJointMarkersVisible(v),
      applyCameraDistanceLod: (d) => rig.applyCameraDistanceLod(d),
      getHeadWorldPosition: (out) => rig.getHeadWorldPosition(out),
      dispose: () => {
        rig.dispose();
        root.clear();
      },
    };
  }

  // Pato (reusing existing BirdBuilder rig floating gracefully at surfaceY)
  const birdCfg = createDefaultBirdConfig('pato');
  const birdRig = createBirdRig(birdCfg, { outline });
  birdRig.group.scale.setScalar(1.08);
  swimAnchor.add(birdRig.group);
  birdRig.setAnimation('respiracion', 0, true);
  return {
    group: root,
    species: 'pato',
    bodyRadiusY: 0.2,
    evaluateAtTime(timeSec, swimState, opts) {
      const drive = evaluateCrossSpeciesAquaticDrive('pato', timeSec, swimState);
      birdRig.setAnimation(swimState.speed > 0.12 ? 'caminar' : 'respiracion', timeSec, false);
      birdRig.update(timeSec);
      if (opts?.applySwimTransform !== false) {
        swimAnchor.position.set(swimState.position.x, swimState.position.y + drive.bobY, swimState.position.z);
        swimAnchor.rotation.set(drive.bodyPitchRad, swimState.yawRad, drive.bodyRollRad, 'YXZ');
      }
    },
    setOutline: (e) => birdRig.setOutline(e),
    setJointMarkersVisible: (v) => birdRig.setJointMarkersVisible(v),
    applyCameraDistanceLod: () => {},
    getHeadWorldPosition: (out) => birdRig.getHeadWorldPosition(out),
    dispose: () => {
      birdRig.dispose();
      root.clear();
    },
  };
}

/**
 * Maps either a specialized AquaticAnimationId OR a legacy generic AnimaActionId
 * ('idle', 'walk', 'run', 'look', 'sit', etc.) to a compatible AquaticAnimationId.
 */
export function resolveAnimaActionForAquatic(
  config: AquaticConfig,
  action: AnimaActionId
): AquaticAnimationId {
  const sp = findAquaticSpecies(config.species);
  if ((sp.compatibleAnimations as readonly string[]).includes(action)) {
    return action as AquaticAnimationId;
  }
  switch (action) {
    case 'walk':
      return resolveCompatibleAquaticAnimation(config.species, 'nadar_lento');
    case 'run':
      return resolveCompatibleAquaticAnimation(config.species, 'nadar_rapido');
    case 'look':
    case 'talk':
      return resolveCompatibleAquaticAnimation(config.species, 'explorar');
    case 'sit':
    case 'lie':
      return resolveCompatibleAquaticAnimation(config.species, 'descansar_fondo');
    case 'wave':
      return resolveCompatibleAquaticAnimation(
        config.species,
        sp.canBreachSurface ? 'respirar_superficie' : 'extender_brazos'
      );
    default:
      return sp.defaultAnimation;
  }
}

/**
 * ANIMA Universal Character Adapter for custom aquatic animals so they work directly
 * in Elenco, Escenarios, and future ANIMA 3D Studio timelines with their specialized animations.
 */
export function createAquaticCharacterHandleFromConfig(
  config: AquaticConfig,
  options?: AnimaCharacterOptions
): AnimaCharacterHandle {
  const descriptor = buildAquaticDescriptor(config);
  const rig = createAquaticRig(config, {
    outline: options?.outline ?? config.outlineDefault,
    castShadow: options?.castShadow ?? false,
  });

  const showcaseRoot = new THREE.Group();
  showcaseRoot.name = `aquatic_showcase_${descriptor.id}`;
  showcaseRoot.add(rig.group);

  let currentAction: AnimaActionId = options?.action ?? descriptor.supportedAnimations[0] ?? 'nadar_lento';
  rig.evaluateAtTime(0, {
    animation: resolveAnimaActionForAquatic(config, currentAction),
    behavior: config.behavior,
    applySwimTransform: false,
  });

  // Normalize visual span and floor clearance so every aquatic species (guppy to blue whale/octopus)
  // frames cleanly inside Elenco and Escenarios without clipping the floor or overflowing the viewport.
  showcaseRoot.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(rig.group);
  if (!bounds.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);
    const maxDim = Math.max(0.12, size.x, size.y, size.z);
    const targetSpan = THREE.MathUtils.clamp(maxDim, 0.72, 1.08);
    const normScale = targetSpan / maxDim;
    rig.group.scale.multiplyScalar(normScale);

    const scaledMinY = bounds.min.y * normScale;
    const scaledCenterY = center.y * normScale;
    const targetCenterY = 0.58;
    const liftFromCenter = targetCenterY - scaledCenterY;
    const minClearanceLift = 0.16 - scaledMinY;
    rig.group.position.set(
      -center.x * normScale,
      Math.max(liftFromCenter, minClearanceLift),
      -center.z * normScale
    );
  } else {
    rig.group.position.y = Math.max(0.55, rig.bodyRadiusY + 0.35);
  }

  return {
    id: descriptor.id,
    descriptor,
    group: showcaseRoot,
    setAction(action: AnimaActionId, timeSec: number) {
      currentAction = action;
      rig.evaluateAtTime(timeSec, {
        animation: resolveAnimaActionForAquatic(config, currentAction),
        behavior: config.behavior,
        applySwimTransform: false,
      });
    },
    setOutline(enabled: boolean) {
      rig.setOutline(enabled);
    },
    getHeadWorldPosition(out: THREE.Vector3) {
      return rig.getHeadWorldPosition(out);
    },
    update(timeSec: number) {
      const anim = resolveAnimaActionForAquatic(config, currentAction);
      rig.evaluateAtTime(timeSec, {
        animation: anim,
        behavior: config.behavior,
        applySwimTransform: false,
      });
    },
    dispose() {
      rig.dispose();
      showcaseRoot.clear();
    },
  };
}
