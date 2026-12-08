/**
 * HBD 4.1 r6 — PIE DESCALZO ANATÓMICO (fábrica de humanos).
 *
 * Pedido del usuario: «las manos y los pies necesitan mayor refinamiento anatómico» (y pies descalzos en el modo
 * maniquí). Hasta ahora un pie sin calzado era un tubo con tapa (o la sandalia).
 *
 * Arquitectura (r6, tras probar un pie aparte): el pie es la CONTINUACIÓN DE LA PIEL DE LA PIERNA, como un calcetín.
 * Un pie como malla separada cruzaba la pierna en el tobillo: con el empeine casi horizontal alrededor de la pierna,
 * el cruce quedaba como una raya o un «puño» que ninguna unión suave borraba. Aquí:
 * - `bareFootSockRings`: anillos que bajan del tobillo abriéndose hacia atrás (talón, tendón de Aquiles) y hacia
 *   delante (empeine que baja hasta la base de los dedos), hasta la planta. Van en la MISMA malla de la pierna: una
 *   sola superficie, pesada al hueso del tobillo por el skinning de la pierna (se mueve con el pie).
 * - `shapeBareFootSock`: da la huella real (talón estrecho, bola ancha), el ARCO interno, los maléolos (interno más
 *   alto) y el canal del Aquiles, sobre los vértices bajo el tobillo.
 * - `capSockSole`: cierra la planta en mallas abiertas (la pierna bifurcada del maniquí).
 * - `buildBareToesGeometry`: cinco dedos (el gordo más grueso y medial) en el marco del calzado, unidos a la bola.
 *
 * Marco del pie: planta en Y = 0, tobillo en Y = H (= footHeight) sobre z ≈ 0, +z hacia delante, x lateral.
 * LOD 2: sin dedos separados (el empeine llega más lejos).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createLoftedMeshGeometry, type LoftRing } from './humanGeometry';
import { averageCoincidentNormals } from './humanTorsoAnatomy';
import type { HumanLodLevel } from './humanTypes';

/** Sección de la pierna en el tobillo (marco del pie: x, z). */
export interface AnkleSection {
  rx: number;
  rz: number;
  offsetX?: number;
  offsetZ?: number;
}

export interface BareFootParams {
  /** Medidas del pie del perfil (las mismas que usa el calzado). */
  footLength: number;
  footWidth: number;
  /** Altura del tobillo sobre el suelo. */
  footHeight: number;
  /** +1 pie izquierdo del personaje (+x), −1 derecho: el dedo gordo y el arco quedan hacia la línea media. */
  side: 1 | -1;
  lod: HumanLodLevel;
  /** 0 = pie fino/huesudo … 1 = pie con grasa (más ancho, arco más bajo, maléolos menos marcados). */
  fat?: number;
  /** Sección de la pierna en el tobillo: los primeros anillos del pie la continúan. */
  ankle: AnkleSection;
}

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bump = (t: number): number => (Math.abs(t) >= 1 ? 0 : (1 - t * t) ** 2);
const lerpTable = (tab: readonly (readonly [number, number])[], x: number): number => {
  if (x <= tab[0]![0]) return tab[0]![1];
  for (let i = 1; i < tab.length; i++) {
    const [x1, y1] = tab[i]!;
    if (x <= x1) {
      const [x0, y0] = tab[i - 1]!;
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return tab[tab.length - 1]![1];
};

/**
 * Perfil del calcetín por altura t = Y/H: [t, talón (z/L), punta del empeine (z/L), semiancho (W)]. De la planta al
 * tobillo. La fila superior se sustituye por la sección real de la pierna.
 */
function sockProfile(withToes: boolean): Array<[number, number, number, number]> {
  const f = withToes ? 1 : 1.24; // sin dedos (LOD 2) el pie llega hasta su punta
  return [
    // Borde de la planta redondeado (antes 2 mm de bisel: se leía como la suela de un zapato)
    [0.0, -0.205, 0.455 * f, 0.34],
    [0.05, -0.248, 0.505 * f, 0.42],
    [0.12, -0.264, 0.52 * f, 0.44],
    [0.21, -0.268, 0.49 * f, 0.44],
    [0.32, -0.262, 0.43 * f, 0.43],
    [0.45, -0.246, 0.35 * f, 0.4],
    [0.6, -0.214, 0.275, 0.36],
    [0.76, -0.17, 0.2, 0.33],
  ];
}

/** Huella real a lo largo del pie (semiancho en W según z/L): talón estrecho, bola ancha. */
const FOOTPRINT: ReadonlyArray<readonly [number, number]> = [
  [-0.27, 0.16],
  [-0.24, 0.25],
  [-0.2, 0.285],
  [-0.1, 0.3],
  [0.0, 0.315],
  [0.1, 0.345],
  [0.2, 0.385],
  [0.3, 0.42],
  [0.39, 0.44],
  [0.46, 0.43],
  [0.52, 0.38],
  [0.62, 0.3],
];

/**
 * Anillos del pie bajo el tobillo, en espacio de la pierna con y RELATIVO AL TOBILLO (y = 0 en la articulación,
 * negativo hacia abajo). Ordenados de abajo arriba; no incluye el anillo del tobillo (lo pone la pierna).
 */
export function bareFootSockRings(p: BareFootParams): LoftRing[] {
  const L = p.footLength;
  const W = p.footWidth;
  const H = p.footHeight;
  const fat = Math.max(0, Math.min(1, p.fat ?? 0.3));
  const wk = 0.94 + 0.12 * fat;
  const medial = -p.side;
  const a = p.ankle;
  const oz = a.offsetZ ?? 0;
  const ox = a.offsetX ?? 0;
  const rows = sockProfile(p.lod < 2);
  const out: LoftRing[] = rows.map(([t, zb, zf, w]) => {
    const zB = zb * L;
    const zF = zf * L;
    return {
      y: t * H - H,
      rx: w * W * wk,
      rz: (zF - zB) / 2,
      offsetX: ox * smooth(0.3, 0.9, t) - medial * 0.01 * W * (1 - smooth(0.3, 0.9, t)),
      offsetZ: (zF + zB) / 2,
      planarity: 0.8 + 0.08 * t,
    };
  });
  // Justo bajo el tobillo: casi la sección de la pierna (algo más larga hacia el talón y el empeine).
  out.push({ y: -H * 0.1, rx: a.rx * 1.0, rz: a.rz * 1.04, offsetX: ox, offsetZ: oz + a.rz * 0.02, planarity: 0.88 });
  return out;
}

/**
 * Da forma a los vértices del pie (bajo el tobillo) de una malla de pierna: huella (talón estrecho, bola ancha), arco
 * interno, maléolos y canal del Aquiles. `ankleY` = y del tobillo en el espacio de la malla. Recalcula normales.
 */
export function shapeBareFootSock(geo: THREE.BufferGeometry, p: BareFootParams, ankleY: number): void {
  const L = p.footLength;
  const W = p.footWidth;
  const H = p.footHeight;
  const fat = Math.max(0, Math.min(1, p.fat ?? 0.3));
  const wk = 0.94 + 0.12 * fat;
  const medial = -p.side;
  const rings = bareFootSockRings(p);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const archH = H * (0.2 - 0.09 * fat);
  const ringAt = (yRel: number): LoftRing => {
    if (yRel <= rings[0]!.y) return rings[0]!;
    for (let i = 1; i < rings.length; i++) {
      const b = rings[i]!;
      if (yRel <= b.y) {
        const q = rings[i - 1]!;
        const t = (yRel - q.y) / Math.max(1e-6, b.y - q.y);
        const mix = (u: number, v: number) => u + (v - u) * t;
        return { y: yRel, rx: mix(q.rx, b.rx), rz: mix(q.rz, b.rz), offsetX: mix(q.offsetX ?? 0, b.offsetX ?? 0), offsetZ: mix(q.offsetZ ?? 0, b.offsetZ ?? 0), planarity: mix(q.planarity ?? 0.94, b.planarity ?? 0.94) };
      }
    }
    return rings[rings.length - 1]!;
  };
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const Y = y - ankleY + H;
    if (Y > H * 1.2) continue;
    // Huella: escala x según la forma real del pie a esa z (el anillo es un óvalo; el pie no).
    const wY = 1 - smooth(0.55 * H, 0.86 * H, Y);
    if (wY > 0) {
      const r = ringAt(Y - H);
      const pE = r.planarity ?? 0.94;
      const u = (z - (r.offsetZ ?? 0)) / Math.max(1e-5, r.rz);
      const nat = r.rx * Math.max(0.05, 1 - Math.abs(u) ** (2 / pE)) ** (pE / 2);
      const target = lerpTable(FOOTPRINT, z / L) * W * wk;
      // La punta del óvalo se ensancha casi hasta el final (la bola del pie es ancha: los dedos nacen DENTRO de ella)
      const k = Math.max(0.6, Math.min(2.4, target / nat));
      const endFade = 1 - Math.min(1, Math.abs(u)) ** 14;
      const s = 1 + (k - 1) * wY * endFade;
      const cx = r.offsetX ?? 0;
      x = cx + (x - cx) * s;
    }
    const m = (x * medial) / (0.4 * W); // 1 = borde medial, −1 = lateral
    // Arco interno: la planta sube por dentro entre el talón y la bola.
    if (Y < 0.36 * H) {
      const along = bump((z / L - 0.08) / 0.23);
      if (along > 0) y += archH * along * smooth(-0.2, 0.85, m) * (1 - Y / (0.36 * H)) ** 1.5;
    }
    // Maléolos (interno más alto y adelantado) y canal del Aquiles.
    const bone = 1 - 0.55 * fat;
    const mi = Math.exp(-(((x - medial * 0.3 * W) / (0.07 * W)) ** 2 + ((Y - 0.86 * H) / (0.12 * H)) ** 2 + ((z - 0.01 * L) / (0.05 * L)) ** 2));
    const mo = Math.exp(-(((x + medial * 0.3 * W) / (0.07 * W)) ** 2 + ((Y - 0.74 * H) / (0.12 * H)) ** 2 + ((z + 0.02 * L) / (0.05 * L)) ** 2));
    x += medial * (mi - mo) * 0.028 * W * bone;
    if (z < -0.08 * L && Y > 0.35 * H) {
      const ach = Math.exp(-((x / (0.09 * W)) ** 2)) * smooth(0.35 * H, 0.7 * H, Y);
      const groove = (1 - Math.exp(-((x / (0.17 * W)) ** 2))) * smooth(0.45 * H, 0.85 * H, Y);
      z += (groove - 0.4 * ach) * 0.011 * L * bone;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  averageCoincidentNormals(geo);
}

/**
 * Cierra la planta de una malla de pierna abierta por abajo (pierna bifurcada del maniquí): abanico desde el centro
 * del borde inferior, con todos los atributos extendidos (posición, normal, uv, pesos blandos…). Llamar ANTES de
 * `shapeBareFootSock` y del cálculo de pesos del skinning. Devuelve cuántos triángulos añadió.
 */
export function capSockSole(geo: THREE.BufferGeometry): number {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const index = geo.index;
  if (!index) return 0;
  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) minY = Math.min(minY, pos.getY(i));
  const isBottom = (i: number) => pos.getY(i) <= minY + 1e-5;
  // Aristas del borde inferior: usadas por un solo triángulo, con sus dos vértices abajo (orientadas como en él)
  const edges = new Map<string, [number, number]>();
  const count = new Map<string, number>();
  const idx = index.array;
  for (let t = 0; t < idx.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = idx[t + e]!;
      const b = idx[t + ((e + 1) % 3)]!;
      if (!isBottom(a) || !isBottom(b)) continue;
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      count.set(key, (count.get(key) ?? 0) + 1);
      edges.set(key, [a, b]);
    }
  }
  const border = [...edges].filter(([k]) => count.get(k) === 1).map(([, ab]) => ab);
  if (border.length < 3) return 0;
  let cx = 0;
  let cz = 0;
  const seen = new Set<number>();
  for (const [a] of border) {
    if (seen.has(a)) continue;
    seen.add(a);
    cx += pos.getX(a);
    cz += pos.getZ(a);
  }
  cx /= seen.size;
  cz /= seen.size;
  const ref = border[0]![0];
  const n = pos.count;
  for (const name of Object.keys(geo.attributes)) {
    const at = geo.attributes[name] as THREE.BufferAttribute;
    const size = at.itemSize;
    const arr = new (at.array.constructor as { new (n: number): Float32Array })(at.array.length + size);
    arr.set(at.array as Float32Array);
    for (let c = 0; c < size; c++) arr[n * size + c] = (at.array as Float32Array)[ref * size + c]!;
    if (name === 'position') arr.set([cx, minY, cz], n * 3);
    if (name === 'normal') arr.set([0, -1, 0], n * 3);
    geo.setAttribute(name, new THREE.BufferAttribute(arr, size, at.normalized));
  }
  const newIdx = Array.from(idx as ArrayLike<number>);
  for (const [a, b] of border) newIdx.push(b, a, n);
  geo.setIndex(newIdx);
  return border.length;
}

/**
 * Dedos del pie descalzo (marco del calzado: planta en y = 0). El gordo, más grueso y hacia la línea media; los
 * demás decrecientes. Cada dedo baja hacia la punta (la yema apoya) y nace dentro de la bola del pie. Una geometría.
 */
export function buildBareToesGeometry(p: Omit<BareFootParams, 'ankle'>): THREE.BufferGeometry | null {
  if (p.lod >= 2) return null;
  const L = p.footLength;
  const W = p.footWidth;
  const H = p.footHeight;
  const fat = Math.max(0, Math.min(1, p.fat ?? 0.3));
  const wk = 0.94 + 0.12 * fat;
  const hk = 0.95 + 0.1 * fat;
  const medial = -p.side;
  // [posición lateral (W, + hacia fuera), semiancho (W), semialto (H), punta (L)]
  const toes: Array<[number, number, number, number]> = [
    [-0.27, 0.12, 0.1, 0.655],
    [-0.06, 0.078, 0.078, 0.645],
    [0.1, 0.072, 0.072, 0.618],
    [0.23, 0.066, 0.066, 0.59],
    [0.345, 0.062, 0.06, 0.555],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [lx, tw, th, tip] of toes) {
    const x0 = -lx * W * medial; // + = lateral
    const w = tw * W * wk;
    const h = th * H * hk * 1.15;
    const z0 = 0.4 * L;
    const z1 = tip * L;
    const len = z1 - z0;
    // Estaciones a lo largo del dedo: [z, semiancho, altura del centro, semialto arriba, hueco bajo la yema]
    const st: Array<[number, number, number, number, number]> = [
      [z0, w * 0.95, h * 1.25, h * 1.1, h * 0.2],
      [z0 + len * 0.4, w, h * 1.02, h, h * 0.06],
      [z0 + len * 0.72, w * 0.96, h * 0.95, h * 0.88, 0],
      [z0 + len * 0.9, w * 0.8, h * 0.9, h * 0.7, h * 0.1],
      [z1, w * 0.3, h * 0.9, h * 0.25, h * 0.45],
    ];
    // Loft a lo largo de z (y del anillo = z del pie; z del anillo = −altura), luego girado al marco del pie.
    const rings: LoftRing[] = st.map(([z, sw, c, up, lift]) => ({
      y: z,
      rx: sw,
      rz: up,
      offsetX: x0,
      offsetZ: -c,
      frontScale: Math.max(1e-4, c - lift) / up,
      backScale: 1,
      planarity: 0.86,
    }));
    parts.push(createLoftedMeshGeometry(rings, p.lod === 0 ? 10 : 8, true, true, p.lod === 0 ? 1 : 0));
  }
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
  for (const g of parts) g.dispose();
  geo.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  geo.computeVertexNormals();
  averageCoincidentNormals(geo);
  return geo;
}
