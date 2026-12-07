/**
 * VOICE ENGINE 2.0 — pruebas de regresión (fonología, fuente LF, síntesis, actuación, identidades,
 * enrutamiento de criaturas, cadena de diálogo y demo «Voz Viva»).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTING_VOICE_EMOTIONS_V2,
  CREATURE_VOICE_EMOTIONS,
  HUMAN_VOICE_EMOTIONS,
  VOICE_ENGINE_CAPABILITIES,
  getVoiceProfileById,
  synthesizeSpanishFormantVoice,
  synthesizeSpanishVoiceCached,
  type GeneratedVoiceAsset,
  type VoiceEmotionId,
} from '../voiceEngine';
import { cleanDialogueDisplayText } from '../dialogueScheduler';
import { synthesizeDialogueScript } from '../dialogueEngine';
import {
  analyzeUtteranceV2,
  getLastVoiceV2Diagnostics,
  numberToSpanishWords,
  resolveActing,
  resolveActingAmount,
  resolveIdentityV2,
} from './index';
import { getLfTables, sampleLf } from './lfGlottal';
import { VOICE_LAB_IDENTITIES, VOICE_LAB_MANDATORY_PHRASES, createVoiceLabConversationScript } from './labContent';
import { createVozVivaProject, evaluateVozVivaScene } from '../../cinema/vozViva/vozVivaProduction';
import { renderFrecuencia404MasterAudio } from '../../cinema/audioStudioDemo/frecuencia404Timeline';

function synthV2(text: string, profileId: string, emotion: VoiceEmotionId = 'neutralidad', level?: 'sutil' | 'moderada' | 'intensa'): GeneratedVoiceAsset {
  const p = getVoiceProfileById(profileId);
  return synthesizeSpanishFormantVoice(
    {
      id: `t-${profileId}-${emotion}`,
      characterId: p.characterId,
      profileId: p.id,
      text,
      engine: 'formant_es_mx_v2',
      emotion,
      speed: 1,
      pitchShiftSemitones: 0,
      volume: 1,
      emotionIntensity: level,
    },
    p
  );
}

function activeRms(pcm: Float32Array): number {
  const fr = 480;
  let sum = 0;
  let n = 0;
  for (let i = 0; i + fr <= pcm.length; i += fr) {
    let e = 0;
    for (let k = 0; k < fr; k++) e += pcm[i + k]! * pcm[i + k]!;
    const r = Math.sqrt(e / fr);
    if (r > 0.01) {
      sum += r * r;
      n++;
    }
  }
  return n ? Math.sqrt(sum / n) : 0;
}

function f0SpanSt(): number {
  const d = getLastVoiceV2Diagnostics();
  assert.ok(d);
  const st = d.plan.f0Targets.map((t) => t.st);
  return Math.max(...st) - Math.min(...st);
}

test('v2: capacidades y emociones sin alterar los conteos históricos', () => {
  assert.equal(VOICE_ENGINE_CAPABILITIES.formant_es_mx_v2.supportsWavExport, true);
  assert.equal(ACTING_VOICE_EMOTIONS_V2.length, 15);
  assert.equal(HUMAN_VOICE_EMOTIONS.length, 9);
  assert.equal(CREATURE_VOICE_EMOTIONS.length, 7);
  const labels = ACTING_VOICE_EMOTIONS_V2.map((e) => e.label).join(',');
  for (const l of ['Vergüenza', 'Sorpresa', 'Afecto', 'Sarcasmo', 'Humor', 'Cansancio', 'Alivio', 'Susurros', 'Gritos']) {
    assert.ok(labels.includes(l), `falta ${l}`);
  }
});

test('v2 fonología: tipos de frase, acento, habla conectada y números', () => {
  assert.deepEqual(analyzeUtteranceV2('¿Cómo estás?').phrases.map((p) => p.type), ['wh']);
  assert.deepEqual(analyzeUtteranceV2('¿Vienes con nosotros?').phrases.map((p) => p.type), ['yesno']);
  assert.deepEqual(analyzeUtteranceV2('¡No manches!').phrases.map((p) => p.type), ['exclamation']);
  assert.deepEqual(analyzeUtteranceV2('Daniel, ven acá.').phrases.map((p) => p.type), ['vocative', 'declarative']);
  assert.deepEqual(analyzeUtteranceV2('Un beso, Juan.').phrases.map((p) => p.type), ['continuation', 'declarative']);
  // n → m ante bilabial; espirantización intervocálica
  const syms = analyzeUtteranceV2('Un beso').phones.map((p) => p.sym).join('');
  assert.ok(syms.startsWith('umb'), syms);
  assert.ok(analyzeUtteranceV2('los dedos').phones.some((p) => p.sym === 'ð'));
  assert.equal(numberToSpanishWords(25), 'veinticinco');
  assert.equal(numberToSpanishWords(1999), 'mil novecientos noventa y nueve');
});

test('v2 fuente LF: tablas finitas y normalizadas', () => {
  const tables = getLfTables();
  const out = { dflow: 0, flow: 0 };
  for (const rd of [0.3, 0.9, 1.4, 2.9]) {
    let sum = 0;
    for (let k = 0; k < 256; k++) {
      sampleLf(tables, rd, k / 256, out);
      assert.ok(Number.isFinite(out.dflow) && Number.isFinite(out.flow));
      assert.ok(out.flow >= -1e-6 && out.flow <= 1 + 1e-6);
      sum += out.dflow;
    }
    assert.ok(Math.abs(sum / 256) < 0.2, `media de la derivada ${sum / 256}`);
  }
});

test('v2: frases obligatorias con todas las identidades → audio válido, visemas alineados', () => {
  for (const ph of VOICE_LAB_MANDATORY_PHRASES) {
    const a = synthV2(ph.text, ph.profileId, ph.emotion, ph.level);
    assert.equal(a.engine, 'formant_es_mx_v2');
    assert.equal(a.sampleRate, 24000);
    assert.ok(a.pcm && a.pcm.length > 0);
    let peak = 0;
    for (const v of a.pcm!) {
      assert.ok(Number.isFinite(v));
      peak = Math.max(peak, Math.abs(v));
    }
    assert.ok(peak <= 0.98 && peak > 0.1, `pico ${peak} en «${ph.text}»`);
    assert.ok(a.durationSec > 0.8 && a.durationSec < 4.5, `duración ${a.durationSec} en «${ph.text}»`);
    let last = 0;
    for (const c of a.visemeCues) {
      assert.ok(c.startSec >= last - 1e-6 && c.endSec > c.startSec && c.endSec <= a.durationSec + 1e-3);
      last = c.startSec;
    }
    assert.ok(a.visemeCues.length >= 6);
  }
});

test('v2: determinista (misma petición → mismas muestras)', () => {
  const a = synthV2('Te dije que no hicieras eso.', 'voice-mateo', 'enojo', 'moderada');
  const b = synthV2('Te dije que no hicieras eso.', 'voice-mateo', 'enojo', 'moderada');
  assert.equal(a.pcm!.length, b.pcm!.length);
  for (let i = 0; i < a.pcm!.length; i += 97) assert.equal(a.pcm![i], b.pcm![i]);
});

test('v2: criaturas, robots y entidades conservan su motor artificial 1.1', () => {
  for (const id of ['voice-entidad-01', 'voice-robot-ax7', 'voice-bestia-profunda']) {
    const a = synthV2('Hola, humano.', id, 'neutralidad');
    assert.equal(a.engine, 'formant_es_mx', id);
  }
});

test('v2 actuación: emociones multiparámetro y niveles de intensidad', () => {
  const text = 'Pensé que ya no volverías.';
  const grito = synthV2(text, 'voice-daniel', 'gritos', 'intensa');
  const susurro = synthV2(text, 'voice-daniel', 'susurros', 'moderada');
  assert.ok(activeRms(grito.pcm!) > activeRms(susurro.pcm!) * 1.4, 'gritos > susurros en sonoridad');
  const triste = synthV2(text, 'voice-elena', 'tristeza', 'moderada');
  const alegre = synthV2(text, 'voice-elena', 'alegria', 'moderada');
  assert.ok(triste.durationSec > alegre.durationSec, 'tristeza más lenta que alegría');
  synthV2('¿En serio?', 'voice-daniel', 'sorpresa', 'sutil');
  const spanSutil = f0SpanSt();
  synthV2('¿En serio?', 'voice-daniel', 'sorpresa', 'intensa');
  const spanIntensa = f0SpanSt();
  assert.ok(spanIntensa > spanSutil, `rango F0 intensa ${spanIntensa} > sutil ${spanSutil}`);
  // Cada emoción produce una actuación distinta de la neutral
  const neutral = resolveActing('neutralidad', 0.65);
  for (const e of ACTING_VOICE_EMOTIONS_V2) {
    if (e.id === 'neutralidad') continue;
    const act = resolveActing(e.id, 0.65);
    const changed = (Object.keys(neutral) as (keyof typeof neutral)[]).filter((k) => act[k] !== neutral[k]);
    assert.ok(changed.length >= 4, `${e.id} cambia sólo ${changed.length} parámetros`);
  }
  assert.ok(resolveActingAmount(undefined, 'intensa') > resolveActingAmount(undefined, 'sutil'));
});

test('v2 identidades: Pedro, Elena, Daniel, Mateo y Bruno son timbres distintos (no una voz transpuesta)', () => {
  const ids = VOICE_LAB_IDENTITIES.slice(0, 5).map((i) => resolveIdentityV2(getVoiceProfileById(i.profileId)));
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i]!;
      const b = ids[j]!;
      const ratios = a.formantScale.map((k, n) => k / b.formantScale[n]!);
      const nonUniform = Math.max(...ratios) - Math.min(...ratios) > 0.015;
      const sourceDiff = Math.abs(a.rd - b.rd) > 0.04 || Math.abs(a.aspiration - b.aspiration) > 0.01;
      assert.ok(nonUniform || sourceDiff, `identidades ${i} y ${j} demasiado parecidas`);
    }
  }
  const elena = ids[1]!;
  const mateo = ids[3]!;
  assert.ok(elena.f0 > mateo.f0 * 1.5);
});

test('v2 dialogue engine: conversación sin solapes, motor 2.0 y subtítulos limpios', () => {
  const conv = synthesizeDialogueScript(createVoiceLabConversationScript('formant_es_mx_v2'));
  assert.equal(conv.turns.length, 5);
  for (let i = 0; i < conv.turns.length; i++) {
    assert.equal(conv.turns[i]!.asset.engine, 'formant_es_mx_v2');
    if (i > 0) assert.ok(conv.turns[i]!.startSec >= conv.turns[i - 1]!.endSec - 1e-3);
  }
  assert.ok(conv.durationSec >= conv.turns[conv.turns.length - 1]!.endSec);
  // Guion histórico (sin voiceEngine) sigue en 1.1
  const hist = createVoiceLabConversationScript('formant_es_mx');
  delete hist.voiceEngine;
  const a = synthesizeSpanishVoiceCached({
    id: 'hist', characterId: 'daniel', profileId: 'voice-daniel', text: hist.turns[0]!.text,
    engine: hist.voiceEngine ?? 'formant_es_mx', emotion: 'neutralidad', speed: 1, pitchShiftSemitones: 0, volume: 1,
  });
  assert.equal(a.engine, 'formant_es_mx');
});

test('subtítulos: se eliminan todas las etiquetas de dirección vocal y el énfasis', () => {
  assert.equal(cleanDialogueDisplayText('[risa] ¿A esta hora? [pausa] ¡Va!'), '¿A esta hora? ¡Va!');
  assert.equal(cleanDialogueDisplayText('Ah, claro, *seguro* que fue mi culpa [suspiro].'), 'Ah, claro, seguro que fue mi culpa.');
  assert.equal(cleanDialogueDisplayText('Hola [respiro] amigo'), 'Hola amigo');
});

test('demo «Voz Viva»: 30-45 s, sin solapes, exportable, cámara con el hablante', () => {
  const project = createVozVivaProject();
  assert.equal(project.dialogueScript.voiceEngine, 'formant_es_mx_v2');
  const r = renderFrecuencia404MasterAudio(project);
  assert.ok(r.effectiveDurationSec >= 30 && r.effectiveDurationSec <= 45, `duración ${r.effectiveDurationSec}`);
  assert.equal(r.validation.canExport, true);
  assert.equal(r.validation.stats.accidentalOverlaps, 0);
  assert.equal(r.subtitleCues.length, project.dialogueScript.turns.length);
  for (const c of r.subtitleCues) assert.ok(!/[[\]*]/.test(c.text), c.text);
  let peak = 0;
  for (const v of r.masterMix.left) peak = Math.max(peak, Math.abs(v));
  assert.ok(peak > 0.2 && peak <= 1);
  const props = new Proxy({}, { get: () => 0.9 }) as never;
  const sched = r.schedulePlan.entries;
  const mid = sched[4]!; // Daniel
  const ev = evaluateVozVivaScene({
    timeSec: (mid.startSec + mid.endSec) / 2,
    project,
    elenaProps: props,
    danielProps: props,
    visemeMap: r.visemeMap,
    scheduledDialogues: sched,
    effectiveDurationSec: r.effectiveDurationSec,
  });
  assert.equal(ev.daniel.speaking, true);
  assert.equal(ev.entityCore.active, false);
  assert.ok(ev.shot.label.includes('Daniel'), ev.shot.label);
});
