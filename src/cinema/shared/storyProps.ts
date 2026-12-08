/**
 * Utilería narrativa reutilizable (low poly estilizado, ligera para iPhone): presa hidroeléctrica con agua y turbina,
 * cable con pulsos eléctricos, brazo robótico con IK de dos eslabones, confeti, lluvia de billetes, «puf» de
 * desaparición, chispas, casco de obra y martillo. Cada pieza devuelve `{ root, update, dispose }`; `update` es pura y
 * determinista (solo depende del estado recibido), así la vista previa y la exportación dibujan lo mismo.
 * Sin dependencias de una producción concreta: cualquier corto puede usarla.
 */
import * as THREE from 'three';

export type V3p = [number, number, number];

export interface PropHandle<S> {
  root: THREE.Group;
  update: (s: S) => void;
  dispose: () => void;
}

const hash = (i: number, k = 0) => {
  const x = Math.sin(i * 127.1 + k * 311.7 + 0.5) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

/** Registro de recursos para liberar todo con un `dispose`. */
function bag() {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  return {
    G: <T extends THREE.BufferGeometry>(g: T) => (geos.push(g), g),
    M: <T extends THREE.Material>(m: T) => (mats.push(m), m),
    T: <T extends THREE.Texture | null>(t: T) => (t && texs.push(t), t),
    std: (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, flatShading: true, ...o });
      mats.push(m);
      return m;
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** Textura de agua con vetas de espuma (se desplaza en `update`). */
function waterTexture(foam: number): THREE.CanvasTexture | null {
  return canvasTexture(
    128,
    256,
    (g) => {
      g.fillStyle = '#2a78b8';
      g.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 70; i++) {
        const x = hash(i, 1) * 128;
        const y = hash(i, 2) * 256;
        const l = 12 + hash(i, 3) * 40;
        g.strokeStyle = `rgba(${200 + 55 * foam},${235},255,${0.18 + 0.5 * foam * hash(i, 4)})`;
        g.lineWidth = 1 + 2.5 * hash(i, 5) * (0.4 + foam);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (hash(i, 6) - 0.5) * 6, y + l);
        g.stroke();
      }
    },
    [1, 1]
  );
}

// ───────────────────────────── presa hidroeléctrica ─────────────────────────────

export interface HydroDamState {
  /** 0 = bajo el suelo, 1 = completamente levantada. */
  rise: number;
  /** Caudal 0..1 (vertedero, río, espuma). */
  flow: number;
  /** Ángulo acumulado de la turbina (rad). */
  turbineAngle: number;
  /** Tiempo (s) para el desplazamiento del agua. */
  t: number;
  /** Ventanas de la casa de máquinas encendidas 0..1. */
  power: number;
}

export interface HydroDamHandle extends PropHandle<HydroDamState> {
  /** Punto de salida de la línea eléctrica (local de la presa). */
  cableStartLocal: V3p;
  /** Corona de la cortina (para apoyar obra / martillar), local. */
  crestLocal: { y: number; zFront: number; zBack: number; halfWidth: number };
  /** Dimensiones para la colisión de cámara (local): caja envolvente. */
  boundsLocal: { min: V3p; max: V3p };
}

/**
 * Maqueta de central hidroeléctrica: cortina de concreto (trapecio extruido), embalse, cañón rocoso, vertedero y río
 * con agua animada, tubería forzada, casa de máquinas con ventanas y turbina expuesta. La cortina mira a +Z (aguas
 * abajo); el embalse queda en −Z. `rise` la saca del suelo (lo que está bajo y = 0 lo tapa el piso del set).
 */
export function buildHydroDam(o: { width?: number; height?: number; reservoirDepth?: number; shadows?: boolean } = {}): HydroDamHandle {
  const W = o.width ?? 2.2;
  const H = o.height ?? 1.0;
  const D = o.reservoirDepth ?? 1.0;
  const b = bag();
  const root = new THREE.Group();
  root.name = 'HydroDam';
  const body = new THREE.Group();
  root.add(body);
  const shadow = (m: THREE.Mesh, cast = true) => ((m.castShadow = cast && !!o.shadows), (m.receiveShadow = !!o.shadows), m);

  // cortina: perfil (z, y) — paramento aguas abajo inclinado, aguas arriba casi vertical
  const zF0 = 0.25;
  const zF1 = 0.09;
  const zB0 = -0.13;
  const zB1 = -0.09;
  const shape = new THREE.Shape();
  // u = −z para que la extrusión conserve la orientación de las caras (ver matriz abajo)
  shape.moveTo(-zF0, 0);
  shape.lineTo(-zB0, 0);
  shape.lineTo(-zB1, H);
  shape.lineTo(-zF1, H);
  shape.closePath();
  const wallGeo = b.G(new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false }));
  wallGeo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -W / 2, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1));
  wallGeo.computeVertexNormals();
  const concrete = b.std('#bdb7aa', { roughness: 0.85 });
  body.add(shadow(new THREE.Mesh(wallGeo, concrete)));
  // juntas verticales del paramento (bloques de colado)
  const jointMat = b.std('#9c968a', { roughness: 0.9 });
  for (let i = 1; i < 6; i++) {
    const x = -W / 2 + (i * W) / 6;
    if (Math.abs(x) < 0.3) continue;
    const j = new THREE.Mesh(b.G(new THREE.BoxGeometry(0.012, H * 0.98, 0.012)), jointMat);
    j.position.set(x, H / 2, (zF0 + zF1) / 2 + 0.006);
    j.rotation.x = -Math.atan2(zF0 - zF1, H);
    body.add(j);
  }
  // corona: camino con barandal y compuertas del vertedero
  const crest = new THREE.Mesh(b.G(new THREE.BoxGeometry(W + 0.04, 0.03, zF1 - zB1 + 0.06)), b.std('#d6d0c4'));
  crest.position.set(0, H + 0.015, (zF1 + zB1) / 2);
  body.add(shadow(crest));
  const rail = b.std('#e5e7eb', { metalness: 0.4, roughness: 0.4 });
  for (const z of [zF1 + 0.02, zB1 - 0.02]) {
    const r = new THREE.Mesh(b.G(new THREE.BoxGeometry(W, 0.008, 0.008)), rail);
    r.position.set(0, H + 0.08, z);
    body.add(r);
  }
  const gateMat = b.std('#475569', { metalness: 0.5, roughness: 0.45 });
  for (const x of [-0.16, 0, 0.16]) {
    const g = new THREE.Mesh(b.G(new THREE.BoxGeometry(0.12, 0.1, 0.05)), gateMat);
    g.position.set(x, H + 0.08, 0);
    body.add(shadow(g));
  }

  // embalse
  const resTex = b.T(waterTexture(0.15));
  const resMat = b.M(new THREE.MeshStandardMaterial({ color: '#3b8fd0', roughness: 0.12, metalness: 0.15, map: resTex ?? null, flatShading: false }));
  const resH = H * 0.88;
  const reservoir = new THREE.Mesh(b.G(new THREE.BoxGeometry(W - 0.02, resH, D)), resMat);
  reservoir.position.set(0, resH / 2, zB1 - D / 2);
  body.add(reservoir);
  // cañón rocoso a los lados (con copa verde)
  const rock = b.std('#7b6a58', { roughness: 0.95 });
  const grass = b.std('#4d7c3a', { roughness: 0.95 });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(b.G(new THREE.DodecahedronGeometry(0.55, 0)), rock);
    m.scale.set(0.85, (H * 1.25) / 0.55 / 2 + 0.2, 1.35);
    m.position.set(s * (W / 2 + 0.3), H * 0.45, -0.25);
    m.rotation.y = s * 0.4;
    body.add(shadow(m));
    const cap = new THREE.Mesh(b.G(new THREE.DodecahedronGeometry(0.34, 0)), grass);
    cap.scale.set(1, 0.45, 1.3);
    cap.position.set(s * (W / 2 + 0.32), H * 1.05, -0.3);
    body.add(shadow(cap));
    const back = new THREE.Mesh(b.G(new THREE.BoxGeometry(0.4, H * 0.95, D)), rock);
    back.position.set(s * (W / 2 + 0.18), H * 0.47, zB1 - D / 2);
    body.add(shadow(back));
  }
  // fondo del embalse (cierra la maqueta)
  const backWall = new THREE.Mesh(b.G(new THREE.BoxGeometry(W + 0.75, H * 0.95, 0.12)), rock);
  backWall.position.set(0, H * 0.47, zB1 - D - 0.05);
  body.add(shadow(backWall));

  // vertedero (agua que cae por el paramento) y río aguas abajo
  const spillTex = b.T(waterTexture(0.85));
  const spillMat = b.M(new THREE.MeshStandardMaterial({ color: '#cfeefe', roughness: 0.2, metalness: 0.05, map: spillTex ?? null, transparent: true, opacity: 0.92, flatShading: false }));
  const slopeLen = Math.hypot(zF0 - zF1, H * 0.88);
  const spill = new THREE.Mesh(b.G(new THREE.PlaneGeometry(0.42, slopeLen)), spillMat);
  spill.position.set(0, H * 0.44, (zF0 + zF1) / 2 + 0.012);
  spill.rotation.x = -Math.atan2(zF0 - zF1, H * 0.88);
  body.add(spill);
  const riverTex = b.T(waterTexture(0.35));
  const riverMat = b.M(new THREE.MeshStandardMaterial({ color: '#3d93d6', roughness: 0.15, metalness: 0.1, map: riverTex ?? null, flatShading: false }));
  const river = new THREE.Mesh(b.G(new THREE.PlaneGeometry(0.62, 0.7)), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, 0.012, zF0 + 0.35);
  body.add(river);
  const banks = b.std('#6b5d4d', { roughness: 0.95 });
  for (const s of [-1, 1]) {
    const bank = new THREE.Mesh(b.G(new THREE.BoxGeometry(0.06, 0.05, 0.7)), banks);
    bank.position.set(s * 0.34, 0.025, zF0 + 0.35);
    body.add(shadow(bank));
  }
  // espuma al pie del vertedero
  const foamMat = b.M(new THREE.MeshStandardMaterial({ color: '#f1f9ff', roughness: 0.6, flatShading: true, transparent: true, opacity: 0.9 }));
  const foam: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(b.G(new THREE.IcosahedronGeometry(0.035 + 0.02 * hash(i, 9), 0)), foamMat);
    f.position.set((hash(i, 7) - 0.5) * 0.36, 0.03, zF0 + 0.02 + hash(i, 8) * 0.08);
    body.add(f);
    foam.push(f);
  }

  // tubería forzada + casa de máquinas + turbina expuesta (lado izquierdo, aguas abajo)
  const phX = -W / 2 + 0.45;
  const phZ = zF0 + 0.3;
  const steel = b.std('#64748b', { metalness: 0.6, roughness: 0.35 });
  const pipe = new THREE.Mesh(b.G(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 10)), steel);
  pipe.position.set(phX + 0.12, H * 0.32, (zF0 + phZ) / 2 - 0.02);
  pipe.rotation.x = Math.PI / 2 - 0.55;
  body.add(shadow(pipe));
  const house = new THREE.Mesh(b.G(new THREE.BoxGeometry(0.5, 0.3, 0.34)), b.std('#e2ddd1'));
  house.position.set(phX, 0.15, phZ);
  body.add(shadow(house));
  const roof = new THREE.Mesh(b.G(new THREE.BoxGeometry(0.56, 0.04, 0.4)), b.std('#9f3a2b'));
  roof.position.set(phX, 0.32, phZ);
  body.add(shadow(roof));
  const winMat = b.M(new THREE.MeshStandardMaterial({ color: '#334155', emissive: new THREE.Color('#fde68a'), emissiveIntensity: 0, roughness: 0.4 }));
  for (const x of [-0.14, 0, 0.14]) {
    const win = new THREE.Mesh(b.G(new THREE.PlaneGeometry(0.08, 0.07)), winMat);
    win.position.set(phX + x, 0.17, phZ + 0.171);
    body.add(win);
  }
  const turbine = new THREE.Group();
  turbine.position.set(phX - 0.33, 0.19, phZ);
  const hub = new THREE.Mesh(b.G(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 10)), steel);
  hub.rotation.z = Math.PI / 2;
  turbine.add(hub);
  const bladeMat = b.std('#f59e0b', { metalness: 0.3, roughness: 0.45 });
  for (let i = 0; i < 8; i++) {
    const bl = new THREE.Mesh(b.G(new THREE.BoxGeometry(0.06, 0.15, 0.02)), bladeMat);
    const a = (i / 8) * Math.PI * 2;
    bl.position.set(0, Math.cos(a) * 0.1, Math.sin(a) * 0.1);
    bl.rotation.x = -a;
    turbine.add(bl);
  }
  const ring = new THREE.Mesh(b.G(new THREE.TorusGeometry(0.17, 0.012, 6, 20)), steel);
  ring.rotation.y = Math.PI / 2;
  turbine.add(ring);
  body.add(turbine);
  // aislador en el techo: salida de la línea
  const ins = new THREE.Mesh(b.G(new THREE.CylinderGeometry(0.015, 0.02, 0.12, 8)), b.std('#cbd5e1'));
  ins.position.set(phX + 0.18, 0.4, phZ + 0.1);
  body.add(ins);

  // polvo al emerger
  const dustMat = b.M(new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 1, transparent: true, opacity: 0.6, flatShading: true, depthWrite: false }));
  const dust: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new THREE.Mesh(b.G(new THREE.IcosahedronGeometry(0.09 + 0.06 * hash(i, 11), 0)), dustMat);
    d.userData.a = (i / 14) * Math.PI * 2 + hash(i, 12);
    root.add(d);
    dust.push(d);
  }

  return {
    root,
    cableStartLocal: [phX + 0.18, 0.46, phZ + 0.1],
    crestLocal: { y: H + 0.03, zFront: zF1, zBack: zB1, halfWidth: W / 2 },
    boundsLocal: { min: [-W / 2 - 0.7, 0, zB1 - D - 0.12], max: [W / 2 + 0.7, H * 1.25, zF0 + 0.72] },
    update: (s) => {
      const r = smooth(s.rise);
      body.position.y = -(H * 1.32) * (1 - r);
      body.visible = s.rise > 0.001;
      // polvo mientras sube
      const dAmt = s.rise > 0 && s.rise < 1 ? Math.sin(Math.PI * s.rise) : 0;
      dust.forEach((d, i) => {
        d.visible = dAmt > 0.02;
        const a = d.userData.a as number;
        const rr = W * 0.55 + 0.25 * dAmt + 0.1 * hash(i, 13);
        d.position.set(Math.cos(a) * rr, 0.05 + 0.18 * dAmt * hash(i, 14), Math.sin(a) * rr * 0.55 - 0.2);
        d.scale.setScalar(0.6 + 0.9 * dAmt);
      });
      (dustMat as THREE.MeshStandardMaterial).opacity = 0.55 * dAmt;
      const f = clamp01(s.flow);
      if (resTex) resTex.offset.set(0, s.t * 0.02);
      if (spillTex) spillTex.offset.set(0, s.t * 1.6 * f);
      if (riverTex) riverTex.offset.set(0, s.t * 0.55 * f);
      spill.visible = f > 0.02;
      spill.scale.y = Math.max(0.02, smooth(f * 1.4));
      spill.position.y = H * 0.88 - (slopeLen * spill.scale.y * Math.cos(Math.atan2(zF0 - zF1, H * 0.88))) / 2;
      foam.forEach((m, i) => {
        m.visible = f > 0.3;
        m.scale.setScalar((0.7 + 0.5 * Math.abs(Math.sin(s.t * 7 + i * 1.7))) * f);
      });
      turbine.rotation.x = s.turbineAngle;
      winMat.emissiveIntensity = 1.6 * clamp01(s.power);
    },
    dispose: b.dispose,
  };
}

// ───────────────────────────── línea eléctrica con pulsos ─────────────────────────────

export interface PowerCableState {
  /** 0 = apagado (sin pulsos), 1 = corriente plena. */
  power: number;
  /** Tiempo (s) para el avance de los pulsos. */
  t: number;
}

/** Cable sobre el suelo por los puntos dados (mundo) con pulsos de energía que viajan del primero al último. */
export function buildPowerCable(points: V3p[], o: { pulses?: number; speed?: number; color?: string } = {}): PropHandle<PowerCableState> & { curve: THREE.CatmullRomCurve3 } {
  const b = bag();
  const root = new THREE.Group();
  root.name = 'PowerCable';
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const cableMat = b.M(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55, emissive: new THREE.Color(o.color ?? '#38bdf8'), emissiveIntensity: 0 }));
  root.add(new THREE.Mesh(b.G(new THREE.TubeGeometry(curve, 96, 0.014, 6, false)), cableMat));
  const n = o.pulses ?? 7;
  const speed = o.speed ?? 0.55;
  const coreMat = b.M(new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true }));
  const haloMat = b.M(new THREE.MeshBasicMaterial({ color: o.color ?? '#38bdf8', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  const pulses = Array.from({ length: n }, () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(b.G(new THREE.SphereGeometry(0.022, 10, 8)), coreMat));
    g.add(new THREE.Mesh(b.G(new THREE.SphereGeometry(0.042, 10, 8)), haloMat));
    root.add(g);
    return g;
  });
  const tmp = new THREE.Vector3();
  return {
    root,
    curve,
    update: (s) => {
      const p = clamp01(s.power);
      cableMat.emissiveIntensity = 0.9 * p;
      coreMat.opacity = p;
      haloMat.opacity = 0.35 * p;
      pulses.forEach((g, i) => {
        g.visible = p > 0.02;
        const u = (((s.t * speed + i / n) % 1) + 1) % 1;
        curve.getPointAt(u, tmp);
        g.position.copy(tmp);
        g.scale.setScalar(0.8 + 0.4 * Math.sin(s.t * 20 + i));
      });
    },
    dispose: b.dispose,
  };
}

// ───────────────────────────── brazo robótico ─────────────────────────────

export interface RoboticArmState {
  /** Aparición 0..1 (escala desde el suelo con barrido de luz). */
  appear: number;
  /** Punta de la herramienta en espacio local del brazo (base en el origen). */
  tip: V3p;
  /** Soldadura/impresión activa 0..1 (luz de la punta y chispas). */
  weld: number;
  t: number;
}

export interface RoboticArmHandle extends PropHandle<RoboticArmState> {
  reach: { min: number; max: number; shoulderY: number; toolLen: number };
  /** Posición de la punta resuelta en el último `update` (local), para comprobar la IK. */
  lastTip: () => V3p;
}

/**
 * Brazo industrial de 3 GDL (giro de torreta + hombro + codo) y herramienta vertical. La IK analítica de dos
 * eslabones coloca la punta exactamente en `tip` cuando está dentro del alcance (si no, la lleva al punto alcanzable
 * más cercano en la misma dirección).
 */
export function buildRoboticArm(o: { upper?: number; fore?: number; color?: string; shadows?: boolean } = {}): RoboticArmHandle {
  const L1 = o.upper ?? 0.62;
  const L2 = o.fore ?? 0.56;
  const shoulderY = 0.3;
  const toolLen = 0.16;
  const b = bag();
  const root = new THREE.Group();
  root.name = 'RoboticArm';
  const scaleG = new THREE.Group();
  root.add(scaleG);
  const paint = b.std(o.color ?? '#f59e0b', { metalness: 0.35, roughness: 0.4 });
  const dark = b.std('#1f2937', { metalness: 0.5, roughness: 0.45 });
  const sh = (m: THREE.Mesh) => ((m.castShadow = !!o.shadows), m);
  const base = sh(new THREE.Mesh(b.G(new THREE.CylinderGeometry(0.17, 0.2, 0.08, 16)), dark));
  base.position.y = 0.04;
  scaleG.add(base);
  const turret = new THREE.Group();
  turret.position.y = 0.08;
  scaleG.add(turret);
  const tBody = sh(new THREE.Mesh(b.G(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 14)), paint));
  tBody.position.y = 0.1;
  turret.add(tBody);
  const shoulder = new THREE.Group();
  shoulder.position.y = shoulderY - 0.08;
  turret.add(shoulder);
  const jointGeo = b.G(new THREE.CylinderGeometry(0.075, 0.075, 0.17, 14));
  const sJ = sh(new THREE.Mesh(jointGeo, dark));
  sJ.rotation.z = Math.PI / 2;
  shoulder.add(sJ);
  const upper = new THREE.Group();
  shoulder.add(upper);
  const uMesh = sh(new THREE.Mesh(b.G(new THREE.BoxGeometry(0.09, 0.1, L1)), paint));
  uMesh.position.z = L1 / 2;
  upper.add(uMesh);
  const elbow = new THREE.Group();
  elbow.position.z = L1;
  upper.add(elbow);
  const eJ = sh(new THREE.Mesh(b.G(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 14)), dark));
  eJ.rotation.z = Math.PI / 2;
  elbow.add(eJ);
  const fMesh = sh(new THREE.Mesh(b.G(new THREE.BoxGeometry(0.07, 0.08, L2)), paint));
  fMesh.position.z = L2 / 2;
  elbow.add(fMesh);
  const wrist = new THREE.Group();
  wrist.position.z = L2;
  elbow.add(wrist);
  const wJ = sh(new THREE.Mesh(b.G(new THREE.SphereGeometry(0.045, 12, 10)), dark));
  wrist.add(wJ);
  const tool = sh(new THREE.Mesh(b.G(new THREE.ConeGeometry(0.035, toolLen, 10)), b.std('#cbd5e1', { metalness: 0.7, roughness: 0.3 })));
  tool.rotation.x = -Math.PI / 2; // el cono apunta a +Z local de la muñeca
  tool.position.z = toolLen / 2;
  wrist.add(tool);
  const tipLightMat = b.M(new THREE.MeshBasicMaterial({ color: '#a5f3fc', transparent: true, opacity: 0 }));
  const tipLight = new THREE.Mesh(b.G(new THREE.SphereGeometry(0.03, 10, 8)), tipLightMat);
  tipLight.position.z = toolLen;
  wrist.add(tipLight);
  const lamp = new THREE.Mesh(b.G(new THREE.SphereGeometry(0.022, 8, 6)), b.M(new THREE.MeshBasicMaterial({ color: '#22c55e' })));
  lamp.position.set(0, 0.22, 0.1);
  turret.add(lamp);
  // chispas de soldadura (en espacio del brazo)
  const sparkMat = b.M(new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const sparkGeo = b.G(new THREE.BoxGeometry(0.008, 0.008, 0.05));
  const sparks = Array.from({ length: 16 }, () => {
    const m = new THREE.Mesh(sparkGeo, sparkMat);
    root.add(m);
    return m;
  });
  // barrido de aparición (anillo de luz que sube)
  const scanMat = b.M(new THREE.MeshBasicMaterial({ color: '#67e8f9', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const scan = new THREE.Mesh(b.G(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 32, 1, true)), scanMat);
  root.add(scan);

  let last: V3p = [0, 0, 0];
  const wristW = new THREE.Vector3();
  return {
    root,
    reach: { min: Math.abs(L1 - L2) + 0.02, max: L1 + L2 - 0.01, shoulderY, toolLen },
    lastTip: () => last,
    update: (s) => {
      const ap = smooth(s.appear);
      root.visible = s.appear > 0.001;
      scaleG.scale.set(1, Math.max(0.001, ap), 1);
      scanMat.opacity = s.appear > 0 && s.appear < 1 ? 0.8 * Math.sin(Math.PI * s.appear) : 0;
      scan.position.y = 1.3 * ap;
      // IK: la muñeca queda `toolLen` por encima de la punta (herramienta vertical)
      const [tx, ty, tz] = s.tip;
      const yaw = Math.atan2(tx, tz);
      turret.rotation.y = yaw;
      const r = Math.hypot(tx, tz);
      const hgt = ty + toolLen - shoulderY;
      let d = Math.hypot(r, hgt);
      const dc = Math.min(L1 + L2 - 1e-4, Math.max(Math.abs(L1 - L2) + 1e-4, d));
      const k = d > 1e-6 ? dc / d : 1;
      d = dc;
      const rr = r * k;
      const hh = hgt * k;
      const th1 = Math.atan2(hh, rr) + Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
      const interior = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
      const ph2 = th1 - (Math.PI - interior);
      upper.rotation.x = -th1;
      elbow.rotation.x = -(ph2 - th1);
      wrist.rotation.x = -(-Math.PI / 2 - ph2);
      root.updateMatrixWorld(true);
      tipLight.getWorldPosition(wristW);
      root.worldToLocal(wristW);
      last = [wristW.x, wristW.y, wristW.z];
      const wl = clamp01(s.weld);
      tipLightMat.opacity = wl * (0.6 + 0.4 * Math.abs(Math.sin(s.t * 31)));
      sparks.forEach((m, i) => {
        m.visible = wl > 0.05;
        const life = (s.t * 3.1 + hash(i, 21)) % 1;
        const a = hash(i, 22) * Math.PI * 2;
        const sp = 0.12 + 0.18 * hash(i, 23);
        m.position.set(last[0] + Math.cos(a) * sp * life, last[1] + 0.06 * life - 0.25 * life * life, last[2] + Math.sin(a) * sp * life);
        m.lookAt(root.localToWorld(new THREE.Vector3(last[0], last[1], last[2])));
        m.scale.setScalar((1 - life) * wl);
      });
    },
    dispose: b.dispose,
  };
}

/**
 * Calendario de montaje de `n` piezas a lo largo de u ∈ [0,1]: cada pieza tiene una fase de acercamiento (la punta
 * viaja desde la pieza anterior) y una de construcción (la pieza crece mientras la herramienta suelda).
 */
export function assemblySchedule(n: number, u: number, moveFrac = 0.42): { index: number; move: number; build: number; done: number } {
  const x = clamp01(u) * n;
  const index = Math.min(n - 1, Math.floor(x));
  const f = x - index;
  return { index, move: smooth(f / moveFrac), build: clamp01((f - moveFrac) / (1 - moveFrac)), done: u >= 1 ? n : index };
}

// ───────────────────────────── partículas ─────────────────────────────

export interface BurstState {
  /** Segundos desde el inicio del efecto (< 0 = aún no empieza). */
  local: number;
  /** Opacidad global 0..1 (salida suave). */
  fade: number;
}

/** Confeti: ráfaga desde emisores, caída lenta con aleteo y giro, se queda en el suelo (altura `floorY(x,z)`). */
export function buildConfetti(o: { emitters: V3p[]; count?: number; colors?: string[]; floorY?: (x: number, z: number) => number; /** Escala de los papelitos (1 = 4 × 2,4 cm). */ size?: number }): PropHandle<BurstState> {
  const b = bag();
  const root = new THREE.Group();
  root.name = 'Confetti';
  const n = o.count ?? 180;
  const colors = o.colors ?? ['#facc15', '#f472b6', '#38bdf8', '#4ade80', '#fb923c', '#a78bfa', '#f8fafc'];
  const mat = b.M(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true }));
  const mesh = new THREE.InstancedMesh(b.G(new THREE.PlaneGeometry(0.04 * (o.size ?? 1), 0.024 * (o.size ?? 1))), mat, n);
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) mesh.setColorAt(i, col.set(colors[i % colors.length]!));
  mesh.frustumCulled = false;
  root.add(mesh);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const floorY = o.floorY ?? (() => 0);
  const tau = 0.32;
  const vt = 0.55;
  return {
    root,
    update: (s) => {
      root.visible = s.local > 0 && s.fade > 0.01;
      mat.opacity = clamp01(s.fade);
      if (!root.visible) return;
      for (let i = 0; i < n; i++) {
        const em = o.emitters[i % o.emitters.length]!;
        const t = Math.max(0, s.local - hash(i, 30) * 0.12);
        const az = hash(i, 31) * Math.PI * 2;
        const el = 0.9 + 0.55 * hash(i, 32);
        const sp = 2.2 + 2.2 * hash(i, 33);
        const vx = Math.cos(az) * Math.cos(el) * sp;
        const vz = Math.sin(az) * Math.cos(el) * sp;
        const vy = Math.sin(el) * sp;
        const k = tau * (1 - Math.exp(-t / tau));
        const x = em[0] + vx * k + 0.05 * Math.sin(t * 6 + i);
        const z = em[2] + vz * k + 0.05 * Math.cos(t * 5 + i * 1.3);
        let y = em[1] + (vy + vt) * k - vt * t;
        const fy = floorY(x, z) + 0.003;
        const landed = y <= fy;
        if (landed) y = fy;
        pos.set(x, y, z);
        e.set(landed ? -Math.PI / 2 : t * (6 + 5 * hash(i, 34)), landed ? hash(i, 35) * 6 : t * (4 + 3 * hash(i, 36)), landed ? 0 : t * 3);
        q.setFromEuler(e);
        scl.setScalar(1);
        m4.compose(pos, q, scl);
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: b.dispose,
  };
}

/** Lluvia de billetes sobre un área rectangular (centro, semitamaños): caen balanceándose y quedan en el suelo. */
export function buildMoneyRain(o: { center: V3p; half: [number, number]; count?: number; topY?: number; durationSec?: number; floorY?: (x: number, z: number) => number }): PropHandle<BurstState> {
  const b = bag();
  const root = new THREE.Group();
  root.name = 'MoneyRain';
  const n = o.count ?? 110;
  const tex = b.T(
    canvasTexture(256, 110, (g) => {
      g.fillStyle = '#6fa36b';
      g.fillRect(0, 0, 256, 110);
      g.strokeStyle = '#2f5e33';
      g.lineWidth = 6;
      g.strokeRect(6, 6, 244, 98);
      g.fillStyle = '#d7ead2';
      g.beginPath();
      g.ellipse(128, 55, 34, 40, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2f5e33';
      g.font = 'bold 40px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('$', 128, 57);
      g.font = 'bold 26px system-ui, sans-serif';
      g.fillText('100', 40, 30);
      g.fillText('100', 216, 82);
    })
  );
  const mat = b.M(new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex ?? null, side: THREE.DoubleSide, roughness: 0.8, transparent: true }));
  const mesh = new THREE.InstancedMesh(b.G(new THREE.PlaneGeometry(0.2, 0.086)), mat, n);
  mesh.frustumCulled = false;
  root.add(mesh);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const top = o.topY ?? 2.9;
  const dur = o.durationSec ?? 2.6;
  const floorY = o.floorY ?? (() => 0);
  return {
    root,
    update: (s) => {
      root.visible = s.local > 0 && s.fade > 0.01;
      mat.opacity = clamp01(s.fade);
      if (!root.visible) return;
      for (let i = 0; i < n; i++) {
        const t = s.local - hash(i, 40) * dur * 0.75;
        const x0 = o.center[0] + (hash(i, 41) * 2 - 1) * o.half[0];
        const z0 = o.center[2] + (hash(i, 42) * 2 - 1) * o.half[1];
        if (t <= 0) {
          m4.compose(pos.set(0, -50, 0), q.identity(), one);
          mesh.setMatrixAt(i, m4);
          continue;
        }
        const fall = 0.75 + 0.35 * hash(i, 43);
        const sw = 0.12 + 0.1 * hash(i, 44);
        const x = x0 + Math.sin(t * 2.6 + i) * sw;
        const z = z0 + Math.cos(t * 2.1 + i * 0.7) * sw * 0.6;
        let y = top + hash(i, 45) * 0.6 - fall * t;
        const fy = floorY(x, z) + 0.002 + (i % 7) * 0.0006;
        const landed = y <= fy;
        if (landed) y = fy;
        e.set(landed ? -Math.PI / 2 : -Math.PI / 2 + Math.sin(t * 2.6 + i) * 0.7, hash(i, 46) * 6.28 + (landed ? 0 : t * 0.8), landed ? 0 : Math.cos(t * 2.6 + i) * 0.5);
        q.setFromEuler(e);
        m4.compose(pos.set(x, y, z), q, one);
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: b.dispose,
  };
}

export interface PoofState {
  /** 0..1 a lo largo del «puf» (fuera de (0,1) no se ve). */
  u: number;
}

/** Nube de «puf» (objeto que desaparece): bolas de humo que se expanden y se desvanecen + estrellitas. */
export function buildPoof(o: { radius?: number; color?: string } = {}): PropHandle<PoofState> {
  const b = bag();
  const root = new THREE.Group();
  root.name = 'Poof';
  const R = o.radius ?? 0.45;
  const mat = b.M(new THREE.MeshStandardMaterial({ color: o.color ?? '#e5e7eb', roughness: 1, transparent: true, flatShading: true, depthWrite: false }));
  const balls = Array.from({ length: 14 }, (_, i) => {
    const m = new THREE.Mesh(b.G(new THREE.IcosahedronGeometry(0.12 + 0.08 * hash(i, 50), 1)), mat);
    root.add(m);
    return m;
  });
  const starMat = b.M(new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const stars = Array.from({ length: 8 }, () => {
    const m = new THREE.Mesh(b.G(new THREE.OctahedronGeometry(0.035, 0)), starMat);
    root.add(m);
    return m;
  });
  return {
    root,
    update: (s) => {
      const u = s.u;
      root.visible = u > 0 && u < 1;
      if (!root.visible) return;
      const k = 1 - (1 - u) * (1 - u);
      mat.opacity = 0.85 * (1 - u) ** 1.4;
      balls.forEach((m, i) => {
        const a = hash(i, 51) * Math.PI * 2;
        const el = (hash(i, 52) - 0.2) * 1.2;
        const r = R * (0.25 + 0.9 * k);
        m.position.set(Math.cos(a) * Math.cos(el) * r, 0.25 + Math.sin(el) * r * 0.8 + 0.2 * k, Math.sin(a) * Math.cos(el) * r);
        m.scale.setScalar(0.6 + 1.1 * k);
      });
      starMat.opacity = (1 - u) ** 2;
      stars.forEach((m, i) => {
        const a = (i / stars.length) * Math.PI * 2;
        const r = R * (0.3 + 1.6 * k);
        m.position.set(Math.cos(a) * r, 0.35 + Math.sin(a * 2) * 0.15 + 0.3 * k, Math.sin(a) * r);
        m.rotation.y = u * 8;
      });
    },
    dispose: b.dispose,
  };
}

// ───────────────────────────── objetos para personajes ─────────────────────────────

/**
 * Casco de obra (cúpula + ala + cresta). `headRadius` ≈ radio del cráneo (con pelo). Origen = centro de la base del
 * casco; colóquese en el socket `head` del rig desplazado hacia arriba lo que haga falta.
 */
export function buildHardHat(o: { headRadius?: number; color?: string } = {}): PropHandle<{ visible: boolean }> {
  const b = bag();
  const root = new THREE.Group();
  root.name = 'HardHat';
  const r = o.headRadius ?? 0.105;
  const paint = b.std(o.color ?? '#facc15', { roughness: 0.35, metalness: 0.05, flatShading: false });
  const dome = new THREE.Mesh(b.G(new THREE.SphereGeometry(r * 1.08, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), paint);
  dome.scale.set(1, 0.92, 1.14);
  dome.castShadow = true;
  root.add(dome);
  const brim = new THREE.Mesh(b.G(new THREE.CylinderGeometry(r * 1.2, r * 1.22, 0.012, 24)), paint);
  brim.scale.set(1, 1, 1.25);
  brim.position.set(0, 0.004, r * 0.12);
  root.add(brim);
  const ridge = new THREE.Mesh(b.G(new THREE.BoxGeometry(r * 0.32, r * 0.18, r * 2.15)), paint);
  ridge.position.set(0, r * 0.92, 0);
  root.add(ridge);
  return { root, update: (s) => void (root.visible = s.visible), dispose: b.dispose };
}

/**
 * Martillo de carpintero. Origen = punto de agarre (a 1/4 del extremo del mango); el mango va a lo largo de +Y local
 * y la cabeza golpea hacia +Z local.
 */
export function buildHammer(o: { length?: number } = {}): PropHandle<{ visible: boolean }> {
  const b = bag();
  const root = new THREE.Group();
  root.name = 'Hammer';
  const L = o.length ?? 0.32;
  const handle = new THREE.Mesh(b.G(new THREE.CylinderGeometry(0.013, 0.016, L, 10)), b.std('#a16207', { roughness: 0.7, flatShading: false }));
  handle.position.y = L / 2 - L * 0.22;
  handle.castShadow = true;
  root.add(handle);
  const steel = b.std('#9ca3af', { metalness: 0.8, roughness: 0.3 });
  const head = new THREE.Mesh(b.G(new THREE.BoxGeometry(0.034, 0.036, 0.13)), steel);
  head.position.set(0, L - L * 0.22, 0.015);
  head.castShadow = true;
  root.add(head);
  const face = new THREE.Mesh(b.G(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10)), steel);
  face.rotation.x = Math.PI / 2;
  face.position.set(0, L - L * 0.22, 0.09);
  root.add(face);
  return { root, update: (s) => void (root.visible = s.visible), dispose: b.dispose };
}
