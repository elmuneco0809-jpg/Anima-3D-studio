import { Wrench } from 'lucide-react';
import {
  getCompatibleTallerTools,
  resolveAnimalCreatorModeForKind,
  type ResourceKindId,
  type StudioExperienceMode,
  type TallerToolDescriptor,
} from '../app/navigation';
import type { ViewerSection } from '../components/PedroViewport';

export interface TallerWorkspaceBarProps {
  activeSection: ViewerSection;
  activeAnimalMode: 'mammals' | 'birds' | 'herps' | 'aquatic' | 'arthropods';
  activeAnatomyTab: 'humana' | 'veterinaria' | 'comparada';
  resourceKind: ResourceKindId;
  activeEntityName: string;
  experienceMode: StudioExperienceMode;
  isPlanetStudioActive?: boolean;
  isAudioStudioActive?: boolean;
  isVoiceStudioActive?: boolean;
  isMusicStudioActive?: boolean;
  onSelectResourceKind: (kind: ResourceKindId) => void;
  onSelectTool: (tool: TallerToolDescriptor) => void;
  onOpenPedroBase: () => void;
  onOpenPlanetStudio?: () => void;
  onOpenAudioStudio?: () => void;
  onOpenMusicStudio?: () => void;
}

export const TALLER_RESOURCE_KIND_OPTIONS: readonly { id: ResourceKindId; label: string }[] = [
  { id: 'human', label: 'Humanos' },
  { id: 'animal', label: 'Mamíferos' },
  { id: 'bird', label: 'Aves' },
  { id: 'herp', label: 'Reptiles/Anfibios' },
  { id: 'aquatic', label: 'Acuáticos' },
  { id: 'arthropod', label: 'Artrópodos' },
  { id: 'creature', label: 'Criaturas' },
  { id: 'prop', label: 'Objetos' },
  { id: 'scenario', label: 'Escenarios' },
  { id: 'planet', label: 'Planetas y Espacio' },
];

export default function TallerWorkspaceBar({
  activeSection,
  activeAnimalMode,
  activeAnatomyTab,
  resourceKind,
  activeEntityName,
  experienceMode,
  isPlanetStudioActive = false,
  isAudioStudioActive = false,
  isVoiceStudioActive = false,
  isMusicStudioActive = false,
  onSelectResourceKind,
  onSelectTool,
  onOpenPedroBase,
  onOpenPlanetStudio,
  onOpenAudioStudio,
}: TallerWorkspaceBarProps) {
  const compatibleTools = getCompatibleTallerTools(resourceKind, experienceMode);

  const isToolActive = (tool: TallerToolDescriptor): boolean => {
    if (tool.id === 'planet_studio') return isPlanetStudioActive;
    if (tool.id === 'audio_studio') {
      return isAudioStudioActive || isVoiceStudioActive || isMusicStudioActive;
    }
    if (isPlanetStudioActive || isAudioStudioActive || isVoiceStudioActive || isMusicStudioActive) {
      return false;
    }

    // Never falsely highlight 'comportamiento' simultaneously with the main creator tab
    if (tool.id === 'comportamiento') {
      return false;
    }

    if (tool.id === 'creador_animales') {
      const expectedMode = resolveAnimalCreatorModeForKind(resourceKind);
      return activeSection === 'animales' && (!expectedMode || activeAnimalMode === expectedMode);
    }

    if (tool.targetSection !== activeSection) return false;
    if (tool.targetSection === 'animales' && tool.animalMode) {
      return activeAnimalMode === tool.animalMode;
    }
    if (tool.targetSection === 'anatomia' && tool.anatomyTab) {
      return activeAnatomyTab === tool.anatomyTab;
    }
    return true;
  };

  return (
    <div
      data-testid="taller-context-bar"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] z-30 border-b border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-[#111827] px-3 py-1.5"
    >
      <div className="mx-auto max-w-6xl flex items-center gap-2 overflow-x-auto touch-pan-x no-scrollbar">
        <div className="inline-flex items-center gap-1.5 shrink-0 pr-2 border-r border-slate-200 dark:border-slate-800">
          <Wrench className="w-3.5 h-3.5 text-orange-500 shrink-0" aria-hidden="true" />
          <select
            aria-label="Tipo de recurso en taller"
            data-testid="taller-kind-select"
            value={isPlanetStudioActive ? 'planet' : resourceKind}
            onChange={(e) => onSelectResourceKind(e.target.value as ResourceKindId)}
            className="min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
          >
            {TALLER_RESOURCE_KIND_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {!isPlanetStudioActive && resourceKind === 'human' && (
          <button
            type="button"
            data-testid="taller-tool-pedro-base"
            onClick={onOpenPedroBase}
            className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeSection === 'pedro' &&
              !isAudioStudioActive &&
              !isVoiceStudioActive &&
              !isMusicStudioActive &&
              !isPlanetStudioActive
                ? 'bg-orange-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Visor Pedro
          </button>
        )}

        {compatibleTools.map((tool) => {
          const active = isToolActive(tool);
          const isAudioHighlight = tool.id === 'audio_studio';
          return (
            <button
              key={tool.id}
              type="button"
              data-testid={`taller-tool-${tool.id}`}
              aria-pressed={active}
              onClick={() => onSelectTool(tool)}
              title={tool.description}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? isAudioHighlight
                    ? 'bg-violet-600 text-white'
                    : 'bg-orange-600 text-white'
                  : isAudioHighlight
                    ? 'bg-violet-600/15 border border-violet-500/45 text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tool.shortLabel}
            </button>
          );
        })}

        {onOpenAudioStudio &&
          !isAudioStudioActive &&
          !compatibleTools.some((t) => t.id === 'audio_studio') && (
            <button
              type="button"
              data-testid="taller-quick-audio-studio"
              onClick={onOpenAudioStudio}
              className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 bg-violet-600/15 border border-violet-500/45 text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white transition-colors"
            >
              AUDIO STUDIO
            </button>
          )}

        {onOpenPlanetStudio && !isPlanetStudioActive && resourceKind !== 'planet' && (
          <button
            type="button"
            data-testid="taller-quick-planet-studio"
            onClick={onOpenPlanetStudio}
            className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 bg-sky-600/15 border border-sky-500/40 text-sky-700 dark:text-sky-300 hover:bg-sky-600 hover:text-white transition-colors"
          >
            Planet Studio
          </button>
        )}

        <span className="hidden md:inline-block ml-auto text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[200px] shrink-0">
          {isPlanetStudioActive
            ? 'Planet Studio v1.0'
            : isAudioStudioActive
              ? 'AUDIO STUDIO 2.0'
              : isVoiceStudioActive
                ? 'Voice Studio 2.0'
                : isMusicStudioActive
                  ? 'Music Studio 2.0'
                  : activeEntityName}
        </span>
      </div>
    </div>
  );
}
