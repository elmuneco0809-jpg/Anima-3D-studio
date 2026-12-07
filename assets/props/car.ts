import * as THREE from 'three';
import type { PropDimensions } from './propConfig';
import { createRoundedRectShape } from './propMaterials';
import { getSharedVehicleResources } from './roadMaterials';

export interface VehiclePropOptions {
  color?: string;
}

export interface VehiclePropHandle {
  group: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  dimensions: PropDimensions;
  /** Updates ONLY this vehicle instance's body paint without affecting other copies */
  setColor: (color: string) => void;
  /** Rolls all four wheels smoothly around their axle (radians) */
  spinWheels: (deltaRad: number) => void;
  dispose: () => void;
}

interface SharedCarGeometries {
  lowerBody: THREE.ExtrudeGeometry;
  cabin: THREE.ExtrudeGeometry;
  frontBackGlass: THREE.BoxGeometry;
  sideGlass: THREE.BoxGeometry;
  bPillar: THREE.BoxGeometry;
  bumper: THREE.BoxGeometry;
  grille: THREE.BoxGeometry;
  headlight: THREE.SphereGeometry;
  taillight: THREE.BoxGeometry;
  mirror: THREE.SphereGeometry;
}

let cachedCarGeos: SharedCarGeometries | null = null;

function getSharedCarGeometries(): SharedCarGeometries {
  if (cachedCarGeos) return cachedCarGeos;

  // Lower sculpted body (width 0.126 m, length 0.224 m along Z)
  const lowerShape = createRoundedRectShape(0.114, 0.210, 0.024);
  const lowerBody = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 10,
  });
  lowerBody.rotateX(-Math.PI / 2);

  // Rounded hatchback cabin slightly set back toward -Z for lively compact silhouette
  const cabinShape = createRoundedRectShape(0.098, 0.112, 0.022);
  const cabin = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 10,
  });
  cabin.rotateX(-Math.PI / 2);

  const frontBackGlass = new THREE.BoxGeometry(0.074, 0.024, 0.130);
  const sideGlass = new THREE.BoxGeometry(0.116, 0.023, 0.080);
  const bPillar = new THREE.BoxGeometry(0.1175, 0.0245, 0.0085);
  const bumper = new THREE.BoxGeometry(0.122, 0.015, 0.014);
  const grille = new THREE.BoxGeometry(0.056, 0.014, 0.006);
  const headlight = new THREE.SphereGeometry(0.010, 12, 10);
  headlight.scale(1.15, 0.92, 0.55);
  const taillight = new THREE.BoxGeometry(0.024, 0.012, 0.006);
  const mirror = new THREE.SphereGeometry(0.0085, 10, 8);
  mirror.scale(1.1, 0.72, 0.85);

  cachedCarGeos = {
    lowerBody,
    cabin,
    frontBackGlass,
    sideGlass,
    bPillar,
    bumper,
    grille,
    headlight,
    taillight,
    mirror,
  };
  return cachedCarGeos;
}

/**
 * Builds a lightweight, reusable compact 3D cartoon car.
 * - Dimensions: ~0.144 m wide (including side mirrors, <= 0.15 m) × 0.228 m long × 0.108 m tall
 * - Forward axis: +Z (headlights face +Z, taillights face -Z)
 * - Origin: bottom-center (0, 0, 0) with all 4 wheels touching y = 0.000
 * - Shares geometries & non-body materials across instances; owns only its independent body paint material.
 */
export function createCarProp(options: VehiclePropOptions = {}): VehiclePropHandle {
  const shared = getSharedVehicleResources();
  const geos = getSharedCarGeometries();

  // Per-instance editable matte cartoon paint material
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(options.color ?? '#f97316'),
    roughness: 0.44,
    metalness: 0.08,
  });

  const group = new THREE.Group();
  group.name = 'prop_auto';

  // 1. Lower sculpted chassis (clearance 0.020 m above floor for crisp wheel read)
  const lowerMesh = new THREE.Mesh(geos.lowerBody, bodyMaterial);
  lowerMesh.name = 'car_lower_body';
  lowerMesh.position.set(0, 0.024, 0);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  group.add(lowerMesh);

  // 2. Rounded upper cabin
  const cabinMesh = new THREE.Mesh(geos.cabin, bodyMaterial);
  cabinMesh.name = 'car_cabin';
  cabinMesh.position.set(0, 0.062, -0.012);
  cabinMesh.castShadow = true;
  cabinMesh.receiveShadow = true;
  group.add(cabinMesh);

  // 3. Matte dark-slate windshields & side windows seated cleanly proud of the beveled cabin
  const fbGlass = new THREE.Mesh(geos.frontBackGlass, shared.windowMat);
  fbGlass.position.set(0, 0.0785, -0.012);
  group.add(fbGlass);

  const sGlass = new THREE.Mesh(geos.sideGlass, shared.windowMat);
  sGlass.position.set(0, 0.0785, -0.012);
  group.add(sGlass);

  const pillarMesh = new THREE.Mesh(geos.bPillar, bodyMaterial);
  pillarMesh.position.set(0, 0.0785, -0.012);
  group.add(pillarMesh);

  // 4. Front (+Z) & Rear (-Z) bumpers, grille, headlights & taillights
  const frontBumper = new THREE.Mesh(geos.bumper, shared.bumperMat);
  frontBumper.position.set(0, 0.026, 0.109);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(geos.bumper, shared.bumperMat);
  rearBumper.position.set(0, 0.026, -0.109);
  group.add(rearBumper);

  const grille = new THREE.Mesh(geos.grille, shared.bumperMat);
  grille.position.set(0, 0.040, 0.111);
  group.add(grille);

  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(geos.headlight, shared.headlightMat);
    hl.position.set(s * 0.043, 0.045, 0.109);
    group.add(hl);

    const tl = new THREE.Mesh(geos.taillight, shared.taillightMat);
    tl.position.set(s * 0.042, 0.046, -0.111);
    group.add(tl);

    // Side mirrors keeping total vehicle width strictly <= 0.144 m (<= 0.15 m limit)
    const mir = new THREE.Mesh(geos.mirror, bodyMaterial);
    mir.position.set(s * 0.063, 0.067, 0.032);
    mir.castShadow = true;
    group.add(mir);
  }

  // 5. Four clearly visible rounded wheels resting strictly at y = 0.000 (radius = 0.025 m)
  const wheelGroups: THREE.Group[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-0.056, 0.066],
    [0.056, 0.066],
    [-0.056, -0.066],
    [0.056, -0.066],
  ];

  wheelCoords.forEach(([wx, wz], idx) => {
    const wg = new THREE.Group();
    wg.name = `car_wheel_${idx + 1}`;
    wg.position.set(wx, 0.025, wz);

    const tire = new THREE.Mesh(shared.carWheelGeo, shared.tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(shared.carRimGeo, shared.rimMat);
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
    dimensions: { width: 0.144, depth: 0.228, height: 0.108 },
    setColor: (color: string) => {
      bodyMaterial.color.set(color);
    },
    spinWheels: (deltaRad: number) => {
      for (const w of wheelGroups) {
        w.rotation.x += deltaRad;
      }
    },
    dispose: () => {
      // Only dispose per-instance material; shared geometries & shared mats remain cached for reuse
      bodyMaterial.dispose();
    },
  };
}
