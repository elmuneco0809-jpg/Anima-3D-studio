/**
 * VOICE ENGINE 2.0 — Human Voice Evolution (`formant_es_mx_v2`)
 * Pedro Unified Studio · motor local, determinista, sin red y sin dependencias externas.
 *
 * Cadena: texto → fonología del habla conectada → plan prosódico (duración, entonación ES-MX,
 * actuación emocional, identidad vocal) → pistas de parámetros continuas → fuente LF + tracto en
 * cascada con par nasal + fricción paralela → normalización por sonoridad → PCM 24 kHz + visemas.
 */

import {
  applyVocalEffectsChain,
  type GeneratedVoiceAsset,
  type SpanishPhonemeClass,
  type SpanishPhonemeSymbol,
  type SpanishPhonemeToken,
  type VoiceCharacterProfile,
  type VoiceGenerationRequest,
  type VoiceVisemeCue,
} from '../voiceEngine';
import type { HumanVisemeId } from '../../humanStudio/humanTypes';
import { analyzeUtteranceV2, type V2Symbol } from './phonology';
import { hashString, planUtteranceV2, type V2Plan } from './planner';
import { renderPlanV2 } from './renderer';
import {
  resolveActing,
  resolveActingAmount,
  resolveIdentityV2,
  type ActingIntensityLevel,
} from './performance';

export {
  ACTING_EMOTION_IDS_V2,
  ACTING_INTENSITY_LEVELS,
  ACTING_PROFILES_V2,
  hasDedicatedIdentityV2,
  resolveActing,
  resolveActingAmount,
  resolveIdentityV2,
  type ActingIntensityLevel,
  type V2Acting,
  type V2Identity,
} from './performance';
export { analyzeUtteranceV2, numberToSpanishWords } from './phonology';
export { planUtteranceV2 } from './planner';

export const VOICE_ENGINE_V2_VERSION = '2.0.0';

const VISEME: Record<string, HumanVisemeId> = {
  a: 'A',
  e: 'E',
  i: 'I',
  o: 'O',
  u: 'U',
  j: 'I',
  w: 'U',
  p: 'MBP',
  b: 'MBP',
  β: 'MBP',
  m: 'MBP',
  f: 'FV',
  t: 'TDN',
  d: 'TDN',
  ð: 'TDN',
  n: 'TDN',
  ɲ: 'TDN',
  ŋ: 'TDN',
  k: 'TDN',
  g: 'TDN',
  ɣ: 'A',
  s: 'S',
  z: 'S',
  x: 'S',
  tʃ: 'SH',
  ʝ: 'SH',
  l: 'L',
  ɾ: 'R',
  r: 'R',
  h: 'A',
};

function toBaseSymbol(sym: V2Symbol): SpanishPhonemeSymbol | null {
  if (sym === 'ŋ') return 'n';
  if (sym === 'z') return 's';
  if (sym === 'h') return null;
  return sym;
}

function baseClass(sym: SpanishPhonemeSymbol): SpanishPhonemeClass {
  if ('aeiou'.includes(sym) && sym.length === 1) return 'vowel';
  if (sym === 'j' || sym === 'w') return 'glide';
  if (sym === 'p' || sym === 't' || sym === 'k') return 'plosive_voiceless';
  if (sym === 'b' || sym === 'd' || sym === 'g') return 'plosive_voiced';
  if (sym === 'β' || sym === 'ð' || sym === 'ɣ' || sym === 'ʝ') return 'approximant';
  if (sym === 'm' || sym === 'n' || sym === 'ɲ') return 'nasal';
  if (sym === 'f' || sym === 's' || sym === 'x') return 'fricative';
  if (sym === 'tʃ') return 'affricate';
  if (sym === 'l') return 'lateral';
  if (sym === 'ɾ') return 'tap';
  if (sym === 'r') return 'trill';
  return 'pause';
}

export interface VoiceV2Diagnostics {
  plan: V2Plan;
  speechRateSylPerSec: number;
  phraseTypes: string[];
}

let lastDiagnostics: VoiceV2Diagnostics | null = null;

/** Último plan sintetizado (para el laboratorio y pruebas). */
export function getLastVoiceV2Diagnostics(): VoiceV2Diagnostics | null {
  return lastDiagnostics;
}

export function synthesizeHumanVoiceV2(
  req: VoiceGenerationRequest,
  profile: VoiceCharacterProfile
): GeneratedVoiceAsset {
  const sr = 24000;
  const utt = analyzeUtteranceV2(req.text);
  const amount = resolveActingAmount(req.intensity, req.emotionIntensity as ActingIntensityLevel | number | undefined);
  const acting = resolveActing(req.emotion, amount);
  const identity = resolveIdentityV2(profile);
  const pitchShift = req.pitchShiftSemitones || 0;
  if (pitchShift !== 0) {
    identity.f0 *= Math.pow(2, pitchShift / 12);
    identity.formantScale = identity.formantScale.map((k) => k * Math.pow(2, pitchShift / 60)) as typeof identity.formantScale;
  }
  const seed = hashString(
    `${req.text}|${profile.id}|${req.emotion}|${amount.toFixed(2)}|${req.speed.toFixed(2)}|${pitchShift}`
  );
  const plan = planUtteranceV2(utt, {
    speed: req.speed * identity.tempo * acting.rateMul,
    identity,
    acting,
    seed,
    pauseScale: req.pauseScale ?? 1,
    reactionEffect: req.reactionEffect,
    preBreathSec: req.preBreathSec,
  });
  const { pcm: raw } = renderPlanV2(plan, identity, acting, {
    sampleRate: sr,
    seed,
    volume: req.volume,
  });

  const fx = { ...(profile.defaultEffects ?? {}), ...(req.effects ?? {}) };
  const pcm = Object.keys(fx).length > 0 ? applyVocalEffectsChain(raw, sr, fx) : raw;

  // Visemas alineados con los segmentos reales del plan
  const visemeCues: VoiceVisemeCue[] = [];
  const precisionMul = Math.max(0.8, Math.min(1.08, 1 + 0.12 * acting.precision)) * (acting.whisper > 0.5 ? 0.85 : 1);
  for (const s of plan.segments) {
    if (s.cls === 'silence' || s.event === 'breath') continue;
    const vis = VISEME[s.sym as string] ?? 'A';
    const base =
      s.cls === 'vowel'
        ? s.event === 'filler'
          ? 0.5
          : s.stressed
            ? 0.96
            : 0.78
        : s.cls === 'glide'
          ? 0.68
          : s.cls === 'aspiration'
            ? 0.35
            : 0.62;
    visemeCues.push({
      startSec: Number(s.start.toFixed(3)),
      endSec: Number((s.start + s.dur).toFixed(3)),
      viseme: vis,
      strength: Math.min(1, base * precisionMul),
      syllable: s.phoneIdx >= 0 ? utt.phones[s.phoneIdx]!.grapheme : s.event ?? '',
    });
  }

  // Fonemas en formato histórico (compatibilidad con el Laboratorio de Pronunciación)
  const phonemes: SpanishPhonemeToken[] = [];
  for (let i = 0; i < utt.phones.length; i++) {
    const p = utt.phones[i]!;
    const sym = toBaseSymbol(p.sym);
    if (!sym) continue;
    const w = utt.words[p.wordIdx];
    const ph = w ? utt.phrases[w.phraseIdx] : undefined;
    const isLastOfPhrase = ph && w && w.idx === ph.wordEnd && utt.phones[i + 1]?.wordIdx !== p.wordIdx;
    phonemes.push({
      symbol: sym,
      grapheme: p.grapheme,
      phonemeClass: baseClass(sym),
      stressed: p.nucleus && p.stressed,
      wordIndex: p.wordIdx,
      clauseType:
        ph?.type === 'yesno' || ph?.type === 'wh' ? 'question' : ph?.type === 'exclamation' ? 'exclamation' : 'statement',
      pauseSec: isLastOfPhrase ? ph!.pauseAfterSec : 0,
      viseme: VISEME[p.sym as string] ?? 'A',
    });
  }

  lastDiagnostics = {
    plan,
    speechRateSylPerSec: plan.speechRate,
    phraseTypes: utt.phrases.map((p) => p.type),
  };

  return {
    requestId: req.id,
    characterId: req.characterId,
    profileId: profile.id,
    text: req.text,
    engine: 'formant_es_mx_v2',
    sampleRate: sr,
    durationSec: Number((pcm.length / sr).toFixed(3)),
    pcm,
    visemeCues,
    phonemes,
    lipSyncMethod: 'phoneme_alignment',
    exportableToVideo: true,
    honestNotice:
      'Voice Engine 2.0 (Human Voice Evolution): síntesis local fuente-filtro con fuente glotal LF, coarticulación continua, prosodia ES-MX por frases y actuación emocional multiparámetro. 24 kHz, sin red ni modelos externos. No equivale a una voz neuronal ni a un actor real.',
    createdAt: new Date().toISOString(),
  };
}
