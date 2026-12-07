import * as THREE from 'three';
import type { PropDimensions } from './propConfig';
import {
  BOTTLENECK_ROAD_LENGTH,
  ROAD_CURB_HEIGHT,
  ROAD_CURB_WIDTH,
  ROAD_LANE_WIDTH,
  ROAD_SURFACE_Y,
  createForwardArrowGeometry,
  createRoadPaletteMaterials,
} from './roadMaterials';

export type TrafficLaneId = 'left' | 'right';
export type WaypointCoord = readonly [number, number, number];

export interface BottleneckWaypoints {
  leftLaneEntry: WaypointCoord;
  rightLaneEntry: WaypointCoord;
  leftLaneMid: WaypointCoord;
  rightLaneMid: WaypointCoord;
  mergePoint: WaypointCoord;
  exitPoint: WaypointCoord;
}

export interface BottleneckRoadPropHandle {
  group: THREE.Group;
  dimensions: PropDimensions;
  waypoints: BottleneckWaypoints;
  /** Samples smooth local [x, y, z] position along left or right lane for t in [0..1] */
  sampleLanePosition: (lane: TrafficLaneId, t: number) => [number, number, number];
  dispose: () => void;
}

const TAPER_Z_START = -0.22;
const TAPER_Z_END = 0.22;

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Evaluates half asphalt width at local Z in [-0.50, +0.50]:
 * - At entry (z <= -0.22): 0.20 m (total 0.40 m, matching Tramo recto identically)
 * - At exit  (z >= +0.22): 0.11 m (total 0.22 m, crisp 1-lane throat)
 */
export function evaluateBottleneckHalfWidth(localZ: number): number {
  const u = smoothstep01((localZ - TAPER_Z_START) / (TAPER_Z_END - TAPER_Z_START));
  return ROAD_LANE_WIDTH * (1 - u) + 0.11 * u;
}

/**
 * Evaluates lateral center X for either lane along the bottleneck segment (local Z in [-0.50, +0.50]).
 * Left starts at -0.10 m, right starts at +0.10 m, both merge smoothly to x = 0.00 m by z = +0.22 m.
 */
export function evaluateBottleneckLaneCenterX(lane: TrafficLaneId, localZ: number): number {
  const u = smoothstep01((localZ - TAPER_Z_START) / (TAPER_Z_END - TAPER_Z_START));
  const startX = lane === 'left' ? -ROAD_LANE_WIDTH / 2 : ROAD_LANE_WIDTH / 2;
  return startX * (1 - u);
}

function buildLoftedStripGeometry(
  zStart: number,
  zEnd: number,
  steps: number,
  yBottom: number,
  yTop: number,
  getBoundsX: (z: number) => [number, number]
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number]
  ) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  for (let i = 0; i < steps; i++) {
    const z0 = zStart + ((zEnd - zStart) * i) / steps;
    const z1 = zStart + ((zEnd - zStart) * (i + 1)) / steps;
    const [l0, r0] = getBoundsX(z0);
    const [l1, r1] = getBoundsX(z1);

    // Top (+Y)
    pushQuad([l0, yTop, z0], [l1, yTop, z1], [r1, yTop, z1], [r0, yTop, z0]);
    // Bottom (-Y)
    pushQuad([l0, yBottom, z0], [r0, yBottom, z0], [r1, yBottom, z1], [l1, yBottom, z1]);
    // Left (-X)
    pushQuad([l0, yBottom, z0], [l1, yBottom, z1], [l1, yTop, z1], [l0, yTop, z0]);
    // Right (+X)
    pushQuad([r0, yBottom, z0], [r0, yTop, z0], [r1, yTop, z1], [r1, yBottom, z1]);
  }

  const [lS, rS] = getBoundsX(zStart);
  pushQuad([lS, yBottom, zStart], [lS, yTop, zStart], [rS, yTop, zStart], [rS, yBottom, zStart]);

  const [lE, rE] = getBoundsX(zEnd);
  pushQuad([lE, yBottom, zEnd], [rE, yBottom, zEnd], [rE, yTop, zEnd], [lE, yTop, zEnd]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSurfaceRibbonGeometry(
  zStart: number,
  zEnd: number,
  steps: number,
  y: number,
  halfWidth: number,
  getCenterX: (z: number) => number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const z = zStart + ((zEnd - zStart) * i) / steps;
    const cx = getCenterX(z);
    positions.push(cx - halfWidth, y, z);
    positions.push(cx + halfWidth, y, z);
  }
  for (let i = 0; i < steps; i++) {
    const r0 = i * 2;
    const r1 = (i + 1) * 2;
    indices.push(r0, r1, r1 + 1, r0, r1 + 1, r0 + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Standalone 2-to-1 lane gradual narrowing road ("Estrechamiento").
 * - Length: 1.00 m (z in [-0.50, +0.50]), forward axis: +Z
 * - Entry at z = -0.50 matches Tramo recto (0.40 m asphalt + 0.036 m curbs) flush with zero gap
 * - Exit at z = +0.50 tapers cleanly to 1 centered lane (0.22 m asphalt)
 * - Exposes explicit ANIMA waypoints (both data coordinates and named Object3D anchor nodes)
 */
export function createBottleneckRoadProp(): BottleneckRoadPropHandle {
  const mats = createRoadPaletteMaterials();
  const group = new THREE.Group();
  group.name = 'prop_estrechamiento';

  const length = BOTTLENECK_ROAD_LENGTH; // 1.00 m
  const zStart = -length / 2; // -0.50
  const zEnd = length / 2; // +0.50
  const curbW = ROAD_CURB_WIDTH; // 0.036 m
  const curbTopY = ROAD_SURFACE_Y + ROAD_CURB_HEIGHT; // 0.035 m
  const baseH = 0.007;
  const steps = 26;

  const geometries: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  // Underside plinth
  const plinthGeo = buildLoftedStripGeometry(zStart, zEnd, steps, 0, baseH, (z) => {
    const hw = evaluateBottleneckHalfWidth(z) + curbW - 0.003;
    return [-hw, hw];
  });
  geometries.push(plinthGeo);
  const plinthMesh = new THREE.Mesh(plinthGeo, mats.baseSide);
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // Main lofted asphalt deck (top flush at ROAD_SURFACE_Y)
  const deckGeo = buildLoftedStripGeometry(zStart, zEnd, steps, baseH, ROAD_SURFACE_Y, (z) => {
    const hw = evaluateBottleneckHalfWidth(z);
    return [-hw, hw];
  });
  geometries.push(deckGeo);
  const deckMesh = new THREE.Mesh(deckGeo, mats.asphalt);
  deckMesh.name = 'road_bottleneck_asphalt';
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Tapered left and right curbs
  const leftCurbGeo = buildLoftedStripGeometry(zStart, zEnd, steps, 0, curbTopY, (z) => {
    const hw = evaluateBottleneckHalfWidth(z);
    return [-(hw + curbW), -hw];
  });
  const rightCurbGeo = buildLoftedStripGeometry(zStart, zEnd, steps, 0, curbTopY, (z) => {
    const hw = evaluateBottleneckHalfWidth(z);
    return [hw, hw + curbW];
  });
  geometries.push(leftCurbGeo, rightCurbGeo);

  const leftCurb = new THREE.Mesh(leftCurbGeo, mats.curb);
  leftCurb.castShadow = true;
  leftCurb.receiveShadow = true;
  const rightCurb = new THREE.Mesh(rightCurbGeo, mats.curb);
  rightCurb.castShadow = true;
  rightCurb.receiveShadow = true;
  group.add(leftCurb, rightCurb);

  // Painted edge lines & merge markings
  const markY = ROAD_SURFACE_Y + 0.0007;
  const leftEdgeGeo = buildSurfaceRibbonGeometry(
    zStart,
    zEnd,
    steps,
    markY,
    0.0055,
    (z) => -(evaluateBottleneckHalfWidth(z) - 0.014)
  );
  const rightEdgeGeo = buildSurfaceRibbonGeometry(
    zStart,
    zEnd,
    steps,
    markY,
    0.0055,
    (z) => evaluateBottleneckHalfWidth(z) - 0.014
  );
  geometries.push(leftEdgeGeo, rightEdgeGeo);
  group.add(new THREE.Mesh(leftEdgeGeo, mats.stripeWhite));
  group.add(new THREE.Mesh(rightEdgeGeo, mats.stripeWhite));

  // Center lane dashes in entry section before merge
  const dashGeo = new THREE.PlaneGeometry(0.012, 0.095);
  dashGeo.rotateX(-Math.PI / 2);
  geometries.push(dashGeo);
  for (const zPos of [-0.40, -0.22]) {
    const dash = new THREE.Mesh(dashGeo, mats.stripeWhite);
    dash.position.set(0, markY, zPos);
    group.add(dash);
  }

  // Converging orange merge arrows + single-lane exit arrow (+Z)
  const arrowGeo = createForwardArrowGeometry(0.105, 0.056);
  geometries.push(arrowGeo);

  const leftMergeArrow = new THREE.Mesh(arrowGeo, mats.stripeAmber);
  leftMergeArrow.position.set(-0.085, markY, -0.04);
  leftMergeArrow.rotation.y = 0.24;
  group.add(leftMergeArrow);

  const rightMergeArrow = new THREE.Mesh(arrowGeo, mats.stripeAmber);
  rightMergeArrow.position.set(0.085, markY, -0.04);
  rightMergeArrow.rotation.y = -0.24;
  group.add(rightMergeArrow);

  const exitArrow = new THREE.Mesh(arrowGeo, mats.stripeWhite);
  exitArrow.position.set(0, markY, 0.36);
  group.add(exitArrow);

  // Stylized cartoon safety cones/bollards along the taper curbs for instant silhouette clarity
  const coneBaseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
  const coneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const coneBandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  localMats.push(coneBaseMat, coneOrangeMat, coneBandMat);

  const coneBaseGeo = new THREE.BoxGeometry(0.022, 0.005, 0.022);
  const coneBodyGeo = new THREE.ConeGeometry(0.0095, 0.032, 12);
  const coneBandGeo = new THREE.CylinderGeometry(0.0056, 0.0074, 0.009, 12);
  geometries.push(coneBaseGeo, coneBodyGeo, coneBandGeo);

  for (const bz of [-0.14, 0.02, 0.18]) {
    const hw = evaluateBottleneckHalfWidth(bz);
    for (const side of [-1, 1] as const) {
      const cone = new THREE.Group();
      cone.position.set(side * (hw + curbW * 0.5), curbTopY, bz);

      const base = new THREE.Mesh(coneBaseGeo, coneBaseMat);
      base.position.y = 0.0025;
      const body = new THREE.Mesh(coneBodyGeo, coneOrangeMat);
      body.position.y = 0.020;
      body.castShadow = true;
      const band = new THREE.Mesh(coneBandGeo, coneBandMat);
      band.position.y = 0.021;

      cone.add(base, body, band);
      group.add(cone);
    }
  }

  // Explicit ANIMA waypoints (both coordinates + Object3D anchors + crisp subtle surface rings)
  const waypoints: BottleneckWaypoints = {
    leftLaneEntry: [-ROAD_LANE_WIDTH / 2, ROAD_SURFACE_Y, zStart],
    rightLaneEntry: [ROAD_LANE_WIDTH / 2, ROAD_SURFACE_Y, zStart],
    leftLaneMid: [evaluateBottleneckLaneCenterX('left', -0.15), ROAD_SURFACE_Y, -0.15],
    rightLaneMid: [evaluateBottleneckLaneCenterX('right', -0.15), ROAD_SURFACE_Y, -0.15],
    mergePoint: [0, ROAD_SURFACE_Y, 0.18],
    exitPoint: [0, ROAD_SURFACE_Y, zEnd],
  };

  const wpGroup = new THREE.Group();
  wpGroup.name = 'anima_waypoints';

  const wpRingGeo = new THREE.RingGeometry(0.011, 0.016, 18);
  wpRingGeo.rotateX(-Math.PI / 2);
  const wpDotGeo = new THREE.CircleGeometry(0.006, 14);
  wpDotGeo.rotateX(-Math.PI / 2);
  geometries.push(wpRingGeo, wpDotGeo);

  const wpBlueMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const wpOrangeMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const wpGreenMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  localMats.push(wpBlueMat, wpOrangeMat, wpGreenMat);

  (Object.entries(waypoints) as Array<[keyof BottleneckWaypoints, WaypointCoord]>).forEach(
    ([key, coord]) => {
      const anchor = new THREE.Object3D();
      anchor.name = `wp_${key}`;
      anchor.position.set(coord[0], coord[1], coord[2]);
      wpGroup.add(anchor);

      const mat =
        key === 'mergePoint' ? wpOrangeMat : key === 'exitPoint' ? wpGreenMat : wpBlueMat;
      const marker = new THREE.Group();
      marker.position.set(coord[0], ROAD_SURFACE_Y + 0.0014, coord[2]);
      marker.add(new THREE.Mesh(wpRingGeo, mat), new THREE.Mesh(wpDotGeo, mat));
      wpGroup.add(marker);
    }
  );
  group.add(wpGroup);

  const sampleLanePosition = (lane: TrafficLaneId, t: number): [number, number, number] => {
    const clamped = Math.max(0, Math.min(1, t));
    const z = zStart + length * clamped;
    const x = evaluateBottleneckLaneCenterX(lane, z);
    return [x, ROAD_SURFACE_Y, z];
  };

  group.userData = {
    forwardAxis: '+Z',
    origin: 'bottom-center',
    waypoints,
  };

  return {
    group,
    dimensions: {
      width: ROAD_LANE_WIDTH * 2 + curbW * 2,
      depth: length,
      height: curbTopY + 0.036,
    },
    waypoints,
    sampleLanePosition,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of localMats) m.dispose();
      mats.dispose();
    },
  };
}
