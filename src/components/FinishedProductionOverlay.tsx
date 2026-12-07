import { useCallback, useState } from 'react';
import {
  Captions,
  FileText,
  Film,
  FolderCode,
  Play,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  LA_CIUDAD_EP01_PROJECT_JSON_URL,
  LA_CIUDAD_EP01_SRT_URL,
} from '../narrative';

import {
  HORMIGA_PROD_PROJECT_JSON_URL,
  HORMIGA_PROD_SRT_URL,
  HORMIGA_PROD_SUBTITLES_JSON_URL,
} from '../../assets/micro/hormigaProduction01';
import { publicAssetUrl } from '../utils/publicAssetUrl';

export interface FinishedProductionOverlayProps {
  onClose: () => void;
  onOpenEpisode01Timeline: () => void;
  onOpenEditableTimeline: () => void;
  onOpenSubtitleStudio?: (demoId?: 'demo_f_hormiga' | 'demo_c_ciudad_nunca_duerme') => void;
  onOpenMicroProduction?: () => void;
}

const ROMAN_SRT_URL = publicAssetUrl('/renders/Archivo_Insolito_El_Imperio_Romano_y_el_Jabon_9x16.srt');
const ROMAN_PROJECT_JSON_URL =
  publicAssetUrl('/renders/Archivo_Insolito_El_Imperio_Romano_y_el_Jabon.project.json');

export default function FinishedProductionOverlay({
  onClose,
  onOpenEpisode01Timeline,
  onOpenEditableTimeline,
  onOpenSubtitleStudio,
  onOpenMicroProduction,
}: FinishedProductionOverlayProps) {
  const [activeProd, setActiveProd] = useState<'hormiga' | 'ep01' | 'roma'>('hormiga');
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadingFile, setDownloadingFile] = useState<string | null>(null);

  const handleDownloadFile = useCallback(async (url: string, filename: string) => {
    setDownloadNote(null);
    setDownloadError(null);
    setDownloadingFile(filename);
    try {
      const resp = await fetch(url, { cache: 'no-cache' });
      if (!resp.ok) {
        throw new Error(`El archivo no está disponible (HTTP ${resp.status}).`);
      }
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        throw new Error('La ruta devolvió una página HTML en lugar del archivo real.');
      }
      const blob = await resp.blob();
      if (blob.size < 64) {
        throw new Error(`Archivo vacío o inválido (${blob.size} bytes).`);
      }
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 90_000);
      const sizeMb = (blob.size / (1024 * 1024)).toFixed(2);
      setDownloadNote(
        blob.size >= 1024 * 1024
          ? `Descarga lista: ${filename} (${sizeMb} MB)`
          : `Descarga lista: ${filename} (${Math.max(1, Math.round(blob.size / 1024))} KB)`
      );
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : `No se pudo descargar ${filename}.`
      );
    } finally {
      setDownloadingFile(null);
    }
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Producciones Cinematográficas Archivo Insólito"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl rounded-3xl border border-sky-300/20 bg-slate-900 text-slate-50 shadow-2xl overflow-hidden my-2 sm:my-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 sm:px-5 py-3.5 border-b border-white/10 bg-slate-950/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/30">
              <Film className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300 truncate">
                Archivo Insólito · Producciones 3D
              </p>
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {activeProd === 'hormiga'
                  ? '¿Qué Pasaría Si Fueras del Tamaño de una Hormiga?'
                  : activeProd === 'ep01'
                    ? 'La Ciudad Que Nunca Duerme — Episodio 01'
                    : 'El Imperio Romano y la Puta Barra de Jabón'}
              </h2>
            </div>
          </div>
          <div className="flex items-center justify-end gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveProd('hormiga');
                setDownloadNote(null);
              }}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                activeProd === 'hormiga'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              Hormiga
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveProd('ep01');
                setDownloadNote(null);
              }}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                activeProd === 'ep01'
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              Ep. 01
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveProd('roma');
                setDownloadNote(null);
              }}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                activeProd === 'roma'
                  ? 'bg-orange-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              Roma
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel"
              className="ml-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {activeProd === 'hormiga' ? (
          <div className="flex flex-col gap-4 p-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-300">
                Micro Mundo · Producción 01 · Daniel (5 mm)
              </p>
              <h3 className="mt-0.5 text-base sm:text-lg font-bold tracking-tight text-white">
                Proyecto 3D ligero listo para reproducir y exportar en vivo
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                10 escenas y 44 planos en formato vertical 9:16 con la narración original íntegra de
                Alberto Rodríguez, subtítulos dinámicos y exportación directa desde Micro Mundo.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              {onOpenMicroProduction && (
                <button
                  type="button"
                  onClick={onOpenMicroProduction}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-5 py-3 shadow-lg transition"
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Abrir en Micro Mundo para reproducir y exportar
                </button>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={downloadingFile !== null}
                  onClick={() =>
                    void handleDownloadFile(
                      HORMIGA_PROD_SRT_URL,
                      'Archivo_Insolito_Del_Tamano_De_Una_Hormiga.srt'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-60 text-slate-100 text-[11px] font-semibold px-2.5 py-2.5 transition"
                >
                  <FileText className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                  .SRT
                </button>
                <button
                  type="button"
                  disabled={downloadingFile !== null}
                  onClick={() =>
                    void handleDownloadFile(
                      HORMIGA_PROD_PROJECT_JSON_URL,
                      'Archivo_Insolito_Del_Tamano_De_Una_Hormiga.project.json'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-60 text-slate-100 text-[11px] font-semibold px-2.5 py-2.5 transition"
                >
                  <FolderCode className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                  Proyecto
                </button>
                <button
                  type="button"
                  disabled={downloadingFile !== null}
                  onClick={() =>
                    void handleDownloadFile(
                      HORMIGA_PROD_SUBTITLES_JSON_URL,
                      'Archivo_Insolito_Del_Tamano_De_Una_Hormiga.subtitles.json'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-60 text-slate-100 text-[11px] font-semibold px-2.5 py-2.5 transition"
                >
                  <Captions className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                  Subtítulos
                </button>
              </div>

              {downloadNote && (
                <p className="text-xs text-emerald-300 font-medium">{downloadNote}</p>
              )}
              {downloadError && (
                <p className="text-xs text-rose-300 font-medium">{downloadError}</p>
              )}
            </div>

            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                Escala constante: Daniel 5 mm · 44 tomas 3D · 111.2 s.
              </p>
              {onOpenSubtitleStudio && (
                <button
                  type="button"
                  onClick={() => onOpenSubtitleStudio('demo_f_hormiga')}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-bold px-3 py-2 transition"
                >
                  <Captions className="h-3.5 w-3.5" aria-hidden="true" />
                  ANIMA Subtitle Studio
                </button>
              )}
            </div>
          </div>
        ) : activeProd === 'ep01' ? (
          <div className="flex flex-col gap-4 p-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-sky-300">
                Episodio 01 · Las Tres de la Madrugada
              </p>
              <h3 className="mt-0.5 text-base sm:text-lg font-bold tracking-tight text-white">
                Proyecto 3D ligero listo para reproducir y exportar en vivo
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                35 planos cinematográficos en el motor de Narrativa Urbana 3D, audio maestro
                original integrado, subtítulos .SRT separados y exportación directa en 9:16.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onOpenEpisode01Timeline}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-sm px-5 py-3 shadow-lg transition"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                Abrir Narrativa 3D para reproducir y exportar
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={downloadingFile !== null}
                  onClick={() =>
                    void handleDownloadFile(
                      LA_CIUDAD_EP01_SRT_URL,
                      'Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.srt'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-60 text-slate-100 text-xs font-semibold px-3 py-2.5 transition"
                >
                  <FileText className="h-3.5 w-3.5 text-sky-300 shrink-0" aria-hidden="true" />
                  Subtítulos (.SRT)
                </button>
                <button
                  type="button"
                  disabled={downloadingFile !== null}
                  onClick={() =>
                    void handleDownloadFile(
                      LA_CIUDAD_EP01_PROJECT_JSON_URL,
                      'Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.project.json'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-60 text-slate-100 text-xs font-semibold px-3 py-2.5 transition"
                >
                  <FolderCode className="h-3.5 w-3.5 text-sky-300 shrink-0" aria-hidden="true" />
                  Proyecto (.JSON)
                </button>
              </div>

              {downloadNote && (
                <p className="text-xs text-emerald-300 font-medium">{downloadNote}</p>
              )}
              {downloadError && (
                <p className="text-xs text-rose-300 font-medium">{downloadError}</p>
              )}
            </div>

            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                Formato 9:16 · 35 tomas 3D · 78.0 s.
              </p>
              {onOpenSubtitleStudio && (
                <button
                  type="button"
                  onClick={() => onOpenSubtitleStudio('demo_c_ciudad_nunca_duerme')}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-bold px-3 py-2 transition"
                >
                  <Captions className="h-3.5 w-3.5" aria-hidden="true" />
                  ANIMA Subtitle Studio
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 p-5">
            <div>
              <h3 className="text-lg font-bold tracking-tight text-white">
                Proyecto 3D ligero listo para reproducir y exportar en vivo
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                Las 25 tomas 3D, cámaras, subtítulos y la narración original de Alberto Rodríguez
                siguen integradas para reproducirse y exportarse en tiempo real desde el Estudio de
                Video.
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onOpenEditableTimeline}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-5 py-3 shadow-lg transition"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Abrir Estudio 3D para reproducir y exportar
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleDownloadFile(
                      ROMAN_SRT_URL,
                      'Archivo_Insolito_El_Imperio_Romano_y_el_Jabon_9x16.srt'
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-100 text-xs font-semibold px-3.5 py-2.5 transition"
                >
                  <FileText className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  Descargar Subtítulos (.SRT)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleDownloadFile(
                      ROMAN_PROJECT_JSON_URL,
                      'Archivo_Insolito_El_Imperio_Romano_y_el_Jabon.project.json'
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-100 text-xs font-semibold px-3.5 py-2.5 transition"
                >
                  <FolderCode className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  Descargar Proyecto (.JSON)
                </button>
              </div>
              {downloadNote && (
                <p className="text-xs text-emerald-300 font-medium">{downloadNote}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
