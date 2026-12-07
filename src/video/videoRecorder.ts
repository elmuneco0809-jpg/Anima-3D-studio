/**
 * VIDEO STUDIO EXPORTER ADAPTER -> UNIVERSAL EXPORT ENGINE 2.0
 * Pedro Unified Studio · Production Patch 01.4
 *
 * Unifica Video Studio sobre `exportUniversalVideo` (WebCodecs determinista MP4/WebM
 * con cascada automática a respaldo compatible, validación estricta y almacenamiento
 * transparente en IndexedDB). Cero bucles independientes de MediaRecorder.
 */

import type { RenderedMasterMix } from '../audio/audioMixer';
import {
  exportUniversalVideo,
  selectBestMediaRecorderCodec,
} from '../export/universalExportEngine';
import type { ExportAspectRatioId, ExportFpsOption, ExportResolutionId } from '../export/universalExportTypes';
import {
  evaluateTimelineAtTime,
  getTotalTimelineDuration,
  getVideoOutputDimensions,
  type EvaluatedTimelineFrame,
  type VideoProject,
} from './videoTimeline';

export interface SelectedVideoCodec {
  mimeType: string;
  extension: 'mp4' | 'webm';
  formatLabel: string;
}

export interface VideoExportProgress {
  progress: number;
  elapsedSec: number;
  totalSec: number;
  shotIndex: number;
  shotLabel: string;
}

export interface VideoExportResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  formatLabel: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export interface ExportTimelineVideoOptions {
  project: VideoProject;
  audioBlob: Blob | null;
  fps?: number;
  signal?: AbortSignal;
  beginViewportExport: (width: number, height: number) => void;
  renderViewportFrame: (
    frame: EvaluatedTimelineFrame,
    targetCtx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => void;
  endViewportExport: () => void;
  onProgress?: (progress: VideoExportProgress) => void;
}

const CODEC_CANDIDATES: readonly SelectedVideoCodec[] = [
  { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4', formatLabel: 'MP4 (H.264)' },
  { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', extension: 'mp4', formatLabel: 'MP4 (H.264)' },
  { mimeType: 'video/mp4', extension: 'mp4', formatLabel: 'MP4' },
  { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', formatLabel: 'WebM (VP9)' },
  { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', formatLabel: 'WebM (VP8)' },
  { mimeType: 'video/webm', extension: 'webm', formatLabel: 'WebM' },
];

/**
 * Picks the best compatible video codec supported by the current browser,
 * delegating to Universal Export Engine's central codec selector.
 */
export function selectSupportedVideoMimeType(
  isTypeSupported?: (mime: string) => boolean
): SelectedVideoCodec | null {
  if (isTypeSupported) {
    for (const candidate of CODEC_CANDIDATES) {
      try {
        if (isTypeSupported(candidate.mimeType)) return candidate;
      } catch {
        // continue
      }
    }
    return { mimeType: '', extension: 'webm', formatLabel: 'Video' };
  }

  if (typeof MediaRecorder === 'undefined' && typeof VideoEncoder === 'undefined') return null;
  const best = selectBestMediaRecorderCodec(true);
  if (!best) return { mimeType: '', extension: 'webm', formatLabel: 'Video' };
  return {
    mimeType: best.mimeType,
    extension: best.extension,
    formatLabel: best.formatLabel,
  };
}

/**
 * Decodes a user-supplied audio Blob into a stereo RenderedMasterMix for Universal Export Engine,
 * honoring volume and offset cleanly without holding an active AudioContext open.
 */
async function decodeAudioBlobToMasterMix(
  audioBlob: Blob,
  durationSec: number,
  volume: number,
  offsetSec: number
): Promise<RenderedMasterMix | null> {
  const AudioCtx =
    typeof window !== 'undefined'
      ? window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined;
  if (!AudioCtx) return null;

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const rawBuf = await audioBlob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(rawBuf.slice(0));
    const sampleRate = decoded.sampleRate || 48_000;
    const totalSamples = Math.max(1, Math.round(durationSec * sampleRate));
    const left = new Float32Array(totalSamples);
    const right = new Float32Array(totalSamples);
    const srcL = decoded.getChannelData(0);
    const srcR = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : srcL;
    const gain = Math.max(0, Math.min(1, volume));
    const offsetSamples = Math.max(0, Math.round(Math.max(0, offsetSec) * sampleRate));

    let peak = 0;
    const copyLen = Math.min(srcL.length, Math.max(0, totalSamples - offsetSamples));
    for (let i = 0; i < copyLen; i++) {
      const l = srcL[i]! * gain;
      const r = srcR[i]! * gain;
      left[offsetSamples + i] = l;
      right[offsetSamples + i] = r;
      const a = Math.max(Math.abs(l), Math.abs(r));
      if (a > peak) peak = a;
    }

    return {
      left,
      right,
      sampleRate,
      durationSec,
      peakLevel: peak,
      wavBlob: audioBlob,
    };
  } catch {
    return null;
  } finally {
    if (ctx) {
      await ctx.close().catch(() => {});
    }
  }
}

/**
 * Exports the active 3D Video Studio timeline through Universal Export Engine 2.0
 * (deterministic WebCodecs MP4/WebM with full fallback chain, strict validation,
 * and transparent IndexedDB persistence).
 */
export async function exportTimelineVideo(
  options: ExportTimelineVideoOptions
): Promise<VideoExportResult> {
  const {
    project,
    audioBlob,
    fps = 30,
    signal,
    beginViewportExport,
    renderViewportFrame,
    endViewportExport,
    onProgress,
  } = options;

  const totalSec = Math.max(0.5, getTotalTimelineDuration(project.shots));
  const { width, height } = getVideoOutputDimensions(project.aspectRatio, project.resolution);
  const normalizedFps: ExportFpsOption = fps <= 24 ? 24 : 30;
  const resolution: ExportResolutionId =
    project.resolution === '1080p' ? '1080p' : project.resolution === '720p' ? '720p' : '480p';
  const aspectRatio: ExportAspectRatioId =
    project.aspectRatio === '9:16' ? '9:16' : '16:9';

  let masterMix: RenderedMasterMix | null = null;
  if (project.audio.includeAudio && audioBlob) {
    masterMix = await decodeAudioBlobToMasterMix(
      audioBlob,
      totalSec,
      project.audio.volume,
      project.audio.audioOffsetSec
    );
  }

  let lastFrame: EvaluatedTimelineFrame = evaluateTimelineAtTime(project, 0);

  const universalResult = await exportUniversalVideo({
    projectId: 'video_studio',
    projectTitle: 'Video Studio',
    productionKind: 'video_studio',
    durationSec: totalSec,
    resolution,
    aspectRatio,
    fps: normalizedFps,
    masterMix,
    signal,
    beginExport: (w, h) => beginViewportExport(w, h),
    renderFrame: ({ timeSec, ctx, width: w, height: h }) => {
      lastFrame = evaluateTimelineAtTime(project, Math.min(totalSec, Math.max(0, timeSec)));
      renderViewportFrame(lastFrame, ctx, w, h);
    },
    endExport: () => endViewportExport(),
    onProgress: (evt) => {
      onProgress?.({
        progress: Math.max(0, Math.min(1, evt.percent / 100)),
        elapsedSec: evt.currentTimeSec,
        totalSec,
        shotIndex: lastFrame.shotIndex,
        shotLabel: lastFrame.shot.label,
      });
    },
  });

  return {
    blob: universalResult.blob,
    url: universalResult.objectUrl,
    mimeType: universalResult.mimeType,
    extension: universalResult.extension,
    formatLabel: universalResult.formatLabel,
    sizeBytes: universalResult.sizeBytes,
    durationSec: universalResult.durationSec,
    width: universalResult.width || width,
    height: universalResult.height || height,
    hasAudio: universalResult.hasAudio,
  };
}
