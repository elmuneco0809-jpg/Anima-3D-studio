/**
 * INFRASTRUCTURE 3.0 — Centro de Exportación: trabajos del Universal Export Manager.
 * Activos (progreso, cuadros, tiempo, velocidad, ETA, cancelar con confirmación, volver a la producción) e
 * historial (estado real, archivo, formato, audio, error). Nunca afirma «guardado en Fotos/Archivos»: descargar y
 * compartir informan lo que el navegador hizo de verdad.
 */
import { useState } from 'react';
import { Ban, Download, Eye, Share2, X } from 'lucide-react';
import { useExportJobs } from './useExportManager';
import { isActiveExportJob, universalExportManager, type ExportJob } from './universalExportManager';
import { formatBytesHuman, requestVideoDownload, shareExportedVideo } from './exportPersistence';

const STATE_LABEL: Record<ExportJob['state'], string> = {
  queued: 'En cola',
  running: 'Exportando',
  completed: 'Completado',
  failed: 'Error',
  cancelled: 'Cancelado',
  interrupted: 'Interrumpido',
};

const STATE_CLASS: Record<ExportJob['state'], string> = {
  queued: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  running: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  cancelled: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  interrupted: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
};

export function formatDurationShort(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return '—';
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`;
}

function jobSpec(j: ExportJob): string {
  const orient = j.aspectRatio === '9:16' ? 'vertical' : 'horizontal';
  return `${j.resolution} · ${orient} ${j.aspectRatio} · ${j.fps} fps${j.mode ? ` · ${j.mode}` : ''}`;
}

export interface ExportJobsPanelProps {
  /** Volver a la producción dueña del trabajo (revela el workspace retenido). */
  onOpenOwner?: (ownerId: string) => void;
}

export function ExportJobsPanel({ onOpenOwner }: ExportJobsPanelProps) {
  const { jobs } = useExportJobs();
  const [note, setNote] = useState<string | null>(null);
  const active = jobs.filter(isActiveExportJob);
  const history = jobs.filter((j) => !isActiveExportJob(j)).slice(0, 25);
  const now = Date.now();

  const cancel = (j: ExportJob) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `¿Cancelar la exportación de ${j.productionLabel}? Se pierde el progreso de este render (${Math.round(j.percent)} %). El proyecto no cambia.`
      )
    ) {
      return;
    }
    universalExportManager.cancel(j.id, 'Cancelado por el usuario desde el Centro de Exportación');
  };

  const download = (j: ExportJob) => {
    const r = universalExportManager.getResult(j.id);
    if (!r) return;
    setNote(requestVideoDownload(r).honestMessage);
  };
  const share = async (j: ExportJob) => {
    const r = universalExportManager.getResult(j.id);
    if (!r) return;
    setNote((await shareExportedVideo(r)).honestMessage);
  };

  return (
    <section className="space-y-3" data-testid="export-jobs-panel">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">Trabajos de exportación</h2>
        <span className="text-[11px] text-slate-400">
          {active.length > 0 ? `${active.length} en curso` : 'Ninguno en curso'} · el render ocurre en esta pestaña
        </span>
      </div>

      {active.map((j) => (
        <article key={j.id} className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 space-y-2" data-testid="export-job-active">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATE_CLASS[j.state]}`}>{STATE_LABEL[j.state]}</span>
            <strong className="text-sm">{j.productionLabel}</strong>
            {j.revision && <span className="text-[10px] text-slate-400">rev. {j.revision}</span>}
            <span className="text-[11px] text-slate-400">{jobSpec(j)}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-valuenow={Math.round(j.percent)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-sky-400 transition-[width] duration-300" style={{ width: `${Math.max(2, j.percent)}%` }} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 text-[11px] text-slate-300">
            <span>{Math.round(j.percent)} % · {j.stateLabel}</span>
            <span>Cuadros {j.renderedFrames}/{j.totalFrames}</span>
            <span>Tiempo {formatDurationShort((now - j.startedAtMs) / 1000)}</span>
            <span>Velocidad {j.speedX > 0 ? `${j.speedX.toFixed(2)}×` : '—'}{j.renderFps > 0 ? ` (${j.renderFps.toFixed(1)} c/s)` : ''}</span>
            <span>Restante {formatDurationShort(j.etaSec)}</span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">{j.backend ? `${j.backend} · ` : ''}{j.message}</p>
          <div className="flex flex-wrap gap-2">
            {onOpenOwner && (
              <button type="button" onClick={() => onOpenOwner(j.ownerId)} className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-slate-600 hover:bg-slate-800">
                <Eye className="w-3.5 h-3.5" /> Ver producción
              </button>
            )}
            <button type="button" onClick={() => cancel(j)} data-testid="export-job-cancel" className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10">
              <Ban className="w-3.5 h-3.5" /> Cancelar…
            </button>
          </div>
        </article>
      ))}

      {history.length > 0 && (
        <div className="space-y-1.5" data-testid="export-jobs-history">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Historial</h3>
          {history.map((j) => {
            const inMemory = j.state === 'completed' && Boolean(universalExportManager.getResult(j.id));
            return (
              <article key={j.id} className="rounded-lg border border-slate-700/70 bg-slate-900/40 p-2.5 text-[11px] space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATE_CLASS[j.state]}`}>{STATE_LABEL[j.state]}</span>
                  <strong className="text-xs text-slate-200">{j.productionLabel}</strong>
                  <span className="text-slate-400">{jobSpec(j)}</span>
                  <span className="text-slate-500">{new Date(j.createdAtMs).toLocaleString()}</span>
                </div>
                {j.state === 'completed' ? (
                  <p className="text-slate-300">
                    {j.fileName} · {j.formatLabel} · {j.sizeBytes ? formatBytesHuman(j.sizeBytes) : '—'} · {j.hasAudio ? 'con audio' : 'sin audio'}
                    {j.persistedInIndexedDb ? ' · guardado en este navegador' : ' · solo en memoria (descárgalo antes de cerrar)'}
                    {j.finishedAtMs ? ` · ${formatDurationShort((j.finishedAtMs - j.startedAtMs) / 1000)}` : ''}
                  </p>
                ) : (
                  <p className={j.state === 'failed' ? 'text-rose-300' : 'text-slate-400'}>
                    {j.error ? `${j.error.code}: ${j.error.message}` : j.message}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {inMemory && (
                    <>
                      <button type="button" onClick={() => download(j)} className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-600 hover:bg-slate-800">
                        <Download className="w-3 h-3" /> Descargar
                      </button>
                      <button type="button" onClick={() => void share(j)} className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-600 hover:bg-slate-800">
                        <Share2 className="w-3 h-3" /> Compartir
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => universalExportManager.remove(j.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-700 text-slate-400 hover:bg-slate-800"
                    title="Quita la entrada del historial; no borra ningún archivo guardado"
                  >
                    <X className="w-3 h-3" /> Quitar del historial
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {note && <p className="text-[11px] text-slate-300" role="status">{note}</p>}
    </section>
  );
}

/** Indicador global (cualquier área): hay una exportación en curso; lleva al Centro de Exportación. */
export function ActiveExportIndicator({ onOpen }: { onOpen: () => void }) {
  const { jobs } = useExportJobs();
  const active = jobs.filter(isActiveExportJob);
  if (active.length === 0) return null;
  const j = active[0]!;
  return (
    <button
      type="button"
      onClick={onOpen}
      data-testid="active-export-indicator"
      className="fixed right-3 bottom-[calc(4.3rem+env(safe-area-inset-bottom))] lg:bottom-4 z-[60] inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-slate-900/90 px-3 py-1.5 text-xs text-sky-200 shadow-lg backdrop-blur"
      aria-label={`Exportando ${j.productionLabel}, ${Math.round(j.percent)} por ciento. Abrir Centro de Exportación`}
    >
      <span className="h-2 w-2 rounded-full bg-sky-400 animate-pulse" />
      Exportando {active.length > 1 ? `${active.length} videos` : j.productionLabel} · {Math.round(j.percent)} %
    </button>
  );
}
