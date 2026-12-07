import {
  Clapperboard,
  Download,
  Home,
  Layers,
  Maximize2,
  Moon,
  PanelRight,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wrench,
} from 'lucide-react';
import {
  STUDIO_AREAS,
  type StudioAreaId,
  type StudioExperienceMode,
  type StudioTheme,
} from '../app/navigation';

export interface UnifiedNavShellProps {
  activeArea: StudioAreaId;
  onSelectArea: (area: StudioAreaId) => void;
  activeContextLabel: string;
  activeProjectName?: string | null;
  theme: StudioTheme;
  onToggleTheme: () => void;
  experienceMode: StudioExperienceMode;
  onToggleExperienceMode: () => void;
  cleanScreen: boolean;
  onToggleCleanScreen: () => void;
  isDesktop: boolean;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  showInspectorToggle: boolean;
}

const AREA_ICONS: Record<StudioAreaId, typeof Home> = {
  inicio: Home,
  recursos: Layers,
  taller: Wrench,
  estudio: Clapperboard,
  exportar: Download,
};

export default function UnifiedNavShell({
  activeArea,
  onSelectArea,
  activeContextLabel,
  activeProjectName,
  theme,
  onToggleTheme,
  experienceMode,
  onToggleExperienceMode,
  cleanScreen,
  onToggleCleanScreen,
  isDesktop,
  inspectorOpen,
  onToggleInspector,
  showInspectorToggle,
}: UnifiedNavShellProps) {
  if (cleanScreen) {
    return (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className="pointer-events-auto fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] z-50"
      >
        <button
          type="button"
          onClick={onToggleCleanScreen}
          data-testid="restore-hud-btn"
          aria-label="Salir de pantalla limpia"
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 shadow-lg text-xs font-semibold hover:border-orange-500 transition-colors"
        >
          <SlidersHorizontal className="w-4 h-4 text-orange-500" aria-hidden="true" />
          <span>Mostrar controles</span>
        </button>
      </div>
    );
  }

  return (
    <>
      {/* TOP UNIFIED STUDIO BAR */}
      <header
        data-testid="unified-top-bar"
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="pointer-events-auto fixed inset-x-0 top-0 z-40 border-b border-slate-200/85 dark:border-slate-800/90 bg-white/[0.94] dark:bg-[#0d131f]/[0.94] text-slate-900 dark:text-slate-100 backdrop-blur-md pt-safe-top"
      >
        <div className="flex h-12 items-center justify-between gap-2 px-3 sm:px-4">
          {/* Left: Brand & Context */}
          <button
            type="button"
            onClick={() => onSelectArea('inicio')}
            className="flex items-center gap-2 min-w-0 text-left group"
            aria-label="Ir a Inicio del estudio"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-600 text-white font-bold text-xs tracking-tight shadow-xs">
              P3D
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-bold tracking-tight truncate">
                  Pedro 3D Studio
                </span>
                {activeProjectName && isDesktop && (
                  <span className="hidden xl:inline text-xs text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                    / {activeProjectName}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight">
                {activeContextLabel}
              </p>
            </div>
          </button>

          {/* Center (Desktop): 5 Main Areas */}
          {isDesktop && (
            <nav
              aria-label="Áreas principales del estudio"
              data-testid="desktop-area-nav"
              className="flex items-center gap-1 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 p-1 border border-slate-200/80 dark:border-slate-800"
            >
              {STUDIO_AREAS.map((area) => {
                const Icon = AREA_ICONS[area.id];
                const active = activeArea === area.id;
                return (
                  <button
                    key={area.id}
                    type="button"
                    data-testid={`nav-area-${area.id}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onSelectArea(area.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{area.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right: Mode, Theme, Inspector, Clean Screen */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleExperienceMode}
              data-testid="toggle-experience-mode"
              aria-label={`Modo actual: ${experienceMode === 'pro' ? 'Profesional' : 'Simple'}. Cambiar modo`}
              title={
                experienceMode === 'pro'
                  ? 'Modo Profesional activo (todos los controles técnicos). Pulsa para cambiar a Simple.'
                  : 'Modo Simple activo (flujo guiado). Pulsa para activar Modo Profesional.'
              }
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                experienceMode === 'pro'
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{experienceMode === 'pro' ? 'Pro' : 'Simple'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="toggle-theme-btn"
              aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
              title={theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}
              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
              )}
            </button>

            {showInspectorToggle && (
              <button
                type="button"
                onClick={onToggleInspector}
                data-testid="toggle-inspector-btn"
                aria-pressed={inspectorOpen}
                aria-label="Alternar inspector universal"
                title="Inspector universal"
                className={`inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg border transition-colors ${
                  inspectorOpen
                    ? 'border-orange-500/60 bg-orange-500/15 text-orange-600 dark:text-orange-400'
                    : 'border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                }`}
              >
                <PanelRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleCleanScreen}
              data-testid="clean-screen-btn"
              aria-label="Pantalla limpia"
              title="Pantalla limpia (H)"
              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE BOTTOM 5-AREA BAR (iPhone 11 Priority, >=44x44px touch targets, zero horizontal scroll) */}
      {!isDesktop && (
        <nav
          aria-label="Navegación principal móvil"
          data-testid="mobile-bottom-nav"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 dark:border-slate-800 bg-white/[0.97] dark:bg-[#0d131f]/[0.97] backdrop-blur-md pb-safe-nav"
        >
          <div className="grid grid-cols-5 items-stretch px-1 pt-1">
            {STUDIO_AREAS.map((area) => {
              const Icon = AREA_ICONS[area.id];
              const active = activeArea === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  data-testid={`mobile-nav-${area.id}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelectArea(area.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-lg px-1 py-1 text-[11px] font-semibold transition-colors touch-manipulation ${
                    active
                      ? 'text-orange-600 dark:text-orange-400 bg-orange-500/10'
                      : 'text-slate-600 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="leading-none truncate max-w-full">{area.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
