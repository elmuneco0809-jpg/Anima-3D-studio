/**
 * ÚLTIMO TREN A LAS 00:04 — Escenario Procedural Nocturno 3D (Andén 04 · Estación Mirador)
 *
 * 100 % procedural sin texturas externas ni URLs que den 404:
 * - Andén de concreto húmedo con textura procedural, franja táctil amarilla elevada (sin Z-fighting)
 *   y discos suaves de sombra de contacto bajo Elena y Daniel.
 * - Marquesina arquitectónica de acero y cristal traslúcido, farolas de hierro forjado con halos
 *   de sodio cálido, banco de madera y tablero digital LED «ANDÉN 04 · 00:04 EXPRESO NORTE».
 * - Vías férreas dobles con durmientes de madera, balasto, semáforo animado (ámbar -> verde esmeralda)
 *   y horizonte urbano nocturno fundido en niebla atmosférica.
 * - Tren Expreso Norte low-poly realista (locomotora aerodinámica + 3 vagones iluminados + haces
 *   volumétricos de faros dorados que barren el rostro de los personajes).
 * - Maletín sellado de aluminio y cuero listo para anclarse a Socket_HandR.
 */

import * as THREE from 'three';

export interface UltimoTrenSetHandle {
  root: THREE.Group;
  trainGroup: THREE.Group;
  trainDoorL: THREE.Mesh;
  trainDoorR: THREE.Mesh;
  trainHeadlightSpot: THREE.PointLight;
  trainBeamL: THREE.Mesh;
  trainBeamR: THREE.Mesh;
  signalLightMat: THREE.MeshStandardMaterial;
  signalPointLight: THREE.PointLight;
  rainGroup: THREE.Group;
  elenaShadowDisc: THREE.Mesh;
  danielShadowDisc: THREE.Mesh;
  updateDynamicState: (params: {
    timeSec: number;
    trainX: number;
    headlightIntensity: number;
    doorsOpenWeight: number;
    signalGreen: boolean;
    rainEnabled: boolean;
    elenaPos: [number, number, number];
    danielPos: [number, number, number];
  }) => void;
  dispose: () => void;
}

function createWetConcreteTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#333b48';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete paving slabs
  ctx.strokeStyle = 'rgba(15, 20, 28, 0.42)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Wet rain puddles & stone aggregate grain
  for (let i = 0; i < 1600; i++) {
    const px = ((i * 73) % 512);
    const py = ((i * 197) % 512);
    const bright = (i % 2 === 0);
    ctx.fillStyle = bright ? 'rgba(180,200,225,0.06)' : 'rgba(10,14,22,0.09)';
    ctx.fillRect(px, py, 2 + (i % 3), 2 + (i % 2));
  }

  const puddleCoords = [
    [140, 180, 95, 42],
    [360, 320, 110, 52],
    [250, 80, 78, 34],
  ];
  for (const [cx, cy, rx, ry] of puddleCoords) {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    g.addColorStop(0, 'rgba(14, 22, 34, 0.42)');
    g.addColorStop(0.7, 'rgba(20, 30, 44, 0.22)');
    g.addColorStop(1, 'rgba(20, 30, 44, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 2.2);
  tex.needsUpdate = true;
  return tex;
}

function createDepartureBoardTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#090e18';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 152);

  // Header strip
  ctx.fillStyle = '#142033';
  ctx.fillRect(8, 8, 496, 38);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px monospace';
  ctx.fillText('ESTACIÓN MIRADOR · ANDÉN 04', 20, 34);

  // Amber LED departure row
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 44px monospace';
  ctx.fillText('00:04', 22, 102);

  ctx.fillStyle = '#fef3c7';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText('EXPRESO NORTE', 168, 92);

  ctx.fillStyle = '#34d399';
  ctx.font = '700 20px monospace';
  ctx.fillText('VÍA 4 · EN HORA · ÚLTIMO SERVICIO', 168, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(3, 6, 12, 0.52)');
  g.addColorStop(0.55, 'rgba(3, 6, 12, 0.24)');
  g.addColorStop(1, 'rgba(3, 6, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Reusable sealed brushed-aluminum & leather courier briefcase designed for Socket_HandR.
 */
export function buildCourierBriefcase(): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  group.name = 'Prop_CourierBriefcase';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#1e2530',
    roughness: 0.46,
    metalness: 0.42,
    flatShading: true,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#9aa7b8',
    roughness: 0.3,
    metalness: 0.78,
    flatShading: true,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: '#11161f',
    roughness: 0.74,
    metalness: 0.1,
  });
  const sealMat = new THREE.MeshStandardMaterial({
    color: '#e09f3e',
    emissive: '#d97706',
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.55,
  });
  mats.push(bodyMat, frameMat, handleMat, sealMat);

  // Briefcase hangs cleanly downward from hand grip (y <= 0 in Socket_HandR local space)
  const handleGeo = new THREE.BoxGeometry(0.12, 0.024, 0.026);
  geos.push(handleGeo);
  const handle = new THREE.Mesh(handleGeo, handleMat);
  handle.position.set(0, -0.008, 0.004);
  group.add(handle);

  const postGeo = new THREE.BoxGeometry(0.018, 0.036, 0.022);
  geos.push(postGeo);
  for (const sx of [-0.048, 0.048]) {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(sx, -0.03, 0.004);
    group.add(post);
  }

  const caseGeo = new THREE.BoxGeometry(0.42, 0.29, 0.092);
  geos.push(caseGeo);
  const caseMesh = new THREE.Mesh(caseGeo, bodyMat);
  caseMesh.position.set(0, -0.19, 0.004);
  group.add(caseMesh);

  // Brushed aluminum perimeter trim band & dual security latches
  const trimGeo = new THREE.BoxGeometry(0.432, 0.026, 0.098);
  geos.push(trimGeo);
  const trim = new THREE.Mesh(trimGeo, frameMat);
  trim.position.set(0, -0.056, 0.004);
  group.add(trim);

  const latchGeo = new THREE.BoxGeometry(0.038, 0.028, 0.104);
  geos.push(latchGeo);
  for (const sx of [-0.12, 0.12]) {
    const latch = new THREE.Mesh(latchGeo, sealMat);
    latch.position.set(sx, -0.056, 0.004);
    group.add(latch);
  }

  // Rotate slightly so flat side aligns naturally along actor's thigh when carried
  group.rotation.y = Math.PI * 0.5;

  return {
    group,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function buildUltimoTrenStationSet(castShadow: boolean): UltimoTrenSetHandle {
  const root = new THREE.Group();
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

  const concreteTex = createWetConcreteTexture();
  if (concreteTex) textures.push(concreteTex);
  const boardTex = createDepartureBoardTexture();
  if (boardTex) textures.push(boardTex);
  const shadowTex = createContactShadowTexture();
  if (shadowTex) textures.push(shadowTex);

  // Materials — rich matte/specular contrast for night station cinema
  const platformMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: concreteTex ? '#ffffff' : '#333b48',
      map: concreteTex ?? undefined,
      roughness: 0.48,
      metalness: 0.08,
    })
  );
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#4c5563', roughness: 0.65, metalness: 0.08, flatShading: true })
  );
  const tactileYellowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#d4a12a', roughness: 0.55, metalness: 0.06 })
  );
  const ballastMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.94, metalness: 0.02 })
  );
  const sleeperMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2c241e', roughness: 0.88, metalness: 0.04 })
  );
  const railSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#8f9cac', roughness: 0.28, metalness: 0.84 })
  );
  const darkIronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1a222f', roughness: 0.52, metalness: 0.64, flatShading: true })
  );
  const benchWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#5c3c28', roughness: 0.72, metalness: 0.06, flatShading: true })
  );
  const canopyGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4e6f96',
      roughness: 0.18,
      metalness: 0.22,
      transparent: true,
      opacity: 0.34,
    })
  );
  const amberBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe3a8',
      emissive: '#ffaa44',
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );

  // 1. Main Raised Commuter Platform (top surface strictly at y = 0.0, edge toward tracks at z = -1.65)
  const platformDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 0.9, 5.4)), platformMat);
  platformDeck.position.set(0, -0.45, 1.05);
  platformDeck.receiveShadow = true;
  root.add(platformDeck);

  // Beveled stone curb along platform trackside edge (no Z-fighting: sits cleanly at z=-1.68)
  const platformCurb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 0.12, 0.16)), curbMat);
  platformCurb.position.set(0, -0.04, -1.66);
  root.add(platformCurb);

  // Raised tactile yellow safety strip (offset +0.012 above platform surface so zero coplanar Z-fighting)
  const tactileStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(34, 0.014, 0.22)),
    tactileYellowMat
  );
  tactileStrip.position.set(0, 0.007, -1.36);
  tactileStrip.receiveShadow = true;
  root.add(tactileStrip);

  // Ground plane / gravel track bed below platform (y = -0.88)
  const trackBed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(110, 0.2, 24)), ballastMat);
  trackBed.position.set(0, -0.98, -7.2);
  root.add(trackBed);

  // 2. Twin Steel Railway Tracks (track center at z = -3.15, rail top at y = -0.76)
  const trackCenterZ = -3.15;
  const sleeperGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.1, 2.25));
  for (let x = -46; x <= 26; x += 0.72) {
    const sleeper = new THREE.Mesh(sleeperGeo, sleeperMat);
    sleeper.position.set(x, -0.85, trackCenterZ);
    root.add(sleeper);
  }
  for (const dz of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(92, 0.09, 0.075)), railSteelMat);
    rail.position.set(-10, -0.77, trackCenterZ + dz);
    root.add(rail);
  }

  // Opposite low platform & dark iron safety fence across the tracks for authentic station depth
  const oppPlatform = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(44, 0.9, 3.2)), curbMat);
  oppPlatform.position.set(-4, -0.45, -6.2);
  root.add(oppPlatform);

  // 3. Composite Steel & Glass Station Canopy (back row of H-columns at z = 2.65)
  const colPositions = [-7.5, -2.5, 2.5, 7.5];
  for (const cx of colPositions) {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 3.85, 0.2)), darkIronMat);
    col.position.set(cx, 1.925, 2.55);
    col.castShadow = castShadow;
    root.add(col);

    // Angled cantilever roof strut reaching out over the platform
    const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.16, 4.4)), darkIronMat);
    strut.position.set(cx, 3.72, 0.75);
    strut.rotation.x = 0.09;
    root.add(strut);

    // Diagonal brace
    const brace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.1, 1.35)), darkIronMat);
    brace.position.set(cx, 3.22, 1.98);
    brace.rotation.x = -0.68;
    root.add(brace);
  }

  // Longitudinal canopy fascia beams + tinted skylight roof
  const frontBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 0.22, 0.16)), darkIronMat);
  frontBeam.position.set(0, 3.52, -1.25);
  root.add(frontBeam);

  const rearBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 0.24, 0.18)), darkIronMat);
  rearBeam.position.set(0, 3.92, 2.55);
  root.add(rearBeam);

  const canopyRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19.6, 0.06, 4.15)), canopyGlassMat);
  canopyRoof.position.set(0, 3.74, 0.65);
  canopyRoof.rotation.x = 0.09;
  root.add(canopyRoof);

  // 4. Illuminated Hanging Digital Departure Board («ANDÉN 04 · 00:04 EXPRESO NORTE»)
  const boardGroup = new THREE.Group();
  boardGroup.position.set(0.0, 2.95, 0.62);
  const boardBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.56, 0.14)), darkIronMat);
  boardGroup.add(boardBody);
  const boardFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: boardTex ?? undefined,
      emissive: '#fbbf24',
      emissiveMap: boardTex ?? undefined,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  const boardFaceF = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.66, 0.48)), boardFaceMat);
  boardFaceF.position.set(0, 0, 0.075);
  boardGroup.add(boardFaceF);
  const boardFaceB = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.66, 0.48)), boardFaceMat);
  boardFaceB.position.set(0, 0, -0.075);
  boardFaceB.rotation.y = Math.PI;
  boardGroup.add(boardFaceB);
  for (const rx of [-0.62, 0.62]) {
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 8)), darkIronMat);
    rod.position.set(rx, 0.68, 0);
    boardGroup.add(rod);
  }
  root.add(boardGroup);

  // 5. Composite Cast-Iron Station Lamp Posts framing the actors cleanly (unobstructed center corridor!)
  const lampXs = [-5.2, -2.7, 2.8, 5.4];
  for (const lx of lampXs) {
    const lampGroup = new THREE.Group();
    lampGroup.position.set(lx, 0, 1.35);

    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 0.45, 8)), darkIronMat);
    plinth.position.y = 0.225;
    lampGroup.add(plinth);

    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.068, 2.95, 8)), darkIronMat);
    pole.position.y = 1.85;
    pole.castShadow = castShadow;
    lampGroup.add(pole);

    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.06, 0.65)), darkIronMat);
    arm.position.set(0, 3.24, -0.28);
    lampGroup.add(arm);

    const lanternHood = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.14, 6)), darkIronMat);
    lanternHood.position.set(0, 3.22, -0.58);
    lampGroup.add(lanternHood);

    const bulb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.18, 8)), amberBulbMat);
    bulb.position.set(0, 3.09, -0.58);
    lampGroup.add(bulb);

    root.add(lampGroup);
  }

  // 6. Composite Slatted Wooden Station Bench (placed behind actors at x=-1.95, z=1.18)
  const benchGroup = new THREE.Group();
  benchGroup.position.set(-1.95, 0, 1.12);
  for (const bx of [-0.62, 0.62]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.44, 0.44)), darkIronMat);
    leg.position.set(bx, 0.22, 0);
    benchGroup.add(leg);
    const backPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.5, 0.06)), darkIronMat);
    backPost.position.set(bx, 0.64, 0.2);
    backPost.rotation.x = -0.14;
    benchGroup.add(backPost);
  }
  for (let s = 0; s < 3; s++) {
    const seatSlat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.04, 0.12)), benchWoodMat);
    seatSlat.position.set(0, 0.46, -0.14 + s * 0.14);
    benchGroup.add(seatSlat);
  }
  for (let b = 0; b < 2; b++) {
    const backSlat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.12, 0.036)), benchWoodMat);
    backSlat.position.set(0, 0.64 + b * 0.15, 0.2 - b * 0.02);
    backSlat.rotation.x = -0.14;
    benchGroup.add(backSlat);
  }
  root.add(benchGroup);

  // 7. Animated Railway Signal Mast (amber -> emerald green at t = 38.0s)
  const signalGroup = new THREE.Group();
  signalGroup.position.set(4.8, -0.85, -4.65);
  const signalPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 4.1, 8)), darkIronMat);
  signalPole.position.y = 2.05;
  signalGroup.add(signalPole);
  const signalHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.72, 0.26)), darkIronMat);
  signalHead.position.set(0, 3.85, 0.12);
  signalGroup.add(signalHead);
  const signalLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffbe4f',
      emissive: '#f59e0b',
      emissiveIntensity: 2.6,
      roughness: 0.2,
    })
  );
  const signalLens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), signalLightMat);
  signalLens.position.set(0, 3.74, 0.24);
  signalGroup.add(signalLens);
  const signalPointLight = new THREE.PointLight('#f59e0b', 2.4, 8.5, 1.5);
  signalPointLight.position.set(0, 3.74, 0.45);
  signalGroup.add(signalPointLight);
  root.add(signalGroup);

  // 8. Distant Midnight City Skyline Silhouettes (eliminates floating-box void!)
  const skylineMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#0d1524', roughness: 0.92, metalness: 0.06 })
  );
  const windowLitMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#c49b5a' })
  );
  const buildings: readonly [number, number, number, number, number][] = [
    [-22, -16, 4.2, 11.5, 3.2],
    [-16.5, -18, 5.0, 16.0, 3.5],
    [-10.2, -15.5, 3.8, 9.5, 3.0],
    [-4.5, -19, 5.5, 19.0, 4.0],
    [2.4, -17, 4.4, 13.5, 3.2],
    [8.2, -18.5, 5.2, 17.5, 3.6],
    [14.8, -16, 4.8, 12.0, 3.2],
    [21.0, -17.5, 5.6, 15.0, 3.8],
  ];
  for (const [bx, bz, bw, bh, bd] of buildings) {
    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw, bh, bd)), skylineMat);
    tower.position.set(bx, bh * 0.5 - 1.2, bz);
    root.add(tower);
    // Tiny warm window accents
    for (let wy = 2.5; wy < bh - 1.8; wy += 2.2) {
      const winStrip = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(bw * 0.52, 0.22)),
        windowLitMat
      );
      winStrip.position.set(bx, wy, bz + bd * 0.5 + 0.03);
      root.add(winStrip);
    }
  }

  // 9. HERO COMPOSITE LOW-POLY EXPRESS TRAIN (Expreso Norte 00:04)
  // Oriented along +X (nose facing +X at local x = +9.0), sits cleanly on rails at z = -3.15, y = -0.76
  const trainGroup = new THREE.Group();
  trainGroup.position.set(-54, -0.76, trackCenterZ);

  const trainBodyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#d8e0eb', roughness: 0.34, metalness: 0.38, flatShading: true })
  );
  const trainStripeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#9f2a3b', roughness: 0.38, metalness: 0.25, flatShading: true })
  );
  const trainRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2b3444', roughness: 0.56, metalness: 0.45, flatShading: true })
  );
  const trainWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffefc2',
      emissive: '#ffbe66',
      emissiveIntensity: 1.55,
      roughness: 0.18,
    })
  );
  const trainGlassCabMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#111b2a', roughness: 0.14, metalness: 0.62 })
  );
  const headlightLensMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff8db',
      emissive: '#ffd27d',
      emissiveIntensity: 3.4,
      roughness: 0.1,
    })
  );

  // Locomotive + 2 Passenger Carriages (total length ~28 m)
  const carriageXs = [4.2, -5.2, -14.6];
  carriageXs.forEach((cx, idx) => {
    const isLoco = idx === 0;
    const carLen = isLoco ? 8.6 : 8.9;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(carLen, 2.72, 2.46)), trainBodyMat);
    body.position.set(cx, 1.72, 0);
    trainGroup.add(body);

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(carLen + 0.1, 0.36, 2.26)), trainRoofMat);
    roof.position.set(cx, 3.22, 0);
    trainGroup.add(roof);

    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(carLen + 0.04, 0.28, 2.5)), trainStripeMat);
    stripe.position.set(cx, 1.05, 0);
    trainGroup.add(stripe);

    const bogie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(carLen * 0.84, 0.42, 1.9)), darkIronMat);
    bogie.position.set(cx, 0.24, 0);
    trainGroup.add(bogie);

    // Warm illuminated carriage windows facing the platform (+Z)
    for (let wx = -3.1; wx <= 3.1; wx += 1.55) {
      if (isLoco && wx > 1.8) continue;
      if (idx === 1 && Math.abs(wx) < 0.9) continue; // boarding doorway bay!
      const win = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.15, 0.88)), trainWindowMat);
      win.position.set(cx + wx, 2.02, 1.245);
      trainGroup.add(win);
    }
  });

  // Illuminated boarding vestibule + sliding double doors on Carriage 1 (aligns with platform!)
  const vestibuleGlow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.5, 2.05)),
    trainWindowMat
  );
  vestibuleGlow.position.set(-5.2, 1.62, 1.21);
  trainGroup.add(vestibuleGlow);

  const doorPanelGeo = trackGeo(new THREE.BoxGeometry(0.68, 2.05, 0.07));
  const trainDoorL = new THREE.Mesh(doorPanelGeo, trainRoofMat);
  trainDoorL.position.set(-5.55, 1.62, 1.25);
  trainGroup.add(trainDoorL);

  const trainDoorR = new THREE.Mesh(doorPanelGeo, trainRoofMat);
  trainDoorR.position.set(-4.85, 1.62, 1.25);
  trainGroup.add(trainDoorR);

  // Aerodynamic sloped low-poly locomotive nose (+X end)
  const noseLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 1.32, 2.4)), trainBodyMat);
  noseLower.position.set(9.2, 1.04, 0);
  trainGroup.add(noseLower);

  const cabWindshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 1.22, 2.28)), trainGlassCabMat);
  cabWindshield.position.set(8.85, 2.24, 0);
  cabWindshield.rotation.z = -0.38;
  trainGroup.add(cabWindshield);

  // Twin golden headlights + volumetric light cones
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffe29a',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const beamGeo = trackGeo(new THREE.ConeGeometry(1.65, 9.5, 14, 1, true));
  beamGeo.rotateZ(Math.PI * 0.5);

  const createBeam = (dz: number) => {
    const lens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 10, 10)), headlightLensMat);
    lens.position.set(10.16, 1.05, dz);
    trainGroup.add(lens);

    const cone = new THREE.Mesh(beamGeo, beamMat);
    cone.position.set(14.8, 1.05, dz);
    trainGroup.add(cone);
    return cone;
  };
  const trainBeamL = createBeam(-0.72);
  const trainBeamR = createBeam(0.72);

  // Dynamic sweeping golden headlight PointLight mounted ahead of locomotive nose
  const trainHeadlightSpot = new THREE.PointLight('#ffd27d', 0, 18, 1.35);
  trainHeadlightSpot.position.set(11.4, 1.5, 1.6);
  trainGroup.add(trainHeadlightSpot);

  root.add(trainGroup);

  // 10. Subtle Animated Falling Rain Streaks (clean lightweight line-segment ribbons)
  const rainGroup = new THREE.Group();
  const rainMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#a8c8ef',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  const dropGeo = trackGeo(new THREE.BoxGeometry(0.008, 0.34, 0.008));
  const rainDrops: { mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; offset: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const drop = new THREE.Mesh(dropGeo, rainMat);
    const baseX = -7 + ((i * 1.93) % 14);
    const baseZ = -4.2 + ((i * 2.71) % 7.4);
    const speed = 5.4 + (i % 5) * 0.7;
    const offset = (i * 0.37) % 4.5;
    drop.position.set(baseX, 0.5 + offset, baseZ);
    drop.rotation.z = 0.09;
    rainGroup.add(drop);
    rainDrops.push({ mesh: drop, baseX, baseZ, speed, offset });
  }
  root.add(rainGroup);

  // 11. Soft Grounding Contact Shadow Discs under Elena & Daniel (y = 0.015, depthWrite = false)
  const shadowDiscMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined,
      color: shadowTex ? '#ffffff' : '#050810',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  const discGeo = trackGeo(new THREE.PlaneGeometry(0.72, 0.72));
  discGeo.rotateX(-Math.PI / 2);
  const elenaShadowDisc = new THREE.Mesh(discGeo, shadowDiscMat);
  elenaShadowDisc.position.set(-0.68, 0.015, -0.18);
  root.add(elenaShadowDisc);

  const danielShadowDisc = new THREE.Mesh(discGeo, shadowDiscMat);
  danielShadowDisc.position.set(0.64, 0.015, -0.18);
  root.add(danielShadowDisc);

  // 12. Cinematic Night Station Lighting Rig (Warm Sodium Key vs Cool Blue-Cyan Night Fill/Rim)
  const hemiLight = new THREE.HemisphereLight('#6f96c9', '#1d1a1a', 0.62);
  root.add(hemiLight);

  // Main warm sodium overhead key focused on Elena & Daniel's conversation zone
  const centerSodiumKey = new THREE.PointLight('#ffbe73', 4.6, 11.5, 1.35);
  centerSodiumKey.position.set(0.0, 3.05, 0.75);
  centerSodiumKey.castShadow = castShadow;
  if (castShadow) {
    centerSodiumKey.shadow.mapSize.set(1024, 1024);
    centerSodiumKey.shadow.bias = -0.0005;
  }
  root.add(centerSodiumKey);

  // Flanking sodium pools along platform
  const leftLampLight = new THREE.PointLight('#ffb15c', 3.1, 10.5, 1.45);
  leftLampLight.position.set(-4.6, 3.05, 0.75);
  root.add(leftLampLight);

  const rightLampLight = new THREE.PointLight('#ffb15c', 3.1, 10.5, 1.45);
  rightLampLight.position.set(4.6, 3.05, 0.75);
  root.add(rightLampLight);

  // Cool moonlight / city-sky rim light from across the tracks to sculpt jawlines, hair & shoulders!
  const coolRimDir = new THREE.DirectionalLight('#7db2e8', 1.15);
  coolRimDir.position.set(-4.5, 5.2, -6.5);
  root.add(coolRimDir);

  // Subtle front soft fill so facial planes & eyes read crisply in close-ups
  const faceFillLight = new THREE.DirectionalLight('#d6e2f2', 0.68);
  faceFillLight.position.set(1.2, 2.4, 4.8);
  root.add(faceFillLight);

  return {
    root,
    trainGroup,
    trainDoorL,
    trainDoorR,
    trainHeadlightSpot,
    trainBeamL,
    trainBeamR,
    signalLightMat,
    signalPointLight,
    rainGroup,
    elenaShadowDisc,
    danielShadowDisc,
    updateDynamicState: ({
      timeSec,
      trainX,
      headlightIntensity,
      doorsOpenWeight,
      signalGreen,
      rainEnabled,
      elenaPos,
      danielPos,
    }) => {
      trainGroup.position.x = trainX;

      // Slide carriage double doors open smoothly once Express Train stops
      trainDoorL.position.x = -5.55 - doorsOpenWeight * 0.54;
      trainDoorR.position.x = -4.85 + doorsOpenWeight * 0.54;

      // Golden headlight sweep intensity & volumetric beam visibility
      trainHeadlightSpot.intensity = headlightIntensity * 8.5;
      trainBeamL.visible = headlightIntensity > 0.04;
      trainBeamR.visible = headlightIntensity > 0.04;
      beamMat.opacity = 0.04 + headlightIntensity * 0.16;

      // Signal beacon switch: amber -> bright emerald green
      if (signalGreen) {
        signalLightMat.color.set('#5ef2b6');
        signalLightMat.emissive.set('#10b981');
        signalLightMat.emissiveIntensity = 3.2;
        signalPointLight.color.set('#10b981');
        signalPointLight.intensity = 3.6;
      } else {
        signalLightMat.color.set('#ffbe4f');
        signalLightMat.emissive.set('#f59e0b');
        signalLightMat.emissiveIntensity = 2.4;
        signalPointLight.color.set('#f59e0b');
        signalPointLight.intensity = 2.2;
      }

      // Deterministic rain fall animation
      rainGroup.visible = rainEnabled;
      if (rainEnabled) {
        for (let i = 0; i < rainDrops.length; i++) {
          const d = rainDrops[i]!;
          const y = 4.4 - ((timeSec * d.speed + d.offset) % 4.4);
          d.mesh.position.set(d.baseX - y * 0.08, y, d.baseZ);
        }
      }

      // Grounded contact shadows directly under Elena & Daniel
      elenaShadowDisc.position.set(elenaPos[0], 0.015, elenaPos[2]);
      danielShadowDisc.position.set(danielPos[0], 0.015, danielPos[2]);
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
