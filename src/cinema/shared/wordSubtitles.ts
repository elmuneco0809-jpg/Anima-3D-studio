/**
 * Subtítulos desde tiempos REALES por palabra (ASR o alineación): bloques de 1–2 líneas para video vertical.
 * Reglas: corte obligatorio en pausas largas y tras punto/interrogación/exclamación; los bloques largos se parten
 * buscando el reparto más equilibrado, con preferencia por cortar tras coma o antes de una conjunción y sin dejar
 * nunca un artículo/preposición al final de un bloque ni bloques diminutos. Cada bloque aparece con su primera
 * palabra y se mantiene hasta un poco después de la última (sin solaparse con el siguiente).
 */
export interface TimedWord {
  word: string;
  startSec: number;
  endSec: number;
}

export interface SubtitleBlock {
  text: string;
  words: TimedWord[];
  startSec: number;
  endSec: number;
}

export interface WordSubtitleOptions {
  /** Máximo de caracteres por bloque (2 líneas). Por defecto 38 (≈ 2 × 19 con letra grande en 9:16). */
  maxChars?: number;
  /** Pausa entre palabras que obliga a cortar (s). */
  pauseBreakSec?: number;
  /** Margen tras la última palabra (s). */
  tailSec?: number;
  /** Duración mínima visible (s): se alarga hacia el hueco siguiente si cabe. */
  minDurSec?: number;
  /** Separación mínima entre bloques consecutivos (s). */
  gapSec?: number;
}

const CONJ = new Set(['y', 'e', 'o', 'u', 'que', 'pero', 'si', 'porque', 'por', 'para', 'sobre', 'sin', 'con']);
const NO_END = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'en', 'a', 'al', 'y', 'o', 'que', 'por', 'para', 'su', 'sus', 'mi', 'tu', 'se', 'te', 'me', 'lo', 'le', 'con', 'sin', 'muy']);
const bare = (w: string) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zñ0-9]/g, '');
const chars = (ws: readonly TimedWord[]) => ws.reduce((s, w) => s + w.word.length, 0) + Math.max(0, ws.length - 1);
const strongEnd = (w: string) => /[.?!…]["»”)]*$/.test(w);

function splitBalanced(ws: TimedWord[], maxChars: number): TimedWord[][] {
  if (ws.length <= 1 || chars(ws) <= maxChars) return [ws];
  let best = -1;
  let bestCost = Infinity;
  for (let i = 1; i < ws.length; i++) {
    const a = ws.slice(0, i);
    const b = ws.slice(i);
    const la = chars(a);
    const lb = chars(b);
    const last = a[a.length - 1]!;
    const first = b[0]!;
    let cost = Math.max(la, lb) / maxChars;
    if (la < 10 || lb < 10) cost += 1;
    if (NO_END.has(bare(last.word))) cost += 0.6;
    if (/[,;:]$/.test(last.word)) cost -= 0.3;
    if (CONJ.has(bare(first.word))) cost -= 0.18;
    cost -= Math.min(0.25, Math.max(0, first.startSec - last.endSec));
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  }
  return [...splitBalanced(ws.slice(0, best), maxChars), ...splitBalanced(ws.slice(best), maxChars)];
}

/** Agrupa palabras con tiempo en bloques de subtítulo (ver reglas arriba). Determinista. */
export function buildWordTimedSubtitles(words: readonly TimedWord[], opts: WordSubtitleOptions = {}): SubtitleBlock[] {
  const maxChars = opts.maxChars ?? 38;
  const pause = opts.pauseBreakSec ?? 0.3;
  const tail = opts.tailSec ?? 0.18;
  const minDur = opts.minDurSec ?? 0.8;
  const gap = opts.gapSec ?? 0.02;
  // 1) frases: cortes obligatorios
  const phrases: TimedWord[][] = [];
  let cur: TimedWord[] = [];
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (prev && (w.startSec - prev.endSec >= pause || strongEnd(prev.word))) {
      phrases.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length) phrases.push(cur);
  // 2) bloques equilibrados
  const groups = phrases.flatMap((p) => splitBalanced(p, maxChars));
  // 3) tiempos: entra con su primera palabra; sale tras la última (+ margen), sin pisar al siguiente
  const out: SubtitleBlock[] = groups.map((ws) => ({ text: ws.map((w) => w.word).join(' '), words: ws, startSec: ws[0]!.startSec, endSec: ws[ws.length - 1]!.endSec + tail }));
  for (let i = 0; i < out.length; i++) {
    const next = out[i + 1];
    const limit = next ? next.startSec - gap : Infinity;
    const b = out[i]!;
    if (b.endSec - b.startSec < minDur) b.endSec = b.startSec + minDur;
    b.endSec = Math.max(b.words[b.words.length - 1]!.endSec, Math.min(b.endSec, limit));
  }
  return out;
}
