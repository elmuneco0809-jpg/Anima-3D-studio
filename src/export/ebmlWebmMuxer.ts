/**
 * EBML / WEBM INCREMENTAL MUXER (Zero external dependencies)
 * Pedro Unified Studio · Universal Export Engine 2.0
 *
 * Multiplexa paquetes comprimidos de WebCodecs (VP8 / VP9 + Opus opcional)
 * en un contenedor WebM/Matroska estándar y reproducible con tiempos exactos.
 * Soporta ensamblado limpio de múltiples segmentos pre-codificados sin
 * concatenación cruda de bytes.
 */

import type { EncodedAudioPacket, EncodedVideoPacket } from './isoMp4Muxer';
import { packetByteLength, type PacketData } from './packetSpool';

/*
 * INFRASTRUCTURE 3.0 (#5): antes cada paquete se copiaba 3 veces (SimpleBlock, cuerpo del Cluster y parte del
 * Blob). Ahora bloques y clústeres son listas de trozos (cabeceras pequeñas + datos del paquete, que pueden ser
 * `Blob` del PacketSpool) y el archivo final se ensambla sin copiar los datos de los paquetes.
 */

export interface EbmlWebmMuxerOptions {
  width: number;
  height: number;
  fps: number;
  videoCodec: 'V_VP8' | 'V_VP9';
  audio?: {
    sampleRate: number;
    numberOfChannels: number;
  } | null;
}

function ascii(str: string): Uint8Array {
  const b = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) b[i] = str.charCodeAt(i) & 0xff;
  return b;
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  let len = 0;
  for (const p of parts) len += p.byteLength;
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.byteLength;
  }
  return out;
}

function encodeVintSize(value: number): Uint8Array {
  if (value < 0x7f) return new Uint8Array([0x80 | value]);
  if (value < 0x3fff) return new Uint8Array([0x40 | (value >>> 8), value & 0xff]);
  if (value < 0x1fffff) {
    return new Uint8Array([0x20 | (value >>> 16), (value >>> 8) & 0xff, value & 0xff]);
  }
  if (value < 0x0fffffff) {
    return new Uint8Array([
      0x10 | (value >>> 24),
      (value >>> 16) & 0xff,
      (value >>> 8) & 0xff,
      value & 0xff,
    ]);
  }
  // 8-byte VINT size for very large segments
  const hi = Math.floor(value / 0x100000000);
  const lo = value >>> 0;
  return new Uint8Array([
    0x01,
    (hi >>> 16) & 0xff,
    (hi >>> 8) & 0xff,
    hi & 0xff,
    (lo >>> 24) & 0xff,
    (lo >>> 16) & 0xff,
    (lo >>> 8) & 0xff,
    lo & 0xff,
  ]);
}

function ebmlEl(idBytes: readonly number[], data: Uint8Array): Uint8Array {
  const id = new Uint8Array(idBytes);
  const sz = encodeVintSize(data.byteLength);
  return concat([id, sz, data]);
}

function ebmlUint(idBytes: readonly number[], value: number): Uint8Array {
  const v = Math.max(0, Math.floor(value));
  const bytes: number[] = [];
  let tmp = v;
  do {
    bytes.unshift(tmp & 0xff);
    tmp = Math.floor(tmp / 256);
  } while (tmp > 0);
  return ebmlEl(idBytes, new Uint8Array(bytes));
}

function ebmlFloat64(idBytes: readonly number[], value: number): Uint8Array {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, value, false);
  return ebmlEl(idBytes, new Uint8Array(buf));
}

function buildOpusHead(channels: number, sampleRate: number): Uint8Array {
  const head = new Uint8Array(19);
  head.set(ascii('OpusHead'), 0);
  head[8] = 1; // version
  head[9] = Math.max(1, Math.min(2, channels));
  // pre-skip = 312 (LE)
  head[10] = 312 & 0xff;
  head[11] = (312 >>> 8) & 0xff;
  // input sample rate (LE)
  const sr = Math.round(sampleRate);
  head[12] = sr & 0xff;
  head[13] = (sr >>> 8) & 0xff;
  head[14] = (sr >>> 16) & 0xff;
  head[15] = (sr >>> 24) & 0xff;
  // gain 0, channel mapping 0
  return head;
}

interface PendingBlock {
  trackNumber: 1 | 2;
  timecodeMs: number;
  isKey: boolean;
  data: PacketData;
}

export class EbmlWebmMuxer {
  private readonly opts: EbmlWebmMuxerOptions;
  private readonly blocks: PendingBlock[] = [];
  private maxEndMs = 0;
  private hasAudioBlocks = false;
  private finalized = false;

  constructor(options: EbmlWebmMuxerOptions) {
    this.opts = options;
  }

  public addVideoPacket(packet: EncodedVideoPacket): void {
    if (this.finalized) throw new Error('EbmlWebmMuxer ya fue finalizado.');
    const tcMs = Math.max(0, Math.round(packet.timestampUs / 1000));
    const endMs = tcMs + Math.max(1, Math.round(packet.durationUs / 1000));
    if (endMs > this.maxEndMs) this.maxEndMs = endMs;
    this.blocks.push({
      trackNumber: 1,
      timecodeMs: tcMs,
      isKey: packet.isKey,
      data: packet.data,
    });
  }

  public addAudioPacket(packet: EncodedAudioPacket): void {
    if (this.finalized) throw new Error('EbmlWebmMuxer ya fue finalizado.');
    const tcMs = Math.max(0, Math.round(packet.timestampUs / 1000));
    const endMs = tcMs + Math.max(1, Math.round(packet.durationUs / 1000));
    if (endMs > this.maxEndMs) this.maxEndMs = endMs;
    this.hasAudioBlocks = true;
    this.blocks.push({
      trackNumber: 2,
      timecodeMs: tcMs,
      isKey: true,
      data: packet.data,
    });
  }

  public finalize(): Blob {
    if (this.blocks.length === 0) {
      throw new Error('EbmlWebmMuxer: no hay paquetes de video para multiplexar.');
    }
    this.finalized = true;

    // Sort strictly by timestamp (interleaving audio & video properly)
    this.blocks.sort((a, b) => a.timecodeMs - b.timecodeMs || a.trackNumber - b.trackNumber);

    const ebmlHeader = ebmlEl(
      [0x1a, 0x45, 0xdf, 0xa3],
      concat([
        ebmlUint([0x42, 0x86], 1), // EBMLVersion
        ebmlUint([0x42, 0xf7], 1), // EBMLReadVersion
        ebmlUint([0x42, 0xf2], 4), // EBMLMaxIDLength
        ebmlUint([0x42, 0xf3], 8), // EBMLMaxSizeLength
        ebmlEl([0x42, 0x82], ascii('webm')), // DocType
        ebmlUint([0x42, 0x87], 4), // DocTypeVersion
        ebmlUint([0x42, 0x85], 2), // DocTypeReadVersion
      ])
    );

    const info = ebmlEl(
      [0x15, 0x49, 0xa9, 0x66],
      concat([
        ebmlUint([0x2a, 0xd7, 0xb1], 1_000_000), // TimecodeScale = 1ms
        ebmlFloat64([0x44, 0x89], Math.max(100, this.maxEndMs)), // Duration in ms
        ebmlEl([0x4d, 0x80], ascii('Pedro Universal Export Engine 2.0')),
        ebmlEl([0x57, 0x41], ascii('Pedro Unified Studio')),
      ])
    );

    const videoTrackEntry = ebmlEl(
      [0xae],
      concat([
        ebmlUint([0xd7], 1), // TrackNumber = 1
        ebmlUint([0x73, 0xc5], 1), // TrackUID
        ebmlUint([0x83], 1), // TrackType = Video
        ebmlEl([0x86], ascii(this.opts.videoCodec)),
        ebmlEl(
          [0xe0],
          concat([
            ebmlUint([0xb0], this.opts.width),
            ebmlUint([0xba], this.opts.height),
          ])
        ),
      ])
    );

    const trackEntries: Uint8Array[] = [videoTrackEntry];
    const includeAudio = Boolean(this.opts.audio && this.hasAudioBlocks);
    if (includeAudio && this.opts.audio) {
      const audioTrackEntry = ebmlEl(
        [0xae],
        concat([
          ebmlUint([0xd7], 2), // TrackNumber = 2
          ebmlUint([0x73, 0xc5], 2),
          ebmlUint([0x83], 2), // TrackType = Audio
          ebmlEl([0x86], ascii('A_OPUS')),
          ebmlEl([0x63, 0xa2], buildOpusHead(this.opts.audio.numberOfChannels, this.opts.audio.sampleRate)),
          ebmlEl(
            [0xe1],
            concat([
              ebmlFloat64([0xb5], this.opts.audio.sampleRate),
              ebmlUint([0x9f], this.opts.audio.numberOfChannels),
            ])
          ),
        ])
      );
      trackEntries.push(audioTrackEntry);
    }
    const tracks = ebmlEl([0x16, 0x54, 0xae, 0x6b], concat(trackEntries));

    // Group blocks into clusters (new cluster on video keyframes or every >= 5000ms)
    // Cada clúster/bloque es una lista de trozos; solo las cabeceras (pocos bytes) se crean aquí.
    const clusterParts: PacketData[] = [];
    let clustersByteLength = 0;
    let currentClusterTc = 0;
    let currentClusterParts: PacketData[] = [];
    let currentClusterBodyLen = 0;

    const flushCluster = () => {
      if (currentClusterParts.length === 0) return;
      const tcEl = ebmlUint([0xe7], currentClusterTc);
      const bodyLen = tcEl.byteLength + currentClusterBodyLen;
      const head = concat([new Uint8Array([0x1f, 0x43, 0xb6, 0x75]), encodeVintSize(bodyLen)]);
      clusterParts.push(head, tcEl, ...currentClusterParts);
      clustersByteLength += head.byteLength + bodyLen;
      currentClusterParts = [];
      currentClusterBodyLen = 0;
    };

    for (const blk of this.blocks) {
      const delta = blk.timecodeMs - currentClusterTc;
      const needNewCluster =
        currentClusterParts.length === 0 ||
        delta > 5000 ||
        delta < -32768 ||
        delta > 32767 ||
        (blk.trackNumber === 1 && blk.isKey && delta >= 1500);

      if (needNewCluster) {
        flushCluster();
        currentClusterTc = blk.timecodeMs;
      }

      const relTc = Math.max(-32768, Math.min(32767, blk.timecodeMs - currentClusterTc));
      const header = new Uint8Array(4);
      header[0] = 0x80 | blk.trackNumber; // VINT track number
      header[1] = (relTc >> 8) & 0xff;
      header[2] = relTc & 0xff;
      header[3] = blk.isKey ? 0x80 : 0x00;

      // SimpleBlock = ID 0xA3 + tamaño + cabecera de 4 bytes + datos (sin concatenar los datos)
      const dataLen = packetByteLength(blk.data);
      const sbHead = concat([new Uint8Array([0xa3]), encodeVintSize(header.byteLength + dataLen), header]);
      currentClusterParts.push(sbHead, blk.data);
      currentClusterBodyLen += sbHead.byteLength + dataLen;
    }
    flushCluster();

    // Segment (ID 0x18 0x53 0x80 0x67)
    let segmentBodyLen = info.byteLength + tracks.byteLength;
    segmentBodyLen += clustersByteLength;
    const segmentHeader = concat([new Uint8Array([0x18, 0x53, 0x80, 0x67]), encodeVintSize(segmentBodyLen)]);

    const blobParts: BlobPart[] = [
      ebmlHeader.buffer as ArrayBuffer,
      segmentHeader.buffer as ArrayBuffer,
      info.buffer as ArrayBuffer,
      tracks.buffer as ArrayBuffer,
      ...clusterParts.map((c) => (c instanceof Uint8Array ? (c as Uint8Array<ArrayBuffer>) : c)),
    ];

    const codecStr = this.opts.videoCodec === 'V_VP9' ? 'vp9' : 'vp8';
    return new Blob(blobParts, {
      type: includeAudio ? `video/webm;codecs=${codecStr},opus` : `video/webm;codecs=${codecStr}`,
    });
  }
}
