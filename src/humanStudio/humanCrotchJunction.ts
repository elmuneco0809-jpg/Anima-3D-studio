/**
 * HBD 4.1 r2 — Unión tronco ↔ piernas sin costura (topología de «pantalón»).
 *
 * Antes el tronco terminaba en la entrepierna con una tapa plana y los muslos lo atravesaban: la intersección de dos
 * mallas dibujaba una línea con forma de calzón en la cadera (visible en el maniquí de forma). Aquí la piel del
 * tronco se BIFURCA: el anillo inferior del tronco (abierto) se reparte entre las dos piernas — cada una toma su mitad
 * exterior (frente → costado → espalda) y cierra por dentro con un arco que en la entrepierna está en el plano medio
 * (x = 0, las dos piernas comparten esa línea) y, al bajar, se abre hasta el contorno interior del muslo: la
 * entrepierna queda como una «V» redondeada, igual que en un maniquí.
 *
 * Reutilizable: piel del maniquí hoy; la misma unión sirve para pantalones/ropa interior construidos por capas.
 */
import * as THREE from 'three';
import type { LoftRing } from './humanGeometry';
import { sliceLoftRings } from './humanLimbAnatomy';
import { densifyRings, ringSurfacePoint } from './humanTorsoAnatomy';

export interface CrotchJunction {
  /** Segmentos radiales del loft del tronco (par). */
  segs: number;
  /** Anillo inferior del tronco SIN deformar, espacio de pelvis: (segs + 1) × xyz (s = 0 y s = segs coinciden). */
  ring: Float32Array;
  /** Altura de la unión (espacio de pelvis). */
  y: number;
}

/** Lee el primer anillo (inferior) de un loft `createLoftedMeshGeometry` abierto abajo. `yOffset` → espacio de pelvis. */
export function junctionFromLoft(geo: THREE.BufferGeometry, segs: number, yOffset: number): CrotchJunction {
  if (segs % 2 !== 0) throw new Error('humanCrotchJunction: el loft del tronco necesita segmentos pares');
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const ring = new Float32Array((segs + 1) * 3);
  for (let s = 0; s <= segs; s++) {
    ring[s * 3] = pos.getX(s);
    ring[s * 3 + 1] = pos.getY(s) + yOffset;
    ring[s * 3 + 2] = pos.getZ(s);
  }
  return { segs, ring, y: ring[1]! };
}

/** Índices del anillo del tronco que toma una pierna, de delante a atrás por fuera. */
export function junctionOuterIndices(segs: number, side: -1 | 1): number[] {
  const half = segs / 2;
  const out: number[] = [];
  for (let k = 0; k <= half; k++) out.push(side > 0 ? k : segs - k);
  return out;
}

export interface BifurcatedLegOptions {
  junction: CrotchJunction;
  side: -1 | 1;
  /** Posición lateral de la cadera (espacio de pelvis). La geometría sale en espacio de la cadera. */
  hipX: number;
  /** Anillos de la pierna en espacio de la cadera (y ascendente; la cadera está a la altura del origen de pelvis). */
  legRings: readonly LoftRing[];
  /** Tramo bajo la unión donde la forma pasa del medio anillo del tronco al contorno de la pierna. */
  transition: number;
  /** Paso vertical entre filas. */
  rowStep: number;
  /** Puntos del arco interior (sin contar los extremos delante/atrás). */
  innerCount: number;
  /**
   * Deformación en espacio de pelvis (volúmenes blandos: glúteo…), la MISMA función que deforma el tronco: el anillo de
   * unión queda idéntico al borde deformado del tronco. Escribe d (desplazamiento) y w (pesos de física).
   */
  displace?: (x: number, y: number, z: number, out: { d: [number, number, number]; w: [number, number, number] }) => void;
}

/**
 * Piel de una pierna que nace del anillo inferior del tronco. Fila 0 = unión (y = junction.y); las filas bajan hasta
 * el final de `legRings`. Devuelve geometría indexada en espacio de la cadera con normales, uv y `softW`.
 */
export function buildBifurcatedLegGeometry(o: BifurcatedLegOptions): { geo: THREE.BufferGeometry; cols: number; rows: number } {
  const { junction: J, side } = o;
  const segs = J.segs;
  const outerIdx = junctionOuterIndices(segs, side);
  const nOuter = outerIdx.length; // delante (0) … atrás (half)
  const nIn = Math.max(2, o.innerCount);
  const cols = nOuter + nIn;
  // Ángulos alrededor del eje de la pierna (0 = frente, hacia fuera = +x·side): los del tronco por fuera; el arco
  // interior reparte el resto de la vuelta.
  const phi: number[] = [];
  for (let k = 0; k < nOuter; k++) phi.push((side * Math.PI * k) / (nOuter - 1));
  for (let k = 1; k <= nIn; k++) phi.push(side * (Math.PI + (Math.PI * k) / (nIn + 1)));
  // Puntos de la unión (sin deformar, espacio de pelvis)
  const jx: number[] = [];
  const jz: number[] = [];
  for (const s of outerIdx) {
    jx.push(J.ring[s * 3]!);
    jz.push(J.ring[s * 3 + 2]!);
  }
  const zFront = jz[0]!;
  const zBack = jz[nOuter - 1]!;
  for (let k = 1; k <= nIn; k++) {
    const t = k / (nIn + 1);
    // De atrás hacia delante por el plano medio (las dos piernas comparten esta línea en la entrepierna)
    jx.push(0);
    jz.push(zBack + (zFront - zBack) * t);
  }
  // Filas: la unión y luego los anillos de la pierna densificados hacia abajo
  const bottomY = o.legRings[0]!.y;
  const firstY = J.y - o.rowStep * 0.5;
  const legRows = densifyRings(sliceLoftRings(o.legRings, bottomY, Math.max(bottomY + 0.01, firstY)), o.rowStep).reverse();
  const rows = 1 + legRows.length;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const softW = new Float32Array(rows * cols * 3);
  const tmp = { d: [0, 0, 0] as [number, number, number], w: [0, 0, 0] as [number, number, number] };
  const smooth = (t: number) => {
    const c = Math.min(1, Math.max(0, t));
    return c * c * (3 - 2 * c);
  };
  for (let r = 0; r < rows; r++) {
    const ring = r === 0 ? null : legRows[r - 1]!;
    const y = ring ? ring.y : J.y;
    const w = ring ? smooth((J.y - y) / o.transition) : 0;
    for (let c = 0; c < cols; c++) {
      let x = jx[c]!;
      let z = jz[c]!;
      if (ring) {
        const [lx, lz] = ringSurfacePoint(ring, phi[c]!);
        x += (lx + o.hipX - x) * w;
        z += (lz - z) * w;
      }
      tmp.d[0] = tmp.d[1] = tmp.d[2] = 0;
      tmp.w[0] = tmp.w[1] = tmp.w[2] = 0;
      o.displace?.(x, y, z, tmp);
      const i = r * cols + c;
      positions[i * 3] = x + tmp.d[0] - o.hipX;
      positions[i * 3 + 1] = y + tmp.d[1];
      positions[i * 3 + 2] = z + tmp.d[2];
      softW[i * 3] = tmp.w[0];
      softW[i * 3 + 1] = tmp.w[1];
      softW[i * 3 + 2] = tmp.w[2];
      uvs[i * 2] = c / cols;
      uvs[i * 2 + 1] = 1 - r / Math.max(1, rows - 1);
    }
  }
  const idx: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * cols + c;
      const b = r * cols + ((c + 1) % cols);
      const cc = (r + 1) * cols + c;
      const d = (r + 1) * cols + ((c + 1) % cols);
      idx.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('softW', new THREE.BufferAttribute(softW, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Orientación: la normal del punto más exterior de una fila media debe apuntar hacia fuera; si no, invertir.
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const probe = Math.floor(rows / 2) * cols + Math.floor((nOuter - 1) / 2);
  if (nrm.getX(probe) * side < 0) {
    const ia = geo.index!.array as Uint16Array | Uint32Array;
    for (let t = 0; t < ia.length; t += 3) {
      const tmpI = ia[t + 1]!;
      ia[t + 1] = ia[t + 2]!;
      ia[t + 2] = tmpI;
    }
    geo.index!.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { geo, cols, rows };
}

/**
 * Normales continuas en la unión: el borde del tronco y la fila 0 de la pierna comparten posición; cada malla calcula
 * su normal solo con sus triángulos (raya de sombreado). Se promedian y se escriben en ambas (mismas orientaciones de
 * espacio en la pose de enlace: tronco y cadera solo difieren en traslación).
 */
export function averageJunctionNormals(torsoGeo: THREE.BufferGeometry, legGeo: THREE.BufferGeometry, segs: number, side: -1 | 1): void {
  const nt = torsoGeo.attributes.normal as THREE.BufferAttribute;
  const nl = legGeo.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  junctionOuterIndices(segs, side).forEach((s, k) => {
    v.set(nt.getX(s) + nl.getX(k), nt.getY(s) + nl.getY(k), nt.getZ(s) + nl.getZ(k)).normalize();
    nl.setXYZ(k, v.x, v.y, v.z);
    nt.setXYZ(s, v.x, v.y, v.z);
    if (s === 0) nt.setXYZ(segs, v.x, v.y, v.z);
    if (s === segs) nt.setXYZ(0, v.x, v.y, v.z);
  });
  nt.needsUpdate = true;
  nl.needsUpdate = true;
}
