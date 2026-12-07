/**
 * INDUSTRIAL WAREHOUSE 3D SET BUILDER — «El último golpe»
 * Pedro Unified Studio — Reusable Cinematic Scenario
 *
 * Nave industrial abandonada con dirección artística stylized low-poly cinematográfica:
 * - Piso de concreto procedural con juntas de dilatación, polvo y desgaste (CanvasTexture).
 * - Muros de ladrillo envejecido, zócalo de hormigón y lámina acanalada superior.
 * - Ventanales altos (clerestory) con haces volumétricos cálidos de atardecer industrial.
 * - Vigas de acero estructurales (I-beams), cerchas de techo y lámparas colgantes oscilantes.
 * - Portón metálico de salida parcialmente entreabierto con resplandor exterior cálido.
 * - Caja protagonista de chamarra + chamarra doblada togglable (`foldedJacketMesh`) +
 *   utilería dinámica sincronizada 1:1 con World Physics 1.0 (cajas de madera, silla plegable,
 *   mesa de taller, bidones metálicos, caja de herramientas).
 * - Cero contornos negros, iluminación dramática cálida/fría y recursos completamente desechables.
 */

import * as THREE from 'three';
import type { WorldPhysicsBodyDef, WorldPhysicsBodyState } from '../../physics/worldPhysics';

export interface WarehouseSetHandle {
  root: THREE.Group;
  dynamicMeshes: Map<string, THREE.Object3D>;
  foldedJacketOnCrate: THREE.Group;
  pendantLamps: THREE.Group[];
  sunbeamMeshes: THREE.Mesh[];
  heroCratePos: [number, number, number];
  exitDoorPos: [number, number, number];
  updateAtmosphere: (timeSec: number) => void;
  applyPhysicsSnapshot: (bodies: Record<string, WorldPhysicsBodyState>) => void;
  dispose: () => void;
}

function createConcreteFloorTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base warm-cool dusty industrial concrete
  ctx.fillStyle = '#5c5f63';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tonal patches (concrete wear & dust)
  for (let i = 0; i < 240; i++) {
    const x = ((i * 73) % 512);
    const y = ((i * 137) % 512);
    const r = 18 + (i % 46);
    const bright = i % 2 === 0 ? 'rgba(136, 130, 118, 0.08)' : 'rgba(42, 46, 52, 0.1)';
    ctx.fillStyle = bright;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expansion concrete slab seams
  ctx.strokeStyle = 'rgba(30, 34, 38, 0.48)';
  ctx.lineWidth = 3;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  // Subtle safety-yellow faded floor zone strip
  ctx.fillStyle = 'rgba(205, 162, 66, 0.22)';
  ctx.fillRect(0, 246, 512, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWarehouseWallTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Upper corrugated dusty plaster / lower weathered brick
  ctx.fillStyle = '#4e555e';
  ctx.fillRect(0, 0, 512, 220);

  // Corrugated vertical ribs in upper half
  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, 0, 8, 220);
  }

  // Lower industrial aged brick & concrete dado
  ctx.fillStyle = '#5c4c45';
  ctx.fillRect(0, 220, 512, 292);

  for (let row = 0; row < 16; row++) {
    const y = 224 + row * 18;
    const offset = (row % 2) * 24;
    for (let col = -1; col < 12; col++) {
      const x = col * 48 + offset;
      const shade = ((row * 7 + col * 13) & 3) * 7;
      ctx.fillStyle = `rgb(${94 + shade}, ${74 + shade}, ${66 + shade})`;
      ctx.fillRect(x + 2, y + 2, 44, 14);
    }
  }

  // Concrete wainscot trim
  ctx.fillStyle = '#43484f';
  ctx.fillRect(0, 212, 512, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodCrateTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#9c754b';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal planks
  for (let i = 0; i < 6; i++) {
    const y = i * 42;
    ctx.fillStyle = i % 2 === 0 ? '#a37b50' : '#8e6942';
    ctx.fillRect(0, y, 256, 40);
    ctx.fillStyle = 'rgba(42, 26, 12, 0.45)';
    ctx.fillRect(0, y + 40, 256, 2);
  }

  // Framing border & diagonal brace
  ctx.strokeStyle = '#755331';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 234, 234);

  ctx.strokeStyle = '#805c38';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.lineTo(234, 234);
  ctx.stroke();

  // Subtle industrial stencil stripe
  ctx.fillStyle = 'rgba(35, 30, 24, 0.32)';
  ctx.fillRect(36, 48, 72, 10);
  ctx.fillRect(36, 64, 48, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a stylized composite wooden crate (planks + corner braces + metal corner clips).
 */
function buildCrateMesh(
  halfExtents: [number, number, number],
  woodMat: THREE.Material,
  frameMat: THREE.Material,
  metalMat: THREE.Material,
  disposables: { dispose: () => void }[],
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const [hx, hy, hz] = halfExtents;
  const wx = hx * 2;
  const wy = hy * 2;
  const wz = hz * 2;

  const coreGeo = new THREE.BoxGeometry(wx * 0.94, wy * 0.94, wz * 0.94);
  disposables.push(coreGeo);
  const core = new THREE.Mesh(coreGeo, woodMat);
  core.castShadow = castShadow;
  core.receiveShadow = true;
  g.add(core);

  // Outer frame rails (top/bottom rims)
  const rimGeo = new THREE.BoxGeometry(wx, wy * 0.14, wz);
  disposables.push(rimGeo);
  const topRim = new THREE.Mesh(rimGeo, frameMat);
  topRim.position.y = hy - wy * 0.07;
  topRim.castShadow = castShadow;
  topRim.receiveShadow = true;
  const botRim = new THREE.Mesh(rimGeo, frameMat);
  botRim.position.y = -hy + wy * 0.07;
  botRim.receiveShadow = true;
  g.add(topRim, botRim);

  // 4 vertical corner posts with small dark metal brackets
  const postGeo = new THREE.BoxGeometry(wx * 0.12, wy, wz * 0.12);
  const clipGeo = new THREE.BoxGeometry(wx * 0.14, wy * 0.16, wz * 0.14);
  disposables.push(postGeo, clipGeo);
  const signs: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of signs) {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(sx * (hx - wx * 0.06), 0, sz * (hz - wz * 0.06));
    g.add(post);
    const clip = new THREE.Mesh(clipGeo, metalMat);
    clip.position.set(sx * (hx - wx * 0.06), hy - wy * 0.08, sz * (hz - wz * 0.06));
    g.add(clip);
  }
  return g;
}

/**
 * Builds a composite metal folding chair (seat + backrest + 4 angled tubular legs + cross brace).
 */
function buildFoldingChairMesh(
  halfExtents: [number, number, number],
  metalMat: THREE.Material,
  seatMat: THREE.Material,
  disposables: { dispose: () => void }[],
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const [hx, hy, hz] = halfExtents;

  const seatGeo = new THREE.BoxGeometry(hx * 1.85, 0.045, hz * 1.75);
  const backGeo = new THREE.BoxGeometry(hx * 1.82, hy * 0.56, 0.04);
  const legGeo = new THREE.CylinderGeometry(0.018, 0.018, hy * 1.12, 8);
  const postGeo = new THREE.CylinderGeometry(0.018, 0.018, hy * 1.92, 8);
  disposables.push(seatGeo, backGeo, legGeo, postGeo);

  const seat = new THREE.Mesh(seatGeo, seatMat);
  seat.position.set(0, -hy * 0.04, 0.02);
  seat.castShadow = castShadow;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(backGeo, seatMat);
  back.position.set(0, hy * 0.64, -hz * 0.78);
  back.rotation.x = -0.1;
  back.castShadow = castShadow;
  g.add(back);

  // Front legs & rear full-height backrest rails
  for (const sx of [-1, 1]) {
    const fLeg = new THREE.Mesh(legGeo, metalMat);
    fLeg.position.set(sx * (hx * 0.8), -hy * 0.48, hz * 0.68);
    fLeg.rotation.x = -0.14;
    g.add(fLeg);

    const rPost = new THREE.Mesh(postGeo, metalMat);
    rPost.position.set(sx * (hx * 0.8), -hy * 0.04, -hz * 0.72);
    rPost.rotation.x = 0.08;
    g.add(rPost);
  }
  return g;
}

/**
 * Builds a heavy industrial workshop table (thick top + steel frame + 4 legs + lower shelf).
 */
function buildWorkshopTableMesh(
  halfExtents: [number, number, number],
  woodMat: THREE.Material,
  steelMat: THREE.Material,
  disposables: { dispose: () => void }[],
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const [hx, hy, hz] = halfExtents;

  const topGeo = new THREE.BoxGeometry(hx * 2, 0.075, hz * 2);
  const shelfGeo = new THREE.BoxGeometry(hx * 1.84, 0.04, hz * 1.78);
  const legGeo = new THREE.BoxGeometry(0.065, hy * 1.94, 0.065);
  disposables.push(topGeo, shelfGeo, legGeo);

  const top = new THREE.Mesh(topGeo, woodMat);
  top.position.y = hy - 0.038;
  top.castShadow = castShadow;
  top.receiveShadow = true;
  g.add(top);

  const shelf = new THREE.Mesh(shelfGeo, steelMat);
  shelf.position.y = -hy * 0.42;
  shelf.receiveShadow = true;
  g.add(shelf);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, steelMat);
      leg.position.set(sx * (hx - 0.06), -0.02, sz * (hz - 0.06));
      leg.castShadow = castShadow;
      g.add(leg);
    }
  }
  return g;
}

/**
 * Builds a ribbed industrial metal drum (barrel).
 */
function buildMetalDrumMesh(
  halfExtents: [number, number, number],
  drumMat: THREE.Material,
  ribMat: THREE.Material,
  disposables: { dispose: () => void }[],
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const [hx, hy] = halfExtents;
  const bodyGeo = new THREE.CylinderGeometry(hx * 0.96, hx * 0.96, hy * 2, 16);
  const ribGeo = new THREE.TorusGeometry(hx * 0.98, 0.018, 6, 18);
  disposables.push(bodyGeo, ribGeo);

  const body = new THREE.Mesh(bodyGeo, drumMat);
  body.castShadow = castShadow;
  body.receiveShadow = true;
  g.add(body);

  for (const y of [-hy * 0.92, -hy * 0.32, hy * 0.32, hy * 0.92]) {
    const rib = new THREE.Mesh(ribGeo, ribMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = y;
    g.add(rib);
  }
  return g;
}

/**
 * Builds Mateo's folded denim/field jacket resting on top of the hero wooden crate.
 */
function buildFoldedJacketMesh(
  disposables: { dispose: () => void }[],
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const jacketMat = new THREE.MeshStandardMaterial({
    color: '#2e3e4f',
    roughness: 0.78,
    metalness: 0.04,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: '#212d3a',
    roughness: 0.85,
    metalness: 0.02,
  });
  const zipMat = new THREE.MeshStandardMaterial({
    color: '#b89f74',
    roughness: 0.35,
    metalness: 0.72,
  });
  disposables.push(jacketMat, collarMat, zipMat);

  const baseGeo = new THREE.BoxGeometry(0.46, 0.11, 0.36);
  const sleeveGeo = new THREE.BoxGeometry(0.38, 0.075, 0.15);
  const collarGeo = new THREE.BoxGeometry(0.24, 0.06, 0.14);
  const zipGeo = new THREE.BoxGeometry(0.022, 0.115, 0.32);
  disposables.push(baseGeo, sleeveGeo, collarGeo, zipGeo);

  const base = new THREE.Mesh(baseGeo, jacketMat);
  base.position.y = 0.055;
  base.castShadow = castShadow;
  base.receiveShadow = true;
  g.add(base);

  const sleeve = new THREE.Mesh(sleeveGeo, jacketMat);
  sleeve.position.set(0.03, 0.125, -0.02);
  sleeve.rotation.y = 0.18;
  sleeve.castShadow = castShadow;
  g.add(sleeve);

  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.set(-0.08, 0.13, 0.1);
  collar.rotation.y = -0.22;
  g.add(collar);

  const zip = new THREE.Mesh(zipGeo, zipMat);
  zip.position.set(0, 0.06, 0);
  g.add(zip);

  return g;
}

/**
 * Builds the complete Abandoned Industrial Warehouse 3D Set for «El último golpe» and reusable scenes.
 */
export function buildIndustrialWarehouseSet(params: {
  dynamicBodyDefs: readonly WorldPhysicsBodyDef[];
  castShadow?: boolean;
}): WarehouseSetHandle {
  const castShadow = params.castShadow ?? true;
  const root = new THREE.Group();
  root.name = 'IndustrialWarehouseSet';

  const disposables: { dispose: () => void }[] = [];
  const dynamicMeshes = new Map<string, THREE.Object3D>();
  const pendantLamps: THREE.Group[] = [];
  const sunbeamMeshes: THREE.Mesh[] = [];

  const floorTex = createConcreteFloorTexture();
  const wallTex = createWarehouseWallTexture();
  const crateTex = createWoodCrateTexture();
  if (floorTex) disposables.push(floorTex);
  if (wallTex) disposables.push(wallTex);
  if (crateTex) disposables.push(crateTex);

  const makeMat = (opts: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(opts);
    disposables.push(m);
    return m;
  };

  const floorMat = makeMat({
    color: floorTex ? '#ffffff' : '#5c6066',
    ...(floorTex ? { map: floorTex } : {}),
    roughness: 0.88,
    metalness: 0.04,
  });
  const wallMat = makeMat({
    color: wallTex ? '#ffffff' : '#564d49',
    ...(wallTex ? { map: wallTex } : {}),
    roughness: 0.9,
    metalness: 0.05,
  });
  const roofMat = makeMat({ color: '#2b3038', roughness: 0.82, metalness: 0.25 });
  const steelMat = makeMat({ color: '#3b424c', roughness: 0.48, metalness: 0.62 });
  const rustSteelMat = makeMat({ color: '#5c463c', roughness: 0.72, metalness: 0.42 });
  const woodCrateMat = makeMat({
    color: crateTex ? '#ffffff' : '#9c754b',
    ...(crateTex ? { map: crateTex } : {}),
    roughness: 0.82,
    metalness: 0.02,
  });
  const woodFrameMat = makeMat({ color: '#785736', roughness: 0.86, metalness: 0.02 });
  const chairSeatMat = makeMat({ color: '#455568', roughness: 0.64, metalness: 0.22 });
  const drumBlueMat = makeMat({ color: '#39556e', roughness: 0.46, metalness: 0.48 });
  const drumRustMat = makeMat({ color: '#7d4a34', roughness: 0.62, metalness: 0.36 });
  const windowGlowMat = new THREE.MeshBasicMaterial({ color: '#ffd99c' });
  const shutterMat = makeMat({ color: '#47505c', roughness: 0.56, metalness: 0.52 });
  const lampShadeMat = makeMat({ color: '#2c333b', roughness: 0.45, metalness: 0.65 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: '#ffdf9e' });
  disposables.push(windowGlowMat, lampBulbMat);

  // ── 1. FLOOR & WALLS (16m x 14m x 6.4m) ──
  const W = 16;
  const D = 14;
  const H = 6.4;

  const floorGeo = new THREE.PlaneGeometry(W, D);
  disposables.push(floorGeo);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const backWallGeo = new THREE.PlaneGeometry(W, H);
  const sideWallGeo = new THREE.PlaneGeometry(D, H);
  const ceilingGeo = new THREE.PlaneGeometry(W, D);
  disposables.push(backWallGeo, sideWallGeo, ceilingGeo);

  const backWall = new THREE.Mesh(backWallGeo, wallMat);
  backWall.position.set(0, H * 0.5, -D * 0.5);
  backWall.receiveShadow = true;
  root.add(backWall);

  const frontWall = new THREE.Mesh(backWallGeo, wallMat);
  frontWall.position.set(0, H * 0.5, D * 0.5);
  frontWall.rotation.y = Math.PI;
  root.add(frontWall);

  const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
  leftWall.position.set(-W * 0.5, H * 0.5, 0);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
  rightWall.position.set(W * 0.5, H * 0.5, 0);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.receiveShadow = true;
  root.add(rightWall);

  const ceiling = new THREE.Mesh(ceilingGeo, roofMat);
  ceiling.position.set(0, H, 0);
  ceiling.rotation.x = Math.PI / 2;
  root.add(ceiling);

  // ── 2. STEEL I-BEAM COLUMNS & OVERHEAD TRUSSES ──
  const colGeo = new THREE.BoxGeometry(0.32, H, 0.32);
  const flangeGeo = new THREE.BoxGeometry(0.42, H, 0.08);
  const beamGeo = new THREE.BoxGeometry(W - 0.4, 0.34, 0.28);
  const diagGeo = new THREE.BoxGeometry(1.6, 0.14, 0.14);
  disposables.push(colGeo, flangeGeo, beamGeo, diagGeo);

  for (const z of [-4.6, 0, 4.6]) {
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, steelMat);
      col.position.set(sx * (W * 0.5 - 0.25), H * 0.5, z);
      col.castShadow = castShadow;
      col.receiveShadow = true;
      root.add(col);

      const fl = new THREE.Mesh(flangeGeo, rustSteelMat);
      fl.position.set(sx * (W * 0.5 - 0.42), H * 0.5, z);
      root.add(fl);
    }

    const crossBeam = new THREE.Mesh(beamGeo, steelMat);
    crossBeam.position.set(0, H - 0.55, z);
    root.add(crossBeam);

    // Knee braces
    for (const sx of [-1, 1]) {
      const brace = new THREE.Mesh(diagGeo, rustSteelMat);
      brace.position.set(sx * (W * 0.5 - 0.95), H - 1.18, z);
      brace.rotation.z = sx * 0.72;
      root.add(brace);
    }
  }

  // ── 3. CLERESTORY INDUSTRIAL WINDOWS + VOLUMETRIC GOLDEN SUNBEAMS ──
  const winFrameGeo = new THREE.BoxGeometry(0.14, 1.55, 2.5);
  const winPaneGeo = new THREE.PlaneGeometry(2.3, 1.35);
  const mullionGeo = new THREE.BoxGeometry(0.16, 1.45, 0.07);
  const beamConeGeo = new THREE.ConeGeometry(1.55, 7.6, 10, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#ffd89a',
    transparent: true,
    opacity: 0.068,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(winFrameGeo, winPaneGeo, mullionGeo, beamConeGeo, beamMat);

  for (const z of [-3.4, 0.2, 3.6]) {
    const wf = new THREE.Mesh(winFrameGeo, steelMat);
    wf.position.set(-W * 0.5 + 0.08, 4.75, z);
    root.add(wf);

    const wp = new THREE.Mesh(winPaneGeo, windowGlowMat);
    wp.position.set(-W * 0.5 + 0.16, 4.75, z);
    wp.rotation.y = Math.PI / 2;
    root.add(wp);

    for (const dz of [-0.65, 0, 0.65]) {
      const mul = new THREE.Mesh(mullionGeo, steelMat);
      mul.position.set(-W * 0.5 + 0.17, 4.75, z + dz);
      root.add(mul);
    }

    // Slanted warm golden sunbeam cutting into warehouse air
    const shaft = new THREE.Mesh(beamConeGeo, beamMat);
    shaft.position.set(-W * 0.5 + 3.2, 2.35, z);
    shaft.rotation.z = -0.68;
    root.add(shaft);
    sunbeamMeshes.push(shaft);
  }

  // ── 4. EXIT SHUTTER DOOR (Back wall right — for Scene 05 walk-out toward tacos!) ──
  const exitDoorPos: [number, number, number] = [3.9, 0, -D * 0.5 + 0.15];
  const doorFrameGeo = new THREE.BoxGeometry(3.2, 3.6, 0.24);
  const doorGlowGeo = new THREE.PlaneGeometry(2.75, 3.3);
  const shutterSlatGeo = new THREE.BoxGeometry(2.85, 1.05, 0.16);
  disposables.push(doorFrameGeo, doorGlowGeo, shutterSlatGeo);

  const doorFrame = new THREE.Mesh(doorFrameGeo, steelMat);
  doorFrame.position.set(exitDoorPos[0], 1.8, -D * 0.5 + 0.08);
  root.add(doorFrame);

  // Warm late-afternoon exterior light spilling through open warehouse exit
  const doorExteriorMat = new THREE.MeshBasicMaterial({ color: '#ffdfa8' });
  disposables.push(doorExteriorMat);
  const doorGlow = new THREE.Mesh(doorGlowGeo, doorExteriorMat);
  doorGlow.position.set(exitDoorPos[0], 1.65, -D * 0.5 + 0.22);
  root.add(doorGlow);

  // Half-raised corrugated shutter above exit
  const shutterTop = new THREE.Mesh(shutterSlatGeo, shutterMat);
  shutterTop.position.set(exitDoorPos[0], 3.05, -D * 0.5 + 0.26);
  root.add(shutterTop);

  // ── 5. HANGING INDUSTRIAL PENDANT LAMPS (Subtle sway) ──
  const cordGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.55, 6);
  const shadeGeo = new THREE.ConeGeometry(0.36, 0.24, 12, 1, true);
  const bulbGeo = new THREE.SphereGeometry(0.085, 8, 8);
  disposables.push(cordGeo, shadeGeo, bulbGeo);

  for (const [lx, lz] of [
    [-2.4, -0.5],
    [2.1, -0.5],
    [0.0, -3.5],
  ] as [number, number][]) {
    const lampPivot = new THREE.Group();
    lampPivot.position.set(lx, H - 0.55, lz);
    const cord = new THREE.Mesh(cordGeo, steelMat);
    cord.position.y = -0.78;
    const shade = new THREE.Mesh(shadeGeo, lampShadeMat);
    shade.position.y = -1.58;
    const bulb = new THREE.Mesh(bulbGeo, lampBulbMat);
    bulb.position.y = -1.65;
    lampPivot.add(cord, shade, bulb);
    root.add(lampPivot);
    pendantLamps.push(lampPivot);
  }

  // ── 6. STATIC BACKGROUND SET DRESSING (Pallets, Shelving, Pipes, Backdrop Crates) ──
  const palletGeo = new THREE.BoxGeometry(1.25, 0.12, 1.05);
  const shelfPostGeo = new THREE.BoxGeometry(0.07, 2.7, 0.07);
  const shelfPlateGeo = new THREE.BoxGeometry(2.4, 0.06, 0.72);
  disposables.push(palletGeo, shelfPostGeo, shelfPlateGeo);

  // Background industrial shelving unit on back-left wall
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-4.3, 0, -5.8);
  for (const sx of [-1.15, 1.15]) {
    for (const sz of [-0.32, 0.32]) {
      const sp = new THREE.Mesh(shelfPostGeo, rustSteelMat);
      sp.position.set(sx, 1.35, sz);
      shelfGroup.add(sp);
    }
  }
  for (const sy of [0.35, 1.15, 1.95, 2.65]) {
    const pl = new THREE.Mesh(shelfPlateGeo, steelMat);
    pl.position.y = sy;
    shelfGroup.add(pl);
  }
  // Small static boxes on top shelves
  const bgBox1 = buildCrateMesh([0.28, 0.24, 0.26], woodCrateMat, woodFrameMat, steelMat, disposables, false);
  bgBox1.position.set(-0.55, 1.44, 0);
  const bgBox2 = buildCrateMesh([0.32, 0.28, 0.28], woodCrateMat, woodFrameMat, steelMat, disposables, false);
  bgBox2.position.set(0.45, 2.26, 0);
  shelfGroup.add(bgBox1, bgBox2);
  root.add(shelfGroup);

  // Stacked pallets near left wall
  for (let i = 0; i < 3; i++) {
    const pal = new THREE.Mesh(palletGeo, woodFrameMat);
    pal.position.set(-5.8, 0.06 + i * 0.13, 1.8);
    pal.rotation.y = 0.06 * i;
    pal.receiveShadow = true;
    root.add(pal);
  }

  // Hero stationary wooden crate where Mateo places his jacket in Scene 01 & picks it up in Scene 05
  const heroCratePos: [number, number, number] = [-3.05, 0.42, 0.78];
  const heroCrate = buildCrateMesh([0.44, 0.42, 0.44], woodCrateMat, woodFrameMat, steelMat, disposables, castShadow);
  heroCrate.position.set(...heroCratePos);
  heroCrate.rotation.y = 0.18;
  root.add(heroCrate);

  const foldedJacketOnCrate = buildFoldedJacketMesh(disposables, castShadow);
  foldedJacketOnCrate.position.set(heroCratePos[0], heroCratePos[1] * 2 + 0.01, heroCratePos[2]);
  foldedJacketOnCrate.rotation.y = 0.24;
  foldedJacketOnCrate.visible = false; // Appears at t=12.2s when Mateo places it down!
  root.add(foldedJacketOnCrate);

  // Scene 05 sitting backrest crates (anchored behind where Mateo & Bruno slump exhausted)
  const restCrateA = buildCrateMesh([0.52, 0.46, 0.48], woodCrateMat, woodFrameMat, steelMat, disposables, castShadow);
  restCrateA.position.set(-0.82, 0.46, -2.55);
  restCrateA.rotation.y = 0.08;
  const restCrateB = buildCrateMesh([0.52, 0.46, 0.48], woodCrateMat, woodFrameMat, steelMat, disposables, castShadow);
  restCrateB.position.set(0.82, 0.46, -2.55);
  restCrateB.rotation.y = -0.1;
  root.add(restCrateA, restCrateB);

  // ── 7. DYNAMIC PHYSICS PROPS (1:1 mapped to World Physics 1.0 body IDs) ──
  for (const def of params.dynamicBodyDefs) {
    let obj: THREE.Object3D;
    if (def.propType === 'chair_folding') {
      obj = buildFoldingChairMesh(def.halfExtents, steelMat, chairSeatMat, disposables, castShadow);
    } else if (def.propType === 'table_workshop') {
      obj = buildWorkshopTableMesh(def.halfExtents, woodFrameMat, steelMat, disposables, castShadow);
    } else if (def.propType === 'drum_metal') {
      obj = buildMetalDrumMesh(
        def.halfExtents,
        def.id.includes('2') ? drumRustMat : drumBlueMat,
        steelMat,
        disposables,
        castShadow
      );
    } else if (def.propType === 'toolbox') {
      const tbMat = makeMat({ color: '#9c362c', roughness: 0.44, metalness: 0.55 });
      const tbGeo = new THREE.BoxGeometry(def.halfExtents[0] * 2, def.halfExtents[1] * 2, def.halfExtents[2] * 2);
      const handleGeo = new THREE.BoxGeometry(def.halfExtents[0] * 0.9, 0.04, 0.04);
      disposables.push(tbGeo, handleGeo);
      const tbGroup = new THREE.Group();
      const tbMesh = new THREE.Mesh(tbGeo, tbMat);
      tbMesh.castShadow = castShadow;
      const tbHandle = new THREE.Mesh(handleGeo, steelMat);
      tbHandle.position.y = def.halfExtents[1] + 0.025;
      tbGroup.add(tbMesh, tbHandle);
      obj = tbGroup;
    } else {
      obj = buildCrateMesh(def.halfExtents, woodCrateMat, woodFrameMat, steelMat, disposables, castShadow);
    }

    obj.position.set(...def.initialPosition);
    obj.rotation.set(...def.initialRotation);
    obj.userData.physicsBodyId = def.id;
    root.add(obj);
    dynamicMeshes.set(def.id, obj);
  }

  return {
    root,
    dynamicMeshes,
    foldedJacketOnCrate,
    pendantLamps,
    sunbeamMeshes,
    heroCratePos,
    exitDoorPos,
    updateAtmosphere: (timeSec: number) => {
      for (let i = 0; i < pendantLamps.length; i++) {
        const lamp = pendantLamps[i]!;
        lamp.rotation.z = Math.sin(timeSec * 0.95 + i * 1.4) * 0.045;
        lamp.rotation.x = Math.cos(timeSec * 0.72 + i * 2.1) * 0.022;
      }
    },
    applyPhysicsSnapshot: (bodies: Record<string, WorldPhysicsBodyState>) => {
      for (const [id, mesh] of dynamicMeshes) {
        const st = bodies[id];
        if (!st) continue;
        mesh.position.set(st.position[0], st.position[1], st.position[2]);
        mesh.rotation.set(st.rotation[0], st.rotation[1], st.rotation[2]);
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
