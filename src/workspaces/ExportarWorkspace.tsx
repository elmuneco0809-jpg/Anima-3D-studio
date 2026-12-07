import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Captions,
  CheckCircle2,
  Cpu,
  Cuboid,
  Download,
  FileJson,
  Film,
  HardDrive,
  Layers,
  Package,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Video,
} from 'lucide-react';
import type { StudioEngineId } from '../app/navigation';
import type { ViewerSection } from '../components/PedroViewport';
import {
  captureActiveCanvasPng,
  collectRealDiagnostics,
  ENGINE_CAPABILITIES,
  type EngineDiagnosticsSnapshot,
} from '../engines/engineAdapters';
import type { StudioProjectRecord } from '../projects/projectManager';
import { detectUniversalExportCapabilities } from '../export/universalExportEngine';
import {
  deleteMultiplePersistedExports,
  deletePersistedExport,
  formatBytesHuman,
  formatExportDateHuman,
  getExportStorageSummary,
  listPersistedExportMetadata,
  loadPersistedExportById,
  revokeExportObjectUrl,
  type ExportStorageSummary,
  type PersistedExportMetadata,
} from '../export/exportPersistence';
import type {
  ExportCapabilitiesReport,
  UniversalExportResult,
} from '../export/universalExportTypes';
import { UniversalExportResultPanel } from '../export/UniversalExportResultPanel';
import { ExportJobsPanel } from '../export/ExportJobsPanel';

export interface ExportarWorkspaceProps {
  isDesktop: boolean;
  activeSection: ViewerSection;
  activeEngine: StudioEngineId;
  activeProject: StudioProjectRecord | null;
  glbFileName: string | null;
  videoIsExporting: boolean;
  videoExportProgress: number;
  onStartVideoExport: () => void;
  onCancelVideoExport: () => void;
  onOpenFinishedCatalog: () => void;
  onExportActiveProjectJson: () => void;
  onExportVideoScriptJson: () => void;
  onExportAnimaBundle: () => void;
  /** INF3.0: volver a la producción dueña de un trabajo de exportación (revela el workspace retenido). */
  onOpenExportOwner?: (ownerId: string) => void;
  onOpenSubtitlesExport: () => void;
  onOpenVideoStudio: () => void;
  onOpenActionCinema?: () => void;
}

export default function ExportarWorkspace({
  isDesktop,
  activeSection,
  activeEngine,
  activeProject,
  glbFileName,
  videoIsExporting,
  videoExportProgress,
  onStartVideoExport,
  onCancelVideoExport,
  onOpenFinishedCatalog,
  onExportActiveProjectJson,
  onExportVideoScriptJson,
  onExportAnimaBundle,
  onOpenExportOwner,
  onOpenSubtitlesExport,
  onOpenVideoStudio,
  onOpenActionCinema,
}: ExportarWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<'salidas' | 'diagnostico'>('salidas');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [measuredFps, setMeasuredFps] = useState<number | null>(null);
  const [diagnostics, setDiagnostics] = useState<EngineDiagnosticsSnapshot>(() =>
    collectRealDiagnostics(activeSection, null)
  );
  const [exportCaps, setExportCaps] = useState<ExportCapabilitiesReport | null>(null);
  const [storageSummary, setStorageSummary] = useState<ExportStorageSummary>({
    savedCount: 0,
    savedTotalBytes: 0,
    browserUsageMb: null,
    browserQuotaMb: null,
    quotaSupported: false,
  });
  const [savedMetas, setSavedMetas] = useState<PersistedExportMetadata[]>([]);
  const [selectedSavedId, setSelectedSavedId] = useState<string | null>(null);
  const [hydratedSaved, setHydratedSaved] = useState<UniversalExportResult | null>(null);
  const [hydratingSaved, setHydratingSaved] = useState(false);
  const [confirmCleanupOld, setConfirmCleanupOld] = useState(false);
  const activeUrlRef = useRef<string | null>(null);

  const replaceHydratedResult = (next: UniversalExportResult | null) => {
    const prevUrl = activeUrlRef.current;
    if (prevUrl && prevUrl !== next?.objectUrl) {
      revokeExportObjectUrl(prevUrl);
    }
    activeUrlRef.current = next?.objectUrl ?? null;
    setHydratedSaved(next);
  };

  const refreshSavedExports = async () => {
    try {
      const metas = await listPersistedExportMetadata();
      const summary = await getExportStorageSummary(metas);
      setSavedMetas(metas);
      setStorageSummary(summary);
      setSelectedSavedId((prev) =>
        prev && metas.some((i) => i.id === prev) ? prev : metas[0]?.id ?? null
      );
      if (metas.length === 0) {
        replaceHydratedResult(null);
      }
    } catch {
      // ignore IndexedDB errors in private browsing
    }
  };

  // Hydrate ONLY the currently selected video Blob on demand (prevents RAM/ObjectURL leaks)
  useEffect(() => {
    let cancelled = false;
    if (!selectedSavedId) {
      replaceHydratedResult(null);
      return;
    }
    setHydratingSaved(true);
    loadPersistedExportById(selectedSavedId)
      .then((loaded) => {
        if (cancelled) {
          revokeExportObjectUrl(loaded?.objectUrl);
          return;
        }
        replaceHydratedResult(loaded);
      })
      .finally(() => {
        if (!cancelled) setHydratingSaved(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSavedId]);

  useEffect(() => {
    let active = true;
    detectUniversalExportCapabilities()
      .then((caps) => {
        if (active) setExportCaps(caps);
      })
      .catch(() => {});
    void refreshSavedExports();
    return () => {
      active = false;
      revokeExportObjectUrl(activeUrlRef.current);
      activeUrlRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'diagnostico') return;
    let rafId = 0;
    let frames = 0;
    const start = performance.now();
    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - start;
      if (elapsed >= 700) {
        const fps = Math.round((frames * 1000) / elapsed);
        setMeasuredFps(fps);
        setDiagnostics(collectRealDiagnostics(activeSection, fps));
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeTab, activeSection]);

  const engineMeta = ENGINE_CAPABILITIES[activeEngine];

  const handleCaptureImage = () => {
    const dataUrl = captureActiveCanvasPng();
    if (!dataUrl) {
      setStatusMessage({
        type: 'error',
        text: 'No se encontró un lienzo 3D visible para capturar. Abre Taller o Estudio con una escena activa e intenta de nuevo.',
      });
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `pedro3d_captura_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setStatusMessage({
      type: 'success',
      text: 'Captura PNG descargada desde el lienzo activo.',
    });
  };

  return (
    <div
      data-testid="workspace-exportar"
      className={`fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] ${
        isDesktop ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
      } z-30 overflow-y-auto overscroll-contain bg-[#f4f6f9] dark:bg-[#090d14] text-slate-900 dark:text-slate-100`}
    >
      <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-7 space-y-5">
        {/* Header & Sub-tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-orange-600 dark:text-orange-400">
              Área 05 · Centro de Salida
            </p>
            <h1 className="text-xl font-bold tracking-tight">Exportar y Diagnóstico</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Motor activo: {engineMeta.name}
              {activeProject ? ` · Proyecto: ${activeProject.name}` : ''}
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-1 self-start">
            <button
              type="button"
              data-testid="export-tab-salidas"
              onClick={() => setActiveTab('salidas')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'salidas'
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Salidas disponibles
            </button>
            <button
              type="button"
              data-testid="export-tab-diagnostico"
              onClick={() => {
                setActiveTab('diagnostico');
                setDiagnostics(collectRealDiagnostics(activeSection, measuredFps));
              }}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'diagnostico'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Diagnóstico real</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs font-medium ${
              statusMessage.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {activeTab === 'salidas' ? (
          <>
            {/* INF3.0: trabajos centrales (Universal Export Manager): activos + historial */}
            <div className="rounded-2xl border border-slate-700/60 bg-[#0b1220] text-slate-100 p-4">
              <ExportJobsPanel onOpenOwner={onOpenExportOwner} />
            </div>
            {/* Featured Profile: LISTO PARA PUBLICAR */}
            <section className="rounded-2xl border border-orange-500/40 bg-white dark:bg-[#111827] p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Perfil recomendado · LISTO PARA PUBLICAR</span>
                  </div>
                  <h2 className="text-base font-bold">
                    Video vertical 9:16 compatible con iOS, TikTok, Reels y Shorts
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                    Estándar objetivo: MP4 H.264 + AAC 24/30 FPS con faststart y audio sincronizado.
                    Motor real: Universal Export Engine 2.0 usa WebCodecs determinista cuadro a cuadro (MP4/WebM) con respaldo MediaRecorder endurecido, validación real de contenedor y persistencia en IndexedDB.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="export-master-catalog-btn"
                    onClick={onOpenFinishedCatalog}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold"
                  >
                    <Film className="w-4 h-4" aria-hidden="true" />
                    <span>Descargar MP4 / ZIP verificados</span>
                  </button>
                </div>
              </div>

              {videoIsExporting && (
                <div className="rounded-xl bg-slate-100 dark:bg-slate-900 p-3 flex items-center justify-between gap-3">
                  <div className="flex-1 space-y-1">
                    <p className="text-xs font-semibold">
                      Exportando video en curso… {Math.round(videoExportProgress * 100)}%
                    </p>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-orange-500 transition-all"
                        style={{ width: `${Math.round(videoExportProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCancelVideoExport}
                    className="min-h-[38px] px-3 rounded-lg bg-red-600 text-white text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </section>

            {/* Universal Export Engine 2.0 Capabilities & Saved Exports Recovery */}
            <section
              data-testid="universal-export-engine-panel"
              className="rounded-2xl border border-emerald-500/35 bg-white dark:bg-[#111827] p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    <Cpu className="w-4 h-4" aria-hidden="true" />
                    <span>Universal Export Engine 2.0 · Motor Unificado</span>
                  </div>
                  <h2 className="text-base font-bold">
                    Capacidades reales y exportaciones recuperables (IndexedDB)
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                    {exportCaps
                      ? exportCaps.summary
                      : 'Analizando soporte real de WebCodecs (H.264/AAC MP4, VP9/VP8+Opus WebM) y MediaRecorder en este navegador…'}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="refresh-saved-exports-btn"
                  onClick={() => void refreshSavedExports()}
                  className="self-start inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-emerald-500"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Actualizar guardados</span>
                </button>
              </div>

              {exportCaps && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-2.5 border border-slate-200/70 dark:border-slate-800">
                    <p className="text-[10px] text-slate-500">Motor recomendado</p>
                    <p className="font-bold font-mono mt-0.5 text-emerald-600 dark:text-emerald-400">
                      {exportCaps.recommendedBackend}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-2.5 border border-slate-200/70 dark:border-slate-800">
                    <p className="text-[10px] text-slate-500">WebCodecs MP4 / WebM</p>
                    <p className="font-bold mt-0.5">
                      {exportCaps.webCodecsH264Supported ? 'H.264 ✓' : 'H.264 —'} ·{' '}
                      {exportCaps.webCodecsVp9Supported || exportCaps.webCodecsVp8Supported ? 'VP9/8 ✓' : 'VP9/8 —'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-2.5 border border-slate-200/70 dark:border-slate-800">
                    <p className="text-[10px] text-slate-500">Audio WebCodecs</p>
                    <p className="font-bold mt-0.5">
                      {exportCaps.webCodecsAacSupported ? 'AAC ✓' : 'AAC —'} ·{' '}
                      {exportCaps.webCodecsOpusSupported ? 'Opus ✓' : 'Opus —'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-2.5 border border-slate-200/70 dark:border-slate-800">
                    <p className="text-[10px] text-slate-500">Almacenamiento local</p>
                    <p className="font-bold font-mono mt-0.5">
                      {storageSummary.savedCount} video(s) · {formatBytesHuman(storageSummary.savedTotalBytes)}
                    </p>
                    {storageSummary.quotaSupported && (
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Cuota navegador: {storageSummary.browserUsageMb ?? '—'} / {storageSummary.browserQuotaMb} MB
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Transparent Saved Exports Storage Manager */}
              <div className="space-y-3" data-testid="saved-exports-recovery-section">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <HardDrive className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                    <span>
                      Almacenamiento transparente ({storageSummary.savedCount}) — nunca eliminamos tus videos automáticamente
                    </span>
                  </div>

                  {savedMetas.length > 1 && (
                    <div className="flex items-center gap-2">
                      {!confirmCleanupOld ? (
                        <button
                          type="button"
                          data-testid="storage-free-space-btn"
                          onClick={() => setConfirmCleanupOld(true)}
                          className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] font-semibold hover:bg-amber-500/20"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Liberar espacio</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px]">
                          <span className="text-rose-700 dark:text-rose-200 font-medium">
                            ¿Borrar {savedMetas.length - 1} antiguos y conservar el más reciente?
                          </span>
                          <button
                            type="button"
                            data-testid="storage-confirm-cleanup-btn"
                            onClick={async () => {
                              const idsToDelete = savedMetas.slice(1).map((m) => m.id);
                              const removed = await deleteMultiplePersistedExports(idsToDelete);
                              setConfirmCleanupOld(false);
                              await refreshSavedExports();
                              setStatusMessage({
                                type: 'success',
                                text: `Se eliminaron manualmente ${removed} video(s) antiguos del almacenamiento local.`,
                              });
                            }}
                            className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCleanupOld(false)}
                            className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {savedMetas.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3">
                    Todavía no hay videos guardados en almacenamiento local. Exporta cualquier escena o cortometraje y aparecerá aquí automáticamente para previsualizar, descargar, reintentar o compartir sin volver a renderizar.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {/* Metadata-only list (no Blobs loaded until selected) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {savedMetas.map((meta) => {
                        const isSelected = (selectedSavedId ?? savedMetas[0]?.id) === meta.id;
                        return (
                          <div
                            key={meta.id}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                              isSelected
                                ? 'border-emerald-500 bg-emerald-500/10 text-slate-900 dark:text-emerald-100'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedSavedId(meta.id)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="font-semibold truncate">{meta.projectTitle}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {formatBytesHuman(meta.sizeBytes)} · .{meta.extension} · {meta.durationSec.toFixed(1)}s ·{' '}
                                {formatExportDateHuman(meta.createdAt)}
                              </div>
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${meta.fileName}`}
                              onClick={async () => {
                                await deletePersistedExport(meta.id);
                                if (selectedSavedId === meta.id) {
                                  replaceHydratedResult(null);
                                }
                                await refreshSavedExports();
                                setStatusMessage({
                                  type: 'success',
                                  text: `Video «${meta.fileName}» eliminado del almacenamiento local.`,
                                });
                              }}
                              className="shrink-0 inline-flex items-center justify-center min-h-[34px] min-w-[34px] rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20"
                              title={`Eliminar ${meta.fileName}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {hydratingSaved ? (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-4 text-xs text-slate-500 dark:text-slate-400">
                        Cargando vista previa del video seleccionado…
                      </div>
                    ) : hydratedSaved ? (
                      <UniversalExportResultPanel
                        result={hydratedSaved}
                        onDeleted={() => {
                          replaceHydratedResult(null);
                          void refreshSavedExports();
                          setStatusMessage({
                            type: 'success',
                            text: `Video «${hydratedSaved.fileName}» eliminado del almacenamiento local.`,
                          });
                        }}
                      />
                    ) : null}
                  </div>
                )}
              </div>
            </section>

            {/* 8 Export Categories Grid */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pb-6">
              {/* 1. Video Final */}
              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Film className="w-4 h-4 text-orange-500" aria-hidden="true" />
                    <span>1. Video final</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Renderiza la secuencia activa de Video Studio o exporta «El último golpe» (480p/720p/1080p) con panel persistente de vista previa, descarga, compartir y respaldo WAV/PNG compatible con Safari y entornos iframe.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSection !== 'video') {
                        onOpenVideoStudio();
                      } else {
                        onStartVideoExport();
                      }
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-orange-600 text-white text-xs font-semibold transition-colors"
                  >
                    {activeSection === 'video' ? 'Grabar secuencia ahora' : 'Abrir Video Studio'}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenFinishedCatalog}
                    className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                  >
                    Ver maestros MP4
                  </button>
                  {onOpenActionCinema && (
                    <button
                      type="button"
                      data-testid="export-open-ultimo-golpe-btn"
                      onClick={onOpenActionCinema}
                      className="min-h-[40px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                    >
                      Exportar «El último golpe»
                    </button>
                  )}
                </div>
              </article>

              {/* 2. Grabación de escena */}
              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Video className="w-4 h-4 text-sky-500" aria-hidden="true" />
                    <span>2. Grabación de escena</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {engineMeta.supportsCanvasVideoCapture
                      ? `Disponible en ${engineMeta.shortName} mediante captura de lienzo en tiempo real.`
                      : `${engineMeta.shortName} no captura video 3D directamente; usa Video Studio, Narrativa o Micro Mundo.`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!engineMeta.supportsCanvasVideoCapture}
                  onClick={onOpenVideoStudio}
                  className="self-start min-h-[40px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-sky-500 text-xs font-semibold disabled:opacity-50"
                >
                  Configurar grabación de escena
                </button>
              </article>

              {/* 3. Captura de imagen */}
              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Camera className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                    <span>3. Captura de imagen (PNG)</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Extrae un fotograma PNG directo del lienzo WebGL/2D montado actualmente.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="export-capture-png-btn"
                  onClick={handleCaptureImage}
                  className="self-start inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Capturar PNG ahora</span>
                </button>
              </article>

              {/* 4. Modelo GLB/glTF */}
              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Cuboid className="w-4 h-4 text-amber-500" aria-hidden="true" />
                    <span>4. Modelo GLB / glTF</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {glbFileName
                      ? `GLB cargado actualmente: ${glbFileName}.`
                      : 'La importación GLB/glTF es nativa en Visor Pedro. Para llevar rigs procedurales a herramientas externas, exporta el paquete estructurado ANIMA.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onExportAnimaBundle}
                  className="self-start min-h-[40px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-amber-500 text-xs font-semibold"
                >
                  Exportar paquete ANIMA / Rig JSON
                </button>
              </article>

              {/* 5. Proyecto editable */}
              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <FileJson className="w-4 h-4 text-indigo-500" aria-hidden="true" />
                    <span>5. Proyecto editable (.json)</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Guarda tu proyecto activo o guion de tomas en JSON portátil para reabrirlo después sin pérdida.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="export-project-json-btn"
                    onClick={() => {
                      onExportActiveProjectJson();
                      setStatusMessage({
                        type: 'success',
                        text: 'Proyecto editable exportado en formato JSON.',
                      });
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                  >
                    Exportar proyecto JSON
                  </button>
                  <button
                    type="button"
                    onClick={onExportVideoScriptJson}
                    className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                  >
                    Guion Video Studio
                  </button>
                </div>
              </article>

              {/* 6. Subtítulos */}
              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Captions className="w-4 h-4 text-sky-500" aria-hidden="true" />
                    <span>6. Subtítulos (SRT / VTT / ASS / JSON)</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Exporta subtítulos sincronizados y estilos dinámicos desde ANIMA Subtitle Studio.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenSubtitlesExport}
                  className="self-start min-h-[40px] px-3.5 rounded-xl border border-sky-500/60 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-semibold"
                >
                  Abrir ANIMA Subtitle Studio
                </button>
              </article>

              {/* 7. Recursos individuales */}
              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Layers className="w-4 h-4 text-purple-500" aria-hidden="true" />
                    <span>7. Recursos individuales</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Cada creador (Humanos, Animales, Aves, Herps, Acuáticos, Artrópodos, Criaturas y Vestidor) mantiene su botón nativo de exportación JSON individual.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  100% preservado en Taller
                </span>
              </article>

              {/* 8. Paquetes ANIMA 3D Studio */}
              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Package className="w-4 h-4 text-orange-500" aria-hidden="true" />
                    <span>8. Paquetes para ANIMA 3D Studio</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Empaqueta metadatos, escena, elenco, vestuario y configuración compatible con el ecosistema ANIMA 3D Studio.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="export-anima-bundle-btn"
                  onClick={() => {
                    onExportAnimaBundle();
                    setStatusMessage({
                      type: 'success',
                      text: 'Paquete compatible con ANIMA 3D Studio generado.',
                    });
                  }}
                  className="self-start inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold"
                >
                  <Package className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Exportar paquete ANIMA</span>
                </button>
              </article>
            </section>
          </>
        ) : (
          /* REAL DIAGNOSTICS TAB (ZERO INVENTED TELEMETRY) */
          <section
            data-testid="diagnostics-panel"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold">Diagnóstico real del navegador y motor</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Métricas obtenidas directamente del navegador actual. Sin valores simulados.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDiagnostics(collectRealDiagnostics(activeSection, measuredFps))}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Actualizar</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 border border-slate-200/70 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Motor activo</p>
                <p className="font-bold mt-0.5">{ENGINE_CAPABILITIES[diagnostics.activeEngine].shortName}</p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 border border-slate-200/70 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Contextos WebGL montados</p>
                <p className="font-mono-tabular font-bold mt-0.5">
                  {diagnostics.activeWebGlContextsEstimate} (política máx. 1)
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 border border-slate-200/70 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">FPS medidos (rAF)</p>
                <p className="font-mono-tabular font-bold mt-0.5">
                  {diagnostics.fpsMeasured !== null ? `${diagnostics.fpsMeasured} fps` : 'Midiendo…'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 border border-slate-200/70 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Viewport / DPR</p>
                <p className="font-mono-tabular font-bold mt-0.5">
                  {diagnostics.viewportWidth}×{diagnostics.viewportHeight} @ {diagnostics.devicePixelRatio}x
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 border border-slate-200/70 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Memoria JS (si expuesta)</p>
                <p className="font-mono-tabular font-bold mt-0.5">
                  {diagnostics.jsHeapUsedMb !== null
                    ? `${diagnostics.jsHeapUsedMb} / ${diagnostics.jsHeapLimitMb} MB`
                    : 'No expuesta por el navegador'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 border border-slate-200/70 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Núcleos lógicos / RAM</p>
                <p className="font-mono-tabular font-bold mt-0.5">
                  {diagnostics.hardwareConcurrency ?? 'N/D'} cores ·{' '}
                  {diagnostics.deviceMemoryGb !== null ? `${diagnostics.deviceMemoryGb} GB` : 'RAM N/D'}
                </p>
              </div>
            </div>

            {diagnostics.webglRenderer && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 border border-slate-200/70 dark:border-slate-800 text-xs">
                <p className="text-[11px] text-slate-500">Renderizador WebGL reportado</p>
                <p className="font-mono-tabular mt-0.5 break-all">
                  {diagnostics.webglVendor ? `${diagnostics.webglVendor} · ` : ''}
                  {diagnostics.webglRenderer}
                </p>
              </div>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {diagnostics.unavailableMetricsNote}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
