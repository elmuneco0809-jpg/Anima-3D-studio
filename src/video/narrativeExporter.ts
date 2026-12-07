import {
  evaluateNarrativeTimelineAtTime,
  getNarrativeProjectDuration,
  type EvaluatedNarrativeFrame,
  type UrbanNarrativeProject,
} from '../narrative/narrativeTimeline';
import {
  selectSupportedVideoMimeType,
  type SelectedVideoCodec,
} from './videoRecorder';
import { exportUniversalVideo } from '../export/universalExportEngine';
import { resolveExportDimensions } from '../export/universalExportTypes';
import { linkExternalAbort, universalExportManager } from '../export/universalExportManager';

/** Dueño de los trabajos de exportación de Narrativa Urbana en el Universal Export Manager (INF3.0). */
export const NARRATIVE_EXPORT_OWNER_ID = 'urbanNarrative';

export const NARRATIVE_EXPORT_CHECKPOINT_KEY = 'pedro_visor_narrative_export_checkpoint_v1';

export interface NarrativeSegmentExportResult {
  sceneIndex: number;
  sceneId: string;
  sceneTitle: string;
  blob: Blob;
  url: string;
  fileName: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  formatLabel: string;
  durationSec: number;
  sizeBytes: number;
  width: number;
  height: number;
  fps: 24 | 30;
  ffmpegConvertHint: string | null;
}

export interface NarrativeExportCheckpoint {
  projectId: string;
  projectTitle: string;
  completedSceneIndices: number[];
  totalScenes: number;
  updatedAt: string;
  aspectRatio: '16:9' | '9:16';
  resolution: '720p' | '1080p' | '2160p';
  fps: 24 | 30;
}

export interface NarrativeExportProgress {
  sceneIndex: number;
  totalScenes: number;
  sceneTitle: string;
  sceneProgress: number;
  overallProgress: number;
  renderedFrames: number;
  totalFrames: number;
}

export function getNarrativeOutputDimensions(
  aspectRatio: '16:9' | '9:16',
  resolution: '720p' | '1080p' | '2160p'
): { width: number; height: number } {
  // INF3.0: tabla única de tamaños (la del motor de exportación), incluida 4K UHD.
  return resolveExportDimensions(resolution, aspectRatio);
}

/**
 * Generates an honest external FFmpeg conversion command ONLY when the browser
 * encodes WebM instead of native H.264 MP4 (never falsely renames WebM as MP4!).
 */
export function buildFfmpegConversionHint(
  fileName: string,
  extension: 'mp4' | 'webm',
  fps: 24 | 30
): string | null {
  if (extension === 'mp4') return null;
  const outMp4 = fileName.replace(/\.webm$/i, '.mp4');
  return `ffmpeg -i "${fileName}" -c:v libx264 -pix_fmt yuv420p -r ${fps} -c:a aac -b:a 192k -movflags +faststart "${outMp4}"`;
}

export function saveExportCheckpoint(
  checkpoint: NarrativeExportCheckpoint,
  storage?: Pick<Storage, 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(NARRATIVE_EXPORT_CHECKPOINT_KEY, JSON.stringify(checkpoint));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadExportCheckpoint(
  storage?: Pick<Storage, 'getItem'>
): NarrativeExportCheckpoint | null {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return null;
  try {
    const raw = target.getItem(NARRATIVE_EXPORT_CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NarrativeExportCheckpoint;
    if (!parsed || !parsed.projectId || !Array.isArray(parsed.completedSceneIndices)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearExportCheckpoint(storage?: Pick<Storage, 'removeItem'>): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.removeItem(NARRATIVE_EXPORT_CHECKPOINT_KEY);
  } catch {
    // Ignore
  }
}

export interface ExportNarrativeSegmentOptions {
  project: UrbanNarrativeProject;
  /** Optional single scene index, or export all remaining scenes sequentially in segments */
  sceneIndices?: number[];
  signal?: AbortSignal;
  beginViewportExport: (width: number, height: number) => void;
  renderNarrativeFrame: (
    frame: EvaluatedNarrativeFrame,
    targetCtx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => void;
  endViewportExport: () => void;
  onProgress?: (progress: NarrativeExportProgress) => void;
  onSegmentComplete?: (segment: NarrativeSegmentExportResult) => void;
}

/**
 * Deterministic scene-by-scene segmented video exporter backed by Universal Export Engine 2.0.
 * Renders one scene segment at a time (WebCodecs deterministic MP4/WebM with hardened MediaRecorder
 * fallback, real container validation, and IndexedDB persistence), writes checkpoints for
 * interruption recovery, and never fakes MP4 extensions.
 */
export async function exportNarrativeProjectSegments(
  options: ExportNarrativeSegmentOptions
): Promise<{
  segments: NarrativeSegmentExportResult[];
  codec: SelectedVideoCodec;
  totalDurationSec: number;
}> {
  const {
    project,
    signal,
    beginViewportExport,
    renderNarrativeFrame,
    endViewportExport,
    onProgress,
    onSegmentComplete,
  } = options;

  const { width, height } = getNarrativeOutputDimensions(project.aspectRatio, project.resolution);
  const fps = project.fps;
  const indices =
    options.sceneIndices && options.sceneIndices.length > 0
      ? options.sceneIndices
      : project.scenes.map((_, i) => i);

  const completedIndices: number[] = [];
  const results: NarrativeSegmentExportResult[] = [];
  const totalFramesAll = indices.reduce((acc, idx) => {
    const s = project.scenes[idx];
    return acc + Math.max(1, Math.round((s?.durationSec ?? 1) * fps));
  }, 0);
  let baseRenderedFrames = 0;
  let lastCodec: SelectedVideoCodec = selectSupportedVideoMimeType() ?? {
    mimeType: 'video/webm',
    extension: 'webm',
    formatLabel: 'WebM',
  };

  beginViewportExport(width, height);
  try {
    for (let sPos = 0; sPos < indices.length; sPos++) {
      if (signal?.aborted) {
        throw new Error('Exportación segmentada cancelada por el usuario.');
      }
      const sceneIdx = indices[sPos];
      const scene = project.scenes[sceneIdx];
      if (!scene) continue;

      const sceneFrames = Math.max(1, Math.round(scene.durationSec * fps));
      // INF3.0: cada escena es un trabajo del Universal Export Manager (progreso, cancelación e historial en el
      // Centro de Exportación). La cancelación externa (`signal`) se enlaza al trabajo.
      const universalRes = await universalExportManager.run(
        {
          ownerId: NARRATIVE_EXPORT_OWNER_ID,
          projectId: project.id,
          productionLabel: `${project.title} — Escena ${sceneIdx + 1}/${project.scenes.length}: ${scene.title}`,
          resolution: project.resolution,
          aspectRatio: project.aspectRatio,
          fps,
          rangeStartSec: scene.startSec,
          rangeEndSec: scene.startSec + scene.durationSec,
          segmented: indices.length > 1,
        },
        async (job) => {
          const unlink = linkExternalAbort(signal, job, 'Cancelado por el usuario');
          try {
            return await exportUniversalVideo({
              projectId: `${project.id}_scene_${sceneIdx + 1}`,
              projectTitle: `${project.title} — ${scene.title}`,
              productionKind: 'narrativa_urbana',
              durationSec: scene.durationSec,
              range: { startSec: scene.startSec, endSec: scene.startSec + scene.durationSec },
              resolution: project.resolution,
              aspectRatio: project.aspectRatio,
              fps,
              masterMix: null,
              renderFrame: ({ timeSec, ctx, width: w, height: h }) => {
                const evaluated = evaluateNarrativeTimelineAtTime(project, timeSec);
                renderNarrativeFrame(evaluated, ctx, w, h);
              },
              onProgress: (ev) => {
                job.progress(ev);
                const doneFrames = baseRenderedFrames + ev.renderedFrames;
                onProgress?.({
                  sceneIndex: sceneIdx,
                  totalScenes: indices.length,
                  sceneTitle: scene.title,
                  sceneProgress: Math.min(1, ev.renderedFrames / Math.max(1, sceneFrames)),
                  overallProgress: Math.min(1, doneFrames / Math.max(1, totalFramesAll)),
                  renderedFrames: doneFrames,
                  totalFrames: totalFramesAll,
                });
              },
              signal: job.signal,
            });
          } finally {
            unlink();
          }
        }
      );

      baseRenderedFrames += sceneFrames;

      const safeSlug = scene.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 32);
      const fileName = `escena_${String(sceneIdx + 1).padStart(2, '0')}_${safeSlug || 'segmento'}_${project.resolution}_${fps}fps.${universalRes.extension}`;

      lastCodec = {
        mimeType: universalRes.mimeType,
        extension: universalRes.extension,
        formatLabel: universalRes.formatLabel,
      };

      const segResult: NarrativeSegmentExportResult = {
        sceneIndex: sceneIdx,
        sceneId: scene.id,
        sceneTitle: scene.title,
        blob: universalRes.blob,
        url: universalRes.objectUrl,
        fileName,
        mimeType: universalRes.mimeType,
        extension: universalRes.extension,
        formatLabel: universalRes.formatLabel,
        durationSec: scene.durationSec,
        sizeBytes: universalRes.sizeBytes,
        width: universalRes.width,
        height: universalRes.height,
        fps,
        ffmpegConvertHint: buildFfmpegConversionHint(fileName, universalRes.extension, fps),
      };

      results.push(segResult);
      completedIndices.push(sceneIdx);
      saveExportCheckpoint({
        projectId: project.id,
        projectTitle: project.title,
        completedSceneIndices: [...completedIndices],
        totalScenes: project.scenes.length,
        updatedAt: new Date().toISOString(),
        aspectRatio: project.aspectRatio,
        resolution: project.resolution,
        fps,
      });
      onSegmentComplete?.(segResult);
    }
  } finally {
    endViewportExport();
  }

  return {
    segments: results,
    codec: lastCodec,
    totalDurationSec: getNarrativeProjectDuration(project),
  };
}
