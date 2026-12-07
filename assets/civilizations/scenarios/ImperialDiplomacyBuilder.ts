import * as THREE from 'three';
import { getCivilizationTextures } from '../civilizationTextures';
import { createAnimaCharacter, type AnimaCharacterHandle } from '../../characters';
import { createOutfitFromHistoricalPreset } from '../historicalWardrobeData';
import type { HistoricalAnimationId } from '../civilizationTypes';

export interface MediterraneanMapHandle {
  group: THREE.Group;
  update: (timeSec: number) => void;
  dispose: () => void;
}

export interface SoapTreasureHandle {
  group: THREE.Group;
  update: (timeSec: number, chestOpenProgress: number, spotlightMode: boolean) => void;
  dispose: () => void;
}

export interface ImperialCouncilHandle {
  group: THREE.Group;
  update: (timeSec: number, mode: 'estudio' | 'diplomacia') => void;
  dispose: () => void;
}

function createMaterialTracker() {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const dispose = () => {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  };
  return { tGeo, tMat, dispose };
}

/**
 * Permanent 3D Stylized Mediterranean Trade Map Stage (`mapa_mediterraneo`):
 * Monumental carved Roman marble war/commerce table displaying the Mediterranean Sea,
 * stylized relief landmasses (Italy/Rome, Greece/Athens, Anatolia/Constantinople, Egypt/Alexandria,
 * Levant/Antioch, Carthage), miniature civic landmarks, glowing golden maritime trade arcs,
 * and animated miniature merchant ships cruising between Rome and Constantinople.
 */
export function createMediterraneanMapScene(castShadow = true): MediterraneanMapHandle {
  const tex = getCivilizationTextures();
  const { tGeo, tMat, dispose } = createMaterialTracker();
  const group = new THREE.Group();
  group.name = 'MediterraneanMapStage';

  const marbleFloorMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#e4dac7', map: tex.travertineMarble, roughness: 0.58, metalness: 0.05 })
  );
  const darkMarbleMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#463e39', roughness: 0.48, metalness: 0.14 })
  );
  const goldTrimMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#d8ab43', roughness: 0.3, metalness: 0.82 })
  );
  const seaMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#1b6282',
      roughness: 0.24,
      metalness: 0.18,
      bumpMap: tex.waterRippleBump,
      bumpScale: 0.04,
    })
  );
  const landMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#c9b48a', roughness: 0.82, metalness: 0.03 })
  );
  const hillLandMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#9ca871', roughness: 0.86, metalness: 0.02 })
  );
  const desertLandMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#d6be8c', roughness: 0.88, metalness: 0.02 })
  );
  const routeGlowMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#ffd978',
      emissive: '#f5a623',
      emissiveIntensity: 1.15,
      roughness: 0.25,
      metalness: 0.4,
    })
  );
  const woodShipMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.72, metalness: 0.05 })
  );
  const sailMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#f7eed9', roughness: 0.82, metalness: 0.02 })
  );
  const crimsonMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#991e24', roughness: 0.74, metalness: 0.06 })
  );
  const ivoryMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#f4ecdc', roughness: 0.55, metalness: 0.05 })
  );

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rot?: [number, number, number]
  ) => {
    const m = new THREE.Mesh(tGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Grand Marble Chamber Floor + Colonnade backdrop
  const floor = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(14, 14, 0.2, 32)), marbleFloorMat);
  floor.position.set(0, -0.1, 0);
  floor.receiveShadow = true;
  group.add(floor);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.2;
    const cx = Math.cos(ang) * 7.8;
    const cz = Math.sin(ang) * 7.8;
    const col = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 12)), marbleFloorMat);
    col.position.set(cx, 2.6, cz);
    col.castShadow = castShadow;
    group.add(col);
    addBox(group, 0.9, 0.24, 0.9, cx, 0.12, cz, darkMarbleMat);
    addBox(group, 0.92, 0.28, 0.92, cx, 5.25, cz, goldTrimMat);
  }

  // Monumental Pedestal & Carved Map Basin (Table surface at y = 1.05)
  const table = new THREE.Group();
  group.add(table);
  addBox(table, 5.8, 0.28, 3.8, 0, 0.14, 0, darkMarbleMat);
  addBox(table, 4.9, 0.72, 2.9, 0, 0.62, 0, marbleFloorMat);
  // Frame rim around the sea basin
  addBox(table, 5.6, 0.22, 0.26, 0, 1.08, -1.78, darkMarbleMat);
  addBox(table, 5.6, 0.22, 0.26, 0, 1.08, 1.78, darkMarbleMat);
  addBox(table, 0.26, 0.22, 3.82, -2.68, 1.08, 0, darkMarbleMat);
  addBox(table, 0.26, 0.22, 3.82, 2.68, 1.08, 0, darkMarbleMat);
  addBox(table, 5.72, 0.05, 0.08, 0, 1.2, -1.78, goldTrimMat);
  addBox(table, 5.72, 0.05, 0.08, 0, 1.2, 1.78, goldTrimMat);

  // Mediterranean Sea Surface
  const seaMesh = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(5.15, 3.35)), seaMat);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(0, 1.02, 0);
  seaMesh.receiveShadow = true;
  table.add(seaMesh);

  // Stylized Relief Landmasses (West = -X, East = +X, North = -Z, South = +Z)
  // Iberia / Gaul (NW)
  addBox(table, 1.25, 0.14, 1.15, -2.02, 1.07, -1.06, hillLandMat, [0, 0.12, 0]);
  // Italian Peninsula (Rome at [-0.88, -0.58])
  addBox(table, 0.44, 0.16, 1.12, -0.82, 1.08, -0.62, hillLandMat, [0, -0.34, 0]);
  addBox(table, 0.92, 0.14, 0.56, -0.95, 1.07, -1.35, landMat);
  // Sicily
  addBox(table, 0.28, 0.12, 0.22, -0.56, 1.06, 0.06, landMat, [0, 0.2, 0]);
  // Balkans & Greece (Athens at [0.46, -0.26])
  addBox(table, 0.96, 0.16, 1.08, 0.32, 1.08, -0.96, hillLandMat, [0, 0.15, 0]);
  addBox(table, 0.42, 0.14, 0.52, 0.46, 1.07, -0.26, landMat, [0, -0.22, 0]);
  // Anatolia & Bosporus (Constantinople at [1.18, -0.78])
  addBox(table, 1.48, 0.18, 0.94, 1.72, 1.09, -0.56, landMat, [0, -0.05, 0]);
  addBox(table, 0.95, 0.16, 0.58, 1.88, 1.08, -1.24, hillLandMat);
  // Levant Coast (Antioch at [2.16, -0.05])
  addBox(table, 0.52, 0.15, 1.24, 2.28, 1.07, 0.34, desertLandMat);
  // North Africa & Egypt (Carthage at [-0.82, 0.84], Alexandria at [1.36, 0.94])
  addBox(table, 1.85, 0.14, 0.72, -1.48, 1.07, 1.18, desertLandMat);
  addBox(table, 1.42, 0.14, 0.64, -0.02, 1.07, 1.28, desertLandMat);
  addBox(table, 1.56, 0.15, 0.76, 1.48, 1.07, 1.22, desertLandMat);

  // Miniature City Landmarks & Glowing Beacons
  const beacons: THREE.Mesh[] = [];
  const cityCoords: { id: string; pos: [number, number, number]; major: boolean }[] = [
    { id: 'roma', pos: [-0.86, 1.16, -0.62], major: true },
    { id: 'cartago', pos: [-0.84, 1.14, 0.82], major: false },
    { id: 'atenas', pos: [0.46, 1.14, -0.24], major: false },
    { id: 'constantinopla', pos: [1.18, 1.18, -0.74], major: true },
    { id: 'alejandria', pos: [1.38, 1.15, 0.92], major: false },
    { id: 'antioquia', pos: [2.14, 1.15, -0.02], major: false },
  ];

  for (const city of cityCoords) {
    const [cx, cy, cz] = city.pos;
    if (city.id === 'roma') {
      // Mini Roman temple + crimson SPQR banner
      addBox(table, 0.24, 0.14, 0.2, cx, cy + 0.07, cz, ivoryMat);
      const roof = new THREE.Mesh(tGeo(new THREE.ConeGeometry(0.18, 0.12, 4)), crimsonMat);
      roof.position.set(cx, cy + 0.19, cz);
      roof.rotation.y = Math.PI / 4;
      table.add(roof);
    } else if (city.id === 'constantinopla') {
      // Mini Hagia Sophia golden dome + twin fortress walls
      addBox(table, 0.26, 0.14, 0.26, cx, cy + 0.07, cz, ivoryMat);
      const dome = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), goldTrimMat);
      dome.position.set(cx, cy + 0.14, cz);
      table.add(dome);
    } else {
      const tower = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.055, 0.07, 0.18, 8)), ivoryMat);
      tower.position.set(cx, cy + 0.09, cz);
      table.add(tower);
    }
    const beacon = new THREE.Mesh(tGeo(new THREE.SphereGeometry(city.major ? 0.075 : 0.05, 10, 8)), routeGlowMat);
    beacon.position.set(cx, cy + (city.major ? 0.34 : 0.24), cz);
    table.add(beacon);
    beacons.push(beacon);
  }

  // Elevated Glowing Maritime Trade Arcs + Animated Miniature Ships
  interface RouteShip {
    curve: THREE.QuadraticBezierCurve3;
    ship: THREE.Group;
    phase: number;
    speed: number;
  }
  const routeShips: RouteShip[] = [];

  const routeDefs: { from: [number, number, number]; ctrl: [number, number, number]; to: [number, number, number]; phase: number; speed: number }[] = [
    // Rome -> Constantinople primary arc
    { from: [-0.82, 1.15, -0.56], ctrl: [0.18, 1.48, -0.18], to: [1.14, 1.16, -0.70], phase: 0.05, speed: 0.24 },
    // Rome -> Athens -> Constantinople southern sea lane
    { from: [-0.74, 1.12, -0.44], ctrl: [-0.12, 1.24, 0.24], to: [0.46, 1.14, -0.22], phase: 0.35, speed: 0.28 },
    // Constantinople -> Alexandria grain & oil route
    { from: [1.18, 1.16, -0.64], ctrl: [1.26, 1.40, 0.16], to: [1.38, 1.15, 0.88], phase: 0.15, speed: 0.22 },
    // Rome -> Carthage -> Alexandria southern Mediterranean corridor
    { from: [-0.82, 1.14, 0.78], ctrl: [0.25, 1.32, 0.56], to: [1.34, 1.14, 0.88], phase: 0.62, speed: 0.2 },
    // Athens -> Antioch eastern Levant trade route
    { from: [0.50, 1.14, -0.22], ctrl: [1.34, 1.32, 0.16], to: [2.10, 1.14, -0.02], phase: 0.45, speed: 0.25 },
  ];

  const makeMiniShip = (): THREE.Group => {
    const s = new THREE.Group();
    const hull = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.08, 0.05, 0.20)), woodShipMat);
    hull.position.y = 0.025;
    s.add(hull);
    const mast = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6)), woodShipMat);
    mast.position.y = 0.11;
    s.add(mast);
    const sail = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.11, 0.09, 0.015)), sailMat);
    sail.position.set(0, 0.12, 0.012);
    s.add(sail);
    const stripe = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.112, 0.022, 0.018)), crimsonMat);
    stripe.position.set(0, 0.12, 0.014);
    s.add(stripe);
    return s;
  };

  for (const r of routeDefs) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(...r.from),
      new THREE.Vector3(...r.ctrl),
      new THREE.Vector3(...r.to)
    );
    const tube = new THREE.Mesh(tGeo(new THREE.TubeGeometry(curve, 28, 0.018, 6, false)), routeGlowMat);
    table.add(tube);

    const ship = makeMiniShip();
    table.add(ship);
    routeShips.push({ curve, ship, phase: r.phase, speed: r.speed });
  }

  // Compass rose brass medallion, rolled royal scroll & flickering corner oil lamps on table rim
  const compass = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 16)), goldTrimMat);
  compass.position.set(-2.15, 1.04, 0.56);
  table.add(compass);
  const rimScroll = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.72, 10)), ivoryMat);
  rimScroll.rotation.z = Math.PI / 2;
  rimScroll.rotation.y = 0.22;
  rimScroll.position.set(-1.6, 1.24, 1.72);
  table.add(rimScroll);
  const flameMat = tMat(new THREE.MeshStandardMaterial({ color: '#ffbe4d', emissive: '#ff7a00', emissiveIntensity: 1.5, roughness: 0.3 }));
  for (const [lx, lz] of [
    [-2.58, 1.68],
    [2.58, 1.68],
    [-2.58, -1.68],
    [2.58, -1.68],
  ]) {
    const lamp = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.07, 0.1, 0.14, 10)), goldTrimMat);
    lamp.position.set(lx, 1.26, lz);
    table.add(lamp);
    const fl = new THREE.Mesh(tGeo(new THREE.ConeGeometry(0.04, 0.12, 7)), flameMat);
    fl.position.set(lx, 1.38, lz);
    table.add(fl);
  }

  const warmKey = new THREE.PointLight('#ffe0a3', 1.85, 13, 1.4);
  warmKey.position.set(0.4, 3.6, 1.2);
  group.add(warmKey);

  const _pt = new THREE.Vector3();
  const _tan = new THREE.Vector3();

  return {
    group,
    update(timeSec: number) {
      for (let i = 0; i < beacons.length; i++) {
        const pulse = 1 + Math.sin(timeSec * 3.4 + i * 1.1) * 0.14;
        beacons[i].scale.setScalar(pulse);
      }
      for (const rs of routeShips) {
        const u = (rs.phase + timeSec * rs.speed) % 1;
        rs.curve.getPoint(u, _pt);
        rs.curve.getTangent(u, _tan);
        rs.ship.position.set(_pt.x, 1.03 + Math.sin(timeSec * 4 + rs.phase * 10) * 0.008, _pt.z);
        rs.ship.rotation.y = Math.atan2(_tan.x, _tan.z);
      }
      seaMat.bumpScale = 0.035 + Math.sin(timeSec * 2.1) * 0.01;
    },
    dispose,
  };
}

/**
 * Permanent 3D Treasure Chest & Hero Soap Bar Reveal Stage (`tesoro_jabon`):
 * Byzantine harbor merchant table with an ornate hinged wooden treasure chest lined in royal
 * crimson velvet containing a single glossy pink Soap Bar, flanked by a Merchant and an Imperial
 * Official exchanging it with utmost historical gravity. Supports `spotlightMode` for Plano 18
 * dramatic solo golden beam close-up on the soap bar!
 */
export function createSoapTreasureScene(castShadow = true): SoapTreasureHandle {
  const tex = getCivilizationTextures();
  const { tGeo, tMat, dispose } = createMaterialTracker();
  const group = new THREE.Group();
  group.name = 'SoapTreasureStage';

  const stoneFloorMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#9c9282', map: tex.cobblestone, roughness: 0.84, metalness: 0.04 })
  );
  const stoneWallMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#c8b498', map: tex.byzantineBrickBand, roughness: 0.82, metalness: 0.03 })
  );
  const darkWoodMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#5b3922', map: tex.woodPlank, roughness: 0.68, metalness: 0.06 })
  );
  const tableWoodMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#784e2e', map: tex.woodPlank, roughness: 0.65, metalness: 0.05 })
  );
  const brassMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#d8ab3e', roughness: 0.28, metalness: 0.84 })
  );
  const velvetMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#7a121d', roughness: 0.92, metalness: 0.03 })
  );
  const soapMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#f6bad4',
      map: tex.soapSheenMap,
      roughness: 0.22,
      metalness: 0.05,
      emissive: '#4d2034',
      emissiveIntensity: 0.14,
    })
  );
  const clothDrapeMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#6b1822', roughness: 0.88, metalness: 0.03 })
  );

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rot?: [number, number, number]
  ) => {
    const m = new THREE.Mesh(tGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Harbor stone quay floor & Byzantine vaulted backdrop
  const floor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(12, 0.2, 12)), stoneFloorMat);
  floor.position.set(0, -0.1, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const backdrop = new THREE.Group();
  group.add(backdrop);
  addBox(backdrop, 11.5, 4.8, 0.4, 0, 2.4, -3.2, stoneWallMat);
  // Decorative warehouse crates & amphorae behind table for rich Mediterranean depth
  addBox(backdrop, 0.85, 0.72, 0.85, -2.5, 0.36, -1.9, darkWoodMat, [0, 0.24, 0]);
  addBox(backdrop, 0.72, 0.64, 0.72, 2.45, 0.32, -1.8, darkWoodMat, [0, -0.18, 0]);
  const amphora = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.14, 0.24, 0.68, 12)), stoneWallMat);
  amphora.position.set(1.85, 0.34, -2.1);
  backdrop.add(amphora);

  // Solid Merchant Inspection Table (top surface at y = 0.90)
  const table = new THREE.Group();
  group.add(table);
  addBox(table, 1.72, 0.1, 0.96, 0, 0.85, 0, tableWoodMat);
  for (const lx of [-0.74, 0.74]) {
    for (const lz of [-0.38, 0.38]) {
      addBox(table, 0.1, 0.82, 0.1, lx, 0.41, lz, darkWoodMat);
    }
  }
  // Crimson merchant table runner drape + spilled gold aurei coins, spice goblet & brass candlestick
  addBox(table, 0.86, 0.02, 1.04, 0, 0.905, 0, clothDrapeMat);
  for (let ci = 0; ci < 7; ci++) {
    const coin = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 10)), brassMat);
    coin.position.set(-0.56 + (ci % 3) * 0.045, 0.908 + Math.floor(ci / 3) * 0.009, 0.22 + (ci % 2) * 0.05);
    table.add(coin);
  }
  const goblet = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.055, 0.036, 0.15, 12)), brassMat);
  goblet.position.set(0.58, 0.975, 0.24);
  goblet.castShadow = castShadow;
  table.add(goblet);
  const candleStick = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.022, 0.048, 0.22, 10)), brassMat);
  candleStick.position.set(-0.66, 1.01, -0.22);
  table.add(candleStick);
  const candleFlame = new THREE.Mesh(
    tGeo(new THREE.ConeGeometry(0.025, 0.075, 8)),
    tMat(new THREE.MeshStandardMaterial({ color: '#ffd066', emissive: '#ff8811', emissiveIntensity: 1.6, roughness: 0.25 }))
  );
  candleFlame.position.set(-0.66, 1.16, -0.22);
  table.add(candleFlame);

  // Ornate Wooden & Brass Treasure Chest centered at (0, 0.91, 0)
  const chest = new THREE.Group();
  chest.position.set(0, 0.91, 0);
  group.add(chest);

  // Chest lower box (hollow interior framed cleanly by 4 walls + floor)
  addBox(chest, 0.56, 0.04, 0.38, 0, 0.02, 0, darkWoodMat);
  addBox(chest, 0.56, 0.22, 0.04, 0, 0.11, 0.17, darkWoodMat); // front wall
  addBox(chest, 0.56, 0.22, 0.04, 0, 0.11, -0.17, darkWoodMat); // back wall
  addBox(chest, 0.04, 0.22, 0.30, -0.26, 0.11, 0, darkWoodMat); // left wall
  addBox(chest, 0.04, 0.22, 0.30, 0.26, 0.11, 0, darkWoodMat); // right wall

  // Brass iron-work straps & central lock plate
  for (const bx of [-0.22, 0.22]) {
    addBox(chest, 0.045, 0.23, 0.39, bx, 0.115, 0, brassMat);
  }
  addBox(chest, 0.09, 0.08, 0.025, 0, 0.16, 0.195, brassMat);

  // Plush Crimson Velvet Cushion inside chest
  const cushion = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.46, 0.09, 0.28)), velvetMat);
  cushion.position.set(0, 0.105, 0);
  cushion.receiveShadow = true;
  chest.add(cushion);

  // THE HERO PINK BARRA DE JABÓN sitting majestically on the velvet cushion!
  const soapGroup = new THREE.Group();
  soapGroup.name = 'TreasureSoapBar';
  soapGroup.position.set(0, 0.185, 0);
  chest.add(soapGroup);

  const soapCore = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.145, 0.056, 0.092)), soapMat);
  soapCore.rotation.y = 0.08;
  soapCore.castShadow = castShadow;
  soapCore.receiveShadow = true;
  soapGroup.add(soapCore);
  // Subtle chamfered top ridge emblem on the soap bar
  const soapBevel = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.125, 0.012, 0.072)), soapMat);
  soapBevel.position.y = 0.032;
  soapBevel.rotation.y = 0.08;
  soapGroup.add(soapBevel);

  // Hinged Chest Lid pivoting smoothly from rear edge (z = -0.19, y = 0.22)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.22, -0.185);
  chest.add(lidPivot);
  // Lid dome sits forward of pivot (+Z)
  addBox(lidPivot, 0.57, 0.07, 0.38, 0, 0.035, 0.185, darkWoodMat);
  const lidArch = new THREE.Mesh(
    tGeo(new THREE.CylinderGeometry(0.185, 0.185, 0.56, 12, 1, false, 0, Math.PI)),
    darkWoodMat
  );
  lidArch.rotation.z = Math.PI / 2;
  lidArch.rotation.x = -Math.PI / 2;
  lidArch.position.set(0, 0.068, 0.185);
  lidArch.scale.set(1, 1, 0.42);
  lidPivot.add(lidArch);
  for (const bx of [-0.22, 0.22]) {
    addBox(lidPivot, 0.048, 0.09, 0.39, bx, 0.05, 0.185, brassMat);
  }

  // Two Grave Historical Actors: Merchant (left) & Imperial Officer (right)
  const actorsGroup = new THREE.Group();
  group.add(actorsGroup);

  const merchant: AnimaCharacterHandle = createAnimaCharacter('daniel', {
    outline: false,
    action: 'idle',
    castShadow,
  });
  const merchantOutfit = createOutfitFromHistoricalPreset('comerciante_historico');
  delete merchantOutfit.slots.manos; // Hero soap bar sits inside the velvet chest
  merchant.setOutfit?.(merchantOutfit);
  merchant.group.position.set(-0.62, 0, -0.62);
  merchant.group.rotation.y = Math.PI * 0.18;
  actorsGroup.add(merchant.group);

  const envoy: AnimaCharacterHandle = createAnimaCharacter('elena-adult-f', {
    outline: false,
    action: 'idle',
    castShadow,
  });
  envoy.setOutfit?.(createOutfitFromHistoricalPreset('oficial_romano'));
  envoy.group.position.set(0.62, 0, -0.62);
  envoy.group.rotation.y = -Math.PI * 0.18;
  actorsGroup.add(envoy.group);

  // Dramatic Golden Spotlight illuminating the Soap Bar inside the chest
  const soapSpot = new THREE.PointLight('#ffe09e', 2.4, 5.5, 1.5);
  soapSpot.position.set(0, 2.05, 0.32);
  group.add(soapSpot);

  // Subtle volumetric light cone mesh (visible in spotlightMode for Plano 18!)
  const beamMat = tMat(
    new THREE.MeshBasicMaterial({
      color: '#ffdf9a',
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beamCone = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.18, 0.62, 1.85, 20, 1, true)), beamMat);
  beamCone.position.set(0, 1.98, 0);
  beamCone.visible = false;
  group.add(beamCone);

  return {
    group,
    update(timeSec: number, chestOpenProgress: number, spotlightMode: boolean) {
      const p = Math.max(0, Math.min(1, chestOpenProgress));
      // Smooth ease-out lid opening from 0 rad (closed) to -1.78 rad (wide open)
      const ease = 1 - Math.pow(1 - p, 3);
      lidPivot.rotation.x = -ease * 1.78;

      // Subtle majestic shimmer on the soap bar
      soapMat.emissiveIntensity = spotlightMode ? 0.24 + Math.sin(timeSec * 2.4) * 0.05 : 0.1;
      soapSpot.intensity = spotlightMode ? 3.2 : 1.7;
      beamCone.visible = spotlightMode;
      actorsGroup.visible = !spotlightMode;
      backdrop.visible = !spotlightMode;

      if (!spotlightMode) {
        merchant.setHistoricalAction?.('entregar_mercancia', timeSec);
        envoy.setHistoricalAction?.('observar_mercancia', timeSec + 0.4);
      }
    },
    dispose() {
      merchant.dispose();
      envoy.dispose();
      dispose();
    },
  };
}

/**
 * Permanent 3D Imperial Study & Diplomatic Conflict Hall (`consejo_imperial`):
 * Grand Roman/Byzantine colonnaded marble chamber with carved council table.
 * - Mode `'estudio'` (Plano 19): Roman Emperor studying parchment plans, blueprints, and wall maquette.
 * - Mode `'diplomacia'` (Planos 21–22): Roman Emperor and rival Byzantine Ruler facing off sternly across
 *   a Mediterranean map table with a discreet pink Soap Bar resting right between them!
 */
export function createImperialCouncilScene(castShadow = true): ImperialCouncilHandle {
  const tex = getCivilizationTextures();
  const { tGeo, tMat, dispose } = createMaterialTracker();
  const group = new THREE.Group();
  group.name = 'ImperialCouncilStage';

  const marbleMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#ebe2d0', map: tex.travertineMarble, roughness: 0.56, metalness: 0.05 })
  );
  const darkMarbleMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#5c4b42', roughness: 0.5, metalness: 0.1 })
  );
  const woodMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#6b4326', map: tex.woodPlank, roughness: 0.68, metalness: 0.05 })
  );
  const parchmentMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#efe2c0', roughness: 0.88, metalness: 0.02 })
  );
  const mapInkMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#2b6c88', roughness: 0.75, metalness: 0.04 })
  );
  const goldMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#dcb044', roughness: 0.28, metalness: 0.84 })
  );
  const crimsonMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#8f1b24', roughness: 0.8, metalness: 0.05 })
  );
  const purpleMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#5b1e59', roughness: 0.78, metalness: 0.08 })
  );
  const soapMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#f5b8d2',
      map: tex.soapSheenMap,
      roughness: 0.24,
      metalness: 0.04,
    })
  );
  const waxMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#b52222', roughness: 0.45, metalness: 0.08 })
  );
  const flameMat = tMat(
    new THREE.MeshStandardMaterial({ color: '#ffae38', emissive: '#ff7b00', emissiveIntensity: 1.6, roughness: 0.3 })
  );

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rot?: [number, number, number]
  ) => {
    const m = new THREE.Mesh(tGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Grand Marble Chamber Floor + Rear Colonnade + Imperial Banners
  const floor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(12, 0.2, 10)), marbleMat);
  floor.position.set(0, -0.1, 0);
  floor.receiveShadow = true;
  group.add(floor);
  addBox(group, 4.4, 0.03, 3.2, 0, 0.015, 0, darkMarbleMat);

  // Back marble wall with 3 classical columns and crimson/purple tapestries
  addBox(group, 11.4, 4.8, 0.36, 0, 2.4, -3.4, marbleMat);
  for (const cx of [-3.6, -1.2, 1.2, 3.6]) {
    const col = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.24, 0.28, 4.5, 12)), marbleMat);
    col.position.set(cx, 2.25, -3.0);
    col.castShadow = castShadow;
    group.add(col);
    addBox(group, 0.66, 0.22, 0.66, cx, 4.55, -3.0, goldMat);
  }
  addBox(group, 0.9, 2.6, 0.06, -2.4, 2.55, -3.18, crimsonMat);
  addBox(group, 0.9, 2.6, 0.06, 2.4, 2.55, -3.18, purpleMat);
  addBox(group, 1.1, 2.2, 0.06, 0, 2.65, -3.18, crimsonMat);
  // 3D Sculpted Golden Imperial Aquila Eagle centered on back crimson banner
  const aquila = new THREE.Group();
  aquila.position.set(0, 2.86, -3.11);
  group.add(aquila);
  addBox(aquila, 0.14, 0.34, 0.06, 0, 0, 0, goldMat); // eagle body
  addBox(aquila, 0.62, 0.14, 0.05, 0, 0.08, 0, goldMat); // outspread wings
  addBox(aquila, 0.44, 0.1, 0.05, 0, -0.02, 0, goldMat); // lower feathers
  addBox(aquila, 0.1, 0.12, 0.07, 0, 0.22, 0.01, goldMat); // head
  addBox(aquila, 0.5, 0.04, 0.04, 0, -0.2, 0, goldMat); // laurel wreath bar

  // Twin Glowing Bronze Tripod Braziers flanking the marble columns for rich cinematic depth & warm rim light
  for (const bx of [-1.75, 1.75]) {
    const ped = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.11, 0.18, 1.15, 8)), goldMat);
    ped.position.set(bx, 0.58, -2.35);
    ped.castShadow = castShadow;
    group.add(ped);
    const bowl = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.24, 0.12, 0.18, 10)), darkMarbleMat);
    bowl.position.set(bx, 1.22, -2.35);
    group.add(bowl);
    const bFlame = new THREE.Mesh(tGeo(new THREE.ConeGeometry(0.12, 0.28, 7)), flameMat);
    bFlame.position.set(bx, 1.42, -2.35);
    group.add(bFlame);
  }
  // Foreground side marble pillar framing Study shot P19
  const fgCol = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.22, 0.25, 4.2, 12)), marbleMat);
  fgCol.position.set(2.15, 2.1, 2.1);
  fgCol.castShadow = castShadow;
  group.add(fgCol);

  // Monumental Carved Council Table (top surface y = 0.92)
  const table = new THREE.Group();
  group.add(table);
  addBox(table, 2.45, 0.11, 1.22, 0, 0.865, 0, woodMat);
  addBox(table, 2.52, 0.04, 1.28, 0, 0.925, 0, goldMat);
  addBox(table, 0.26, 0.82, 0.88, -0.92, 0.41, 0, darkMarbleMat);
  addBox(table, 0.26, 0.82, 0.88, 0.92, 0.41, 0, darkMarbleMat);

  // Unrolled Mediterranean Map Parchment centered on table
  addBox(table, 1.38, 0.015, 0.84, 0, 0.955, 0, parchmentMat);
  addBox(table, 0.92, 0.016, 0.44, 0.04, 0.96, 0.02, mapInkMat);
  // Rolled scroll ends
  for (const sx of [-0.7, 0.7]) {
    const roll = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.86, 10)), parchmentMat);
    roll.rotation.x = Math.PI / 2;
    roll.position.set(sx, 0.975, 0);
    table.add(roll);
  }
  // Brass Oil Lamp & Flame
  const lampBase = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.06, 0.09, 0.12, 10)), goldMat);
  lampBase.position.set(0.95, 1.01, -0.34);
  table.add(lampBase);
  const lampFlame = new THREE.Mesh(tGeo(new THREE.ConeGeometry(0.032, 0.09, 8)), flameMat);
  lampFlame.position.set(0.95, 1.12, -0.34);
  table.add(lampFlame);

  // Study-only props: architectural wall maquette + rolled blueprint stack
  const studyProps = new THREE.Group();
  table.add(studyProps);
  addBox(studyProps, 0.34, 0.14, 0.14, -0.82, 1.02, -0.26, marbleMat);
  addBox(studyProps, 0.14, 0.24, 0.16, -0.95, 1.07, -0.26, marbleMat);
  addBox(studyProps, 0.14, 0.24, 0.16, -0.69, 1.07, -0.26, marbleMat);
  const extraScroll = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.46, 10)), parchmentMat);
  extraScroll.rotation.z = Math.PI / 2;
  extraScroll.rotation.y = 0.28;
  extraScroll.position.set(-0.78, 0.98, 0.28);
  studyProps.add(extraScroll);

  // Diplomacy-only props: wax-sealed treaties + THE DISCREET PINK BARRA DE JABÓN right in the center!
  const diplomacyProps = new THREE.Group();
  table.add(diplomacyProps);
  addBox(diplomacyProps, 0.24, 0.02, 0.3, -0.88, 0.96, 0.16, parchmentMat, [0, 0.18, 0]);
  const seal1 = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 10)), waxMat);
  seal1.position.set(-0.84, 0.975, 0.24);
  diplomacyProps.add(seal1);
  addBox(diplomacyProps, 0.24, 0.02, 0.3, 0.86, 0.96, 0.14, parchmentMat, [0, -0.22, 0]);
  const seal2 = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 10)), waxMat);
  seal2.position.set(0.82, 0.975, 0.22);
  diplomacyProps.add(seal2);

  // Discreet pink Soap Bar resting dead-center on the diplomatic treaty map!
  const tableSoap = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.115, 0.044, 0.072)), soapMat);
  tableSoap.position.set(0, 0.99, 0.06);
  tableSoap.rotation.y = 0.25;
  tableSoap.castShadow = castShadow;
  diplomacyProps.add(tableSoap);

  // Character 1: Roman Emperor (present in BOTH study and diplomacy modes)
  const emperor: AnimaCharacterHandle = createAnimaCharacter('daniel', {
    outline: false,
    action: 'idle',
    castShadow,
  });
  emperor.setOutfit?.(createOutfitFromHistoricalPreset('emperador_romano'));
  group.add(emperor.group);

  // Character 2: Rival Byzantine Empress / Ambassador (visible in diplomacy mode, zero shield obstruction)
  const rivalRuler: AnimaCharacterHandle = createAnimaCharacter('elena-adult-f', {
    outline: false,
    action: 'idle',
    castShadow,
  });
  rivalRuler.setOutfit?.(createOutfitFromHistoricalPreset('ciudadana_romana'));
  group.add(rivalRuler.group);

  const warmLampLight = new THREE.PointLight('#ffd38a', 2.2, 9, 1.5);
  warmLampLight.position.set(0.7, 2.1, 0.4);
  group.add(warmLampLight);

  return {
    group,
    update(timeSec: number, mode: 'estudio' | 'diplomacia') {
      lampFlame.scale.set(
        1 + Math.sin(timeSec * 11.2) * 0.08,
        1 + Math.cos(timeSec * 14.5) * 0.14,
        1 + Math.sin(timeSec * 11.2) * 0.08
      );
      warmLampLight.intensity = 2.0 + Math.sin(timeSec * 9.5) * 0.14;

      if (mode === 'estudio') {
        studyProps.visible = true;
        diplomacyProps.visible = false;
        rivalRuler.group.visible = false;

        emperor.group.position.set(0.05, 0, -0.84);
        emperor.group.rotation.y = 0;
        emperor.setHistoricalAction?.('observar_mercancia' as HistoricalAnimationId, timeSec);
      } else {
        studyProps.visible = false;
        diplomacyProps.visible = true;
        rivalRuler.group.visible = true;

        // Facing each other sternly behind the grand council table with the Soap Bar dead-center between them
        emperor.group.position.set(-0.72, 0, -0.78);
        emperor.group.rotation.y = Math.PI * 0.22;
        emperor.setHistoricalAction?.('dar_ordenes' as HistoricalAnimationId, timeSec);

        rivalRuler.group.position.set(0.72, 0, -0.78);
        rivalRuler.group.rotation.y = -Math.PI * 0.22;
        rivalRuler.setHistoricalAction?.('negociar' as HistoricalAnimationId, timeSec + 0.65);
      }
    },
    dispose() {
      emperor.dispose();
      rivalRuler.dispose();
      dispose();
    },
  };
}
