import { Download, RotateCcw, X } from 'lucide-react';
import { formatTimecode, formatVideoFileSize } from '../video/videoTimeline';
import type { VideoExportResult } from '../video/videoRecorder';

export interface VideoExportModalProps {
  result: VideoExportResult | null;
  onClose: () => void;
  onDownload: (result: VideoExportResult) => void;
  onRecordAgain: () => void;
}

export default function VideoExportModal({
  result,
  onClose,
  onDownload,
  onRecordAgain,
}: VideoExportModalProps) {
  if (!result) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Vista previa del video exportado"
      data-testid="video-export-modal"
    >
      <div className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">Video listo para descargar</h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5 truncate">
              {result.formatLabel} · {result.width}×{result.height} ·{' '}
              {formatTimecode(result.durationSec)} · {formatVideoFileSize(result.sizeBytes)} ·{' '}
              {result.hasAudio ? 'Con audio' : 'Sin audio'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista previa"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 bg-slate-950 flex items-center justify-center p-2">
          <video
            src={result.url}
            controls
            playsInline
            className="max-h-[55dvh] max-w-full rounded-lg bg-black"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-3 border-t border-slate-200 bg-white">
          <button
            type="button"
            onClick={onRecordAgain}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Grabar otra vez
          </button>
          <button
            type="button"
            onClick={() => onDownload(result)}
            className="flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 active:bg-slate-950 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Descargar .{result.extension}
          </button>
        </div>
      </div>
    </div>
  );
}
