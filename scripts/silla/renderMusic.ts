/** Compone y sintetiza una partitura del Music Engine 2.0 y la guarda en WAV + JSON (para inspección). */
import { writeFileSync, mkdirSync } from 'node:fs';
import { composeScore, scoreStats } from '../../src/audio/musicComposer';
import { renderScore, encodeStereoWav } from '../../src/audio/musicScoreRenderer';
import type { MusicStyleId } from '../../src/audio/musicScore';
const style = (process.argv[2] ?? 'documental_cientifico') as MusicStyleId;
const out = process.argv[3] ?? '/tmp/claude-0/s/281829471803/scratchpad/music';
mkdirSync(out, { recursive: true });
const t0 = Date.now();
const score = composeScore({ styleId: style, seed: Number(process.argv[4] ?? 7), durationSec: Number(process.argv[5] ?? 30) });
const t1 = Date.now();
const r = renderScore(score, { sampleRate: 44100 });
const t2 = Date.now();
writeFileSync(`${out}/${style}.wav`, Buffer.from(encodeStereoWav(r.left, r.right, r.sampleRate)));
writeFileSync(`${out}/${style}.json`, JSON.stringify(score));
console.log(style, 'bpm', score.bpm, 'modo', score.mode, 'tónica', score.tonicMidi, scoreStats(score), 'acordes', score.chordsPerBar.join(' '), `compose ${t1 - t0} ms render ${t2 - t1} ms`, 'pico', r.peakDb.toFixed(1), 'rms', r.rmsDb.toFixed(1));
