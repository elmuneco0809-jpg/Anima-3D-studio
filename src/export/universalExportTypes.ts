/**
 * UNIVERSAL EXPORT ENGINE 2.0 — Core Types, State Machine & Export Modes
 * Pedro Unified Studio · Production Patch 01.3
 *
 * Sistema centralizado, reutilizable y desacoplado de cada producción para
 * renderizado determinista (WebCodecs + muxing incremental MP4/WebM) con
 * alternativa endurecida MediaRecorder, validación real y persistencia IndexedDB.
 */

import type { RenderedMasterMix } from '../audio/audioMixer';
import type { AudioSubtitleCueRef } from '../audio/audioLibrary';

export type ExportModePresetId = 'rapido' | 'equilibrado' | 'cinematografico' | 'ultra4k';
export type ExportResolutionId = '480p' | '720p' | '1080p' | '2160p';
export type ExportAspectRatioId = '16:9' | '9:16' | '1:1';
export type ExportFpsOption = 24 | 30;
export type ExportContainerExt = 'mp4' | 'webm';
export type ExportBackendKind = 'webcodecs_mp4' | 'webcodecs_webm' | 'mediarecorder';

export type ExportState =
  | 'idle'
  | 'preparing'
  | 'mixing_audio'
  | 'rendering'
  | 'encoding'
  | 'finalizing'
  | 'validating'
  | 'completed'
  | 'cancelled'
  | 'recoverable_error'
  | 'critical_error';

export const EXPORT_STATE_LABELS: Record<ExportState, string> = {
  idle: 'Listo para exportar',
  preparing: 'Preparando recursos',
  mixing_audio: 'Generando mezcla de audio',
  rendering: 'Renderizando fotogramas',
  encoding: 'Codificando video y audio',
  finalizing: 'Finalizando archivo',
  validating: 'Validando archivo final',
  completed: 'Completado y validado',
  cancelled: 'Cancelado por el usuario',
  recoverable_error: 'Error recuperable (reintentar con ajuste compatible)',
  critical_error: 'Error crítico de exportación',
};

export interface ExportModePreset {
  id: ExportModePresetId;
  label: string;
  shortLabel: string;
  description: string;
  resolution: ExportResolutionId;
  defaultFps: ExportFpsOption;
  videoBitrateBps: number;
  audioBitrateBps: number;
  iphoneSafe: boolean;
}

export const UNIVERSAL_EXPORT_PRESETS: readonly ExportModePreset[] = [
  {
    id: 'rapido',
    label: 'Modo rápido (480p · 24 FPS)',
    shortLabel: 'Rápido 480p',
    description: 'Optimizado para pruebas rápidas y máximo margen de memoria en iPhone 11.',
    resolution: '480p',
    defaultFps: 24,
    videoBitrateBps: 2_200_000,
    audioBitrateBps: 128_000,
    iphoneSafe: true,
  },
  {
    id: 'equilibrado',
    label: 'Modo equilibrado (720p · 24/30 FPS)',
    shortLabel: 'Equilibrado 720p',
    description: 'Balance recomendado entre nitidez HD, audio estéreo y estabilidad térmica.',
    resolution: '720p',
    defaultFps: 24,
    videoBitrateBps: 4_200_000,
    audioBitrateBps: 160_000,
    iphoneSafe: true,
  },
  {
    id: 'cinematografico',
    label: 'Modo cinematográfico (1080p · 24/30 FPS)',
    shortLabel: 'Cinematográfico 1080p',
    description: 'Alta calidad Full HD cuando el hardware y la memoria del navegador lo permiten.',
    resolution: '1080p',
    defaultFps: 30,
    videoBitrateBps: 7_500_000,
    audioBitrateBps: 192_000,
    iphoneSafe: false,
  },
  {
    // INF3.0: 4K UHD real (la escena se dibuja a 3840×2160; nunca se amplía un cuadro más pequeño). Si el navegador o
    // la GPU no pueden, la exportación lo dice (UNSUPPORTED_RESOLUTION / UNSUPPORTED_CODEC) y sugiere 1080p.
    id: 'ultra4k',
    label: 'Modo 4K UHD (2160p · 24/30 FPS)',
    shortLabel: '4K UHD 2160p',
    description: 'Máxima resolución (3840×2160). Lento y con mucha memoria: pensado para ordenador; en iPhone puede no estar disponible.',
    resolution: '2160p',
    defaultFps: 24,
    videoBitrateBps: 26_000_000,
    audioBitrateBps: 192_000,
    iphoneSafe: false,
  },
];

export function getExportPresetById(id: ExportModePresetId): ExportModePreset {
  return UNIVERSAL_EXPORT_PRESETS.find((p) => p.id === id) ?? UNIVERSAL_EXPORT_PRESETS[1]!;
}

export function getExportPresetForResolution(res: ExportResolutionId): ExportModePreset {
  if (res === '480p') return UNIVERSAL_EXPORT_PRESETS[0]!;
  if (res === '1080p') return UNIVERSAL_EXPORT_PRESETS[2]!;
  if (res === '2160p') return UNIVERSAL_EXPORT_PRESETS[3]!;
  return UNIVERSAL_EXPORT_PRESETS[1]!;
}

/**
 * Returns strictly even pixel dimensions (required by H.264 / YUV420p and WebCodecs).
 */
export function resolveExportDimensions(
  resolution: ExportResolutionId,
  aspectRatio: ExportAspectRatioId = '16:9'
): { width: number; height: number } {
  const ensureEven = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  if (aspectRatio === '9:16') {
    if (resolution === '480p') return { width: 480, height: 854 };
    if (resolution === '1080p') return { width: 1080, height: 1920 };
    if (resolution === '2160p') return { width: 2160, height: 3840 };
    return { width: 720, height: 1280 };
  }
  if (aspectRatio === '1:1') {
    if (resolution === '480p') return { width: 480, height: 480 };
    if (resolution === '1080p') return { width: 1080, height: 1080 };
    if (resolution === '2160p') return { width: 2160, height: 2160 };
    return { width: 720, height: 720 };
  }
  // 16:9 horizontal
  if (resolution === '480p') return { width: ensureEven(854), height: 480 };
  if (resolution === '1080p') return { width: 1920, height: 1080 };
  if (resolution === '2160p') return { width: 3840, height: 2160 };
  return { width: 1280, height: 720 };
}

export interface ExportCapabilitiesReport {
  isBrowser: boolean;
  isIosSafari: boolean;
  isInIframe: boolean;
  hasWebCodecsVideo: boolean;
  hasWebCodecsAudio: boolean;
  webCodecsH264Supported: boolean;
  webCodecsAacSupported: boolean;
  webCodecsVp9Supported: boolean;
  webCodecsVp8Supported: boolean;
  webCodecsOpusSupported: boolean;
  hasMediaRecorder: boolean;
  mediaRecorderMp4Mime: string | null;
  mediaRecorderWebmMime: string | null;
  hasIndexedDb: boolean;
  hasWebShareFiles: boolean;
  recommendedBackend: ExportBackendKind | 'unsupported';
  preferredContainer: ExportContainerExt | null;
  summary: string;
}

export type VideoValidationStatus = 'valid' | 'recoverable_warning' | 'invalid';

export interface VideoValidationReport {
  /** Strictly true ONLY when validationStatus === 'valid' (never on duration mismatch or missing mandatory audio). */
  isValid: boolean;
  /** Explicit 3-tier classification: valid, recoverable_warning, or invalid. */
  validationStatus: VideoValidationStatus;
  containerValid: boolean;
  containerDetected: 'mp4' | 'webm' | 'unknown';
  nonEmpty: boolean;
  sizeBytes: number;
  metadataReadable: boolean;
  playable: boolean;
  hasVideoTrack: boolean;
  hasAudioTrack: boolean;
  /** Whether an audio track was structurally verified in container headers (soun/mp4a or WebM TrackType=2) or decoded element tracks. */
  audioTrackVerified: boolean;
  expectedDurationSec: number;
  measuredDurationSec: number | null;
  durationCoherent: boolean;
  resolutionCoherent: boolean;
  width: number;
  height: number;
  issues: string[];
  warnings: string[];
}

export interface UniversalExportProgressEvent {
  state: ExportState;
  stateLabel: string;
  percent: number; // 0..100
  message: string;
  renderedFrames: number;
  totalFrames: number;
  currentTimeSec: number;
  backend: ExportBackendKind;
  segmentIndex?: number;
  totalSegments?: number;
}

export interface UniversalCinemaEvent {
  id: string;
  timeSec: number;
  label: string;
  kind?: 'scene' | 'act' | 'shot' | 'blackout' | 'audio_cue';
}

export interface UniversalExportSegmentSpec {
  index: number;
  label: string;
  startSec: number;
  endSec: number;
}

export interface UniversalExportRequest {
  projectId: string;
  projectTitle: string;
  productionKind:
    | 'el_ultimo_golpe'
    | 'frecuencia_404'
    | 'algo_aprendiendo'
    | 'ultimo_tren'
    | 'salto_mirador'
    | 'narrativa_urbana'
    | 'micro_mundo'
    | 'video_studio'
    | 'subtitle_studio'
    | 'custom';
  durationSec: number;
  range?: { startSec: number; endSec: number };
  mode?: ExportModePresetId;
  resolution?: ExportResolutionId;
  aspectRatio?: ExportAspectRatioId;
  fps?: ExportFpsOption;
  graphicsProfile?: 'desktop_high' | 'mobile_iphone11';
  /** Preferred backend override (auto selects WebCodecs deterministic when truly supported) */
  preferredBackend?: 'auto' | ExportBackendKind;
  /** Optional segmented rendering for long productions */
  segments?: UniversalExportSegmentSpec[];
  /** Synchronized stereo master audio mix (optional for silent visual demos) */
  masterMix?: RenderedMasterMix | null;
  /**
   * INF3.0: el proyecto exige audio (viene de su configuración). Si la mezcla falta, está vacía o es silencio,
   * la exportación se detiene con `AUDIO_REQUIRED` (recuperable) en lugar de producir un video mudo.
   */
  requireAudio?: boolean;
  /** INF3.0: el usuario pidió explícitamente exportar sin audio aunque el proyecto lo exija. */
  allowSilentExport?: boolean;
  /** Optional subtitle cues metadata */
  subtitles?: readonly AudioSubtitleCueRef[];
  /** Optional cinema timeline events (acts/scenes/shots) */
  cinemaEvents?: readonly UniversalCinemaEvent[];
  /** Source WebGL canvas (monitored for webglcontextlost during export) */
  webglCanvas?: HTMLCanvasElement | null;
  /** Called once before frame rendering to configure offscreen/export viewport dimensions */
  beginExport?: (width: number, height: number) => void;
  /** Renders exact deterministic frame at `timeSec` onto the provided 2D target context */
  renderFrame: (params: {
    timeSec: number;
    frameIndex: number;
    totalFrames: number;
    ctx: CanvasRenderingContext2D;
    width: number;
    height: number;
  }) => void | Promise<void>;
  /** Called in finally block to restore original viewport configuration & resume live preview */
  endExport?: () => void;
  /** Optional signal to cancel safely */
  signal?: AbortSignal;
  /** Throttled state machine progress callback */
  onProgress?: (event: UniversalExportProgressEvent) => void;
  /** Persist final video into IndexedDB when supported (default true) */
  persistResult?: boolean;
  /** Safety timeout per frame/finalization in milliseconds */
  finalizeTimeoutMs?: number;
}

export interface UniversalExportResult {
  id: string;
  projectId: string;
  projectTitle: string;
  productionKind: UniversalExportRequest['productionKind'];
  createdAt: string;
  blob: Blob;
  objectUrl: string;
  fileName: string;
  mimeType: string;
  extension: ExportContainerExt;
  formatLabel: string;
  backendUsed: ExportBackendKind;
  deterministic: boolean;
  width: number;
  height: number;
  fps: number;
  aspectRatio: ExportAspectRatioId;
  resolution: ExportResolutionId;
  durationSec: number;
  sizeBytes: number;
  framesRendered: number;
  hasAudio: boolean;
  audioWarning: string | null;
  validation: VideoValidationReport;
  persistedInIndexedDb: boolean;
  storageWarning?: string | null;
  ffmpegConvertHint: string | null;
  segmentsCount: number;
  /** INF3.0: exportado sin audio porque el usuario lo pidió expresamente (el proyecto exigía audio). */
  silentByUserChoice?: boolean;
}

export interface ExportErrorInfo {
  state: 'recoverable_error' | 'critical_error' | 'cancelled';
  code:
    | 'CANCELLED'
    | 'WEBGL_CONTEXT_LOST'
    | 'AUDIO_CONTEXT_SUSPENDED'
    | 'ENCODER_ERROR'
    | 'FINALIZE_TIMEOUT'
    | 'STALL_TIMEOUT'
    | 'VALIDATION_FAILED'
    | 'OUT_OF_MEMORY'
    | 'UNSUPPORTED_CODEC'
    | 'UNSUPPORTED_RESOLUTION'
    | 'TAB_SUSPENDED'
    | 'AUDIO_REQUIRED'
    | 'AUDIO_DECODE_FAILED'
    | 'UNKNOWN';
  message: string;
  suggestedRetryPreset?: ExportModePresetId;
  suggestedFallbackBackend?: ExportBackendKind;
}
