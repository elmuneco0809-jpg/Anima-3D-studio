/**
 * PEDRO 3D STUDIO — Human Locomotion Engine 2.0
 * Lightweight Procedural Locomotion Test Course & Surface Normal Sampler
 *
 * Includes 7 dedicated test environments:
 *   - Suelo plano
 *   - Pasillo recto (calibrated 1 m stride markers)
 *   - Pendiente (11.5° inclined ramp + upper landing)
 *   - Escaleras (8 real risers/treads + top platform)
 *   - Plataforma elevada (0.62 m drop-off deck)
 *   - Obstáculos pequeños (3 low stepping curbs)
 *   - Trayectoria circular (calibrated R = 2.15 m ring)
 *
 * Pure math sampling (`sampleLocomotionCourse`) runs with zero allocations and
 * works identically in Node unit tests and browser real-time IK.
 */

import * as THREE from 'three';
import type { TestCourseId } from './LocomotionConfig';

export type CourseSurfaceType =
  | 'flat'
  | 'ramp'
  | 'stair_tread'
  | 'platform'
  | 'obstacle'
  | 'track';

export interface CourseSurfaceSample {
  height: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  surfaceType: CourseSurfaceType;
}

export const COURSE_CONSTANTS = {
  // Slope parameters (along +Z)
  RAMP_START_Z: -2.0,
  RAMP_END_Z: 2.4,
  RAMP_HEIGHT: 0.9,
  // Stairs parameters (along +Z)
  STAIR_START_Z: -1.4,
  STAIR_STEP_COUNT: 8,
  STAIR_TREAD: 0.36,
  STAIR_RISER: 0.155,
  // Platform drop parameters (elevated for z < PLATFORM_EDGE_Z, ground for z >= PLATFORM_EDGE_Z)
  PLATFORM_EDGE_Z: -0.15,
  PLATFORM_HEIGHT: 0.62,
  // Obstacles along +Z corridor
  OBSTACLES: [
    { zCenter: -1.35, halfLen: 0.16, height: 0.11 },
    { zCenter: 0.0, halfLen: 0.18, height: 0.15 },
    { zCenter: 1.45, halfLen: 0.16, height: 0.12 },
  ] as readonly { zCenter: number; halfLen: number; height: number }[],
  // Circular track radius
  CIRCULAR_RADIUS: 2.15,
} as const;

/**
 * Pure deterministic terrain height and unit surface normal query at (x, z).
 * Used by both 2-bone leg IK and foot contact alignment.
 */
export function sampleLocomotionCourse(
  courseId: TestCourseId,
  x: number,
  z: number
): CourseSurfaceSample {
  if (courseId === 'plano' || courseId === 'pasillo') {
    return {
      height: 0,
      normalX: 0,
      normalY: 1,
      normalZ: 0,
      surfaceType: 'flat',
    };
  }

  if (courseId === 'circular') {
    return {
      height: 0,
      normalX: 0,
      normalY: 1,
      normalZ: 0,
      surfaceType: 'track',
    };
  }

  if (courseId === 'pendiente') {
    const { RAMP_START_Z, RAMP_END_Z, RAMP_HEIGHT } = COURSE_CONSTANTS;
    if (Math.abs(x) <= 1.25 && z >= RAMP_START_Z) {
      if (z <= RAMP_END_Z) {
        const len = RAMP_END_Z - RAMP_START_Z;
        const t = (z - RAMP_START_Z) / len;
        const slope = RAMP_HEIGHT / len;
        const inv = 1 / Math.hypot(1, slope);
        return {
          height: t * RAMP_HEIGHT,
          normalX: 0,
          normalY: inv,
          normalZ: -slope * inv,
          surfaceType: 'ramp',
        };
      }
      if (z <= RAMP_END_Z + 2.2) {
        return {
          height: RAMP_HEIGHT,
          normalX: 0,
          normalY: 1,
          normalZ: 0,
          surfaceType: 'platform',
        };
      }
    }
    return { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' };
  }

  if (courseId === 'escaleras') {
    const { STAIR_START_Z, STAIR_STEP_COUNT, STAIR_TREAD, STAIR_RISER } =
      COURSE_CONSTANTS;
    const totalLen = STAIR_STEP_COUNT * STAIR_TREAD;
    if (Math.abs(x) <= 1.2 && z >= STAIR_START_Z) {
      const localZ = z - STAIR_START_Z;
      if (localZ < totalLen) {
        const stepIdx = Math.floor(localZ / STAIR_TREAD);
        // Smooth 3 cm bevel transition across riser edge so IK doesn't pop abruptly
        const withinTread = localZ - stepIdx * STAIR_TREAD;
        const prevH = stepIdx * STAIR_RISER;
        const curH = (stepIdx + 1) * STAIR_RISER;
        const bevel = 0.03;
        if (withinTread < bevel) {
          const bt = withinTread / bevel;
          return {
            height: prevH + (curH - prevH) * bt,
            normalX: 0,
            normalY: 0.96,
            normalZ: -0.28,
            surfaceType: 'stair_tread',
          };
        }
        return {
          height: curH,
          normalX: 0,
          normalY: 1,
          normalZ: 0,
          surfaceType: 'stair_tread',
        };
      }
      if (localZ <= totalLen + 2.2) {
        return {
          height: STAIR_STEP_COUNT * STAIR_RISER,
          normalX: 0,
          normalY: 1,
          normalZ: 0,
          surfaceType: 'platform',
        };
      }
    }
    return { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' };
  }

  if (courseId === 'plataforma') {
    const { PLATFORM_EDGE_Z, PLATFORM_HEIGHT } = COURSE_CONSTANTS;
    if (Math.abs(x) <= 1.35 && z <= PLATFORM_EDGE_Z && z >= -2.65) {
      return {
        height: PLATFORM_HEIGHT,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        surfaceType: 'platform',
      };
    }
    return { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' };
  }

  if (courseId === 'obstaculos') {
    if (Math.abs(x) <= 1.15) {
      for (const obs of COURSE_CONSTANTS.OBSTACLES) {
        const dz = Math.abs(z - obs.zCenter);
        if (dz <= obs.halfLen) {
          return {
            height: obs.height,
            normalX: 0,
            normalY: 1,
            normalZ: 0,
            surfaceType: 'obstacle',
          };
        }
        // Subtle 4 cm chamfer ramp on entry/exit edges
        if (dz <= obs.halfLen + 0.04) {
          const t = 1 - (dz - obs.halfLen) / 0.04;
          const sign = z < obs.zCenter ? -1 : 1;
          return {
            height: obs.height * t,
            normalX: 0,
            normalY: 0.92,
            normalZ: sign * 0.39,
            surfaceType: 'obstacle',
          };
        }
      }
    }
    return { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' };
  }

  return { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' };
}

export interface LocomotionTestStageHandle {
  group: THREE.Group;
  setCourse: (courseId: TestCourseId) => void;
  dispose: () => void;
}

/**
 * Builds the lightweight procedural Locomotion Test Stage.
 * All 7 course layouts are pre-built once and toggled via `.visible`
 * so switching courses or animating causes ZERO geometry allocations.
 */
export function buildLocomotionTestStage(
  initialCourse: TestCourseId = 'pasillo'
): LocomotionTestStageHandle {
  const group = new THREE.Group();
  group.name = 'locomotion_test_stage';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared warm neutral studio palette (optimized for silhouette legibility & Safari GPU)
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ece6dc',
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const laneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dfd7ca',
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  const stripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#c7bdb0',
      roughness: 0.84,
      metalness: 0.0,
    })
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e07a3f',
      roughness: 0.62,
      metalness: 0.04,
    })
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4ccc0',
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  const concreteSideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b8afa2',
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.45,
      metalness: 0.35,
    })
  );

  // Base floor disc (always visible under all courses)
  const baseFloorGeo = trackGeo(new THREE.CircleGeometry(10.5, 48));
  baseFloorGeo.rotateX(-Math.PI / 2);
  const baseFloor = new THREE.Mesh(baseFloorGeo, floorMat);
  baseFloor.position.y = -0.002;
  baseFloor.receiveShadow = true;
  group.add(baseFloor);

  // Subtle radial calibration grid on floor
  const grid = new THREE.GridHelper(12, 24, 0xc3b9ab, 0xd8d0c4);
  grid.position.y = 0.001;
  group.add(grid);

  const courseGroups: Record<TestCourseId, THREE.Group> = {
    plano: new THREE.Group(),
    pasillo: new THREE.Group(),
    pendiente: new THREE.Group(),
    escaleras: new THREE.Group(),
    plataforma: new THREE.Group(),
    obstaculos: new THREE.Group(),
    circular: new THREE.Group(),
  };

  for (const [id, g] of Object.entries(courseGroups) as [
    TestCourseId,
    THREE.Group,
  ][]) {
    g.name = `course_${id}`;
    group.add(g);
  }

  // ── 1. Plano (subtle calibration pad + axis crosshair) ─────────────────────
  const padGeo = trackGeo(new THREE.RingGeometry(1.15, 1.2, 48));
  padGeo.rotateX(-Math.PI / 2);
  const padMesh = new THREE.Mesh(padGeo, stripeMat);
  padMesh.position.y = 0.003;
  courseGroups.plano.add(padMesh);

  const fwdTickGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.004, 0.42));
  const fwdTick = new THREE.Mesh(fwdTickGeo, accentMat);
  fwdTick.position.set(0, 0.003, 1.42);
  courseGroups.plano.add(fwdTick);

  // ── 2. Pasillo recto (9 m calibrated corridor with 1 m stride markers) ────
  const laneGeo = trackGeo(new THREE.PlaneGeometry(2.3, 9.6));
  laneGeo.rotateX(-Math.PI / 2);
  const lane = new THREE.Mesh(laneGeo, laneMat);
  lane.position.set(0, 0.002, 0.4);
  lane.receiveShadow = true;
  courseGroups.pasillo.add(lane);

  const borderGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.012, 9.6));
  for (const sx of [-1.15, 1.15]) {
    const b = new THREE.Mesh(borderGeo, accentMat);
    b.position.set(sx, 0.006, 0.4);
    courseGroups.pasillo.add(b);
  }
  const meterMarkGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.004, 0.045));
  for (let z = -4; z <= 4; z++) {
    const mark = new THREE.Mesh(
      meterMarkGeo,
      z === 0 ? accentMat : stripeMat
    );
    mark.position.set(0, 0.003, z);
    courseGroups.pasillo.add(mark);
  }

  // ── 3. Pendiente (11.5° wedge ramp + top landing) ──────────────────────────
  const { RAMP_START_Z, RAMP_END_Z, RAMP_HEIGHT } = COURSE_CONSTANTS;
  const rampLen = RAMP_END_Z - RAMP_START_Z;
  const rampShape = new THREE.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(rampLen, 0);
  rampShape.lineTo(rampLen, RAMP_HEIGHT);
  rampShape.closePath();

  const rampGeo = trackGeo(
    new THREE.ExtrudeGeometry(rampShape, {
      depth: 2.3,
      bevelEnabled: false,
    })
  );
  // ExtrudeGeometry builds in XY with depth along +Z; rotate so shape X -> world +Z, depth -> world X
  rampGeo.rotateY(-Math.PI / 2);
  rampGeo.translate(1.15, 0, RAMP_START_Z);
  const rampMesh = new THREE.Mesh(rampGeo, [concreteMat, concreteSideMat]);
  rampMesh.castShadow = true;
  rampMesh.receiveShadow = true;
  courseGroups.pendiente.add(rampMesh);

  const rampLandingGeo = trackGeo(new THREE.BoxGeometry(2.3, RAMP_HEIGHT, 2.2));
  const rampLanding = new THREE.Mesh(rampLandingGeo, concreteMat);
  rampLanding.position.set(0, RAMP_HEIGHT * 0.5, RAMP_END_Z + 1.1);
  rampLanding.castShadow = true;
  rampLanding.receiveShadow = true;
  courseGroups.pendiente.add(rampLanding);

  // Non-slip orange strips along ramp edges
  const slopeAngle = Math.atan2(RAMP_HEIGHT, rampLen);
  const hypLen = Math.hypot(rampLen, RAMP_HEIGHT);
  const rampStripGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.01, hypLen));
  for (const sx of [-1.08, 1.08]) {
    const strip = new THREE.Mesh(rampStripGeo, accentMat);
    strip.position.set(
      sx,
      RAMP_HEIGHT * 0.5 + 0.006,
      (RAMP_START_Z + RAMP_END_Z) * 0.5
    );
    strip.rotation.x = -slopeAngle;
    courseGroups.pendiente.add(strip);
  }

  // ── 4. Escaleras (8 real steps + top landing + minimal side handrail) ──────
  const { STAIR_START_Z, STAIR_STEP_COUNT, STAIR_TREAD, STAIR_RISER } =
    COURSE_CONSTANTS;
  for (let i = 0; i < STAIR_STEP_COUNT; i++) {
    const stepH = (i + 1) * STAIR_RISER;
    const stepGeo = trackGeo(new THREE.BoxGeometry(2.2, stepH, STAIR_TREAD));
    const stepMesh = new THREE.Mesh(stepGeo, concreteMat);
    stepMesh.position.set(
      0,
      stepH * 0.5,
      STAIR_START_Z + i * STAIR_TREAD + STAIR_TREAD * 0.5
    );
    stepMesh.castShadow = true;
    stepMesh.receiveShadow = true;
    courseGroups.escaleras.add(stepMesh);

    const nosingGeo = trackGeo(new THREE.BoxGeometry(2.21, 0.014, 0.028));
    const nosing = new THREE.Mesh(nosingGeo, accentMat);
    nosing.position.set(
      0,
      stepH - 0.005,
      STAIR_START_Z + i * STAIR_TREAD + 0.014
    );
    courseGroups.escaleras.add(nosing);
  }
  const topStairH = STAIR_STEP_COUNT * STAIR_RISER;
  const stairEndZ = STAIR_START_Z + STAIR_STEP_COUNT * STAIR_TREAD;
  const stairTopGeo = trackGeo(new THREE.BoxGeometry(2.2, topStairH, 2.2));
  const stairTop = new THREE.Mesh(stairTopGeo, concreteMat);
  stairTop.position.set(0, topStairH * 0.5, stairEndZ + 1.1);
  stairTop.castShadow = true;
  stairTop.receiveShadow = true;
  courseGroups.escaleras.add(stairTop);

  // One sleek handrail on right side (-X) so side camera from +X has unobstructed view of legs!
  const railPostGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.92, 10));
  const postA = new THREE.Mesh(railPostGeo, railMat);
  postA.position.set(-1.04, 0.46, STAIR_START_Z + 0.15);
  const postB = new THREE.Mesh(railPostGeo, railMat);
  postB.position.set(-1.04, topStairH + 0.46, stairEndZ + 0.1);
  const railLen = Math.hypot(
    stairEndZ - STAIR_START_Z,
    topStairH
  );
  const railBarGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, railLen, 10));
  railBarGeo.rotateX(Math.PI / 2);
  const railBar = new THREE.Mesh(railBarGeo, railMat);
  railBar.position.set(
    -1.04,
    topStairH * 0.5 + 0.92,
    (STAIR_START_Z + stairEndZ) * 0.5 + 0.12
  );
  railBar.rotation.x = -Math.atan2(topStairH, stairEndZ - STAIR_START_Z);
  courseGroups.escaleras.add(postA, postB, railBar);

  // ── 5. Plataforma elevada (0.62 m drop platform + landing target zone) ────
  const { PLATFORM_EDGE_Z, PLATFORM_HEIGHT } = COURSE_CONSTANTS;
  const deckGeo = trackGeo(new THREE.BoxGeometry(2.5, PLATFORM_HEIGHT, 2.5));
  const deck = new THREE.Mesh(deckGeo, concreteMat);
  deck.position.set(0, PLATFORM_HEIGHT * 0.5, PLATFORM_EDGE_Z - 1.25);
  deck.castShadow = true;
  deck.receiveShadow = true;
  courseGroups.plataforma.add(deck);

  const edgeStripGeo = trackGeo(new THREE.BoxGeometry(2.51, 0.02, 0.06));
  const edgeStrip = new THREE.Mesh(edgeStripGeo, accentMat);
  edgeStrip.position.set(0, PLATFORM_HEIGHT - 0.005, PLATFORM_EDGE_Z - 0.03);
  courseGroups.plataforma.add(edgeStrip);

  const landingMatGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.008, 2.1));
  const landingMat = new THREE.Mesh(landingMatGeo, laneMat);
  landingMat.position.set(0, 0.004, PLATFORM_EDGE_Z + 1.25);
  landingMat.receiveShadow = true;
  courseGroups.plataforma.add(landingMat);

  // ── 6. Obstáculos pequeños (3 low stepping curbs along lane) ───────────────
  const obsLane = new THREE.Mesh(laneGeo, laneMat);
  obsLane.position.set(0, 0.002, 0.2);
  obsLane.receiveShadow = true;
  courseGroups.obstaculos.add(obsLane);

  for (const obs of COURSE_CONSTANTS.OBSTACLES) {
    const oGeo = trackGeo(
      new THREE.BoxGeometry(2.1, obs.height, obs.halfLen * 2)
    );
    const oMesh = new THREE.Mesh(oGeo, concreteMat);
    oMesh.position.set(0, obs.height * 0.5, obs.zCenter);
    oMesh.castShadow = true;
    oMesh.receiveShadow = true;
    courseGroups.obstaculos.add(oMesh);

    const topAccentGeo = trackGeo(
      new THREE.BoxGeometry(2.11, 0.012, obs.halfLen * 2 + 0.005)
    );
    const topAccent = new THREE.Mesh(topAccentGeo, accentMat);
    topAccent.position.set(0, obs.height - 0.004, obs.zCenter);
    courseGroups.obstaculos.add(topAccent);
  }

  // ── 7. Trayectoria circular (calibrated R = 2.15 m ring) ───────────────────
  const R = COURSE_CONSTANTS.CIRCULAR_RADIUS;
  const trackOuterGeo = trackGeo(new THREE.RingGeometry(R - 0.55, R + 0.55, 64));
  trackOuterGeo.rotateX(-Math.PI / 2);
  const trackRing = new THREE.Mesh(trackOuterGeo, laneMat);
  trackRing.position.y = 0.002;
  trackRing.receiveShadow = true;
  courseGroups.circular.add(trackRing);

  const centerLineGeo = trackGeo(new THREE.RingGeometry(R - 0.025, R + 0.025, 64));
  centerLineGeo.rotateX(-Math.PI / 2);
  const centerLine = new THREE.Mesh(centerLineGeo, accentMat);
  centerLine.position.y = 0.004;
  courseGroups.circular.add(centerLine);

  const tickGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.005, 0.35));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const tick = new THREE.Mesh(tickGeo, i % 2 === 0 ? accentMat : stripeMat);
    tick.position.set(Math.sin(a) * R, 0.004, Math.cos(a) * R);
    tick.rotation.y = a;
    courseGroups.circular.add(tick);
  }

  const setCourse = (courseId: TestCourseId) => {
    for (const [id, g] of Object.entries(courseGroups) as [
      TestCourseId,
      THREE.Group,
    ][]) {
      g.visible = id === courseId;
    }
  };

  setCourse(initialCourse);

  return {
    group,
    setCourse,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
