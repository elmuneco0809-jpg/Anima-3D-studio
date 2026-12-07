/**
 * «Plática antes de entrar» — set exterior low poly: fachada cálida con puerta (se abre), toldo, letrero,
 * faroles, ventanas iluminadas, banca de madera, macetas, banqueta, guirnalda de focos y calle.
 * Luz de atardecer (sol cálido bajo + relleno frío + faroles). Pocas piezas: legible en móvil y barato en GPU.
 */
import * as THREE from 'three';

export interface EntradaCalidaSetHandle {
  root: THREE.Group;
  /** Puerta: 0 cerrada … 1 abierta. */
  setDoorOpen: (u: number) => void;
  /** Posición mundial de la manija (para IK de la mano). */
  doorHandleWorld: THREE.Vector3;
  /** Asiento de la banca (centro, altura) en coordenadas mundiales. */
  benchSeat: { x: number; z: number; height: number; yaw: number };
  doorCenter: THREE.Vector3;
  update: (tSec: number) => void;
  dispose: () => void;
}

export const ENTRADA_LAYOUT = {
  facadeZ: -2.3,
  door: { x: 0, width: 1.1, height: 2.2 },
  bench: { x: -1.85, z: -1.72, height: 0.46, yaw: 0 },
} as const;

/** Apertura máxima de la hoja (rad). La puerta abre hacia DENTRO con bisagra a la derecha (vista desde la calle). */
export const ENTRADA_DOOR_MAX_RAD = 1.5;
const DOOR_HANDLE_LOCAL = { x: -(ENTRADA_LAYOUT.door.width - 0.12), y: 1.02, z: 0.07 };

/**
 * Posición mundial de la manija (cara de la calle) para una apertura u∈[0,1], con un despegue opcional a lo largo
 * de la normal de la hoja (para colocar la palma sobre la manija). Función pura: la usa la producción para el IK de
 * la mano y coincide exactamente con la geometría del set.
 */
export function entradaDoorHandleWorld(u: number, standoff = 0): [number, number, number] {
  const th = -Math.max(0, Math.min(1, u)) * ENTRADA_DOOR_MAX_RAD;
  const c = Math.cos(th);
  const sn = Math.sin(th);
  const lx = DOOR_HANDLE_LOCAL.x;
  const lz = DOOR_HANDLE_LOCAL.z + standoff;
  return [ENTRADA_LAYOUT.door.width / 2 + lx * c + lz * sn, DOOR_HANDLE_LOCAL.y, ENTRADA_LAYOUT.facadeZ + 0.02 - lx * sn + lz * c];
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildEntradaCalidaSet(castShadow: boolean): EntradaCalidaSetHandle {
  const root = new THREE.Group();
  root.name = 'EntradaCalidaSet';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const mat = (p: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, flatShading: true, ...p });
    mats.push(m);
    return m;
  };
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
    const g = new THREE.BoxGeometry(w, h, d);
    geos.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = castShadow;
    parent.add(mesh);
    return mesh;
  };
  const F = ENTRADA_LAYOUT.facadeZ;

  // ── Suelo: banqueta de losetas + guarnición + calle ──
  const tileTex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#cbbfb0';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(90,70,55,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
    for (let k = 0; k < 60; k++) {
      ctx.fillStyle = `rgba(120,100,80,${0.03 + Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 6, 6);
    }
  });
  if (tileTex) {
    tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
    tileTex.repeat.set(9, 3.5);
    texs.push(tileTex);
  }
  const sidewalk = box(18, 0.1, 5.2, mat({ color: tileTex ? '#ffffff' : '#cbbfb0', map: tileTex ?? undefined, flatShading: false }), 0, -0.05, F + 2.6);
  sidewalk.name = 'Banqueta';
  box(18, 0.16, 0.22, mat({ color: '#9b958d' }), 0, 0.0, F + 5.25);
  box(18, 0.08, 8, mat({ color: '#3f3d44', roughness: 0.95 }), 0, -0.12, F + 9.3);
  for (let i = -4; i <= 4; i++) box(0.9, 0.01, 0.14, mat({ color: '#e8dfc8' }), i * 2.1, -0.07, F + 8.2);

  // ── Fachada principal + vecinas ──
  const stucco = mat({ color: '#d9a066' });
  // Fachada con VANO real para la puerta (antes era un bloque sólido: al abrir se veía pared y los personajes la
  // atravesaban). Tres piezas: izquierda, derecha y dintel; el zócalo también se interrumpe en el vano.
  {
    const half = 3.6;
    const dh = ENTRADA_LAYOUT.door.width / 2;
    const sideW = half - dh;
    const plinth = mat({ color: '#8a5537' });
    for (const sg of [-1, 1]) {
      box(sideW, 4.4, 0.3, stucco, sg * (dh + sideW / 2), 2.2, F - 0.15);
      box(sideW, 0.62, 0.36, plinth, sg * (dh + sideW / 2), 0.31, F - 0.12);
    }
    const dH = ENTRADA_LAYOUT.door.height;
    box(dh * 2, 4.4 - dH, 0.3, stucco, 0, dH + (4.4 - dH) / 2, F - 0.15);
  }
  box(7.5, 0.22, 0.5, mat({ color: '#f0d3a8' }), 0, 4.32, F - 0.1);
  box(5.2, 5.2, 0.3, mat({ color: '#a8b8a0' }), -6.2, 2.6, F - 0.35);
  box(5.2, 3.9, 0.3, mat({ color: '#c97c6a' }), 6.2, 1.95, F - 0.35);
  box(5.4, 0.2, 0.42, mat({ color: '#efe6d6' }), -6.2, 5.2, F - 0.3);

  // ── Puerta con marco, vidrio cálido e interior iluminado ──
  const { width: DW, height: DH } = ENTRADA_LAYOUT.door;
  const wood = mat({ color: '#5e3620' });
  box(DW + 0.24, 0.16, 0.36, wood, 0, DH + 0.08, F + 0.02);
  box(0.12, DH, 0.36, wood, -DW / 2 - 0.06, DH / 2, F + 0.02);
  box(0.12, DH, 0.36, wood, DW / 2 + 0.06, DH / 2, F + 0.02);
  // Interior (visible al abrir): caja cálida con pared del fondo luminosa
  const interior = new THREE.Group();
  interior.position.set(0, 0, F - 0.3);
  root.add(interior);
  box(2.4, 2.6, 0.08, mat({ color: '#ffd9a0', emissive: '#ffb45c', emissiveIntensity: 0.55 }), 0, 1.3, -2.2, interior);
  box(2.4, 0.06, 2.3, mat({ color: '#7a4a2e' }), 0, 0.0, -1.1, interior);
  box(0.08, 2.6, 2.3, mat({ color: '#e9b77c' }), -1.2, 1.3, -1.1, interior);
  box(0.08, 2.6, 2.3, mat({ color: '#e9b77c' }), 1.2, 1.3, -1.1, interior);
  box(2.4, 0.08, 2.3, mat({ color: '#f3d2a2' }), 0, 2.6, -1.1, interior);
  const interiorLight = new THREE.PointLight('#ffc27a', 2.4, 5, 1.6);
  interiorLight.position.set(0, 1.9, F - 1.2);
  root.add(interiorLight);
  // Hoja de la puerta sobre bisagra DERECHA (vista desde la calle); abre hacia dentro. Manija a la izquierda.
  const doorPivot = new THREE.Group();
  doorPivot.position.set(DW / 2, 0, F + 0.02);
  root.add(doorPivot);
  const leaf = box(DW, DH - 0.02, 0.07, mat({ color: '#7b4728' }), -DW / 2, DH / 2, 0, doorPivot);
  leaf.name = 'PuertaHoja';
  box(DW * 0.62, DH * 0.5, 0.08, mat({ color: '#ffe2b0', emissive: '#ffbf6e', emissiveIntensity: 0.7, roughness: 0.2 }), -DW / 2, DH * 0.62, 0.005, doorPivot);
  const handle = box(0.04, 0.2, 0.05, mat({ color: '#d4b26a', metalness: 0.7, roughness: 0.35 }), DOOR_HANDLE_LOCAL.x, DOOR_HANDLE_LOCAL.y, DOOR_HANDLE_LOCAL.z, doorPivot);
  handle.name = 'Manija';
  box(1.0, 0.02, 0.6, mat({ color: '#4c3a2c' }), 0, 0.005, F + 0.45);

  // ── Toldo a rayas y letrero ──
  const awningTex = canvasTexture(256, 64, (ctx) => {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#f4e7cf' : '#9c2f2f';
      ctx.fillRect(i * 32, 0, 32, 64);
    }
  });
  if (awningTex) texs.push(awningTex);
  const awning = box(1.9, 0.06, 0.95, mat({ color: awningTex ? '#ffffff' : '#9c2f2f', map: awningTex ?? undefined }), 0, 2.62, F + 0.45);
  awning.rotation.x = 0.32;
  for (let i = 0; i < 8; i++) {
    const v = box(1.9 / 8, 0.16, 0.03, mat({ color: i % 2 ? '#f4e7cf' : '#9c2f2f' }), -0.95 + 1.9 / 16 + (i * 1.9) / 8, 2.42, F + 0.9);
    v.rotation.x = 0.1;
  }
  const signTex = canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#d8b56a';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#f3dca4';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('La Aurora', 256, 60);
  });
  if (signTex) texs.push(signTex);
  box(1.7, 0.42, 0.06, mat({ color: signTex ? '#ffffff' : '#3b2416', map: signTex ?? undefined, emissive: '#3a2614', emissiveIntensity: 0.25 }), 0, 3.25, F + 0.04);

  // ── Ventanas cálidas con jardineras ──
  for (const sx of [-1, 1]) {
    const x = sx * 2.35;
    box(1.5, 1.25, 0.06, mat({ color: '#ffd59a', emissive: '#ffad55', emissiveIntensity: 0.45, roughness: 0.25 }), x, 1.75, F + 0.01);
    box(1.62, 0.1, 0.2, wood, x, 2.42, F + 0.06);
    box(1.62, 0.1, 0.26, wood, x, 1.08, F + 0.08);
    box(0.07, 1.25, 0.12, wood, x, 1.75, F + 0.05);
    box(1.5, 0.07, 0.12, wood, x, 1.75, F + 0.05);
    box(1.5, 0.22, 0.26, mat({ color: '#7a4a2e' }), x, 0.92, F + 0.16);
    for (let k = 0; k < 4; k++) {
      const g = new THREE.IcosahedronGeometry(0.15, 0);
      geos.push(g);
      const bush = new THREE.Mesh(g, mat({ color: k % 2 ? '#5f8f4e' : '#4f7d43' }));
      bush.position.set(x - 0.55 + k * 0.37, 1.1, F + 0.17);
      bush.castShadow = castShadow;
      root.add(bush);
      if (k % 2 === 0) {
        const fg = new THREE.IcosahedronGeometry(0.05, 0);
        geos.push(fg);
        const flower = new THREE.Mesh(fg, mat({ color: '#e8758a', emissive: '#5a1f2a', emissiveIntensity: 0.2 }));
        flower.position.set(x - 0.5 + k * 0.37, 1.24, F + 0.27);
        root.add(flower);
      }
    }
  }

  // ── Faroles de pared con luz cálida ──
  const lampMat = mat({ color: '#ffe0a8', emissive: '#ffb347', emissiveIntensity: 1.4, roughness: 0.3 });
  const lamps: THREE.PointLight[] = [];
  for (const sx of [-1, 1]) {
    const x = sx * 0.98;
    box(0.06, 0.06, 0.22, mat({ color: '#2b2b2b', metalness: 0.5 }), x, 2.25, F + 0.12);
    box(0.16, 0.26, 0.16, lampMat, x, 2.12, F + 0.24);
    box(0.2, 0.04, 0.2, mat({ color: '#2b2b2b', metalness: 0.5 }), x, 2.27, F + 0.24);
    const pl = new THREE.PointLight('#ffb35c', 1.6, 3.6, 1.8);
    pl.position.set(x, 2.05, F + 0.45);
    root.add(pl);
    lamps.push(pl);
  }

  // ── Guirnalda de focos ──
  const bulbMat = mat({ color: '#fff1c8', emissive: '#ffcf70', emissiveIntensity: 1.6, roughness: 0.2 });
  const bulbGeo = new THREE.SphereGeometry(0.035, 6, 4);
  geos.push(bulbGeo);
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const x = -3.4 + u * 6.8;
    const y = 3.95 - Math.sin(u * Math.PI) * 0.35 - Math.sin(u * Math.PI * 3) * 0.06;
    const b = new THREE.Mesh(bulbGeo, bulbMat);
    b.position.set(x, y, F + 0.25);
    root.add(b);
  }

  // ── Banca de madera con patas de hierro ──
  const { x: BX, z: BZ, height: BH } = ENTRADA_LAYOUT.bench;
  const bench = new THREE.Group();
  bench.name = 'Banca';
  bench.position.set(BX, 0, BZ);
  root.add(bench);
  const benchWood = mat({ color: '#9a6236' });
  const iron = mat({ color: '#2d2a28', metalness: 0.55, roughness: 0.5 });
  for (let k = 0; k < 3; k++) box(1.5, 0.045, 0.12, benchWood, 0, BH - 0.02, -0.15 + k * 0.14, bench);
  for (let k = 0; k < 2; k++) {
    const slat = box(1.5, 0.11, 0.035, benchWood, 0, BH + 0.2 + k * 0.17, -0.26, bench);
    slat.rotation.x = -0.12;
  }
  for (const sx of [-1, 1]) {
    box(0.05, BH - 0.04, 0.05, iron, sx * 0.66, (BH - 0.04) / 2, 0.08, bench);
    box(0.05, BH + 0.42, 0.05, iron, sx * 0.66, (BH + 0.42) / 2, -0.26, bench);
    box(0.05, 0.05, 0.4, iron, sx * 0.66, BH - 0.06, -0.08, bench);
  }

  // ── Macetas con arbustos ──
  for (const sx of [-1, 1]) {
    const pg = new THREE.CylinderGeometry(0.26, 0.2, 0.5, 8);
    geos.push(pg);
    const pot = new THREE.Mesh(pg, mat({ color: '#b5603a' }));
    pot.position.set(sx * 1.35, 0.25, F + 0.35);
    pot.castShadow = castShadow;
    root.add(pot);
    for (let k = 0; k < 3; k++) {
      const g = new THREE.IcosahedronGeometry(0.24 - k * 0.04, 0);
      geos.push(g);
      const leafs = new THREE.Mesh(g, mat({ color: k === 1 ? '#6a9a55' : '#4e7f44' }));
      leafs.position.set(sx * 1.35 + (k - 1) * 0.1, 0.62 + k * 0.17, F + 0.35 + (k === 1 ? 0.05 : 0));
      leafs.castShadow = castShadow;
      root.add(leafs);
    }
  }

  // ── Farola de calle ──
  {
    const pg = new THREE.CylinderGeometry(0.05, 0.07, 3.4, 8);
    geos.push(pg);
    const pole = new THREE.Mesh(pg, iron);
    pole.position.set(3.9, 1.7, F + 4.6);
    pole.castShadow = castShadow;
    root.add(pole);
    box(0.32, 0.36, 0.32, lampMat, 3.9, 3.5, F + 4.6);
    const pl = new THREE.PointLight('#ffc277', 1.2, 6, 1.6);
    pl.position.set(3.9, 3.3, F + 4.6);
    root.add(pl);
  }

  // ── Luces del set (atardecer) ──
  const hemi = new THREE.HemisphereLight('#ffd9b8', '#4a3a30', 0.75);
  root.add(hemi);
  const sun = new THREE.DirectionalLight('#ffb36b', 2.3);
  sun.position.set(6.5, 4.6, 5.5);
  sun.target.position.set(0, 0.8, F + 1.2);
  root.add(sun.target);
  sun.castShadow = castShadow;
  if (castShadow) {
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -6;
    sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 6;
    sun.shadow.camera.bottom = -2;
    sun.shadow.bias = -0.0006;
  }
  root.add(sun);
  const fill = new THREE.DirectionalLight('#9fb8ff', 0.5);
  fill.position.set(-5, 3, 4);
  root.add(fill);

  const doorHandleWorld = new THREE.Vector3();
  const setDoorOpen = (u: number) => {
    const k = Math.max(0, Math.min(1, u));
    doorPivot.rotation.y = -k * ENTRADA_DOOR_MAX_RAD;
    doorPivot.updateMatrixWorld(true);
    handle.getWorldPosition(doorHandleWorld);
  };
  setDoorOpen(0);

  return {
    root,
    setDoorOpen,
    doorHandleWorld,
    benchSeat: { x: BX, z: BZ, height: BH, yaw: ENTRADA_LAYOUT.bench.yaw },
    doorCenter: new THREE.Vector3(0, 1.1, F),
    update: (tSec: number) => {
      // Parpadeo muy leve de los faroles (vida, sin distraer)
      lamps.forEach((l, i) => {
        l.intensity = 1.6 + Math.sin(tSec * 7.3 + i * 2.1) * 0.05 + Math.sin(tSec * 13.1 + i) * 0.03;
      });
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
