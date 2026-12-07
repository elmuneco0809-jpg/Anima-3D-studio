/**
 * ISO-BMFF MP4 INCREMENTAL MUXER (Zero external dependencies)
 * Pedro Unified Studio · Universal Export Engine 2.0
 *
 * Multiplexa chunks comprimidos de WebCodecs (H.264 / avc1 + AAC-LC / mp4a opcional)
 * en un archivo MP4 estándar con faststart (ftyp + moov + mdat) para máxima
 * compatibilidad en Safari iOS (iPhone 11), macOS, Windows, Android y redes sociales.
 *
 * Nunca almacena fotogramas sin comprimir: solo recibe los paquetes ya comprimidos
 * emitidos por VideoEncoder / AudioEncoder y libera memoria inmediatamente.
 * Además permite ensamblar múltiples segmentos pre-codificados en un único MP4 continuo.
 *
 * INFRASTRUCTURE 3.0 (#5): `data` puede ser un `Blob` (trozo del `PacketSpool`): el MP4 final se ensambla con
 * esos trozos sin copiarlos al heap. Un `Blob` de video DEBE llegar ya en formato AVCC (el motor lo convierte con
 * `ensureAvccFormat` antes de volcarlo al spool).
 */
import { packetByteLength, type PacketData } from './packetSpool';

export interface EncodedVideoPacket {
  data: PacketData;
  timestampUs: number;
  durationUs: number;
  isKey: boolean;
}

export interface EncodedAudioPacket {
  data: PacketData;
  timestampUs: number;
  durationUs: number;
}

export interface IsoMp4MuxerOptions {
  width: number;
  height: number;
  fps: number;
  /** H.264 AVCDecoderConfigurationRecord bytes from VideoEncoder decoderConfig.description */
  avcDescription: Uint8Array;
  audio?: {
    sampleRate: number;
    numberOfChannels: number;
    /** Optional AudioSpecificConfig bytes from AudioEncoder decoderConfig.description */
    aacDescription?: Uint8Array;
  } | null;
}

const VIDEO_TIMESCALE = 90_000;

function writeUint16BE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = (val >>> 8) & 0xff;
  buf[offset + 1] = val & 0xff;
}

function writeUint32BE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = (val >>> 24) & 0xff;
  buf[offset + 1] = (val >>> 16) & 0xff;
  buf[offset + 2] = (val >>> 8) & 0xff;
  buf[offset + 3] = val & 0xff;
}

function asciiBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.byteLength;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.byteLength;
  }
  return out;
}

function makeBox(type: string, ...payloads: Uint8Array[]): Uint8Array {
  let size = 8;
  for (const p of payloads) size += p.byteLength;
  const out = new Uint8Array(size);
  writeUint32BE(out, 0, size);
  out.set(asciiBytes(type), 4);
  let pos = 8;
  for (const p of payloads) {
    out.set(p, pos);
    pos += p.byteLength;
  }
  return out;
}

function makeFullBox(type: string, version: number, flags: number, ...payloads: Uint8Array[]): Uint8Array {
  const hdr = new Uint8Array(4);
  hdr[0] = version & 0xff;
  hdr[1] = (flags >>> 16) & 0xff;
  hdr[2] = (flags >>> 8) & 0xff;
  hdr[3] = flags & 0xff;
  return makeBox(type, hdr, ...payloads);
}

/**
 * INFRASTRUCTURE 3.0: ¿el paquete ya es AVCC bien formado? (longitudes de 4 bytes que cubren el paquete EXACTO y
 * cabeceras NAL válidas). Un AVCC cuya primera NAL mide 256–511 bytes empieza por `00 00 01 xx` y antes se
 * confundía con un código de inicio Annex-B y se corrompía (tramas P pequeñas en escenas estáticas).
 */
export function isWellFormedAvcc(chunk: Uint8Array): boolean {
  let off = 0;
  let nalus = 0;
  while (off + 4 <= chunk.byteLength) {
    const n = ((chunk[off]! << 24) >>> 0) + (chunk[off + 1]! << 16) + (chunk[off + 2]! << 8) + chunk[off + 3]!;
    if (n === 0 || off + 4 + n > chunk.byteLength) return false;
    const header = chunk[off + 4]!;
    // forbidden_zero_bit = 0 y nal_unit_type ≠ 0
    if ((header & 0x80) !== 0 || (header & 0x1f) === 0) return false;
    off += 4 + n;
    nalus++;
  }
  return nalus > 0 && off === chunk.byteLength;
}

/**
 * Converts Annex-B H.264 NAL units (0x000001 / 0x00000001) to 4-byte length-prefixed AVCC
 * if a browser encoder emitted Annex-B instead of AVCC. A well-formed AVCC packet is returned untouched.
 */
export function ensureAvccFormat(chunk: Uint8Array): Uint8Array {
  if (chunk.byteLength < 5) return chunk;
  const isAnnexB4 = chunk[0] === 0 && chunk[1] === 0 && chunk[2] === 0 && chunk[3] === 1;
  const isAnnexB3 = chunk[0] === 0 && chunk[1] === 0 && chunk[2] === 1;
  if (!isAnnexB4 && !isAnnexB3) return chunk;
  if (isWellFormedAvcc(chunk)) return chunk;

  const nalus: Uint8Array[] = [];
  let i = 0;
  while (i < chunk.byteLength) {
    let startCodeLen = 0;
    if (
      i + 3 < chunk.byteLength &&
      chunk[i] === 0 &&
      chunk[i + 1] === 0 &&
      chunk[i + 2] === 0 &&
      chunk[i + 3] === 1
    ) {
      startCodeLen = 4;
    } else if (i + 2 < chunk.byteLength && chunk[i] === 0 && chunk[i + 1] === 0 && chunk[i + 2] === 1) {
      startCodeLen = 3;
    }
    if (startCodeLen === 0) {
      i++;
      continue;
    }
    const naluStart = i + startCodeLen;
    let naluEnd = chunk.byteLength;
    for (let j = naluStart; j + 2 < chunk.byteLength; j++) {
      if (
        chunk[j] === 0 &&
        chunk[j + 1] === 0 &&
        (chunk[j + 2] === 1 || (j + 3 < chunk.byteLength && chunk[j + 2] === 0 && chunk[j + 3] === 1))
      ) {
        naluEnd = j;
        break;
      }
    }
    if (naluEnd > naluStart) {
      const nalu = chunk.subarray(naluStart, naluEnd);
      const prefixed = new Uint8Array(4 + nalu.byteLength);
      writeUint32BE(prefixed, 0, nalu.byteLength);
      prefixed.set(nalu, 4);
      nalus.push(prefixed);
    }
    i = naluEnd;
  }
  return nalus.length > 0 ? concatBytes(nalus) : chunk;
}

/** Builds a valid ISO 14496-3 AudioSpecificConfig (2 bytes) for AAC-LC when decoderConfig omits it. */
function buildDefaultAacSpecificConfig(sampleRate: number, channels: number): Uint8Array {
  const freqTable = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
  let freqIdx = freqTable.indexOf(sampleRate);
  if (freqIdx < 0) freqIdx = 3; // 48000 Hz fallback
  const audioObjectType = 2; // AAC-LC
  const b0 = ((audioObjectType & 0x1f) << 3) | ((freqIdx & 0x0e) >>> 1);
  const b1 = ((freqIdx & 0x01) << 7) | ((channels & 0x0f) << 3);
  return new Uint8Array([b0, b1]);
}

function buildEsdsBox(audioSpecificConfig: Uint8Array, bitrate = 128_000): Uint8Array {
  const ascLen = audioSpecificConfig.byteLength;
  const decSpecificInfo = new Uint8Array(2 + ascLen);
  decSpecificInfo[0] = 0x05; // DecoderSpecificInfoTag
  decSpecificInfo[1] = ascLen;
  decSpecificInfo.set(audioSpecificConfig, 2);

  const decConfigPayload = new Uint8Array(13 + decSpecificInfo.byteLength);
  decConfigPayload[0] = 0x40; // MPEG-4 Audio
  decConfigPayload[1] = 0x15; // AudioStream
  // bufferSizeDB = 0 (3 bytes)
  writeUint32BE(decConfigPayload, 5, bitrate);
  writeUint32BE(decConfigPayload, 9, bitrate);
  decConfigPayload.set(decSpecificInfo, 13);

  const decConfigDesc = new Uint8Array(2 + decConfigPayload.byteLength);
  decConfigDesc[0] = 0x04; // DecoderConfigDescrTag
  decConfigDesc[1] = decConfigPayload.byteLength;
  decConfigDesc.set(decConfigPayload, 2);

  const slConfigDesc = new Uint8Array([0x06, 0x01, 0x02]);

  const esPayload = new Uint8Array(3 + decConfigDesc.byteLength + slConfigDesc.byteLength);
  writeUint16BE(esPayload, 0, 2); // ES_ID
  esPayload[2] = 0x00;
  esPayload.set(decConfigDesc, 3);
  esPayload.set(slConfigDesc, 3 + decConfigDesc.byteLength);

  const esDesc = new Uint8Array(2 + esPayload.byteLength);
  esDesc[0] = 0x03; // ES_DescrTag
  esDesc[1] = esPayload.byteLength;
  esDesc.set(esPayload, 2);

  return makeFullBox('esds', 0, 0, esDesc);
}

function buildSttsBox(durations: readonly number[]): Uint8Array {
  // Run-length encode identical sample deltas
  const entries: { count: number; delta: number }[] = [];
  for (const d of durations) {
    const safeDelta = Math.max(1, Math.round(d));
    const last = entries[entries.length - 1];
    if (last && last.delta === safeDelta) {
      last.count++;
    } else {
      entries.push({ count: 1, delta: safeDelta });
    }
  }
  const buf = new Uint8Array(4 + entries.length * 8);
  writeUint32BE(buf, 0, entries.length);
  for (let i = 0; i < entries.length; i++) {
    writeUint32BE(buf, 4 + i * 8, entries[i]!.count);
    writeUint32BE(buf, 8 + i * 8, entries[i]!.delta);
  }
  return makeFullBox('stts', 0, 0, buf);
}

function buildStszBox(sizes: readonly number[]): Uint8Array {
  const buf = new Uint8Array(8 + sizes.length * 4);
  writeUint32BE(buf, 0, 0); // variable sizes
  writeUint32BE(buf, 4, sizes.length);
  for (let i = 0; i < sizes.length; i++) {
    writeUint32BE(buf, 8 + i * 4, sizes[i]!);
  }
  return makeFullBox('stsz', 0, 0, buf);
}

function buildStscSingleChunkPerSample(): Uint8Array {
  const buf = new Uint8Array(16);
  writeUint32BE(buf, 0, 1); // 1 entry
  writeUint32BE(buf, 4, 1); // first_chunk = 1
  writeUint32BE(buf, 8, 1); // samples_per_chunk = 1
  writeUint32BE(buf, 12, 1); // sample_description_index = 1
  return makeFullBox('stsc', 0, 0, buf);
}

function buildStcoBox(offsets: readonly number[]): Uint8Array {
  const buf = new Uint8Array(4 + offsets.length * 4);
  writeUint32BE(buf, 0, offsets.length);
  for (let i = 0; i < offsets.length; i++) {
    writeUint32BE(buf, 4 + i * 4, offsets[i]!);
  }
  return makeFullBox('stco', 0, 0, buf);
}

function buildStssBox(keySampleNumbers1Based: readonly number[]): Uint8Array {
  const buf = new Uint8Array(4 + keySampleNumbers1Based.length * 4);
  writeUint32BE(buf, 0, keySampleNumbers1Based.length);
  for (let i = 0; i < keySampleNumbers1Based.length; i++) {
    writeUint32BE(buf, 4 + i * 4, keySampleNumbers1Based[i]!);
  }
  return makeFullBox('stss', 0, 0, buf);
}

function buildIdentityMatrix(): Uint8Array {
  const m = new Uint8Array(36);
  writeUint32BE(m, 0, 0x00010000);
  writeUint32BE(m, 16, 0x00010000);
  writeUint32BE(m, 32, 0x40000000);
  return m;
}

export class IsoMp4Muxer {
  private readonly opts: IsoMp4MuxerOptions;
  private readonly videoPackets: EncodedVideoPacket[] = [];
  private readonly audioPackets: EncodedAudioPacket[] = [];
  private finalized = false;

  constructor(options: IsoMp4MuxerOptions) {
    this.opts = options;
  }

  public addVideoPacket(packet: EncodedVideoPacket): void {
    if (this.finalized) throw new Error('IsoMp4Muxer ya fue finalizado.');
    const avcc = packet.data instanceof Uint8Array ? ensureAvccFormat(packet.data) : packet.data;
    this.videoPackets.push({
      data: avcc,
      timestampUs: packet.timestampUs,
      durationUs: Math.max(1, packet.durationUs),
      isKey: packet.isKey,
    });
  }

  public addAudioPacket(packet: EncodedAudioPacket): void {
    if (this.finalized) throw new Error('IsoMp4Muxer ya fue finalizado.');
    this.audioPackets.push({
      data: packet.data,
      timestampUs: packet.timestampUs,
      durationUs: Math.max(1, packet.durationUs),
    });
  }

  public getVideoPacketCount(): number {
    return this.videoPackets.length;
  }

  public getAudioPacketCount(): number {
    return this.audioPackets.length;
  }

  /**
   * Finalizes into a faststart ISO-BMFF MP4 Blob (`ftyp` -> `moov` -> `mdat`).
   */
  public finalize(): Blob {
    if (this.videoPackets.length === 0) {
      throw new Error('IsoMp4Muxer: no hay paquetes de video para multiplexar.');
    }
    this.finalized = true;

    const ftyp = makeBox(
      'ftyp',
      asciiBytes('isom'),
      new Uint8Array([0, 0, 2, 0]),
      asciiBytes('isom'),
      asciiBytes('iso2'),
      asciiBytes('avc1'),
      asciiBytes('mp41')
    );

    const hasAudio = Boolean(this.opts.audio && this.audioPackets.length > 0);
    const videoDeltas = this.videoPackets.map((p, idx) => {
      const next = this.videoPackets[idx + 1];
      const durUs = next
        ? Math.max(1000, next.timestampUs - p.timestampUs)
        : Math.max(1000, p.durationUs || Math.round(1_000_000 / this.opts.fps));
      return Math.max(1, Math.round((durUs * VIDEO_TIMESCALE) / 1_000_000));
    });
    const totalVideoTicks = videoDeltas.reduce((a, b) => a + b, 0);

    const audioSampleRate = this.opts.audio?.sampleRate ?? 48_000;
    const audioChannels = this.opts.audio?.numberOfChannels ?? 2;
    const audioDeltas = hasAudio
      ? this.audioPackets.map((p, idx) => {
          const next = this.audioPackets[idx + 1];
          const durUs = next ? Math.max(1000, next.timestampUs - p.timestampUs) : p.durationUs || 21_333;
          return Math.max(1, Math.round((durUs * audioSampleRate) / 1_000_000));
        })
      : [];
    const totalAudioTicks = audioDeltas.reduce((a, b) => a + b, 0);

    const movieDurationTicks = Math.max(
      totalVideoTicks,
      hasAudio ? Math.round((totalAudioTicks / audioSampleRate) * VIDEO_TIMESCALE) : 0
    );

    // Interleave sample bytes inside mdat payload (video packets then audio packets)
    const mdatParts: PacketData[] = [];
    const videoRelOffsets: number[] = [];
    const audioRelOffsets: number[] = [];
    let relCursor = 0;

    for (const vp of this.videoPackets) {
      videoRelOffsets.push(relCursor);
      mdatParts.push(vp.data);
      relCursor += packetByteLength(vp.data);
    }
    for (const ap of this.audioPackets) {
      audioRelOffsets.push(relCursor);
      mdatParts.push(ap.data);
      relCursor += packetByteLength(ap.data);
    }

    const buildMoov = (mdatPayloadBaseOffset: number): Uint8Array => {
      // mvhd
      const mvhdBody = new Uint8Array(96);
      writeUint32BE(mvhdBody, 8, VIDEO_TIMESCALE);
      writeUint32BE(mvhdBody, 12, movieDurationTicks);
      writeUint32BE(mvhdBody, 16, 0x00010000); // rate 1.0
      writeUint16BE(mvhdBody, 20, 0x0100); // volume 1.0
      mvhdBody.set(buildIdentityMatrix(), 32);
      writeUint32BE(mvhdBody, 92, hasAudio ? 3 : 2); // next_track_ID
      const mvhd = makeFullBox('mvhd', 0, 0, mvhdBody);

      // Video trak
      const tkhdV = new Uint8Array(80);
      writeUint32BE(tkhdV, 8, 1); // track_ID = 1
      writeUint32BE(tkhdV, 16, totalVideoTicks);
      tkhdV.set(buildIdentityMatrix(), 36);
      writeUint32BE(tkhdV, 72, this.opts.width << 16);
      writeUint32BE(tkhdV, 76, this.opts.height << 16);

      const mdhdV = new Uint8Array(20);
      writeUint32BE(mdhdV, 8, VIDEO_TIMESCALE);
      writeUint32BE(mdhdV, 12, totalVideoTicks);
      writeUint16BE(mdhdV, 16, 0x55c4); // 'und'

      const hdlrV = concatBytes([
        new Uint8Array(4),
        asciiBytes('vide'),
        new Uint8Array(12),
        asciiBytes('PedroVideoHandler\0'),
      ]);

      const vmhd = makeFullBox('vmhd', 0, 1, new Uint8Array(8));
      const dref = makeFullBox('dref', 0, 0, new Uint8Array([0, 0, 0, 1]), makeFullBox('url ', 0, 1));
      const dinf = makeBox('dinf', dref);

      // avc1 sample entry
      const avc1Header = new Uint8Array(78);
      writeUint16BE(avc1Header, 6, 1); // data_reference_index
      writeUint16BE(avc1Header, 24, this.opts.width);
      writeUint16BE(avc1Header, 26, this.opts.height);
      writeUint32BE(avc1Header, 28, 0x00480000); // horizresolution 72 dpi
      writeUint32BE(avc1Header, 32, 0x00480000); // vertresolution 72 dpi
      writeUint16BE(avc1Header, 40, 1); // frame_count
      writeUint16BE(avc1Header, 74, 0x0018); // depth = 24
      writeUint16BE(avc1Header, 76, 0xffff); // pre_defined = -1
      const avcC = makeBox('avcC', this.opts.avcDescription);
      const avc1 = makeBox('avc1', avc1Header, avcC);
      const stsdV = makeFullBox('stsd', 0, 0, new Uint8Array([0, 0, 0, 1]), avc1);

      const keyNums: number[] = [];
      for (let i = 0; i < this.videoPackets.length; i++) {
        if (this.videoPackets[i]!.isKey) keyNums.push(i + 1);
      }
      if (keyNums.length === 0) keyNums.push(1);

      const stblV = makeBox(
        'stbl',
        stsdV,
        buildSttsBox(videoDeltas),
        buildStssBox(keyNums),
        buildStscSingleChunkPerSample(),
        buildStszBox(this.videoPackets.map((p) => packetByteLength(p.data))),
        buildStcoBox(videoRelOffsets.map((r) => mdatPayloadBaseOffset + r))
      );

      const trakV = makeBox(
        'trak',
        makeFullBox('tkhd', 0, 3, tkhdV),
        makeBox(
          'mdia',
          makeFullBox('mdhd', 0, 0, mdhdV),
          makeFullBox('hdlr', 0, 0, hdlrV),
          makeBox('minf', vmhd, dinf, stblV)
        )
      );

      if (!hasAudio) {
        return makeBox('moov', mvhd, trakV);
      }

      // Audio trak (AAC-LC / mp4a)
      const tkhdA = new Uint8Array(80);
      writeUint32BE(tkhdA, 8, 2); // track_ID = 2
      writeUint32BE(tkhdA, 16, Math.round((totalAudioTicks / audioSampleRate) * VIDEO_TIMESCALE));
      writeUint16BE(tkhdA, 32, 0x0100); // volume 1.0
      tkhdA.set(buildIdentityMatrix(), 36);

      const mdhdA = new Uint8Array(20);
      writeUint32BE(mdhdA, 8, audioSampleRate);
      writeUint32BE(mdhdA, 12, totalAudioTicks);
      writeUint16BE(mdhdA, 16, 0x55c4);

      const hdlrA = concatBytes([
        new Uint8Array(4),
        asciiBytes('soun'),
        new Uint8Array(12),
        asciiBytes('PedroAudioHandler\0'),
      ]);

      const smhd = makeFullBox('smhd', 0, 0, new Uint8Array(4));
      const mp4aHeader = new Uint8Array(28);
      writeUint16BE(mp4aHeader, 6, 1); // data_reference_index
      writeUint16BE(mp4aHeader, 16, audioChannels);
      writeUint16BE(mp4aHeader, 18, 16); // sampleSize
      writeUint32BE(mp4aHeader, 24, audioSampleRate << 16);

      const aacAsc =
        this.opts.audio?.aacDescription && this.opts.audio.aacDescription.byteLength >= 2
          ? this.opts.audio.aacDescription
          : buildDefaultAacSpecificConfig(audioSampleRate, audioChannels);
      const mp4a = makeBox('mp4a', mp4aHeader, buildEsdsBox(aacAsc));
      const stsdA = makeFullBox('stsd', 0, 0, new Uint8Array([0, 0, 0, 1]), mp4a);

      const stblA = makeBox(
        'stbl',
        stsdA,
        buildSttsBox(audioDeltas),
        buildStscSingleChunkPerSample(),
        buildStszBox(this.audioPackets.map((p) => packetByteLength(p.data))),
        buildStcoBox(audioRelOffsets.map((r) => mdatPayloadBaseOffset + r))
      );

      const trakA = makeBox(
        'trak',
        makeFullBox('tkhd', 0, 3, tkhdA),
        makeBox(
          'mdia',
          makeFullBox('mdhd', 0, 0, mdhdA),
          makeFullBox('hdlr', 0, 0, hdlrA),
          makeBox('minf', smhd, dinf, stblA)
        )
      );

      return makeBox('moov', mvhd, trakV, trakA);
    };

    // Two-pass exact offset calculation (faststart: ftyp -> moov -> mdat)
    const moovMeasure = buildMoov(0);
    const mdatPayloadOffset = ftyp.byteLength + moovMeasure.byteLength + 8;
    const moovFinal = buildMoov(mdatPayloadOffset);

    const mdatHeader = new Uint8Array(8);
    writeUint32BE(mdatHeader, 0, 8 + relCursor);
    mdatHeader.set(asciiBytes('mdat'), 4);

    // Build Blob from incremental Uint8Array views (never copies all media into a single giant ArrayBuffer!)
    const blobParts: BlobPart[] = [
      ftyp.buffer as ArrayBuffer,
      moovFinal.buffer as ArrayBuffer,
      mdatHeader.buffer as ArrayBuffer,
      // Blob (spool) → trozo referenciado sin copia. Uint8Array → vista exacta (sin bytes ajenos del buffer).
      ...mdatParts.map((u) => (u instanceof Uint8Array ? (u as Uint8Array<ArrayBuffer>) : u)),
    ];

    return new Blob(blobParts, {
      type: hasAudio ? 'video/mp4;codecs=avc1.42E01E,mp4a.40.2' : 'video/mp4;codecs=avc1.42E01E',
    });
  }
}
