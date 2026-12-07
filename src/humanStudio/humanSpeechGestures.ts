/**
 * HP2.2 — Gestos de habla planificados (cuerpo en conversación).
 *
 * Antes los gestos eran una oscilación senoidal mezclada al ~40 % con el brazo colgante: la mano nunca salía de la
 * cadera. Aquí el gesto se PLANIFICA desde el habla real (cues de visemas con sus tónicas):
 *   1. La línea se divide en frases (pausas internas > 0.22 s o frases demasiado largas).
 *   2. Cada frase recibe (o no) una unidad de gesto con un tipo: golpe, presentar (palma arriba), precisión
 *      (pinza pulgar-índice), forma (dos manos enfrentadas), pecho (autorreferencia) o palmas arriba (pregunta).
 *   3. Fases de McNeill: preparación → golpe alineado ~100 ms ANTES de la primera tónica → sostén con golpes de batuta
 *      en cada tónica → retracción (o coarticulación directa hacia el gesto siguiente si llega pronto).
 * Todo es determinista (semilla) y continuo en el tiempo; las posiciones están en el marco «torso» del cuerpo de pie
 * (pelvis en (0, hipY, 0)), como los ArmTarget de humanConversationBody.
 */
import type { Vec3Tuple } from './humanIK';
import type { HumanComputedProportions, HumanFingerPose, HumanHandPoseId } from './humanTypes';
import { hash01, evaluateSpeechProsody, type SpeechProsodyCueLike } from './humanFacePerformance';

export type SpeechGestureKind = 'golpe' | 'presentar' | 'precision' | 'forma' | 'pecho' | 'palmas_arriba';

export interface SpeechGestureUnit {
  kind: SpeechGestureKind;
  /** Manos que participan. */
  hands: 'dom' | 'both';
  prepStart: number;
  /** Instante en que el golpe alcanza su posición (≈100 ms antes de la primera tónica de la frase). */
  strokeT: number;
  /** Fin del sostén (fin de la frase + 0.15 s). */
  holdEnd: number;
  /** Fin de la retracción si no coarticula con la siguiente unidad. */
  retractEnd: number;
  /** Amplitud 0..1 (frases más enfáticas/largas, más amplitud). */
  amp: number;
  k: number;
}

export interface SpeechGesturePlanOptions {
  seed: number;
  /** 0..1 — tamaño de los gestos del temperamento. */
  gestureScale: number;
  energy: number;
  warmth: number;
  nervousness: number;
  question?: boolean;
}

export interface SpeechPhrase {
  start: number;
  end: number;
  accents: number[];
}

/** Divide la línea en frases por pausas internas; las frases > 2.4 s se parten en su pausa más larga. */
export function segmentSpeechPhrases(cues: readonly SpeechProsodyCueLike[]): SpeechPhrase[] {
  const sorted = [...cues].sort((a, b) => a.startSec - b.startSec);
  const out: SpeechPhrase[] = [];
  let cur: { start: number; end: number; idx: number[] } | null = null;
  sorted.forEach((c, i) => {
    if (!cur || c.startSec - cur.end > 0.22) {
      if (cur) out.push(toPhrase(cur, sorted));
      cur = { start: c.startSec, end: c.endSec, idx: [i] };
    } else {
      cur.end = Math.max(cur.end, c.endSec);
      cur.idx.push(i);
    }
  });
  if (cur) out.push(toPhrase(cur, sorted));
  // Partir frases largas por la mayor separación entre cues (respiración corta / límite sintáctico probable)
  const res: SpeechPhrase[] = [];
  const split = (ph: SpeechPhrase, depth: number) => {
    if (ph.end - ph.start <= 2.4 || depth > 3) return void res.push(ph);
    const inside = sorted.filter((c) => c.startSec >= ph.start && c.endSec <= ph.end + 1e-6);
    let best = -1;
    let bestGap = -Infinity;
    for (let i = 1; i < inside.length; i++) {
      const at = inside[i]!.startSec;
      if (at - ph.start < 0.8 || ph.end - at < 0.8) continue;
      const gap = at - inside[i - 1]!.endSec;
      if (gap > bestGap) {
        bestGap = gap;
        best = i;
      }
    }
    if (best < 0) return void res.push(ph);
    const at = inside[best]!.startSec;
    const a: SpeechPhrase = { start: ph.start, end: inside[best - 1]!.endSec, accents: ph.accents.filter((x) => x < at) };
    const b: SpeechPhrase = { start: at, end: ph.end, accents: ph.accents.filter((x) => x >= at) };
    split(a, depth + 1);
    split(b, depth + 1);
  };
  for (const ph of out) split(ph, 0);
  return res;
}

function toPhrase(cur: { start: number; end: number; idx: number[] }, sorted: readonly SpeechProsodyCueLike[]): SpeechPhrase {
  const accents = cur.idx.map((i) => sorted[i]!).filter((c) => (c.strength ?? 0) >= 0.9).map((c) => c.startSec);
  return { start: cur.start, end: cur.end, accents };
}

const KIND_ORDER: SpeechGestureKind[] = ['golpe', 'presentar', 'precision', 'forma', 'pecho'];
const PALM_UP = new Set<SpeechGestureKind>(['presentar', 'palmas_arriba']);

/** Plan de unidades de gesto para una línea (determinista). */
export function planSpeechGestures(cues: readonly SpeechProsodyCueLike[], o: SpeechGesturePlanOptions): SpeechGestureUnit[] {
  const phrases = segmentSpeechPhrases(cues);
  const g = clamp01(o.gestureScale * (0.55 + o.energy * 0.45));
  // Sal por línea: la misma semilla de personaje no debe repetir el mismo primer gesto en todas sus líneas
  const lineEnd = cues.reduce((m, c) => Math.max(m, c.endSec), 0);
  const salt = cues.length * 7 + Math.round(lineEnd * 100);
  const units: SpeechGestureUnit[] = [];
  let prevKind: SpeechGestureKind | null = null;
  phrases.forEach((ph, i) => {
    const len = ph.end - ph.start;
    const last = i === phrases.length - 1;
    const h = (n: number) => hash01(o.seed + salt, i * 13 + n);
    // Frases muy cortas: sin gesto propio (salvo una línea de una sola frase corta: golpe pequeño)
    if (len < 0.45 && phrases.length > 1) return;
    const rate = 0.5 + 0.45 * g + (ph.accents.length >= 2 ? 0.15 : 0);
    const closesQuestion = !!o.question && last && len >= 0.45;
    if (i > 0 && !closesQuestion && h(1) > rate) return;
    let kind: SpeechGestureKind;
    if (closesQuestion) kind = 'palmas_arriba';
    else {
      // Pesos por temperamento: la calidez presenta (palma arriba), la energía golpea, la calma precisa
      const wts: Record<SpeechGestureKind, number> = {
        golpe: 0.32 + o.energy * 0.2,
        presentar: 0.2 + o.warmth * 0.2,
        precision: 0.12 + (1 - o.nervousness) * 0.12,
        forma: 0.1 + g * 0.1,
        pecho: i > 0 ? 0.08 + o.nervousness * 0.08 : 0,
        palmas_arriba: 0,
      };
      if (prevKind) wts[prevKind] *= 0.35; // evitar repetir el mismo gesto en frases seguidas
      let sum = 0;
      for (const k of KIND_ORDER) sum += wts[k];
      let r = h(2) * sum;
      kind = 'golpe';
      for (const k of KIND_ORDER) {
        r -= wts[k];
        if (r <= 0) {
          kind = k;
          break;
        }
      }
    }
    const hands: 'dom' | 'both' =
      kind === 'forma' || kind === 'palmas_arriba' ? 'both' : kind === 'presentar' && h(3) < 0.25 + 0.3 * g ? 'both' : 'dom';
    const firstAccent = ph.accents.length ? ph.accents[0]! : ph.start + Math.min(0.25, len * 0.4);
    // La preparación dura al menos ~0.3 s (un brazo no llega al espacio de gesto en 180 ms)
    const strokeT = Math.max(0.3, firstAccent - 0.1);
    const prepStart = Math.max(0, strokeT - 0.42);
    const holdEnd = ph.end + 0.15;
    const amp =
      clamp01(0.55 + 0.15 * Math.min(3, ph.accents.length) + 0.1 * Math.min(1, len / 2)) * (0.75 + 0.25 * h(4)) * (len < 0.6 ? 0.7 : 1);
    units.push({ kind, hands, prepStart, strokeT, holdEnd, retractEnd: holdEnd + 0.45, amp, k: i });
    prevKind = kind;
  });
  // Coarticulación: si la unidad siguiente empieza a prepararse antes de que esta se haya retirado, se pasa de una
  // a otra directamente (la retracción de esta ocupa la ventana de preparación de la siguiente).
  for (let i = 0; i + 1 < units.length; i++) {
    const a = units[i]!;
    const b = units[i + 1]!;
    if (b.prepStart < a.holdEnd + 0.7) {
      // Voltear la palma (arriba ↔ abajo) es media vuelta de antebrazo: necesita una transición más larga
      const flip = PALM_UP.has(a.kind) !== PALM_UP.has(b.kind);
      b.prepStart = Math.max(a.strokeT + 0.1, Math.min(b.prepStart, b.strokeT - (flip ? 0.6 : 0.3)));
      a.holdEnd = Math.min(a.holdEnd, b.prepStart);
      a.retractEnd = b.strokeT;
    }
  }
  return units;
}

export interface SpeechGestureArm {
  weight: number;
  /** Centro de la palma (marco torso del cuerpo de pie). */
  ik: Vec3Tuple;
  palmFacing: Vec3Tuple;
  fingers: Partial<HumanFingerPose>;
  pose: HumanHandPoseId;
  /** Dirección preferida del codo (mezclada entre gestos para que no salte). */
  pole: [number, number, number];
}

export interface SpeechGestureFrame {
  L: SpeechGestureArm | null;
  R: SpeechGestureArm | null;
  /** Tónica actual 0..1 (para acompañar con torso). */
  accent: number;
  /** 0..1 cuánto gesto hay en curso (suma de pesos, saturada). */
  activity: number;
  kind: SpeechGestureKind | null;
}

const FINGERS: Record<SpeechGestureKind | 'juntas', Partial<HumanFingerPose>> = {
  golpe: { thumb: 0.24, index: 0.14, middle: 0.2, ring: 0.27, pinky: 0.33, spread: 0.24 },
  presentar: { thumb: 0.1, index: 0.06, middle: 0.08, ring: 0.12, pinky: 0.17, spread: 0.42 },
  precision: { thumb: 0.56, index: 0.62, middle: 0.3, ring: 0.42, pinky: 0.5, spread: 0.16 },
  forma: { thumb: 0.18, index: 0.12, middle: 0.14, ring: 0.18, pinky: 0.22, spread: 0.3 },
  pecho: { thumb: 0.2, index: 0.08, middle: 0.08, ring: 0.1, pinky: 0.14, spread: 0.1 },
  palmas_arriba: { thumb: 0.1, index: 0.05, middle: 0.07, ring: 0.1, pinky: 0.14, spread: 0.46 },
  juntas: { thumb: 0.42, index: 0.46, middle: 0.52, ring: 0.56, pinky: 0.6, spread: 0.08 },
};

interface Pose6 {
  p: [number, number, number];
  n: [number, number, number];
}

/** Codo algo separado del torso al gesticular (x se multiplica por el lado, como en ArmTarget.pole). */
const POLES: Record<SpeechGestureKind | 'juntas', [number, number, number]> = {
  golpe: [0.78, -0.58, -0.22],
  presentar: [0.72, -0.64, -0.2],
  precision: [0.7, -0.66, -0.22],
  forma: [0.8, -0.56, -0.18],
  pecho: [0.9, -0.42, 0.05],
  palmas_arriba: [0.75, -0.62, -0.2],
  juntas: [0.5, -0.8, -0.35],
};

/** Posición/normal de palma de cada tipo para el lado `sg` (+1 izq., −1 der.), con el golpe de batuta `a` (0..1). */
function kindPose(kind: SpeechGestureKind | 'juntas', sg: number, a: number, amp: number, g: number, P: HumanComputedProportions): Pose6 {
  const H = P.shoulderY - P.hipY;
  const front = P.chestD * 0.5;
  const s = (0.6 + 0.6 * g) * amp; // escala del golpe
  const up = 0.82 + 0.18 * g; // altura del espacio de gesto según tamaño
  switch (kind) {
    case 'golpe':
      return {
        p: [sg * 0.16, P.hipY + H * 0.6 * up - 0.05 * a * s, front + 0.2 + 0.02 * a * s],
        n: [-sg * (0.55 - 0.15 * a), -0.75 - 0.2 * a, 0.1 - 0.15 * a],
      };
    case 'presentar':
      return {
        p: [sg * (0.17 + 0.025 * a * s), P.hipY + H * 0.55 * up + 0.01 * a * s, front + 0.24 + 0.03 * a * s],
        n: [-sg * 0.25, 0.9, 0.3],
      };
    case 'precision':
      return {
        p: [sg * 0.13, P.hipY + H * 0.68 * up - 0.03 * a * s, front + 0.2 + 0.025 * a * s],
        n: [-sg * 0.9, -0.1, 0.25],
      };
    case 'forma':
      return {
        p: [sg * (0.13 + 0.025 * a * s), P.hipY + H * 0.6 * up, front + 0.22],
        n: [-sg, 0, 0.1],
      };
    case 'pecho':
      return {
        p: [sg * 0.05, P.hipY + H * 0.74, front + 0.085 - 0.012 * a * s],
        n: [-sg * 0.3, 0, -0.95],
      };
    case 'palmas_arriba':
      return {
        p: [sg * (0.21 + 0.02 * a * s), P.hipY + H * 0.5 * up + 0.025 * a * s, front + 0.19],
        n: [sg * 0.35, 0.9, 0.15],
      };
    case 'juntas':
      return { p: [sg * 0.05, P.hipY + 0.07, front + 0.12], n: [-sg, 0.1, 0.15] };
  }
}

/**
 * Evalúa el gesto en `t` (segundos desde el inicio de la línea). Sigue siendo válido poco después de que la línea
 * termina (retracción suave), por eso el llamador puede seguir pasando la última línea ~0.9 s tras su fin.
 */
export function evaluateSpeechGestures(params: {
  plan: readonly SpeechGestureUnit[];
  cues: readonly SpeechProsodyCueLike[];
  t: number;
  props: HumanComputedProportions;
  options: SpeechGesturePlanOptions;
  dominant: 'L' | 'R';
  /** Mientras habla y no gesticula: manos juntas al frente (nervios). 0 = brazos colgando. */
  restHandsTogether?: number;
}): SpeechGestureFrame {
  const { plan, t, props: P, options: o } = params;
  const g = clamp01(o.gestureScale * (0.55 + o.energy * 0.45));
  const accent = evaluateSpeechProsody(params.cues, t, { seed: o.seed }).accent;
  const acc: Record<'L' | 'R', { w: number; p: number[]; n: number[]; e: number[]; f: Partial<Record<keyof HumanFingerPose, number>>; best: number; kind: SpeechGestureKind | null }> = {
    L: { w: 0, p: [0, 0, 0], n: [0, 0, 0], e: [0, 0, 0], f: {}, best: 0, kind: null },
    R: { w: 0, p: [0, 0, 0], n: [0, 0, 0], e: [0, 0, 0], f: {}, best: 0, kind: null },
  };
  let activity = 0;
  let mainKind: SpeechGestureKind | null = null;
  let mainW = 0;
  for (const u of plan) {
    if (t < u.prepStart || t > u.retractEnd) continue;
    const rise = smooth((t - u.prepStart) / Math.max(0.05, u.strokeT - u.prepStart));
    const fall = 1 - smooth((t - u.holdEnd) / Math.max(0.05, u.retractEnd - u.holdEnd));
    const w = rise * fall;
    if (w <= 1e-4) continue;
    // El golpe de batuta solo actúa una vez alcanzado el espacio de gesto
    const a = accent * smooth((t - u.strokeT + 0.05) / 0.1);
    // Deriva lenta durante el sostén: la mano no se congela
    const drift = [Math.sin(t * 1.3 + u.k * 2.1) * 0.008, Math.sin(t * 1.7 + u.k * 1.3) * 0.006, Math.sin(t * 1.1 + u.k) * 0.006];
    const sides: ('L' | 'R')[] = u.hands === 'both' ? ['L', 'R'] : [params.dominant];
    for (const s of sides) {
      const sg = s === 'L' ? 1 : -1;
      const isDom = s === params.dominant;
      const amp = u.amp * (isDom ? 1 : 0.8);
      const pose = kindPose(u.kind, sg, a, amp, g, P);
      const A = acc[s];
      const ws = w * (isDom ? 1 : 0.92);
      for (let k = 0; k < 3; k++) {
        A.p[k]! += (pose.p[k]! + drift[k]! * (isDom ? 1 : -0.8)) * ws;
        A.n[k]! += pose.n[k]! * ws;
        A.e[k]! += POLES[u.kind][k]! * ws;
      }
      for (const key of Object.keys(FINGERS[u.kind]) as (keyof HumanFingerPose)[]) A.f[key] = (A.f[key] ?? 0) + FINGERS[u.kind][key]! * ws;
      A.w += ws;
      if (ws > A.best) {
        A.best = ws;
        A.kind = u.kind;
      }
    }
    activity = Math.max(activity, w);
    if (w > mainW) {
      mainW = w;
      mainKind = u.kind;
    }
  }
  // Reposo con manos juntas: entra y sale con suavidad respecto a la línea (sin saltos al empezar/terminar el turno)
  const lineEnd = params.cues.reduce((m, c) => Math.max(m, c.endSec), 0);
  const rest = clamp01(params.restHandsTogether ?? 0) * smooth(t / 0.45) * (1 - smooth((t - lineEnd - 0.05) / 0.5));
  const out: SpeechGestureFrame = { L: null, R: null, accent, activity, kind: mainKind };
  for (const s of ['L', 'R'] as const) {
    const A = acc[s];
    const sg = s === 'L' ? 1 : -1;
    // Reposo con manos juntas: ocupa lo que el gesto deja libre
    const wr = rest * (1 - Math.min(1, A.w));
    if (wr > 1e-4) {
      const pose = kindPose('juntas', sg, 0, 1, g, P);
      for (let k = 0; k < 3; k++) {
        A.p[k]! += pose.p[k]! * wr;
        A.n[k]! += pose.n[k]! * wr;
        A.e[k]! += POLES.juntas[k]! * wr;
      }
      for (const key of Object.keys(FINGERS.juntas) as (keyof HumanFingerPose)[]) A.f[key] = (A.f[key] ?? 0) + FINGERS.juntas[key]! * wr;
      A.w += wr;
    }
    if (A.w < 1e-3) continue;
    const inv = 1 / A.w;
    // Normales opuestas (palma arriba → palma abajo) se anulan en la suma y la dirección giraría de golpe: el camino
    // pasa por la palma mirando a la línea media (pronación/supinación natural), de forma continua.
    const nLen = Math.hypot(A.n[0]!, A.n[1]!, A.n[2]!);
    const deficit = Math.max(0, 0.95 * A.w - nLen);
    A.n[0]! += -sg * deficit;
    A.n[2]! += 0.15 * deficit;
    const nl = Math.hypot(A.n[0]!, A.n[1]!, A.n[2]!) || 1;
    const fingers: Partial<HumanFingerPose> = {};
    for (const key of Object.keys(A.f) as (keyof HumanFingerPose)[]) fingers[key] = A.f[key]! * inv;
    const kind = A.kind;
    out[s] = {
      weight: Math.min(1, A.w),
      ik: { x: A.p[0]! * inv, y: A.p[1]! * inv, z: A.p[2]! * inv },
      palmFacing: { x: A.n[0]! / nl, y: A.n[1]! / nl, z: A.n[2]! / nl },
      fingers,
      pole: [A.e[0]! * inv, A.e[1]! * inv, A.e[2]! * inv],
      pose: kind === 'precision' ? 'agarre_pequeno' : kind === null ? 'relajada' : 'abierta',
    };
  }
  return out;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}
