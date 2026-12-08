/**
 * Set «Archivo Insólito — Laboratorio de Objetos Cotidianos» (low poly estilizado, colorido y cinematográfico).
 * Archivo con estanterías de expedientes, tarima con anillo ámbar, la silla de la biblioteca de muebles como
 * «tecnología revolucionaria», mesas de laboratorio (también de la biblioteca), monitores con gráficas, foco cenital
 * con haz visible, partículas de polvo y efectos científicos 3D (escáner y anillos holográficos).
 * Ligero para iPhone 11: instancias para cajas, una sola luz con sombra.
 */
import * as THREE from 'three';
import { FURNITURE_LIBRARY, buildFurnitureMesh } from '../../humanStudio/furnitureLibrary';
import { SILLA_PLACEMENT, SILLA_STAGE_Y } from './sillaProject';

export interface SillaSetHandle {
  root: THREE.Group;
  chair: THREE.Object3D;
  scanPlane: THREE.Mesh;
  holoRings: THREE.Group;
  beam: THREE.Mesh;
  dust: THREE.Points;
  keyLight: THREE.SpotLight;
  monitorTex: THREE.CanvasTexture | null;
  /** Efectos científicos según el gráfico activo (0..1). */
  update: (t: number, fx: { scan: number; holo: number; drama: number }) => void;
  dispose: () => void;
}

function labelTexture(lines: { text: string; font: string; color: string; y: number }[], w = 512, h = 128, bg = 'rgba(0,0,0,0)'): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const l of lines) {
    g.font = l.font;
    g.fillStyle = l.color;
    g.fillText(l.text, w / 2, l.y);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildSillaSet(opts: { shadows: boolean }): SillaSetHandle {
  const root = new THREE.Group();
  root.name = 'SillaLabSet';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const G = <T extends THREE.BufferGeometry>(g: T) => (geos.push(g), g);
  const M = <T extends THREE.Material>(m: T) => (mats.push(m), m);
  const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => M(new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.05, flatShading: true, ...o }));

  // suelo de baldosas oscuras + rejilla técnica
  const floor = new THREE.Mesh(G(new THREE.PlaneGeometry(16, 16)), std('#1c2433', { roughness: 0.55, metalness: 0.12, flatShading: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = opts.shadows;
  root.add(floor);
  const grid = new THREE.GridHelper(16, 32, '#2f3d55', '#243047');
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.45;
  mats.push(grid.material as THREE.Material);
  geos.push(grid.geometry);
  grid.position.y = 0.002;
  root.add(grid);

  // tarima circular con anillo ámbar (identidad Archivo Insólito)
  const stage = new THREE.Mesh(G(new THREE.CylinderGeometry(1.35, 1.42, SILLA_STAGE_Y, 28)), std('#2a3446', { roughness: 0.6, metalness: 0.2 }));
  stage.position.y = SILLA_STAGE_Y / 2;
  stage.receiveShadow = opts.shadows;
  stage.castShadow = false;
  root.add(stage);
  const ringMat = M(new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 1.4, roughness: 0.4 }));
  const ring = new THREE.Mesh(G(new THREE.TorusGeometry(1.36, 0.018, 6, 48)), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = SILLA_STAGE_Y + 0.004;
  root.add(ring);
  const inner = new THREE.Mesh(G(new THREE.RingGeometry(0.62, 0.64, 40)), M(new THREE.MeshBasicMaterial({ color: '#fcd34d', transparent: true, opacity: 0.35 })));
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = SILLA_STAGE_Y + 0.003;
  root.add(inner);

  // la silla (biblioteca de muebles, medidas reales)
  const chair = buildFurnitureMesh(FURNITURE_LIBRARY[SILLA_PLACEMENT.id]);
  chair.position.set(...SILLA_PLACEMENT.position);
  chair.rotation.y = SILLA_PLACEMENT.rotY;
  chair.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = opts.shadows;
      o.receiveShadow = opts.shadows;
    }
  });
  root.add(chair);

  // pared del archivo: estanterías con cajas de expedientes (instancias)
  const shelfMat = std('#3b2f2a');
  const boxColors = ['#c9a46b', '#b8925a', '#d6b67f', '#a87f4a', '#8c6a3f'];
  const boxGeo = G(new THREE.BoxGeometry(0.34, 0.26, 0.3));
  const boxMat = M(new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }));
  const nBoxes = 2 * 5 * 4 * 6;
  const boxes = new THREE.InstancedMesh(boxGeo, boxMat, nBoxes);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  let bi = 0;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const side of [-1, 1]) {
    for (let unit = 0; unit < 5; unit++) {
      const cx = side * (1.2 + unit * 1.05);
      const z = -3.3 + Math.max(0, unit - 2) * 0.55 * 0;
      for (let lvl = 0; lvl < 4; lvl++) {
        const y = 0.35 + lvl * 0.62;
        const plank = new THREE.Mesh(G(new THREE.BoxGeometry(1.0, 0.04, 0.42)), shelfMat);
        plank.position.set(cx, y - 0.15, z);
        root.add(plank);
        for (let k = 0; k < 6 && bi < nBoxes; k++) {
          if (rnd() < 0.12) continue;
          m4.makeRotationY((rnd() - 0.5) * 0.12);
          m4.setPosition(cx - 0.4 + k * 0.165, y, z + (rnd() - 0.5) * 0.04);
          boxes.setMatrixAt(bi, m4.multiply(new THREE.Matrix4().makeScale(0.45 + rnd() * 0.08, 0.9 + rnd() * 0.2, 1)));
          boxes.setColorAt(bi, col.set(boxColors[Math.floor(rnd() * boxColors.length)]!));
          bi++;
        }
      }
      for (const px of [-0.5, 0.5]) {
        const post = new THREE.Mesh(G(new THREE.BoxGeometry(0.05, 2.6, 0.42)), shelfMat);
        post.position.set(cx + px, 1.3, z);
        root.add(post);
      }
    }
  }
  boxes.count = bi;
  root.add(boxes);
  const wall = new THREE.Mesh(G(new THREE.PlaneGeometry(16, 6)), std('#141b29', { flatShading: false }));
  wall.position.set(0, 3, -3.6);
  root.add(wall);

  // letrero luminoso
  const signTex = labelTexture(
    [
      { text: 'ARCHIVO INSÓLITO', font: '900 64px system-ui, sans-serif', color: '#fcd34d', y: 52 },
      { text: 'LABORATORIO DE OBJETOS COTIDIANOS', font: '600 24px system-ui, sans-serif', color: '#e2e8f0', y: 102 },
    ],
    768,
    128
  );
  if (signTex) {
    texs.push(signTex);
    const sign = new THREE.Mesh(G(new THREE.PlaneGeometry(2.6, 0.43)), M(new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false })));
    sign.position.set(0, 3.05, -3.5);
    root.add(sign);
  }

  // pared opuesta (contraplanos): pizarrón científico con la «teoría de la silla» + estanterías bajas
  const wall2 = new THREE.Mesh(G(new THREE.PlaneGeometry(16, 6)), std('#151c2b', { flatShading: false }));
  wall2.position.set(0, 3, 3.9);
  wall2.rotation.y = Math.PI;
  root.add(wall2);
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#1f3a2e';
      g.fillRect(0, 0, 1024, 512);
      g.strokeStyle = '#8b5e34';
      g.lineWidth = 18;
      g.strokeRect(9, 9, 1006, 494);
      g.fillStyle = 'rgba(241,245,249,0.92)';
      g.font = 'bold 44px "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif';
      g.fillText('TEORÍA DE LA SILLA', 60, 80);
      g.font = '34px "Chalkboard SE", system-ui, sans-serif';
      g.fillText('ΣF = 0   ·   ΣM = 0', 60, 150);
      g.fillText('CM sobre la base de apoyo ✓', 60, 205);
      g.fillText('rodilla ≈ 90°   cadera ≈ 90°', 60, 260);
      g.fillText('h asiento ≈ altura poplítea', 60, 315);
      g.fillStyle = '#fcd34d';
      g.fillText('¿¿¿FUNCIONA???', 60, 400);
      // monito sentado
      g.strokeStyle = 'rgba(241,245,249,0.92)';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(760, 140, 34, 0, Math.PI * 2);
      g.moveTo(760, 174);
      g.lineTo(760, 300);
      g.lineTo(870, 300);
      g.lineTo(870, 410);
      g.moveTo(760, 215);
      g.lineTo(840, 270);
      g.moveTo(700, 300);
      g.lineTo(700, 420);
      g.moveTo(700, 320);
      g.lineTo(900, 320);
      g.moveTo(900, 320);
      g.lineTo(900, 420);
      g.moveTo(700, 320);
      g.lineTo(700, 200);
      g.stroke();
      g.strokeStyle = '#fcd34d';
      g.setLineDash([10, 10]);
      g.beginPath();
      g.moveTo(790, 250);
      g.lineTo(790, 430);
      g.stroke();
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      texs.push(tex);
      const board = new THREE.Mesh(G(new THREE.PlaneGeometry(3.2, 1.6)), M(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })));
      board.position.set(-0.3, 1.75, 3.86);
      board.rotation.y = Math.PI;
      root.add(board);
    }
  }
  for (const side of [-1, 1]) {
    const cab = new THREE.Mesh(G(new THREE.BoxGeometry(1.6, 0.9, 0.45)), std('#334155'));
    cab.position.set(side * 2.9, 0.45, 3.55);
    root.add(cab);
    const lamp = new THREE.Mesh(G(new THREE.CylinderGeometry(0.05, 0.12, 0.3, 10)), M(new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#fbbf24', emissiveIntensity: 1.2 })));
    lamp.position.set(side * 2.9, 1.05, 3.55);
    root.add(lamp);
  }

  // mesas de laboratorio (biblioteca) con matraces y monitor
  const tableSpec = FURNITURE_LIBRARY.mesa_laboratorio;
  const liquid = ['#22d3ee', '#a3e635', '#f472b6'];
  let monitorTex: THREE.CanvasTexture | null = null;
  for (const [x, z, ry] of [[-2.35, -0.9, 0.5], [2.4, -1.0, -0.5]] as const) {
    const tbl = buildFurnitureMesh(tableSpec);
    tbl.position.set(x, 0, z);
    tbl.rotation.y = ry;
    root.add(tbl);
    const top = tableSpec.size.height;
    for (let i = 0; i < 3; i++) {
      const fl = new THREE.Group();
      const glass = new THREE.Mesh(G(new THREE.CylinderGeometry(0.035, 0.06, 0.16, 8)), M(new THREE.MeshStandardMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.35, roughness: 0.1 })));
      const liq = new THREE.Mesh(G(new THREE.CylinderGeometry(0.04, 0.055, 0.07, 8)), M(new THREE.MeshStandardMaterial({ color: liquid[i]!, emissive: liquid[i]!, emissiveIntensity: 0.9 })));
      glass.position.y = 0.08;
      liq.position.y = 0.04;
      fl.add(glass, liq);
      fl.position.set(-0.35 + i * 0.16, top, 0.12);
      tbl.add(fl);
    }
    if (!monitorTex && typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 160;
      monitorTex = new THREE.CanvasTexture(c);
      monitorTex.colorSpace = THREE.SRGBColorSpace;
      texs.push(monitorTex);
    }
    const mon = new THREE.Mesh(G(new THREE.BoxGeometry(0.5, 0.32, 0.03)), std('#0f172a'));
    mon.position.set(0.25, top + 0.26, -0.15);
    const scr = new THREE.Mesh(G(new THREE.PlaneGeometry(0.46, 0.28)), M(new THREE.MeshBasicMaterial({ map: monitorTex ?? undefined, color: monitorTex ? '#ffffff' : '#0ea5e9', toneMapped: false })));
    scr.position.z = 0.016;
    mon.add(scr);
    tbl.add(mon);
  }

  // iluminación: foco cenital cálido con sombra + contraluces de color + relleno
  const hemi = new THREE.HemisphereLight('#9fb6d8', '#20283a', 0.55);
  root.add(hemi);
  const key = new THREE.SpotLight('#ffe2b0', 38, 12, 0.5, 0.45, 1.6);
  key.position.set(0.4, 4.6, 1.2);
  key.target.position.set(0, 0.5, 0.2);
  key.castShadow = opts.shadows;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  root.add(key, key.target);
  const rimL = new THREE.PointLight('#38bdf8', 6, 7, 1.8);
  rimL.position.set(-2.6, 2.2, -1.6);
  const rimR = new THREE.PointLight('#f472b6', 4.5, 7, 1.8);
  rimR.position.set(2.7, 2.0, -1.4);
  const fill = new THREE.DirectionalLight('#c7d2fe', 0.55);
  fill.position.set(-1, 2, 4);
  root.add(rimL, rimR, fill);

  // haz de luz visible (aditivo) y polvo
  const beamMat = M(new THREE.MeshBasicMaterial({ color: '#ffe8bf', transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const beam = new THREE.Mesh(G(new THREE.ConeGeometry(1.35, 4.5, 24, 1, true)), beamMat);
  beam.position.set(0.2, 2.35, 0.6);
  beam.rotation.z = -0.03;
  root.add(beam);
  const dGeo = G(new THREE.BufferGeometry());
  const N = 160;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 1.1;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.2 + rnd() * 3.6;
    pos[i * 3 + 2] = Math.sin(a) * r + 0.4;
  }
  dGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dGeo, M(new THREE.PointsMaterial({ color: '#fff3d6', size: 0.012, transparent: true, opacity: 0.55, depthWrite: false })));
  root.add(dust);

  // escáner (plano horizontal que barre la silla) y anillos holográficos
  const scanMat = M(new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const scanPlane = new THREE.Mesh(G(new THREE.RingGeometry(0.05, 0.55, 40)), scanMat);
  scanPlane.rotation.x = -Math.PI / 2;
  root.add(scanPlane);
  const holoRings = new THREE.Group();
  const holoMat = M(new THREE.MeshBasicMaterial({ color: '#67e8f9', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(G(new THREE.TorusGeometry(0.62 + i * 0.12, 0.006, 4, 64)), holoMat);
    r.rotation.x = Math.PI / 2;
    r.position.y = SILLA_STAGE_Y + 0.15 + i * 0.32;
    holoRings.add(r);
  }
  root.add(holoRings);

  const drawMonitor = (t: number) => {
    if (!monitorTex) return;
    const c = monitorTex.image as HTMLCanvasElement;
    const g = c.getContext('2d');
    if (!g) return;
    g.fillStyle = '#04111f';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#0e3a5a';
    for (let x = 0; x < c.width; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, c.height);
      g.stroke();
    }
    g.strokeStyle = '#22d3ee';
    g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x <= c.width; x += 4) {
      const y = 80 + Math.sin(x * 0.05 + t * 3) * 26 * Math.sin(t * 0.7 + x * 0.01) + Math.sin(x * 0.17 + t * 7) * 6;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = '#fcd34d';
    g.font = 'bold 18px monospace';
    g.fillText(`OBJ-0407  ${(45 + Math.sin(t) * 0.2).toFixed(1)} cm`, 10, 24);
    monitorTex.needsUpdate = true;
  };

  let lastMon = -1;
  return {
    root,
    chair,
    scanPlane,
    holoRings,
    beam,
    dust,
    keyLight: key,
    monitorTex,
    update: (t, fx) => {
      // escáner: sube y baja por la silla
      const sy = SILLA_STAGE_Y + 0.05 + (0.5 - 0.5 * Math.cos(t * 2.4)) * 0.92;
      scanPlane.position.set(0, sy, 0);
      scanMat.opacity = 0.45 * fx.scan;
      holoMat.opacity = 0.55 * fx.holo;
      holoRings.rotation.y = t * 0.6;
      holoRings.children.forEach((r, i) => (r.position.y = SILLA_STAGE_Y + 0.15 + i * 0.32 + Math.sin(t * 1.3 + i) * 0.03));
      beamMat.opacity = 0.045 + 0.04 * fx.drama;
      key.intensity = 34 + 14 * fx.drama;
      dust.rotation.y = t * 0.03;
      ringMat.emissiveIntensity = 1.1 + 0.6 * fx.drama + 0.2 * Math.sin(t * 2);
      // monitores a 10 Hz (barato en móvil; determinista por t)
      const q = Math.floor(t * 10);
      if (q !== lastMon) {
        lastMon = q;
        drawMonitor(q / 10);
      }
    },
    dispose: () => {
      // todo lo creado cuelga de root (incluidas silla y mesas de la biblioteca): se libera una sola vez
      const g = new Set<THREE.BufferGeometry>(geos);
      const m = new Set<THREE.Material>(mats);
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) g.add(mesh.geometry);
        if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((x) => m.add(x));
      });
      g.forEach((x) => x.dispose());
      m.forEach((x) => x.dispose());
      texs.forEach((x) => x.dispose());
    },
  };
}
