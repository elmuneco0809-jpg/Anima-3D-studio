/**
 * INF3.0 — El validador estricto acepta MP4 FRAGMENTADO (MediaRecorder de Chrome/Safari: moov vacío + moof/mdat) y
 * calcula su duración desde los fragmentos; sigue rechazando un fMP4 sin muestras de video.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectVideoContainerBytes } from './videoValidator';

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (t: string) => [...t].map((c) => c.charCodeAt(0));
const box = (type: string, ...payload: number[][]) => {
  const body = payload.flat();
  return [...u32(8 + body.length), ...ascii(type), ...body];
};
const full = (type: string, version: number, flags: number, ...payload: number[][]) =>
  box(type, [version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255], ...payload);
const zeros = (n: number) => new Array(n).fill(0);

function fragmentedMp4(videoSamples: number, sampleDurTicks: number, timescale: number): Uint8Array {
  const tkhd = full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(0), zeros(52), u32(640 << 16), u32(360 << 16));
  const mdhd = full('mdhd', 0, 0, u32(0), u32(0), u32(timescale), u32(0), zeros(4));
  const hdlr = full('hdlr', 0, 0, u32(0), ascii('vide'), zeros(12), [0]);
  const stbl = box('stbl', full('stsd', 0, 0, u32(0)), full('stts', 0, 0, u32(0)), full('stsc', 0, 0, u32(0)), full('stsz', 0, 0, u32(0), u32(0)), full('stco', 0, 0, u32(0)));
  const trak = box('trak', tkhd, box('mdia', mdhd, hdlr, box('minf', stbl)));
  const mvhd = full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(0), zeros(80));
  const mvex = box('mvex', full('trex', 0, 0, u32(1), u32(1), u32(sampleDurTicks), u32(0), u32(0)));
  const moov = box('moov', mvhd, trak, mvex);
  // trun con tamaño por muestra (flag 0x200) y sin duración → usa la de trex
  const trun = full('trun', 0, 0x201, u32(videoSamples), u32(0), ...Array.from({ length: videoSamples }, () => u32(4)));
  const moof = box('moof', full('mfhd', 0, 0, u32(1)), box('traf', full('tfhd', 0, 0x020000, u32(1)), trun));
  const mdat = box('mdat', zeros(videoSamples * 4));
  return new Uint8Array([...box('ftyp', ascii('isom'), u32(0), ascii('isom')), ...moov, ...moof, ...mdat]);
}

test('fMP4: 48 muestras de video a 24 fps (trex) → válido, 2 s, 640×360', () => {
  const r = inspectVideoContainerBytes(fragmentedMp4(48, 1000, 24000), 'mp4');
  assert.deepEqual(r.issues, []);
  assert.equal(r.containerValid, true);
  assert.equal(r.hasStructuralVideoTrack, true);
  assert.equal(r.containerDurationSec, 2);
  assert.equal(r.containerWidth, 640);
});

test('fMP4 sin muestras de video → sigue siendo inválido (rigor del Hotfix 01.4.1)', () => {
  const r = inspectVideoContainerBytes(fragmentedMp4(0, 1000, 24000), 'mp4');
  assert.equal(r.containerValid, false);
  assert.equal(r.hasStructuralVideoTrack, false);
});
