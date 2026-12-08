/**
 * Entregables de audio y proyecto de «¿Sabías que puedes sentarte en una puta silla?» (Archivo Insólito 04/07):
 *  - OST (Music Engine 2.0, semilla 404) en WAV 48 kHz + partitura JSON editable;
 *  - pista de efectos sola (motor de SFX propio) y mezcla completa WAV (mismo mezclador que la app);
 *  - proyecto editable de la línea de tiempo (JSON, se abre en el workspace con «Abrir proyecto»);
 *  - mediciones reales (voz sobre fondo por frase, picos por pista).
 * La narración se decodifica con ffmpeg sin alterar sus muestras (solo PCM a 48 kHz).
 * Uso: ./node_modules/.bin/tsx scripts/sillaDeliverables.ts [carpetaSalida]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { encodeStereoWav } from '../src/audio/musicScoreRenderer';
import { findTrack, mixTimelineAudio, serializeTimeline, type TimelineAudioSource } from '../src/editor/cinematicTimeline';
import { createSillaProject, sillaMusicSpec, SILLA_PHRASES } from '../src/cinema/sillaProduction/sillaProject';
import { measureVoiceDominance, renderSillaMusic, renderSillaSfxSources, SILLA_SAMPLE_RATE } from '../src/cinema/sillaProduction/sillaAudio';

const out = path.resolve(process.argv[2] ?? 'docs/productions/silla_0407');
mkdirSync(out, { recursive: true });
const sr = SILLA_SAMPLE_RATE;
const mp3 = path.resolve('public/productions/silla/sentarte_en_una_puta_silla.mp3');
const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', mp3, '-f', 'f32le', '-ac', '1', '-ar', String(sr), '-'], { maxBuffer: 256 * 1024 * 1024 });
if (dec.status !== 0) throw new Error('ffmpeg no pudo decodificar la narración');
// el maestro es MONO: se duplica a L/R con ganancia 1, igual que decodeAudioData del navegador (ffmpeg -ac 2
// lo repartiría como canal central a −3 dB y subestimaría la voz)
const nl = new Float32Array(dec.stdout.buffer.slice(dec.stdout.byteOffset, dec.stdout.byteOffset + dec.stdout.byteLength));
const nr = nl;

const project = createSillaProject();
const t0 = Date.now();
const music = renderSillaMusic(sillaMusicSpec(), sr);
const musicMs = Date.now() - t0;
const narrClip = project.clips.find((c) => findTrack(project, c.trackId)?.kind === 'narracion')!;
const musicClip = project.clips.find((c) => findTrack(project, c.trackId)?.kind === 'musica')!;
const sources: Record<string, TimelineAudioSource> = {
  ...renderSillaSfxSources(project, sr),
  [narrClip.sourceId!]: { left: nl, right: nr, sampleRate: sr },
  [musicClip.sourceId!]: music.source,
};

const wav = (name: string, l: Float32Array, r: Float32Array) => {
  writeFileSync(path.join(out, name), Buffer.from(encodeStereoWav(l, r, sr)));
  return name;
};
const files: string[] = [];
files.push(wav('ost_la_ciencia_de_sentarse_48k.wav', music.rendered.left, music.rendered.right));
writeFileSync(path.join(out, 'ost_la_ciencia_de_sentarse_partitura.json'), JSON.stringify(music.score, null, 1));
files.push('ost_la_ciencia_de_sentarse_partitura.json');
const sfxIds = project.tracks.filter((t) => t.kind === 'sfx').map((t) => t.id);
const sfx = mixTimelineAudio(project, sources, { sampleRate: sr, ceiling: 0.94, onlyTrackIds: sfxIds });
files.push(wav('efectos_solos_48k.wav', sfx.left, sfx.right));
const mix = mixTimelineAudio(project, sources, { sampleRate: sr, ceiling: 0.94 });
files.push(wav('mezcla_completa_48k.wav', mix.left, mix.right));
writeFileSync(path.join(out, 'proyecto_archivo_insolito_0407.json'), serializeTimeline(project));
files.push('proyecto_archivo_insolito_0407.json');

const dom = measureVoiceDominance(project, sources, sr);
const report = {
  generado: new Date().toISOString(),
  narracion: { archivo: path.basename(mp3), duracionSec: +(nl.length / sr).toFixed(3), alterada: false },
  musica: { estilo: music.score.styleId ?? sillaMusicSpec().styleId, semilla: sillaMusicSpec().seed, duracionSec: +music.rendered.durationSec.toFixed(3), picoDb: +music.rendered.peakDb.toFixed(2), rmsDb: +music.rendered.rmsDb.toFixed(2), sintesisMs: musicMs },
  mezcla: { duracionSec: +mix.durationSec.toFixed(3), pico: +mix.peak.toFixed(4), picosPorPista: Object.fromEntries(Object.entries(mix.trackPeaks).map(([k, v]) => [k, +v.toFixed(4)])), faltantes: mix.missingSources },
  vozSobreFondoDb: { porFrase: SILLA_PHRASES.map((ph, i) => ({ frase: i, desde: ph.startSec, hasta: ph.endSec, db: +dom.perPhraseDb[i]!.toFixed(1) })), minima: +dom.minDb.toFixed(1), mediana: +dom.medianDb.toFixed(1) },
  archivos: files,
};
writeFileSync(path.join(out, 'mediciones_audio.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ out, files, vozMin: report.vozSobreFondoDb.minima, vozMediana: report.vozSobreFondoDb.mediana, picoMezcla: report.mezcla.pico, musica: report.musica }));
