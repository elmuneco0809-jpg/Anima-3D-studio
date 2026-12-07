import * as THREE from 'three';
import {
  PEDRO_METRICS,
  type PedroPartId,
  computeHeightNormalizationScale,
} from './pedroConfig';
import type { PedroMaterials } from './pedroMaterials';
import {
  applyFacialStateToPedro,
  createNeutralFacialState,
  type PedroFacialJoints,
  type PedroFacialState,
} from './pedroFaceRig';
import {
  applyUniversalFacialStateToPedro,
  type UniversalFacialState,
} from '../facial';
import type { UpperBodyPoseState } from './pedroPose';
import type { HumanLocomotionFrame } from '../locomotion/HumanLocomotionSolver';
import {
  createNeutralUniversalFacialState,
} from '../facial';

export interface PedroUpperBodyJoints {
  pelvisPivot: THREE.Group;
  spinePivot: THREE.Group;
  upperBodyBreath: THREE.Group;
  headPivot: THREE.Group;
  upperLidL: THREE.Group;
  lowerLidL: THREE.Group;
  upperLidR: THREE.Group;
  lowerLidR: THREE.Group;
  clavicleL: THREE.Group;
  clavicleR: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  wristL: THREE.Group;
  wristR: THREE.Group;
  fingersL: THREE.Group;
  fingersR: THREE.Group;
  thumbL: THREE.Group;
  thumbR: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  ankleL: THREE.Group;
  ankleR: THREE.Group;
}

export interface PedroCharacterRig {
  root: THREE.Group;
  parts: Record<PedroPartId, THREE.Group>;
  partTargets: Record<PedroPartId, THREE.Object3D[]>;
  joints: PedroUpperBodyJoints;
  facialJoints: PedroFacialJoints;
  measuredHeight: number;
  wingspan: number;
  applyPose: (pose: UpperBodyPoseState, applyEyelids?: boolean) => void;
  applyLocomotionFrame: (
    frame: HumanLocomotionFrame,
    options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => void;
  resetLocomotionPose: () => void;
  applyFacialState: (state: PedroFacialState) => void;
  applyUniversalFacialState: (state: UniversalFacialState) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  disposeGeometries: () => void;
}

/**
 * Helper to build a smoothly lofted anatomical tube/limb along Y from cross-section stations.
 */
interface LoftStation {
  y: number;
  rx: number;
  rz: number;
  offsetX?: number;
  offsetZ?: number;
  frontBulge?: number;
  backBulge?: number;
}

function createLoftedGeometry(
  stations: LoftStation[],
  radialSegments = 32,
  capBottom = false,
  capTop = false
): THREE.BufferGeometry {
  const ringCount = stations.length;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const minY = stations[0].y;
  const maxY = stations[ringCount - 1].y;
  const spanY = Math.max(1e-5, maxY - minY);

  for (let i = 0; i < ringCount; i++) {
    const s = stations[i];
    const v = (s.y - minY) / spanY;
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let rx = s.rx;
      let rz = s.rz;
      if (cosT > 0 && s.frontBulge) {
        rz += s.frontBulge * cosT * cosT;
      } else if (cosT < 0 && s.backBulge) {
        rz += s.backBulge * cosT * cosT;
      }

      const x = (s.offsetX ?? 0) + rx * sinT;
      const z = (s.offsetZ ?? 0) + rz * cosT;
      positions.push(x, s.y, z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = i * cols + (j + 1);
      const c = (i + 1) * cols + (j + 1);
      const d = (i + 1) * cols + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  if (capBottom) {
    const first = stations[0];
    const centerIdx = positions.length / 3;
    positions.push(first.offsetX ?? 0, first.y, first.offsetZ ?? 0);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, j + 1, j);
    }
  }

  if (capTop) {
    const last = stations[ringCount - 1];
    const ringStart = (ringCount - 1) * cols;
    const centerIdx = positions.length / 3;
    positions.push(last.offsetX ?? 0, last.y, last.offsetZ ?? 0);
    uvs.push(0.5, 1);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, ringStart + j, ringStart + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a broad, sculpted elliptical hair lock (mechón ancho) sweeping smoothly along a 3D curve,
 * with plump rounded volume in the middle and tapered soft ends.
 */
function createBroadHairLockGeometry(
  curve: THREE.CatmullRomCurve3,
  halfWidth: number,
  halfHeight: number,
  tubularSegments = 26,
  radialSegments = 14
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = radialSegments + 1;

  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();
  const vPos = new THREE.Vector3();
  const radialOut = new THREE.Vector3();
  const sideAxis = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);

    // Smooth plump taper: soft rounded front hairline start, full crown wave, gentle nape taper
    const taper = Math.sin(Math.pow(t, 0.85) * Math.PI);
    const scaleProfile = 0.24 + 0.76 * Math.pow(Math.max(0, taper), 0.55);

    // Compute stable scalp-outward normal (radial from head center [0,0,0]) so locks stay flat & broad on cranium
    radialOut.copy(p).normalize();
    const tangent = frames.tangents[i];
    sideAxis.crossVectors(tangent, radialOut);
    if (sideAxis.lengthSq() < 1e-5) {
      sideAxis.set(1, 0, 0);
    } else {
      sideAxis.normalize();
    }
    n.crossVectors(sideAxis, tangent).normalize();
    b.copy(sideAxis);

    const w = halfWidth * scaleProfile;
    const h = halfHeight * scaleProfile;

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const phi = u * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      vPos
        .copy(p)
        .addScaledVector(b, cosP * w)
        .addScaledVector(n, sinP * h);

      positions.push(vPos.x, vPos.y, vPos.z);
      uvs.push(u, t);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const bIdx = i * cols + (j + 1);
      const d = (i + 1) * cols + j;
      indices.push(a, bIdx, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates Pedro's sculpted polo torso with TWO distinct UV-mapped material groups:
 *   Group 0 -> Front (+Z half), mapped un-mirrored left-to-right for poloFrontMap
 *   Group 1 -> Back (-Z half), mapped un-mirrored left-to-right for poloBackMap
 * Ribcage width is calibrated so lowered arms & moving sleeves drape cleanly outside the torso.
 */
function createPoloTorsoGeometry(): THREE.BufferGeometry {
  const stations: LoftStation[] = [
    { y: 0.948, rx: 0.149, rz: 0.097, frontBulge: 0.008, backBulge: 0.004 },
    { y: 0.985, rx: 0.148, rz: 0.098, frontBulge: 0.010, backBulge: 0.004 },
    { y: 1.040, rx: 0.150, rz: 0.101, frontBulge: 0.012, backBulge: 0.005 },
    { y: 1.110, rx: 0.154, rz: 0.105, frontBulge: 0.015, backBulge: 0.007 },
    { y: 1.185, rx: 0.159, rz: 0.109, frontBulge: 0.018, backBulge: 0.010 },
    { y: 1.255, rx: 0.165, rz: 0.111, frontBulge: 0.020, backBulge: 0.012 },
    { y: 1.320, rx: 0.168, rz: 0.108, frontBulge: 0.016, backBulge: 0.011 },
    { y: 1.368, rx: 0.158, rz: 0.095, frontBulge: 0.008, backBulge: 0.007 },
    { y: 1.398, rx: 0.114, rz: 0.075, frontBulge: 0.003, backBulge: 0.003 },
    { y: 1.412, rx: 0.068, rz: 0.062, frontBulge: 0.0, backBulge: 0.0 },
  ];

  const halfSegs = 28;
  const ringCount = stations.length;
  const minY = stations[0].y;
  const maxY = stations[ringCount - 1].y;
  const spanY = maxY - minY;

  const positions: number[] = [];
  const uvs: number[] = [];
  const frontIndices: number[] = [];
  const backIndices: number[] = [];

  const evalPoint = (s: LoftStation, theta: number): [number, number, number] => {
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const squircle = 1 + 0.03 * Math.pow(Math.sin(2 * theta), 2);
    let rx = s.rx * squircle;
    let rz = s.rz * squircle;
    if (cosT > 0 && s.frontBulge) {
      rz += s.frontBulge * Math.pow(cosT, 1.8);
    } else if (cosT < 0 && s.backBulge) {
      rz += s.backBulge * Math.pow(-cosT, 1.8);
    }
    const hemWave =
      s.y < 1.07 ? Math.sin(theta * 5.0) * 0.002 * ((1.07 - s.y) / 0.12) : 0;
    return [(rx + hemWave) * sinT, s.y, (rz + hemWave) * cosT];
  };

  // --- Front Half: theta from -PI/2 (-X, viewer's left) to +PI/2 (+X, viewer's right) ---
  const frontStartVert = 0;
  const cols = halfSegs + 1;
  for (let i = 0; i < ringCount; i++) {
    const s = stations[i];
    const v = (s.y - minY) / spanY;
    for (let j = 0; j <= halfSegs; j++) {
      const t = j / halfSegs;
      const theta = -Math.PI / 2 + t * Math.PI;
      const [px, py, pz] = evalPoint(s, theta);
      positions.push(px, py, pz);
      const uBlend = 0.5 + 0.5 * (0.68 * Math.sin(theta) + 0.32 * (theta / (Math.PI / 2)));
      uvs.push(uBlend, v);
    }
  }
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < halfSegs; j++) {
      const a = frontStartVert + i * cols + j;
      const b = frontStartVert + i * cols + (j + 1);
      const c = frontStartVert + (i + 1) * cols + (j + 1);
      const d = frontStartVert + (i + 1) * cols + j;
      frontIndices.push(a, b, c, a, c, d);
    }
  }

  // --- Back Half: theta from +PI/2 (+X, viewer's left in back view) to +3PI/2 (-X, viewer's right) ---
  const backStartVert = positions.length / 3;
  for (let i = 0; i < ringCount; i++) {
    const s = stations[i];
    const v = (s.y - minY) / spanY;
    for (let j = 0; j <= halfSegs; j++) {
      const t = j / halfSegs;
      const theta = Math.PI / 2 + t * Math.PI;
      const [px, py, pz] = evalPoint(s, theta);
      positions.push(px, py, pz);
      const beta = theta - Math.PI;
      const uBlend = 0.5 + 0.5 * (0.68 * Math.sin(beta) + 0.32 * (beta / (Math.PI / 2)));
      uvs.push(uBlend, v);
    }
  }
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < halfSegs; j++) {
      const a = backStartVert + i * cols + j;
      const b = backStartVert + i * cols + (j + 1);
      const c = backStartVert + (i + 1) * cols + (j + 1);
      const d = backStartVert + (i + 1) * cols + j;
      backIndices.push(a, b, c, a, c, d);
    }
  }

  const allIndices = [...frontIndices, ...backIndices];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(allIndices);
  geo.clearGroups();
  geo.addGroup(0, frontIndices.length, 0);
  geo.addGroup(frontIndices.length, backIndices.length, 1);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds Pedro's sculpted 3D cartoon head geometry with real facial planes:
 * forehead, brow ridge, subtle eye sockets, rounded cheeks, jaw taper, muzzle, and rounded chin.
 */
function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 56, 40);
  const pos = geo.attributes.position;

  const gaussian = (dx: number, dy: number, dz: number, sx: number, sy: number, sz: number) =>
    Math.exp(-(dx * dx) / (2 * sx * sx) - (dy * dy) / (2 * sy * sy) - (dz * dz) / (2 * sz * sz));

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);

    let x = nx * 0.089;
    let y = ny * 0.119;
    let z = nz * 0.097;

    if (ny > 0.15) {
      const topT = Math.min(1, (ny - 0.15) / 0.85);
      x *= 1 + 0.04 * Math.sin(topT * Math.PI);
      if (nz < 0) {
        z *= 1 + 0.07 * Math.sin(topT * Math.PI);
      }
    }

    if (ny < 0.0) {
      const jawT = Math.min(1, -ny);
      const jawWidth = 1 - 0.25 * Math.pow(jawT, 1.35);
      x *= jawWidth;
      if (nz < 0) {
        z *= 1 - 0.24 * Math.pow(jawT, 1.2);
      }
    }

    const brow = gaussian(nx, ny - 0.27, nz - 0.88, 0.58, 0.13, 0.35);
    z += brow * 0.0085;

    const leftSocket = gaussian(nx - 0.33, ny - 0.03, nz - 0.92, 0.20, 0.16, 0.32);
    const rightSocket = gaussian(nx + 0.33, ny - 0.03, nz - 0.92, 0.20, 0.16, 0.32);
    z -= (leftSocket + rightSocket) * 0.0135;

    const leftCheek = gaussian(nx - 0.50, ny + 0.21, nz - 0.78, 0.26, 0.22, 0.35);
    const rightCheek = gaussian(nx + 0.50, ny + 0.21, nz - 0.78, 0.26, 0.22, 0.35);
    z += (leftCheek + rightCheek) * 0.011;
    x += (leftCheek - rightCheek) * 0.0065;

    const muzzle = gaussian(nx, ny + 0.44, nz - 0.86, 0.34, 0.18, 0.36);
    z += muzzle * 0.0125;

    // Subtle recessed oral pocket behind closed lips so jaw opening reveals clean dark cavity & teeth with zero skin clipping
    const mouthPocket = gaussian(nx, ny + 0.56, nz - 0.82, 0.23, 0.105, 0.28);
    z -= mouthPocket * 0.0175;

    const chin = gaussian(nx, ny + 0.82, nz - 0.52, 0.24, 0.18, 0.40);
    z += chin * 0.016;
    y -= chin * 0.004;

    const templeL = gaussian(nx - 0.86, ny - 0.16, nz - 0.22, 0.18, 0.22, 0.32);
    const templeR = gaussian(nx + 0.86, ny - 0.16, nz - 0.22, 0.18, 0.22, 0.32);
    x -= (templeL - templeR) * 0.0055;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smoothly rounded, close-fitting dome hair base matching Image 1 & Image 3
 * (rounded top silhouette without square corners, natural soft arched hairline, tapered nape).
 */
function createRoundedHairBaseGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 52, 36);
  const pos = geo.attributes.position;

  const smoothstep = (edge0: number, edge1: number, val: number) => {
    const t = Math.max(0, Math.min(1, (val - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);

    // Cohesive, sleek rounded oval dome hugging the cranium closely (matches reference silhouette)
    let x = nx * 0.0925;
    let y = ny * 0.122;
    let z = nz * 0.1035;

    // Gentle rounded crown taper: softly narrows near top without any shelf or boxy corners
    if (ny > 0.25) {
      const domeT = (ny - 0.25) / 0.75;
      x *= 1 - 0.075 * domeT * domeT;
      z *= 1 - 0.045 * domeT * domeT;
      const centerRound = Math.max(0, 1 - nx * nx * 1.15);
      y += 0.011 * Math.sin(domeT * Math.PI * 0.88) * centerRound;
    }

    // Smooth, organic arched forehead hairline with zero harsh horizontal step
    if (nz > 0.02) {
      const frontFactor = smoothstep(0.02, 0.72, nz);
      const hairlineY = 0.43 - 0.15 * Math.min(1, nx * nx * 1.35);
      const belowT = smoothstep(hairlineY + 0.08, hairlineY - 0.28, ny);
      z -= frontFactor * belowT * 0.072;
      x *= 1 - 0.075 * frontFactor * belowT;

      // Subtle seamless brushed-back crown volume above hairline
      const aboveT = smoothstep(hairlineY - 0.05, hairlineY + 0.42, ny);
      const crownSoft = Math.sin(aboveT * Math.PI * 0.85) * Math.max(0, 1 - nx * nx * 1.2);
      y += crownSoft * 0.0065 * frontFactor;
      z += crownSoft * 0.004 * frontFactor;
    }

    // Smooth tapered nape in back (-Z)
    if (nz < -0.15 && ny < 0.08) {
      const backLower = smoothstep(0.08, -0.62, ny);
      x *= 1 - 0.26 * backLower;
      z *= 1 - 0.18 * backLower;
      if (ny < -0.56) {
        y = -0.56 * 0.122;
        z *= 0.68;
      }
    }

    // Tuck lower side hem cleanly right above ears
    if (ny < -0.12 && nz >= -0.22) {
      const sideTuck = smoothstep(-0.12, -0.58, ny);
      x *= 1 - 0.22 * sideTuck;
      z -= 0.020 * sideTuck;
      if (y < -0.050) y = -0.050;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Articulated upper-thigh jeans geometry in hip-local space (hip pivot at world y = 0.875,
 * x = side * 0.106; knee pivot at local y = -0.405 = world y = 0.470).
 */
function createThighGeometry(side: 1 | -1): THREE.BufferGeometry {
  const hipX = side * 0.106;
  const hipY = 0.875;
  const stations: LoftStation[] = [
    { y: 0.470 - hipY, rx: 0.068, rz: 0.071, offsetX: side * 0.109 - hipX, offsetZ: 0.002 },
    { y: 0.590 - hipY, rx: 0.077, rz: 0.080, offsetX: side * 0.107 - hipX, offsetZ: 0.004 },
    { y: 0.715 - hipY, rx: 0.087, rz: 0.090, offsetX: side * 0.103 - hipX, offsetZ: 0.002 },
    { y: 0.810 - hipY, rx: 0.092, rz: 0.095, offsetX: side * 0.094 - hipX, offsetZ: 0.0 },
    { y: 0.875 - hipY, rx: 0.084, rz: 0.092, offsetX: side * 0.080 - hipX, offsetZ: 0.0 },
  ];
  return createLoftedGeometry(stations, 28, true, true);
}

/**
 * Articulated lower-shin jeans geometry in knee-local space (knee pivot at world y = 0.470,
 * x = side * 0.106; ankle pivot at local y = -0.370 = world y = 0.100).
 */
function createShinGeometry(side: 1 | -1): THREE.BufferGeometry {
  const hipX = side * 0.106;
  const kneeY = 0.470;
  const stations: LoftStation[] = [
    { y: 0.102 - kneeY, rx: 0.058, rz: 0.062, offsetX: side * 0.114 - hipX, offsetZ: -0.002 },
    { y: 0.135 - kneeY, rx: 0.060, rz: 0.065, offsetX: side * 0.114 - hipX, offsetZ: -0.004 },
    { y: 0.245 - kneeY, rx: 0.064, rz: 0.069, offsetX: side * 0.113 - hipX, offsetZ: -0.008 },
    { y: 0.365 - kneeY, rx: 0.067, rz: 0.072, offsetX: side * 0.111 - hipX, offsetZ: -0.006 },
    { y: 0.470 - kneeY, rx: 0.068, rz: 0.071, offsetX: side * 0.109 - hipX, offsetZ: 0.002 },
  ];
  return createLoftedGeometry(stations, 28, true, true);
}

/**
 * Creates a rounded sculpted brown leather work boot mounted in ankle-local space
 * (ankle at y = 0.100, so sole rests strictly at y = 0.000 in rest pose).
 */
function buildBoot(
  side: 1 | -1,
  materials: PedroMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const bootGroup = new THREE.Group();
  bootGroup.name = side > 0 ? 'boot_left' : 'boot_right';
  bootGroup.position.set(side * (PEDRO_METRICS.stanceHalfWidth - 0.106), -0.100, 0);
  bootGroup.rotation.y = side * 0.065;

  const soleShape = new THREE.Shape();
  soleShape.moveTo(-0.044, -0.072);
  soleShape.bezierCurveTo(-0.049, -0.01, -0.053, 0.085, -0.044, 0.132);
  soleShape.bezierCurveTo(-0.026, 0.162, 0.026, 0.162, 0.044, 0.132);
  soleShape.bezierCurveTo(0.053, 0.085, 0.049, -0.01, 0.044, -0.072);
  soleShape.bezierCurveTo(0.032, -0.094, -0.032, -0.094, -0.044, -0.072);

  const soleGeo = trackGeo(
    new THREE.ExtrudeGeometry(soleShape, {
      depth: 0.019,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
      curveSegments: 16,
    })
  );
  soleGeo.rotateX(Math.PI / 2);
  soleGeo.computeBoundingBox();
  if (soleGeo.boundingBox) {
    soleGeo.translate(0, -soleGeo.boundingBox.min.y, 0);
  }
  const soleMesh = new THREE.Mesh(soleGeo, materials.bootSole);
  soleMesh.castShadow = true;
  soleMesh.receiveShadow = true;
  bootGroup.add(soleMesh);

  const weltGeo = trackGeo(
    new THREE.ExtrudeGeometry(soleShape, {
      depth: 0.006,
      bevelEnabled: false,
      curveSegments: 14,
    })
  );
  weltGeo.rotateX(Math.PI / 2);
  weltGeo.scale(0.97, 1, 0.97);
  weltGeo.translate(0, 0.026, 0);
  const weltMesh = new THREE.Mesh(weltGeo, materials.bootLace);
  bootGroup.add(weltMesh);

  const toeGeo = trackGeo(new THREE.SphereGeometry(0.052, 24, 18));
  toeGeo.scale(0.95, 0.72, 1.48);
  const toeMesh = new THREE.Mesh(toeGeo, materials.bootLeather);
  toeMesh.position.set(0, 0.052, 0.072);
  toeMesh.castShadow = true;
  toeMesh.receiveShadow = true;
  bootGroup.add(toeMesh);

  const instepGeo = trackGeo(new THREE.SphereGeometry(0.054, 24, 18));
  instepGeo.scale(0.92, 0.92, 1.38);
  const instepMesh = new THREE.Mesh(instepGeo, materials.bootLeather);
  instepMesh.position.set(0, 0.068, 0.012);
  instepMesh.castShadow = true;
  instepMesh.receiveShadow = true;
  bootGroup.add(instepMesh);

  const shaftGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: 0.022, rx: 0.047, rz: 0.066, offsetZ: -0.022 },
        { y: 0.072, rx: 0.050, rz: 0.064, offsetZ: -0.018 },
        { y: 0.132, rx: 0.052, rz: 0.056, offsetZ: -0.014 },
      ],
      22,
      false,
      true
    )
  );
  const shaftMesh = new THREE.Mesh(shaftGeo, materials.bootLeather);
  shaftMesh.castShadow = true;
  shaftMesh.receiveShadow = true;
  bootGroup.add(shaftMesh);

  const laceGeo = trackGeo(new THREE.CylinderGeometry(0.0028, 0.0028, 0.046, 8));
  laceGeo.rotateZ(Math.PI / 2);
  const eyeletGeo = trackGeo(new THREE.TorusGeometry(0.0038, 0.0014, 6, 10));

  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const ly = 0.072 + t * 0.036;
    const lz = 0.088 - t * 0.042;
    const lace = new THREE.Mesh(laceGeo, materials.bootLace);
    lace.position.set(0, ly, lz);
    lace.rotation.y = i % 2 === 0 ? 0.14 : -0.14;
    bootGroup.add(lace);

    for (const s of [-1, 1]) {
      const eyelet = new THREE.Mesh(eyeletGeo, materials.metalBuckle);
      eyelet.position.set(s * 0.022, ly, lz - 0.003);
      eyelet.rotation.y = s * 0.45;
      bootGroup.add(eyelet);
    }
  }

  return bootGroup;
}

interface BuiltArmRig {
  clavicle: THREE.Group;
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  fingers: THREE.Group;
  thumb: THREE.Group;
  uniformObjects: THREE.Object3D[];
  armSkinObjects: THREE.Object3D[];
}

/**
 * Builds an articulated clavicle -> shoulder (with moving printed polo sleeve + black cuff)
 * -> upper arm -> smooth elbow -> forearm -> wrist -> open/curlable hand chain.
 */
function buildArticulatedArmRig(
  side: 1 | -1,
  materials: PedroMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): BuiltArmRig {
  const tag = side > 0 ? 'left' : 'right';
  const uniformObjects: THREE.Object3D[] = [];
  const armSkinObjects: THREE.Object3D[] = [];

  // 1. Clavicle joint anchored at upper chest
  const clavicle = new THREE.Group();
  clavicle.name = `clavicle_${tag}`;
  clavicle.position.set(side * 0.056, PEDRO_METRICS.shoulderY, 0.003);

  // Smooth sloped trapezius/clavicle shoulder yoke loft bridging collar cleanly into spherical deltoid
  // (offsetX = -side * slopeY maps to +slopeY in Y after rotateZ(side > 0 ? -PI/2 : PI/2))
  const clavYokeStations: LoftStation[] = [
    { y: 0.0, rx: 0.061, rz: 0.068, offsetX: -side * 0.022, offsetZ: -0.004 },
    { y: 0.052, rx: 0.060, rz: 0.065, offsetX: -side * 0.014, offsetZ: -0.004 },
    { y: 0.098, rx: 0.059, rz: 0.062, offsetX: -side * 0.005, offsetZ: -0.005 },
    { y: 0.132, rx: 0.058, rz: 0.060, offsetX: 0.0, offsetZ: -0.005 },
  ];
  const clavBridgeGeo = trackGeo(createLoftedGeometry(clavYokeStations, 24, true, false));
  clavBridgeGeo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
  const clavBridge = new THREE.Mesh(clavBridgeGeo, materials.poloSleeve);
  clavBridge.name = `clavicle_fabric_bridge_${tag}`;
  clavBridge.castShadow = true;
  clavBridge.receiveShadow = true;
  clavicle.add(clavBridge);
  uniformObjects.push(clavBridge);

  // 2. Shoulder ball joint (world X in T-pose = side * 0.188)
  const shoulder = new THREE.Group();
  shoulder.name = `shoulder_${tag}`;
  shoulder.position.set(side * 0.132, 0.0, -0.005);
  clavicle.add(shoulder);

  // Moving polo sleeve assembly mounted directly on shoulder joint so sleeve & print follow arm naturally
  const sleeveGroup = new THREE.Group();
  sleeveGroup.name = `polo_sleeve_${tag}`;

  // True spherical deltoid cap centered on shoulder ball pivot (constant radius through full arm drop — zero bump!)
  const shoulderCapGeo = trackGeo(new THREE.SphereGeometry(0.0595, 24, 18));
  shoulderCapGeo.scale(0.99, 0.99, 1.02);
  const shoulderCap = new THREE.Mesh(shoulderCapGeo, materials.poloSleeve);
  shoulderCap.position.set(0, 0, 0);
  shoulderCap.castShadow = true;
  shoulderCap.receiveShadow = true;
  sleeveGroup.add(shoulderCap);

  // Tapered short sleeve matching deltoid sphere radius cleanly with circuit print texture
  const sleeveStations: LoftStation[] = [
    { y: 0.0, rx: 0.059, rz: 0.0605 },
    { y: 0.055, rx: 0.0575, rz: 0.059 },
    { y: 0.115, rx: 0.0555, rz: 0.0565 },
    { y: 0.156, rx: 0.0535, rz: 0.0545 },
  ];
  const sleeveGeo = trackGeo(createLoftedGeometry(sleeveStations, 26, false, false));
  sleeveGeo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
  const sleeveMesh = new THREE.Mesh(sleeveGeo, materials.poloSleeve);
  sleeveMesh.castShadow = true;
  sleeveMesh.receiveShadow = true;
  sleeveGroup.add(sleeveMesh);

  // Black ribbed cuff at end of short sleeve
  const cuffGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: 0.146, rx: 0.0555, rz: 0.0565 },
        { y: 0.164, rx: 0.0565, rz: 0.0575 },
        { y: 0.180, rx: 0.053, rz: 0.054 },
      ],
      26,
      false,
      true
    )
  );
  cuffGeo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
  const cuffMesh = new THREE.Mesh(cuffGeo, materials.poloTrimBlack);
  cuffMesh.castShadow = true;
  sleeveGroup.add(cuffMesh);

  shoulder.add(sleeveGroup);
  uniformObjects.push(sleeveGroup);

  // 3. Upper Arm (bicep emerging from inside sleeve cuff to smooth elbow joint at local X = side * 0.334)
  const upperArmGroup = new THREE.Group();
  upperArmGroup.name = `upper_arm_${tag}`;
  const upperArmStations: LoftStation[] = [
    { y: 0.125, rx: 0.044, rz: 0.046 },
    { y: 0.185, rx: 0.045, rz: 0.048 },
    { y: 0.265, rx: 0.043, rz: 0.045 },
    { y: 0.334, rx: 0.041, rz: 0.043 },
  ];
  const upperArmGeo = trackGeo(createLoftedGeometry(upperArmStations, 24, true, false));
  upperArmGeo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
  const upperArmMesh = new THREE.Mesh(upperArmGeo, materials.skin);
  upperArmMesh.castShadow = true;
  upperArmMesh.receiveShadow = true;
  upperArmGroup.add(upperArmMesh);

  // Smooth seamless anatomical elbow cap sphere matched to upper arm & forearm radii
  const elbowCapGeo = trackGeo(new THREE.SphereGeometry(0.0412, 22, 16));
  elbowCapGeo.scale(1.0, 1.0, 1.045);
  const elbowCap = new THREE.Mesh(elbowCapGeo, materials.skin);
  elbowCap.position.set(side * 0.334, 0, 0);
  elbowCap.castShadow = true;
  elbowCap.receiveShadow = true;
  upperArmGroup.add(elbowCap);

  shoulder.add(upperArmGroup);
  armSkinObjects.push(upperArmGroup);

  // 4. Elbow Joint -> Forearm (length 0.212 m to wrist)
  const elbow = new THREE.Group();
  elbow.name = `elbow_${tag}`;
  elbow.position.set(side * 0.334, 0, 0);
  shoulder.add(elbow);

  const forearmGroup = new THREE.Group();
  forearmGroup.name = `forearm_${tag}`;
  const forearmStations: LoftStation[] = [
    { y: 0.0, rx: 0.041, rz: 0.043 },
    { y: 0.062, rx: 0.0415, rz: 0.0435 },
    { y: 0.142, rx: 0.034, rz: 0.036 },
    { y: 0.212, rx: 0.026, rz: 0.031 },
  ];
  const forearmGeo = trackGeo(createLoftedGeometry(forearmStations, 24, false, true));
  forearmGeo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
  const forearmMesh = new THREE.Mesh(forearmGeo, materials.skin);
  forearmMesh.castShadow = true;
  forearmMesh.receiveShadow = true;
  forearmGroup.add(forearmMesh);

  const wristCapGeo = trackGeo(new THREE.SphereGeometry(0.0265, 16, 14));
  wristCapGeo.scale(1.0, 0.92, 1.12);
  const wristCap = new THREE.Mesh(wristCapGeo, materials.skin);
  wristCap.position.set(side * 0.212, 0, 0);
  wristCap.castShadow = true;
  forearmGroup.add(wristCap);

  elbow.add(forearmGroup);
  armSkinObjects.push(forearmGroup);

  // 5. Wrist Joint -> Open Hand (flat in Pose T, softly curled in Relajado)
  const wrist = new THREE.Group();
  wrist.name = `wrist_${tag}`;
  wrist.position.set(side * 0.212, 0, 0);
  elbow.add(wrist);

  const handGroup = new THREE.Group();
  handGroup.name = `hand_${tag}`;
  wrist.add(handGroup);
  armSkinObjects.push(handGroup);

  const palmShape = new THREE.Shape();
  palmShape.moveTo(0, -0.026);
  palmShape.bezierCurveTo(0.028, -0.036, 0.068, -0.039, 0.080, -0.033);
  palmShape.bezierCurveTo(0.088, -0.015, 0.088, 0.022, 0.078, 0.036);
  palmShape.bezierCurveTo(0.052, 0.041, 0.022, 0.035, 0, 0.026);
  palmShape.closePath();

  const palmGeo = trackGeo(
    new THREE.ExtrudeGeometry(palmShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.0085,
      bevelSize: 0.007,
      bevelSegments: 3,
      curveSegments: 14,
    })
  );
  palmGeo.rotateX(Math.PI / 2);
  palmGeo.translate(0, 0.007, 0);
  if (side < 0) {
    palmGeo.scale(-1, 1, 1);
  }
  const palmMesh = new THREE.Mesh(palmGeo, materials.skin);
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  handGroup.add(palmMesh);

  // Fingers pivot right at knuckles so fingers stay flat in Pose T and curl softly inward in Relajado
  const fingers = new THREE.Group();
  fingers.name = `fingers_${tag}`;
  fingers.position.set(side * 0.078, 0, 0);
  handGroup.add(fingers);

  const fingerDefs = [
    { name: 'index', z: 0.027, len: 0.066, r: 0.0078, xOff: 0.0 },
    { name: 'middle', z: 0.009, len: 0.074, r: 0.0080, xOff: 0.003 },
    { name: 'ring', z: -0.009, len: 0.067, r: 0.0075, xOff: 0.001 },
    { name: 'pinky', z: -0.026, len: 0.053, r: 0.0066, xOff: -0.004 },
  ];

  for (const f of fingerDefs) {
    const fGeo = trackGeo(new THREE.CapsuleGeometry(f.r, f.len - f.r * 2, 6, 12));
    fGeo.rotateZ(Math.PI / 2);
    fGeo.scale(1, 0.88, 1);
    const fMesh = new THREE.Mesh(fGeo, materials.skin);
    fMesh.name = `${f.name}_${tag}`;
    fMesh.position.set(side * (f.xOff + f.len * 0.45), -0.001, f.z);
    fMesh.castShadow = true;
    fMesh.receiveShadow = true;
    fingers.add(fMesh);
  }

  // Articulated thumb pivot
  const thumb = new THREE.Group();
  thumb.name = `thumb_pivot_${tag}`;
  thumb.position.set(side * 0.036, -0.004, 0.033);
  handGroup.add(thumb);

  const thumbGeo = trackGeo(new THREE.CapsuleGeometry(0.009, 0.044, 6, 12));
  thumbGeo.rotateZ(Math.PI / 2);
  const thumbMesh = new THREE.Mesh(thumbGeo, materials.skin);
  thumbMesh.name = `thumb_${tag}`;
  thumbMesh.position.set(side * 0.022, -0.001, 0.015);
  thumbMesh.rotation.y = side * -0.56;
  thumbMesh.rotation.z = side * -0.08;
  thumbMesh.castShadow = true;
  thumbMesh.receiveShadow = true;
  thumb.add(thumbMesh);

  return {
    clavicle,
    shoulder,
    elbow,
    wrist,
    fingers,
    thumb,
    uniformObjects,
    armSkinObjects,
  };
}

/**
 * Builds the leather belt, silver buckle, belt loops, and Pedro's LEFT-hip (+X) leather tool pouch
 * packed with 3D technician tools (pliers, screwdriver, crimper, cutter).
 */
function buildWaistAndTools(
  materials: PedroMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'waist_and_tools';

  const beltY = PEDRO_METRICS.beltCenterY;
  const beltGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: beltY - 0.022, rx: 0.156, rz: 0.104, frontBulge: 0.008, backBulge: 0.004 },
        { y: beltY, rx: 0.158, rz: 0.106, frontBulge: 0.008, backBulge: 0.004 },
        { y: beltY + 0.022, rx: 0.156, rz: 0.104, frontBulge: 0.008, backBulge: 0.004 },
      ],
      40,
      false,
      false
    )
  );
  const beltMesh = new THREE.Mesh(beltGeo, materials.beltLeather);
  beltMesh.castShadow = true;
  beltMesh.receiveShadow = true;
  group.add(beltMesh);

  const buckleGroup = new THREE.Group();
  buckleGroup.name = 'belt_buckle';
  buckleGroup.position.set(0, beltY, 0.115);

  const frameOuter = new THREE.Shape();
  frameOuter.moveTo(-0.026, -0.024);
  frameOuter.lineTo(0.026, -0.024);
  frameOuter.lineTo(0.026, 0.024);
  frameOuter.lineTo(-0.026, 0.024);
  frameOuter.closePath();

  const frameHole = new THREE.Path();
  frameHole.moveTo(-0.018, -0.016);
  frameHole.lineTo(0.018, -0.016);
  frameHole.lineTo(0.018, 0.016);
  frameHole.lineTo(-0.018, 0.016);
  frameHole.closePath();
  frameOuter.holes.push(frameHole);

  const buckleGeo = trackGeo(
    new THREE.ExtrudeGeometry(frameOuter, {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.002,
      bevelSegments: 2,
    })
  );
  const buckleMesh = new THREE.Mesh(buckleGeo, materials.metalBuckle);
  buckleMesh.castShadow = true;
  buckleGroup.add(buckleMesh);

  const prongGeo = trackGeo(new THREE.CylinderGeometry(0.0022, 0.0022, 0.028, 8));
  prongGeo.rotateZ(Math.PI / 2);
  const prongMesh = new THREE.Mesh(prongGeo, materials.metalBuckle);
  prongMesh.position.set(-0.006, 0, 0.005);
  buckleGroup.add(prongMesh);

  const keeperGeo = trackGeo(new THREE.BoxGeometry(0.015, 0.048, 0.016));
  const keeperMesh = new THREE.Mesh(keeperGeo, materials.beltLeather);
  keeperMesh.position.set(0.036, 0, -0.002);
  buckleGroup.add(keeperMesh);
  group.add(buckleGroup);

  const loopGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.052, 0.014));
  const loopAngles = [-0.55, 0.55, -2.05, Math.PI, 2.05];
  for (const ang of loopAngles) {
    const loop = new THREE.Mesh(loopGeo, materials.denim);
    const lx = Math.sin(ang) * 0.159;
    const lz = Math.cos(ang) * 0.110;
    loop.position.set(lx, beltY, lz);
    loop.rotation.y = ang;
    group.add(loop);
  }

  // Stitched Leather Tool Pouch on Pedro's LEFT hip (+X)
  const pouchGroup = new THREE.Group();
  pouchGroup.name = 'left_hip_tool_pouch';
  pouchGroup.position.set(0.172, 0.878, 0.014);
  pouchGroup.rotation.y = 0.14;
  pouchGroup.rotation.z = -0.06;

  const pouchShape = new THREE.Shape();
  pouchShape.moveTo(-0.046, 0.048);
  pouchShape.lineTo(0.046, 0.048);
  pouchShape.lineTo(0.043, -0.052);
  pouchShape.bezierCurveTo(0.038, -0.072, -0.038, -0.072, -0.043, -0.052);
  pouchShape.closePath();

  const pouchBodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(pouchShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
      curveSegments: 12,
    })
  );
  pouchBodyGeo.rotateY(Math.PI / 2);
  pouchBodyGeo.translate(-0.016, 0, 0);
  const pouchBody = new THREE.Mesh(pouchBodyGeo, materials.pouchLeather);
  pouchBody.castShadow = true;
  pouchBody.receiveShadow = true;
  pouchGroup.add(pouchBody);

  const hangerGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.068, 0.076));
  const hangerMesh = new THREE.Mesh(hangerGeo, materials.beltLeather);
  hangerMesh.position.set(-0.014, 0.064, 0);
  pouchGroup.add(hangerMesh);

  const cavityGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.014, 0.082));
  const cavityMesh = new THREE.Mesh(cavityGeo, materials.bootSole);
  cavityMesh.position.set(0.007, 0.048, 0);
  pouchGroup.add(cavityMesh);

  const rivetGeo = trackGeo(new THREE.SphereGeometry(0.0045, 10, 8));
  for (const rz of [-0.036, 0.036]) {
    const rivet = new THREE.Mesh(rivetGeo, materials.metalBuckle);
    rivet.position.set(0.033, 0.038, rz);
    pouchGroup.add(rivet);
  }

  // Technician Tools
  const pliersGroup = new THREE.Group();
  pliersGroup.position.set(0.008, 0.056, 0.024);
  pliersGroup.rotation.z = -0.09;
  const jawGeo = trackGeo(new THREE.CapsuleGeometry(0.0075, 0.032, 6, 10));
  const jaw1 = new THREE.Mesh(jawGeo, materials.toolSteel);
  jaw1.position.set(0, 0.038, -0.007);
  jaw1.rotation.x = 0.16;
  const jaw2 = new THREE.Mesh(jawGeo, materials.toolSteel);
  jaw2.position.set(0, 0.038, 0.007);
  jaw2.rotation.x = -0.16;
  const gripGeo = trackGeo(new THREE.CapsuleGeometry(0.0075, 0.032, 6, 10));
  const grip1 = new THREE.Mesh(gripGeo, materials.toolGripOrange);
  grip1.position.set(0, 0.002, -0.006);
  const grip2 = new THREE.Mesh(gripGeo, materials.toolGripOrange);
  grip2.position.set(0, 0.002, 0.006);
  pliersGroup.add(jaw1, jaw2, grip1, grip2);
  pouchGroup.add(pliersGroup);

  const screwGroup = new THREE.Group();
  screwGroup.position.set(0.018, 0.052, 0.0);
  screwGroup.rotation.z = -0.14;
  const yellowHandleGeo = trackGeo(new THREE.CapsuleGeometry(0.0105, 0.038, 6, 12));
  const yellowHandle = new THREE.Mesh(yellowHandleGeo, materials.toolGripYellow);
  yellowHandle.position.set(0, 0.022, 0);
  const shaftRodGeo = trackGeo(new THREE.CylinderGeometry(0.003, 0.003, 0.044, 8));
  const shaftRod = new THREE.Mesh(shaftRodGeo, materials.toolSteel);
  shaftRod.position.set(0, 0.052, 0);
  screwGroup.add(yellowHandle, shaftRod);
  pouchGroup.add(screwGroup);

  const cutterGroup = new THREE.Group();
  cutterGroup.position.set(0.012, 0.052, -0.024);
  cutterGroup.rotation.z = -0.16;
  cutterGroup.rotation.x = -0.08;
  const redHandleGeo = trackGeo(new THREE.CapsuleGeometry(0.0095, 0.044, 6, 12));
  const redHandle = new THREE.Mesh(redHandleGeo, materials.toolGripRed);
  redHandle.position.set(0, 0.020, 0);
  const darkGripGeo = trackGeo(new THREE.CapsuleGeometry(0.008, 0.046, 6, 10));
  const darkGrip = new THREE.Mesh(darkGripGeo, materials.toolGripDark);
  darkGrip.position.set(-0.012, 0.036, 0.008);
  cutterGroup.add(redHandle, darkGrip);
  pouchGroup.add(cutterGroup);

  const crimperGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.072, 0.022));
  const crimper = new THREE.Mesh(crimperGeo, materials.toolSteel);
  crimper.position.set(-0.006, 0.082, -0.008);
  crimper.rotation.z = -0.05;
  pouchGroup.add(crimper);

  group.add(pouchGroup);
  return group;
}

/**
 * Builds the complete, modular, 1.75 m tall 3D character of Pedro with articulated upper-body rig
 * (clavicles, shoulders with moving sleeves, elbows, wrists, hands, head turn, and blinking eyelids).
 */
export function buildPedroModel(materials: PedroMaterials): PedroCharacterRig {
  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const root = new THREE.Group();
  root.name = 'Pedro_Character_Root';

  // Full-body articulated hierarchy:
  //   root -> pelvisPivot (y = 0.875)
  //             -> spinePivot (y = +0.065 -> world 0.940) -> upperBodyBreath (offset -0.940)
  //             -> pelvisOffset (offset -0.875) -> waist_and_tools + jeans_pelvis
  //             -> hipL/R (x = ±0.106, y = 0) -> kneeL/R (y = -0.405) -> ankleL/R (y = -0.370) -> bootL/R
  // In rest pose (all rotations = 0), every single vertex sits at 100% identical world coordinates!
  const PEDRO_PELVIS_Y = 0.875;
  const PEDRO_SPINE_Y = 0.940;
  const PEDRO_HIP_HALF_W = 0.106;
  const PEDRO_THIGH_LEN = 0.405;
  const PEDRO_SHIN_LEN = 0.370;

  const pelvisPivot = new THREE.Group();
  pelvisPivot.name = 'pelvis_pivot';
  pelvisPivot.position.set(0, PEDRO_PELVIS_Y, 0);
  root.add(pelvisPivot);

  const spinePivot = new THREE.Group();
  spinePivot.name = 'spine_pivot';
  spinePivot.position.set(0, PEDRO_SPINE_Y - PEDRO_PELVIS_Y, 0);
  pelvisPivot.add(spinePivot);

  const upperBodyOffset = new THREE.Group();
  upperBodyOffset.name = 'upper_body_origin_offset';
  upperBodyOffset.position.set(0, -PEDRO_SPINE_Y, 0);
  spinePivot.add(upperBodyOffset);

  // Upper-body breath & rig container
  const upperBodyBreath = new THREE.Group();
  upperBodyBreath.name = 'upper_body_rig_root';
  upperBodyOffset.add(upperBodyBreath);

  const pelvisOffset = new THREE.Group();
  pelvisOffset.name = 'pelvis_origin_offset';
  pelvisOffset.position.set(0, -PEDRO_PELVIS_Y, 0);
  pelvisPivot.add(pelvisOffset);

  const parts: Record<PedroPartId, THREE.Group> = {
    head_and_face: new THREE.Group(),
    hair: new THREE.Group(),
    torso_uniform: new THREE.Group(),
    arms_and_hands: new THREE.Group(),
    waist_and_tools: buildWaistAndTools(materials, trackGeo),
    legs_and_jeans: new THREE.Group(),
    boots: new THREE.Group(),
  };

  parts.head_and_face.name = 'head_and_face';
  parts.hair.name = 'hair';
  parts.torso_uniform.name = 'torso_uniform';
  parts.arms_and_hands.name = 'arms_and_hands';
  parts.legs_and_jeans.name = 'legs_and_jeans';
  parts.boots.name = 'boots';

  upperBodyBreath.add(parts.torso_uniform);
  upperBodyBreath.add(parts.arms_and_hands);
  pelvisOffset.add(parts.waist_and_tools);
  pelvisOffset.add(parts.legs_and_jeans);
  root.add(parts.boots);

  // =========================================================================
  // 1. NECK BASE & ARTICULATED HEAD PIVOT (Head + Face + Blinking Eyelids + Rounded Hair)
  // =========================================================================
  const headPivotY = 1.482;
  const headPivotZ = -0.005;
  const localHeadY = PEDRO_METRICS.headCenterY - headPivotY; // ~0.113 m above neck pivot

  // Lower neck anchored cleanly inside collar so head turns smoothly without neck tearing
  const neckGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: 1.375, rx: 0.060, rz: 0.058, offsetZ: -0.005 },
        { y: 1.425, rx: 0.049, rz: 0.050, offsetZ: -0.005 },
        { y: 1.475, rx: 0.047, rz: 0.049, offsetZ: -0.006 },
        { y: 1.525, rx: 0.052, rz: 0.054, offsetZ: -0.004 },
      ],
      26,
      false,
      false
    )
  );
  const neckMesh = new THREE.Mesh(neckGeo, materials.skin);
  neckMesh.name = 'neck_base';
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  upperBodyBreath.add(neckMesh);

  // Head rig pivot (rotates head, face, eyelids, and hair together cleanly in Relaxed pose)
  const headPivot = new THREE.Group();
  headPivot.name = 'head_pivot';
  headPivot.position.set(0, headPivotY, headPivotZ);
  upperBodyBreath.add(headPivot);

  headPivot.add(parts.head_and_face);
  headPivot.add(parts.hair);

  // Sculpted volumetric head mesh (in headPivot local space)
  const headGeo = trackGeo(createSculptedHeadGeometry());
  const headMesh = new THREE.Mesh(headGeo, materials.skin);
  headMesh.name = 'head_cranium_and_face';
  headMesh.position.set(0, localHeadY, -headPivotZ);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  parts.head_and_face.add(headMesh);

  // Volumetric 3D Cartoon Nose
  const noseGroup = new THREE.Group();
  noseGroup.name = 'nose';
  noseGroup.position.set(0, localHeadY - 0.025, 0.095 - headPivotZ);

  const noseBridgeGeo = trackGeo(new THREE.CapsuleGeometry(0.0085, 0.026, 8, 14));
  const noseBridge = new THREE.Mesh(noseBridgeGeo, materials.skin);
  noseBridge.position.set(0, 0.011, 0.003);
  noseBridge.rotation.x = -0.34;
  noseBridge.castShadow = true;
  noseGroup.add(noseBridge);

  const noseTipGeo = trackGeo(new THREE.SphereGeometry(0.0155, 20, 16));
  noseTipGeo.scale(1.12, 0.88, 1.18);
  const noseTip = new THREE.Mesh(noseTipGeo, materials.skinBlush);
  noseTip.position.set(0, -0.006, 0.016);
  noseTip.castShadow = true;
  noseGroup.add(noseTip);

  const nostrilWingGeo = trackGeo(new THREE.SphereGeometry(0.0082, 14, 12));
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(nostrilWingGeo, materials.skin);
    wing.position.set(s * 0.0135, -0.010, 0.008);
    wing.scale.set(1.0, 0.78, 1.05);
    noseGroup.add(wing);
  }
  parts.head_and_face.add(noseGroup);

  // Expressive Large Cartoon Eyes with Articulated Gaze Pivots & Blinking Eyelids
  const eyeballGeo = trackGeo(new THREE.SphereGeometry(0.0195, 24, 18));
  const irisGeo = trackGeo(new THREE.CircleGeometry(0.0126, 24));
  // Full hemispherical upper & lower eyelids pivoting cleanly around eyeball center for smooth blinking
  const upperLidGeo = trackGeo(
    new THREE.SphereGeometry(0.0216, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.54)
  );
  const lowerLidGeo = trackGeo(
    new THREE.SphereGeometry(0.0211, 22, 12, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42)
  );
  const lashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.020, -0.001, 0.009),
    new THREE.Vector3(-0.009, 0.001, 0.0195),
    new THREE.Vector3(0.009, 0.001, 0.0195),
    new THREE.Vector3(0.020, -0.001, 0.009),
  ]);
  const lashGeo = trackGeo(new THREE.TubeGeometry(lashCurve, 16, 0.0020, 8, false));

  let eyeBallL!: THREE.Group;
  let eyeBallR!: THREE.Group;
  let upperLidL!: THREE.Group;
  let lowerLidL!: THREE.Group;
  let upperLidR!: THREE.Group;
  let lowerLidR!: THREE.Group;

  for (const s of [-1, 1] as const) {
    const eyeGroup = new THREE.Group();
    eyeGroup.name = s > 0 ? 'eye_left' : 'eye_right';
    eyeGroup.position.set(s * 0.0315, localHeadY + 0.004, 0.0755 - headPivotZ);
    eyeGroup.rotation.y = s * 0.14;

    // Articulated eyeball pivot rotates sclera + iris smoothly for gaze direction while eyelids stay anchored to socket
    const eyeballPivot = new THREE.Group();
    eyeballPivot.name = s > 0 ? 'eyeball_pivot_L' : 'eyeball_pivot_R';
    const sclera = new THREE.Mesh(eyeballGeo, materials.eyeSclera);
    eyeballPivot.add(sclera);

    const iris = new THREE.Mesh(irisGeo, materials.eyeIris);
    iris.position.set(-s * 0.001, 0.0, 0.0193);
    iris.rotation.y = -s * 0.05;
    eyeballPivot.add(iris);
    eyeGroup.add(eyeballPivot);

    // Articulated upper eyelid + attached lash rim (rotates down around X to close smoothly over iris)
    const upperLidPivot = new THREE.Group();
    upperLidPivot.name = s > 0 ? 'upper_eyelid_L' : 'upper_eyelid_R';
    const upperLidMesh = new THREE.Mesh(upperLidGeo, materials.skin);
    const lashMesh = new THREE.Mesh(lashGeo, materials.eyelash);
    lashMesh.position.set(0, -0.001, 0.001);
    upperLidPivot.add(upperLidMesh, lashMesh);
    upperLidPivot.rotation.x = -0.58; // open resting angle
    upperLidPivot.rotation.z = s * -0.04;
    eyeGroup.add(upperLidPivot);

    // Articulated lower eyelid (rises slightly during blink & warm smile)
    const lowerLidPivot = new THREE.Group();
    lowerLidPivot.name = s > 0 ? 'lower_eyelid_L' : 'lower_eyelid_R';
    const lowerLidMesh = new THREE.Mesh(lowerLidGeo, materials.skin);
    lowerLidPivot.add(lowerLidMesh);
    lowerLidPivot.rotation.x = 0.36; // open resting angle
    eyeGroup.add(lowerLidPivot);

    if (s > 0) {
      eyeBallL = eyeballPivot;
      upperLidL = upperLidPivot;
      lowerLidL = lowerLidPivot;
    } else {
      eyeBallR = eyeballPivot;
      upperLidR = upperLidPivot;
      lowerLidR = lowerLidPivot;
    }

    parts.head_and_face.add(eyeGroup);
  }

  // Articulated Thick Expressive Black Eyebrows (centered on local brow pivots for clean raise & tilt)
  let browL!: THREE.Group;
  let browR!: THREE.Group;
  const browBaseLPos: [number, number, number] = [0.032, localHeadY + 0.035, 0.0945 - headPivotZ];
  const browBaseRPos: [number, number, number] = [-0.032, localHeadY + 0.035, 0.0945 - headPivotZ];

  for (const s of [-1, 1] as const) {
    const browPivot = new THREE.Group();
    browPivot.name = s > 0 ? 'eyebrow_pivot_L' : 'eyebrow_pivot_R';
    const basePos = s > 0 ? browBaseLPos : browBaseRPos;
    browPivot.position.set(basePos[0], basePos[1], basePos[2]);

    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * -0.021, -0.002, 0.0055),
      new THREE.Vector3(s * -0.004, 0.0022, 0.003),
      new THREE.Vector3(s * 0.014, -0.0005, -0.0065),
      new THREE.Vector3(s * 0.024, -0.0065, -0.0185),
    ]);
    const browGeo = trackGeo(new THREE.TubeGeometry(browCurve, 18, 0.0074, 10, false));
    browGeo.scale(1.0, 0.92, 0.68);
    const browMesh = new THREE.Mesh(browGeo, materials.eyebrow);
    browMesh.name = s > 0 ? 'eyebrow_left' : 'eyebrow_right';
    browMesh.castShadow = true;
    browPivot.add(browMesh);
    parts.head_and_face.add(browPivot);

    if (s > 0) {
      browL = browPivot;
    } else {
      browR = browPivot;
    }
  }

  // =========================================================================
  // ARTICULATED MOUTH, UPPER LIP + ANCHORED MUSTACHE, JAW + LOWER LIP & TEETH
  // =========================================================================

  // 1. Dark matte inner oral cavity backing (visible cleanly on jaw opening from front & 3/4)
  const cavityBasePos: [number, number, number] = [0, localHeadY - 0.065, 0.077 - headPivotZ];
  const cavityGeo = trackGeo(new THREE.SphereGeometry(0.0235, 22, 16));
  cavityGeo.scale(1.06, 0.66, 0.52);
  const mouthCavity = new THREE.Mesh(cavityGeo, materials.mouthInterior);
  mouthCavity.name = 'mouth_inner_cavity';
  mouthCavity.position.set(cavityBasePos[0], cavityBasePos[1], cavityBasePos[2]);
  mouthCavity.visible = false;
  parts.head_and_face.add(mouthCavity);

  // 2. Sculpted Soft Cartoon Upper Teeth Arch (centered on Z so scaling keeps front edge crisp behind upper lip)
  const upperTeethBasePos: [number, number, number] = [0, localHeadY - 0.0642, 0.0885 - headPivotZ];
  const upperTeeth = new THREE.Group();
  upperTeeth.name = 'upper_teeth_arch';
  upperTeeth.position.set(upperTeethBasePos[0], upperTeethBasePos[1], upperTeethBasePos[2]);
  const upperTeethCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0175, 0.0012, -0.0068),
    new THREE.Vector3(-0.0095, 0.0002, -0.0012),
    new THREE.Vector3(0.0, 0.0, 0.0014),
    new THREE.Vector3(0.0095, 0.0002, -0.0012),
    new THREE.Vector3(0.0175, 0.0012, -0.0068),
  ]);
  const upperTeethGeo = trackGeo(new THREE.TubeGeometry(upperTeethCurve, 18, 0.0038, 10, false));
  upperTeethGeo.scale(1.0, 1.12, 0.62);
  const upperTeethMesh = new THREE.Mesh(upperTeethGeo, materials.teeth);
  upperTeethMesh.name = 'upper_teeth';
  upperTeeth.add(upperTeethMesh);
  upperTeeth.visible = false;
  parts.head_and_face.add(upperTeeth);

  // 3. Upper Lip Rig + Rigidly Anchored Thick Black Mustache
  const upperLipBasePos: [number, number, number] = [0, localHeadY - 0.0585, 0.090 - headPivotZ];
  const upperLipRig = new THREE.Group();
  upperLipRig.name = 'upper_lip_rig';
  upperLipRig.position.set(upperLipBasePos[0], upperLipBasePos[1], upperLipBasePos[2]);

  // Sleek sculpted upper lip rim tucked naturally beneath the mustache
  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022, -0.0034, -0.0052),
    new THREE.Vector3(-0.011, -0.0024, 0.0028),
    new THREE.Vector3(0.0, -0.0026, 0.0050),
    new THREE.Vector3(0.011, -0.0024, 0.0028),
    new THREE.Vector3(0.022, -0.0034, -0.0052),
  ]);
  const upperLipGeo = trackGeo(new THREE.TubeGeometry(upperLipCurve, 18, 0.0032, 10, false));
  const upperLipMesh = new THREE.Mesh(upperLipGeo, materials.lip);
  upperLipMesh.name = 'upper_lip';
  upperLipRig.add(upperLipMesh);

  // Mustache anchored directly as a child of upperLipRig so it follows every upper-lip movement
  const mustacheAnchor = new THREE.Group();
  mustacheAnchor.name = 'mustache_anchor';
  const mustacheCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.034, 0.002, -0.004),
    new THREE.Vector3(-0.018, 0.008, 0.008),
    new THREE.Vector3(0.0, 0.009, 0.012),
    new THREE.Vector3(0.018, 0.008, 0.008),
    new THREE.Vector3(0.034, 0.002, -0.004),
  ]);
  const mustacheGeo = trackGeo(new THREE.TubeGeometry(mustacheCurve, 26, 0.0086, 12, false));
  const mPos = mustacheGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const mx = mPos.getX(i);
    const my = mPos.getY(i);
    const mz = mPos.getZ(i);
    const edgeT = Math.min(1, Math.abs(mx) / 0.036);
    const shrink = 1 - 0.25 * edgeT * edgeT;
    const centerY = 0.007 - 0.005 * edgeT * edgeT;
    mPos.setXYZ(i, mx, centerY + (my - centerY) * shrink * 0.85, mz);
  }
  mustacheGeo.computeVertexNormals();
  const mustacheMesh = new THREE.Mesh(mustacheGeo, materials.mustache);
  mustacheMesh.name = 'mustache';
  mustacheMesh.castShadow = true;
  mustacheAnchor.add(mustacheMesh);
  upperLipRig.add(mustacheAnchor);
  parts.head_and_face.add(upperLipRig);

  // 4. Coordinated Jaw Pivot (anatomical hinge moving chin, lower lip, lower teeth & tongue together)
  const jawPivotY = localHeadY - 0.044;
  const jawPivotZ = 0.022 - headPivotZ;
  const jawPivotContainer = new THREE.Group();
  jawPivotContainer.name = 'jaw_hinge_anchor';
  jawPivotContainer.position.set(0, jawPivotY, jawPivotZ);
  parts.head_and_face.add(jawPivotContainer);

  const jawPivot = new THREE.Group();
  jawPivot.name = 'jaw_pivot';
  jawPivotContainer.add(jawPivot);

  // Subtle recessed inner chin volume tucked cleanly inside Pedro's sculpted chin contour
  // (100% invisible seam at closed rest; extends smoothly downward beneath lower lip at wide openings)
  const chinJawGeo = trackGeo(new THREE.SphereGeometry(0.019, 20, 14));
  chinJawGeo.scale(1.0, 0.68, 0.68);
  const chinJawMesh = new THREE.Mesh(chinJawGeo, materials.skin);
  chinJawMesh.name = 'jaw_chin_cushion';
  chinJawMesh.position.set(0, -0.041, 0.030);
  chinJawMesh.castShadow = true;
  chinJawMesh.receiveShadow = true;
  jawPivot.add(chinJawMesh);

  // Articulated Lower Lip mounted inside jawPivot (meets upper lip cleanly at closed rest)
  const lowerLipBasePos: [number, number, number] = [0, -0.0224, 0.068];
  const lowerLipRig = new THREE.Group();
  lowerLipRig.name = 'lower_lip_rig';
  lowerLipRig.position.set(lowerLipBasePos[0], lowerLipBasePos[1], lowerLipBasePos[2]);

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0215, 0.0028, -0.0054),
    new THREE.Vector3(-0.0105, -0.0002, 0.0028),
    new THREE.Vector3(0.0, -0.0010, 0.0052),
    new THREE.Vector3(0.0105, -0.0002, 0.0028),
    new THREE.Vector3(0.0215, 0.0028, -0.0054),
  ]);
  const lowerLipGeo = trackGeo(new THREE.TubeGeometry(lowerLipCurve, 18, 0.0040, 10, false));
  const lowerLipMesh = new THREE.Mesh(lowerLipGeo, materials.lip);
  lowerLipMesh.name = 'lower_lip';
  lowerLipRig.add(lowerLipMesh);
  jawPivot.add(lowerLipRig);

  // Lower Teeth & Soft Tongue inside jawPivot (centered Z curve so scaling stays aligned)
  const lowerTeeth = new THREE.Group();
  lowerTeeth.name = 'lower_teeth_and_tongue';
  lowerTeeth.position.set(0, -0.0215, 0.0645);

  const lowerTeethCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0155, 0.0008, -0.006),
    new THREE.Vector3(-0.008, 0.0, -0.0005),
    new THREE.Vector3(0.0, 0.0, 0.0012),
    new THREE.Vector3(0.008, 0.0, -0.0005),
    new THREE.Vector3(0.0155, 0.0008, -0.006),
  ]);
  const lowerTeethGeo = trackGeo(new THREE.TubeGeometry(lowerTeethCurve, 16, 0.0031, 8, false));
  lowerTeethGeo.scale(1.0, 0.92, 0.65);
  const lowerTeethMesh = new THREE.Mesh(lowerTeethGeo, materials.teeth);
  lowerTeethMesh.name = 'lower_teeth';
  lowerTeeth.add(lowerTeethMesh);

  const tongueGeo = trackGeo(new THREE.SphereGeometry(0.0145, 16, 12));
  tongueGeo.scale(1.02, 0.42, 1.0);
  const tongueMesh = new THREE.Mesh(tongueGeo, materials.tongue);
  tongueMesh.name = 'tongue';
  tongueMesh.position.set(0, -0.0028, -0.008);
  lowerTeeth.add(tongueMesh);

  lowerTeeth.visible = false;
  jawPivot.add(lowerTeeth);

  // 5. Left & Right Mouth Corners (sleek subtle lip bridges keeping corners smooth at max jaw opening)
  const cornerBaseLPos: [number, number, number] = [0.0215, localHeadY - 0.0628, 0.0842 - headPivotZ];
  const cornerBaseRPos: [number, number, number] = [-0.0215, localHeadY - 0.0628, 0.0842 - headPivotZ];
  const cornerGeo = trackGeo(new THREE.SphereGeometry(0.0035, 12, 10));
  cornerGeo.scale(0.85, 0.92, 0.78);

  const mouthCornerL = new THREE.Group();
  mouthCornerL.name = 'mouth_corner_L';
  mouthCornerL.position.set(cornerBaseLPos[0], cornerBaseLPos[1], cornerBaseLPos[2]);
  mouthCornerL.add(new THREE.Mesh(cornerGeo, materials.lip));
  parts.head_and_face.add(mouthCornerL);

  const mouthCornerR = new THREE.Group();
  mouthCornerR.name = 'mouth_corner_R';
  mouthCornerR.position.set(cornerBaseRPos[0], cornerBaseRPos[1], cornerBaseRPos[2]);
  mouthCornerR.add(new THREE.Mesh(cornerGeo, materials.lip));
  parts.head_and_face.add(mouthCornerR);

  // 6. Subtle Closed-Mouth Parting Line (visible at rest / M-P-B, hides cleanly when jaw opens)
  const smileLineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0235, localHeadY - 0.0616, 0.084 - headPivotZ),
    new THREE.Vector3(-0.011, localHeadY - 0.0636, 0.0928 - headPivotZ),
    new THREE.Vector3(0.0, localHeadY - 0.0640, 0.0952 - headPivotZ),
    new THREE.Vector3(0.011, localHeadY - 0.0636, 0.0928 - headPivotZ),
    new THREE.Vector3(0.0235, localHeadY - 0.0616, 0.084 - headPivotZ),
  ]);
  const smileLineGeo = trackGeo(new THREE.TubeGeometry(smileLineCurve, 16, 0.0012, 6, false));
  const smileLineMesh = new THREE.Mesh(smileLineGeo, materials.eyelash);
  smileLineMesh.name = 'closed_mouth_line';
  parts.head_and_face.add(smileLineMesh);

  // 7. Subtle Sculpted Cheek Cushions (invisible seam at rest, softly lift on smile & cheek puff)
  const cheekLPos: [number, number, number] = [0.044, localHeadY - 0.036, 0.068 - headPivotZ];
  const cheekRPos: [number, number, number] = [-0.044, localHeadY - 0.036, 0.068 - headPivotZ];
  const cheekGeo = trackGeo(new THREE.SphereGeometry(0.0175, 14, 12));
  cheekGeo.scale(1.02, 0.78, 0.62);
  const cheekL = new THREE.Mesh(cheekGeo, materials.skinBlush);
  cheekL.name = 'cheek_L';
  cheekL.position.set(cheekLPos[0], cheekLPos[1], cheekLPos[2]);
  parts.head_and_face.add(cheekL);

  const cheekR = new THREE.Mesh(cheekGeo, materials.skinBlush);
  cheekR.name = 'cheek_R';
  cheekR.position.set(cheekRPos[0], cheekRPos[1], cheekRPos[2]);
  parts.head_and_face.add(cheekR);

  // Sculpted Ears
  const earRimGeo = trackGeo(new THREE.TorusGeometry(0.017, 0.0062, 10, 18));
  const earBowlGeo = trackGeo(new THREE.SphereGeometry(0.016, 14, 12));
  earBowlGeo.scale(0.45, 1.18, 0.88);

  for (const s of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.name = s > 0 ? 'ear_left' : 'ear_right';
    earGroup.position.set(s * 0.088, localHeadY - 0.012, -0.006 - headPivotZ);
    earGroup.rotation.y = s * -0.24;
    earGroup.rotation.z = s * -0.10;

    const bowl = new THREE.Mesh(earBowlGeo, materials.skinBlush);
    const rim = new THREE.Mesh(earRimGeo, materials.skin);
    rim.rotation.y = Math.PI / 2;
    rim.scale.set(0.85, 1.24, 0.72);
    rim.position.set(s * 0.003, 0, 0);
    earGroup.add(bowl, rim);
    parts.head_and_face.add(earGroup);
  }

  // =========================================================================
  // 2. REFINED ROUNDED VOLUMETRIC HAIR WITH BROAD SWEPT-BACK LOCKS (MECHONES ANCHOS)
  // =========================================================================
  const hairCenter = new THREE.Group();
  hairCenter.name = 'hair_sculpted_cluster';
  hairCenter.position.set(0, localHeadY + 0.002, -headPivotZ - 0.003);
  parts.hair.add(hairCenter);

  // Smooth rounded dome base hugging the cranium cleanly (no boxy silhouette!)
  const hairBaseGeo = trackGeo(createRoundedHairBaseGeometry());
  const hairBase = new THREE.Mesh(hairBaseGeo, materials.hair);
  hairBase.name = 'hair_rounded_base';
  hairBase.castShadow = true;
  hairBase.receiveShadow = true;
  hairCenter.add(hairBase);

  // 7 Broad Plump Combed-Back Top Locks nestled directly along the rounded dome surface
  // (emerges seamlessly from the forehead hairline with soft rounded silhouette and zero tiered step)
  const broadTopLocks = [
    { x: -0.066, archY: 0.088, halfW: 0.021, halfH: 0.0085, frontZ: 0.056, frontY: 0.048 },
    { x: -0.046, archY: 0.111, halfW: 0.024, halfH: 0.010, frontZ: 0.072, frontY: 0.058 },
    { x: -0.022, archY: 0.125, halfW: 0.027, halfH: 0.011, frontZ: 0.081, frontY: 0.065 },
    { x: 0.002, archY: 0.129, halfW: 0.028, halfH: 0.0115, frontZ: 0.084, frontY: 0.067 },
    { x: 0.026, archY: 0.124, halfW: 0.027, halfH: 0.011, frontZ: 0.080, frontY: 0.064 },
    { x: 0.048, archY: 0.109, halfW: 0.024, halfH: 0.010, frontZ: 0.070, frontY: 0.056 },
    { x: 0.067, archY: 0.086, halfW: 0.021, halfH: 0.0085, frontZ: 0.054, frontY: 0.047 },
  ];

  broadTopLocks.forEach((lock, idx) => {
    // Follow the exact rounded oval cranium contour smoothly from hairline over crown to back nape
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lock.x * 0.92, lock.frontY, lock.frontZ),
      new THREE.Vector3(lock.x * 0.96, lock.archY - 0.004, 0.048),
      new THREE.Vector3(lock.x * 0.94, lock.archY + 0.005, -0.008),
      new THREE.Vector3(lock.x * 0.86, lock.archY - 0.024, -0.072),
      new THREE.Vector3(lock.x * 0.68, 0.024, -0.096),
      new THREE.Vector3(lock.x * 0.48, -0.038, -0.080),
    ]);
    const lockGeo = trackGeo(
      createBroadHairLockGeometry(curve, lock.halfW, lock.halfH, 28, 14)
    );
    const lockMesh = new THREE.Mesh(lockGeo, materials.hair);
    lockMesh.name = `hair_broad_lock_${idx + 1}`;
    lockMesh.castShadow = true;
    lockMesh.receiveShadow = true;
    hairCenter.add(lockMesh);
  });

  // Sleek lateral swept-back temple locks hugging the sides smoothly (zero protruding knobs)
  for (const s of [-1, 1]) {
    const templeSweepCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.076, 0.036, 0.046),
      new THREE.Vector3(s * 0.086, 0.036, 0.002),
      new THREE.Vector3(s * 0.078, 0.022, -0.052),
      new THREE.Vector3(s * 0.050, -0.018, -0.084),
    ]);
    const templeSweepGeo = trackGeo(
      createBroadHairLockGeometry(templeSweepCurve, 0.020, 0.0072, 20, 12)
    );
    const templeSweepMesh = new THREE.Mesh(templeSweepGeo, materials.hair);
    templeSweepMesh.name = s > 0 ? 'hair_temple_lock_L' : 'hair_temple_lock_R';
    templeSweepMesh.castShadow = true;
    hairCenter.add(templeSweepMesh);

    // Tapered clean sideburn in front of ear
    const sbGeo = trackGeo(new THREE.CapsuleGeometry(0.007, 0.028, 6, 10));
    const sb = new THREE.Mesh(sbGeo, materials.hair);
    sb.name = s > 0 ? 'sideburn_left' : 'sideburn_right';
    sb.position.set(s * 0.083, 0.010, 0.024);
    sb.rotation.z = s * 0.06;
    sb.scale.set(0.48, 1.0, 1.12);
    hairCenter.add(sb);
  }

  // =========================================================================
  // 3. POLO UNIFORM TORSO + COLLAR + PLACKET
  // =========================================================================
  const torsoGeo = trackGeo(createPoloTorsoGeometry());
  const torsoMesh = new THREE.Mesh(torsoGeo, [materials.poloFront, materials.poloBack]);
  torsoMesh.name = 'polo_torso_shell';
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  parts.torso_uniform.add(torsoMesh);

  // 3D Black Folded Polo Collar
  const collarGroup = new THREE.Group();
  collarGroup.name = 'polo_collar_black';

  const standGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: 1.386, rx: 0.074, rz: 0.070, offsetZ: -0.004 },
        { y: 1.418, rx: 0.062, rz: 0.060, offsetZ: -0.005 },
        { y: 1.442, rx: 0.056, rz: 0.056, offsetZ: -0.005 },
      ],
      28,
      false,
      false
    )
  );
  const standMesh = new THREE.Mesh(standGeo, materials.poloTrimBlack);
  standMesh.castShadow = true;
  collarGroup.add(standMesh);

  const collarFoldGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: 1.388, rx: 0.098, rz: 0.084, offsetZ: -0.008 },
        { y: 1.412, rx: 0.085, rz: 0.076, offsetZ: -0.007 },
        { y: 1.434, rx: 0.064, rz: 0.062, offsetZ: -0.005 },
      ],
      32,
      false,
      false
    )
  );
  const collarFold = new THREE.Mesh(collarFoldGeo, materials.poloTrimBlack);
  collarFold.castShadow = true;
  collarGroup.add(collarFold);

  const lapelGeo = trackGeo(new THREE.BoxGeometry(0.064, 0.044, 0.011));
  for (const s of [-1, 1]) {
    const lapel = new THREE.Mesh(lapelGeo, materials.poloTrimBlack);
    lapel.position.set(s * 0.046, 1.396, 0.074);
    lapel.rotation.y = s * -0.44;
    lapel.rotation.z = s * -0.30;
    lapel.rotation.x = -0.34;
    lapel.castShadow = true;
    collarGroup.add(lapel);
  }
  parts.torso_uniform.add(collarGroup);

  // 3D Black Center Polo Placket & 3 Buttons
  const placketGroup = new THREE.Group();
  placketGroup.name = 'polo_placket';
  const placketGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.132, 0.012));
  const placketMesh = new THREE.Mesh(placketGeo, materials.poloTrimBlack);
  placketMesh.position.set(0, 1.334, 0.118);
  placketMesh.rotation.x = -0.15;
  placketMesh.castShadow = true;
  placketGroup.add(placketMesh);

  const btnGeo = trackGeo(new THREE.CylinderGeometry(0.0058, 0.0058, 0.0045, 14));
  btnGeo.rotateX(Math.PI / 2);
  const buttonHeights = [1.380, 1.348, 1.314];
  buttonHeights.forEach((by, i) => {
    const btn = new THREE.Mesh(btnGeo, materials.button);
    btn.position.set(0, by, 0.123 + (i - 1) * 0.0045);
    placketGroup.add(btn);
  });
  parts.torso_uniform.add(placketGroup);

  // =========================================================================
  // 4. ARTICULATED CLAVICLES -> SHOULDERS (MOVING SLEEVES) -> ELBOWS -> HANDS
  // =========================================================================
  const leftArmRig = buildArticulatedArmRig(1, materials, trackGeo);
  const rightArmRig = buildArticulatedArmRig(-1, materials, trackGeo);
  parts.arms_and_hands.add(leftArmRig.clavicle);
  parts.arms_and_hands.add(rightArmRig.clavicle);

  // =========================================================================
  // 5. DARK INDIGO DENIM JEANS (Planted Lower Body)
  // =========================================================================
  const pelvisGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: 0.785, rx: 0.166, rz: 0.104, frontBulge: 0.005, backBulge: 0.015 },
        { y: 0.840, rx: 0.170, rz: 0.109, frontBulge: 0.006, backBulge: 0.018 },
        { y: 0.900, rx: 0.162, rz: 0.105, frontBulge: 0.007, backBulge: 0.012 },
        { y: 0.955, rx: 0.153, rz: 0.101, frontBulge: 0.007, backBulge: 0.005 },
      ],
      36,
      true,
      true
    )
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, materials.denim);
  pelvisMesh.name = 'jeans_pelvis';
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  parts.legs_and_jeans.add(pelvisMesh);

  const flyGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.115, 0.010));
  const flyMesh = new THREE.Mesh(flyGeo, materials.denim);
  flyMesh.position.set(0, 0.865, 0.107);
  parts.legs_and_jeans.add(flyMesh);

  const flyStitchGeo = trackGeo(new THREE.BoxGeometry(0.003, 0.105, 0.004));
  const flyStitch = new THREE.Mesh(flyStitchGeo, materials.denimStitch);
  flyStitch.position.set(0.009, 0.868, 0.111);
  parts.legs_and_jeans.add(flyStitch);

  const pocketShape = new THREE.Shape();
  pocketShape.moveTo(-0.046, 0.052);
  pocketShape.lineTo(0.046, 0.052);
  pocketShape.lineTo(0.042, -0.036);
  pocketShape.lineTo(0, -0.054);
  pocketShape.lineTo(-0.042, -0.036);
  pocketShape.closePath();

  const backPocketGeo = trackGeo(
    new THREE.ExtrudeGeometry(pocketShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    })
  );
  const pocketTrimGeo = trackGeo(new THREE.BoxGeometry(0.088, 0.005, 0.004));

  for (const s of [-1, 1]) {
    const pocketGroup = new THREE.Group();
    pocketGroup.position.set(s * 0.072, 0.842, -0.113);
    pocketGroup.rotation.y = Math.PI + s * -0.24;
    pocketGroup.rotation.x = 0.06;

    const pMesh = new THREE.Mesh(backPocketGeo, materials.denim);
    const pStitch = new THREE.Mesh(pocketTrimGeo, materials.denimStitch);
    pStitch.position.set(0, 0.044, 0.009);
    pocketGroup.add(pMesh, pStitch);
    parts.legs_and_jeans.add(pocketGroup);

    const frontPocketCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.088, 0.916, 0.093),
      new THREE.Vector3(s * 0.125, 0.892, 0.071),
      new THREE.Vector3(s * 0.152, 0.868, 0.034),
    ]);
    const fpGeo = trackGeo(new THREE.TubeGeometry(frontPocketCurve, 12, 0.0016, 6, false));
    const fpMesh = new THREE.Mesh(fpGeo, materials.denimStitch);
    parts.legs_and_jeans.add(fpMesh);
  }

  const cuffRingGeo = trackGeo(new THREE.TorusGeometry(0.056, 0.0022, 8, 24));
  cuffRingGeo.rotateX(Math.PI / 2);

  // Smooth denim joint spheres at hips & knees prevent any tearing or gap during deep squats/runs/stairs
  const hipCapGeo = trackGeo(new THREE.SphereGeometry(0.082, 20, 14));
  hipCapGeo.scale(1.0, 0.96, 1.04);
  const kneeCapGeo = trackGeo(new THREE.SphereGeometry(0.0685, 20, 14));
  kneeCapGeo.scale(1.0, 0.96, 1.04);

  let hipL!: THREE.Group;
  let hipR!: THREE.Group;
  let kneeL!: THREE.Group;
  let kneeR!: THREE.Group;
  let ankleL!: THREE.Group;
  let ankleR!: THREE.Group;
  const articulatedDenimMeshes: THREE.Object3D[] = [];
  const articulatedBootGroups: THREE.Object3D[] = [];

  for (const s of [-1, 1] as const) {
    const tag = s > 0 ? 'L' : 'R';
    const hip = new THREE.Group();
    hip.name = `hip_${tag}`;
    hip.rotation.order = 'YXZ';
    hip.position.set(s * PEDRO_HIP_HALF_W, 0, 0);
    pelvisPivot.add(hip);

    const hipCap = new THREE.Mesh(hipCapGeo, materials.denim);
    hipCap.position.set(-s * 0.016, -0.025, 0);
    hipCap.castShadow = true;
    hipCap.receiveShadow = true;
    hip.add(hipCap);
    articulatedDenimMeshes.push(hipCap);

    const thighGeo = trackGeo(createThighGeometry(s));
    const thighMesh = new THREE.Mesh(thighGeo, materials.denim);
    thighMesh.name = s > 0 ? 'jeans_thigh_left' : 'jeans_thigh_right';
    thighMesh.castShadow = true;
    thighMesh.receiveShadow = true;
    hip.add(thighMesh);
    articulatedDenimMeshes.push(thighMesh);

    const kneeCap = new THREE.Mesh(kneeCapGeo, materials.denim);
    kneeCap.position.set(s * 0.003, -PEDRO_THIGH_LEN, 0.002);
    kneeCap.castShadow = true;
    kneeCap.receiveShadow = true;
    hip.add(kneeCap);
    articulatedDenimMeshes.push(kneeCap);

    const knee = new THREE.Group();
    knee.name = `knee_${tag}`;
    knee.position.set(0, -PEDRO_THIGH_LEN, 0);
    hip.add(knee);

    const shinGeo = trackGeo(createShinGeometry(s));
    const shinMesh = new THREE.Mesh(shinGeo, materials.denim);
    shinMesh.name = s > 0 ? 'jeans_shin_left' : 'jeans_shin_right';
    shinMesh.castShadow = true;
    shinMesh.receiveShadow = true;
    knee.add(shinMesh);
    articulatedDenimMeshes.push(shinMesh);

    const hemRing = new THREE.Mesh(cuffRingGeo, materials.denimStitch);
    hemRing.position.set(s * (0.114 - PEDRO_HIP_HALF_W), 0.107 - 0.470, -0.002);
    knee.add(hemRing);
    articulatedDenimMeshes.push(hemRing);

    const ankle = new THREE.Group();
    ankle.name = `ankle_${tag}`;
    ankle.rotation.order = 'YXZ';
    ankle.position.set(0, -PEDRO_SHIN_LEN, 0);
    knee.add(ankle);

    // =========================================================================
    // 6. BROWN LEATHER WORK BOOTS (Mounted on ankle pivot; sole strictly at y = 0.000)
    // =========================================================================
    const bootGroup = buildBoot(s, materials, trackGeo);
    ankle.add(bootGroup);
    articulatedBootGroups.push(bootGroup);

    if (s > 0) {
      hipL = hip;
      kneeL = knee;
      ankleL = ankle;
    } else {
      hipR = hip;
      kneeR = knee;
      ankleR = ankle;
    }
  }

  // =========================================================================
  // 7. EXACT 1.75 m HEIGHT CALIBRATION IN T-POSE & FLOOR ALIGNMENT
  // =========================================================================
  root.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(root);
  const rawHeight = rawBox.max.y - rawBox.min.y;
  const scaleFactor = computeHeightNormalizationScale(rawHeight);

  root.scale.setScalar(scaleFactor);
  root.updateMatrixWorld(true);

  const calibratedBox = new THREE.Box3().setFromObject(root);
  const calibratedBaseY = -calibratedBox.min.y;
  root.position.y = calibratedBaseY;
  root.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(root);
  const measuredHeight = Number((finalBox.max.y - finalBox.min.y).toFixed(4));
  const wingspan = Number((finalBox.max.x - finalBox.min.x).toFixed(4));

  const joints: PedroUpperBodyJoints = {
    pelvisPivot,
    spinePivot,
    upperBodyBreath,
    headPivot,
    upperLidL,
    lowerLidL,
    upperLidR,
    lowerLidR,
    clavicleL: leftArmRig.clavicle,
    clavicleR: rightArmRig.clavicle,
    shoulderL: leftArmRig.shoulder,
    shoulderR: rightArmRig.shoulder,
    elbowL: leftArmRig.elbow,
    elbowR: rightArmRig.elbow,
    wristL: leftArmRig.wrist,
    wristR: rightArmRig.wrist,
    fingersL: leftArmRig.fingers,
    fingersR: rightArmRig.fingers,
    thumbL: leftArmRig.thumb,
    thumbR: rightArmRig.thumb,
    hipL,
    hipR,
    kneeL,
    kneeR,
    ankleL,
    ankleR,
  };

  const facialJoints: PedroFacialJoints = {
    eyeBallL,
    eyeBallR,
    upperLidL,
    lowerLidL,
    upperLidR,
    lowerLidR,
    browL,
    browR,
    upperLipRig,
    mustacheAnchor,
    jawPivot,
    lowerLipRig,
    mouthCornerL,
    mouthCornerR,
    upperTeeth,
    lowerTeeth,
    tongueMesh,
    cheekL,
    cheekR,
    mouthCavity,
    smileLine: smileLineMesh,
    baseTransforms: {
      browLPos: browBaseLPos,
      browRPos: browBaseRPos,
      upperLipPos: upperLipBasePos,
      lowerLipPos: lowerLipBasePos,
      cornerLPos: cornerBaseLPos,
      cornerRPos: cornerBaseRPos,
      upperTeethPos: upperTeethBasePos,
      cavityPos: cavityBasePos,
      cheekLPos,
      cheekRPos,
    },
  };

  // Visibility target registry (keeps moving sleeves, articulated legs, and boots synchronized)
  const partTargets: Record<PedroPartId, THREE.Object3D[]> = {
    head_and_face: [parts.head_and_face, neckMesh],
    hair: [parts.hair],
    torso_uniform: [
      parts.torso_uniform,
      ...leftArmRig.uniformObjects,
      ...rightArmRig.uniformObjects,
    ],
    arms_and_hands: [...leftArmRig.armSkinObjects, ...rightArmRig.armSkinObjects],
    waist_and_tools: [parts.waist_and_tools],
    legs_and_jeans: [parts.legs_and_jeans, ...articulatedDenimMeshes],
    boots: [parts.boots, ...articulatedBootGroups],
  };

  const applyFacialState = (state: PedroFacialState) => {
    applyFacialStateToPedro(facialJoints, state);
  };

  const applyUniversalFacialState = (state: UniversalFacialState) => {
    applyUniversalFacialStateToPedro(facialJoints, state);
  };

  const getHeadWorldPosition = (out: THREE.Vector3) => {
    joints.headPivot.getWorldPosition(out);
    out.y += 0.105;
    return out;
  };

  // Start in clean neutral resting expression matching reference
  applyFacialState(createNeutralFacialState());

  const resetLocomotionPose = () => {
    pelvisPivot.position.set(0, PEDRO_PELVIS_Y, 0);
    pelvisPivot.rotation.set(0, 0, 0);
    spinePivot.rotation.set(0, 0, 0);
    hipL.rotation.set(0, 0, 0);
    hipR.rotation.set(0, 0, 0);
    kneeL.rotation.set(0, 0, 0);
    kneeR.rotation.set(0, 0, 0);
    ankleL.rotation.set(0, 0, 0);
    ankleR.rotation.set(0, 0, 0);
  };

  const applyPose = (pose: UpperBodyPoseState, applyEyelids = true) => {
    resetLocomotionPose();
    joints.upperBodyBreath.position.y = pose.breathOffsetY;

    joints.clavicleL.rotation.set(pose.clavicleL[0], pose.clavicleL[1], pose.clavicleL[2]);
    joints.clavicleR.rotation.set(pose.clavicleR[0], pose.clavicleR[1], pose.clavicleR[2]);

    joints.shoulderL.rotation.set(pose.shoulderL[0], pose.shoulderL[1], pose.shoulderL[2]);
    joints.shoulderR.rotation.set(pose.shoulderR[0], pose.shoulderR[1], pose.shoulderR[2]);

    joints.elbowL.rotation.set(pose.elbowL[0], pose.elbowL[1], pose.elbowL[2]);
    joints.elbowR.rotation.set(pose.elbowR[0], pose.elbowR[1], pose.elbowR[2]);

    joints.wristL.rotation.set(pose.wristL[0], pose.wristL[1], pose.wristL[2]);
    joints.wristR.rotation.set(pose.wristR[0], pose.wristR[1], pose.wristR[2]);

    // Curl fingers gently inward toward palm (around Z axis) in Relaxed pose; flat in Pose T
    joints.fingersL.rotation.z = -pose.fingerCurl;
    joints.fingersR.rotation.z = pose.fingerCurl;
    joints.thumbL.rotation.z = -pose.fingerCurl * 0.42;
    joints.thumbR.rotation.z = pose.fingerCurl * 0.42;

    // Gentle friendly head turn & nod
    joints.headPivot.rotation.set(pose.head[0], pose.head[1], pose.head[2]);

    if (applyEyelids) {
      // Smooth upper + lower eyelid blink closure (0 = wide open, 1 = fully closed)
      const upperAngle = THREE.MathUtils.lerp(-0.58, 0.56, pose.blink);
      const lowerAngle = THREE.MathUtils.lerp(0.36, -0.10, pose.blink);
      joints.upperLidL.rotation.x = upperAngle;
      joints.upperLidR.rotation.x = upperAngle;
      joints.lowerLidL.rotation.x = lowerAngle;
      joints.lowerLidR.rotation.x = lowerAngle;
    }
  };

  // Pre-allocated universal facial state object for zero-allocation locomotion facial layer
  const locoFaceState = createNeutralUniversalFacialState();

  const applyLocomotionFrame = (
    frame: HumanLocomotionFrame,
    options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => {
    const invScale = 1 / Math.max(0.1, scaleFactor);
    if (options?.applyRootTransform !== false) {
      root.position.set(
        frame.rootPos.x,
        calibratedBaseY + frame.rootPos.y,
        frame.rootPos.z
      );
      root.rotation.y = frame.rootYaw;
    }

    pelvisPivot.position.set(
      frame.pelvisLocalPos.x * invScale,
      frame.pelvisLocalPos.y * invScale,
      frame.pelvisLocalPos.z * invScale
    );
    pelvisPivot.rotation.set(frame.pelvisRot.x, frame.pelvisRot.y, frame.pelvisRot.z);
    spinePivot.rotation.set(frame.spineRot.x, frame.spineRot.y, frame.spineRot.z);
    joints.upperBodyBreath.position.y = frame.breathLiftY * invScale;

    // Lower limbs (2-bone analytical IK solved hip, knee, and surface-aligned ankle angles)
    const { leftLeg: lL, rightLeg: rL } = frame;
    hipL.rotation.set(lL.hipPitch, lL.hipYaw, lL.hipRoll);
    kneeL.rotation.set(lL.kneeFlex, 0, 0);
    ankleL.rotation.set(
      lL.anklePitch - (lL.hipPitch + lL.kneeFlex),
      lL.ankleYaw - lL.hipYaw,
      lL.ankleRoll - lL.hipRoll
    );

    hipR.rotation.set(rL.hipPitch, rL.hipYaw, rL.hipRoll);
    kneeR.rotation.set(rL.kneeFlex, 0, 0);
    ankleR.rotation.set(
      rL.anklePitch - (rL.hipPitch + rL.kneeFlex),
      rL.ankleYaw - rL.hipYaw,
      rL.ankleRoll - rL.hipRoll
    );

    // Upper limbs (convert universal hanging-arm kinematics into Pedro's T-pose side-X clavicle/shoulder chain)
    const { leftArm: lA, rightArm: rA } = frame;
    joints.clavicleL.rotation.set(lA.claviclePitch, lA.clavicleYaw + 0.04, -0.08 - lA.clavicleRoll);
    joints.clavicleR.rotation.set(rA.claviclePitch, rA.clavicleYaw - 0.04, 0.08 - rA.clavicleRoll);

    // Extra +0.06 rad lateral clearance on Left (+X) arm so hand clears Pedro's left-hip tool pouch cleanly
    joints.shoulderL.rotation.set(
      lA.shoulderPitch,
      lA.shoulderYaw,
      -(Math.PI * 0.5 - Math.max(0.14, lA.shoulderOut + 0.06))
    );
    joints.shoulderR.rotation.set(
      rA.shoulderPitch,
      rA.shoulderYaw,
      Math.PI * 0.5 - Math.max(0.09, rA.shoulderOut)
    );

    joints.elbowL.rotation.set(0, -lA.elbowFlex, 0);
    joints.elbowR.rotation.set(0, rA.elbowFlex, 0);
    joints.wristL.rotation.set(lA.wristPitch, 0, lA.wristRoll);
    joints.wristR.rotation.set(rA.wristPitch, 0, rA.wristRoll);

    joints.fingersL.rotation.z = -lA.fingerCurl;
    joints.fingersR.rotation.z = rA.fingerCurl;
    joints.thumbL.rotation.z = -lA.fingerCurl * 0.42;
    joints.thumbR.rotation.z = rA.fingerCurl * 0.42;

    // Stabilized head + look-at
    joints.headPivot.rotation.set(frame.headRot.x, frame.headRot.y, frame.headRot.z);

    if (options?.applyFacialLayer !== false) {
      const f = frame.facial;
      const smileVal =
        f.expression === 'sonrisa'
          ? 0.72
          : f.expression === 'miedo'
            ? -0.35
            : f.expression === 'sorpresa'
              ? 0.05
              : f.talkSmile;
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
      locoFaceState.headYaw = 0;
      locoFaceState.headPitch = 0;
      locoFaceState.headRoll = 0;
      applyUniversalFacialStateToPedro(facialJoints, locoFaceState);
    }
  };

  return {
    root,
    parts,
    partTargets,
    joints,
    facialJoints,
    measuredHeight,
    wingspan,
    applyPose,
    applyLocomotionFrame,
    resetLocomotionPose,
    applyFacialState,
    applyUniversalFacialState,
    getHeadWorldPosition,
    disposeGeometries: () => {
      geometries.forEach((g) => g.dispose());
    },
  };
}
