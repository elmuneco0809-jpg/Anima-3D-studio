/**
 * HUMAN PRESENCE 2.1 — Actuación facial procedural y DETERMINISTA (mismo resultado al reproducir, al saltar
 * en la línea de tiempo y al exportar video).
 *
 *  - Parpadeo natural: intervalos irregulares (≈1.5–6 s), cierre rápido / apertura lenta, parpadeos dobles,
 *    parpadeos asociados a cambios de mirada.
 *  - Sacadas: microsaltos de mirada rápidos (≈40 ms) entre fijaciones de duración variable (no una senoide).
 *  - Desvío de mirada al pensar/hablar y regreso al contacto visual.
 *  - Escucha activa: asentimientos pequeños, cejas y microsonrisas.
 *  - Coarticulación de visemas: mezcla del visema actual con el siguiente (anticipación) y el anterior.
 */
import type { HumanVisemeId } from './humanTypes';

/** Hash determinista 0..1 a partir de semilla y entero. */
export function hash01(seed: number, k: number): number {
  let h = Math.imul((k | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.floor(seed * 1000) | 0, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Forma de un parpadeo real: cierre ≈75 ms, cerrado ≈35 ms, apertura ≈160 ms. */
export function blinkShape(local: number, scale = 1): number {
  const close = 0.075 * scale;
  const hold = 0.035 * scale;
  const open = 0.16 * scale;
  if (local < 0 || local > close + hold + open) return 0;
  if (local < close) return smooth(local / close);
  if (local < close + hold) return 1;
  return 1 - smooth((local - close - hold) / open);
}

export interface NaturalBlinkOptions {
  /** Ranura media entre parpadeos (s). Nervios → menor; concentración → mayor. */
  slotSec?: number;
  /** Probabilidad de parpadeo doble. */
  doubleChance?: number;
  /** Probabilidad de un parpadeo extra dentro de la ranura. */
  extraChance?: number;
}

/** Peso de parpadeo 0..1 en el tiempo t (determinista por semilla). */
export function evaluateNaturalBlink(t: number, seed: number, opts: NaturalBlinkOptions = {}): number {
  const slot = Math.max(1.2, opts.slotSec ?? 3.4);
  const dbl = opts.doubleChance ?? 0.16;
  const extra = opts.extraChance ?? 0.22;
  const k0 = Math.floor(t / slot);
  let w = 0;
  for (let k = k0 - 1; k <= k0; k++) {
    const base = k * slot;
    const o1 = base + 0.25 + hash01(seed, k * 7 + 1) * (slot - 0.6);
    w = Math.max(w, blinkShape(t - o1));
    if (hash01(seed, k * 7 + 2) < dbl) w = Math.max(w, blinkShape(t - (o1 + 0.3), 0.9));
    if (hash01(seed, k * 7 + 3) < extra) {
      const o2 = base + 0.2 + hash01(seed, k * 7 + 4) * (slot - 0.5);
      if (Math.abs(o2 - o1) > 0.6) w = Math.max(w, blinkShape(t - o2));
    }
  }
  return w;
}

export interface GazeOffset {
  yawDeg: number;
  pitchDeg: number;
}

/**
 * Sacadas pequeñas entre puntos de fijación (p. ej. ojos ↔ boca del interlocutor). Duración de fijación
 * 0.3–1.4 s, transición ≈45 ms.
 */
export function evaluateSaccades(t: number, seed: number, amplitudeDeg = 1.6): GazeOffset {
  // Recorre fijaciones desde un ancla para poder evaluar cualquier t sin estado.
  const anchor = Math.floor(t / 8) * 8;
  let start = anchor;
  let k = Math.floor(anchor * 3);
  let prev = { yawDeg: 0, pitchDeg: 0 };
  let cur = { yawDeg: 0, pitchDeg: 0 };
  for (let guard = 0; guard < 64; guard++) {
    const dur = 0.3 + hash01(seed, k * 3 + 11) * 1.1;
    prev = cur;
    cur = {
      yawDeg: (hash01(seed, k * 3 + 12) - 0.5) * 2 * amplitudeDeg,
      // Escaneo típico rostro: ojos ↔ boca (más abajo que arriba).
      pitchDeg: (hash01(seed, k * 3 + 13) - 0.35) * 1.4 * amplitudeDeg,
    };
    if (t < start + dur) {
      const f = smooth((t - start) / 0.045);
      return {
        yawDeg: prev.yawDeg + (cur.yawDeg - prev.yawDeg) * f,
        pitchDeg: prev.pitchDeg + (cur.pitchDeg - prev.pitchDeg) * f,
      };
    }
    start += dur;
    k++;
  }
  return cur;
}

/**
 * Desvío de mirada al formular una idea (mientras se habla) y regreso al contacto visual. Devuelve un peso
 * 0..1 y una dirección (abajo-lateral) estable por episodio.
 */
export function evaluateThinkingAversion(
  t: number,
  seed: number,
  speaking: boolean,
  rate = 0.22
): { weight: number; yawDeg: number; pitchDeg: number } {
  if (!speaking) return { weight: 0, yawDeg: 0, pitchDeg: 0 };
  const slot = 2.6;
  const k = Math.floor(t / slot);
  if (hash01(seed, k * 5 + 21) > rate * 2.2) return { weight: 0, yawDeg: 0, pitchDeg: 0 };
  const startOff = 0.2 + hash01(seed, k * 5 + 22) * 1.0;
  const dur = 0.55 + hash01(seed, k * 5 + 23) * 0.6;
  const local = t - k * slot - startOff;
  if (local < 0 || local > dur) return { weight: 0, yawDeg: 0, pitchDeg: 0 };
  const w = Math.min(smooth(local / 0.09), 1 - smooth((local - dur + 0.18) / 0.18));
  const side = hash01(seed, k * 5 + 24) < 0.5 ? -1 : 1;
  return { weight: w, yawDeg: side * (7 + hash01(seed, k * 5 + 25) * 7), pitchDeg: 5 + hash01(seed, k * 5 + 26) * 6 };
}

/** Asentimientos de escucha activa (pequeños, irregulares) → rotación de cabeza en rad. */
export function evaluateListeningNods(t: number, seed: number, intensity = 1): number {
  const slot = 2.1;
  const k = Math.floor(t / slot);
  let nod = 0;
  for (let j = k - 1; j <= k; j++) {
    if (hash01(seed, j * 9 + 31) > 0.55) continue;
    const at = j * slot + 0.3 + hash01(seed, j * 9 + 32) * 1.2;
    const local = t - at;
    if (local < 0 || local > 0.75) continue;
    // Bajada rápida, subida suave; a veces doble asentimiento.
    const dbl = hash01(seed, j * 9 + 33) < 0.35;
    const env = Math.sin(Math.min(1, local / 0.75) * Math.PI);
    const osc = dbl ? Math.abs(Math.sin(local * Math.PI * 2.7)) : Math.sin(Math.min(1, local / 0.75) * Math.PI);
    nod = Math.max(nod, env * osc * 0.085 * intensity);
  }
  return nod;
}

export interface VisemeCueLike {
  viseme: HumanVisemeId;
  startSec: number;
  endSec: number;
  strength?: number;
}

/**
 * Coarticulación: mezcla del visema activo con el siguiente (anticipación labial de ~60 ms) y con el
 * anterior (relajación ~45 ms). Devuelve pesos que suman ≈ la intensidad del habla.
 */
export function blendVisemeCues(
  cues: readonly VisemeCueLike[],
  t: number,
  anticipationSec = 0.06,
  releaseSec = 0.045
): { id: HumanVisemeId; weight: number }[] {
  if (cues.length === 0) return [];
  let i = -1;
  for (let k = 0; k < cues.length; k++) {
    if (t >= cues[k]!.startSec && t < cues[k]!.endSec) {
      i = k;
      break;
    }
  }
  if (i < 0) {
    // Entre segmentos: anticipa el siguiente si está próximo.
    const next = cues.find((c) => c.startSec > t);
    if (next && next.startSec - t < anticipationSec) {
      const w = (1 - (next.startSec - t) / anticipationSec) * (next.strength ?? 1);
      return [{ id: next.viseme, weight: w * 0.6 }];
    }
    return [];
  }
  const cur = cues[i]!;
  const sCur = cur.strength ?? 1;
  const out: { id: HumanVisemeId; weight: number }[] = [];
  const next = cues[i + 1];
  const prev = cues[i - 1];
  let wNext = 0;
  let wPrev = 0;
  if (next && next.startSec - cur.endSec < 0.03) {
    const toEnd = cur.endSec - t;
    if (toEnd < anticipationSec) wNext = (1 - toEnd / anticipationSec) * 0.5;
  }
  if (prev && cur.startSec - prev.endSec < 0.03) {
    const fromStart = t - cur.startSec;
    if (fromStart < releaseSec) wPrev = (1 - fromStart / releaseSec) * 0.5;
  }
  const wCur = Math.max(0, 1 - wNext - wPrev);
  out.push({ id: cur.viseme, weight: wCur * sCur });
  if (wNext > 0 && next) out.push({ id: next.viseme, weight: wNext * (next.strength ?? 1) });
  if (wPrev > 0 && prev) out.push({ id: prev.viseme, weight: wPrev * (prev.strength ?? 1) });
  return out;
}

/**
 * HP2.2 — Prosodia visible del habla. En el habla real las cejas y la cabeza marcan las sílabas ACENTUADAS (gesto de
 * «batuta»), las preguntas terminan con cejas arriba y las pausas relajan la cara. Las vocales tónicas llegan del motor
 * de voz con fuerza ≥ 0.9 (átonas 0.78, consonantes 0.62): de ahí sale el pulso de acento, sin audio adicional.
 *
 * Devuelve canales aditivos pequeños (se suman a la expresión): `browLift` (0..~0.45), `headNod` (rad, + = baja la
 * barbilla en el golpe), `headTilt` (rad, cambia por frase), `accent` (0..1, pulso del golpe) y `pause` (0..1).
 */
export interface SpeechProsodyCueLike {
  startSec: number;
  endSec: number;
  strength?: number;
}

export function evaluateSpeechProsody(
  cues: readonly SpeechProsodyCueLike[],
  t: number,
  opts: { question?: boolean; expressiveness?: number; seed?: number } = {}
): { accent: number; browLift: number; headNod: number; headTilt: number; pause: number } {
  const ex = Math.max(0, opts.expressiveness ?? 1);
  if (cues.length === 0) return { accent: 0, browLift: 0, headNod: 0, headTilt: 0, pause: 0 };
  const lineEnd = cues[cues.length - 1]!.endSec;
  let accent = 0;
  let k = 0;
  for (const c of cues) {
    if ((c.strength ?? 0) < 0.9) continue;
    const d = t - c.startSec;
    // k = orden de la tónica en la línea (no dentro de la ventana: si no, la prominencia saltaría al salir una)
    if (d < -0.12 || d > 0.6) {
      k++;
      continue;
    }
    // Ataque que anticipa ~80 ms a la vocal (el gesto precede al sonido) y caída de ~300 ms
    // (con cola que llega a 0 en d = 0.6 s: sin corte brusco al salir de la ventana)
    const tail = 1 - Math.max(0, Math.min(1, (d - 0.35) / 0.25)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, (d - 0.35) / 0.25)));
    const env = (d < 0.04 ? Math.exp(-(((d - 0.04) / 0.07) ** 2)) : Math.exp(-(d - 0.04) / 0.26)) * tail;
    // Alternancia de prominencia: no todas las tónicas pesan igual (la primera y la última de la frase, más)
    const prom = k === 0 ? 1 : 0.55 + 0.45 * Math.abs(Math.sin((k + (opts.seed ?? 0)) * 2.399));
    accent = Math.max(accent, env * prom);
    k++;
  }
  // Pausas internas (> 180 ms sin cue) y final de frase
  let inCue = false;
  let gap = Infinity;
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i]!;
    if (t >= c.startSec && t < c.endSec) {
      inCue = true;
      break;
    }
    if (c.startSec > t) {
      const prevEnd = i > 0 ? cues[i - 1]!.endSec : -Infinity;
      gap = c.startSec - prevEnd;
      break;
    }
  }
  const pause = !inCue && gap > 0.18 ? 1 : t > lineEnd ? 1 : 0;
  // Pregunta: subida final de cejas en el último 35 % de la frase
  const span = Math.max(0.3, lineEnd - cues[0]!.startSec);
  const tail = opts.question ? Math.max(0, Math.min(1, (t - (lineEnd - span * 0.35)) / (span * 0.3))) : 0;
  const q = opts.question ? tail * tail * (3 - 2 * tail) * Math.exp(-Math.max(0, t - lineEnd) / 0.5) : 0;
  const browLift = Math.min(0.5, (accent * 0.24 + q * 0.3) * ex);
  const headNod = accent * 0.045 * ex - q * 0.03 * ex;
  // Inclinación lateral que cambia de frase en frase (no un vaivén periódico)
  const ph = Math.max(0, (t - cues[0]!.startSec) / 1.6);
  const pi = Math.floor(ph);
  const pf = ph - pi;
  const tiltOf = (n: number) => Math.sin((n + 1) * 1.7 + (opts.seed ?? 0)) * 0.04 * ex;
  const blendT = Math.max(0, Math.min(1, (pf - 0.7) / 0.3));
  const headTilt = tiltOf(pi) + (tiltOf(pi + 1) - tiltOf(pi)) * blendT * blendT * (3 - 2 * blendT);
  return { accent, browLift, headNod, headTilt, pause };
}
