import * as THREE from 'three';
import type { HerpSurfaceId } from './ReptileConfig';

export interface SurfaceContactPose {
  surface: HerpSurfaceId;
  /** World-space point where the animal's ventral contact anchor sits */
  contactPoint: THREE.Vector3;
  /** Unit surface normal pointing outward from the solid surface */
  normal: THREE.Vector3;
  /** Forward heading tangent along the surface */
  forward: THREE.Vector3;
  /** Orientation quaternion aligning local +Y to surface normal and local +Z to forward */
  orientation: THREE.Quaternion;
  /** Whether the surface is inverted (ceiling) */
  isInverted: boolean;
  /** Whether the surface is vertical (wall) */
  isVertical: boolean;
}

export interface SurfaceStageHandle {
  group: THREE.Group;
  setActiveSurface: (
    surface: HerpSurfaceId,
    options?: { showInsect?: boolean; showWaterBed?: boolean }
  ) => void;
  update: (timeSec: number) => void;
  getInsectLocalTarget: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

export const HERP_SURFACES: readonly {
  id: HerpSurfaceId;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  { id: 'suelo', label: 'Suelo', shortLabel: 'Suelo', description: 'Terreno horizontal firme.' },
  { id: 'roca', label: 'Roca', shortLabel: 'Roca', description: 'Roca natural elevada para asolearse o saltar.' },
  { id: 'rama', label: 'Rama', shortLabel: 'Rama', description: 'Rama arborícola para agarre y equilibrio.' },
  { id: 'tronco', label: 'Tronco', shortLabel: 'Tronco', description: 'Tronco horizontal robusto.' },
  { id: 'pared', label: 'Pared vertical', shortLabel: 'Pared', description: 'Superficie vertical (90°) para trepar.' },
  { id: 'inclinada', label: 'Superficie inclinada', shortLabel: 'Rampa', description: 'Pendiente natural de 26°.' },
  { id: 'techo', label: 'Techo invertido', shortLabel: 'Techo', description: 'Superficie invertida exclusiva para gecko.' },
];

const _up = new THREE.Vector3(0, 1, 0);
const _right = new THREE.Vector3();
const _orthoForward = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();

/**
 * Computes exact surface contact point, outward normal, and orthonormal basis quaternion
 * so animals always adhere cleanly to ground, rocks, branches, trunks, slopes, vertical walls,
 * or inverted ceilings without floating or clipping into solid geometry.
 */
export function evaluateSurfaceContact(
  surface: HerpSurfaceId,
  alongOffset = 0,
  lateralOffset = 0
): SurfaceContactPose {
  const contactPoint = new THREE.Vector3();
  const normal = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3(0, 0, 1);

  switch (surface) {
    case 'suelo': {
      contactPoint.set(lateralOffset, 0, alongOffset);
      normal.set(0, 1, 0);
      forward.set(0, 0, 1);
      break;
    }
    case 'roca': {
      // Smooth low dome rock centered at origin with top surface y = 0.24
      const clampedX = Math.max(-0.55, Math.min(0.55, lateralOffset));
      const clampedZ = Math.max(-0.55, Math.min(0.55, alongOffset));
      const rSq = clampedX * clampedX + clampedZ * clampedZ;
      const topY = Math.max(0.02, 0.24 - rSq * 0.14);
      contactPoint.set(clampedX, topY, clampedZ);
      normal.set(clampedX * 0.28, 1, clampedZ * 0.28).normalize();
      forward.set(0, 0, 1);
      break;
    }
    case 'rama': {
      // Horizontal tree branch running along Z at y = 0.56 with radius 0.055 -> top contact y = 0.615
      const clampedZ = Math.max(-0.82, Math.min(0.82, alongOffset));
      const curveY = 0.56 + Math.sin(clampedZ * 1.4) * 0.035;
      const dYdz = Math.cos(clampedZ * 1.4) * 0.035 * 1.4;
      contactPoint.set(0, curveY + 0.055, clampedZ);
      normal.set(0, 1, -dYdz).normalize();
      forward.set(0, dYdz, 1).normalize();
      break;
    }
    case 'tronco': {
      // Fallen trunk along Z at y = 0.14 with radius 0.16 -> top contact y = 0.30
      const clampedZ = Math.max(-0.95, Math.min(0.95, alongOffset));
      const clampedLat = Math.max(-0.08, Math.min(0.08, lateralOffset));
      contactPoint.set(clampedLat, 0.30, clampedZ);
      normal.set(clampedLat * 0.7, 1, 0).normalize();
      forward.set(0, 0, 1);
      break;
    }
    case 'inclinada': {
      // 26-degree natural rock slope facing +Z / +Y
      const slopeAngle = THREE.MathUtils.degToRad(26);
      const clampedAlong = Math.max(-0.78, Math.min(0.78, alongOffset));
      const baseHeight = 0.38;
      contactPoint.set(
        lateralOffset,
        baseHeight + Math.sin(slopeAngle) * clampedAlong,
        Math.cos(slopeAngle) * clampedAlong
      );
      normal.set(0, Math.cos(slopeAngle), -Math.sin(slopeAngle)).normalize();
      forward.set(0, Math.sin(slopeAngle), Math.cos(slopeAngle)).normalize();
      break;
    }
    case 'pared': {
      // Vertical textured wall at z = -0.32 facing +Z; animal climbs upward (+Y)
      const clampedY = Math.max(0.24, Math.min(1.38, 0.74 + alongOffset));
      const clampedX = Math.max(-0.55, Math.min(0.55, lateralOffset));
      contactPoint.set(clampedX, clampedY, -0.32 + 0.008);
      normal.set(0, 0, 1);
      forward.set(0, 1, 0);
      break;
    }
    case 'techo': {
      // Inverted overhang slab at y = 1.24 facing -Y; gecko walks upside-down toward +Z
      const clampedZ = Math.max(-0.62, Math.min(0.62, alongOffset));
      const clampedX = Math.max(-0.42, Math.min(0.42, lateralOffset));
      contactPoint.set(clampedX, 1.24 - 0.008, clampedZ);
      normal.set(0, -1, 0);
      forward.set(0, 0, 1);
      break;
    }
  }

  // Construct right-handed basis where +Y = normal, +Z = projected forward, +X = +Y x +Z
  _right.crossVectors(normal, forward);
  if (_right.lengthSq() < 1e-6) {
    _right.set(1, 0, 0);
  } else {
    _right.normalize();
  }
  _orthoForward.crossVectors(_right, normal).normalize();
  _basisMat.makeBasis(_right, normal, _orthoForward);
  const orientation = new THREE.Quaternion().setFromRotationMatrix(_basisMat);

  return {
    surface,
    contactPoint,
    normal,
    forward: _orthoForward.clone(),
    orientation,
    isInverted: normal.y < -0.5,
    isVertical: Math.abs(normal.y) < 0.25,
  };
}

/**
 * Clamps a world position so it never penetrates below the active solid surface along its normal.
 */
export function clampPointAboveSurface(
  point: THREE.Vector3,
  surfacePose: SurfaceContactPose,
  clearance = 0
): THREE.Vector3 {
  const delta = point.clone().sub(surfacePose.contactPoint);
  const signedDist = delta.dot(surfacePose.normal);
  if (signedDist < clearance) {
    point.addScaledVector(surfacePose.normal, clearance - signedDist);
  }
  return point;
}

/**
 * Creates lightweight, reusable low-poly surface props for the Animal Creator preview stage
 * so snakes, chameleons, geckos, frogs, and axolotls interact with authentic physical surfaces.
 */
export function createSurfaceStageProps(): SurfaceStageHandle {
  const group = new THREE.Group();
  group.name = 'herp-surface-stage';

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x8b867b,
    roughness: 0.88,
    metalness: 0.03,
    flatShading: true,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4f38,
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x4b8744,
    roughness: 0.68,
    metalness: 0.02,
    flatShading: true,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xcfc4b1,
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });
  const wallStoneMat = new THREE.MeshStandardMaterial({
    color: 0xb0a38e,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x4ea8c4,
    roughness: 0.16,
    metalness: 0.05,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xc2b28f,
    roughness: 0.92,
    metalness: 0.01,
    flatShading: true,
  });
  const insectBodyMat = new THREE.MeshStandardMaterial({
    color: 0x2c3624,
    roughness: 0.35,
    metalness: 0.15,
  });
  const insectWingMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2ff,
    roughness: 0.2,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });

  // 1. Rock prop
  const rockGroup = new THREE.Group();
  const rockGeo = new THREE.CylinderGeometry(0.56, 0.78, 0.24, 9);
  const rockMesh = new THREE.Mesh(rockGeo, rockMat);
  rockMesh.position.set(0, 0.12, 0);
  rockMesh.receiveShadow = true;
  const sideRockGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const sideRock = new THREE.Mesh(sideRockGeo, wallStoneMat);
  sideRock.position.set(0.54, 0.09, -0.25);
  sideRock.scale.set(1.2, 0.65, 1.0);
  rockGroup.add(rockMesh, sideRock);
  rockGroup.visible = false;
  group.add(rockGroup);

  // 2. Branch prop (runs along Z at y = 0.56 with supports and stylized leaves)
  const branchGroup = new THREE.Group();
  const branchPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const z = -1.05 + (i / 14) * 2.1;
    const y = 0.56 + Math.sin(z * 1.4) * 0.035;
    branchPoints.push(new THREE.Vector3(0, y, z));
  }
  const branchCurve = new THREE.CatmullRomCurve3(branchPoints);
  const branchTube = new THREE.Mesh(
    new THREE.TubeGeometry(branchCurve, 22, 0.055, 8, false),
    barkMat
  );
  branchTube.castShadow = true;
  branchTube.receiveShadow = true;
  // Grounded vertical fork post anchoring the branch cleanly to y=0
  const postGeo = new THREE.CylinderGeometry(0.055, 0.09, 0.62, 7);
  const postBack = new THREE.Mesh(postGeo, barkMat);
  postBack.position.set(0, 0.28, -0.96);
  const postFront = new THREE.Mesh(postGeo, barkMat);
  postFront.position.set(0, 0.28, 0.96);
  const leafGeo = new THREE.ConeGeometry(0.08, 0.18, 5);
  for (let i = 0; i < 4; i++) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const side = i % 2 === 0 ? 1 : -1;
    leaf.position.set(side * 0.11, 0.62 + (i % 2) * 0.04, -0.68 + i * 0.45);
    leaf.rotation.set(0.3, side * 0.5, -side * 0.9);
    leaf.scale.set(1, 1, 0.32);
    branchGroup.add(leaf);
  }
  branchGroup.add(branchTube, postBack, postFront);
  branchGroup.visible = false;
  group.add(branchGroup);

  // 3. Fallen trunk prop
  const trunkGroup = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.155, 0.17, 2.15, 10);
  trunkGeo.rotateX(Math.PI / 2);
  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  trunkMesh.position.set(0, 0.145, 0);
  trunkMesh.receiveShadow = true;
  trunkGroup.add(trunkMesh);
  trunkGroup.visible = false;
  group.add(trunkGroup);

  // 4. Inclined slope prop (26°)
  const slopeGroup = new THREE.Group();
  const slopeAngle = THREE.MathUtils.degToRad(26);
  const slopeMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.85), rockMat);
  slopeMesh.position.set(0, 0.32, 0);
  slopeMesh.rotation.x = -slopeAngle;
  slopeMesh.receiveShadow = true;
  const slopeBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.34, 0.9), wallStoneMat);
  slopeBase.position.set(0, 0.17, 0.42);
  slopeGroup.add(slopeMesh, slopeBase);
  slopeGroup.visible = false;
  group.add(slopeGroup);

  // 5. Vertical Wall + Ceiling overhang prop (for Gecko climbing & ceiling walking)
  const wallGroup = new THREE.Group();
  const wallSlab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.56, 0.16), wallMat);
  wallSlab.position.set(0, 0.78, -0.4);
  wallSlab.receiveShadow = true;
  // Subtle relief bricks for clear climbing scale reference
  const brickGeo = new THREE.BoxGeometry(0.34, 0.13, 0.025);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 3; c++) {
      const brick = new THREE.Mesh(brickGeo, wallStoneMat);
      brick.position.set(-0.5 + c * 0.5 + (r % 2 === 0 ? 0.12 : -0.08), 0.25 + r * 0.28, -0.32);
      wallGroup.add(brick);
    }
  }
  const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.6), wallMat);
  ceilingSlab.position.set(0, 1.31, 0.26);
  ceilingSlab.visible = false;
  wallGroup.add(wallSlab, ceilingSlab);
  wallGroup.visible = false;
  group.add(wallGroup);

  // 6. Shallow aquatic bed prop (for Axolotl & aquatic turtle demos — no heavy fluid sim)
  const waterBedGroup = new THREE.Group();
  const bedFloor = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.05, 24), sandMat);
  bedFloor.position.set(0, -0.025, 0);
  const waterSurface = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.34, 0.015, 24), waterMat);
  waterSurface.position.set(0, 0.46, 0);
  waterSurface.renderOrder = 4;
  // Smooth river pebbles and aquatic fronds around perimeter (keeping center swimming lane clear)
  const pebbleGeo = new THREE.DodecahedronGeometry(0.08, 0);
  const pebbleCoords: [number, number, number][] = [
    [-0.78, 0.03, -0.52],
    [0.82, 0.03, -0.44],
    [-0.68, 0.03, 0.62],
    [0.74, 0.03, 0.56],
    [0.12, 0.025, -0.84],
  ];
  for (const [px, py, pz] of pebbleCoords) {
    const p = new THREE.Mesh(pebbleGeo, rockMat);
    p.position.set(px, py, pz);
    p.scale.set(1.3, 0.55, 1.1);
    waterBedGroup.add(p);
  }
  const frondGeo = new THREE.ConeGeometry(0.055, 0.34, 5);
  for (let i = 0; i < 4; i++) {
    const frond = new THREE.Mesh(frondGeo, leafMat);
    const ang = -2.2 + i * 1.45;
    frond.position.set(Math.cos(ang) * 0.92, 0.17, Math.sin(ang) * 0.78);
    frond.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.18;
    waterBedGroup.add(frond);
  }
  waterBedGroup.add(bedFloor, waterSurface);
  waterBedGroup.visible = false;
  group.add(waterBedGroup);

  // 7. Animated hovering insect prop (for Chameleon insect-capture demo!)
  const insectGroup = new THREE.Group();
  const insectBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.036, 4, 6), insectBodyMat);
  insectBody.rotation.x = Math.PI / 2;
  const wingGeo = new THREE.PlaneGeometry(0.048, 0.02);
  const leftWing = new THREE.Mesh(wingGeo, insectWingMat);
  leftWing.position.set(-0.028, 0.012, 0);
  const rightWing = new THREE.Mesh(wingGeo, insectWingMat);
  rightWing.position.set(0.028, 0.012, 0);
  insectGroup.add(insectBody, leftWing, rightWing);
  insectGroup.position.set(0, 0.79, 0.54);
  insectGroup.visible = false;
  group.add(insectGroup);

  let currentSurface: HerpSurfaceId = 'suelo';
  let insectVisible = false;

  return {
    group,
    setActiveSurface(surface, options) {
      currentSurface = surface;
      rockGroup.visible = surface === 'roca';
      branchGroup.visible = surface === 'rama';
      trunkGroup.visible = surface === 'tronco';
      slopeGroup.visible = surface === 'inclinada';
      wallGroup.visible = surface === 'pared' || surface === 'techo';
      ceilingSlab.visible = surface === 'techo';
      waterBedGroup.visible = Boolean(options?.showWaterBed) && surface === 'suelo';
      insectVisible = Boolean(options?.showInsect);
      insectGroup.visible = insectVisible;
    },
    update(timeSec) {
      if (insectVisible) {
        const baseY = currentSurface === 'rama' ? 0.80 : currentSurface === 'roca' ? 0.44 : 0.28;
        const baseZ = currentSurface === 'rama' ? 0.58 : 0.52;
        // Brief pause during strike window so tongue clearly hits the insect
        const cycle = (timeSec % 3.2) / 3.2;
        const hitPull =
          cycle > 0.5 && cycle < 0.72
            ? Math.sin(((cycle - 0.5) / 0.22) * Math.PI)
            : 0;
        insectGroup.position.set(
          Math.sin(timeSec * 3.1) * 0.028 * (1 - hitPull),
          baseY + Math.cos(timeSec * 4.4) * 0.02 * (1 - hitPull),
          baseZ - hitPull * 0.34
        );
        const wingFlap = Math.sin(timeSec * 46) * 0.65;
        leftWing.rotation.z = wingFlap;
        rightWing.rotation.z = -wingFlap;
        insectGroup.scale.setScalar(hitPull > 0.82 ? 0.25 : 1);
      }
      if (waterBedGroup.visible) {
        waterSurface.position.y = 0.46 + Math.sin(timeSec * 1.4) * 0.008;
      }
    },
    getInsectLocalTarget(out) {
      return out.copy(insectGroup.position);
    },
    dispose() {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
      rockMat.dispose();
      barkMat.dispose();
      leafMat.dispose();
      wallMat.dispose();
      wallStoneMat.dispose();
      waterMat.dispose();
      sandMat.dispose();
      insectBodyMat.dispose();
      insectWingMat.dispose();
    },
  };
}

export function getSurfaceUpVector(surface: HerpSurfaceId): THREE.Vector3 {
  return evaluateSurfaceContact(surface).normal.clone().normalize() || _up.clone();
}
