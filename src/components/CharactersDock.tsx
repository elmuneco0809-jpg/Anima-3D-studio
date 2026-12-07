import { Bird, Bug, Pause, PawPrint, Pencil, PenTool, Play, Plus, Skull, Sparkles, Waves } from 'lucide-react';
import {
  ANIMA_CHARACTERS_CATALOG,
  characterConfigToDescriptor,
  findAnimaCharacter,
  resolveAnimaActionLabel,
  type AnimaActionId,
  type AnimaCharacterId,
  type CharacterConfig,
} from '../../assets/characters';
import { buildAnimalDescriptor, type AnimalConfig } from '../../assets/animals';
import { buildBirdDescriptor, type BirdConfig } from '../../assets/birds';
import {
  buildAmphibianDescriptor,
  buildReptileDescriptor,
  type AmphibianConfig,
  type ReptileConfig,
} from '../../assets/herps';
import { buildAquaticDescriptor, type AquaticConfig } from '../../assets/aquatic';
import { buildArthropodDescriptor, type ArthropodConfig } from '../../assets/arthropods';
import { buildCreatureDescriptor, type CreatureConfig } from '../../assets/creatures';
import CollapsibleDockShell from './CollapsibleDockShell';

export interface CharactersDockProps {
  activeCharacterId: AnimaCharacterId;
  activeAction: AnimaActionId;
  outlineEnabled: boolean;
  animPlaying: boolean;
  customCharacters: readonly CharacterConfig[];
  customAnimals: readonly AnimalConfig[];
  customBirds: readonly BirdConfig[];
  customReptiles: readonly ReptileConfig[];
  customAmphibians: readonly AmphibianConfig[];
  customAquatic: readonly AquaticConfig[];
  customArthropods: readonly ArthropodConfig[];
  customCreatures: readonly CreatureConfig[];
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  onSelectCharacter: (id: AnimaCharacterId) => void;
  onSelectAction: (action: AnimaActionId) => void;
  onToggleOutline: () => void;
  onToggleAnimPlaying: () => void;
  onOpenCreatorNew: () => void;
  onEditCustomCharacter: (id: string) => void;
  onEditCustomAnimal: (id: string) => void;
  onEditCustomBird: (id: string) => void;
  onEditCustomHerp: (id: string) => void;
  onEditCustomAquatic: (id: string) => void;
  onEditCustomArthropod: (id: string) => void;
  onEditCustomCreature: (id: string) => void;
}

export default function CharactersDock({
  activeCharacterId,
  activeAction,
  outlineEnabled,
  animPlaying,
  customCharacters,
  customAnimals,
  customBirds,
  customReptiles,
  customAmphibians,
  customAquatic,
  customArthropods,
  customCreatures,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  onToggleDockExpanded,
  onSelectCharacter,
  onSelectAction,
  onToggleOutline,
  onToggleAnimPlaying,
  onOpenCreatorNew,
  onEditCustomCharacter,
  onEditCustomAnimal,
  onEditCustomBird,
  onEditCustomHerp,
  onEditCustomAquatic,
  onEditCustomArthropod,
  onEditCustomCreature,
}: CharactersDockProps) {
  const customHumanDescriptors = customCharacters.map(characterConfigToDescriptor);
  const customAnimalDescriptors = customAnimals.map(buildAnimalDescriptor);
  const customBirdDescriptors = customBirds.map(buildBirdDescriptor);
  const customHerpDescriptors = [
    ...customReptiles.map(buildReptileDescriptor),
    ...customAmphibians.map(buildAmphibianDescriptor),
  ];
  const customAquaticDescriptors = customAquatic.map(buildAquaticDescriptor);
  const customArthropodDescriptors = customArthropods.map(buildArthropodDescriptor);
  const customCreatureDescriptors = customCreatures.map(buildCreatureDescriptor);
  const activeChar =
    customHumanDescriptors.find((c) => c.id === activeCharacterId) ??
    customAnimalDescriptors.find((c) => c.id === activeCharacterId) ??
    customBirdDescriptors.find((c) => c.id === activeCharacterId) ??
    customHerpDescriptors.find((c) => c.id === activeCharacterId) ??
    customAquaticDescriptors.find((c) => c.id === activeCharacterId) ??
    customArthropodDescriptors.find((c) => c.id === activeCharacterId) ??
    customCreatureDescriptors.find((c) => c.id === activeCharacterId) ??
    findAnimaCharacter(activeCharacterId);
  const activeSwatch =
    activeChar.kind === 'human' || activeChar.kind === 'bird'
      ? activeChar.palette.shirt
      : activeChar.palette.skin;
  const isCustomHumanActive = customHumanDescriptors.some((c) => c.id === activeChar.id);
  const isCustomAnimalActive = customAnimalDescriptors.some((c) => c.id === activeChar.id);
  const isCustomBirdActive = customBirdDescriptors.some((c) => c.id === activeChar.id);
  const isCustomHerpActive = customHerpDescriptors.some((c) => c.id === activeChar.id);
  const isCustomAquaticActive = customAquaticDescriptors.some((c) => c.id === activeChar.id);
  const isCustomArthropodActive = customArthropodDescriptors.some((c) => c.id === activeChar.id);
  const isCustomCreatureActive = customCreatureDescriptors.some((c) => c.id === activeChar.id);

  const quickActions = (
    <button
      type="button"
      aria-pressed={animPlaying}
      aria-label={animPlaying ? 'Pausar animación' : 'Reanudar animación'}
      onClick={onToggleAnimPlaying}
      className="inline-flex items-center justify-center gap-1 min-h-[40px] min-w-[40px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 active:bg-slate-100 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
    >
      {animPlaying ? (
        <Pause className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
      ) : (
        <Play className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
      )}
      <span>{animPlaying ? 'Pausa' : 'Play'}</span>
    </button>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Selector de personajes y movimientos"
      summaryTitle={activeChar.name}
      summaryMeta={`${resolveAnimaActionLabel(activeAction, activeChar)} · ${activeChar.heightMeters.toFixed(2)} m`}
      summaryAccentColor={activeSwatch}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1060px,97vw)]"
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      {/* Row 1: Original 6 ANIMA characters */}
      <div
        role="group"
        aria-label="Personajes originales"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center pb-0.5 sm:pb-0"
      >
        {ANIMA_CHARACTERS_CATALOG.map((character) => {
          const isActive = character.id === activeCharacterId;
          const swatchColor =
            character.kind === 'human' ? character.palette.shirt : character.palette.skin;
          return (
            <button
              key={character.id}
              type="button"
              aria-pressed={isActive}
              aria-label={`Personaje ${character.name}`}
              onClick={() => onSelectCharacter(character.id)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: swatchColor }}
              />
              <span>{character.shortName}</span>
              <span
                className={`hidden md:inline font-mono-tabular text-[11px] ${
                  isActive ? 'text-slate-300' : 'text-slate-400'
                }`}
              >
                {character.heightMeters.toFixed(2)} m
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenCreatorNew}
          aria-label="Abrir creador de personajes"
          className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[38px] px-2.5 py-1.5 rounded-xl border border-dashed border-orange-300 bg-orange-50/70 text-orange-700 hover:bg-orange-100/80 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Crear</span>
        </button>
      </div>

      {/* Row 1B: «Mis personajes» saved custom human characters */}
      {customHumanDescriptors.length > 0 && (
        <div
          role="group"
          aria-label="Mis personajes"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center pt-1 border-t border-slate-100 pb-0.5 sm:pb-0"
        >
          <span className="text-[11px] font-semibold text-slate-500 pr-1 whitespace-nowrap shrink-0">
            Mis personajes:
          </span>
          {customHumanDescriptors.map((character) => {
            const isActive = character.id === activeCharacterId;
            return (
              <button
                key={character.id}
                type="button"
                aria-pressed={isActive}
                aria-label={`Personaje personalizado ${character.name}`}
                onClick={() => onSelectCharacter(character.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-orange-50/60 text-slate-800 border border-orange-200/70 hover:bg-orange-100/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: character.palette.shirt }}
                />
                <span>{character.shortName}</span>
                <span
                  className={`hidden md:inline font-mono-tabular text-[11px] ${
                    isActive ? 'text-orange-100' : 'text-slate-500'
                  }`}
                >
                  {character.heightMeters.toFixed(2)} m
                </span>
              </button>
            );
          })}
          {isCustomHumanActive && (
            <button
              type="button"
              onClick={() => onEditCustomCharacter(activeChar.id)}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}
        </div>
      )}

      {/* Row 1C: «Mis animales» saved custom animals */}
      {customAnimalDescriptors.length > 0 && (
        <div
          role="group"
          aria-label="Mis animales"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center pt-1 border-t border-slate-100 pb-0.5 sm:pb-0"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 pr-1 whitespace-nowrap shrink-0">
            <PawPrint className="w-3 h-3 text-amber-600 shrink-0" aria-hidden="true" />
            <span>Mis animales:</span>
          </span>
          {customAnimalDescriptors.map((animal) => {
            const isActive = animal.id === activeCharacterId;
            return (
              <button
                key={animal.id}
                type="button"
                aria-pressed={isActive}
                aria-label={`Animal personalizado ${animal.name}`}
                onClick={() => onSelectCharacter(animal.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50/70 text-slate-800 border border-amber-200/80 hover:bg-amber-100/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: animal.palette.skin }}
                />
                <span>{animal.shortName}</span>
                <span
                  className={`hidden md:inline font-mono-tabular text-[11px] ${
                    isActive ? 'text-amber-100' : 'text-slate-500'
                  }`}
                >
                  {animal.heightMeters.toFixed(2)} m
                </span>
              </button>
            );
          })}
          {isCustomAnimalActive && (
            <button
              type="button"
              onClick={() => onEditCustomAnimal(activeChar.id)}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              <span>Editar animal</span>
            </button>
          )}
        </div>
      )}

      {/* Row 1D: «Mis aves» saved custom birds */}
      {customBirdDescriptors.length > 0 && (
        <div
          role="group"
          aria-label="Mis aves"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center pt-1 border-t border-slate-100 pb-0.5 sm:pb-0"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 pr-1 whitespace-nowrap shrink-0">
            <Bird className="w-3 h-3 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>Mis aves:</span>
          </span>
          {customBirdDescriptors.map((bird) => {
            const isActive = bird.id === activeCharacterId;
            return (
              <button
                key={bird.id}
                type="button"
                aria-pressed={isActive}
                aria-label={`Ave personalizada ${bird.name}`}
                onClick={() => onSelectCharacter(bird.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50/70 text-slate-800 border border-emerald-200/80 hover:bg-emerald-100/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: bird.palette.shirt }}
                />
                <span>{bird.shortName}</span>
                <span
                  className={`hidden md:inline font-mono-tabular text-[11px] ${
                    isActive ? 'text-emerald-100' : 'text-slate-500'
                  }`}
                >
                  {bird.heightMeters.toFixed(2)} m
                </span>
              </button>
            );
          })}
          {isCustomBirdActive && (
            <button
              type="button"
              onClick={() => onEditCustomBird(activeChar.id)}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>Editar ave</span>
            </button>
          )}
        </div>
      )}

      {/* Row 1E: «Mis reptiles y anfibios» saved custom reptiles & amphibians */}
      {customHerpDescriptors.length > 0 && (
        <div
          role="group"
          aria-label="Mis reptiles y anfibios"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center pt-1 border-t border-slate-100 pb-0.5 sm:pb-0"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 pr-1 whitespace-nowrap shrink-0">
            <Sparkles className="w-3 h-3 text-teal-600 shrink-0" aria-hidden="true" />
            <span>Mis reptiles y anfibios:</span>
          </span>
          {customHerpDescriptors.map((herp) => {
            const isActive = herp.id === activeCharacterId;
            return (
              <button
                key={herp.id}
                type="button"
                aria-pressed={isActive}
                aria-label={`Reptil o anfibio personalizado ${herp.name}`}
                onClick={() => onSelectCharacter(herp.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-teal-50/70 text-slate-800 border border-teal-200/80 hover:bg-teal-100/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: herp.palette.skin }}
                />
                <span>{herp.shortName}</span>
                <span
                  className={`hidden md:inline font-mono-tabular text-[11px] ${
                    isActive ? 'text-teal-100' : 'text-slate-500'
                  }`}
                >
                  {herp.heightMeters.toFixed(2)} m
                </span>
              </button>
            );
          })}
          {isCustomHerpActive && (
            <button
              type="button"
              onClick={() => onEditCustomHerp(activeChar.id)}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}
        </div>
      )}

      {/* Row 1F: «Mis animales acuáticos» saved custom aquatic life */}
      {customAquaticDescriptors.length > 0 && (
        <div
          role="group"
          aria-label="Mis animales acuáticos"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center pt-1 border-t border-slate-100 pb-0.5 sm:pb-0"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 pr-1 whitespace-nowrap shrink-0">
            <Waves className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
            <span>Vida acuática:</span>
          </span>
          {customAquaticDescriptors.map((aq) => {
            const isActive = aq.id === activeCharacterId;
            return (
              <button
                key={aq.id}
                type="button"
                aria-pressed={isActive}
                aria-label={`Animal acuático personalizado ${aq.name}`}
                onClick={() => onSelectCharacter(aq.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-sky-50/70 text-slate-800 border border-sky-200/80 hover:bg-sky-100/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: aq.palette.skin }}
                />
                <span>{aq.shortName}</span>
                <span
                  className={`hidden md:inline font-mono-tabular text-[11px] ${
                    isActive ? 'text-sky-100' : 'text-slate-500'
                  }`}
                >
                  {aq.heightMeters.toFixed(2)} m
                </span>
              </button>
            );
          })}
          {isCustomAquaticActive && (
            <button
              type="button"
              onClick={() => onEditCustomAquatic(activeChar.id)}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}
        </div>
      )}

      {/* Row 1G: «Mis artrópodos» saved custom arthropods */}
      {customArthropodDescriptors.length > 0 && (
        <div
          role="group"
          aria-label="Mis artrópodos"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center pt-1 border-t border-slate-100 pb-0.5 sm:pb-0"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 pr-1 whitespace-nowrap shrink-0">
            <Bug className="w-3 h-3 text-amber-600 shrink-0" aria-hidden="true" />
            <span>Artrópodos:</span>
          </span>
          {customArthropodDescriptors.map((art) => {
            const isActive = art.id === activeCharacterId;
            return (
              <button
                key={art.id}
                type="button"
                aria-pressed={isActive}
                aria-label={`Artrópodo personalizado ${art.name}`}
                onClick={() => onSelectCharacter(art.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 ${
                  isActive
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50/70 text-slate-800 border border-amber-200/80 hover:bg-amber-100/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: art.palette.skin }}
                />
                <span>{art.shortName}</span>
                <span
                  className={`hidden md:inline font-mono-tabular text-[11px] ${
                    isActive ? 'text-amber-100' : 'text-slate-500'
                  }`}
                >
                  {Math.round(art.heightMeters * 1000)} mm
                </span>
              </button>
            );
          })}
          {isCustomArthropodActive && (
            <button
              type="button"
              onClick={() => onEditCustomArthropod(activeChar.id)}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}
        </div>
      )}

      {/* Row 1H: «Mis criaturas» saved custom creatures */}
      {customCreatureDescriptors.length > 0 && (
        <div
          role="group"
          aria-label="Mis criaturas"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center pt-1 border-t border-slate-100 pb-0.5 sm:pb-0"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 pr-1 whitespace-nowrap shrink-0">
            <Skull className="w-3 h-3 text-purple-700 shrink-0" aria-hidden="true" />
            <span>Criaturas:</span>
          </span>
          {customCreatureDescriptors.map((cr) => {
            const isActive = cr.id === activeCharacterId;
            return (
              <button
                key={cr.id}
                type="button"
                aria-pressed={isActive}
                aria-label={`Criatura personalizada ${cr.name}`}
                onClick={() => onSelectCharacter(cr.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'bg-purple-50/70 text-slate-800 border border-purple-200/80 hover:bg-purple-100/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: cr.palette.skin }}
                />
                <span>{cr.shortName}</span>
                <span
                  className={`hidden md:inline font-mono-tabular text-[11px] ${
                    isActive ? 'text-purple-100' : 'text-slate-500'
                  }`}
                >
                  {cr.heightMeters.toFixed(2)} m
                </span>
              </button>
            );
          })}
          {isCustomCreatureActive && (
            <button
              type="button"
              onClick={() => onEditCustomCreature(activeChar.id)}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-purple-700 shrink-0" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}
        </div>
      )}

      {/* Row 2: Actions + Contorno + Play/Pause */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 border-t border-slate-100">
        <div
          role="group"
          aria-label="Movimientos del personaje"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full sm:flex-wrap sm:justify-center pb-0.5 sm:pb-0"
        >
          {activeChar.supportedAnimations.map((actionId) => {
            const isActive = activeAction === actionId;
            return (
              <button
                key={actionId}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectAction(actionId)}
                className={`min-h-[38px] sm:min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-slate-100/90 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950'
                }`}
              >
                {resolveAnimaActionLabel(actionId, activeChar)}
              </button>
            );
          })}
        </div>

        <div className="hidden sm:block h-6 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />

        <div className="inline-flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-pressed={outlineEnabled}
            aria-label="Contorno estilo caricatura"
            onClick={onToggleOutline}
            className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
              outlineEnabled
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <PenTool className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Contorno</span>
          </button>

          <button
            type="button"
            aria-pressed={animPlaying}
            aria-label={animPlaying ? 'Pausar animación' : 'Reanudar animación'}
            onClick={onToggleAnimPlaying}
            className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            {animPlaying ? (
              <Pause className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
            )}
            <span>{animPlaying ? 'Pausa' : 'Reproducir'}</span>
          </button>
        </div>
      </div>
    </CollapsibleDockShell>
  );
}


