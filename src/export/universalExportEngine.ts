/**
 * UNIVERSAL EXPORT ENGINE 2.0
 * Pedro Unified Studio · Production Patch 01.3
 *
 * Motor audiovisual centralizado y agnóstico a la producción:
 * - Backend 1 (preferido): WebCodecs determinista cuadro a cuadro + muxing incremental
 *   MP4 (H.264 + AAC faststart) o WebM (VP9/VP8 + Opus). Sin drift temporal, sin
 *   acumulación de fotogramas crudos en RAM y con soporte real de reensamblado de
 *   segmentos mediante paquetes comprimidos.
 * - Backend 2 (respaldo endurecido): MediaRecorder con verificación explícita de
 *   AudioContext.state === 'running', timeouts seguros en stop/finalización, watchdog
 *   de progreso, protección contra webglcontextlost y liberación garantizada de recursos.
 * - Validación real del contenedor + metadatos + reproducción en <video> antes de
 *   marcar como completado.
 * - Persistencia automática en IndexedDB para recuperar archivos sin re-renderizar.
 */

import type { RenderedMasterMix } from '../audio/audioMixer';
import { EbmlWebmMuxer } from './ebmlWebmMuxer';
import { evaluateExportAudioPolicy } from './exportAudioPolicy';
import {
  saveExportToPersistentStoreDetailed,
  isRunningInsideIframe,
} from './exportPersistence';
import { IsoMp4Muxer, ensureAvccFormat } from './isoMp4Muxer';
import { PacketSpool, type SpooledPacketRef } from './packetSpool';
import {
  EXPORT_STATE_LABELS,
  getExportPresetById,
  getExportPresetForResolution,
  resolveExportDimensions,
  type ExportAspectRatioId,
  type ExportBackendKind,
  type ExportCapabilitiesReport,
  type ExportContainerExt,
  type ExportErrorInfo,
  type ExportFpsOption,
  type ExportModePresetId,
  type ExportResolutionId,
  type ExportState,
  type UniversalExportProgressEvent,
  type UniversalExportRequest,
  type UniversalExportResult,
  type UniversalExportSegmentSpec,
} from './universalExportTypes';
import { validateExportedVideoBlob } from './videoValidator';

export class UniversalExportError extends Error {
  public readonly info: ExportErrorInfo;

  constructor(info: ExportErrorInfo) {
    super(info.message);
    this.name = 'UniversalExportError';
    this.info = info;
  }
}

/**
 * Races an async operation against BOTH a hard timeout AND an optional AbortSignal,
 * guaranteeing that hung encoder/renderer/storage promises never stall an export forever.
 */
/** INF3.0 (#8): tiempo máximo para `VideoEncoder/AudioEncoder.isConfigSupported` (algunos Safari no resuelven nunca). */
export const ENCODER_CONFIG_PROBE_TIMEOUT_MS = 4000;

export async function withTimeoutAndAbort<T>(
  operation: Promise<T>,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  onTimeout: () => Error
): Promise<T> {
  if (signal?.aborted) {
    throw new UniversalExportError({
      state: 'cancelled',
      code: 'CANCELLED',
      message: 'Exportación cancelada de forma segura por el usuario.',
    });
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      if (timer !== null) clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    };

    const finishResolve = (val: T) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(val);
    };

    const finishReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const onAbort = () => {
      finishReject(
        new UniversalExportError({
          state: 'cancelled',
          code: 'CANCELLED',
          message: 'Exportación cancelada de forma segura por el usuario.',
        })
      );
    };

    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            finishReject(onTimeout());
          }, timeoutMs)
        : null;

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    operation.then(finishResolve, finishReject);
  });
}

export interface MediaRecorderCodecChoice {
  mimeType: string;
  extension: ExportContainerExt;
  formatLabel: string;
  ffmpegConvertHint: string | null;
}

/**
 * Selects the highest-compatibility MediaRecorder MIME supported by the current browser.
 * NEVER labels a WebM stream as MP4.
 */
export function selectBestMediaRecorderCodec(preferMp4 = true): MediaRecorderCodecChoice | null {
  if (typeof MediaRecorder === 'undefined') return null;

  const mp4Candidates: MediaRecorderCodecChoice[] = [
    {
      mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      extension: 'mp4',
      formatLabel: 'MP4 (H.264 + AAC)',
      ffmpegConvertHint: null,
    },
    {
      mimeType: 'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
      extension: 'mp4',
      formatLabel: 'MP4 (H.264 Main + AAC)',
      ffmpegConvertHint: null,
    },
    {
      mimeType: 'video/mp4;codecs=h264,aac',
      extension: 'mp4',
      formatLabel: 'MP4 (H.264 + AAC)',
      ffmpegConvertHint: null,
    },
    {
      // INF3.0: Chromium sin codificador AAC sí graba H.264 + Opus en MP4. Antes caía en «video/mp4» genérico, que en
      // Chromium mete VP9 dentro del MP4 (poco compatible con iPhone).
      mimeType: 'video/mp4;codecs=avc1.42E01E,opus',
      extension: 'mp4',
      formatLabel: 'MP4 (H.264 + Opus)',
      ffmpegConvertHint: null,
    },
    {
      mimeType: 'video/mp4',
      extension: 'mp4',
      formatLabel: 'MP4 nativo',
      ffmpegConvertHint: null,
    },
  ];

  const webmCandidates: MediaRecorderCodecChoice[] = [
    {
      mimeType: 'video/webm;codecs=vp9,opus',
      extension: 'webm',
      formatLabel: 'WebM (VP9 + Opus)',
      ffmpegConvertHint:
        'ffmpeg -i entrada.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart salida.mp4',
    },
    {
      mimeType: 'video/webm;codecs=vp8,opus',
      extension: 'webm',
      formatLabel: 'WebM (VP8 + Opus)',
      ffmpegConvertHint:
        'ffmpeg -i entrada.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart salida.mp4',
    },
    {
      mimeType: 'video/webm;codecs=vp9',
      extension: 'webm',
      formatLabel: 'WebM (VP9)',
      ffmpegConvertHint:
        'ffmpeg -i entrada.webm -c:v libx264 -pix_fmt yuv420p -movflags +faststart salida.mp4',
    },
    {
      mimeType: 'video/webm;codecs=vp8',
      extension: 'webm',
      formatLabel: 'WebM (VP8)',
      ffmpegConvertHint:
        'ffmpeg -i entrada.webm -c:v libx264 -pix_fmt yuv420p -movflags +faststart salida.mp4',
    },
    {
      mimeType: 'video/webm',
      extension: 'webm',
      formatLabel: 'WebM',
      ffmpegConvertHint:
        'ffmpeg -i entrada.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart salida.mp4',
    },
  ];

  const ordered = preferMp4
    ? [...mp4Candidates, ...webmCandidates]
    : [...webmCandidates, ...mp4Candidates];

  if (typeof MediaRecorder.isTypeSupported !== 'function') {
    return webmCandidates[webmCandidates.length - 1]!;
  }

  for (const c of ordered) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch {
      // continue probing
    }
  }
  return null;
}

/**
 * Safely stops a MediaRecorder without EVER hanging indefinitely if `onstop` fails to fire.
 */
export async function stopMediaRecorderSafely(
  recorder: MediaRecorder,
  timeoutMs = 10_000
): Promise<{ timedOut: boolean; error: string | null }> {
  if (recorder.state === 'inactive') {
    return { timedOut: false, error: null };
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (timedOut: boolean, error: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      recorder.removeEventListener('stop', onStop);
      recorder.removeEventListener('error', onError);
      resolve({ timedOut, error });
    };

    const onStop = () => finish(false, null);
    const onError = (ev: Event) => {
      const msg =
        (ev as Event & { error?: { message?: string } }).error?.message ||
        'Error interno de MediaRecorder al detener la grabación.';
      finish(false, msg);
    };

    const timer = window.setTimeout(() => {
      finish(true, 'Tiempo de espera agotado al finalizar MediaRecorder.');
    }, Math.max(1500, timeoutMs));

    recorder.addEventListener('stop', onStop, { once: true });
    recorder.addEventListener('error', onError, { once: true });

    try {
      if (typeof recorder.requestData === 'function' && recorder.state === 'recording') {
        try {
          recorder.requestData();
        } catch {
          // ignore requestData errors on browsers that disallow it right before stop
        }
      }
      recorder.stop();
    } catch (err) {
      finish(false, err instanceof Error ? err.message : 'No se pudo detener MediaRecorder.');
    }
  });
}

export function detectIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1);
  const isSafariEngine = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome/.test(ua);
  return isIosDevice && isSafariEngine;
}

let cachedCapabilities: ExportCapabilitiesReport | null = null;

/**
 * Probes real browser capabilities (WebCodecs video+audio encoders, MediaRecorder MP4/WebM,
 * IndexedDB, Web Share API, iOS Safari & iframe environment).
 */
export async function detectUniversalExportCapabilities(
  forceRefresh = false
): Promise<ExportCapabilitiesReport> {
  if (cachedCapabilities && !forceRefresh) return cachedCapabilities;

  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  const isIosSafari = detectIosSafari();
  const isInIframe = isRunningInsideIframe();
  const hasIndexedDb = typeof indexedDB !== 'undefined';
  const hasWebShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  if (!isBrowser) {
    return {
      isBrowser: false,
      isIosSafari: false,
      isInIframe: false,
      hasWebCodecsVideo: false,
      hasWebCodecsAudio: false,
      webCodecsH264Supported: false,
      webCodecsAacSupported: false,
      webCodecsVp9Supported: false,
      webCodecsVp8Supported: false,
      webCodecsOpusSupported: false,
      hasMediaRecorder: false,
      mediaRecorderMp4Mime: null,
      mediaRecorderWebmMime: null,
      hasIndexedDb: false,
      hasWebShareFiles: false,
      recommendedBackend: 'unsupported',
      preferredContainer: null,
      summary: 'Entorno sin navegador (Node/headless).',
    };
  }

  const hasWebCodecsVideo =
    typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
  const hasWebCodecsAudio =
    typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined';

  const probeVideoCodec = async (codec: string, avcFormat?: 'avc' | 'annexb'): Promise<boolean> => {
    if (!hasWebCodecsVideo || typeof VideoEncoder.isConfigSupported !== 'function') return false;
    try {
      const cfg: VideoEncoderConfig & { avc?: { format: 'avc' | 'annexb' } } = {
        codec,
        width: 854,
        height: 480,
        bitrate: 2_000_000,
        framerate: 24,
      };
      if (avcFormat) cfg.avc = { format: avcFormat };
      const res = await withTimeoutAndAbort(
        VideoEncoder.isConfigSupported(cfg),
        3000,
        undefined,
        () => new Error('VideoEncoder.isConfigSupported timeout')
      );
      return Boolean(res?.supported);
    } catch {
      return false;
    }
  };

  const probeAudioCodec = async (codec: string): Promise<boolean> => {
    if (!hasWebCodecsAudio || typeof AudioEncoder.isConfigSupported !== 'function') return false;
    try {
      const res = await withTimeoutAndAbort(
        AudioEncoder.isConfigSupported({
          codec,
          sampleRate: 48_000,
          numberOfChannels: 2,
          bitrate: 128_000,
        }),
        3000,
        undefined,
        () => new Error('AudioEncoder.isConfigSupported timeout')
      );
      return Boolean(res?.supported);
    } catch {
      return false;
    }
  };

  const [h264Avc, h264Main, vp9, vp8, aac, opus] = await Promise.all([
    probeVideoCodec('avc1.42001f', 'avc'),
    probeVideoCodec('avc1.4d001f', 'avc'),
    probeVideoCodec('vp09.00.10.08'),
    probeVideoCodec('vp8'),
    probeAudioCodec('mp4a.40.2'),
    probeAudioCodec('opus'),
  ]);

  const webCodecsH264Supported = h264Avc || h264Main;
  const webCodecsVp9Supported = vp9;
  const webCodecsVp8Supported = vp8;
  const webCodecsAacSupported = aac;
  const webCodecsOpusSupported = opus;

  const hasMediaRecorder = typeof MediaRecorder !== 'undefined';
  const mrMp4 = selectBestMediaRecorderCodec(true);
  const mrWebm = selectBestMediaRecorderCodec(false);
  const mediaRecorderMp4Mime = mrMp4?.extension === 'mp4' ? mrMp4.mimeType : null;
  const mediaRecorderWebmMime = mrWebm?.extension === 'webm' ? mrWebm.mimeType : null;

  let recommendedBackend: ExportBackendKind | 'unsupported' = 'unsupported';
  let preferredContainer: ExportContainerExt | null = null;

  if (webCodecsH264Supported && webCodecsAacSupported) {
    recommendedBackend = 'webcodecs_mp4';
    preferredContainer = 'mp4';
  } else if ((webCodecsVp9Supported || webCodecsVp8Supported) && webCodecsOpusSupported) {
    recommendedBackend = 'webcodecs_webm';
    preferredContainer = 'webm';
  } else if (webCodecsH264Supported) {
    recommendedBackend = 'webcodecs_mp4';
    preferredContainer = 'mp4';
  } else if (hasMediaRecorder && (mediaRecorderMp4Mime || mediaRecorderWebmMime)) {
    recommendedBackend = 'mediarecorder';
    preferredContainer = mediaRecorderMp4Mime ? 'mp4' : 'webm';
  }

  const parts: string[] = [];
  if (recommendedBackend === 'webcodecs_mp4') {
    parts.push('WebCodecs determinista MP4 (H.264' + (webCodecsAacSupported ? ' + AAC' : '') + ')');
  } else if (recommendedBackend === 'webcodecs_webm') {
    parts.push(
      `WebCodecs determinista WebM (${webCodecsVp9Supported ? 'VP9' : 'VP8'} + Opus)`
    );
  } else if (recommendedBackend === 'mediarecorder') {
    parts.push(
      `MediaRecorder endurecido (${mediaRecorderMp4Mime ? 'MP4 nativo' : 'WebM'})`
    );
  } else {
    parts.push('Sin codificador de video disponible');
  }
  if (isIosSafari) parts.push('Perfil Safari iOS activo');
  if (isInIframe) parts.push('Entorno iframe detectado');

  cachedCapabilities = {
    isBrowser,
    isIosSafari,
    isInIframe,
    hasWebCodecsVideo,
    hasWebCodecsAudio,
    webCodecsH264Supported,
    webCodecsAacSupported,
    webCodecsVp9Supported,
    webCodecsVp8Supported,
    webCodecsOpusSupported,
    hasMediaRecorder,
    mediaRecorderMp4Mime,
    mediaRecorderWebmMime,
    hasIndexedDb,
    hasWebShareFiles,
    recommendedBackend,
    preferredContainer,
    summary: parts.join(' · '),
  };

  return cachedCapabilities;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function sanitizeFilenameSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'produccion'
  );
}

/**
 * Slices and resamples a stereo RenderedMasterMix cleanly to targetSampleRate (default 48000 Hz)
 * for WebCodecs AAC/Opus audio encoding without altering pitch or speed.
 */
export function extractResampledStereoSlice(
  mix: RenderedMasterMix,
  startSec: number,
  endSec: number,
  targetSampleRate = 48_000
): { left: Float32Array; right: Float32Array; sampleRate: number } {
  const srcRate = mix.sampleRate || 44_100;
  const durSec = Math.max(0.05, endSec - startSec);
  const outSamples = Math.max(1, Math.round(durSec * targetSampleRate));
  const outL = new Float32Array(outSamples);
  const outR = new Float32Array(outSamples);

  const srcLen = mix.left.length;
  const ratio = srcRate / targetSampleRate;
  const srcStart = Math.max(0, startSec * srcRate);

  for (let i = 0; i < outSamples; i++) {
    const pos = srcStart + i * ratio;
    const idx = Math.floor(pos);
    if (idx >= 0 && idx < srcLen) {
      const frac = pos - idx;
      const next = Math.min(srcLen - 1, idx + 1);
      const l = mix.left[idx]! * (1 - frac) + mix.left[next]! * frac;
      const r = mix.right[idx]! * (1 - frac) + mix.right[next]! * frac;
      outL[i] = Math.max(-0.999, Math.min(0.999, l));
      outR[i] = Math.max(-0.999, Math.min(0.999, r));
    }
  }

  return { left: outL, right: outR, sampleRate: targetSampleRate };
}

/**
 * INF3.0: cuadros que se codifican de verdad por segmento (fuente única). Antes el total anunciado era
 * `ceil(duración × fps)` y el bucle codificaba `Σ round(duraciónSegmento × fps)`: el trabajo terminaba en «998/999».
 */
export function segmentFrameCount(seg: { startSec: number; endSec: number }, fps: number): number {
  return Math.max(1, Math.round(Math.max(0.05, seg.endSec - seg.startSec) * fps));
}

export function countSegmentFrames(segments: readonly { startSec: number; endSec: number }[], fps: number): number {
  return Math.max(1, segments.reduce((sum, seg) => sum + segmentFrameCount(seg, fps), 0));
}

function normalizeSegments(
  rangeStart: number,
  rangeEnd: number,
  explicitSegments?: UniversalExportSegmentSpec[]
): UniversalExportSegmentSpec[] {
  if (explicitSegments && explicitSegments.length > 0) {
    const cleaned = explicitSegments
      .map((s, idx) => ({
        index: idx,
        label: s.label || `Segmento ${idx + 1}`,
        startSec: Math.max(rangeStart, Math.min(rangeEnd, s.startSec)),
        endSec: Math.max(rangeStart, Math.min(rangeEnd, s.endSec)),
      }))
      .filter((s) => s.endSec - s.startSec >= 0.05);
    if (cleaned.length > 0) return cleaned;
  }
  return [
    {
      index: 0,
      label: 'Producción completa',
      startSec: rangeStart,
      endSec: rangeEnd,
    },
  ];
}

interface InternalBackendOutput {
  blob: Blob;
  mimeType: string;
  extension: ExportContainerExt;
  formatLabel: string;
  backendUsed: ExportBackendKind;
  deterministic: boolean;
  framesRendered: number;
  hasAudio: boolean;
  audioPacketsEncoded?: number;
  audioWarning: string | null;
  ffmpegConvertHint: string | null;
  segmentsCount: number;
}

/**
 * Builds the ordered list of ALL compatible backends for this request so the supervisor
 * can cleanly cascade through every remaining viable backend (e.g. webcodecs_mp4 ->
 * webcodecs_webm -> mediarecorder) instead of stopping after a single fallback.
 */
export function buildFallbackBackendChain(
  caps: ExportCapabilitiesReport,
  preferredBackend: 'auto' | ExportBackendKind | undefined,
  wantsAudio: boolean
): ExportBackendKind[] {
  const canMp4WithAudio = caps.webCodecsH264Supported && (!wantsAudio || caps.webCodecsAacSupported);
  const canWebmWithAudio =
    (caps.webCodecsVp9Supported || caps.webCodecsVp8Supported) &&
    (!wantsAudio || caps.webCodecsOpusSupported);
  const canMediaRecorder = Boolean(
    caps.hasMediaRecorder && (caps.mediaRecorderMp4Mime || caps.mediaRecorderWebmMime)
  );

  // If caller explicitly pinned a backend, try ONLY that backend when compatible
  if (preferredBackend && preferredBackend !== 'auto') {
    if (preferredBackend === 'webcodecs_mp4' && caps.webCodecsH264Supported) {
      return ['webcodecs_mp4'];
    }
    if (
      preferredBackend === 'webcodecs_webm' &&
      (caps.webCodecsVp9Supported || caps.webCodecsVp8Supported)
    ) {
      return ['webcodecs_webm'];
    }
    if (preferredBackend === 'mediarecorder' && caps.hasMediaRecorder) {
      return ['mediarecorder'];
    }
  }

  const chain: ExportBackendKind[] = [];
  const pushUnique = (b: ExportBackendKind) => {
    if (!chain.includes(b)) chain.push(b);
  };

  if (canMp4WithAudio) pushUnique('webcodecs_mp4');
  if (canWebmWithAudio) pushUnique('webcodecs_webm');
  if (canMediaRecorder) pushUnique('mediarecorder');
  if (!wantsAudio && caps.webCodecsH264Supported) pushUnique('webcodecs_mp4');
  if (!wantsAudio && (caps.webCodecsVp9Supported || caps.webCodecsVp8Supported)) {
    pushUnique('webcodecs_webm');
  }

  if (chain.length === 0) {
    throw new UniversalExportError({
      state: 'critical_error',
      code: 'UNSUPPORTED_CODEC',
      message:
        'Este navegador no soporta WebCodecs ni MediaRecorder para exportar video. Prueba en Chrome, Edge o Safari moderno.',
    });
  }

  return chain;
}

/**
 * Deterministic frame-by-frame WebCodecs export with incremental MP4/WebM muxing
 * and true packet-level multi-segment reassembly (never concatenating raw MP4/WebM files).
 */
/**
 * INF3.0 (4K): candidatos de códec por contenedor y tamaño, en orden de preferencia. Hasta 720p se conservan los de
 * siempre (mismo resultado que antes); 1080p y 4K piden un perfil/nivel que admita ese tamaño de cuadro.
 */
export function videoCodecCandidates(
  container: 'mp4' | 'webm',
  vp9Supported: boolean,
  width: number,
  height: number
): string[] {
  const macroblocks = Math.ceil(width / 16) * Math.ceil(height / 16);
  if (container === 'mp4') {
    if (macroblocks <= 3600) return ['avc1.42001f', 'avc1.4d001f']; // ≤ 720p: Baseline/Main 3.1
    if (macroblocks <= 8192) return ['avc1.42001f', 'avc1.4d002a', 'avc1.640028']; // 1080p (comportamiento previo + High 4.0)
    return ['avc1.640033', 'avc1.4d0033', 'avc1.420033']; // 4K: nivel 5.1
  }
  if (!vp9Supported) return ['vp8'];
  if (macroblocks <= 8192) return ['vp09.00.10.08', 'vp8'];
  return ['vp09.00.51.08', 'vp09.00.50.08', 'vp09.00.10.08', 'vp8'];
}

/**
 * INF3.0 (4K): tamaño máximo que la GPU puede dibujar (WebGL `MAX_RENDERBUFFER_SIZE` y `MAX_VIEWPORT_DIMS`).
 * `null` si no se puede consultar (sin WebGL o fuera del navegador): entonces no se bloquea.
 */
export function probeMaxRenderDimension(): number | null {
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return null;
    const rb = Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || 0;
    const vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array | number[] | null;
    const vpMin = vp ? Math.min(Number(vp[0]) || 0, Number(vp[1]) || 0) : 0;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const lim = Math.min(rb || Infinity, vpMin || Infinity);
    return Number.isFinite(lim) && lim > 0 ? lim : null;
  } catch {
    return null;
  }
}

async function runWebCodecsExport(params: {
  request: UniversalExportRequest;
  backend: 'webcodecs_mp4' | 'webcodecs_webm';
  caps: ExportCapabilitiesReport;
  width: number;
  height: number;
  fps: ExportFpsOption;
  videoBitrateBps: number;
  audioBitrateBps: number;
  segments: UniversalExportSegmentSpec[];
  emitProgress: (evt: Omit<UniversalExportProgressEvent, 'stateLabel' | 'backend'>) => void;
  checkAbortOrHealth: () => void;
}): Promise<InternalBackendOutput> {
  const {
    request,
    backend,
    caps,
    width,
    height,
    fps,
    videoBitrateBps,
    audioBitrateBps,
    segments,
    emitProgress,
    checkAbortOrHealth,
  } = params;

  const isMp4 = backend === 'webcodecs_mp4';
  const frameDurationUs = Math.round(1_000_000 / fps);
  const totalDurationSec = segments.reduce((sum, s) => sum + (s.endSec - s.startSec), 0);
  const totalFrames = countSegmentFrames(segments, fps);

  const targetCanvas = document.createElement('canvas');
  targetCanvas.width = width;
  targetCanvas.height = height;
  const ctx = targetCanvas.getContext('2d', { alpha: false, desynchronized: true });
  if (!ctx) {
    throw new UniversalExportError({
      state: 'critical_error',
      code: 'ENCODER_ERROR',
      message: 'No se pudo inicializar el lienzo 2D de exportación.',
    });
  }

  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;
  let encoderFatalError: string | null = null;

  let avcDescription: Uint8Array | null = null;
  let aacDescription: Uint8Array | null = null;

  // INFRASTRUCTURE 3.0 (#5): los paquetes comprimidos se vuelcan a bloques Blob (PacketSpool) en cuanto salen del
  // codificador; aquí solo quedan referencias (bloque, desplazamiento, tamaño). Los muxers ensamblan el archivo
  // con trozos de esos bloques sin copiarlos al heap. Se libera en `finally` (éxito, error o cancelación).
  const spool = new PacketSpool();
  const videoPackets: {
    ref: SpooledPacketRef;
    timestampUs: number;
    durationUs: number;
    isKey: boolean;
  }[] = [];
  const audioPackets: {
    ref: SpooledPacketRef;
    timestampUs: number;
    durationUs: number;
  }[] = [];

  const wantsAudio = Boolean(request.masterMix && request.masterMix.left.length > 0);
  const canEncodeAudio =
    wantsAudio && (isMp4 ? caps.webCodecsAacSupported : caps.webCodecsOpusSupported);
  let audioWarning: string | null = null;
  if (wantsAudio && !canEncodeAudio) {
    audioWarning =
      'El codificador de audio WebCodecs no está disponible para este contenedor en este navegador; el archivo saldrá sin pista de audio.';
  }

  const targetSampleRate = 48_000;
  // INF3.0 (4K): el códec/nivel se elige según la resolución (H.264 nivel 3.1 no admite 1080p ni 4K).
  const codecCandidates = videoCodecCandidates(isMp4 ? 'mp4' : 'webm', caps.webCodecsVp9Supported, width, height);
  const videoCodecStr = codecCandidates[0]!;
  let chosenVideoCodec = videoCodecStr;

  try {
    // 1. Configure VideoEncoder
    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (meta?.decoderConfig?.description && !avcDescription) {
          const desc = meta.decoderConfig.description;
          if (desc instanceof ArrayBuffer) {
            avcDescription = new Uint8Array(desc.slice(0));
          } else if (ArrayBuffer.isView(desc)) {
            avcDescription = new Uint8Array(desc.buffer.slice(desc.byteOffset, desc.byteOffset + desc.byteLength));
          }
        }
        const buf = new Uint8Array(chunk.byteLength);
        chunk.copyTo(buf);
        videoPackets.push({
          // MP4: el spool guarda el paquete ya en AVCC (el muxer no puede convertir un Blob).
          ref: spool.add(isMp4 ? ensureAvccFormat(buf) : buf),
          timestampUs: chunk.timestamp,
          durationUs: chunk.duration ?? frameDurationUs,
          isKey: chunk.type === 'key',
        });
      },
      error: (err) => {
        encoderFatalError = err?.message || 'Error en VideoEncoder.';
      },
    });

    // Use 'realtime' latencyMode for rapido/equilibrado to avoid 15x slower multi-frame
    // libvpx lookahead buffering and keep encodeQueueSize flat on mobile & CPU encoders.
    // Reserve 'quality' for explicit 'cinematografico' mode with a matching backpressure window.
    const resolvedLatencyMode: LatencyMode =
      request.mode === 'cinematografico' ? 'quality' : 'realtime';

    const videoConfig: VideoEncoderConfig & { avc?: { format: 'avc' | 'annexb' } } = {
      codec: videoCodecStr,
      width,
      height,
      bitrate: videoBitrateBps,
      framerate: fps,
      latencyMode: resolvedLatencyMode,
    };
    if (isMp4) {
      videoConfig.avc = { format: 'avc' };
    }

    // Fallback H.264 profile if baseline 3.1 rejects >=1080p
    let chosenVideoCfg = videoConfig;
    if (typeof VideoEncoder.isConfigSupported === 'function') {
      // INF3.0 (#8): el sondeo dentro de la exportación también tiene tiempo límite y respeta la cancelación.
      const probeConfig = (cfg: VideoEncoderConfig) =>
        withTimeoutAndAbort(
          Promise.resolve().then(() => VideoEncoder.isConfigSupported(cfg)),
          ENCODER_CONFIG_PROBE_TIMEOUT_MS,
          request.signal,
          () =>
            new UniversalExportError({
              state: 'recoverable_error',
              code: 'UNSUPPORTED_CODEC',
              message: `El navegador no respondió al comprobar el códec ${cfg.codec} (más de ${ENCODER_CONFIG_PROBE_TIMEOUT_MS / 1000} s). Se intentará otro método de exportación.`,
              suggestedFallbackBackend: 'mediarecorder',
            })
        );
      // Primer candidato soportado (perfil/nivel adecuados a la resolución). Si ninguno lo está, se informa: NUNCA se
      // baja la resolución a escondidas.
      let supportedCfg: typeof videoConfig | null = null;
      for (const codec of codecCandidates) {
        const cfg = { ...videoConfig, codec };
        const check = await probeConfig(cfg);
        if (check.supported) {
          supportedCfg = cfg;
          break;
        }
      }
      if (!supportedCfg) {
        throw new UniversalExportError({
          state: 'recoverable_error',
          code: 'UNSUPPORTED_CODEC',
          message: `Este navegador no puede codificar ${isMp4 ? 'MP4 (H.264)' : 'WebM'} a ${width}×${height} (${codecCandidates.join(', ')}).${
            width * height > 1920 * 1088 ? ' Prueba 1080p o un ordenador con Chrome, Edge o Safari recientes.' : ''
          }`,
          suggestedRetryPreset: width * height > 1920 * 1088 ? 'cinematografico' : 'rapido',
          suggestedFallbackBackend: isMp4 ? 'webcodecs_webm' : 'mediarecorder',
        });
      }
      chosenVideoCfg = supportedCfg;
    }

    videoEncoder.configure(chosenVideoCfg);
    chosenVideoCodec = chosenVideoCfg.codec;

    // 2. Configure AudioEncoder (if audio present & supported)
    if (canEncodeAudio && request.masterMix) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          if (meta?.decoderConfig?.description && !aacDescription) {
            const desc = meta.decoderConfig.description;
            if (desc instanceof ArrayBuffer) {
              aacDescription = new Uint8Array(desc.slice(0));
            } else if (ArrayBuffer.isView(desc)) {
              aacDescription = new Uint8Array(
                desc.buffer.slice(desc.byteOffset, desc.byteOffset + desc.byteLength)
              );
            }
          }
          const buf = new Uint8Array(chunk.byteLength);
          chunk.copyTo(buf);
          audioPackets.push({
            ref: spool.add(buf),
            timestampUs: chunk.timestamp,
            durationUs: chunk.duration ?? (isMp4 ? 21_333 : 20_000),
          });
        },
        error: (err) => {
          encoderFatalError = err?.message || 'Error en AudioEncoder.';
        },
      });

      audioEncoder.configure({
        codec: isMp4 ? 'mp4a.40.2' : 'opus',
        sampleRate: targetSampleRate,
        numberOfChannels: 2,
        bitrate: audioBitrateBps,
      });

      emitProgress({
        state: 'mixing_audio',
        percent: 6,
        message: 'Codificando pista de audio estéreo sincronizada...',
        renderedFrames: 0,
        totalFrames,
        currentTimeSec: segments[0]?.startSec ?? 0,
        segmentIndex: 0,
        totalSegments: segments.length,
      });

      // Encode each segment's audio contiguously along the output timeline
      const chunkSamples = isMp4 ? 1024 : 960;
      let audioTimelineSamples = 0;

      for (let segIdx = 0; segIdx < segments.length; segIdx++) {
        checkAbortOrHealth();
        if (encoderFatalError) {
          throw new UniversalExportError({
            state: 'recoverable_error',
            code: 'ENCODER_ERROR',
            message: `Falló la codificación de audio: ${encoderFatalError}`,
            suggestedFallbackBackend: 'mediarecorder',
          });
        }
        const seg = segments[segIdx]!;
        const slice = extractResampledStereoSlice(
          request.masterMix,
          seg.startSec,
          seg.endSec,
          targetSampleRate
        );
        const totalSliceSamples = slice.left.length;

        for (let off = 0; off < totalSliceSamples; off += chunkSamples) {
          checkAbortOrHealth();
          const n = Math.min(chunkSamples, totalSliceSamples - off);
          const planar = new Float32Array(n * 2);
          planar.set(slice.left.subarray(off, off + n), 0);
          planar.set(slice.right.subarray(off, off + n), n);

          const timestampUs = Math.round((audioTimelineSamples / targetSampleRate) * 1_000_000);
          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate: targetSampleRate,
            numberOfFrames: n,
            numberOfChannels: 2,
            timestamp: timestampUs,
            data: planar,
          });
          audioEncoder.encode(audioData);
          audioData.close();
          audioTimelineSamples += n;

          let audioQueueWaits = 0;
          while (audioEncoder.encodeQueueSize > 12) {
            if (encoderFatalError) {
              throw new UniversalExportError({
                state: 'recoverable_error',
                code: 'ENCODER_ERROR',
                message: `Error del codificador de audio WebCodecs: ${encoderFatalError}`,
                suggestedRetryPreset: 'rapido',
                suggestedFallbackBackend: 'mediarecorder',
              });
            }
            await sleep(4);
            checkAbortOrHealth();
            audioQueueWaits++;
            if (audioQueueWaits > 750) {
              throw new UniversalExportError({
                state: 'recoverable_error',
                code: 'STALL_TIMEOUT',
                message: 'La cola del codificador de audio dejó de avanzar.',
                suggestedRetryPreset: 'rapido',
                suggestedFallbackBackend: 'mediarecorder',
              });
            }
          }
        }
      }
    }

    // 3. Deterministic frame-by-frame rendering & encoding (0 raw frame accumulation in RAM)
    let globalFrameIdx = 0;
    const keyframeInterval = Math.max(12, fps * 2);

    for (let segIdx = 0; segIdx < segments.length; segIdx++) {
      const seg = segments[segIdx]!;
      const segFrames = segmentFrameCount(seg, fps);

      for (let localIdx = 0; localIdx < segFrames; localIdx++) {
        checkAbortOrHealth();
        if (encoderFatalError) {
          throw new UniversalExportError({
            state: 'recoverable_error',
            code: 'ENCODER_ERROR',
            message: `Error del codificador WebCodecs: ${encoderFatalError}`,
            suggestedRetryPreset: 'rapido',
            suggestedFallbackBackend: 'mediarecorder',
          });
        }

        const timeSec = Math.min(seg.endSec, seg.startSec + localIdx / fps);
        await withTimeoutAndAbort(
          Promise.resolve(
            request.renderFrame({
              timeSec,
              frameIndex: globalFrameIdx,
              totalFrames,
              ctx,
              width,
              height,
            })
          ),
          15_000,
          request.signal,
          () =>
            new UniversalExportError({
              state: 'recoverable_error',
              code: 'STALL_TIMEOUT',
              message: `El fotograma ${globalFrameIdx + 1} tardó más de 15 s en renderizarse.`,
              suggestedRetryPreset: 'rapido',
            })
        );

        const timestampUs = Math.round((globalFrameIdx * 1_000_000) / fps);
        const frame = new VideoFrame(targetCanvas, {
          timestamp: timestampUs,
          duration: frameDurationUs,
        });

        const isKeyFrame = localIdx === 0 || globalFrameIdx % keyframeInterval === 0;
        try {
          videoEncoder.encode(frame, { keyFrame: isKeyFrame });
        } finally {
          // CRITICAL: immediately release GPU/RAM frame memory
          frame.close();
        }

        globalFrameIdx++;

        // Backpressure control so RAM stays flat on iPhone 11 and long short films.
        // Quality lookahead encoders buffer more frames before emitting packets, so
        // scale the queue threshold and track genuine progress (packets/queue drops)
        // instead of tripping on a fixed 3-second timer.
        const maxVideoQueue = resolvedLatencyMode === 'quality' ? 20 : 8;
        let lastQueueProgressMs = performance.now();
        let lastObservedPackets = videoPackets.length;
        let lastObservedQueue = videoEncoder.encodeQueueSize;
        while (videoEncoder.encodeQueueSize > maxVideoQueue) {
          if (encoderFatalError) {
            throw new UniversalExportError({
              state: 'recoverable_error',
              code: 'ENCODER_ERROR',
              message: `Error del codificador de video WebCodecs: ${encoderFatalError}`,
              suggestedRetryPreset: 'rapido',
              suggestedFallbackBackend: 'mediarecorder',
            });
          }
          await sleep(8);
          checkAbortOrHealth();
          if (
            videoPackets.length !== lastObservedPackets ||
            videoEncoder.encodeQueueSize < lastObservedQueue
          ) {
            lastObservedPackets = videoPackets.length;
            lastObservedQueue = videoEncoder.encodeQueueSize;
            lastQueueProgressMs = performance.now();
          } else if (performance.now() - lastQueueProgressMs > 15_000) {
            throw new UniversalExportError({
              state: 'recoverable_error',
              code: 'STALL_TIMEOUT',
              message: 'La cola del codificador de video dejó de avanzar (posible saturación de memoria).',
              suggestedRetryPreset: 'rapido',
              suggestedFallbackBackend: 'mediarecorder',
            });
          }
        }

        const pct = Math.min(86, 10 + Math.round((globalFrameIdx / totalFrames) * 76));
        emitProgress({
          state: globalFrameIdx % 3 === 0 ? 'encoding' : 'rendering',
          percent: pct,
          message:
            segments.length > 1
              ? `Segmento ${segIdx + 1}/${segments.length} (${seg.label}) · Fotograma ${globalFrameIdx}/${totalFrames}`
              : `Renderizando y codificando fotograma ${globalFrameIdx}/${totalFrames}`,
          renderedFrames: globalFrameIdx,
          totalFrames,
          currentTimeSec: timeSec,
          segmentIndex: segIdx,
          totalSegments: segments.length,
        });

        // Yield periodically so UI cancellation remains instant
        if (globalFrameIdx % 2 === 0) {
          await yieldToEventLoop();
        }
      }
    }

    // 4. Flush encoders with strict timeout + abort protection
    emitProgress({
      state: 'finalizing',
      percent: 90,
      message: 'Cerrando flujos comprimidos y empaquetando contenedor...',
      renderedFrames: globalFrameIdx,
      totalFrames,
      currentTimeSec: segments[segments.length - 1]?.endSec ?? totalDurationSec,
      segmentIndex: segments.length - 1,
      totalSegments: segments.length,
    });

    const finalizeTimeout = Math.max(4000, request.finalizeTimeoutMs ?? 15_000);
    await withTimeoutAndAbort(
      Promise.all([
        videoEncoder.flush(),
        audioEncoder ? audioEncoder.flush() : Promise.resolve(),
      ]),
      finalizeTimeout,
      request.signal,
      () =>
        new UniversalExportError({
          state: 'recoverable_error',
          code: 'FINALIZE_TIMEOUT',
          message: 'Tiempo de espera agotado al vaciar los codificadores de video/audio.',
          suggestedRetryPreset: 'rapido',
          suggestedFallbackBackend: 'mediarecorder',
        })
    );

    if (encoderFatalError) {
      throw new UniversalExportError({
        state: 'recoverable_error',
        code: 'ENCODER_ERROR',
        message: `El codificador reportó un error al finalizar: ${encoderFatalError}`,
        suggestedFallbackBackend: 'mediarecorder',
      });
    }

    if (videoPackets.length === 0) {
      throw new UniversalExportError({
        state: 'recoverable_error',
        code: 'ENCODER_ERROR',
        message: 'El codificador WebCodecs no produjo fotogramas comprimidos.',
        suggestedFallbackBackend: 'mediarecorder',
      });
    }

    // 5. Incremental Muxing into final MP4 or WebM container
    let finalBlob: Blob;
    let mimeType: string;
    let extension: ExportContainerExt;
    let formatLabel: string;
    let ffmpegConvertHint: string | null = null;

    if (isMp4) {
      const resolvedAvcDesc = avcDescription as Uint8Array | null;
      if (!resolvedAvcDesc || resolvedAvcDesc.byteLength < 7) {
        throw new UniversalExportError({
          state: 'recoverable_error',
          code: 'ENCODER_ERROR',
          message:
            'El codificador H.264 del navegador no entregó la configuración avcC requerida para MP4.',
          suggestedFallbackBackend: caps.webCodecsVp9Supported || caps.webCodecsVp8Supported
            ? 'webcodecs_webm'
            : 'mediarecorder',
        });
      }
      const muxer = new IsoMp4Muxer({
        width,
        height,
        fps,
        avcDescription: resolvedAvcDesc,
        audio:
          canEncodeAudio && audioPackets.length > 0
            ? {
                sampleRate: targetSampleRate,
                numberOfChannels: 2,
                aacDescription: aacDescription ?? undefined,
              }
            : null,
      });
      spool.flush();
      for (const { ref, ...vp } of videoPackets) muxer.addVideoPacket({ ...vp, data: spool.resolve(ref) });
      for (const { ref, ...ap } of audioPackets) muxer.addAudioPacket({ ...ap, data: spool.resolve(ref) });
      finalBlob = muxer.finalize();
      extension = 'mp4';
      mimeType = finalBlob.type || 'video/mp4';
      formatLabel =
        audioPackets.length > 0
          ? 'MP4 Determinista (H.264 + AAC)'
          : 'MP4 Determinista (H.264)';
    } else {
      const muxer = new EbmlWebmMuxer({
        width,
        height,
        fps,
        // El códec REALMENTE configurado (puede ser VP8 de respaldo aunque el navegador anuncie VP9).
        videoCodec: chosenVideoCodec.startsWith('vp09') ? 'V_VP9' : 'V_VP8',
        audio:
          canEncodeAudio && audioPackets.length > 0
            ? {
                sampleRate: targetSampleRate,
                numberOfChannels: 2,
              }
            : null,
      });
      spool.flush();
      for (const { ref, ...vp } of videoPackets) muxer.addVideoPacket({ ...vp, data: spool.resolve(ref) });
      for (const { ref, ...ap } of audioPackets) muxer.addAudioPacket({ ...ap, data: spool.resolve(ref) });
      finalBlob = muxer.finalize();
      extension = 'webm';
      mimeType = finalBlob.type || 'video/webm';
      const vLabel = chosenVideoCodec.startsWith('vp09') ? 'VP9' : 'VP8';
      formatLabel =
        audioPackets.length > 0
          ? `WebM Determinista (${vLabel} + Opus)`
          : `WebM Determinista (${vLabel})`;
      ffmpegConvertHint =
        'ffmpeg -i entrada.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart salida.mp4';
    }

    return {
      blob: finalBlob,
      mimeType,
      extension,
      formatLabel,
      backendUsed: backend,
      deterministic: true,
      framesRendered: globalFrameIdx,
      hasAudio: audioPackets.length > 0,
      audioPacketsEncoded: audioPackets.length,
      audioWarning,
      ffmpegConvertHint,
      segmentsCount: segments.length,
    };
  } finally {
    // El Blob final conserva solo los trozos que referencia; el spool suelta el resto (y todo si falló o se canceló).
    spool.dispose();
    videoPackets.length = 0;
    audioPackets.length = 0;
    try {
      if (videoEncoder && videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore close errors
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore close errors
    }
    targetCanvas.width = 1;
    targetCanvas.height = 1;
  }
}

/**
 * Hardened MediaRecorder fallback with explicit AudioContext state verification,
 * guaranteed stop timeout, zero leaked tracks, and wall-clock pacing.
 */
async function runMediaRecorderExport(params: {
  request: UniversalExportRequest;
  width: number;
  height: number;
  fps: ExportFpsOption;
  videoBitrateBps: number;
  audioBitrateBps: number;
  segments: UniversalExportSegmentSpec[];
  emitProgress: (evt: Omit<UniversalExportProgressEvent, 'stateLabel' | 'backend'>) => void;
  checkAbortOrHealth: () => void;
}): Promise<InternalBackendOutput> {
  const {
    request,
    width,
    height,
    fps,
    videoBitrateBps,
    audioBitrateBps,
    segments,
    emitProgress,
    checkAbortOrHealth,
  } = params;

  const codec = selectBestMediaRecorderCodec(true);
  if (!codec) {
    throw new UniversalExportError({
      state: 'critical_error',
      code: 'UNSUPPORTED_CODEC',
      message: 'MediaRecorder no reportó ningún formato compatible de video en este navegador.',
    });
  }

  const totalDurationSec = segments.reduce((sum, s) => sum + (s.endSec - s.startSec), 0);
  const totalFrames = countSegmentFrames(segments, fps);

  const targetCanvas = document.createElement('canvas');
  targetCanvas.width = width;
  targetCanvas.height = height;
  const ctx = targetCanvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new UniversalExportError({
      state: 'critical_error',
      code: 'ENCODER_ERROR',
      message: 'No se pudo crear el lienzo 2D para MediaRecorder.',
    });
  }

  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  let combinedStream: MediaStream | null = null;
  let canvasStream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let hasAudio = false;
  let audioWarning: string | null = null;
  const chunks: Blob[] = [];
  let recorderErrorMsg: string | null = null;

  try {
    canvasStream = targetCanvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    // Setup synchronized audio track with explicit AudioContext.state === 'running' verification
    if (request.masterMix && request.masterMix.left.length > 0) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      if (AudioCtxCtor) {
        audioCtx = new AudioCtxCtor({ sampleRate: request.masterMix.sampleRate });
        if (audioCtx.state === 'suspended') {
          try {
            await withTimeoutAndAbort(
              audioCtx.resume(),
              2000,
              request.signal,
              () =>
                new UniversalExportError({
                  state: 'recoverable_error',
                  code: 'STALL_TIMEOUT',
                  message: 'AudioContext permaneció suspendido al iniciar MediaRecorder.',
                  suggestedRetryPreset: 'rapido',
                })
            );
          } catch (err) {
            if (err instanceof UniversalExportError && err.info.code === 'CANCELLED') {
              throw err;
            }
            // handled via explicit state check below
          }
        }

        if (audioCtx.state === 'running') {
          // Stitch selected segment audio slices contiguously
          const slices = segments.map((seg) =>
            extractResampledStereoSlice(
              request.masterMix!,
              seg.startSec,
              seg.endSec,
              audioCtx!.sampleRate
            )
          );
          const totalSamples = slices.reduce((sum, s) => sum + s.left.length, 0);
          const audioBuf = audioCtx.createBuffer(2, Math.max(1, totalSamples), audioCtx.sampleRate);
          const chL = audioBuf.getChannelData(0);
          const chR = audioBuf.getChannelData(1);
          let cursor = 0;
          for (const sl of slices) {
            chL.set(sl.left, cursor);
            chR.set(sl.right, cursor);
            cursor += sl.left.length;
          }

          const dest = audioCtx.createMediaStreamDestination();
          const source = audioCtx.createBufferSource();
          source.buffer = audioBuf;
          source.connect(dest);
          audioSource = source;
          tracks.push(...dest.stream.getAudioTracks());
          hasAudio = dest.stream.getAudioTracks().length > 0;
        } else {
          audioWarning =
            'El navegador mantuvo AudioContext suspendido durante MediaRecorder (común en Safari sin interacción previa); el video se exportó sin audio.';
        }
      }
    }

    combinedStream = new MediaStream(tracks);

    try {
      recorder = new MediaRecorder(combinedStream, {
        mimeType: codec.mimeType,
        videoBitsPerSecond: videoBitrateBps,
        audioBitsPerSecond: audioBitrateBps,
      });
    } catch {
      recorder = new MediaRecorder(combinedStream);
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = (ev) => {
      recorderErrorMsg =
        (ev as Event & { error?: { message?: string } }).error?.message ||
        'Error interno durante la grabación MediaRecorder.';
    };

    // Draw initial frame before starting recorder so frame 0 is never blank
    checkAbortOrHealth();
    await withTimeoutAndAbort(
      Promise.resolve(
        request.renderFrame({
          timeSec: segments[0]?.startSec ?? 0,
          frameIndex: 0,
          totalFrames,
          ctx,
          width,
          height,
        })
      ),
      15_000,
      request.signal,
      () =>
        new UniversalExportError({
          state: 'recoverable_error',
          code: 'STALL_TIMEOUT',
          message: 'El fotograma inicial (0) tardó más de 15 s en renderizarse en MediaRecorder.',
          suggestedRetryPreset: 'rapido',
        })
    );
    checkAbortOrHealth();

    recorder.start(500);
    if (audioSource) {
      audioSource.start(0);
    }

    // MediaRecorder graba en TIEMPO REAL: lo que dura la grabación es lo que dura el video, y el audio suena al ritmo
    // del reloj. Si el aparato dibuja más lento que el tiempo real (p. ej. iPhone sin WebCodecs de audio con una escena
    // pesada), dibujar todos los cuadros estiraba el video (medido: 36.3 s de historia → 407.9 s de archivo, rechazado
    // por la validación) y lo desincronizaba del audio. Ahora manda el reloj: cada cuadro se dibuja para el instante
    // real en que va, y los cuadros que no alcanzan se saltan (menos fps efectivos, duración y sincronía exactas).
    const startWallMs = performance.now();
    let globalFrameIdx = 0;
    let droppedFrames = 0;
    let renderedTimelineSec = 0;

    for (let segIdx = 0; segIdx < segments.length; segIdx++) {
      const seg = segments[segIdx]!;
      const segFrames = segmentFrameCount(seg, fps);
      const segWallStartMs = startWallMs + renderedTimelineSec * 1000;

      for (let localIdx = 0; localIdx < segFrames; ) {
        const behindIdx = Math.floor(((performance.now() - segWallStartMs) / 1000) * fps);
        if (behindIdx > localIdx) {
          droppedFrames += Math.min(segFrames, behindIdx) - localIdx;
          localIdx = behindIdx;
          if (localIdx >= segFrames) break;
        }
        checkAbortOrHealth();
        if (recorderErrorMsg) {
          throw new UniversalExportError({
            state: 'recoverable_error',
            code: 'ENCODER_ERROR',
            message: recorderErrorMsg,
            suggestedRetryPreset: 'rapido',
          });
        }

        const timeSec = Math.min(seg.endSec, seg.startSec + localIdx / fps);
        await withTimeoutAndAbort(
          Promise.resolve(
            request.renderFrame({
              timeSec,
              frameIndex: globalFrameIdx,
              totalFrames,
              ctx,
              width,
              height,
            })
          ),
          15_000,
          request.signal,
          () =>
            new UniversalExportError({
              state: 'recoverable_error',
              code: 'STALL_TIMEOUT',
              message: `El fotograma ${globalFrameIdx + 1} tardó más de 15 s en renderizarse en MediaRecorder.`,
              suggestedRetryPreset: 'rapido',
            })
        );
        checkAbortOrHealth();

        globalFrameIdx++;
        localIdx++;
        const waitMs = segWallStartMs + (localIdx / fps) * 1000 - performance.now();
        if (waitMs > 2) {
          await withTimeoutAndAbort(
            sleep(Math.min(waitMs, 80)),
            2000,
            request.signal,
            () =>
              new UniversalExportError({
                state: 'recoverable_error',
                code: 'STALL_TIMEOUT',
                message: 'El temporizador de sincronización de MediaRecorder dejó de responder.',
                suggestedRetryPreset: 'rapido',
              })
          );
        } else {
          await yieldToEventLoop();
        }
        checkAbortOrHealth();

        const pct = Math.min(88, 8 + Math.round(((globalFrameIdx + droppedFrames) / totalFrames) * 80));
        emitProgress({
          state: 'rendering',
          percent: pct,
          message: `Grabando en tiempo real (${codec.formatLabel}) · Fotograma ${globalFrameIdx}/${totalFrames}${droppedFrames ? ` · ${droppedFrames} saltados por velocidad` : ''}`,
          renderedFrames: globalFrameIdx,
          totalFrames,
          currentTimeSec: timeSec,
          segmentIndex: segIdx,
          totalSegments: segments.length,
        });
      }
      // el último cuadro se sostiene hasta el final real del tramo (la grabación dura exactamente lo que el tramo)
      const segEndWaitMs = segWallStartMs + Math.max(0.05, seg.endSec - seg.startSec) * 1000 - performance.now();
      if (segEndWaitMs > 1) await sleep(segEndWaitMs);
      renderedTimelineSec += Math.max(0.05, seg.endSec - seg.startSec);
    }

    emitProgress({
      state: 'finalizing',
      percent: 92,
      message: 'Finalizando archivo de video...',
      renderedFrames: globalFrameIdx,
      totalFrames,
      currentTimeSec: segments[segments.length - 1]?.endSec ?? totalDurationSec,
      segmentIndex: segments.length - 1,
      totalSegments: segments.length,
    });

    if (audioSource) {
      try {
        audioSource.stop();
      } catch {
        // already stopped
      }
    }

    const stopOutcome = await stopMediaRecorderSafely(
      recorder,
      Math.max(4000, request.finalizeTimeoutMs ?? 12_000)
    );
    if (stopOutcome.timedOut) {
      throw new UniversalExportError({
        state: 'recoverable_error',
        code: 'FINALIZE_TIMEOUT',
        message: 'MediaRecorder agotó el tiempo de espera al cerrar el archivo.',
        suggestedRetryPreset: 'rapido',
      });
    }
    if (stopOutcome.error || recorderErrorMsg) {
      throw new UniversalExportError({
        state: 'recoverable_error',
        code: 'ENCODER_ERROR',
        message: stopOutcome.error || recorderErrorMsg || 'Error al cerrar MediaRecorder.',
        suggestedRetryPreset: 'rapido',
      });
    }

    const blob = new Blob(chunks, { type: recorder.mimeType || codec.mimeType });
    const actualMime = (blob.type || codec.mimeType).toLowerCase();
    const isActuallyMp4 = actualMime.includes('mp4');

    return {
      blob,
      mimeType: blob.type || codec.mimeType,
      extension: isActuallyMp4 ? 'mp4' : 'webm',
      formatLabel: isActuallyMp4 ? codec.formatLabel : codec.extension === 'mp4' ? 'WebM (fallback del navegador)' : codec.formatLabel,
      backendUsed: 'mediarecorder',
      deterministic: false,
      framesRendered: globalFrameIdx,
      hasAudio,
      audioWarning: droppedFrames
        ? [audioWarning, `Grabación en tiempo real: este aparato dibujó ${globalFrameIdx} de ${globalFrameIdx + droppedFrames} cuadros (≈ ${Math.round((fps * globalFrameIdx) / Math.max(1, globalFrameIdx + droppedFrames))} fps efectivos); duración y audio exactos.`].filter(Boolean).join(' · ')
        : audioWarning,
      ffmpegConvertHint: isActuallyMp4
        ? null
        : 'ffmpeg -i entrada.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart salida.mp4',
      segmentsCount: segments.length,
    };
  } finally {
    try {
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
    } catch {
      // ignore
    }
    try {
      audioSource?.stop();
    } catch {
      // ignore
    }
    if (canvasStream) {
      for (const t of canvasStream.getTracks()) t.stop();
    }
    if (combinedStream) {
      for (const t of combinedStream.getTracks()) t.stop();
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
    }
    targetCanvas.width = 1;
    targetCanvas.height = 1;
  }
}

/**
 * Main entry point for Universal Export Engine 2.0.
 * Runs the complete 10-state FSM, protects against hangs/WebGL context loss/cancellation,
 * validates the real binary & playable video output, and persists it in IndexedDB.
 */
export async function exportUniversalVideo(
  originalRequest: UniversalExportRequest
): Promise<UniversalExportResult> {
  // INF3.0: audio obligatorio — se decide ANTES de tocar el renderizador o los codificadores.
  const audioVerdict = evaluateExportAudioPolicy(originalRequest);
  if (!audioVerdict.ok) throw new UniversalExportError(audioVerdict.error);
  const request: UniversalExportRequest = audioVerdict.silentByUserChoice
    ? { ...originalRequest, masterMix: null }
    : originalRequest;

  const caps = await detectUniversalExportCapabilities();

  const preset = request.mode
    ? getExportPresetById(request.mode)
    : request.resolution
    ? getExportPresetForResolution(request.resolution)
    : getExportPresetById('equilibrado');

  const resolution: ExportResolutionId = request.resolution ?? preset.resolution;
  const aspectRatio: ExportAspectRatioId = request.aspectRatio ?? '16:9';
  const fps: ExportFpsOption = request.fps ?? preset.defaultFps;
  const { width, height } = resolveExportDimensions(resolution, aspectRatio);
  // INF3.0 (4K): si la GPU no puede dibujar ese tamaño, se dice ANTES de empezar (no se amplía ni se recorta).
  const maxRenderDim = Math.max(width, height) > 1920 ? probeMaxRenderDimension() : null;
  if (maxRenderDim !== null && Math.max(width, height) > maxRenderDim) {
    throw new UniversalExportError({
      state: 'recoverable_error',
      code: 'UNSUPPORTED_RESOLUTION',
      message: `La GPU de este dispositivo dibuja como máximo ${maxRenderDim} px por lado; ${width}×${height} no es posible aquí. Elige 1080p.`,
      suggestedRetryPreset: 'cinematografico',
    });
  }

  const { rangeStart, rangeEnd } = resolveExportRange(request.durationSec, request.range);
  const segments = normalizeSegments(rangeStart, rangeEnd, request.segments);
  const totalDurationSec = segments.reduce((sum, s) => sum + (s.endSec - s.startSec), 0);
  const totalFrames = countSegmentFrames(segments, fps);

  const wantsAudio = audioVerdict.wantsAudio;
  const backendChain = buildFallbackBackendChain(caps, request.preferredBackend, wantsAudio);
  let activeBackend: ExportBackendKind = backendChain[0]!;

  // Throttled progress emitter (~5Hz max so React HUD never stalls export)
  let lastProgressEmitMs = 0;
  let lastEmittedState: ExportState = 'idle';
  let lastActivityMs = performance.now();

  const emitProgress = (
    evt: Omit<UniversalExportProgressEvent, 'stateLabel' | 'backend'>
  ): void => {
    lastActivityMs = performance.now();
    if (!request.onProgress) return;
    const now = performance.now();
    const stateChanged = evt.state !== lastEmittedState;
    if (!stateChanged && now - lastProgressEmitMs < 180 && evt.percent < 100) {
      return;
    }
    lastProgressEmitMs = now;
    lastEmittedState = evt.state;
    request.onProgress({
      ...evt,
      stateLabel: EXPORT_STATE_LABELS[evt.state],
      backend: activeBackend,
    });
  };

  // Monitor WebGL context loss & tab suspension during export
  let webglLost = false;
  let tabHiddenTooLong = false;
  let hiddenSinceMs: number | null = null;

  const onWebglLost = (ev: Event) => {
    ev.preventDefault();
    webglLost = true;
  };
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      hiddenSinceMs = performance.now();
    } else {
      hiddenSinceMs = null;
    }
  };

  request.webglCanvas?.addEventListener('webglcontextlost', onWebglLost, false);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  const checkAbortOrHealth = (): void => {
    if (request.signal?.aborted) {
      throw new UniversalExportError({
        state: 'cancelled',
        code: 'CANCELLED',
        message: 'Exportación cancelada de forma segura por el usuario.',
      });
    }
    if (webglLost) {
      throw new UniversalExportError({
        state: 'recoverable_error',
        code: 'WEBGL_CONTEXT_LOST',
        message:
          'Se perdió el contexto WebGL durante la exportación (posible límite de memoria GPU). Reintenta en Modo rápido (480p).',
        suggestedRetryPreset: 'rapido',
      });
    }
    if (hiddenSinceMs !== null && performance.now() - hiddenSinceMs > 25_000) {
      tabHiddenTooLong = true;
      throw new UniversalExportError({
        state: 'recoverable_error',
        code: 'TAB_SUSPENDED',
        message:
          'La pestaña permaneció en segundo plano demasiado tiempo y el navegador pausó la exportación.',
        suggestedRetryPreset: preset.id,
      });
    }
    if (performance.now() - lastActivityMs > 30_000) {
      throw new UniversalExportError({
        state: 'recoverable_error',
        code: 'STALL_TIMEOUT',
        message: 'No se registró progreso de exportación durante 30 segundos.',
        suggestedRetryPreset: 'rapido',
        suggestedFallbackBackend: 'mediarecorder',
      });
    }
  };

  try {
    checkAbortOrHealth();
    request.beginExport?.(width, height);

    const isMobileSafe = request.graphicsProfile === 'mobile_iphone11' || caps.isIosSafari;
    const videoBitrateBps = isMobileSafe
      ? Math.round(preset.videoBitrateBps * 0.85)
      : preset.videoBitrateBps;
    const audioBitrateBps = preset.audioBitrateBps;

    let rawOutput: InternalBackendOutput | null = null;
    let validation: Awaited<ReturnType<typeof validateExportedVideoBlob>> | null = null;
    let lastAttemptError: unknown = null;

    for (let attemptIdx = 0; attemptIdx < backendChain.length; attemptIdx++) {
      activeBackend = backendChain[attemptIdx]!;
      // Cleanly reset supervisor watchdog timers before each backend attempt
      lastActivityMs = performance.now();
      hiddenSinceMs = null;
      lastProgressEmitMs = 0;

      emitProgress({
        state: 'preparing',
        percent: 2,
        message:
          attemptIdx === 0
            ? `Preparando ${width}×${height} @ ${fps} FPS (${activeBackend === 'mediarecorder' ? 'MediaRecorder' : 'WebCodecs determinista'})...`
            : `Reintentando automáticamente con respaldo compatible (${activeBackend})...`,
        renderedFrames: 0,
        totalFrames,
        currentTimeSec: rangeStart,
        segmentIndex: 0,
        totalSegments: segments.length,
      });

      try {
        const candidateOutput =
          activeBackend === 'webcodecs_mp4' || activeBackend === 'webcodecs_webm'
            ? await runWebCodecsExport({
                request,
                backend: activeBackend,
                caps,
                width,
                height,
                fps,
                videoBitrateBps,
                audioBitrateBps,
                segments,
                emitProgress,
                checkAbortOrHealth,
              })
            : await runMediaRecorderExport({
                request,
                width,
                height,
                fps,
                videoBitrateBps,
                audioBitrateBps,
                segments,
                emitProgress,
                checkAbortOrHealth,
              });

        checkAbortOrHealth();

        emitProgress({
          state: 'validating',
          percent: 96,
          message: 'Validando contenedor, resolución, duración, audio y reproducción...',
          renderedFrames: candidateOutput.framesRendered,
          totalFrames,
          currentTimeSec: rangeEnd,
          segmentIndex: segments.length - 1,
          totalSegments: segments.length,
        });

        const candidateValidation = await withTimeoutAndAbort(
          validateExportedVideoBlob({
            blob: candidateOutput.blob,
            expectedExtension: candidateOutput.extension,
            expectedDurationSec: totalDurationSec,
            expectedFps: fps,
            expectedWidth: width,
            expectedHeight: height,
            // CRITICAL (Hotfix 01.4.1): ALWAYS validate against the project's original wantsAudio
            // requirement — NEVER downgrade to candidateOutput.hasAudio, even on the last fallback.
            expectedHasAudio: wantsAudio,
            audioPacketsEncoded: candidateOutput.audioPacketsEncoded,
            deterministic: candidateOutput.deterministic,
          }),
          10_000,
          request.signal,
          () =>
            new UniversalExportError({
              state: 'recoverable_error',
              code: 'FINALIZE_TIMEOUT',
              message: 'Tiempo de espera agotado al validar el archivo exportado.',
              suggestedRetryPreset: 'rapido',
            })
        );

        // If the project requires audio and this backend failed to include verified audio,
        // NEVER accept it — even on the final fallback backend.
        if (wantsAudio && (!candidateOutput.hasAudio || !candidateValidation.audioTrackVerified)) {
          const nextFallback = backendChain[attemptIdx + 1];
          throw new UniversalExportError({
            state: nextFallback ? 'recoverable_error' : 'critical_error',
            code: 'VALIDATION_FAILED',
            message:
              candidateOutput.audioWarning ??
              'El archivo exportado no incluye la pista de audio obligatoria del proyecto.',
            suggestedRetryPreset: 'rapido',
            suggestedFallbackBackend: nextFallback,
          });
        }

        if (candidateValidation.validationStatus === 'invalid') {
          throw new UniversalExportError({
            state: 'recoverable_error',
            code: 'VALIDATION_FAILED',
            message: `El archivo exportado no superó la validación estricta: ${candidateValidation.issues.join(' ')}`,
            suggestedRetryPreset: 'rapido',
            suggestedFallbackBackend: backendChain[attemptIdx + 1],
          });
        }

        rawOutput = candidateOutput;
        validation = candidateValidation;
        break;
      } catch (err) {
        lastAttemptError = err;
        // Never fallback on user cancellation, WebGL context loss, or tab suspension
        if (
          err instanceof UniversalExportError &&
          (err.info.code === 'CANCELLED' ||
            err.info.code === 'WEBGL_CONTEXT_LOST' ||
            err.info.code === 'TAB_SUSPENDED')
        ) {
          throw err;
        }
        // Otherwise cascade cleanly to next compatible backend in chain if any remains
        if (attemptIdx + 1 < backendChain.length) {
          continue;
        }
        throw err;
      }
    }

    if (!rawOutput || !validation) {
      throw (
        lastAttemptError ??
        new UniversalExportError({
          state: 'critical_error',
          code: 'UNKNOWN',
          message: 'No se pudo completar la exportación con ninguno de los motores compatibles.',
        })
      );
    }

    const id = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const slug = sanitizeFilenameSlug(request.projectTitle || request.projectId);
    const fileName = `${slug}_${resolution}_${fps}fps.${rawOutput.extension}`;
    const objectUrl = URL.createObjectURL(rawOutput.blob);

    const result: UniversalExportResult = {
      id,
      projectId: request.projectId,
      projectTitle: request.projectTitle,
      productionKind: request.productionKind,
      createdAt: new Date().toISOString(),
      blob: rawOutput.blob,
      objectUrl,
      fileName,
      mimeType: rawOutput.mimeType,
      extension: rawOutput.extension,
      formatLabel: rawOutput.formatLabel,
      backendUsed: rawOutput.backendUsed,
      deterministic: rawOutput.deterministic,
      width: validation.width || width,
      height: validation.height || height,
      fps,
      aspectRatio,
      resolution,
      durationSec: Number(totalDurationSec.toFixed(2)),
      sizeBytes: rawOutput.blob.size,
      framesRendered: rawOutput.framesRendered,
      hasAudio: validation.audioTrackVerified || rawOutput.hasAudio,
      silentByUserChoice: audioVerdict.silentByUserChoice,
      audioWarning: rawOutput.audioWarning,
      validation,
      persistedInIndexedDb: false,
      storageWarning: null,
      ffmpegConvertHint: rawOutput.ffmpegConvertHint,
      segmentsCount: rawOutput.segmentsCount,
    };

    // Persist in IndexedDB WITHOUT EVER discarding or re-rendering the finished video on storage error!
    if (request.persistResult !== false) {
      try {
        const saveOutcome = await withTimeoutAndAbort(
          saveExportToPersistentStoreDetailed(result),
          8000,
          undefined,
          () => new Error('TIMEOUT al persistir copia en almacenamiento local.')
        );
        result.persistedInIndexedDb = saveOutcome.saved;
        result.storageWarning = saveOutcome.saved ? null : saveOutcome.message;
      } catch (storageErr) {
        result.persistedInIndexedDb = false;
        result.storageWarning = `El video se generó correctamente, pero no se pudo guardar en almacenamiento local (${storageErr instanceof Error ? storageErr.message : String(storageErr)}). Descárgalo o compártelo ahora sin volver a renderizar.`;
      }
    }

    emitProgress({
      state: 'completed',
      percent: 100,
      message:
        validation.validationStatus === 'valid'
          ? `Exportación validada (${result.formatLabel}, ${(result.sizeBytes / (1024 * 1024)).toFixed(2)} MB).`
          : `Exportación completada con advertencias (${result.formatLabel}, ${(result.sizeBytes / (1024 * 1024)).toFixed(2)} MB).`,
      renderedFrames: result.framesRendered,
      totalFrames,
      currentTimeSec: rangeEnd,
      segmentIndex: segments.length - 1,
      totalSegments: segments.length,
    });

    return result;
  } catch (err) {
    if (err instanceof UniversalExportError) {
      emitProgress({
        state: err.info.state,
        percent: 0,
        message: err.info.message,
        renderedFrames: 0,
        totalFrames,
        currentTimeSec: rangeStart,
      });
      throw err;
    }

    const isOom =
      err instanceof RangeError ||
      (err instanceof Error && /memory|allocation|oom/i.test(err.message));

    const wrapped = new UniversalExportError({
      state: tabHiddenTooLong || isOom ? 'recoverable_error' : 'critical_error',
      code: isOom ? 'OUT_OF_MEMORY' : 'UNKNOWN',
      message:
        err instanceof Error
          ? err.message
          : 'Ocurrió un error inesperado durante la exportación.',
      suggestedRetryPreset: isOom ? 'rapido' : undefined,
      suggestedFallbackBackend: activeBackend !== 'mediarecorder' ? 'mediarecorder' : undefined,
    });

    emitProgress({
      state: wrapped.info.state,
      percent: 0,
      message: wrapped.info.message,
      renderedFrames: 0,
      totalFrames,
      currentTimeSec: rangeStart,
    });
    throw wrapped;
  } finally {
    request.webglCanvas?.removeEventListener('webglcontextlost', onWebglLost);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    try {
      request.endExport?.();
    } catch {
      // ensure viewport restoration never throws during cleanup
    }
  }
}

/**
 * Helper to split a long production cleanly into balanced export segments (e.g. ~20s each)
 * or by cinema act boundaries.
 */
export function buildAutoExportSegments(
  durationSec: number,
  maxSegmentDurationSec = 22
): UniversalExportSegmentSpec[] {
  if (durationSec <= maxSegmentDurationSec * 1.15) {
    return [{ index: 0, label: 'Completo', startSec: 0, endSec: durationSec }];
  }
  const count = Math.ceil(durationSec / maxSegmentDurationSec);
  const segLen = durationSec / count;
  const out: UniversalExportSegmentSpec[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      index: i,
      label: `Parte ${i + 1}/${count}`,
      startSec: Number((i * segLen).toFixed(3)),
      endSec: Number(Math.min(durationSec, (i + 1) * segLen).toFixed(3)),
    });
  }
  return out;
}

/**
 * Resolves the authoritative [rangeStart, rangeEnd] timeline slice.
 * When callers pass a sub-scene range (e.g. { startSec: 76, endSec: 88 }) alongside
 * slice durationSec=12, NEVER clamp range.endSec against durationSec.
 */
export function resolveExportRange(
  durationSec: number,
  range?: { startSec: number; endSec: number }
): { rangeStart: number; rangeEnd: number } {
  if (range && Number.isFinite(range.startSec) && Number.isFinite(range.endSec)) {
    const rangeStart = Math.max(0, range.startSec);
    const rangeEnd = Math.max(rangeStart + 0.1, range.endSec);
    return { rangeStart, rangeEnd };
  }
  const safeDur = Number.isFinite(durationSec) && durationSec > 0.1 ? durationSec : 0.1;
  return { rangeStart: 0, rangeEnd: safeDur };
}

export interface LiveCanvasRecorderSessionOptions {
  canvas: HTMLCanvasElement;
  fps: number;
  width: number;
  height: number;
  videoBitsPerSecond: number;
  extraAudioTracks?: readonly MediaStreamTrack[];
  preferMp4?: boolean;
  projectId: string;
  projectTitle: string;
  productionKind: UniversalExportRequest['productionKind'];
  fileNameBase: string;
  aspectRatio?: ExportAspectRatioId;
  resolution?: ExportResolutionId;
  persistResult?: boolean;
  onError?: (message: string) => void;
}

export interface LiveCanvasRecorderSession {
  readonly mimeType: string;
  readonly extension: ExportContainerExt;
  readonly isActive: () => boolean;
  stopAndFinalize: (expectedDurationSec?: number) => Promise<UniversalExportResult>;
  abort: () => Promise<void>;
}

/**
 * Unified hardened live-canvas recorder session backed by Universal Export Engine's
 * central codec selection, safe MediaRecorder shutdown, strict container validation,
 * and non-destructive IndexedDB persistence. Used by live-capture tools (Micro Mundo,
 * real-time <video> subtitle compositing) so zero independent MediaRecorder loops remain.
 */
export function createLiveCanvasRecorderSession(
  opts: LiveCanvasRecorderSessionOptions
): LiveCanvasRecorderSession {
  if (typeof MediaRecorder === 'undefined') {
    throw new UniversalExportError({
      state: 'critical_error',
      code: 'UNSUPPORTED_CODEC',
      message: 'Este navegador no admite grabación de video en tiempo real (MediaRecorder).',
    });
  }
  if (typeof opts.canvas.captureStream !== 'function') {
    throw new UniversalExportError({
      state: 'critical_error',
      code: 'UNSUPPORTED_CODEC',
      message: 'Este navegador no permite capturar el lienzo como flujo de video.',
    });
  }

  const codec = selectBestMediaRecorderCodec(opts.preferMp4 !== false);
  const canvasStream = opts.canvas.captureStream(opts.fps);
  const audioTracks = [...(opts.extraAudioTracks ?? [])];
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks(), ...audioTracks];
  const combinedStream = new MediaStream(combinedTracks);

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(combinedStream, {
      ...(codec?.mimeType ? { mimeType: codec.mimeType } : {}),
      videoBitsPerSecond: opts.videoBitsPerSecond,
    });
  } catch {
    recorder = new MediaRecorder(combinedStream);
  }

  const chunks: BlobPart[] = [];
  let errorMsg: string | null = null;
  let closed = false;
  const startedAtMs = performance.now();

  const stopTracks = () => {
    for (const t of combinedTracks) {
      try {
        t.stop();
      } catch {
        // ignore
      }
    }
  };

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  recorder.onerror = (ev) => {
    errorMsg =
      (ev as Event & { error?: { message?: string } }).error?.message ||
      'Error interno del codificador durante la grabación en tiempo real.';
    opts.onError?.(errorMsg);
  };

  try {
    recorder.start(250);
  } catch {
    recorder.start();
  }

  const resolvedStartMime = recorder.mimeType || codec?.mimeType || 'video/webm';
  const resolvedStartExt: ExportContainerExt = resolvedStartMime.includes('mp4') ? 'mp4' : 'webm';

  return {
    mimeType: resolvedStartMime,
    extension: resolvedStartExt,
    isActive: () => !closed && recorder.state !== 'inactive',
    async abort(): Promise<void> {
      if (closed) return;
      closed = true;
      await stopMediaRecorderSafely(recorder, 2500);
      stopTracks();
    },
    async stopAndFinalize(expectedDurationSec?: number): Promise<UniversalExportResult> {
      if (closed && chunks.length === 0) {
        throw new UniversalExportError({
          state: 'cancelled',
          code: 'CANCELLED',
          message: 'La sesión de grabación ya fue cancelada.',
        });
      }
      closed = true;
      const stopOutcome = await stopMediaRecorderSafely(recorder, 4500);
      stopTracks();

      if (stopOutcome.timedOut) {
        throw new UniversalExportError({
          state: 'recoverable_error',
          code: 'FINALIZE_TIMEOUT',
          message: 'Tiempo de espera agotado al cerrar la grabación de video.',
        });
      }
      if (stopOutcome.error || errorMsg) {
        throw new UniversalExportError({
          state: 'recoverable_error',
          code: 'ENCODER_ERROR',
          message: stopOutcome.error || errorMsg || 'Error al cerrar la grabación de video.',
        });
      }

      const finalMime = recorder.mimeType || codec?.mimeType || 'video/webm';
      const extension: ExportContainerExt = finalMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: finalMime });
      const elapsedSec = Math.max(0.5, expectedDurationSec ?? (performance.now() - startedAtMs) / 1000);
      const hasAudio = audioTracks.length > 0;

      const validation = await validateExportedVideoBlob({
        blob,
        expectedExtension: extension,
        expectedDurationSec: elapsedSec,
        expectedHasAudio: hasAudio,
        expectedWidth: opts.width,
        expectedHeight: opts.height,
        deterministic: false,
      });

      if (validation.validationStatus === 'invalid') {
        throw new UniversalExportError({
          state: 'recoverable_error',
          code: 'VALIDATION_FAILED',
          message: `La grabación no superó la validación estricta: ${validation.issues.join(' ')}`,
        });
      }

      const fileName = `${opts.fileNameBase}.${extension}`;
      const objectUrl = URL.createObjectURL(blob);
      const resolution: ExportResolutionId =
        opts.resolution ?? (opts.height >= 2160 ? '2160p' : opts.height >= 1080 ? '1080p' : opts.height >= 720 ? '720p' : '480p');
      const aspectRatio: ExportAspectRatioId =
        opts.aspectRatio ?? (opts.width === opts.height ? '1:1' : opts.width < opts.height ? '9:16' : '16:9');
      const ffmpegConvertHint =
        extension === 'webm'
          ? `ffmpeg -i "${fileName}" -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart "${fileName.replace(/\.webm$/i, '.mp4')}"`
          : null;

      const result: UniversalExportResult = {
        id: `live_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        projectId: opts.projectId,
        projectTitle: opts.projectTitle,
        productionKind: opts.productionKind,
        createdAt: new Date().toISOString(),
        blob,
        objectUrl,
        fileName,
        mimeType: finalMime,
        extension,
        formatLabel: extension === 'mp4' ? 'MP4 (H.264)' : 'WebM (honesto)',
        backendUsed: 'mediarecorder',
        deterministic: false,
        width: validation.width || opts.width,
        height: validation.height || opts.height,
        fps: opts.fps,
        aspectRatio,
        resolution,
        durationSec: Number(elapsedSec.toFixed(2)),
        sizeBytes: blob.size,
        framesRendered: Math.max(1, Math.round(elapsedSec * opts.fps)),
        hasAudio: validation.audioTrackVerified || hasAudio,
        audioWarning: hasAudio ? null : 'Grabación sin pista de audio adjunta.',
        validation,
        persistedInIndexedDb: false,
        storageWarning: null,
        ffmpegConvertHint,
        segmentsCount: 1,
      };

      if (opts.persistResult !== false) {
        const outcome = await saveExportToPersistentStoreDetailed(result);
        result.persistedInIndexedDb = outcome.saved;
        result.storageWarning = outcome.saved ? null : outcome.message;
      }

      return result;
    },
  };
}

