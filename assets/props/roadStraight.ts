import * as THREE from 'three';
import type { PropDimensions } from './propConfig';
import {
  ROAD_CURB_HEIGHT,
  ROAD_CURB_WIDTH,
  ROAD_LANE_WIDTH,
  ROAD_SURFACE_Y,
  STRAIGHT_ROAD_LENGTH,
  createForwardArrowGeometry,
  createRoadPaletteMaterials,
} from './roadMaterials';

export interface RoadConnectors {
  entryZ: number;
  exitZ: number;
  surfaceY: number;
  leftLaneX: number;
  rightLaneX: number;
  forwardAxis: '+Z';
}

export interface StraightRoadPropHandle {
  group: THREE.Group;
  dimensions: PropDimensions;
  connectors: RoadConnectors;
  dispose: () => void;
}

function createStraightCurbGeometry(width: number, height: number, length: number): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const chamfer = 0.005;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height - chamfer);
  shape.lineTo(hw - chamfer, height);
  shape.lineTo(-hw + chamfer, height);
  shape.lineTo(-hw, height - chamfer);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -length / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Standalone 2-lane same-direction straight miniature road ("Tramo recto").
 * - Length: 0.80 m (z in [-0.40, +0.40]), forward axis: +Z
 * - Two 0.20 m lanes (0.40 m asphalt + 2 × 0.036 m curbs = 0.472 m total width)
 * - Flush end profiles for zero-gap chaining with another Tramo recto or Estrechamiento
 * - Origin: bottom-center (0, 0, 0); road surface sits strictly at y = ROAD_SURFACE_Y (0.024 m)
 */
export function createStraightRoadProp(): StraightRoadPropHandle {
  const mats = createRoadPaletteMaterials();
  const group = new THREE.Group();
  group.name = 'prop_tramo_recto';

  const length = STRAIGHT_ROAD_LENGTH; // 0.80 m
  const asphaltW = ROAD_LANE_WIDTH * 2; // 0.40 m
  const curbW = ROAD_CURB_WIDTH; // 0.036 m
  const curbTopY = ROAD_SURFACE_Y + ROAD_CURB_HEIGHT; // 0.035 m
  const totalW = asphaltW + curbW * 2; // 0.472 m

  const geometries: THREE.BufferGeometry[] = [];

  // Underside structural plinth
  const baseH = 0.007;
  const baseGeo = new THREE.BoxGeometry(totalW - 0.006, baseH, length);
  geometries.push(baseGeo);
  const baseMesh = new THREE.Mesh(baseGeo, mats.baseSide);
  baseMesh.position.set(0, baseH / 2, 0);
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Main two-lane asphalt deck (top flush at y = ROAD_SURFACE_Y)
  const deckH = ROAD_SURFACE_Y - baseH;
  const deckGeo = new THREE.BoxGeometry(asphaltW, deckH, length);
  geometries.push(deckGeo);
  const deckMesh = new THREE.Mesh(deckGeo, mats.asphalt);
  deckMesh.name = 'road_straight_asphalt';
  deckMesh.position.set(0, baseH + deckH / 2, 0);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Flush chamfered curbs on left and right sides
  const curbGeo = createStraightCurbGeometry(curbW, curbTopY, length);
  geometries.push(curbGeo);

  for (const side of [-1, 1] as const) {
    const curbMesh = new THREE.Mesh(curbGeo, mats.curb);
    curbMesh.name = side < 0 ? 'road_curb_left' : 'road_curb_right';
    curbMesh.position.set(side * (asphaltW / 2 + curbW / 2), 0, 0);
    curbMesh.castShadow = true;
    curbMesh.receiveShadow = true;
    group.add(curbMesh);
  }

  // Painted markings (solid outer lines, dashed center divider, +Z directional arrows)
  const markY = ROAD_SURFACE_Y + 0.0007;
  const edgeGeo = new THREE.PlaneGeometry(0.011, length);
  edgeGeo.rotateX(-Math.PI / 2);
  geometries.push(edgeGeo);

  for (const side of [-1, 1] as const) {
    const line = new THREE.Mesh(edgeGeo, mats.stripeWhite);
    line.position.set(side * (asphaltW / 2 - 0.014), markY, 0);
    group.add(line);
  }

  const dashCount = 4;
  const dashPitch = length / dashCount;
  const dashGeo = new THREE.PlaneGeometry(0.012, 0.105);
  dashGeo.rotateX(-Math.PI / 2);
  geometries.push(dashGeo);

  for (let i = 0; i < dashCount; i++) {
    const dash = new THREE.Mesh(dashGeo, mats.stripeWhite);
    dash.position.set(0, markY, -length / 2 + dashPitch * (i + 0.5));
    group.add(dash);
  }

  const arrowGeo = createForwardArrowGeometry(0.115, 0.060);
  geometries.push(arrowGeo);

  for (const laneX of [-ROAD_LANE_WIDTH / 2, ROAD_LANE_WIDTH / 2]) {
    for (const zPos of [-0.20, 0.20]) {
      const arrow = new THREE.Mesh(arrowGeo, mats.stripeWhite);
      arrow.position.set(laneX, markY, zPos);
      group.add(arrow);
    }
  }

  // Named ANIMA connector anchor nodes
  const entryAnchor = new THREE.Object3D();
  entryAnchor.name = 'connector_entry';
  entryAnchor.position.set(0, ROAD_SURFACE_Y, -length / 2);
  const exitAnchor = new THREE.Object3D();
  exitAnchor.name = 'connector_exit';
  exitAnchor.position.set(0, ROAD_SURFACE_Y, length / 2);
  group.add(entryAnchor, exitAnchor);

  const connectors: RoadConnectors = {
    entryZ: -length / 2,
    exitZ: length / 2,
    surfaceY: ROAD_SURFACE_Y,
    leftLaneX: -ROAD_LANE_WIDTH / 2,
    rightLaneX: ROAD_LANE_WIDTH / 2,
    forwardAxis: '+Z',
  };

  group.userData = {
    forwardAxis: '+Z',
    origin: 'bottom-center',
    connectors,
  };

  return {
    group,
    dimensions: { width: totalW, depth: length, height: curbTopY },
    connectors,
    dispose: () => {
      for (const g of geometries) g.dispose();
      mats.dispose();
    },
  };
}
