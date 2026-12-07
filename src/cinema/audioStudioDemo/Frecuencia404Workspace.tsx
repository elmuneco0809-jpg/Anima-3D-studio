/**
 * FRECUENCIA 404: EL INVENTARIO NOCTURNO — Workspace Cinematográfico Demo
 * Pedro Unified Studio · AUDIO STUDIO 2.0
 *
 * Demuestra los 6 motores de Audio Studio 2.0 trabajando de forma integrada en una escena 3D real:
 * Voice Studio 2.0 + Music Studio 2.0 + Sound FX Studio 2.0 + Audio Mixer 2.0 + Dialogue Studio 2.0 + Subtitle Studio.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Captions,
  CheckCircle2,
  Film,
  Headphones,
  Layers,
  Mic,
  Music,
  Package,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  downloadAudioBlob,
  downloadJsonFile,
  saveAudioLibraryAsset,
  setAudioStudioHandoff,
  type AudioSubtitleCueRef,
} from '../../audio/audioLibrary';
import type { AudioTrackId } from '../../audio/audioMixer';
import type { AudioStudioTabId } from '../../audio/AudioStudioWorkspace';
import {
  listPersistedExportMetadata,
  loadPersistedExportById,
  revokeExportObjectUrl,
} from '../../export/exportPersistence';
import { UniversalExportError } from '../../export/universalExportEngine';
import { createSingleFlight } from '../../utils/singleFlight';
import { buildAnimaProductionBundle } from '../animaProductionBundle';
import { PRODUCTION_DESCRIPTORS, productionDisplayTitle } from '../productionDescriptors';
import { universalExportManager, type ExportJobHandle } from '../../export/universalExportManager';
import { UniversalExportResultPanel } from '../../export/UniversalExportResultPanel';
import {
  UNIVERSAL_EXPORT_PRESETS,
  type ExportAspectRatioId,
  type ExportErrorInfo,
  type ExportModePresetId,
  type UniversalExportProgressEvent,
  type UniversalExportResult,
} from '../../export/universalExportTypes';
import {
  FRECUENCIA_404_ACTS,
  createDefaultFrecuencia404Project,
  renderFrecuencia404MasterAudio,
  type EvaluatedFrecuencia404Scene,
  type Frecuencia404Project,
  type RenderedFrecuencia404Audio,
} from './frecuencia404Timeline';
import { createVozVivaProject, evaluateVozVivaScene } from '../vozViva/vozVivaProduction';
import { createPlaticaEntradaProject, evaluatePlaticaEntradaScene } from '../platicaEntrada/platicaEntradaProduction';
import { CARRERA_ELENA_OUTFIT, createCarreraBanquetaProject, evaluateCarreraBanquetaScene } from '../carreraBanqueta/carreraBanquetaProduction';
import {
  Frecuencia404Viewport,
  type Frecuencia404ViewportHandle,
} from './Frecuencia404Viewport';

export type Frecuencia404Variant = 'frecuencia_404' | 'voz_viva' | 'platica_entrada' | 'carrera_banqueta';

/** INF3.0: dueño de los trabajos de exportación (mismo id que el workspace en el controlador de navegación). */
const EXPORT_OWNER_ID = 'frecuencia404';

/** Configuración por producción: el workspace (timeline, mezcla, exportación) es el mismo para todas. */
interface VariantMeta {
  filePrefix: string;
  createProject: () => Frecuencia404Project;
  evaluateScene?: typeof evaluatePlaticaEntradaScene;
  productionKind: 'frecuencia_404' | 'custom';
  title: string;
  idleSubtitle: string;
  masterName: string;
  tags: string[];
  subtitlesTitle: string;
  highlight: [number, number];
  defaultRange: 'full' | 'highlight';
  /** Chips de navegación por diálogo (true) o por actos (false). */
  dialogueChips: boolean;
  environment?: 'observatorio' | 'entrada_calida';
  characterLod?: 0 | 1 | 2;
  /** HP2.3: atuendo por personaje (ids de UNIVERSAL_OUTFIT_PRESETS). */
  castOutfits?: Partial<Record<'elena' | 'daniel', string>>;
}

const VARIANT_META: Record<Frecuencia404Variant, VariantMeta> = {
  frecuencia_404: {
    filePrefix: 'frecuencia_404',
    createProject: createDefaultFrecuencia404Project,
    productionKind: 'frecuencia_404',
    title: '«Frecuencia 404: El Inventario Nocturno»',
    idleSubtitle: '82 s · Elena, Daniel y ENTIDAD-01 · 6 motores de audio sincronizados',
    masterName: 'Frecuencia 404 — Mezcla Master (82 s)',
    tags: ['frecuencia-404', 'cortometraje', 'master', 'observatorio'],
    subtitlesTitle: 'Subtítulos · Frecuencia 404',
    highlight: [19.5, 35.5],
    defaultRange: 'highlight',
    dialogueChips: false,
  },
  voz_viva: {
    filePrefix: 'voz_viva_v2',
    createProject: createVozVivaProject,
    evaluateScene: evaluateVozVivaScene,
    productionKind: 'custom',
    title: '«Voz Viva» · Voice Engine 2.0',
    idleSubtitle: '~40 s · Elena y Daniel · Voz 2.0 ES-MX: humor, sorpresa, nerviosismo, afecto',
    masterName: 'Voz Viva — Mezcla Master (Voice Engine 2.0)',
    tags: ['voz-viva', 'voice-engine-2', 'demo', 'master'],
    subtitlesTitle: 'Subtítulos · Voz Viva',
    highlight: [10.8, 26.8],
    defaultRange: 'full',
    dialogueChips: true,
  },
  platica_entrada: {
    filePrefix: PRODUCTION_DESCRIPTORS.platica_entrada.filePrefix,
    createProject: createPlaticaEntradaProject,
    evaluateScene: evaluatePlaticaEntradaScene,
    productionKind: 'custom',
    title: productionDisplayTitle(PRODUCTION_DESCRIPTORS.platica_entrada),
    idleSubtitle: '~55 s · Elena y Daniel · rostro integrado, miradas, manos y voz 2.0 ES-MX',
    masterName: 'Plática antes de entrar — Mezcla Master (Human Presence 2.2)',
    tags: ['platica-entrada', 'human-presence-2-2', 'voice-engine-2', 'master'],
    subtitlesTitle: 'Subtítulos · Plática antes de entrar',
    highlight: [8.5, 30],
    defaultRange: 'full',
    dialogueChips: true,
    environment: 'entrada_calida',
    characterLod: 0,
  },
  carrera_banqueta: {
    filePrefix: PRODUCTION_DESCRIPTORS.carrera_banqueta.filePrefix,
    createProject: createCarreraBanquetaProject,
    evaluateScene: evaluateCarreraBanquetaScene,
    productionKind: 'custom',
    title: productionDisplayTitle(PRODUCTION_DESCRIPTORS.carrera_banqueta),
    idleSubtitle: '~25 s · Elena atlética y Daniel · carrera con pie plantado, música y voz 2.0 ES-MX',
    masterName: 'Carrera en la banqueta — Mezcla Master (Human Presence 2.3)',
    tags: ['carrera-banqueta', 'human-presence-2-3', 'voice-engine-2', 'master'],
    subtitlesTitle: 'Subtítulos · Carrera en la banqueta',
    highlight: [3, 18],
    defaultRange: 'full',
    dialogueChips: true,
    environment: 'entrada_calida',
    characterLod: 0,
    castOutfits: { elena: CARRERA_ELENA_OUTFIT },
  },
};

export interface Frecuencia404WorkspaceProps {
  initialTimeSec?: number;
  /**
   * 'voz_viva' (demo Voice Engine 2.0) y 'platica_entrada' (Human Presence 2.1, exterior cálido) reutilizan el
   * mismo workspace, timeline, mezcla y exportador universal.
   */
  variant?: Frecuencia404Variant;
  onBack?: () => void;
  onOpenAudioStudio?: (tab?: AudioStudioTabId) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function formatSrtTimestamp(sec: number): string {
  const msTotal = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(msTotal / 3_600_000);
  const m = Math.floor((msTotal % 3_600_000) / 60_000);
  const s = Math.floor((msTotal % 60_000) / 1000);
  const ms = msTotal % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function buildSrtText(cues: AudioSubtitleCueRef[]): string {
  return cues
    .map(
      (c, i) =>
        `${i + 1}\n${formatSrtTimestamp(c.startSec)} --> ${formatSrtTimestamp(c.endSec)}\n${c.speaker}: ${c.text}\n`
    )
    .join('\n');
}

export const Frecuencia404Workspace: React.FC<Frecuencia404WorkspaceProps> = ({
  initialTimeSec = 26.5,
  variant = 'frecuencia_404',
  onBack,
  onOpenAudioStudio,
}) => {
  const meta = VARIANT_META[variant] ?? VARIANT_META.frecuencia_404;
  const filePrefix = meta.filePrefix;
  const [project, setProject] = useState<Frecuencia404Project>(() => meta.createProject());
  const [timeSec, setTimeSec] = useState<number>(initialTimeSec);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'guion' | 'mezcla' | 'exportar'>('guion');
  const [evaluatedFrame, setEvaluatedFrame] = useState<EvaluatedFrecuencia404Scene | null>(null);
  const [renderedAudio, setRenderedAudio] = useState<RenderedFrecuencia404Audio | null>(null);
  const [audioDirty, setAudioDirty] = useState<boolean>(true);
  const [compilingAudio, setCompilingAudio] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Escena lista. Pulsa Reproducir para compilar y escuchar la mezcla de los 6 motores.'
  );

  // Universal Export Engine 2.0 state + IndexedDB recovery
  const [exportMode, setExportMode] = useState<ExportModePresetId>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 480 ? 'rapido' : 'equilibrado'
  );
  const [exportAspect, setExportAspect] = useState<ExportAspectRatioId>('16:9');
  const [exportRange, setExportRange] = useState<'full' | 'highlight'>(meta.defaultRange);
  const [segmentedExport, setSegmentedExport] = useState<boolean>(true);
  const [isExportingVideo, setIsExportingVideo] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<UniversalExportProgressEvent | null>(null);
  const [exportErrorInfo, setExportErrorInfo] = useState<ExportErrorInfo | null>(null);
  const [videoResult, setVideoResult] = useState<UniversalExportResult | null>(null);

  const viewportRef = useRef<Frecuencia404ViewportHandle | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const exportJobRef = useRef<ExportJobHandle | null>(null);

  const effectiveDurationSec = renderedAudio?.effectiveDurationSec ?? project.durationSec;

  const stopAudioPlayback = useCallback(() => {
    try {
      audioSrcRef.current?.stop();
      audioSrcRef.current?.disconnect();
    } catch {
      // ignore
    }
    audioSrcRef.current = null;
  }, []);

  // Restore ONLY the single latest persisted export on demand (no eager multi-Blob RAM spike)
  useEffect(() => {
    let active = true;
    void listPersistedExportMetadata(project.id)
      .then((items) => {
        if (!active || items.length === 0) return null;
        return loadPersistedExportById(items[0]!.id);
      })
      .then((latest) => {
        if (!latest) return;
        if (!active) {
          revokeExportObjectUrl(latest.objectUrl);
          return;
        }
        setVideoResult((prev) => {
          if (prev) {
            revokeExportObjectUrl(latest.objectUrl);
            return prev;
          }
          return latest;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const url = videoResult?.objectUrl;
    return () => {
      revokeExportObjectUrl(url);
    };
  }, [videoResult?.objectUrl]);

  useEffect(() => {
    return () => {
      // INF3.0: el controlador de navegación retiene este workspace mientras exporta y pide confirmación antes de
      // cerrarlo; si aun así se desmonta, la cancelación queda registrada con su motivo (nunca silenciosa).
      exportJobRef.current?.cancel('Se cerró el espacio de trabajo durante la exportación');
      stopAudioPlayback();
      audioCtxRef.current?.close().catch(() => {});
    };
  }, [stopAudioPlayback]);

  // INF3.0 (#6): una sola compilación en curso a la vez (las peticiones simultáneas comparten la misma promesa),
  // y `compilingAudio` se limpia SIEMPRE (finally), también si la síntesis lanza un error.
  const compileFlightRef = useRef(createSingleFlight<RenderedFrecuencia404Audio>());
  const ensureCompiledAudio = useCallback(async (): Promise<RenderedFrecuencia404Audio> => {
    if (renderedAudio && !audioDirty) return renderedAudio;
    return compileFlightRef.current.run(async () => {
      setCompilingAudio(true);
      setStatusMessage('Compilando Voice 2.0 + Music 2.0 (5 fases) + SFX 2.0 + Audio Mixer 2.0…');
      try {
        // Ceder un cuadro para que la UI muestre el estado antes de la síntesis (síncrona por diseño del diálogo)
        await new Promise((r) => window.setTimeout(r, 25));
        const compiled = renderFrecuencia404MasterAudio(project);
        setRenderedAudio(compiled);
        setAudioDirty(false);
        setStatusMessage(
          `Mezcla lista (${compiled.masterMix.durationSec.toFixed(1)} s · ${compiled.subtitleCues.length} subtítulos · pico ${(compiled.masterMix.peakLevel * 100).toFixed(0)} %).`
        );
        return compiled;
      } catch (err) {
        const detail = err instanceof Error && err.message ? err.message : 'error desconocido';
        setStatusMessage(`No se pudo compilar el audio (${detail}). El proyecto no se modificó; puedes reintentar.`);
        throw err;
      } finally {
        setCompilingAudio(false);
      }
    });
  }, [renderedAudio, audioDirty, project]);

  const startAudioAt = useCallback(
    async (compiled: RenderedFrecuencia404Audio, offsetSec: number) => {
      stopAudioPlayback();
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtxCtor();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
      const buf = ctx.createBuffer(
        2,
        compiled.masterMix.left.length,
        compiled.masterMix.sampleRate
      );
      buf.getChannelData(0).set(compiled.masterMix.left);
      buf.getChannelData(1).set(compiled.masterMix.right);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      const clampedOffset = Math.max(0, Math.min(compiled.masterMix.durationSec - 0.1, offsetSec));
      src.start(0, clampedOffset);
      audioSrcRef.current = src;
    },
    [stopAudioPlayback]
  );

  const handleTogglePlay = async () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopAudioPlayback();
      return;
    }
    const compiled = await ensureCompiledAudio();
    const startT = timeSec >= compiled.effectiveDurationSec - 0.5 ? 0 : timeSec;
    setTimeSec(startT);
    setIsPlaying(true);
    await startAudioAt(compiled, startT);
  };

  const handleSeek = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(effectiveDurationSec, nextSec));
    setTimeSec(clamped);
    if (isPlaying && renderedAudio && !audioDirty) {
      void startAudioAt(renderedAudio, clamped);
    }
  };

  const handleUpdateTurnText = (turnId: string, text: string) => {
    setProject((prev) => ({
      ...prev,
      dialogueScript: {
        ...prev.dialogueScript,
        turns: prev.dialogueScript.turns.map((t) => (t.id === turnId ? { ...t, text } : t)),
      },
    }));
    setAudioDirty(true);
  };

  const handleUpdateTrackVolume = (trackId: AudioTrackId, volume: number) => {
    setProject((prev) => ({
      ...prev,
      mixerConfig: {
        ...prev.mixerConfig,
        tracks: {
          ...prev.mixerConfig.tracks,
          [trackId]: { ...prev.mixerConfig.tracks[trackId], volume },
        },
      },
    }));
    setAudioDirty(true);
  };

  const handleDownloadMasterWav = async () => {
    const compiled = await ensureCompiledAudio();
    downloadAudioBlob(compiled.masterMix.wavBlob, `${filePrefix}_master_audio.wav`);
    setStatusMessage('Audio Master WAV descargado.');
  };

  const handleSaveMasterToLibrary = async () => {
    const compiled = await ensureCompiledAudio();
    saveAudioLibraryAsset({
      name: meta.masterName,
      category: 'mezcla',
      provenance: 'audio_mixer',
      durationSec: compiled.masterMix.durationSec,
      sampleRate: compiled.masterMix.sampleRate,
      channels: 2,
      tags: meta.tags,
      payload: {
        left: compiled.masterMix.left,
        right: compiled.masterMix.right,
        wavBlob: compiled.masterMix.wavBlob,
      },
      subtitleCues: compiled.subtitleCues,
    });
    setStatusMessage('Mezcla Master guardada en la Biblioteca Universal de Audio Studio 2.0.');
  };

  const handleSendSubtitlesToStudio = async () => {
    const compiled = await ensureCompiledAudio();
    setAudioStudioHandoff({
      target: 'subtitle_studio',
      assetIds: [],
      title: meta.subtitlesTitle,
      subtitleCues: compiled.subtitleCues,
    });
    onOpenAudioStudio?.('subtitles');
  };

  const handleDownloadSrt = async () => {
    const compiled = await ensureCompiledAudio();
    const srt = buildSrtText(compiled.subtitleCues);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    downloadAudioBlob(blob, `${filePrefix}_subtitulos.srt`);
    setStatusMessage('Subtítulos SRT descargados.');
  };

  const handleDownloadAnimaBundle = async () => {
    const compiled = await ensureCompiledAudio();
    // INF3.0 (#7): escena del paquete según el descriptor de ESTA producción (set, reparto, tomas, efectos)
    const bundle = buildAnimaProductionBundle(PRODUCTION_DESCRIPTORS[variant], project, compiled);
    downloadJsonFile(bundle, `${filePrefix}_anima_audio_bundle.json`);
    setStatusMessage('Paquete ANIMA 3D Studio exportado (JSON independiente).');
  };

  const handleCapturePng = () => {
    const url = viewportRef.current?.capturePngDataUrl();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filePrefix}_frame_${Math.round(timeSec)}s.png`;
    a.click();
    setStatusMessage('Fotograma PNG capturado.');
  };

  const handleExportVideo = async (overrideMode?: ExportModePresetId) => {
    if (!viewportRef.current) return;
    const chosenMode = overrideMode ?? exportMode;
    const preset =
      UNIVERSAL_EXPORT_PRESETS.find((p) => p.id === chosenMode) ?? UNIVERSAL_EXPORT_PRESETS[1]!;

    setIsPlaying(false);
    stopAudioPlayback();
    setExportErrorInfo(null);
    setIsExportingVideo(true);
    setExportProgress({
      state: 'preparing',
      stateLabel: 'Preparando recursos',
      percent: 2,
      message: 'Compilando y validando diálogos, audio y subtítulos…',
      renderedFrames: 0,
      totalFrames: 1,
      currentTimeSec: 0,
      backend: 'webcodecs_mp4',
    });

    try {
      // INF3.0: trabajo gestionado (Universal Export Manager) → visible en el Centro de Exportación, cancelable con
      // motivo explícito y retenido por el controlador de navegación mientras dura.
      const result = await universalExportManager.run(
        {
          ownerId: EXPORT_OWNER_ID,
          // Id estable de la producción (descriptor): lo usan la Filmoteca y el Centro de Exportación.
          projectId: PRODUCTION_DESCRIPTORS[variant].id,
          productionLabel: PRODUCTION_DESCRIPTORS[variant].title,
          revision: PRODUCTION_DESCRIPTORS[variant].revisionLabel,
          resolution: preset.resolution,
          aspectRatio: exportAspect,
          fps: preset.defaultFps,
          mode: chosenMode,
          rangeStartSec: 0,
          rangeEndSec: project.durationSec,
          segmented: exportRange === 'full' && segmentedExport,
        },
        async (job) => {
          exportJobRef.current = job;
          const compiled = await ensureCompiledAudio();
          if (!compiled.validation.canExport) {
            throw new UniversalExportError({
              state: 'critical_error',
              code: 'VALIDATION_FAILED',
              message: compiled.validation.criticalErrors.map((e) => e.message).join(' '),
            });
          }

          const hl = meta.highlight;
          const startSec = exportRange === 'highlight' ? hl[0]! : 0;
          const endSec =
            exportRange === 'highlight'
              ? Math.min(compiled.effectiveDurationSec, hl[1]!)
              : compiled.effectiveDurationSec;
          job.update({ rangeStartSec: startSec, rangeEndSec: endSec });

          const vp = viewportRef.current;
          if (!vp) {
            throw new UniversalExportError({ state: 'cancelled', code: 'CANCELLED', message: 'El visor se cerró antes de exportar.' });
          }
          return vp.exportRealVideo({
            startSec,
            endSec,
            fps: preset.defaultFps,
            mode: chosenMode,
            resolution: preset.resolution,
            aspectRatio: exportAspect,
            segmented: exportRange === 'full' && segmentedExport,
            masterMix: compiled.masterMix,
            onProgress: (evt) => {
              setExportProgress(evt);
              job.progress(evt);
            },
            signal: job.signal,
          });
        }
      );

      setVideoResult(result);
      setStatusMessage(
        `Video validado (${result.formatLabel} · ${result.width}×${result.height} · ${result.durationSec.toFixed(1)} s).`
      );
    } catch (err) {
      if (err instanceof UniversalExportError) {
        setExportErrorInfo(err.info);
      } else {
        setExportErrorInfo({
          state: 'recoverable_error',
          code: 'UNKNOWN',
          message: err instanceof Error ? err.message : 'Error inesperado al exportar video.',
          suggestedRetryPreset: 'rapido',
        });
      }
    } finally {
      setIsExportingVideo(false);
      exportJobRef.current = null;
    }
  };

  const visemeMap = useMemo(() => renderedAudio?.visemeMap ?? {}, [renderedAudio]);
  const scheduledDialogues = useMemo(
    () => renderedAudio?.schedulePlan.entries,
    [renderedAudio]
  );

  return (
    <div
      data-testid="frecuencia-404-workspace"
      className="flex flex-col h-full w-full bg-[#080d17] text-slate-100 overflow-hidden"
    >
      {/* Top Cinema Header */}
      <header className="shrink-0 border-b border-slate-800 bg-[#0d1424] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/40">
                Demo Audio Studio 2.0
              </span>
              <h1 className="text-sm sm:text-base font-bold truncate">
                {meta.title}
              </h1>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {evaluatedFrame
                ? `${evaluatedFrame.act.label} · ${evaluatedFrame.shot.label}`
                : meta.idleSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() =>
              setProject((p) => ({
                ...p,
                cameraMode: p.cameraMode === 'director' ? 'libre_manual' : 'director',
              }))
            }
            className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
              project.cameraMode === 'director'
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                : 'border-amber-500/50 bg-amber-500/15 text-amber-200'
            }`}
          >
            {project.cameraMode === 'director' ? 'Cámara Director' : 'Órbita Libre'}
          </button>
          <button
            type="button"
            onClick={() => setProject((p) => ({ ...p, subtitlesEnabled: !p.subtitlesEnabled }))}
            className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
              project.subtitlesEnabled
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            <Captions className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Subtítulos</span>
          </button>
          {onOpenAudioStudio && (
            <button
              type="button"
              data-testid="f404-open-audio-studio-btn"
              onClick={() => onOpenAudioStudio('library')}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-colors"
            >
              <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Abrir AUDIO STUDIO 2.0</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Split: 3D Stage + Right Inspector */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left/Center 3D Viewport + Timeline */}
        <section className="flex-1 min-w-0 flex flex-col bg-[#060a12] overflow-hidden">
          <div className="relative flex-1 min-h-[260px] overflow-hidden">
            <Frecuencia404Viewport
              ref={viewportRef}
              project={project}
              timeSec={timeSec}
              isPlaying={isPlaying}
              visemeMap={visemeMap}
              scheduledDialogues={scheduledDialogues}
              effectiveDurationSec={effectiveDurationSec}
              onFrameEvaluated={setEvaluatedFrame}
              evaluateScene={meta.evaluateScene}
              productionKind={meta.productionKind}
              environment={meta.environment}
              characterLod={meta.characterLod}
              castOutfits={meta.castOutfits}
              onAdvanceTime={(nextT) => {
                setTimeSec(nextT);
                if (nextT < 0.2 && timeSec > effectiveDurationSec - 1) {
                  setIsPlaying(false);
                  stopAudioPlayback();
                }
              }}
            />

            {/* Cinema Letterbox */}
            {project.letterboxEnabled && (
              <>
                <div className="pointer-events-none absolute inset-x-0 top-0 h-5 sm:h-7 bg-black/85" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 sm:h-7 bg-black/85" />
              </>
            )}

            {/* Live Audio Studio 2.0 Active Engine Telemetry Strip */}
            {evaluatedFrame && (
              <div className="pointer-events-none absolute top-7 sm:top-9 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700/80 text-sky-300 font-semibold">
                    Música 2.0: {evaluatedFrame.activeEngines.musicPhase}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700/80 text-emerald-300 font-semibold">
                    SFX: {evaluatedFrame.activeEngines.sfxActive}
                  </span>
                  {evaluatedFrame.activeEngines.dialogueActor && (
                    <span className="px-2 py-0.5 rounded bg-violet-950/90 border border-violet-500/60 text-violet-200 font-bold">
                      Voz + Diálogo: {evaluatedFrame.activeEngines.dialogueActor}
                    </span>
                  )}
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700/80 text-slate-300 font-mono">
                  {formatClock(timeSec)} / {formatClock(effectiveDurationSec)}
                </span>
              </div>
            )}

            {/* Stylized Synchronized Subtitle Overlay */}
            {project.subtitlesEnabled && evaluatedFrame?.activeSubtitle && (
              <div
                data-testid="f404-subtitle-overlay"
                className="pointer-events-none absolute inset-x-4 bottom-8 sm:bottom-11 flex justify-center"
              >
                <div className="max-w-2xl rounded-xl bg-slate-950/90 border border-slate-700/80 px-4 py-2 text-center shadow-lg">
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider mr-2 ${
                      evaluatedFrame.activeSubtitle.characterId === 'entidad-01'
                        ? 'text-violet-400'
                        : evaluatedFrame.activeSubtitle.characterId === 'elena-adult-f'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                  >
                    {evaluatedFrame.activeSubtitle.speaker}:
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-slate-50 leading-snug">
                    {evaluatedFrame.activeSubtitle.text}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Transport + Act Quick Jump + Timeline Bar */}
          <div className="shrink-0 border-t border-slate-800 bg-[#0d1424] px-3 py-2.5 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="f404-play-btn"
                disabled={compilingAudio}
                onClick={() => void handleTogglePlay()}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold transition-colors"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{compilingAudio ? 'Compilando…' : 'Reproducir con Audio 2.0'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="Reiniciar cortometraje"
                onClick={() => {
                  setIsPlaying(false);
                  stopAudioPlayback();
                  setTimeSec(0);
                }}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <input
                type="range"
                aria-label="Línea de tiempo Frecuencia 404"
                min={0}
                max={effectiveDurationSec}
                step={0.1}
                value={timeSec}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="flex-1 min-w-[140px] accent-violet-500"
              />

              <span className="font-mono text-xs text-slate-300 shrink-0">
                {timeSec.toFixed(1)} s
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(meta.dialogueChips
                ? (scheduledDialogues ?? []).map((e, i) => ({
                    id: e.id,
                    label: `${i + 1}. ${e.characterName}`,
                    startSec: Number(e.startSec.toFixed(1)),
                    endSec: Number(e.endSec.toFixed(1)),
                  }))
                : FRECUENCIA_404_ACTS
              ).map((act) => {
                const active = timeSec >= act.startSec && timeSec < act.endSec;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => handleSeek(act.startSec + 0.4)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? 'border-violet-500 bg-violet-600/25 text-violet-200'
                        : 'border-slate-800 bg-slate-900/90 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {act.label} ({act.startSec}–{act.endSec} s)
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Editable Studio Drawer */}
        <aside className="w-full lg:w-[370px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#0b111f] flex flex-col max-h-[42vh] lg:max-h-none overflow-hidden">
          <div className="shrink-0 grid grid-cols-3 border-b border-slate-800 bg-[#0e1628]">
            {(
              [
                ['guion', 'Guion y Voces', Mic],
                ['mezcla', 'Mezcla 2.0', Sliders],
                ['exportar', 'Exportar', Film],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold border-b-2 transition-colors ${
                  activeTab === id
                    ? 'border-violet-500 text-violet-300 bg-violet-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-[11px] text-slate-300">
              {statusMessage}
            </div>

            {activeTab === 'guion' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-200">
                    Líneas de diálogo ({project.dialogueScript.turns.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSendSubtitlesToStudio()}
                    className="text-[11px] font-semibold text-sky-400 hover:underline"
                  >
                    Enviar a Subtitle Studio
                  </button>
                </div>

                {project.dialogueScript.turns.map((turn) => {
                  const sched = renderedAudio?.schedulePlan.entries.find((e) => e.id === turn.id);
                  const startDisplay = sched ? sched.startSec : (turn.startSec ?? 0);
                  return (
                    <div
                      key={turn.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleSeek(startDisplay + 0.15)}
                          className="text-xs font-bold text-left hover:underline text-violet-300"
                        >
                          {turn.characterName} · {startDisplay.toFixed(1)} s
                          {sched ? `–${sched.endSec.toFixed(1)} s` : ''}
                        </button>
                        <span className="text-[10px] font-mono text-slate-400">
                          {sched ? `${sched.realDurationSec.toFixed(1)}s real` : turn.emotion}
                        </span>
                      </div>
                      <textarea
                        aria-label={`Texto de ${turn.characterName}`}
                        rows={2}
                        value={turn.text}
                        onChange={(e) => handleUpdateTurnText(turn.id, e.target.value)}
                        className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'mezcla' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-200">
                    Canales Audio Mixer 2.0
                  </p>
                  <button
                    type="button"
                    onClick={() => void ensureCompiledAudio().catch(() => undefined)}
                    className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-bold"
                  >
                    Recompilar mezcla
                  </button>
                </div>

                {(
                  [
                    ['dialogos', 'Diálogos (Elena y Daniel)'],
                    ['narracion', 'Voz ENTIDAD-01 (DSP Resonante)'],
                    ['musica', 'Música 2.0 (5 fases · 10 inst.)'],
                    ['foley', 'Foley (pasos, consola, humor)'],
                    ['efectos', 'SFX Ciencia Ficción e Impactos'],
                    ['respiracion', 'Respiraciones y Suspiros'],
                    ['ambiente', 'Ambiente Observatorio + Lluvia'],
                  ] as const
                ).map(([trackId, label]) => {
                  const tr = project.mixerConfig.tracks[trackId];
                  return (
                    <div
                      key={trackId}
                      className="rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-200">{label}</span>
                        <span className="font-mono text-slate-400">
                          {Math.round(tr.volume * 100)} %
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label={`Volumen ${label}`}
                        min={0}
                        max={1.4}
                        step={0.05}
                        value={tr.volume}
                        onChange={(e) => handleUpdateTrackVolume(trackId, Number(e.target.value))}
                        className="w-full accent-violet-500"
                      />
                    </div>
                  );
                })}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleSaveMasterToLibrary()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[38px] rounded-xl border border-violet-500/50 bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 text-xs font-bold"
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Guardar en Biblioteca</span>
                  </button>
                  {onOpenAudioStudio && (
                    <button
                      type="button"
                      onClick={() => onOpenAudioStudio('mixer')}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold"
                    >
                      <Music className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ir a Audio Mixer</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'exportar' && (
              <div className="space-y-3">
                {/* Universal Export Engine 2.0 Controls */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Film className="w-4 h-4" aria-hidden="true" />
                    <span>Universal Export Engine 2.0 (3D + Audio + Subtítulos)</span>
                  </div>

                  {/* Pre-export Production Validation Status */}
                  {renderedAudio && (
                    <div
                      className={`rounded-lg border px-2.5 py-2 text-[11px] flex items-start gap-2 ${
                        renderedAudio.validation.canExport
                          ? 'border-emerald-500/30 bg-emerald-950/25 text-emerald-200'
                          : 'border-rose-500/40 bg-rose-950/35 text-rose-200'
                      }`}
                    >
                      {renderedAudio.validation.canExport ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                      )}
                      <div>
                        <p className="font-semibold">{renderedAudio.validation.summary}</p>
                        {renderedAudio.schedulePlan.totalOverlapsPrevented > 0 && (
                          <p className="text-[10px] text-emerald-300/90 mt-0.5">
                            Dialogue Engine 2.1 evitó {renderedAudio.schedulePlan.totalOverlapsPrevented} superposiciones accidentales (duración real {renderedAudio.effectiveDurationSec.toFixed(1)} s).
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-slate-300 space-y-1">
                      <span>Modo de exportación</span>
                      <select
                        value={exportMode}
                        onChange={(e) => setExportMode(e.target.value as ExportModePresetId)}
                        className="w-full min-h-[34px] rounded-lg border border-slate-700 bg-slate-950 px-2 text-xs"
                      >
                        {UNIVERSAL_EXPORT_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.shortLabel} ({p.defaultFps} FPS)
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] text-slate-300 space-y-1">
                      <span>Relación / Tramo</span>
                      <select
                        value={exportRange}
                        onChange={(e) => setExportRange(e.target.value as 'full' | 'highlight')}
                        className="w-full min-h-[34px] rounded-lg border border-slate-700 bg-slate-950 px-2 text-xs"
                      >
                        <option value="highlight">Escena clave ({(meta.highlight[1] - meta.highlight[0]).toFixed(0)} s)</option>
                        <option value="full">
                          Corto completo ({effectiveDurationSec.toFixed(0)} s)
                        </option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2 items-center">
                    <label className="text-[11px] text-slate-300 space-y-1">
                      <span>Orientación</span>
                      <select
                        value={exportAspect}
                        onChange={(e) => setExportAspect(e.target.value as ExportAspectRatioId)}
                        className="w-full min-h-[34px] rounded-lg border border-slate-700 bg-slate-950 px-2 text-xs"
                      >
                        <option value="16:9">Horizontal 16:9</option>
                        <option value="9:16">Vertical 9:16</option>
                        <option value="1:1">Cuadrado 1:1</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-300 pt-4 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={segmentedExport}
                        onChange={(e) => setSegmentedExport(e.target.checked)}
                        className="accent-amber-500"
                      />
                      <span>Segmentar largo</span>
                    </label>
                  </div>

                  {isExportingVideo && exportProgress ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-amber-300">
                          {exportProgress.stateLabel}
                        </span>
                        <span className="font-mono text-amber-200">{exportProgress.percent}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${exportProgress.percent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-amber-200">{exportProgress.message}</p>
                      <button
                        type="button"
                        onClick={() => exportJobRef.current?.cancel('Cancelado por el usuario')}
                        className="w-full min-h-[34px] rounded-lg border border-red-500/50 text-red-300 text-xs font-semibold"
                      >
                        Cancelar exportación
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="f404-export-video-btn"
                      onClick={() => void handleExportVideo()}
                      className="w-full min-h-[40px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Exportar y Validar Video</span>
                    </button>
                  )}

                  {exportErrorInfo && (
                    <div className="text-[11px] text-red-200 bg-red-950/45 border border-red-500/40 rounded-lg p-2.5 space-y-2">
                      <p>{exportErrorInfo.message}</p>
                      {exportErrorInfo.state === 'recoverable_error' &&
                        exportErrorInfo.suggestedRetryPreset && (
                          <button
                            type="button"
                            onClick={() => {
                              setExportMode(exportErrorInfo.suggestedRetryPreset!);
                              void handleExportVideo(exportErrorInfo.suggestedRetryPreset);
                            }}
                            className="w-full min-h-[32px] rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 text-xs font-semibold"
                          >
                            Reintentar en Modo rápido (480p)
                          </button>
                        )}
                    </div>
                  )}
                </div>

                {/* Persistent Validated Video Result Panel (IndexedDB backed) */}
                {videoResult && (
                  <div data-testid="f404-video-result-panel">
                    <UniversalExportResultPanel
                      result={videoResult}
                      onDeleted={() => setVideoResult(null)}
                    />
                  </div>
                )}

                {/* Audio, Subtitles, Frame & ANIMA Bundle Exports */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadMasterWav()}
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-700 bg-slate-900 hover:border-violet-500 text-xs font-semibold flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Volume2 className="w-3.5 h-3.5 text-violet-400" aria-hidden="true" />
                      Descargar Audio Master (.wav)
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">Estéreo 24 kHz</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadSrt()}
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-700 bg-slate-900 hover:border-sky-500 text-xs font-semibold flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Captions className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                      Descargar Subtítulos (.srt)
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">Sincronizado</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCapturePng}
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-700 bg-slate-900 hover:border-amber-500 text-xs font-semibold flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Camera className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                      Capturar Fotograma (.png)
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">Vista actual</span>
                  </button>
                  <button
                    type="button"
                    data-testid="f404-export-anima-btn"
                    onClick={() => void handleDownloadAnimaBundle()}
                    className="w-full min-h-[38px] px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-xs font-bold flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Package className="w-3.5 h-3.5" aria-hidden="true" />
                      Paquete ANIMA 3D Studio (.json)
                    </span>
                    <span className="text-[10px] font-mono">v2.0</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Frecuencia404Workspace;
