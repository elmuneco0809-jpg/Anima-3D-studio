import { useRef, useState, type TouchEvent } from 'react';
import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  User,
  X,
} from 'lucide-react';
import { HOUSE_VIEWS, type HouseViewId } from '../../assets/house';
import { TRAIN_VIEWS, type ScenarioId, type TrainViewId } from '../../assets/train';
import { PEDRO_POSES, type PedroPoseId } from '../character/pedroPose';
import {
  EDITABLE_PROP_CATALOG,
  EDITABLE_PROP_CATEGORIES,
  PENDING_LIBRARY_ITEMS,
  getEditablePropsByGroup,
  yawRadiansToDegrees,
  type EditablePropGroup,
  type EditablePropId,
  type ScenePlacedObject,
  type SceneSelectionId,
} from '../sceneEditor/sceneEditorState';
import SceneLibraryThumb, { type ThumbnailItemId } from './SceneLibraryThumb';

type EditorSubPanel = 'controls' | 'add' | 'list';

export interface SceneEditorDockProps {
  scenario: ScenarioId;
  houseView: HouseViewId;
  trainView: TrainViewId;
  pedroVisible: boolean;
  pedroYaw: number;
  activePose: PedroPoseId;
  showPoseControls: boolean;
  placedObjects: ScenePlacedObject[];
  selectedId: SceneSelectionId;
  surfacePickMode: boolean;
  canUndo: boolean;
  undoCount: number;
  panelExpanded: boolean;
  cleanScreen?: boolean;
  isLandscapeCompact?: boolean;
  onTogglePanelExpanded: () => void;
  onExitEditMode: () => void;
  onSelectElement: (id: SceneSelectionId) => void;
  onAddObject: (propId: EditablePropId) => void;
  onRotateSelectedBy: (deltaDeg: number) => void;
  onSetSelectedYawDeg: (deg: number) => void;
  onSnapSelectedToFloor: () => void;
  onToggleSurfacePickMode: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: (id?: string) => void;
  onUndo: () => void;
  onFocusSelection: () => void;
  onOverviewCamera: () => void;
  onTogglePedroVisible: () => void;
  onSelectPose: (poseId: PedroPoseId) => void;
  onSelectHouseView: (viewId: HouseViewId) => void;
  onSelectTrainView: (viewId: TrainViewId) => void;
}

export default function SceneEditorDock({
  scenario,
  houseView,
  trainView,
  pedroVisible,
  pedroYaw,
  activePose,
  showPoseControls,
  placedObjects,
  selectedId,
  surfacePickMode,
  canUndo,
  undoCount,
  panelExpanded,
  cleanScreen = false,
  isLandscapeCompact = false,
  onTogglePanelExpanded,
  onExitEditMode,
  onSelectElement,
  onAddObject,
  onRotateSelectedBy,
  onSetSelectedYawDeg,
  onSnapSelectedToFloor,
  onToggleSurfacePickMode,
  onDuplicateSelected,
  onDeleteSelected,
  onUndo,
  onFocusSelection,
  onOverviewCamera,
  onTogglePedroVisible,
  onSelectPose,
  onSelectHouseView,
  onSelectTrainView,
}: SceneEditorDockProps) {
  const [subPanel, setSubPanel] = useState<EditorSubPanel>('controls');
  const [libraryCategory, setLibraryCategory] = useState<EditablePropGroup>('vegetacion');
  const touchStartYRef = useRef<number | null>(null);

  const scenarioObjects = placedObjects.filter((obj) => obj.scenario === scenario);
  const selectedObject =
    selectedId && selectedId !== 'pedro'
      ? scenarioObjects.find((obj) => obj.id === selectedId) ?? null
      : null;
  const isPedroSelected = selectedId === 'pedro';
  const hasSelection = isPedroSelected || selectedObject !== null;

  const selectionLabel = isPedroSelected
    ? 'Pedro (1.75 m)'
    : selectedObject
      ? selectedObject.label
      : 'Sin selección';

  const compactSelectionLabel = isPedroSelected
    ? 'Pedro'
    : selectedObject
      ? selectedObject.label
      : 'Sin selección';

  const currentYawDeg = isPedroSelected
    ? yawRadiansToDegrees(pedroYaw)
    : selectedObject
      ? yawRadiansToDegrees(selectedObject.yaw)
      : 0;

  const activeCategoryProps = getEditablePropsByGroup(libraryCategory);
  const activePendingItems = PENDING_LIBRARY_ITEMS.filter(
    (item) => item.group === libraryCategory
  );

  const openSubPanel = (next: EditorSubPanel) => {
    setSubPanel((prev) => (prev === next ? 'controls' : next));
    if (!panelExpanded) {
      onTogglePanelExpanded();
    }
  };

  const handlePickAddProp = (propId: EditablePropId) => {
    onAddObject(propId);
    setSubPanel('controls');
  };

  const handleBarTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.touches.length === 1) {
      touchStartYRef.current = event.touches[0].clientY;
    }
  };

  const handleBarTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    if (startY === null || event.changedTouches.length === 0) return;

    const deltaY = event.changedTouches[0].clientY - startY;
    if (deltaY < -24 && !panelExpanded) {
      onTogglePanelExpanded();
    } else if (deltaY > 24 && panelExpanded) {
      onTogglePanelExpanded();
    }
  };

  return (
    <>
      {surfacePickMode && hasSelection && (
        <div
          role="status"
          aria-live="polite"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className={`pointer-events-auto fixed left-1/2 -translate-x-1/2 ${
            cleanScreen
              ? 'top-[max(0.75rem,env(safe-area-inset-top))]'
              : 'top-[62px] sm:top-[68px]'
          } z-20 flex items-center gap-2 max-w-[min(440px,94vw)] rounded-2xl border-2 border-orange-500 bg-white/[0.97] px-3 py-1.5 shadow-lg shadow-slate-900/15`}
        >
          <span className="text-xs font-semibold text-slate-900 leading-snug">
            Toca una superficie para colocar <span className="text-orange-600">{compactSelectionLabel}</span>
          </span>
          <button
            type="button"
            onClick={onToggleSurfacePickMode}
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Cancelar
          </button>
        </div>
      )}

      {!cleanScreen && (
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex flex-col items-center pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.45rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-4">
        <section
          aria-label="Panel de edición de escena"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className="pointer-events-auto w-full max-w-[min(860px,98vw)] rounded-2xl bg-white/[0.97] border border-slate-200/95 shadow-xl shadow-slate-900/15 overflow-hidden touch-manipulation"
        >
          {/* Always-visible compact iPhone-friendly bar */}
          <div
            onTouchStart={handleBarTouchStart}
            onTouchEnd={handleBarTouchEnd}
            className={`relative flex items-center justify-between gap-1 px-2 py-1 sm:px-3 sm:py-1.5 ${
              panelExpanded ? 'bg-slate-50/90 border-b border-slate-200/70' : 'bg-white/95'
            }`}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 h-1 w-8 rounded-full bg-slate-300/80"
            />
            <button
              type="button"
              onClick={onTogglePanelExpanded}
              aria-expanded={panelExpanded}
              aria-label={panelExpanded ? 'Plegar panel de edición' : 'Expandir panel de edición'}
              data-testid="dock-collapse-toggle"
              className="inline-flex items-center gap-2 min-h-[44px] px-1.5 pt-1.5 pb-0.5 rounded-xl text-left hover:bg-slate-200/60 transition-colors min-w-0 flex-1"
            >
              <span
                className={`inline-flex items-center justify-center w-7 h-7 rounded-xl shrink-0 transition-colors ${
                  panelExpanded ? 'bg-slate-900 text-white' : 'bg-orange-600 text-white shadow-xs'
                }`}
              >
                {panelExpanded ? (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex flex-col">
                <span className="text-xs font-bold text-slate-900 leading-tight truncate">
                  <span className="sm:hidden">{compactSelectionLabel}</span>
                  <span className="hidden sm:inline">{selectionLabel}</span>
                </span>
                <span className="text-[11px] text-slate-500 leading-tight truncate">
                  {surfacePickMode
                    ? 'Toca una superficie'
                    : panelExpanded
                      ? 'Arrastra el aro naranja'
                      : 'Toca para controles'}
                </span>
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0 pt-1">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Deshacer última edición"
                title="Deshacer"
                className="inline-flex items-center justify-center gap-1 min-h-[40px] min-w-[40px] px-2 sm:px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Deshacer</span>
                {undoCount > 0 && (
                  <span className="font-mono-tabular text-[10px] text-slate-500">
                    {undoCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                aria-pressed={panelExpanded && subPanel === 'add'}
                onClick={() => openSubPanel('add')}
                aria-label="Agregar objeto a la escena"
                className={`inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  panelExpanded && subPanel === 'add'
                    ? 'bg-orange-600 text-white'
                    : 'bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100'
                }`}
              >
                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">Objeto</span>
                <span className="hidden sm:inline">Agregar objeto</span>
              </button>

              <button
                type="button"
                onClick={onExitEditMode}
                aria-label="Salir de Editar escena"
                className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Listo</span>
              </button>
            </div>
          </div>

          {panelExpanded && (
            <div
              className={`p-2 sm:p-2.5 space-y-1.5 ${
                isLandscapeCompact ? 'max-h-[48dvh]' : 'max-h-[38dvh]'
              } overflow-y-auto overscroll-contain`}
            >
              {/* Row 1: Camera framing + Elements list switcher */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  aria-pressed={subPanel === 'list'}
                  onClick={() => openSubPanel('list')}
                  aria-label={`Elementos (${scenarioObjects.length + 1})`}
                  className={`inline-flex items-center justify-center gap-1 min-h-[34px] px-2 py-1 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                    subPanel === 'list'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Lista ({scenarioObjects.length + 1})</span>
                </button>

                <button
                  type="button"
                  onClick={onFocusSelection}
                  disabled={!hasSelection}
                  aria-label="Centrar selección"
                  className="inline-flex items-center justify-center gap-1 min-h-[34px] px-2 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-40"
                >
                  <Crosshair className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Centrar</span>
                  <span className="hidden sm:inline">Centrar selección</span>
                </button>

                <button
                  type="button"
                  onClick={onOverviewCamera}
                  aria-label="Vista general"
                  className="inline-flex items-center justify-center gap-1 min-h-[34px] px-2 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">General</span>
                  <span className="hidden sm:inline">Vista general</span>
                </button>
              </div>

              {/* Sub-panel: Biblioteca de piezas reutilizables (Agregar objeto) */}
              {subPanel === 'add' ? (
                <div
                  aria-label="Catálogo de objetos para agregar"
                  className="space-y-2 rounded-xl bg-slate-50/85 border border-slate-200/80 p-2"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div
                      role="tablist"
                      aria-label="Categorías de la biblioteca"
                      className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto"
                    >
                      {EDITABLE_PROP_CATEGORIES.map((cat) => {
                        const active = libraryCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setLibraryCategory(cat.id)}
                            className={`min-h-[32px] px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex-1 ${
                              active
                                ? 'bg-slate-900 text-white shadow-xs'
                                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            <span className="sm:hidden">{cat.shortLabel}</span>
                            <span className="hidden sm:inline">{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubPanel('controls')}
                      aria-label="Cerrar catálogo de objetos"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {activeCategoryProps.map((propId) => {
                      const meta = EDITABLE_PROP_CATALOG[propId];
                      return (
                        <button
                          key={propId}
                          type="button"
                          onClick={() => handlePickAddProp(propId)}
                          aria-label={`Agregar ${meta.label}`}
                          className="flex flex-col items-center justify-center gap-1 min-h-[64px] px-1.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 hover:border-orange-400 hover:bg-orange-50/70 active:scale-[0.98] transition-all"
                        >
                          <SceneLibraryThumb itemId={propId} className="w-8 h-8 shrink-0" />
                          <span className="text-[11px] font-semibold leading-tight text-center truncate w-full">
                            {meta.shortLabel}
                          </span>
                        </button>
                      );
                    })}

                    {activePendingItems.map((pending) => (
                      <div
                        key={pending.id}
                        aria-disabled="true"
                        title={pending.reason}
                        className="flex flex-col items-center justify-center gap-0.5 min-h-[64px] px-1.5 py-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-100/70 text-slate-400 select-none"
                      >
                        <SceneLibraryThumb
                          itemId={pending.id as ThumbnailItemId}
                          className="w-7 h-7 opacity-60 shrink-0"
                        />
                        <span className="text-[11px] font-semibold leading-tight text-center truncate w-full">
                          {pending.shortLabel}
                        </span>
                        <span className="text-[9px] font-medium leading-none text-slate-400">
                          Sin fuente
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : subPanel === 'list' ? (
                <div
                  aria-label="Lista de elementos en la escena"
                  className="space-y-1 rounded-xl bg-slate-50/80 border border-slate-200/80 p-2"
                >
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="text-[11px] font-bold text-slate-700">
                      Elementos en la escena
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubPanel('controls')}
                      aria-label="Cerrar lista de elementos"
                      className="p-1 rounded-lg text-slate-500 hover:bg-slate-200/70"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Pedro item */}
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2 py-1 ${
                      isPedroSelected
                        ? 'bg-orange-50 border-orange-300'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isPedroSelected}
                      onClick={() => {
                        onSelectElement('pedro');
                        setSubPanel('controls');
                      }}
                      className="inline-flex items-center gap-2 min-h-[34px] text-left flex-1 min-w-0"
                    >
                      <User className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        Pedro (1.75 m)
                      </span>
                      {!pedroVisible && (
                        <span className="text-[10px] font-medium text-slate-500">(oculto)</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onTogglePedroVisible}
                      aria-label={pedroVisible ? 'Ocultar a Pedro' : 'Mostrar a Pedro'}
                      className="inline-flex items-center justify-center min-h-[32px] px-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900"
                    >
                      {pedroVisible ? (
                        <Eye className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {/* Placed objects */}
                  {scenarioObjects.length === 0 ? (
                    <p className="text-[11px] text-slate-500 px-1 py-1">
                      Usa «+ Objeto» para añadir modelos a este escenario.
                    </p>
                  ) : (
                    scenarioObjects.map((obj) => {
                      const active = selectedId === obj.id;
                      return (
                        <div
                          key={obj.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-2 py-1 ${
                            active
                              ? 'bg-orange-50 border-orange-300'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              onSelectElement(obj.id);
                              setSubPanel('controls');
                            }}
                            className="inline-flex items-center gap-2 min-h-[34px] text-left flex-1 min-w-0"
                          >
                            <SceneLibraryThumb itemId={obj.propId} className="w-5 h-5 shrink-0" />
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {obj.label}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-slate-500 shrink-0">
                              y={obj.y.toFixed(2)} m
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSelected(obj.id)}
                            aria-label={`Eliminar ${obj.label}`}
                            className="inline-flex items-center justify-center min-h-[32px] px-2 rounded-lg border border-slate-200 bg-white text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                /* Main transform controls for the active selected element */
                <div className="space-y-1.5">
                  {hasSelection ? (
                    <>
                      {/* Vertical axis rotation controls (Girar) */}
                      <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 px-2 py-1.5 space-y-1">
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] font-semibold text-slate-700 mr-0.5 shrink-0">
                            Girar
                          </span>
                          <div className="grid grid-cols-4 gap-1 flex-1">
                            <button
                              type="button"
                              onClick={() => onRotateSelectedBy(-45)}
                              aria-label="Girar menos 45 grados"
                              className="inline-flex items-center justify-center gap-0.5 min-h-[32px] px-1.5 py-0.5 rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 text-[11px] font-semibold"
                            >
                              <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>−45°</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRotateSelectedBy(-15)}
                              aria-label="Girar menos 15 grados"
                              className="inline-flex items-center justify-center min-h-[32px] px-1.5 py-0.5 rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 text-[11px] font-semibold"
                            >
                              −15°
                            </button>
                            <button
                              type="button"
                              onClick={() => onRotateSelectedBy(15)}
                              aria-label="Girar más 15 grados"
                              className="inline-flex items-center justify-center min-h-[32px] px-1.5 py-0.5 rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 text-[11px] font-semibold"
                            >
                              +15°
                            </button>
                            <button
                              type="button"
                              onClick={() => onRotateSelectedBy(45)}
                              aria-label="Girar más 45 grados"
                              className="inline-flex items-center justify-center gap-0.5 min-h-[32px] px-1.5 py-0.5 rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 text-[11px] font-semibold"
                            >
                              <span>+45°</span>
                              <RotateCw className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </button>
                          </div>
                          <span className="font-mono-tabular text-[11px] font-bold text-slate-900 w-9 text-right shrink-0">
                            {currentYawDeg}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={355}
                          step={5}
                          value={currentYawDeg}
                          onChange={(e) => onSetSelectedYawDeg(Number(e.target.value))}
                          aria-label="Ángulo de giro"
                          className="w-full h-1.5 accent-orange-600 cursor-pointer"
                        />
                      </div>

                      {/* Support & Placement controls: Colocar en el suelo + Colocar sobre superficie */}
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={onSnapSelectedToFloor}
                          aria-label="Colocar en el suelo"
                          className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          <ArrowDownToLine
                            className="w-3.5 h-3.5 text-slate-600 shrink-0"
                            aria-hidden="true"
                          />
                          <span>En el suelo</span>
                        </button>

                        <button
                          type="button"
                          aria-pressed={surfacePickMode}
                          onClick={onToggleSurfacePickMode}
                          aria-label="Colocar sobre superficie"
                          className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2 py-1 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                            surfacePickMode
                              ? 'bg-orange-600 text-white border-orange-600'
                              : 'bg-white text-slate-800 border-slate-200 hover:bg-orange-50 hover:border-orange-300'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Sobre superficie</span>
                        </button>
                      </div>

                      {/* Element Actions: Duplicate & Delete (for objects) OR Pose & Visibility (for Pedro) */}
                      {selectedObject ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={onDuplicateSelected}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                            <span>Duplicar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteSelected(selectedObject.id)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2 py-1 rounded-xl border border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100 text-xs font-semibold transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      ) : isPedroSelected ? (
                        <div className="flex items-center justify-between gap-1.5">
                          {showPoseControls && (
                            <div
                              role="group"
                              aria-label="Pose de Pedro"
                              className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl flex-1"
                            >
                              {PEDRO_POSES.map((pose) => {
                                const active = activePose === pose.id;
                                return (
                                  <button
                                    key={pose.id}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => onSelectPose(pose.id)}
                                    className={`flex-1 min-h-[32px] px-2 py-0.5 rounded-[10px] text-xs font-semibold transition-colors ${
                                      active
                                        ? 'bg-slate-900 text-white'
                                        : 'text-slate-700 hover:bg-white/80'
                                    }`}
                                  >
                                    {pose.label}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          <button
                            type="button"
                            aria-pressed={pedroVisible}
                            onClick={onTogglePedroVisible}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold shrink-0"
                          >
                            {pedroVisible ? (
                              <Eye className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{pedroVisible ? 'Visible' : 'Oculto'}</span>
                          </button>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 rounded-xl bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-600">
                      <Move className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                      <span>Toca a Pedro o un objeto en la escena para editarlo</span>
                    </div>
                  )}

                  {/* Quick camera zone strip so users can switch Patio / Rooms / Train views while editing */}
                  <div className="pt-1 border-t border-slate-100">
                    <div
                      role="group"
                      aria-label="Vistas rápidas del escenario"
                      className="flex items-center gap-1 overflow-x-auto pb-0.5"
                    >
                      {scenario === 'casa'
                        ? HOUSE_VIEWS.map((v) => {
                            const active = houseView === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onSelectHouseView(v.id)}
                                className={`min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                  active
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                                }`}
                              >
                                {v.shortLabel}
                              </button>
                            );
                          })
                        : TRAIN_VIEWS.map((v) => {
                            const active = trainView === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onSelectTrainView(v.id)}
                                className={`min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                  active
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                                }`}
                              >
                                {v.shortLabel}
                              </button>
                            );
                          })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
      )}
    </>
  );
}
