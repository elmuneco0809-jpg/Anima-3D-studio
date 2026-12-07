import * as THREE from 'three';
import { CHAIR_SEAT_Y, type PropDimensions } from './propConfig';
import {
  createCushionFabricTexture,
  createLightWoodBumpTexture,
  createRoundedRectShape,
} from './propMaterials';
import type { StandalonePropHandle } from './desk';

export interface ChairPropOptions {
  maxAnisotropy?: number;
}

/**
 * Builds Pedro's standalone cartoon 3D desk chair.
 * Seat cushion top surface sits at y = 0.450 m; compact width (0.48 m) fits cleanly under the 1.20 m desk.
 * Origin sits strictly at bottom-center (0, 0, 0).
 */
export function createChairProp(options: ChairPropOptions = {}): StandalonePropHandle {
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

  const fabricMap = createCushionFabricTexture(maxAniso);
  const woodBump = createLightWoodBumpTexture(maxAniso);
  textures.push(fabricMap, woodBump);

  const shellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6e9ef,
      roughness: 0.58,
      metalness: 0.04,
    })
  );

  const cushionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: fabricMap,
      roughness: 0.86,
      metalness: 0.0,
    })
  );

  const woodLegMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9b688,
      bumpMap: woodBump,
      bumpScale: 0.0018,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const frameMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a303c,
      roughness: 0.55,
      metalness: 0.25,
    })
  );

  const group = new THREE.Group();
  group.name = 'prop_silla';

  // 1. Rounded molded seat shell + soft upholstered top cushion (top surface strictly at CHAIR_SEAT_Y = 0.450 m)
  const seatW = 0.44;
  const seatD = 0.42;
  const cushionThick = 0.046;
  const shellThick = 0.024;

  const seatBaseShape = createRoundedRectShape(seatW - 0.02, seatD - 0.02, 0.075);
  const seatShellGeo = trackGeo(
    new THREE.ExtrudeGeometry(seatBaseShape, {
      depth: shellThick,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
      curveSegments: 16,
    })
  );
  seatShellGeo.rotateX(-Math.PI / 2);
  seatShellGeo.computeBoundingBox();
  if (seatShellGeo.boundingBox) {
    seatShellGeo.translate(0, CHAIR_SEAT_Y - cushionThick + 0.014 - seatShellGeo.boundingBox.max.y, 0);
  }
  const seatShell = new THREE.Mesh(seatShellGeo, shellMat);
  seatShell.name = 'chair_seat_shell';
  seatShell.castShadow = true;
  seatShell.receiveShadow = true;
  group.add(seatShell);

  const cushionShape = createRoundedRectShape(seatW - 0.046, seatD - 0.044, 0.068);
  const cushionGeo = trackGeo(
    new THREE.ExtrudeGeometry(cushionShape, {
      depth: cushionThick - 0.026,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 4,
      curveSegments: 16,
    })
  );
  cushionGeo.rotateX(-Math.PI / 2);
  cushionGeo.computeBoundingBox();
  if (cushionGeo.boundingBox) {
    // Exact seat height at CHAIR_SEAT_Y (0.450 m)
    cushionGeo.translate(0, CHAIR_SEAT_Y - cushionGeo.boundingBox.max.y, 0.004);
  }
  const cushionMesh = new THREE.Mesh(cushionGeo, cushionMat);
  cushionMesh.name = 'chair_seat_cushion';
  cushionMesh.castShadow = true;
  cushionMesh.receiveShadow = true;
  group.add(cushionMesh);

  // 2. Curved backrest supports (twin arched matte metal uprights rising cleanly behind seat)
  for (const s of [-1, 1]) {
    const postCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.125, CHAIR_SEAT_Y - 0.048, -0.145),
      new THREE.Vector3(s * 0.135, CHAIR_SEAT_Y - 0.018, -0.205),
      new THREE.Vector3(s * 0.132, CHAIR_SEAT_Y + 0.115, -0.222),
      new THREE.Vector3(s * 0.128, CHAIR_SEAT_Y + 0.255, -0.236),
    ]);
    const postGeo = trackGeo(new THREE.TubeGeometry(postCurve, 18, 0.0125, 10, false));
    const postMesh = new THREE.Mesh(postGeo, frameMetalMat);
    postMesh.castShadow = true;
    group.add(postMesh);
  }

  // 3. Soft curved ergonomic backrest (rounded outer shell + padded front cushion facing +Z)
  const backrestGroup = new THREE.Group();
  backrestGroup.name = 'chair_backrest';
  backrestGroup.position.set(0, CHAIR_SEAT_Y + 0.25, -0.214);
  backrestGroup.rotation.x = -0.10;

  const backW = 0.41;
  const backH = 0.265;
  const backShape = createRoundedRectShape(backW - 0.024, backH - 0.024, 0.072);
  const backShellGeo = trackGeo(
    new THREE.ExtrudeGeometry(backShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.010,
      bevelSize: 0.010,
      bevelSegments: 3,
      curveSegments: 16,
    })
  );
  // Subtle ergonomic horizontal wrap curvature so backrest cradles a cartoon character naturally
  const bendBackGeometry = (geo: THREE.BufferGeometry, curveDepth: number) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      const normX = px / (backW * 0.5);
      pos.setZ(i, pz + normX * normX * curveDepth);
    }
    geo.computeVertexNormals();
  };
  backShellGeo.translate(0, 0, -0.022);
  bendBackGeometry(backShellGeo, 0.028);

  const backShell = new THREE.Mesh(backShellGeo, shellMat);
  backShell.castShadow = true;
  backShell.receiveShadow = true;
  backrestGroup.add(backShell);

  const backPadShape = createRoundedRectShape(backW - 0.058, backH - 0.056, 0.062);
  const backPadGeo = trackGeo(
    new THREE.ExtrudeGeometry(backPadShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
      curveSegments: 16,
    })
  );
  backPadGeo.translate(0, 0, -0.003);
  bendBackGeometry(backPadGeo, 0.028);

  const backPad = new THREE.Mesh(backPadGeo, cushionMat);
  backPad.castShadow = true;
  backPad.receiveShadow = true;
  backrestGroup.add(backPad);
  group.add(backrestGroup);

  // 4. Under-seat metal spider hub & four angled tapered wood legs grounded strictly at y = 0.000
  const hubY = CHAIR_SEAT_Y - 0.058;
  const hubGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.022, 0.22));
  const hubMesh = new THREE.Mesh(hubGeo, frameMetalMat);
  hubMesh.position.set(0, hubY, -0.005);
  hubMesh.castShadow = true;
  group.add(hubMesh);

  const footH = 0.011;
  const footGeo = trackGeo(new THREE.CylinderGeometry(0.0155, 0.0165, footH, 14));

  const legDefs: Array<{ top: [number, number, number]; bot: [number, number, number] }> = [
    { top: [-0.14, hubY - 0.005, 0.125], bot: [-0.21, footH, 0.195] },
    { top: [0.14, hubY - 0.005, 0.125], bot: [0.21, footH, 0.195] },
    { top: [-0.14, hubY - 0.005, -0.135], bot: [-0.215, footH, -0.215] },
    { top: [0.14, hubY - 0.005, -0.135], bot: [0.215, footH, -0.215] },
  ];

  const upAxis = new THREE.Vector3(0, 1, 0);
  legDefs.forEach((def, idx) => {
    const pTop = new THREE.Vector3(...def.top);
    const pBot = new THREE.Vector3(...def.bot);
    const delta = new THREE.Vector3().subVectors(pTop, pBot);
    const len = delta.length();

    const legGeo = trackGeo(new THREE.CylinderGeometry(0.0175, 0.0135, len, 16));
    const legMesh = new THREE.Mesh(legGeo, woodLegMat);
    legMesh.name = `chair_leg_${idx + 1}`;
    legMesh.position.copy(pBot).addScaledVector(delta, 0.5);
    legMesh.quaternion.setFromUnitVectors(upAxis, delta.clone().normalize());
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    group.add(legMesh);

    const footMesh = new THREE.Mesh(footGeo, frameMetalMat);
    footMesh.position.set(pBot.x, footH / 2, pBot.z);
    footMesh.castShadow = true;
    group.add(footMesh);
  });

  // Subtle dark cross-wires connecting legs for extra structural silhouette polish
  const braceY = 0.18;
  const bracePairs: Array<[[number, number], [number, number]]> = [
    [[-0.18, 0.165], [0.18, -0.18]],
    [[0.18, 0.165], [-0.18, -0.18]],
  ];
  for (const [a, b] of bracePairs) {
    const va = new THREE.Vector3(a[0], braceY, a[1]);
    const vb = new THREE.Vector3(b[0], braceY, b[1]);
    const diff = new THREE.Vector3().subVectors(vb, va);
    const braceGeo = trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, diff.length(), 10));
    const brace = new THREE.Mesh(braceGeo, frameMetalMat);
    brace.position.copy(va).addScaledVector(diff, 0.5);
    brace.quaternion.setFromUnitVectors(upAxis, diff.clone().normalize());
    group.add(brace);
  }

  return {
    group,
    dimensions: { width: 0.48, depth: 0.48, height: 0.83 },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
