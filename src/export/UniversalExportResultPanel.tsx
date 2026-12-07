import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  HardDrive,
  RefreshCw,
  Share2,
  Trash2,
  AlertTriangle,
  XCircle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  deletePersistedExport,
  formatBytesHuman,
  isRunningInsideIframe,
  openExportedVideoFile,
  requestVideoDownload,
  revokeExportObjectUrl,
  shareExportedVideo,
  type DownloadActionOutcome,
} from './exportPersistence';
import type { UniversalExportResult } from './universalExportTypes';

interface UniversalExportResultPanelProps {
  result: UniversalExportResult;
  onDismiss?: () => void;
  onDeleted?: (id: string) => void;
  compact?: boolean;
}

export const UniversalExportResultPanel: React.FC<UniversalExportResultPanelProps> = ({
  result,
  onDismiss,
  onDeleted,
  compact = false,
}) => {
  const [downloadStatus, setDownloadStatus] = useState<DownloadActionOutcome | null>(null);
  const [downloadAttempts, setDownloadAttempts] = useState(0);
  const [deleting, setDeleting] = useState(false);

  const inIframe = isRunningInsideIframe();
  const status =
    result.validation.validationStatus ??
    (result.validation.isValid ? 'valid' : 'recoverable_warning');

  const borderClass =
    status === 'valid'
      ? 'border-emerald-500/30'
      : status === 'recoverable_warning'
        ? 'border-amber-500/40'
        : 'border-rose-500/40';

  const handleDownload = () => {
    const outcome = requestVideoDownload(result);
    setDownloadAttempts((n) => n + 1);
    setDownloadStatus(outcome);
  };

  const handleShare = async () => {
    const outcome = await shareExportedVideo(result);
    setDownloadStatus(outcome);
  };

  const handleOpen = () => {
    const outcome = openExportedVideoFile(result);
    setDownloadStatus(outcome);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      if (result.persistedInIndexedDb) {
        await deletePersistedExport(result.id);
      }
      revokeExportObjectUrl(result.objectUrl);
      onDeleted?.(result.id);
      onDismiss?.();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section
      aria-label={`Resultado de exportación: ${result.fileName}`}
      data-testid="universal-export-result-panel"
      data-validation-status={status}
      className={`rounded-xl border ${borderClass} bg-neutral-950/95 p-3.5 text-neutral-100 shadow-lg space-y-3`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            {status === 'valid' ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Archivo válido y listo para guardar</span>
              </span>
            ) : status === 'recoverable_warning' ? (
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Recuperable con advertencias</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-rose-300">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>Archivo inválido</span>
              </span>
            )}
            {result.persistedInIndexedDb ? (
              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-200 border border-emerald-500/25">
                <HardDrive className="w-3 h-3" /> Guardado localmente
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-200 border border-amber-500/25">
                <HardDrive className="w-3 h-3" /> Solo en memoria de sesión
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs font-mono text-neutral-200" title={result.fileName}>
            {result.fileName}
          </p>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-[11px] text-neutral-400 hover:text-white px-2 py-1 rounded border border-neutral-800 hover:border-neutral-700"
          >
            Ocultar
          </button>
        )}
      </div>

      {/* Real preview video player */}
      {!compact && result.objectUrl && (
        <div className="overflow-hidden rounded-lg border border-neutral-800 bg-black">
          <video
            src={result.objectUrl}
            controls
            playsInline
            preload="metadata"
            data-testid="exported-video-preview"
            className="w-full max-h-[260px] object-contain bg-black"
          />
        </div>
      )}

      {/* Real verified metadata */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        <div className="rounded-lg bg-neutral-900/90 border border-neutral-800 px-2.5 py-1.5">
          <div className="text-neutral-400">Formato</div>
          <div className="font-semibold text-neutral-100 truncate" title={result.formatLabel}>
            {result.formatLabel}
          </div>
        </div>
        <div className="rounded-lg bg-neutral-900/90 border border-neutral-800 px-2.5 py-1.5">
          <div className="text-neutral-400">Resolución</div>
          <div className="font-semibold text-neutral-100">
            {result.width}×{result.height} · {result.fps} FPS
          </div>
        </div>
        <div className="rounded-lg bg-neutral-900/90 border border-neutral-800 px-2.5 py-1.5">
          <div className="text-neutral-400">Duración · Tamaño</div>
          <div className="font-semibold text-neutral-100">
            {(result.validation.measuredDurationSec ?? result.durationSec).toFixed(1)}s ·{' '}
            {formatBytesHuman(result.sizeBytes)}
          </div>
        </div>
        <div className="rounded-lg bg-neutral-900/90 border border-neutral-800 px-2.5 py-1.5">
          <div className="text-neutral-400">Audio · Motor</div>
          <div className="font-semibold text-neutral-100 flex items-center gap-1">
            {result.hasAudio ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            <span className="truncate">
              {result.hasAudio ? 'Audio verificado' : 'Sin audio'} ·{' '}
              {result.deterministic ? 'Determinista' : 'Tiempo real'}
            </span>
          </div>
        </div>
      </div>

      {/* Honest storage warning (when IndexedDB failed/full, file stays safe in RAM) */}
      {result.storageWarning && (
        <div
          role="alert"
          className="rounded-lg border border-amber-500/35 bg-amber-950/35 p-2.5 text-[11px] text-amber-200 space-y-1"
        >
          <div className="flex items-center gap-1.5 font-semibold text-amber-300">
            <HardDrive className="w-3.5 h-3.5 shrink-0" />
            <span>Aviso de almacenamiento local</span>
          </div>
          <p>{result.storageWarning}</p>
        </div>
      )}

      {/* Honest warnings & issues */}
      {(result.audioWarning ||
        result.validation.warnings.length > 0 ||
        result.validation.issues.length > 0) && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-950/30 p-2.5 text-[11px] text-amber-200 space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Observaciones técnicas de validación</span>
          </div>
          {result.audioWarning && <p>{result.audioWarning}</p>}
          {result.validation.issues.map((issue, idx) => (
            <p key={`iss-${idx}`} className="text-rose-200">
              {issue}
            </p>
          ))}
          {result.validation.warnings.map((w, idx) => (
            <p key={`warn-${idx}`}>{w}</p>
          ))}
        </div>
      )}

      {/* Action buttons: Download, Retry Download, Share, Open, Delete */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white transition-colors"
        >
          {downloadAttempts > 0 ? (
            <RefreshCw className="w-3.5 h-3.5" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>{downloadAttempts > 0 ? 'Reintentar descarga' : 'Descargar'}</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg bg-indigo-600/90 hover:bg-indigo-500 px-3 py-2 text-xs font-semibold text-white transition-colors"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Compartir</span>
        </button>

        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 px-3 py-2 text-xs font-medium text-neutral-100 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Abrir archivo</span>
        </button>

        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          className="ml-auto inline-flex items-center gap-1.5 min-h-[38px] rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/30 px-2.5 py-2 text-xs font-medium text-rose-200 transition-colors disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Eliminar archivo</span>
        </button>
      </div>

      {/* Honest status feedback (never lies about OS download completion) */}
      {downloadStatus && (
        <p
          role="status"
          className="rounded-lg border border-neutral-800 bg-neutral-900/90 px-2.5 py-2 text-[11px] text-neutral-200"
        >
          {downloadStatus.honestMessage}
        </p>
      )}

      {inIframe && !downloadStatus && (
        <p className="text-[11px] text-neutral-400">
          Entorno embebido detectado: el video queda disponible para reintentar descarga, abrirlo en
          pestaña aparte o usar «Compartir» (recomendado en Safari iOS).
        </p>
      )}

      {result.ffmpegConvertHint && (
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-2 text-[10px] text-neutral-400 flex items-start gap-2">
          <Film className="w-3.5 h-3.5 shrink-0 mt-0.5 text-neutral-500" />
          <div className="min-w-0">
            <span className="font-medium text-neutral-300">Conversión opcional a MP4: </span>
            <code className="break-all text-neutral-400">{result.ffmpegConvertHint}</code>
          </div>
        </div>
      )}
    </section>
  );
};
