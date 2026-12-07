import * as THREE from 'three';
import {
  getTimeOfDayPreset,
  type ActiveCitySectorsMap,
  type CityEnvironmentParams,
  type CitySectorId,
  type TimeOfDayId,
  type TrafficStateId,
} from './urbanCatalog';
import {
  buildUrbanTrafficSystem,
  type UrbanTrafficControllerHandle,
} from './UrbanVehiclesBuilder';

export interface ModularCityHandle {
  group: THREE.Group;
  traffic: UrbanTrafficControllerHandle;
  setActiveSectors: (sectors: ActiveCitySectorsMap) => void;
  applyEnvironment: (params: {
    cityParams: CityEnvironmentParams;
    trafficState: TrafficStateId;
    timeOfDay: TimeOfDayId;
    streetLighting: number;
    maxCrowdCount: number;
    maxTrafficCount: number;
  }) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
}

export function buildModularCityStage(): ModularCityHandle {
  const group = new THREE.Group();
  group.name = 'ModularCityStage';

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

  // Shared road & sidewalk ground plane
  const asphaltMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.92 }));
  const sidewalkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c6470, roughness: 0.86 }));
  const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9c26a, roughness: 0.7 }));

  const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(96, 96)), sidewalkMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Main cross avenues
  const roadX = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(92, 10.6)), asphaltMat);
  roadX.rotation.x = -Math.PI / 2;
  roadX.position.y = 0.02;
  roadX.receiveShadow = true;
  const roadZ = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.6, 92)), asphaltMat);
  roadZ.rotation.x = -Math.PI / 2;
  roadZ.position.y = 0.025;
  roadZ.receiveShadow = true;
  group.add(roadX, roadZ);

  // Dashed lane lines
  const dashGeo = trackGeo(new THREE.PlaneGeometry(2.4, 0.22));
  for (let d = -36; d <= 36; d += 6) {
    if (Math.abs(d) < 7) continue;
    const dx = new THREE.Mesh(dashGeo, stripeMat);
    dx.rotation.x = -Math.PI / 2;
    dx.position.set(d, 0.032, 0);
    const dz = new THREE.Mesh(dashGeo, stripeMat);
    dz.rotation.x = -Math.PI / 2;
    dz.rotation.z = Math.PI / 2;
    dz.position.set(0, 0.032, d);
    group.add(dx, dz);
  }

  // Dynamic illuminated window materials
  const litWindowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xffd27d, emissiveIntensity: 1.0, roughness: 0.3 })
  );
  const dimWindowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x202c3d, emissive: 0x2c425e, emissiveIntensity: 0.14, roughness: 0.4 })
  );
  const shopWindowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x99e2ff, emissive: 0x67c7f0, emissiveIntensity: 0.9, roughness: 0.25 })
  );
  const streetLampMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffd584, emissiveIntensity: 1.4 })
  );
  const trafficGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.0 }));
  const trafficRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.0 }));

  const sectorGroups: Record<CitySectorId, THREE.Group> = {
    sector_a_residencial: new THREE.Group(),
    sector_b_centro: new THREE.Group(),
    sector_c_hospitalario: new THREE.Group(),
    sector_d_comercial: new THREE.Group(),
    sector_e_infraestructura: new THREE.Group(),
  };

  (Object.keys(sectorGroups) as CitySectorId[]).forEach((id) => {
    const g = sectorGroups[id];
    g.name = `City_${id}`;
    group.add(g);
  });

  const winGeo = trackGeo(new THREE.BoxGeometry(1.15, 1.3, 0.08));
  const addBuilding = (
    parent: THREE.Group,
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    colorHex: number,
    hasShopFront = false
  ) => {
    const mat = trackMat(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.78 }));
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    // Roof parapet trim
    const roof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.3, 0.32, d + 0.3)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x2b323d, roughness: 0.85 }))
    );
    roof.position.set(x, h + 0.16, z);
    parent.add(roof);

    // Front & side stylized windows
    const rows = Math.max(2, Math.floor((h - 2) / 2.6));
    const cols = Math.max(2, Math.floor((w - 1.4) / 2.2));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const useLit = (r * 7 + c * 3 + Math.abs(Math.round(x))) % 3 !== 0;
        const wm = new THREE.Mesh(winGeo, useLit ? litWindowMat : dimWindowMat);
        wm.position.set(
          x - ((cols - 1) * 2.0) * 0.5 + c * 2.0,
          2.6 + r * 2.5,
          z + d * 0.5 + 0.04
        );
        parent.add(wm);
      }
    }

    if (hasShopFront) {
      const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.82, 1.15, 0.14)), shopWindowMat);
      sign.position.set(x, 1.5, z + d * 0.5 + 0.07);
      parent.add(sign);
    }
  };

  // Sector A — Residencial (NW): Daniel & Elena's 2-story hero home + neighboring illuminated residences
  addBuilding(sectorGroups.sector_a_residencial, -14, -14, 8.5, 8.4, 7.5, 0x6c5c53);
  addBuilding(sectorGroups.sector_a_residencial, -24, -14, 7.5, 9.2, 7.2, 0x7b6a5d);
  addBuilding(sectorGroups.sector_a_residencial, -16, -24, 9.2, 12.8, 7.8, 0x5c6370);
  addBuilding(sectorGroups.sector_a_residencial, -26, -24, 8.0, 10.6, 7.4, 0x665b56);
  addBuilding(sectorGroups.sector_a_residencial, -34, -14, 8.2, 11.4, 7.5, 0x5a6270);

  // Hero warm bedroom window & porch awning on Daniel & Elena's house (-14, -14)
  const porchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2c23, roughness: 0.85 }));
  const porchAwning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.22, 1.35)), porchMat);
  porchAwning.position.set(-14, 3.05, -9.65);
  const heroBedroomWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 1.65, 0.14)), litWindowMat);
  heroBedroomWin.name = 'DanielElenaExteriorWindow';
  heroBedroomWin.position.set(-14, 5.5, -10.22);
  const heroPorchLight = new THREE.PointLight(0xffcb77, 1.8, 12);
  heroPorchLight.position.set(-14, 2.8, -8.8);
  sectorGroups.sector_a_residencial.add(porchAwning, heroBedroomWin, heroPorchLight);

  // Night neighborhood activity cluster (kids playing with a ball + neighbors chatting calmly on Sector A sidewalk)
  const kidsPlayGroup = new THREE.Group();
  kidsPlayGroup.name = 'ResidentialKidsPlayingGroup';
  kidsPlayGroup.position.set(-15.5, 0, -7.2);
  const kidColors = [0xd97706, 0x2563eb, 0x16a34a];
  const kidMeshes: THREE.Group[] = [];
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe0b594, roughness: 0.72 }));
  for (let k = 0; k < 3; k++) {
    const kg = new THREE.Group();
    const ang = (k / 3) * Math.PI * 2;
    kg.position.set(Math.cos(ang) * 1.35, 0, Math.sin(ang) * 1.15);
    const body = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.14, 0.44, 4, 6)),
      trackMat(new THREE.MeshStandardMaterial({ color: kidColors[k], roughness: 0.78 }))
    );
    body.position.y = 0.56;
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 8, 8)), skinMat);
    head.position.y = 0.98;
    kg.add(body, head);
    kidsPlayGroup.add(kg);
    kidMeshes.push(kg);
  }
  const playBall = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.14, 10, 8)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 }))
  );
  playBall.position.set(0, 0.25, 0);
  kidsPlayGroup.add(playBall);

  // Calm conversing neighbors on sidewalk nearby
  const neighborPairs: [number, number, number][] = [
    [-10.4, -7.4, 0x475569],
    [-9.5, -7.3, 0x6d4c5c],
    [-21.2, -7.2, 0x3b596a],
    [-20.3, -7.4, 0x5c6850],
  ];
  for (const [nx, nz, nCol] of neighborPairs) {
    const nb = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.18, 0.82, 4, 6)),
      trackMat(new THREE.MeshStandardMaterial({ color: nCol, roughness: 0.8 }))
    );
    nb.position.set(nx, 0.78, nz);
    const nh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 8, 8)), skinMat);
    nh.position.set(nx, 1.48, nz);
    sectorGroups.sector_a_residencial.add(nb, nh);
  }
  sectorGroups.sector_a_residencial.add(kidsPlayGroup);

  // Sector B — Centro urbano (N/Center)
  addBuilding(sectorGroups.sector_b_centro, 0, -24, 9.6, 21.0, 9.0, 0x4b5b70);
  addBuilding(sectorGroups.sector_b_centro, -11, -30, 8.2, 18.0, 8.0, 0x586578);
  addBuilding(sectorGroups.sector_b_centro, 12, -29, 8.6, 24.0, 8.2, 0x425368);
  addBuilding(sectorGroups.sector_b_centro, 24, -28, 9.0, 19.5, 8.2, 0x4d5d72);
  addBuilding(sectorGroups.sector_b_centro, -24, -34, 9.5, 22.0, 8.4, 0x46566c);

  // Traffic lights at main intersection
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x303640, roughness: 0.7 }));
  const tlCoords: [number, number][] = [
    [-6.2, -6.2],
    [6.2, -6.2],
    [-6.2, 6.2],
    [6.2, 6.2],
  ];
  for (const [tx, tz] of tlCoords) {
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 4.6, 6)), poleMat);
    pole.position.set(tx, 2.3, tz);
    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 1.0, 0.34)), poleMat);
    box.position.set(tx, 4.3, tz);
    const bulbG = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 6, 6)), trafficGreenMat);
    bulbG.position.set(tx, 4.05, tz + (tz < 0 ? 0.18 : -0.18));
    const bulbR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 6, 6)), trafficRedMat);
    bulbR.position.set(tx, 4.52, tz + (tz < 0 ? 0.18 : -0.18));
    sectorGroups.sector_b_centro.add(pole, box, bulbG, bulbR);
  }

  // Sector C — Zona hospitalaria (NE)
  addBuilding(sectorGroups.sector_c_hospitalario, 16, -14, 12.0, 12.5, 9.0, 0xd4dde6, true);
  const crossMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xb91c1c, emissiveIntensity: 0.85 }));
  const hc1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.65, 0.2)), crossMat);
  hc1.position.set(16, 10.6, -9.35);
  const hc2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 2.4, 0.2)), crossMat);
  hc2.position.set(16, 10.6, -9.35);
  sectorGroups.sector_c_hospitalario.add(hc1, hc2);

  // Sector D — Zona comercial (SW)
  addBuilding(sectorGroups.sector_d_comercial, -14, 14, 10.5, 7.6, 8.2, 0x62707d, true);
  addBuilding(sectorGroups.sector_d_comercial, -26, 14, 8.5, 8.8, 7.5, 0x73635b, true);
  addBuilding(sectorGroups.sector_d_comercial, -15, 25, 9.5, 9.8, 7.8, 0x566473, true);

  // Sector E — Infraestructura (SE + elevated overpass)
  addBuilding(sectorGroups.sector_e_infraestructura, 16, 15, 9.0, 10.5, 8.5, 0x54606e);
  const bridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.82 }));
  const overpass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 0.9, 5.2)), bridgeMat);
  overpass.position.set(14, 6.2, 27);
  overpass.castShadow = true;
  sectorGroups.sector_e_infraestructura.add(overpass);
  for (const px of [2, 14, 26]) {
    const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.65, 6.2, 8)), bridgeMat);
    pillar.position.set(px, 3.1, 27);
    sectorGroups.sector_e_infraestructura.add(pillar);
  }

  // GPU Instanced Streetlights & Trees
  const lampCount = 24;
  const lampPoleInst = new THREE.InstancedMesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 4.8, 6)), poleMat, lampCount);
  const lampBulbInst = new THREE.InstancedMesh(trackGeo(new THREE.SphereGeometry(0.24, 6, 6)), streetLampMat, lampCount);
  const treeTrunkInst = new THREE.InstancedMesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 1.8, 6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4330, roughness: 0.9 })),
    20
  );
  const treeCrownInst = new THREE.InstancedMesh(
    trackGeo(new THREE.IcosahedronGeometry(1.15, 1)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b6246, roughness: 0.85 })),
    20
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < lampCount; i++) {
    const alongX = i < 12;
    const idx = alongX ? i : i - 12;
    const sign = idx % 2 === 0 ? 1 : -1;
    const pos = -30 + Math.floor(idx / 2) * 12;
    const x = alongX ? pos : sign * 6.5;
    const z = alongX ? sign * 6.5 : pos;
    dummy.position.set(x, 2.4, z);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lampPoleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 4.9, z);
    dummy.updateMatrix();
    lampBulbInst.setMatrixAt(i, dummy.matrix);
  }
  lampPoleInst.instanceMatrix.needsUpdate = true;
  lampBulbInst.instanceMatrix.needsUpdate = true;

  for (let i = 0; i < 20; i++) {
    const sx = i % 2 === 0 ? -1 : 1;
    const sz = i < 10 ? -1 : 1;
    const x = sx * (8.8 + (i % 5) * 6.2);
    const z = sz * (8.8 + Math.floor((i % 10) / 5) * 9.5);
    dummy.position.set(x, 0.9, z);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    treeTrunkInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 2.4, z);
    dummy.updateMatrix();
    treeCrownInst.setMatrixAt(i, dummy.matrix);
  }
  treeTrunkInst.instanceMatrix.needsUpdate = true;
  treeCrownInst.instanceMatrix.needsUpdate = true;
  group.add(lampPoleInst, lampBulbInst, treeTrunkInst, treeCrownInst);

  // GPU Instanced street clutter/trash (driven by cleanliness)
  const trashCount = 36;
  const trashInst = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.24, 0.34)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x7a766d, roughness: 0.92 })),
    trashCount
  );
  const trashCoords = Array.from({ length: trashCount }, (_, i) => ({
    x: (((i * 19) % 44) - 22) + (i % 2 === 0 ? 6.4 : -6.4) * 0.25,
    z: (i % 2 === 0 ? 1 : -1) * (6.2 + (i % 3) * 0.7),
    rot: i * 0.7,
  }));
  group.add(trashInst);

  // GPU Instanced background sidewalk citizens
  const maxCrowd = 42;
  const citizenBodyInst = new THREE.InstancedMesh(
    trackGeo(new THREE.CapsuleGeometry(0.18, 0.85, 4, 6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5c72, roughness: 0.8 })),
    maxCrowd
  );
  const citizenHeadInst = new THREE.InstancedMesh(
    trackGeo(new THREE.SphereGeometry(0.14, 6, 6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xdab090, roughness: 0.75 })),
    maxCrowd
  );
  const citizenSpecs = Array.from({ length: maxCrowd }, (_, i) => ({
    laneX: i % 2 === 0,
    side: i % 4 < 2 ? 1 : -1,
    offset: ((i * 7.3) % 52) - 26,
    speed: 0.65 + (i % 5) * 0.14,
  }));
  group.add(citizenBodyInst, citizenHeadInst);

  const traffic = buildUrbanTrafficSystem();
  group.add(traffic.group);

  let activeCityParams: CityEnvironmentParams = {
    trafficDensity: 0.72,
    pedestrianDensity: 0.68,
    lightsIntensity: 0.9,
    windowLightsRatio: 0.42,
    cleanliness: 0.95,
    abandonedVehicles: 0,
    emergencyPresence: 0.2,
    publicServiceStatus: 1,
    activityLevel: 0.85,
  };
  let activeMaxCrowd = 24;

  return {
    group,
    traffic,
    setActiveSectors: (sectors) => {
      (Object.keys(sectorGroups) as CitySectorId[]).forEach((id) => {
        sectorGroups[id].visible = Boolean(sectors[id]);
      });
    },
    applyEnvironment: (params) => {
      activeCityParams = params.cityParams;
      activeMaxCrowd = params.maxCrowdCount;
      const tod = getTimeOfDayPreset(params.timeOfDay);
      const isNight = tod.streetLightsOn || params.streetLighting > 0.4;

      streetLampMat.emissiveIntensity = isNight ? 1.55 * params.cityParams.lightsIntensity : 0.08;
      litWindowMat.emissiveIntensity = (isNight ? 1.25 : 0.2) * (0.25 + params.cityParams.windowLightsRatio * 0.95);
      // When nearly the whole city is awake (windowLightsRatio > 0.75), even secondary windows light up warmly
      const secondaryLit = Math.max(0, (params.cityParams.windowLightsRatio - 0.65) / 0.35);
      dimWindowMat.emissive.setHex(secondaryLit > 0.2 ? 0xffcf78 : 0x2c425e);
      dimWindowMat.emissiveIntensity = isNight ? 0.14 + secondaryLit * 1.15 : 0.08;
      shopWindowMat.emissiveIntensity = (isNight ? 1.05 : 0.35) * params.cityParams.publicServiceStatus;
      kidsPlayGroup.visible = params.cityParams.pedestrianDensity > 0.35;

      const servicesOk = params.cityParams.publicServiceStatus > 0.38;
      trafficGreenMat.emissiveIntensity = servicesOk ? 1.1 : 0.05;
      trafficRedMat.emissiveIntensity = servicesOk ? 1.1 : 0.28;

      // Update trash visibility based on cleanliness
      const visibleTrash = Math.round((1 - params.cityParams.cleanliness) * trashCount);
      for (let i = 0; i < trashCount; i++) {
        if (i < visibleTrash) {
          const tc = trashCoords[i];
          dummy.position.set(tc.x, 0.12, tc.z);
          dummy.rotation.set(0, tc.rot, 0);
          dummy.scale.setScalar(1);
        } else {
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.001);
        }
        dummy.updateMatrix();
        trashInst.setMatrixAt(i, dummy.matrix);
      }
      trashInst.instanceMatrix.needsUpdate = true;

      traffic.setTrafficConfig({
        trafficDensity: params.cityParams.trafficDensity,
        trafficState: params.trafficState,
        abandonedVehicles: params.cityParams.abandonedVehicles,
        emergencyPresence: params.cityParams.emergencyPresence,
        headlightsOn: isNight,
        maxActiveCount: params.maxTrafficCount,
      });
    },
    update: (timeSec) => {
      traffic.update(timeSec);
      const crowdCount = Math.min(
        activeMaxCrowd,
        Math.round(maxCrowd * activeCityParams.pedestrianDensity)
      );
      const speedMul = 0.25 + activeCityParams.activityLevel * 0.75;
      for (let i = 0; i < maxCrowd; i++) {
        if (i < crowdCount) {
          const sp = citizenSpecs[i];
          const span = 54;
          const pos = (((sp.offset + timeSec * sp.speed * speedMul + 27) % span) + span) % span - 27;
          const x = sp.laneX ? pos : sp.side * 6.8;
          const z = sp.laneX ? sp.side * 6.8 : pos;
          const bob = Math.abs(Math.sin(timeSec * 3.8 + i)) * 0.06;
          dummy.position.set(x, 0.78 + bob, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          citizenBodyInst.setMatrixAt(i, dummy.matrix);
          dummy.position.set(x, 1.5 + bob, z);
          dummy.updateMatrix();
          citizenHeadInst.setMatrixAt(i, dummy.matrix);
        } else {
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.001);
          dummy.updateMatrix();
          citizenBodyInst.setMatrixAt(i, dummy.matrix);
          citizenHeadInst.setMatrixAt(i, dummy.matrix);
        }
      }
      citizenBodyInst.instanceMatrix.needsUpdate = true;
      citizenHeadInst.instanceMatrix.needsUpdate = true;

      // Animate Sector A residential kids playfully tossing/bouncing ball at 3:17 AM
      const showKids = activeCityParams.pedestrianDensity > 0.15;
      kidsPlayGroup.visible = showKids;
      if (showKids) {
        const passCycle = (timeSec * 0.85) % 3;
        const fromIdx = Math.floor(passCycle) % 3;
        const toIdx = (fromIdx + 1) % 3;
        const frac = passCycle - Math.floor(passCycle);
        const fromKid = kidMeshes[fromIdx];
        const toKid = kidMeshes[toIdx];
        if (fromKid && toKid) {
          playBall.position.set(
            THREE.MathUtils.lerp(fromKid.position.x, toKid.position.x, frac),
            0.35 + Math.sin(frac * Math.PI) * 0.92,
            THREE.MathUtils.lerp(fromKid.position.z, toKid.position.z, frac)
          );
        }
        for (let k = 0; k < kidMeshes.length; k++) {
          const km = kidMeshes[k];
          const hop = Math.abs(Math.sin(timeSec * 4.2 + k * 2.1)) * 0.12;
          km.position.y = hop;
          km.rotation.y = Math.atan2(-km.position.x, -km.position.z) + Math.sin(timeSec * 2 + k) * 0.25;
        }
      }
    },
    dispose: () => {
      traffic.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      group.parent?.remove(group);
    },
  };
}
