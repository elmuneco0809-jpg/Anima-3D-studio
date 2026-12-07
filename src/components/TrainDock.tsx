import type { ReactNode } from 'react';
import {
  Bird,
  Bone,
  Eye,
  EyeOff,
  Home,
  Layers,
  MapPin,
  Pencil,
  RotateCcw,
  RotateCw,
  TrainFront,
  X,
} from 'lucide-react';
import {
  PEDRO_TRAIN_SPOTS,
  TRAIN_PART_GROUPS,
  TRAIN_VIEWS,
  getPedroTrainSpot,
  type ScenarioId,
  type TrainGroupId,
  type TrainPedroSpotId,
  type TrainViewId,
} from '../../assets/train';
import { getBirdAnchorsForScenario, type BirdConfig } from '../../assets/birds';
import type { PedroDisplayMode } from '../character/pedroGlbAdapter';
import { PEDRO_POSES, type PedroPoseId } from '../character/pedroPose';
import CollapsibleDockShell from './CollapsibleDockShell';
import { PedroSourceSwitcher } from './GlbModelDrawer';

export interface ScenarioSwitcherProps {
  activeScenario: ScenarioId;
  onSelectScenario: (scenario: ScenarioId) => void;
}

export function ScenarioSwitcher({
  activeScenario,
  onSelectScenario,
}: ScenarioSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Biblioteca de escenarios"
      className="inline-flex items-center gap-0.5 bg-slate-100/95 p-0.5 rounded-xl border border-slate-200/80 shrink-0"
    >
      <button
        type="button"
        aria-pressed={activeScenario === 'casa'}
        onClick={() => onSelectScenario('casa')}
        className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
          activeScenario === 'casa'
            ? 'bg-orange-600 text-white shadow-xs'
            : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
        }`}
      >
        <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Casa</span>
      </button>
      <button
        type="button"
        aria-pressed={activeScenario === 'ultimo_tren'}
        onClick={() => onSelectScenario('ultimo_tren')}
        className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
          activeScenario === 'ultimo_tren'
            ? 'bg-orange-600 text-white shadow-xs'
            : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
        }`}
      >
        <TrainFront className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>El Último Tren</span>
      </button>
    </div>
  );
}

export interface TrainBirdPlacement {
  visible: boolean;
  anchorId: string;
}

export interface TrainDockProps {
  activeScenario: ScenarioId;
  activeTrainView: TrainViewId;
  isFreeOrbit: boolean;
  pedroVisible: boolean;
  pedroSpot: TrainPedroSpotId;
  activePose: PedroPoseId;
  hasGlb: boolean;
  pedroDisplayMode: PedroDisplayMode;
  trainGroups: Record<TrainGroupId, boolean>;
  customBirds: readonly BirdConfig[];
  trainBirds: Record<string, TrainBirdPlacement>;
  groupsDrawerOpen: boolean;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  glbDrawerSlot?: ReactNode;
  partsDrawerSlot?: ReactNode;
  onToggleDockExpanded: () => void;
  onSelectScenario: (scenario: ScenarioId) => void;
  onSelectTrainView: (viewId: TrainViewId) => void;
  onPlacePedroAtSpot: (spotId: TrainPedroSpotId) => void;
  onTogglePedroVisible: () => void;
  onRotatePedro: () => void;
  onSelectPose: (poseId: PedroPoseId) => void;
  onChangePedroDisplayMode: (mode: PedroDisplayMode) => void;
  onToggleGroupsDrawer: () => void;
  onToggleTrainGroup: (groupId: TrainGroupId) => void;
  onToggleTrainBird: (birdId: string) => void;
  onSelectTrainBirdAnchor: (birdId: string, anchorId: string) => void;
  onShowAllTrainGroups: () => void;
  onEnterSceneEdit: () => void;
}

export default function TrainDock({
  activeScenario,
  activeTrainView,
  isFreeOrbit,
  pedroVisible,
  pedroSpot,
  activePose,
  hasGlb,
  pedroDisplayMode,
  trainGroups,
  customBirds,
  trainBirds,
  groupsDrawerOpen,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  glbDrawerSlot,
  partsDrawerSlot,
  onToggleDockExpanded,
  onSelectScenario,
  onSelectTrainView,
  onPlacePedroAtSpot,
  onTogglePedroVisible,
  onRotatePedro,
  onSelectPose,
  onChangePedroDisplayMode,
  onToggleGroupsDrawer,
  onToggleTrainGroup,
  onToggleTrainBird,
  onSelectTrainBirdAnchor,
  onShowAllTrainGroups,
  onEnterSceneEdit,
}: TrainDockProps) {
  const hiddenGroupsCount = TRAIN_PART_GROUPS.filter((g) => !trainGroups[g.id]).length;
  const activeViewMeta = TRAIN_VIEWS.find((v) => v.id === activeTrainView) ?? TRAIN_VIEWS[0];
  const pedroSpotMeta = getPedroTrainSpot(pedroSpot);
  const trainBirdAnchors = getBirdAnchorsForScenario('ultimo_tren');
  const activeTrainBirdsCount = customBirds.filter((b) => trainBirds[b.id]?.visible).length;

  const aboveDockNode = (
    <>
      {glbDrawerSlot}
      {partsDrawerSlot}

      {groupsDrawerOpen && (
        <section
          id="train-groups-drawer"
          aria-label="Grupos editables de El Último Tren"
          className="pointer-events-auto mb-2 w-full max-w-[min(860px,96vw)] rounded-2xl bg-white border border-slate-200 shadow-lg shadow-slate-900/10 p-2.5 max-h-[36dvh] overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-slate-100">
            <span className="text-xs font-semibold text-slate-800">
              Elementos del escenario ({TRAIN_PART_GROUPS.length - hiddenGroupsCount}/
              {TRAIN_PART_GROUPS.length})
            </span>
            <div className="flex items-center gap-2">
              {hiddenGroupsCount > 0 && (
                <button
                  type="button"
                  onClick={onShowAllTrainGroups}
                  className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-700 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Mostrar todo
                </button>
              )}
              <button
                type="button"
                onClick={onToggleGroupsDrawer}
                aria-label="Cerrar elementos del escenario"
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {TRAIN_PART_GROUPS.map((grp) => {
              const visible = trainGroups[grp.id];
              return (
                <button
                  key={grp.id}
                  type="button"
                  aria-pressed={visible}
                  aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${grp.label}`}
                  onClick={() => onToggleTrainGroup(grp.id)}
                  className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                    visible
                      ? 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                      : 'bg-white text-slate-400 border-slate-200/80 line-through hover:text-slate-600'
                  }`}
                >
                  {visible ? (
                    <Eye className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  )}
                  <span>{grp.label}</span>
                </button>
              );
            })}
          </div>

          {customBirds.length > 0 && (
            <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Bird className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Aves en El Último Tren ({activeTrainBirdsCount}/{customBirds.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {customBirds.map((bird) => {
                  const state = trainBirds[bird.id] ?? {
                    visible: false,
                    anchorId: trainBirdAnchors[0].id,
                  };
                  return (
                    <div
                      key={bird.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${
                        state.visible
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-slate-50/70 border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={state.visible}
                        onClick={() => onToggleTrainBird(bird.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 truncate"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: bird.plumage.wingColor }}
                        />
                        <span className="truncate">{bird.name}</span>
                      </button>
                      {state.visible ? (
                        <select
                          aria-label={`Posadero de ${bird.name} en El Último Tren`}
                          value={state.anchorId}
                          onChange={(e) => onSelectTrainBirdAnchor(bird.id, e.target.value)}
                          className="h-7 rounded-lg border border-emerald-200 bg-white px-1.5 text-[11px] font-medium text-slate-700"
                        >
                          {trainBirdAnchors.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleTrainBird(bird.id)}
                          className="px-2 py-0.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Colocar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </>
  );

  const quickActions = (
    <button
      type="button"
      onClick={onEnterSceneEdit}
      aria-label="Editar escena"
      className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl bg-orange-600 text-white hover:bg-orange-700 active:bg-orange-800 text-xs font-semibold shadow-xs transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
    >
      <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Editar</span>
    </button>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Controles de El Último Tren y ubicación de Pedro"
      summaryTitle={`El Último Tren · ${activeViewMeta.shortLabel}`}
      summaryMeta={pedroVisible ? `Pedro: ${pedroSpotMeta.shortLabel}` : 'Pedro oculto'}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1120px,97vw)]"
      aboveDockSlot={aboveDockNode}
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      {/* Row 1: Scenario Switcher + 4 Camera Views */}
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
            aria-label="Vistas de cámara de El Último Tren"
            className="flex items-center gap-1 overflow-x-auto sm:flex-wrap sm:justify-center pb-0.5 sm:pb-0"
          >
            {TRAIN_VIEWS.map((view) => {
              const isActive = !isFreeOrbit && activeTrainView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectTrainView(view.id)}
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

        {/* Row 2: Pedro placement + Skeleton & Modular Groups + Pose */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 border-t border-slate-100">
          <div
            role="group"
            aria-label="Ubicar a Pedro en El Último Tren"
            className="inline-flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-xl overflow-x-auto max-w-full"
          >
            <span className="inline-flex items-center gap-1 pl-2 pr-1 text-[11px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
              <MapPin className="w-3 h-3 text-orange-600 shrink-0" aria-hidden="true" />
              <span>Pedro:</span>
            </span>
            {PEDRO_TRAIN_SPOTS.map((spot) => {
              const isHere = pedroVisible && pedroSpot === spot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  aria-pressed={isHere}
                  aria-label={`Colocar a Pedro ${spot.label.toLowerCase()}`}
                  onClick={() => onPlacePedroAtSpot(spot.id)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-[10px] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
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
            className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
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
            <span>{pedroVisible ? 'Pedro visible' : 'Pedro oculto'}</span>
          </button>

          <div
            className="hidden sm:block h-6 w-px bg-slate-200 mx-0.5 shrink-0"
            aria-hidden="true"
          />

          <button
            type="button"
            aria-pressed={trainGroups.esqueleto}
            onClick={() => onToggleTrainGroup('esqueleto')}
            aria-label={
              trainGroups.esqueleto
                ? 'Ocultar esqueleto de cabina'
                : 'Mostrar esqueleto de cabina'
            }
            className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
              trainGroups.esqueleto
                ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100/70'
                : 'bg-white text-slate-400 border-slate-200 hover:text-slate-700'
            }`}
          >
            <Bone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Esqueleto</span>
          </button>

          <button
            type="button"
            aria-expanded={groupsDrawerOpen}
            aria-controls="train-groups-drawer"
            onClick={onToggleGroupsDrawer}
            aria-label="Elementos agrupados de El Último Tren"
            className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
              groupsDrawerOpen || hiddenGroupsCount > 0
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Elementos</span>
            {hiddenGroupsCount > 0 && (
              <span className="font-mono-tabular text-[10px] opacity-85">
                ({TRAIN_PART_GROUPS.length - hiddenGroupsCount}/{TRAIN_PART_GROUPS.length})
              </span>
            )}
          </button>

          {pedroDisplayMode !== 'glb' && (
            <div
              role="group"
              aria-label="Pose de Pedro en El Último Tren"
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
    </CollapsibleDockShell>
  );
}
