import * as THREE from 'three';
import {
  ROUTER_LED_ORDER,
  createDefaultRouterLeds,
  type PropDimensions,
  type RouterLedId,
  type RouterLedMap,
  type RouterLedState,
} from './propConfig';
import { createRoundedRectShape, createRouterFrontLabelTexture } from './propMaterials';

export interface RouterPropHandle {
  group: THREE.Group;
  leds: Record<RouterLedId, THREE.Mesh>;
  dimensions: PropDimensions;
  setLedState: (ledId: RouterLedId, patch: Partial<RouterLedState>) => void;
  setAllLeds: (ledMap: RouterLedMap) => void;
  getLedStates: () => RouterLedMap;
  dispose: () => void;
}

export interface RouterPropOptions {
  maxAnisotropy?: number;
  initialLeds?: RouterLedMap;
}

/**
 * Builds Pedro's standalone 0.20 m cartoon 3D Wi-Fi router with twin rounded antennas,
 * matte black power cable resting flush on the desk surface, and THREE independently
 * controllable front status LEDs: power (Encendido), internet (Internet), and wifi (Wi-Fi).
 * Origin sits strictly at bottom-center (0, 0, 0).
 */
export function createRouterProp(options: RouterPropOptions = {}): RouterPropHandle {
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

  const frontLabelTex = createRouterFrontLabelTexture(maxAniso);
  textures.push(frontLabelTex);

  const topShellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x323a48,
      roughness: 0.54,
      metalness: 0.08,
    })
  );

  const trimBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9dee8,
      roughness: 0.56,
      metalness: 0.05,
    })
  );

  const darkMatteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d222b,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const portYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.58,
    })
  );

  const portBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.58,
    })
  );

  const frontFasciaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: frontLabelTex,
      roughness: 0.45,
      metalness: 0.06,
    })
  );

  const group = new THREE.Group();
  group.name = 'prop_router';

  const routerW = 0.20;
  const routerD = 0.125;
  const footH = 0.004;
  const bodyH = 0.034;

  // 1. Rounded matte router body (top dome + light-gray middle accent trim + dark rubber feet at y = 0.000)
  const lowerShape = createRoundedRectShape(routerW - 0.012, routerD - 0.012, 0.018);
  const lowerGeo = trackGeo(
    new THREE.ExtrudeGeometry(lowerShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 3,
      curveSegments: 14,
    })
  );
  lowerGeo.rotateX(-Math.PI / 2);
  lowerGeo.computeBoundingBox();
  if (lowerGeo.boundingBox) {
    lowerGeo.translate(0, footH - lowerGeo.boundingBox.min.y, 0);
  }
  const lowerMesh = new THREE.Mesh(lowerGeo, darkMatteMat);
  lowerMesh.name = 'router_base_chassis';
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  group.add(lowerMesh);

  // Subtle light accent belt
  const beltShape = createRoundedRectShape(routerW - 0.008, routerD - 0.008, 0.019);
  const beltGeo = trackGeo(
    new THREE.ExtrudeGeometry(beltShape, {
      depth: 0.004,
      bevelEnabled: true,
      bevelThickness: 0.0018,
      bevelSize: 0.0018,
      bevelSegments: 2,
      curveSegments: 14,
    })
  );
  beltGeo.rotateX(-Math.PI / 2);
  beltGeo.translate(0, footH + 0.017, 0);
  const beltMesh = new THREE.Mesh(beltGeo, trimBandMat);
  beltMesh.castShadow = true;
  group.add(beltMesh);

  // Sculpted upper shell with soft crown bevel
  const upperShape = createRoundedRectShape(routerW - 0.014, routerD - 0.014, 0.018);
  const upperGeo = trackGeo(
    new THREE.ExtrudeGeometry(upperShape, {
      depth: 0.011,
      bevelEnabled: true,
      bevelThickness: 0.0055,
      bevelSize: 0.0055,
      bevelSegments: 4,
      curveSegments: 14,
    })
  );
  upperGeo.rotateX(-Math.PI / 2);
  upperGeo.translate(0, footH + 0.022, 0);
  const upperMesh = new THREE.Mesh(upperGeo, topShellMat);
  upperMesh.name = 'router_top_shell';
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  group.add(upperMesh);

  // Top subtle vent stripes
  const ventGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.0015, 0.0032));
  for (let i = 0; i < 4; i++) {
    const vent = new THREE.Mesh(ventGeo, darkMatteMat);
    vent.position.set(0, footH + bodyH + 0.0035, -0.024 + i * 0.011);
    group.add(vent);
  }

  // Four rubber feet resting strictly at y = 0.000
  const footGeo = trackGeo(new THREE.CylinderGeometry(0.009, 0.010, footH, 12));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new THREE.Mesh(footGeo, darkMatteMat);
      foot.position.set(sx * 0.072, footH / 2, sz * 0.042);
      group.add(foot);
    }
  }

  // 2. Twin rounded articulated Wi-Fi antennas at rear corners
  for (const s of [-1, 1]) {
    const antGroup = new THREE.Group();
    antGroup.name = s < 0 ? 'router_antenna_left' : 'router_antenna_right';
    antGroup.position.set(s * 0.076, footH + 0.022, -routerD / 2 + 0.004);
    antGroup.rotation.z = s * -0.09;
    antGroup.rotation.x = -0.06;

    const hingeGeo = trackGeo(new THREE.CylinderGeometry(0.0075, 0.0075, 0.016, 12));
    hingeGeo.rotateZ(Math.PI / 2);
    const hinge = new THREE.Mesh(hingeGeo, darkMatteMat);
    antGroup.add(hinge);

    const bladeGeo = trackGeo(new THREE.CapsuleGeometry(0.0068, 0.125, 6, 12));
    bladeGeo.scale(1.25, 1.0, 0.62);
    const blade = new THREE.Mesh(bladeGeo, topShellMat);
    blade.position.set(0, 0.072, 0);
    blade.castShadow = true;
    blade.receiveShadow = true;
    antGroup.add(blade);

    const tipRingGeo = trackGeo(new THREE.TorusGeometry(0.0056, 0.0012, 6, 14));
    tipRingGeo.rotateX(Math.PI / 2);
    const tipRing = new THREE.Mesh(tipRingGeo, trimBandMat);
    tipRing.position.set(0, 0.126, 0);
    antGroup.add(tipRing);

    group.add(antGroup);
  }

  // 3. Front Silkscreen Fascia + 3 Independently Controllable Status LEDs (Encendido, Internet, Wi-Fi)
  const fasciaW = 0.168;
  const fasciaH = 0.024;
  const fasciaZ = routerD / 2 + 0.0008;
  const fasciaY = footH + 0.017;

  const fasciaGeo = trackGeo(new THREE.PlaneGeometry(fasciaW, fasciaH));
  const fasciaMesh = new THREE.Mesh(fasciaGeo, frontFasciaMat);
  fasciaMesh.name = 'router_front_fascia';
  fasciaMesh.position.set(0, fasciaY, fasciaZ);
  group.add(fasciaMesh);

  // Align LED X coordinates directly above PWR (u=0.50), NET (u=0.68), WIFI (u=0.86) on fascia
  const ledUVPositions: Record<RouterLedId, number> = {
    power: 0.50,
    internet: 0.68,
    wifi: 0.86,
  };

  const ledMaterials: Record<RouterLedId, THREE.MeshStandardMaterial> = {} as Record<
    RouterLedId,
    THREE.MeshStandardMaterial
  >;
  const ledMeshes: Record<RouterLedId, THREE.Mesh> = {} as Record<RouterLedId, THREE.Mesh>;

  const ledCollarGeo = trackGeo(new THREE.TorusGeometry(0.0062, 0.0015, 8, 18));
  const ledDomeGeo = trackGeo(new THREE.SphereGeometry(0.0056, 16, 12));
  ledDomeGeo.scale(1.0, 1.0, 0.68);

  for (const ledId of ROUTER_LED_ORDER) {
    const u = ledUVPositions[ledId];
    const lx = (u - 0.5) * fasciaW;
    const ly = fasciaY + 0.0034;

    const collar = new THREE.Mesh(ledCollarGeo, darkMatteMat);
    collar.position.set(lx, ly, fasciaZ + 0.0005);
    group.add(collar);

    const ledMat = trackMat(
      new THREE.MeshStandardMaterial({
        name: `router_led_${ledId}_material`,
        color: 0x22c55e,
        emissive: new THREE.Color(0x22c55e),
        emissiveIntensity: 1.85,
        roughness: 0.22,
        metalness: 0.05,
      })
    );
    ledMaterials[ledId] = ledMat;

    const ledMesh = new THREE.Mesh(ledDomeGeo, ledMat);
    ledMesh.name = `router_led_${ledId}`;
    ledMesh.position.set(lx, ly, fasciaZ + 0.0014);
    group.add(ledMesh);
    ledMeshes[ledId] = ledMesh;
  }

  // 4. Rear Ethernet/WAN ports + Power Jack + Draped Power Cable resting cleanly on y = 0.000
  const rearZ = -routerD / 2 - 0.0006;
  const portGeo = trackGeo(new THREE.BoxGeometry(0.013, 0.010, 0.003));
  // Blue WAN port + 3 Yellow LAN ports
  const wanPort = new THREE.Mesh(portGeo, portBlueMat);
  wanPort.position.set(-0.044, footH + 0.014, rearZ);
  group.add(wanPort);
  for (let i = 0; i < 3; i++) {
    const lanPort = new THREE.Mesh(portGeo, portYellowMat);
    lanPort.position.set(-0.022 + i * 0.018, footH + 0.014, rearZ);
    group.add(lanPort);
  }

  // DC power plug + strain relief boot plugged into rear-right power jack
  const plugX = 0.046;
  const plugY = footH + 0.014;
  const plugGeo = trackGeo(new THREE.CylinderGeometry(0.0052, 0.0046, 0.018, 12));
  plugGeo.rotateX(Math.PI / 2);
  const plugMesh = new THREE.Mesh(plugGeo, darkMatteMat);
  plugMesh.name = 'router_power_plug';
  plugMesh.position.set(plugX, plugY, rearZ - 0.008);
  plugMesh.castShadow = true;
  group.add(plugMesh);

  // Coiled matte black power cable dropping softly onto support surface (min y = 0.0032 -> sits on desk!)
  const cableRadius = 0.0032;
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(plugX, plugY, rearZ - 0.015),
    new THREE.Vector3(plugX + 0.012, plugY - 0.004, rearZ - 0.036),
    new THREE.Vector3(plugX + 0.036, cableRadius + 0.001, rearZ - 0.048),
    new THREE.Vector3(plugX + 0.068, cableRadius, rearZ - 0.022),
    new THREE.Vector3(plugX + 0.072, cableRadius, 0.018),
    new THREE.Vector3(plugX + 0.056, cableRadius, 0.052),
  ]);
  const cableGeo = trackGeo(new THREE.TubeGeometry(cableCurve, 32, cableRadius, 10, false));
  const cableMesh = new THREE.Mesh(cableGeo, darkMatteMat);
  cableMesh.name = 'router_power_cable';
  cableMesh.castShadow = true;
  cableMesh.receiveShadow = true;
  group.add(cableMesh);

  // LED state management
  const ledState: RouterLedMap = options.initialLeds
    ? {
        power: { ...options.initialLeds.power },
        internet: { ...options.initialLeds.internet },
        wifi: { ...options.initialLeds.wifi },
      }
    : createDefaultRouterLeds();

  const applyLedVisual = (ledId: RouterLedId) => {
    const state = ledState[ledId];
    const mat = ledMaterials[ledId];
    if (state.on) {
      mat.color.set(state.color);
      mat.emissive.set(state.color);
      mat.emissiveIntensity = 1.85;
      mat.roughness = 0.2;
    } else {
      mat.color.setHex(0x3a424f);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0.0;
      mat.roughness = 0.55;
    }
    mat.needsUpdate = true;
  };

  const setLedState = (ledId: RouterLedId, patch: Partial<RouterLedState>) => {
    ledState[ledId] = { ...ledState[ledId], ...patch };
    applyLedVisual(ledId);
  };

  const setAllLeds = (ledMap: RouterLedMap) => {
    for (const id of ROUTER_LED_ORDER) {
      ledState[id] = { ...ledMap[id] };
      applyLedVisual(id);
    }
  };

  const getLedStates = (): RouterLedMap => ({
    power: { ...ledState.power },
    internet: { ...ledState.internet },
    wifi: { ...ledState.wifi },
  });

  // Apply initial LED states immediately
  for (const id of ROUTER_LED_ORDER) {
    applyLedVisual(id);
  }

  return {
    group,
    leds: ledMeshes,
    dimensions: { width: routerW, depth: routerD, height: 0.165 },
    setLedState,
    setAllLeds,
    getLedStates,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
