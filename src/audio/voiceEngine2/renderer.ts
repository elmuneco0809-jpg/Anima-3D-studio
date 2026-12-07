/**
 * VOICE ENGINE 2.0 — Renderizador fuente-filtro con pistas de parámetros continuas.
 *
 * 1. Objetivos acústicos por segmento (vocales con reducción átona, consonantes por ecuaciones de
 *    locus dependientes de la vocal vecina, nasales con antiresonancia por punto de articulación).
 * 2. Pistas a 1 kHz (F1-F5, B1-B5, AV, AH, AF, forma de fricción, acoplamiento nasal, F0, Rd, creak)
 *    con transiciones coarticuladas de duración física (no por segmento) y suavizado de inercia.
 * 3. Síntesis por muestra: fuente LF (Rd) con jitter/shimmer por ciclo glotal, deriva lenta de F0,
 *    temblor irregular, voz crepitante; aspiración modulada por el flujo glotal; cascada
 *    Polo nasal → Cero nasal → F1..F5 (ganancia DC unitaria, Klatt 1980); rama paralela de fricción
 *    y explosiones con tres bandas + bypass.
 * 4. Normalización por sonoridad de habla activa + limitador con anticipación (sin saturación tanh).
 */

import { getLfTables, sampleLf } from './lfGlottal';
import type { V2Acting, V2Identity } from './performance';
import { makeRng, type V2Plan, type V2Segment } from './planner';

const FR = 1000; // pistas a 1 kHz

interface Targets {
  f: [number, number, number, number, number];
  b: [number, number, number, number, number];
}

type Band = [number, number, number]; // freq, bw, amp
interface FricShape {
  bands: [Band, Band, Band];
  bypass: number;
}

const VOWELS: Record<string, [number, number, number, number, number]> = {
  a: [720, 1300, 2550, 3500, 4500],
  e: [470, 1880, 2580, 3500, 4500],
  i: [290, 2250, 2950, 3600, 4600],
  o: [490, 920, 2480, 3450, 4500],
  u: [320, 780, 2380, 3400, 4500],
};

interface ConsSpec {
  f1: number;
  l2: number;
  k2: number;
  l3: number;
  k3: number;
  b: [number, number, number];
  /** Locus para vocales anteriores (velares). */
  front?: { l2: number; k2: number; l3: number; k3: number };
}

const LAB = { l2: 820, k2: 0.72, l3: 2200, k3: 0.5 };
const DEN = { l2: 1700, k2: 0.38, l3: 2650, k3: 0.35 };
const PAL = { l2: 2150, k2: 0.25, l3: 2900, k3: 0.3 };
const VEL_BACK = { l2: 1250, k2: 0.55, l3: 2300, k3: 0.45 };
const VEL_FRONT = { l2: 2250, k2: 0.5, l3: 2850, k3: 0.4 };
const OBS_B: [number, number, number] = [120, 150, 220];

const CONS: Record<string, ConsSpec> = {
  p: { f1: 250, ...LAB, b: OBS_B },
  b: { f1: 250, ...LAB, b: OBS_B },
  β: { f1: 330, ...LAB, b: [100, 140, 200] },
  m: { f1: 280, ...LAB, b: [110, 300, 400] },
  f: { f1: 300, l2: 1100, k2: 0.6, l3: 2350, k3: 0.5, b: OBS_B },
  t: { f1: 260, ...DEN, b: OBS_B },
  d: { f1: 260, ...DEN, b: OBS_B },
  ð: { f1: 330, ...DEN, b: [100, 140, 200] },
  n: { f1: 280, ...DEN, b: [110, 300, 400] },
  l: { f1: 360, l2: 1500, k2: 0.3, l3: 2700, k3: 0.35, b: [90, 130, 200] },
  s: { f1: 300, ...DEN, b: OBS_B },
  z: { f1: 300, ...DEN, b: [110, 150, 220] },
  ɾ: { f1: 350, l2: 1550, k2: 0.45, l3: 2300, k3: 0.4, b: [100, 150, 220] },
  r: { f1: 380, l2: 1500, k2: 0.25, l3: 2250, k3: 0.35, b: [110, 160, 230] },
  tʃ: { f1: 280, ...PAL, b: OBS_B },
  ʝ: { f1: 280, ...PAL, b: [90, 130, 200] },
  ɲ: { f1: 280, ...PAL, b: [110, 300, 400] },
  j: { f1: 290, l2: 2200, k2: 0.15, l3: 2950, k3: 0.2, b: [70, 110, 170] },
  w: { f1: 320, l2: 760, k2: 0.2, l3: 2300, k3: 0.3, b: [70, 100, 170] },
  k: { f1: 270, ...VEL_BACK, front: VEL_FRONT, b: OBS_B },
  g: { f1: 270, ...VEL_BACK, front: VEL_FRONT, b: OBS_B },
  ɣ: { f1: 330, ...VEL_BACK, front: VEL_FRONT, b: [100, 140, 200] },
  x: { f1: 300, ...VEL_BACK, front: VEL_FRONT, b: OBS_B },
  ŋ: { f1: 280, ...VEL_BACK, front: VEL_FRONT, b: [110, 300, 400] },
};

const NASAL_ZERO: Record<string, number> = { m: 1100, n: 1700, ɲ: 2100, ŋ: 2600 };

function vowelBw(f: [number, number, number, number, number]): [number, number, number, number, number] {
  return [45 + 0.05 * f[0], 50 + 0.025 * f[1], 60 + 0.03 * f[2], 200, 260];
}

function nearestVowel(segs: V2Segment[], i: number): string | null {
  for (let k = i + 1; k < segs.length && k <= i + 3; k++) {
    const s = segs[k]!;
    if (s.cls === 'vowel') return s.sym;
    if (s.cls === 'silence') break;
  }
  for (let k = i - 1; k >= 0 && k >= i - 3; k--) {
    const s = segs[k]!;
    if (s.cls === 'vowel') return s.sym;
    if (s.cls === 'silence') break;
  }
  return null;
}

function computeTargets(segs: V2Segment[], i: number, id: V2Identity, act: V2Acting): Targets {
  const s = segs[i]!;
  const fs = id.formantScale;
  let f: [number, number, number, number, number];
  let b: [number, number, number, number, number];
  if (s.cls === 'vowel' || s.cls === 'silence' || s.cls === 'aspiration') {
    let sym = s.sym;
    if (s.cls !== 'vowel') sym = (nearestVowel(segs, i) ?? 'e') as V2Segment['sym'];
    if (s.event === 'breath') sym = 'e';
    const v = VOWELS[sym as string] ?? VOWELS.e!;
    f = [...v] as typeof f;
    if (s.cls === 'vowel') {
      // Reducción vocálica: átonas y breves se centralizan; la precisión emocional la modifica.
      let cf = s.stressed ? 0.03 : 0.13;
      if (s.dur < 0.055) cf += 0.05;
      cf -= 0.09 * act.precision + 0.25 * (id.vowelPrecision - 1);
      if (s.emphasis) cf -= 0.04;
      cf = Math.max(0, Math.min(0.35, cf));
      f[0] += cf * (500 - f[0]);
      f[1] += cf * (1500 - f[1]);
      f[2] += cf * (2500 - f[2]) * 0.5;
    }
    b = vowelBw(f);
  } else {
    const spec = CONS[s.sym as string] ?? CONS.t!;
    const vSym = nearestVowel(segs, i) ?? 'e';
    const v = VOWELS[vSym]!;
    const loc = spec.front && (vSym === 'i' || vSym === 'e') ? spec.front : spec;
    f = [
      spec.f1,
      loc.l2 + loc.k2 * (v[1] - loc.l2),
      loc.l3 + loc.k3 * (v[2] - loc.l3),
      3500,
      4500,
    ];
    b = [spec.b[0], spec.b[1], spec.b[2], 240, 300];
  }
  // Identidad (tracto no uniforme) + actuación (esfuerzo, sonrisa, laringe)
  const lar = 1 + 0.025 * act.larynx;
  const out: Targets = {
    f: [
      f[0] * fs[0] * lar * (s.cls === 'vowel' ? 1 + 0.12 * act.effort + 0.1 * act.whisper : 1),
      f[1] * fs[1] * lar * (1 + 0.05 * act.smile),
      f[2] * fs[2] * lar * (1 + 0.04 * act.smile),
      f[3] * fs[3] * lar,
      f[4] * fs[4] * lar,
    ],
    b: [
      b[0] * (1 + 0.5 * act.whisper),
      b[1] * (1 + 0.2 * act.whisper),
      b[2],
      b[3],
      b[4],
    ],
  };
  // Separación mínima entre formantes
  for (let k = 1; k < 5; k++) {
    if (out.f[k]! < out.f[k - 1]! + 180) out.f[k] = out.f[k - 1]! + 180;
  }
  return out;
}

function fricShapeFor(sym: string, id: V2Identity, nextV: string | null): FricShape | null {
  const S = id.sibilantHz;
  const k = id.formantScale[1];
  const v = VOWELS[nextV ?? 'a']!;
  switch (sym) {
    case 's':
    case 'z':
      return { bands: [[S, 1500, 1], [S * 1.3, 2000, 0.3], [S * 0.62, 1000, 0.2]], bypass: 0.01 };
    case 'f':
      return { bands: [[1700 * k, 1800, 0.22], [4800, 3200, 0.3], [8500, 3000, 0.3]], bypass: 0.35 };
    case 'x':
      return { bands: [[v[1] * k, 450, 0.75], [v[2] * k, 650, 0.45], [4200, 1500, 0.12]], bypass: 0.02 };
    case 'tʃ':
      return { bands: [[S * 0.53, 800, 1], [S * 0.76, 1300, 0.6], [S * 1.1, 2200, 0.25]], bypass: 0.03 };
    case 'ʝ':
      return { bands: [[2800 * k, 700, 0.6], [3700 * k, 1000, 0.35], [5200, 1800, 0.1]], bypass: 0.02 };
    case 'p':
    case 'b':
      return { bands: [[900 * k, 900, 0.5], [2100 * k, 1600, 0.35], [4000, 2500, 0.2]], bypass: 0.5 };
    case 't':
    case 'd':
      return { bands: [[3900 * k, 1300, 0.9], [5200 * k, 1800, 0.6], [2700 * k, 900, 0.3]], bypass: 0.1 };
    case 'k':
    case 'g': {
      const front = nextV === 'i' || nextV === 'e';
      const c = (front ? 2800 : 1700) * k;
      return { bands: [[c, 550, 1], [c * 1.55, 900, 0.4], [4200, 1800, 0.15]], bypass: 0.05 };
    }
    case 'h':
      return { bands: [[v[1] * k, 600, 0.3], [v[2] * k, 800, 0.25], [4500, 2500, 0.1]], bypass: 0.15 };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Pistas
// ---------------------------------------------------------------------------

class Track {
  readonly data: Float32Array;
  private pts: { t: number; v: number }[] = [];
  constructor(n: number, private readonly init: number) {
    this.data = new Float32Array(n).fill(init);
  }
  key(t: number, v: number): void {
    this.pts.push({ t, v });
  }
  /** Interpolación coseno entre puntos clave ordenados. */
  build(): void {
    const n = this.data.length;
    if (this.pts.length === 0) return;
    this.pts.sort((a, b) => a.t - b.t);
    const p = this.pts;
    let j = 0;
    for (let i = 0; i < n; i++) {
      const t = i / FR;
      while (j + 1 < p.length && p[j + 1]!.t <= t) j++;
      const a = p[j]!;
      if (t <= p[0]!.t) {
        this.data[i] = p[0]!.v;
      } else if (j + 1 >= p.length) {
        this.data[i] = a.v;
      } else {
        const bb = p[j + 1]!;
        const span = Math.max(1e-6, bb.t - a.t);
        const u = Math.min(1, Math.max(0, (t - a.t) / span));
        const w = 0.5 - 0.5 * Math.cos(Math.PI * u);
        this.data[i] = a.v + (bb.v - a.v) * w;
      }
    }
    void this.init;
  }
  /** Suavizado de inercia (one-pole ida y vuelta, fase cero). */
  smooth(tauSec: number): void {
    if (tauSec <= 0) return;
    const a = Math.exp(-1 / (tauSec * FR));
    const d = this.data;
    let y = d[0]!;
    for (let i = 0; i < d.length; i++) {
      y = a * y + (1 - a) * d[i]!;
      d[i] = y;
    }
    y = d[d.length - 1]!;
    for (let i = d.length - 1; i >= 0; i--) {
      y = a * y + (1 - a) * d[i]!;
      d[i] = y;
    }
  }
}

/** Duración física de la transición y su reparto (fracción antes del límite). */
function transitionAt(a: V2Segment, b: V2Segment): { dur: number; before: number } {
  const ca = a.cls;
  const cb = b.cls;
  const isV = (c: string) => c === 'vowel' || c === 'glide';
  const isStop = (c: string) => c === 'plosive_voiceless' || c === 'plosive_voiced' || c === 'affricate';
  if (ca === 'silence' || cb === 'silence') return { dur: 0.001, before: 0.5 };
  if (isV(ca) && isV(cb)) return { dur: ca === 'glide' || cb === 'glide' ? 0.065 : 0.05, before: 0.5 };
  if (isStop(ca) && isV(cb)) return { dur: 0.038, before: 0 };
  if (isV(ca) && isStop(cb)) return { dur: 0.045, before: 1 };
  if (ca === 'fricative' && isV(cb)) return { dur: 0.04, before: 0.05 };
  if (isV(ca) && cb === 'fricative') return { dur: 0.04, before: 0.95 };
  if (ca === 'nasal' || cb === 'nasal') return { dur: 0.032, before: 0.45 };
  if (ca === 'lateral' || cb === 'lateral') return { dur: 0.034, before: 0.5 };
  if (ca === 'tap' || cb === 'tap' || ca === 'trill' || cb === 'trill') return { dur: 0.026, before: 0.5 };
  if (ca === 'approximant' || cb === 'approximant') return { dur: 0.042, before: 0.5 };
  return { dur: 0.022, before: 0.5 };
}

// ---------------------------------------------------------------------------
// Filtros
// ---------------------------------------------------------------------------

/** Resonador Klatt de ganancia DC unitaria. */
class Reson {
  a = 1;
  b = 0;
  c = 0;
  y1 = 0;
  y2 = 0;
  set(f: number, bw: number, sr: number): void {
    const ff = Math.max(60, Math.min(sr * 0.46, f));
    const r = Math.exp((-Math.PI * Math.max(20, bw)) / sr);
    this.c = -(r * r);
    this.b = 2 * r * Math.cos((2 * Math.PI * ff) / sr);
    this.a = 1 - this.b - this.c;
  }
  run(x: number): number {
    const y = this.a * x + this.b * this.y1 + this.c * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** Antiresonador Klatt (cero nasal). */
class AntiReson {
  a = 1;
  b = 0;
  c = 0;
  x1 = 0;
  x2 = 0;
  set(f: number, bw: number, sr: number): void {
    const ff = Math.max(60, Math.min(sr * 0.46, f));
    const r = Math.exp((-Math.PI * Math.max(20, bw)) / sr);
    const c = -(r * r);
    const b = 2 * r * Math.cos((2 * Math.PI * ff) / sr);
    const a = 1 - b - c;
    this.a = 1 / a;
    this.b = -b / a;
    this.c = -c / a;
  }
  run(x: number): number {
    const y = this.a * x + this.b * this.x1 + this.c * this.x2;
    this.x2 = this.x1;
    this.x1 = x;
    return y;
  }
}

/**
 * Corrección de polos superiores (Fant/Klatt): la cascada sólo modela F1-F5; los polos del tracto
 * por encima de F5 elevan 2-6 kHz varios dB. Se aproxima con un shelving alto RBJ fijo por identidad.
 */
class HighShelf {
  b0 = 1;
  b1 = 0;
  b2 = 0;
  a1 = 0;
  a2 = 0;
  x1 = 0;
  x2 = 0;
  y1 = 0;
  y2 = 0;
  set(f: number, gainDb: number, sr: number): void {
    const A = Math.pow(10, gainDb / 40);
    const w = (2 * Math.PI * f) / sr;
    const cs = Math.cos(w);
    const alpha = (Math.sin(w) / 2) * Math.SQRT2 * 0.85;
    const sq = 2 * Math.sqrt(A) * alpha;
    const a0 = A + 1 - (A - 1) * cs + sq;
    this.b0 = (A * (A + 1 + (A - 1) * cs + sq)) / a0;
    this.b1 = (-2 * A * (A - 1 + (A + 1) * cs)) / a0;
    this.b2 = (A * (A + 1 + (A - 1) * cs - sq)) / a0;
    this.a1 = (2 * (A - 1 - (A + 1) * cs)) / a0;
    this.a2 = (A + 1 - (A - 1) * cs - sq) / a0;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** Pasabanda RBJ de ganancia de pico unitaria (rama paralela de fricción). */
class BandPass {
  b0 = 0;
  b2 = 0;
  a1 = 0;
  a2 = 0;
  x1 = 0;
  x2 = 0;
  y1 = 0;
  y2 = 0;
  set(f: number, bw: number, sr: number): void {
    const ff = Math.max(100, Math.min(sr * 0.45, f));
    const w = (2 * Math.PI * ff) / sr;
    const q = Math.max(0.4, ff / Math.max(50, bw));
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    this.b0 = alpha / a0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * Math.cos(w)) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

const dbToLin = (db: number) => (db <= -79 ? 0 : Math.pow(10, db / 20));

// Calibración de niveles relativos (dB respecto a vocal plena)
const LEVEL: Record<string, number> = {
  vowel: 0,
  glide: -2,
  lateral: -5,
  nasal: -6,
  approximant: -7,
  tap: -3,
  trill: -4,
};
const FRIC_LEVEL_DB: Record<string, number> = {
  s: -5,
  z: -14,
  f: -15,
  x: -6,
  tʃ: -4,
  ʝ: -20,
  h: -18,
};
const BURST_DB: Record<string, number> = { p: -20, t: -15, k: -16, b: -30, d: -27, g: -27, tʃ: -16 };
const BURST_DUR: Record<string, number> = { p: 0.005, t: 0.009, k: 0.014, b: 0.003, d: 0.005, g: 0.008 };
const VOT: Record<string, number> = { p: 0.009, t: 0.013, k: 0.024 };
const FRIC_GAIN = 3.2;
/** Ganancia de la corrección de polos superiores (dB por encima de ~2.7 kHz). */
const HPC_GAIN_DB = 9;

export interface RenderResult {
  pcm: Float32Array;
}

export function renderPlanV2(
  plan: V2Plan,
  identity: V2Identity,
  acting: V2Acting,
  opts: { sampleRate: number; seed: number; volume: number }
): RenderResult {
  const sr = opts.sampleRate;
  const segs = plan.segments;
  const totalSec = plan.totalSec;
  const nF = Math.ceil(totalSec * FR) + 3;
  const nS = Math.ceil(totalSec * sr);
  const rng = makeRng(opts.seed ^ 0x9e3779b9);

  const F = [0, 1, 2, 3, 4].map(() => new Track(nF, 500));
  const B = [0, 1, 2, 3, 4].map(() => new Track(nF, 100));
  const AV = new Track(nF, -80); // dB
  const AHx = new Track(nF, -80); // dB (aspiración explícita)
  const AF = new Track(nF, -80); // dB
  const NAS = new Track(nF, 0); // acoplamiento nasal 0..1
  const NZF = new Track(nF, 1700); // frecuencia del cero nasal objetivo
  const RD = new Track(nF, identity.rd);
  const F0 = new Track(nF, 0); // semitonos
  const shapes: { t: number; shape: FricShape }[] = [];

  const targets = segs.map((_, i) => computeTargets(segs, i, identity, acting));
  const baseRd = identity.rd * acting.rdMul;
  const whisper = acting.whisper;

  // --- Formantes y anchos de banda: retenciones + transiciones físicas ---
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]!;
    const prev = segs[i - 1];
    const next = segs[i + 1];
    const tIn = prev ? transitionAt(prev, s) : { dur: 0, before: 0.5 };
    const tOut = next ? transitionAt(s, next) : { dur: 0, before: 0.5 };
    let hs = s.start + tIn.dur * (1 - tIn.before);
    let he = s.start + s.dur - tOut.dur * tOut.before;
    if (s.cls === 'glide') hs = he = s.start + s.dur * 0.5;
    if (hs > he) hs = he = (hs + he) / 2;
    hs = Math.max(s.start, hs);
    he = Math.min(s.start + s.dur, Math.max(hs, he));
    const T = targets[i]!;
    for (let k = 0; k < 5; k++) {
      F[k]!.key(hs, T.f[k]!);
      F[k]!.key(he, T.f[k]!);
      B[k]!.key(hs, T.b[k]!);
      B[k]!.key(he, T.b[k]!);
    }
  }

  // --- Energía, aspiración, fricción, nasalidad, Rd ---
  const segEnd = (s: V2Segment) => s.start + s.dur;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]!;
    const prev = segs[i - 1];
    const next = segs[i + 1];
    const t0 = s.start;
    const t1 = segEnd(s);
    const lvl = (LEVEL[s.cls] ?? 0) + s.ampDb;
    const prevSil = !prev || prev.cls === 'silence';
    const nextSil = !next || next.cls === 'silence';
    const rd = baseRd * s.rdMul;
    // Retardo de inicio de sonoridad tras obstruyentes sordas (VOT / fin de fricción)
    const onsetAt =
      prev && prev.cls === 'plosive_voiceless'
        ? t0 + (VOT[prev.sym] ?? 0.012) + 0.01
        : prev && (prev.cls === 'affricate' || (prev.cls === 'fricative' && prev.sym !== 'z'))
          ? t0 + 0.006
          : t0 + 0.001;

    switch (s.cls) {
      case 'silence':
        AV.key(t0 + Math.min(0.02, s.dur * 0.4), -80);
        AV.key(t1 - Math.min(0.02, s.dur * 0.4), -80);
        break;
      case 'vowel':
      case 'glide':
      case 'lateral':
      case 'approximant':
      case 'nasal': {
        let l = lvl;
        if (s.cls === 'approximant') {
          l += s.sym === 'ð' ? -2 : s.sym === 'ʝ' ? 1 : 0;
          if (s.weak) l -= 9;
        }
        if (s.event === 'sigh') {
          AV.key(t0 + 0.01, -14);
          AV.key(t0 + s.dur * 0.35, -20);
          AV.key(t1, -60);
        } else if (s.event === 'laugh_a') {
          AV.key(t0 + 0.012, l - 3);
          AV.key(t1 - 0.02, l - 6);
          AV.key(t1, -40);
        } else {
          const onset = prevSil ? (acting.hardOnset > 0.3 ? 0.008 : 0.028) : 0;
          if (prevSil) AV.key(t0, -45);
          AV.key(Math.min(t1 - 0.004, Math.max(onsetAt, t0 + onset + 0.001)), l);
          if (nextSil) {
            const decay = Math.min(s.dur * 0.6, 0.06);
            AV.key(t1 - decay, l);
            AV.key(t1, -38);
          } else {
            AV.key(t1 - 0.001, l);
          }
        }
        if (s.sym === 'ʝ') {
          const sh = fricShapeFor('ʝ', identity, nearestVowel(segs, i));
          if (sh) shapes.push({ t: t0, shape: sh });
          AF.key(t0 + s.dur * 0.2, FRIC_LEVEL_DB['ʝ']! + s.ampDb);
          AF.key(t1 - s.dur * 0.2, FRIC_LEVEL_DB['ʝ']! + s.ampDb);
          AF.key(t1, -80);
          AF.key(t0, -80);
        }
        break;
      }
      case 'tap': {
        AV.key(Math.min(onsetAt, t0 + s.dur * 0.3), lvl);
        AV.key(t0 + s.dur * 0.5, lvl - 16);
        AV.key(t1, lvl);
        break;
      }
      case 'trill': {
        const beats = Math.max(2, Math.round(s.dur * 25));
        AV.key(Math.min(onsetAt, t0 + s.dur * 0.2), lvl);
        for (let q = 0; q < beats; q++) {
          const c = t0 + ((q + 0.5) / beats) * s.dur;
          AV.key(c - 0.008, lvl);
          AV.key(c, lvl - 15);
          AV.key(c + 0.008, lvl);
        }
        AV.key(t1, lvl);
        break;
      }
      case 'plosive_voiced': {
        const rel = t1 - (BURST_DUR[s.sym] ?? 0.005);
        if (!prevSil) AV.key(t0 + 0.006, -24 + s.ampDb);
        else AV.key(t0, -80);
        AV.key(rel - 0.004, -26 + s.ampDb);
        AV.key(t1, LEVEL.vowel! - 6 + s.ampDb);
        const sh = fricShapeFor(s.sym, identity, nearestVowel(segs, i));
        if (sh) shapes.push({ t: rel - 0.003, shape: sh });
        AF.key(rel - 0.0008, -80);
        AF.key(rel, (BURST_DB[s.sym] ?? -28) + 4 * acting.precision);
        AF.key(rel + (BURST_DUR[s.sym] ?? 0.005), -80);
        break;
      }
      case 'plosive_voiceless': {
        const rel = t1;
        if (!prevSil) {
          AV.key(t0, -6 + s.ampDb);
          AV.key(t0 + 0.012, -80);
        } else AV.key(t0, -80);
        AV.key(rel + (VOT[s.sym] ?? 0.012) * 0.6, -80);
        AV.key(rel + (VOT[s.sym] ?? 0.012) + 0.008, -2);
        const sh = fricShapeFor(s.sym, identity, nearestVowel(segs, i));
        if (sh) shapes.push({ t: rel - 0.004, shape: sh });
        const bd = BURST_DUR[s.sym] ?? 0.008;
        AF.key(rel - 0.0008, -80);
        AF.key(rel, (BURST_DB[s.sym] ?? -18) + 4 * acting.precision);
        AF.key(rel + bd, -34);
        AF.key(rel + bd + (VOT[s.sym] ?? 0.012), -80);
        AHx.key(rel, -80);
        AHx.key(rel + bd * 0.5, -21);
        AHx.key(rel + bd + (VOT[s.sym] ?? 0.012), -80);
        break;
      }
      case 'fricative': {
        const voiced = s.sym === 'z';
        const sh = fricShapeFor(s.sym, identity, nearestVowel(segs, i));
        if (sh) shapes.push({ t: t0, shape: sh });
        const fl = (FRIC_LEVEL_DB[s.sym] ?? -20) + s.ampDb * 0.6 + 3 * acting.precision;
        const ramp = Math.min(0.016, s.dur * 0.3);
        AF.key(t0, -60);
        AF.key(t0 + ramp, fl);
        AF.key(t1 - ramp, fl - 1.5);
        AF.key(t1, -60);
        if (voiced) {
          AV.key(t0 + 0.004, -9 + s.ampDb);
          AV.key(t1 - 0.004, -9 + s.ampDb);
        } else {
          if (!prevSil) AV.key(t0, -8);
          AV.key(t0 + 0.014, -80);
          AV.key(t1 - 0.008, -80);
        }
        if (s.sym === 'x') {
          AHx.key(t0, -80);
          AHx.key(t0 + ramp, -27 + s.ampDb * 0.6);
          AHx.key(t1 - ramp, -28 + s.ampDb * 0.6);
          AHx.key(t1, -80);
        }
        break;
      }
      case 'affricate': {
        const cl = t0 + s.dur * 0.42;
        if (!prevSil) {
          AV.key(t0, -8);
          AV.key(t0 + 0.012, -80);
        } else AV.key(t0, -80);
        AV.key(t1 - 0.006, -80);
        const sh = fricShapeFor('tʃ', identity, nearestVowel(segs, i));
        if (sh) shapes.push({ t: cl - 0.002, shape: sh });
        const fl = FRIC_LEVEL_DB['tʃ']! + s.ampDb * 0.6 + 3 * acting.precision;
        AF.key(cl - 0.001, -80);
        AF.key(cl + 0.003, fl + 2);
        AF.key(t1 - 0.012, fl - 2);
        AF.key(t1, -70);
        break;
      }
      case 'aspiration': {
        const isBreath = s.event === 'breath';
        const sh = fricShapeFor('h', identity, nearestVowel(segs, i));
        if (sh) shapes.push({ t: t0, shape: sh });
        AV.key(t0, -80);
        AV.key(t1 - 0.002, -80);
        const peak = isBreath ? -30 + s.ampDb : -16;
        AHx.key(t0, -80);
        AHx.key(t0 + s.dur * (isBreath ? 0.55 : 0.25), peak);
        AHx.key(t1, isBreath ? -80 : -24);
        AF.key(t0, -80);
        AF.key(t0 + s.dur * 0.5, (isBreath ? -40 : FRIC_LEVEL_DB.h!) + s.ampDb);
        AF.key(t1, -80);
        break;
      }
      default:
        break;
    }

    // Suspiro: aire espirado sobre la vocal
    if (s.event === 'sigh') {
      AHx.key(t0, -24);
      AHx.key(t0 + s.dur * 0.3, -22);
      AHx.key(t1, -70);
    }

    // Nasalidad: consonante nasal plena + coarticulación en vocales vecinas
    if (s.cls === 'nasal') {
      NAS.key(t0 + 0.004, 1);
      NAS.key(t1 - 0.004, 1);
      NZF.key(t0, NASAL_ZERO[s.sym] ?? 1700);
      NZF.key(t1, NASAL_ZERO[s.sym] ?? 1700);
    } else if (s.cls === 'vowel') {
      const nasBefore = prev?.cls === 'nasal';
      const nasAfter = next?.cls === 'nasal';
      const base = identity.nasality;
      NAS.key(t0 + 0.001, nasBefore ? 0.3 + base : base);
      NAS.key(t0 + s.dur * 0.35, base);
      NAS.key(t0 + s.dur * 0.5, base);
      NAS.key(t1 - 0.001, nasAfter ? 0.4 + base : base);
      NZF.key(t0 + s.dur * 0.2, 470);
      NZF.key(t1 - s.dur * 0.2, 470);
    } else {
      NAS.key(t0 + s.dur * 0.5, s.cls === 'silence' ? 0 : identity.nasality * 0.5);
    }

    // Calidad de voz: más soplada en extremos de voz (inicios/finales) y donde el plan lo pide
    RD.key(t0 + s.dur * 0.5, rd * (nextSil && s.cls === 'vowel' ? 1.06 : 1));
    if (nextSil && (s.cls === 'vowel' || s.cls === 'nasal')) RD.key(t1, rd * 1.45);
    if (prevSil && s.cls === 'vowel') RD.key(t0, acting.hardOnset > 0.3 ? rd * 0.7 : rd * 1.25);
  }

  // --- F0 (semitonos) desde objetivos del planificador + microprosodia ---
  for (const t of plan.f0Targets) F0.key(t.t, t.st);

  for (const tr of [...F, ...B]) {
    tr.build();
    tr.smooth(0.006);
  }
  AV.build();
  AV.smooth(0.0025);
  AHx.build();
  AHx.smooth(0.002);
  AF.build();
  AF.smooth(0.0012);
  NAS.build();
  NAS.smooth(0.008);
  NZF.build();
  NZF.smooth(0.01);
  RD.build();
  RD.smooth(0.03);
  F0.build();

  // Microprosodia: perturbación consonántica y F0 intrínseco vocálico
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]!;
    if (s.cls !== 'vowel') continue;
    const prev = segs[i - 1];
    const i0 = Math.floor(s.start * FR);
    const i1 = Math.min(nF, Math.ceil((s.start + s.dur) * FR));
    const intrinsic = s.sym === 'i' || s.sym === 'u' ? 0.45 : s.sym === 'a' ? -0.25 : 0;
    let pert = 0;
    if (prev && (prev.cls === 'plosive_voiceless' || prev.cls === 'fricative' || prev.cls === 'affricate') && prev.sym !== 'z') pert = 0.9;
    else if (prev && (prev.cls === 'plosive_voiced' || prev.cls === 'nasal')) pert = -0.35;
    for (let f = i0; f < i1; f++) {
      const local = (f - i0) / FR;
      F0.data[f] = F0.data[f]! + intrinsic * 0.6 + pert * Math.exp(-local / 0.03);
    }
  }
  F0.smooth(0.022);

  // Deriva lenta (1/f) + temblor irregular (miedo/nervios) en semitonos
  const drift = new Float32Array(nF);
  {
    let d1 = 0;
    let d2 = 0;
    let tr1 = 0;
    let tr2 = 0;
    const w = (2 * Math.PI * 6.4) / FR;
    const rr = 0.985;
    for (let f = 0; f < nF; f++) {
      d1 += (rng() - 0.5) * 0.06;
      d1 *= 0.9985;
      d2 = d2 * 0.97 + (rng() - 0.5) * 0.12;
      let trem = 0;
      if (acting.tremorSt > 0.01) {
        const x = (rng() - 0.5) * 0.4;
        const y = x + 2 * rr * Math.cos(w) * tr1 - rr * rr * tr2;
        tr2 = tr1;
        tr1 = y;
        trem = y * acting.tremorSt * 0.9;
      }
      drift[f] = Math.max(-0.6, Math.min(0.6, d1 * 0.5 + d2 * 0.5)) + trem;
    }
  }

  // Creak (voz crepitante) al final de frases que terminan bajo
  const creak = new Float32Array(nF);
  for (const sp of plan.phraseSpans) {
    if (sp.creak < 0.12) continue;
    const dur = 0.11 + sp.creak * 0.08;
    const a = Math.max(0, Math.floor((sp.end - dur) * FR));
    const b2 = Math.min(nF, Math.ceil(sp.end * FR));
    for (let f = a; f < b2; f++) {
      const u = (f - a) / Math.max(1, b2 - a);
      creak[f] = Math.max(creak[f]!, sp.creak * Math.min(1, u * 1.6));
    }
  }

  // Forma de fricción por segmento (escalonada)
  shapes.sort((x, y) => x.t - y.t);

  // --- Síntesis por muestra ---
  const lf = getLfTables();
  const lfOut = { dflow: 0, flow: 0 };
  const pcm = new Float32Array(nS);
  const NP = new Reson();
  const NZ = new AntiReson();
  const R = [new Reson(), new Reson(), new Reson(), new Reson(), new Reson()];
  const BP = [new BandPass(), new BandPass(), new BandPass()];
  let shapeIdx = -1;
  let curShape: FricShape | null = null;
  NP.set(270, 100, sr);
  NZ.set(270, 100, sr);
  const HPC = new HighShelf();
  HPC.set(2500 * identity.formantScale[3], HPC_GAIN_DB, sr);

  const f0Ref = identity.f0 * Math.pow(2, acting.registerSt / 12);
  const jitter = identity.jitter * acting.jitterMul;
  const shimmer = identity.shimmer * acting.shimmerMul;
  const aspBase = Math.max(0, identity.aspiration + acting.aspiration);
  const spf = sr / FR;

  let phase = 0;
  let periodScale = 1;
  let ampScale = 1;
  let cycleRd = baseRd;
  let cycleCreak = 0;
  let creakToggle = 1;
  let hpX = 0;
  let hpY = 0;
  let tiltY = 0;
  const gauss = () => (rng() + rng() + rng() - 1.5) * 1.15;

  let fi = 0;
  let fr = 0;
  const lerp = (arr: Float32Array) => arr[fi]! + (arr[fi + 1]! - arr[fi]!) * fr;
  for (let n = 0; n < nS; n++) {
    const fpos = n / spf;
    fi = Math.min(nF - 2, Math.floor(fpos));
    fr = fpos - fi;

    if (n % 8 === 0) {
      const f1 = lerp(F[0]!.data);
      const rdNow = lerp(RD.data);
      // Pérdidas glotales: voz soplada y voces agudas ensanchan B1
      const b1 = lerp(B[0]!.data) * (1 + 0.32 * Math.max(0, rdNow - 1)) + 0.1 * Math.max(0, f0Ref - 140);
      R[0]!.set(f1, b1, sr);
      for (let k = 1; k < 5; k++) R[k]!.set(lerp(F[k]!.data), lerp(B[k]!.data), sr);
      const nas = Math.max(0, Math.min(1, lerp(NAS.data)));
      const nzTarget = lerp(NZF.data);
      NZ.set(270 + nas * (nzTarget - 270), 100 + nas * 80, sr);
      NP.set(270, 100, sr);
      const tNow = n / sr;
      while (shapeIdx + 1 < shapes.length && shapes[shapeIdx + 1]!.t <= tNow) {
        shapeIdx++;
        curShape = shapes[shapeIdx]!.shape;
        for (let k = 0; k < 3; k++) BP[k]!.set(curShape.bands[k]![0], curShape.bands[k]![1], sr);
      }
    }

    const avDb = lerp(AV.data);
    const av = dbToLin(avDb);
    const creakNow = creak[fi]!;
    let f0 = f0Ref * Math.pow(2, (lerp(F0.data) + drift[fi]!) / 12);
    if (cycleCreak > 0.05) f0 *= 1 - 0.32 * cycleCreak;
    f0 = Math.max(45, Math.min(800, f0));

    phase += (f0 / sr) / periodScale;
    if (phase >= 1) {
      phase -= 1;
      // Nuevo ciclo glotal: jitter, shimmer, creak y Rd se deciden por ciclo
      periodScale = 1 + Math.max(-0.04, Math.min(0.04, jitter * gauss()));
      ampScale = 1 + Math.max(-0.25, Math.min(0.25, shimmer * gauss()));
      cycleCreak = creakNow;
      if (cycleCreak > 0.05) {
        creakToggle = -creakToggle;
        periodScale *= 1 + cycleCreak * (0.18 * creakToggle + 0.12 * gauss());
        ampScale *= 1 - cycleCreak * (0.3 + 0.25 * rng());
      }
      cycleRd = Math.max(0.3, Math.min(2.9, lerp(RD.data) * (1 - 0.35 * cycleCreak)));
    }

    let voiced = 0;
    let flow = 0;
    if (av > 1e-5) {
      sampleLf(lf, cycleRd, phase, lfOut);
      voiced = lfOut.dflow * av * ampScale;
      flow = lfOut.flow;
    }
    const noise1 = gauss();
    const noise2 = gauss();

    // Aspiración: ligada a la voz (pulsada por el flujo glotal) + aspiración explícita
    const ahx = dbToLin(lerp(AHx.data));
    const aspVoiced = av * (aspBase + whisper * 0.9) * (av > 1e-4 ? 0.35 + 1.3 * flow : 1);
    const asp = noise1 * (aspVoiced * 1.6 + ahx * 2.2);
    let exc = voiced * (1 - whisper) + asp;
    // Inclinación espectral adicional para voces suaves/sopladas
    const tilt = Math.min(0.55, Math.max(0, (cycleRd - 1.2) * 0.25));
    tiltY = tiltY * tilt + exc * (1 - tilt);
    exc = tiltY;

    let y = NP.run(exc);
    y = NZ.run(y);
    for (let k = 0; k < 5; k++) y = R[k]!.run(y);
    y = HPC.run(y);

    const af = dbToLin(lerp(AF.data));
    if (af > 1e-5 && curShape) {
      const voicedMod = av > 0.05 ? 0.55 + 0.7 * flow : 1;
      const src = noise2 * af * voicedMod * FRIC_GAIN;
      y +=
        BP[0]!.run(src) * curShape.bands[0]![2] +
        BP[1]!.run(src) * curShape.bands[1]![2] +
        BP[2]!.run(src) * curShape.bands[2]![2] +
        src * curShape.bypass;
    } else if (curShape) {
      // mantiene los filtros en estado estable
      BP[0]!.run(0);
      BP[1]!.run(0);
      BP[2]!.run(0);
    }

    // Bloqueo DC (~45 Hz)
    const hp = y - hpX + 0.988 * hpY;
    hpX = y;
    hpY = hp;
    pcm[n] = hp;
  }

  normalizeLoudness(pcm, sr, identity.loudnessDb + acting.loudnessDb, opts.volume);
  return { pcm };
}

/**
 * Normaliza la sonoridad de habla activa (no el pico) para que las emociones conserven su
 * diferencia de intensidad (susurro < neutro < grito), y limita picos con anticipación.
 */
function normalizeLoudness(pcm: Float32Array, sr: number, loudnessDb: number, volume: number): void {
  const win = Math.floor(sr * 0.02);
  const energies: number[] = [];
  for (let i = 0; i + win <= pcm.length; i += win) {
    let e = 0;
    for (let k = i; k < i + win; k++) e += pcm[k]! * pcm[k]!;
    energies.push(e / win);
  }
  const maxE = Math.max(1e-12, ...energies);
  const active = energies.filter((e) => e > maxE * 0.02);
  const meanE = active.length > 0 ? active.reduce((a, b) => a + b, 0) / active.length : maxE;
  const rms = Math.sqrt(meanE);
  const target = 0.125 * Math.pow(10, Math.max(-14, Math.min(8, loudnessDb)) / 20) * Math.max(0.2, Math.min(1.5, volume));
  const gain = rms > 1e-9 ? target / rms : 1;
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * gain;

  // Limitador con anticipación (3 ms) y liberación suave (60 ms)
  const ceiling = 0.92;
  const look = Math.floor(sr * 0.003);
  const rel = Math.exp(-1 / (sr * 0.06));
  const env = new Float32Array(pcm.length);
  // Pico en ventana deslizante hacia adelante
  for (let i = pcm.length - 1, m = 0, cnt = 0; i >= 0; i--) {
    const a = Math.abs(pcm[i]!);
    if (a >= m || cnt > look) {
      m = a;
      cnt = 0;
    } else {
      cnt++;
    }
    env[i] = m;
  }
  const att = Math.exp(-1 / (sr * 0.0012));
  let g = 1;
  for (let i = 0; i < pcm.length; i++) {
    const need = env[i]! > ceiling ? ceiling / env[i]! : 1;
    g = need < g ? g * att + need * (1 - att) : g * rel + need * (1 - rel);
    pcm[i] = Math.max(-0.97, Math.min(0.97, pcm[i]! * g));
  }
  // Fundidos de seguridad de 4 ms en extremos
  const fade = Math.min(pcm.length >> 1, Math.floor(sr * 0.004));
  for (let i = 0; i < fade; i++) {
    const w = i / fade;
    pcm[i] = pcm[i]! * w;
    pcm[pcm.length - 1 - i] = pcm[pcm.length - 1 - i]! * w;
  }
}
