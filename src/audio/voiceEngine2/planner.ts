/**
 * VOICE ENGINE 2.0 — Planificador prosódico (duración, pausas, entonación, dinámica, eventos).
 *
 * Entonación: modelo de objetivos tonales inspirado en Sp_ToBI para el español mexicano:
 *  - Acentos prenucleares L+>H* con pico desplazado a la sílaba postónica y escalonamiento (downstep).
 *  - Núcleos: declarativa H+L* L% o circunfleja L+¡H* L% (rasgo mexicano), sí/no L* H%,
 *    pronominal (qu-) con pico inicial y caída, exclamativa L+¡H* L%, continuación L* H-,
 *    suspensión H* !H%, vocativo circunflejo.
 *  - Palabras de función sin acento tonal, foco por énfasis y desacentuación posfocal.
 * Duración: reglas multiplicativas (tipo Klatt) adaptadas al español: acento, alargamiento final,
 * prepausal, posición, grupos consonánticos, longitud de palabra, foco, tempo de frase,
 * variación micro y actuación emocional.
 */

import type { V2Acting, V2Identity } from './performance';
import type { V2Class, V2Phrase, V2PhraseType, V2SpecialEvent, V2Symbol, V2Utterance } from './phonology';

export type V2SegmentEvent = 'breath' | 'sigh' | 'laugh_h' | 'laugh_a' | 'filler' | 'grunt';

export interface V2Segment {
  sym: V2Symbol | 'sil';
  cls: V2Class | 'silence';
  start: number;
  dur: number;
  phoneIdx: number;
  wordIdx: number;
  phraseIdx: number;
  stressed: boolean;
  accented: boolean;
  emphasis: boolean;
  /** Pertenece a la última sílaba de su frase. */
  phraseFinal: boolean;
  weak?: boolean;
  event?: V2SegmentEvent;
  /** Ajuste dinámico de energía (dB) — acento, énfasis, declinación, final. */
  ampDb: number;
  /** Multiplicador local de Rd (calidad de voz). */
  rdMul: number;
}

export interface V2F0Target {
  t: number;
  st: number;
}

export interface V2PhraseSpan {
  idx: number;
  type: V2PhraseType;
  start: number;
  end: number;
  /** Cantidad de voz crepitante al final (0..1). */
  creak: number;
}

export interface V2Plan {
  segments: V2Segment[];
  f0Targets: V2F0Target[];
  phraseSpans: V2PhraseSpan[];
  totalSec: number;
  speechRate: number;
}

/** PRNG determinista (mulberry32). */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Duraciones intrínsecas (s) a velocidad 1.0 (vocal átona). */
const BASE_DUR: Record<string, number> = {
  a: 0.064,
  e: 0.058,
  o: 0.06,
  i: 0.052,
  u: 0.052,
  j: 0.042,
  w: 0.042,
  p: 0.08,
  t: 0.078,
  k: 0.084,
  b: 0.064,
  d: 0.062,
  g: 0.064,
  β: 0.044,
  ð: 0.038,
  ɣ: 0.044,
  m: 0.062,
  n: 0.056,
  ŋ: 0.05,
  ɲ: 0.074,
  f: 0.084,
  s: 0.084,
  z: 0.056,
  x: 0.08,
  tʃ: 0.102,
  l: 0.056,
  ɾ: 0.026,
  r: 0.078,
  ʝ: 0.062,
  h: 0.06,
};

export interface PlanOptions {
  speed: number;
  identity: V2Identity;
  acting: V2Acting;
  seed: number;
  pauseScale: number;
  reactionEffect?: 'none' | 'suspiro' | 'quejido' | 'risa_corta' | 'jadeo';
  preBreathSec?: number;
}

const VOICED_CLASSES = new Set<string>(['vowel', 'glide', 'nasal', 'lateral', 'tap', 'trill', 'approximant', 'plosive_voiced']);
const TEMPO_BASE = 0.88;
/** Las excursiones tonales se escalan desde el rango declarado de la identidad (semitonos). */
const RANGE_GAIN = 1.3;

export function planUtteranceV2(utt: V2Utterance, opts: PlanOptions): V2Plan {
  const { identity, acting } = opts;
  const rng = makeRng(opts.seed);
  // TEMPO_BASE calibra la velocidad media de habla conversacional ES-MX (~5.5 síl/s en neutral).
  const speech = Math.max(0.55, Math.min(1.7, opts.speed * TEMPO_BASE));
  const segments: V2Segment[] = [];
  let cursor = 0.045;

  const pushSilence = (dur: number, phraseIdx: number) => {
    if (dur <= 0.001) return;
    segments.push({
      sym: 'sil',
      cls: 'silence',
      start: cursor,
      dur,
      phoneIdx: -1,
      wordIdx: -1,
      phraseIdx,
      stressed: false,
      accented: false,
      emphasis: false,
      phraseFinal: false,
      ampDb: 0,
      rdMul: 1,
    });
    cursor += dur;
  };

  const pushEvent = (ev: V2SpecialEvent | 'grunt', phraseIdx: number) => {
    const base = {
      phoneIdx: -1,
      wordIdx: -1,
      phraseIdx,
      stressed: false,
      accented: false,
      emphasis: false,
      phraseFinal: false,
      ampDb: 0,
      rdMul: 1,
    };
    if (ev === 'pausa') {
      pushSilence(0.42 / Math.sqrt(speech), phraseIdx);
    } else if (ev === 'respiro') {
      segments.push({ ...base, sym: 'h', cls: 'aspiration', start: cursor, dur: 0.32, event: 'breath' });
      cursor += 0.32;
      pushSilence(0.07, phraseIdx);
    } else if (ev === 'suspiro') {
      segments.push({ ...base, sym: 'h', cls: 'aspiration', start: cursor, dur: 0.22, event: 'breath' });
      cursor += 0.22;
      segments.push({ ...base, sym: 'a', cls: 'vowel', start: cursor, dur: 0.5, event: 'sigh', rdMul: 1.9 });
      cursor += 0.5;
      pushSilence(0.12, phraseIdx);
    } else if (ev === 'risa') {
      for (let r = 0; r < 4; r++) {
        segments.push({ ...base, sym: 'h', cls: 'aspiration', start: cursor, dur: 0.055, event: 'laugh_h' });
        cursor += 0.055;
        const d = 0.085 - r * 0.008;
        segments.push({ ...base, sym: 'a', cls: 'vowel', start: cursor, dur: d, event: 'laugh_a', ampDb: -r * 2.2, rdMul: 1.5 });
        cursor += d;
      }
      pushSilence(0.1, phraseIdx);
    } else if (ev === 'duda') {
      segments.push({ ...base, sym: 'e', cls: 'vowel', start: cursor, dur: 0.34, event: 'filler', ampDb: -5, rdMul: 1.25 });
      cursor += 0.34;
      pushSilence(0.12, phraseIdx);
    } else if (ev === 'grunt') {
      segments.push({ ...base, sym: 'e', cls: 'vowel', start: cursor, dur: 0.26, event: 'grunt', ampDb: -3, rdMul: 0.7 });
      cursor += 0.26;
    }
  };

  // --- Respiraciones / suspiros previos (actuación) ---
  const leading = [...utt.leadingEvents];
  const preBreathReq = opts.preBreathSec ?? 0;
  if (opts.reactionEffect === 'suspiro' || (acting.preSigh > 0.45 && !leading.includes('suspiro'))) {
    leading.unshift('suspiro');
  } else if (
    opts.reactionEffect === 'jadeo' ||
    preBreathReq > 0.15 ||
    (acting.preBreath > 0.4 && !leading.includes('respiro'))
  ) {
    leading.unshift('respiro');
  }
  for (const ev of leading) pushEvent(ev, 0);

  // --- Selección de acentos por frase ---
  const accentedWord = new Set<number>();
  const nuclearWord = new Map<number, number>();
  for (const ph of utt.phrases) {
    const ws = utt.words.slice(ph.wordStart, ph.wordEnd + 1);
    const emph = ws.filter((w) => w.isEmphasis);
    const accentables = ws.filter((w) => w.accentable && w.stressSyll >= 0);
    const nuc =
      emph.length > 0
        ? emph[emph.length - 1]!
        : accentables.length > 0
          ? accentables[accentables.length - 1]!
          : ws[ws.length - 1]!;
    nuclearWord.set(ph.idx, nuc.idx);
    let first = true;
    for (const w of accentables) {
      if (w.idx >= nuc.idx) break; // desacentuación posfocal
      const dens = identity.accentDensity * (0.85 + 0.15 * acting.accentStrength);
      if (first || w.isEmphasis || w.isWh || rng() < dens) accentedWord.add(w.idx);
      first = false;
    }
    accentedWord.add(nuc.idx);
  }

  // --- Duraciones ---
  const totalSylls = utt.syllables.length;
  const hesitationBudget = { left: 2 };
  const phraseSpans: V2PhraseSpan[] = [];

  for (const ph of utt.phrases) {
    const phraseStart = cursor;
    const phraseSyllFirst = utt.words[ph.wordStart]?.firstSyll ?? 0;
    const phraseSyllLast = utt.words[ph.wordEnd]?.lastSyll ?? 0;
    const phraseSylls = Math.max(1, phraseSyllLast - phraseSyllFirst + 1);
    const finalSyll = phraseSyllLast;
    const nucWordIdx = nuclearWord.get(ph.idx) ?? ph.wordEnd;
    const nucStressSyll = utt.words[nucWordIdx]?.stressSyll ?? finalSyll;
    const isQuestion = ph.type === 'yesno' || ph.type === 'wh';

    for (let wi = ph.wordStart; wi <= ph.wordEnd; wi++) {
      const w = utt.words[wi]!;
      for (const ev of w.eventsBefore) pushEvent(ev, ph.idx);

      // Vacilación (nerviosismo, vergüenza, miedo): micro-pausa antes de palabra de contenido.
      if (
        wi > ph.wordStart &&
        !w.isFunction &&
        acting.hesitation > 0.05 &&
        hesitationBudget.left > 0 &&
        rng() < acting.hesitation * 0.28
      ) {
        // Prolonga el último segmento sonoro previo (alargamiento de vacilación)
        for (let s = segments.length - 1; s >= 0; s--) {
          const sg = segments[s]!;
          if (sg.cls === 'vowel' || sg.cls === 'nasal' || sg.cls === 'lateral') {
            const extra = sg.dur * 0.6;
            sg.dur += extra;
            for (let q = s + 1; q < segments.length; q++) segments[q]!.start += extra;
            cursor += extra;
            break;
          }
          if (sg.cls === 'silence') break;
        }
        pushSilence((0.11 + rng() * 0.12) * acting.pauseMul, ph.idx);
        hesitationBudget.left--;
      }

      const nWordSylls = Math.max(1, w.lastSyll - w.firstSyll + 1);
      const firstPhone = utt.phones.findIndex((p) => p.wordIdx === wi);
      if (firstPhone < 0) continue;
      let lastPhone = firstPhone;
      while (lastPhone + 1 < utt.phones.length && utt.phones[lastPhone + 1]!.wordIdx === wi) lastPhone++;

      for (let pi = firstPhone; pi <= lastPhone; pi++) {
        const p = utt.phones[pi]!;
        const syl = utt.syllables[p.syllIdx];
        const sylStressed = Boolean(syl?.stressed);
        const isAccented = accentedWord.has(wi) && p.syllIdx === w.stressSyll;
        const inFinalSyll = p.syllIdx === finalSyll;
        const inPenultStressedFinal = p.syllIdx === finalSyll - 1 && p.syllIdx === nucStressSyll;
        let d = BASE_DUR[p.sym] ?? 0.06;

        if (p.cls === 'vowel') {
          if (sylStressed) d *= 1.36 * acting.stressedLen;
          else d *= acting.unstressedLen;
          if (w.isFunction && !sylStressed) d *= 0.86;
          if (nWordSylls > 2) d *= Math.max(0.84, 1 - 0.035 * (nWordSylls - 2));
          if (inFinalSyll && (ph.pauseAfterSec > 0 || ph === utt.phrases[utt.phrases.length - 1])) {
            d *= 1.42 * acting.finalLen * (isQuestion ? 1.08 : 1);
            if (ph.type === 'suspension') d *= 1.25;
          }
          if (inPenultStressedFinal) d *= 1.15;
          if (w.isEmphasis && sylStressed) d *= 1.28;
          if (p.special) d *= 1.0;
        } else {
          const isOnset = syl ? pi < syl.nucleus : false;
          if (isOnset && sylStressed) d *= 1.08;
          if (!isOnset) d *= p.sym === 's' || p.sym === 'z' ? 0.95 : 0.84;
          const prev = utt.phones[pi - 1];
          const next = utt.phones[pi + 1];
          const inCluster =
            (prev && prev.cls !== 'vowel' && prev.cls !== 'glide' && prev.syllIdx === p.syllIdx) ||
            (next && next.cls !== 'vowel' && next.cls !== 'glide' && next.syllIdx === p.syllIdx);
          if (inCluster) d *= 0.8;
          if (pi === firstPhone) d *= 1.06;
          if (inFinalSyll && !isOnset && ph.pauseAfterSec > 0) d *= 1.25;
          if (w.isEmphasis && isOnset && sylStressed) d *= 1.12;
          if (p.weak) d = 0.03;
          // Precisión articulatoria: consonantes más plenas o más relajadas
          d *= 1 + 0.08 * acting.precision;
        }
        // Tempo de frase: arranque ágil, núcleo largo ligeramente más rápido
        const rel = (p.syllIdx - phraseSyllFirst) / phraseSylls;
        if (phraseSylls > 7 && rel > 0.15 && rel < 0.75) d *= 0.95;
        // Micro-variación orgánica y variabilidad emocional del tempo
        d *= 1 + (rng() - 0.5) * 2 * (0.035 + acting.rateJitter * 0.5);
        d /= speech;
        d = Math.max(p.cls === 'tap' ? 0.014 : 0.018, d);

        // Dinámica (dB)
        let ampDb = 0;
        if (p.cls === 'vowel' || p.cls === 'glide') {
          if (sylStressed) ampDb += identity.stressContrastDb * (isAccented ? 1 : 0.5);
          else if (w.isFunction) ampDb -= 1.5;
          if (w.isEmphasis && sylStressed) ampDb += 3.5;
        }
        const tInPhrase = cursor - phraseStart;
        ampDb -= tInPhrase * 0.9 * acting.declMul;
        if (inFinalSyll && !isQuestion && ph.type !== 'exclamation') ampDb -= 2.2 + acting.fadeOut * 5;
        if (ph.type === 'exclamation') ampDb += 1;

        let rdMul = 1;
        if (isAccented) rdMul *= 0.93;
        if (w.isEmphasis) rdMul *= 0.88;
        if (inFinalSyll && !isQuestion) rdMul *= 1.22 + acting.fadeOut * 0.3;

        segments.push({
          sym: p.sym,
          cls: p.cls,
          start: cursor,
          dur: d,
          phoneIdx: pi,
          wordIdx: wi,
          phraseIdx: ph.idx,
          stressed: sylStressed,
          accented: isAccented,
          emphasis: w.isEmphasis,
          phraseFinal: inFinalSyll,
          weak: p.weak,
          ampDb,
          rdMul,
        });
        cursor += d;
      }
    }

    const phraseEnd = cursor;
    const creakBase = Math.min(1, identity.creak * 0.75 + acting.creak);
    const endsLow = ph.type === 'declarative' || ph.type === 'suspension' || ph.type === 'vocative';
    phraseSpans.push({
      idx: ph.idx,
      type: ph.type,
      start: phraseStart,
      end: phraseEnd,
      creak: endsLow && acting.whisper < 0.5 ? creakBase : 0,
    });

    // Pausa posterior + eventos
    let pause = ph.pauseAfterSec * identity.pauseMul * acting.pauseMul * opts.pauseScale;
    if (pause > 0) pause /= Math.sqrt(speech);
    const evs = ph.eventsAfter.filter((e) => e !== 'pausa');
    if (ph.eventsAfter.includes('pausa')) pause += 0.42 / Math.sqrt(speech);
    const autoBreath =
      pause >= 0.38 && !evs.includes('respiro') && !evs.includes('suspiro') && rng() < identity.breathIntake * 0.8;
    if (evs.length === 0 && !autoBreath) {
      pushSilence(pause, ph.idx);
    } else {
      pushSilence(Math.max(0.08, pause * 0.35), ph.idx);
      if (autoBreath) {
        const bd = Math.min(0.3, pause * 0.45);
        segments.push({
          sym: 'h',
          cls: 'aspiration',
          start: cursor,
          dur: bd,
          phoneIdx: -1,
          wordIdx: -1,
          phraseIdx: ph.idx,
          stressed: false,
          accented: false,
          emphasis: false,
          phraseFinal: false,
          event: 'breath',
          ampDb: -6,
          rdMul: 1,
        });
        cursor += bd;
        pushSilence(Math.max(0.05, pause * 0.2), ph.idx);
      }
      for (const ev of evs) pushEvent(ev, ph.idx);
    }
  }

  // Cola: reacciones finales
  if (opts.reactionEffect === 'risa_corta') {
    pushSilence(0.08, utt.phrases.length - 1);
    pushEvent('risa', utt.phrases.length - 1);
  } else if (opts.reactionEffect === 'quejido') {
    pushSilence(0.06, utt.phrases.length - 1);
    pushEvent('grunt', utt.phrases.length - 1);
  }
  pushSilence(0.14, Math.max(0, utt.phrases.length - 1));

  const f0Targets = buildF0Targets(utt, segments, phraseSpans, accentedWord, nuclearWord, opts, rng);
  const speechDur = segments.filter((s) => s.cls !== 'silence').reduce((a, s) => a + s.dur, 0);

  return {
    segments,
    f0Targets,
    phraseSpans,
    totalSec: cursor,
    speechRate: speechDur > 0 ? totalSylls / speechDur : 0,
  };
}

function buildF0Targets(
  utt: V2Utterance,
  segments: V2Segment[],
  spans: V2PhraseSpan[],
  accentedWord: Set<number>,
  nuclearWord: Map<number, number>,
  opts: PlanOptions,
  rng: () => number
): V2F0Target[] {
  const { identity, acting } = opts;
  const targets: V2F0Target[] = [];
  const span = Math.max(1.2, identity.rangeSt * acting.rangeMul) * RANGE_GAIN;
  const declRate = 1.15 * acting.declMul;
  const peakDelay = Math.max(0, Math.min(0.95, identity.peakDelay + acting.peakDelayAdd));

  // Índice rápido de segmentos por sílaba
  const sylSegs = new Map<number, V2Segment[]>();
  for (const s of segments) {
    if (s.phoneIdx < 0) continue;
    const syl = utt.phones[s.phoneIdx]!.syllIdx;
    const arr = sylSegs.get(syl) ?? [];
    arr.push(s);
    sylSegs.set(syl, arr);
  }
  const sylTiming = (syl: number) => {
    const arr = sylSegs.get(syl);
    if (!arr || arr.length === 0) return null;
    const nucIdx = utt.syllables[syl]?.nucleus ?? -1;
    const nuc = arr.find((s) => s.phoneIdx === nucIdx) ?? arr[Math.floor(arr.length / 2)]!;
    const start = arr[0]!.start;
    const last = arr[arr.length - 1]!;
    return { start, end: last.start + last.dur, nStart: nuc.start, nEnd: nuc.start + nuc.dur };
  };

  for (const sp of spans) {
    const ph = utt.phrases[sp.idx] as V2Phrase;
    const t0 = sp.start;
    const top = (t: number) => 0.55 * span - declRate * (t - t0) * (span / 5);
    const bottom = (t: number) => -0.42 * span - 0.35 * declRate * (t - t0) * (span / 5);
    const lvl = (t: number, rel: number) => bottom(t) + (top(t) - bottom(t)) * rel;

    const firstSeg = segments.find((s) => s.phraseIdx === sp.idx && s.phoneIdx >= 0);
    if (!firstSeg) continue;
    targets.push({ t: firstSeg.start, st: lvl(firstSeg.start, ph.type === 'wh' ? 0.55 : 0.32) });

    const nucW = nuclearWord.get(sp.idx) ?? ph.wordEnd;
    let k = 0;
    // Pico anterior: si el siguiente acento llega pronto, el valle intermedio sólo baja en parte
    // (evita caídas de 4 st en 30 ms que el suavizado aplana y dejan la melodía plana).
    let prevPeak: { t: number; rel: number } | null = null;
    const valleyRel = (t: number, base: number) => {
      if (!prevPeak) return base;
      const gap = t - prevPeak.t;
      const keep = Math.max(0, 1 - gap / 0.22) * 0.75;
      return base + (prevPeak.rel - base) * keep;
    };
    for (let wi = ph.wordStart; wi <= ph.wordEnd; wi++) {
      const w = utt.words[wi]!;
      if (!accentedWord.has(wi) || wi === nucW || w.stressSyll < 0) continue;
      const st = sylTiming(w.stressSyll);
      if (!st) continue;
      let strength = acting.accentStrength * (k === 0 ? 1 : Math.pow(0.84, k));
      if (w.isEmphasis) strength *= 1.25;
      if (w.isWh) strength *= 1.2;
      const hRel = Math.max(0.3, Math.min(1.3, 0.78 * strength + 0.06));
      if (!prevPeak || st.start - prevPeak.t > 0.06) {
        targets.push({ t: st.start + 0.004, st: lvl(st.start, valleyRel(st.start, 0.14)) });
      }
      // Pico: tardío (en la postónica) salvo palabras agudas y pronombres interrogativos
      const post = w.stressSyll + 1 <= w.lastSyll ? sylTiming(w.stressSyll + 1) : null;
      let tPeak: number;
      if (post && !w.isWh) tPeak = post.start + (post.end - post.start) * peakDelay * 0.85;
      else tPeak = st.nStart + (st.nEnd - st.nStart) * (w.isWh ? 0.55 : 0.85);
      targets.push({ t: tPeak, st: lvl(tPeak, hRel) });
      prevPeak = { t: tPeak, rel: hRel };
      // Risa en la voz (humor): rebote breve tras el pico
      if (acting.laughVoice > 0.1) {
        targets.push({ t: tPeak + 0.05, st: lvl(tPeak, hRel) - 1.6 * acting.laughVoice });
        targets.push({ t: tPeak + 0.1, st: lvl(tPeak, hRel) + 0.9 * acting.laughVoice });
      }
      k++;
    }

    // Núcleo y tono de frontera
    const nw = utt.words[nucW]!;
    const nst = sylTiming(nw.stressSyll >= 0 ? nw.stressSyll : nw.lastSyll) ?? sylTiming(nw.lastSyll);
    // Tono de frontera anclado al final de la última porción SONORA (no a una /s/ final sorda)
    const lastSpeech = [...segments]
      .reverse()
      .find((s) => s.phraseIdx === sp.idx && s.phoneIdx >= 0 && VOICED_CLASSES.has(s.cls));
    if (!nst || !lastSpeech) continue;
    const tE = lastSpeech.start + lastSpeech.dur;
    const strengthN = acting.accentStrength * (nw.isEmphasis ? 1.25 : 1) * (k === 0 ? 1 : Math.pow(0.9, k));
    const circumflexP = Math.max(0, Math.min(1, identity.circumflex + acting.circumflexAdd));
    const uptalkP = Math.max(0, Math.min(1, identity.uptalk + acting.uptalk));
    const r = rng();
    let type: V2PhraseType = ph.type;
    if (type === 'declarative' && r < uptalkP * 0.5) type = 'continuation';

    switch (type) {
      case 'declarative': {
        if (r < circumflexP || nw.isEmphasis) {
          // L+¡H* L% — circunflejo mexicano
          targets.push({ t: nst.start + 0.004, st: lvl(nst.start, valleyRel(nst.start, 0.2)) });
          const tp = nst.nStart + (nst.nEnd - nst.nStart) * 0.72;
          targets.push({ t: tp, st: lvl(tp, Math.min(1.35, 0.95 * strengthN + 0.1)) });
          targets.push({ t: tE, st: lvl(tE, -0.28) });
        } else {
          // H+L* L%
          targets.push({ t: nst.start + 0.004, st: lvl(nst.start, Math.min(1.1, 0.62 * strengthN)) });
          targets.push({ t: nst.nStart + (nst.nEnd - nst.nStart) * 0.6, st: lvl(nst.nStart, 0.12) });
          targets.push({ t: tE, st: lvl(tE, -0.3) });
        }
        break;
      }
      case 'yesno': {
        // L* H% (subida final amplia)
        targets.push({ t: nst.start + 0.004, st: lvl(nst.start, valleyRel(nst.start, 0.3)) });
        targets.push({ t: nst.nStart + (nst.nEnd - nst.nStart) * 0.55, st: lvl(nst.nStart, -0.05) });
        // Subida amplia pero acotada (~+11 st máx. sobre L*) para no caricaturizar la sorpresa intensa
        targets.push({ t: tE, st: Math.min(lvl(tE, 1.35 * Math.min(1.4, strengthN)) + 1.2, top(tE) + 0.42 * span) });
        break;
      }
      case 'wh': {
        // Pico inicial en el pronombre (prenuclear), caída nuclear y leve repunte amable
        targets.push({ t: nst.start + 0.004, st: lvl(nst.start, 0.45) });
        targets.push({ t: nst.nStart + (nst.nEnd - nst.nStart) * 0.5, st: lvl(nst.nStart, 0.02) });
        const friendly = acting.loudnessDb < 3.5 && acting.rdMul > 0.75;
        targets.push({ t: tE, st: lvl(tE, friendly ? 0.28 : -0.25) });
        break;
      }
      case 'exclamation': {
        targets.push({ t: nst.start + 0.004, st: lvl(nst.start, 0.25) });
        const tp = nst.nStart + (nst.nEnd - nst.nStart) * 0.6;
        targets.push({ t: tp, st: lvl(tp, Math.min(1.5, 1.1 * strengthN + 0.15)) });
        targets.push({ t: tE, st: lvl(tE, -0.12) });
        break;
      }
      case 'continuation': {
        targets.push({ t: nst.nStart + (nst.nEnd - nst.nStart) * 0.5, st: lvl(nst.nStart, 0.12) });
        targets.push({ t: tE, st: lvl(tE, 0.62) });
        break;
      }
      case 'suspension': {
        targets.push({ t: nst.nStart + (nst.nEnd - nst.nStart) * 0.5, st: lvl(nst.nStart, 0.48) });
        targets.push({ t: tE, st: lvl(tE, 0.3) });
        break;
      }
      case 'vocative': {
        targets.push({ t: nst.start + 0.004, st: lvl(nst.start, 0.35) });
        const tp = nst.nStart + (nst.nEnd - nst.nStart) * 0.45;
        targets.push({ t: tp, st: lvl(tp, 0.95 * strengthN) });
        targets.push({ t: tE, st: lvl(tE, 0.15) });
        break;
      }
    }
  }

  // Eventos (risa, suspiro, muletilla) con su propia melodía
  for (const s of segments) {
    if (!s.event) continue;
    if (s.event === 'laugh_a') {
      targets.push({ t: s.start + 0.005, st: 0.9 * span + 1 - s.ampDb * -0.4 });
      targets.push({ t: s.start + s.dur, st: 0.5 * span - s.ampDb * -0.5 });
    } else if (s.event === 'sigh') {
      targets.push({ t: s.start, st: 0.2 * span });
      targets.push({ t: s.start + s.dur, st: -0.6 * span });
    } else if (s.event === 'filler') {
      targets.push({ t: s.start, st: -0.15 * span });
      targets.push({ t: s.start + s.dur, st: -0.25 * span });
    } else if (s.event === 'grunt') {
      targets.push({ t: s.start, st: -0.2 * span });
      targets.push({ t: s.start + s.dur, st: -0.7 * span });
    }
  }

  targets.sort((a, b) => a.t - b.t);
  // Elimina objetivos demasiado próximos (conserva el último)
  const clean: V2F0Target[] = [];
  for (const t of targets) {
    const prev = clean[clean.length - 1];
    if (prev && t.t - prev.t < 0.012) {
      clean[clean.length - 1] = { t: prev.t, st: (prev.st + t.st) / 2 };
    } else clean.push(t);
  }
  return clean;
}
