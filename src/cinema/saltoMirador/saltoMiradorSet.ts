/**
 * SALTO EN EL MIRADOR — Escenario 3D Low-Poly Estilizado al Atardecer Dorado
 * Pedro Unified Studio · Terraza del Observatorio Solar + Barrera Parkour + Plataforma + Consola en Rieles + Faro Solar
 */

import * as THREE from 'three';

export interface SaltoMiradorSetHandle {
  root: THREE.Group;
  relayConsole: THREE.Group;
  powerCore: THREE.Group;
  beaconOuterRing: THREE.Mesh;
  beaconInnerRing: THREE.Mesh;
  beaconLight: THREE.PointLight;
  beaconGlowCone: THREE.Mesh;
  consoleLedMat: THREE.MeshStandardMaterial;
  beaconCoreMat: THREE.MeshStandardMaterial;
  sunRaysGroup: THREE.Group;
  updateDynamicState: (params: {
    relayConsoleX: number;
    beaconIgnition: number;
    beaconRingAngleRad: number;
    goldenRaysEnabled: boolean;
  }) => void;
  dispose: () => void;
}

function createTiledTerraceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c8bfb5';
    ctx.fillRect(0, 0, 256, 256);
    const tile = 64;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const shade = ((x + y) % 2 === 0 ? 6 : -5) + ((x * 7 + y * 13) % 5) - 2;
        const r = Math.min(255, Math.max(0, 204 + shade));
        const g = Math.min(255, Math.max(0, 194 + shade));
        const b = Math.min(255, Math.max(0, 182 + shade));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
      }
    }
    ctx.strokeStyle = 'rgba(110, 98, 88, 0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * tile, 0);
      ctx.lineTo(i * tile, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * tile);
      ctx.lineTo(256, i * tile);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  return tex;
}

function createHazardStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#1e293b';
    for (let x = -64; x < 192; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x - 16, 64);
      ctx.lineTo(x - 32, 64);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export function buildSaltoMiradorSet(enableShadows: boolean): SaltoMiradorSetHandle {
  const root = new THREE.Group();
  root.name = 'SaltoMiradorRooftopSet';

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

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = enableShadows,
    receiveShadow = true
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    parent.add(m);
    return m;
  };

  // =========================================================================
  // LIGHTING — Warm Pixar-Inspired Golden Hour Sun + Cool Sky Hemisphere Fill
  // =========================================================================
  const hemi = new THREE.HemisphereLight('#fff3e4', '#6b7fa3', 1.15);
  root.add(hemi);

  const sunKey = new THREE.DirectionalLight('#ffd59e', 2.45);
  sunKey.position.set(-7.5, 9.2, 6.4);
  sunKey.castShadow = enableShadows;
  if (enableShadows) {
    sunKey.shadow.mapSize.set(1024, 1024);
    sunKey.shadow.camera.near = 1;
    sunKey.shadow.camera.far = 26;
    sunKey.shadow.camera.left = -7.5;
    sunKey.shadow.camera.right = 7.5;
    sunKey.shadow.camera.top = 6.5;
    sunKey.shadow.camera.bottom = -5.5;
    sunKey.shadow.bias = -0.0005;
    sunKey.shadow.normalBias = 0.02;
  }
  root.add(sunKey);

  const skyFill = new THREE.DirectionalLight('#bae6fd', 0.85);
  skyFill.position.set(6.2, 4.5, 4.2);
  root.add(skyFill);

  const warmRim = new THREE.DirectionalLight('#fbbf24', 1.15);
  warmRim.position.set(2.5, 4.8, -6.5);
  root.add(warmRim);

  // =========================================================================
  // TERRACE DECK + SAFETY PARAPET + STYLIZED GOLDEN-HOUR SKYLINE
  // =========================================================================
  const tileTex = createTiledTerraceTexture();
  textures.push(tileTex);
  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  addBox(root, 14.5, 0.5, 9.6, deckMat, 0, -0.25, -0.4, false, true);

  // Subtle decorative golden-teal terrace inlays (y = 0.005 so zero Z-fighting!)
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.62, metalness: 0.25, flatShading: true })
  );
  const parapetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#d8cec4', roughness: 0.82, metalness: 0.04, flatShading: true })
  );
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.38, metalness: 0.55 })
  );

  // Rear & side parapet walls + sleek observatory railings
  addBox(root, 14.6, 0.62, 0.34, parapetMat, 0, 0.31, -4.65);
  addBox(root, 0.34, 0.62, 9.2, parapetMat, -7.1, 0.31, -0.2);
  addBox(root, 0.34, 0.62, 9.2, parapetMat, 7.1, 0.31, -0.2);
  addBox(root, 14.6, 0.055, 0.055, railMat, 0, 1.04, -4.65, false, false);
  for (let rx = -6.5; rx <= 6.5; rx += 1.625) {
    addBox(root, 0.05, 0.44, 0.05, railMat, rx, 0.82, -4.65, false, false);
  }

  // Stylized low-poly rooftop planter boxes + lush greenery
  const planterMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#8f6548', roughness: 0.84, flatShading: true })
  );
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#4e8a4f', roughness: 0.78, flatShading: true })
  );
  const leafLightMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#6ba85a', roughness: 0.76, flatShading: true })
  );
  for (const [px, pz] of [
    [-5.2, -3.5],
    [-2.4, -3.65],
    [1.8, -3.65],
    [5.1, -3.4],
  ] as const) {
    addBox(root, 1.35, 0.46, 0.62, planterMat, px, 0.23, pz);
    const bush1 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.38, 0)), leafMat);
    bush1.position.set(px - 0.25, 0.64, pz);
    bush1.castShadow = enableShadows;
    root.add(bush1);
    const bush2 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.32, 0)), leafLightMat);
    bush2.position.set(px + 0.26, 0.58, pz + 0.04);
    bush2.castShadow = enableShadows;
    root.add(bush2);
  }

  // Stylized distant golden-hour city skyline towers (silhouettes framing the sunset!)
  const skylineColors = ['#8c7a94', '#a08496', '#746c8a', '#b08b8d'];
  const skylineData: Array<[number, number, number, number, number]> = [
    [-16, -24, 3.8, 12.5, 3.4],
    [-10.5, -26, 4.2, 16.5, 3.8],
    [-4.5, -28, 3.4, 11.0, 3.4],
    [2.5, -27, 4.6, 18.0, 4.0],
    [9.2, -25, 3.8, 14.0, 3.5],
    [15.4, -23, 4.0, 10.5, 3.6],
  ];
  skylineData.forEach(([sx, sz, sw, sh, sd], idx) => {
    const sm = trackMat(
      new THREE.MeshStandardMaterial({
        color: skylineColors[idx % skylineColors.length],
        roughness: 0.92,
        metalness: 0.02,
        flatShading: true,
      })
    );
    addBox(root, sw, sh, sd, sm, sx, sh * 0.5 - 4.5, sz, false, false);
  });

  // Glowing golden sunset disc in background sky
  const sunDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(3.8, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#ffe4a8', fog: false }))
  );
  sunDisc.position.set(-8.5, 8.2, -34);
  root.add(sunDisc);

  // Subtle golden sun rays group
  const sunRaysGroup = new THREE.Group();
  const rayMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  for (let i = 0; i < 3; i++) {
    const plane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.6, 10.5)), rayMat);
    plane.position.set(-4.2 + i * 3.8, 3.8, -5.8 - i * 0.8);
    plane.rotation.z = -0.36;
    sunRaysGroup.add(plane);
  }
  root.add(sunRaysGroup);

  // =========================================================================
  // 1. PARKOUR HURDLE BARRIER (x = -1.65, z = 0.0, h = 0.88m) — Daniel Vaults Over!
  // =========================================================================
  const hazardTex = createHazardStripeTexture();
  textures.push(hazardTex);
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.52, metalness: 0.14 })
  );
  const barrierGrp = new THREE.Group();
  barrierGrp.name = 'ParkourVaultBarrier';
  barrierGrp.position.set(-1.65, 0, 0.0);
  // Top horizontal vaulting rail
  addBox(barrierGrp, 0.18, 0.15, 2.05, hazardMat, 0, 0.82, 0);
  // Dual vertical stanchions + wide ground base plates
  for (const bz of [-0.88, 0.88]) {
    addBox(barrierGrp, 0.11, 0.78, 0.11, railMat, 0, 0.39, bz);
    addBox(barrierGrp, 0.42, 0.05, 0.24, trimMat, 0, 0.025, bz);
  }
  // Cross brace
  addBox(barrierGrp, 0.07, 0.07, 1.72, trimMat, 0, 0.36, 0);
  root.add(barrierGrp);

  // =========================================================================
  // 2. STEPPED CARGO TERRACE PLATFORM (x = -0.35, z = -1.35, h = 0.56m) — Elena Climbs!
  // =========================================================================
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#b88454', roughness: 0.82, metalness: 0.04, flatShading: true })
  );
  const tealAccentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2b7a78', roughness: 0.58, metalness: 0.18, flatShading: true })
  );
  const terraceBlock = new THREE.Group();
  terraceBlock.name = 'ClimbCargoTerrace';
  terraceBlock.position.set(-0.35, 0, -1.35);
  addBox(terraceBlock, 1.38, 0.56, 1.15, crateMat, 0, 0.28, 0);
  addBox(terraceBlock, 1.44, 0.06, 1.21, tealAccentMat, 0, 0.55, 0);
  // Small glowing pedestal at back edge holding the Solar Power Core until Elena grabs it
  addBox(terraceBlock, 0.34, 0.36, 0.34, trimMat, 0, 0.74, -0.22);
  root.add(terraceBlock);

  // =========================================================================
  // 3. FLOOR STEEL GUIDE RAILS + MOVABLE SOLAR RELAY CONSOLE (x = 0.65 -> 1.95, z = -0.55)
  // =========================================================================
  // Floor steel rails (y = 0.015 so zero Z-fighting)
  addBox(root, 2.65, 0.03, 0.07, railMat, 1.42, 0.015, -0.88, false, true);
  addBox(root, 2.65, 0.03, 0.07, railMat, 1.42, 0.015, -0.22, false, true);

  const relayConsole = new THREE.Group();
  relayConsole.name = 'SolarRelayConsole';
  relayConsole.position.set(0.65, 0, -0.55);
  const consoleBodyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3b4c63', roughness: 0.56, metalness: 0.26, flatShading: true })
  );
  const consoleLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f59e0b',
      emissiveIntensity: 0.9,
      roughness: 0.3,
    })
  );
  addBox(relayConsole, 0.76, 1.06, 0.92, consoleBodyMat, 0, 0.56, 0);
  addBox(relayConsole, 0.82, 0.08, 0.96, trimMat, 0, 0.06, 0);
  // Orange push bumper bars on left face where Elena & Daniel plant their hands!
  addBox(relayConsole, 0.08, 0.08, 0.82, hazardMat, -0.41, 0.88, 0);
  addBox(relayConsole, 0.08, 0.08, 0.82, hazardMat, -0.41, 0.68, 0);
  // Status LED strip on top/front
  addBox(relayConsole, 0.56, 0.14, 0.05, consoleLedMat, 0, 0.86, 0.47, false, false);
  root.add(relayConsole);

  // =========================================================================
  // 4. CENTRAL SOLAR BEACON TOWER (x = 3.35, z = -0.55)
  // =========================================================================
  const beaconGrp = new THREE.Group();
  beaconGrp.name = 'SolarBeaconTower';
  beaconGrp.position.set(3.35, 0, -0.55);

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#d4a348', roughness: 0.36, metalness: 0.65, flatShading: true })
  );
  const beaconCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.2,
    })
  );

  // Stepped hexagonal pedestal
  const baseCyl = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.68, 0.86, 0.52, 8)),
    trimMat
  );
  baseCyl.position.y = 0.26;
  baseCyl.castShadow = enableShadows;
  baseCyl.receiveShadow = true;
  beaconGrp.add(baseCyl);

  const towerCol = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 1.32, 8)),
    consoleBodyMat
  );
  towerCol.position.y = 1.15;
  towerCol.castShadow = enableShadows;
  beaconGrp.add(towerCol);

  // Outer & Inner counter-rotating observatory rings!
  const beaconOuterRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.76, 0.065, 8, 20)),
    brassMat
  );
  beaconOuterRing.position.y = 1.92;
  beaconOuterRing.castShadow = enableShadows;
  beaconGrp.add(beaconOuterRing);

  const beaconInnerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.54, 0.048, 8, 18)),
    beaconCoreMat
  );
  beaconInnerRing.position.y = 1.92;
  beaconGrp.add(beaconInnerRing);

  // Radiant upward glow cone when Beacon ignites!
  const glowConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beaconGlowCone = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(1.45, 4.8, 16, 1, true)),
    glowConeMat
  );
  beaconGlowCone.position.y = 4.35;
  beaconGlowCone.rotation.x = Math.PI;
  beaconGrp.add(beaconGlowCone);

  const beaconLight = new THREE.PointLight('#7dd3fc', 0.2, 9.5, 1.6);
  beaconLight.position.set(0, 2.05, 0);
  beaconGrp.add(beaconLight);
  root.add(beaconGrp);

  // =========================================================================
  // 5. REMOVABLE FLYING SOLAR POWER CORE PROP (Crystalline Energy Orb)
  // =========================================================================
  const powerCore = new THREE.Group();
  powerCore.name = 'SolarPowerCore';
  const coreCrystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 1.35,
      roughness: 0.16,
      metalness: 0.15,
      flatShading: true,
    })
  );
  const coreMesh = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.145, 0)),
    coreCrystalMat
  );
  powerCore.add(coreMesh);
  const coreHalo = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.19, 0.018, 6, 14)),
    brassMat
  );
  coreHalo.rotation.x = Math.PI * 0.35;
  powerCore.add(coreHalo);
  root.add(powerCore);

  return {
    root,
    relayConsole,
    powerCore,
    beaconOuterRing,
    beaconInnerRing,
    beaconLight,
    beaconGlowCone,
    consoleLedMat,
    beaconCoreMat,
    sunRaysGroup,
    updateDynamicState: ({
      relayConsoleX,
      beaconIgnition,
      beaconRingAngleRad,
      goldenRaysEnabled,
    }) => {
      relayConsole.position.x = relayConsoleX;
      const consoleLocked = relayConsoleX >= 1.9;
      consoleLedMat.color.set(consoleLocked ? '#22c55e' : '#f59e0b');
      consoleLedMat.emissive.set(consoleLocked ? '#22c55e' : '#f59e0b');
      consoleLedMat.emissiveIntensity = consoleLocked ? 1.45 : 0.85;

      beaconOuterRing.rotation.y = beaconRingAngleRad;
      beaconOuterRing.rotation.x = 0.22 + Math.sin(beaconRingAngleRad * 0.5) * 0.22;
      beaconInnerRing.rotation.y = -beaconRingAngleRad * 1.45;
      beaconInnerRing.rotation.z = beaconRingAngleRad * 0.7;

      beaconCoreMat.emissiveIntensity = 0.35 + beaconIgnition * 1.85;
      beaconLight.intensity = 0.25 + beaconIgnition * 4.2;
      glowConeMat.opacity = beaconIgnition * 0.28;
      sunRaysGroup.visible = goldenRaysEnabled;
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const tex of textures) tex.dispose();
    },
  };
}
