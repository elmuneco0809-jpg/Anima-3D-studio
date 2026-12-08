import { faceAgeLayout } from './humanFaceAge';
import * as THREE from 'three';
import { buildBareToesGeometry } from './humanFootAnatomy';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  HumanFaceSculptConfig,
  HumanLodLevel,
  HumanSkinConfig,
} from './humanTypes';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  offsetZ?: number;
  offsetX?: number;
  frontScale?: number;
  backScale?: number;
  /** Superellipse exponent shaping (1 = ellipse, 0.78 = crisp anatomical low-poly planar boxiness) */
  planarity?: number;
  /** Subtle sternum / pectoral split & back spine groove depth for anatomical torsos */
  torsoContour?: number;
  /**
   * 0..1: cuánto PUENTEA la tela los valles del contorno (surco del esternón y de la columna). Los volúmenes (planos
   * pectorales) se conservan: una prenda se tensa sobre ellos, nunca se hunde bajo la piel.
   */
  contourBridge?: number;
}

/**
 * Generates a closed, cleanly-wound anatomical BufferGeometry lofted across sculpted
 * cross-section rings along Y. Supports superellipse planar facets and torso anatomical
 * grooves (sternum/pectorals & dorsal spine) for realistic low-poly craft.
 */
/**
 * HP2.2: subdivide anillos con interpolación cúbica (Catmull-Rom) acotada entre vecinos (sin sobreoscilación en
 * puños/dobladillos) → siluetas curvas en vez de poligonales. y se interpola lineal (monótona).
 */
export function subdivideLoftRings(rings: readonly LoftRing[], subdivisions: number): LoftRing[] {
  const n = rings.length;
  if (subdivisions <= 0 || n < 2) return rings.slice();
  const keys = ['rx', 'rz', 'offsetX', 'offsetZ', 'frontScale', 'backScale', 'planarity', 'torsoContour', 'contourBridge'] as const;
  const defaults: Record<(typeof keys)[number], number> = {
    rx: 0,
    rz: 0,
    offsetX: 0,
    offsetZ: 0,
    frontScale: 1,
    backScale: 1,
    planarity: 0.94,
    torsoContour: 0,
    contourBridge: 0,
  };
  const val = (i: number, k: (typeof keys)[number]) => {
    const r = rings[Math.max(0, Math.min(n - 1, i))]!;
    return (r[k] as number | undefined) ?? defaults[k];
  };
  const out: LoftRing[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = rings[i]!;
    const b = rings[i + 1]!;
    out.push(a);
    for (let k = 1; k <= subdivisions; k++) {
      const t = k / (subdivisions + 1);
      const ring: LoftRing = { y: a.y + (b.y - a.y) * t, rx: 0, rz: 0 };
      for (const key of keys) {
        const p0 = val(i - 1, key);
        const p1 = val(i, key);
        const p2 = val(i + 1, key);
        const p3 = val(i + 2, key);
        const t2 = t * t;
        const t3 = t2 * t;
        let v = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
        v = Math.max(Math.min(p1, p2), Math.min(Math.max(p1, p2), v));
        (ring as unknown as Record<string, number>)[key] = v;
      }
      out.push(ring);
    }
  }
  out.push(rings[n - 1]!);
  return out;
}

/**
 * HP2.3: cinta plana (sección rectangular ancho × grosor) a lo largo de una polilínea suave: tirantes, cintas,
 * cinturones finos. `side` es la dirección del ancho (p. ej. eje X para un tirante que cruza el hombro).
 */
export function createRibbonGeometry(
  points: readonly THREE.Vector3[],
  width: number,
  thickness: number,
  side: THREE.Vector3 = new THREE.Vector3(1, 0, 0),
  samples = 32
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => p.clone()));
  const pos: number[] = [];
  const idx: number[] = [];
  const W = side.clone().normalize();
  const n = Math.max(2, samples);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = curve.getPointAt(t);
    const T = curve.getTangentAt(t);
    const N = new THREE.Vector3().crossVectors(T, W).normalize();
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      pos.push(p.x + W.x * a * width * 0.5 + N.x * b * thickness * 0.5, p.y + W.y * a * width * 0.5 + N.y * b * thickness * 0.5, p.z + W.z * a * width * 0.5 + N.z * b * thickness * 0.5);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) {
      const a = i * 4 + k;
      const b = i * 4 + ((k + 1) % 4);
      const c = a + 4;
      const d = b + 4;
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function createLoftedMeshGeometry(
  inputRings: readonly LoftRing[],
  radialSegments = 14,
  capBottom = true,
  capTop = true,
  subdivisions = 0
): THREE.BufferGeometry {
  const rings = subdivisions > 0 ? subdivideLoftRings(inputRings, subdivisions) : inputRings;
  const segs = Math.max(6, radialSegments);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringCount = rings.length;

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r]!;
    const v = ringCount > 1 ? r / (ringCount - 1) : 0;
    const ox = ring.offsetX ?? 0;
    const oz = ring.offsetZ ?? 0;
    const fScale = ring.frontScale ?? 1;
    const bScale = ring.backScale ?? 1;
    const pExp = ring.planarity ?? 0.94;
    const contour = ring.torsoContour ?? 0;
    const valleyK = 1 - (ring.contourBridge ?? 0);

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const sx = Math.sign(sinT) * Math.pow(Math.abs(sinT), pExp);
      const cz = Math.sign(cosT) * Math.pow(Math.abs(cosT), pExp);
      const zScale = cosT >= 0 ? fScale : bScale;

      let x = ox + sx * ring.rx;
      let z = oz + cz * ring.rz * zScale;

      if (contour > 0) {
        // Front sternum valley + subtle pectoral/bust twin planes
        if (cosT > 0.25) {
          const absSin = Math.abs(sinT);
          const sternumDip = Math.max(0, 1 - absSin * 3.4) * contour * ring.rz * 0.085 * valleyK;
          const pecLift = Math.exp(-Math.pow((absSin - 0.44) / 0.24, 2)) * contour * ring.rz * 0.085;
          z += pecLift - sternumDip;
        }
        // Subtle dorsal spine groove along the back for athletic realistic silhouette
        if (cosT < -0.45) {
          const spineDip = Math.max(0, 1 - Math.abs(sinT) * 4.0) * contour * ring.rz * 0.08 * valleyK;
          z += spineDip; // moves inward toward 0 from negative Z
        }
      }

      positions.push(x, ring.y, z);
      uvs.push(u, v);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // HP2.2: las tapas usan vértices PROPIOS (antes compartían el anillo y doblaban sus normales → borde oscuro).
  const sideVertexCount = positions.length / 3;
  const addCap = (ringIdx: number, bottom: boolean) => {
    const ring = rings[ringIdx]!;
    const start = positions.length / 3;
    for (let s = 0; s <= segs; s++) {
      const src = (ringIdx * stride + s) * 3;
      positions.push(positions[src]!, positions[src + 1]!, positions[src + 2]!);
      uvs.push(uvs[(ringIdx * stride + s) * 2]!, bottom ? 0 : 1);
    }
    const centerIdx = positions.length / 3;
    positions.push(ring.offsetX ?? 0, ring.y, ring.offsetZ ?? 0);
    uvs.push(0.5, bottom ? 0 : 1);
    for (let s = 0; s < segs; s++) {
      if (bottom) indices.push(centerIdx, start + s + 1, start + s);
      else indices.push(centerIdx, start + s, start + s + 1);
    }
  };
  if (capBottom && ringCount > 0) addCap(0, true);
  if (capTop && ringCount > 0) addCap(ringCount - 1, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // HP2.2: costura continua (s = 0 y s = segs son el mismo punto con UV distinta): se promedian sus normales.
  const nAttr = geo.attributes.normal as THREE.BufferAttribute;
  for (let r = 0; r < ringCount; r++) {
    const a = r * stride;
    const b = a + segs;
    if (b >= sideVertexCount) break;
    const nx = nAttr.getX(a) + nAttr.getX(b);
    const ny = nAttr.getY(a) + nAttr.getY(b);
    const nz = nAttr.getZ(a) + nAttr.getZ(b);
    const l = Math.hypot(nx, ny, nz) || 1;
    nAttr.setXYZ(a, nx / l, ny / l, nz / l);
    nAttr.setXYZ(b, nx / l, ny / l, nz / l);
  }
  return geo;
}

/**
 * Generates a true open-front tailored garment shell (button-up open shirt, jacket, coat, vest)
 * wrapping cleanly around the back and sides while leaving a crisp front opening for an inner tee.
 * Includes front placket thickness/edges so it never bulges or Z-fights with the inner layer.
 */
export function createOpenJacketLoftGeometry(
  rings: readonly LoftRing[],
  openHalfAngleRad = 0.56,
  radialSegments = 16,
  wallThickness = 0.011
): THREE.BufferGeometry {
  const segs = Math.max(8, radialSegments);
  const ringCount = rings.length;
  const startAngle = openHalfAngleRad;
  const endAngle = Math.PI * 2 - openHalfAngleRad;
  const span = Math.max(0.5, endAngle - startAngle);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = segs + 1;

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r]!;
    const v = ringCount > 1 ? r / (ringCount - 1) : 0;
    const ox = ring.offsetX ?? 0;
    const oz = ring.offsetZ ?? 0;
    const fScale = ring.frontScale ?? 1;
    const bScale = ring.backScale ?? 1;
    const pExp = ring.planarity ?? 0.92;

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const theta = startAngle + u * span;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const sx = Math.sign(sinT) * Math.pow(Math.abs(sinT), pExp);
      const cz = Math.sign(cosT) * Math.pow(Math.abs(cosT), pExp);
      const zScale = cosT >= 0 ? fScale : bScale;
      positions.push(ox + sx * ring.rx, ring.y, oz + cz * ring.rz * zScale);
      uvs.push(u, v);
    }
  }

  const innerOffset = ringCount * stride;
  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r]!;
    const v = ringCount > 1 ? r / (ringCount - 1) : 0;
    const ox = ring.offsetX ?? 0;
    const oz = ring.offsetZ ?? 0;
    const fScale = ring.frontScale ?? 1;
    const bScale = ring.backScale ?? 1;
    const pExp = ring.planarity ?? 0.92;
    const irx = Math.max(0.01, ring.rx - wallThickness);
    const irz = Math.max(0.01, ring.rz - wallThickness);

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const theta = startAngle + u * span;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const sx = Math.sign(sinT) * Math.pow(Math.abs(sinT), pExp);
      const cz = Math.sign(cosT) * Math.pow(Math.abs(cosT), pExp);
      const zScale = cosT >= 0 ? fScale : bScale;
      positions.push(ox + sx * irx, ring.y, oz + cz * irz * zScale);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = innerOffset + r * stride + s;
      const b = a + 1;
      const c = innerOffset + (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    const o0 = r * stride;
    const o1 = (r + 1) * stride;
    const i0 = innerOffset + o0;
    const i1 = innerOffset + o1;
    indices.push(i0, o0, i1, o0, o1, i1);

    const ro0 = r * stride + segs;
    const ro1 = (r + 1) * stride + segs;
    const ri0 = innerOffset + ro0;
    const ri1 = innerOffset + ro1;
    indices.push(ro0, ri0, ro1, ri0, ri1, ro1);
  }

  for (let s = 0; s < segs; s++) {
    const bo0 = s;
    const bo1 = s + 1;
    const bi0 = innerOffset + s;
    const bi1 = innerOffset + s + 1;
    indices.push(bo0, bi0, bo1, bi0, bi1, bo1);

    const topR = (ringCount - 1) * stride;
    const to0 = topR + s;
    const to1 = topR + s + 1;
    const ti0 = innerOffset + topR + s;
    const ti1 = innerOffset + topR + s + 1;
    indices.push(to0, to1, ti0, to1, ti1, ti0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * APPEALING STYLIZED LOW-POLY HEAD (Pixar / Disney-inspired proportions):
 * Smooth generous cranial vault, warm soft apple cheeks, gentle orbital framing
 * for big expressive eyes, cute tapered heart/oval chin (feminine) or clean friendly
 * soft-square jaw (masculine), and clean submental neck transition. Zero gaunt hollows!
 */
export type HeadSculptFn = (ux: number, uy: number, uz: number) => [number, number, number];

/**
 * Escultura analítica de la cabeza estilizada (compartida por la esfera clásica y la malla facial integrada
 * de Human Presence 2.1). Recibe una dirección de la esfera unitaria (ux, uy, uz ∈ -1..1) y devuelve la posición
 * esculpida en metros (espacio local de la cabeza).
 */
/**
 * HP2.1 — Muestreador de la piel frontal: devuelve la z de la superficie esculpida de la cabeza en (x, y)
 * invirtiendo el escultor con unas iteraciones de punto fijo (preciso en todo el hemisferio frontal).
 * Fuera de la silueta frontal devuelve -Infinity. Lo usan el cabello (línea de nacimiento) y los accesorios.
 */
export function createFrontSurfaceSampler(
  sculpt: HeadSculptFn,
  halfW: number,
  halfH: number
): (x: number, y: number) => number {
  return (x: number, y: number): number => {
    let s = x / halfW;
    let t = y / halfH;
    let z = -Infinity;
    for (let it = 0; it < 7; it++) {
      const r2 = s * s + t * t;
      if (r2 >= 0.995) return -Infinity;
      const p = sculpt(s, t, Math.sqrt(1 - r2));
      z = p[2];
      const ex = x - p[0];
      const ey = y - p[1];
      if (Math.abs(ex) < 1e-5 && Math.abs(ey) < 1e-5) break;
      s += ex / halfW;
      t += ey / halfH;
    }
    return z;
  };
}

const smoothstepGeo = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export interface HeadSculptOptions {
  /** HP2.2: nariz esculpida en la propia piel (puente, dorso, punta y alas). Por defecto true. */
  sculptNose?: boolean;
  /**
   * HP2.2: centro de la cuenca ocular (coordenadas unitarias |ux|, uy). Debe ser el MISMO que usa el constructor para
   * colocar los ojos (`eyeSocketUnitFor`): si el editor separa o sube los ojos, la cuenca los acompaña.
   */
  eyeSocket?: { x: number; y: number };
  /**
   * HP2.2 r2: columna del cuello en coordenadas de la cabeza (semiejes y centro z, metros). La base del cráneo y la
   * zona bajo la mandíbula se ajustan a ella (nuca, garganta) en vez de colgar como medio elipsoide («papada»).
   * Usar `headNeckColumn` para que coincida con el cuello real del constructor.
   */
  neck?: { rx: number; rz: number; z: number };
}

/**
 * HP2.2 r2 — Proporciones craneofaciales (canon de Loomis, cabeza = vértice → mentón = uy 1 → −1):
 * ojos a media altura, base de la nariz a ~1/3 del rostro bajo la ceja, boca a 1/3 entre nariz y mentón.
 * Antes los rasgos estaban altos (ojos 0.085, nariz −0.205, boca −0.45) y el tercio inferior medía casi el doble del
 * medio: mandíbula enorme y «papada». Fuente única para escultor, malla bucal y constructor.
 */
export const HEAD_FACE_LAYOUT = {
  /** Base de la nariz (subnasal) relativa a la cuenca ocular (uy). */
  subnasalFromEye: -0.42,
  /** Boca (m) = −headH · mouthDrop. */
  mouthDrop: 0.305,
  /** La cabeza va adelantada respecto al cuello (fracción de headD): el cuello sale de la base del cráneo, detrás. */
  forwardOfNeck: 0.07,
  /** Oreja: centro (fracción de headH / headD). Borde superior ≈ ceja, inferior ≈ base de la nariz. */
  earY: -0.06,
  earZ: -0.075,
} as const;

/** HP2.2 r2: altura de la boca (m, relativa al centro de la cabeza). */
export function headMouthY(face: { mouthHeight: number; childness?: number; seniority?: number }, headH: number): number {
  // HP2.3: la edad facial baja/sube la boca junto con el resto del tercio inferior.
  return -headH * faceAgeLayout(face).mouthDrop + (face.mouthHeight - 1) * 0.02;
}

/** HP2.2 r2: columna del cuello vista desde la cabeza (para `HeadSculptOptions.neck`). */
export function headNeckColumn(neckR: number, headD: number): { rx: number; rz: number; z: number } {
  return { rx: neckR * 1.0, rz: neckR * 0.96, z: -headD * HEAD_FACE_LAYOUT.forwardOfNeck };
}

/** HP2.2: centro de la cuenca ocular en coordenadas unitarias de la cabeza (|ux|, uy) con ojos por defecto. */
export const HEAD_EYE_SOCKET_U = { x: 0.43, y: 0.0 } as const;

/** Cuenca ocular para una separación/altura de ojos dadas (altura: ±2 cm por unidad, como antes en el constructor). */
export function eyeSocketUnitFor(
  eyes: { eyeSpacing: number; eyeHeight: number },
  headH: number,
  face?: { childness?: number; seniority?: number }
): { x: number; y: number } {
  // HP2.3: en un niño el cráneo domina y los ojos quedan por debajo de la mitad de la cabeza (eyeLineU < 0).
  const lineU = face ? faceAgeLayout(face).eyeLineU : 0;
  return {
    x: HEAD_EYE_SOCKET_U.x * eyes.eyeSpacing * (1 + 0.04 * (face?.childness ?? 0)),
    y: HEAD_EYE_SOCKET_U.y + lineU + ((eyes.eyeHeight - 1) * 0.02) / (headH * 0.5),
  };
}

/**
 * Escultor craneofacial semirrealista (HP2.2). Trabaja sobre direcciones de la esfera unidad (ux, uy, uz) y
 * devuelve la posición en metros. Estructura ósea: bóveda craneal, arco superciliar, cuencas oculares, pómulos,
 * plano facial (la cara es más plana que un elipsoide), nariz esculpida (nasion → dorso → punta → alas →
 * subnasal, que termina justo encima del parche bucal), mandíbula con ángulo y mentón.
 */
export function makeHeadSculptor(
  headW: number,
  headH: number,
  headD: number,
  face: HumanFaceSculptConfig,
  isFeminine: boolean,
  options: HeadSculptOptions = {}
): HeadSculptFn {
  const sculptNose = options.sculptNose ?? true;
  const age = faceAgeLayout(face);
  const sock = options.eyeSocket ?? { x: HEAD_EYE_SOCKET_U.x, y: HEAD_EYE_SOCKET_U.y + age.eyeLineU };
  const neck = options.neck;
  const shapeJawMul =
    face.faceShape === 'cuadrado'
      ? 1.07
      : face.faceShape === 'redondo'
        ? 1.06
        : face.faceShape === 'alargado'
          ? 0.93
          : 1.0;
  const shapeHeightMul =
    face.faceShape === 'alargado'
      ? 1.04
      : face.faceShape === 'redondo'
        ? 0.96
        : 1.0;

  const skullL = face.skullLength ?? 1;
  const occP = face.occiput ?? 1;
  const vaultH = face.vaultHeight ?? 1;
  const fSlope = face.foreheadSlope ?? 0;
  const smoothstep01 = (e0: number, e1: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const rx = headW * 0.5;
  const ry = headH * 0.5 * shapeHeightMul;
  const rz = headD * 0.5;

  // ── Nariz (unidades de la esfera unidad; protrusión en metros) ──
  const nL = face.noseLength ?? 1;
  const nW = face.noseWidth ?? 1;
  const nB = face.noseBridge ?? 1;
  const nT = face.noseTip ?? 1;
  const nYS = ((face.noseHeight ?? 1) - 1) * 0.1;
  const tilt = face.noseTilt ?? 0.08;
  // HP2.2 r2: subnasal a 1/3 del rostro bajo la ceja (antes −0.205: nariz corta y alta); nasion a la altura de los ojos.
  // Proyección de la punta moderada (antes 0.29–0.32·rz: perfil «Pinocho»).
  const tS = sock.y + age.subnasalFromEye + Math.max(0, nYS);
  const tN = tS + 0.4 * nL;
  const tT = tS + 0.075 + tilt * 0.06;
  const hTip = rz * (isFeminine ? 0.25 : 0.27) * nT;
  const hNasion = rz * (isFeminine ? 0.05 : 0.065);
  // Boca (misma que la malla bucal) y líneas de la mandíbula
  const tc = headMouthY(face, headH) / ry;
  const noseAt = (ax: number, uy: number): number => {
    let h = 0;
    let w = 0.07 * nW;
    if (uy >= tN) {
      const k = Math.max(0, 1 - (uy - tN) / 0.07);
      h = hNasion * k * k;
      w = 0.075 * nW;
    } else if (uy >= tT) {
      const u = (tN - uy) / (tN - tT); // 0 en nasion → 1 en la punta
      h = hNasion + (hTip - hNasion) * Math.pow(u, 1.12) + rz * 0.022 * (nB - 1) * Math.sin(Math.PI * u);
      w = (0.05 + 0.045 * u * u) * nW;
    } else if (uy >= tS - 0.015) {
      const v = Math.min(1, (tT - uy) / (tT - tS)); // 0 punta → 1 subnasal
      h = hTip * Math.pow(Math.cos(v * Math.PI * 0.5), 0.75);
      w = (0.102 - 0.02 * v) * nW;
    }
    let dorsum = h * Math.exp(-((ax / (w * 0.95)) ** 2));
    // Alas nasales: dos volúmenes a los lados de la punta, sobre el subnasal.
    const da = Math.hypot((ax - 0.112 * nW) / (0.078 * nW), (uy - (tS + 0.04)) / 0.052);
    const ala = Math.max(0, 1 - da * da);
    dorsum = Math.max(dorsum, ala * ala * rz * 0.1 * nT);
    // Surco de las fosas: pequeño hundimiento bajo cada ala (lee como orificio en sombra).
    const dn = Math.hypot((ax - 0.07 * nW) / (0.04 * nW), (uy - (tS + 0.008)) / 0.022);
    if (dn < 1) dorsum -= (1 - dn * dn) * rz * 0.03;
    return dorsum;
  };

  return (ux: number, uy: number, uz: number): [number, number, number] => {
    const absX = Math.abs(ux);
    const sx = ux < 0 ? -1 : 1;

    let x = ux * rx;
    let y = uy * ry;
    let z = uz * rz;

    // 1. Bóveda craneal (frente alta según perfil) y occipucio con volumen.
    //    dic-08: tipos de cráneo — altura de la bóveda (coronilla) y occipucio plano ↔ prominente.
    if (uy > 0.14) {
      const topT = (uy - 0.14) / 0.86;
      y *= 1 + (face.foreheadHeight - 1) * 0.18 * topT + (vaultH - 1) * 0.22 * topT * topT;
      if (uz < -0.05) {
        const occ = Math.sin(topT * Math.PI) * Math.min(1, (-uz - 0.05) / 0.82);
        z -= occ * rz * 0.03;
      }
    }
    // 1a. dic-08 (medido): occipucio prominente ↔ nuca plana en el polo posterior (opistocráneo, algo por encima de la
    //     línea de los ojos), no en la coronilla: antes el largo máximo apenas cambiaba (22.9 → 22.8 cm).
    if (occP !== 1 && uz < -0.4) {
      const wb = smoothstep01(0.4, 0.92, -uz);
      const wv = Math.exp(-(((uy - 0.12) / 0.42) ** 2));
      z -= rz * 0.075 * (occP - 1) * wb * wv;
    }
    // 1b. dic-08: índice cefálico — bóveda larga y estrecha (dolicocéfalo) o corta y ancha (braquicéfalo). Solo la
    //     caja craneal por detrás de la cara y por encima de la nuca; la cara queda igual.
    if (skullL !== 1) {
      const back = 1 - smoothstep01(-0.35, 0.3, uz);
      const vault = smoothstep01(-0.55, -0.1, uy);
      const w = back * vault;
      z *= 1 + (skullL - 1) * w;
      const side = vault * (1 - smoothstep01(0.3, 0.75, uz));
      x *= 1 - (skullL - 1) * 0.45 * side;
    }

    // 2. Plano facial: la cara real es más plana que un elipsoide; los laterales avanzan (no «globo»).
    if (uz > 0 && uy > -0.8 && uy < 0.5) {
      const fy = Math.max(0, 1 - ((uy + 0.15) / 0.65) ** 2);
      z *= 1 + 0.14 * absX * absX * fy;
    }

    // 2b. Frente más vertical (hueso frontal): de perfil la frente no huye hacia atrás como un elipsoide.
    if (uz > 0.2 && uy > 0.2 && uy < 0.85) {
      const fy = Math.sin(Math.PI * Math.min(1, (uy - 0.2) / 0.65));
      // dic-08: frente abombada (−1) ↔ inclinada hacia atrás (+1)
      const slopeBack = fSlope * 0.05 * Math.min(1, (uy - 0.2) / 0.65);
      z += fy * Math.max(0, 1 - (absX / 0.75) ** 2) * rz * (0.06 * (1 - 0.6 * fSlope) - slopeBack);
    }

    // 3. Sienes ligeramente hundidas.
    {
      const dt = Math.hypot((absX - 0.86) / 0.2, (uy - 0.28) / 0.22);
      if (dt < 1 && uz > -0.2) x -= sx * (1 - dt * dt) ** 2 * rx * 0.03;
    }

    // 4. Arco superciliar: la frente sobresale por encima de los ojos (más marcado en hombres).
    if (uz > 0.45 && uy > sock.y + 0.015 && uy < sock.y + 0.375) {
      const by = Math.exp(-(((uy - (sock.y + 0.18)) / 0.075) ** 2));
      const bx = Math.max(0, 1 - (absX / 0.68) ** 2);
      z += by * bx * rz * (isFeminine ? 0.03 : 0.045) * age.browRidge * (face.browRidge ?? 1);
    }

    // 5. Cuencas oculares reales: el globo queda dentro de la cara, bajo el arco (no pegado encima).
    if (uz > 0.35 && uy > sock.y - 0.225 && uy < sock.y + 0.215) {
      const d = Math.hypot((absX - sock.x) / 0.29, (uy - sock.y) / 0.19);
      const sk = Math.max(0, 1 - d * d);
      z -= Math.pow(sk, 1.3) * rz * 0.08;
    }

    // 6. Pómulos (estructura cigomática; antes «mejillas de manzana» infladas).
    const cheekY = sock.y - 0.17 + (face.cheekboneHeight - 1) * 0.12;
    if (uz > 0.1 && uy > cheekY - 0.4 && uy < cheekY + 0.22) {
      const cd = Math.hypot((absX - 0.6) / 0.3, (uy - cheekY) / 0.17);
      const ci = Math.max(0, 1 - cd * cd);
      const amt = (isFeminine ? 0.05 : 0.04) * face.cheekVolume;
      x += sx * ci * ci * rx * amt * 0.7;
      z += ci * ci * rz * amt;
    }

    // 6b. HP2.3 — Grasa infantil de las mejillas (bolsa de Bichat): volumen redondo bajo el pómulo, a la altura de la
    // nariz-boca. Es lo que hace que una cara se lea como de niño (junto con los ojos bajos y la nariz pequeña).
    // r6: la grasa corporal también llena esta bolsa (cara redonda con sobrepeso).
    const bodyFatF = Math.max(-0.3, Math.min(1.2, face.bodyFat ?? 0));
    const cheekFatAll = age.cheekFat + 0.75 * Math.max(0, bodyFatF);
    if (cheekFatAll > 0 && uz > 0.05) {
      const fd = Math.hypot((absX - 0.58) / 0.36, (uy - (tc + 0.2)) / 0.3);
      const fi = Math.max(0, 1 - fd * fd);
      x += sx * fi * fi * rx * 0.06 * cheekFatAll;
      z += fi * fi * rz * 0.05 * cheekFatAll;
    }
    // 6d. r6 — composición corporal: carrillos (grasa sobre la mandíbula, la cara se ensancha abajo) con sobrepeso;
    // muy magro, mejilla hundida bajo el pómulo (el pómulo y la mandíbula se marcan).
    if (bodyFatF > 0 && uz > -0.1 && uy < tc + 0.05 && uy > tc - 0.55) {
      const jd = Math.hypot((absX - 0.66) / 0.3, (uy - (tc - 0.24)) / 0.26);
      const ji = Math.max(0, 1 - jd * jd);
      x += sx * ji * ji * rx * 0.07 * bodyFatF;
      z += ji * ji * rz * 0.02 * bodyFatF;
    } else if (bodyFatF < 0 && uz > 0.15) {
      const hd = Math.hypot((absX - 0.56) / 0.2, (uy - (tc + 0.06)) / 0.2);
      if (hd < 1) {
        const hi = 1 - hd * hd;
        z -= hi * hi * rz * 0.035 * Math.min(1, -bodyFatF / 0.3);
        x -= sx * hi * hi * rx * 0.012 * Math.min(1, -bodyFatF / 0.3);
      }
    }
    // 6c. HP2.3 — Vejez: la mejilla baja hacia la línea mandibular (pliegue nasolabial suave + «jowls» laterales).
    if (age.sag > 0 && uz > 0.0 && uy < tc + 0.1 && uy > tc - 0.45) {
      const jd = Math.hypot((absX - 0.62) / 0.28, (uy - (tc - 0.2)) / 0.22);
      const ji = Math.max(0, 1 - jd * jd);
      y -= ji * ji * ry * 0.03 * age.sag;
      x += sx * ji * ji * rx * 0.025 * age.sag;
      const nd = Math.hypot((absX - 0.36) / 0.08, (uy - (tc + 0.12)) / 0.2);
      if (nd < 1) z -= (1 - nd * nd) * rz * 0.018 * age.sag;
    }

    // 7. Soporte del hocico para los labios.
    if (uz > 0.46 && uy > tc - 0.19 && uy < tc + 0.27 && absX < 0.48) {
      const mX = Math.max(0, 1 - absX / 0.48);
      const mY = Math.sin(Math.max(0, Math.min(1, (uy - (tc - 0.19)) / 0.46)) * Math.PI);
      z += mX * mY * rz * 0.06;
    }

    // 8. Nariz esculpida en la piel.
    if (sculptNose && uz > 0.5 && absX < 0.32 && uy > tS - 0.05 && uy < tN + 0.1) {
      z += noseAt(absX, uy);
    }

    // 9. Mandíbula, mentón y suelo submandibular (HP2.2 r2).
    if (uy < 0.04) {
      const lowT = Math.min(1, (0.04 - uy) / 1.04);
      const baseTaper = isFeminine ? 0.88 : 0.94;
      const jawFactor =
        (1 - lowT * (1 - baseTaper * Math.min(1.1, 0.35 + face.jawWidth * 0.65) * shapeJawMul)) *
        (1 - lowT * lowT * (0.16 - face.jawRoundness * 0.05));
      x *= Math.max(0.58, jawFactor);

      // 9a. Mentón: en una cabeza real lo más bajo es el mentón, DELANTE (no el centro de un elipsoide). El tercio
      // inferior baja hasta él; la proyección se suma en la línea media.
      const chinZone = smoothstepGeo(tc - 0.06, -0.98, uy) * smoothstepGeo(0.15, 0.6, uz);
      y -= chinZone * ry * 0.2 * face.chinLength;
      // El frente de la mandíbula baja casi vertical bajo el labio inferior (el elipsoide huía hacia atrás: mentón
      // hundido). Cizalla hacia delante del tercio inferior frontal.
      z += smoothstepGeo(tc + 0.04, -0.95, uy) * smoothstepGeo(0.08, 0.5, uz) * rz * 0.24;
      if (uz > 0.16 && uy < tc - 0.08) {
        const chinU = smoothstepGeo(tc - 0.08, -0.95, uy);
        const chinCenter = Math.max(0, 1 - absX * 1.45) * chinU;
        z += chinCenter * rz * (isFeminine ? 0.06 : 0.075) * face.chinProjection;
        x *= 1 - chinCenter * (1 - face.chinWidth * (isFeminine ? 0.84 : 0.94)) * 0.16;
      }

      // 9b. Línea mandibular: del mentón (abajo, delante) SUBE hasta el ángulo (gonion, bajo la oreja). Todo lo que
      // quede por debajo se recoge en el suelo submandibular: en la línea media baja levemente hacia la garganta; a los
      // lados sube con la mandíbula. Antes: piso plano del mentón al occipucio = repisa que se leía como papada.
      const zChin = rz * 0.74;
      const zGon = -rz * 0.02;
      const yChin = -ry * (1 + 0.03 * (face.chinLength - 1));
      const yGon = -ry * (isFeminine ? 0.6 : 0.63);
      const sJ = Math.max(0, Math.min(1, (zChin - z) / (zChin - zGon)));
      const yBorder = yChin + (yGon - yChin) * Math.pow(sJ, 1.15);
      const xChin = rx * (isFeminine ? 0.3 : 0.4) * face.chinWidth;
      const xBorder = xChin + (rx * (isFeminine ? 0.74 : 0.85) * Math.min(1.1, 0.35 + face.jawWidth * 0.65) - xChin) * sJ;
      const zThroat = neck ? neck.z + neck.rz : rz * 0.35;
      const yMid = yChin - ry * 0.03 * smoothstepGeo(zChin, zThroat, z);
      const side = smoothstepGeo(0.25, 0.9, Math.abs(x) / Math.max(1e-4, xBorder));
      const yFloor = yMid + (yBorder - yMid) * side;
      const wPlane = smoothstepGeo(zGon - rz * 0.22, zGon, z);
      // Recogida suave (máximo suavizado, ancho kF): sin arista escalonada en la línea mandibular.
      {
        const d = y - yFloor;
        const b = d * (1 - 0.93 * wPlane);
        const kF = ry * 0.05;
        y = yFloor + (d + b + Math.sqrt((d - b) * (d - b) + kF * kF) - kF) * 0.5;
      }
      // 9c. r6 — papada (grasa submentoniana): con sobrepeso el suelo entre el mentón y la garganta baja y se redondea
      // hacia delante (la línea mandibular se borra por delante; detrás sigue uniéndose al cuello).
      if (bodyFatF > 0.05) {
        const midZ = smoothstepGeo(zThroat - rz * 0.05, zThroat + (zChin - zThroat) * 0.55, z) * (1 - 0.7 * smoothstepGeo(zChin * 0.8, zChin * 1.02, z));
        const latW = Math.max(0, 1 - (Math.abs(x) / Math.max(1e-4, xBorder * 1.05)) ** 2);
        const nearFloor = 1 - smoothstepGeo(0, ry * 0.16, y - yFloor);
        const wDc = midZ * latW * nearFloor * Math.min(1, bodyFatF);
        y -= wDc * ry * 0.075;
        z += wDc * rz * 0.05;
      }
    }

    // 10. Nuca y base del cráneo (HP2.2 r2): por debajo de la oreja y detrás de la mandíbula la cabeza termina en el
    // cuello. El occipucio se curva hacia la columna del cuello en vez de colgar detrás de ella.
    if (neck && uy < -0.26) {
      const zGonN = -rz * 0.02;
      const wN = smoothstepGeo(-0.26, -0.8, uy) * smoothstepGeo(zGonN + rz * 0.12, zGonN - rz * 0.12, z);
      if (wN > 0) {
        const er = Math.hypot(x / neck.rx, (z - neck.z) / neck.rz);
        if (er > 0.97) {
          const k = 1 + (0.97 / er - 1) * wN;
          x *= k;
          z = neck.z + (z - neck.z) * k;
        }
      }
    }

    return [x, y, z];
  };
}

export function createStylizedHeadGeometry(
  headW: number,
  headH: number,
  headD: number,
  face: HumanFaceSculptConfig,
  isFeminine: boolean,
  lod: HumanLodLevel = 0,
  sculptOptions: HeadSculptOptions = {}
): THREE.BufferGeometry {
  const widthSegs = lod === 0 ? 28 : lod === 1 ? 18 : 12;
  const heightSegs = lod === 0 ? 22 : lod === 1 ? 14 : 10;
  const geo = new THREE.SphereGeometry(0.5, widthSegs, heightSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const sculpt = makeHeadSculptor(headW, headH, headD, face, isFeminine, sculptOptions);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = sculpt(pos.getX(i) * 2, pos.getY(i) * 2, pos.getZ(i) * 2);
    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Cute, appealing stylized low-poly nose: soft bridge, gently upturned rounded tip,
 * subtle nostril softness — matching both Elena's & Daniel's reference closeups!
 */
export function createStylizedNoseGeometry(
  width: number,
  length: number,
  depth: number,
  tilt = 0.08,
  radialSegments = 10
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -length * 0.48, rx: width * 0.46, rz: depth * 0.28, offsetZ: depth * 0.08, planarity: 0.94 },
    { y: -length * 0.22, rx: width * 0.62, rz: depth * 0.54, offsetZ: depth * 0.42, planarity: 0.94 },
    { y: -length * 0.04 + tilt * length * 0.22, rx: width * 0.48, rz: depth * 0.60, offsetZ: depth * 0.58, planarity: 0.95 },
    { y: length * 0.22, rx: width * 0.32, rz: depth * 0.36, offsetZ: depth * 0.26, planarity: 0.94 },
    { y: length * 0.48, rx: width * 0.26, rz: depth * 0.20, offsetZ: -depth * 0.02, planarity: 0.96 },
  ];
  return createLoftedMeshGeometry(rings, radialSegments, true, true);
}

/**
 * Clean sculpted stylized lip geometry for warm appealing smile & speech articulation.
 */
export function createRealisticLipGeometry(
  width: number,
  thickness: number,
  isUpper: boolean
): THREE.BufferGeometry {
  const segs = 14;
  const radialSegs = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0..1 across width (-1..1)
    const t = u * 2 - 1; // -1..1
    const absT = Math.abs(t);
    const taper = Math.max(0.08, Math.pow(1 - absT * absT, 0.62));
    const x = t * width * 0.5;
    // Wrap snugly around the cylindrical oral muzzle without protruding shelf
    const zCurve = (1 - absT * absT) * width * 0.085;

    // Cupid's bow arch on upper lip, gentle natural fullness on lower lip
    const bowY = isUpper
      ? thickness * (0.28 * taper - 0.18 * Math.exp(-Math.pow(t / 0.22, 2)))
      : -thickness * (0.24 * taper);
    const rY = thickness * (isUpper ? 0.48 : 0.54) * taper;
    const rZ = thickness * (isUpper ? 0.34 : 0.38) * taper;

    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      positions.push(
        x,
        bowY + Math.sin(a) * rY,
        zCurve + Math.cos(a) * rZ
      );
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let s = 0; s < radialSegs; s++) {
      const nextS = (s + 1) % radialSegs;
      const a = i * radialSegs + s;
      const b = i * radialSegs + nextS;
      const c = (i + 1) * radialSegs + s;
      const d = (i + 1) * radialSegs + nextS;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted anatomical low-poly ear with helix rim taper & earlobe contour.
 */
export function createStylizedEarGeometry(
  size: number,
  lod: HumanLodLevel = 0,
  opts: { widthToLength?: number } = {}
): THREE.BufferGeometry {
  // HP2.2: pabellón semirrealista. Cuerpo aplanado (arriba más ancho, lóbulo estrecho, inclinado hacia atrás)
  // con la concha hundida en la cara externa (+X) y el borde del hélix como tubo que rodea arriba y atrás.
  // La cara externa es +X: el builder refleja la oreja izquierda con scale.x = −1.
  // dic-08: medidas reales — ancho/largo ≈ 0.52 (adulto) y grosor del pabellón ≈ 0.15 del largo
  const thick = size * 0.15;
  const wMul = (opts.widthToLength ?? 0.52) / 0.52;
  const body = new THREE.SphereGeometry(0.5, lod === 0 ? 20 : 12, lod === 0 ? 16 : 10);
  body.deleteAttribute('uv');
  const bp = body.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i++) {
    const ux = bp.getX(i) * 2;
    const yn = bp.getY(i) * 2;
    const uz = bp.getZ(i) * 2;
    let x = ux * thick * 0.5;
    const y = yn * size * 0.5;
    let z = uz * size * 0.28 * wMul * (0.76 + 0.24 * yn);
    z -= yn * size * 0.06;
    if (x > 0) {
      const zN = (z + yn * size * 0.06) / (size * 0.28 * wMul);
      const dent = Math.exp(-(((yn + 0.12) / 0.42) ** 2) - ((zN + 0.05) / 0.42) ** 2);
      x -= dent * thick * 0.85 * Math.min(1, x / (thick * 0.25));
    } else {
      x *= 0.55;
    }
    bp.setXYZ(i, x, y, z);
  }
  body.computeVertexNormals();
  const rimPts: THREE.Vector3[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = -0.55 + (k / 16) * 2.9;
    const yn = Math.cos(a) * 0.9;
    const y = yn * size * 0.5;
    const z = -Math.sin(a) * size * 0.27 * wMul * (0.76 + 0.24 * yn) - yn * size * 0.06;
    rimPts.push(new THREE.Vector3(thick * 0.28, y, z));
  }
  const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts), lod === 0 ? 24 : 12, size * 0.05, lod === 0 ? 6 : 4, false);
  rim.deleteAttribute('uv');
  const merged = mergeGeometries([body.toNonIndexed(), rim.toNonIndexed()], false);
  body.dispose();
  rim.dispose();
  return merged ?? new THREE.SphereGeometry(size * 0.3, 8, 6);
}

/**
 * Builds realistic low-poly tailored footwear (structured lace-up boots with welt, heel block,
 * tongue & eyelets; dress shoes; athletic sneakers; sandals) strictly grounded at y = 0.
 */
export function buildStylizedFootwearGroup(params: {
  style: 'zapatos' | 'botas' | 'tenis' | 'sandalias' | 'descalzo';
  footWidth: number;
  footLength: number;
  footHeight: number;
  upperMat: THREE.MeshStandardMaterial;
  soleMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  castShadow: boolean;
  lod: HumanLodLevel;
  /** +1 pie izquierdo, −1 derecho (pie descalzo: dedo gordo hacia dentro). */
  side?: 1 | -1;
  /** 0..1 grasa del pie descalzo. */
  footFat?: number;
}): THREE.Group {
  const { style, footWidth, footLength, footHeight, upperMat, soleMat, accentMat, skinMat, castShadow, lod } = params;
  const g = new THREE.Group();
  g.name = 'Footwear';
  const segs = lod === 0 ? 10 : 8;

  // HBD 4.1 r6: pie descalzo — el pie es la piel de la pierna (humanFootAnatomy: bareFootSockRings); aquí solo los
  // dedos, que nacen dentro de la bola del pie.
  if (style === 'descalzo') {
    const toesGeo = buildBareToesGeometry({ footLength, footWidth, footHeight, side: params.side ?? 1, lod, fat: params.footFat });
    if (toesGeo) {
      const toes = new THREE.Mesh(toesGeo, skinMat);
      toes.name = 'BareToes';
      toes.castShadow = castShadow;
      toes.receiveShadow = true;
      g.add(toes);
    }
    return g;
  }

  const soleH = style === 'sandalias' ? footHeight * 0.26 : style === 'botas' ? footHeight * 0.36 : footHeight * 0.33;
  // Grounded lug/rubber sole (bottom strictly at y = 0!)
  const soleRings: LoftRing[] = [
    { y: 0, rx: footWidth * 0.54, rz: footLength * 0.52, offsetZ: footLength * 0.14, planarity: 0.78 },
    { y: soleH * 0.55, rx: footWidth * 0.56, rz: footLength * 0.54, offsetZ: footLength * 0.14, planarity: 0.78 },
    { y: soleH, rx: footWidth * 0.53, rz: footLength * 0.51, offsetZ: footLength * 0.14, planarity: 0.80 },
  ];
  const soleMesh = new THREE.Mesh(createLoftedMeshGeometry(soleRings, segs, true, true), soleMat);
  soleMesh.castShadow = castShadow;
  soleMesh.receiveShadow = true;
  g.add(soleMesh);

  if (style === 'sandalias') {
    const footMesh = new THREE.Mesh(
      createLoftedMeshGeometry(
        [
          { y: soleH, rx: footWidth * 0.45, rz: footLength * 0.45, offsetZ: footLength * 0.12, planarity: 0.85 },
          { y: footHeight * 0.85, rx: footWidth * 0.37, rz: footLength * 0.32, offsetZ: footLength * 0.04, planarity: 0.88 },
        ],
        segs
      ),
      skinMat
    );
    footMesh.castShadow = castShadow;
    g.add(footMesh);
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(footWidth * 0.94, footHeight * 0.18, footLength * 0.22),
      upperMat
    );
    strap.position.set(0, soleH + footHeight * 0.32, footLength * 0.18);
    g.add(strap);
    return g;
  }

  // Sculpted shoe/boot upper vamp & crisp low-poly toe cap (Elena hiking boots & Daniel practical faceted shoes!)
  const upperTop = style === 'botas' ? footHeight * 1.66 : footHeight * 1.04;
  const vampRings: LoftRing[] = [
    { y: soleH * 0.92, rx: footWidth * 0.51, rz: footLength * 0.49, offsetZ: footLength * 0.14, planarity: 0.78 },
    { y: soleH + footHeight * 0.36, rx: footWidth * 0.49, rz: footLength * 0.46, offsetZ: footLength * 0.13, planarity: 0.78 },
    { y: soleH + footHeight * 0.66, rx: footWidth * 0.44, rz: footLength * 0.34, offsetZ: footLength * 0.03, planarity: 0.84 },
    { y: upperTop, rx: footWidth * 0.42, rz: footWidth * 0.44, offsetZ: -footLength * 0.03, planarity: 0.86 },
  ];
  const vampMesh = new THREE.Mesh(createLoftedMeshGeometry(vampRings, segs, false, true), upperMat);
  vampMesh.castShadow = castShadow;
  vampMesh.receiveShadow = true;
  g.add(vampMesh);

  // Subtle stitched welt seam rim separating sole and leather upper
  if (lod < 2) {
    const weltMesh = new THREE.Mesh(
      createLoftedMeshGeometry(
        [
          { y: soleH * 0.88, rx: footWidth * 0.545, rz: footLength * 0.525, offsetZ: footLength * 0.14, planarity: 0.78 },
          { y: soleH * 1.12, rx: footWidth * 0.535, rz: footLength * 0.515, offsetZ: footLength * 0.14, planarity: 0.78 },
        ],
        segs,
        false,
        false
      ),
      accentMat
    );
    g.add(weltMesh);
  }

  if (style === 'botas') {
    const cuffMesh = new THREE.Mesh(
      createLoftedMeshGeometry(
        [
          { y: upperTop * 0.82, rx: footWidth * 0.46, rz: footWidth * 0.48, offsetZ: -footLength * 0.03, planarity: 0.86 },
          { y: upperTop * 1.08, rx: footWidth * 0.49, rz: footWidth * 0.51, offsetZ: -footLength * 0.03, planarity: 0.86 },
        ],
        segs
      ),
      accentMat
    );
    cuffMesh.castShadow = castShadow;
    g.add(cuffMesh);

    if (lod < 2) {
      // Structured boot tongue + crisscrossed laces + side eyelet studs (Elena reference boot!)
      const tongue = new THREE.Mesh(
        new THREE.BoxGeometry(footWidth * 0.42, footHeight * 0.82, footLength * 0.09),
        accentMat
      );
      tongue.position.set(0, soleH + footHeight * 0.72, footLength * 0.16);
      tongue.rotation.x = -0.24;
      g.add(tongue);

      const laceGeo = new THREE.BoxGeometry(footWidth * 0.52, footHeight * 0.06, footLength * 0.045);
      for (let l = 0; l < 4; l++) {
        const ly = soleH + footHeight * (0.42 + l * 0.22);
        const lz = footLength * (0.26 - l * 0.056);
        const laceA = new THREE.Mesh(laceGeo, soleMat);
        laceA.position.set(0, ly, lz);
        laceA.rotation.z = 0.22;
        g.add(laceA);
        const laceB = new THREE.Mesh(laceGeo, soleMat);
        laceB.position.set(0, ly, lz + 0.002);
        laceB.rotation.z = -0.22;
        g.add(laceB);
      }
    }
  } else if (style === 'tenis' && lod < 2) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(footWidth * 0.96, footHeight * 0.12, footLength * 0.36),
      accentMat
    );
    stripe.position.set(0, soleH + footHeight * 0.26, footLength * 0.1);
    g.add(stripe);
  } else if (style === 'zapatos' && lod < 2) {
    // Clean faceted vamp seam matching Daniel's practical low-poly shoe detail
    const vampTrim = new THREE.Mesh(
      new THREE.BoxGeometry(footWidth * 0.62, footHeight * 0.08, footLength * 0.18),
      accentMat
    );
    vampTrim.position.set(0, soleH + footHeight * 0.54, footLength * 0.20);
    vampTrim.rotation.x = 0.26;
    g.add(vampTrim);
  }

  return g;
}

/**
 * Generates a realistic multi-layered procedural eye texture (natural sclera with subtle
 * edge shading, crisp dark limbal ring, radial iris stroma fibers, warm collarette ring,
 * and deep black pupil) mapped directly to the front pole of the eyeball.
 */
/**
 * HP2.2: ceja natural como tira cónica con relieve suave (UV: u a lo largo, v a lo ancho).
 * Cabeza medial gruesa y redondeada → arco hacia 2/3 → cola que termina en punta. Superficie de una cara
 * orientada a +Z (se proyecta después sobre la frente esculpida).
 */
export function createNaturalBrowGeometry(params: {
  length: number;
  thickness: number;
  arch: number;
  relief: number;
  side: 1 | -1;
  segments?: number;
}): THREE.BufferGeometry {
  const { length, thickness, arch, relief, side } = params;
  const N = Math.max(6, params.segments ?? 14);
  const K = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = side * (u - 0.42) * length;
    const yc = arch * Math.sin(Math.PI * Math.pow(u, 1.36)) - arch * 0.15 * u;
    const head = 0.55 + 0.45 * Math.min(1, u / 0.12) ** 0.5;
    const t = thickness * (1 - 0.72 * Math.pow(u, 1.3)) * head * (1 - Math.pow(u, 6));
    const top = yc + t * 0.55;
    const bot = yc - t * 0.45;
    for (let k = 0; k <= K; k++) {
      const v = k / K;
      positions.push(x, bot + (top - bot) * v, relief * Math.pow(Math.sin(Math.PI * v), 0.7) * (0.6 + 0.4 * (1 - u)));
      uvs.push(u, v);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < K; k++) {
      const a = i * (K + 1) + k;
      const b = a + K + 1;
      const c = a + 1;
      const d = b + 1;
      if (side === 1) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * HP2.2: textura alfa de vellos de ceja (trazos finos orientados: hacia arriba en la cabeza medial, diagonales
 * hacia la cola). Bordes suaves en lugar de un sólido recortado. Devuelve null fuera del navegador.
 */
export function createBrowHairTexture(color: string, seed = 7): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 256;
  const H = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, W, H);
  let r = seed >>> 0;
  const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
  const base = new THREE.Color(color);
  // Relleno base translúcido (piel teñida bajo el vello)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, `rgba(${(base.r * 255) | 0},${(base.g * 255) | 0},${(base.b * 255) | 0},0.55)`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.lineCap = 'round';
  for (let n = 0; n < 900; n++) {
    const u = rnd();
    const v = 0.12 + rnd() * 0.76;
    const x = u * W;
    const y = (1 - v) * H;
    // Medial (u<0.18): vellos casi verticales; luego inclinados hacia la cola.
    const ang = u < 0.18 ? -Math.PI / 2 + (rnd() - 0.5) * 0.5 : -0.35 - (rnd() * 0.3) + (v - 0.5) * 0.6;
    const len = 6 + rnd() * 10;
    const shade = 0.75 + rnd() * 0.4;
    ctx.strokeStyle = `rgba(${Math.min(255, base.r * 255 * shade) | 0},${Math.min(255, base.g * 255 * shade) | 0},${Math.min(255, base.b * 255 * shade) | 0},${0.55 + rnd() * 0.4})`;
    ctx.lineWidth = 1 + rnd() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createRealisticIrisTexture(
  irisColor: string,
  pupilDiameter = 0.48
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const R = size * 0.48;

  // Base iris color parsed for radial tonal depth
  const c = new THREE.Color(irisColor || '#4a3122');
  const darkHex = `#${c.clone().multiplyScalar(0.38).getHexString()}`;
  const midHex = `#${c.getHexString()}`;
  const lightHex = `#${c.clone().lerp(new THREE.Color('#f4dfc8'), 0.28).getHexString()}`;

  // Background fill (outer limbal dark border)
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, size, size);

  // Main iris radial gradient
  const grad = ctx.createRadialGradient(cx, cy, R * 0.18, cx, cy, R);
  grad.addColorStop(0, lightHex);
  grad.addColorStop(0.42, midHex);
  grad.addColorStop(0.82, darkHex);
  grad.addColorStop(1.0, '#140f0c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // Radial fibrous iris stroma streaks for authentic close-up realism
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    ctx.rotate((Math.PI * 2) / 48);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 238, 214, 0.16)' : 'rgba(18, 12, 8, 0.22)';
    ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(R * 0.34, 0);
    ctx.lineTo(R * (0.78 + (i % 5) * 0.03), 0);
    ctx.stroke();
  }
  ctx.restore();

  // Deep pupil
  const pupilR = R * THREE.MathUtils.clamp(pupilDiameter, 0.36, 0.64);
  ctx.fillStyle = '#0e0807';
  ctx.beginPath();
  ctx.arc(cx, cy, pupilR, 0, Math.PI * 2);
  ctx.fill();

  // Warm luminous lower iris crescent glow (classic Pixar eye depth!)
  const lowerGlow = ctx.createRadialGradient(cx, cy + R * 0.42, 2, cx, cy + R * 0.38, R * 0.52);
  lowerGlow.addColorStop(0, 'rgba(255, 214, 165, 0.46)');
  lowerGlow.addColorStop(1, 'rgba(255, 214, 165, 0)');
  ctx.fillStyle = lowerGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // Soft top eyelid shadow across upper 18% of iris
  const lidShadow = ctx.createLinearGradient(0, cy - R, 0, cy + R * 0.15);
  lidShadow.addColorStop(0, 'rgba(14, 8, 6, 0.48)');
  lidShadow.addColorStop(0.45, 'rgba(14, 8, 6, 0.08)');
  lidShadow.addColorStop(1, 'rgba(14, 8, 6, 0)');
  ctx.fillStyle = lidShadow;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // HP2.2: sin brillos pintados (los dos círculos blancos fijos eran de anime y no seguían la luz).
  // El reflejo sale del material (rugosidad baja de la córnea) y de las luces reales de la escena.

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a warm velvety Pixar-inspired stylized facial skin texture with:
 * - Soft luminous forehead/cheek highlights and warm rosy cheek blush
 * - Cute warm-brown freckles across nose bridge & upper cheekbones (Elena signature!)
 * - Soft warm under-chin & nose ambient shading without harsh dark eye caves
 */
export function createStylizedFaceSkinTexture(skin: HumanSkinConfig): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // HP2.3: tonos RELATIVOS a la piel y en sRGB (el canvas es sRGB). Antes: colores fijos (rubor rosa, brillo
  // blanco, pecas naranja) y valores LINEALES de THREE.Color escritos como sRGB → «máscara» y manchas rosadas en
  // pieles oscuras. Ahora rubor, sombras, brillo, pecas y arrugas se derivan del color de cada personaje.
  const srgbOf = (hex: string): [number, number, number] => {
    const o = { r: 0, g: 0, b: 0 };
    new THREE.Color(hex).getRGB(o, THREE.SRGBColorSpace);
    return [o.r * 255, o.g * 255, o.b * 255];
  };
  const base = srgbOf(skin.skinColor || '#e4a373');
  const tone = (k: [number, number, number], lift = 0): [number, number, number] =>
    [0, 1, 2].map((i) => Math.max(0, Math.min(255, base[i]! * k[i]! + (255 - base[i]!) * lift))) as [number, number, number];
  const rgba = (c: [number, number, number], a: number) =>
    `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;
  const hiTint = tone([1.06, 1.05, 1.04], 0.08);
  const aoTint = tone([0.82, 0.8, 0.8]);
  const warmTint = tone([1.03, 0.9, 0.86]);
  const blushTint = tone([1.02, 0.8, 0.76]);
  const freckleTint = tone([0.66, 0.52, 0.44]);
  const lineTint = tone([0.64, 0.52, 0.46]);

  // Base warm skin fill
  ctx.fillStyle = skin.skinColor;
  ctx.fillRect(0, 0, 512, 512);

  // In Three.js SphereGeometry, +Z front face is centered at u = 0.25 => x = 128
  const faceCenterX = 128;
  const faceCenterY = 264;

  // 1. Soft luminous forehead & nose-bridge glow
  const hiGrad = ctx.createRadialGradient(faceCenterX, faceCenterY - 46, 6, faceCenterX, faceCenterY - 40, 68);
  hiGrad.addColorStop(0, rgba(hiTint, 0.3));
  hiGrad.addColorStop(1, rgba(hiTint, 0));
  ctx.fillStyle = hiGrad;
  ctx.fillRect(faceCenterX - 80, faceCenterY - 115, 160, 115);

  // 2. Very subtle warm eye framing (keeps eyes bright & friendly, never sunken/tired!)
  for (const side of [-1, 1]) {
    const ex = faceCenterX + side * 26;
    const ey = faceCenterY - 12;
    const eyeAo = ctx.createRadialGradient(ex, ey, 4, ex, ey, 22);
    eyeAo.addColorStop(0, rgba(aoTint, 0.16));
    eyeAo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eyeAo;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Warm subsurface glow across nose tip & upper cheeks
  const noseWarm = ctx.createRadialGradient(faceCenterX, faceCenterY + 14, 2, faceCenterX, faceCenterY + 14, 40);
  noseWarm.addColorStop(0, rgba(warmTint, 0.28));
  noseWarm.addColorStop(1, rgba(warmTint, 0));
  ctx.fillStyle = noseWarm;
  ctx.beginPath();
  ctx.arc(faceCenterX, faceCenterY + 14, 40, 0, Math.PI * 2);
  ctx.fill();

  // 4. Gentle under-lip & sub-jaw warm shadow
  const underLipAo = ctx.createRadialGradient(faceCenterX, faceCenterY + 56, 2, faceCenterX, faceCenterY + 56, 18);
  underLipAo.addColorStop(0, rgba(aoTint, 0.24));
  underLipAo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = underLipAo;
  ctx.beginPath();
  ctx.ellipse(faceCenterX, faceCenterY + 56, 20, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const jawShadow = ctx.createLinearGradient(0, faceCenterY + 78, 0, 445);
  jawShadow.addColorStop(0, 'rgba(0,0,0,0)');
  jawShadow.addColorStop(0.55, rgba(aoTint, 0.18));
  jawShadow.addColorStop(1, rgba(aoTint, 0.3));
  ctx.fillStyle = jawShadow;
  ctx.fillRect(0, faceCenterY + 78, 512, 190);

  // Soft warm rosy peach cheeks (blush)
  if (skin.blush > 0.02) {
    const alpha = Math.min(0.42, skin.blush * 0.52);
    for (const side of [-1, 1]) {
      const cx = faceCenterX + side * 36;
      const cy = faceCenterY + 18;
      const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, 32);
      grad.addColorStop(0, rgba(blushTint, alpha));
      grad.addColorStop(1, rgba(blushTint, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cute warm-brown bridge & upper-cheek freckles (Elena signature closeup match!)
  if (skin.freckles > 0.02) {
    // HP2.2: pecas semirrealistas: muchas, pequeñas y de opacidad variable sobre el puente nasal y los pómulos
    // (antes 17 puntos grandes → mancha naranja en la punta de la nariz).
    let fr = 91;
    const frnd = () => ((fr = (fr * 1664525 + 1013904223) >>> 0) / 4294967296);
    const baseA = Math.min(0.6, 0.18 + skin.freckles * 0.42);
    const nFreckles = Math.round(40 + skin.freckles * 70);
    for (let k = 0; k < nFreckles; k++) {
      const zone = frnd();
      let dx: number;
      let dy: number;
      if (zone < 0.22) {
        dx = (frnd() - 0.5) * 22;
        dy = 2 + frnd() * 12;
      } else {
        const side = frnd() < 0.5 ? -1 : 1;
        const ang = frnd() * Math.PI * 2;
        const rr = Math.sqrt(frnd());
        dx = side * (30 + Math.cos(ang) * rr * 17);
        dy = 18 + Math.sin(ang) * rr * 9;
      }
      ctx.fillStyle = rgba(freckleTint, Number((baseA * (0.45 + frnd() * 0.75)).toFixed(3)));
      ctx.beginPath();
      ctx.arc(faceCenterX + dx, faceCenterY + dy, 0.6 + frnd() * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Beauty mole
  if (skin.moles > 0.02) {
    ctx.fillStyle = `rgba(74, 44, 32, ${Math.min(0.78, 0.35 + skin.moles * 0.42)})`;
    ctx.beginPath();
    ctx.arc(faceCenterX + 25, faceCenterY + 32, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Under-eye dark circles
  if (skin.darkCircles > 0.02) {
    const a = Math.min(0.4, skin.darkCircles * 0.4);
    ctx.strokeStyle = `rgba(78, 62, 86, ${a})`;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(faceCenterX + side * 26, faceCenterY - 6, 13, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.stroke();
    }
  }

  // Subtle forehead & nasolabial expression lines (age / senior)
  if (skin.wrinkles > 0.02) {
    ctx.strokeStyle = rgba(lineTint, Math.min(0.45, skin.wrinkles * 0.46));
    ctx.lineWidth = 1.8;
    for (const offsetY of [-46, -38]) {
      ctx.beginPath();
      ctx.moveTo(faceCenterX - 24, faceCenterY + offsetY);
      ctx.quadraticCurveTo(faceCenterX, faceCenterY + offsetY - 3, faceCenterX + 24, faceCenterY + offsetY);
      ctx.stroke();
    }
  }

  // Realistic stubble shading around lower jaw
  if (skin.stubble > 0.02) {
    const grad = ctx.createRadialGradient(faceCenterX, faceCenterY + 62, 8, faceCenterX, faceCenterY + 56, 52);
    grad.addColorStop(0, `rgba(42, 34, 30, ${Math.min(0.36, skin.stubble * 0.35)})`);
    grad.addColorStop(1, 'rgba(42, 34, 30, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(faceCenterX, faceCenterY + 58, 52, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dirt smudges
  if (skin.dirt > 0.02) {
    ctx.fillStyle = `rgba(88, 64, 44, ${Math.min(0.4, skin.dirt * 0.42)})`;
    ctx.beginPath();
    ctx.ellipse(faceCenterX - 28, faceCenterY + 30, 15, 7, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(faceCenterX + 18, faceCenterY - 32, 13, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a subtle woven fabric/denim/leather procedural texture so garments have
 * tactile realistic low-poly depth instead of flat untextured solid colors.
 */
export function createProceduralFabricTexture(
  baseHex: string,
  kind: 'cotton' | 'denim' | 'leather' = 'cotton'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (kind === 'denim') {
    // Diagonal twill weave lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    for (let i = -size; i < size * 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
    for (let y = 0; y < size; y += 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  } else if (kind === 'leather') {
    // Subtle pebble grain + slight vertical crease sheen
    let s = 4919;
    const r = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 600; i++) {
      const x = r() * size;
      const y = r() * size;
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,248,240,0.035)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(x, y, 2.5, 2.5);
    }
  } else {
    // Subtle woven cotton micro-grid + soft vertical drape gradient
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    // Subtle stitched side seam accent
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(size * 0.25, 0);
    ctx.lineTo(size * 0.25, size);
    ctx.moveTo(size * 0.75, 0);
    ctx.lineTo(size * 0.75, size);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Subtle vertical garment ambient occlusion near hem/waist
  const hemAo = ctx.createLinearGradient(0, 0, 0, size);
  hemAo.addColorStop(0, 'rgba(0,0,0,0.12)');
  hemAo.addColorStop(0.25, 'rgba(0,0,0,0)');
  hemAo.addColorStop(0.85, 'rgba(255,255,255,0.04)');
  hemAo.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = hemAo;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates Pedro's authentic IntechNology corporate white polo texture with orange swirl logo,
 * dark collar placket, and crisp corporate typography.
 */
export function createIntechNologyPoloTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#eceff3';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 48 + i * 58);
    ctx.lineTo(512, 48 + i * 58);
    ctx.stroke();
  }

  const drawFrontGraphics = (cx: number) => {
    ctx.fillStyle = '#202632';
    ctx.fillRect(cx - 12, 0, 24, 120);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(cx, 48, 3.5, 0, Math.PI * 2);
    ctx.arc(cx, 84, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(cx - 32, 248, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx - 32, 248, 22, 0.2, Math.PI * 1.45);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('IntechNology', cx - 64, 178);
    ctx.fillStyle = '#ea580c';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('REDES & SOPORTE', cx - 64, 198);
  };

  drawFrontGraphics(0);
  drawFrontGraphics(512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
