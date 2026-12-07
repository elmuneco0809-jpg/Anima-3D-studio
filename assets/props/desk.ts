import * as THREE from 'three';
import { DESK_TOP_Y, type PropDimensions } from './propConfig';
import {
  createLightWoodBumpTexture,
  createLightWoodTexture,
  createRoundedRectShape,
} from './propMaterials';

export interface StandalonePropHandle {
  group: THREE.Group;
  dimensions: PropDimensions;
  dispose: () => void;
}

export interface DeskPropOptions {
  maxAnisotropy?: number;
}

/**
 * Builds Pedro's standalone light-wood desk (1.20 m wide × 0.60 m deep × 0.74 m tall).
 * Origin sits strictly at bottom-center (0, 0, 0); top writing surface sits at y = 0.740 m.
 */
export function createDeskProp(options: DeskPropOptions = {}): StandalonePropHandle {
  const maxAniso = options.maxAnisotropy ?? 4;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const woodColor = createLightWoodTexture(maxAniso);
  const woodBump = createLightWoodBumpTexture(maxAniso);
  textures.push(woodColor, woodBump);

  const woodTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodColor,
      bumpMap: woodBump,
      bumpScale: 0.0022,
      roughness: 0.68,
      metalness: 0.02,
    })
  );

  const woodLegMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdab88b,
      bumpMap: woodBump,
      bumpScale: 0.0018,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcaa373,
      roughness: 0.76,
      metalness: 0.02,
    })
  );

  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b313c,
      roughness: 0.62,
      metalness: 0.1,
    })
  );

  const group = new THREE.Group();
  group.name = 'prop_escritorio';

  const deskW = 1.20;
  const deskD = 0.60;
  const topThickness = 0.034;
  const bevel = 0.006;

  // 1. Rounded beveled light-wood tabletop (exact top surface at y = DESK_TOP_Y = 0.740 m)
  const topShape = createRoundedRectShape(deskW - bevel * 2, deskD - bevel * 2, 0.028);
  const topGeo = trackGeo(
    new THREE.ExtrudeGeometry(topShape, {
      depth: topThickness - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 14,
    })
  );
  topGeo.rotateX(-Math.PI / 2);
  topGeo.computeBoundingBox();
  if (topGeo.boundingBox) {
    // Align exact top surface to DESK_TOP_Y (0.740 m)
    topGeo.translate(0, DESK_TOP_Y - topGeo.boundingBox.max.y, 0);
  }
  const topMesh = new THREE.Mesh(topGeo, woodTopMat);
  topMesh.name = 'desk_tabletop';
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  group.add(topMesh);

  // 2. Subtle recessed matte cable grommet on rear-right tabletop (great studio detail for router/monitor)
  const grommetRingGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.004, 24));
  const grommetRing = new THREE.Mesh(grommetRingGeo, darkTrimMat);
  grommetRing.name = 'desk_cable_grommet';
  grommetRing.position.set(0.46, DESK_TOP_Y - 0.0008, -0.21);
  group.add(grommetRing);

  // 3. Recessed apron rails under tabletop (leaves 0.675 m clear knee height and > 1.02 m legroom width)
  const apronHeight = 0.032;
  const apronY = DESK_TOP_Y - topThickness - apronHeight / 2 + 0.002;
  const frontBackRailGeo = trackGeo(new THREE.BoxGeometry(deskW - 0.14, apronHeight, 0.022));
  for (const sz of [-1, 1]) {
    const rail = new THREE.Mesh(frontBackRailGeo, apronMat);
    rail.position.set(0, apronY, sz * (deskD / 2 - 0.075));
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);
  }
  const sideRailGeo = trackGeo(new THREE.BoxGeometry(0.022, apronHeight, deskD - 0.15));
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(sideRailGeo, apronMat);
    rail.position.set(sx * (deskW / 2 - 0.072), apronY, 0);
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);
  }

  // 4. Four tapered rounded solid-wood legs with matte rubber floor glides at y = 0.000
  const footHeight = 0.012;
  const legTopY = DESK_TOP_Y - topThickness + 0.004;
  const legLength = legTopY - footHeight;
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.0185, legLength, 18));
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.026, 0.024, 18));
  const footGeo = trackGeo(new THREE.CylinderGeometry(0.0195, 0.0195, footHeight, 16));

  const legX = deskW / 2 - 0.068;
  const legZ = deskD / 2 - 0.068;

  const legOffsets: Array<[number, number]> = [
    [-legX, -legZ],
    [legX, -legZ],
    [-legX, legZ],
    [legX, legZ],
  ];

  legOffsets.forEach(([lx, lz], idx) => {
    const legGroup = new THREE.Group();
    legGroup.name = `desk_leg_${idx + 1}`;

    // Subtle mid-century outward splay for charming 3D cartoon silhouette while keeping footprint inside 1.20 x 0.60 m
    const splayX = Math.sign(lx) * 0.014;
    const splayZ = Math.sign(lz) * 0.010;

    const legMesh = new THREE.Mesh(legGeo, woodLegMat);
    legMesh.position.set(lx + splayX * 0.5, footHeight + legLength / 2, lz + splayZ * 0.5);
    legMesh.rotation.z = -Math.sign(lx) * 0.02;
    legMesh.rotation.x = Math.sign(lz) * 0.014;
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    legGroup.add(legMesh);

    const collar = new THREE.Mesh(collarGeo, darkTrimMat);
    collar.position.set(lx, legTopY - 0.012, lz);
    legGroup.add(collar);

    const foot = new THREE.Mesh(footGeo, darkTrimMat);
    foot.position.set(lx + splayX, footHeight / 2, lz + splayZ);
    foot.castShadow = true;
    foot.receiveShadow = true;
    legGroup.add(foot);

    group.add(legGroup);
  });

  // 5. Rear stability stretcher bar placed high and back so knees & feet have total legroom
  const rearBarGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, deskW - 0.14, 12));
  rearBarGeo.rotateZ(Math.PI / 2);
  const rearBar = new THREE.Mesh(rearBarGeo, darkTrimMat);
  rearBar.name = 'desk_rear_stretcher';
  rearBar.position.set(0, 0.22, -legZ - 0.004);
  rearBar.castShadow = true;
  group.add(rearBar);

  return {
    group,
    dimensions: { width: deskW, depth: deskD, height: DESK_TOP_Y },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
