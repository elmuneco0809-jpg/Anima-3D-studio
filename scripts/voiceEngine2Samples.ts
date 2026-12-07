/**
 * Genera las muestras WAV del Laboratorio A/B/C de Voice Engine 2.0 (reproducible, sin red).
 *   ./node_modules/.bin/tsx scripts/voiceEngine2Samples.ts [carpeta_salida]
 * Salida por defecto: docs/audio/voice_engine_2/samples/
 *   A_v1.0/, B_v1.1/, C_v2.0/ → 9 frases obligatorias (mismo texto, identidad y emoción)
 *   C_v2.0_emociones/          → misma frase y misma identidad con distintas emociones
 *   identidades/               → misma frase con Pedro, Elena, Daniel, Mateo, Bruno (B y C)
 *   conversacion/              → conversación Elena ↔ Daniel en A, B y C (estéreo, Dialogue Engine)
 *   extra_C_v2.0/              → preguntas, coloquialismos y emociones adicionales (sólo C)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  getVoiceProfileById,
  synthesizeSpanishFormantVoice,
  type VoiceEmotionId,
  type VoiceEngineProviderId,
} from '../src/audio/voiceEngine';
import { synthesizeDialogueScript } from '../src/audio/dialogueEngine';
import {
  VOICE_LAB_EMOTION_SWEEP,
  VOICE_LAB_ENGINES,
  VOICE_LAB_EXTRA_PHRASES,
  VOICE_LAB_IDENTITIES,
  VOICE_LAB_MANDATORY_PHRASES,
  createVoiceLabConversationScript,
} from '../src/audio/voiceEngine2/labContent';
import type { ActingIntensityLevel } from '../src/audio/voiceEngine2/performance';

const OUT = process.argv[2] ?? 'docs/audio/voice_engine_2/samples';

function wav(chs: Float32Array[], sr: number): Buffer {
  const nc = chs.length;
  const n = chs[0]!.length;
  const b = Buffer.alloc(44 + n * nc * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * nc * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(nc, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * nc * 2, 28);
  b.writeUInt16LE(nc * 2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * nc * 2, 40);
  for (let i = 0; i < n; i++)
    for (let c = 0; c < nc; c++)
      b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, chs[c]![i]!)) * 32767), 44 + (i * nc + c) * 2);
  return b;
}

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase().slice(0, 40);

const rows: string[] = ['archivo,motor,perfil,emocion,nivel,duracion_s,pico,render_ms,texto'];

function save(dir: string, name: string, text: string, profileId: string, emotion: VoiceEmotionId, level: ActingIntensityLevel, engine: VoiceEngineProviderId) {
  const p = getVoiceProfileById(profileId);
  const t0 = performance.now();
  const a = synthesizeSpanishFormantVoice(
    { id: name, characterId: p.characterId, profileId: p.id, text, engine, emotion, speed: 1, pitchShiftSemitones: 0, volume: 1, emotionIntensity: level },
    p
  );
  const ms = performance.now() - t0;
  const pcm = a.pcm ?? new Float32Array(0);
  let pk = 0;
  for (const v of pcm) pk = Math.max(pk, Math.abs(v));
  mkdirSync(join(OUT, dir), { recursive: true });
  writeFileSync(join(OUT, dir, `${name}.wav`), wav([pcm], a.sampleRate));
  rows.push(`${dir}/${name}.wav,${a.engine},${p.name},${emotion},${level},${a.durationSec.toFixed(3)},${pk.toFixed(3)},${ms.toFixed(0)},"${text}"`);
}

const DIR: Record<string, string> = { A: 'A_v1.0', B: 'B_v1.1', C: 'C_v2.0' };
VOICE_LAB_MANDATORY_PHRASES.forEach((ph, i) => {
  for (const e of VOICE_LAB_ENGINES) {
    save(DIR[e.slot]!, `${String(i + 1).padStart(2, '0')}_${ph.id}_${slug(getVoiceProfileById(ph.profileId).name)}_${ph.emotion}`, ph.text, ph.profileId, ph.emotion, ph.level, e.engine);
  }
});
for (const sw of VOICE_LAB_EMOTION_SWEEP) {
  save('C_v2.0_emociones', `elena_${sw.emotion}_${sw.level}`, 'Pensé que ya no volverías.', 'voice-elena', sw.emotion, sw.level, 'formant_es_mx_v2');
  save('C_v2.0_emociones', `daniel_${sw.emotion}_${sw.level}`, 'No sabía que ibas a venir.', 'voice-daniel', sw.emotion, sw.level, 'formant_es_mx_v2');
}
for (const lv of ['sutil', 'moderada', 'intensa'] as const) {
  save('C_v2.0_emociones', `daniel_sorpresa_niveles_${lv}`, '¡No manches! ¿En serio?', 'voice-daniel', 'sorpresa', lv, 'formant_es_mx_v2');
}
for (const id of VOICE_LAB_IDENTITIES) {
  for (const [slot, eng] of [['B', 'formant_es_mx'], ['C', 'formant_es_mx_v2']] as const) {
    save('identidades', `${slot}_${slug(id.label)}`, 'Hola, ¿cómo estás? Tranquilo, todo va a estar bien.', id.profileId, 'neutralidad', 'moderada', eng);
  }
}
VOICE_LAB_EXTRA_PHRASES.forEach((ph) => {
  save('extra_C_v2.0', `${ph.id}_${slug(getVoiceProfileById(ph.profileId).name)}_${ph.emotion}`, ph.text, ph.profileId, ph.emotion, ph.level, 'formant_es_mx_v2');
});
for (const e of VOICE_LAB_ENGINES) {
  const conv = synthesizeDialogueScript(createVoiceLabConversationScript(e.engine));
  mkdirSync(join(OUT, 'conversacion'), { recursive: true });
  writeFileSync(join(OUT, 'conversacion', `${e.slot}_conversacion_elena_daniel.wav`), wav([conv.left, conv.right], conv.sampleRate));
  rows.push(`conversacion/${e.slot}_conversacion_elena_daniel.wav,${e.engine},Elena+Daniel,varias,varias,${conv.durationSec.toFixed(3)},,,"conversación de 5 turnos"`);
}
writeFileSync(join(OUT, 'indice_muestras.csv'), rows.join('\n') + '\n');
console.log(`${rows.length - 1} muestras en ${OUT}`);
