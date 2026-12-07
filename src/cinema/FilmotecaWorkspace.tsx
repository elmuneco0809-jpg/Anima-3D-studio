import React, { useMemo, useState } from 'react';
import { Clapperboard, Clock, Film, Play, Search, Sparkles, Users, X } from 'lucide-react';
import { useExportJobs } from '../export/useExportManager';
import { formatBytesHuman } from '../export/exportPersistence';
import {
  FILMOTECA_CATALOG,
  FILMOTECA_CATEGORY_OPTIONS,
  filmotecaExportStatus,
  filterFilmotecaCatalog,
  type FilmotecaCategoryId,
  type FilmotecaEntry,
  type FilmotecaLaunchKey,
} from './filmotecaCatalog';

export interface FilmotecaWorkspaceProps {
  isDesktop: boolean;
  onLaunchFilm: (launchKey: FilmotecaLaunchKey) => void;
  onClose?: () => void;
  /** Filmoteca 2.0: abre el Centro de Exportación (trabajos en curso e historial). */
  onOpenExportCenter?: () => void;
}

const ACCENT_STYLES: Record<
  FilmotecaEntry['accentColor'],
  { border: string; badge: string; button: string }
> = {
  amber: {
    border: 'border-amber-500/35 hover:border-amber-400/70',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    button: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
  },
  violet: {
    border: 'border-violet-500/35 hover:border-violet-400/70',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    button: 'bg-violet-600 hover:bg-violet-500 text-white',
  },
  rose: {
    border: 'border-rose-500/35 hover:border-rose-400/70',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    button: 'bg-rose-600 hover:bg-rose-500 text-white',
  },
  emerald: {
    border: 'border-emerald-500/35 hover:border-emerald-400/70',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    button: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  },
  sky: {
    border: 'border-sky-500/35 hover:border-sky-400/70',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    button: 'bg-sky-600 hover:bg-sky-500 text-white',
  },
  orange: {
    border: 'border-orange-500/35 hover:border-orange-400/70',
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    button: 'bg-orange-600 hover:bg-orange-500 text-white',
  },
};

export const FilmotecaWorkspace: React.FC<FilmotecaWorkspaceProps> = ({
  isDesktop,
  onLaunchFilm,
  onClose,
  onOpenExportCenter,
}) => {
  const [category, setCategory] = useState<FilmotecaCategoryId>('todos');
  const { jobs } = useExportJobs();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => filterFilmotecaCatalog(category, query), [category, query]);

  return (
    <section
      aria-label="Filmoteca de Pedro Unified Studio"
      data-testid="workspace-filmoteca"
      className={`fixed inset-x-0 top-[calc(6rem+env(safe-area-inset-top))] ${
        isDesktop ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
      } z-30 overflow-y-auto overscroll-contain bg-[#090d14] text-slate-100`}
    >
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400">
              <Clapperboard className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Estudio · Filmoteca Escalable</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Filmoteca de Producciones ({FILMOTECA_CATALOG.length})
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              Todos los cortometrajes y demostraciones editables organizados en un catálogo limpio y
              escalable sin saturar la barra superior de Estudio.
            </p>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver al visor de Estudio</span>
            </button>
          )}
        </div>

        {/* Search & Category filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto touch-pan-x pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {FILMOTECA_CATEGORY_OPTIONS.map((opt) => {
              const active = category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`filmoteca-cat-${opt.id}`}
                  onClick={() => setCategory(opt.id)}
                  className={`shrink-0 min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <label className="relative block w-full md:w-72">
            <span className="sr-only">Buscar producción en Filmoteca</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar título, elenco o motor…"
              data-testid="filmoteca-search-input"
              className="w-full min-h-[38px] pl-9 pr-3 rounded-xl border border-slate-800 bg-slate-900/95 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </label>
        </div>

        {/* Grid of productions */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-8 text-center space-y-2">
            <Film className="w-7 h-7 text-slate-500 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-200">
              No hay producciones que coincidan con «{query}»
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('todos');
                setQuery('');
              }}
              className="inline-flex items-center min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
            >
              Mostrar todo el catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-6">
            {filtered.map((entry) => {
              const accent = ACCENT_STYLES[entry.accentColor];
              return (
                <article
                  key={entry.id}
                  data-testid={`filmoteca-card-${entry.launchKey}`}
                  className={`rounded-2xl border ${accent.border} bg-[#101622] p-4 flex flex-col justify-between gap-4 transition-colors`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${accent.badge}`}
                      >
                        {entry.featured && <Sparkles className="w-3 h-3" aria-hidden="true" />}
                        <span>{entry.categoryLabel}</span>
                      </span>
                      <span className="rounded-md bg-slate-800/90 px-2 py-0.5 text-[10px] font-mono text-slate-300">
                        {entry.revisionLabel}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-white leading-snug">{entry.title}</h2>
                      <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                        {entry.subtitle}
                      </p>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{entry.description}</p>

                    <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-400">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                        <span className="truncate">{entry.durationLabel}</span>
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Users className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                        <span className="truncate" title={entry.castLabel}>
                          {entry.castLabel}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-900/90 border border-slate-800/90 px-2.5 py-1.5 text-[10px] font-medium text-slate-400 truncate">
                      {entry.engineBadge}
                    </div>
                    {(() => {
                      // Filmoteca 2.0: estado REAL de exportación (gestor de trabajos), nunca supuesto.
                      const st = filmotecaExportStatus(entry, jobs);
                      if (!st.active && !st.lastCompleted) return null;
                      return (
                        <button
                          type="button"
                          data-testid={`filmoteca-export-status-${entry.launchKey}`}
                          onClick={onOpenExportCenter}
                          disabled={!onOpenExportCenter}
                          className="w-full text-left rounded-lg border border-sky-500/25 bg-sky-500/5 px-2.5 py-1.5 text-[10px] text-sky-200 truncate hover:bg-sky-500/10 disabled:cursor-default"
                          title="Abrir el Centro de Exportación"
                        >
                          {st.active
                            ? `Exportando · ${Math.round(st.active.percent)} % · ${st.active.resolution} ${st.active.aspectRatio}`
                            : `Último video: ${st.lastCompleted!.resolution} ${st.lastCompleted!.aspectRatio} · ${
                                st.lastCompleted!.formatLabel ?? '—'
                              } · ${st.lastCompleted!.hasAudio ? 'con audio' : 'sin audio'}${
                                st.lastCompleted!.sizeBytes ? ` · ${formatBytesHuman(st.lastCompleted!.sizeBytes)}` : ''
                              }`}
                        </button>
                      );
                    })()}
                  </div>

                  <button
                    type="button"
                    data-testid={`filmoteca-launch-${entry.launchKey}`}
                    onClick={() => onLaunchFilm(entry.launchKey)}
                    className={`w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl text-xs font-bold transition-colors ${accent.button}`}
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Abrir producción</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default FilmotecaWorkspace;
