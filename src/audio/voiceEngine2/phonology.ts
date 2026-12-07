/**
 * VOICE ENGINE 2.0 — Fonología del habla conectada (español mexicano).
 *
 * Reutiliza el G2P de Voice Engine 1.1 (`textToSpanishPhonemes`) palabra por palabra y añade lo que
 * le faltaba para sonar a habla conectada y no a palabras aisladas:
 *  - Silabificación con resilabificación entre palabras.
 *  - Espirantización /b d g/ → [β ð ɣ] también tras consonante y entre palabras (excepto tras nasal/pausa).
 *  - Asimilación nasal (un beso → [um], en casa → [eŋ]) y sonorización de /s/ ([mizmo]).
 *  - Diptongos de vocales débiles (ciudad → [sju], muy → [mwi]) y /d/ final debilitada (verdad).
 *  - Frases entonativas con tipo (declarativa, sí/no, qu-, exclamativa, continuación, suspensión,
 *    vocativo), palabras de función (sin acento tonal) y énfasis (*palabra* o PALABRA).
 *  - Etiquetas de actuación: [pausa] [respiro] [suspiro] [risa] [duda] y números en cifra.
 *
 * Módulo puro (sin DOM). Sólo usa `textToSpanishPhonemes` en tiempo de llamada (evita ciclos).
 */

import {
  textToSpanishPhonemes,
  type SpanishPhonemeClass,
  type SpanishPhonemeSymbol,
} from '../voiceEngine';

export type V2Symbol = SpanishPhonemeSymbol | 'ŋ' | 'z' | 'h';
export type V2Class = SpanishPhonemeClass | 'aspiration';

export type V2PhraseType =
  | 'declarative'
  | 'yesno'
  | 'wh'
  | 'exclamation'
  | 'continuation'
  | 'suspension'
  | 'vocative';

export type V2SpecialEvent = 'respiro' | 'suspiro' | 'risa' | 'duda' | 'pausa';

export interface V2Phone {
  sym: V2Symbol;
  cls: V2Class;
  grapheme: string;
  wordIdx: number;
  syllIdx: number;
  /** Sílaba con acento léxico. */
  stressed: boolean;
  nucleus: boolean;
  /** /d/ final muy debilitada. */
  weak?: boolean;
  /** Fonos insertados por etiquetas (risa, duda) — no cuentan como texto. */
  special?: 'risa' | 'duda';
}

export interface V2Syllable {
  idx: number;
  wordIdx: number;
  phraseIdx: number;
  start: number; // índice de fono inicial
  end: number; // exclusivo
  nucleus: number; // índice del fono núcleo
  stressed: boolean;
}

export interface V2Word {
  idx: number;
  text: string;
  phraseIdx: number;
  isFunction: boolean;
  isEmphasis: boolean;
  isWh: boolean;
  /** Palabra con acento tonal potencial (contenido o énfasis). */
  accentable: boolean;
  stressSyll: number; // índice global de sílaba tónica (-1 si ninguna)
  firstSyll: number;
  lastSyll: number;
  /** Etiquetas que preceden a la palabra. */
  eventsBefore: V2SpecialEvent[];
}

export interface V2Phrase {
  idx: number;
  wordStart: number;
  wordEnd: number; // inclusivo
  type: V2PhraseType;
  /** Pausa nominal tras la frase (s, a velocidad 1). 0 = final del enunciado. */
  pauseAfterSec: number;
  /** Etiquetas que siguen a la frase (antes de la siguiente). */
  eventsAfter: V2SpecialEvent[];
  punct: string;
}

export interface V2Utterance {
  phones: V2Phone[];
  syllables: V2Syllable[];
  words: V2Word[];
  phrases: V2Phrase[];
  /** Etiquetas antes de la primera palabra. */
  leadingEvents: V2SpecialEvent[];
  /** Texto limpio (sin etiquetas ni marcas) para subtítulos. */
  cleanText: string;
}

const FUNCTION_WORDS = new Set([
  'a', 'al', 'ante', 'bajo', 'con', 'contra', 'de', 'del', 'desde', 'en', 'entre', 'hacia', 'hasta',
  'para', 'pa', 'por', 'sin', 'so', 'sobre', 'tras', 'el', 'la', 'los', 'las', 'lo', 'un', 'una', 'unos',
  'unas', 'y', 'e', 'o', 'u', 'ni', 'que', 'pero', 'sino', 'aunque', 'como', 'cuando', 'donde', 'mientras',
  'si', 'porque', 'pues', 'me', 'te', 'se', 'le', 'les', 'nos', 'os', 'mi', 'mis', 'tu', 'tus', 'su', 'sus',
  'es', 'son', 'era', 'muy',
]);

const WH_WORDS = new Set([
  'qué', 'quién', 'quiénes', 'cómo', 'cuándo', 'dónde', 'adónde', 'cuál', 'cuáles', 'cuánto', 'cuánta',
  'cuántos', 'cuántas',
]);

const VOCATIVE_WORDS = new Set([
  'hola', 'oye', 'oiga', 'mira', 'bueno', 'tranquilo', 'tranquila', 'perdón', 'ay', 'oh', 'ah', 'eh',
  'sale', 'órale', 'gracias', 'claro', 'okéi', 'vale', 'mmm', 'uf', 'híjole', 'güey', 'wey', 'neta',
]);

/** Respelling de préstamos y coloquialismos frecuentes en el habla mexicana. */
const LEXICON: Record<string, string> = {
  ok: 'okéi',
  okay: 'okéi',
  okey: 'okéi',
  oki: 'óki',
  wey: 'wéi',
  güey: 'güéi',
  oaxaca: 'oajáca',
  xalapa: 'jalápa',
  texas: 'téjas',
  xochimilco: 'sochimílco',
  pa: 'pa',
  'pa\'': 'pa',
  pos: 'pos',
  wow: 'guáu',
  hey: 'jéi',
  bye: 'bái',
  selfie: 'sélfi',
  wifi: 'wáifai',
};

const UNITS = [
  'cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once',
  'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
  'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete',
  'veintiocho', 'veintinueve',
];
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const HUNDREDS = [
  '', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos',
  'ochocientos', 'novecientos',
];

function below1000(n: number): string {
  if (n < 30) return UNITS[n]!;
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    return u === 0 ? TENS[t]! : `${TENS[t]} y ${UNITS[u]}`;
  }
  if (n === 100) return 'cien';
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return rest === 0 ? HUNDREDS[h]! : `${HUNDREDS[h]} ${below1000(rest)}`;
}

/** Convierte enteros 0..999999 a palabras en español. */
export function numberToSpanishWords(n: number): string {
  if (!Number.isFinite(n) || n < 0 || n > 999999) return String(n);
  const k = Math.floor(n / 1000);
  const rest = n % 1000;
  if (k === 0) return below1000(rest);
  const kWords = k === 1 ? 'mil' : `${below1000(k).replace(/uno$/, 'un')} mil`;
  return rest === 0 ? kWords : `${kWords} ${below1000(rest)}`;
}

const TAG_RE = /\[(pausa|respiro|suspiro|risa|duda)\]/gi;

function classify(sym: V2Symbol): V2Class {
  switch (sym) {
    case 'a':
    case 'e':
    case 'i':
    case 'o':
    case 'u':
      return 'vowel';
    case 'j':
    case 'w':
      return 'glide';
    case 'p':
    case 't':
    case 'k':
      return 'plosive_voiceless';
    case 'b':
    case 'd':
    case 'g':
      return 'plosive_voiced';
    case 'β':
    case 'ð':
    case 'ɣ':
    case 'ʝ':
      return 'approximant';
    case 'm':
    case 'n':
    case 'ɲ':
    case 'ŋ':
      return 'nasal';
    case 'f':
    case 's':
    case 'z':
    case 'x':
      return 'fricative';
    case 'tʃ':
      return 'affricate';
    case 'l':
      return 'lateral';
    case 'ɾ':
      return 'tap';
    case 'r':
      return 'trill';
    case 'h':
      return 'aspiration';
    default:
      return 'pause';
  }
}

const VALID_ONSET_CLUSTER = new Set([
  'pl', 'bl', 'βl', 'kl', 'gl', 'ɣl', 'fl', 'pɾ', 'bɾ', 'βɾ', 'tɾ', 'dɾ', 'ðɾ', 'kɾ', 'gɾ', 'ɣɾ', 'fɾ',
]);

interface RawToken {
  kind: 'word' | 'tag';
  text: string;
  tag?: V2SpecialEvent;
  punctAfter: string;
  openQ: boolean;
  openE: boolean;
  emphasis: boolean;
}

function tokenize(rawText: string): RawToken[] {
  let text = rawText
    .replace(/\.\.\./g, '…')
    .replace(/[—–"«»()]/g, ' ')
    .replace(TAG_RE, (_m, t: string) => ` [${t.toLowerCase()}] `);
  // Números en cifra → palabras.
  text = text.replace(/\d{1,6}/g, (d) => ` ${numberToSpanishWords(parseInt(d, 10))} `);
  const parts = text.split(/\s+/).filter(Boolean);
  const out: RawToken[] = [];
  for (const part of parts) {
    const tagMatch = part.match(/^\[(pausa|respiro|suspiro|risa|duda)\]([.,…?!;:]*)$/i);
    if (tagMatch) {
      out.push({
        kind: 'tag',
        text: part,
        tag: tagMatch[1]!.toLowerCase() as V2SpecialEvent,
        punctAfter: tagMatch[2] ?? '',
        openQ: false,
        openE: false,
        emphasis: false,
      });
      continue;
    }
    const openQ = part.includes('¿');
    const openE = part.includes('¡');
    const punctAfter = part.match(/([.,…?!;:]+)[*"']*$/)?.[1] ?? '';
    const emphasisStar = /^\*+[^*]+\*+/.test(part.replace(/^[¿¡]+/, ''));
    const letters = part.replace(/[^a-zA-ZáéíóúüñÁÉÍÓÚÜÑ']/g, '');
    if (!letters.replace(/'/g, '')) {
      // Puntuación suelta: se acumula en el token anterior.
      if (out.length > 0 && punctAfter) out[out.length - 1]!.punctAfter += punctAfter;
      continue;
    }
    out.push({
      kind: 'word',
      text: letters,
      punctAfter,
      openQ,
      openE,
      emphasis: emphasisStar,
    });
  }
  // Mayúsculas como énfasis sólo si no es todo el texto en mayúsculas.
  const words = out.filter((t) => t.kind === 'word');
  const capsWords = words.filter((t) => t.text.length >= 2 && t.text === t.text.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(t.text));
  if (capsWords.length > 0 && capsWords.length <= words.length * 0.5) {
    for (const t of capsWords) t.emphasis = true;
  }
  return out;
}

function pauseForPunct(p: string): number {
  if (!p) return 0;
  if (p.includes('…')) return 0.55;
  if (p.includes('?') || p.includes('!')) return 0.4;
  if (p.includes('.')) return 0.44;
  if (p.includes(';')) return 0.34;
  if (p.includes(':')) return 0.3;
  if (p.includes(',')) return 0.2;
  return 0;
}

/**
 * Analiza el texto en una representación de habla conectada lista para prosodia y síntesis.
 */
export function analyzeUtteranceV2(rawText: string): V2Utterance {
  const tokens = tokenize(rawText);
  const words: V2Word[] = [];
  const phones: V2Phone[] = [];
  const phrases: V2Phrase[] = [];
  const leadingEvents: V2SpecialEvent[] = [];
  const cleanWords: string[] = [];

  let pendingEvents: V2SpecialEvent[] = [];
  let phraseStartWord = 0;
  let phraseHasQ = false;
  let phraseHasE = false;

  const closePhrase = (punct: string, explicitEnd: boolean) => {
    const wordEnd = words.length - 1;
    if (wordEnd < phraseStartWord) return;
    let type: V2PhraseType = 'declarative';
    const isQ = phraseHasQ || punct.includes('?');
    const isE = phraseHasE || punct.includes('!');
    const phraseWords = words.slice(phraseStartWord, wordEnd + 1);
    if (isQ) {
      type = phraseWords.slice(0, 3).some((w) => w.isWh) ? 'wh' : 'yesno';
    } else if (isE) {
      type = 'exclamation';
    } else if (punct.includes('…')) {
      type = 'suspension';
    } else if (punct.includes(',') || punct.includes(';') || punct.includes(':')) {
      const single = phraseWords.length <= 2;
      const voc =
        single &&
        phraseWords.some(
          (w, i) =>
            VOCATIVE_WORDS.has(w.text.toLowerCase()) ||
            // Nombre propio: mayúscula que no se deba sólo al inicio de oración («Un beso,» no es vocativo)
            (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+$/.test(w.text) &&
              (phraseWords.length === 1 || i > 0) &&
              !FUNCTION_WORDS.has(w.text.toLowerCase()))
        );
      type = voc ? 'vocative' : 'continuation';
    }
    for (const w of phraseWords) w.phraseIdx = phrases.length;
    phrases.push({
      idx: phrases.length,
      wordStart: phraseStartWord,
      wordEnd,
      type,
      pauseAfterSec: explicitEnd ? pauseForPunct(punct) : 0,
      eventsAfter: [],
      punct,
    });
    phraseStartWord = words.length;
    phraseHasQ = false;
    phraseHasE = false;
  };

  for (let ti = 0; ti < tokens.length; ti++) {
    const tok = tokens[ti]!;
    if (tok.kind === 'tag') {
      if (words.length === 0) {
        leadingEvents.push(tok.tag!);
      } else if (phraseStartWord === words.length && phrases.length > 0) {
        phrases[phrases.length - 1]!.eventsAfter.push(tok.tag!);
      } else {
        // Etiqueta a mitad de frase: cierra la frase actual como suspensión breve.
        if (tok.tag === 'pausa' || tok.tag === 'respiro' || tok.tag === 'suspiro') {
          closePhrase(tok.tag === 'pausa' ? '…' : ',', true);
          phrases[phrases.length - 1]!.eventsAfter.push(tok.tag);
        } else {
          // risa / duda dentro de la frase: se interpretan antes de la siguiente palabra.
          pendingEvents.push(tok.tag!);
        }
      }
      continue;
    }
    if (tok.openQ) phraseHasQ = true;
    if (tok.openE) phraseHasE = true;

    let lower = tok.text.toLowerCase().replace(/'/g, '');
    if (LEXICON[lower]) lower = LEXICON[lower]!;
    cleanWords.push(tok.text + tok.punctAfter);

    const wordIdx = words.length;
    const isWh = WH_WORDS.has(lower);
    const isFunction = FUNCTION_WORDS.has(lower) && !tok.emphasis;
    const g2p = textToSpanishPhonemes(lower);
    const firstPhone = phones.length;
    for (const p of g2p) {
      phones.push({
        sym: p.symbol,
        cls: classify(p.symbol),
        grapheme: p.grapheme,
        wordIdx,
        syllIdx: -1,
        stressed: p.stressed,
        nucleus: p.phonemeClass === 'vowel',
        special: undefined,
      });
    }
    words.push({
      idx: wordIdx,
      text: tok.text,
      phraseIdx: -1,
      isFunction,
      isEmphasis: tok.emphasis,
      isWh,
      accentable: !isFunction || tok.emphasis || isWh,
      stressSyll: -1,
      firstSyll: -1,
      lastSyll: -1,
      eventsBefore: pendingEvents,
    });
    pendingEvents = [];

    const p = tok.punctAfter;
    if (/[.?!…;:,]/.test(p)) closePhrase(p, true);
  }
  closePhrase('', false);
  if (phrases.length > 0) {
    const last = phrases[phrases.length - 1]!;
    // La última frase del enunciado no lleva pausa posterior (la cola se agrega al sintetizar).
    last.pauseAfterSec = 0;
    if (pendingEvents.length > 0) last.eventsAfter.push(...pendingEvents);
  }

  applyConnectedSpeechRules(phones, words);
  const syllables = syllabify(phones, words);

  return {
    phones,
    syllables,
    words,
    phrases,
    leadingEvents,
    cleanText: cleanWords.join(' '),
  };
}

function isPhraseBoundaryBetween(words: V2Word[], wa: number, wb: number): boolean {
  if (wa === wb) return false;
  const a = words[wa];
  const b = words[wb];
  if (!a || !b) return true;
  return a.phraseIdx !== b.phraseIdx;
}

function applyConnectedSpeechRules(phones: V2Phone[], words: V2Word[]): void {
  for (let i = 0; i < phones.length; i++) {
    const p = phones[i]!;
    const prev = i > 0 ? phones[i - 1] : undefined;
    const next = i + 1 < phones.length ? phones[i + 1] : undefined;
    const prevLinked = prev && !isPhraseBoundaryBetween(words, prev.wordIdx, p.wordIdx);
    const nextLinked = next && !isPhraseBoundaryBetween(words, p.wordIdx, next.wordIdx);

    // Dos vocales débiles sin acento gráfico: la primera se vuelve semivocal (ciudad, muy, cuidado).
    if (
      p.cls === 'vowel' &&
      (p.sym === 'i' || p.sym === 'u') &&
      next &&
      next.wordIdx === p.wordIdx &&
      next.cls === 'vowel' &&
      (next.sym === 'i' || next.sym === 'u') &&
      next.sym !== p.sym &&
      !/[íú]/.test(p.grapheme)
    ) {
      const wasStressed = p.stressed;
      p.sym = p.sym === 'i' ? 'j' : 'w';
      p.cls = 'glide';
      p.nucleus = false;
      p.stressed = false;
      if (wasStressed) next.stressed = true;
    }

    // Espirantización: /b d g/ → [β ð ɣ] salvo tras pausa o nasal (y /d/ tras /l/).
    if (p.sym === 'b' || p.sym === 'd' || p.sym === 'g') {
      if (prev && prevLinked) {
        const afterNasal = prev.cls === 'nasal';
        const dAfterL = p.sym === 'd' && prev.sym === 'l';
        if (!afterNasal && !dAfterL) {
          p.sym = p.sym === 'b' ? 'β' : p.sym === 'd' ? 'ð' : 'ɣ';
          p.cls = 'approximant';
        }
      }
    }

    // /d/ final de palabra muy débil (verdad, usted, ciudad).
    if ((p.sym === 'd' || p.sym === 'ð') && (!next || next.wordIdx !== p.wordIdx)) {
      p.sym = 'ð';
      p.cls = 'approximant';
      p.weak = true;
    }

    // Asimilación nasal de punto de articulación (también entre palabras).
    if (p.sym === 'n' && next && (next.wordIdx === p.wordIdx || nextLinked)) {
      if (next.sym === 'p' || next.sym === 'b' || next.sym === 'β' || next.sym === 'm' || next.sym === 'f') {
        p.sym = 'm';
      } else if (next.sym === 'k' || next.sym === 'g' || next.sym === 'ɣ' || next.sym === 'x') {
        p.sym = 'ŋ';
      }
    }

    // Sonorización de /s/ ante consonante sonora (mismo → [mizmo], los dedos).
    if (
      p.sym === 's' &&
      next &&
      (next.wordIdx === p.wordIdx || nextLinked) &&
      (next.cls === 'nasal' ||
        next.cls === 'lateral' ||
        next.cls === 'approximant' ||
        next.cls === 'plosive_voiced' ||
        next.cls === 'tap' ||
        next.cls === 'trill')
    ) {
      p.sym = 'z';
    }
  }
  // Re-espirantización tras cambios (p.ej. /b/ tras /n/→/m/ sigue oclusiva: correcto).
}

function isOnsetCluster(a: V2Phone, b: V2Phone): boolean {
  return VALID_ONSET_CLUSTER.has(`${a.sym}${b.sym}`);
}

/**
 * Silabifica toda la secuencia (con resilabificación entre palabras dentro de una frase).
 * Las sílabas se asignan a la palabra de su núcleo.
 */
function syllabify(phones: V2Phone[], words: V2Word[]): V2Syllable[] {
  const syllables: V2Syllable[] = [];
  const nuclei: number[] = [];
  for (let i = 0; i < phones.length; i++) {
    if (phones[i]!.nucleus) nuclei.push(i);
  }
  if (nuclei.length === 0) {
    // Sin vocales (p.ej. "mmm"): una sola pseudo-sílaba.
    if (phones.length > 0) {
      syllables.push({ idx: 0, wordIdx: phones[0]!.wordIdx, phraseIdx: 0, start: 0, end: phones.length, nucleus: 0, stressed: true });
      for (const p of phones) p.syllIdx = 0;
    }
    return syllables;
  }
  // Límites: entre núcleo k y k+1, decide dónde empieza la sílaba k+1.
  const starts: number[] = [0];
  for (let k = 0; k + 1 < nuclei.length; k++) {
    const a = nuclei[k]!;
    const b = nuclei[k + 1]!;
    const nucA = phones[a]!;
    const nucB = phones[b]!;
    // Entre frases distintas no hay resilabificación.
    const boundaryPhrase = isPhraseBoundaryBetween(words, nucA.wordIdx, nucB.wordIdx);
    // Consonantes/glides intermedios
    let firstCons = a + 1;
    // glides tras núcleo A pertenecen a A (coda vocálica) si les sigue consonante o fin
    let lastCons = b - 1;
    // glides justo antes de B pertenecen a B (diptongo creciente)
    while (lastCons >= firstCons && phones[lastCons]!.cls === 'glide') lastCons--;
    while (firstCons <= lastCons && phones[firstCons]!.cls === 'glide') firstCons++;
    const consCount = lastCons - firstCons + 1;
    let startB: number;
    if (boundaryPhrase) {
      // Toda consonante final de palabra se queda en su palabra.
      let s = b;
      while (s - 1 > a && phones[s - 1]!.wordIdx === nucB.wordIdx) s--;
      startB = s;
    } else if (consCount <= 0) {
      startB = lastCons + 1; // hiato o glide de B
      if (startB <= a) startB = a + 1;
    } else if (consCount === 1) {
      startB = firstCons;
    } else if (consCount === 2) {
      startB = isOnsetCluster(phones[firstCons]!, phones[firstCons + 1]!) ? firstCons : firstCons + 1;
    } else {
      const c1 = phones[lastCons - 1]!;
      const c2 = phones[lastCons]!;
      startB = isOnsetCluster(c1, c2) ? lastCons - 1 : lastCons;
    }
    starts.push(Math.max(a + 1, Math.min(b, startB)));
  }
  for (let k = 0; k < nuclei.length; k++) {
    const start = starts[k]!;
    const end = k + 1 < nuclei.length ? starts[k + 1]! : phones.length;
    const nuc = nuclei[k]!;
    const nucPhone = phones[nuc]!;
    syllables.push({
      idx: k,
      wordIdx: nucPhone.wordIdx,
      phraseIdx: words[nucPhone.wordIdx]?.phraseIdx ?? 0,
      start,
      end,
      nucleus: nuc,
      stressed: nucPhone.stressed && !nucPhone.special,
    });
    for (let i = start; i < end; i++) phones[i]!.syllIdx = k;
  }
  // Datos de palabra: primera/última sílaba y sílaba tónica.
  for (const syl of syllables) {
    const w = words[syl.wordIdx];
    if (!w) continue;
    if (w.firstSyll < 0) w.firstSyll = syl.idx;
    w.lastSyll = syl.idx;
    if (syl.stressed && w.stressSyll < 0) w.stressSyll = syl.idx;
  }
  for (const w of words) {
    if (w.stressSyll < 0 && w.firstSyll >= 0) {
      // Palabras sin acento léxico marcado (función): llana por defecto.
      w.stressSyll = w.lastSyll - 1 >= w.firstSyll ? w.lastSyll - 1 : w.firstSyll;
      if (!w.isFunction) syllables[w.stressSyll]!.stressed = true;
    }
  }
  return syllables;
}
