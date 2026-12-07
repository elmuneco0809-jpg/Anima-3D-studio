import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Fish,
  Gauge,
  Pause,
  PenTool,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Route,
  Save,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Waves,
} from 'lucide-react';
import {
  AQUATIC_ANIMATION_LABELS,
  AQUATIC_BEHAVIORS,
  AQUATIC_CAMERA_MODES,
  AQUATIC_CATEGORIES,
  AQUATIC_COLOR_SWATCHES,
  AQUATIC_CROSS_SPECIES_META,
  AQUATIC_ENVIRONMENTS,
  AQUATIC_FUNCTIONAL_DEMOS,
  AQUATIC_PATTERNS,
  AQUATIC_SKIN_FINISHES,
  computeAquaticDisplayDimensions,
  findAquaticSpecies,
  getAquaticSpeciesByCategory,
  type AquaticAnimationId,
  type AquaticBehaviorId,
  type AquaticCameraMode,
  type AquaticCategoryId,
  type AquaticConfig,
  type AquaticCrossSpeciesId,
  type AquaticEnvironmentId,
  type AquaticSpeciesId,
  type SwimmingOrientationMode,
  type SwimmingRepeatMode,
  type SwimmingSequenceConfig,
  type SwimmingWaypoint,
} from '../../assets/aquatic';
import type { AquaticPlaybackRate } from '../aquatic/useAquaticCreatorController';
import { AnimalCreatorModeSwitch, type AnimalCreatorMode } from './BirdCreatorDock';
import CollapsibleDockShell from './CollapsibleDockShell';

export type AquaticCreatorTabId =
  | 'especie'
  | 'anatomia'
  | 'aletas'
  | 'piel'
  | 'animaciones'
  | 'comportamiento'
  | 'trayectorias';

const AQUATIC_CREATOR_TABS: readonly { id: AquaticCreatorTabId; label: string }[] = [
  { id: 'especie', label: 'Especie' },
  { id: 'anatomia', label: 'Anatomía' },
  { id: 'aletas', label: 'Aletas y extremidades' },
  { id: 'piel', label: 'Piel y materiales' },
  { id: 'animaciones', label: 'Animaciones' },
  { id: 'comportamiento', label: 'Comportamiento' },
  { id: 'trayectorias', label: 'Trayectorias' },
];

export interface AquaticCreatorDockProps {
  animalCreatorMode: AnimalCreatorMode;
  onSelectAnimalCreatorMode: (mode: AnimalCreatorMode) => void;
  subjectSource: 'aquatic' | 'cross';
  draft: AquaticConfig;
  crossSpecies: AquaticCrossSpeciesId;
  sequence: SwimmingSequenceConfig;
  customAquatic: readonly AquaticConfig[];
  savedSequences: readonly SwimmingSequenceConfig[];
  activeAnimation: AquaticAnimationId;
  cameraMode: AquaticCameraMode;
  playbackRate: AquaticPlaybackRate;
  animPlaying: boolean;
  outlineEnabled: boolean;
  showJoints: boolean;
  activeDemoId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  hasUnsavedChanges: boolean;
  statusMessage: { type: 'success' | 'error'; text: string } | null;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  onSelectSpecies: (species: AquaticSpeciesId) => void;
  onSelectCrossSpecies: (species: AquaticCrossSpeciesId) => void;
  onUpdateDraft: (updater: (prev: AquaticConfig) => AquaticConfig) => void;
  onSelectEnvironment: (env: AquaticEnvironmentId) => void;
  onSelectBehavior: (behavior: AquaticBehaviorId) => void;
  onSelectAnimation: (anim: AquaticAnimationId) => void;
  onSelectCameraMode: (mode: AquaticCameraMode) => void;
  onSelectPlaybackRate: (rate: AquaticPlaybackRate) => void;
  onToggleAnimPlaying: () => void;
  onToggleOutline: () => void;
  onToggleShowJoints: () => void;
  onUpdateSequence: (updater: (prev: SwimmingSequenceConfig) => SwimmingSequenceConfig) => void;
  onAddWaypoint: () => void;
  onRemoveWaypoint: (id: string) => void;
  onUpdateWaypoint: (id: string, patch: Partial<SwimmingWaypoint>) => void;
  onRunDemo: (demoId: string) => void;
  onSaveAquatic: () => void;
  onDuplicateDraft: () => void;
  onEditCustomAquatic: (id: string) => void;
  onDeleteCustomAquatic: (id: string) => void;
  onSaveSequence: () => void;
  onLoadSequence: (id: string) => void;
  onDeleteSequence: (id: string) => void;
  onExportAquaticJson: () => void;
  onImportAquaticJson: (file: File) => void;
  onExportSequenceJson: () => void;
  onImportSequenceJson: (file: File) => void;
  onUndo: () => void;
  onRedo: () => void;
  onRandomize: () => void;
  onResetDraft: () => void;
  onOpenInCast: (id: string) => void;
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
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1 min-w-[132px] flex-1">
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700">
        <span className="truncate">{label}</span>
        <span className="font-mono-tabular text-slate-500">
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
        className="w-full accent-sky-600 cursor-pointer h-2"
      />
    </label>
  );
}

export default function AquaticCreatorDock({
  animalCreatorMode,
  onSelectAnimalCreatorMode,
  subjectSource,
  draft,
  crossSpecies,
  sequence,
  customAquatic,
  savedSequences,
  activeAnimation,
  cameraMode,
  playbackRate,
  animPlaying,
  outlineEnabled,
  showJoints,
  activeDemoId,
  canUndo,
  canRedo,
  hasUnsavedChanges,
  statusMessage,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  onToggleDockExpanded,
  onSelectSpecies,
  onSelectCrossSpecies,
  onUpdateDraft,
  onSelectEnvironment,
  onSelectBehavior,
  onSelectAnimation,
  onSelectCameraMode,
  onSelectPlaybackRate,
  onToggleAnimPlaying,
  onToggleOutline,
  onToggleShowJoints,
  onUpdateSequence,
  onAddWaypoint,
  onRemoveWaypoint,
  onUpdateWaypoint,
  onRunDemo,
  onSaveAquatic,
  onDuplicateDraft,
  onEditCustomAquatic,
  onDeleteCustomAquatic,
  onSaveSequence,
  onLoadSequence,
  onDeleteSequence,
  onExportAquaticJson,
  onImportAquaticJson,
  onExportSequenceJson,
  onImportSequenceJson,
  onUndo,
  onRedo,
  onRandomize,
  onResetDraft,
  onOpenInCast,
}: AquaticCreatorDockProps) {
  const [activeTab, setActiveTab] = useState<AquaticCreatorTabId>('especie');
  const [activeCategory, setActiveCategory] = useState<AquaticCategoryId>(() =>
    findAquaticSpecies(draft.species).category
  );
  useEffect(() => {
    if (subjectSource === 'aquatic') {
      setActiveCategory(findAquaticSpecies(draft.species).category);
    }
  }, [draft.species, subjectSource]);
  const aquaticFileRef = useRef<HTMLInputElement | null>(null);
  const seqFileRef = useRef<HTMLInputElement | null>(null);

  const sp = findAquaticSpecies(draft.species);
  const dims = computeAquaticDisplayDimensions(draft);
  const crossMeta =
    AQUATIC_CROSS_SPECIES_META.find((c) => c.id === crossSpecies) ?? AQUATIC_CROSS_SPECIES_META[0];
  const activeEnvMeta =
    AQUATIC_ENVIRONMENTS.find((e) => e.id === sequence.environment) ?? AQUATIC_ENVIRONMENTS[2];

  const isSaved = customAquatic.some((a) => a.id === draft.id);
  const summaryTitle =
    subjectSource === 'cross'
      ? `${crossMeta.shortName} · Acuático`
      : draft.name || sp.name;
  const summaryMeta =
    subjectSource === 'cross'
      ? `${activeEnvMeta.shortLabel} · Integración anfibia`
      : `${sp.shortName} · ${activeEnvMeta.shortLabel} · ${AQUATIC_ANIMATION_LABELS[activeAnimation]}`;

  const handleImportAquaticChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onImportAquaticJson(f);
    e.target.value = '';
  };

  const handleImportSeqChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onImportSequenceJson(f);
    e.target.value = '';
  };

  const quickActions = (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={onToggleAnimPlaying}
        aria-label={animPlaying ? 'Pausar nado' : 'Reanudar nado'}
        className="inline-flex items-center justify-center gap-1 min-h-[38px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
      >
        {animPlaying ? (
          <Pause className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
        ) : (
          <Play className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
        )}
        <span>{animPlaying ? 'Pausa' : 'Nadar'}</span>
      </button>
      {subjectSource === 'aquatic' && (
        <button
          type="button"
          onClick={onSaveAquatic}
          data-testid="aquatic-save-quick"
          className="inline-flex items-center justify-center gap-1 min-h-[38px] px-2.5 py-1 rounded-xl bg-sky-600 text-white hover:bg-sky-700 text-xs font-semibold whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Guardar</span>
        </button>
      )}
    </div>
  );

  return (
    <>
      <input
        ref={aquaticFileRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportAquaticChange}
        className="sr-only"
        aria-label="Importar JSON de animal acuático"
      />
      <input
        ref={seqFileRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportSeqChange}
        className="sr-only"
        aria-label="Importar JSON de trayectoria submarina"
      />

      <CollapsibleDockShell
        ariaLabel="Creador de vida acuática y motor de nado"
        summaryTitle={summaryTitle}
        summaryMeta={summaryMeta}
        summaryAccentColor={subjectSource === 'aquatic' ? draft.skin.primaryColor : '#0284c7'}
        expanded={dockExpanded}
        isCompact={isCompactViewport}
        isLandscapeCompact={isLandscapeCompact}
        maxWidthClass="max-w-[min(1140px,98vw)]"
        quickActions={quickActions}
        onToggleExpanded={onToggleDockExpanded}
      >
        {/* Top Row: Animal Creator Mode Switcher + Global Playback / Camera / Save Bar */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-slate-100">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
            <AnimalCreatorModeSwitch
              mode={animalCreatorMode}
              onChangeMode={onSelectAnimalCreatorMode}
            />
            {subjectSource === 'aquatic' && (
              <input
                type="text"
                value={draft.name}
                maxLength={48}
                aria-label="Nombre del animal acuático"
                data-testid="aquatic-name-input"
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder={sp.name}
                className="h-8 w-36 sm:w-44 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none shrink-0"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {/* Play / Pause & Slow-Motion */}
            <button
              type="button"
              onClick={onToggleAnimPlaying}
              aria-pressed={animPlaying}
              data-testid="aquatic-play-toggle"
              className="inline-flex items-center gap-1 min-h-[32px] px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-[11px] font-semibold"
            >
              {animPlaying ? (
                <Pause className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              )}
              <span>{animPlaying ? 'Pausa' : 'Play'}</span>
            </button>

            <div
              role="group"
              aria-label="Velocidad de reproducción"
              className="inline-flex items-center rounded-lg bg-slate-100 p-0.5"
            >
              {([1, 0.5, 0.25] as const).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  aria-pressed={playbackRate === rate}
                  data-testid={`aquatic-speed-${rate}`}
                  onClick={() => onSelectPlaybackRate(rate)}
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                    playbackRate === rate
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>

            {subjectSource === 'aquatic' && (
              <>
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={onUndo}
                  aria-label="Deshacer"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={onRedo}
                  aria-label="Rehacer"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onRandomize}
                  aria-label="Variación aleatoria"
                  title="Variación aleatoria"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onResetDraft}
                  aria-label="Restablecer especie"
                  title="Restablecer especie"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onDuplicateDraft}
                  aria-label="Duplicar animal acuático"
                  title="Duplicar"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onExportAquaticJson}
                  aria-label="Exportar JSON"
                  title="Exportar JSON"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => aquaticFileRef.current?.click()}
                  aria-label="Importar JSON"
                  title="Importar JSON"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onSaveAquatic}
                  data-testid="aquatic-save-btn"
                  className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-sky-600 text-white hover:bg-sky-700 text-[11px] font-semibold"
                >
                  {hasUnsavedChanges || !isSaved ? (
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{isSaved && !hasUnsavedChanges ? 'Guardado' : 'Guardar'}</span>
                </button>
                {isSaved && (
                  <button
                    type="button"
                    onClick={() => onOpenInCast(draft.id)}
                    data-testid="aquatic-open-cast-btn"
                    className="inline-flex items-center gap-1 min-h-[32px] px-2 py-1 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 text-[11px] font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ver en Elenco</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Status Toast */}
        {statusMessage && (
          <div
            role="status"
            data-testid="aquatic-status-banner"
            className={`mt-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
              statusMessage.type === 'error'
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-sky-50 text-sky-900 border border-sky-200'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* 7 Exact Required Tabs + Camera Mode Switcher */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-slate-100">
          <div
            role="tablist"
            aria-label="Secciones del creador acuático"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
          >
            {AQUATIC_CREATOR_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`aquatic-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Modo de cámara acuática"
            className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 overflow-x-auto no-scrollbar max-w-full"
          >
            <Camera className="w-3.5 h-3.5 text-slate-500 ml-1 mr-0.5 shrink-0" aria-hidden="true" />
            {AQUATIC_CAMERA_MODES.map((cm) => (
              <button
                key={cm.id}
                type="button"
                aria-pressed={cameraMode === cm.id}
                data-testid={`aquatic-cam-${cm.id}`}
                onClick={() => onSelectCameraMode(cm.id)}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap transition-colors ${
                  cameraMode === cm.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                {cm.shortLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Active Tab Content (scrollable within compact safe max height) */}
        <div className="mt-2 max-h-[34dvh] sm:max-h-[260px] overflow-y-auto pr-0.5 space-y-2.5">
          {/* ── TAB 1: ESPECIE ── */}
          {activeTab === 'especie' && (
            <div className="space-y-2.5">
              {/* 8 Functional Demos Quick Strip */}
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                  <Sparkles className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  <span>Demostraciones funcionales (8)</span>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                  {AQUATIC_FUNCTIONAL_DEMOS.map((demo) => {
                    const isActive = activeDemoId === demo.id;
                    return (
                      <button
                        key={demo.id}
                        type="button"
                        data-testid={`aquatic-demo-${demo.id}`}
                        onClick={() => onRunDemo(demo.id)}
                        className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          isActive
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-sky-50/70 text-sky-900 border-sky-200 hover:bg-sky-100'
                        }`}
                      >
                        {demo.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5 Categories + 20 Species Grid */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {AQUATIC_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={activeCategory === cat.id}
                      data-testid={`aquatic-cat-${cat.id}`}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        activeCategory === cat.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-1.5">
                  {getAquaticSpeciesByCategory(activeCategory).map((item) => {
                    const selected =
                      subjectSource === 'aquatic' && draft.species === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={selected}
                        data-testid={`aquatic-species-${item.id}`}
                        onClick={() => onSelectSpecies(item.id)}
                        className={`flex flex-col items-start gap-0.5 rounded-xl border p-2 text-left transition-colors ${
                          selected
                            ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 w-full">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: item.defaultSkin.primaryColor }}
                          />
                          <span className="text-xs font-bold truncate">{item.shortName}</span>
                        </div>
                        <span
                          className={`text-[10px] line-clamp-1 ${
                            selected ? 'text-sky-100' : 'text-slate-500'
                          }`}
                        >
                          {item.tailOrientation === 'horizontal'
                            ? 'Cola horizontal'
                            : item.tailOrientation === 'latigo'
                              ? 'Aleteo manta'
                              : item.id === 'pulpo'
                                ? '8 brazos'
                                : item.id === 'medusa'
                                  ? 'Bioluminiscente'
                                  : item.id === 'caballito_mar'
                                    ? 'Cola prensil'
                                    : `${item.biologicalLengthMeters} m`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Integration with Previous Animals (Axolotl, Aquatic Turtle, Crocodile, Duck) */}
              <div className="pt-1.5 border-t border-slate-100 space-y-1">
                <span className="text-[11px] font-bold text-slate-700">
                  Integración acuática con animales anteriores (4)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {AQUATIC_CROSS_SPECIES_META.map((c) => {
                    const selected = subjectSource === 'cross' && crossSpecies === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={selected}
                        data-testid={`aquatic-cross-${c.id}`}
                        onClick={() => onSelectCrossSpecies(c.id)}
                        className={`rounded-xl border p-2 text-left transition-colors ${
                          selected
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-teal-50/70 text-teal-950 border-teal-200 hover:bg-teal-100'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{c.shortName}</div>
                        <div
                          className={`text-[10px] truncate ${
                            selected ? 'text-teal-100' : 'text-teal-700'
                          }`}
                        >
                          {c.canFloatSurface && !c.canSubmerge
                            ? 'Flota en superficie'
                            : 'Transición anfibia'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Saved Custom Aquatic Library */}
              {customAquatic.length > 0 && (
                <div className="pt-1.5 border-t border-slate-100 space-y-1">
                  <span className="text-[11px] font-bold text-slate-700">
                    Mis animales acuáticos guardados ({customAquatic.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {customAquatic.map((saved) => {
                      const isCurrent = subjectSource === 'aquatic' && saved.id === draft.id;
                      return (
                        <div
                          key={saved.id}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs ${
                            isCurrent
                              ? 'bg-sky-50 border-sky-300 text-sky-900 font-bold'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onEditCustomAquatic(saved.id)}
                            className="inline-flex items-center gap-1.5"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/20"
                              style={{ backgroundColor: saved.skin.primaryColor }}
                            />
                            <span>{saved.shortName}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCustomAquatic(saved.id)}
                            aria-label={`Eliminar ${saved.name}`}
                            className="p-0.5 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── TAB 2: ANATOMÍA ── */}
          {activeTab === 'anatomia' && (
            <div className="space-y-2.5">
              {subjectSource === 'cross' ? (
                <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5 border border-slate-200">
                  {crossMeta.name}: {crossMeta.description} Selecciona una de las 20 especies en la pestaña Especie para personalizar su anatomía procedural.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-700">
                    <span className="font-semibold text-slate-900">{sp.description}</span>
                    <span className="font-mono-tabular text-sky-700 font-bold whitespace-nowrap">
                      Real: {dims.biologicalLengthMeters} m · Cola: {sp.tailOrientation} · Resp.: {sp.breathing}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    <SliderField
                      label="Tamaño general"
                      value={draft.anatomy.overallSize}
                      min={sp.limits.overallSize[0]}
                      max={sp.limits.overallSize[1]}
                      onChange={(v) =>
                        onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, overallSize: v } }))
                      }
                    />
                    <SliderField
                      label="Longitud corporal"
                      value={draft.anatomy.bodyLength}
                      min={sp.limits.bodyLength[0]}
                      max={sp.limits.bodyLength[1]}
                      onChange={(v) =>
                        onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, bodyLength: v } }))
                      }
                    />
                    <SliderField
                      label="Complexión"
                      value={draft.anatomy.build}
                      min={sp.limits.build[0]}
                      max={sp.limits.build[1]}
                      onChange={(v) =>
                        onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, build: v } }))
                      }
                    />
                    <SliderField
                      label="Tamaño de cabeza"
                      value={draft.anatomy.headSize}
                      min={sp.limits.headSize[0]}
                      max={sp.limits.headSize[1]}
                      onChange={(v) =>
                        onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, headSize: v } }))
                      }
                    />
                    <SliderField
                      label="Tamaño de ojos"
                      value={draft.anatomy.eyeSize}
                      min={sp.limits.eyeSize[0]}
                      max={sp.limits.eyeSize[1]}
                      onChange={(v) =>
                        onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, eyeSize: v } }))
                      }
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── TAB 3: ALETAS Y EXTREMIDADES ── */}
          {activeTab === 'aletas' && (
            <div className="space-y-2.5">
              {subjectSource === 'aquatic' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <SliderField
                    label="Longitud de aletas"
                    value={draft.anatomy.finLength}
                    min={sp.limits.finLength[0]}
                    max={sp.limits.finLength[1]}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, finLength: v } }))
                    }
                  />
                  <SliderField
                    label="Ancho de aletas"
                    value={draft.anatomy.finWidth}
                    min={sp.limits.finWidth[0]}
                    max={sp.limits.finWidth[1]}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, finWidth: v } }))
                    }
                  />
                  <SliderField
                    label="Tamaño de cola"
                    value={draft.anatomy.tailSize}
                    min={sp.limits.tailSize[0]}
                    max={sp.limits.tailSize[1]}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, tailSize: v } }))
                    }
                  />
                  <SliderField
                    label={
                      sp.hasArmsOrTentacles
                        ? 'Brazos / tentáculos'
                        : sp.hasBarbels
                          ? 'Bigotes sensoriales'
                          : 'Extremidades'
                    }
                    value={draft.anatomy.armTentacleLength}
                    min={sp.limits.armTentacleLength[0]}
                    max={sp.limits.armTentacleLength[1]}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, armTentacleLength: v },
                      }))
                    }
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  aria-pressed={outlineEnabled}
                  onClick={onToggleOutline}
                  className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-xl border text-xs font-semibold ${
                    outlineEnabled
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Contorno estilizado</span>
                </button>
                <button
                  type="button"
                  aria-pressed={showJoints}
                  data-testid="aquatic-joints-toggle"
                  onClick={onToggleShowJoints}
                  className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-xl border text-xs font-semibold ${
                    showJoints
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <Fish className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Articulaciones 3D</span>
                </button>
              </div>
            </div>
          )}

          {/* ── TAB 4: PIEL Y MATERIALES ── */}
          {activeTab === 'piel' && subjectSource === 'aquatic' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-600">Acabado:</span>
                {AQUATIC_SKIN_FINISHES.map((fin) => (
                  <button
                    key={fin.id}
                    type="button"
                    aria-pressed={draft.skin.finish === fin.id}
                    onClick={() =>
                      onUpdateDraft((p) => ({ ...p, skin: { ...p.skin, finish: fin.id } }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                      draft.skin.finish === fin.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {fin.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-600">Patrón:</span>
                {AQUATIC_PATTERNS.map((pat) => (
                  <button
                    key={pat.id}
                    type="button"
                    aria-pressed={draft.skin.pattern === pat.id}
                    onClick={() =>
                      onUpdateDraft((p) => ({ ...p, skin: { ...p.skin, pattern: pat.id } }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                      draft.skin.pattern === pat.id
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {pat.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {(
                  [
                    ['primaryColor', 'Base'],
                    ['secondaryColor', 'Secundario'],
                    ['bellyColor', 'Vientre'],
                    ['finColor', 'Aletas'],
                    ['eyeColor', 'Ojos'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                    <span>{label}</span>
                    <input
                      type="color"
                      value={draft.skin[field]}
                      onChange={(e) =>
                        onUpdateDraft((p) => ({
                          ...p,
                          skin: { ...p.skin, [field]: e.target.value },
                        }))
                      }
                      className="w-6 h-6 rounded border border-slate-300 cursor-pointer"
                    />
                  </label>
                ))}
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {AQUATIC_COLOR_SWATCHES.slice(0, 10).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Color base ${hex}`}
                      onClick={() =>
                        onUpdateDraft((p) => ({
                          ...p,
                          skin: { ...p.skin, primaryColor: hex },
                        }))
                      }
                      className="w-5 h-5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <SliderField
                  label="Densidad escamas"
                  value={draft.skin.scaleDensity}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({ ...p, skin: { ...p.skin, scaleDensity: v } }))
                  }
                />
                <SliderField
                  label="Transparencia"
                  value={draft.skin.transparency}
                  min={sp.limits.transparency[0]}
                  max={sp.limits.transparency[1]}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({ ...p, skin: { ...p.skin, transparency: v } }))
                  }
                />
                <SliderField
                  label="Iridiscencia"
                  value={draft.skin.iridescence}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({ ...p, skin: { ...p.skin, iridescence: v } }))
                  }
                />
                <SliderField
                  label="Bioluminiscencia"
                  value={draft.skin.bioluminescence}
                  min={0}
                  max={sp.supportsBioluminescence ? 1 : 0.45}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({ ...p, skin: { ...p.skin, bioluminescence: v } }))
                  }
                />
              </div>

              {sp.supportsColorShift && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50/70 border border-amber-200 p-2">
                  <SliderField
                    label="Cambio de color (pulpo)"
                    value={draft.skin.octopusShiftAmount}
                    min={0}
                    max={1}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({
                        ...p,
                        skin: { ...p.skin, octopusShiftAmount: v },
                      }))
                    }
                  />
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-900">
                    <span>Color camuflaje</span>
                    <input
                      type="color"
                      value={draft.skin.octopusShiftColor}
                      onChange={(e) =>
                        onUpdateDraft((p) => ({
                          ...p,
                          skin: { ...p.skin, octopusShiftColor: e.target.value },
                        }))
                      }
                      className="w-6 h-6 rounded border border-amber-300"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* ── TAB 5: ANIMACIONES ── */}
          {activeTab === 'animaciones' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {(subjectSource === 'aquatic'
                  ? sp.compatibleAnimations
                  : (['nadar_lento', 'nadar_rapido', 'explorar', 'descansar_fondo'] as const)
                ).map((animId) => {
                  const active = activeAnimation === animId;
                  return (
                    <button
                      key={animId}
                      type="button"
                      aria-pressed={active}
                      data-testid={`aquatic-anim-${animId}`}
                      onClick={() => onSelectAnimation(animId)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {AQUATIC_ANIMATION_LABELS[animId]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── TAB 6: COMPORTAMIENTO Y ENTORNOS ── */}
          {activeTab === 'comportamiento' && (
            <div className="space-y-2.5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-700">
                  Comportamiento biológico acuático (8)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {AQUATIC_BEHAVIORS.map((b) => {
                    const active = draft.behavior === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`aquatic-beh-${b.id}`}
                        onClick={() => onSelectBehavior(b.id)}
                        className={`rounded-xl border p-2 text-left transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="text-xs font-bold">{b.label}</div>
                        <div
                          className={`text-[10px] line-clamp-1 ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {b.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
                    <Waves className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                    <span>Entornos acuáticos (5)</span>
                  </span>
                  <button
                    type="button"
                    aria-pressed={sequence.causticsEnabled}
                    data-testid="aquatic-caustics-toggle"
                    onClick={() =>
                      onUpdateSequence((p) => ({ ...p, causticsEnabled: !p.causticsEnabled }))
                    }
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                      sequence.causticsEnabled
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Cáusticas: {sequence.causticsEnabled ? 'Sí' : 'No'}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {AQUATIC_ENVIRONMENTS.map((env) => {
                    const active = sequence.environment === env.id;
                    return (
                      <button
                        key={env.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`aquatic-env-${env.id}`}
                        onClick={() => onSelectEnvironment(env.id)}
                        className={`rounded-xl border p-2 text-left transition-colors ${
                          active
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="text-xs font-bold">{env.shortLabel}</div>
                        <div
                          className={`text-[10px] line-clamp-1 ${
                            active ? 'text-sky-100' : 'text-slate-500'
                          }`}
                        >
                          {env.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 7: TRAYECTORIAS SUBMARINAS ── */}
          {activeTab === 'trayectorias' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={sequence.followTrajectory}
                    data-testid="aquatic-follow-traj-toggle"
                    onClick={() =>
                      onUpdateSequence((p) => ({ ...p, followTrajectory: !p.followTrajectory }))
                    }
                    className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                      sequence.followTrajectory
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <Route className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Seguir ruta</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={sequence.showTrajectoryLine}
                    data-testid="aquatic-show-traj-toggle"
                    onClick={() =>
                      onUpdateSequence((p) => ({
                        ...p,
                        showTrajectoryLine: !p.showTrajectoryLine,
                      }))
                    }
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                      sequence.showTrajectoryLine
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Línea 3D: {sequence.showTrajectoryLine ? 'Visible' : 'Oculta'}
                  </button>

                  <select
                    aria-label="Modo de repetición"
                    value={sequence.repeatMode}
                    onChange={(e) =>
                      onUpdateSequence((p) => ({
                        ...p,
                        repeatMode: e.target.value as SwimmingRepeatMode,
                      }))
                    }
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700"
                  >
                    <option value="loop">Bucle continuo</option>
                    <option value="pingpong">Ida y vuelta</option>
                    <option value="once">Una vez</option>
                  </select>

                  <select
                    aria-label="Orientación corporal"
                    value={sequence.orientationMode}
                    onChange={(e) =>
                      onUpdateSequence((p) => ({
                        ...p,
                        orientationMode: e.target.value as SwimmingOrientationMode,
                      }))
                    }
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700"
                  >
                    <option value="tangente">Tangente 3D</option>
                    <option value="nivelado">Nivelado</option>
                    <option value="superficie">Superficie</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onSaveSequence}
                    className="inline-flex items-center gap-1 min-h-[30px] px-2 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold"
                  >
                    <Save className="w-3 h-3" aria-hidden="true" />
                    <span>Guardar ruta</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportSequenceJson}
                    aria-label="Exportar ruta JSON"
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => seqFileRef.current?.click()}
                    aria-label="Importar ruta JSON"
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                <SliderField
                  label="Velocidad"
                  value={sequence.baseSpeed}
                  min={0.15}
                  max={2.0}
                  step={0.05}
                  displayValue={`${sequence.baseSpeed.toFixed(2)} m/s`}
                  onChange={(v) => onUpdateSequence((p) => ({ ...p, baseSpeed: v }))}
                />
                <SliderField
                  label="Duración"
                  value={sequence.durationSec}
                  min={4}
                  max={30}
                  step={1}
                  displayValue={`${sequence.durationSec} s`}
                  onChange={(v) => onUpdateSequence((p) => ({ ...p, durationSec: v }))}
                />
                <SliderField
                  label="Profundidad"
                  value={sequence.depthOffset}
                  min={-0.65}
                  max={0.65}
                  step={0.04}
                  displayValue={`${sequence.depthOffset >= 0 ? '+' : ''}${sequence.depthOffset.toFixed(2)} m`}
                  onChange={(v) => onUpdateSequence((p) => ({ ...p, depthOffset: v }))}
                />
                <SliderField
                  label="Frec. ondulación"
                  value={sequence.undulationFreq}
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  onChange={(v) => onUpdateSequence((p) => ({ ...p, undulationFreq: v }))}
                />
                <SliderField
                  label="Amp. ondulación"
                  value={sequence.undulationAmp}
                  min={0.4}
                  max={1.7}
                  step={0.05}
                  onChange={(v) => onUpdateSequence((p) => ({ ...p, undulationAmp: v }))}
                />
                <SliderField
                  label="Inclinación"
                  value={sequence.bodyPitchBias}
                  min={-0.4}
                  max={0.4}
                  step={0.04}
                  displayValue={`${Math.round((sequence.bodyPitchBias * 180) / Math.PI)}°`}
                  onChange={(v) => onUpdateSequence((p) => ({ ...p, bodyPitchBias: v }))}
                />
              </div>

              {/* Editable 3D Waypoints */}
              <div className="space-y-1.5 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
                    <Gauge className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>Puntos de trayectoria 3D ({sequence.waypoints.length})</span>
                  </span>
                  <button
                    type="button"
                    onClick={onAddWaypoint}
                    disabled={sequence.waypoints.length >= 10}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 text-[11px] font-semibold disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>Agregar punto</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                  {sequence.waypoints.map((wp, idx) => (
                    <div
                      key={wp.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/80 p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                        <span>Punto #{idx + 1}</span>
                        {sequence.waypoints.length > 2 && (
                          <button
                            type="button"
                            onClick={() => onRemoveWaypoint(wp.id)}
                            aria-label={`Eliminar punto ${idx + 1}`}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-[10px]">
                        <label className="flex flex-col">
                          <span className="text-slate-500">X {wp.x.toFixed(1)}</span>
                          <input
                            type="range"
                            min={-3}
                            max={3}
                            step={0.1}
                            value={wp.x}
                            onChange={(e) =>
                              onUpdateWaypoint(wp.id, { x: parseFloat(e.target.value) })
                            }
                            className="accent-sky-600"
                          />
                        </label>
                        <label className="flex flex-col">
                          <span className="text-slate-500">Y {wp.y.toFixed(1)}</span>
                          <input
                            type="range"
                            min={0.2}
                            max={1.9}
                            step={0.05}
                            value={wp.y}
                            onChange={(e) =>
                              onUpdateWaypoint(wp.id, { y: parseFloat(e.target.value) })
                            }
                            className="accent-sky-600"
                          />
                        </label>
                        <label className="flex flex-col">
                          <span className="text-slate-500">Z {wp.z.toFixed(1)}</span>
                          <input
                            type="range"
                            min={-2.5}
                            max={2.5}
                            step={0.1}
                            value={wp.z}
                            onChange={(e) =>
                              onUpdateWaypoint(wp.id, { z: parseFloat(e.target.value) })
                            }
                            className="accent-sky-600"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {savedSequences.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                  <span className="text-[11px] font-bold text-slate-600">Rutas guardadas:</span>
                  {savedSequences.map((s) => (
                    <div
                      key={s.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => onLoadSequence(s.id)}
                        className="font-semibold text-slate-800 hover:text-sky-700"
                      >
                        {s.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSequence(s.id)}
                        aria-label={`Eliminar ruta ${s.name}`}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </CollapsibleDockShell>
    </>
  );
}
