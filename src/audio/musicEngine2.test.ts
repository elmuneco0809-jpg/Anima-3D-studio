/**
 * Music Engine 2.0 (dic-08): partitura determinista, estilos, marcadores (golpe, silencio, remate) y síntesis.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChord, composeScore, scoreStats } from './musicComposer';
import { encodeStereoWav, renderScore } from './musicScoreRenderer';
import { MUSIC_STYLE_IDS, MUSIC_STYLE_LIBRARY } from './musicStyleLibrary';
import { analyzeNarration, alignTextToPhrases } from './narrationAnalysis';

const rmsDb = (l: Float32Array, a: number, b: number, sr: number) => {
  let s = 0;
  const i0 = Math.floor(a * sr);
  const i1 = Math.floor(b * sr);
  for (let i = i0; i < i1; i++) s += l[i]! * l[i]!;
  return 10 * Math.log10(Math.max(1e-12, s / Math.max(1, i1 - i0)));
};

test('partitura: determinista por semilla, duración objetivo y coherencia tonal en los 9 estilos', () => {
  assert.equal(MUSIC_STYLE_IDS.length, 9);
  for (const styleId of MUSIC_STYLE_IDS) {
    const a = composeScore({ styleId, seed: 11, durationSec: 20 });
    const b = composeScore({ styleId, seed: 11, durationSec: 20 });
    assert.deepEqual(a, b, `${styleId} determinista`);
    const st = scoreStats(a);
    assert.ok(st.notes > 40, `${styleId}: ${st.notes} notas`);
    assert.ok(st.clashRatio < 0.02, `${styleId}: ${(st.clashRatio * 100).toFixed(1)} % de notas que chocan con su compás`);
    assert.ok(st.outOfScaleRatio < 0.3, `${styleId}: ${(st.outOfScaleRatio * 100).toFixed(1)} % fuera del modo`);
    assert.ok(a.chordsPerBar.length * (60 / a.bpm) * a.meter[0] >= 20 - 1e-6);
    // ningún acorde disminuido sin pedirlo, en ningún modo del estilo
    for (const mode of MUSIC_STYLE_LIBRARY[styleId].modes) for (const prog of Object.values(MUSIC_STYLE_LIBRARY[styleId].progressions)) for (const ch of prog!.flat()) {
      if (ch.quality === 'dim') continue;
      const { pcs, rootPc } = buildChord(57, mode, ch);
      const ivs = pcs.map((p) => (p - rootPc + 12) % 12);
      assert.ok(!(ivs.includes(3) && ivs.includes(6) && !ivs.includes(7)), `${styleId}/${mode}: grado ${ch.degree} disminuido`);
    }
    // otra semilla → otra pieza
    const c = composeScore({ styleId, seed: 12, durationSec: 20 });
    assert.notDeepEqual(a.tracks, c.tracks);
  }
});

test('marcadores: golpe exacto, silencio intencional y remate final con todo lo demás cortado', () => {
  const sr = 16000;
  const score = composeScore({
    styleId: 'documental_cientifico',
    seed: 3,
    durationSec: 16,
    markers: [
      { id: 'g', kind: 'golpe', sec: 4.0, label: 'golpe', intensity: 1.2 },
      { id: 's', kind: 'silencio', sec: 7.0, label: 'grosería' },
      { id: 'r', kind: 'retoma', sec: 8.2, label: 'retoma' },
      { id: 'f', kind: 'remate', sec: 14.0, label: 'remate' },
    ],
  });
  // el golpe principal cae en el tiempo 1 de un compás (tempo ±4 % + rejilla desplazada)
  const barSec = (60 / score.bpm) * score.meter[0];
  const bars = (4.0 - score.gridOffsetSec) / barSec;
  assert.ok(Math.abs(bars - Math.round(bars)) < 1e-6 && score.gridOffsetSec <= 0, `golpe en compás ${bars.toFixed(3)}`);
  const r = renderScore(score, { sampleRate: sr });
  const before = rmsDb(r.left, 3.6, 3.95, sr);
  const hit = rmsDb(r.left, 4.0, 4.3, sr);
  assert.ok(hit > before + 3, `golpe +${(hit - before).toFixed(1)} dB`);
  const music = rmsDb(r.left, 5.5, 6.8, sr);
  const silence = rmsDb(r.left, 7.4, 8.0, sr);
  assert.ok(silence < music - 18, `silencio ${(music - silence).toFixed(1)} dB por debajo`);
  // remate: acorde corto y después solo la cola de la sala
  const button = rmsDb(r.left, 14.0, 14.25, sr);
  const after = rmsDb(r.left, 15.3, 15.9, sr);
  assert.ok(button > after + 12, `remate ${(button - after).toFixed(1)} dB sobre la cola`);
  assert.ok(r.peakDb <= -0.9, `pico ${r.peakDb.toFixed(2)} dBFS`);
  const wav = encodeStereoWav(r.left.subarray(0, sr), r.right.subarray(0, sr), sr);
  assert.equal(wav.byteLength, 44 + sr * 4);
});

test('narración: frases, pausas, remates y alineación de texto por energía', () => {
  const sr = 16000;
  const pcm = new Float32Array(sr * 6);
  const burst = (a: number, b: number, amp: number) => {
    for (let i = Math.floor(a * sr); i < Math.floor(b * sr); i++) pcm[i] = amp * Math.sin((2 * Math.PI * 180 * i) / sr) * (0.6 + 0.4 * Math.sin(i / 300));
  };
  burst(0.2, 1.8, 0.4);
  burst(2.3, 3.9, 0.45);
  burst(4.4, 4.8, 0.5); // remate corto
  burst(5.1, 5.8, 0.3);
  const a = analyzeNarration(pcm, sr);
  assert.equal(a.phrases.length, 4);
  assert.ok(Math.abs(a.phrases[0]!.startSec - 0.2) < 0.03 && Math.abs(a.speechEndSec - 5.8) < 0.03);
  assert.ok(a.phrases[2]!.punchCandidate && !a.phrases[1]!.punchCandidate);
  const lines = alignTextToPhrases(['uno dos tres', 'cuatro cinco', '¡seis!', 'siete'], a.phrases);
  assert.equal(lines[2]!.text, '¡seis!');
  assert.ok(Math.abs(lines[2]!.startSec - a.phrases[2]!.startSec) < 1e-9);
  const merged = alignTextToPhrases(['uno dos tres cuatro cinco', 'seis siete'], a.phrases);
  assert.ok(merged[1]!.startSec > merged[0]!.startSec && merged[1]!.endSec <= a.speechEndSec + 1e-6);
});
