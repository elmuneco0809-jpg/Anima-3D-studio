/**
 * HUMAN PRESENCE 2.3 — Anatomía del tronco: CUERPO BASE + capas de ropa (fábrica de humanos).
 *
 * Idea (acordada con el usuario): el cuerpo es un maniquí anatómico completo —entrepierna, cadera, glúteos, vientre,
 * cintura, costillas, pecho/busto, espalda, trapecio— que SIEMPRE lleva una capa mínima de ropa interior (nunca va
 * desnudo, sin detalles íntimos). Las prendas no se modelan aparte: se GENERAN desde la forma del cuerpo con su
 * holgura (`dressRings`) y los volúmenes blandos (busto, vientre, glúteos) se aplican igual a la piel y a la tela
 * (`displaceSoftTissue`) con «puente» (la tela cruza el escote/el pliegue en vez de meterse) y «caída» (una playera
 * cae desde el busto en vez de ceñirse bajo él). Así cualquier cuerpo —delgado, atlético, con sobrepeso, curvilíneo—
 * se viste sin reconstruir nada a mano.
 *
 * Espacio: «espacio de pelvis» (origen = articulación de la pelvis del esqueleto, +y arriba, +z frente).
 */
import * as THREE from 'three';
import type { LoftRing } from './humanGeometry';
import { subdivideLoftRings } from './humanGeometry';
import type { HumanBodyShapeConfig, HumanComputedProportions } from './humanTypes';
import { sliceLoftRings } from './humanLimbAnatomy';

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** sign(x) continuo: lineal en |x| < w. */
const smoothSign = (x: number, w: number) => Math.max(-1, Math.min(1, x / Math.max(1e-6, w)));

export interface TorsoAnatomyInput {
  props: HumanComputedProportions;
  shape: HumanBodyShapeConfig;
  feminine: boolean;
  childness: number;
  seniority: number;
  /** Tono muscular (limbToneFor): define pectorales y abdomen. */
  tone: number;
  /** Altura de la pieza de pelvis del esqueleto. */
  pelvisH: number;
}

interface Lobe {
  /** Centro lateral de cada lóbulo (0 = uno central). */
  cx: number;
  cy: number;
  rx: number;
  up: number;
  down: number;
  depth: number;
}

export interface SoftTissueField {
  bust: (Lobe & { outward: number; sag: number; minBridge: number; fullBelow: number }) | null;
  /**
   * `creaseY`/`creaseR`: pliegue del vientre sobre la pretina (espacio de pelvis). Bajo `creaseY` el vientre no empuja
   * (la prenda inferior queda bajo la panza) y encima se redondea en `creaseR`: la panza descansa SOBRE la pretina en
   * vez de arrastrar la tela hacia fuera (antes, en cuerpos obesos el bóxer formaba una «rampa» bajo el abdomen).
   */
  belly: (Lobe & { sag: number; creaseY: number; creaseR: number }) | null;
  glute: (Lobe & { lift: number }) | null;
}

export interface TorsoAnatomy {
  /** Anillos de PIEL continuos de la entrepierna a la base del cuello (y ascendente, espacio de pelvis). */
  rings: LoftRing[];
  crotchY: number;
  /** Corte pelvis/torso (la pieza del torso cuelga de la columna). */
  pelvisTopY: number;
  /** Origen de la columna en espacio de pelvis. */
  spineY: number;
  soft: SoftTissueField;
  /** Cantidades 0..1 de cada volumen (para la física de tejido blando). */
  amounts: { bust: number; belly: number; glute: number };
  /** Multiplicador de la parte trasera alta del muslo (el glúteo continúa bajo la entrepierna). */
  thighGluteBulge: number;
}

export function buildTorsoAnatomy(inp: TorsoAnatomyInput): TorsoAnatomy {
  const { props: P, shape, pelvisH } = inp;
  const f = inp.feminine ? 1 : 0;
  const child = clamp01(inp.childness);
  const senior = clamp01(inp.seniority);
  const fat = shape.bodyFat;
  const tone = inp.tone;
  const spineY = pelvisH * 0.45;
  const T = (u: number) => spineY + P.torsoH * u;
  const crotchY = -pelvisH * 0.5;
  const pelvisTopY = pelvisH * 0.54;
  const fatX = Math.max(0, fat - 0.3);
  const loveHandles = 1 + 0.16 * fatX;
  // Definición de cintura: niños y personas con más grasa tienen el talle más recto
  const waistDef = (1 - 0.6 * child) * (1 - 0.5 * clamp01(fatX / 0.6));
  const waistRx = lerp((P.chestW * 0.5 + P.pelvisW * 0.49) * 0.5, P.waistW * 0.5, waistDef);

  // A la altura de la entrepierna la cadera ES el muslo: el anillo abarca el lado externo de los muslos (antes era más
  // estrecho y el muslo asomaba por los costados) y por delante no sobresale del muslo (sin «repisa» de pañal).
  const thighOuter = (k: number) => P.legColX + P.thighR * k;
  const crotchRz = P.pelvisD * 0.44;
  // Profundidad trasera que contiene la parte alta del muslo (con su pliegue glúteo) en x = legColX (la elipse del
  // anillo ya va bajando ahí): por debajo del glúteo no asoma el muslo.
  const crotchRx = Math.max(P.pelvisW * 0.4, thighOuter(1.05));
  const ellipseAtThigh = Math.pow(Math.sqrt(Math.max(0.05, 1 - (P.legColX / crotchRx) ** 2)), 0.9);
  const gluteFoldBack = (P.thighR * (1 + 0.1 * shape.glutes) * 1.14) / ellipseAtThigh;
  const keys: LoftRing[] = [
    {
      y: crotchY,
      rx: crotchRx,
      rz: crotchRz,
      frontScale: Math.min(1, Math.max(0.72, (P.thighR * 1.04) / crotchRz)),
      // Por detrás contiene la parte alta del muslo (con su pliegue glúteo): sin muslos asomando bajo el glúteo.
      backScale: Math.max(1, gluteFoldBack / crotchRz),
      planarity: 0.9,
    },
    {
      y: crotchY + pelvisH * 0.2,
      rx: Math.max(P.pelvisW * 0.475, thighOuter(1.1)),
      rz: P.pelvisD * 0.48,
      backScale: Math.max(1, (gluteFoldBack * 0.98) / (P.pelvisD * 0.48)),
      planarity: 0.9,
    },
    // Trocánter (cadera más ancha); en mujeres la cadera sigue ancha más arriba
    {
      y: -pelvisH * 0.08,
      rx: Math.max(P.pelvisW * (0.505 + 0.012 * f), thighOuter(1.14)),
      rz: P.pelvisD * 0.5,
      offsetZ: -P.pelvisD * 0.015,
      planarity: 0.9,
    },
    { y: pelvisH * 0.24, rx: P.pelvisW * (0.48 + 0.01 * f) * loveHandles, rz: P.pelvisD * 0.48, planarity: 0.9 },
    // Bajo vientre / cresta ilíaca → cintura
    { y: T(0.06), rx: lerp(P.pelvisW * 0.47, waistRx, 0.55) * loveHandles, rz: lerp(P.pelvisD * 0.47, P.waistD * 0.5, 0.55), planarity: 0.9 },
    {
      y: T(0.2),
      rx: waistRx * (1 + 0.06 * fatX),
      rz: P.waistD * 0.49,
      backScale: 1 - 0.03 * f,
      planarity: 0.88,
      torsoContour: 0.25 * tone * (1 - fatX),
    },
    { y: T(0.42), rx: P.chestW * 0.5, rz: P.chestD * 0.5, backScale: 1 + 0.04 * fatX, planarity: 0.86, torsoContour: 0.45 * (1 - fatX * 0.8) },
    // Pecho: pectorales en hombres (tono), escápulas atrás. El busto NO está aquí: es un volumen blando aparte.
    {
      y: T(0.6),
      rx: P.chestW * 0.53,
      rz: P.chestD * 0.52,
      frontScale: f ? 1.02 : 1 + 0.06 * tone,
      backScale: 1.03 + 0.05 * senior,
      planarity: 0.85,
      torsoContour: f ? 0.25 : 0.75 * Math.min(1.2, 0.5 + tone * 0.5),
    },
    { y: T(0.76), rx: lerp(P.chestW * 0.53, P.shoulderHalfW * 0.95, 0.45), rz: P.chestD * 0.5, backScale: 1.02 + 0.06 * senior, planarity: 0.84, torsoContour: 0.4 },
    { y: T(0.86), rx: P.shoulderHalfW * 0.95, rz: P.chestD * 0.465, planarity: 0.84, torsoContour: 0.25 },
    { y: T(0.935), rx: P.neckR * 1.46 + (P.shoulderHalfW * 0.95 - P.neckR * 1.46) * 0.42, rz: P.chestD * 0.4, planarity: 0.9 },
    { y: T(0.985), rx: P.neckR * 1.46, rz: P.neckR * 1.24, planarity: 0.92 },
  ];
  const rings = subdivideLoftRings(keys, 2);

  // ── Volúmenes blandos ──
  let bustAmt = inp.feminine ? shape.bust : 0.45 * clamp01((fat - 0.42) / 0.5);
  bustAmt *= 1 - 0.85 * child;
  const firm = shape.bustFirmness;
  const bust =
    bustAmt > 0.02
      ? {
          cx: P.chestW * (0.2 + 0.025 * bustAmt),
          cy: T(0.64 - 0.06 * bustAmt * (1 - firm) - 0.03 * senior - (inp.feminine ? 0 : 0.02)),
          rx: P.chestW * (0.17 + 0.09 * bustAmt),
          up: P.torsoH * (0.17 + 0.07 * bustAmt) * (1 + 0.2 * (1 - firm)),
          down: P.torsoH * (inp.feminine ? 0.085 + 0.055 * bustAmt : 0.11 + 0.04 * bustAmt),
          depth: P.chestD * (0.05 + 0.4 * bustAmt) * (inp.feminine ? 1 : 0.6),
          outward: 0.18,
          sag: 0.28 * (1 - firm) * bustAmt,
          // El pecho masculino por grasa nunca tiene escote
          minBridge: inp.feminine ? 0 : 0.6,
          fullBelow: inp.feminine ? 0.6 : 0.2,
        }
      : null;
  // Con obesidad todo el mundo gana abdomen (también la distribución «pera», aunque menos)
  const distK = shape.fatDistribution === 'manzana' ? 1 : shape.fatDistribution === 'uniforme' ? 0.75 : 0.45 + 0.25 * clamp01((fat - 0.5) / 0.4);
  const bellyAmt = clamp01((fat - 0.28) / 0.65) * distK + (inp.feminine ? 0 : 0.06 * fat);
  // Proyección del vientre referida al PECHO (la cintura ya crece con la grasa: referirla a la cintura sumaba la
  // panza dos veces y en obesidad extrema salía un «estante» de 20 cm).
  const bellyDepth = Math.min(P.waistD * (0.05 + 0.34 * bellyAmt), P.chestD * (0.04 + 0.3 * bellyAmt));
  const creaseY = pelvisTopY + 0.004;
  // Redondeo del polo inferior sobre la pretina ≈ la proyección del vientre (cuarto de círculo)
  const creaseR = Math.min(0.12, Math.max(0.02, bellyDepth * 0.75 + 0.01));
  const belly =
    bellyAmt > 0.02
      ? {
          cx: 0,
          // El domo descansa sobre el pliegue (su máximo nunca queda bajo la pretina)
          cy: Math.max(T(0.1 - 0.07 * bellyAmt), creaseY + creaseR * 0.85),
          rx: P.waistW * (0.4 + 0.14 * bellyAmt),
          up: P.torsoH * (0.32 + 0.06 * bellyAmt),
          down: P.torsoH * (0.15 + 0.05 * bellyAmt),
          depth: bellyDepth,
          sag: 0.25 * bellyAmt,
          creaseY,
          creaseR,
        }
      : null;
  const g = shape.glutes * (1 - 0.4 * child);
  const gt = shape.gluteTone;
  const glute =
    g > 0.02
      ? {
          cx: P.pelvisW * 0.21,
          cy: crotchY + pelvisH * (0.5 + 0.08 * gt),
          rx: P.pelvisW * (0.2 + 0.07 * g),
          up: pelvisH * (0.46 + 0.06 * g),
          down: pelvisH * (0.5 + 0.12 * (1 - gt) * g),
          depth: P.pelvisD * (0.035 + 0.3 * g) * (0.85 + 0.3 * gt),
          lift: 0.12 * gt,
        }
      : null;
  return {
    rings,
    crotchY,
    pelvisTopY,
    spineY,
    soft: { bust, belly, glute },
    amounts: { bust: bust ? bustAmt : 0, belly: belly ? bellyAmt : 0, glute: glute ? g : 0 },
    thighGluteBulge: 1 + 0.1 * g * (1 - 0.3 * gt),
  };
}

/** Anillos de un tramo [y0, y1] (espacio de pelvis) llevados a otro espacio restando `yOffset`. */
export function torsoSlice(anat: TorsoAnatomy, y0: number, y1: number, yOffset = 0): LoftRing[] {
  return sliceLoftRings(anat.rings, y0, y1).map((r) => ({ ...r, y: r.y - yOffset }));
}

/**
 * Prenda generada desde el cuerpo: misma forma con holgura (`ease`), relieves anatómicos suavizados (la tela no
 * marca el esternón ni la columna) y, con `loose` > 0, la tela no entra en la cintura (cae recta desde el pecho/
 * cadera, como una playera o una sudadera).
 */
export function dressRings(body: readonly LoftRing[], ease: number, opts: { smooth?: number; loose?: number } = {}): LoftRing[] {
  const smooth = opts.smooth ?? 0.5;
  const loose = clamp01(opts.loose ?? 0);
  const out = body.map((r) => ({
    ...r,
    rx: r.rx * ease,
    rz: r.rz * ease,
    frontScale: 1 + ((r.frontScale ?? 1) - 1) * (1 - smooth * 0.5),
    backScale: 1 + ((r.backScale ?? 1) - 1) * (1 - smooth * 0.5),
    torsoContour: (r.torsoContour ?? 0) * (1 - smooth),
  }));
  if (loose > 0 && out.length > 2) {
    // La tela no se mete en la cintura: cada anillo es al menos la interpolación lineal de sus vecinos lejanos
    // (envolvente convexa vertical aproximada), mezclada con `loose`.
    const n = out.length;
    const rxs = out.map((r) => r.rx);
    const rzs = out.map((r) => r.rz);
    for (let i = 1; i < n - 1; i++) {
      let hullX = rxs[i]!;
      let hullZ = rzs[i]!;
      for (let a = 0; a < i; a++) {
        for (let b = i + 1; b < n; b++) {
          const t = (out[i]!.y - out[a]!.y) / Math.max(1e-6, out[b]!.y - out[a]!.y);
          hullX = Math.max(hullX, lerp(rxs[a]!, rxs[b]!, t));
          hullZ = Math.max(hullZ, lerp(rzs[a]!, rzs[b]!, t));
        }
      }
      out[i]!.rx = lerp(rxs[i]!, hullX, loose);
      out[i]!.rz = lerp(rzs[i]!, hullZ, loose);
    }
  }
  return out;
}

/** Cómo una capa sigue los volúmenes blandos. */
export interface SoftLayerOptions {
  /** 0 = sigue el escote (piel, sostén con copas) … 1 = la tela cruza recta (playera, top de compresión). */
  bridge: number;
  /** 0 = se ciñe bajo el busto … 1 = la tela cae desde el busto. */
  drape: number;
  /** Puente entre glúteos (0.5 ropa interior … 0.9 pantalón). */
  gluteBridge: number;
  /** Escala del volumen (una prenda gruesa lo suaviza un poco). */
  scale?: number;
  /** 0..1: sujeción (sostén deportivo) — comprime el busto. */
  support?: number;
  /**
   * 0..1: cuánto respeta el pliegue del vientre sobre la pretina (1 = piel y prendas metidas/ceñidas; una prenda suelta
   * por fuera cae sobre la panza: 1 − caída). Por defecto 1.
   */
  crease?: number;
}

/** Perfil redondo del vientre sobre la pretina: 0 bajo el pliegue, 1 a `R` por encima (cuarto de círculo). */
const creaseProfile = (y: number, yc: number, R: number) => {
  if (y <= yc) return 0;
  if (y >= yc + R) return 1;
  const t = (yc + R - y) / R;
  return Math.sqrt(1 - t * t);
};

const lobeWeight = (lobe: Lobe, ax: number, y: number, bridge: number, drape: number, fullBelow = 0, round = 2) => {
  let lx = ax - lobe.cx;
  if (lx < 0) lx *= 1 - bridge;
  const v = y - lobe.cy;
  const vy = v > 0 ? v / lobe.up : (v / lobe.down) * (1 - 0.8 * drape);
  const r2 = (lx / lobe.rx) ** 2 + vy * vy;
  if (r2 >= 1) return 0;
  // Polo inferior más lleno (redondo hasta el pliegue) y polo superior en pendiente suave hacia el pecho.
  const k = v < 0 ? round - fullBelow * (1 - 0.8 * drape) : round;
  return Math.pow(1 - r2, k);
};

/**
 * Aplica busto, vientre y glúteos a una geometría (piel o prenda) y escribe el atributo `softW` (pesos de
 * busto/vientre/glúteo por vértice) para la física de tejido blando. `yOffset` = altura del espacio de la geometría
 * dentro del espacio de pelvis (p. ej. el origen de la columna para el torso).
 */
/**
 * Desplazamiento de un punto (espacio de pelvis) por los volúmenes blandos: [dx, dy, dz] y pesos [busto, vientre,
 * glúteo]. Lo usan las mallas (`displaceSoftTissue`) y los detalles que van pegados a la superficie (tirantes,
 * hebilla, cuello) para quedar sobre la piel o la tela desplazada.
 */
export function softDisplacementAt(
  anat: TorsoAnatomy,
  x: number,
  y: number,
  z: number,
  o: SoftLayerOptions,
  out: { d: [number, number, number]; w: [number, number, number] } = { d: [0, 0, 0], w: [0, 0, 0] }
): { d: [number, number, number]; w: [number, number, number] } {
  const { bust, belly, glute } = anat.soft;
  const k = o.scale ?? 1;
  const support = clamp01(o.support ?? 0);
  const len = Math.hypot(x, z) || 1;
  const nz = z / len;
  const front = smoothstep(0.02, 0.5, nz);
  const back = smoothstep(0.02, 0.5, -nz);
  let dx = 0;
  let dy = 0;
  let dz = 0;
  let wb = 0;
  let wbe = 0;
  let wg = 0;
  if (bust && front > 0) {
    // Con sujeción el busto se recoge (más arriba, menos proyección hacia abajo)
    const w = lobeWeight(bust, Math.abs(x), y - support * bust.down * 0.25, Math.max(o.bridge, bust.minBridge), o.drape, bust.fullBelow) * front;
    if (w > 0) {
      const d = w * bust.depth * k * (1 - 0.18 * support);
      dz += d;
      // Signo suave: el empuje lateral es continuo en el centro (antes `sign(x)` abría una grieta en x = 0).
      dx += smoothSign(x, bust.cx * 0.6) * d * bust.outward * (1 - support * 0.6);
      dy -= d * bust.sag * (1 - support);
      wb = w;
    }
  }
  if (belly && front > 0) {
    // La tela suelta cae desde el abdomen (no se mete por debajo de él)
    const cs = clamp01(o.crease ?? 1);
    const cf = 1 - cs + cs * creaseProfile(y, belly.creaseY, belly.creaseR);
    // Exponente 1.3: domo redondo (con 2 el perfil lateral era un cono con «pico» sobre la pretina)
    const w = lobeWeight(belly, Math.abs(x), y, 1, o.drape * 0.8, 0, 1.3) * front * cf;
    if (w > 0) {
      const d = w * belly.depth * k;
      dz += d;
      // La caída no lleva vértices por debajo del pliegue (sin pliegues invertidos)
      let sagD = d * belly.sag;
      if (cs > 0 && y > belly.creaseY) sagD = Math.min(sagD, 0.7 * (y - belly.creaseY));
      dy -= sagD;
      wbe = w;
    }
  }
  if (glute && back > 0) {
    const w = lobeWeight(glute, Math.abs(x), y, o.gluteBridge, 0, 0.7) * back;
    if (w > 0) {
      const d = w * glute.depth * k;
      dz -= d;
      dy += d * glute.lift;
      dx += smoothSign(x, glute.cx * 0.6) * d * 0.08;
      wg = w;
    }
  }
  out.d[0] = dx;
  out.d[1] = dy;
  out.d[2] = dz;
  out.w[0] = wb;
  out.w[1] = wbe;
  out.w[2] = wg;
  return out;
}

/**
 * Aplica busto, vientre y glúteos a una geometría (piel o prenda) y escribe el atributo `softW` (pesos de
 * busto/vientre/glúteo por vértice) para la física de tejido blando. `yOffset` = altura del espacio de la geometría
 * dentro del espacio de pelvis (p. ej. el origen de la columna para el torso).
 */
export function displaceSoftTissue(
  geo: THREE.BufferGeometry,
  anat: TorsoAnatomy,
  yOffset: number,
  o: SoftLayerOptions,
  averageSeams = true
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const softW = new Float32Array(pos.count * 3);
  const tmp = { d: [0, 0, 0] as [number, number, number], w: [0, 0, 0] as [number, number, number] };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    softDisplacementAt(anat, x, y + yOffset, z, o, tmp);
    if (tmp.d[0] || tmp.d[1] || tmp.d[2]) pos.setXYZ(i, x + tmp.d[0], y + tmp.d[1], z + tmp.d[2]);
    softW[i * 3] = tmp.w[0];
    softW[i * 3 + 1] = tmp.w[1];
    softW[i * 3 + 2] = tmp.w[2];
  }
  pos.needsUpdate = true;
  geo.setAttribute('softW', new THREE.BufferAttribute(softW, 3));
  geo.computeVertexNormals();
  if (averageSeams) averageCoincidentNormals(geo);
}

/**
 * Promedia las normales de vértices que ocupan el mismo punto (costura de un loft: s = 0 y s = segs). Sin esto, al
 * recalcular normales tras deformar aparece una línea de sombra justo en el centro delantero (theta = 0).
 */
export function averageCoincidentNormals(geo: THREE.BufferGeometry, eps = 1e-5): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nor = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (!nor) return;
  const q = 1 / eps;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * q)},${Math.round(pos.getY(i) * q)},${Math.round(pos.getZ(i) * q)}`;
    const g = groups.get(key);
    if (g) g.push(i);
    else groups.set(key, [i]);
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (const i of g) {
      nx += nor.getX(i);
      ny += nor.getY(i);
      nz += nor.getZ(i);
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    for (const i of g) nor.setXYZ(i, nx / l, ny / l, nz / l);
  }
  nor.needsUpdate = true;
}

/** Punto de la superficie de un anillo (elipse con escalas delante/detrás) en el ángulo `theta` (0 = frente). */
export function ringSurfacePoint(r: LoftRing, theta: number): [number, number] {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const p = r.planarity ?? 0.94;
  const zs = c >= 0 ? (r.frontScale ?? 1) : (r.backScale ?? 1);
  return [(r.offsetX ?? 0) + r.rx * Math.sign(s) * Math.abs(s) ** p, (r.offsetZ ?? 0) + r.rz * Math.sign(c) * Math.abs(c) ** p * zs];
}

/** Ángulo (0 = frente) cuyo punto de superficie tiene la coordenada x pedida, del lado delantero o trasero. */
export function ringThetaForX(r: LoftRing, x: number, front: boolean): number {
  const p = r.planarity ?? 0.94;
  const u = Math.min(0.999, Math.abs(x - (r.offsetX ?? 0)) / r.rx);
  const th = Math.asin(u ** (1 / p));
  const signed = Math.sign(x - (r.offsetX ?? 0)) * th;
  return front ? signed : Math.PI - signed;
}

/**
 * Traslape entre la capa del tronco (espacio de la columna) y la de la cadera (espacio de pelvis): la columna gira y
 * se dobla respecto a la pelvis, así que un margen de milímetros no basta. Lo que va DENTRO de la prenda inferior
 * (piel, playera metida) se estrecha bajo la pretina (`amount` < 0); lo que va POR FUERA (playera suelta) se ensancha
 * hasta `amount` > 0 en la zona de traslape. `edgeY` en espacio de pelvis; `yOffset` = origen del espacio de los anillos.
 */
export function overlapRings(rings: readonly LoftRing[], edgeY: number, band: number, amount: number, yOffset = 0): LoftRing[] {
  return rings.map((r) => {
    const y = r.y + yOffset;
    const t = amount < 0 ? smoothstep(edgeY, edgeY - band, y) : smoothstep(edgeY + band, edgeY, y);
    if (t <= 0) return r;
    const k = 1 + amount * t;
    return { ...r, rx: r.rx * k, rz: r.rz * k };
  });
}

/** Anillos densos (paso vertical uniforme) para que el busto y los pliegues tengan resolución. */
export function densifyRings(rings: readonly LoftRing[], step: number): LoftRing[] {
  if (rings.length < 2) return rings.slice();
  const y0 = rings[0]!.y;
  const y1 = rings[rings.length - 1]!.y;
  const n = Math.max(2, Math.ceil((y1 - y0) / step));
  const out: LoftRing[] = [];
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    out.push(sliceLoftRings(rings, y, Math.min(y1, y + 1e-5))[0]!);
  }
  return out;
}
