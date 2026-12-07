/**
 * HUMAN PRESENCE 2.2 — Mano semirrealista articulada + agarre por dedo.
 *
 * Marco local de la mano: muñeca en el origen, dedos hacia −Y, palma mirando a −side·X (hacia el cuerpo con el
 * brazo colgando), índice y pulgar hacia +Z.
 *
 * Cada dedo largo tiene 3 falanges (MCP → PIP → DIP) y el pulgar 3 segmentos (CMC → MCP → IP) con su propio marco
 * (oposición). Cada articulación tiene un marco local donde +X es la dirección de flexión (hacia la palma) y la
 * flexión es un giro positivo en Z: así la cinemática es la misma para ambas manos y para el solver.
 *
 * Agarre (`solveFingerGrasp`): cada dedo se cierra por fases como un dedo real —primero el nudillo (MCP) hasta que
 * alguna falange toca el objeto, luego la articulación media (PIP, con la distal acoplada) y por último la distal— y
 * se detiene en el contacto (SDF del objeto en espacio de mano). Los dedos que no alcanzan el objeto quedan en la
 * curvatura natural de la pose. Puro y determinista (probado con FK sin escena).
 */
import { filletAgainst, loftRingsSdf } from './humanSkinFillet';
import * as THREE from 'three';
import { HUMAN_HAND_POSES } from './humanPresets';
import type { HumanFingerPose, HumanHandPoseId, HumanLodLevel } from './humanTypes';
import { createLoftedMeshGeometry, type LoftRing } from './humanGeometry';
import { joinChainRings, LimbSkinBinder, skinLimbGeometry, type LimbSkinChain } from './humanLimbSkin';

export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
export const FINGER_NAMES: readonly FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];

export interface ArticulatedFingerRig {
  /** MCP (pulgar: CMC). */
  basePivot: THREE.Group;
  /** PIP (pulgar: MCP). */
  midPivot: THREE.Group;
  /** DIP (pulgar: IP). */
  tipPivot: THREE.Group;
}

/** Cadena cinemática pura de un dedo (espacio de mano). */
export interface FingerChain {
  name: FingerName;
  base: THREE.Vector3;
  /** Marco de reposo de la base: −Y = hueso, +X = dirección de flexión. */
  basis: THREE.Quaternion;
  lengths: [number, number, number];
  radius: number;
  /** Ángulo de separación lateral en reposo (giro en X del marco base). */
  spreadRest: number;
  /** Límites de flexión por articulación [min, max] (rad). */
  limits: [[number, number], [number, number], [number, number]];
}

export interface FingerAngles {
  spread: number;
  flex: [number, number, number];
}

/** Forma de objeto para agarrar, en espacio de mano. */
export type GraspShape =
  | { kind: 'sphere'; center: THREE.Vector3; radius: number }
  | { kind: 'cylinder'; center: THREE.Vector3; axis: THREE.Vector3; radius: number; halfLength: number }
  | { kind: 'capsule'; a: THREE.Vector3; b: THREE.Vector3; radius: number }
  | { kind: 'box'; center: THREE.Vector3; quaternion: THREE.Quaternion; halfExtents: THREE.Vector3 };

export interface FingerGraspResult {
  angles: FingerAngles;
  /** Falanges en contacto (0 proximal, 1 media, 2 distal). */
  contacts: [boolean, boolean, boolean];
  /** Distancia mínima de la superficie del dedo al objeto (≤ ~0 = contacto). */
  minGap: number;
}

export interface ArticulatedHandRig {
  root: THREE.Group;
  side: -1 | 1; // +1 = Left (+X), -1 = Right (-X)
  thumb: ArticulatedFingerRig;
  index: ArticulatedFingerRig;
  middle: ArticulatedFingerRig;
  ring: ArticulatedFingerRig;
  pinky: ArticulatedFingerRig;
  graspAnchor: THREE.Group;
  chains: Record<FingerName, FingerChain>;
  applyPose: (poseId: HumanHandPoseId, override?: Partial<HumanFingerPose>) => void;
  /** Libera los esqueletos de la piel de los dedos. */
  dispose: () => void;
  /** Cierra cada dedo hasta tocar `shape` (espacio de mano). Devuelve el resultado por dedo. */
  applyGrasp: (
    shape: GraspShape,
    poseId?: HumanHandPoseId,
    override?: Partial<HumanFingerPose>,
    weight?: number
  ) => Record<FingerName, FingerGraspResult>;
  /** Último agarre aplicado (diagnóstico/pruebas). */
  lastGrasp: Record<FingerName, FingerGraspResult> | null;
}

// ─────────────────────────────── Cinemática pura ───────────────────────────────

const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const AX = new THREE.Vector3(1, 0, 0);
const AZ = new THREE.Vector3(0, 0, 1);

/** Marco de articulación con −Y = `bone` y +X = componente de `flexDir` perpendicular al hueso. */
export function jointBasis(bone: THREE.Vector3, flexDir: THREE.Vector3): THREE.Quaternion {
  const yAxis = bone.clone().normalize().negate();
  const xAxis = flexDir.clone().addScaledVector(yAxis, -flexDir.dot(yAxis)).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
  const m = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

/** Orientaciones de las 3 falanges (espacio de mano). */
export function fingerSegmentQuats(chain: FingerChain, a: FingerAngles): [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion] {
  const q1 = chain.basis
    .clone()
    .multiply(_qa.setFromAxisAngle(AX, chain.spreadRest + a.spread))
    .multiply(_qb.setFromAxisAngle(AZ, a.flex[0]));
  const q2 = q1.clone().multiply(_qa.setFromAxisAngle(AZ, a.flex[1]));
  const q3 = q2.clone().multiply(_qa.setFromAxisAngle(AZ, a.flex[2]));
  return [q1, q2, q3];
}

/** FK: posiciones de MCP, PIP, DIP y punta (espacio de mano). */
export function fingerJointPositions(chain: FingerChain, a: FingerAngles): THREE.Vector3[] {
  const qs = fingerSegmentQuats(chain, a);
  const pts = [chain.base.clone()];
  for (let i = 0; i < 3; i++) {
    const d = new THREE.Vector3(0, -chain.lengths[i]!, 0).applyQuaternion(qs[i]!);
    pts.push(pts[i]!.clone().add(d));
  }
  return pts;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

/** Distancia con signo de un punto a la forma. */
export function graspShapeSdf(shape: GraspShape, p: THREE.Vector3): number {
  switch (shape.kind) {
    case 'sphere':
      return p.distanceTo(shape.center) - shape.radius;
    case 'cylinder': {
      _v1.subVectors(p, shape.center);
      const ax = _v1.dot(shape.axis);
      const radial = Math.sqrt(Math.max(0, _v1.lengthSq() - ax * ax));
      const dr = radial - shape.radius;
      const dh = Math.abs(ax) - shape.halfLength;
      const out = Math.hypot(Math.max(dr, 0), Math.max(dh, 0));
      return out + Math.min(Math.max(dr, dh), 0);
    }
    case 'capsule': {
      _v1.subVectors(shape.b, shape.a);
      _v2.subVectors(p, shape.a);
      const t = Math.max(0, Math.min(1, _v2.dot(_v1) / Math.max(1e-9, _v1.lengthSq())));
      return _v2.addScaledVector(_v1, -t).length() - shape.radius;
    }
    case 'box': {
      _v1.subVectors(p, shape.center).applyQuaternion(_qa.copy(shape.quaternion).invert());
      const qx = Math.abs(_v1.x) - shape.halfExtents.x;
      const qy = Math.abs(_v1.y) - shape.halfExtents.y;
      const qz = Math.abs(_v1.z) - shape.halfExtents.z;
      const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
      return out + Math.min(Math.max(qx, qy, qz), 0);
    }
  }
}

/** Distancia mínima de la superficie de cada falange (cápsula de radio r) a la forma. */
export function fingerSegmentGaps(chain: FingerChain, a: FingerAngles, shape: GraspShape): [number, number, number] {
  const pts = fingerJointPositions(chain, a);
  const gaps: [number, number, number] = [Infinity, Infinity, Infinity];
  const p = new THREE.Vector3();
  for (let i = 0; i < 3; i++) {
    const rSeg = chain.radius * (i === 2 ? 0.88 : 0.96);
    for (let k = 1; k <= 4; k++) {
      p.lerpVectors(pts[i]!, pts[i + 1]!, k / 4);
      gaps[i] = Math.min(gaps[i]!, graspShapeSdf(shape, p) - rSeg);
    }
  }
  return gaps;
}

/**
 * Cierra un dedo por fases hasta el contacto. `restFlex` es la curvatura natural (pose) para dedos que no alcanzan.
 * Si el dedo ya interpenetra abierto (mano mal colocada), se deja abierto y se informa (minGap < 0).
 */
export function solveFingerGrasp(
  chain: FingerChain,
  shape: GraspShape,
  spread: number,
  restFlex: [number, number, number],
  contactSlack = 0.0015
): FingerGraspResult {
  const L = chain.limits;
  const a: FingerAngles = { spread, flex: [L[0][0], L[1][0], L[2][0]] };
  const touching = (gs: [number, number, number], from: number) => {
    for (let i = from; i < 3; i++) if (gs[i]! <= contactSlack) return true;
    return false;
  };
  const open = fingerSegmentGaps(chain, a, shape);
  if (touching(open, 0)) {
    if (Math.min(...open) < -contactSlack) {
      // Fase de salida: el dedo abierto ya atraviesa el objeto (la mano quedó algo hundida o el objeto rodea la base
      // del dedo). Se mueve el nudillo en la dirección en que la penetración DISMINUYE (hiperextensión hasta −0.4 rad,
      // o flexión hasta el límite) hasta quedar apoyado en la superficie; se elige la salida más cercana a la pose de
      // reposo. Nunca se atraviesa el objeto: una dirección que hunde más el dedo se descarta.
      const lo0 = L[0][0];
      const open0 = Math.min(...open);
      let best = lo0;
      let bestGap = open0;
      let bestCost = Infinity;
      for (const dir of [-1, 1] as const) {
        const lim = dir < 0 ? lo0 - 0.4 : L[0][1];
        const N = 20;
        let prevV = lo0;
        let prevG = open0;
        for (let k = 1; k <= N; k++) {
          const v = lo0 + ((lim - lo0) * k) / N;
          a.flex[0] = v;
          const gm = Math.min(...fingerSegmentGaps(chain, a, shape));
          if (gm < prevG - 1e-4) break; // se hunde más: dirección inválida
          if (gm >= 0) {
            let pen = prevV;
            let free = v;
            for (let it = 0; it < 10; it++) {
              const mid = (pen + free) * 0.5;
              a.flex[0] = mid;
              if (Math.min(...fingerSegmentGaps(chain, a, shape)) >= 0) free = mid;
              else pen = mid;
            }
            const cost = Math.abs(free - restFlex[0]);
            if (bestGap < 0 || cost < bestCost) {
              best = free;
              bestGap = 0;
              bestCost = cost;
            }
            break;
          }
          if (bestGap < 0 && gm > bestGap) {
            bestGap = gm;
            best = v;
          }
          prevV = v;
          prevG = gm;
        }
      }
      a.flex[0] = best;
    }
    const g0 = fingerSegmentGaps(chain, a, shape);
    return {
      angles: { spread: a.spread, flex: [a.flex[0], a.flex[1], a.flex[2]] },
      contacts: [g0[0] <= contactSlack * 2, g0[1] <= contactSlack * 2, g0[2] <= contactSlack * 2],
      minGap: Math.min(...g0),
    };
  }
  // Fase genérica: barre la articulación j (y acopla la distal a la media en la fase PIP) hasta tocar.
  const sweep = (j: 0 | 1 | 2, checkFrom: number): boolean => {
    const lo0 = a.flex[j];
    const hi0 = L[j][1];
    const N = 28;
    let prev = lo0;
    const setJ = (v: number) => {
      a.flex[j] = v;
      if (j === 1) a.flex[2] = Math.min(L[2][1], Math.max(L[2][0], v * 0.68));
    };
    for (let k = 1; k <= N; k++) {
      const v = lo0 + ((hi0 - lo0) * k) / N;
      setJ(v);
      if (touching(fingerSegmentGaps(chain, a, shape), checkFrom)) {
        let lo = prev;
        let hi = v;
        for (let it = 0; it < 10; it++) {
          const mid = (lo + hi) * 0.5;
          setJ(mid);
          if (touching(fingerSegmentGaps(chain, a, shape), checkFrom)) hi = mid;
          else lo = mid;
        }
        setJ(lo);
        return true;
      }
      prev = v;
    }
    setJ(hi0);
    return false;
  };
  const hit1 = sweep(0, 0);
  let hit2 = false;
  let hit3 = false;
  if (!hit1) {
    // Nada tocó ni con el nudillo cerrado: objeto fuera de alcance → curvatura natural de la pose.
    a.flex = [restFlex[0], restFlex[1], restFlex[2]];
  } else {
    hit2 = sweep(1, 1);
    if (!hit2 || fingerSegmentGaps(chain, a, shape)[2] > contactSlack) {
      // La falange distal solo se cierra más si así toca algo; si no, conserva el acople natural (no «gancho» al aire).
      const dipCoupled = a.flex[2];
      hit3 = sweep(2, 2);
      if (!hit3) a.flex[2] = dipCoupled;
    }
  }
  const g = fingerSegmentGaps(chain, a, shape);
  void hit3;
  return {
    angles: { spread: a.spread, flex: [a.flex[0], a.flex[1], a.flex[2]] },
    contacts: [g[0] <= contactSlack * 2, g[1] <= contactSlack * 2, g[2] <= contactSlack * 2],
    minGap: Math.min(...g),
  };
}

/** Cadenas de los 5 dedos para una mano (pura: usada por el builder y por las pruebas). */
export function createHandChains(side: -1 | 1, s: number): Record<FingerName, FingerChain> {
  const palmLen = 0.094 * s;
  const palmar = new THREE.Vector3(-side, 0, 0);
  const down = new THREE.Vector3(0, -1, 0);
  const finger = (
    name: FingerName,
    y: number,
    z: number,
    lengths: [number, number, number],
    radius: number,
    spreadRest: number
  ): FingerChain => ({
    name,
    base: new THREE.Vector3(side * 0.002 * s, y, z),
    basis: jointBasis(down, palmar),
    lengths: [lengths[0] * s, lengths[1] * s, lengths[2] * s],
    radius: radius * s,
    spreadRest,
    limits: [
      [0.04, 1.58],
      [0.06, 1.75],
      [0.04, 1.3],
    ],
  });
  // Separación: el giro en X del marco desplaza la punta hacia ±Z; el signo depende del lado por el marco.
  // Con el marco base (Z = −side·Zmano) un giro +side·v en X lleva la punta hacia +Z (índice) si v > 0.
  const sp = (v: number) => v * side;
  // Pulgar: nace en la base del tenar, apunta abajo-adelante y algo hacia la palma; flexiona hacia el centro de la palma.
  // HBD 4.1 r6 (usuario: «el dedo pulgar de la mano está larguísimo»): el metacarpiano del pulgar va DENTRO de la
  // eminencia tenar (nace hondo, cerca de la muñeca) y el pulgar en reposo cae junto al índice (≈30° de él, no en
  // «aventón» a 50°). Antes salía casi entero de la palma: ≈8.5 cm visibles, como los dedos largos; ahora el
  // pulgar libre (desde la membrana) mide ≈5 cm, como el real.
  const thumbBone = new THREE.Vector3(-side * 0.18, -0.9, 0.38).normalize();
  const thumbFlex = new THREE.Vector3(-side * 0.9, -0.15, -0.55);
  return {
    thumb: {
      name: 'thumb',
      base: new THREE.Vector3(-side * 0.002 * s, -0.02 * s, 0.014 * s),
      basis: jointBasis(thumbBone, thumbFlex),
      lengths: [0.04 * s, 0.028 * s, 0.023 * s],
      radius: 0.0102 * s,
      spreadRest: 0,
      limits: [
        [0.0, 0.95],
        [0.02, 0.95],
        [0.02, 1.25],
      ],
    },
    index: finger('index', -palmLen * 0.975, 0.0275 * s, [0.04, 0.024, 0.019], 0.0081, sp(0.06)),
    middle: finger('middle', -palmLen * 1.0, 0.0093 * s, [0.045, 0.027, 0.02], 0.0085, sp(0.0)),
    ring: finger('ring', -palmLen * 0.975, -0.0093 * s, [0.042, 0.026, 0.019], 0.0079, sp(-0.05)),
    pinky: finger('pinky', -palmLen * 0.91, -0.0265 * s, [0.033, 0.019, 0.017], 0.0069, sp(-0.12)),
  };
}

/** Ángulos de una pose clásica (curl 0..1) para un dedo. */
export function poseAnglesFor(name: FingerName, curl: number, spread01: number, side: -1 | 1): FingerAngles {
  if (name === 'thumb') {
    // r6: en reposo el metacarpiano del pulgar (CMC) apenas se mueve: queda dentro de la eminencia tenar y la
    // flexión la hacen MCP e IP (antes la CMC sacaba todo el metacarpiano de la palma: pulgar «larguísimo»).
    return { spread: 0, flex: [0.03 + curl * 0.42, 0.14 + curl * 0.72, 0.14 + curl * 0.9] };
  }
  const fan = name === 'index' ? 0.12 : name === 'middle' ? 0.02 : name === 'ring' ? -0.08 : -0.18;
  return {
    spread: fan * spread01 * side,
    flex: [0.1 + curl * 1.42, 0.14 + curl * 1.62, 0.08 + curl * 1.12],
  };
}

// ─────────────────────────────── Malla ───────────────────────────────

/**
 * Anillos de la palma en el espacio de la muñeca (rx = grosor en X, rz = ancho en Z), algo más gruesa del lado del
 * pulgar: de la muñeca (arriba) a los nudillos. Fuente común de la palma suelta y de la piel continua del brazo.
 */
export function handPalmRings(side: number, s: number): LoftRing[] {
  const palmLen = 0.094 * s;
  return [
    // r6: los nudillos terminan redondeados (antes una tapa plana marcaba un borde recto bajo la palma)
    { y: -palmLen * 1.07, rx: 0.0055 * s, rz: 0.027 * s, offsetX: side * 0.003 * s },
    { y: -palmLen * 1.03, rx: 0.0105 * s, rz: 0.036 * s, offsetX: side * 0.002 * s },
    { y: -palmLen * 0.92, rx: 0.0135 * s, rz: 0.041 * s, offsetX: side * 0.001 * s },
    { y: -palmLen * 0.6, rx: 0.0158 * s, rz: 0.04 * s },
    { y: -palmLen * 0.28, rx: 0.017 * s, rz: 0.035 * s },
    { y: 0.004 * s, rx: 0.0165 * s, rz: 0.028 * s },
  ];
}

export function buildArticulatedHumanHand(params: {
  side: -1 | 1;
  handScale: number;
  /** false: no construir la palma (la aporta la piel continua del brazo). Por defecto true. */
  palm?: boolean;
  skinMat: THREE.MeshStandardMaterial;
  castShadow: boolean;
  lod: HumanLodLevel;
}): ArticulatedHandRig {
  const { side, handScale, skinMat, castShadow, lod } = params;
  const s = handScale;
  const root = new THREE.Group();
  root.name = side > 0 ? 'Hand_L' : 'Hand_R';
  root.userData.humanRegion = 'hands';
  const radial = lod === 0 ? 12 : lod === 1 ? 9 : 6;
  const sub = lod === 0 ? 1 : 0;
  const chains = createHandChains(side, s);
  const palmLen = 0.094 * s;

  const addMesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material = skinMat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    m.userData.humanRegion = 'hands';
    parent.add(m);
    return m;
  };

  // Palma: muñeca → nudillos. Con `palm: false` la palma la pone la piel continua del brazo (humanLimbSkin): la
  // muñeca no tiene costura.
  if (params.palm !== false) addMesh(root, createLoftedMeshGeometry(handPalmRings(side, s), radial + 4, true, true, sub));
  // Eminencias tenar (base del pulgar) e hipotenar: volumen real de la palma (no «manopla» plana).
  // r6: unidas a la palma con una unión suave (humanSkinFillet): antes se veían como discos pegados.
  const palmSdf = loftRingsSdf(handPalmRings(side, s));
  const bulge = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => {
    const g = new THREE.SphereGeometry(1, lod === 0 ? 14 : 8, lod === 0 ? 10 : 6);
    g.scale(rx, ry, rz);
    g.translate(x, y, z);
    if (lod < 2) filletAgainst(g, palmSdf, { k: 0.009 * s });
    addMesh(root, g);
  };
  bulge(-side * 0.0085 * s, -0.036 * s, 0.021 * s, 0.0115 * s, 0.026 * s, 0.014 * s);
  bulge(-side * 0.0075 * s, -0.05 * s, -0.024 * s, 0.009 * s, 0.028 * s, 0.0105 * s);

  const graspAnchor = new THREE.Group();
  graspAnchor.name = side > 0 ? 'GraspAnchor_L' : 'GraspAnchor_R';
  graspAnchor.position.set(-side * 0.015 * s, -palmLen * 0.72, 0.024 * s);
  root.add(graspAnchor);

  const nailMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinMat.color).lerp(new THREE.Color('#f2c9c0'), 0.55),
    roughness: 0.32,
    metalness: 0,
  });
  const jointGeo = new THREE.SphereGeometry(1, lod === 0 ? 12 : 7, lod === 0 ? 8 : 5);

  const segmentRings = (len: number, r: number, distal: boolean): LoftRing[] =>
    distal
      ? [
          { y: -len - r * 0.3, rx: r * 0.1, rz: r * 0.12 },
          { y: -len, rx: r * 0.5, rz: r * 0.58 },
          { y: -len * 0.82, rx: r * 0.74, rz: r * 0.82 },
          { y: -len * 0.4, rx: r * 0.8, rz: r * 0.86 },
          { y: r * 0.2, rx: r * 0.84, rz: r * 0.9 },
        ]
      : [
          { y: -len, rx: r * 0.84, rz: r * 0.9 },
          { y: -len * 0.5, rx: r * 0.86, rz: r * 0.92 },
          { y: r * 0.2, rx: r * 0.9, rz: r * 0.98 },
        ];
  // Piel continua de cada dedo (humanLimbSkin): un solo tubo de la base a la punta deformado por sus tres
  // articulaciones; antes tres piezas con esferas en cada nudillo (líneas visibles entre falanges).
  const fingerSkins = new LimbSkinBinder();

  const buildFinger = (chain: FingerChain): ArticulatedFingerRig => {
    const [l1, l2, l3] = chain.lengths;
    const r = chain.radius;
    const basePivot = new THREE.Group();
    basePivot.name = `${chain.name}_Base`;
    basePivot.position.copy(chain.base);
    root.add(basePivot);
    const midPivot = new THREE.Group();
    midPivot.name = `${chain.name}_Mid`;
    midPivot.position.set(0, -l1, 0);
    basePivot.add(midPivot);
    const tipPivot = new THREE.Group();
    tipPivot.name = `${chain.name}_Tip`;
    tipPivot.position.set(0, -l2, 0);
    midPivot.add(tipPivot);
    const fingerChain: LimbSkinChain = {
      root: basePivot,
      joints: [
        { bone: midPivot, y: -l1, blend: r * 0.85 },
        { bone: tipPivot, y: -l1 - l2, blend: r * 0.75 },
      ],
    };
    // r6: el primer tramo del pulgar es el METACARPIANO, no una falange: ancho en la base (se funde con la palma y la
    // eminencia tenar) y afinado hacia la articulación MCP; antes era un tubo de dedo desde la muñeca (pulgar «larguísimo»).
    const first =
      chain.name === 'thumb'
        ? [
            { y: -l1, rx: r * 0.86, rz: r * 0.94 },
            { y: -l1 * 0.55, rx: r * 1.02, rz: r * 1.14 },
            { y: -l1 * 0.15, rx: r * 1.18, rz: r * 1.4 },
            { y: r * 0.2, rx: r * 1.2, rz: r * 1.45 },
          ]
        : segmentRings(l1, r, false);
    const rings = joinChainRings(
      joinChainRings(first, segmentRings(l2, r * 0.94, false), -l1, r * 0.3),
      segmentRings(l3, r * 0.9, true),
      -l1 - l2,
      r * 0.3
    );
    const loftGeo = createLoftedMeshGeometry(rings, radial, true, true, sub);
    if (chain.name === 'thumb' && lod < 2) {
      // r6: membrana tenar — la base del pulgar se funde con la palma (unión suave en la pose de reposo), en vez de
      // salir como un dedo suelto desde la muñeca.
      const rest = poseAnglesFor('thumb', HUMAN_HAND_POSES.find((q) => q.id === 'relajada')?.fingers.thumb ?? 0.22, 0, side);
      const q = chain.basis.clone().multiply(new THREE.Quaternion().setFromAxisAngle(AZ, rest.flex[0]));
      const v = new THREE.Vector3();
      filletAgainst(
        loftGeo,
        (x, y, z) => {
          v.set(x, y, z).applyQuaternion(q).add(chain.base);
          return palmSdf(v.x, v.y, v.z);
        },
        { k: 0.014 * s, mask: (_x, y) => 1 - THREE.MathUtils.smoothstep(-y, l1 * 0.6, l1 + l2 * 0.5) }
      );
    }
    const geo = skinLimbGeometry(loftGeo, fingerChain);
    const skin = fingerSkins.mesh(geo, skinMat, fingerChain);
    skin.castShadow = castShadow;
    skin.receiveShadow = true;
    skin.userData.humanRegion = 'hands';
    // Nudillo de la base (cabeza del metacarpiano): une el dedo a la palma al flexionar.
    const j = addMesh(basePivot, jointGeo);
    j.scale.set(r * 0.98 * 0.92, r * 0.98, r * 0.98);
    // Uña en el dorso de la falange distal (dorso = −X del marco de articulación).
    if (lod < 2) {
      const nail = addMesh(tipPivot, jointGeo, nailMat);
      nail.scale.set(r * 0.16, l3 * 0.36, r * 0.62);
      nail.position.set(-r * 0.74, -l3 * 0.6, 0);
    }
    return { basePivot, midPivot, tipPivot };
  };

  const rigs = {
    thumb: buildFinger(chains.thumb),
    index: buildFinger(chains.index),
    middle: buildFinger(chains.middle),
    ring: buildFinger(chains.ring),
    pinky: buildFinger(chains.pinky),
  };

  const setFingerAngles = (name: FingerName, a: FingerAngles) => {
    const chain = chains[name];
    const rig = rigs[name];
    rig.basePivot.quaternion
      .copy(chain.basis)
      .multiply(_qa.setFromAxisAngle(AX, chain.spreadRest + a.spread))
      .multiply(_qb.setFromAxisAngle(AZ, a.flex[0]));
    rig.midPivot.quaternion.setFromAxisAngle(AZ, a.flex[1]);
    rig.tipPivot.quaternion.setFromAxisAngle(AZ, a.flex[2]);
  };

  const resolvePose = (poseId: HumanHandPoseId, override?: Partial<HumanFingerPose>): HumanFingerPose => {
    const preset = HUMAN_HAND_POSES.find((p) => p.id === poseId) ?? HUMAN_HAND_POSES[0]!;
    return { ...preset.fingers, ...override };
  };

  const rig: ArticulatedHandRig = {
    root,
    side,
    ...rigs,
    graspAnchor,
    chains,
    lastGrasp: null,
    dispose: () => fingerSkins.dispose(),
    applyPose: (poseId, override) => {
      const f = resolvePose(poseId, override);
      for (const name of FINGER_NAMES) setFingerAngles(name, poseAnglesFor(name, f[name], f.spread, side));
      rig.lastGrasp = null;
    },
    applyGrasp: (shape, poseId = 'agarre_cilindrico', override, weight = 1) => {
      const f = resolvePose(poseId, override);
      const w = Math.max(0, Math.min(1, weight));
      const out = {} as Record<FingerName, FingerGraspResult>;
      for (const name of FINGER_NAMES) {
        const rest = poseAnglesFor(name, f[name], f.spread, side);
        const res = solveFingerGrasp(chains[name], shape, rest.spread, rest.flex);
        const mix: FingerAngles =
          w >= 1
            ? res.angles
            : {
                spread: rest.spread + (res.angles.spread - rest.spread) * w,
                flex: [0, 1, 2].map((k) => rest.flex[k]! + (res.angles.flex[k]! - rest.flex[k]!) * w) as [number, number, number],
              };
        setFingerAngles(name, mix);
        out[name] = res;
      }
      rig.lastGrasp = out;
      return out;
    },
  };
  // Enlace de la piel de los dedos en la pose de construcción (dedos rectos), antes de la pose de reposo.
  root.updateMatrixWorld(true);
  fingerSkins.bindAll();
  rig.applyPose('relajada');
  return rig;
}
