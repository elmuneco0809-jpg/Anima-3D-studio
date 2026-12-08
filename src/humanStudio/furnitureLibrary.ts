/**
 * Biblioteca de mobiliario con puntos de interacción (ANIMA, «¿Sabías que puedes sentarte en una puta silla?», dic-08).
 *
 * Cada mueble declara medidas reales (ergonomía: asiento de silla 43–47 cm, mesa 74–76 cm, taburete 65–75 cm…),
 * ANCLAJES de interacción y COLISIONADORES simplificados (cajas) en su espacio local:
 *   +Y arriba, +Z = frente (hacia donde mira quien se sienta), origen en el suelo bajo el centro del asiento.
 * Anclajes: SeatAnchor (superficie del asiento), BackrestAnchor (plano del respaldo), HandAnchor (reposabrazos o
 * borde del asiento), ApproachAnchor (dónde se para quien llega, mirando al mueble), ExitAnchor (dónde queda al
 * levantarse). El sistema de interacción (`humanSeatInteraction.ts`) los usa con cualquier humano compatible.
 */
import * as THREE from 'three';

export type FurnitureId =
  | 'silla_madera'
  | 'silla_plastico'
  | 'silla_oficina'
  | 'banco'
  | 'taburete'
  | 'sillon'
  | 'mesa'
  | 'escritorio'
  | 'mesa_laboratorio';

export interface FurnitureBox {
  id: string;
  /** Centro y semitamaños (m) en espacio local. */
  center: [number, number, number];
  half: [number, number, number];
  /** Giro (rad) alrededor de X en su centro: respaldos inclinados (la malla y la colisión usan el mismo valor). */
  rotX?: number;
  /** Giro (rad) alrededor de Y (radios de la base de la silla de oficina). Orden: primero X, luego Y. */
  rotY?: number;
  /** Superficie de apoyo del cuerpo (asiento/respaldo/reposabrazos): el contacto está permitido, la penetración no. */
  support?: 'asiento' | 'respaldo' | 'reposabrazos' | 'tablero';
}

export interface SeatAnchor {
  /** Centro de la superficie del asiento (m). */
  pos: [number, number, number];
  width: number;
  depth: number;
  /** Hundimiento máximo de un cojín (m); 0 = rígido. */
  softness: number;
}

export interface BackrestAnchor {
  /** Punto del plano del respaldo a la altura de la zona lumbar (m). */
  pos: [number, number, number];
  /** Inclinación hacia atrás (rad) respecto a la vertical. */
  reclineRad: number;
  /** Altura útil del respaldo sobre el asiento (m). */
  height: number;
}

export interface FurnitureSpec {
  /** `suelo` = sentarse en el piso (`FLOOR_SEAT_SPEC`): no es un mueble, pero usa el mismo planificador. */
  id: FurnitureId | 'suelo';
  label: string;
  kind: 'asiento' | 'mesa';
  /** Medidas generales (m). */
  size: { width: number; depth: number; height: number };
  seat?: SeatAnchor;
  backrest?: BackrestAnchor;
  /** Apoyos de manos (reposabrazos o borde del asiento / tablero). */
  hands: { id: 'L' | 'R' | 'C'; pos: [number, number, number] }[];
  /** Dónde se para quien llega (mira hacia el mueble: −Z local) y dónde queda al levantarse. */
  approach: [number, number, number];
  exit: [number, number, number];
  /** Reposapiés (taburete) — altura (m). */
  footrestY?: number;
  /** Altura de asiento regulable (m): el planificador la ajusta a la altura poplítea de quien se sienta. */
  adjustableSeatH?: [number, number];
  colliders: FurnitureBox[];
  /** Peso aproximado (kg) para empujar/arrastrar. */
  massKg: number;
  /** Material/colores por defecto. */
  palette: { main: string; accent: string; metal?: string };
}

const box = (id: string, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, support?: FurnitureBox['support'], rotX?: number): FurnitureBox => ({
  id,
  center: [cx, cy, cz],
  half: [hx, hy, hz],
  ...(support ? { support } : {}),
  ...(rotX ? { rotX } : {}),
});

/** Cuatro patas cuadradas. */
const legs4 = (w: number, d: number, h: number, t: number, inset = 0.02): FurnitureBox[] =>
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map(([sx, sz], i) => box(`pata_${i}`, sx! * (w / 2 - inset - t / 2), h / 2, sz! * (d / 2 - inset - t / 2), t / 2, h / 2, t / 2));

function chair(id: FurnitureId, label: string, o: { seatH: number; w: number; d: number; backH: number; recline: number; seatT: number; legT: number; soft: number; arms?: number; mass: number; palette: FurnitureSpec['palette'] }): FurnitureSpec {
  const { seatH, w, d, backH, recline, seatT, legT } = o;
  const colliders: FurnitureBox[] = [
    box('asiento', 0, seatH - seatT / 2, 0, w / 2, seatT / 2, d / 2, 'asiento'),
    ...legs4(w, d, seatH - seatT, legT),
    box('respaldo', 0, seatH + (backH / 2) * Math.cos(recline), -d / 2 + 0.015 - Math.sin(recline) * backH * 0.5, w / 2 - 0.01, backH / 2, 0.015, 'respaldo', -recline),
  ];
  const hands: FurnitureSpec['hands'] = [];
  if (o.arms) {
    for (const s of [-1, 1]) {
      colliders.push(box(`brazo_${s < 0 ? 'R' : 'L'}`, s * (w / 2 + 0.03), seatH + o.arms, 0, 0.03, 0.02, d / 2 - 0.03, 'reposabrazos'));
      hands.push({ id: s < 0 ? 'R' : 'L', pos: [s * (w / 2 + 0.03), seatH + o.arms + 0.02, 0.02] });
    }
  } else {
    for (const s of [-1, 1]) hands.push({ id: s < 0 ? 'R' : 'L', pos: [s * (w / 2 - 0.03), seatH, d / 2 - 0.04] });
  }
  return {
    id,
    label,
    kind: 'asiento',
    size: { width: w + (o.arms ? 0.12 : 0), depth: d, height: seatH + backH },
    seat: { pos: [0, seatH, 0], width: w, depth: d, softness: o.soft },
    backrest: { pos: [0, seatH + Math.min(0.22, backH * 0.45), -d / 2 + 0.03 - Math.min(0.22, backH * 0.45) * Math.tan(recline)], reclineRad: recline, height: backH },
    hands,
    approach: [0, 0, d / 2 + 0.42],
    exit: [0, 0, d / 2 + 0.3],
    colliders,
    massKg: o.mass,
    palette: o.palette,
  };
}

export const FURNITURE_LIBRARY: Record<FurnitureId, FurnitureSpec> = {
  silla_madera: chair('silla_madera', 'Silla de madera', { seatH: 0.45, w: 0.44, d: 0.42, backH: 0.42, recline: 0.12, seatT: 0.035, legT: 0.038, soft: 0, mass: 5, palette: { main: '#a86b3c', accent: '#7a4a28' } }),
  silla_plastico: chair('silla_plastico', 'Silla de plástico', { seatH: 0.44, w: 0.46, d: 0.44, backH: 0.4, recline: 0.16, seatT: 0.03, legT: 0.032, soft: 0.004, mass: 2.5, palette: { main: '#e6e2d8', accent: '#cfc9bb' } }),
  silla_oficina: { ...chair('silla_oficina', 'Silla de oficina', { seatH: 0.48, w: 0.5, d: 0.48, backH: 0.55, recline: 0.18, seatT: 0.08, legT: 0.03, soft: 0.02, arms: 0.22, mass: 13, palette: { main: '#2f3440', accent: '#1d2028', metal: '#9aa3ad' } }), colliders: [], adjustableSeatH: [0.4, 0.54] },
  banco: { ...chair('banco', 'Banco', { seatH: 0.46, w: 1.2, d: 0.36, backH: 0, recline: 0, seatT: 0.045, legT: 0.05, soft: 0, mass: 14, palette: { main: '#8a5a33', accent: '#5f3d22' } }), backrest: undefined },
  taburete: { ...chair('taburete', 'Taburete alto', { seatH: 0.7, w: 0.36, d: 0.36, backH: 0, recline: 0, seatT: 0.04, legT: 0.03, soft: 0, mass: 4, palette: { main: '#3c3f46', accent: '#c58b4b', metal: '#a8b0b8' } }), backrest: undefined, footrestY: 0.28 },
  sillon: chair('sillon', 'Sillón', { seatH: 0.42, w: 0.62, d: 0.58, backH: 0.48, recline: 0.24, seatT: 0.14, legT: 0.05, soft: 0.035, arms: 0.2, mass: 30, palette: { main: '#6b3b4a', accent: '#4a2733' } }),
  mesa: tableSpec('mesa', 'Mesa', 1.2, 0.8, 0.75, '#b07a48'),
  escritorio: tableSpec('escritorio', 'Escritorio', 1.4, 0.7, 0.74, '#d8d2c4'),
  mesa_laboratorio: tableSpec('mesa_laboratorio', 'Mesa de laboratorio', 1.6, 0.75, 0.9, '#e8eef2', '#4b5563'),
};
// Colisionadores propios de la silla de oficina (columna central + base de 5 radios) y banco sin respaldo
FURNITURE_LIBRARY.silla_oficina.colliders = [
  box('asiento', 0, 0.44, 0, 0.25, 0.04, 0.24, 'asiento'),
  box('columna', 0, 0.24, 0, 0.03, 0.17, 0.03),
  box('base', 0, 0.06, 0, 0.06, 0.035, 0.06),
  // base de 5 radios con ruedas (radio 0.32 m): cada radio es una caja girada en Y
  ...[0, 1, 2, 3, 4].flatMap((i) => {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2 + Math.PI / 5; // ningún radio hacia delante: los pies caben entre los dos frontales
    const r = 0.17;
    return [
      { ...box(`radio_${i}`, Math.cos(a) * r, 0.055, Math.sin(a) * r, 0.16, 0.017, 0.022), rotY: -a },
      box(`rueda_${i}`, Math.cos(a) * 0.31, 0.025, Math.sin(a) * 0.31, 0.022, 0.025, 0.022),
    ];
  }),
  box('respaldo', 0, 0.48 + 0.3, -0.24 - 0.05, 0.22, 0.28, 0.03, 'respaldo', -0.18),
  box('brazo_L', 0.28, 0.7, 0, 0.03, 0.02, 0.2, 'reposabrazos'),
  box('brazo_R', -0.28, 0.7, 0, 0.03, 0.02, 0.2, 'reposabrazos'),
];
FURNITURE_LIBRARY.banco.colliders = FURNITURE_LIBRARY.banco.colliders.filter((c) => c.id !== 'respaldo');
// reposapiés: aro de cuatro barras alrededor de las patas (los talones caben dentro)
FURNITURE_LIBRARY.taburete.colliders = [
  ...FURNITURE_LIBRARY.taburete.colliders.filter((c) => c.id !== 'respaldo'),
  box('reposapies_f', 0, 0.28, 0.16, 0.17, 0.012, 0.012),
  box('reposapies_t', 0, 0.28, -0.16, 0.17, 0.012, 0.012),
  box('reposapies_l', 0.16, 0.28, 0, 0.012, 0.012, 0.17),
  box('reposapies_r', -0.16, 0.28, 0, 0.012, 0.012, 0.17),
];

function tableSpec(id: FurnitureId, label: string, w: number, d: number, h: number, main: string, accent = '#6b4a2e'): FurnitureSpec {
  const top = 0.035;
  return {
    id,
    label,
    kind: 'mesa',
    size: { width: w, depth: d, height: h },
    hands: [
      { id: 'C', pos: [0, h, d / 2 - 0.08] },
      { id: 'L', pos: [w / 4, h, d / 2 - 0.08] },
      { id: 'R', pos: [-w / 4, h, d / 2 - 0.08] },
    ],
    approach: [0, 0, d / 2 + 0.35],
    exit: [0, 0, d / 2 + 0.5],
    colliders: [box('tablero', 0, h - top / 2, 0, w / 2, top / 2, d / 2, 'tablero'), ...legs4(w, d, h - top, 0.05, 0.05)],
    massKg: id === 'mesa_laboratorio' ? 60 : 25,
    palette: { main, accent },
  };
}

export const FURNITURE_IDS = Object.keys(FURNITURE_LIBRARY) as FurnitureId[];

/**
 * Sentarse en el SUELO con el planificador compartido de sentarse (`planSit`): el «asiento» es el propio piso
 * (sin colisionadores ni malla). Resultado medido con Daniel: pelvis a 0,11 m del suelo, cadera ≈ 117° y rodillas
 * flexionadas con los pies plantados delante (sentado en el piso con las rodillas arriba); las manos bajan a los muslos.
 * Colóquese con `position[1]` = altura de la superficie (p. ej. una tarima).
 */
export const FLOOR_SEAT_SPEC: FurnitureSpec = {
  id: 'suelo',
  label: 'Suelo (sentarse en el piso)',
  kind: 'asiento',
  size: { width: 0.8, depth: 0.8, height: 0 },
  seat: { pos: [0, 0, 0], width: 0.6, depth: 0.5, softness: 0 },
  hands: [
    { id: 'R', pos: [-0.28, 0, -0.2] },
    { id: 'L', pos: [0.28, 0, -0.2] },
  ],
  approach: [0, 0, 0.67],
  exit: [0, 0, 0.55],
  colliders: [],
  massKg: 0,
  palette: { main: '#000000', accent: '#000000' },
};

/** Colocación de un mueble en el mundo. */
export interface FurniturePlacement {
  id: FurnitureId | 'suelo';
  position: [number, number, number];
  rotY: number;
}

/** Transforma un punto local del mueble a coordenadas del mundo. */
export function furnitureToWorld(p: FurniturePlacement, local: readonly [number, number, number]): [number, number, number] {
  const c = Math.cos(p.rotY);
  const s = Math.sin(p.rotY);
  return [p.position[0] + local[0] * c + local[2] * s, p.position[1] + local[1], p.position[2] - local[0] * s + local[2] * c];
}

/** Punto del mundo → espacio local del mueble. */
export function worldToFurniture(p: FurniturePlacement, w: readonly [number, number, number]): [number, number, number] {
  const dx = w[0] - p.position[0];
  const dz = w[2] - p.position[2];
  const c = Math.cos(p.rotY);
  const s = Math.sin(p.rotY);
  return [dx * c - dz * s, w[1] - p.position[1], dx * s + dz * c];
}

/** Penetración (m, > 0) de un punto con radio en los colisionadores del mueble; 0 si no toca. */
export function furniturePenetration(spec: FurnitureSpec, local: readonly [number, number, number], radius = 0): { depth: number; collider: string | null } {
  let best = 0;
  let id: string | null = null;
  for (const b of spec.colliders) {
    let lx = local[0] - b.center[0];
    let ly = local[1] - b.center[1];
    let lz = local[2] - b.center[2];
    if (b.rotY) {
      const c = Math.cos(b.rotY);
      const s = Math.sin(b.rotY);
      const x2 = lx * c - lz * s;
      lz = lx * s + lz * c;
      lx = x2;
    }
    if (b.rotX) {
      // al marco de la caja: giro inverso alrededor de X
      const c = Math.cos(b.rotX);
      const s = Math.sin(b.rotX);
      const y2 = ly * c + lz * s;
      lz = -ly * s + lz * c;
      ly = y2;
    }
    const dx = Math.abs(lx) - b.half[0];
    const dy = Math.abs(ly) - b.half[1];
    const dz = Math.abs(lz) - b.half[2];
    // distancia con signo a la caja (negativa dentro)
    const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
    const inside = Math.min(Math.max(dx, dy, dz), 0);
    const sd = outside + inside - radius;
    if (-sd > best) {
      best = -sd;
      id = b.id;
    }
  }
  return { depth: best, collider: id };
}

/**
 * Copia del mueble con el asiento a otra altura (sillas regulables): sube/baja asiento, respaldo, reposabrazos y
 * anclajes; la columna se estira; la base y las ruedas quedan en el suelo.
 */
export function withSeatHeight(spec: FurnitureSpec, seatH: number): FurnitureSpec {
  if (!spec.seat) return spec;
  const range = spec.adjustableSeatH;
  const h = range ? Math.min(range[1], Math.max(range[0], seatH)) : spec.seat.pos[1];
  const d = h - spec.seat.pos[1];
  if (Math.abs(d) < 1e-6) return spec;
  const up = (p: [number, number, number]): [number, number, number] => [p[0], p[1] + d, p[2]];
  const fixedBelow = spec.seat.pos[1] * 0.5;
  return {
    ...spec,
    size: { ...spec.size, height: spec.size.height + d },
    seat: { ...spec.seat, pos: up(spec.seat.pos) },
    backrest: spec.backrest ? { ...spec.backrest, pos: up(spec.backrest.pos) } : undefined,
    hands: spec.hands.map((x) => ({ ...x, pos: up(x.pos) })),
    colliders: spec.colliders.map((b) => {
      if (b.id === 'columna') return { ...b, center: [b.center[0], b.center[1] + d / 2, b.center[2]], half: [b.half[0], b.half[1] + d / 2, b.half[2]] };
      return b.center[1] > fixedBelow ? { ...b, center: up(b.center) } : b;
    }),
  };
}

/**
 * Plano frontal del respaldo (donde apoya la espalda): normal hacia delante y punto del plano, en espacio local.
 * Distancia con signo de q al plano = n·(q − p0) (positiva delante del respaldo).
 */
export function backrestFrontPlane(spec: FurnitureSpec): { n: [number, number, number]; p0: [number, number, number]; yMin: number; yMax: number; halfWidth: number } | null {
  const b = spec.colliders.find((c) => c.support === 'respaldo');
  if (!b) return null;
  const t = b.rotX ?? 0;
  const n: [number, number, number] = [0, -Math.sin(t), Math.cos(t)];
  const p0: [number, number, number] = [b.center[0], b.center[1] + n[1] * b.half[2], b.center[2] + n[2] * b.half[2]];
  const ext = b.half[1] * Math.cos(t);
  return { n, p0, yMin: b.center[1] - ext, yMax: b.center[1] + ext, halfWidth: b.half[0] };
}

/**
 * Malla low poly estilizada del mueble (cajas biseladas por colisionador + detalles). Ligera para móvil.
 * El grupo se coloca con `position`/`rotation.y` de la colocación.
 */
export function buildFurnitureMesh(spec: FurnitureSpec, opts: { castShadow?: boolean; color?: string } = {}): THREE.Group {
  const g = new THREE.Group();
  g.name = `Furniture_${spec.id}`;
  g.userData.furnitureId = spec.id;
  const main = new THREE.MeshStandardMaterial({ color: opts.color ?? spec.palette.main, roughness: spec.id === 'silla_plastico' ? 0.45 : 0.62, metalness: 0.02 });
  const accent = new THREE.MeshStandardMaterial({ color: spec.palette.accent, roughness: 0.6, metalness: 0.02 });
  const metal = new THREE.MeshStandardMaterial({ color: spec.palette.metal ?? '#9aa3ad', roughness: 0.32, metalness: 0.75 });
  for (const b of spec.colliders) {
    const isLeg = b.id.startsWith('pata') || b.id.startsWith('radio') || b.id.startsWith('rueda') || b.id === 'columna' || b.id === 'base' || b.id.startsWith('reposapies');
    const mat = isLeg ? (spec.palette.metal ? metal : accent) : b.id.startsWith('brazo') ? accent : main;
    const r = Math.min(b.half[0], b.half[1], b.half[2]) * (isLeg ? 0.3 : 0.45);
    const geo = roundedBox(b.half[0] * 2, b.half[1] * 2, b.half[2] * 2, r);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...b.center);
    if (b.rotX || b.rotY) m.rotation.set(b.rotX ?? 0, b.rotY ?? 0, 0, 'YXZ');
    m.castShadow = opts.castShadow ?? true;
    m.receiveShadow = true;
    m.name = b.id;
    g.add(m);
  }
  // Detalles: travesaños de la silla de madera, cojín del sillón
  if (spec.id === 'silla_madera' && spec.seat) {
    for (const z of [-1, 1]) {
      const bar = new THREE.Mesh(roundedBox(spec.seat.width - 0.06, 0.02, 0.02, 0.006), accent);
      bar.position.set(0, 0.16, z * (spec.seat.depth / 2 - 0.04));
      g.add(bar);
    }
  }
  return g;
}

function roundedBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  // caja biselada barata: BoxGeometry con vértices empujados hacia una caja redondeada (low poly suave)
  const seg = 2;
  const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const rr = Math.max(0, Math.min(r, w / 2, h / 2, d / 2));
  const v = new THREE.Vector3();
  const inner = new THREE.Vector3(w / 2 - rr, h / 2 - rr, d / 2 - rr);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const c = new THREE.Vector3(Math.max(-inner.x, Math.min(inner.x, v.x)), Math.max(-inner.y, Math.min(inner.y, v.y)), Math.max(-inner.z, Math.min(inner.z, v.z)));
    const dir = v.clone().sub(c);
    if (dir.lengthSq() > 1e-12) v.copy(c.add(dir.normalize().multiplyScalar(rr)));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
