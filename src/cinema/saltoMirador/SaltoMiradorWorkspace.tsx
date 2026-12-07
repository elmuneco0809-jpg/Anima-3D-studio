/**
 * SALTO EN EL MIRADOR — Estudio Interactivo del Episodio de 1 Minuto (60 s)
 * Pedro Unified Studio · Humanos Estilizados + 8 Acciones Complejas (Parkour · Escalada · IK · Expresiones)
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Download,
  Film,
  Pause,
  Play,
  RefreshCw,
  Save,
  ShieldAlert,
  Sliders,
  Sparkles,
  Subtitles,
  Sun,
  Video,
} from 'lucide-react';
import {
  VOICE_EMOTIONS,
  getAllVoiceProfiles,
  type VoiceEmotionId,
} from '../../audio/voiceEngine';
import {
  downloadAudioBlob,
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
  SALTO_MIRADOR_ACTS,
  SALTO_MIRADOR_DURATION_SEC,
  buildSaltoMiradorSrt,
  createDefaultSaltoMiradorProject,
  renderSaltoMiradorMasterAudio,
  type EvaluatedSaltoMiradorScene,
  type RenderedSaltoMiradorAudio,
  type SaltoMiradorProject,
} from './saltoMiradorTimeline';
import {
  SaltoMiradorViewport,
  type SaltoMiradorViewportHandle,
} from './SaltoMiradorViewport';

export interface SaltoMiradorWorkspaceProps {
  onBack: () => void;
  onOpenHumanStudio?: () => void;
  initialTimeSec?: number;
}

const QUICK_ACTION_BOOKMARKS: readonly { label: string; timeSec: number; badge: string }[] = [
  { label: 'Salto Parkour', timeSec: 6.9, badge: 'Vault' },
  { label: 'Elena Sorpresa/Alegre', timeSec: 12.2, badge: 'Rostro' },
  { label: 'Escalar Bloque', timeSec: 18.2, badge: 'IK' },
  { label: 'Inspección Rodilla', timeSec: 24.0, badge: 'Rodilla' },
  { label: 'Empuje Doble', timeSec: 32.5, badge: 'Fuerza' },
  { label: 'Lanzar y Atrapar', timeSec: 40.3, badge: 'Salto IK' },
  { label: 'Faro + Choca 5', timeSec: 52.5, badge: '^ ^' },
];

export const SaltoMiradorWorkspace: React.FC<SaltoMiradorWorkspaceProps> = ({
  onBack,
  onOpenHumanStudio,
  initialTimeSec = 0,
}) => {
  const [project, setProject] = useState<SaltoMiradorProject>(() =>
    createDefaultSaltoMiradorProject()
  );
  const [compiled, setCompiled] = useState<RenderedSaltoMiradorAudio | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [timeSec, setTimeSec] = useState<number>(() =>
    Math.max(0, Math.min(SALTO_MIRADOR_DURATION_SEC, initialTimeSec))
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'script' | 'scene' | 'export'>('script');
  const [sceneState, setSceneState] = useState<EvaluatedSaltoMiradorScene | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Episodio listo (60 s · Humanos Estilizados · Elena y Daniel en la terraza del Mirador).'
  );

  // Universal Export Engine 2.0 + IndexedDB recovery
  const [exportMode, setExportMode] = useState<ExportModePresetId>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 480 ? 'rapido' : 'equilibrado'
  );
  const [exportAspect, setExportAspect] = useState<ExportAspectRatioId>('16:9');
  const [exportRange, setExportRange] = useState<'full' | 'climax'>('full');
  const [segmentedExport, setSegmentedExport] = useState<boolean>(true);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<UniversalExportProgressEvent | null>(null);
  const [exportErrorInfo, setExportErrorInfo] = useState<ExportErrorInfo | null>(null);
  const [exportResult, setExportResult] = useState<UniversalExportResult | null>(null);

  const viewportRef = useRef<SaltoMiradorViewportHandle | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const exportJobRef = useRef<ExportJobHandle | null>(null);

  const effectiveDurationSec = compiled?.effectiveDurationSec ?? project.durationSec;
  const voiceProfiles = useMemo(() => getAllVoiceProfiles(), []);
  const emotionOptions = useMemo(
    () => VOICE_EMOTIONS.filter((e) => e.domain === 'human' || e.domain === 'legacy'),
    []
  );

  useEffect(() => {
    let active = true;
    void listPersistedExportMetadata('prod_salto_mirador')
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

  const compileSoundtrack = useCallback((targetProject: SaltoMiradorProject) => {
    const out = renderSaltoMiradorMasterAudio(targetProject);
    setCompiled(out);
    const url = URL.createObjectURL(out.masterMix.wavBlob);
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setStatusMessage(
      `Mezcla maestra lista (${out.turns.length} diálogos sin solapamientos · ${out.masterMix.durationSec.toFixed(0)} s · Salto en el Mirador).`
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
    patch: Partial<SaltoMiradorProject['dialogueScript']['turns'][number]>
  ) => {
    setProject((prev) => ({
      ...prev,
      dialogueScript: {
        ...prev.dialogueScript,
        turns: prev.dialogueScript.turns.map((t) => (t.id === turnId ? { ...t, ...patch } : t)),
      },
    }));
  };

  const handleDownloadMasterWav = () => {
    const active = compiled ?? compileSoundtrack(project);
    downloadAudioBlob(active.masterMix.wavBlob, 'salto_en_el_mirador_master.wav');
    setStatusMessage('Audio maestro WAV descargado.');
  };

  const handleSaveToAudioLibrary = () => {
    const active = compiled ?? compileSoundtrack(project);
    saveAudioLibraryAsset({
      name: 'Salto en el Mirador — Master 60s',
      category: 'mezcla',
      subcategory: 'Episodio 1 min · Animaciones Complejas',
      tags: ['salto-mirador', 'elena', 'daniel', 'parkour', 'estilizado'],
      durationSec: active.masterMix.durationSec,
      sampleRate: active.masterMix.sampleRate,
      channels: 2,
      format: 'wav',
      provenance: 'dialogue_studio',
      subtitleCues: active.subtitles,
      payload: {
        left: active.masterMix.left,
        right: active.masterMix.right,
        wavBlob: active.masterMix.wavBlob,
      },
    });
    setStatusMessage('Mezcla maestra guardada en la Biblioteca de Audio.');
  };

  const handleDownloadSrt = () => {
    const active = compiled ?? compileSoundtrack(project);
    const srt = buildSaltoMiradorSrt(active.subtitles);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'salto_en_el_mirador.srt';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage('Subtítulos .SRT descargados.');
  };

  const handleCapturePng = () => {
    const dataUrl = viewportRef.current?.capturePngDataUrl();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `salto_mirador_${timeSec.toFixed(1)}s.png`;
    a.click();
    setStatusMessage('Fotograma PNG capturado.');
  };

  const handleExportVideo = async () => {
    if (!viewportRef.current || exporting) return;
    const active = compiled ?? compileSoundtrack(project);
    if (!active.validation.canExport) {
      setStatusMessage('Corrige los errores de validación de audio/diálogos antes de exportar.');
      return;
    }

    setExporting(true);
    setExportErrorInfo(null);
    setExportProgress(null);
    setIsPlaying(false);
    audioRef.current?.pause();

    const preset =
      UNIVERSAL_EXPORT_PRESETS.find((p) => p.id === exportMode) ?? UNIVERSAL_EXPORT_PRESETS[1]!;
    const startSec = exportRange === 'climax' ? 36.0 : 0;
    const endSec = active.effectiveDurationSec;

    try {
      // INF3.0: trabajo gestionado por el Universal Export Manager (Centro de Exportación, cancelación con motivo,
      // retención del workspace por el controlador de navegación mientras exporta).
      const result = await universalExportManager.run(
        {
          ownerId: 'saltoMirador',
          projectId: 'salto_mirador',
          productionLabel: 'Salto en el Mirador',
          resolution: preset.resolution,
          aspectRatio: exportAspect,
          fps: preset.defaultFps,
          mode: exportMode,
          rangeStartSec: startSec,
          rangeEndSec: endSec,
          segmented: segmentedExport,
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
            mode: exportMode,
            resolution: preset.resolution,
            aspectRatio: exportAspect,
            segmented: segmentedExport,
            masterMix: active.masterMix,
            onProgress: (ev) => {
              setExportProgress(ev);
              job.progress(ev);
            },
            signal: job.signal,
          });
        }
      );
      setExportResult(result);
      setStatusMessage(
        `Video «Salto en el Mirador» exportado y verificado (${(result.sizeBytes / (1024 * 1024)).toFixed(2)} MB · ${result.formatLabel}).`
      );
    } catch (err) {
      if (err instanceof UniversalExportError) {
        setExportErrorInfo(err.info);
        setStatusMessage(err.info.message);
      } else {
        const msg = err instanceof Error ? err.message : 'Error al exportar video.';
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

  return (
    <div
      data-testid="salto-mirador-workspace"
      className="fixed inset-0 z-30 flex flex-col bg-slate-950 text-slate-100"
    >
      <audio ref={audioRef} className="hidden" />

      {/* Top Cinema Production Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/95 px-3 py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              audioRef.current?.pause();
              setIsPlaying(false);
              onBack();
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:border-amber-500/60"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
              <h1 className="truncate text-sm font-bold text-white">
                Salto en el Mirador · 60 s
              </h1>
              <span className="hidden sm:inline-flex items-center rounded-md border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                Animaciones Complejas + Humanos Rediseñados
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              {sceneState?.act.label ?? SALTO_MIRADOR_ACTS[0]!.label} ·{' '}
              {sceneState?.shot.label ?? 'Terraza del Mirador'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenHumanStudio && (
            <button
              type="button"
              onClick={() => {
                audioRef.current?.pause();
                setIsPlaying(false);
                onOpenHumanStudio();
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-2.5 text-[11px] font-bold text-violet-200 hover:bg-violet-500/25"
            >
              <span>Editar Humanos</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCapturePng}
            aria-label="Capturar PNG"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-[11px] font-semibold text-slate-200 hover:border-slate-600"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden md:inline">PNG</span>
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('export')}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Video className="h-3.5 w-3.5" />
            <span>Exportar Video</span>
          </button>
        </div>
      </header>

      {/* Main Split Stage + Studio Inspector */}
      <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
        {/* Left/Top: 3D Stage + Scrubber + Complex Action Bookmarks */}
        <div className="flex flex-1 flex-col min-w-0 min-h-0">
          <div className="relative flex-1 min-h-[260px] bg-[#e8b896]">
            <SaltoMiradorViewport
              ref={viewportRef}
              project={project}
              timeSec={timeSec}
              isPlaying={isPlaying}
              visemeMap={compiled?.visemeMap ?? {}}
              scheduledDialogues={compiled?.turns}
              effectiveDurationSec={effectiveDurationSec}
              onFrameEvaluated={setSceneState}
              onAdvanceTime={handleAdvanceTime}
            />

            {/* Clean On-Screen Subtitle Overlay (no backdrop-blur over WebGL!) */}
            {sceneState?.activeSubtitle && (
              <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center">
                <div className="max-w-2xl rounded-xl border border-slate-700/80 bg-slate-950/90 px-4 py-2 text-center shadow-xl">
                  <span
                    className={`mr-1.5 text-xs font-extrabold uppercase tracking-wide ${
                      sceneState.activeSubtitle.characterId === 'elena-adult-f'
                        ? 'text-fuchsia-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {sceneState.activeSubtitle.speaker}:
                  </span>
                  <span className="text-sm font-medium text-white">
                    {sceneState.activeSubtitle.text}
                  </span>
                </div>
              </div>
            )}

            {/* Finale Title Card Overlay */}
            {sceneState && sceneState.titleCardAlpha > 0.05 && (
              <div
                style={{ opacity: sceneState.titleCardAlpha }}
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 text-center px-6"
              >
                <div className="text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
                  Pedro Unified Studio
                </div>
                <div className="mt-2 text-3xl sm:text-5xl font-black tracking-tight text-white">
                  SALTO EN EL MIRADOR
                </div>
                <div className="mt-2 text-xs sm:text-sm text-slate-300">
                  Humanos Estilizados · Parkour · Escalada · IK · Expresiones Avanzadas
                </div>
              </div>
            )}
          </div>

          {/* Playback & Complex-Action Bookmark Strip */}
          <div className="border-t border-slate-800 bg-slate-950 px-3 py-2.5 space-y-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                data-testid="salto-mirador-play-toggle"
                onClick={handleTogglePlay}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400"
                aria-label={isPlaying ? 'Pausar episodio' : 'Reproducir episodio'}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
              </button>

              <div className="flex-1 space-y-1">
                <input
                  type="range"
                  aria-label="Línea de tiempo Salto en el Mirador"
                  min={0}
                  max={effectiveDurationSec}
                  step={0.05}
                  value={timeSec}
                  onChange={(e) => handleSeek(parseFloat(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>{timeSec.toFixed(1)} s</span>
                  <span className="truncate px-2 text-amber-300">
                    Elena: {sceneState?.elena.activeAction ?? 'idle'} · Daniel:{' '}
                    {sceneState?.daniel.activeAction ?? 'idle'}
                  </span>
                  <span>{effectiveDurationSec.toFixed(1)} s</span>
                </div>
              </div>
            </div>

            {/* Direct Jump Buttons for Complex Animations */}
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_ACTION_BOOKMARKS.map((bm) => (
                <button
                  key={bm.label}
                  type="button"
                  onClick={() => handleSeek(bm.timeSec)}
                  className={`rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                    Math.abs(timeSec - bm.timeSec) < 2.2
                      ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-amber-500/50'
                  }`}
                >
                  {bm.label} <span className="text-[9px] text-amber-400/90">· {bm.badge}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side Studio Panel: Guion / Escena / Exportar */}
        <aside className="flex w-full lg:w-[370px] shrink-0 flex-col border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-950 overflow-hidden">
          <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-900/70 p-1 gap-1">
            {(
              [
                ['script', 'Guion y Voces', Subtitles],
                ['scene', 'Escena', Sliders],
                ['export', 'Exportar', Film],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setInspectorTab(id)}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                  inspectorTab === id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {inspectorTab === 'script' && (
              <>
                {/* 4 Acts Overview */}
                <div className="grid grid-cols-2 gap-1.5">
                  {SALTO_MIRADOR_ACTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => handleSeek(a.startSec + 0.2)}
                      className={`rounded-xl border p-2 text-left transition-colors ${
                        sceneState?.act.id === a.id
                          ? 'border-amber-500 bg-amber-500/15'
                          : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-white">{a.label}</div>
                      <div className="text-[10px] font-mono text-amber-300">
                        {a.startSec.toFixed(0)}s – {a.endSec.toFixed(0)}s
                      </div>
                    </button>
                  ))}
                </div>

                {/* Audio Master Validation + Controls */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">Dialogue Engine 2.1</span>
                    {compiled?.validation.canExport ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> 0 solapamientos
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400">
                        <ShieldAlert className="h-3.5 w-3.5" /> Revisar mezcla
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => compileSoundtrack(project)}
                      className="inline-flex min-h-[32px] items-center justify-center gap-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-[10.5px] font-bold text-amber-200"
                    >
                      <RefreshCw className="h-3 w-3" /> Recalcular
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMasterWav}
                      className="inline-flex min-h-[32px] items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 text-[10.5px] font-semibold text-slate-200"
                    >
                      <Download className="h-3 w-3" /> WAV
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSrt}
                      className="inline-flex min-h-[32px] items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 text-[10.5px] font-semibold text-slate-200"
                    >
                      <Subtitles className="h-3 w-3" /> SRT
                    </button>
                  </div>
                </div>

                {/* Editable 8 Dialogue Turns */}
                <div className="space-y-2">
                  {project.dialogueScript.turns.map((turn, idx) => {
                    const sched = compiled?.turns[idx];
                    return (
                      <div
                        key={turn.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5"
                      >
                        <div className="space-y-1.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleSeek(sched?.startSec ?? turn.startSecOverride ?? 0)}
                            className="font-bold text-amber-300 hover:underline text-left"
                          >
                            #{idx + 1} · {turn.characterName} (
                            {(sched?.startSec ?? turn.startSecOverride ?? 0).toFixed(1)}s)
                          </button>
                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              aria-label={`Voz turno ${idx + 1}`}
                              value={turn.profileId}
                              onChange={(e) => handleUpdateTurn(turn.id, { profileId: e.target.value })}
                              className="w-full min-w-0 truncate rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px]"
                            >
                              {voiceProfiles.map((vp) => (
                                <option key={vp.id} value={vp.id}>
                                  {vp.name}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label={`Emoción turno ${idx + 1}`}
                              value={turn.emotion}
                              onChange={(e) =>
                                handleUpdateTurn(turn.id, { emotion: e.target.value as VoiceEmotionId })
                              }
                              className="w-full min-w-0 truncate rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px]"
                            >
                              {emotionOptions.map((em) => (
                                <option key={em.id} value={em.id}>
                                  {em.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          value={turn.text}
                          onChange={(e) => handleUpdateTurn(turn.id, { text: e.target.value })}
                          className="w-full rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-xs text-slate-100"
                        />
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {inspectorTab === 'scene' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-2.5">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Sun className="h-4 w-4" /> Dirección y Cámara
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setProject((p) => ({ ...p, cameraMode: 'cinematic' }))}
                      className={`min-h-[34px] rounded-lg border text-xs font-bold ${
                        project.cameraMode === 'cinematic'
                          ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                          : 'border-slate-800 bg-slate-950 text-slate-300'
                      }`}
                    >
                      Cámara Cinematográfica
                    </button>
                    <button
                      type="button"
                      onClick={() => setProject((p) => ({ ...p, cameraMode: 'free' }))}
                      className={`min-h-[34px] rounded-lg border text-xs font-bold ${
                        project.cameraMode === 'free'
                          ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                          : 'border-slate-800 bg-slate-950 text-slate-300'
                      }`}
                    >
                      Órbita Libre 3D
                    </button>
                  </div>

                  <label className="flex items-center justify-between text-xs text-slate-200">
                    <span>Subtítulos en pantalla</span>
                    <input
                      type="checkbox"
                      checked={project.subtitlesEnabled}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, subtitlesEnabled: e.target.checked }))
                      }
                      className="accent-amber-500"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-slate-200">
                    <span>Rayos de atardecer dorado</span>
                    <input
                      type="checkbox"
                      checked={project.goldenRaysEnabled}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, goldenRaysEnabled: e.target.checked }))
                      }
                      className="accent-amber-500"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleSaveToAudioLibrary}
                  className="w-full inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 hover:border-amber-500"
                >
                  <Save className="h-3.5 w-3.5" />
                  Guardar Master en Biblioteca de Audio
                </button>
              </div>
            )}

            {inspectorTab === 'export' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-2.5">
                  <div className="text-xs font-bold text-amber-300">
                    Universal Export Engine 2.0 (Audio Estéreo Verificado)
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {UNIVERSAL_EXPORT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setExportMode(p.id)}
                        className={`min-h-[34px] rounded-lg border text-[11px] font-bold ${
                          exportMode === p.id
                            ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                            : 'border-slate-800 bg-slate-950 text-slate-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {(['16:9', '9:16'] as const).map((ar) => (
                      <button
                        key={ar}
                        type="button"
                        onClick={() => setExportAspect(ar)}
                        className={`min-h-[32px] rounded-lg border text-[11px] font-bold ${
                          exportAspect === ar
                            ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                            : 'border-slate-800 bg-slate-950 text-slate-300'
                        }`}
                      >
                        Formato {ar}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExportRange('full')}
                      className={`min-h-[32px] rounded-lg border text-[11px] font-bold ${
                        exportRange === 'full'
                          ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                          : 'border-slate-800 bg-slate-950 text-slate-300'
                      }`}
                    >
                      Episodio Completo (60s)
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportRange('climax')}
                      className={`min-h-[32px] rounded-lg border text-[11px] font-bold ${
                        exportRange === 'climax'
                          ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                          : 'border-slate-800 bg-slate-950 text-slate-300'
                      }`}
                    >
                      Clímax y Final (36–60s)
                    </button>
                  </div>

                  <label className="flex items-center justify-between text-xs text-slate-300">
                    <span>Exportación segmentada segura</span>
                    <input
                      type="checkbox"
                      checked={segmentedExport}
                      onChange={(e) => setSegmentedExport(e.target.checked)}
                      className="accent-amber-500"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => void handleExportVideo()}
                    className="w-full inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold hover:bg-amber-400 disabled:opacity-50"
                  >
                    <Video className="h-4 w-4" />
                    <span>{exporting ? 'Exportando video...' : 'Exportar Video Real (MP4 / WebM)'}</span>
                  </button>

                  {exporting && (
                    <button
                      type="button"
                      onClick={() => exportJobRef.current?.cancel('Cancelado por el usuario')}
                      className="w-full min-h-[32px] rounded-lg border border-rose-500/50 bg-rose-500/15 text-xs font-bold text-rose-200"
                    >
                      Cancelar exportación
                    </button>
                  )}

                  {exportProgress && (
                    <div className="space-y-1 text-[11px] text-slate-300">
                      <div className="flex justify-between">
                        <span>{exportProgress.stateLabel}</span>
                        <span className="font-mono">{Math.round(exportProgress.percent)}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, exportProgress.percent))}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {exportErrorInfo && (
                    <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 p-2 text-[11px] text-rose-200">
                      {exportErrorInfo.message}
                    </div>
                  )}
                </div>

                {exportResult && <UniversalExportResultPanel result={exportResult} />}
              </div>
            )}
          </div>

          <div className="border-t border-slate-800 bg-slate-900/60 px-3 py-2 text-[10.5px] text-slate-400 truncate">
            {statusMessage}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default SaltoMiradorWorkspace;
