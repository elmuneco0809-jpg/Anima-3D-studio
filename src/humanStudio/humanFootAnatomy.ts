/**
 * HBD 4.1 r6 — PIE DESCALZO ANATÓMICO (fábrica de humanos).
 *
 * Pedido del usuario: «las manos y los pies necesitan mayor refinamiento anatómico» (y antes: pies descalzos en el
 * modo maniquí). Hasta ahora un pie sin calzado era un tubo con tapa (o la sandalia). Aquí el pie se modela como en
 * un personaje de animación semirrealista:
 * - un loft a lo LARGO del pie (secciones ancho × alto desde el talón a la bola): talón redondo detrás del tobillo,
 *   empeine alto que baja hacia los dedos, borde interno recto y externo curvo, planta plana;
 * - el ARCO interno levanta la planta por el lado medial (el pie no apoya entero);
 * - cinco DEDOS propios (el gordo más grueso y medial, los demás decrecientes) unidos a la bola con una unión suave
 *   (`filletAgainst`), sin costura;
 * - maléolos (tobillo interno más alto y adelantado que el externo) y tendón de Aquiles en el empeine/talón.
 *
 * Reutilizable: geometría en el marco del calzado (planta en y = 0, +z hacia delante, x lateral), con lado (`side`)
 * para poner el dedo gordo dentro. LOD 2: un solo loft sin dedos separados (multitudes/móvil).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createLoftedMeshGeometry, type LoftRing } from './humanGeometry';
import { filletAgainst, loftRingsSdf, type SkinSdf } from './humanSkinFillet';
import { averageCoincidentNormals } from './humanTorsoAnatomy';
import type { HumanLodLevel } from './humanTypes';

export interface BareFootParams {
  /** Medidas del pie del perfil (las mismas que usa el calzado). */
  footLength: number;
  footWidth: number;
  /** Altura del tobillo sobre el suelo. */
  footHeight: number;
  /** +1 pie izquierdo del personaje (+x), −1 derecho: el dedo gordo queda hacia la línea media. */
  side: 1 | -1;
  lod: HumanLodLevel;
  /** 0 = pie fino/huesudo … 1 = pie con grasa (más ancho y alto, arco más bajo). */
  fat?: number;
  /**
   * Sección de la pierna a la altura del tobillo (marco del pie: x, z). El pie sube por encima del tobillo con esa
   * misma sección, así la pierna entra en él sin escalón ni «puño» (la piel de la pierna termina dentro).
   */
  ankle?: { rx: number; rz: number; offsetX?: number; offsetZ?: number };
}

/** Sección del pie: z (largo), semiancho, altura del centro y semialtura arriba (abajo llega al suelo). */
interface FootStation {
  z: number;
  w: number;
  c: number;
  up: number;
  /** Desplazamiento lateral (+ hacia fuera del pie). */
  off?: number;
  /** Planta (abajo) un poco por encima del suelo: queda en el aire (dedo, arco). */
  lift?: number;
}

/**
 * Anillos de loft a lo largo de z (en el espacio del loft: «y» del anillo = z del pie; «z» del anillo = −altura).
 * `rz` = semialtura arriba (backScale 1), `frontScale` = semialtura abajo / arriba.
 */
function stationsToRings(st: readonly FootStation[], medial: number, planarity: number): LoftRing[] {
  return st.map((s) => {
    const down = Math.max(1e-4, s.c - (s.lift ?? 0));
    return {
      y: s.z,
      rx: s.w,
      rz: s.up,
      offsetX: -(s.off ?? 0) * medial,
      offsetZ: -s.c,
      frontScale: down / s.up,
      backScale: 1,
      planarity,
    };
  });
}

/** Loft → marco del pie: el eje del loft (y) pasa a +z y la «z» del anillo pasa a −y. Mantiene el sentido de las caras. */
function loftToFoot(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  return geo;
}

/** Estaciones del cuerpo del pie (talón → bola, o → punta en LOD 2), con la columna del tobillo si hay pierna. */
function bareFootStations(p: BareFootParams): { st: FootStation[]; medial: number; wk: number; hk: number; withToes: boolean } {
  const L = p.footLength;
  const W = p.footWidth;
  const H = p.footHeight;
  const fat = Math.max(0, Math.min(1, p.fat ?? 0.3));
  // medial = dirección de la línea media del cuerpo en x (el pie izquierdo, en +x, tiene el dedo gordo hacia −x).
  const medial = -p.side;
  const wk = 0.94 + 0.12 * fat; // pies con grasa: más anchos
  const hk = 0.95 + 0.1 * fat;
  const withToes = p.lod < 2;

  // Talón (detrás del tobillo) → tobillo → empeine → bola. Con dedos, el cuerpo termina en la base de los dedos.
  const st: FootStation[] = [
    { z: -0.268 * L, w: 0.07 * W, c: 0.3 * H, up: 0.1 * H },
    { z: -0.255 * L, w: 0.2 * W * wk, c: 0.31 * H, up: 0.22 * H },
    { z: -0.225 * L, w: 0.285 * W * wk, c: 0.34 * H * hk, up: 0.31 * H * hk },
    { z: -0.16 * L, w: 0.315 * W * wk, c: 0.42 * H * hk, up: 0.42 * H * hk },
    { z: -0.06 * L, w: 0.32 * W * wk, c: 0.5 * H * hk, up: 0.5 * H * hk, off: 0.01 * W },
    { z: 0.05 * L, w: 0.34 * W * wk, c: 0.44 * H * hk, up: 0.42 * H * hk, off: 0.025 * W },
    { z: 0.17 * L, w: 0.38 * W * wk, c: 0.36 * H * hk, up: 0.33 * H * hk, off: 0.03 * W },
    { z: 0.29 * L, w: 0.42 * W * wk, c: 0.28 * H * hk, up: 0.25 * H * hk, off: 0.015 * W },
    { z: 0.39 * L, w: 0.44 * W * wk, c: 0.22 * H * hk, up: 0.2 * H * hk, off: -0.005 * W },
  ];
  if (withToes) {
    st.push(
      { z: 0.455 * L, w: 0.43 * W * wk, c: 0.18 * H * hk, up: 0.165 * H * hk, off: -0.01 * W },
      { z: 0.5 * L, w: 0.37 * W * wk, c: 0.155 * H, up: 0.12 * H, off: -0.01 * W, lift: 0.01 * H },
      { z: 0.515 * L, w: 0.22 * W, c: 0.15 * H, up: 0.06 * H, off: -0.01 * W, lift: 0.04 * H }
    );
  } else {
    st.push(
      { z: 0.5 * L, w: 0.41 * W * wk, c: 0.15 * H, up: 0.14 * H, off: -0.01 * W },
      { z: 0.6 * L, w: 0.33 * W * wk, c: 0.1 * H, up: 0.09 * H, off: -0.02 * W },
      { z: 0.64 * L, w: 0.16 * W, c: 0.08 * H, up: 0.05 * H, off: -0.02 * W, lift: 0.01 * H }
    );
  }
  if (p.ankle) fitAnkleColumn(st, p.ankle, H);
  return { st, medial, wk, hk, withToes };
}

/**
 * Geometría del pie descalzo, en el marco del calzado (planta en y = 0, tobillo en y = footHeight sobre z ≈ 0).
 * Devuelve una sola geometría (un draw call por pie), con normales suaves.
 */
export function buildBareFootGeometry(p: BareFootParams): THREE.BufferGeometry {
  const L = p.footLength;
  const W = p.footWidth;
  const H = p.footHeight;
  const fat = Math.max(0, Math.min(1, p.fat ?? 0.3));
  const radial = p.lod === 0 ? 18 : p.lod === 1 ? 14 : 10;
  const { st, medial, wk, hk, withToes } = bareFootStations(p);
  const bodyRings = stationsToRings(st, medial, 0.82);
  const body = createLoftedMeshGeometry(bodyRings, radial, true, true, p.lod === 0 ? 2 : 1);

  const parts: THREE.BufferGeometry[] = [];
  if (withToes) {
    const bodySdf = loftRingsSdf(bodyRings);
    // Dedos: [posición lateral (fracción de W, + hacia fuera), semiancho, semialto, punta (fracción de L)]
    const toes: Array<[number, number, number, number]> = [
      [-0.27, 0.12, 0.1, 0.655],
      [-0.06, 0.078, 0.078, 0.645],
      [0.1, 0.072, 0.072, 0.618],
      [0.23, 0.066, 0.066, 0.59],
      [0.345, 0.062, 0.06, 0.555],
    ];
    for (const [lx, tw, th, tip] of toes) {
      const x = lx * W * medial * -1; // + = lateral
      const w = tw * W * wk;
      const h = th * H * hk * 1.15;
      const z0 = 0.43 * L;
      const z1 = tip * L;
      const len = z1 - z0;
      // El dedo baja hacia la punta (la yema apoya en el suelo) y la uña queda arriba algo plana.
      const toeSt: FootStation[] = [
        { z: z0, w: w * 0.95, c: h * 1.2, up: h * 1.05, off: 0, lift: h * 0.15 },
        { z: z0 + len * 0.35, w: w, c: h * 1.02, up: h, lift: h * 0.06 },
        { z: z0 + len * 0.7, w: w * 0.96, c: h * 0.95, up: h * 0.88 },
        { z: z0 + len * 0.9, w: w * 0.8, c: h * 0.9, up: h * 0.7, lift: h * 0.1 },
        { z: z1, w: w * 0.3, c: h * 0.9, up: h * 0.25, lift: h * 0.45 },
      ];
      const rings = stationsToRings(toeSt, medial, 0.86).map((r) => ({ ...r, offsetX: (r.offsetX ?? 0) + x }));
      const toe = createLoftedMeshGeometry(rings, p.lod === 0 ? 10 : 8, true, true, p.lod === 0 ? 1 : 0);
      // Raíz del dedo fundida con la bola del pie (sin arista). Solo el tramo trasero del dedo.
      filletAgainst(toe, bodySdf, { k: Math.max(0.004, h * 0.7), mask: (_x, y) => 1 - smooth(z0 + len * 0.25, z0 + len * 0.55, y) });
      parts.push(toe);
    }
  }
  parts.unshift(body);
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
  for (const g of parts) g.dispose();
  loftToFoot(geo);

  // Arco interno, maléolos y Aquiles (desplazamientos en el marco del pie).
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const archH = H * (0.2 - 0.09 * fat);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const m = (x * medial) / (0.4 * W); // 1 = borde medial, −1 = borde lateral
    // Arco: la planta sube por dentro entre el talón y la bola.
    const along = bump((z / L - 0.06) / 0.24);
    if (along > 0 && m > -0.3 && y < 0.45 * H) {
      const side = smooth(-0.3, 0.9, m);
      y += archH * along * side * (1 - y / (0.45 * H)) ** 1.5;
    }
    // Maléolos: interno más alto y adelantado, externo más bajo y atrás.
    const mi = gauss3(x - medial * 0.3 * W, y - 0.82 * H, z - 0.0 * L, 0.06 * W, 0.11 * H, 0.05 * L);
    const mo = gauss3(x + medial * 0.3 * W, y - 0.7 * H, z + 0.03 * L, 0.06 * W, 0.11 * H, 0.05 * L);
    x += medial * (mi - mo) * 0.03 * W * (1 - 0.5 * fat);
    // Tendón de Aquiles: canal a los lados detrás del tobillo (el talón queda redondo debajo).
    if (z < -0.12 * L && y > 0.45 * H) {
      const ach = Math.exp(-((x / (0.09 * W)) ** 2)) * smooth(0.45 * H, 0.75 * H, y);
      const groove = (1 - Math.exp(-((x / (0.16 * W)) ** 2))) * smooth(0.5 * H, 0.85 * H, y);
      z -= ach * 0.012 * L * (1 - 0.6 * fat);
      z += groove * 0.012 * L * (1 - 0.6 * fat);
    }
    pos.setXYZ(i, x, Math.max(0, y), z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  averageCoincidentNormals(geo);
  return geo;
}

/**
 * El tobillo: entre el talón y el empeine el pie sube hasta ≈1.15·H con casi el ancho de la pierna, para que la
 * pierna (que termina dentro) se una con él sin escalón. Inserta estaciones en la columna y las ordena.
 */
function fitAnkleColumn(st: FootStation[], ankle: NonNullable<BareFootParams['ankle']>, H: number): void {
  const oz = ankle.offsetZ ?? 0;
  const az = ankle.rz;
  for (const t of [-0.75, -0.4, 0, 0.4, 0.75]) {
    const z = oz + t * az;
    if (st.some((q) => Math.abs(q.z - z) < az * 0.12)) continue;
    st.push(sampleStation(st, z));
  }
  st.sort((a, b) => a.z - b.z);
  for (const q of st) {
    const t = (q.z - oz) / (az * 1.08);
    if (Math.abs(t) >= 1) continue;
    const col = Math.sqrt(1 - t * t);
    // Algo MÁS ESTRECHO que la pierna: arriba queda dentro de ella y el pie sale de la pierna más abajo, donde se
    // ensancha (cruce con ángulo claro, que la unión suave redondea; superficies casi coincidentes dejaban una raya).
    const top = 1.15 * H * col ** 0.45;
    const w = ankle.rx * 0.9 * col ** 0.6;
    if (q.w < w) q.w = w;
    if (q.c + q.up < top) {
      q.c = Math.max(q.c, top * 0.5);
      q.up = top - q.c;
    }
  }
}

function sampleStation(st: readonly FootStation[], z: number): FootStation {
  const s = [...st].sort((a, b) => a.z - b.z);
  let i = 0;
  while (i < s.length - 2 && s[i + 1]!.z < z) i++;
  const a = s[i]!;
  const b = s[i + 1]!;
  const t = Math.max(0, Math.min(1, (z - a.z) / Math.max(1e-6, b.z - a.z)));
  const mix = (u: number, v: number) => u + (v - u) * t;
  return { z, w: mix(a.w, b.w), c: mix(a.c, b.c), up: mix(a.up, b.up), off: mix(a.off ?? 0, b.off ?? 0), lift: mix(a.lift ?? 0, b.lift ?? 0) };
}

function smooth(a: number, b: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function bump(t: number): number {
  return Math.abs(t) >= 1 ? 0 : (1 - t * t) ** 2;
}
function gauss3(dx: number, dy: number, dz: number, sx: number, sy: number, sz: number): number {
  return Math.exp(-((dx / sx) ** 2 + (dy / sy) ** 2 + (dz / sz) ** 2));
}

/**
 * Anillo donde termina la piel de la pierna dentro del pie descalzo (espacio de la pierna, y relativo al tobillo):
 * un poco más estrecho que la sección del tobillo y por debajo de él, oculto dentro de la columna del pie.
 */
export function bareFootLegEndRing(ankle: { rx: number; rz: number; offsetX?: number; offsetZ?: number }, footHeight: number): LoftRing {
  return {
    y: -footHeight * 0.35,
    rx: ankle.rx * 0.86,
    rz: ankle.rz * 0.8,
    offsetX: ankle.offsetX ?? 0,
    offsetZ: ankle.offsetZ ?? 0,
    planarity: 0.9,
  };
}

/**
 * Distancia aproximada al cuerpo del pie descalzo (marco del calzado: planta en y = 0), para que la pierna se una a él
 * con la misma unión suave que el pie hace contra la pierna (unión de los dos lados: sin escalón en el cruce).
 */
export function bareFootSdf(p: BareFootParams): SkinSdf {
  const { st, medial } = bareFootStations(p);
  const f = loftRingsSdf(stationsToRings(st, medial, 0.82));
  return (x, y, z) => f(x, z, -y);
}
