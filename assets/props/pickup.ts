import * as THREE from 'three';
import type { VehiclePropHandle, VehiclePropOptions } from './car';
import { createRoundedRectShape } from './propMaterials';
import { getSharedVehicleResources } from './roadMaterials';

interface SharedPickupGeometries {
  frontBody: THREE.ExtrudeGeometry;
  cab: THREE.ExtrudeGeometry;
  bedFloor: THREE.BoxGeometry;
  bedSideWall: THREE.BoxGeometry;
  bedTailgate: THREE.BoxGeometry;
  bedLiner: THREE.BoxGeometry;
  frontBackGlass: THREE.BoxGeometry;
  sideGlass: THREE.BoxGeometry;
  bumper: THREE.BoxGeometry;
  grille: THREE.BoxGeometry;
  headlight: THREE.BoxGeometry;
  taillight: THREE.BoxGeometry;
  mirror: THREE.BoxGeometry;
  rollBar: THREE.TubeGeometry;
}

let cachedPickupGeos: SharedPickupGeometries | null = null;

function getSharedPickupGeometries(): SharedPickupGeometries {
  if (cachedPickupGeos) return cachedPickupGeos;

  // Front hood & cab base (forward +Z section)
  const frontShape = createRoundedRectShape(0.118, 0.142, 0.018);
  const frontBody = new THREE.ExtrudeGeometry(frontShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 8,
  });
  frontBody.rotateX(-Math.PI / 2);

  // Upright boxy-rounded pickup cab
  const cabShape = createRoundedRectShape(0.108, 0.076, 0.015);
  const cab = new THREE.ExtrudeGeometry(cabShape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 8,
  });
  cab.rotateX(-Math.PI / 2);

  // Open rear cargo bed (caja trasera) — unmistakable pickup silhouette
  const bedFloor = new THREE.BoxGeometry(0.128, 0.022, 0.112);
  const bedSideWall = new THREE.BoxGeometry(0.016, 0.038, 0.114);
  const bedTailgate = new THREE.BoxGeometry(0.128, 0.038, 0.015);
  const bedLiner = new THREE.BoxGeometry(0.098, 0.008, 0.096);

  const frontBackGlass = new THREE.BoxGeometry(0.086, 0.027, 0.093);
  const sideGlass = new THREE.BoxGeometry(0.125, 0.026, 0.052);
  const bumper = new THREE.BoxGeometry(0.130, 0.017, 0.016);
  const grille = new THREE.BoxGeometry(0.068, 0.020, 0.007);
  const headlight = new THREE.BoxGeometry(0.022, 0.014, 0.007);
  const taillight = new THREE.BoxGeometry(0.014, 0.022, 0.007);
  const mirror = new THREE.BoxGeometry(0.012, 0.014, 0.010);

  // Subtle matte black sport bar behind cab for strong silhouette contrast in vertical video
  const rollCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.054, 0.072, -0.024),
    new THREE.Vector3(-0.050, 0.111, -0.024),
    new THREE.Vector3(0.050, 0.111, -0.024),
    new THREE.Vector3(0.054, 0.072, -0.024),
  ]);
  const rollBar = new THREE.TubeGeometry(rollCurve, 18, 0.0042, 8, false);

  cachedPickupGeos = {
    frontBody,
    cab,
    bedFloor,
    bedSideWall,
    bedTailgate,
    bedLiner,
    frontBackGlass,
    sideGlass,
    bumper,
    grille,
    headlight,
    taillight,
    mirror,
    rollBar,
  };
  return cachedPickupGeos;
}

/**
 * Builds a lightweight, reusable 3D cartoon pickup truck (camioneta con caja trasera).
 * - Dimensions: ~0.148 m wide (including side mirrors, <= 0.15 m) × 0.264 m long × 0.122 m tall
 * - Forward axis: +Z (matches createCarProp() identically)
 * - Origin: bottom-center (0, 0, 0) with all 4 larger wheels touching y = 0.000
 * - Per-instance editable body paint via setColor().
 */
export function createPickupProp(options: VehiclePropOptions = {}): VehiclePropHandle {
  const shared = getSharedVehicleResources();
  const geos = getSharedPickupGeometries();

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(options.color ?? '#0ea5e9'),
    roughness: 0.46,
    metalness: 0.08,
  });

  const group = new THREE.Group();
  group.name = 'prop_camioneta';

  // 1. Front hood + cab lower body (toward +Z)
  const frontMesh = new THREE.Mesh(geos.frontBody, bodyMaterial);
  frontMesh.name = 'pickup_front_body';
  frontMesh.position.set(0, 0.027, 0.052);
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;
  group.add(frontMesh);

  // 2. Upright cab + windows
  const cabMesh = new THREE.Mesh(geos.cab, bodyMaterial);
  cabMesh.name = 'pickup_cab';
  cabMesh.position.set(0, 0.068, 0.022);
  cabMesh.castShadow = true;
  cabMesh.receiveShadow = true;
  group.add(cabMesh);

  const fbGlass = new THREE.Mesh(geos.frontBackGlass, shared.windowMat);
  fbGlass.position.set(0, 0.087, 0.022);
  group.add(fbGlass);

  const sGlass = new THREE.Mesh(geos.sideGlass, shared.windowMat);
  sGlass.position.set(0, 0.087, 0.022);
  group.add(sGlass);

  // 3. Open Rear Cargo Bed (caja trasera) clearly distinct from the compact car
  const bedFloor = new THREE.Mesh(geos.bedFloor, bodyMaterial);
  bedFloor.position.set(0, 0.036, -0.070);
  bedFloor.castShadow = true;
  bedFloor.receiveShadow = true;
  group.add(bedFloor);

  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(geos.bedSideWall, bodyMaterial);
    wall.position.set(s * 0.056, 0.056, -0.070);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
  }

  const tailgate = new THREE.Mesh(geos.bedTailgate, bodyMaterial);
  tailgate.position.set(0, 0.056, -0.120);
  tailgate.castShadow = true;
  tailgate.receiveShadow = true;
  group.add(tailgate);

  const bedLiner = new THREE.Mesh(geos.bedLiner, shared.bedlinerMat);
  bedLiner.position.set(0, 0.049, -0.068);
  bedLiner.receiveShadow = true;
  group.add(bedLiner);

  const rollBar = new THREE.Mesh(geos.rollBar, shared.bumperMat);
  rollBar.castShadow = true;
  group.add(rollBar);

  // 4. Rugged bumpers, front grille, headlights (+Z), vertical taillights (-Z), side mirrors
  const frontBumper = new THREE.Mesh(geos.bumper, shared.bumperMat);
  frontBumper.position.set(0, 0.030, 0.125);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(geos.bumper, shared.bumperMat);
  rearBumper.position.set(0, 0.030, -0.126);
  group.add(rearBumper);

  const grille = new THREE.Mesh(geos.grille, shared.bumperMat);
  grille.position.set(0, 0.050, 0.128);
  group.add(grille);

  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(geos.headlight, shared.headlightMat);
    hl.position.set(s * 0.045, 0.053, 0.127);
    group.add(hl);

    const tl = new THREE.Mesh(geos.taillight, shared.taillightMat);
    tl.position.set(s * 0.051, 0.055, -0.128);
    group.add(tl);

    // Side mirrors keeping total width <= 0.148 m (<= 0.15 m specification)
    const mir = new THREE.Mesh(geos.mirror, shared.bumperMat);
    mir.position.set(s * 0.067, 0.079, 0.052);
    mir.castShadow = true;
    group.add(mir);
  }

  // 5. Four chunky wheels resting strictly at y = 0.000 (radius = 0.028 m)
  const wheelGroups: THREE.Group[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-0.058, 0.080],
    [0.058, 0.080],
    [-0.058, -0.078],
    [0.058, -0.078],
  ];

  wheelCoords.forEach(([wx, wz], idx) => {
    const wg = new THREE.Group();
    wg.name = `pickup_wheel_${idx + 1}`;
    wg.position.set(wx, 0.028, wz);

    const tire = new THREE.Mesh(shared.pickupWheelGeo, shared.tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(shared.pickupRimGeo, shared.rimMat);
    wg.add(tire, rim);
    group.add(wg);
    wheelGroups.push(wg);
  });

  group.userData = {
    forwardAxis: '+Z',
    origin: 'bottom-center',
  };

  return {
    group,
    bodyMaterial,
    dimensions: { width: 0.148, depth: 0.264, height: 0.122 },
    setColor: (color: string) => {
      bodyMaterial.color.set(color);
    },
    spinWheels: (deltaRad: number) => {
      for (const w of wheelGroups) {
        w.rotation.x += deltaRad;
      }
    },
    dispose: () => {
      bodyMaterial.dispose();
    },
  };
}
