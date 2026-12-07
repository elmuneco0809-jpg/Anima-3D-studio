import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Focus,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import {
  getCompatibleInspectorBlocks,
  type InspectorBlockId,
  type ResourceKindId,
  type StudioEngineId,
  type StudioExperienceMode,
} from '../app/navigation';
import { ENGINE_CAPABILITIES } from '../engines/engineAdapters';

export interface UniversalInspectorProps {
  open: boolean;
  onClose: () => void;
  isDesktop: boolean;
  entityName: string;
  entitySubtitle: string;
  resourceKind: ResourceKindId;
  activeEngine: StudioEngineId;
  experienceMode: StudioExperienceMode;
  dimensionsLabel: string;
  isAnimating?: boolean;
  onToggleAnimate?: () => void;
  onFocusCamera?: () => void;
  onResetPoseOrCamera?: () => void;
  outlineEnabled?: boolean;
  onToggleOutline?: () => void;
  onOpenWardrobe?: () => void;
  onOpenFacialLab?: () => void;
  onOpenVoiceLab?: () => void;
  onOpenLocomotion?: () => void;
  onOpenFlight?: () => void;
  onOpenAnatomy?: () => void;
  onOpenDiagnostics?: () => void;
}

const BLOCK_TITLES: Record<InspectorBlockId, string> = {
  transformacion: 'Transformación',
  apariencia: 'Apariencia',
  animacion: 'Animación',
  actuacion: 'Actuación',
  comportamiento: 'Comportamiento',
  avanzado: 'Opciones avanzadas',
};

export default function UniversalInspector({
  open,
  onClose,
  isDesktop,
  entityName,
  entitySubtitle,
  resourceKind,
  activeEngine,
  experienceMode,
  dimensionsLabel,
  isAnimating,
  onToggleAnimate,
  onFocusCamera,
  onResetPoseOrCamera,
  outlineEnabled,
  onToggleOutline,
  onOpenWardrobe,
  onOpenFacialLab,
  onOpenVoiceLab,
  onOpenLocomotion,
  onOpenFlight,
  onOpenAnatomy,
  onOpenDiagnostics,
}: UniversalInspectorProps) {
  const [expandedBlocks, setExpandedBlocks] = useState<Record<InspectorBlockId, boolean>>({
    transformacion: true,
    apariencia: true,
    animacion: true,
    actuacion: false,
    comportamiento: false,
    avanzado: false,
  });

  if (!open) return null;

  const visibleBlocks = getCompatibleInspectorBlocks(resourceKind, experienceMode);
  const engineMeta = ENGINE_CAPABILITIES[activeEngine];

  const toggleBlock = (block: InspectorBlockId) => {
    setExpandedBlocks((prev) => ({ ...prev, [block]: !prev[block] }));
  };

  return (
    <aside
      data-testid="universal-inspector"
      aria-label="Inspector universal"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className={`pointer-events-auto fixed z-30 flex flex-col border border-slate-200/90 dark:border-slate-700/80 bg-white/[0.97] dark:bg-[#111827]/[0.97] text-slate-900 dark:text-slate-100 shadow-2xl backdrop-blur-md ${
        isDesktop
          ? 'right-3 top-[100px] bottom-3 w-[296px] rounded-2xl'
          : 'right-2 left-2 top-[100px] max-h-[52dvh] rounded-2xl'
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-orange-500 shrink-0" aria-hidden="true" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Inspector
            </h2>
          </div>
          <p className="text-sm font-bold truncate mt-0.5">{entityName}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {entitySubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar inspector"
          className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-2">
        {visibleBlocks.map((blockId) => {
          const isOpen = expandedBlocks[blockId];
          return (
            <div
              key={blockId}
              className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleBlock(blockId)}
                aria-expanded={isOpen}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors"
              >
                <span>{BLOCK_TITLES[blockId]}</span>
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                )}
              </button>

              {isOpen && (
                <div className="px-3 pb-3 pt-1 space-y-2 border-t border-slate-200/60 dark:border-slate-800/80 text-xs">
                  {blockId === 'transformacion' && (
                    <>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Dimensiones reales</span>
                        <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                          {dimensionsLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {onFocusCamera && (
                          <button
                            type="button"
                            onClick={onFocusCamera}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-500/60 font-medium"
                          >
                            <Focus className="w-3.5 h-3.5 text-orange-500" aria-hidden="true" />
                            <span>Encuadrar</span>
                          </button>
                        )}
                        {onResetPoseOrCamera && (
                          <button
                            type="button"
                            onClick={onResetPoseOrCamera}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-500/60 font-medium"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                            <span>Restablecer</span>
                          </button>
                        )}
                      </div>
                    </>
                  )}

                  {blockId === 'apariencia' && (
                    <div className="space-y-1.5">
                      {typeof outlineEnabled === 'boolean' && onToggleOutline && (
                        <button
                          type="button"
                          onClick={onToggleOutline}
                          className="w-full flex items-center justify-between min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <span>Contorno estilizado</span>
                          <span className="font-mono-tabular text-[11px] text-orange-500 font-semibold">
                            {outlineEnabled ? 'Activo' : 'Inactivo'}
                          </span>
                        </button>
                      )}
                      {resourceKind === 'human' && onOpenWardrobe && (
                        <button
                          type="button"
                          onClick={onOpenWardrobe}
                          className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-500/60 text-left font-medium"
                        >
                          Abrir Vestidor y accesorios
                        </button>
                      )}
                      {(resourceKind === 'human' ||
                        resourceKind === 'animal' ||
                        resourceKind === 'bird' ||
                        resourceKind === 'herp' ||
                        resourceKind === 'aquatic') &&
                        onOpenAnatomy && (
                          <button
                            type="button"
                            onClick={onOpenAnatomy}
                            className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-500/60 text-left font-medium"
                          >
                            {resourceKind === 'human'
                              ? 'Explorar Anatomía humana'
                              : 'Abrir Laboratorio veterinario'}
                          </button>
                        )}
                    </div>
                  )}

                  {blockId === 'animacion' && (
                    <div className="space-y-1.5">
                      {onToggleAnimate && (
                        <button
                          type="button"
                          onClick={onToggleAnimate}
                          className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-semibold"
                        >
                          {isAnimating ? (
                            <>
                              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Pausar animación</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Reproducir animación</span>
                            </>
                          )}
                        </button>
                      )}
                      {resourceKind === 'human' && onOpenLocomotion && (
                        <button
                          type="button"
                          onClick={onOpenLocomotion}
                          className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-500/60 text-left font-medium"
                        >
                          Abrir Laboratorio de Locomoción
                        </button>
                      )}
                      {(resourceKind === 'bird' || resourceKind === 'arthropod') && onOpenFlight && (
                        <button
                          type="button"
                          onClick={onOpenFlight}
                          className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-500/60 text-left font-medium"
                        >
                          Abrir Laboratorio de Vuelo
                        </button>
                      )}
                    </div>
                  )}

                  {blockId === 'actuacion' && resourceKind === 'human' && (
                    <div className="space-y-1.5">
                      {onOpenVoiceLab && (
                        <button
                          type="button"
                          onClick={onOpenVoiceLab}
                          className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-500/60 text-left font-medium"
                        >
                          Voz y sincronización labial
                        </button>
                      )}
                      {onOpenFacialLab && (
                        <button
                          type="button"
                          onClick={onOpenFacialLab}
                          className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-500/60 text-left font-medium"
                        >
                          Laboratorio facial avanzado
                        </button>
                      )}
                    </div>
                  )}

                  {blockId === 'comportamiento' && (
                    <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      Los controles de conducta autónoma, superficie y alerta se editan directamente en el panel del creador especializado activo sin pérdida de parámetros.
                    </p>
                  )}

                  {blockId === 'avanzado' && (
                    <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                      <div className="flex items-center justify-between">
                        <span>Motor activo</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {engineMeta.shortName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Exportación ANIMA</span>
                        <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">
                          {engineMeta.supportsAnimaExport ? 'Compatible' : 'No aplica'}
                        </span>
                      </div>
                      {onOpenDiagnostics && (
                        <button
                          type="button"
                          onClick={onOpenDiagnostics}
                          className="w-full mt-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-500/60 text-left font-semibold text-sky-600 dark:text-sky-400"
                        >
                          Ver diagnóstico técnico real
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
