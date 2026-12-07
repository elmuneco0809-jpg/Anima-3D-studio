import { useMemo, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowUpZA,
  Clock,
  Filter,
  Plus,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import type { StudioEngineId } from '../app/navigation';
import {
  checkResourceEngineCompatibility,
  ENGINE_CAPABILITIES,
} from '../engines/engineAdapters';
import {
  filterResources,
  getResourceThumbnailSvgUrl,
  listResourceExpansions,
  listSubcategoriesForCategory,
  RESOURCE_CATEGORIES,
  type ResourceCategoryId,
  type StudioResourceItem,
} from './resourceCatalogIndex';

export interface RecursosWorkspaceProps {
  isDesktop: boolean;
  items: readonly StudioResourceItem[];
  activeEngine: StudioEngineId;
  favoriteIds: readonly string[];
  recentIds: readonly string[];
  onToggleFavorite: (resourceId: string) => void;
  onSelectResource: (item: StudioResourceItem) => void;
  onOpenHumanStudio?: () => void;
  onOpenPlanetStudio?: () => void;
}

export default function RecursosWorkspace({
  isDesktop,
  items,
  activeEngine,
  favoriteIds,
  recentIds,
  onToggleFavorite,
  onSelectResource,
  onOpenHumanStudio,
  onOpenPlanetStudio,
}: RecursosWorkspaceProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ResourceCategoryId | 'all'>('all');
  const [subcategory, setSubcategory] = useState<string>('all');
  const [expansion, setExpansion] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyRecent, setOnlyRecent] = useState(false);
  const [onlyCustom, setOnlyCustom] = useState(false);
  const [sortBy, setSortBy] = useState<'category' | 'name_asc' | 'name_desc'>('category');
  const [visibleLimit, setVisibleLimit] = useState(48);

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const expansions = useMemo(() => listResourceExpansions(items), [items]);
  const subcategories = useMemo(
    () => listSubcategoriesForCategory(items, category),
    [items, category]
  );

  const filtered = useMemo(
    () =>
      filterResources(items, {
        query,
        category,
        subcategory,
        expansion,
        onlyFavorites,
        onlyRecent,
        onlyCustom,
        sortBy,
        favoriteIds,
        recentIds,
      }),
    [
      items,
      query,
      category,
      subcategory,
      expansion,
      onlyFavorites,
      onlyRecent,
      onlyCustom,
      sortBy,
      favoriteIds,
      recentIds,
    ]
  );

  const visibleItems = filtered.slice(0, visibleLimit);

  return (
    <div
      data-testid="workspace-recursos"
      className={`fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] ${
        isDesktop ? 'bottom-0' : 'bottom-[calc(3.65rem+env(safe-area-inset-bottom))]'
      } z-30 flex flex-col bg-[#f4f6f9] dark:bg-[#090d14] text-slate-900 dark:text-slate-100`}
    >
      {/* Search & Category Filter Bar */}
      <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3 space-y-2.5">
        <div className="mx-auto max-w-6xl space-y-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="recursos-search-input"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleLimit(48);
                }}
                placeholder="Buscar por nombre, especie, escenario, prenda o expansión…"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 text-sm focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {onOpenHumanStudio && (
                <button
                  type="button"
                  data-testid="recursos-new-human-btn"
                  onClick={onOpenHumanStudio}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Nuevo humano</span>
                </button>
              )}

              {onOpenPlanetStudio && (
                <button
                  type="button"
                  data-testid="recursos-new-planet-btn"
                  onClick={onOpenPlanetStudio}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Nuevo planeta</span>
                </button>
              )}

              <button
                type="button"
                aria-pressed={onlyFavorites}
                onClick={() => setOnlyFavorites((v) => !v)}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                  onlyFavorites
                    ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    : 'border-slate-300 dark:border-slate-700 hover:border-amber-500/60'
                }`}
              >
                <Star className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Favoritos</span>
              </button>

              <button
                type="button"
                aria-pressed={onlyRecent}
                onClick={() => setOnlyRecent((v) => !v)}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                  onlyRecent
                    ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                    : 'border-slate-300 dark:border-slate-700 hover:border-sky-500/60'
                }`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Recientes</span>
              </button>

              <button
                type="button"
                aria-pressed={onlyCustom}
                onClick={() => setOnlyCustom((v) => !v)}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                  onlyCustom
                    ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                    : 'border-slate-300 dark:border-slate-700 hover:border-orange-500/60'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Propios</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSortBy((s) =>
                    s === 'category' ? 'name_asc' : s === 'name_asc' ? 'name_desc' : 'category'
                  )
                }
                aria-label="Cambiar orden"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-slate-400"
              >
                {sortBy === 'name_desc' ? (
                  <ArrowUpZA className="w-4 h-4 text-orange-500" aria-hidden="true" />
                ) : (
                  <ArrowDownAZ className="w-4 h-4 text-orange-500" aria-hidden="true" />
                )}
                <span>{sortBy === 'name_asc' ? 'A-Z' : sortBy === 'name_desc' ? 'Z-A' : 'Cat.'}</span>
              </button>
            </div>
          </div>

          {/* 8 Main Categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setSubcategory('all');
                setVisibleLimit(48);
              }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                category === 'all'
                  ? 'bg-orange-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Todos ({items.length})
            </button>
            {RESOURCE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`recursos-cat-${cat.id}`}
                onClick={() => {
                  setCategory(cat.id);
                  setSubcategory('all');
                  setVisibleLimit(48);
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  category === cat.id
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Subcategory & Expansion Selectors */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                Filtros:
              </span>
              <select
                aria-label="Filtrar por subcategoría"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                className="min-h-[34px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs"
              >
                <option value="all">Todas las subcategorías</option>
                {subcategories.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrar por expansión"
                value={expansion}
                onChange={(e) => setExpansion(e.target.value)}
                className="min-h-[34px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs"
              >
                <option value="all">Todas las expansiones</option>
                {expansions.map((exp) => (
                  <option key={exp} value={exp}>
                    {exp}
                  </option>
                ))}
              </select>
            </div>
            <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              {filtered.length} recursos · Motor activo: {ENGINE_CAPABILITIES[activeEngine].shortName}
            </p>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4">
        <div className="mx-auto max-w-6xl space-y-4">
          {visibleItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-2">
              <p className="text-sm font-bold">No se encontraron recursos con esos filtros</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Prueba limpiar la búsqueda o cambiar la categoría seleccionada.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {visibleItems.map((item) => {
                const isFav = favSet.has(item.id);
                const compat = checkResourceEngineCompatibility(item.supportedEngines, activeEngine);
                return (
                  <article
                    key={item.id}
                    data-testid={`resource-card-${item.id}`}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden shadow-xs hover:border-orange-500/60 transition-colors"
                  >
                    <div>
                      <div className="relative">
                        <img
                          src={getResourceThumbnailSvgUrl(item)}
                          alt={item.name}
                          loading="lazy"
                          className="w-full aspect-video object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(item.id)}
                          aria-label={isFav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                          className="absolute top-2 right-2 inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg bg-slate-950/75 text-white hover:bg-slate-900 backdrop-blur-xs"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              isFav ? 'text-amber-400 fill-amber-400' : 'text-slate-300'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      <div className="p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular uppercase text-slate-500 dark:text-slate-400">
                          <span className="truncate">{item.subcategory}</span>
                          <span className="shrink-0">{item.expansion}</span>
                        </div>
                        <h3 className="text-sm font-bold leading-snug truncate">{item.name}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {item.summary}
                        </p>
                      </div>
                    </div>

                    <div className="px-3 pb-3 pt-1 space-y-1.5">
                      {!compat.compatible && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 leading-tight">
                          Requiere cambiar a {ENGINE_CAPABILITIES[compat.recommendedEngine].shortName}.
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectResource(item)}
                        className={`w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                          compat.compatible
                            ? 'bg-orange-600 hover:bg-orange-500 text-white'
                            : 'border border-sky-500/60 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {compat.compatible
                            ? 'Abrir en espacio activo'
                            : `Abrir en ${ENGINE_CAPABILITIES[compat.recommendedEngine].shortName}`}
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {filtered.length > visibleLimit && (
            <div className="flex justify-center pt-2 pb-4">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 48)}
                className="min-h-[44px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-semibold hover:border-orange-500"
              >
                Mostrar más recursos ({filtered.length - visibleLimit} restantes)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
