/** Mide la narración maestra de «¿Sabías que puedes sentarte en una puta silla?» (ffmpeg → PCM → analyzeNarration). */
import { execFileSync } from 'node:child_process';
import { analyzeNarration } from '../../src/audio/narrationAnalysis';
const file = process.argv[2] ?? 'public/productions/silla/sentarte_en_una_puta_silla.mp3';
const sr = 24000;
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
const a = analyzeNarration(pcm, sr);
console.log(JSON.stringify({ durationSec: +a.durationSec.toFixed(3), speechStartSec: a.speechStartSec, speechEndSec: +a.speechEndSec.toFixed(2), meanDb: +a.meanDb.toFixed(1), peakDb: +a.peakDb.toFixed(1),
  phrases: a.phrases.map((p) => ({ i: p.index, s: +p.startSec.toFixed(2), e: +p.endSec.toFixed(2), d: +p.durationSec.toFixed(2), pk: +p.peakSec.toFixed(2), db: +p.meanDb.toFixed(1), pause: +p.pauseBeforeSec.toFixed(2), punch: p.punchCandidate })) }));
