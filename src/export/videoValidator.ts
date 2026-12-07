/**
 * UNIVERSAL VIDEO VALIDATOR 2.1 — Structural Container & Strict Playback Verification
 * Pedro Unified Studio · Production Patch 01.4
 *
 * Valida estructuralmente cada archivo exportado:
 * 1. Tamaño no vacío y límites de caja/elemento coherentes.
 * 2. Contenedor MP4 real: recorrido estricto de cajas ISO BMFF (`ftyp` + `moov` con `mvhd`,
 *    `trak`/`mdia`/`hdlr` (`vide`/`soun`), `stbl` + `mdat` dentro de los límites del archivo),
 *    sin falsos positivos por cadenas ASCII sueltas ni copias completas en RAM.
 * 3. Contenedor WebM real: análisis estructural EBML/VINT (`EBML` header + `DocType` +
 *    `Segment` + `Info` + `Tracks` con TrackType 1=video / 2=audio + `Cluster`).
 * 4. Decodificación real en `<video>` del navegador (resolución, duración, fotogramas, pista de audio).
 * 5. Clasificación estricta en 3 estados: `'valid'` | `'recoverable_warning'` | `'invalid'`.
 *    NUNCA marca `'valid'` si la duración difiere significativamente, si falta audio obligatorio,
 *    si la resolución no coincide, si los fotogramas no decodifican o si el contenedor está corrupto.
 */

import type {
  ExportContainerExt,
  VideoValidationReport,
  VideoValidationStatus,
} from './universalExportTypes';

export interface ContainerInspectionResult {
  containerDetected: 'mp4' | 'webm' | 'unknown';
  containerValid: boolean;
  /** True when structural container boxes/elements prove a video track exists. */
  hasStructuralVideoTrack: boolean;
  /** True when structural container boxes/elements prove an audio track exists (with samples in MP4, or TrackType=2 in WebM). */
  hasStructuralAudioTrack: boolean;
  /** Duration extracted directly from container metadata (mvhd in MP4, Info.Duration in WebM), if present. */
  containerDurationSec: number | null;
  /** Dimensions extracted directly from container metadata (tkhd/avc1 in MP4, PixelWidth/PixelHeight in WebM), if present. */
  containerWidth: number | null;
  containerHeight: number | null;
  issues: string[];
  warnings: string[];
}

function readU32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0
  );
}

function readU64BE(bytes: Uint8Array, offset: number): number {
  const hi = readU32BE(bytes, offset);
  const lo = readU32BE(bytes, offset + 4);
  return hi * 4294967296 + lo;
}

function readFourCC(bytes: Uint8Array, offset: number): string {
  if (offset + 4 > bytes.length) return '';
  return String.fromCharCode(
    bytes[offset]!,
    bytes[offset + 1]!,
    bytes[offset + 2]!,
    bytes[offset + 3]!
  );
}

function isPrintableFourCC(fourCC: string): boolean {
  if (fourCC.length !== 4) return false;
  for (let i = 0; i < 4; i++) {
    const c = fourCC.charCodeAt(i);
    if (c < 0x20 || c > 0x7e) return false;
  }
  return true;
}

interface Mp4MoovAudit {
  validMoov: boolean;
  hasMvhd: boolean;
  durationSec: number | null;
  hasVideoTrack: boolean;
  hasAudioTrack: boolean;
  videoSampleCount: number;
  audioSampleCount: number;
  videoWidth: number | null;
  videoHeight: number | null;
  hasStbl: boolean;
  issues: string[];
}

interface BoxSpan {
  type: string;
  start: number;
  headerSize: number;
  end: number;
}

function iterateChildBoxes(bytes: Uint8Array, start: number, end: number): BoxSpan[] | null {
  const boxes: BoxSpan[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor + 8 <= end && guard < 2048) {
    guard++;
    const size32 = readU32BE(bytes, cursor);
    const type = readFourCC(bytes, cursor + 4);
    if (!isPrintableFourCC(type)) return null;
    let headerSize = 8;
    let boxSize = size32;
    if (size32 === 1) {
      if (cursor + 16 > end) return null;
      headerSize = 16;
      boxSize = readU64BE(bytes, cursor + 8);
    } else if (size32 === 0) {
      boxSize = end - cursor;
    }
    if (boxSize < headerSize || cursor + boxSize > end) {
      return null;
    }
    boxes.push({
      type,
      start: cursor,
      headerSize,
      end: cursor + boxSize,
    });
    cursor += boxSize;
  }
  if (cursor !== end) return null;
  return boxes;
}

/**
 * INF3.0: MP4 FRAGMENTADO (fMP4). MediaRecorder de Chrome/Safari graba `moov` (con tablas vacías) + pares
 * `moof`/`mdat`: las muestras están en `moof/traf/trun`. Antes el validador solo contaba las muestras de `moov` y
 * rechazaba TODO MP4 grabado en vivo aunque fuera válido. Se cuentan las muestras (y la duración) por pista.
 */
export interface Mp4FragmentStats {
  moofCount: number;
  samples: Map<number, number>;
  durationTicks: Map<number, number>;
  /** Muestras sin duración explícita (se completan con la duración por defecto de `trex`). */
  samplesWithoutDuration: Map<number, number>;
}

export function createMp4FragmentStats(): Mp4FragmentStats {
  return { moofCount: 0, samples: new Map(), durationTicks: new Map(), samplesWithoutDuration: new Map() };
}

const addTo = (m: Map<number, number>, k: number, v: number) => m.set(k, (m.get(k) ?? 0) + v);

/** Acumula en `stats` las muestras de una caja `moof` (contenido entre start y end). Devuelve false si está corrupta. */
export function parseMoofBox(bytes: Uint8Array, start: number, end: number, stats: Mp4FragmentStats): boolean {
  const children = iterateChildBoxes(bytes, start, end);
  if (!children) return false;
  stats.moofCount++;
  for (const traf of children) {
    if (traf.type !== 'traf') continue;
    const boxes = iterateChildBoxes(bytes, traf.start + traf.headerSize, traf.end);
    if (!boxes) return false;
    let trackId = -1;
    let defaultDuration: number | null = null;
    for (const b of boxes) {
      const bs = b.start + b.headerSize;
      if (b.type === 'tfhd' && bs + 8 <= b.end) {
        const flags = readU32BE(bytes, bs) & 0xffffff;
        trackId = readU32BE(bytes, bs + 4);
        let off = bs + 8;
        if (flags & 0x01) off += 8; // base_data_offset
        if (flags & 0x02) off += 4; // sample_description_index
        if (flags & 0x08 && off + 4 <= b.end) defaultDuration = readU32BE(bytes, off);
      } else if (b.type === 'trun' && bs + 8 <= b.end && trackId >= 0) {
        const flags = readU32BE(bytes, bs) & 0xffffff;
        const count = readU32BE(bytes, bs + 4);
        let off = bs + 8;
        if (flags & 0x01) off += 4; // data_offset
        if (flags & 0x04) off += 4; // first_sample_flags
        const perSample =
          (flags & 0x100 ? 4 : 0) + (flags & 0x200 ? 4 : 0) + (flags & 0x400 ? 4 : 0) + (flags & 0x800 ? 4 : 0);
        if (off + perSample * count > b.end) return false;
        addTo(stats.samples, trackId, count);
        if (flags & 0x100) {
          let ticks = 0;
          for (let i = 0; i < count; i++) ticks += readU32BE(bytes, off + i * perSample);
          addTo(stats.durationTicks, trackId, ticks);
        } else if (defaultDuration !== null) {
          addTo(stats.durationTicks, trackId, defaultDuration * count);
        } else {
          addTo(stats.samplesWithoutDuration, trackId, count);
        }
      }
    }
  }
  return true;
}

function parseMoovBox(
  bytes: Uint8Array,
  contentStart: number,
  contentEnd: number,
  fragments: Mp4FragmentStats | null = null
): Mp4MoovAudit {
  const result: Mp4MoovAudit = {
    validMoov: false,
    hasMvhd: false,
    durationSec: null,
    hasVideoTrack: false,
    hasAudioTrack: false,
    videoSampleCount: 0,
    audioSampleCount: 0,
    videoWidth: null,
    videoHeight: null,
    hasStbl: false,
    issues: [],
  };

  const children = iterateChildBoxes(bytes, contentStart, contentEnd);
  if (!children) {
    result.issues.push('La caja moov del MP4 contiene subcajas truncadas o con tamaños inválidos.');
    return result;
  }
  // fMP4: duraciones por defecto de `mvex/trex` (por pista) y duración calculada desde los fragmentos.
  const trexDefaultDuration = new Map<number, number>();
  let fragmentDurationSec = 0;
  for (const child of children) {
    if (child.type !== 'mvex') continue;
    const mv = iterateChildBoxes(bytes, child.start + child.headerSize, child.end) ?? [];
    for (const t of mv) {
      const ts = t.start + t.headerSize;
      if (t.type === 'trex' && ts + 16 <= t.end) trexDefaultDuration.set(readU32BE(bytes, ts + 4), readU32BE(bytes, ts + 12));
    }
  }

  for (const child of children) {
    const bodyStart = child.start + child.headerSize;
    const bodyEnd = child.end;

    if (child.type === 'mvhd') {
      if (bodyEnd - bodyStart >= 24) {
        const version = bytes[bodyStart]!;
        if (version === 0 && bodyStart + 20 <= bodyEnd) {
          const timescale = readU32BE(bytes, bodyStart + 12);
          const duration = readU32BE(bytes, bodyStart + 16);
          if (timescale > 0) {
            result.hasMvhd = true;
            result.durationSec = duration / timescale;
          }
        } else if (version === 1 && bodyStart + 32 <= bodyEnd) {
          const timescale = readU32BE(bytes, bodyStart + 20);
          const duration = readU64BE(bytes, bodyStart + 24);
          if (timescale > 0) {
            result.hasMvhd = true;
            result.durationSec = duration / timescale;
          }
        }
      }
    } else if (child.type === 'trak') {
      const trakBoxes = iterateChildBoxes(bytes, bodyStart, bodyEnd);
      if (!trakBoxes) {
        result.issues.push('Una pista (trak) dentro de moov está corrupta o truncada.');
        continue;
      }

      let handlerType = '';
      let trackId = -1;
      let mdhdTimescale = 0;
      let tkhdW: number | null = null;
      let tkhdH: number | null = null;
      let sampleCount = 0;
      let hasStcoOrCo64 = false;
      let hasStsz = false;
      let trackHasStbl = false;

      for (const tb of trakBoxes) {
        const tbStart = tb.start + tb.headerSize;
        const tbEnd = tb.end;
        if (tb.type === 'tkhd') {
          const version = bytes[tbStart]!;
          const idOffset = version === 1 ? tbStart + 20 : tbStart + 12;
          if (idOffset + 4 <= tbEnd) trackId = readU32BE(bytes, idOffset);
          const widthOffset = version === 1 ? tbStart + 88 : tbStart + 76;
          if (widthOffset + 8 <= tbEnd) {
            const w = readU32BE(bytes, widthOffset) >>> 16;
            const h = readU32BE(bytes, widthOffset + 4) >>> 16;
            if (w > 0 && h > 0) {
              tkhdW = w;
              tkhdH = h;
            }
          }
        } else if (tb.type === 'mdia') {
          const mdiaBoxes = iterateChildBoxes(bytes, tbStart, tbEnd);
          if (!mdiaBoxes) {
            result.issues.push('La caja mdia de una pista está corrupta.');
            continue;
          }
          for (const mb of mdiaBoxes) {
            const mbStart = mb.start + mb.headerSize;
            const mbEnd = mb.end;
            if (mb.type === 'mdhd' && mbStart + 24 <= mbEnd) {
              const v = bytes[mbStart]!;
              mdhdTimescale = readU32BE(bytes, v === 1 ? mbStart + 20 : mbStart + 12);
            } else if (mb.type === 'hdlr' && mbStart + 12 <= mbEnd) {
              handlerType = readFourCC(bytes, mbStart + 8);
            } else if (mb.type === 'minf') {
              const minfBoxes = iterateChildBoxes(bytes, mbStart, mbEnd);
              if (!minfBoxes) continue;
              for (const minfChild of minfBoxes) {
                if (minfChild.type === 'stbl') {
                  trackHasStbl = true;
                  const stblBoxes = iterateChildBoxes(
                    bytes,
                    minfChild.start + minfChild.headerSize,
                    minfChild.end
                  );
                  if (!stblBoxes) {
                    result.issues.push('La tabla de muestras (stbl) está truncada.');
                    continue;
                  }
                  for (const sb of stblBoxes) {
                    const sbStart = sb.start + sb.headerSize;
                    const sbEnd = sb.end;
                    if (sb.type === 'stsz' && sbStart + 12 <= sbEnd) {
                      hasStsz = true;
                      sampleCount = readU32BE(bytes, sbStart + 8);
                    } else if ((sb.type === 'stco' || sb.type === 'co64') && sbStart + 8 <= sbEnd) {
                      hasStcoOrCo64 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }

      if (trackHasStbl && hasStsz && hasStcoOrCo64) {
        result.hasStbl = true;
      }

      // fMP4: las muestras de esta pista están en los `moof` (las tablas de `moov` van vacías).
      const fragSamples = trackId >= 0 ? fragments?.samples.get(trackId) ?? 0 : 0;
      if (sampleCount === 0 && fragSamples > 0) {
        sampleCount = fragSamples;
        hasStcoOrCo64 = true; // los desplazamientos van en trun/tfhd
        if (mdhdTimescale > 0 && fragments) {
          const ticks =
            (fragments.durationTicks.get(trackId) ?? 0) +
            (fragments.samplesWithoutDuration.get(trackId) ?? 0) * (trexDefaultDuration.get(trackId) ?? 0);
          fragmentDurationSec = Math.max(fragmentDurationSec, ticks / mdhdTimescale);
        }
      }

      if (handlerType === 'vide') {
        if (sampleCount > 0 && trackHasStbl && hasStcoOrCo64) {
          result.hasVideoTrack = true;
          result.videoSampleCount += sampleCount;
          if (tkhdW && tkhdH) {
            result.videoWidth = tkhdW;
            result.videoHeight = tkhdH;
          }
        }
      } else if (handlerType === 'soun') {
        if (sampleCount > 0 && trackHasStbl && hasStcoOrCo64) {
          result.hasAudioTrack = true;
          result.audioSampleCount += sampleCount;
        }
      }
    }
  }

  if (!result.hasMvhd) {
    result.issues.push('El MP4 no contiene una cabecera mvhd válida dentro de moov.');
  }
  if (!result.hasVideoTrack) {
    result.issues.push('El MP4 no contiene una pista de video (vide) con muestras válidas.');
  }
  if (!result.hasStbl) {
    result.issues.push('El MP4 carece de tablas de muestras completas (stbl/stsz/stco).');
  }

  // fMP4: `mvhd` suele llevar duración 0; la real es la de los fragmentos.
  if (fragments && fragments.moofCount > 0 && (!result.durationSec || result.durationSec <= 0) && fragmentDurationSec > 0) {
    result.durationSec = fragmentDurationSec;
  }

  result.validMoov =
    result.hasMvhd && result.hasVideoTrack && result.hasStbl && result.issues.length === 0;
  return result;
}

/**
 * Reads an EBML Variable-Size Integer (VINT).
 * When `keepMarkerBit` is true, returns the raw Element ID; when false, returns the decoded unsigned data size.
 */
function readEbmlVint(
  bytes: Uint8Array,
  offset: number,
  keepMarkerBit: boolean
): { value: number; length: number; isUnknownSize: boolean } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset]!;
  if (first === 0) return null;

  let length = 1;
  let mask = 0x80;
  while (length <= 8 && (first & mask) === 0) {
    mask >>= 1;
    length++;
  }
  if (length > 8 || offset + length > bytes.length) return null;

  let value = keepMarkerBit ? first : first & (mask - 1);
  let allOnes = !keepMarkerBit && (first & (mask - 1)) === mask - 1;
  for (let i = 1; i < length; i++) {
    const b = bytes[offset + i]!;
    value = value * 256 + b;
    if (b !== 0xff) allOnes = false;
  }

  return {
    value,
    length,
    isUnknownSize: !keepMarkerBit && allOnes,
  };
}

function readEbmlUint(bytes: Uint8Array, offset: number, size: number): number {
  let val = 0;
  for (let i = 0; i < size && offset + i < bytes.length; i++) {
    val = val * 256 + bytes[offset + i]!;
  }
  return val;
}

function readEbmlFloat(bytes: Uint8Array, offset: number, size: number): number | null {
  if (offset + size > bytes.length) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, size);
  if (size === 4) return view.getFloat32(0, false);
  if (size === 8) return view.getFloat64(0, false);
  return null;
}

function inspectWebmBuffer(bytes: Uint8Array): ContainerInspectionResult {
  const issues: string[] = [];
  const warnings: string[] = [];

  if (
    bytes.length < 24 ||
    bytes[0] !== 0x1a ||
    bytes[1] !== 0x45 ||
    bytes[2] !== 0xdf ||
    bytes[3] !== 0xa3
  ) {
    issues.push('Firma EBML de cabecera WebM inválida.');
    return {
      containerDetected: 'unknown',
      containerValid: false,
      hasStructuralVideoTrack: false,
      hasStructuralAudioTrack: false,
      containerDurationSec: null,
      containerWidth: null,
      containerHeight: null,
      issues,
      warnings,
    };
  }

  const ebmlSize = readEbmlVint(bytes, 4, false);
  if (!ebmlSize || ebmlSize.isUnknownSize || ebmlSize.value <= 0) {
    issues.push('Cabecera EBML de WebM con longitud inválida.');
    return {
      containerDetected: 'webm',
      containerValid: false,
      hasStructuralVideoTrack: false,
      hasStructuralAudioTrack: false,
      containerDurationSec: null,
      containerWidth: null,
      containerHeight: null,
      issues,
      warnings,
    };
  }

  const ebmlBodyStart = 4 + ebmlSize.length;
  const ebmlBodyEnd = ebmlBodyStart + ebmlSize.value;
  if (ebmlBodyEnd > bytes.length) {
    issues.push('Cabecera EBML de WebM truncada.');
    return {
      containerDetected: 'webm',
      containerValid: false,
      hasStructuralVideoTrack: false,
      hasStructuralAudioTrack: false,
      containerDurationSec: null,
      containerWidth: null,
      containerHeight: null,
      issues,
      warnings,
    };
  }

  // Verify DocType inside EBML header
  let docType = '';
  let c = ebmlBodyStart;
  while (c < ebmlBodyEnd) {
    const id = readEbmlVint(bytes, c, true);
    if (!id) break;
    const sz = readEbmlVint(bytes, c + id.length, false);
    if (!sz || sz.isUnknownSize) break;
    const body = c + id.length + sz.length;
    const next = body + sz.value;
    if (next > ebmlBodyEnd) break;
    if (id.value === 0x4282) {
      docType = String.fromCharCode(...bytes.slice(body, next)).replace(/\0+$/g, '');
    }
    c = next;
  }
  if (docType && docType !== 'webm' && docType !== 'matroska') {
    issues.push(`DocType EBML inesperado («${docType}»); se esperaba webm/matroska.`);
  }

  // Expect Segment element (0x18538067) right after EBML header
  const segId = readEbmlVint(bytes, ebmlBodyEnd, true);
  if (!segId || segId.value !== 0x18538067) {
    issues.push('El archivo WebM no contiene un elemento Segment válido tras la cabecera EBML.');
    return {
      containerDetected: 'webm',
      containerValid: false,
      hasStructuralVideoTrack: false,
      hasStructuralAudioTrack: false,
      containerDurationSec: null,
      containerWidth: null,
      containerHeight: null,
      issues,
      warnings,
    };
  }
  const segSize = readEbmlVint(bytes, ebmlBodyEnd + segId.length, false);
  if (!segSize) {
    issues.push('Tamaño de Segment WebM inválido.');
    return {
      containerDetected: 'webm',
      containerValid: false,
      hasStructuralVideoTrack: false,
      hasStructuralAudioTrack: false,
      containerDurationSec: null,
      containerWidth: null,
      containerHeight: null,
      issues,
      warnings,
    };
  }

  const segStart = ebmlBodyEnd + segId.length + segSize.length;
  const segEnd = segSize.isUnknownSize
    ? bytes.length
    : Math.min(bytes.length, segStart + segSize.value);

  let hasInfo = false;
  let hasTracks = false;
  let hasCluster = false;
  let hasVideoTrack = false;
  let hasAudioTrack = false;
  let timestampScaleNs = 1_000_000;
  let rawDuration: number | null = null;
  let videoWidth: number | null = null;
  let videoHeight: number | null = null;

  let cursor = segStart;
  let guard = 0;
  while (cursor < segEnd && guard < 2048) {
    guard++;
    const elemId = readEbmlVint(bytes, cursor, true);
    if (!elemId) break;
    const elemSize = readEbmlVint(bytes, cursor + elemId.length, false);
    if (!elemSize) break;
    const bodyStart = cursor + elemId.length + elemSize.length;

    if (elemId.value === 0x1f43b675) {
      // Cluster found — confirms media payload exists; stop scanning further clusters
      hasCluster = true;
      break;
    }

    if (elemSize.isUnknownSize) {
      break;
    }

    const bodyEnd = bodyStart + elemSize.value;
    if (bodyEnd > bytes.length) {
      // Partial slice stopped mid-element after header region
      break;
    }

    if (elemId.value === 0x1549a966) {
      // Info
      hasInfo = true;
      let ic = bodyStart;
      while (ic < bodyEnd) {
        const subId = readEbmlVint(bytes, ic, true);
        if (!subId) break;
        const subSz = readEbmlVint(bytes, ic + subId.length, false);
        if (!subSz || subSz.isUnknownSize) break;
        const sb = ic + subId.length + subSz.length;
        const sn = sb + subSz.value;
        if (sn > bodyEnd) break;
        if (subId.value === 0x2ad7b1) {
          const ts = readEbmlUint(bytes, sb, subSz.value);
          if (ts > 0) timestampScaleNs = ts;
        } else if (subId.value === 0x4489) {
          const dur = readEbmlFloat(bytes, sb, subSz.value);
          if (dur !== null && Number.isFinite(dur) && dur > 0) {
            rawDuration = dur;
          }
        }
        ic = sn;
      }
    } else if (elemId.value === 0x1654ae6b) {
      // Tracks
      hasTracks = true;
      let tc = bodyStart;
      while (tc < bodyEnd) {
        const trId = readEbmlVint(bytes, tc, true);
        if (!trId) break;
        const trSz = readEbmlVint(bytes, tc + trId.length, false);
        if (!trSz || trSz.isUnknownSize) break;
        const tb = tc + trId.length + trSz.length;
        const tn = tb + trSz.value;
        if (tn > bodyEnd) break;

        if (trId.value === 0xae) {
          // TrackEntry
          let trackType = 0;
          let ec = tb;
          while (ec < tn) {
            const fId = readEbmlVint(bytes, ec, true);
            if (!fId) break;
            const fSz = readEbmlVint(bytes, ec + fId.length, false);
            if (!fSz || fSz.isUnknownSize) break;
            const fb = ec + fId.length + fSz.length;
            const fn = fb + fSz.value;
            if (fn > tn) break;

            if (fId.value === 0x83) {
              trackType = readEbmlUint(bytes, fb, fSz.value);
            } else if (fId.value === 0xe0) {
              // Video sub-element
              let vc = fb;
              while (vc < fn) {
                const vId = readEbmlVint(bytes, vc, true);
                if (!vId) break;
                const vSz = readEbmlVint(bytes, vc + vId.length, false);
                if (!vSz || vSz.isUnknownSize) break;
                const vb = vc + vId.length + vSz.length;
                const vn = vb + vSz.value;
                if (vn > fn) break;
                if (vId.value === 0xb0) videoWidth = readEbmlUint(bytes, vb, vSz.value);
                else if (vId.value === 0xba) videoHeight = readEbmlUint(bytes, vb, vSz.value);
                vc = vn;
              }
            }
            ec = fn;
          }
          if (trackType === 1) hasVideoTrack = true;
          if (trackType === 2) hasAudioTrack = true;
        }
        tc = tn;
      }
    }

    cursor = bodyEnd;
  }

  if (!hasInfo) issues.push('El WebM no contiene el elemento estructural Info.');
  if (!hasTracks) issues.push('El WebM no contiene la tabla estructural Tracks.');
  if (!hasVideoTrack) issues.push('El WebM no declara ninguna pista de video (TrackType=1).');
  if (!hasCluster) issues.push('El WebM no contiene ningún Cluster de datos multimedia.');

  const containerDurationSec =
    rawDuration !== null ? (rawDuration * timestampScaleNs) / 1_000_000_000 : null;

  return {
    containerDetected: 'webm',
    containerValid: issues.length === 0,
    hasStructuralVideoTrack: hasVideoTrack,
    hasStructuralAudioTrack: hasAudioTrack,
    containerDurationSec,
    containerWidth: videoWidth,
    containerHeight: videoHeight,
    issues,
    warnings,
  };
}

/**
 * Inspects a full in-memory byte buffer structurally (used in unit tests and small Blobs).
 * Walks real MP4 boxes (never fooled by stray 'moov'/'mdat' ASCII) or real EBML/WebM elements.
 */
export function inspectVideoContainerBytes(
  bytes: Uint8Array,
  expectedExt?: ExportContainerExt
): ContainerInspectionResult {
  const issues: string[] = [];
  const warnings: string[] = [];

  if (bytes.length < 16) {
    issues.push('El archivo de video está vacío o truncado (< 16 bytes).');
    return {
      containerDetected: 'unknown',
      containerValid: false,
      hasStructuralVideoTrack: false,
      hasStructuralAudioTrack: false,
      containerDurationSec: null,
      containerWidth: null,
      containerHeight: null,
      issues,
      warnings,
    };
  }

  // Check EBML/WebM header first (0x1A 0x45 0xDF 0xA3)
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    const webm = inspectWebmBuffer(bytes);
    if (expectedExt && expectedExt !== 'webm') {
      webm.issues.push(
        `El archivo generado es realmente WebM, no ${expectedExt.toUpperCase()} (nunca renombramos WebM como MP4).`
      );
      webm.containerValid = false;
    }
    return webm;
  }

  // Check ISO BMFF / MP4: first box MUST be 'ftyp' with valid size
  const firstType = readFourCC(bytes, 4);
  if (firstType === 'ftyp') {
    const topBoxes = iterateChildBoxes(bytes, 0, bytes.length);
    if (!topBoxes) {
      issues.push(
        'Estructura MP4 inválida o truncada: las cajas de nivel superior no coinciden con el tamaño del archivo.'
      );
      return {
        containerDetected: 'mp4',
        containerValid: false,
        hasStructuralVideoTrack: false,
        hasStructuralAudioTrack: false,
        containerDurationSec: null,
        containerWidth: null,
        containerHeight: null,
        issues,
        warnings,
      };
    }

    let hasFtyp = false;
    let hasMdat = false;
    let mdatPayloadBytes = 0;
    let moovSpan: BoxSpan | null = null;

    const fragments = createMp4FragmentStats();
    for (const box of topBoxes) {
      if (box.type === 'ftyp') hasFtyp = true;
      else if (box.type === 'moov') moovSpan = box;
      else if (box.type === 'moof') {
        if (!parseMoofBox(bytes, box.start + box.headerSize, box.end, fragments)) {
          issues.push('Un fragmento (moof) del MP4 está corrupto o truncado.');
        }
      } else if (box.type === 'mdat') {
        hasMdat = true;
        mdatPayloadBytes += box.end - (box.start + box.headerSize);
      }
    }

    if (!hasFtyp) issues.push('El contenedor MP4 no tiene cabecera ftyp válida.');
    if (!moovSpan) issues.push('El contenedor MP4 no contiene caja estructural moov.');
    if (!hasMdat || mdatPayloadBytes <= 0) {
      issues.push('El contenedor MP4 no contiene caja mdat con datos multimedia.');
    }

    let moovAudit: Mp4MoovAudit | null = null;
    if (moovSpan) {
      moovAudit = parseMoovBox(bytes, moovSpan.start + moovSpan.headerSize, moovSpan.end, fragments);
      issues.push(...moovAudit.issues);
    }

    if (expectedExt && expectedExt !== 'mp4') {
      issues.push(
        `El contenedor detectado es MP4 pero se esperaba ${expectedExt.toUpperCase()}.`
      );
    }

    return {
      containerDetected: 'mp4',
      containerValid:
        issues.length === 0 && hasFtyp && hasMdat && Boolean(moovAudit?.validMoov),
      hasStructuralVideoTrack: Boolean(moovAudit?.hasVideoTrack),
      hasStructuralAudioTrack: Boolean(moovAudit?.hasAudioTrack),
      containerDurationSec: moovAudit?.durationSec ?? null,
      containerWidth: moovAudit?.videoWidth ?? null,
      containerHeight: moovAudit?.videoHeight ?? null,
      issues,
      warnings,
    };
  }

  issues.push(
    'Cabecera de contenedor de video no reconocida (no corresponde ni a MP4/ISO-BMFF ni a WebM/EBML).'
  );
  return {
    containerDetected: 'unknown',
    containerValid: false,
    hasStructuralVideoTrack: false,
    hasStructuralAudioTrack: false,
    containerDurationSec: null,
    containerWidth: null,
    containerHeight: null,
    issues,
    warnings,
  };
}

/**
 * Memory-safe structural inspection of a Blob of ANY size (even 100+ MB on iPhone 11)
 * without copying the entire file into RAM:
 * - For MP4: walks top-level box headers using tiny 16-byte slices, and reads ONLY the `moov` box.
 * - For WebM: reads the header region (up to 512 KB) containing EBML, Info, Tracks, and first Cluster.
 */
export async function inspectVideoContainerBlob(
  blob: Blob,
  expectedExt?: ExportContainerExt
): Promise<ContainerInspectionResult> {
  if (blob.size < 16) {
    return inspectVideoContainerBytes(new Uint8Array(await blob.arrayBuffer()), expectedExt);
  }

  // For small blobs (<= 2 MB), inspect directly in one read
  if (blob.size <= 2 * 1024 * 1024) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return inspectVideoContainerBytes(bytes, expectedExt);
  }

  // Peek first 16 bytes to identify container without allocating full file
  const head16 = new Uint8Array(await blob.slice(0, 16).arrayBuffer());

  if (head16[0] === 0x1a && head16[1] === 0x45 && head16[2] === 0xdf && head16[3] === 0xa3) {
    const webmHead = new Uint8Array(
      await blob.slice(0, Math.min(blob.size, 512 * 1024)).arrayBuffer()
    );
    const res = inspectWebmBuffer(webmHead);
    if (expectedExt && expectedExt !== 'webm') {
      res.issues.push(
        `El archivo generado es realmente WebM, no ${expectedExt.toUpperCase()} (nunca renombramos WebM como MP4).`
      );
      res.containerValid = false;
    }
    return res;
  }

  if (readFourCC(head16, 4) === 'ftyp') {
    const issues: string[] = [];
    const warnings: string[] = [];
    let cursor = 0;
    let guard = 0;
    let hasFtyp = false;
    let hasMdat = false;
    let mdatPayloadBytes = 0;
    let moovOffset = -1;
    let moovHeader = 8;
    let moovSize = 0;
    const fragments = createMp4FragmentStats();

    // fMP4 grabado en vivo: un par moof/mdat cada ~250 ms → muchas cajas de nivel superior (antes el límite era 1024).
    while (cursor + 8 <= blob.size && guard < 500_000) {
      guard++;
      const hdr = new Uint8Array(
        await blob.slice(cursor, Math.min(blob.size, cursor + 16)).arrayBuffer()
      );
      if (hdr.length < 8) {
        issues.push('Cabecera de caja MP4 truncada.');
        break;
      }
      const size32 = readU32BE(hdr, 0);
      const type = readFourCC(hdr, 4);
      if (!isPrintableFourCC(type)) {
        issues.push(`Tipo de caja MP4 inválido en offset ${cursor}.`);
        break;
      }
      let headerSize = 8;
      let boxSize = size32;
      if (size32 === 1) {
        if (hdr.length < 16) {
          issues.push('Caja MP4 de 64 bits truncada.');
          break;
        }
        headerSize = 16;
        boxSize = readU64BE(hdr, 8);
      } else if (size32 === 0) {
        boxSize = blob.size - cursor;
      }

      if (boxSize < headerSize || cursor + boxSize > blob.size) {
        issues.push(`Caja MP4 «${type}» con tamaño fuera de los límites del archivo.`);
        break;
      }

      if (type === 'ftyp') hasFtyp = true;
      else if (type === 'mdat') {
        hasMdat = true;
        mdatPayloadBytes += boxSize - headerSize;
      } else if (type === 'moov') {
        moovOffset = cursor;
        moovHeader = headerSize;
        moovSize = boxSize;
      } else if (type === 'moof' && boxSize <= 8 * 1024 * 1024) {
        const moofBytes = new Uint8Array(await blob.slice(cursor + headerSize, cursor + boxSize).arrayBuffer());
        if (!parseMoofBox(moofBytes, 0, moofBytes.length, fragments)) {
          issues.push('Un fragmento (moof) del MP4 está corrupto o truncado.');
        }
      }
      cursor += boxSize;
    }

    if (cursor !== blob.size && issues.length === 0) {
      issues.push('El contenedor MP4 tiene bytes finales no estructurados o truncados.');
    }
    if (!hasFtyp) issues.push('El contenedor MP4 no tiene cabecera ftyp válida.');
    if (moovOffset < 0) issues.push('El contenedor MP4 no contiene caja estructural moov.');
    if (!hasMdat || mdatPayloadBytes <= 0) {
      issues.push('El contenedor MP4 no contiene caja mdat con datos multimedia.');
    }

    let moovAudit: Mp4MoovAudit | null = null;
    if (moovOffset >= 0 && moovSize > moovHeader && moovSize <= 16 * 1024 * 1024) {
      const moovBytes = new Uint8Array(
        await blob.slice(moovOffset + moovHeader, moovOffset + moovSize).arrayBuffer()
      );
      moovAudit = parseMoovBox(moovBytes, 0, moovBytes.length, fragments);
      issues.push(...moovAudit.issues);
    } else if (moovOffset >= 0) {
      issues.push('La caja moov del MP4 excede el tamaño estructural esperado o está vacía.');
    }

    if (expectedExt && expectedExt !== 'mp4') {
      issues.push(
        `El contenedor detectado es MP4 pero se esperaba ${expectedExt.toUpperCase()}.`
      );
    }

    return {
      containerDetected: 'mp4',
      containerValid:
        issues.length === 0 && hasFtyp && hasMdat && Boolean(moovAudit?.validMoov),
      hasStructuralVideoTrack: Boolean(moovAudit?.hasVideoTrack),
      hasStructuralAudioTrack: Boolean(moovAudit?.hasAudioTrack),
      containerDurationSec: moovAudit?.durationSec ?? null,
      containerWidth: moovAudit?.videoWidth ?? null,
      containerHeight: moovAudit?.videoHeight ?? null,
      issues,
      warnings,
    };
  }

  return {
    containerDetected: 'unknown',
    containerValid: false,
    hasStructuralVideoTrack: false,
    hasStructuralAudioTrack: false,
    containerDurationSec: null,
    containerWidth: null,
    containerHeight: null,
    issues: [
      'Cabecera de contenedor de video no reconocida (no corresponde ni a MP4/ISO-BMFF ni a WebM/EBML).',
    ],
    warnings: [],
  };
}

export interface ValidateVideoOptions {
  blob: Blob;
  expectedExtension: ExportContainerExt;
  expectedDurationSec: number;
  expectedHasAudio: boolean;
  /** Expected video frame rate used to compute tight frame-and-packet duration tolerances (defaults to 24). */
  expectedFps?: number;
  expectedWidth?: number;
  expectedHeight?: number;
  /** Number of audio packets actually muxed by WebCodecs (used only as secondary diagnostic, never overrides missing container track). */
  audioPacketsEncoded?: number;
  /** Whether the video came from deterministic WebCodecs (tighter duration tolerance) or real-time MediaRecorder. */
  deterministic?: boolean;
  /** Any critical encoding errors observed during export force 'invalid'. */
  criticalEncodingErrors?: string[];
  /** Timeout for browser metadata/decode probe in milliseconds */
  timeoutMs?: number;
}

export interface DurationToleranceWindow {
  /** Maximum absolute difference (seconds) allowed for a strictly `'valid'` result. */
  validToleranceSec: number;
  /** Maximum absolute difference (seconds) allowed for `'recoverable_warning'`; beyond this is `'invalid'`. */
  warningToleranceSec: number;
}

/**
 * Computes strict duration tolerances grounded in frame & audio-packet granularity.
 * - Deterministic WebCodecs exports NEVER scale linearly to multiple seconds:
 *   tolerance is based on 3 video frames + 3 audio packets (AAC 21.3ms / Opus 20ms),
 *   typically ~0.16–0.20s for `'valid'` and ~0.40–0.50s max for `'recoverable_warning'`.
 * - Non-deterministic MediaRecorder exports still cap `'valid'` tightly (<= 0.60s) and
 *   reject multi-second drift (> 1.50s) as `'invalid'`.
 */
export function computeDurationToleranceSec(params: {
  expectedDurationSec: number;
  expectedFps?: number;
  deterministic: boolean;
}): DurationToleranceWindow {
  const fps = Math.max(1, params.expectedFps ?? 24);
  if (params.deterministic) {
    const frameDurSec = 1 / fps;
    const audioPacketSec = 1024 / 48_000; // ~21.33ms (covers both AAC 1024@48k & Opus 20ms)
    const validToleranceSec = Number(
      Math.min(0.35, Math.max(0.15, 3 * frameDurSec + 3 * audioPacketSec)).toFixed(3)
    );
    const warningToleranceSec = Number(Math.min(0.75, validToleranceSec * 2.5).toFixed(3));
    return { validToleranceSec, warningToleranceSec };
  }
  const dur = Math.max(0, params.expectedDurationSec);
  const validToleranceSec = Number(Math.min(0.6, Math.max(0.3, dur * 0.015)).toFixed(3));
  const warningToleranceSec = Number(Math.min(1.5, Math.max(0.75, dur * 0.035)).toFixed(3));
  return { validToleranceSec, warningToleranceSec };
}

/**
 * Validates an exported video Blob structurally AND (when running in a browser)
 * decodes its real metadata and frames inside an offscreen `<video>` element.
 */
export async function validateExportedVideoBlob(
  options: ValidateVideoOptions
): Promise<VideoValidationReport> {
  const {
    blob,
    expectedExtension,
    expectedDurationSec,
    expectedHasAudio,
    expectedFps = 24,
    expectedWidth = 0,
    expectedHeight = 0,
    audioPacketsEncoded = 0,
    deterministic = true,
    criticalEncodingErrors = [],
    timeoutMs = 6000,
  } = options;

  const issues: string[] = [...criticalEncodingErrors];
  const warnings: string[] = [];
  const sizeBytes = blob.size;
  const nonEmpty = sizeBytes > 512;

  if (!nonEmpty) {
    issues.push(`El archivo generado es demasiado pequeño (${sizeBytes} bytes) o está vacío.`);
  }

  let container: ContainerInspectionResult;
  try {
    container = await inspectVideoContainerBlob(blob, expectedExtension);
    issues.push(...container.issues);
    warnings.push(...container.warnings);
  } catch (err) {
    container = {
      containerDetected: 'unknown',
      containerValid: false,
      hasStructuralVideoTrack: false,
      hasStructuralAudioTrack: false,
      containerDurationSec: null,
      containerWidth: null,
      containerHeight: null,
      issues: [
        `No se pudieron leer los bytes del contenedor: ${err instanceof Error ? err.message : String(err)}`,
      ],
      warnings: [],
    };
    issues.push(...container.issues);
  }

  // Headless Node test environment (no HTMLVideoElement DOM)
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    const measuredDurationSec = container.containerDurationSec;
    const { validToleranceSec, warningToleranceSec } = computeDurationToleranceSec({
      expectedDurationSec,
      expectedFps,
      deterministic,
    });

    let durationCoherent = false;
    if (measuredDurationSec !== null && Number.isFinite(measuredDurationSec) && measuredDurationSec > 0) {
      const diffSec = Math.abs(measuredDurationSec - expectedDurationSec);
      if (diffSec <= validToleranceSec) {
        durationCoherent = true;
      } else if (diffSec <= warningToleranceSec) {
        durationCoherent = false;
        warnings.push(
          `La duración estructural del video (${measuredDurationSec.toFixed(2)}s) presenta una desviación leve de ${diffSec.toFixed(2)}s respecto a la esperada (${expectedDurationSec.toFixed(2)}s; tolerancia estricta ±${validToleranceSec.toFixed(2)}s).`
        );
      } else {
        durationCoherent = false;
        issues.push(
          `La duración estructural del video (${measuredDurationSec.toFixed(2)}s) difiere en ${diffSec.toFixed(2)}s de la esperada (${expectedDurationSec.toFixed(2)}s; máximo aceptable ±${warningToleranceSec.toFixed(2)}s).`
        );
      }
    } else if (expectedDurationSec > 0) {
      // Container had no readable duration (e.g. WebM without Duration element)
      warnings.push(
        'El contenedor no expuso duración estructural en cabecera (se requiere verificación de reproducción en navegador).'
      );
    }

    const width = container.containerWidth ?? expectedWidth;
    const height = container.containerHeight ?? expectedHeight;
    let resolutionCoherent = true;
    if (
      expectedWidth > 0 &&
      expectedHeight > 0 &&
      container.containerWidth !== null &&
      container.containerHeight !== null
    ) {
      resolutionCoherent =
        container.containerWidth === expectedWidth && container.containerHeight === expectedHeight;
      if (!resolutionCoherent) {
        issues.push(
          `La resolución del contenedor (${container.containerWidth}×${container.containerHeight}) no coincide con la esperada (${expectedWidth}×${expectedHeight}).`
        );
      }
    }

    // Audio MUST be structurally verified in the container (never guessed from MIME string!)
    const audioTrackVerified = container.hasStructuralAudioTrack;
    const hasAudioTrack = audioTrackVerified;
    if (expectedHasAudio && !audioTrackVerified) {
      issues.push(
        'Falta la pista de audio obligatoria en la estructura del contenedor exportado.'
      );
    } else if (expectedHasAudio && audioPacketsEncoded === 0 && container.containerDetected === 'mp4' && !audioTrackVerified) {
      issues.push('No se codificaron paquetes de audio en el archivo MP4.');
    }

    const hasVideoTrack = container.hasStructuralVideoTrack;
    const playable = nonEmpty && container.containerValid && hasVideoTrack;

    let validationStatus: VideoValidationStatus;
    if (issues.length > 0 || !playable) {
      validationStatus = 'invalid';
    } else if (!durationCoherent || warnings.length > 0) {
      validationStatus = 'recoverable_warning';
    } else {
      validationStatus = 'valid';
    }

    return {
      isValid: validationStatus === 'valid',
      validationStatus,
      containerValid: container.containerValid,
      containerDetected: container.containerDetected,
      nonEmpty,
      sizeBytes,
      metadataReadable: container.containerValid,
      playable,
      hasVideoTrack,
      hasAudioTrack,
      audioTrackVerified,
      expectedDurationSec,
      measuredDurationSec,
      durationCoherent,
      resolutionCoherent,
      width,
      height,
      issues,
      warnings,
    };
  }

  // Real browser validation using an offscreen <video> element
  const probeUrl = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  let metadataReadable = false;
  let playable = false;
  let decodedWidth = 0;
  let decodedHeight = 0;
  let decodedDuration: number | null = null;
  let elementDetectedAudio = false;
  let decodeErrorMsg: string | null = null;

  try {
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        video.onloadedmetadata = null;
        video.onloadeddata = null;
        video.oncanplay = null;
        video.onseeked = null;
        video.onerror = null;
        resolve();
      };

      const timer = window.setTimeout(() => {
        decodeErrorMsg = 'Tiempo de espera agotado al decodificar los metadatos o fotogramas del video.';
        done();
      }, timeoutMs);

      const inspectElement = () => {
        decodedWidth = video.videoWidth || 0;
        decodedHeight = video.videoHeight || 0;
        if (Number.isFinite(video.duration) && video.duration > 0) {
          decodedDuration = video.duration;
        }
        const vAny = video as HTMLVideoElement & {
          mozHasAudio?: boolean;
          webkitAudioDecodedByteCount?: number;
          audioTracks?: { length: number };
        };
        if (
          vAny.mozHasAudio === true ||
          (typeof vAny.webkitAudioDecodedByteCount === 'number' &&
            vAny.webkitAudioDecodedByteCount > 0) ||
          (vAny.audioTracks && vAny.audioTracks.length > 0)
        ) {
          elementDetectedAudio = true;
        }
      };

      video.onloadedmetadata = () => {
        metadataReadable = true;
        inspectElement();
        if (video.readyState >= 2) {
          playable = decodedWidth > 0 && decodedHeight > 0;
          done();
          return;
        }
        try {
          if (Number.isFinite(video.duration) && video.duration > 0.1) {
            video.currentTime = Math.min(0.05, video.duration * 0.1);
          }
        } catch {
          // ignore seek errors
        }
      };

      video.onloadeddata = () => {
        metadataReadable = true;
        inspectElement();
        playable = decodedWidth > 0 && decodedHeight > 0;
        done();
      };

      video.oncanplay = () => {
        metadataReadable = true;
        inspectElement();
        playable = decodedWidth > 0 && decodedHeight > 0;
        done();
      };

      video.onseeked = () => {
        inspectElement();
        if (decodedWidth > 0 && decodedHeight > 0) {
          playable = true;
          done();
        }
      };

      video.onerror = () => {
        decodeErrorMsg = `El elemento <video> no pudo decodificar el archivo (código ${video.error?.code ?? 'desconocido'}).`;
        done();
      };

      video.src = probeUrl;
      video.load();
    });
  } finally {
    video.pause();
    video.removeAttribute('src');
    try {
      video.load();
    } catch {
      // ignore
    }
    URL.revokeObjectURL(probeUrl);
  }

  if (decodeErrorMsg) {
    issues.push(decodeErrorMsg);
  }
  if (!metadataReadable) {
    issues.push('No fue posible leer los metadatos del video en el navegador.');
  }
  if (!playable) {
    issues.push('No se pudieron decodificar fotogramas válidos del video exportado.');
  }

  const hasVideoTrack = decodedWidth > 0 && decodedHeight > 0 && container.hasStructuralVideoTrack;
  if (!hasVideoTrack) {
    issues.push('El archivo no contiene una pista de video decodificable válida.');
  }

  // Resolution check (strict!)
  let resolutionCoherent = true;
  if (expectedWidth > 0 && expectedHeight > 0 && decodedWidth > 0 && decodedHeight > 0) {
    resolutionCoherent =
      Math.abs(decodedWidth - expectedWidth) <= 2 && Math.abs(decodedHeight - expectedHeight) <= 2;
    if (!resolutionCoherent) {
      issues.push(
        `La resolución decodificada (${decodedWidth}×${decodedHeight}) no coincide con la esperada (${expectedWidth}×${expectedHeight}).`
      );
    }
  } else if (expectedWidth > 0 && expectedHeight > 0 && (decodedWidth === 0 || decodedHeight === 0)) {
    resolutionCoherent = false;
  }

  // Duration coherence check (strict frame/packet-based tolerance!)
  const measuredDurationSec = decodedDuration ?? container.containerDurationSec;
  const { validToleranceSec, warningToleranceSec } = computeDurationToleranceSec({
    expectedDurationSec,
    expectedFps,
    deterministic,
  });

  let durationCoherent = false;
  let durationRecoverableWarning = false;
  let unmeasuredMediaRecorderWebm = false;
  if (measuredDurationSec !== null && Number.isFinite(measuredDurationSec) && measuredDurationSec > 0) {
    const diffSec = Math.abs(measuredDurationSec - expectedDurationSec);
    if (diffSec <= validToleranceSec) {
      durationCoherent = true;
    } else if (diffSec <= warningToleranceSec) {
      durationCoherent = false;
      durationRecoverableWarning = true;
      warnings.push(
        `La duración del video (${measuredDurationSec.toFixed(2)}s) presenta una desviación leve de ${diffSec.toFixed(2)}s respecto a la esperada (${expectedDurationSec.toFixed(2)}s; tolerancia estricta ±${validToleranceSec.toFixed(2)}s).`
      );
    } else {
      durationCoherent = false;
      issues.push(
        `La duración del video (${measuredDurationSec.toFixed(2)}s) difiere en ${diffSec.toFixed(2)}s de la esperada (${expectedDurationSec.toFixed(2)}s; máximo aceptable ±${warningToleranceSec.toFixed(2)}s).`
      );
    }
  } else if (!deterministic && container.containerDetected === 'webm' && playable) {
    unmeasuredMediaRecorderWebm = true;
    warnings.push(
      'WebM grabado por MediaRecorder no expuso duración total en cabecera (comportamiento de Chromium); requiere verificación manual antes de publicar.'
    );
  } else {
    issues.push('No se pudo confirmar la duración real del video exportado.');
  }

  // Audio verification: ONLY structural container track OR decoded <video> audio track counts.
  // NEVER infer audio from blob.type MIME string!
  const audioTrackVerified = container.hasStructuralAudioTrack || elementDetectedAudio;
  const hasAudioTrack = audioTrackVerified;
  if (expectedHasAudio && !audioTrackVerified) {
    issues.push(
      'Falta la pista de audio obligatoria: ni la estructura del contenedor ni el decodificador del navegador confirmaron pista de audio.'
    );
  } else if (expectedHasAudio && audioPacketsEncoded === 0 && deterministic && !container.hasStructuralAudioTrack) {
    issues.push('La pista de audio obligatoria no recibió paquetes codificados.');
  }

  // Explicit 3-tier status
  let validationStatus: VideoValidationStatus;
  if (
    issues.length > 0 ||
    !nonEmpty ||
    !container.containerValid ||
    !metadataReadable ||
    !playable ||
    !hasVideoTrack ||
    !resolutionCoherent ||
    (expectedHasAudio && !audioTrackVerified) ||
    (!durationCoherent && !durationRecoverableWarning && !unmeasuredMediaRecorderWebm)
  ) {
    validationStatus = 'invalid';
  } else if (durationRecoverableWarning || unmeasuredMediaRecorderWebm || warnings.length > 0) {
    validationStatus = 'recoverable_warning';
  } else {
    validationStatus = 'valid';
  }

  return {
    isValid: validationStatus === 'valid',
    validationStatus,
    containerValid: container.containerValid,
    containerDetected: container.containerDetected,
    nonEmpty,
    sizeBytes,
    metadataReadable,
    playable,
    hasVideoTrack,
    hasAudioTrack,
    audioTrackVerified,
    expectedDurationSec,
    measuredDurationSec,
    durationCoherent,
    resolutionCoherent,
    width: decodedWidth || container.containerWidth || expectedWidth,
    height: decodedHeight || container.containerHeight || expectedHeight,
    issues,
    warnings,
  };
}
