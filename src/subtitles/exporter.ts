/**
 * ANIMA SUBTITLE STUDIO EXPORTER -> UNIVERSAL EXPORT ENGINE 2.0
 * Pedro Unified Studio · Production Patch 01.4
 *
 * Unifica la exportación de video subtitulado sobre Universal Export Engine:
 * - Proyectos sin pista `<video>` en vivo (chroma-key, lienzo de subtítulos, imagen o solo audio)
 *   usan `exportUniversalVideo` (WebCodecs determinista MP4/WebM + cascada de respaldo).
 * - Proyectos con `<video>` de fondo en tiempo real usan `createLiveCanvasRecorderSession`
 *   de Universal Export Engine (selección de códec central, cierre seguro, validación estricta
 *   y persistencia transparente sin duplicar lógica de MediaRecorder).
 */

import type {
  SubtitleExportOptions,
  SubtitleExportResult,
  SubtitleProject,
} from './types';
import { renderSubtitleFrame } from './canvasRenderer';
import { parseAnimaSubtitleProject, serializeAnimaSubtitleProject } from './parsers';
import {
  UniversalExportError,
  createLiveCanvasRecorderSession,
  exportUniversalVideo,
  selectBestMediaRecorderCodec,
} from '../export/universalExportEngine';
import type {
  ExportAspectRatioId,
  ExportFpsOption,
  ExportResolutionId,
  UniversalExportProgressEvent,
  UniversalExportResult,
} from '../export/universalExportTypes';
import { linkExternalAbort, universalExportManager } from '../export/universalExportManager';

/** Dueño de los trabajos de exportación de Subtitle Studio en el Universal Export Manager (INF3.0). */
export const SUBTITLE_EXPORT_OWNER_ID = 'subtitleStudio';

/**
 * INF3.0 (A-03): el audio del medio original no se pudo conectar a la grabación. Antes la exportación seguía y
 * entregaba un video MUDO sin avisar; ahora se detiene (error recuperable) salvo elección explícita
 * `allowSilentExport`.
 */
export function subtitleAudioRequiredError(reason: string): UniversalExportError {
  return new UniversalExportError({
    state: 'recoverable_error',
    code: 'AUDIO_REQUIRED',
    message: `No se pudo conectar el audio del medio original (${reason}). La exportación se detuvo para no entregar un video sin sonido sin avisar. Reintenta tras tocar la página, o elige «Exportar sin audio».`,
  });
}

export const SUBTITLE_STORAGE_KEY = 'anima_subtitle_studio_autosave_v1';

export interface BrowserExportCapabilities {
  hasCanvasCaptureStream: boolean;
  hasMediaRecorder: boolean;
  hasWebCodecs: boolean;
  supportsNativeMp4: boolean;
  supportsNativeWebm: boolean;
  preferredMimeType: string | null;
  preferredContainerExt: 'mp4' | 'webm' | null;
  isIosSafari: boolean;
  summary: string;
}

export function detectExportCapabilities(): BrowserExportCapabilities {
  if (typeof window === 'undefined') {
    return {
      hasCanvasCaptureStream: false,
      hasMediaRecorder: false,
      hasWebCodecs: false,
      supportsNativeMp4: false,
      supportsNativeWebm: false,
      preferredMimeType: null,
      preferredContainerExt: null,
      isIosSafari: false,
      summary: 'Entorno sin navegador (exportación disponible vía FFmpeg / Node).',
    };
  }

  const ua = navigator.userAgent || '';
  const isIosSafari =
    /iPhone|iPad|iPod/i.test(ua) && /Safari/i.test(ua) && !/CriOS|FxiOS/i.test(ua);
  const testCanvas = document.createElement('canvas');
  const hasCanvasCaptureStream = typeof testCanvas.captureStream === 'function';
  const hasMediaRecorder = typeof MediaRecorder !== 'undefined';
  const hasWebCodecs =
    typeof (window as unknown as { VideoEncoder?: unknown }).VideoEncoder !== 'undefined';

  const mp4Choice = selectBestMediaRecorderCodec(true);
  const webmChoice = selectBestMediaRecorderCodec(false);
  const mp4Mime = mp4Choice?.extension === 'mp4' ? mp4Choice.mimeType : null;
  const webmMime = webmChoice?.extension === 'webm' ? webmChoice.mimeType : null;

  const preferredMimeType = mp4Mime ?? webmMime;
  const preferredContainerExt: 'mp4' | 'webm' | null = mp4Mime
    ? 'mp4'
    : webmMime
      ? 'webm'
      : null;

  const summary = mp4Mime
    ? `Exportación nativa MP4 disponible (${mp4Mime}) vía Universal Export Engine.`
    : webmMime
      ? `Este navegador exporta en WebM real (${webmMime}); nunca renombramos WebM a MP4 y te damos el comando exacto de FFmpeg para H.264/AAC.`
      : 'Exportación de video no disponible en este navegador; usa PNG transparente + FFmpeg o subtítulos ASS/SRT.';

  return {
    hasCanvasCaptureStream,
    hasMediaRecorder,
    hasWebCodecs,
    supportsNativeMp4: Boolean(mp4Mime),
    supportsNativeWebm: Boolean(webmMime),
    preferredMimeType,
    preferredContainerExt,
    isIosSafari,
    summary,
  };
}

export function buildFfmpegConvertCommand(inputWebmName: string, outputMp4Name: string): string {
  return `ffmpeg -y -i "${inputWebmName}" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 160k "${outputMp4Name}"`;
}

export function saveSubtitleProjectToLocalStorage(project: SubtitleProject): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SUBTITLE_STORAGE_KEY, serializeAnimaSubtitleProject(project));
  } catch {
    // Storage quota exceeded — ignore gracefully
  }
}

export function loadSubtitleProjectFromLocalStorage(): SubtitleProject | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SUBTITLE_STORAGE_KEY);
    if (!raw) return null;
    return parseAnimaSubtitleProject(raw);
  } catch {
    return null;
  }
}

export function clearSubtitleAutosave(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SUBTITLE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Renders a single transparent PNG frame (alpha = 0 background) at the exact timestamp.
 */
export async function renderTransparentPngBlob(
  project: SubtitleProject,
  timeSec: number,
  width = project.resolutionWidth,
  height = project.resolutionHeight
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el contexto Canvas 2D.');

  renderSubtitleFrame(ctx, project, {
    width,
    height,
    timeSec,
    mode: 'transparent',
    showSafeZones: false,
  });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo generar la imagen PNG transparente.'));
    }, 'image/png');
  });
}

/**
 * Exports a real composited video (or chroma-key layer) with animated subtitles
 * via Universal Export Engine 2.0 (deterministic WebCodecs when no live video playback
 * is required, or unified hardened live-canvas session when compositing a live <video>).
 */
interface SubtitleExportParams {
  project: SubtitleProject;
  videoElement: HTMLVideoElement | null;
  audioElement: HTMLAudioElement | null;
  options?: SubtitleExportOptions;
}

/**
 * Exporta el video subtitulado como TRABAJO del Universal Export Manager (progreso, cancelación e historial en el
 * Centro de Exportación; el resultado sobrevive aunque Subtitle Studio se desmonte).
 */
export async function exportSubtitledVideo(params: SubtitleExportParams): Promise<SubtitleExportResult> {
  const { project, options } = params;
  const width = options?.width ?? project.resolutionWidth;
  const height = options?.height ?? project.resolutionHeight;
  const fps = options?.fps ?? project.fps ?? 30;
  const startSec = Math.max(0, options?.startSec ?? 0);
  const fullDur = Math.max(project.media.durationSec, project.captions.reduce((m, c) => Math.max(m, c.endSec), 1));
  const endSec = Math.min(fullDur, options?.endSec ?? fullDur);
  let out: SubtitleExportResult | null = null;
  await universalExportManager.run(
    {
      ownerId: SUBTITLE_EXPORT_OWNER_ID,
      projectId: 'subtitle_studio',
      productionLabel: `Subtitle Studio · ${project.title || 'Sin título'}`,
      resolution: height >= 2160 ? '2160p' : height >= 1080 ? '1080p' : height >= 720 ? '720p' : '480p',
      aspectRatio: width === height ? '1:1' : width < height ? '9:16' : '16:9',
      fps,
      rangeStartSec: startSec,
      rangeEndSec: Math.max(startSec + 0.5, endSec),
    },
    async (job) => {
      const unlink = linkExternalAbort(options?.signal, job, 'Cancelado por el usuario');
      try {
        const r = await exportSubtitledVideoCore(
          { ...params, options: { ...(options ?? { mode: 'composite' }), signal: job.signal } },
          (evt) => job.progress(evt)
        );
        out = r.result;
        return r.universal;
      } finally {
        unlink();
      }
    }
  );
  return out!;
}

async function exportSubtitledVideoCore(
  params: SubtitleExportParams,
  onEngineProgress: (evt: UniversalExportProgressEvent) => void
): Promise<{ result: SubtitleExportResult; universal: UniversalExportResult }> {
  const { project, videoElement, audioElement, options } = params;

  const width = options?.width ?? project.resolutionWidth;
  const height = options?.height ?? project.resolutionHeight;
  const fps = options?.fps ?? project.fps ?? 30;
  const mode = options?.mode ?? 'composite';
  const startSec = Math.max(0, options?.startSec ?? 0);
  const fullDur = Math.max(
    project.media.durationSec,
    project.captions.reduce((m, c) => Math.max(m, c.endSec), 1)
  );
  const endSec = Math.min(fullDur, options?.endSec ?? fullDur);
  const durationSec = Math.max(0.5, endSec - startSec);
  const includeAudio = options?.includeAudio !== false;

  const safeBase =
    project.title
      .replace(/[^A-Za-z0-9ÁÉÍÓÚáéíóúÑñ_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'ANIMA_Subtitles';
  const suffix = mode === 'chroma_key' ? '_chroma' : '_subtitulado';

  const needsLiveVideoPlayback =
    mode !== 'chroma_key' &&
    Boolean(
      (project.media.srcUrl && (project.media.kind === 'video' || project.media.kind === 'audio')) ||
        (includeAudio && (videoElement || audioElement))
    );

  // Path A: Deterministic Universal Export Engine (chroma-key / canvas-only subtitle projects)
  if (!needsLiveVideoPlayback) {
    const normalizedFps: ExportFpsOption = fps <= 24 ? 24 : 30;
    const resolution: ExportResolutionId =
      height >= 2160 ? '2160p' : height >= 1080 ? '1080p' : height >= 720 ? '720p' : '480p';
    const aspectRatio: ExportAspectRatioId =
      width === height ? '1:1' : width < height ? '9:16' : '16:9';

    const res = await exportUniversalVideo({
      projectId: 'subtitle_studio',
      projectTitle: project.title || 'Subtitle Studio',
      productionKind: 'subtitle_studio',
      durationSec,
      range: { startSec, endSec },
      resolution,
      aspectRatio,
      fps: normalizedFps,
      masterMix: null,
      signal: options?.signal,
      renderFrame: ({ timeSec, ctx, width: w, height: h }) => {
        renderSubtitleFrame(ctx, project, {
          width: w,
          height: h,
          timeSec: Math.min(endSec, Math.max(startSec, timeSec)),
          mediaElement: null,
          mode,
          chromaKeyColor: options?.chromaKeyColor ?? project.chromaKeyColor,
          showSafeZones: false,
        });
      },
      onProgress: (evt) => {
        onEngineProgress(evt);
        options?.onProgress?.({
          phase:
            evt.state === 'preparing'
              ? 'preparing'
              : evt.state === 'finalizing' || evt.state === 'validating'
                ? 'finalizing'
                : 'recording',
          ratio: Math.max(0, Math.min(1, evt.percent / 100)),
          currentTimeSec: evt.currentTimeSec,
          totalDurationSec: durationSec,
          message: evt.message,
        });
      },
    });

    return {
      result: {
        blob: res.blob,
        url: res.objectUrl,
        fileName: res.fileName,
        mimeType: res.mimeType,
        containerExt: res.extension,
        width: res.width,
        height: res.height,
        fps: res.fps,
        durationSec: res.durationSec,
        preservedAudio: res.hasAudio,
        ffmpegConvertHint: res.ffmpegConvertHint,
        audioWarning: null,
      },
      universal: res,
    };
  }

  // Path B: Live <video>/<audio> compositing backed by unified Universal Export Engine live session
  options?.onProgress?.({
    phase: 'preparing',
    ratio: 0.02,
    currentTimeSec: startSec,
    totalDurationSec: durationSec,
    message: 'Preparando lienzo de composición y pista de audio original…',
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear el contexto Canvas 2D para exportación.');

  let audioCtx: AudioContext | null = null;
  let exportMedia: HTMLVideoElement | HTMLAudioElement | null = null;
  const extraAudioTracks: MediaStreamTrack[] = [];
  // INF3.0 (A-03): motivo por el que el audio del medio NO llega a la grabación (null = conectado o no pedido).
  let audioRouteFailure: string | null = null;
  // Aviso cuando el usuario eligió exportar sin audio y efectivamente salió sin sonido.
  let silentAudio: string | null = null;
  const allowSilent = options?.allowSilentExport === true;

  if (project.media.srcUrl && (project.media.kind === 'video' || project.media.kind === 'audio')) {
    const el =
      project.media.kind === 'video'
        ? document.createElement('video')
        : document.createElement('audio');
    el.crossOrigin = 'anonymous';
    el.preload = 'auto';
    if (el instanceof HTMLVideoElement) {
      el.playsInline = true;
      el.style.position = 'fixed';
      el.style.left = '-9999px';
      el.style.top = '0';
      el.style.width = '160px';
      el.style.height = '90px';
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
      document.body.appendChild(el);
    }
    el.muted = false;
    el.src = project.media.srcUrl;
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      el.addEventListener('canplay', done, { once: true });
      el.addEventListener('error', done, { once: true });
      window.setTimeout(done, 4000);
      el.load();
    });
    exportMedia = el;

    if (includeAudio && typeof AudioContext === 'undefined') {
      audioRouteFailure = 'el navegador no ofrece AudioContext';
    } else if (includeAudio) {
      try {
        audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') {
          await Promise.race([
            audioCtx.resume().catch(() => undefined),
            new Promise<void>((resolve) => window.setTimeout(resolve, 600)),
          ]);
        }
        if (audioCtx.state === 'running') {
          const sourceNode = audioCtx.createMediaElementSource(el);
          const destNode = audioCtx.createMediaStreamDestination();
          sourceNode.connect(destNode);
          extraAudioTracks.push(...destNode.stream.getAudioTracks());
        } else {
          audioRouteFailure = `el audio del navegador quedó «${audioCtx.state}» (requiere un toque en la página)`;
          await audioCtx.close().catch(() => undefined);
          audioCtx = null;
        }
      } catch (err) {
        audioRouteFailure = `error al conectar el audio: ${err instanceof Error ? err.message : String(err)}`;
        if (audioCtx) {
          await audioCtx.close().catch(() => undefined);
          audioCtx = null;
        }
      }
    }
  } else if (includeAudio && (videoElement || audioElement)) {
    const liveEl = videoElement ?? audioElement;
    const captureFn = (liveEl as HTMLMediaElement & { captureStream?: () => MediaStream })
      ?.captureStream;
    if (typeof captureFn === 'function') {
      const captured = captureFn.call(liveEl);
      extraAudioTracks.push(...captured.getAudioTracks());
      if (extraAudioTracks.length === 0) audioRouteFailure = 'el medio no entregó ninguna pista de audio';
    } else {
      audioRouteFailure = 'este navegador no permite capturar el audio del medio (captureStream)';
    }
  }

  if (audioRouteFailure) {
    if (!allowSilent) {
      if (audioCtx) await audioCtx.close().catch(() => undefined);
      if (exportMedia?.parentNode) exportMedia.parentNode.removeChild(exportMedia);
      throw subtitleAudioRequiredError(audioRouteFailure);
    }
    silentAudio = `Exportado sin audio por elección explícita (${audioRouteFailure}).`;
  }

  const session = createLiveCanvasRecorderSession({
    canvas,
    fps,
    width,
    height,
    videoBitsPerSecond: Math.min(8_000_000, Math.round(width * height * fps * 0.14)),
    extraAudioTracks,
    preferMp4: true,
    projectId: 'subtitle_studio',
    projectTitle: project.title || 'Subtitle Studio',
    productionKind: 'subtitle_studio',
    fileNameBase: `${safeBase}${suffix}`,
  });

  if (exportMedia) {
    exportMedia.currentTime = startSec;
  }

  let aborted = false;
  const onAbort = () => {
    aborted = true;
    if (exportMedia) exportMedia.pause();
    void session.abort();
  };
  options?.signal?.addEventListener('abort', onAbort, { once: true });

  try {
    if (exportMedia) {
      try {
        await Promise.race([
          exportMedia.play(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
        ]);
      } catch (playErr) {
        // Reproducir silenciado entrega un video MUDO: solo con elección explícita (A-03).
        if (includeAudio && !allowSilent) {
          throw subtitleAudioRequiredError(
            `el navegador bloqueó la reproducción con sonido: ${playErr instanceof Error ? playErr.message : String(playErr)}`
          );
        }
        if (includeAudio) silentAudio = 'Exportado sin audio por elección explícita (reproducción con sonido bloqueada).';
        try {
          exportMedia.muted = true;
          await Promise.race([
            exportMedia.play(),
            new Promise<void>((resolve) => window.setTimeout(resolve, 800)),
          ]);
        } catch {
          // stepped wall-clock fallback
        }
      }
    }

    const startedPerf = performance.now();

    await new Promise<void>((resolve) => {
      const tick = () => {
        if (aborted) {
          resolve();
          return;
        }

        const wallElapsed = (performance.now() - startedPerf) / 1000;
        const currentT =
          exportMedia && !exportMedia.paused && Number.isFinite(exportMedia.currentTime)
            ? exportMedia.currentTime
            : startSec + wallElapsed;

        renderSubtitleFrame(ctx, project, {
          width,
          height,
          timeSec: Math.min(endSec, currentT),
          mediaElement: exportMedia instanceof HTMLVideoElement ? exportMedia : videoElement,
          mode,
          chromaKeyColor: options?.chromaKeyColor ?? project.chromaKeyColor,
          showSafeZones: false,
        });

        const progressRatio = Math.max(0, Math.min(0.98, (currentT - startSec) / durationSec));
        options?.onProgress?.({
          phase: 'recording',
          ratio: progressRatio,
          currentTimeSec: Math.min(endSec, currentT),
          totalDurationSec: durationSec,
          message: `Renderizando ${Math.round(progressRatio * 100)}% (${(currentT - startSec).toFixed(1)}s / ${durationSec.toFixed(1)}s)…`,
        });
        // Mismo progreso para el trabajo del gestor (grabación en vivo: cuadros ≈ tiempo × fps).
        const totalLiveFrames = Math.max(1, Math.round(durationSec * fps));
        onEngineProgress({
          state: 'rendering',
          stateLabel: 'Grabando en tiempo real',
          percent: progressRatio * 100,
          message: `Grabación en vivo ${(currentT - startSec).toFixed(1)} s / ${durationSec.toFixed(1)} s`,
          renderedFrames: Math.min(totalLiveFrames, Math.round((currentT - startSec) * fps)),
          totalFrames: totalLiveFrames,
          currentTimeSec: Math.min(endSec, currentT),
          backend: 'mediarecorder',
        });

        if (currentT >= endSec - 0.02 || wallElapsed >= durationSec + 0.35) {
          resolve();
          return;
        }
        window.requestAnimationFrame(tick);
      };
      window.requestAnimationFrame(tick);
    });

    if (aborted) {
      throw new UniversalExportError({ state: 'cancelled', code: 'CANCELLED', message: 'Exportación cancelada por el usuario.' });
    }

    options?.onProgress?.({
      phase: 'finalizing',
      ratio: 0.99,
      currentTimeSec: endSec,
      totalDurationSec: durationSec,
      message: 'Empaquetando y validando video final…',
    });

    const result = await session.stopAndFinalize(durationSec);
    // Honestidad: si el medio se reprodujo silenciado (elección explícita), la pista existe pero no lleva sonido.
    const preservedAudio = result.hasAudio && !silentAudio;
    const universal: UniversalExportResult = silentAudio ? { ...result, hasAudio: false, silentByUserChoice: true } : result;
    return {
      result: {
        blob: result.blob,
        url: result.objectUrl,
        fileName: result.fileName,
        mimeType: result.mimeType,
        containerExt: result.extension,
        width: result.width,
        height: result.height,
        fps: result.fps,
        durationSec: result.durationSec,
        preservedAudio,
        ffmpegConvertHint: result.ffmpegConvertHint,
        audioWarning: silentAudio,
      },
      universal,
    };
  } finally {
    options?.signal?.removeEventListener('abort', onAbort);
    if (exportMedia) {
      exportMedia.pause();
      if (exportMedia.parentNode) {
        exportMedia.parentNode.removeChild(exportMedia);
      }
    }
    if (audioCtx) {
      await audioCtx.close().catch(() => undefined);
    }
  }
}
