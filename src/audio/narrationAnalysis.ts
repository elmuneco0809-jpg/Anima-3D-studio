/**
 * Análisis de narración externa (ANIMA, «¿Sabías que puedes sentarte en una puta silla?», dic-08).
 *
 * Una producción con voz grabada se adapta al audio y no al revés. Este módulo mide la narración (PCM mono) y
 * devuelve frases (habla entre pausas), pausas, posibles remates (frase corta tras una pausa), picos de énfasis y el
 * final exacto de la voz. Todo es medición de energía: no reconoce palabras (el texto de los subtítulos se aporta
 * aparte y se reparte sobre estas frases). Reutilizable por cualquier producción con narración o diálogo grabado.
 */

export interface NarrationPhrase {
  index: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  /** Energía media (dBFS) de la frase. */
  meanDb: number;
  /** Instante del pico de energía de la frase (énfasis). */
  peakSec: number;
  peakDb: number;
  /** Pausa que precede a la frase (s). */
  pauseBeforeSec: number;
  /** Frase corta tras una pausa: candidata a remate o palabra golpe. */
  punchCandidate: boolean;
}

export interface NarrationAnalysis {
  durationSec: number;
  /** Primer y último instante con voz. */
  speechStartSec: number;
  speechEndSec: number;
  phrases: NarrationPhrase[];
  pauses: { startSec: number; endSec: number; durationSec: number }[];
  meanDb: number;
  peakDb: number;
  /** Envolvente RMS (dBFS) a `envelopeHopSec`. */
  envelopeDb: Float32Array;
  envelopeHopSec: number;
}

export interface NarrationAnalysisOptions {
  /** Umbral de silencio relativo al percentil 95 de energía (dB). Por defecto −30 dB. */
  silenceBelowPeakDb?: number;
  /** Pausa mínima para separar frases (s). Por defecto 0.18. */
  minPauseSec?: number;
  /** Frase mínima (s); las más cortas se funden con la vecina. Por defecto 0.12. */
  minPhraseSec?: number;
  /** Ventana RMS (s). Por defecto 0.02. */
  hopSec?: number;
  /** Duración máxima de una frase «remate» (s). Por defecto 0.75. */
  punchMaxSec?: number;
}

const toDb = (x: number) => 20 * Math.log10(Math.max(1e-9, x));

export function analyzeNarration(samples: Float32Array, sampleRate: number, opts: NarrationAnalysisOptions = {}): NarrationAnalysis {
  const hop = opts.hopSec ?? 0.02;
  const hopN = Math.max(1, Math.round(hop * sampleRate));
  const frames = Math.ceil(samples.length / hopN);
  const env = new Float32Array(frames);
  let sumSq = 0;
  let peak = 0;
  for (let f = 0; f < frames; f++) {
    let s = 0;
    const a = f * hopN;
    const b = Math.min(samples.length, a + hopN);
    for (let i = a; i < b; i++) {
      const v = samples[i]!;
      s += v * v;
      if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    sumSq += s;
    env[f] = toDb(Math.sqrt(s / Math.max(1, b - a)));
  }
  const sorted = Array.from(env).sort((x, y) => x - y);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? -20;
  const thr = p95 + (opts.silenceBelowPeakDb ?? -30);
  const minPauseF = Math.round((opts.minPauseSec ?? 0.18) / hop);
  const minPhraseF = Math.round((opts.minPhraseSec ?? 0.12) / hop);
  // Segmentos de voz (con histéresis de pausa mínima)
  const segs: [number, number][] = [];
  let start = -1;
  let silentRun = 0;
  for (let f = 0; f < frames; f++) {
    const voiced = env[f]! > thr;
    if (voiced) {
      if (start < 0) start = f;
      silentRun = 0;
    } else if (start >= 0) {
      silentRun++;
      if (silentRun >= minPauseF) {
        segs.push([start, f - silentRun + 1]);
        start = -1;
        silentRun = 0;
      }
    }
  }
  if (start >= 0) segs.push([start, frames - silentRun]);
  // Fundir fragmentos demasiado cortos con el vecino más cercano
  const merged: [number, number][] = [];
  for (const s of segs) {
    if (s[1] - s[0] < minPhraseF && merged.length) merged[merged.length - 1]![1] = s[1];
    else merged.push([s[0], s[1]]);
  }
  const punchMax = opts.punchMaxSec ?? 0.75;
  const phrases: NarrationPhrase[] = merged.map(([a, b], index) => {
    let e = 0;
    let pk = -Infinity;
    let pkF = a;
    for (let f = a; f < b; f++) {
      e += 10 ** (env[f]! / 10);
      if (env[f]! > pk) {
        pk = env[f]!;
        pkF = f;
      }
    }
    const startSec = a * hop;
    const endSec = b * hop;
    const prevEnd = index > 0 ? merged[index - 1]![1] * hop : 0;
    const pauseBeforeSec = startSec - prevEnd;
    return {
      index,
      startSec,
      endSec,
      durationSec: endSec - startSec,
      meanDb: 10 * Math.log10(Math.max(1e-12, e / Math.max(1, b - a))),
      peakSec: pkF * hop,
      peakDb: pk,
      pauseBeforeSec,
      punchCandidate: index > 0 && endSec - startSec <= punchMax && pauseBeforeSec >= 0.15,
    };
  });
  const pauses = phrases.slice(1).map((p, i) => ({ startSec: phrases[i]!.endSec, endSec: p.startSec, durationSec: p.startSec - phrases[i]!.endSec }));
  return {
    durationSec: samples.length / sampleRate,
    speechStartSec: phrases[0]?.startSec ?? 0,
    speechEndSec: phrases[phrases.length - 1]?.endSec ?? 0,
    phrases,
    pauses,
    meanDb: toDb(Math.sqrt(sumSq / Math.max(1, samples.length))),
    peakDb: toDb(peak),
    envelopeDb: env,
    envelopeHopSec: hop,
  };
}

/**
 * Reparte un texto (subtítulos) sobre las frases medidas: una línea por frase si coinciden en número; si no, por
 * duración proporcional al número de sílabas aproximado. Devuelve tiempos por palabra (estimados dentro de la frase,
 * proporcionales a su longitud) — honesto: es una alineación por energía, no reconocimiento de voz.
 */
export function alignTextToPhrases(
  lines: readonly string[],
  phrases: readonly Pick<NarrationPhrase, 'startSec' | 'endSec'>[],
): { text: string; startSec: number; endSec: number; words: { word: string; startSec: number; endSec: number }[] }[] {
  const syl = (w: string) => Math.max(1, (w.toLowerCase().match(/[aeiouáéíóúü]+/g) ?? []).length);
  const out: { text: string; startSec: number; endSec: number; words: { word: string; startSec: number; endSec: number }[] }[] = [];
  if (lines.length === phrases.length) {
    lines.forEach((text, i) => out.push(spread(text, phrases[i]!.startSec, phrases[i]!.endSec)));
    return out;
  }
  // Número distinto: tiempo total de voz repartido por sílabas, respetando pausas medidas
  const total = lines.reduce((a, l) => a + l.split(/\s+/).filter(Boolean).reduce((s, w) => s + syl(w), 0), 0);
  const voiced = phrases.reduce((a, p) => a + (p.endSec - p.startSec), 0);
  let cursorPhrase = 0;
  let cursorT = phrases[0]?.startSec ?? 0;
  for (const text of lines) {
    const need = (text.split(/\s+/).filter(Boolean).reduce((s, w) => s + syl(w), 0) / Math.max(1, total)) * voiced;
    let left = need;
    const s0 = cursorT;
    while (left > 1e-6 && cursorPhrase < phrases.length) {
      const p = phrases[cursorPhrase]!;
      const avail = p.endSec - cursorT;
      if (avail >= left) {
        cursorT += left;
        left = 0;
      } else {
        left -= avail;
        cursorPhrase++;
        cursorT = phrases[cursorPhrase]?.startSec ?? p.endSec;
      }
    }
    out.push(spread(text, s0, cursorT));
  }
  return out;

  function spread(text: string, a: number, b: number) {
    const words = text.split(/\s+/).filter(Boolean);
    const w = words.map(syl);
    const sum = w.reduce((x, y) => x + y, 0);
    let t = a;
    return {
      text,
      startSec: a,
      endSec: b,
      words: words.map((word, i) => {
        const d = ((b - a) * w[i]!) / Math.max(1, sum);
        const r = { word, startSec: t, endSec: t + d };
        t += d;
        return r;
      }),
    };
  }
}
