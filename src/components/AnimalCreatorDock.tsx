import { useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Pause,
  PenTool,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Shuffle,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  ANIMAL_ACCESSORY_SWATCHES,
  ANIMAL_AGE_STAGES,
  ANIMAL_ANIMATION_META,
  ANIMAL_BEHAVIORS,
  ANIMAL_CAMERA_VIEWS,
  ANIMAL_CATEGORIES,
  ANIMAL_COAT_PATTERNS,
  ANIMAL_COAT_TYPES,
  ANIMAL_EAR_ORIENTATIONS,
  ANIMAL_EYE_SWATCHES,
  ANIMAL_FUR_SWATCHES,
  ANIMAL_SPECIES_CATALOG,
  GENERAL_ANIMAL_ANIMATIONS,
  computeAnimalProportions,
  findBreedPreset,
  findSpeciesDefinition,
  getBreedsForSpecies,
  getSpecificAnimationsForSpecies,
  makeShortAnimalName,
  type AnimalAgeStage,
  type AnimalAnatomyConfig,
  type AnimalAnimationId,
  type AnimalBehaviorId,
  type AnimalCameraViewId,
  type AnimalCategoryId,
  type AnimalCoatConfig,
  type AnimalConfig,
  type AnimalSpeciesId,
} from '../../assets/animals';
import CollapsibleDockShell from './CollapsibleDockShell';
import { AnimalCreatorModeSwitch, type AnimalCreatorMode } from './BirdCreatorDock';

export type AnimalCreatorTabId =
  | 'especie'
  | 'raza'
  | 'cuerpo'
  | 'cabeza'
  | 'pelaje'
  | 'accesorios'
  | 'animaciones'
  | 'comportamiento';

const CREATOR_TABS: readonly { id: AnimalCreatorTabId; label: string }[] = [
  { id: 'especie', label: 'Especie' },
  { id: 'raza', label: 'Raza' },
  { id: 'cuerpo', label: 'Cuerpo' },
  { id: 'cabeza', label: 'Cabeza' },
  { id: 'pelaje', label: 'Pelaje' },
  { id: 'accesorios', label: 'Accesorios' },
  { id: 'animaciones', label: 'Animaciones' },
  { id: 'comportamiento', label: 'Comportamiento' },
];

export interface AnimalCreatorDockProps {
  animalCreatorMode: AnimalCreatorMode;
  onSelectAnimalCreatorMode: (mode: AnimalCreatorMode) => void;
  draft: AnimalConfig;
  customAnimals: readonly AnimalConfig[];
  activeCameraView: AnimalCameraViewId;
  activeAnimation: AnimalAnimationId;
  animPlaying: boolean;
  outlineEnabled: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasUnsavedChanges: boolean;
  statusMessage: { type: 'success' | 'error'; text: string } | null;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  onUpdateDraft: (updater: (prev: AnimalConfig) => AnimalConfig) => void;
  onSelectSpecies: (species: AnimalSpeciesId) => void;
  onApplyBreed: (breedId: string) => void;
  onSelectAgeStage: (stage: AnimalAgeStage) => void;
  onSaveAnimal: () => void;
  onDuplicateDraft: () => void;
  onEditCustomAnimal: (id: string) => void;
  onDuplicateCustomAnimal: (id: string) => void;
  onDeleteCustomAnimal: (id: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetDraft: () => void;
  onRandomizeDraft: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onSelectCameraView: (view: AnimalCameraViewId) => void;
  onSelectAnimation: (anim: AnimalAnimationId) => void;
  onSelectBehavior: (behavior: AnimalBehaviorId) => void;
  onToggleAnimPlaying: () => void;
  onToggleOutline: () => void;
  onOpenInCast: (id: string) => void;
}

function SliderField({
  label,
  value,
  min,
  max,
  step = 0.02,
  unit = '',
  displayValue,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  displayValue?: string;
  onChange: (next: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1 bg-slate-50/90 border border-slate-200/80 rounded-xl px-2.5 py-2">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-slate-700 truncate">{label}</span>
        <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
          {displayValue ?? `${Math.round(value * 100)}%${unit}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-orange-600 cursor-pointer h-1.5"
      />
    </label>
  );
}

function SwatchRow({
  label,
  value,
  swatches,
  onChange,
}: {
  label: string;
  value: string;
  swatches: readonly string[];
  onChange: (hex: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 bg-slate-50/90 border border-slate-200/80 rounded-xl px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700">{label}</span>
        <label className="inline-flex items-center gap-1.5 text-[10px] font-mono-tabular text-slate-500 cursor-pointer">
          <span>{value.toUpperCase()}</span>
          <input
            type="color"
            value={value}
            aria-label={`Color personalizado para ${label}`}
            onChange={(e) => onChange(e.target.value)}
            className="w-5 h-5 rounded border border-slate-300 cursor-pointer bg-transparent p-0"
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {swatches.map((hex) => {
          const active = value.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              aria-label={`${label} ${hex}`}
              aria-pressed={active}
              onClick={() => onChange(hex)}
              className={`w-6 h-6 rounded-full border transition-transform ${
                active
                  ? 'ring-2 ring-orange-600 ring-offset-1 border-slate-900 scale-110'
                  : 'border-black/20 hover:scale-105'
              }`}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function AnimalCreatorDock({
  animalCreatorMode,
  onSelectAnimalCreatorMode,
  draft,
  customAnimals,
  activeCameraView,
  activeAnimation,
  animPlaying,
  outlineEnabled,
  canUndo,
  canRedo,
  hasUnsavedChanges,
  statusMessage,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  onToggleDockExpanded,
  onUpdateDraft,
  onSelectSpecies,
  onApplyBreed,
  onSelectAgeStage,
  onSaveAnimal,
  onDuplicateDraft,
  onEditCustomAnimal,
  onDuplicateCustomAnimal,
  onDeleteCustomAnimal,
  onUndo,
  onRedo,
  onResetDraft,
  onRandomizeDraft,
  onExportJson,
  onImportJsonFile,
  onSelectCameraView,
  onSelectAnimation,
  onSelectBehavior,
  onToggleAnimPlaying,
  onToggleOutline,
  onOpenInCast,
}: AnimalCreatorDockProps) {
  const [activeTab, setActiveTab] = useState<AnimalCreatorTabId>('especie');
  const [speciesCategoryFilter, setSpeciesCategoryFilter] = useState<AnimalCategoryId>('domesticos');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const speciesDef = findSpeciesDefinition(draft.species);
  const breeds = getBreedsForSpecies(draft.species);
  const activeBreed = findBreedPreset(draft.breedId);
  const proportions = computeAnimalProportions(draft);
  const specificAnims = getSpecificAnimationsForSpecies(draft.species);
  const activePatternMeta =
    ANIMAL_COAT_PATTERNS.find((pt) => pt.id === draft.coat.pattern) ?? ANIMAL_COAT_PATTERNS[0];
  const isSavedInCatalog = customAnimals.some((a) => a.id === draft.id);

  const updateAnatomy = (patch: Partial<AnimalAnatomyConfig>) => {
    onUpdateDraft((prev) => ({
      ...prev,
      anatomy: {
        ...prev.anatomy,
        ...patch,
      },
    }));
  };

  const updateCoat = (patch: Partial<AnimalCoatConfig>) => {
    onUpdateDraft((prev) => ({
      ...prev,
      coat: {
        ...prev.coat,
        ...patch,
      },
    }));
  };

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImportJsonFile(file);
    e.target.value = '';
  };

  const quickActions = (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={onRandomizeDraft}
        aria-label="Generar variación aleatoria"
        className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold"
      >
        <Shuffle className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onSaveAnimal}
        data-testid="animal-quick-save-btn"
        className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl bg-orange-600 text-white hover:bg-orange-700 text-xs font-semibold whitespace-nowrap"
      >
        <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Guardar</span>
      </button>
    </div>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Creador de animales cuadrúpedos"
      summaryTitle={draft.name || speciesDef.name}
      summaryMeta={`${speciesDef.name}${activeBreed ? ` · ${activeBreed.shortName}` : ''} · ${proportions.totalHeight.toFixed(2)} m`}
      summaryAccentColor={draft.coat.primaryColor}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1120px,97vw)]"
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportChange}
        className="sr-only"
        aria-label="Importar archivo JSON de animal"
        data-testid="animal-import-json-input"
      />

      {/* Top Toolbar: Mode switch + Name + Camera views + Undo/Redo/Random/Reset/Save + JSON */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
          <AnimalCreatorModeSwitch
            mode={animalCreatorMode}
            onChangeMode={onSelectAnimalCreatorMode}
          />
          <input
            type="text"
            value={draft.name}
            maxLength={36}
            aria-label="Nombre del animal"
            data-testid="animal-name-input"
            placeholder="Nombre del animal..."
            onChange={(e) => {
              const name = e.target.value;
              onUpdateDraft((prev) => ({
                ...prev,
                name,
                shortName: makeShortAnimalName(name || speciesDef.name),
              }));
            }}
            className="min-w-[130px] max-w-[200px] h-8 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-orange-500"
          />

          <div
            role="group"
            aria-label="Vistas de cámara del animal"
            className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5 shrink-0"
          >
            {ANIMAL_CAMERA_VIEWS.map((view) => {
              const active = activeCameraView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectCameraView(view.id)}
                  className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {view.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleOutline}
            aria-pressed={outlineEnabled}
            title="Contorno estilo ANIMA"
            className={`inline-flex items-center gap-1 h-8 px-2 rounded-xl border text-[11px] font-semibold ${
              outlineEnabled
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Contorno</span>
          </button>

          <button
            type="button"
            onClick={onToggleAnimPlaying}
            aria-pressed={animPlaying}
            aria-label={animPlaying ? 'Pausar animación' : 'Reproducir animación'}
            className="inline-flex items-center gap-1 h-8 px-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
          >
            {animPlaying ? (
              <Pause className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
            )}
            <span className="hidden md:inline">{animPlaying ? 'Pausa' : 'Play'}</span>
          </button>

          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label="Deshacer"
            title="Deshacer"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label="Rehacer"
            title="Rehacer"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onRandomizeDraft}
            aria-label="Aleatorio realista"
            title="Generar variación realista"
            data-testid="animal-randomize-btn"
            className="inline-flex items-center gap-1 h-8 px-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
          >
            <Shuffle className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
            <span className="hidden lg:inline">Aleatorio</span>
          </button>

          <button
            type="button"
            onClick={onResetDraft}
            aria-label="Restablecer especie"
            title="Restablecer"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onDuplicateDraft}
            aria-label="Duplicar animal"
            title="Duplicar"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onExportJson}
            aria-label="Exportar animal JSON"
            title="Exportar JSON"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            aria-label="Importar animal JSON"
            title="Importar JSON"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onSaveAnimal}
            data-testid="animal-save-btn"
            className="inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-orange-600 text-white hover:bg-orange-700 text-xs font-semibold whitespace-nowrap"
          >
            {hasUnsavedChanges || !isSavedInCatalog ? (
              <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Guardar</span>
          </button>
        </div>
      </div>

      {/* Status feedback banner */}
      {statusMessage && (
        <div
          role="status"
          className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold flex items-center justify-between gap-2 ${
            statusMessage.type === 'error'
              ? 'bg-red-50 text-red-700 border border-red-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          <span>{statusMessage.text}</span>
          {isSavedInCatalog && statusMessage.type === 'success' && (
            <button
              type="button"
              onClick={() => onOpenInCast(draft.id)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-100 whitespace-nowrap"
            >
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
              <span>Ver en Elenco</span>
            </button>
          )}
        </div>
      )}

      {/* 8 Section Tabs */}
      <div
        role="tablist"
        aria-label="Pestañas del creador de animales"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5"
      >
        {CREATOR_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              data-testid={`animal-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950'
              }`}
            >
              {tab.label}
              {tab.id === 'raza' && breeds.length > 0 && (
                <span className={`ml-1 text-[10px] ${active ? 'text-orange-100' : 'text-slate-400'}`}>
                  ({breeds.length})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panel */}
      <div className="max-h-[26dvh] sm:max-h-[220px] overflow-y-auto pr-0.5 space-y-2">
        {/* TAB 1: ESPECIE */}
        {activeTab === 'especie' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                {ANIMAL_CATEGORIES.map((cat) => {
                  const active = speciesCategoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSpeciesCategoryFilter(cat.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-950'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-slate-500">
                {speciesDef.summary}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {ANIMAL_SPECIES_CATALOG.filter((sp) => sp.category === speciesCategoryFilter).map(
                (sp) => {
                  const active = draft.species === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`animal-species-${sp.id}`}
                      onClick={() => onSelectSpecies(sp.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: sp.defaultCoat.primaryColor }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{sp.name}</div>
                        <div
                          className={`text-[10px] font-mono-tabular ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {sp.baseShoulderHeight.toFixed(2)} m
                        </div>
                      </div>
                    </button>
                  );
                }
              )}
            </div>

            {/* Saved custom animals strip */}
            {customAnimals.length > 0 && (
              <div className="pt-1.5 border-t border-slate-100 space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  Mis animales guardados ({customAnimals.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {customAnimals.map((animal) => {
                    const isCurrent = animal.id === draft.id;
                    return (
                      <div
                        key={animal.id}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs ${
                          isCurrent
                            ? 'bg-orange-50 border-orange-300 text-orange-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onEditCustomAnimal(animal.id)}
                          className="inline-flex items-center gap-1.5 font-semibold hover:underline"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{ backgroundColor: animal.coat.primaryColor }}
                          />
                          <span>{animal.shortName}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Duplicar ${animal.name}`}
                          onClick={() => onDuplicateCustomAnimal(animal.id)}
                          className="p-0.5 text-slate-400 hover:text-slate-700"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Ver ${animal.name} en Elenco`}
                          onClick={() => onOpenInCast(animal.id)}
                          className="p-0.5 text-slate-400 hover:text-orange-600"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar ${animal.name}`}
                          onClick={() => onDeleteCustomAnimal(animal.id)}
                          className="p-0.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RAZA + EDAD */}
        {activeTab === 'raza' && (
          <div className="space-y-2.5">
            <div>
              <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                Etapa de desarrollo (modifica proporciones anatómicas)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {ANIMAL_AGE_STAGES.map((stage) => {
                  const active = draft.ageStage === stage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`animal-age-${stage.id}`}
                      onClick={() => onSelectAgeStage(stage.id)}
                      className={`px-2.5 py-2 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-xs font-semibold">{stage.label}</div>
                      <div
                        className={`text-[10px] leading-tight mt-0.5 ${
                          active ? 'text-orange-100' : 'text-slate-500'
                        }`}
                      >
                        {stage.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {breeds.length > 0 ? (
              <div>
                <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                  Razas de {speciesDef.name.toLowerCase()} ({breeds.length})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {breeds.map((breed) => {
                    const active = draft.breedId === breed.id;
                    return (
                      <button
                        key={breed.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`animal-breed-${breed.id}`}
                        onClick={() => onApplyBreed(breed.id)}
                        className={`px-2.5 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: breed.coat.primaryColor }}
                          />
                          <span className="text-xs font-semibold truncate">{breed.name}</span>
                        </div>
                        <div
                          className={`text-[10px] leading-tight mt-0.5 line-clamp-2 ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {breed.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div>
                <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                  Variantes naturales de {speciesDef.name.toLowerCase()}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {speciesDef.palettePresets.map((preset, idx) => (
                    <button
                      key={`${speciesDef.id}-var-${idx}`}
                      type="button"
                      onClick={() => updateCoat(preset)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/20"
                        style={{ backgroundColor: preset.primaryColor }}
                      />
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 -ml-2"
                        style={{ backgroundColor: preset.secondaryColor }}
                      />
                      <span>Variante {idx + 1}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CUERPO */}
        {activeTab === 'cuerpo' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <SliderField
              label="Tamaño general"
              value={draft.anatomy.overallSize}
              min={speciesDef.limits.overallSize[0]}
              max={speciesDef.limits.overallSize[1]}
              displayValue={`${proportions.totalHeight.toFixed(2)} m`}
              onChange={(v) => updateAnatomy({ overallSize: v })}
            />
            <SliderField
              label="Complexión"
              value={draft.anatomy.build}
              min={speciesDef.limits.build[0]}
              max={speciesDef.limits.build[1]}
              onChange={(v) => updateAnatomy({ build: v })}
            />
            <SliderField
              label="Longitud corporal"
              value={draft.anatomy.bodyLength}
              min={speciesDef.limits.bodyLength[0]}
              max={speciesDef.limits.bodyLength[1]}
              onChange={(v) => updateAnatomy({ bodyLength: v })}
            />
            <SliderField
              label="Anchura del torso"
              value={draft.anatomy.torsoWidth}
              min={speciesDef.limits.torsoWidth[0]}
              max={speciesDef.limits.torsoWidth[1]}
              onChange={(v) => updateAnatomy({ torsoWidth: v })}
            />
            <SliderField
              label="Longitud del cuello"
              value={draft.anatomy.neckLength}
              min={speciesDef.limits.neckLength[0]}
              max={speciesDef.limits.neckLength[1]}
              onChange={(v) => updateAnatomy({ neckLength: v })}
            />
            <SliderField
              label="Longitud de patas"
              value={draft.anatomy.limbLength}
              min={speciesDef.limits.limbLength[0]}
              max={speciesDef.limits.limbLength[1]}
              onChange={(v) => updateAnatomy({ limbLength: v })}
            />
            <SliderField
              label="Tamaño de patas"
              value={draft.anatomy.pawSize}
              min={speciesDef.limits.pawSize[0]}
              max={speciesDef.limits.pawSize[1]}
              onChange={(v) => updateAnatomy({ pawSize: v })}
            />
            <SliderField
              label="Longitud de cola"
              value={draft.anatomy.tailLength}
              min={speciesDef.limits.tailLength[0]}
              max={speciesDef.limits.tailLength[1]}
              onChange={(v) => updateAnatomy({ tailLength: v })}
            />
            <SliderField
              label="Grosor de cola"
              value={draft.anatomy.tailThickness}
              min={speciesDef.limits.tailThickness[0]}
              max={speciesDef.limits.tailThickness[1]}
              onChange={(v) => updateAnatomy({ tailThickness: v })}
            />
          </div>
        )}

        {/* TAB 4: CABEZA */}
        {activeTab === 'cabeza' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <SliderField
                label="Tamaño de cabeza"
                value={draft.anatomy.headSize}
                min={speciesDef.limits.headSize[0]}
                max={speciesDef.limits.headSize[1]}
                onChange={(v) => updateAnatomy({ headSize: v })}
              />
              <SliderField
                label="Longitud del hocico"
                value={draft.anatomy.snoutLength}
                min={speciesDef.limits.snoutLength[0]}
                max={speciesDef.limits.snoutLength[1]}
                onChange={(v) => updateAnatomy({ snoutLength: v })}
              />
              <SliderField
                label="Tamaño de orejas"
                value={draft.anatomy.earSize}
                min={speciesDef.limits.earSize[0]}
                max={speciesDef.limits.earSize[1]}
                onChange={(v) => updateAnatomy({ earSize: v })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">
                  Orientación de orejas
                </span>
                <div className="flex flex-wrap gap-1">
                  {ANIMAL_EAR_ORIENTATIONS.map((ori) => {
                    const active = draft.anatomy.earOrientation === ori.id;
                    return (
                      <button
                        key={ori.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updateAnatomy({ earOrientation: ori.id })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {ori.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <SwatchRow
                label="Color de ojos"
                value={draft.anatomy.eyeColor}
                swatches={ANIMAL_EYE_SWATCHES}
                onChange={(hex) => updateAnatomy({ eyeColor: hex })}
              />
            </div>
          </div>
        )}

        {/* TAB 5: PELAJE */}
        {activeTab === 'pelaje' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">Tipo de pelaje</span>
                <div className="flex flex-wrap gap-1">
                  {ANIMAL_COAT_TYPES.map((ct) => {
                    const active = draft.coat.coatType === ct.id;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updateCoat({ coatType: ct.id })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {ct.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">Patrón procedural</span>
                <div className="flex flex-wrap gap-1">
                  {ANIMAL_COAT_PATTERNS.map((pt) => {
                    const active = draft.coat.pattern === pt.id;
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`animal-pattern-${pt.id}`}
                        onClick={() => updateCoat({ pattern: pt.id })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-orange-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {pt.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <SwatchRow
                label="Color principal"
                value={draft.coat.primaryColor}
                swatches={ANIMAL_FUR_SWATCHES}
                onChange={(hex) => updateCoat({ primaryColor: hex })}
              />
              {activePatternMeta.usesSecondary && (
                <SwatchRow
                  label="Color secundario"
                  value={draft.coat.secondaryColor}
                  swatches={ANIMAL_FUR_SWATCHES}
                  onChange={(hex) => updateCoat({ secondaryColor: hex })}
                />
              )}
              {(activePatternMeta.usesTertiary ||
                draft.species === 'gato' ||
                draft.species === 'perro' ||
                draft.species === 'zorro' ||
                draft.species === 'tigre') && (
                <SwatchRow
                  label="Color vientre / detalle"
                  value={draft.coat.tertiaryColor}
                  swatches={ANIMAL_FUR_SWATCHES}
                  onChange={(hex) => updateCoat({ tertiaryColor: hex })}
                />
              )}
            </div>
          </div>
        )}

        {/* TAB 6: ACCESORIOS */}
        {activeTab === 'accesorios' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {/* Collar */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">Collar</span>
                  <button
                    type="button"
                    disabled={!speciesDef.supportsCollar}
                    aria-pressed={draft.accessories.collar}
                    aria-label={draft.accessories.collar ? 'Desactivar collar' : 'Activar collar'}
                    data-testid="animal-acc-collar"
                    onClick={() =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        accessories: {
                          ...prev.accessories,
                          collar: !prev.accessories.collar,
                          tag: !prev.accessories.collar ? prev.accessories.tag : false,
                        },
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold disabled:opacity-40 ${
                      draft.accessories.collar
                        ? 'bg-orange-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {!speciesDef.supportsCollar
                      ? 'No aplica'
                      : draft.accessories.collar
                        ? 'Activo'
                        : 'Activar'}
                  </button>
                </div>
                {draft.accessories.collar && (
                  <div className="flex flex-wrap gap-1">
                    {ANIMAL_ACCESSORY_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateDraft((p) => ({
                            ...p,
                            accessories: { ...p.accessories, collarColor: hex },
                          }))
                        }
                        className={`w-5 h-5 rounded-full border ${
                          draft.accessories.collarColor === hex
                            ? 'ring-2 ring-orange-600 border-slate-900'
                            : 'border-black/20'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Placa de identificación */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">Placa ID</span>
                  <button
                    type="button"
                    disabled={!speciesDef.supportsCollar}
                    aria-pressed={draft.accessories.tag}
                    aria-label={draft.accessories.tag ? 'Desactivar placa ID' : 'Activar placa ID'}
                    data-testid="animal-acc-tag"
                    onClick={() =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        accessories: {
                          ...prev.accessories,
                          collar: true,
                          tag: !prev.accessories.tag,
                        },
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold disabled:opacity-40 ${
                      draft.accessories.tag
                        ? 'bg-orange-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {!speciesDef.supportsCollar
                      ? 'No aplica'
                      : draft.accessories.tag
                        ? 'Activa'
                        : 'Activar'}
                  </button>
                </div>
                {draft.accessories.tag && (
                  <div className="flex flex-wrap gap-1">
                    {['#d4a534', '#cbd5e1', '#b45309', '#c73b32', '#2563a8'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateDraft((p) => ({
                            ...p,
                            accessories: { ...p.accessories, tagColor: hex },
                          }))
                        }
                        className={`w-5 h-5 rounded-full border ${
                          draft.accessories.tagColor === hex
                            ? 'ring-2 ring-orange-600 border-slate-900'
                            : 'border-black/20'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Arnés */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">Arnés</span>
                  <button
                    type="button"
                    disabled={!speciesDef.supportsHarness}
                    aria-pressed={draft.accessories.harness}
                    aria-label={draft.accessories.harness ? 'Desactivar arnés' : 'Activar arnés'}
                    data-testid="animal-acc-harness"
                    onClick={() =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        accessories: {
                          ...prev.accessories,
                          harness: !prev.accessories.harness,
                        },
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold disabled:opacity-40 ${
                      draft.accessories.harness
                        ? 'bg-orange-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {!speciesDef.supportsHarness
                      ? 'No aplica'
                      : draft.accessories.harness
                        ? 'Activo'
                        : 'Activar'}
                  </button>
                </div>
                {draft.accessories.harness && (
                  <div className="flex flex-wrap gap-1">
                    {ANIMAL_ACCESSORY_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateDraft((p) => ({
                            ...p,
                            accessories: { ...p.accessories, harnessColor: hex },
                          }))
                        }
                        className={`w-5 h-5 rounded-full border ${
                          draft.accessories.harnessColor === hex
                            ? 'ring-2 ring-orange-600 border-slate-900'
                            : 'border-black/20'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Correa */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">Correa</span>
                  <button
                    type="button"
                    disabled={
                      !speciesDef.supportsCollar &&
                      !speciesDef.supportsHarness &&
                      !speciesDef.supportsHalter
                    }
                    aria-pressed={draft.accessories.leash}
                    aria-label={draft.accessories.leash ? 'Desactivar correa' : 'Activar correa'}
                    data-testid="animal-acc-leash"
                    onClick={() =>
                      onUpdateDraft((prev) => {
                        const nextLeash = !prev.accessories.leash;
                        const needsAnchor =
                          nextLeash &&
                          !prev.accessories.collar &&
                          !prev.accessories.harness &&
                          !prev.accessories.halter;
                        return {
                          ...prev,
                          accessories: {
                            ...prev.accessories,
                            collar:
                              needsAnchor && speciesDef.supportsCollar
                                ? true
                                : prev.accessories.collar,
                            halter:
                              needsAnchor && !speciesDef.supportsCollar && speciesDef.supportsHalter
                                ? true
                                : prev.accessories.halter,
                            leash: nextLeash,
                          },
                        };
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold disabled:opacity-40 ${
                      draft.accessories.leash
                        ? 'bg-orange-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {!speciesDef.supportsCollar &&
                    !speciesDef.supportsHarness &&
                    !speciesDef.supportsHalter
                      ? 'No aplica'
                      : draft.accessories.leash
                        ? 'Activa'
                        : 'Activar'}
                  </button>
                </div>
                {draft.accessories.leash && (
                  <div className="flex flex-wrap gap-1">
                    {ANIMAL_ACCESSORY_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateDraft((p) => ({
                            ...p,
                            accessories: { ...p.accessories, leashColor: hex },
                          }))
                        }
                        className={`w-5 h-5 rounded-full border ${
                          draft.accessories.leashColor === hex
                            ? 'ring-2 ring-orange-600 border-slate-900'
                            : 'border-black/20'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Montura (Caballo / Burro) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">Montura</span>
                  <button
                    type="button"
                    disabled={!speciesDef.supportsSaddle}
                    aria-pressed={draft.accessories.saddle}
                    aria-label={draft.accessories.saddle ? 'Desactivar montura' : 'Activar montura'}
                    data-testid="animal-acc-saddle"
                    onClick={() =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        accessories: {
                          ...prev.accessories,
                          saddle: !prev.accessories.saddle,
                        },
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold disabled:opacity-40 ${
                      draft.accessories.saddle
                        ? 'bg-orange-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {!speciesDef.supportsSaddle
                      ? 'Solo équidos'
                      : draft.accessories.saddle
                        ? 'Activa'
                        : 'Activar'}
                  </button>
                </div>
                {draft.accessories.saddle && (
                  <div className="flex flex-wrap gap-1">
                    {['#6b4226', '#3d271a', '#26262a', '#8c3b2b', '#a66a3c'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateDraft((p) => ({
                            ...p,
                            accessories: { ...p.accessories, saddleColor: hex },
                          }))
                        }
                        className={`w-5 h-5 rounded-full border ${
                          draft.accessories.saddleColor === hex
                            ? 'ring-2 ring-orange-600 border-slate-900'
                            : 'border-black/20'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Cabestro */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">Cabestro</span>
                  <button
                    type="button"
                    disabled={!speciesDef.supportsHalter}
                    aria-pressed={draft.accessories.halter}
                    aria-label={draft.accessories.halter ? 'Desactivar cabestro' : 'Activar cabestro'}
                    data-testid="animal-acc-halter"
                    onClick={() =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        accessories: {
                          ...prev.accessories,
                          halter: !prev.accessories.halter,
                        },
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold disabled:opacity-40 ${
                      draft.accessories.halter
                        ? 'bg-orange-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {!speciesDef.supportsHalter
                      ? 'No aplica'
                      : draft.accessories.halter
                        ? 'Activo'
                        : 'Activar'}
                  </button>
                </div>
                {draft.accessories.halter && (
                  <div className="flex flex-wrap gap-1">
                    {ANIMAL_ACCESSORY_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateDraft((p) => ({
                            ...p,
                            accessories: { ...p.accessories, halterColor: hex },
                          }))
                        }
                        className={`w-5 h-5 rounded-full border ${
                          draft.accessories.halterColor === hex
                            ? 'ring-2 ring-orange-600 border-slate-900'
                            : 'border-black/20'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: ANIMACIONES (Generales + Exclusivas de la especie) */}
        {activeTab === 'animaciones' && (
          <div className="space-y-2">
            <div>
              <p className="text-[11px] font-semibold text-slate-600 mb-1">
                Específicas de {speciesDef.name.toLowerCase()} ({specificAnims.length})
              </p>
              <div className="flex flex-wrap gap-1">
                {specificAnims.map((animId) => {
                  const meta = ANIMAL_ANIMATION_META[animId];
                  const active = activeAnimation === animId;
                  return (
                    <button
                      key={animId}
                      type="button"
                      aria-pressed={active}
                      data-testid={`animal-anim-${animId}`}
                      onClick={() => onSelectAnimation(animId)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-orange-600 text-white'
                          : 'bg-orange-50 text-orange-900 border border-orange-200 hover:bg-orange-100'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-slate-600 mb-1">
                Animaciones generales ({GENERAL_ANIMAL_ANIMATIONS.length})
              </p>
              <div className="flex flex-wrap gap-1">
                {GENERAL_ANIMAL_ANIMATIONS.map((animId) => {
                  const meta = ANIMAL_ANIMATION_META[animId];
                  const active = activeAnimation === animId;
                  return (
                    <button
                      key={animId}
                      type="button"
                      aria-pressed={active}
                      data-testid={`animal-anim-${animId}`}
                      onClick={() => onSelectAnimation(animId)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 8: COMPORTAMIENTO */}
        {activeTab === 'comportamiento' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {ANIMAL_BEHAVIORS.map((beh) => {
              const active = draft.behavior === beh.id;
              return (
                <button
                  key={beh.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`animal-behavior-${beh.id}`}
                  onClick={() => onSelectBehavior(beh.id)}
                  className={`px-2.5 py-2 rounded-xl border text-left transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-xs font-semibold">{beh.label}</div>
                  <div
                    className={`text-[10px] leading-tight mt-0.5 ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {beh.description}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </CollapsibleDockShell>
  );
}
