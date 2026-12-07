/**
 * Piel continua de extremidades (fábrica de humanos): brazo (hombro → codo → muñeca) y pierna (cadera → rodilla →
 * tobillo) como UNA malla deformada por los huesos (skinning lineal), como en la animación 3D, en vez de piezas
 * rígidas con tapas y esferas en las articulaciones (que se veían como «círculos» y costuras de maniquí).
 *
 * Una cadena vive en el espacio de su hueso raíz (hombro/cadera; y = 0 en la articulación, −Y hacia la punta) con
 * la extremidad recta. Cada vértice reparte su peso según su altura: un solo hueso en el tramo, mezcla suave en una
 * franja alrededor de cada articulación (codo/rodilla, muñeca/tobillo) y, arriba, una parte del hueso padre
 * (tronco/pelvis) para que el deltoides y la ingle no se separen del cuerpo al mover la extremidad. Piel y ropa de
 * la extremidad (mangas, perneras, puños) usan la MISMA cadena: se deforman igual y la holgura se conserva.
 */
import * as THREE from 'three';
import type { LoftRing } from './humanGeometry';

export interface LimbChainJoint {
  bone: THREE.Object3D;
  /** Altura de la articulación en el espacio del hueso raíz (codo = −largo del brazo…). */
  y: number;
  /** Semiancho de la franja de mezcla (m). */
  blend: number;
}

export interface LimbSkinChain {
  /** Hueso raíz del primer tramo (hombro / cadera): y = 0. */
  root: THREE.Object3D;
  /** Articulaciones siguientes, de arriba abajo (codo, muñeca / rodilla, tobillo). */
  joints: LimbChainJoint[];
  /** Hueso padre (tronco / pelvis): conserva hasta `max` del peso por encima de `y` (franja `blend`). */
  parent?: { bone: THREE.Object3D; y: number; blend: number; max: number };
}

const smooth01 = (t: number) => {
  const c = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return c * c * (3 - 2 * c);
};

/** Huesos de la cadena en el orden de los índices de peso: [padre?, raíz, articulaciones…]. */
export function chainBones(chain: LimbSkinChain): THREE.Object3D[] {
  return [...(chain.parent ? [chain.parent.bone] : []), chain.root, ...chain.joints.map((j) => j.bone)];
}

/**
 * Pesos de un punto a altura `y` (espacio de la raíz, extremidad recta): como mucho dos huesos (las franjas no se
 * solapan). Devuelve pares [índice de hueso, peso] que suman 1.
 */
export function chainWeightsAt(chain: LimbSkinChain, y: number): [number, number][] {
  const off = chain.parent ? 1 : 0;
  // Tramo: la última articulación cuya franja ya empezó
  let lo = off; // hueso del tramo superior
  let t = 0; // peso del hueso inferior
  let hi = off;
  for (let j = 0; j < chain.joints.length; j++) {
    const J = chain.joints[j]!;
    if (y > J.y + J.blend) break;
    lo = off + j;
    hi = off + j + 1;
    t = smooth01((J.y + J.blend - y) / (2 * J.blend));
  }
  const out: [number, number][] = [];
  if (t < 1) out.push([lo, 1 - t]);
  if (t > 0) out.push([hi, t]);
  if (chain.parent && lo === off && t < 1) {
    const P = chain.parent;
    const tp = P.max * smooth01((y - (P.y - P.blend)) / (2 * P.blend));
    if (tp > 0) {
      for (const p of out) if (p[0] === off) p[1] *= 1 - tp;
      out.push([0, tp]);
    }
  }
  return out;
}

/**
 * Añade los atributos de skinning a una geometría ya expresada en el espacio de la raíz de la cadena (extremidad
 * recta). `yOffset` traslada antes la geometría si se construyó en el espacio de una articulación inferior (p. ej.
 * el antebrazo en el espacio del codo: yOffset = −largo del brazo).
 */
export function skinLimbGeometry(geo: THREE.BufferGeometry, chain: LimbSkinChain, yOffset = 0): THREE.BufferGeometry {
  if (yOffset !== 0) geo.translate(0, yOffset, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const idx = new Uint16Array(pos.count * 4);
  const wt = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const ws = chainWeightsAt(chain, pos.getY(i));
    for (let k = 0; k < ws.length && k < 4; k++) {
      idx[i * 4 + k] = ws[k]![0];
      wt[i * 4 + k] = ws[k]![1];
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  return geo;
}

/**
 * Une los anillos de dos tramos consecutivos en una sola lista (espacio de la raíz, y ascendente): los del tramo
 * inferior (en el espacio de su articulación) se trasladan a `jointY` y se descartan los que suben por encima de la
 * articulación (solape que antes tapaba la costura); los del superior se conservan desde la articulación hacia arriba.
 */
export function joinChainRings(upper: readonly LoftRing[], lower: readonly LoftRing[], jointY: number, gap = 0.004): LoftRing[] {
  const low = lower.filter((r) => r.y <= -gap).map((r) => ({ ...r, y: r.y + jointY }));
  const up = upper.filter((r) => r.y >= jointY - 1e-6);
  return [...low, ...up].sort((a, b) => a.y - b.y);
}

/**
 * Prolonga el extremo inferior de una lista de anillos hasta `toY` estrechándose hacia la sección `end` (muñeca →
 * palma, tobillo → empeine): la piel entra en la mano/pie y no queda una «pulsera» ni una tapa visible.
 */
export function extendRingsTo(rings: readonly LoftRing[], toY: number, end: Pick<LoftRing, 'rx' | 'rz'> & Partial<LoftRing>): LoftRing[] {
  const first = rings[0]!;
  if (toY >= first.y) return [...rings];
  const mid: LoftRing = {
    ...first,
    y: (first.y + toY) / 2,
    rx: (first.rx + end.rx) / 2,
    rz: (first.rz + end.rz) / 2,
    offsetX: ((first.offsetX ?? 0) + (end.offsetX ?? 0)) / 2,
    offsetZ: ((first.offsetZ ?? 0) + (end.offsetZ ?? 0)) / 2,
  };
  return [{ ...first, ...end, y: toY }, mid, ...rings];
}

/** Registro de mallas con piel de un rig: se enlazan (bind) en pose de construcción y se liberan juntas. */
export class LimbSkinBinder {
  private readonly pending: { mesh: THREE.SkinnedMesh; chain: LimbSkinChain }[] = [];
  private readonly skeletons = new Map<LimbSkinChain, THREE.Skeleton>();

  /** Malla con piel (sin enlazar todavía): se añade al hueso raíz de la cadena. */
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, chain: LimbSkinChain): THREE.SkinnedMesh {
    const m = new THREE.SkinnedMesh(geo, mat);
    // La esfera envolvente de una malla con piel se calcula una vez; con la extremidad en movimiento quedaría vieja.
    m.frustumCulled = false;
    chain.root.add(m);
    this.pending.push({ mesh: m, chain });
    return m;
  }

  /**
   * Enlaza todas las mallas: la pose actual de los huesos debe ser la de construcción (articulaciones de la cadena
   * en rotación identidad, extremidad recta). Llamar con `matrixWorld` actualizado.
   */
  bindAll(): void {
    for (const { mesh, chain } of this.pending) {
      let sk = this.skeletons.get(chain);
      if (!sk) {
        // Los huesos son las articulaciones del rig (Object3D): el esqueleto solo usa su matrixWorld.
        sk = new THREE.Skeleton(chainBones(chain) as unknown as THREE.Bone[]);
        this.skeletons.set(chain, sk);
      }
      mesh.bind(sk, mesh.matrixWorld.clone());
    }
    this.pending.length = 0;
  }

  dispose(): void {
    for (const sk of this.skeletons.values()) sk.dispose();
    this.skeletons.clear();
  }
}

/** Posición deformada (pose actual) de un vértice en espacio mundo: válida para mallas con y sin piel. */
export function posedVertexWorld(mesh: THREE.Mesh, i: number, target: THREE.Vector3): THREE.Vector3 {
  mesh.getVertexPosition(i, target);
  return target.applyMatrix4(mesh.matrixWorld);
}
