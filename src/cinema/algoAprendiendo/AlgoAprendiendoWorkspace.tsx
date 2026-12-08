/**
 * ALGO ESTÁ APRENDIENDO A SER HUMANO — Estudio Interactivo del Cortometraje
 * Pedro Unified Studio · Voice Studio — Human & Creature Performance V1.0
 *
 * Permite reproducir el cortometraje completo de 78 s, saltar a cualquier acto (incluido el clímax
 * del espejo anómalo), editar las 10 líneas de diálogo y emociones de Elena / ENTIDAD-01, descargar
 * WAV individual o Master WAV, subtítulos SRT, PNG, video real (480p/720p/1080p) y paquete ANIMA 3D Studio.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Download,
  Eye,
  Film,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Save,
  ShieldAlert,
  Sliders,
  Sparkles,
  Subtitles,
  Video,
  Volume2,
} from 'lucide-react';
import {
  CREATURE_VOICE_EMOTIONS,
  HUMAN_VOICE_EMOTIONS,
  VOICE_EMOTIONS,
  getAllVoiceProfiles,
  type VoiceEmotionId,
} from '../../audio/voiceEngine';
import {
  downloadAudioBlob,
  downloadJsonFile,
  saveAudioLibraryAsset,
} from '../../audio/audioLibrary';
import {
  listPersistedExportMetadata,
  loadPersistedExportById,
  revokeExportObjectUrl,
} from '../../export/exportPersistence';
import { universalExportManager, type ExportJobHandle } from '../../export/universalExportManager';
import { UniversalExportError } from '../../export/universalExportEngine';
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
  HORROR_LIGHTING_PRESETS,
  type HorrorLightingPresetId,
} from '../horror/horrorLibrary';
import {
  ALGO_APRENDIENDO_ACTS,
  buildAlgoAprendiendoSrt,
  createDefaultAlgoAprendiendoProject,
  exportAlgoAprendiendoAnimaBundle,
  renderAlgoAprendiendoMasterAudio,
  type AlgoAprendiendoProject,
  type EvaluatedAlgoAprendiendoScene,
  type RenderedAlgoAprendiendoAudio,
} from './algoAprendiendoTimeline';
import {
  AlgoAprendiendoViewport,
  type AlgoAprendiendoViewportHandle,
} from './AlgoAprendiendoViewport';

export interface AlgoAprendiendoWorkspaceProps {
  onBack: () => void;
  onOpenAudioStudio?: (tab?: 'voice' | 'dialogue' | 'mixer' | 'subtitles') => void;
  initialTimeSec?: number;
}

export const AlgoAprendiendoWorkspace: React.FC<AlgoAprendiendoWorkspaceProps> = ({
  onBack,
  onOpenAudioStudio,
  initialTimeSec = 0,
}) => {
  const [project, setProject] = useState<AlgoAprendiendoProject>(() =>
    createDefaultAlgoAprendiendoProject()
  );
  const [compiled, setCompiled] = useState<RenderedAlgoAprendiendoAudio | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [timeSec, setTimeSec] = useState<number>(() =>
    Math.max(0, Math.min(78, initialTimeSec))
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'script' | 'atmosphere' | 'export'>('script');
  const [sceneState, setSceneState] = useState<EvaluatedAlgoAprendiendoScene | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Cortometraje listo (78 s · Sin narrador externo · Elena + ENTIDAD-01 + Espejo anómalo 3D).'
  );

  // Universal Export Engine 2.0 + IndexedDB recovery
  const [exportMode, setExportMode] = useState<ExportModePresetId>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 480 ? 'rapido' : 'equilibrado'
  );
  const [exportAspect, setExportAspect] = useState<ExportAspectRatioId>('16:9');
  const [exportRange, setExportRange] = useState<'full' | 'climax'>('climax');
  const [segmentedExport, setSegmentedExport] = useState<boolean>(true);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<UniversalExportProgressEvent | null>(null);
  const [exportErrorInfo, setExportErrorInfo] = useState<ExportErrorInfo | null>(null);
  const [exportResult, setExportResult] = useState<UniversalExportResult | null>(null);

  const viewportRef = useRef<AlgoAprendiendoViewportHandle | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const turnPreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const exportJobRef = useRef<ExportJobHandle | null>(null);

  const effectiveDurationSec = compiled?.effectiveDurationSec ?? project.durationSec;

  const voiceProfiles = useMemo(() => getAllVoiceProfiles(), []);
  const legacyEmotions = useMemo(
    () => VOICE_EMOTIONS.filter((e) => e.domain === 'legacy'),
    []
  );

  // Restore ONLY the single latest persisted export on demand
  useEffect(() => {
    let active = true;
    void listPersistedExportMetadata('prod_algo_aprendiendo_humano')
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
        setExportResult((prev) => {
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
    const url = exportResult?.objectUrl;
    return () => {
      revokeExportObjectUrl(url);
    };
  }, [exportResult?.objectUrl]);

  useEffect(() => {
    return () => {
      exportJobRef.current?.cancel('Se cerró el espacio de trabajo durante la exportación');
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const compileSoundtrack = useCallback((targetProject: AlgoAprendiendoProject) => {
    const out = renderAlgoAprendiendoMasterAudio(targetProject);
    setCompiled(out);
    const url = URL.createObjectURL(out.masterMix.wavBlob);
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setStatusMessage(
      `Mezcla maestra lista (${out.turns.length} diálogos espacializados · ${out.masterMix.durationSec.toFixed(0)}s · sin narrador externo).`
    );
    return out;
  }, []);

  useEffect(() => {
    compileSoundtrack(project);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (isPlaying) {
      el?.pause();
      setIsPlaying(false);
      return;
    }
    const startAt = timeSec >= effectiveDurationSec - 0.25 ? 0 : timeSec;
    setTimeSec(startAt);
    if (el && audioUrl) {
      el.src = audioUrl;
      el.currentTime = startAt;
      el.play().catch(() => {});
    }
    setIsPlaying(true);
  };

  const handleSeek = (nextT: number) => {
    const clamped = Math.max(0, Math.min(effectiveDurationSec, nextT));
    setTimeSec(clamped);
    if (audioRef.current && isPlaying) {
      audioRef.current.currentTime = clamped;
    }
  };

  const handleAdvanceTime = useCallback(
    (nextT: number) => {
      setTimeSec(nextT);
      if (nextT >= effectiveDurationSec) {
        audioRef.current?.pause();
        setIsPlaying(false);
      }
    },
    [effectiveDurationSec]
  );

  const handleUpdateTurn = (
    turnId: string,
    patch: Partial<AlgoAprendiendoProject['dialogueScript']['turns'][number]>
  ) => {
    setProject((prev) => ({
      ...prev,
      dialogueScript: {
        ...prev.dialogueScript,
        turns: prev.dialogueScript.turns.map((t) => (t.id === turnId ? { ...t, ...patch } : t)),
      },
    }));
  };

  const handleExportVideo = async (overrideMode?: ExportModePresetId) => {
    if (!viewportRef.current) return;
    const ready = compiled ?? compileSoundtrack(project);
    if (!ready.validation.canExport) {
      setExportErrorInfo({
        state: 'critical_error',
        code: 'VALIDATION_FAILED',
        message: ready.validation.criticalErrors.map((e) => e.message).join(' '),
      });
      return;
    }

    const chosenMode = overrideMode ?? exportMode;
    const preset =
      UNIVERSAL_EXPORT_PRESETS.find((p) => p.id === chosenMode) ?? UNIVERSAL_EXPORT_PRESETS[1]!;

    setIsPlaying(false);
    audioRef.current?.pause();
    setExportErrorInfo(null);
    setExporting(true);
    setExportProgress({
      state: 'preparing',
      stateLabel: 'Preparando recursos',
      percent: 2,
      message: 'Iniciando Universal Export Engine 2.0…',
      renderedFrames: 0,
      totalFrames: 1,
      currentTimeSec: 0,
      backend: 'webcodecs_mp4',
    });

    try {
      const startSec = exportRange === 'climax' ? Math.max(0, ready.effectiveDurationSec - 26) : 0;
      const endSec = ready.effectiveDurationSec;
      // INF3.0: trabajo gestionado por el Universal Export Manager (Centro de Exportación, cancelación con motivo,
      // retención del workspace por el controlador de navegación mientras exporta).
      const result = await universalExportManager.run(
        {
          ownerId: 'algoAprendiendo',
          projectId: 'algo_aprendiendo',
          productionLabel: 'Algo está aprendiendo a ser humano',
          resolution: preset.resolution,
          aspectRatio: exportAspect,
          fps: preset.defaultFps,
          mode: chosenMode,
          rangeStartSec: startSec,
          rangeEndSec: endSec,
          segmented: exportRange === 'full' && segmentedExport,
        },
        (job) => {
          exportJobRef.current = job;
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
            masterMix: ready.masterMix,
            onProgress: (evt) => {
              job.progress(evt);
              setExportProgress(evt);
              setStatusMessage(evt.message);
            },
            signal: job.signal,
          });
        }
      );
      setExportResult(result);
      setStatusMessage(
        `Video validado (${result.formatLabel} · ${result.width}×${result.height} · ${(result.sizeBytes / (1024 * 1024)).toFixed(2)} MB).`
      );
    } catch (err) {
      if (err instanceof UniversalExportError) {
        setExportErrorInfo(err.info);
        setStatusMessage(err.info.message);
      } else {
        const msg = err instanceof Error ? err.message : 'No se pudo completar la exportación de video.';
        setExportErrorInfo({
          state: 'recoverable_error',
          code: 'UNKNOWN',
          message: msg,
          suggestedRetryPreset: 'rapido',
        });
        setStatusMessage(msg);
      }
    } finally {
      setExporting(false);
      exportJobRef.current = null;
    }
  };

  const handleSaveToUniversalLibrary = () => {
    const ready = compiled ?? compileSoundtrack(project);
    saveAudioLibraryAsset({
      name: `${project.title} — Master Estéreo`,
      category: 'mezcla',
      subcategory: 'Terror Psicológico / Voice Studio V1.0',
      tags: ['algo-esta-aprendiendo', 'elena', 'entidad-01', 'terror', 'espejo-anomalo'],
      durationSec: ready.masterMix.durationSec,
      sampleRate: ready.masterMix.sampleRate,
      channels: 2,
      format: 'wav',
      provenance: 'dialogue_studio',
      subtitleCues: ready.subtitleCues,
      payload: {
        left: ready.masterMix.left,
        right: ready.masterMix.right,
        wavBlob: ready.masterMix.wavBlob,
      },
    });
    setStatusMessage('Producción «Algo está aprendiendo a ser humano» guardada en la Biblioteca Universal.');
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#07090f] text-slate-100">
      <audio ref={audioRef} className="hidden" />
      <audio ref={turnPreviewAudioRef} className="hidden" />

      {/* Top Production Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0d121d] px-3 sm:px-4 py-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver
          </button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold tracking-tight text-white truncate flex items-center gap-2">
              <Film className="h-4 w-4 text-rose-400 shrink-0" />
              <span>Algo está aprendiendo a ser humano</span>
            </h1>
            <p className="text-[11px] text-slate-400 truncate">
              Terror psicológico / Sci-Fi · 78 s · Elena (Human Voice) & ENTIDAD-01 (Creature Engine) · Sin narrador
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onOpenAudioStudio && (
            <>
              <button
                type="button"
                onClick={() => onOpenAudioStudio('voice')}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20 whitespace-nowrap shrink-0"
              >
                <Mic className="h-3.5 w-3.5" />
                Voice Studio
              </button>
              <button
                type="button"
                onClick={() => onOpenAudioStudio('dialogue')}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20 whitespace-nowrap shrink-0"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Dialogue Studio
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setInspectorTab('export')}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 whitespace-nowrap shrink-0"
          >
            <Video className="h-3.5 w-3.5" />
            Exportar Video / ANIMA
          </button>
        </div>
      </header>

      {/* Main Split Stage */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
        {/* Left: 3D Cinema Viewport + Transport & Act Jumps */}
        <div className="lg:col-span-8 flex flex-col min-h-[380px] lg:min-h-0 border-b lg:border-b-0 lg:border-r border-white/10">
          {/* 3D Canvas Container */}
          <div className="relative flex-1 min-h-[280px] sm:min-h-[360px] bg-black overflow-hidden">
            <AlgoAprendiendoViewport
              ref={viewportRef}
              project={project}
              timeSec={timeSec}
              isPlaying={isPlaying}
              visemeMap={compiled?.visemeMap ?? {}}
              scheduledDialogues={compiled?.schedulePlan.entries}
              effectiveDurationSec={effectiveDurationSec}
              onFrameEvaluated={setSceneState}
              onAdvanceTime={handleAdvanceTime}
            />

            {/* Letterbox bars */}
            {project.letterboxEnabled && (
              <>
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[7%] bg-black" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[7%] bg-black" />
              </>
            )}

            {/* Ending title card overlay on black */}
            {sceneState && sceneState.lighting.titleCardAlpha > 0.02 && (
              <div
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6"
                style={{ opacity: sceneState.lighting.titleCardAlpha }}
              >
                <div className="text-xl sm:text-3xl font-semibold tracking-wide text-white">
                  Algo está aprendiendo a ser humano
                </div>
                <div className="mt-2 text-[11px] uppercase tracking-[0.26em] text-slate-400">
                  Pedro Unified Studio · Voice Studio V1.0
                </div>
              </div>
            )}

            {/* Clean Subtitle Overlay */}
            {sceneState?.activeSubtitle && (
              <div className="pointer-events-none absolute inset-x-4 bottom-[10%] flex justify-center">
                <div className="max-w-xl rounded-md bg-black/82 border border-white/10 px-3.5 py-1.5 text-center shadow-lg">
                  <span
                    className={`text-xs sm:text-sm font-semibold ${
                      sceneState.activeSubtitle.characterId === 'entidad-01'
                        ? 'text-rose-300'
                        : 'text-white'
                    }`}
                  >
                    {sceneState.activeSubtitle.speaker}:{' '}
                  </span>
                  <span className="text-xs sm:text-sm text-slate-100">
                    {sceneState.activeSubtitle.text}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Transport Controls & Act Quick Jumps */}
          <div className="border-t border-white/10 bg-[#0d121d] p-3 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Pausar' : 'Reproducir'}
              </button>

              <input
                aria-label="Línea de tiempo del cortometraje"
                type="range"
                min={0}
                max={effectiveDurationSec}
                step={0.1}
                value={timeSec}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="flex-1 min-w-[140px] accent-rose-500"
              />

              <span className="font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                {timeSec.toFixed(1)}s / {effectiveDurationSec.toFixed(0)}s
              </span>

              <button
                type="button"
                onClick={() =>
                  setProject((p) => ({
                    ...p,
                    cameraMode: p.cameraMode === 'director' ? 'free' : 'director',
                  }))
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  project.cameraMode === 'free'
                    ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                {project.cameraMode === 'director' ? 'Cámara Director' : 'Cámara Libre'}
              </button>

              <button
                type="button"
                onClick={() => setProject((p) => ({ ...p, subtitlesEnabled: !p.subtitlesEnabled }))}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  project.subtitlesEnabled
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                    : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                <Subtitles className="h-3.5 w-3.5" />
                Subtítulos
              </button>
            </div>

            {/* 4 Acts + Climax Mirror Jump */}
            <div className="flex flex-wrap items-center gap-1.5">
              {ALGO_APRENDIENDO_ACTS.map((act) => {
                const isCur = timeSec >= act.startSec && timeSec < act.endSec;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => handleSeek(act.startSec + 0.2)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                      isCur
                        ? 'bg-rose-500/25 border border-rose-400/60 text-rose-100'
                        : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {act.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleSeek(62.4)}
                className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                <Eye className="h-3 w-3" />
                Ir al Espejo Anómalo (62s)
              </button>
            </div>
          </div>
        </div>

        {/* Right: Editable Script / Atmosphere & Mirror / Export Inspector */}
        <aside className="lg:col-span-4 flex flex-col min-h-0 bg-[#0d121d]">
          <div className="grid grid-cols-3 border-b border-white/10 p-1.5 gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setInspectorTab('script')}
              className={`rounded-md py-1.5 text-xs font-semibold transition ${
                inspectorTab === 'script'
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              Guion y Voces
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('atmosphere')}
              className={`rounded-md py-1.5 text-xs font-semibold transition ${
                inspectorTab === 'atmosphere'
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              Atmósfera y Espejo
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('export')}
              className={`rounded-md py-1.5 text-xs font-semibold transition ${
                inspectorTab === 'export'
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              Exportar
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 pb-20 lg:pb-3.5 space-y-3">
            <div className="rounded-lg border border-white/10 bg-[#080c14] px-3 py-2 text-[11px] text-slate-300">
              {statusMessage}
            </div>

            {inspectorTab === 'script' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    10 Intervenciones (Elena + ENTIDAD-01)
                  </span>
                  <button
                    type="button"
                    onClick={() => compileSoundtrack(project)}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Recompilar Audio
                  </button>
                </div>

                {project.dialogueScript.turns.map((turn, idx) => {
                  const renderedTurn = compiled?.turns[idx];
                  const isEntity = turn.characterId === 'entidad-01';
                  return (
                    <div
                      key={turn.id}
                      className={`rounded-lg border p-2.5 space-y-2 ${
                        isEntity
                          ? 'border-rose-500/30 bg-rose-950/15'
                          : 'border-white/10 bg-[#080c14]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSeek((renderedTurn?.startSec ?? 0) + 0.05)}
                          className="text-left text-xs font-semibold text-white hover:text-amber-300 truncate"
                        >
                          #{idx + 1} · {turn.characterName} ·{' '}
                          <span className="font-mono text-[11px] text-slate-400">
                            {(renderedTurn?.startSec ?? turn.startSecOverride ?? 0).toFixed(1)}s
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          {renderedTurn && (
                            <>
                              <button
                                type="button"
                                aria-label={`Escuchar línea ${idx + 1}`}
                                onClick={() => {
                                  const u = URL.createObjectURL(renderedTurn.wavBlob);
                                  if (turnPreviewAudioRef.current) {
                                    turnPreviewAudioRef.current.src = u;
                                    turnPreviewAudioRef.current.play().catch(() => {});
                                    turnPreviewAudioRef.current.onended = () => URL.revokeObjectURL(u);
                                  }
                                }}
                                className="inline-flex items-center justify-center rounded p-1 pointer-coarse:min-w-9 text-slate-300 hover:bg-amber-500/20 hover:text-amber-300"
                              >
                                <Play className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Descargar WAV línea ${idx + 1}`}
                                onClick={() =>
                                  downloadAudioBlob(
                                    renderedTurn.wavBlob,
                                    `algo_aprendiendo_L${String(idx + 1).padStart(2, '0')}_${turn.characterId}.wav`
                                  )
                                }
                                className="inline-flex items-center justify-center rounded p-1 pointer-coarse:min-w-9 text-slate-300 hover:bg-sky-500/20 hover:text-sky-300"
                              >
                                <Download className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <input
                        type="text"
                        aria-label={`Texto intervención ${idx + 1}`}
                        value={turn.text}
                        onChange={(e) => handleUpdateTurn(turn.id, { text: e.target.value })}
                        className="w-full rounded border border-white/10 bg-[#0d121d] px-2 py-1 text-xs text-white"
                      />

                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label={`Voz intervención ${idx + 1}`}
                          value={turn.profileId}
                          onChange={(e) => handleUpdateTurn(turn.id, { profileId: e.target.value })}
                          className="rounded border border-white/10 bg-[#0d121d] px-1.5 py-1 text-[11px] text-slate-200"
                        >
                          {voiceProfiles.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.creaturePresetCode ?? p.name}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`Emoción intervención ${idx + 1}`}
                          value={turn.emotion}
                          onChange={(e) =>
                            handleUpdateTurn(turn.id, { emotion: e.target.value as VoiceEmotionId })
                          }
                          className="rounded border border-white/10 bg-[#0d121d] px-1.5 py-1 text-[11px] text-slate-200"
                        >
                          <optgroup label="Humanas">
                            {HUMAN_VOICE_EMOTIONS.map((em) => (
                              <option key={em.id} value={em.id}>
                                {em.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Criatura">
                            {CREATURE_VOICE_EMOTIONS.map((em) => (
                              <option key={em.id} value={em.id}>
                                {em.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Legado">
                            {legacyEmotions.map((em) => (
                              <option key={em.id} value={em.id}>
                                {em.label}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {inspectorTab === 'atmosphere' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-white/10 bg-[#080c14] p-3 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-rose-400" />
                    Motor de Reflejo Anómalo 3D
                  </h3>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                    <div className="rounded bg-black/40 p-2">
                      <div className="text-slate-400">Desacoplamiento</div>
                      <div className="text-rose-300">
                        {Math.round((sceneState?.reflection.decoupleWeight ?? 0) * 100)}%
                      </div>
                    </div>
                    <div className="rounded bg-black/40 p-2">
                      <div className="text-slate-400">Sonrisa anómala</div>
                      <div className="text-amber-300">
                        {Math.round((sceneState?.reflection.anomalousSmileWeight ?? 0) * 100)}%
                      </div>
                    </div>
                    <div className="rounded bg-black/40 p-2">
                      <div className="text-slate-400">Separación real</div>
                      <div className="text-white">
                        {(sceneState?.reflection.distanceDeltaMeters ?? 0).toFixed(2)} m
                      </div>
                    </div>
                    <div className="rounded bg-black/40 p-2">
                      <div className="text-slate-400">Miedo Elena</div>
                      <div className="text-sky-300">
                        {Math.round((sceneState?.elena.fearLevel ?? 0) * 100)}%
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Estado actual: <strong className="text-slate-200">{sceneState?.reflection.statusLabel ?? 'Sincronizado'}</strong>
                  </p>
                  <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer pt-1">
                    <span>Activar reflejo anómalo independiente</span>
                    <input
                      type="checkbox"
                      checked={project.enableAnomalousReflection}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, enableAnomalousReflection: e.target.checked }))
                      }
                      className="h-4 w-4 accent-rose-500"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#080c14] p-3 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Sliders className="h-3.5 w-3.5 text-amber-400" />
                    Iluminación de Terror y Parpadeo
                  </h3>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Preset de iluminación</span>
                    <select
                      value={project.lightingOverride}
                      onChange={(e) =>
                        setProject((p) => ({
                          ...p,
                          lightingOverride: e.target.value as HorrorLightingPresetId | 'auto',
                        }))
                      }
                      className="w-full rounded border border-white/10 bg-[#0d121d] px-2 py-1.5 text-xs text-white"
                    >
                      <option value="auto">Automático por acto (cinematográfico)</option>
                      {HORROR_LIGHTING_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                    <span>Parpadeo eléctrico en el pasillo</span>
                    <input
                      type="checkbox"
                      checked={project.enableFlicker}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, enableFlicker: e.target.checked }))
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                    <span>Bandas cinematográficas (Letterbox)</span>
                    <input
                      type="checkbox"
                      checked={project.letterboxEnabled}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, letterboxEnabled: e.target.checked }))
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                </div>
              </div>
            )}

            {inspectorTab === 'export' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-white/10 bg-[#080c14] p-3 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Universal Export Engine 2.0 (Audio Estéreo + Subtítulos)
                  </h3>

                  {compiled && (
                    <div
                      className={`rounded-lg border px-2.5 py-2 text-[11px] flex items-start gap-2 ${
                        compiled.validation.canExport
                          ? 'border-emerald-500/30 bg-emerald-950/25 text-emerald-200'
                          : 'border-rose-500/40 bg-rose-950/35 text-rose-200'
                      }`}
                    >
                      {compiled.validation.canExport ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                      )}
                      <span>{compiled.validation.summary}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-1.5">
                    {UNIVERSAL_EXPORT_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setExportMode(preset.id)}
                        className={`rounded-md py-1.5 px-1 text-[11px] font-semibold transition ${
                          exportMode === preset.id
                            ? 'bg-rose-500 text-white'
                            : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {preset.shortLabel}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <select
                      aria-label="Tramo a exportar"
                      value={exportRange}
                      onChange={(e) => setExportRange(e.target.value as 'full' | 'climax')}
                      className="rounded border border-white/10 bg-[#0d121d] px-2 py-1.5 text-xs text-white"
                    >
                      <option value="climax">Clímax espejo (26 s)</option>
                      <option value="full">Corto completo ({effectiveDurationSec.toFixed(0)} s)</option>
                    </select>
                    <select
                      aria-label="Relación de aspecto"
                      value={exportAspect}
                      onChange={(e) => setExportAspect(e.target.value as ExportAspectRatioId)}
                      className="rounded border border-white/10 bg-[#0d121d] px-2 py-1.5 text-xs text-white"
                    >
                      <option value="16:9">16:9 Horizontal</option>
                      <option value="9:16">9:16 Vertical</option>
                      <option value="1:1">1:1 Cuadrado</option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={segmentedExport}
                      onChange={(e) => setSegmentedExport(e.target.checked)}
                      className="accent-rose-500"
                    />
                    <span>Activar exportación segmentada en corto completo</span>
                  </label>

                  {exporting && exportProgress ? (
                    <div className="space-y-2">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-rose-200 font-semibold">{exportProgress.stateLabel}</span>
                        <span className="font-mono text-rose-300">{exportProgress.percent}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-rose-500 transition-all"
                          style={{ width: `${exportProgress.percent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-300">{exportProgress.message}</p>
                      <button
                        type="button"
                        onClick={() => exportJobRef.current?.cancel('Cancelado por el usuario')}
                        className="w-full rounded-lg border border-rose-500/50 py-1.5 text-xs font-semibold text-rose-200"
                      >
                        Cancelar exportación
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleExportVideo()}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400"
                    >
                      <Video className="h-4 w-4" />
                      Exportar y Validar Video
                    </button>
                  )}

                  {exportErrorInfo && (
                    <div className="rounded-lg border border-rose-500/40 bg-rose-950/35 p-2.5 text-[11px] text-rose-200 space-y-2">
                      <p>{exportErrorInfo.message}</p>
                      {exportErrorInfo.state === 'recoverable_error' &&
                        exportErrorInfo.suggestedRetryPreset && (
                          <button
                            type="button"
                            onClick={() => {
                              setExportMode(exportErrorInfo.suggestedRetryPreset!);
                              void handleExportVideo(exportErrorInfo.suggestedRetryPreset);
                            }}
                            className="w-full rounded bg-amber-500/20 border border-amber-400/50 py-1.5 text-xs font-semibold text-amber-200"
                          >
                            Reintentar en Modo rápido (480p)
                          </button>
                        )}
                    </div>
                  )}

                  {exportResult && (
                    <UniversalExportResultPanel
                      result={exportResult}
                      onDeleted={() => setExportResult(null)}
                    />
                  )}
                </div>

                <div className="rounded-xl border border-white/10 bg-[#080c14] p-3 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Audio, Subtítulos y ANIMA 3D Studio
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      const ready = compiled ?? compileSoundtrack(project);
                      downloadAudioBlob(ready.masterMix.wavBlob, 'algo_esta_aprendiendo_master_estereo.wav');
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5 text-amber-400" />
                    Descargar Master WAV Estéreo (24 kHz)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ready = compiled ?? compileSoundtrack(project);
                      const srt = buildAlgoAprendiendoSrt(ready.subtitleCues);
                      downloadAudioBlob(
                        new Blob([srt], { type: 'text/plain;charset=utf-8' }),
                        'algo_esta_aprendiendo_subtitulos.srt'
                      );
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
                  >
                    <Subtitles className="h-3.5 w-3.5 text-violet-400" />
                    Exportar Subtítulos SRT
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const url = viewportRef.current?.capturePngDataUrl();
                      if (!url) return;
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `algo_aprendiendo_${Math.round(timeSec)}s.png`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
                  >
                    <Camera className="h-3.5 w-3.5 text-sky-400" />
                    Capturar Fotograma PNG
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveToUniversalLibrary}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Guardar en Biblioteca Universal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ready = compiled ?? compileSoundtrack(project);
                      const bundle = exportAlgoAprendiendoAnimaBundle(project, ready);
                      downloadJsonFile(bundle, 'anima_3d_algo_esta_aprendiendo_humano.json');
                      setStatusMessage('Paquete completo ANIMA 3D Studio exportado (voces, emociones, visemas, espejo y escena).');
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar Paquete ANIMA 3D Studio (.json)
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

export default AlgoAprendiendoWorkspace;
