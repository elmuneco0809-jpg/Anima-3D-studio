/**
 * HBD 4.1 r3 — Pezones (pedido del usuario: «ponles pezones tanto a hombres como mujeres»). Detalle anatómico
 * sencillo y discreto: areola (disco algo más oscuro y rosado que la piel, con borde difuminado) y pezón (pequeño
 * relieve). SOLO adultos con el pecho al aire (maniquí de forma, torso descubierto); la puerta de edad es
 * `isAdultBody` y la decide el constructor.
 *
 * Arquitectura: una calcomanía conformada a la piel REAL. Cada vértice se proyecta con un rayo sobre los triángulos
 * de la malla del tronco (ya deformada por busto, vientre y relieve) y hereda, por coordenadas baricéntricas, la normal
 * y los pesos `softW` de la física de tejido blando: la calcomanía se mueve exactamente con la piel al rebotar. Así no
 * hay que densificar el tronco (el pezón mide < 1 cm y la piel tiene vértices cada ~2 cm). Reutilizable para cualquier
 * detalle pequeño pegado a la piel (lunares, cicatrices, tatuajes).
 */
import * as THREE from 'three';

export interface NippleSpec {
  /** Radio de la areola (m). */
  areolaR: number;
  /** Radio y altura del pezón (m). */
  papillaR: number;
  papillaH: number;
  /** Abombamiento leve de la areola (m). */
  mound: number;
  /** Multiplicador PERCEPTUAL (sRGB) del tono de piel para la areola. */
  tint: [number, number, number];
}

/** Medidas típicas de un adulto (areola ≈ 3–4.5 cm en mujeres según el busto, ≈ 2.5 cm en hombres). */
export function nippleSpecFor(feminine: boolean, bustAmt: number, scale = 1): NippleSpec {
  const b = Math.max(0, Math.min(1, bustAmt));
  return feminine
    ? {
        areolaR: (0.0155 + 0.0075 * b) * scale,
        papillaR: (0.0045 + 0.001 * b) * scale,
        papillaH: 0.0032 * scale,
        mound: 0.0012 * scale,
        tint: [0.8, 0.66, 0.63],
      }
    : { areolaR: 0.0125 * scale, papillaR: 0.0028 * scale, papillaH: 0.0013 * scale, mound: 0.0004 * scale, tint: [0.86, 0.74, 0.71] };
}

/** Color de la areola (espacio lineal de trabajo) a partir del tono de piel. */
export function areolaColor(skin: THREE.Color, tint: NippleSpec['tint']): THREE.Color {
  // El multiplicador es perceptual: en espacio lineal equivale a f^2.2.
  return new THREE.Color(skin.r * tint[0] ** 2.2, skin.g * tint[1] ** 2.2, skin.b * tint[2] ** 2.2);
}

interface SurfaceHit {
  p: THREE.Vector3;
  n: THREE.Vector3;
  w: [number, number, number] | null;
}

/** Rayo contra un subconjunto de triángulos (Möller–Trumbore, ambas caras). Devuelve el impacto más cercano. */
function raycastTris(geo: THREE.BufferGeometry, tris: Uint32Array, origin: THREE.Vector3, dir: THREE.Vector3): SurfaceHit | null {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const sw = geo.attributes.softW as THREE.BufferAttribute | undefined;
  const idx = geo.index;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const tv = new THREE.Vector3();
  const qv = new THREE.Vector3();
  let best = Infinity;
  let bi = -1;
  let bu = 0;
  let bv = 0;
  for (let k = 0; k < tris.length; k++) {
    const t = tris[k]!;
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    pv.crossVectors(dir, e2);
    const det = e1.dot(pv);
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det;
    tv.subVectors(origin, a);
    const u = tv.dot(pv) * inv;
    if (u < -1e-6 || u > 1 + 1e-6) continue;
    qv.crossVectors(tv, e1);
    const v = dir.dot(qv) * inv;
    if (v < -1e-6 || u + v > 1 + 1e-6) continue;
    const dist = e2.dot(qv) * inv;
    if (dist > 0 && dist < best) {
      best = dist;
      bi = t;
      bu = u;
      bv = v;
    }
  }
  if (bi < 0) return null;
  const i0 = idx ? idx.getX(bi * 3) : bi * 3;
  const i1 = idx ? idx.getX(bi * 3 + 1) : bi * 3 + 1;
  const i2 = idx ? idx.getX(bi * 3 + 2) : bi * 3 + 2;
  const w0 = 1 - bu - bv;
  const p = origin.clone().addScaledVector(dir, best);
  const n = new THREE.Vector3();
  if (nrm) {
    n.set(
      nrm.getX(i0) * w0 + nrm.getX(i1) * bu + nrm.getX(i2) * bv,
      nrm.getY(i0) * w0 + nrm.getY(i1) * bu + nrm.getY(i2) * bv,
      nrm.getZ(i0) * w0 + nrm.getZ(i1) * bu + nrm.getZ(i2) * bv
    );
  }
  if (n.lengthSq() < 1e-12) n.copy(dir).negate();
  n.normalize();
  if (n.dot(dir) > 0) n.negate();
  const w: [number, number, number] | null = sw
    ? [
        sw.getX(i0) * w0 + sw.getX(i1) * bu + sw.getX(i2) * bv,
        sw.getY(i0) * w0 + sw.getY(i1) * bu + sw.getY(i2) * bv,
        sw.getZ(i0) * w0 + sw.getZ(i1) * bu + sw.getZ(i2) * bv,
      ]
    : null;
  return { p, n, w };
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Calcomanía de areola + pezón sobre `skinGeo` (mismo espacio). `center` = punto aproximado sobre la piel (el vértice
 * del pecho o el punto del pectoral); `normalHint` = dirección hacia fuera aproximada. Devuelve geometría con
 * posición, normal, color (vértice) y `softW` si la piel lo tiene; null si la piel no está donde se esperaba.
 */
export function buildNippleDecal(
  skinGeo: THREE.BufferGeometry,
  center: THREE.Vector3,
  normalHint: THREE.Vector3,
  spec: NippleSpec,
  skinColor: THREE.Color,
  opts: { segments?: number; offset?: number } = {}
): THREE.BufferGeometry | null {
  const pos = skinGeo.attributes.position as THREE.BufferAttribute;
  const reach = spec.areolaR * 1.4 + 0.03;
  // Triángulos cercanos (prefiltro por centroide)
  const triCount = skinGeo.index ? skinGeo.index.count / 3 : pos.count / 3;
  const near: number[] = [];
  const tmp = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let t = 0; t < triCount; t++) {
    tmp.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      const i = skinGeo.index ? skinGeo.index.getX(t * 3 + k) : t * 3 + k;
      tmp.add(v.fromBufferAttribute(pos, i));
    }
    if (tmp.multiplyScalar(1 / 3).distanceTo(center) < reach) near.push(t);
  }
  if (near.length === 0) return null;
  const tris = Uint32Array.from(near);
  const lift = 0.05;
  // Marco local desde la normal real de la piel en el centro
  const n0 = normalHint.clone().normalize();
  const hit0 = raycastTris(skinGeo, tris, center.clone().addScaledVector(n0, lift), n0.clone().negate());
  if (!hit0) return null;
  const n = hit0.n.clone();
  const t1 = new THREE.Vector3(0, 1, 0).cross(n);
  if (t1.lengthSq() < 1e-8) t1.set(1, 0, 0);
  t1.normalize();
  const t2 = new THREE.Vector3().crossVectors(n, t1).normalize();
  const c0 = hit0.p;
  // Anillos: densos en el pezón, luego la areola y un borde difuminado que termina en el tono de piel exacto
  const radii = [0];
  for (const k of [0.35, 0.65, 0.9, 1.1, 1.35]) radii.push(k * spec.papillaR);
  for (const k of [0.5, 0.68, 0.82, 0.93, 1.04, 1.16, 1.3]) if (k * spec.areolaR > radii[radii.length - 1]! + 1e-4) radii.push(k * spec.areolaR);
  const NS = opts.segments ?? 24;
  const offset = opts.offset ?? 0.0004;
  const skinC = skinColor.clone();
  const areola = areolaColor(skinC, spec.tint);
  const papilla = areola.clone().multiplyScalar(0.9);
  const vCount = 1 + (radii.length - 1) * NS;
  const P = new Float32Array(vCount * 3);
  const C = new Float32Array(vCount * 3);
  const SN = new Float32Array(vCount * 3);
  const W = hit0.w ? new Float32Array(vCount * 3) : null;
  const col = new THREE.Color();
  const put = (i: number, r: number, h: SurfaceHit) => {
    const pr = r / spec.papillaR;
    const ar = r / spec.areolaR;
    const bump =
      offset +
      spec.papillaH * (1 - smoothstep(0.6, 1.25, pr)) * (1 - 0.15 * Math.min(1, pr * pr)) +
      (ar < 1 ? spec.mound * (1 - ar * ar) ** 2 : 0);
    P[i * 3] = h.p.x + h.n.x * bump;
    P[i * 3 + 1] = h.p.y + h.n.y * bump;
    P[i * 3 + 2] = h.p.z + h.n.z * bump;
    col.copy(skinC).lerp(areola, 1 - smoothstep(0.78, 1.12, ar)).lerp(papilla, 1 - smoothstep(0.85, 1.2, pr));
    C[i * 3] = col.r;
    C[i * 3 + 1] = col.g;
    C[i * 3 + 2] = col.b;
    SN[i * 3] = h.n.x;
    SN[i * 3 + 1] = h.n.y;
    SN[i * 3 + 2] = h.n.z;
    if (W && h.w) {
      W[i * 3] = h.w[0];
      W[i * 3 + 1] = h.w[1];
      W[i * 3 + 2] = h.w[2];
    }
  };
  put(0, 0, hit0);
  const o = new THREE.Vector3();
  const nd = n.clone().negate();
  for (let ri = 1; ri < radii.length; ri++) {
    for (let j = 0; j < NS; j++) {
      const phi = (j / NS) * Math.PI * 2;
      o.copy(c0).addScaledVector(t1, Math.cos(phi) * radii[ri]!).addScaledVector(t2, Math.sin(phi) * radii[ri]!).addScaledVector(n, lift);
      const h = raycastTris(skinGeo, tris, o, nd);
      if (!h) return null;
      put(1 + (ri - 1) * NS + j, radii[ri]!, h);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < NS; j++) index.push(0, 1 + j, 1 + ((j + 1) % NS));
  for (let ri = 1; ri < radii.length - 1; ri++) {
    const a0 = 1 + (ri - 1) * NS;
    const b0 = 1 + ri * NS;
    for (let j = 0; j < NS; j++) {
      const a = a0 + j;
      const b = a0 + ((j + 1) % NS);
      const c = b0 + j;
      const d = b0 + ((j + 1) % NS);
      index.push(a, c, d, a, d, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  if (W) geo.setAttribute('softW', new THREE.BufferAttribute(W, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // Normales: las del relieve en el pezón; hacia el borde, las de la piel (sin raya de sombreado en la unión).
  const nn = geo.attributes.normal as THREE.BufferAttribute;
  const m = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (let i = 0; i < vCount; i++) {
    const r = i === 0 ? 0 : radii[1 + Math.floor((i - 1) / NS)]!;
    const k = smoothstep(spec.papillaR * 1.4, spec.areolaR * 1.05, r);
    m.fromBufferAttribute(nn, i);
    s.set(SN[i * 3]!, SN[i * 3 + 1]!, SN[i * 3 + 2]!);
    m.lerp(s, k).normalize();
    nn.setXYZ(i, m.x, m.y, m.z);
  }
  nn.needsUpdate = true;
  return geo;
}
