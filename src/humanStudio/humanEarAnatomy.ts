/**
 * Orejas pegadas a la cabeza real (pedido del usuario, dic-08: «las orejas no están pegadas al cráneo»).
 *
 * Antes la oreja era un disco colocado a una distancia FIJA del centro (`headW·0.5`) y girado: solo tocaba la piel en
 * una línea y, al cambiar el cráneo (ancho, grasa, edad), flotaba o se hundía. Ahora:
 *  1. `createHeadSideSurface` mide la superficie ESCULPIDA de la cabeza en la zona de la oreja (rayos contra los
 *     triángulos de esa zona, no un elipsoide teórico).
 *  2. El ancla se coloca sobre esa superficie.
 *  3. `attachEarToHead` desplaza cada columna de la oreja para que su cara interna quede SOBRE la piel: pegada (raíz y
 *     concha, 0.8 mm dentro) en la parte delantera y separándose gradualmente hacia el borde trasero del hélix según
 *     `earProtrusion` (ángulo cefaloauricular), con el lóbulo casi pegado.
 * Módulo compartido: lo usan el constructor de humanos (Human Studio, fábrica, producciones).
 */
import * as THREE from 'three';

/**
 * Proporciones REALES del pabellón auricular (antropometría, pedido del usuario: «busca medidas reales»):
 *  - Largo de la oreja: ≈ 52 mm al nacer; mujeres ≈ 60–61 mm y hombres ≈ 63–65 mm a los 20 años; sigue creciendo con
 *    la edad (≈ 72 mm mujeres / ≈ 78 mm hombres después de los 70) — estudio de Berlín (1 448 orejas) y adultos jóvenes
 *    18–25 años (341 personas). Ancho ≈ 31 mm (M) / 33 mm (H): ancho/largo ≈ 0.52, baja con la edad.
 *  - Proyección (hélix ↔ cráneo) ≈ 17 mm; crecimiento vertical casi completo a los 11–12 años.
 *  - Canon: el borde superior a la altura de la ceja y el lóbulo a la altura de la base de la nariz; los ojos a media
 *    altura de la cabeza (vértice–mentón), eje de la oreja inclinado ~15° hacia atrás.
 * Con la altura real de la cabeza (≈ 190 mm a los 6 años, 205 a los 12, ≈ 217 mm mujeres / 232 mm hombres adultos)
 * la oreja mide ≈ 0.285 de la altura de la cabeza en niños, adolescentes y adultos, y sube a ≈ 0.33 a los 75 años. Se
 * aplica como PROPORCIÓN de la cabeza estilizada (más grande que la real) para conservar la estructura real.
 */
export interface EarProportions {
  /** Largo de la oreja / altura de la cabeza (vértice–mentón). */
  lengthToHeadH: number;
  /** Ancho / largo. */
  widthToLength: number;
  /** Edad estimada en años (de los morfos faciales). */
  years: number;
}

/** Edad en años a partir de los morfos faciales (inversa de facialAgeFromYears). */
export function yearsFromFacialAge(childness: number, seniority: number): number {
  if (childness > 1e-4) return 17 - 11 * Math.pow(Math.min(1, childness), 1 / 0.9);
  if (seniority > 1e-4) return 50 + 25 * Math.min(1, seniority);
  return 30;
}

export function earProportions(childness: number, seniority: number): EarProportions {
  const years = yearsFromFacialAge(childness, seniority);
  const t = Math.min(1, Math.max(0, (years - 30) / 45));
  const old = t * t * (3 - 2 * t);
  const kid = Math.min(1, Math.max(0, (14 - years) / 8));
  return {
    lengthToHeadH: 0.285 + 0.047 * old,
    widthToLength: 0.52 + 0.04 * kid - 0.04 * old,
    years,
  };
}

export interface HeadSideRegion {
  yMin: number;
  yMax: number;
  zMin: number;
  zMax: number;
}

/** |x| de la superficie exterior de la cabeza en el lado `side` para (y, z) del espacio de la cabeza, o null. */
export type HeadSideSurface = (y: number, z: number) => number | null;

/**
 * Superficie lateral de la cabeza en una región: filtra los triángulos de ese lado y zona y lanza un rayo horizontal
 * desde fuera hacia el centro (devuelve el impacto más exterior).
 */
export function createHeadSideSurface(geo: THREE.BufferGeometry, side: 1 | -1, region: HeadSideRegion): HeadSideSurface {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const index = geo.index;
  const triCount = index ? index.count / 3 : pos.count / 3;
  const tris: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const vi = (t: number, k: number) => (index ? index.getX(t * 3 + k) : t * 3 + k);
  const inRegion = (v: THREE.Vector3) => v.y >= region.yMin && v.y <= region.yMax && v.z >= region.zMin && v.z <= region.zMax;
  for (let t = 0; t < triCount; t++) {
    a.fromBufferAttribute(pos, vi(t, 0));
    b.fromBufferAttribute(pos, vi(t, 1));
    c.fromBufferAttribute(pos, vi(t, 2));
    if (side * a.x <= 0 && side * b.x <= 0 && side * c.x <= 0) continue;
    if (!inRegion(a) && !inRegion(b) && !inRegion(c)) continue;
    tris.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const dir = new THREE.Vector3(-side, 0, 0);
  return (y, z) => {
    ray.set(new THREE.Vector3(side * 10, y, z), dir);
    let best: number | null = null;
    for (let i = 0; i < tris.length; i += 9) {
      a.set(tris[i]!, tris[i + 1]!, tris[i + 2]!);
      b.set(tris[i + 3]!, tris[i + 4]!, tris[i + 5]!);
      c.set(tris[i + 6]!, tris[i + 7]!, tris[i + 8]!);
      if (ray.intersectTriangle(a, b, c, false, hit)) {
        const x = side * hit.x;
        if (best === null || x > best) best = x;
      }
    }
    return best;
  };
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * Separación deseada entre la cara interna de la oreja y la piel, en coordenadas normalizadas de la oreja
 * (yn −1 lóbulo … +1 hélix superior; zn −1 borde trasero … +1 trago). Negativa = embebida (pegada).
 */
export function earGapProfile(yn: number, zn: number, size: number, protrusion: number): number {
  const embed = -0.0008;
  const back = 1 - smooth(-0.85, -0.15, zn); // 0 delante → 1 en el borde trasero
  const top = smooth(0.35, 0.95, yn);
  const lobe = smooth(-0.55, -0.95, yn);
  const p = Math.max(0.3, protrusion);
  const gap = size * (0.18 * back + 0.05 * top * (1 - back * 0.5)) * p * (1 - 0.75 * lobe);
  return embed + gap;
}

/**
 * Pega la oreja a la cabeza: `earGeo` en coordenadas locales de la oreja (cara externa +X, delante +Z), `local2head`
 * su matriz local→cabeza (incluido el espejo del lado). Devuelve una geometría NUEVA con cada columna (y, z de la oreja)
 * desplazada en X de la cabeza para que su cara interna siga `earGapProfile` sobre la superficie medida.
 */
export function attachEarToHead(
  earGeo: THREE.BufferGeometry,
  local2head: THREE.Matrix4,
  side: 1 | -1,
  surface: HeadSideSurface,
  size: number,
  protrusion: number,
): THREE.BufferGeometry {
  const geo = earGeo.clone();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const head2local = local2head.clone().invert();
  const N = 10;
  const halfY = size * 0.55;
  const halfZ = size * 0.36;
  const cell = (ly: number, lz: number) => {
    const iy = Math.min(N - 1, Math.max(0, Math.floor(((ly + halfY) / (2 * halfY)) * N)));
    const iz = Math.min(N - 1, Math.max(0, Math.floor(((lz + halfZ) / (2 * halfZ)) * N)));
    return iy * N + iz;
  };
  // 1. Separación actual mínima (= cara interna) por columna y separación deseada
  const minGap = new Float32Array(N * N).fill(Infinity);
  const q = new THREE.Vector3();
  const p = new THREE.Vector3();
  const surfCache = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    q.copy(p).applyMatrix4(local2head);
    const s = surface(q.y, q.z);
    surfCache[i] = s === null ? NaN : s;
    if (s === null) continue;
    const k = cell(p.y, p.z);
    minGap[k] = Math.min(minGap[k]!, side * q.x - s);
  }
  // Rellena columnas vacías con la media de las vecinas (varias pasadas)
  for (let pass = 0; pass < N; pass++) {
    let empty = 0;
    for (let iy = 0; iy < N; iy++) {
      for (let iz = 0; iz < N; iz++) {
        const k = iy * N + iz;
        if (Number.isFinite(minGap[k]!)) continue;
        let sum = 0;
        let n = 0;
        for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const y2 = iy + dy;
          const z2 = iz + dz;
          if (y2 < 0 || z2 < 0 || y2 >= N || z2 >= N) continue;
          const v = minGap[y2 * N + z2]!;
          if (Number.isFinite(v)) {
            sum += v;
            n++;
          }
        }
        if (n) minGap[k] = sum / n;
        else empty++;
      }
    }
    if (!empty) break;
  }
  // 2. Desplazamiento por columna (suavizado 3×3 para que no se marquen las celdas)
  const shift = new Float32Array(N * N);
  for (let iy = 0; iy < N; iy++) {
    for (let iz = 0; iz < N; iz++) {
      const yn = ((iy + 0.5) / N) * 2 - 1;
      const zn = ((iz + 0.5) / N) * 2 - 1;
      const g = minGap[iy * N + iz]!;
      shift[iy * N + iz] = Number.isFinite(g) ? earGapProfile(yn, zn, size, protrusion) - g : 0;
    }
  }
  const blurred = new Float32Array(N * N);
  for (let iy = 0; iy < N; iy++) {
    for (let iz = 0; iz < N; iz++) {
      let sum = 0;
      let w = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const y2 = iy + dy;
          const z2 = iz + dz;
          if (y2 < 0 || z2 < 0 || y2 >= N || z2 >= N) continue;
          const ww = dy === 0 && dz === 0 ? 2 : 1;
          sum += shift[y2 * N + z2]! * ww;
          w += ww;
        }
      }
      blurred[iy * N + iz] = sum / w;
    }
  }
  // Interpolación bilineal del desplazamiento en (y, z) locales
  const shiftAt = (ly: number, lz: number) => {
    const fy = Math.min(N - 1.001, Math.max(0, ((ly + halfY) / (2 * halfY)) * N - 0.5));
    const fz = Math.min(N - 1.001, Math.max(0, ((lz + halfZ) / (2 * halfZ)) * N - 0.5));
    const y0 = Math.floor(fy);
    const z0 = Math.floor(fz);
    const ty = fy - y0;
    const tz = fz - z0;
    const at = (y: number, z: number) => blurred[Math.min(N - 1, y) * N + Math.min(N - 1, z)]!;
    return (at(y0, z0) * (1 - tz) + at(y0, z0 + 1) * tz) * (1 - ty) + (at(y0 + 1, z0) * (1 - tz) + at(y0 + 1, z0 + 1) * tz) * ty;
  };
  // 3. Mueve cada vértice en X de la cabeza
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    q.copy(p).applyMatrix4(local2head);
    q.x += side * shiftAt(p.y, p.z);
    p.copy(q).applyMatrix4(head2local);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
