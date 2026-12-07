/**
 * HBD 4.1 r6 — UNIÓN SUAVE entre piezas de piel (fábrica de humanos).
 *
 * Pedido del usuario: «los hombros siguen pareciendo piezas independientes… la transición entre cuello, hombros y
 * clavículas resulta algo artificial». Brazo, tronco y cuello son mallas que se cruzan; donde dos superficies se
 * cortan en ángulo queda una arista (línea de sombra, «hombrera»). Aquí cada malla se redondea contra la otra con una
 * unión suave tipo SDF (smooth-min polinómico): cerca de la intersección los vértices salen por su normal
 * `h²·k/4`, con `h = max(k − d, 0)/k` y `d` = distancia a la OTRA pieza (solo por fuera de ella). Las dos superficies
 * forman así un «filete» continuo (como el músculo y la piel reales) en vez de un corte.
 *
 * Reutilizable: las distancias salen de anillos de loft analíticos (`LoftRing`) en cualquier espacio (con desplazamiento).
 * Se aplica en la pose de enlace, antes del skinning; el filete del tronco queda en el tronco y el del brazo en el brazo.
 */
import * as THREE from 'three';
import type { LoftRing } from './humanGeometry';
import { sliceLoftRings } from './humanLimbAnatomy';

/** Distancia con signo aproximada a una superficie (+ fuera, − dentro), en el espacio de quien la usa. */
export type SkinSdf = (x: number, y: number, z: number) => number;

/**
 * Distancia aproximada a un loft de anillos (elipses/superelipses con escala delantera y trasera). `ox/oy/oz` = origen
 * del espacio de los anillos dentro del espacio de consulta. Por encima/debajo del loft la distancia crece con el hueco
 * vertical (un loft abierto no tapa nada fuera de su rango).
 */
export function loftRingsSdf(rings: readonly LoftRing[], ox = 0, oy = 0, oz = 0): SkinSdf {
  const ys = rings.map((r) => r.y);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  return (x, y, z) => {
    const ly = y - oy;
    const gap = ly < y0 ? y0 - ly : ly > y1 ? ly - y1 : 0;
    const r = sliceLoftRings(rings, Math.min(y1 - 1e-5, Math.max(y0, ly)), Math.min(y1, Math.max(y0, ly) + 1e-5))[0];
    if (!r) return 1;
    const dx = x - ox - (r.offsetX ?? 0);
    const dz = z - oz - (r.offsetZ ?? 0);
    const p = r.planarity ?? 0.94;
    const zs = dz >= 0 ? (r.frontScale ?? 1) : (r.backScale ?? 1);
    const a = (Math.abs(dx) / Math.max(1e-4, r.rx)) ** (2 / p);
    const b = (Math.abs(dz) / Math.max(1e-4, r.rz * zs)) ** (2 / p);
    const lam = (a + b) ** (p / 2);
    const len = Math.hypot(dx, dz);
    const radial = lam > 1e-6 ? len * (1 - 1 / lam) : -Math.min(r.rx, r.rz);
    return gap > 0 ? Math.hypot(Math.max(0, radial), gap) : radial;
  };
}

/** La menor de varias distancias (unión de piezas). */
export function unionSdf(...fs: SkinSdf[]): SkinSdf {
  return (x, y, z) => {
    let d = Infinity;
    for (const f of fs) d = Math.min(d, f(x, y, z));
    return d;
  };
}

export interface FilletOptions {
  /** Radio de la unión (m): la superficie sale hasta k/4 en la intersección y vuelve a 0 a la distancia k. */
  k: number;
  /** 0..1 por vértice (espacio de la malla): limita la zona tratada (p. ej. solo hombros y cuello). */
  mask?: (x: number, y: number, z: number) => number;
  /** Desplazamiento del espacio de la malla al espacio de `other`. */
  offset?: [number, number, number];
}

/**
 * Redondea `geo` contra la pieza `other` (unión suave). Devuelve cuántos vértices se movieron. Recalcula normales.
 * Los vértices DENTRO de la otra pieza no se tocan (quedan ocultos).
 */
export function filletAgainst(geo: THREE.BufferGeometry, other: SkinSdf, o: FilletOptions): number {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const [ox, oy, oz] = o.offset ?? [0, 0, 0];
  let moved = 0;
  const push = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const m = o.mask ? o.mask(x, y, z) : 1;
    if (m <= 0) continue;
    const d = other(x + ox, y + oy, z + oz);
    if (d < 0 || d >= o.k) continue;
    const h = (o.k - d) / o.k;
    push[i] = ((h * h * o.k) / 4) * m;
  }
  // Mismo empuje en vértices coincidentes (costuras del loft): sin grietas
  const key = (i: number) => `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
  const groups = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) if (push[i]! > 0) groups.set(key(i), Math.max(groups.get(key(i)) ?? 0, push[i]!));
  if (groups.size === 0) return 0;
  for (let i = 0; i < pos.count; i++) {
    const p = groups.get(key(i));
    if (!p) continue;
    pos.setXYZ(i, pos.getX(i) + nor.getX(i) * p, pos.getY(i) + nor.getY(i) * p, pos.getZ(i) + nor.getZ(i) * p);
    moved++;
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return moved;
}
