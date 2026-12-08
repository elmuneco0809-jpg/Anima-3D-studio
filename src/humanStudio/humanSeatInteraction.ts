/**
 * SILLA 04/07 — Interacción humano ↔ mueble (sentarse, levantarse, cruzar piernas, empujar/arrastrar).
 *
 * Reutilizable para CUALQUIER humano de la fábrica y cualquier asiento de `furnitureLibrary`:
 * - Nada de posiciones fijas por personaje: el planificador MIDE el cuerpo deformado real (vértices con skinning y
 *   morphs) en la pose sentada y coloca la pelvis para que glúteos y muslos toquen el asiento (con el hundimiento del
 *   cojín como única penetración permitida) y la espalda toque el respaldo.
 * - Pies plantados: la trayectoria de bajada/subida mantiene los tobillos fijos en el suelo (IK de dos huesos con
 *   corrección medida); el giro previo es un paso-pivote sobre la planta del pie (sin deslizar).
 * - Biomecánica: el centro de masa (segmentos de Winter 2009) se mantiene sobre la base de apoyo (talón–punta) hasta
 *   el contacto con el asiento; al levantarse, el tronco se inclina lo necesario para llevarlo sobre los pies.
 * - Anclajes: SeatAnchor (asiento), BackrestAnchor (respaldo), HandAnchor (reposabrazos/borde), ApproachAnchor
 *   (inicio del giro) y ExitAnchor (dónde queda de pie al levantarse) — en espacio local del mueble.
 *
 * El plan se calcula UNA vez con un rig (medición exacta); el muestreo en el tiempo es puro, barato y determinista
 * (exportación = vista previa).
 */
import * as THREE from 'three';
import type { HumanComputedProportions, HumanJointId } from './humanTypes';
import { solveTwoBoneLegIK } from './humanIK';
import { backrestFrontPlane, furniturePenetration, furnitureToWorld, withSeatHeight, type FurniturePlacement, type FurnitureSpec } from './furnitureLibrary';

export type JointRot = [number, number, number];
export type V3 = [number, number, number];

/** Lo mínimo del rig que necesita el planificador (StylizedHumanRig lo cumple). */
export interface SeatRig {
  root: THREE.Object3D;
  joints: Record<HumanJointId, THREE.Object3D>;
  proportions: HumanComputedProportions;
  /** Manos articuladas (opcional): la medición usa la postura real de los dedos (palma apoyada). */
  hands?: { left: { applyPose: (id: 'apoyar_palma' | 'relajada') => void }; right: { applyPose: (id: 'apoyar_palma' | 'relajada') => void } };
}

/** Postura de dedos en ambas manos (si el rig las tiene). */
export function setSeatHandPose(rig: SeatRig, id: 'apoyar_palma' | 'relajada') {
  rig.hands?.left.applyPose(id);
  rig.hands?.right.applyPose(id);
}

/** Pose corporal: posición local de la pelvis (respecto a la raíz) y rotaciones absolutas (Euler XYZ). */
export interface BodyPose {
  pelvisPos: V3;
  joints: Partial<Record<HumanJointId, JointRot>>;
}

export const JOINT_IDS: readonly HumanJointId[] = [
  'pelvis', 'spine', 'chest', 'neck', 'head',
  'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR',
  'hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR',
];

/** Igual que `resetJointsToNeutral` del constructor (brazos colgando con leve apertura). */
export const NEUTRAL_JOINTS: Record<HumanJointId, JointRot> = {
  pelvis: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
  shoulderL: [0.02, 0, 0.16], elbowL: [-0.08, 0, -0.04], wristL: [0, 0, 0],
  shoulderR: [0.02, 0, -0.16], elbowR: [-0.08, 0, 0.04], wristR: [0, 0, 0],
  hipL: [0, 0, 0], kneeL: [0, 0, 0], ankleL: [0, 0, 0], hipR: [0, 0, 0], kneeR: [0, 0, 0], ankleR: [0, 0, 0],
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / Math.max(1e-9, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const smoother = (t: number) => {
  const u = clamp(t, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};

// ───────────────────────────── estado del rig (guardar / posar / medir) ─────────────────────────────

interface RigState {
  rootPos: THREE.Vector3;
  rootQuat: THREE.Quaternion;
  pelvisPos: THREE.Vector3;
  quats: THREE.Quaternion[];
}
function saveRig(rig: SeatRig): RigState {
  return {
    rootPos: rig.root.position.clone(),
    rootQuat: rig.root.quaternion.clone(),
    pelvisPos: rig.joints.pelvis.position.clone(),
    quats: JOINT_IDS.map((id) => rig.joints[id].quaternion.clone()),
  };
}
function restoreRig(rig: SeatRig, s: RigState) {
  rig.root.position.copy(s.rootPos);
  rig.root.quaternion.copy(s.rootQuat);
  rig.joints.pelvis.position.copy(s.pelvisPos);
  JOINT_IDS.forEach((id, i) => rig.joints[id].quaternion.copy(s.quats[i]!));
  rig.root.updateMatrixWorld(true);
}

/** Pone la pose con la raíz en el origen sin giro (el «mundo» de la medición = espacio de la raíz). */
export function applyBodyPose(rig: SeatRig, pose: BodyPose) {
  rig.root.position.set(0, 0, 0);
  rig.root.rotation.set(0, 0, 0);
  for (const id of JOINT_IDS) {
    const r = pose.joints[id] ?? NEUTRAL_JOINTS[id];
    rig.joints[id].rotation.set(r[0], r[1], r[2], 'XYZ');
  }
  rig.joints.pelvis.position.set(pose.pelvisPos[0], pose.pelvisPos[1], pose.pelvisPos[2]);
  rig.root.updateMatrixWorld(true);
}

const _v = new THREE.Vector3();
const jointW = (rig: SeatRig, id: HumanJointId) => rig.joints[id].getWorldPosition(new THREE.Vector3());

const meshCache = new WeakMap<THREE.Object3D, THREE.Mesh[]>();
/** Mallas del cuerpo que pueden tocar muebles (sin pelo, ojos, dientes ni overlays). */
function bodyMeshes(rig: SeatRig): THREE.Mesh[] {
  const hit = meshCache.get(rig.root);
  if (hit) return hit;
  const out: THREE.Mesh[] = [];
  const skip = /^(Hair|Eye|FaceBrow|UpperTeeth|LowerTeeth|tongue|Skeleton|Outline)/i;
  const walk = (o: THREE.Object3D) => {
    if (!o.visible || skip.test(o.name) || o.name.toLowerCase().includes('skeleton')) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry?.attributes.position && !(m.material as THREE.Material & { transparent?: boolean })?.transparent) out.push(m);
    for (const c of o.children) walk(c);
  };
  walk(rig.root);
  meshCache.set(rig.root, out);
  return out;
}

/** Vértices deformados (skinning + morphs) en espacio de la raíz: [x0,y0,z0, x1,…]. */
export function collectBodyVertices(rig: SeatRig): Float32Array {
  const ms = bodyMeshes(rig);
  let n = 0;
  for (const m of ms) n += m.geometry.attributes.position!.count;
  const out = new Float32Array(n * 3);
  let k = 0;
  for (const m of ms) {
    const c = m.geometry.attributes.position!.count;
    for (let i = 0; i < c; i++) {
      m.getVertexPosition(i, _v);
      _v.applyMatrix4(m.matrixWorld);
      out[k++] = _v.x;
      out[k++] = _v.y;
      out[k++] = _v.z;
    }
  }
  return out;
}

// ───────────────────────────── centro de masa (Winter 2009) ─────────────────────────────

/**
 * Centro de masa del cuerpo por segmentos (fracciones de masa y posición del CM de Winter, «Biomechanics and Motor
 * Control of Human Movement», 4.ª ed., tabla 4.1). Devuelve coordenadas del mundo actual del rig.
 */
export function estimateCenterOfMass(rig: SeatRig): THREE.Vector3 {
  const P = (id: HumanJointId) => jointW(rig, id);
  const hipMid = P('hipL').add(P('hipR')).multiplyScalar(0.5);
  const shMid = P('shoulderL').add(P('shoulderR')).multiplyScalar(0.5);
  const head = P('head');
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rig.joints.head.getWorldQuaternion(new THREE.Quaternion()));
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rig.root.getWorldQuaternion(new THREE.Quaternion()));
  const seg = (a: THREE.Vector3, b: THREE.Vector3, f: number) => a.clone().lerp(b, f);
  const acc = new THREE.Vector3();
  const add = (p: THREE.Vector3, m: number) => acc.addScaledVector(p, m);
  add(head.clone().addScaledVector(up, rig.proportions.headH * 0.42), 0.081);
  add(seg(hipMid, shMid, 0.5), 0.497);
  for (const s of ['L', 'R'] as const) {
    const sh = P(`shoulder${s}`), el = P(`elbow${s}`), wr = P(`wrist${s}`);
    add(seg(sh, el, 0.436), 0.028);
    add(seg(el, wr, 0.43), 0.016);
    add(wr, 0.006);
    const hp = P(`hip${s}`), kn = P(`knee${s}`), an = P(`ankle${s}`);
    add(seg(hp, kn, 0.433), 0.1);
    add(seg(kn, an, 0.433), 0.0465);
    add(an.clone().addScaledVector(fwd, rig.proportions.footLength * 0.2), 0.0145);
  }
  return acc;
}

// ───────────────────────────── solucionadores ─────────────────────────────

/** Pierna a un objetivo de tobillo (espacio de la raíz) con la pelvis inclinada `pelvisTilt`; corrige el error medido. */
function solveLeg(rig: SeatRig, side: 'L' | 'R', ankleTarget: THREE.Vector3, pelvisTilt: number, keepFootLevel = true, footExtra = 0): [JointRot, JointRot, JointRot] {
  const J = rig.joints;
  const hip = J[`hip${side}`];
  const knee = J[`knee${side}`];
  const ankle = J[`ankle${side}`];
  const P = rig.proportions;
  const target = ankleTarget.clone();
  let out: [JointRot, JointRot, JointRot] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let it = 0; it < 3; it++) {
    const hp = hip.getWorldPosition(new THREE.Vector3());
    const sol = solveTwoBoneLegIK({
      hipPos: { x: hp.x, y: hp.y, z: hp.z },
      ankleTarget: { x: target.x, y: target.y, z: target.z },
      thighLength: P.thighLength,
      shinLength: P.shinLength,
      keepFootLevel,
    });
    out = [
      [sol.hipPitchX - pelvisTilt, 0, sol.hipRollZ],
      [sol.kneeFlexX, 0, 0],
      [(keepFootLevel ? -(sol.hipPitchX + sol.kneeFlexX) : 0) + footExtra, 0, 0],
    ];
    hip.rotation.set(...out[0]);
    knee.rotation.set(...out[1]);
    ankle.rotation.set(...out[2]);
    hip.updateMatrixWorld(true);
    const got = ankle.getWorldPosition(new THREE.Vector3());
    const err = got.sub(ankleTarget);
    if (err.length() < 0.0015) break;
    target.sub(err);
  }
  return out;
}

/** Brazo a un objetivo de muñeca (espacio de la raíz) por descenso coordenado; `elbowHint` evita codos imposibles. */
export function solveArm(rig: SeatRig, side: 'L' | 'R', wrist: THREE.Vector3, elbowHint: THREE.Vector3, init?: [JointRot, JointRot], elbowW = 0.12): [JointRot, JointRot] {
  const J = rig.joints;
  const sh = J[`shoulder${side}`];
  const el = J[`elbow${side}`];
  const wr = J[`wrist${side}`];
  const sg = side === 'L' ? 1 : -1;
  // límites articulares (rad): flexión/extensión del hombro, rotación, abducción (por lado) y codo
  const lo = [-2.4, -0.9, sg > 0 ? -0.3 : -1.5, -2.4];
  const hi = [1.1, 0.9, sg > 0 ? 1.5 : 0.3, 0];
  const lim = (q: number[]) => q.map((v, i) => clamp(v, lo[i]!, hi[i]!));
  let x = lim(init ? [init[0][0], init[0][1], init[0][2], init[1][0]] : [-0.4, 0, 0.2 * sg, -0.8]);
  const tmp = new THREE.Vector3();
  const cost = (q: number[]) => {
    sh.rotation.set(q[0]!, q[1]!, q[2]!);
    el.rotation.set(clamp(q[3]!, -2.4, 0), 0, 0);
    sh.updateMatrixWorld(true);
    const w = wr.getWorldPosition(tmp).distanceTo(wrist);
    const e = el.getWorldPosition(tmp).distanceTo(elbowHint);
    return w + elbowW * e + 0.01 * Math.abs(q[1]!);
  };
  let best = cost(x);
  for (let step = 0.4; step > 4e-4; step *= 0.6) {
    for (let it = 0; it < 40; it++) {
      let improved = false;
      for (let d = 0; d < 4; d++)
        for (const s of [1, -1]) {
          const y = x.slice();
          y[d] = clamp(y[d]! + s * step, lo[d]!, hi[d]!);
          const c = cost(y);
          if (c < best - 1e-7) {
            best = c;
            x = y;
            improved = true;
          }
        }
      if (!improved) break;
    }
  }
  cost(x);
  return [[x[0]!, x[1]!, x[2]!], [clamp(x[3]!, -2.4, 0), 0, 0]];
}

// ───────────────────────────── penetración / contactos ─────────────────────────────

export interface PenetrationReport {
  /** Mayor penetración (m) en colisionadores rígidos (patas, respaldo, reposabrazos, travesaños). */
  rigidMax: number;
  rigidCollider: string | null;
  /** Hundimiento (m) en superficies de apoyo (asiento): permitido hasta la suavidad del cojín. */
  supportMax: number;
  /** Vértice más bajo del cuerpo (m) — contacto pie/suelo. */
  lowestY: number;
  /** Dónde (espacio de la raíz) está el vértice que más penetra un colisionador rígido (diagnóstico). */
  rigidAt: V3 | null;
}

/**
 * Penetración del cuerpo en el mueble. `toFurniture` lleva un punto del espacio de la raíz al del mueble.
 * El respaldo es superficie de apoyo para la ESPALDA, pero no debe atravesarse: cuenta como rígido.
 */
export function measureBodyPenetration(verts: Float32Array, spec: FurnitureSpec, toFurniture: (x: number, y: number, z: number) => V3): PenetrationReport {
  let rigidMax = 0;
  let rigidCollider: string | null = null;
  let supportMax = 0;
  let lowestY = Infinity;
  let rigidAt: V3 | null = null;
  const one = { ...spec };
  for (let i = 0; i < verts.length; i += 3) {
    const y = verts[i + 1]!;
    if (y < lowestY) lowestY = y;
    const q = toFurniture(verts[i]!, y, verts[i + 2]!);
    for (const b of spec.colliders) {
      one.colliders = [b];
      const p = furniturePenetration(one, q, 0);
      if (p.depth <= 0) continue;
      if (b.support === 'asiento' || b.support === 'tablero') supportMax = Math.max(supportMax, p.depth);
      else if (p.depth > rigidMax) {
        rigidMax = p.depth;
        rigidCollider = b.id;
        rigidAt = [verts[i]!, y, verts[i + 2]!];
      }
    }
  }
  return { rigidMax, rigidCollider, supportMax, lowestY, rigidAt };
}

// ───────────────────────────── plan de sentarse ─────────────────────────────

export interface SitPlanOptions {
  /** Muestras de la trayectoria bajada/subida (más = pies más exactos al interpolar). */
  samples?: number;
  /** Sentido del giro: 1 = a su izquierda (antihorario visto desde arriba), −1 a la derecha. */
  turnDir?: 1 | -1;
  /** Holgura con el respaldo (m). */
  backGap?: number;
}

/** Medidas del cuerpo sentado (pose canónica: muslos horizontales, rodillas a 90°), del cuerpo deformado real. */
export interface SeatedBodyMeasure {
  /** Altura de la articulación de la cadera sobre lo más bajo de glúteos/muslos (m). */
  seatDropM: number;
  /** Cuánto sobresalen los glúteos por detrás de la cadera (m). */
  buttockBackM: number;
}

export function measureSeatedBody(rig: SeatRig): SeatedBodyMeasure {
  const saved = saveRig(rig);
  try {
    const py = 1;
    applyBodyPose(rig, {
      pelvisPos: [0, py, 0],
      joints: { hipL: [-Math.PI / 2, 0, 0], hipR: [-Math.PI / 2, 0, 0], kneeL: [Math.PI / 2, 0, 0], kneeR: [Math.PI / 2, 0, 0], ...ARMS_AWAY },
    });
    const kL = jointW(rig, 'kneeL');
    const kR = jointW(rig, 'kneeR');
    const kz = Math.min(kL.z, kR.z);
    const v = collectBodyVertices(rig);
    let minY = Infinity;
    let minZ = Infinity;
    for (let i = 0; i < v.length; i += 3) {
      const y = v[i + 1]!;
      const z = v[i + 2]!;
      // apoyo = glúteos y mitad proximal del muslo (la distal es más delgada; la corva doblada no apoya)
      if (z > Math.min(kz - 0.06, rig.proportions.thighLength * 0.55) || y < py - 0.3 || y > py + 0.05) continue;
      // fuera la corva: con la rodilla a 90° su piel mezclada (muslo/pierna) cuelga y no es apoyo
      const x = v[i]!;
      if (Math.min(Math.hypot(x - kL.x, y - kL.y, z - kL.z), Math.hypot(x - kR.x, y - kR.y, z - kR.z)) < 0.14) continue;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
    }
    return { seatDropM: py - minY, buttockBackM: -minZ };
  } finally {
    restoreRig(rig, saved);
  }
}

const ARMS_AWAY: BodyPose['joints'] = { shoulderL: [-1.2, 0, 0.1], elbowL: [-0.6, 0, 0], shoulderR: [-1.2, 0, -0.1], elbowR: [-0.6, 0, 0] };

/**
 * Mano plana apoyada: pronación en el antebrazo (giro Y del codo) y flexión/desviación en la muñeca, para que la
 * palma mire abajo y los dedos sigan al antebrazo en horizontal. Marco de la mano: dedos −Y, palma −side·X.
 */
function orientHandFlat(rig: SeatRig, side: 'L' | 'R'): { elbowY: number; wrist: JointRot } {
  const J = rig.joints;
  const el = J[`elbow${side}`];
  const wr = J[`wrist${side}`];
  const sg = side === 'L' ? 1 : -1;
  const ex = el.rotation.x;
  const elW = el.getWorldPosition(new THREE.Vector3());
  const wrW = wr.getWorldPosition(new THREE.Vector3());
  const fore = wrW.clone().sub(elW);
  const want = new THREE.Vector3(fore.x, 0, fore.z);
  if (want.lengthSq() < 1e-6) want.set(0, 0, 1);
  want.normalize();
  const down = new THREE.Vector3(0, -1, 0);
  const q = new THREE.Quaternion();
  const fd = new THREE.Vector3();
  const pn = new THREE.Vector3();
  const cost = (p: number[]) => {
    el.rotation.set(ex, p[0]!, 0);
    wr.rotation.set(p[1]!, 0, p[2]!);
    el.updateMatrixWorld(true);
    wr.getWorldQuaternion(q);
    fd.set(0, -1, 0).applyQuaternion(q);
    pn.set(-sg, 0, 0).applyQuaternion(q);
    return fd.distanceToSquared(want) + pn.distanceToSquared(down) + 0.02 * (p[1]! * p[1]! + p[2]! * p[2]!);
  };
  let x = [-sg * 1.2, 0, 0];
  let best = cost(x);
  // pronación con signo fijo por lado (nunca da la vuelta), flexión y desviación de muñeca acotadas
  const lo = [sg > 0 ? -2.3 : -0.3, -1.1, -0.45];
  const hi = [sg > 0 ? 0.3 : 2.3, 1.1, 0.45];
  for (let step = 0.5; step > 1e-3; step *= 0.6)
    for (let it = 0; it < 30; it++) {
      let imp = false;
      for (let d = 0; d < 3; d++)
        for (const s of [1, -1]) {
          const y = x.slice();
          y[d] = clamp(y[d]! + s * step, lo[d]!, hi[d]!);
          const c = cost(y);
          if (c < best - 1e-8) {
            best = c;
            x = y;
            imp = true;
          }
        }
      if (!imp) break;
    }
  cost(x);
  return { elbowY: x[0]!, wrist: [x[1]!, 0, x[2]!] };
}

/** Distancia (m) de la muñeca al punto más bajo de la mano a lo largo de la normal de la palma (dedos incluidos). */
function handDepthBelowWrist(rig: SeatRig, side: 'L' | 'R'): number {
  const wr = rig.joints[`wrist${side}`];
  wr.updateMatrixWorld(true);
  const q = wr.getWorldQuaternion(new THREE.Quaternion());
  const n = new THREE.Vector3(side === 'L' ? -1 : 1, 0, 0).applyQuaternion(q);
  const o = wr.getWorldPosition(new THREE.Vector3());
  let depth = 0.02;
  const v = new THREE.Vector3();
  wr.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh || !m.visible || !m.geometry?.attributes.position) return;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      m.getVertexPosition(i, v);
      v.applyMatrix4(m.matrixWorld);
      depth = Math.max(depth, v.sub(o).dot(n));
    }
  });
  return Math.min(0.06, depth);
}

export interface SitPlan {
  furnitureId: FurnitureSpec['id'];
  /** Mueble con el que se planificó (con la altura regulada si es regulable): construir la malla con este. */
  spec: FurnitureSpec;
  /** Raíz de pie antes de sentarse (espacio local del mueble; mira a +Z, de espaldas al asiento). */
  rootLocal: V3;
  standPose: BodyPose;
  /** Sentado erguido con los pies recogidos (final de la bajada / inicio de la subida). */
  seatedUprightPose: BodyPose;
  /** Sentado acomodado: respaldo, pies adelante y manos apoyadas. */
  seatedPose: BodyPose;
  /** Piernas cruzadas (derecha sobre izquierda) y su pose intermedia (rodilla levantada). */
  crossMidPose: BodyPose;
  crossedPose: BodyPose;
  /** De pie (0) → sentado erguido (1). */
  descent: BodyPose[];
  /** Sentado erguido → acomodado (pies adelante con un pequeño paso, espalda al respaldo). */
  settle: BodyPose[];
  /** De pie (0) ← sentado erguido (1): se recorre al revés al levantarse. */
  rise: BodyPose[];
  /** ApproachAnchor: dónde empieza el paso-pivote, mirando al asiento. */
  approach: { rootLocal: V3; yaw: number };
  /** ExitAnchor: de pie tras levantarse (los pies no se movieron). */
  exit: { rootLocal: V3; yaw: number };
  turn: TurnPlan;
  contact: {
    feetOnFloor: boolean;
    footrest: boolean;
    backContact: boolean;
    hands: 'muslos' | 'reposabrazos';
    /** Tobillos sentados acomodados (espacio del mueble). */
    ankles: { L: V3; R: V3 };
  };
  metrics: {
    seatDropM: number;
    seatedPelvis: V3;
    seatPenetrationM: number;
    rigidPenetrationM: number;
    rigidCollider: string | null;
    /** Deslizamiento horizontal máximo de los tobillos plantados durante bajada y subida (m). */
    footSlideM: number;
    /** Fracción de la bajada en la que el CM sigue sobre la base de apoyo (talón–punta) o las manos apoyan. */
    comSupportedUntil: number;
    /** Igual al levantarse (fracción de la subida desde sentado): el CM llega sobre los pies al despegar. */
    comSupportedUntilRise: number;
    trunkLeanMaxRad: number;
    /**
     * Parámetro de la trayectoria de bajada (0–1) del PRIMER contacto del cuerpo (muslos/glúteos, desde arriba y
     * dentro de la huella) con el asiento. Informativo: el peso termina de transferirse al final de la bajada
     * (`sitTimes().tSeat`). Ver `sitContactTimes`.
     */
    touchPathS: number;
  };
}

export interface TurnPlan {
  dir: 1 | -1;
  /** Dos pasos de 90°: pivote (planta del pie de apoyo, espacio del mueble). */
  steps: { stance: 'L' | 'R'; pivot: V3; yaw0: number; yaw1: number; ballLocal: V3 }[];
  /** Posición neutra de los tobillos respecto a la raíz (de pie). */
  ankleLocal: { L: V3; R: V3 };
}

const toV3 = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

/** Planifica sentarse en `spec` con el rig real (medido). El rig queda como estaba. */
export function planSit(rig: SeatRig, specIn: FurnitureSpec, opts: SitPlanOptions = {}): SitPlan {
  if (!specIn.seat) throw new Error(`planSit: ${specIn.id} no es un asiento`);
  const measure = measureSeatedBody(rig);
  // sillas regulables: asiento a la altura poplítea (rodilla de pie − 1 cm) para pies planos y muslos horizontales
  let spec = specIn;
  if (specIn.adjustableSeatH) {
    const saved0 = saveRig(rig);
    applyBodyPose(rig, { pelvisPos: [0, rig.proportions.hipY, 0], joints: {} });
    const knee = (jointW(rig, 'kneeL').y + jointW(rig, 'kneeR').y) / 2;
    restoreRig(rig, saved0);
    // altura poplítea (ergonomía): bajo del muslo junto a la rodilla ≈ articulación de la rodilla − 6 cm
    spec = withSeatHeight(specIn, knee - 0.06);
  }
  const saved = saveRig(rig);
  try {
    return planSitInner(rig, spec, opts, measure);
  } finally {
    setSeatHandPose(rig, 'relajada');
    restoreRig(rig, saved);
  }
}

type LegPlan = { ankle: { L: THREE.Vector3; R: THREE.Vector3 }; feetOnFloor: boolean; footrest: boolean; dangle: boolean };

function planSitInner(rig: SeatRig, spec: FurnitureSpec, opts: SitPlanOptions, measure: SeatedBodyMeasure): SitPlan {
  const seat = spec.seat!;
  const P = rig.proportions;
  const J = rig.joints;
  const N = Math.max(9, opts.samples ?? 25);
  const turnDir = opts.turnDir ?? 1;
  const backGap = opts.backGap ?? 0.006;
  const L1 = P.thighLength;
  const L2 = P.shinLength;
  const fh = P.footHeight;
  const reachMax = (L1 + L2) * 0.985;
  const seatTop = seat.pos[1];
  const seatFront = seat.pos[2] + seat.depth / 2;
  const seatBack = seat.pos[2] - seat.depth / 2;
  const plane = backrestFrontPlane(spec);
  const sink = seat.softness * 0.7;
  // Compresión del tejido blando (glúteos/muslo bajo carga, 1–3 cm medidos en asientos rígidos): la malla no se
  // deforma, así que se admite como hundimiento acotado y documentado.
  const tissue = 0.015;
  const identity = (x: number, y: number, z: number): V3 => [x, y, z];

  // De pie, neutro: tobillos respecto a la raíz
  applyBodyPose(rig, { pelvisPos: [0, P.hipY, 0], joints: {} });
  const ankleN = { L: jointW(rig, 'ankleL'), R: jointW(rig, 'ankleR') };

  const torsoJoints = (recline: number, lean = 0): BodyPose['joints'] => ({
    pelvis: [lean * 0.55, 0, 0],
    spine: [lean * 0.3 - recline * 0.6, 0, 0],
    chest: [lean * 0.15 - recline * 0.4, 0, 0],
    neck: [-lean * 0.35 + recline * 0.45, 0, 0],
    head: [-lean * 0.25 + recline * 0.3, 0, 0],
  });

  // Tobillos sentados: φ = ángulo de la espinilla (+ = tobillo delante de la rodilla). Relajado 0.06; recogido −0.14
  // (antes de levantarse se recogen los pies: el CM llega antes sobre ellos).
  const legPlanFor = (py: number, pz: number, phi: number): LegPlan => {
    const mk = (alpha: number, ph: number) => {
      const kz = pz + L1 * Math.cos(alpha);
      const ky = py - L1 * Math.sin(alpha);
      return { z: kz + L2 * Math.sin(ph), y: ky - L2 * Math.cos(ph) };
    };
    let a: { z: number; y: number };
    let footrest = false;
    let dangle = false;
    const sinA = (py - fh - L2 * Math.cos(phi)) / L1;
    if (sinA <= 0.42 && sinA >= -0.5) a = { ...mk(Math.asin(sinA), phi), y: fh };
    else if (sinA < -0.5) {
      // asiento bajo: rodillas arriba y pies adelantados
      const cphi = clamp((py - fh + L1 * Math.sin(0.5)) / L2, -1, 1);
      a = { z: mk(-0.5, Math.acos(cphi)).z, y: fh };
    } else if (spec.footrestY !== undefined) {
      footrest = true;
      // planta del pie (bola) sobre la barra delantera del aro; el talón queda dentro del aro
      a = { z: seat.pos[2] + 0.16 - P.footLength * 0.45, y: spec.footrestY + 0.012 + fh * 0.75 };
    } else {
      // no llega al suelo: piernas colgando (niños en sillas altas)
      dangle = true;
      a = mk(0.06, 0.2);
    }
    // asiento estrecho (taburete): rodillas y pies abiertos para no chocar con las patas
    const spread = seat.width < 0.4 ? Math.max(0, seat.width / 2 + 0.035 - Math.abs(ankleN.L.x)) : 0;
    return {
      ankle: { L: new THREE.Vector3(ankleN.L.x + spread, a.y, a.z), R: new THREE.Vector3(ankleN.R.x - spread, a.y, a.z) },
      feetOnFloor: !footrest && !dangle,
      footrest,
      dangle,
    };
  };

  const poseSeated = (py: number, pz: number, recline: number, lean: number, legs: LegPlan, arms: BodyPose['joints']): BodyPose => {
    const joints: BodyPose['joints'] = { ...torsoJoints(recline, lean), ...arms };
    applyBodyPose(rig, { pelvisPos: [0, py, pz], joints });
    const tilt = lean * 0.55;
    for (const s of ['L', 'R'] as const) {
      const [h, k, an] = solveLeg(rig, s, legs.ankle[s], tilt, !legs.dangle, legs.dangle ? 0.45 : 0);
      joints[`hip${s}`] = h;
      joints[`knee${s}`] = k;
      joints[`ankle${s}`] = an;
    }
    rig.root.updateMatrixWorld(true);
    return { pelvisPos: [0, py, pz], joints };
  };

  // 1) Altura: lo más bajo de glúteos/muslos (medido) toca el asiento, menos el hundimiento del cojín
  let recline = plane ? spec.backrest?.reclineRad ?? 0 : 0;
  let py = seatTop - sink - tissue * 0.5 + measure.seatDropM;
  let pz = seat.pos[2];

  // 2) Profundidad: espalda contra el respaldo (o glúteos cerca del fondo del asiento sin respaldo)
  let backContact = false;
  const placeDepth = () => {
    poseSeated(py, pz, recline, 0, legPlanFor(py, pz, 0.06), ARMS_AWAY);
    const v = collectBodyVertices(rig);
    if (plane) {
      let minD = Infinity;
      for (let i = 0; i < v.length; i += 3) {
        const y = v[i + 1]!;
        if (y < seatTop + 0.035 || y > plane.yMax - 0.01 || Math.abs(v[i]!) > plane.halfWidth) continue;
        minD = Math.min(minD, plane.n[1] * (y - plane.p0[1]) + plane.n[2] * (v[i + 2]! - plane.p0[2]));
      }
      if (Number.isFinite(minD)) {
        pz += (backGap - minD) / plane.n[2];
        backContact = true;
      }
    } else {
      let minZ = Infinity;
      for (let i = 0; i < v.length; i += 3) if (v[i + 1]! < seatTop + 0.25 && v[i + 1]! > seatTop - 0.05) minZ = Math.min(minZ, v[i + 2]!);
      pz += seatBack + Math.min(0.05, seat.depth * 0.12) - minZ;
    }
  };
  placeDepth();
  placeDepth();

  // 3) Corvas libres (pies relajados y recogidos): si pantorrillas o corvas tocan el borde del asiento, más adelante
  const seatBox = spec.colliders.find((c) => c.support === 'asiento');
  const edgeIntrusion = (phi: number) => {
    if (!seatBox) return 0;
    poseSeated(py, pz, recline, 0, legPlanFor(py, pz, phi), ARMS_AWAY);
    const v = collectBodyVertices(rig);
    const one = { ...spec, colliders: [seatBox] };
    let worst = 0;
    let at: number[] = [];
    for (let i = 0; i < v.length; i += 3) {
      // solo cuenta lo que entra por la CARA FRONTAL (pantorrillas/corvas); el muslo apoyado entra por arriba y lo
      // juzga el límite de hundimiento del asiento
      const y = v[i + 1]!;
      const z = v[i + 2]!;
      if (z < pz + 0.12) continue;
      const dd = furniturePenetration(one, [v[i]!, y, z], 0).depth;
      if (dd <= 0) continue;
      const front = seatBox.center[2] + seatBox.half[2] - z;
      const top = seatBox.center[1] + seatBox.half[1] - y;
      if (front >= top) continue;
      if (front > worst) {
        worst = front;
        at = [v[i]!, v[i + 1]!, v[i + 2]!];
      }
    }
    const dbg = (globalThis as { __seatDebug?: (m: string) => void }).__seatDebug;
    if (dbg && worst > 0) dbg(`edge phi=${phi} pz=${pz.toFixed(3)} worst=${(worst * 1000).toFixed(1)}mm at ${at.map((x) => x.toFixed(3)).join(',')} knee=${jointW(rig, 'kneeL').toArray().map((x) => x.toFixed(3)).join(',')}`);
    return worst;
  };
  for (let it = 0; it < 14; it++) {
    const e = Math.max(edgeIntrusion(0.06), edgeIntrusion(-0.14));
    if (e < 0.003) break;
    pz += Math.max(0.01, e + 0.004);
    if (backContact) {
      // ya no apoya la espalda: tronco casi erguido
      backContact = false;
      recline = Math.min(recline, 0.03);
    }
  }

  // 3b) Asiento profundo: si al sentarse adelante se perdió el respaldo, se recuesta más (se «hunde» en el sillón)
  //     hasta que la parte alta de la espalda lo toca, sin mover la pelvis.
  if (plane && !backContact) {
    const backDist = (r: number) => {
      poseSeated(py, pz, r, 0, legPlanFor(py, pz, 0.06), ARMS_AWAY);
      const v = collectBodyVertices(rig);
      let minD = Infinity;
      for (let i = 0; i < v.length; i += 3) {
        const y = v[i + 1]!;
        if (y < seatTop + 0.035 || y > plane.yMax - 0.01 || Math.abs(v[i]!) > plane.halfWidth) continue;
        minD = Math.min(minD, plane.n[1] * (y - plane.p0[1]) + plane.n[2] * (v[i + 2]! - plane.p0[2]));
      }
      return minD;
    };
    for (let r = Math.max(recline, 0.05); r <= 0.62; r += 0.03) {
      const d0 = backDist(r);
      if (d0 <= backGap + 0.004) {
        // ajuste fino: el ángulo exacto del primer contacto
        let lo = Math.max(0, r - 0.03);
        let hi = r;
        for (let b = 0; b < 8; b++) {
          const mid = (lo + hi) / 2;
          if (backDist(mid) <= backGap) hi = mid;
          else lo = mid;
        }
        recline = hi;
        backContact = backDist(hi) > -0.008;
        break;
      }
    }
  }

  // 4) Manos: muslos o reposabrazos (palma plana)
  const hasArmrests = spec.colliders.some((c) => c.support === 'reposabrazos');
  const armrests = spec.hands.filter((h) => h.id !== 'C');
  const handsMode: 'muslos' | 'reposabrazos' = hasArmrests && armrests.length === 2 ? 'reposabrazos' : 'muslos';
  type ArmSol = Record<'L' | 'R', [JointRot, JointRot]>;
  // Grosor real de la mano bajo la muñeca (palma apoyada), medido de la malla: altura del objetivo de la muñeca
  setSeatHandPose(rig, 'apoyar_palma');
  const palmDepth = { L: handDepthBelowWrist(rig, 'L'), R: handDepthBelowWrist(rig, 'R') };
  const solveArmsAt = (pose: BodyPose, init?: ArmSol, modeIn?: 'muslos' | 'reposabrazos', along = 0.5): { joints: BodyPose['joints']; sol: ArmSol } => {
    const mode = modeIn ?? handsMode;
    applyBodyPose(rig, pose);
    const v = mode === 'muslos' ? collectBodyVertices(rig) : null;
    const out: BodyPose['joints'] = {};
    const sol = {} as ArmSol;
    for (const s of ['L', 'R'] as const) {
      const sh = jointW(rig, `shoulder${s}`);
      let target: THREE.Vector3;
      let hint = new THREE.Vector3(sh.x * 1.12, sh.y - P.upperArmLen * 0.85, sh.z - 0.03);
      if (mode === 'reposabrazos') {
        // antebrazo recostado a lo largo del reposabrazos: muñeca delante, codo atrás, ambos sobre la superficie
        const a = armrests.find((h) => h.id === s)!;
        target = new THREE.Vector3(a.pos[0], a.pos[1] + palmDepth[s] + 0.003, a.pos[2] + 0.05);
        hint = new THREE.Vector3(a.pos[0], a.pos[1] + 0.06, a.pos[2] - P.forearmLen * 0.95);
      } else {
        const mid = jointW(rig, `hip${s}`).lerp(jointW(rig, `knee${s}`), along);
        let top = mid.y;
        for (let i = 0; i < v!.length; i += 3) if (Math.abs(v![i]! - mid.x) < 0.035 && Math.abs(v![i + 2]! - mid.z) < 0.035) top = Math.max(top, v![i + 1]!);
        target = new THREE.Vector3(mid.x + (s === 'L' ? 0.015 : -0.015), top + palmDepth[s] + 0.002, mid.z);
      }
      sol[s] = solveArm(rig, s, target, hint, init?.[s], mode === 'reposabrazos' ? 0.5 : 0.25);
      const flat = orientHandFlat(rig, s);
      out[`shoulder${s}`] = sol[s][0];
      out[`elbow${s}`] = [sol[s][1][0], flat.elbowY, 0];
      out[`wrist${s}`] = flat.wrist;
    }
    return { joints: out, sol };
  };

  // 5) Validación del cuerpo completo (dedos con la palma apoyada): si el cojín se hunde de más, sube la pelvis
  setSeatHandPose(rig, 'apoyar_palma');
  let legsRelax = legPlanFor(py, pz, 0.06);
  let seated = poseSeated(py, pz, recline, 0, legsRelax, ARMS_AWAY);
  let arms = solveArmsAt(seated);
  seated = poseSeated(py, pz, recline, 0, legsRelax, arms.joints);
  let pen = measureBodyPenetration(collectBodyVertices(rig), spec, identity);
  for (let it = 0; it < 4 && pen.supportMax > seat.softness + tissue + 0.003; it++) {
    py += pen.supportMax - seat.softness - tissue;
    legsRelax = legPlanFor(py, pz, 0.06);
    seated = poseSeated(py, pz, recline, 0, legsRelax, arms.joints);
    arms = solveArmsAt(seated, arms.sol);
    seated = poseSeated(py, pz, recline, 0, legsRelax, arms.joints);
    pen = measureBodyPenetration(collectBodyVertices(rig), spec, identity);
  }
  applyBodyPose(rig, seated);
  const anklesRelax = { L: jointW(rig, 'ankleL'), R: jointW(rig, 'ankleR') };
  const feetOnFloor = legsRelax.feetOnFloor;
  const legsPrep = feetOnFloor ? legPlanFor(py, pz, -0.14) : legsRelax;
  let upright = poseSeated(py, pz, 0, 0, legsPrep, ARMS_AWAY);
  const armsUp = solveArmsAt(upright, arms.sol);
  upright = poseSeated(py, pz, 0, 0, legsPrep, armsUp.joints);
  const anklesPrep = { L: jointW(rig, 'ankleL'), R: jointW(rig, 'ankleR') };

  // 6) Raíz de pie: con pies en el suelo, los tobillos de pie = tobillos recogidos (no se mueven al sentarse).
  //    Sin suelo (taburete alto, niño en silla alta): de pie justo delante del asiento; los pies suben al final.
  const standAnkleZ = feetOnFloor ? (anklesPrep.L.z + anklesPrep.R.z) / 2 : Math.max(seatFront, spec.size.depth / 2) + 0.05 + P.footLength * 0.22;
  const rootZ = standAnkleZ - (ankleN.L.z + ankleN.R.z) / 2;
  const rel = (pose: BodyPose): BodyPose => ({ pelvisPos: [pose.pelvisPos[0], pose.pelvisPos[1], pose.pelvisPos[2] - rootZ], joints: pose.joints });
  const standPose: BodyPose = { pelvisPos: [0, P.hipY, 0], joints: {} };
  const floorFeet = { L: new THREE.Vector3(ankleN.L.x, ankleN.L.y, ankleN.L.z + rootZ), R: new THREE.Vector3(ankleN.R.x, ankleN.R.y, ankleN.R.z + rootZ) };

  // 7) Trayectorias (pies fijos; CM sobre la base de apoyo hasta el contacto, salvo apoyo de manos)
  const heelZ = standAnkleZ - P.footLength * 0.22;
  const toeZ = heelZ + P.footLength;
  const comAt = (pose: BodyPose) => {
    applyBodyPose(rig, pose);
    return estimateCenterOfMass(rig).z;
  };
  let leanMaxSeen = 0;
  const buildPath = (rising: boolean): { path: BodyPose[]; comOk: number } => {
    const out: BodyPose[] = [];
    let comOk = 1;
    const leanBase = rising ? 0.5 : 0.36;
    // flexión máxima del tronco medida al sentarse/levantarse: ~40–50° (Schenkman et al. 1990)
    const leanCap = rising ? 0.85 : 0.75;
    let armInit: ArmSol | undefined;
    let restInit: ArmSol | undefined;
    for (let i = 0; i < N; i++) {
      const s = i / (N - 1); // 0 = de pie, 1 = sentado erguido
      if (i === 0) {
        out.push({ pelvisPos: [0, P.hipY, rootZ], joints: {} });
        continue;
      }
      // bajada: la pelvis va atrás antes de bajar. Subida (q = 1 − s): primero adelante (transferencia del
      // impulso), después arriba (extensión) — patrón medido en sit-to-stand.
      const q = 1 - s;
      const ey = rising ? 1 - smooth(0.12, 1, q) : smoother(s);
      const ez = rising ? 1 - smooth(0, 0.6, q) : 1 - Math.pow(1 - s, 1.7);
      let y = lerp(P.hipY, py, ey);
      const z = lerp(rootZ, pz, ez);
      // pies: plantados; sin suelo, suben al asiento/reposapiés al final (primero suben, luego van atrás)
      const lift = feetOnFloor ? 0 : smooth(0.72, 1, s);
      const ank = (side: 'L' | 'R') => {
        const a = floorFeet[side];
        const b = anklesPrep[side];
        return new THREE.Vector3(lerp(a.x, b.x, lift), lerp(a.y, b.y, smooth(0, 0.6, lift)), lerp(a.z, b.z, smooth(0.35, 1, lift)));
      };
      const legsHere: LegPlan = { ...legsPrep, ankle: { L: feetOnFloor ? anklesPrep.L.clone() : ank('L'), R: feetOnFloor ? anklesPrep.R.clone() : ank('R') }, dangle: legsPrep.dangle && s > 0.9 };
      // la pelvis no puede quedar más alta de lo que alcanzan las piernas
      for (const side of ['L', 'R'] as const) {
        const a = legsHere.ankle[side];
        const hx = side === 'L' ? Math.abs(J.hipL.position.x) : -Math.abs(J.hipR.position.x);
        const dxz2 = (hx - a.x) ** 2 + (z - a.z) ** 2;
        if (dxz2 < reachMax * reachMax) y = Math.min(y, a.y + Math.sqrt(reachMax * reachMax - dxz2));
      }
      let lean = (feetOnFloor ? leanBase : 0.12) * Math.pow(Math.sin(Math.PI * clamp(s / 0.96, 0, 1)), 1.1);
      let pose = poseSeated(y, z, 0, lean, legsHere, {});
      const handSupport = handsMode === 'reposabrazos' && s > 0.55;
      const seatOff = y > py + 0.012;
      if (feetOnFloor && s < 0.9 && seatOff) {
        // el CM no debe quedar detrás de los talones sin el asiento debajo (si no, se caería sentado); con el
        // impulso hacia delante de la subida se tolera hasta 2 cm detrás del talón
        const need = heelZ + (rising ? -0.02 : 0.01);
        if (comAt(pose) < need) {
          let lo = lean;
          let hi = leanCap;
          for (let b = 0; b < 12; b++) {
            const mid = (lo + hi) / 2;
            if (comAt(poseSeated(y, z, 0, mid, legsHere, {})) < need) lo = mid;
            else hi = mid;
          }
          lean = hi;
          pose = poseSeated(y, z, 0, lean, legsHere, {});
        }
        const c = comAt(pose);
        if ((c < need - 0.005 || c > toeZ) && !handSupport) comOk = Math.min(comOk, rising ? 1 - s : s);
      }
      // al inclinar la pelvis los glúteos van atrás: si tocan el respaldo, la pelvis avanza lo necesario
      if (plane) {
        for (let k = 0; k < 2; k++) {
          const v = collectBodyVertices(rig);
          let minD = Infinity;
          for (let i = 0; i < v.length; i += 3) {
            const yy = v[i + 1]!;
            if (yy < seatTop + 0.01 || yy > plane.yMax || Math.abs(v[i]!) > plane.halfWidth) continue;
            minD = Math.min(minD, plane.n[1] * (yy - plane.p0[1]) + plane.n[2] * (v[i + 2]! - plane.p0[2]));
          }
          if (minD >= 0.002) break;
          pose = poseSeated(y, pose.pelvisPos[2] + (0.004 - minD) / plane.n[2], 0, lean, legsHere, {});
        }
      }
      leanMaxSeen = Math.max(leanMaxSeen, lean);
      // brazos: hacia el apoyo (reposabrazos antes, muslos al final)
      // con reposabrazos: colgando → manos en las rodillas → reposabrazos (y al revés al levantarse), así las manos
      // nunca barren a través del reposabrazos
      const wThigh = handsMode === 'reposabrazos' ? smooth(0.12, 0.38, s) : smooth(0.15, 0.6, s);
      const wRest = handsMode === 'reposabrazos' ? smooth(0.38, 0.6, s) : 0;
      if (wThigh > 0.01) {
        const base: BodyPose = { pelvisPos: pose.pelvisPos, joints: { ...pose.joints } };
        // al bajar/subir las manos van cerca de las rodillas (ahí se empuja al levantarse)
        const a = solveArmsAt(base, armInit, 'muslos', lerp(0.75, 0.5, smooth(0.85, 1, s)));
        armInit = a.sol;
        const b = wRest > 0.01 ? solveArmsAt(base, restInit, 'reposabrazos') : null;
        if (b) restInit = b.sol;
        for (const [k, r] of Object.entries(a.joints)) {
          const id = k as HumanJointId;
          const n = NEUTRAL_JOINTS[id];
          let j: JointRot = [lerp(n[0], r![0], wThigh), lerp(n[1], r![1], wThigh), lerp(n[2], r![2], wThigh)];
          const rb = b?.joints[id];
          if (rb) j = [lerp(j[0], rb[0], wRest), lerp(j[1], rb[1], wRest), lerp(j[2], rb[2], wRest)];
          pose.joints[id] = j;
        }
      }
      out.push(pose);
    }
    out[N - 1] = upright;
    return { path: out.map(rel), comOk };
  };
  const d = buildPath(false);
  const r = buildPath(true);
  // primer contacto REAL glúteos/muslos-asiento: vértices que bajan sobre la superficie DESDE ARRIBA, dentro de
  // la huella del asiento (no solo altura: un niño ya está a la altura del asiento cuando aún no está encima; y el
  // roce de las pantorrillas con el borde frontal al recular no es sentarse)
  let touchPathS = 1;
  {
    const st = saveRig(rig);
    const seatTopY = seat.pos[1];
    const x0 = seat.pos[0] - seat.width / 2 + 0.02;
    const x1 = seat.pos[0] + seat.width / 2 - 0.02;
    const z0 = seat.pos[2] - seat.depth / 2 + 0.02;
    const z1 = seat.pos[2] + seat.depth / 2 - 0.04;
    const topDepth = (v: Float32Array) => {
      let m = 0;
      for (let k = 0; k < v.length; k += 3) {
        const y = v[k + 1]!;
        if (y >= seatTopY || y < seatTopY - 0.06) continue;
        const x = v[k]!;
        const z = v[k + 2]!;
        if (x > x0 && x < x1 && z > z0 && z < z1) m = Math.max(m, seatTopY - y);
      }
      return m;
    };
    let prevY = Infinity;
    for (let i = 0; i < d.path.length; i++) {
      const q = d.path[i]!;
      applyBodyPose(rig, { pelvisPos: [q.pelvisPos[0], q.pelvisPos[1], q.pelvisPos[2] + rootZ], joints: q.joints });
      const depth = topDepth(collectBodyVertices(rig));
      if (depth > 0.0005) {
        const dy = prevY - q.pelvisPos[1];
        const f = i > 0 && Number.isFinite(dy) && dy > 1e-4 ? Math.max(0, 1 - depth / dy) : 0;
        touchPathS = clamp((Math.max(0, i - 1) + f) / (d.path.length - 1), 0.05, 1);
        break;
      }
      prevY = q.pelvisPos[1];
    }
    restoreRig(rig, st);
  }

  // Acomodo: pies adelante (pequeño paso con despegue), espalda al respaldo, manos apoyadas
  const settle: BodyPose[] = [];
  const K = 9;
  let armInit: ArmSol | undefined = armsUp.sol;
  for (let i = 0; i < K; i++) {
    const u = i / (K - 1);
    const e = smoother(u);
    const lift = feetOnFloor ? 0.028 * Math.sin(Math.PI * clamp(u * 1.25, 0, 1)) : 0;
    const legsHere: LegPlan = {
      ...legsRelax,
      ankle: {
        L: anklesPrep.L.clone().lerp(anklesRelax.L, smooth(0.1, 0.8, u)).add(new THREE.Vector3(0, lift, 0)),
        R: anklesPrep.R.clone().lerp(anklesRelax.R, smooth(0.1, 0.8, u)).add(new THREE.Vector3(0, lift, 0)),
      },
    };
    let pose = poseSeated(py, pz, recline * e, 0, legsHere, {});
    const a = solveArmsAt(pose, armInit);
    armInit = a.sol;
    pose = poseSeated(py, pz, recline * e, 0, legsHere, a.joints);
    settle.push(rel(pose));
  }
  settle[K - 1] = rel(seated);

  // pies: deslizamiento medido (bajada y subida)
  let footSlide = 0;
  if (feetOnFloor) {
    for (const path of [d.path, r.path]) {
      for (const pose of path) {
        applyBodyPose(rig, { pelvisPos: [pose.pelvisPos[0], pose.pelvisPos[1], pose.pelvisPos[2] + rootZ], joints: pose.joints });
        for (const s of ['L', 'R'] as const) {
          const a = jointW(rig, `ankle${s}`);
          footSlide = Math.max(footSlide, Math.hypot(a.x - anklesPrep[s].x, a.z - anklesPrep[s].z));
        }
      }
    }
  }

  // 8) Piernas cruzadas (derecha sobre izquierda), medidas contra el muslo izquierdo
  applyBodyPose(rig, seated);
  const kneeL = jointW(rig, 'kneeL');
  const hipLw = jointW(rig, 'hipL');
  const thighR = P.thighR;
  const crossTry = (liftK: number) => {
    const j = { ...seated.joints };
    applyBodyPose(rig, seated);
    const kneeT = new THREE.Vector3(kneeL.x - 0.01, kneeL.y + thighR * 2 * liftK, kneeL.z - 0.02);
    const ankT = new THREE.Vector3(kneeL.x + 0.05, kneeT.y - L2 * 0.82, kneeT.z + 0.12);
    const hip = J.hipR;
    const knee = J.kneeR;
    const ank = J.ankleR;
    let x = [(seated.joints.hipR ?? [0, 0, 0])[0] - 0.25, -0.15, -0.25, 1.4];
    const tmp = new THREE.Vector3();
    const cost = (q: number[]) => {
      hip.rotation.set(q[0]!, q[1]!, q[2]!);
      knee.rotation.set(clamp(q[3]!, 0.2, 2.3), 0, 0);
      hip.updateMatrixWorld(true);
      return knee.getWorldPosition(tmp).distanceTo(kneeT) + 0.5 * ank.getWorldPosition(tmp).distanceTo(ankT);
    };
    let best = cost(x);
    for (let step = 0.3; step > 5e-4; step *= 0.6)
      for (let it = 0; it < 40; it++) {
        let imp = false;
        for (let k = 0; k < 4; k++)
          for (const sg of [1, -1]) {
            const y = x.slice();
            y[k]! += sg * step;
            const c = cost(y);
            if (c < best - 1e-7) {
              best = c;
              x = y;
              imp = true;
            }
          }
        if (!imp) break;
      }
    cost(x);
    j.hipR = [x[0]!, x[1]!, x[2]!];
    j.kneeR = [clamp(x[3]!, 0.2, 2.3), 0, 0];
    j.ankleR = [0.32, 0, 0];
    const gap = Math.min(capsuleDist(jointW(rig, 'hipR'), jointW(rig, 'kneeR'), hipLw, kneeL), capsuleDist(jointW(rig, 'kneeR'), jointW(rig, 'ankleR'), hipLw, kneeL));
    return { j, gap };
  };
  let cross = crossTry(1);
  for (let liftK = 1.1; liftK < 1.9 && cross.gap < thighR * 1.75; liftK += 0.1) cross = crossTry(liftK);
  const crossedPose: BodyPose = { pelvisPos: seated.pelvisPos, joints: cross.j };
  const crossMid: BodyPose = {
    pelvisPos: seated.pelvisPos,
    joints: { ...seated.joints, hipR: [(seated.joints.hipR ?? [0, 0, 0])[0] - 0.55, 0, 0], kneeR: [Math.max(1.6, (seated.joints.kneeR ?? [0, 0, 0])[0]), 0, 0], ankleR: [0.2, 0, 0] },
  };

  // 9) Paso-pivote de 180° (dos pasos de 90°) que termina en la raíz de pie, de espaldas al asiento
  const ballOff = P.footLength * 0.45;
  const ankleLocal = { L: toV3(ankleN.L), R: toV3(ankleN.R) };
  const first: 'L' | 'R' = turnDir > 0 ? 'L' : 'R';
  const second: 'L' | 'R' = first === 'L' ? 'R' : 'L';
  const ball = (s: 'L' | 'R'): V3 => [ankleLocal[s][0], 0, ankleLocal[s][2] + ballOff];
  const yawEnd = 0;
  const yawMid = yawEnd - turnDir * (Math.PI / 2);
  const yawStart = yawEnd - turnDir * Math.PI;
  const rotY = (v: V3, yaw: number): V3 => [v[0] * Math.cos(yaw) + v[2] * Math.sin(yaw), v[1], -v[0] * Math.sin(yaw) + v[2] * Math.cos(yaw)];
  const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const rootEnd: V3 = [0, 0, rootZ];
  const pivot2 = add(rootEnd, rotY(ball(second), yawEnd));
  const rootMid = sub(pivot2, rotY(ball(second), yawMid));
  const pivot1 = add(rootMid, rotY(ball(first), yawMid));
  const rootStart = sub(pivot1, rotY(ball(first), yawStart));

  return {
    furnitureId: spec.id,
    spec,
    rootLocal: rootEnd,
    standPose,
    seatedUprightPose: rel(upright),
    seatedPose: rel(seated),
    crossMidPose: rel(crossMid),
    crossedPose: rel(crossedPose),
    descent: d.path,
    settle,
    rise: r.path,
    approach: { rootLocal: rootStart, yaw: yawStart },
    exit: { rootLocal: rootEnd, yaw: yawEnd },
    turn: {
      dir: turnDir,
      steps: [
        { stance: first, pivot: pivot1, yaw0: yawStart, yaw1: yawMid, ballLocal: ball(first) },
        { stance: second, pivot: pivot2, yaw0: yawMid, yaw1: yawEnd, ballLocal: ball(second) },
      ],
      ankleLocal,
    },
    contact: { feetOnFloor, footrest: legsRelax.footrest, backContact, hands: handsMode, ankles: { L: toV3(anklesRelax.L), R: toV3(anklesRelax.R) } },
    metrics: {
      seatDropM: measure.seatDropM,
      seatedPelvis: [0, py, pz],
      seatPenetrationM: pen.supportMax,
      rigidPenetrationM: pen.rigidMax,
      rigidCollider: pen.rigidCollider,
      footSlideM: footSlide,
      comSupportedUntil: d.comOk,
      comSupportedUntilRise: r.comOk,
      trunkLeanMaxRad: leanMaxSeen,
      touchPathS,
    },
  };
}

function capsuleDist(a0: THREE.Vector3, a1: THREE.Vector3, b0: THREE.Vector3, b1: THREE.Vector3): number {
  let best = Infinity;
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = 0; i <= 12; i++) {
    p.lerpVectors(a0, a1, i / 12);
    for (let k = 0; k <= 12; k++) best = Math.min(best, p.distanceTo(q.lerpVectors(b0, b1, k / 12)));
  }
  return best;
}

// ───────────────────────────── muestreo en el tiempo (puro) ─────────────────────────────

export type SitPhase =
  | 'llegada'
  | 'giro'
  | 'preparacion'
  | 'descenso'
  | 'acomodo'
  | 'sentado'
  | 'cruzar'
  | 'cruzado'
  | 'descruzar'
  | 'recoger_pies'
  | 'ascenso'
  | 'erguido';

export interface SitTimeline {
  /** Inicio del paso-pivote (s). Antes, el personaje está de pie en el ApproachAnchor, mirando al asiento. */
  startSec: number;
  turnSec?: number;
  prepSec?: number;
  descentSec?: number;
  settleSec?: number;
  /** Cruza las piernas en este intervalo (opcional). */
  cross?: { startSec: number; endSec: number; durSec?: number };
  /** Empieza a levantarse (opcional; si falta, queda sentado). */
  standSec?: number;
  /** Recoger los pies + tronco erguido antes de la subida. */
  gatherSec?: number;
  riseSec?: number;
}

export interface SitSample {
  phase: SitPhase;
  /** Raíz en espacio local del mueble y giro local (0 = mirando a +Z, de espaldas al asiento). */
  rootLocal: V3;
  yawLocal: number;
  pose: BodyPose;
  /** Postura de manos sugerida (apoyadas o relajadas). */
  handPose: 'apoyar_palma' | 'relajada';
  /** Mirada sugerida (local del mueble) y contactos activos. */
  lookAtLocal: V3 | null;
  contacts: { seat: boolean; back: boolean; feet: boolean; hands: boolean };
}

const lerpPose = (a: BodyPose, b: BodyPose, t: number): BodyPose => {
  const joints: BodyPose['joints'] = {};
  for (const id of JOINT_IDS) {
    const ra = a.joints[id] ?? NEUTRAL_JOINTS[id];
    const rb = b.joints[id] ?? NEUTRAL_JOINTS[id];
    joints[id] = [lerp(ra[0], rb[0], t), lerp(ra[1], rb[1], t), lerp(ra[2], rb[2], t)];
  }
  return { pelvisPos: [lerp(a.pelvisPos[0], b.pelvisPos[0], t), lerp(a.pelvisPos[1], b.pelvisPos[1], t), lerp(a.pelvisPos[2], b.pelvisPos[2], t)], joints };
};
export const mixBodyPose = lerpPose;
const samplePath = (path: BodyPose[], s: number): BodyPose => {
  const x = clamp(s, 0, 1) * (path.length - 1);
  const i = Math.min(path.length - 2, Math.floor(x));
  return lerpPose(path[i]!, path[i + 1]!, x - i);
};

/** Tiempos resueltos (s). */
export function sitTimes(tl: SitTimeline) {
  const t0 = tl.startSec;
  const tTurn = t0 + (tl.turnSec ?? 1.1);
  const tPrep = tTurn + (tl.prepSec ?? 0.35);
  const tSeat = tPrep + (tl.descentSec ?? 1.35);
  const tSettled = tSeat + (tl.settleSec ?? 0.7);
  const stand = tl.standSec;
  const tGathered = stand !== undefined ? stand + (tl.gatherSec ?? 0.5) : undefined;
  const tUp = tGathered !== undefined ? tGathered + (tl.riseSec ?? 1.35) : undefined;
  return { t0, tTurn, tPrep, tSeat, tSettled, stand, tGathered, tUp };
}

/** Instantes de contacto medidos: primer roce con el asiento y peso transferido (fin de la bajada). */
export function sitContactTimes(plan: SitPlan, tl: SitTimeline): { firstTouchSec: number; weightOnSeatSec: number } {
  const T = sitTimes(tl);
  const u = Math.max(0, Math.min(1, (plan.metrics.touchPathS - 0.03) / 0.97));
  return { firstTouchSec: T.tPrep + u * (T.tSeat - T.tPrep), weightOnSeatSec: T.tPrep + 0.985 * (T.tSeat - T.tPrep) };
}

/**
 * Acción de sentarse/levantarse en `t` (s). Pura y determinista. La raíz va en espacio del mueble
 * (`sitSampleToWorld` la lleva al mundo) y la pose es completa (pelvis + 17 articulaciones).
 */
export function sampleSitAction(plan: SitPlan, tl: SitTimeline, t: number): SitSample {
  const T = sitTimes(tl);
  const seatLook: V3 = [0, 0.5, 0];
  const feet = plan.contact.feetOnFloor || plan.contact.footrest;
  const S = (phase: SitPhase, pose: BodyPose, hands: boolean, c: Partial<SitSample['contacts']>, root: V3 = plan.rootLocal, yaw = 0, look: V3 | null = null): SitSample => ({
    phase,
    rootLocal: root,
    yawLocal: yaw,
    pose,
    handPose: hands ? 'apoyar_palma' : 'relajada',
    lookAtLocal: look,
    contacts: { seat: false, back: false, feet: true, hands, ...c },
  });
  // `turnSec: 0` = ya está de espaldas al asiento (p. ej. sentarse en el suelo donde está parado): no hay paso-pivote
  if (t < T.t0) return tl.turnSec === 0 ? S('llegada', plan.standPose, false, {}, plan.rootLocal, 0, null) : S('llegada', plan.standPose, false, {}, plan.approach.rootLocal, plan.approach.yaw, seatLook);
  if (t < T.tTurn) {
    const tr = sampleTurn(plan, (t - T.t0) / (T.tTurn - T.t0));
    return S('giro', tr.pose, false, {}, tr.rootLocal, tr.yawLocal, seatLook);
  }
  const look = plan.turn.dir > 0 ? 1 : -1;
  const standing = T.stand !== undefined && t >= T.stand;
  if (!standing) {
    if (t < T.tPrep) {
      // mira por encima del hombro hacia el asiento
      const u = smooth(T.tTurn, T.tPrep, t);
      const p = samplePath(plan.descent, 0.03 * u);
      p.joints.neck = [0.1 * u, 0.35 * look * u, 0];
      p.joints.head = [0.15 * u, 0.4 * look * u, 0];
      return S('preparacion', p, false, {}, plan.rootLocal, 0, seatLook);
    }
    if (t < T.tSeat) {
      const u = (t - T.tPrep) / (T.tSeat - T.tPrep);
      const p = samplePath(plan.descent, 0.03 + 0.97 * u);
      const w = 1 - smooth(0, 0.5, u);
      p.joints.neck = [(p.joints.neck?.[0] ?? 0) + 0.1 * w, 0.35 * look * w, 0];
      p.joints.head = [(p.joints.head?.[0] ?? 0) + 0.15 * w, 0.4 * look * w, 0];
      return S('descenso', p, u > (plan.contact.hands === 'reposabrazos' ? 0.55 : 0.85), { seat: u > 0.985, feet });
    }
    if (t < T.tSettled) {
      const u = (t - T.tSeat) / (T.tSettled - T.tSeat);
      return S('acomodo', samplePath(plan.settle, u), true, { seat: true, back: plan.contact.backContact && u > 0.85, feet });
    }
    const c = tl.cross;
    if (c && t >= c.startSec) {
      const d = c.durSec ?? 0.9;
      const both = (u: number, a: BodyPose, m: BodyPose, b: BodyPose) => (u < 0.5 ? lerpPose(a, m, smoother(u * 2)) : lerpPose(m, b, smoother(u * 2 - 1)));
      const cc = { seat: true, back: plan.contact.backContact, feet };
      if (t < c.startSec + d) return S('cruzar', both((t - c.startSec) / d, plan.seatedPose, plan.crossMidPose, plan.crossedPose), true, cc);
      if (t < c.endSec) return S('cruzado', plan.crossedPose, true, cc);
      if (t < c.endSec + d) return S('descruzar', both((t - c.endSec) / d, plan.crossedPose, plan.crossMidPose, plan.seatedPose), true, cc);
    }
    return S('sentado', plan.seatedPose, true, { seat: true, back: plan.contact.backContact, feet });
  }
  // levantarse: recoger los pies y erguirse (acomodo al revés) y subir con los pies plantados
  if (t < T.tGathered!) {
    const u = (t - T.stand!) / (T.tGathered! - T.stand!);
    return S('recoger_pies', samplePath(plan.settle, 1 - u), true, { seat: true, feet });
  }
  if (t < T.tUp!) {
    const u = (t - T.tGathered!) / (T.tUp! - T.tGathered!);
    // primer 30 %: inclinación con la pelvis aún en el asiento; después despegue y extensión
    const s = u < 0.3 ? 1 - 0.1 * smoother(u / 0.3) : 0.9 * (1 - smoother((u - 0.3) / 0.7));
    return S('ascenso', samplePath(plan.rise, s), s > 0.55, { seat: s > 0.9, feet });
  }
  return S('erguido', plan.standPose, false, {}, plan.exit.rootLocal, plan.exit.yaw);
}

/** Paso-pivote: la raíz gira sobre la planta del pie de apoyo; el otro pie se levanta y aterriza en su sitio. */
function sampleTurn(plan: SitPlan, u: number): { rootLocal: V3; yawLocal: number; pose: BodyPose } {
  const step = plan.turn.steps[u < 0.5 ? 0 : 1]!;
  const v = smoother(u < 0.5 ? u * 2 : u * 2 - 1);
  const yaw = lerp(step.yaw0, step.yaw1, v);
  const b = step.ballLocal;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const rootLocal: V3 = [step.pivot[0] - (b[0] * c + b[2] * s), 0, step.pivot[2] - (-b[0] * s + b[2] * c)];
  // pierna libre: cadera y rodilla flexionadas en arco, pie nivelado (no roza el suelo)
  const swing = step.stance === 'L' ? 'R' : 'L';
  const lift = Math.sin(Math.PI * v);
  const hip = -0.36 * lift;
  const knee = 0.74 * lift;
  const joints = {
    [`hip${swing}`]: [hip, 0, 0],
    [`knee${swing}`]: [knee, 0, 0],
    [`ankle${swing}`]: [-(hip + knee), 0, 0],
    spine: [0.02, 0, 0],
  } as BodyPose['joints'];
  return { rootLocal, yawLocal: yaw, pose: { pelvisPos: [0, plan.standPose.pelvisPos[1], 0], joints } };
}

/** Raíz y giro en el mundo para una colocación del mueble. */
export function sitSampleToWorld(sample: SitSample, placement: FurniturePlacement): { rootPos: V3; rootYaw: number } {
  return { rootPos: furnitureToWorld(placement, sample.rootLocal), rootYaw: placement.rotY + sample.yawLocal };
}

// ───────────────────────────── empujar / arrastrar ─────────────────────────────

export interface ChairPushPlan {
  mode: 'empujar' | 'arrastrar';
  /** Raíz del personaje respecto al mueble (espacio local del mueble) y su giro local. */
  rootLocal: V3;
  yawLocal: number;
  /** Tronco y brazos resueltos (manos en lo alto del respaldo o en el borde del asiento). */
  joints: BodyPose['joints'];
  handsLocal: { L: V3; R: V3 };
}

/** Postura para empujar (detrás, mirando a +Z) o arrastrar (delante, mirando a −Z) la silla. */
export function planChairPush(rig: SeatRig, spec: FurnitureSpec, mode: 'empujar' | 'arrastrar'): ChairPushPlan {
  const saved = saveRig(rig);
  try {
    const P = rig.proportions;
    const back = spec.colliders.find((c) => c.support === 'respaldo');
    const rx = back?.rotX ?? 0;
    const topY = back ? back.center[1] + back.half[1] * Math.cos(rx) : (spec.seat?.pos[1] ?? 0.45) + 0.02;
    const topZ = back ? back.center[2] + back.half[1] * Math.sin(-rx) * -1 : -(spec.size.depth / 2);
    const hz = mode === 'empujar' ? topZ - 0.01 : topZ + 0.02;
    const handX = Math.min(0.19, spec.size.width / 2 - 0.05);
    const reach = P.upperArmLen + P.forearmLen * 0.85;
    const dz = Math.max(0.3, reach * 0.66);
    const rootLocal: V3 = mode === 'empujar' ? [0, 0, hz - dz] : [0, 0, hz + dz];
    const yawLocal = mode === 'empujar' ? 0 : Math.PI;
    const joints: BodyPose['joints'] = { spine: [0.14, 0, 0], chest: [0.06, 0, 0], neck: [-0.1, 0, 0], head: [-0.08, 0, 0] };
    applyBodyPose(rig, { pelvisPos: [0, P.hipY, 0], joints });
    const handsLocal = { L: [handX, topY, hz] as V3, R: [-handX, topY, hz] as V3 };
    for (const s of ['L', 'R'] as const) {
      const h = handsLocal[s];
      const rel: V3 = [h[0] - rootLocal[0], h[1] + 0.02, h[2] - rootLocal[2]];
      const c = Math.cos(-yawLocal);
      const sn = Math.sin(-yawLocal);
      const tgt = new THREE.Vector3(rel[0] * c + rel[2] * sn, rel[1], -rel[0] * sn + rel[2] * c);
      const sh = jointW(rig, `shoulder${s}`);
      const hint = new THREE.Vector3(sh.x * 1.25, sh.y - P.upperArmLen * 0.7, sh.z + 0.05);
      const [a, e] = solveArm(rig, s, tgt, hint);
      const flat = orientHandFlat(rig, s);
      joints[`shoulder${s}`] = a;
      joints[`elbow${s}`] = [e[0], flat.elbowY, 0];
      joints[`wrist${s}`] = flat.wrist;
    }
    return { mode, rootLocal, yawLocal, joints, handsLocal };
  } finally {
    restoreRig(rig, saved);
  }
}
