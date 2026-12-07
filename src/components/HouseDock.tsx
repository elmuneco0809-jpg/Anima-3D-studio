import type { ReactNode } from 'react';
import {
  DoorClosed,
  DoorOpen,
  Eye,
  EyeOff,
  Home,
  MapPin,
  Moon,
  Pencil,
  RotateCw,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  ANIMA_CHARACTERS_CATALOG,
  characterConfigToDescriptor,
  getDefaultHouseCompanionSpot,
  resolveAnimaActionLabel,
  type AnimaActionId,
  type AnimaCharacterId,
  type CharacterConfig,
} from '../../assets/characters';
import { buildAnimalDescriptor, type AnimalConfig } from '../../assets/animals';
import {
  buildBirdDescriptor,
  getBirdAnchorsForScenario,
  type BirdConfig,
  type BirdPerchSurface,
} from '../../assets/birds';
import {
  buildAmphibianDescriptor,
  buildReptileDescriptor,
  type AmphibianConfig,
  type ReptileConfig,
} from '../../assets/herps';
import { buildAquaticDescriptor, type AquaticConfig } from '../../assets/aquatic';
import { buildArthropodDescriptor, type ArthropodConfig } from '../../assets/arthropods';
import { buildCreatureDescriptor, type CreatureConfig } from '../../assets/creatures';
import {
  HOUSE_ROOMS,
  HOUSE_VIEWS,
  PEDRO_HOUSE_SPOTS,
  getHouseRoom,
  type HouseDoorId,
  type HouseDoorOpenStates,
  type HouseRoomId,
  type HouseViewId,
} from '../../assets/house';
import type { ScenarioId } from '../../assets/train';
import type { PedroDisplayMode } from '../character/pedroGlbAdapter';
import { PEDRO_POSES, type PedroPoseId } from '../character/pedroPose';
import CollapsibleDockShell from './CollapsibleDockShell';
import { PedroSourceSwitcher } from './GlbModelDrawer';
import { ScenarioSwitcher } from './TrainDock';

export interface HouseCompanionState {
  visible: boolean;
  room: HouseRoomId;
  x: number;
  y?: number;
  z: number;
  yaw: number;
  action: AnimaActionId;
  perchAnchorId?: string;
  perchSurface?: BirdPerchSurface;
}

export type HouseCompanionsMap = Record<string, HouseCompanionState>;

export interface HouseDockProps {
  activeScenario: ScenarioId;
  activeHouseView: HouseViewId;
  isFreeOrbit: boolean;
  showRoof: boolean;
  doors: HouseDoorOpenStates;
  isNight: boolean;
  pedroVisible: boolean;
  pedroRoom: HouseRoomId;
  activePose: PedroPoseId;
  hasGlb: boolean;
  pedroDisplayMode: PedroDisplayMode;
  companions: HouseCompanionsMap;
  customCharacters: readonly CharacterConfig[];
  customAnimals: readonly AnimalConfig[];
  customBirds: readonly BirdConfig[];
  customReptiles: readonly ReptileConfig[];
  customAmphibians: readonly AmphibianConfig[];
  customAquatic: readonly AquaticConfig[];
  customArthropods: readonly ArthropodConfig[];
  customCreatures: readonly CreatureConfig[];
  companionsDrawerOpen: boolean;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  glbDrawerSlot?: ReactNode;
  partsDrawerSlot?: ReactNode;
  onToggleDockExpanded: () => void;
  onSelectScenario: (scenario: ScenarioId) => void;
  onSelectHouseView: (viewId: HouseViewId) => void;
  onToggleRoof: () => void;
  onToggleDoor: (doorId: HouseDoorId) => void;
  onToggleNight: () => void;
  onPlacePedroInRoom: (roomId: HouseRoomId) => void;
  onTogglePedroVisible: () => void;
  onRotatePedro: () => void;
  onSelectPose: (poseId: PedroPoseId) => void;
  onChangePedroDisplayMode: (mode: PedroDisplayMode) => void;
  onToggleCompanionsDrawer: () => void;
  onToggleHouseCompanion: (id: AnimaCharacterId) => void;
  onMoveHouseCompanionToRoom: (id: AnimaCharacterId, room: HouseRoomId) => void;
  onSelectHouseBirdAnchor: (id: AnimaCharacterId, anchorId: string) => void;
  onChangeHouseCompanionAction: (id: AnimaCharacterId, action: AnimaActionId) => void;
  onEnterSceneEdit: () => void;
}

export default function HouseDock({
  activeScenario,
  activeHouseView,
  isFreeOrbit,
  showRoof,
  doors,
  isNight,
  pedroVisible,
  pedroRoom,
  activePose,
  hasGlb,
  pedroDisplayMode,
  companions,
  customCharacters,
  customAnimals,
  customBirds,
  customReptiles,
  customAmphibians,
  customAquatic,
  customArthropods,
  customCreatures,
  companionsDrawerOpen,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  glbDrawerSlot,
  partsDrawerSlot,
  onToggleDockExpanded,
  onSelectScenario,
  onSelectHouseView,
  onToggleRoof,
  onToggleDoor,
  onToggleNight,
  onPlacePedroInRoom,
  onTogglePedroVisible,
  onRotatePedro,
  onSelectPose,
  onChangePedroDisplayMode,
  onToggleCompanionsDrawer,
  onToggleHouseCompanion,
  onMoveHouseCompanionToRoom,
  onSelectHouseBirdAnchor,
  onChangeHouseCompanionAction,
  onEnterSceneEdit,
}: HouseDockProps) {
  const casaBirdAnchors = getBirdAnchorsForScenario('casa');
  const allCharacters = [
    ...ANIMA_CHARACTERS_CATALOG,
    ...customCharacters.map(characterConfigToDescriptor),
    ...customAnimals.map(buildAnimalDescriptor),
    ...customBirds.map(buildBirdDescriptor),
    ...customReptiles.map(buildReptileDescriptor),
    ...customAmphibians.map(buildAmphibianDescriptor),
    ...customAquatic.map(buildAquaticDescriptor),
    ...customArthropods.map(buildArthropodDescriptor),
    ...customCreatures.map(buildCreatureDescriptor),
  ];
  const visibleCompanionsCount = allCharacters.filter(
    (c) => companions[c.id]?.visible
  ).length;
  const activeViewMeta = HOUSE_VIEWS.find((v) => v.id === activeHouseView) ?? HOUSE_VIEWS[1];
  const pedroRoomMeta = getHouseRoom(pedroRoom);

  const aboveDockNode = (
    <>
      {glbDrawerSlot}
      {partsDrawerSlot}

      {companionsDrawerOpen && (
        <section
          id="house-companions-drawer"
          aria-label="Personajes adicionales en la casa"
          className="pointer-events-auto mb-2 w-full max-w-[min(980px,96vw)] rounded-2xl bg-white border border-slate-200 shadow-lg shadow-slate-900/10 p-2.5 max-h-[38dvh] overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-slate-100">
            <span className="text-xs font-semibold text-slate-800">
              Personajes en la casa ({visibleCompanionsCount}/{allCharacters.length})
            </span>
            <button
              type="button"
              onClick={onToggleCompanionsDrawer}
              aria-label="Cerrar panel de personajes en la casa"
              className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {allCharacters.map((character, idx) => {
              const fallbackSpot = getDefaultHouseCompanionSpot(character.id, idx);
              const state: HouseCompanionState = companions[character.id] ?? {
                visible: false,
                room: fallbackSpot.room,
                x: fallbackSpot.x,
                z: fallbackSpot.z,
                yaw: fallbackSpot.yaw,
                action: fallbackSpot.action,
              };
              const swatch =
                character.kind === 'human' ? character.palette.shirt : character.palette.skin;
              return (
                <div
                  key={character.id}
                  className={`flex flex-col gap-1.5 rounded-xl border p-2 transition-colors ${
                    state.visible
                      ? 'bg-orange-50/60 border-orange-200'
                      : 'bg-slate-50/70 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-pressed={state.visible}
                      aria-label={`${state.visible ? 'Quitar' : 'Agregar'} a ${character.name} en la casa`}
                      onClick={() => onToggleHouseCompanion(character.id)}
                      className="inline-flex items-center gap-1.5 text-left min-w-0"
                    >
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: swatch }}
                      />
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {character.name}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-slate-500 shrink-0">
                        {character.heightMeters.toFixed(2)} m
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={state.visible}
                      onClick={() => onToggleHouseCompanion(character.id)}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        state.visible
                          ? 'bg-orange-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {state.visible ? 'En casa' : 'Agregar'}
                    </button>
                  </div>

                  {state.visible && (
                    <div className="flex items-center gap-1.5">
                      {character.kind === 'bird' ? (
                        <select
                          aria-label={`Posadero de ${character.name}`}
                          data-testid={`house-bird-anchor-${character.id}`}
                          value={state.perchAnchorId ?? casaBirdAnchors[0].id}
                          onChange={(e) =>
                            onSelectHouseBirdAnchor(character.id, e.target.value)
                          }
                          className="flex-1 min-w-0 h-7 rounded-lg border border-emerald-200 bg-white px-1.5 text-[11px] font-medium text-slate-700"
                        >
                          {casaBirdAnchors.map((anchor) => (
                            <option key={anchor.id} value={anchor.id}>
                              {anchor.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select
                          aria-label={`Habitación de ${character.name}`}
                          value={state.room}
                          onChange={(e) =>
                            onMoveHouseCompanionToRoom(character.id, e.target.value as HouseRoomId)
                          }
                          className="flex-1 min-w-0 h-7 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-700"
                        >
                          {HOUSE_ROOMS.map((room) => (
                            <option key={room.id} value={room.id}>
                              {room.label}
                            </option>
                          ))}
                        </select>
                      )}

                      <select
                        aria-label={`Movimiento de ${character.name}`}
                        value={state.action}
                        onChange={(e) =>
                          onChangeHouseCompanionAction(
                            character.id,
                            e.target.value as AnimaActionId
                          )
                        }
                        className="flex-1 min-w-0 h-7 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-700"
                      >
                        {character.supportedAnimations.map((act) => (
                          <option key={act} value={act}>
                            {resolveAnimaActionLabel(act, character)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );

  const quickActions = (
    <>
      <button
        type="button"
        aria-pressed={isNight}
        aria-label={isNight ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
        onClick={onToggleNight}
        className={`inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
          isNight
            ? 'bg-slate-900 text-amber-200 border-slate-900'
            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
        }`}
      >
        {isNight ? (
          <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={onEnterSceneEdit}
        aria-label="Editar escena"
        className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl bg-orange-600 text-white hover:bg-orange-700 active:bg-orange-800 text-xs font-semibold shadow-xs transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Editar</span>
      </button>
    </>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Controles de la casa y ubicación de Pedro"
      summaryTitle={`Casa · ${activeViewMeta.shortLabel}`}
      summaryMeta={`${pedroVisible ? `Pedro: ${pedroRoomMeta.label}` : 'Pedro oculto'} · ${
        isNight ? 'Noche' : 'Día'
      }`}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1160px,97vw)]"
      aboveDockSlot={aboveDockNode}
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      {/* Row 1: Scenario switcher + House & Room camera views */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
          <ScenarioSwitcher
            activeScenario={activeScenario}
            onSelectScenario={onSelectScenario}
          />
          <button
            type="button"
            onClick={onEnterSceneEdit}
            aria-label="Editar escena"
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-orange-600 text-white hover:bg-orange-700 text-[11px] sm:text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Editar escena</span>
          </button>
          <div
            className="hidden sm:block h-6 w-px bg-slate-200 mx-0.5 shrink-0"
            aria-hidden="true"
          />
          <div
            role="group"
            aria-label="Vistas de la casa y habitaciones"
            className="flex items-center gap-1 overflow-x-auto sm:flex-wrap sm:justify-center pb-0.5 sm:pb-0"
          >
            {HOUSE_VIEWS.map((view) => {
              const isActive = !isFreeOrbit && activeHouseView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectHouseView(view.id)}
                  className={`min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  <span className="sm:hidden">{view.shortLabel}</span>
                  <span className="hidden sm:inline">{view.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Scenario toggles (Techo, Puertas, Noche) + Pedro Pose & Cast */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 border-t border-slate-100">
          <div
            role="group"
            aria-label="Controles de techo, puertas y modo noche"
            className="grid grid-cols-4 sm:inline-flex items-center gap-1 w-full sm:w-auto"
          >
            <button
              type="button"
              aria-pressed={showRoof}
              onClick={onToggleRoof}
              className={`inline-flex items-center justify-center gap-1 min-h-[36px] px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                showRoof
                  ? 'bg-amber-700 text-white border-amber-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Techo</span>
            </button>

            <button
              type="button"
              aria-pressed={doors.patio}
              aria-label="Puerta de cocina al patio"
              onClick={() => onToggleDoor('patio')}
              className={`inline-flex items-center justify-center gap-1 min-h-[36px] px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                doors.patio
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {doors.patio ? (
                <DoorOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <DoorClosed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="sm:hidden">P. patio</span>
              <span className="hidden sm:inline">Puerta patio</span>
            </button>

            <button
              type="button"
              aria-pressed={doors.bedroom}
              aria-label="Puerta del dormitorio"
              onClick={() => onToggleDoor('bedroom')}
              className={`inline-flex items-center justify-center gap-1 min-h-[36px] px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                doors.bedroom
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {doors.bedroom ? (
                <DoorOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <DoorClosed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="sm:hidden">P. dorm.</span>
              <span className="hidden sm:inline">Puerta dorm.</span>
            </button>

            <button
              type="button"
              aria-pressed={isNight}
              aria-label="Modo noche"
              onClick={onToggleNight}
              className={`inline-flex items-center justify-center gap-1 min-h-[36px] px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                isNight
                  ? 'bg-slate-900 text-amber-200 border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {isNight ? (
                <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="sm:hidden">Noche</span>
              <span className="hidden sm:inline">{isNight ? 'Modo noche' : 'Modo día'}</span>
            </button>
          </div>

          <div className="hidden sm:block h-6 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />

          {/* Pedro placement inside the house or patio */}
          <div className="flex flex-wrap items-center justify-center gap-1 w-full sm:w-auto">
            <div
              role="group"
              aria-label="Ubicar a Pedro en la casa o patio"
              className="inline-flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-xl overflow-x-auto max-w-full"
            >
              <span className="inline-flex items-center gap-1 pl-2 pr-1 text-[11px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
                <MapPin className="w-3 h-3 text-orange-600 shrink-0" aria-hidden="true" />
                <span>Pedro:</span>
              </span>
              {PEDRO_HOUSE_SPOTS.map((spot) => {
                const isHere = pedroVisible && pedroRoom === spot.room;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    aria-pressed={isHere}
                    aria-label={`Colocar a Pedro en ${spot.label}`}
                    onClick={() => onPlacePedroInRoom(spot.room)}
                    className={`min-h-[32px] px-2 py-1 rounded-[10px] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      isHere
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
                    }`}
                  >
                    {spot.shortLabel}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onRotatePedro}
              disabled={!pedroVisible}
              aria-label="Girar a Pedro 45 grados"
              title="Girar a Pedro 45°"
              className="inline-flex items-center gap-1 min-h-[34px] px-2 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <RotateCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Girar</span>
            </button>

            <button
              type="button"
              aria-pressed={pedroVisible}
              onClick={onTogglePedroVisible}
              aria-label={pedroVisible ? 'Ocultar a Pedro' : 'Mostrar a Pedro'}
              title={pedroVisible ? 'Ocultar a Pedro' : 'Mostrar a Pedro'}
              className={`inline-flex items-center gap-1 min-h-[34px] px-2 py-1 rounded-xl border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                pedroVisible
                  ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  : 'bg-slate-100 text-slate-500 border-slate-200 hover:text-slate-800'
              }`}
            >
              {pedroVisible ? (
                <Eye className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden lg:inline">{pedroVisible ? 'Visible' : 'Oculto'}</span>
            </button>

            <button
              type="button"
              aria-expanded={companionsDrawerOpen}
              aria-controls="house-companions-drawer"
              onClick={onToggleCompanionsDrawer}
              aria-label="Agregar otros personajes a la casa"
              className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                companionsDrawerOpen || visibleCompanionsCount > 0
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Elenco</span>
              {visibleCompanionsCount > 0 && (
                <span className="font-mono-tabular text-[10px] opacity-85">
                  ({visibleCompanionsCount})
                </span>
              )}
            </button>

            {pedroDisplayMode !== 'glb' && (
              <div
                role="group"
                aria-label="Pose de Pedro en la casa"
                className="inline-flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-xl shrink-0"
              >
                {PEDRO_POSES.map((pose) => {
                  const isActive = activePose === pose.id;
                  return (
                    <button
                      key={pose.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onSelectPose(pose.id)}
                      className={`min-h-[32px] px-2 py-1 rounded-[10px] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                        isActive
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white/80'
                      }`}
                    >
                      {pose.label}
                    </button>
                  );
                })}
              </div>
            )}

            {hasGlb && (
              <PedroSourceSwitcher
                compact
                mode={pedroDisplayMode}
                onChangeMode={onChangePedroDisplayMode}
              />
            )}
          </div>
        </div>
    </CollapsibleDockShell>
  );
}
