import { useRef, useState, type ChangeEvent } from 'react';
import {
  Bird,
  Bug,
  Check,
  Copy,
  Download,
  ExternalLink,
  Pause,
  PawPrint,
  PenTool,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Waves,
} from 'lucide-react';
import {
  BIRD_AGE_STAGES,
  BIRD_ANIMATION_META,
  BIRD_BEAK_SWATCHES,
  BIRD_BEHAVIORS,
  BIRD_CAMERA_VIEWS,
  BIRD_CATEGORIES,
  BIRD_EYE_SWATCHES,
  BIRD_LEG_SWATCHES,
  BIRD_PERCH_SURFACES,
  BIRD_PLUMAGE_PATTERNS,
  BIRD_PLUMAGE_SWATCHES,
  BIRD_SPECIES_CATALOG,
  BIRD_WING_POSES,
  computeBirdProportions,
  findBirdSpecies,
  getGeneralBirdAnimations,
  getSpecificBirdAnimations,
  type BirdAgeStage,
  type BirdAnatomyConfig,
  type BirdAnimationId,
  type BirdBehaviorId,
  type BirdCameraViewId,
  type BirdCategoryId,
  type BirdConfig,
  type BirdPerchSurface,
  type BirdPlumageConfig,
  type BirdSpeciesId,
  type BirdWingPoseId,
} from '../../assets/birds';
import CollapsibleDockShell from './CollapsibleDockShell';

export type AnimalCreatorMode = 'mammals' | 'birds' | 'herps' | 'aquatic' | 'arthropods';

export type BirdCreatorTabId =
  | 'especie'
  | 'cuerpo'
  | 'cabeza'
  | 'alas'
  | 'plumaje'
  | 'patas'
  | 'animaciones'
  | 'comportamiento';

const BIRD_CREATOR_TABS: readonly { id: BirdCreatorTabId; label: string }[] = [
  { id: 'especie', label: 'Especie' },
  { id: 'cuerpo', label: 'Cuerpo' },
  { id: 'cabeza', label: 'Cabeza' },
  { id: 'alas', label: 'Alas' },
  { id: 'plumaje', label: 'Plumaje' },
  { id: 'patas', label: 'Patas' },
  { id: 'animaciones', label: 'Animaciones' },
  { id: 'comportamiento', label: 'Comportamiento' },
];

export interface BirdCreatorDockProps {
  animalCreatorMode: AnimalCreatorMode;
  onSelectAnimalCreatorMode: (mode: AnimalCreatorMode) => void;
  draft: BirdConfig;
  customBirds: readonly BirdConfig[];
  activeCameraView: BirdCameraViewId;
  activeAnimation: BirdAnimationId;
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
  onUpdateDraft: (updater: (prev: BirdConfig) => BirdConfig) => void;
  onSelectSpecies: (species: BirdSpeciesId) => void;
  onSelectAgeStage: (stage: BirdAgeStage) => void;
  onSelectWingPose: (pose: BirdWingPoseId) => void;
  onSelectPerchSurface: (surface: BirdPerchSurface) => void;
  onSaveBird: () => void;
  onDuplicateDraft: () => void;
  onEditCustomBird: (id: string) => void;
  onDuplicateCustomBird: (id: string) => void;
  onDeleteCustomBird: (id: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetDraft: () => void;
  onRandomizeDraft: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onSelectCameraView: (view: BirdCameraViewId) => void;
  onSelectAnimation: (anim: BirdAnimationId) => void;
  onSelectBehavior: (behavior: BirdBehaviorId) => void;
  onToggleAnimPlaying: () => void;
  onToggleOutline: () => void;
  onOpenInCast: (id: string) => void;
}

export function AnimalCreatorModeSwitch({
  mode,
  onChangeMode,
}: {
  mode: AnimalCreatorMode;
  onChangeMode: (mode: AnimalCreatorMode) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Categoría del creador de animales"
      className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5 border border-slate-200/80 shrink-0"
    >
      <button
        type="button"
        aria-pressed={mode === 'mammals'}
        data-testid="animal-mode-mammals"
        onClick={() => onChangeMode('mammals')}
        className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
          mode === 'mammals'
            ? 'bg-slate-900 text-white shadow-xs'
            : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
        }`}
      >
        <PawPrint className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Mamíferos</span>
      </button>
      <button
        type="button"
        aria-pressed={mode === 'birds'}
        data-testid="animal-mode-birds"
        onClick={() => onChangeMode('birds')}
        className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
          mode === 'birds'
            ? 'bg-orange-600 text-white shadow-xs'
            : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
        }`}
      >
        <Bird className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Aves (15)</span>
      </button>
      <button
        type="button"
        aria-pressed={mode === 'herps'}
        data-testid="animal-mode-herps"
        onClick={() => onChangeMode('herps')}
        className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
          mode === 'herps'
            ? 'bg-emerald-700 text-white shadow-xs'
            : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Reptiles y anfibios (15)</span>
      </button>
      <button
        type="button"
        aria-pressed={mode === 'aquatic'}
        data-testid="animal-mode-aquatic"
        onClick={() => onChangeMode('aquatic')}
        className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
          mode === 'aquatic'
            ? 'bg-sky-600 text-white shadow-xs'
            : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
        }`}
      >
        <Waves className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Vida acuática (20)</span>
      </button>
      <button
        type="button"
        aria-pressed={mode === 'arthropods'}
        data-testid="animal-mode-arthropods"
        onClick={() => onChangeMode('arthropods')}
        className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
          mode === 'arthropods'
            ? 'bg-amber-600 text-white shadow-xs'
            : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
        }`}
      >
        <Bug className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Artrópodos (21)</span>
      </button>
    </div>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step = 0.02,
  displayValue,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue?: string;
  onChange: (next: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-slate-700 truncate">{label}</span>
        <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
          {displayValue ?? `${Math.round(value * 100)}%`}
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
    <div className="flex flex-col gap-1.5 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2">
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

export default function BirdCreatorDock({
  animalCreatorMode,
  onSelectAnimalCreatorMode,
  draft,
  customBirds,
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
  onSelectAgeStage,
  onSelectWingPose,
  onSelectPerchSurface,
  onSaveBird,
  onDuplicateDraft,
  onEditCustomBird,
  onDuplicateCustomBird,
  onDeleteCustomBird,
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
}: BirdCreatorDockProps) {
  const [activeTab, setActiveTab] = useState<BirdCreatorTabId>('especie');
  const speciesDef = findBirdSpecies(draft.species);
  const [speciesCategoryFilter, setSpeciesCategoryFilter] = useState<BirdCategoryId>(
    speciesDef.category
  );
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const proportions = computeBirdProportions(draft);
  const generalAnims = getGeneralBirdAnimations(draft.species);
  const specificAnims = getSpecificBirdAnimations(draft.species);
  const isSavedInCatalog = customBirds.some((b) => b.id === draft.id);

  const updateAnatomy = (patch: Partial<BirdAnatomyConfig>) => {
    onUpdateDraft((prev) => ({
      ...prev,
      anatomy: {
        ...prev.anatomy,
        ...patch,
      },
    }));
  };

  const updatePlumage = (patch: Partial<BirdPlumageConfig>) => {
    onUpdateDraft((prev) => ({
      ...prev,
      plumage: {
        ...prev.plumage,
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
        aria-label="Generar variación aleatoria de ave"
        className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold"
      >
        <Shuffle className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onSaveBird}
        data-testid="bird-quick-save-btn"
        className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl bg-orange-600 text-white hover:bg-orange-700 text-xs font-semibold whitespace-nowrap"
      >
        <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Guardar</span>
      </button>
    </div>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Creador de aves 3D"
      summaryTitle={draft.name || speciesDef.name}
      summaryMeta={`${speciesDef.name} · ${draft.ageStage === 'juvenil' ? 'Juvenil' : 'Adulto'} · ${proportions.totalHeight.toFixed(2)} m`}
      summaryAccentColor={draft.plumage.wingColor}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1140px,97vw)]"
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportChange}
        className="sr-only"
        aria-label="Importar archivo JSON de ave"
        data-testid="bird-import-input"
      />

      {/* Top Toolbar: Mode switch + Name + Camera views + Utility actions */}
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
            aria-label="Nombre del ave"
            data-testid="bird-name-input"
            placeholder="Nombre del ave..."
            onChange={(e) => {
              const name = e.target.value;
              onUpdateDraft((prev) => ({
                ...prev,
                name,
              }));
            }}
            className="min-w-[120px] max-w-[180px] h-8 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-orange-500"
          />

          <div
            role="group"
            aria-label="Vistas de cámara del ave"
            className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5 overflow-x-auto no-scrollbar max-w-full shrink-0"
          >
            {BIRD_CAMERA_VIEWS.map((view) => {
              const active = activeCameraView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`bird-cam-${view.id}`}
                  onClick={() => onSelectCameraView(view.id)}
                  className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {view.label}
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
            aria-label="Variación aleatoria de ave"
            title="Variación aleatoria"
            data-testid="bird-randomize-btn"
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
            aria-label="Duplicar ave"
            title="Duplicar"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onExportJson}
            aria-label="Exportar ave JSON"
            title="Exportar JSON"
            data-testid="bird-export-btn"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            aria-label="Importar ave JSON"
            title="Importar JSON"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onSaveBird}
            data-testid="bird-save-btn"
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

      {/* Verified persistence feedback banner */}
      {statusMessage && (
        <div
          role="status"
          data-testid="bird-status-banner"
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

      {/* 8 Exact Section Tabs */}
      <div
        role="tablist"
        aria-label="Pestañas del creador de aves"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5"
      >
        {BIRD_CREATOR_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              data-testid={`bird-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panel */}
      <div className="max-h-[26dvh] sm:max-h-[225px] overflow-y-auto pr-0.5 space-y-2">
        {/* TAB 1: ESPECIE */}
        {activeTab === 'especie' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl overflow-x-auto no-scrollbar max-w-full">
                {BIRD_CATEGORIES.map((cat) => {
                  const active = speciesCategoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`bird-cat-${cat.id}`}
                      onClick={() => setSpeciesCategoryFilter(cat.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-950'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                {BIRD_AGE_STAGES.map((stage) => {
                  const supported = speciesDef.supportedAges.includes(stage.id);
                  const active = draft.ageStage === stage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      disabled={!supported}
                      aria-pressed={active}
                      data-testid={`bird-age-${stage.id}`}
                      onClick={() => onSelectAgeStage(stage.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-35 ${
                        active ? 'bg-orange-600 text-white' : 'text-slate-700 hover:text-slate-950'
                      }`}
                    >
                      {stage.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {BIRD_SPECIES_CATALOG.filter((sp) => sp.category === speciesCategoryFilter).map(
                (sp) => {
                  const active = draft.species === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`bird-species-${sp.id}`}
                      onClick={() => {
                        setSpeciesCategoryFilter(sp.category);
                        onSelectSpecies(sp.id);
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: sp.defaultPlumage.wingColor }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{sp.name}</div>
                        <div
                          className={`text-[10px] font-mono-tabular ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {sp.baseDimensions.heightMeters.toFixed(2)} m
                        </div>
                      </div>
                    </button>
                  );
                }
              )}
            </div>

            <p className="text-[11px] text-slate-500 px-0.5">{speciesDef.summary}</p>

            {/* Saved custom birds strip */}
            {customBirds.length > 0 && (
              <div className="pt-1.5 border-t border-slate-100 space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  Mis aves guardadas ({customBirds.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {customBirds.map((bird) => {
                    const isCurrent = bird.id === draft.id;
                    return (
                      <div
                        key={bird.id}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs ${
                          isCurrent
                            ? 'bg-orange-50 border-orange-300 text-orange-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onEditCustomBird(bird.id)}
                          className="inline-flex items-center gap-1.5 font-semibold hover:underline"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{ backgroundColor: bird.plumage.wingColor }}
                          />
                          <span>{bird.name}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Duplicar ${bird.name}`}
                          onClick={() => onDuplicateCustomBird(bird.id)}
                          className="p-0.5 text-slate-400 hover:text-slate-700"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Ver ${bird.name} en Elenco`}
                          onClick={() => onOpenInCast(bird.id)}
                          className="p-0.5 text-slate-400 hover:text-orange-600"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar ${bird.name}`}
                          onClick={() => onDeleteCustomBird(bird.id)}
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

        {/* TAB 2: CUERPO */}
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
              label="Longitud del cuello"
              value={draft.anatomy.neckLength}
              min={speciesDef.limits.neckLength[0]}
              max={speciesDef.limits.neckLength[1]}
              onChange={(v) => updateAnatomy({ neckLength: v })}
            />
            <SliderField
              label="Longitud de cola"
              value={draft.anatomy.tailLength}
              min={speciesDef.limits.tailLength[0]}
              max={speciesDef.limits.tailLength[1]}
              onChange={(v) => updateAnatomy({ tailLength: v })}
            />
          </div>
        )}

        {/* TAB 3: CABEZA */}
        {activeTab === 'cabeza' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <SliderField
                label="Tamaño de cabeza"
                value={draft.anatomy.headSize}
                min={speciesDef.limits.headSize[0]}
                max={speciesDef.limits.headSize[1]}
                onChange={(v) => updateAnatomy({ headSize: v })}
              />
              <SliderField
                label="Longitud del pico"
                value={draft.anatomy.beakLength}
                min={speciesDef.limits.beakLength[0]}
                max={speciesDef.limits.beakLength[1]}
                onChange={(v) => updateAnatomy({ beakLength: v })}
              />
              <SliderField
                label="Grosor del pico"
                value={draft.anatomy.beakThickness}
                min={speciesDef.limits.beakThickness[0]}
                max={speciesDef.limits.beakThickness[1]}
                onChange={(v) => updateAnatomy({ beakThickness: v })}
              />
              <SliderField
                label="Tamaño de ojos"
                value={draft.anatomy.eyeSize}
                min={speciesDef.limits.eyeSize[0]}
                max={speciesDef.limits.eyeSize[1]}
                onChange={(v) => updateAnatomy({ eyeSize: v })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <SwatchRow
                label="Color de pico"
                value={draft.anatomy.beakColor}
                swatches={BIRD_BEAK_SWATCHES}
                onChange={(hex) => updateAnatomy({ beakColor: hex })}
              />
              <SwatchRow
                label="Color de ojos"
                value={draft.anatomy.eyeColor}
                swatches={BIRD_EYE_SWATCHES}
                onChange={(hex) => updateAnatomy({ eyeColor: hex })}
              />
            </div>
          </div>
        )}

        {/* TAB 4: ALAS */}
        {activeTab === 'alas' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <SliderField
                label="Longitud de alas"
                value={draft.anatomy.wingLength}
                min={speciesDef.limits.wingLength[0]}
                max={speciesDef.limits.wingLength[1]}
                displayValue={`${(proportions.wingSpanOneSide * 2).toFixed(2)} m`}
                onChange={(v) => updateAnatomy({ wingLength: v })}
              />

              <div className="sm:col-span-2 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">
                  Posición articulada de alas (4 articulaciones + plumas primarias)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {BIRD_WING_POSES.map((wp) => {
                    const active = draft.wingPose === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`bird-wingpose-${wp.id}`}
                        onClick={() => onSelectWingPose(wp.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {wp.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: PLUMAJE */}
        {activeTab === 'plumaje' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">
                  Patrón procedural de plumaje
                </span>
                <div className="flex flex-wrap gap-1">
                  {BIRD_PLUMAGE_PATTERNS.map((pt) => {
                    const active = draft.plumage.pattern === pt.id;
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`bird-pattern-${pt.id}`}
                        onClick={() => updatePlumage({ pattern: pt.id })}
                        title={pt.description}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-orange-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {pt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <SliderField
                label="Intensidad del patrón"
                value={draft.plumage.patternIntensity}
                min={0.1}
                max={1.0}
                step={0.05}
                onChange={(v) => updatePlumage({ patternIntensity: v })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <SwatchRow
                label="Cabeza"
                value={draft.plumage.headColor}
                swatches={BIRD_PLUMAGE_SWATCHES}
                onChange={(hex) => updatePlumage({ headColor: hex })}
              />
              <SwatchRow
                label="Cuello"
                value={draft.plumage.neckColor}
                swatches={BIRD_PLUMAGE_SWATCHES}
                onChange={(hex) => updatePlumage({ neckColor: hex })}
              />
              <SwatchRow
                label="Pecho"
                value={draft.plumage.chestColor}
                swatches={BIRD_PLUMAGE_SWATCHES}
                onChange={(hex) => updatePlumage({ chestColor: hex })}
              />
              <SwatchRow
                label="Espalda"
                value={draft.plumage.backColor}
                swatches={BIRD_PLUMAGE_SWATCHES}
                onChange={(hex) => updatePlumage({ backColor: hex })}
              />
              <SwatchRow
                label="Alas"
                value={draft.plumage.wingColor}
                swatches={BIRD_PLUMAGE_SWATCHES}
                onChange={(hex) => updatePlumage({ wingColor: hex })}
              />
              <SwatchRow
                label="Cola"
                value={draft.plumage.tailColor}
                swatches={BIRD_PLUMAGE_SWATCHES}
                onChange={(hex) => updatePlumage({ tailColor: hex })}
              />
              <SwatchRow
                label="Color de acento / marcas"
                value={draft.plumage.accentColor}
                swatches={BIRD_PLUMAGE_SWATCHES}
                onChange={(hex) => updatePlumage({ accentColor: hex })}
              />
            </div>
          </div>
        )}

        {/* TAB 6: PATAS */}
        {activeTab === 'patas' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <SliderField
                label="Longitud de patas"
                value={draft.anatomy.legLength}
                min={speciesDef.limits.legLength[0]}
                max={speciesDef.limits.legLength[1]}
                onChange={(v) => updateAnatomy({ legLength: v })}
              />
              <SliderField
                label="Tamaño de garras"
                value={draft.anatomy.clawSize}
                min={speciesDef.limits.clawSize[0]}
                max={speciesDef.limits.clawSize[1]}
                onChange={(v) => updateAnatomy({ clawSize: v })}
              />
              <div className="col-span-2 sm:col-span-1 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">
                  Superficie de apoyo
                </span>
                <div className="flex flex-wrap gap-1">
                  {BIRD_PERCH_SURFACES.map((surf) => {
                    const disabled =
                      (surf.id === 'rama' || surf.id === 'percha') && !speciesDef.canPerchOnBranch;
                    const active = draft.perchSurface === surf.id;
                    return (
                      <button
                        key={surf.id}
                        type="button"
                        disabled={disabled}
                        aria-pressed={active}
                        data-testid={`bird-perch-${surf.id}`}
                        onClick={() => onSelectPerchSurface(surf.id)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-35 ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {surf.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <SwatchRow
              label="Color de patas y dedos"
              value={draft.anatomy.legColor}
              swatches={BIRD_LEG_SWATCHES}
              onChange={(hex) => updateAnatomy({ legColor: hex })}
            />
          </div>
        )}

        {/* TAB 7: ANIMACIONES */}
        {activeTab === 'animaciones' && (
          <div className="space-y-2.5">
            {specificAnims.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-orange-700 mb-1.5">
                  Comportamientos específicos de {speciesDef.name.toLowerCase()}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {specificAnims.map((animId) => {
                    const meta = BIRD_ANIMATION_META[animId];
                    const active = activeAnimation === animId;
                    return (
                      <button
                        key={animId}
                        type="button"
                        aria-pressed={active}
                        data-testid={`bird-anim-${animId}`}
                        title={meta.description}
                        onClick={() => onSelectAnimation(animId)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'bg-orange-50 text-orange-900 border border-orange-200 hover:bg-orange-100'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                Animaciones terrestres y generales compatibles ({generalAnims.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {generalAnims.map((animId) => {
                  const meta = BIRD_ANIMATION_META[animId];
                  const active = activeAnimation === animId;
                  return (
                    <button
                      key={animId}
                      type="button"
                      aria-pressed={active}
                      data-testid={`bird-anim-${animId}`}
                      title={meta.description}
                      onClick={() => onSelectAnimation(animId)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950'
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
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {BIRD_BEHAVIORS.map((beh) => {
              const active = draft.behavior === beh.id;
              return (
                <button
                  key={beh.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`bird-behavior-${beh.id}`}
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
