/**
 * INF3.0 (#5) — PacketSpool + muxers sin copias: los paquetes viven en bloques Blob y el archivo final se ensambla
 * con trozos. El resultado debe ser IDÉNTICO byte a byte al de alimentar los muxers con Uint8Array.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PacketSpool, packetByteLength } from './packetSpool';
import { IsoMp4Muxer, ensureAvccFormat, isWellFormedAvcc } from './isoMp4Muxer';
import { EbmlWebmMuxer } from './ebmlWebmMuxer';

let seed = 11;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const bytes = (n: number) => {
  const b = new Uint8Array(n);
  for (let i = 0; i < n; i++) b[i] = Math.floor(rnd() * 256);
  return b;
};
/** Paquete H.264 ya en AVCC (prefijo de longitud de 4 bytes, sin códigos de inicio Annex-B). */
const avccPacket = (n: number) => {
  const out = new Uint8Array(n + 4);
  new DataView(out.buffer).setUint32(0, n);
  for (let i = 4; i < out.length; i++) out[i] = 1 + Math.floor(rnd() * 255);
  out[4] = 0x65;
  return out;
};
const toBytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

test('PacketSpool: vuelca a bloques Blob, resuelve cada paquete exacto y libera con dispose()', async () => {
  const spool = new PacketSpool(1024);
  const packets = Array.from({ length: 40 }, () => bytes(50 + Math.floor(rnd() * 300)));
  const refs = packets.map((p) => spool.add(p));
  assert.ok(spool.heapBytes < 1024 + 400, 'lo pendiente en el heap no supera un bloque (+1 paquete)');
  assert.equal(spool.byteLength, packets.reduce((a, p) => a + p.byteLength, 0));
  assert.ok(spool.chunkCount > 1);
  for (let i = 0; i < packets.length; i++) {
    const part = spool.resolve(refs[i]!);
    assert.equal(packetByteLength(part), packets[i]!.byteLength);
    assert.deepEqual(await toBytes(part), packets[i]);
  }
  spool.dispose();
  assert.equal(spool.byteLength, 0);
  assert.equal(spool.heapBytes, 0);
  assert.throws(() => spool.resolve(refs[0]!), /fuera de rango/);
});

const video = Array.from({ length: 60 }, (_, i) => ({
  data: avccPacket(100 + Math.floor(rnd() * 6000)),
  timestampUs: i * 41_667,
  durationUs: 41_667,
  isKey: i % 24 === 0,
}));
const audio = Array.from({ length: 120 }, (_, i) => ({
  data: bytes(80 + Math.floor(rnd() * 300)),
  timestampUs: i * 20_000,
  durationUs: 20_000,
}));

function feed(
  muxer: { addVideoPacket: IsoMp4Muxer['addVideoPacket']; addAudioPacket: IsoMp4Muxer['addAudioPacket']; finalize(): Blob },
  spool: PacketSpool | null
): Blob {
  const vRefs = spool ? video.map((p) => spool.add(p.data)) : [];
  const aRefs = spool ? audio.map((p) => spool.add(p.data)) : [];
  video.forEach((p, i) => muxer.addVideoPacket({ ...p, data: spool ? spool.resolve(vRefs[i]!) : p.data }));
  audio.forEach((p, i) => muxer.addAudioPacket({ ...p, data: spool ? spool.resolve(aRefs[i]!) : p.data }));
  return muxer.finalize();
}

test('IsoMp4Muxer: paquetes Blob (spool) producen el mismo MP4 que Uint8Array', async () => {
  const opts = {
    width: 640,
    height: 360,
    fps: 24,
    avcDescription: bytes(24),
    audio: { sampleRate: 48_000, numberOfChannels: 2, aacDescription: bytes(2) },
  };
  const fromBytes = feed(new IsoMp4Muxer(opts), null);
  const fromSpool = feed(new IsoMp4Muxer(opts), new PacketSpool(8 * 1024));
  assert.equal(fromSpool.type, fromBytes.type);
  assert.deepEqual(await toBytes(fromSpool), await toBytes(fromBytes));
});

test('EbmlWebmMuxer: paquetes Blob (spool) producen el mismo WebM que Uint8Array', async () => {
  const opts = { width: 640, height: 360, fps: 24, videoCodec: 'V_VP9' as const, audio: { sampleRate: 48_000, numberOfChannels: 2 } };
  const fromBytes = feed(new EbmlWebmMuxer(opts), null);
  const fromSpool = feed(new EbmlWebmMuxer(opts), new PacketSpool(8 * 1024));
  assert.equal(fromSpool.type, fromBytes.type);
  const a = await toBytes(fromSpool);
  assert.deepEqual(a, await toBytes(fromBytes));
  assert.deepEqual([...a.subarray(0, 4)], [0x1a, 0x45, 0xdf, 0xa3], 'cabecera EBML');
});

test('ensureAvccFormat: un AVCC con NAL de 256–511 bytes (empieza por 00 00 01) NO se toma por Annex-B', () => {
  for (const n of [1, 256, 300, 511, 70_000]) {
    const pkt = avccPacket(n);
    assert.ok(isWellFormedAvcc(pkt), `AVCC de ${n} B bien formado`);
    assert.equal(ensureAvccFormat(pkt), pkt, `AVCC de ${n} B intacto`);
  }
  // Annex-B real (dos NAL) sí se convierte a AVCC
  const annexB = new Uint8Array([0, 0, 0, 1, 0x67, 0x42, 0xe0, 0x1e, 0, 0, 1, 0x65, 0x88, 0x84, 0x21]);
  assert.equal(isWellFormedAvcc(annexB), false);
  assert.deepEqual([...ensureAvccFormat(annexB)], [0, 0, 0, 4, 0x67, 0x42, 0xe0, 0x1e, 0, 0, 0, 4, 0x65, 0x88, 0x84, 0x21]);
});
