import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Bug,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Focus,
  Pause,
  PenTool,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  ARTHROPOD_ANIMATION_LABELS,
  ARTHROPOD_BEHAVIORS,
  ARTHROPOD_CAMERA_PRESETS,
  ARTHROPOD_CATEGORIES,
  ARTHROPOD_COLOR_SWATCHES,
  ARTHROPOD_ENVIRONMENT_PROPS,
  ARTHROPOD_FINISHES,
  ARTHROPOD_FUNCTIONAL_DEMOS,
  ARTHROPOD_PATTERNS,
  ARTHROPOD_SURFACES,
  computeArthropodRealDimensions,
  findArthropodSpecies,
  getArthropodSpeciesByCategory,
  type ArthropodAnimationId,
  type ArthropodBehaviorId,
  type ArthropodCameraPresetId,
  type ArthropodCategoryId,
  type ArthropodConfig,
  type ArthropodEnvironmentPropId,
  type ArthropodMacroCameraSettings,
  type ArthropodSpeciesId,
  type ArthropodSurfaceId,
  type ArthropodTrajectoryPoint,
} from '../../assets/arthropods';
import type { ArthropodPlaybackRate } from '../arthropods/useArthropodCreatorController';
import { AnimalCreatorModeSwitch, type AnimalCreatorMode } from './BirdCreatorDock';
import CollapsibleDockShell from './CollapsibleDockShell';

export type ArthropodCreatorTabId =
  | 'especie'
  | 'anatomia'
  | 'extremidades'
  | 'alas'
  | 'exoesqueleto'
  | 'animaciones'
  | 'comportamiento';

const ARTHROPOD_CREATOR_TABS: readonly { id: ArthropodCreatorTabId; label: string }[] = [
  { id: 'especie', label: 'Especie' },
  { id: 'anatomia', label: 'Anatomía' },
  { id: 'extremidades', label: 'Extremidades' },
  { id: 'alas', label: 'Alas' },
  { id: 'exoesqueleto', label: 'Exoesqueleto' },
  { id: 'animaciones', label: 'Animaciones' },
  { id: 'comportamiento', label: 'Comportamiento' },
];

export interface ArthropodCreatorDockProps {
  animalCreatorMode: AnimalCreatorMode;
  onSelectAnimalCreatorMode: (mode: AnimalCreatorMode) => void;
  draft: ArthropodConfig;
  customArthropods: readonly ArthropodConfig[];
  activeAnimation: ArthropodAnimationId;
  activeSurface: ArthropodSurfaceId;
  activeProp: ArthropodEnvironmentPropId;
  macroCamera: ArthropodMacroCameraSettings;
  playbackRate: ArthropodPlaybackRate;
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
  onSelectSpecies: (species: ArthropodSpeciesId) => void;
  onUpdateDraft: (updater: (prev: ArthropodConfig) => ArthropodConfig) => void;
  onSelectSurface: (surface: ArthropodSurfaceId) => void;
  onSelectProp: (prop: ArthropodEnvironmentPropId) => void;
  onSelectAnimation: (anim: ArthropodAnimationId) => void;
  onSelectBehavior: (behavior: ArthropodBehaviorId) => void;
  onSelectCameraPreset: (preset: ArthropodCameraPresetId) => void;
  onUpdateMacroCamera: (patch: Partial<ArthropodMacroCameraSettings>) => void;
  onSelectPlaybackRate: (rate: ArthropodPlaybackRate) => void;
  onToggleAnimPlaying: () => void;
  onToggleOutline: () => void;
  onToggleShowJoints: () => void;
  onRunDemo: (demoId: string) => void;
  onSaveArthropod: () => void;
  onDuplicateDraft: () => void;
  onEditCustomArthropod: (id: string) => void;
  onDeleteCustomArthropod: (id: string) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onUndo: () => void;
  onRedo: () => void;
  onRandomize: () => void;
  onResetDraft: () => void;
  onAddTrajectoryPoint: () => void;
  onRemoveTrajectoryPoint: (id: string) => void;
  onUpdateTrajectoryPoint: (id: string, patch: Partial<ArthropodTrajectoryPoint>) => void;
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
        className="w-full accent-amber-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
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
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700">{label}</span>
        <input
          type="color"
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-6 h-5 rounded border border-slate-300 cursor-pointer bg-transparent"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {swatches.map((hex) => {
          const active = value.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={`${label}-${hex}`}
              type="button"
              aria-label={`${label} ${hex}`}
              aria-pressed={active}
              onClick={() => onChange(hex)}
              className={`w-5 h-5 rounded-md border transition-transform ${
                active
                  ? 'border-slate-900 ring-2 ring-amber-500 scale-110'
                  : 'border-slate-300 hover:scale-105'
              }`}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function ArthropodCreatorDock({
  animalCreatorMode,
  onSelectAnimalCreatorMode,
  draft,
  customArthropods,
  activeAnimation,
  activeSurface,
  activeProp,
  macroCamera,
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
  onUpdateDraft,
  onSelectSurface,
  onSelectProp,
  onSelectAnimation,
  onSelectBehavior,
  onSelectCameraPreset,
  onUpdateMacroCamera,
  onSelectPlaybackRate,
  onToggleAnimPlaying,
  onToggleOutline,
  onToggleShowJoints,
  onRunDemo,
  onSaveArthropod,
  onDuplicateDraft,
  onEditCustomArthropod,
  onDeleteCustomArthropod,
  onExportJson,
  onImportJson,
  onUndo,
  onRedo,
  onRandomize,
  onResetDraft,
  onAddTrajectoryPoint,
  onRemoveTrajectoryPoint,
  onUpdateTrajectoryPoint,
  onOpenInCast,
}: ArthropodCreatorDockProps) {
  const [activeTab, setActiveTab] = useState<ArthropodCreatorTabId>('especie');
  const [activeCategory, setActiveCategory] = useState<ArthropodCategoryId>(() =>
    findArthropodSpecies(draft.species).category
  );
  useEffect(() => {
    setActiveCategory(findArthropodSpecies(draft.species).category);
  }, [draft.species]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sp = findArthropodSpecies(draft.species);
  const dims = computeArthropodRealDimensions(draft);
  const isSaved = customArthropods.some((a) => a.id === draft.id);
  const activeSurfMeta =
    ARTHROPOD_SURFACES.find((s) => s.id === activeSurface) ?? ARTHROPOD_SURFACES[0];

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onImportJson(f);
    e.target.value = '';
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        aria-label="Importar JSON de artrópodo"
        onChange={handleImportChange}
        className="hidden"
      />

      <CollapsibleDockShell
        ariaLabel="Creador de artrópodos y cámara macro"
        expanded={dockExpanded}
        onToggleExpanded={onToggleDockExpanded}
        isCompact={isCompactViewport}
        isLandscapeCompact={isLandscapeCompact}
        summaryTitle={draft.name || sp.name}
        summaryMeta={`${sp.shortName} · ${dims.realLengthMm} mm · ${ARTHROPOD_ANIMATION_LABELS[activeAnimation]}`}
        summaryAccentColor="#d97706"
        maxWidthClass="max-w-[min(1160px,96vw)]"
        quickActions={
          <button
            type="button"
            onClick={onToggleAnimPlaying}
            aria-label={animPlaying ? 'Pausar animación' : 'Reproducir animación'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-amber-600 text-white shadow-xs"
          >
            {animPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
        }
      >
        <div className="flex flex-col gap-2" data-testid="arthropod-creator-dock">
          {/* Top action bar: category switcher + name + playback + slow-mo + CRUD */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <AnimalCreatorModeSwitch
                mode={animalCreatorMode}
                onChangeMode={onSelectAnimalCreatorMode}
              />
              <input
                type="text"
                aria-label="Nombre del artrópodo"
                value={draft.name}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    name: e.target.value.slice(0, 48),
                  }))
                }
                placeholder={sp.name}
                className="w-36 sm:w-44 h-8 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-900 font-mono-tabular">
                {dims.realLengthMm} mm · {sp.legCount} patas
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                aria-pressed={animPlaying}
                onClick={onToggleAnimPlaying}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {animPlaying ? <Pause className="w-3.5 h-3.5 text-amber-600" /> : <Play className="w-3.5 h-3.5 text-amber-600" />}
                <span>{animPlaying ? 'Pausa' : 'Animar'}</span>
              </button>

              <div
                role="group"
                aria-label="Velocidad de cámara lenta"
                className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5"
              >
                {([1, 0.5, 0.25] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    aria-pressed={playbackRate === rate}
                    onClick={() => onSelectPlaybackRate(rate)}
                    className={`h-7 px-2 rounded-lg text-[11px] font-semibold font-mono-tabular transition-colors ${
                      playbackRate === rate
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Deshacer"
                title="Deshacer"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label="Rehacer"
                title="Rehacer"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRandomize}
                aria-label="Variación aleatoria"
                title="Variación aleatoria"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onResetDraft}
                aria-label="Restablecer especie"
                title="Restablecer especie"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onDuplicateDraft}
                aria-label="Duplicar artrópodo"
                title="Duplicar"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onExportJson}
                aria-label="Exportar JSON"
                title="Exportar JSON"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Importar JSON"
                title="Importar JSON"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onSaveArthropod}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 shadow-xs"
              >
                {isSaved && !hasUnsavedChanges ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{isSaved ? 'Actualizar' : 'Guardar'}</span>
              </button>
            </div>
          </div>

          {statusMessage && (
            <div
              role="status"
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                statusMessage.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {/* 7 Required Tabs + Macro Camera Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-1.5">
            <div
              role="tablist"
              aria-label="Secciones del creador de artrópodos"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {ARTHROPOD_CREATOR_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`h-8 px-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Cámara macro"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              <Camera className="w-3.5 h-3.5 text-amber-600 shrink-0 mr-0.5" aria-hidden="true" />
              {ARTHROPOD_CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={macroCamera.preset === preset.id}
                  onClick={() => onSelectCameraPreset(preset.id)}
                  className={`h-7 px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    macroCamera.preset === preset.id
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={macroCamera.depthOfField}
                onClick={() => onUpdateMacroCamera({ depthOfField: !macroCamera.depthOfField })}
                title="Profundidad de campo macro optimizada"
                className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap border ${
                  macroCamera.depthOfField
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <Focus className="w-3 h-3" />
                <span>DoF</span>
              </button>
            </div>
          </div>

          {/* TAB CONTENT */}
          <div className="max-h-[34dvh] sm:max-h-[240px] overflow-y-auto pr-0.5">
            {activeTab === 'especie' && (
              <div className="flex flex-col gap-2.5">
                {/* 9 Functional Demos */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>Demostraciones funcionales (9)</span>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {ARTHROPOD_FUNCTIONAL_DEMOS.map((demo) => {
                      const active = activeDemoId === demo.id;
                      return (
                        <button
                          key={demo.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onRunDemo(demo.id)}
                          className={`h-8 px-2.5 rounded-xl border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                              : 'bg-amber-50/70 text-amber-950 border-amber-200/80 hover:bg-amber-100/80'
                          }`}
                        >
                          {demo.title}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4 Category Filters + 21 Species */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-1">
                    {ARTHROPOD_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={activeCategory === cat.id}
                        onClick={() => setActiveCategory(cat.id)}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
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
                    {getArthropodSpeciesByCategory(activeCategory).map((item) => {
                      const active = draft.species === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSelectSpecies(item.id)}
                          className={`flex flex-col items-start gap-0.5 p-2 rounded-xl border text-left transition-colors ${
                            active
                              ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                              : 'bg-white text-slate-800 border-slate-200 hover:border-amber-300 hover:bg-amber-50/40'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 w-full">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                              style={{ backgroundColor: item.defaultMaterial.primaryColor }}
                            />
                            <span className="text-xs font-bold truncate">{item.shortName}</span>
                          </div>
                          <span
                            className={`text-[10px] font-mono-tabular ${
                              active ? 'text-amber-100' : 'text-slate-500'
                            }`}
                          >
                            {Math.round(item.realLengthMeters * 1000)} mm · {item.legCount} patas
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Saved Custom Arthropods Library */}
                {customArthropods.length > 0 && (
                  <div className="flex flex-col gap-1 pt-1 border-t border-slate-200/80">
                    <span className="text-[11px] font-bold text-slate-700">
                      Artrópodos guardados ({customArthropods.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {customArthropods.map((item) => (
                        <div
                          key={item.id}
                          className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onEditCustomArthropod(item.id)}
                            className="font-semibold text-slate-800 hover:text-amber-700"
                          >
                            {item.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenInCast(item.id)}
                            aria-label={`Ver ${item.name} en Elenco`}
                            title="Abrir en Elenco"
                            className="p-1 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-white"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCustomArthropod(item.id)}
                            aria-label={`Eliminar ${item.name}`}
                            title="Eliminar"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'anatomia' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-50 rounded-xl px-3 py-1.5 border border-slate-200/80">
                  <span className="font-semibold text-slate-700">
                    {sp.name}: {sp.summary}
                  </span>
                  <span className="font-mono-tabular text-slate-600">
                    Escala real: {dims.realLengthMm} × {dims.realWidthMm} mm
                    {dims.wingSpanMm > 0 ? ` · Envergadura ${dims.wingSpanMm} mm` : ''}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                    label="Anchura corporal"
                    value={draft.anatomy.bodyWidth}
                    min={sp.limits.bodyWidth[0]}
                    max={sp.limits.bodyWidth[1]}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, bodyWidth: v } }))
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
                    label="Tamaño de abdomen"
                    value={draft.anatomy.abdomenSize}
                    min={sp.limits.abdomenSize[0]}
                    max={sp.limits.abdomenSize[1]}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, abdomenSize: v } }))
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
                  <SliderField
                    label="Longitud de segmentos"
                    value={draft.anatomy.segmentLength}
                    min={sp.limits.segmentLength[0]}
                    max={sp.limits.segmentLength[1]}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, segmentLength: v } }))
                    }
                  />
                  <SliderField
                    label="Distancia macro"
                    value={macroCamera.distanceFactor}
                    min={0.55}
                    max={2.2}
                    step={0.05}
                    displayValue={`${macroCamera.distanceFactor.toFixed(2)}×`}
                    onChange={(v) => onUpdateMacroCamera({ distanceFactor: v })}
                  />
                </div>
              </div>
            )}

            {activeTab === 'extremidades' && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <SliderField
                    label="Longitud de patas"
                    value={draft.anatomy.legLength}
                    min={sp.limits.legLength[0]}
                    max={sp.limits.legLength[1]}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, legLength: v } }))
                    }
                  />
                  <SliderField
                    label="Grosor de extremidades"
                    value={draft.anatomy.limbThickness}
                    min={sp.limits.limbThickness[0]}
                    max={sp.limits.limbThickness[1]}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, limbThickness: v } }))
                    }
                  />
                  {sp.hasAntennae && (
                    <SliderField
                      label="Longitud de antenas"
                      value={draft.anatomy.antennaLength}
                      min={sp.limits.antennaLength[0]}
                      max={sp.limits.antennaLength[1]}
                      onChange={(v) =>
                        onUpdateDraft((p) => ({
                          ...p,
                          anatomy: { ...p.anatomy, antennaLength: v },
                        }))
                      }
                    />
                  )}
                </div>

                {/* Surface Compatibility Selector */}
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-slate-700">
                    Superficie compatible ({sp.compatibleSurfaces.length}) · Actual: {activeSurfMeta.label}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ARTHROPOD_SURFACES.filter((s) => sp.compatibleSurfaces.includes(s.id)).map(
                      (surf) => (
                        <button
                          key={surf.id}
                          type="button"
                          aria-pressed={activeSurface === surf.id}
                          onClick={() => onSelectSurface(surf.id)}
                          className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                            activeSurface === surf.id
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {surf.shortLabel}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Reusable 3D Environment Props */}
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-slate-700">
                    Recursos tridimensionales del entorno
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ARTHROPOD_ENVIRONMENT_PROPS.map((prop) => (
                      <button
                        key={prop.id}
                        type="button"
                        aria-pressed={activeProp === prop.id}
                        onClick={() => onSelectProp(prop.id)}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                          activeProp === prop.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {prop.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'alas' && (
              <div className="flex flex-col gap-2.5">
                {sp.wingKind === 'none' ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    <strong>{sp.name}</strong> es una especie áptera (sin alas funcionales). Selecciona
                    un insecto volador, escarabajo o catarina para configurar envergadura, élitros y
                    perfiles de vuelo.
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <SliderField
                        label="Envergadura de alas"
                        value={draft.anatomy.wingSpan}
                        min={sp.limits.wingSpan[0]}
                        max={sp.limits.wingSpan[1]}
                        onChange={(v) =>
                          onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, wingSpan: v } }))
                        }
                      />
                      <SliderField
                        label="Opacidad / translucidez"
                        value={draft.material.wingOpacity}
                        min={0.18}
                        max={0.98}
                        onChange={(v) =>
                          onUpdateDraft((p) => ({ ...p, material: { ...p.material, wingOpacity: v } }))
                        }
                      />
                      <SwatchRow
                        label="Tono de alas"
                        value={draft.material.wingColor}
                        swatches={['#e5f2fa', '#def4fa', '#f48018', '#bfa484', '#e9d8b5', '#d7e2a8', '#3388d9']}
                        onChange={(hex) =>
                          onUpdateDraft((p) => ({ ...p, material: { ...p.material, wingColor: hex } }))
                        }
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {sp.compatibleAnimations
                        .filter((a) =>
                          [
                            'despegar',
                            'volar',
                            'vuelo_estacionario',
                            'aterrizar_vuelo',
                            'posarse_flor',
                            'abrir_cerrar_alas',
                            'abrir_elitros',
                          ].includes(a)
                        )
                        .map((animId) => (
                          <button
                            key={animId}
                            type="button"
                            aria-pressed={activeAnimation === animId}
                            onClick={() => onSelectAnimation(animId)}
                            className={`h-8 px-3 rounded-xl border text-xs font-semibold ${
                              activeAnimation === animId
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {ARTHROPOD_ANIMATION_LABELS[animId]}
                          </button>
                        ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'exoesqueleto' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap gap-1">
                    {ARTHROPOD_FINISHES.map((fin) => (
                      <button
                        key={fin.id}
                        type="button"
                        aria-pressed={draft.material.finish === fin.id}
                        onClick={() =>
                          onUpdateDraft((p) => ({ ...p, material: { ...p.material, finish: fin.id } }))
                        }
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border ${
                          draft.material.finish === fin.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {fin.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {ARTHROPOD_PATTERNS.map((pat) => (
                      <button
                        key={pat.id}
                        type="button"
                        aria-pressed={draft.material.pattern === pat.id}
                        onClick={() =>
                          onUpdateDraft((p) => ({
                            ...p,
                            material: { ...p.material, pattern: pat.id },
                          }))
                        }
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border ${
                          draft.material.pattern === pat.id
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {pat.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    aria-pressed={outlineEnabled}
                    onClick={onToggleOutline}
                    className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold border ${
                      outlineEnabled
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    <PenTool className="w-3 h-3" />
                    <span>Contorno</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <SwatchRow
                    label="Color principal"
                    value={draft.material.primaryColor}
                    swatches={ARTHROPOD_COLOR_SWATCHES}
                    onChange={(hex) =>
                      onUpdateDraft((p) => ({
                        ...p,
                        material: { ...p.material, primaryColor: hex },
                      }))
                    }
                  />
                  <SwatchRow
                    label="Color secundario"
                    value={draft.material.secondaryColor}
                    swatches={ARTHROPOD_COLOR_SWATCHES}
                    onChange={(hex) =>
                      onUpdateDraft((p) => ({
                        ...p,
                        material: { ...p.material, secondaryColor: hex },
                      }))
                    }
                  />
                  <div className="flex flex-col gap-2">
                    <SliderField
                      label="Iridiscencia"
                      value={draft.material.iridescence}
                      min={0}
                      max={1}
                      onChange={(v) =>
                        onUpdateDraft((p) => ({
                          ...p,
                          material: { ...p.material, iridescence: v },
                        }))
                      }
                    />
                    <SliderField
                      label="Vellosidad sensorial"
                      value={draft.material.sensoryHairIntensity}
                      min={0}
                      max={1}
                      onChange={(v) =>
                        onUpdateDraft((p) => ({
                          ...p,
                          material: { ...p.material, sensoryHairIntensity: v },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'animaciones' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700">
                    Animaciones compatibles con {sp.name} ({sp.compatibleAnimations.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={showJoints}
                      onClick={onToggleShowJoints}
                      className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold border ${
                        showJoints
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      <Bug className="w-3 h-3" />
                      <span>Articulaciones</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={macroCamera.followTarget}
                      onClick={() =>
                        onUpdateMacroCamera({ followTarget: !macroCamera.followTarget })
                      }
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border ${
                        macroCamera.followTarget
                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      Seguir animal
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {sp.compatibleAnimations.map((animId) => {
                    const active = activeAnimation === animId;
                    return (
                      <button
                        key={animId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectAnimation(animId)}
                        className={`h-8 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                            : 'bg-white text-slate-800 border-slate-200 hover:bg-amber-50'
                        }`}
                      >
                        {ARTHROPOD_ANIMATION_LABELS[animId]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'comportamiento' && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ARTHROPOD_BEHAVIORS.map((beh) => {
                    const active = draft.behavior === beh.id;
                    return (
                      <button
                        key={beh.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectBehavior(beh.id)}
                        className={`flex flex-col items-start gap-0.5 p-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-xs font-bold">{beh.label}</span>
                        <span
                          className={`text-[10px] leading-snug ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {beh.description}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Manual Trajectory Controls combinable with Behaviors */}
                <div className="flex flex-col gap-2 pt-2 border-t border-slate-200/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={draft.trajectory.enabled}
                        onClick={() =>
                          onUpdateDraft((p) => ({
                            ...p,
                            trajectory: { ...p.trajectory, enabled: !p.trajectory.enabled },
                          }))
                        }
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border ${
                          draft.trajectory.enabled
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {draft.trajectory.enabled ? 'Trayectoria activa' : 'Activar trayectoria manual'}
                      </button>
                      <button
                        type="button"
                        onClick={onAddTrajectoryPoint}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Punto</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <SliderField
                        label="Velocidad ruta"
                        value={draft.trajectory.speed}
                        min={0.2}
                        max={2.0}
                        step={0.05}
                        displayValue={`${draft.trajectory.speed.toFixed(2)}×`}
                        onChange={(v) =>
                          onUpdateDraft((p) => ({
                            ...p,
                            trajectory: { ...p.trajectory, speed: v },
                          }))
                        }
                      />
                    </div>
                  </div>
                  {draft.trajectory.enabled && (
                    <div className="flex flex-wrap gap-1.5">
                      {draft.trajectory.points.map((pt, idx) => (
                        <div
                          key={pt.id}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                        >
                          <span className="font-bold text-slate-700">P{idx + 1}</span>
                          <input
                            type="number"
                            step={0.05}
                            aria-label={`Punto ${idx + 1} X`}
                            value={pt.x}
                            onChange={(e) =>
                              onUpdateTrajectoryPoint(pt.id, { x: parseFloat(e.target.value) || 0 })
                            }
                            className="w-12 px-1 py-0.5 rounded border border-slate-200 bg-white font-mono-tabular"
                          />
                          <input
                            type="number"
                            step={0.05}
                            aria-label={`Punto ${idx + 1} Z`}
                            value={pt.z}
                            onChange={(e) =>
                              onUpdateTrajectoryPoint(pt.id, { z: parseFloat(e.target.value) || 0 })
                            }
                            className="w-12 px-1 py-0.5 rounded border border-slate-200 bg-white font-mono-tabular"
                          />
                          {draft.trajectory.points.length > 2 && (
                            <button
                              type="button"
                              aria-label={`Quitar punto ${idx + 1}`}
                              onClick={() => onRemoveTrajectoryPoint(pt.id)}
                              className="text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </CollapsibleDockShell>
    </>
  );
}
