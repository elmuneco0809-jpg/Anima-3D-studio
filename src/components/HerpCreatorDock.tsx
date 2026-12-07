import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Activity,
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
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  AMPHIBIAN_ANIMATION_META,
  AMPHIBIAN_COLOR_SWATCHES,
  AMPHIBIAN_GILL_SWATCHES,
  AMPHIBIAN_SKIN_FINISHES,
  AMPHIBIAN_SPECIES_CATALOG,
  HERP_BEHAVIORS,
  HERP_CAMERA_VIEWS,
  HERP_FUNCTIONAL_DEMOS,
  HERP_SURFACES,
  REPTILE_ANIMATION_META,
  REPTILE_COLOR_SWATCHES,
  REPTILE_EYE_SWATCHES,
  REPTILE_GROUPS,
  REPTILE_PATTERNS,
  REPTILE_PUPIL_LABELS,
  REPTILE_SKIN_FINISHES,
  REPTILE_SPECIES_CATALOG,
  computeAmphibianDimensions,
  computeReptileDimensions,
  findAmphibianSpecies,
  findReptileSpecies,
  makeShortHerpName,
  type AmphibianAnimationId,
  type AmphibianConfig,
  type AmphibianSpeciesId,
  type HerpBehaviorId,
  type HerpCameraViewId,
  type HerpDemoId,
  type HerpSurfaceId,
  type ReptileAnimationId,
  type ReptileConfig,
  type ReptileGroupId,
  type ReptileSpeciesId,
} from '../../assets/herps';
import type { HerpActiveKind, HerpPlaybackRate } from '../herps/useHerpCreatorController';
import CollapsibleDockShell from './CollapsibleDockShell';
import { AnimalCreatorModeSwitch, type AnimalCreatorMode } from './BirdCreatorDock';

export type HerpCreatorTabId =
  | 'especie'
  | 'cuerpo'
  | 'cabeza'
  | 'piel'
  | 'extremidades'
  | 'cola'
  | 'animaciones'
  | 'comportamiento';

const HERP_CREATOR_TABS: readonly { id: HerpCreatorTabId; label: string }[] = [
  { id: 'especie', label: 'Especie' },
  { id: 'cuerpo', label: 'Cuerpo' },
  { id: 'cabeza', label: 'Cabeza' },
  { id: 'piel', label: 'Piel y escamas' },
  { id: 'extremidades', label: 'Extremidades' },
  { id: 'cola', label: 'Cola' },
  { id: 'animaciones', label: 'Animaciones' },
  { id: 'comportamiento', label: 'Comportamiento' },
];

type SpeciesGroupFilter = ReptileGroupId | 'anfibios';

export interface HerpCreatorDockProps {
  animalCreatorMode: AnimalCreatorMode;
  onSelectAnimalCreatorMode: (mode: AnimalCreatorMode) => void;
  activeKind: HerpActiveKind;
  reptileDraft: ReptileConfig;
  amphibianDraft: AmphibianConfig;
  reptileAnimation: ReptileAnimationId;
  amphibianAnimation: AmphibianAnimationId;
  customReptiles: readonly ReptileConfig[];
  customAmphibians: readonly AmphibianConfig[];
  cameraView: HerpCameraViewId;
  animPlaying: boolean;
  playbackRate: HerpPlaybackRate;
  outlineEnabled: boolean;
  showJoints: boolean;
  activeDemoId: HerpDemoId | null;
  canUndo: boolean;
  canRedo: boolean;
  hasUnsavedChanges: boolean;
  statusMessage: { type: 'success' | 'error'; text: string } | null;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  onUpdateReptileDraft: (updater: (prev: ReptileConfig) => ReptileConfig) => void;
  onUpdateAmphibianDraft: (updater: (prev: AmphibianConfig) => AmphibianConfig) => void;
  onSelectReptileSpecies: (species: ReptileSpeciesId) => void;
  onSelectAmphibianSpecies: (species: AmphibianSpeciesId) => void;
  onLaunchDemo: (demoId: HerpDemoId) => void;
  onSelectBehavior: (behavior: HerpBehaviorId) => void;
  onSelectSurface: (surface: HerpSurfaceId) => void;
  onSelectReptileAnim: (anim: ReptileAnimationId) => void;
  onSelectAmphibianAnim: (anim: AmphibianAnimationId) => void;
  onSaveHerp: () => void;
  onDuplicateDraft: () => void;
  onEditSavedHerp: (id: string) => void;
  onDuplicateSavedHerp: (id: string) => void;
  onDeleteSavedHerp: (id: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetDraft: () => void;
  onRandomizeDraft: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onSelectCameraView: (view: HerpCameraViewId) => void;
  onToggleAnimPlaying: () => void;
  onChangePlaybackRate: (rate: HerpPlaybackRate) => void;
  onToggleOutline: () => void;
  onToggleJoints: () => void;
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
        className="w-full accent-emerald-600 cursor-pointer h-1.5"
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
                  ? 'ring-2 ring-emerald-600 ring-offset-1 border-slate-900 scale-110'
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

export default function HerpCreatorDock({
  animalCreatorMode,
  onSelectAnimalCreatorMode,
  activeKind,
  reptileDraft,
  amphibianDraft,
  reptileAnimation,
  amphibianAnimation,
  customReptiles,
  customAmphibians,
  cameraView,
  animPlaying,
  playbackRate,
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
  onUpdateReptileDraft,
  onUpdateAmphibianDraft,
  onSelectReptileSpecies,
  onSelectAmphibianSpecies,
  onLaunchDemo,
  onSelectBehavior,
  onSelectSurface,
  onSelectReptileAnim,
  onSelectAmphibianAnim,
  onSaveHerp,
  onDuplicateDraft,
  onEditSavedHerp,
  onDuplicateSavedHerp,
  onDeleteSavedHerp,
  onUndo,
  onRedo,
  onResetDraft,
  onRandomizeDraft,
  onExportJson,
  onImportJsonFile,
  onSelectCameraView,
  onToggleAnimPlaying,
  onChangePlaybackRate,
  onToggleOutline,
  onToggleJoints,
  onOpenInCast,
}: HerpCreatorDockProps) {
  const [activeTab, setActiveTab] = useState<HerpCreatorTabId>('especie');
  const [groupFilter, setGroupFilter] = useState<SpeciesGroupFilter>('serpientes');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const isReptile = activeKind === 'reptile';
  const repSp = findReptileSpecies(reptileDraft.species);
  const ampSp = findAmphibianSpecies(amphibianDraft.species);

  useEffect(() => {
    setGroupFilter(activeKind === 'amphibian' ? 'anfibios' : repSp.group);
  }, [activeKind, repSp.group, amphibianDraft.species]);

  const activeName = isReptile ? reptileDraft.name : amphibianDraft.name;
  const activeId = isReptile ? reptileDraft.id : amphibianDraft.id;
  const activeSpeciesName = isReptile ? repSp.name : ampSp.name;
  const activePrimaryColor = isReptile
    ? reptileDraft.skin.primaryColor
    : amphibianDraft.skin.primaryColor;
  const activeSurface = isReptile ? reptileDraft.surface : amphibianDraft.surface;
  const activeBehavior = isReptile ? reptileDraft.behavior : amphibianDraft.behavior;
  const dims = isReptile
    ? computeReptileDimensions(reptileDraft)
    : computeAmphibianDimensions(amphibianDraft);
  const isSavedInCatalog = isReptile
    ? customReptiles.some((r) => r.id === reptileDraft.id)
    : customAmphibians.some((a) => a.id === amphibianDraft.id);

  const totalSaved = customReptiles.length + customAmphibians.length;

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImportJsonFile(file);
    e.target.value = '';
  };

  const quickActions = (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={onToggleAnimPlaying}
        aria-label={animPlaying ? 'Pausar animación' : 'Reproducir animación'}
        className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold"
      >
        {animPlaying ? (
          <Pause className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
        ) : (
          <Play className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={onSaveHerp}
        data-testid="herp-quick-save-btn"
        className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold whitespace-nowrap"
      >
        <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Guardar</span>
      </button>
    </div>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Creador de reptiles y anfibios"
      summaryTitle={activeName || activeSpeciesName}
      summaryMeta={`${activeSpeciesName} · ${dims.lengthMeters.toFixed(2)} m · ${
        HERP_SURFACES.find((s) => s.id === activeSurface)?.shortLabel ?? activeSurface
      }`}
      summaryAccentColor={activePrimaryColor}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1160px,97vw)]"
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportChange}
        className="sr-only"
        aria-label="Importar archivo JSON de reptil o anfibio"
        data-testid="herp-import-json-input"
      />

      {/* Top Toolbar: Mode Switch + Name + Camera Views + Play/SlowMo/Joints/Outline + CRUD/JSON */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
          <AnimalCreatorModeSwitch
            mode={animalCreatorMode}
            onChangeMode={onSelectAnimalCreatorMode}
          />
          <input
            type="text"
            value={activeName}
            maxLength={36}
            aria-label="Nombre del reptil o anfibio"
            data-testid="herp-name-input"
            placeholder="Nombre..."
            onChange={(e) => {
              const name = e.target.value;
              if (isReptile) {
                onUpdateReptileDraft((prev) => ({
                  ...prev,
                  name,
                  shortName: makeShortHerpName(name || repSp.name),
                }));
              } else {
                onUpdateAmphibianDraft((prev) => ({
                  ...prev,
                  name,
                  shortName: makeShortHerpName(name || ampSp.name),
                }));
              }
            }}
            className="min-w-[115px] max-w-[175px] h-8 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
          />

          <div
            role="group"
            aria-label="Vistas de cámara"
            className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5 shrink-0"
          >
            {HERP_CAMERA_VIEWS.map((view) => {
              const active = cameraView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectCameraView(view.id)}
                  className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {view.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0">
          {/* Play / Pause */}
          <button
            type="button"
            onClick={onToggleAnimPlaying}
            aria-pressed={animPlaying}
            aria-label={animPlaying ? 'Pausar animación' : 'Reproducir animación'}
            className="inline-flex items-center gap-1 h-8 px-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
          >
            {animPlaying ? (
              <Pause className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            )}
            <span className="hidden md:inline">{animPlaying ? 'Pausa' : 'Play'}</span>
          </button>

          {/* Slow-Motion Speed Selector */}
          <div
            role="group"
            aria-label="Velocidad de reproducción"
            className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5"
          >
            {([1, 0.5, 0.25] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                aria-pressed={playbackRate === rate}
                data-testid={`herp-speed-${rate}`}
                onClick={() => onChangePlaybackRate(rate)}
                className={`h-7 px-1.5 rounded-lg text-[10px] font-mono-tabular font-semibold transition-colors ${
                  playbackRate === rate
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>

          {/* Joint Visualization Toggle */}
          <button
            type="button"
            onClick={onToggleJoints}
            aria-pressed={showJoints}
            data-testid="herp-joints-toggle"
            title="Visualizar articulaciones"
            className={`inline-flex items-center gap-1 h-8 px-2 rounded-xl border text-[11px] font-semibold ${
              showJoints
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Articulaciones</span>
          </button>

          {/* Outline Toggle */}
          <button
            type="button"
            onClick={onToggleOutline}
            aria-pressed={outlineEnabled}
            title="Contorno estilo ANIMA"
            className={`inline-flex items-center justify-center w-8 h-8 rounded-xl border ${
              outlineEnabled
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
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
            aria-label="Variación aleatoria"
            title="Aleatorio realista"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Shuffle className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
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
            aria-label="Exportar JSON"
            title="Exportar JSON"
            data-testid="herp-export-btn"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            aria-label="Importar JSON"
            title="Importar JSON"
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onSaveHerp}
            data-testid="herp-save-btn"
            className="inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold whitespace-nowrap"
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

      {/* Status banner */}
      {statusMessage && (
        <div
          role="status"
          className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold flex items-center justify-between gap-2 ${
            statusMessage.type === 'error'
              ? 'bg-red-50 text-red-700 border border-red-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          <span className="truncate">{statusMessage.text}</span>
          {isSavedInCatalog && statusMessage.type === 'success' && (
            <button
              type="button"
              onClick={() => onOpenInCast(activeId)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-100 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
              <span>Ver en Elenco</span>
            </button>
          )}
        </div>
      )}

      {/* 8 Requested Section Tabs */}
      <div
        role="tablist"
        aria-label="Pestañas de reptiles y anfibios"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5"
      >
        {HERP_CREATOR_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              data-testid={`herp-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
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
        {/* TAB 1: ESPECIE + 8 DEMOS + GUARDADOS */}
        {activeTab === 'especie' && (
          <div className="space-y-2">
            {/* Group Filter */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                {REPTILE_GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={groupFilter === g.id}
                    data-testid={`herp-group-${g.id}`}
                    onClick={() => setGroupFilter(g.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      groupFilter === g.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={groupFilter === 'anfibios'}
                  data-testid="herp-group-anfibios"
                  onClick={() => setGroupFilter('anfibios')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    groupFilter === 'anfibios'
                      ? 'bg-sky-700 text-white'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  Anfibios (4)
                </button>
              </div>
              <span className="text-[11px] text-slate-500 truncate max-w-[360px]">
                {isReptile ? repSp.summary : ampSp.summary}
              </span>
            </div>

            {/* Species Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {groupFilter !== 'anfibios'
                ? REPTILE_SPECIES_CATALOG.filter((sp) => sp.group === groupFilter).map((sp) => {
                    const active = isReptile && reptileDraft.species === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`herp-species-${sp.id}`}
                        onClick={() => onSelectReptileSpecies(sp.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: sp.defaultSkin.primaryColor }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{sp.shortName}</div>
                          <div
                            className={`text-[10px] font-mono-tabular ${
                              active ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {sp.baseLengthMeters.toFixed(2)} m
                          </div>
                        </div>
                      </button>
                    );
                  })
                : AMPHIBIAN_SPECIES_CATALOG.map((sp) => {
                    const active = !isReptile && amphibianDraft.species === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`herp-species-${sp.id}`}
                        onClick={() => onSelectAmphibianSpecies(sp.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-sky-700 text-white border-sky-700'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: sp.defaultSkin.primaryColor }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{sp.name}</div>
                          <div
                            className={`text-[10px] font-mono-tabular ${
                              active ? 'text-sky-100' : 'text-slate-500'
                            }`}
                          >
                            {sp.baseLengthMeters.toFixed(2)} m
                          </div>
                        </div>
                      </button>
                    );
                  })}
            </div>

            {/* 8 Functional Demos Quick Strip */}
            <div className="pt-1.5 border-t border-slate-100 space-y-1">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Demostraciones funcionales (8)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {HERP_FUNCTIONAL_DEMOS.map((demo) => {
                  const active = activeDemoId === demo.id;
                  return (
                    <button
                      key={demo.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`herp-demo-${demo.id}`}
                      onClick={() => onLaunchDemo(demo.id)}
                      className={`px-2 py-1.5 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-emerald-50/60 text-slate-800 border-emerald-200/80 hover:bg-emerald-100/70'
                      }`}
                    >
                      <div className="text-[11px] font-semibold truncate">{demo.shortLabel}</div>
                      <div
                        className={`text-[10px] truncate ${
                          active ? 'text-emerald-100' : 'text-slate-500'
                        }`}
                      >
                        {demo.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Saved Custom Reptiles & Amphibians */}
            {totalSaved > 0 && (
              <div className="pt-1.5 border-t border-slate-100 space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  Mis reptiles y anfibios guardados ({totalSaved})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    ...customReptiles.map((r) => ({
                      id: r.id,
                      name: r.name,
                      shortName: r.shortName,
                      color: r.skin.primaryColor,
                    })),
                    ...customAmphibians.map((a) => ({
                      id: a.id,
                      name: a.name,
                      shortName: a.shortName,
                      color: a.skin.primaryColor,
                    })),
                  ].map((item) => {
                    const isCurrent = item.id === activeId;
                    return (
                      <div
                        key={item.id}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs ${
                          isCurrent
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onEditSavedHerp(item.id)}
                          className="inline-flex items-center gap-1.5 font-semibold hover:underline"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{ backgroundColor: item.color }}
                          />
                          <span>{item.shortName}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Duplicar ${item.name}`}
                          onClick={() => onDuplicateSavedHerp(item.id)}
                          className="p-0.5 text-slate-400 hover:text-slate-700"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Ver ${item.name} en Elenco`}
                          onClick={() => onOpenInCast(item.id)}
                          className="p-0.5 text-slate-400 hover:text-emerald-600"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar ${item.name}`}
                          onClick={() => onDeleteSavedHerp(item.id)}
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

        {/* TAB 2: CUERPO + SUPERFICIE DE LOCOMOCIÓN */}
        {activeTab === 'cuerpo' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {isReptile ? (
                <>
                  <SliderField
                    label="Tamaño general"
                    value={reptileDraft.anatomy.overallSize}
                    min={repSp.limits.overallSize[0]}
                    max={repSp.limits.overallSize[1]}
                    displayValue={`${dims.lengthMeters.toFixed(2)} m`}
                    onChange={(v) =>
                      onUpdateReptileDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, overallSize: v },
                      }))
                    }
                  />
                  <SliderField
                    label="Longitud corporal"
                    value={reptileDraft.anatomy.bodyLength}
                    min={repSp.limits.bodyLength[0]}
                    max={repSp.limits.bodyLength[1]}
                    onChange={(v) =>
                      onUpdateReptileDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, bodyLength: v },
                      }))
                    }
                  />
                  <SliderField
                    label="Anchura corporal"
                    value={reptileDraft.anatomy.bodyWidth}
                    min={repSp.limits.bodyWidth[0]}
                    max={repSp.limits.bodyWidth[1]}
                    onChange={(v) =>
                      onUpdateReptileDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, bodyWidth: v },
                      }))
                    }
                  />
                  <SliderField
                    label="Complexión"
                    value={reptileDraft.anatomy.build}
                    min={repSp.limits.build[0]}
                    max={repSp.limits.build[1]}
                    onChange={(v) =>
                      onUpdateReptileDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, build: v },
                      }))
                    }
                  />
                  {repSp.hasDorsalCrest && (
                    <SliderField
                      label="Cresta dorsal"
                      value={reptileDraft.anatomy.crestHeight}
                      min={0.4}
                      max={1.5}
                      onChange={(v) =>
                        onUpdateReptileDraft((p) => ({
                          ...p,
                          anatomy: { ...p.anatomy, crestHeight: v },
                        }))
                      }
                    />
                  )}
                  {repSp.hasShell && (
                    <SliderField
                      label="Bóveda del caparazón"
                      value={reptileDraft.anatomy.shellDome}
                      min={0.45}
                      max={1.35}
                      onChange={(v) =>
                        onUpdateReptileDraft((p) => ({
                          ...p,
                          anatomy: { ...p.anatomy, shellDome: v },
                        }))
                      }
                    />
                  )}
                </>
              ) : (
                <>
                  <SliderField
                    label="Tamaño general"
                    value={amphibianDraft.anatomy.overallSize}
                    min={ampSp.limits.overallSize[0]}
                    max={ampSp.limits.overallSize[1]}
                    displayValue={`${dims.lengthMeters.toFixed(2)} m`}
                    onChange={(v) =>
                      onUpdateAmphibianDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, overallSize: v },
                      }))
                    }
                  />
                  <SliderField
                    label="Longitud corporal"
                    value={amphibianDraft.anatomy.bodyLength}
                    min={ampSp.limits.bodyLength[0]}
                    max={ampSp.limits.bodyLength[1]}
                    onChange={(v) =>
                      onUpdateAmphibianDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, bodyLength: v },
                      }))
                    }
                  />
                  <SliderField
                    label="Anchura corporal"
                    value={amphibianDraft.anatomy.bodyWidth}
                    min={ampSp.limits.bodyWidth[0]}
                    max={ampSp.limits.bodyWidth[1]}
                    onChange={(v) =>
                      onUpdateAmphibianDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, bodyWidth: v },
                      }))
                    }
                  />
                  <SliderField
                    label="Complexión"
                    value={amphibianDraft.anatomy.build}
                    min={ampSp.limits.build[0]}
                    max={ampSp.limits.build[1]}
                    onChange={(v) =>
                      onUpdateAmphibianDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, build: v },
                      }))
                    }
                  />
                </>
              )}
            </div>

            {/* Surface Locomotion Selector */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-700">
                  Superficie de locomoción (contacto y orientación por normal)
                </span>
                <span className="text-[10px] text-slate-500">
                  Compatibles con {activeSpeciesName}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {HERP_SURFACES.map((surf) => {
                  const compatible = isReptile
                    ? repSp.compatibleSurfaces.includes(surf.id)
                    : ampSp.compatibleSurfaces.includes(surf.id);
                  const active = activeSurface === surf.id;
                  return (
                    <button
                      key={surf.id}
                      type="button"
                      disabled={!compatible}
                      aria-pressed={active}
                      data-testid={`herp-surface-${surf.id}`}
                      onClick={() => onSelectSurface(surf.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                        active
                          ? 'bg-emerald-600 text-white'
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
        )}

        {/* TAB 3: CABEZA */}
        {activeTab === 'cabeza' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {isReptile ? (
                <SliderField
                  label="Tamaño de cabeza"
                  value={reptileDraft.anatomy.headSize}
                  min={repSp.limits.headSize[0]}
                  max={repSp.limits.headSize[1]}
                  onChange={(v) =>
                    onUpdateReptileDraft((p) => ({
                      ...p,
                      anatomy: { ...p.anatomy, headSize: v },
                    }))
                  }
                />
              ) : (
                <>
                  <SliderField
                    label="Tamaño de cabeza"
                    value={amphibianDraft.anatomy.headSize}
                    min={ampSp.limits.headSize[0]}
                    max={ampSp.limits.headSize[1]}
                    onChange={(v) =>
                      onUpdateAmphibianDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, headSize: v },
                      }))
                    }
                  />
                  {ampSp.hasExternalGills && (
                    <SliderField
                      label="Tamaño de branquias externas"
                      value={amphibianDraft.anatomy.gillSize}
                      min={0.7}
                      max={1.45}
                      onChange={(v) =>
                        onUpdateAmphibianDraft((p) => ({
                          ...p,
                          anatomy: { ...p.anatomy, gillSize: v },
                        }))
                      }
                    />
                  )}
                </>
              )}

              {/* Compatible Pupil Shape */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">
                  Forma de pupila (compatible)
                </span>
                <div className="flex flex-wrap gap-1">
                  {(isReptile ? repSp.compatiblePupils : ampSp.compatiblePupils).map((pupil) => {
                    const active =
                      (isReptile
                        ? reptileDraft.anatomy.pupilShape
                        : amphibianDraft.anatomy.pupilShape) === pupil;
                    return (
                      <button
                        key={pupil}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (isReptile) {
                            onUpdateReptileDraft((p) => ({
                              ...p,
                              anatomy: { ...p.anatomy, pupilShape: pupil },
                            }));
                          } else {
                            onUpdateAmphibianDraft((p) => ({
                              ...p,
                              anatomy: {
                                ...p.anatomy,
                                pupilShape: pupil as 'redonda' | 'horizontal',
                              },
                            }));
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {REPTILE_PUPIL_LABELS[pupil]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <SwatchRow
                label="Color de ojos"
                value={isReptile ? reptileDraft.anatomy.eyeColor : amphibianDraft.anatomy.eyeColor}
                swatches={REPTILE_EYE_SWATCHES}
                onChange={(hex) => {
                  if (isReptile) {
                    onUpdateReptileDraft((p) => ({
                      ...p,
                      anatomy: { ...p.anatomy, eyeColor: hex },
                    }));
                  } else {
                    onUpdateAmphibianDraft((p) => ({
                      ...p,
                      anatomy: { ...p.anatomy, eyeColor: hex },
                    }));
                  }
                }}
              />
            </div>
          </div>
        )}

        {/* TAB 4: PIEL Y ESCAMAS */}
        {activeTab === 'piel' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">
                  {isReptile ? 'Acabado de escamas / caparazón' : 'Tipo de piel anfibia'}
                </span>
                <div className="flex flex-wrap gap-1">
                  {isReptile
                    ? REPTILE_SKIN_FINISHES.map((fin) => (
                        <button
                          key={fin.id}
                          type="button"
                          aria-pressed={reptileDraft.skin.finish === fin.id}
                          onClick={() =>
                            onUpdateReptileDraft((p) => ({
                              ...p,
                              skin: { ...p.skin, finish: fin.id },
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                            reptileDraft.skin.finish === fin.id
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {fin.label}
                        </button>
                      ))
                    : AMPHIBIAN_SKIN_FINISHES.map((fin) => (
                        <button
                          key={fin.id}
                          type="button"
                          aria-pressed={amphibianDraft.skin.finish === fin.id}
                          onClick={() =>
                            onUpdateAmphibianDraft((p) => ({
                              ...p,
                              skin: { ...p.skin, finish: fin.id },
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                            amphibianDraft.skin.finish === fin.id
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {fin.label}
                        </button>
                      ))}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-700">Patrón procedural</span>
                <div className="flex flex-wrap gap-1">
                  {REPTILE_PATTERNS.map((pat) => {
                    const active =
                      (isReptile ? reptileDraft.skin.pattern : amphibianDraft.skin.pattern) ===
                      pat.id;
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (isReptile) {
                            onUpdateReptileDraft((p) => ({
                              ...p,
                              skin: { ...p.skin, pattern: pat.id },
                            }));
                          } else {
                            onUpdateAmphibianDraft((p) => ({
                              ...p,
                              skin: { ...p.skin, pattern: pat.id },
                            }));
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                          active
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {pat.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {isReptile ? (
                <SliderField
                  label="Tamaño de escamas"
                  value={reptileDraft.skin.scaleSize}
                  min={repSp.limits.scaleSize[0]}
                  max={repSp.limits.scaleSize[1]}
                  onChange={(v) =>
                    onUpdateReptileDraft((p) => ({ ...p, skin: { ...p.skin, scaleSize: v } }))
                  }
                />
              ) : (
                <SliderField
                  label="Brillo / humedad cutánea"
                  value={amphibianDraft.skin.wetness}
                  min={0.1}
                  max={1.0}
                  onChange={(v) =>
                    onUpdateAmphibianDraft((p) => ({ ...p, skin: { ...p.skin, wetness: v } }))
                  }
                />
              )}

              {isReptile && repSp.supportsColorShift && (
                <>
                  <SliderField
                    label="Variación de color (camaleón)"
                    value={reptileDraft.skin.colorShiftAmount}
                    min={0}
                    max={1}
                    onChange={(v) =>
                      onUpdateReptileDraft((p) => ({
                        ...p,
                        skin: { ...p.skin, colorShiftAmount: v },
                      }))
                    }
                  />
                  <SwatchRow
                    label="Tono objetivo de variación"
                    value={reptileDraft.skin.colorShiftTarget}
                    swatches={REPTILE_COLOR_SWATCHES}
                    onChange={(hex) =>
                      onUpdateReptileDraft((p) => ({
                        ...p,
                        skin: { ...p.skin, colorShiftTarget: hex },
                      }))
                    }
                  />
                </>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <SwatchRow
                label="Color principal"
                value={activePrimaryColor}
                swatches={isReptile ? REPTILE_COLOR_SWATCHES : AMPHIBIAN_COLOR_SWATCHES}
                onChange={(hex) => {
                  if (isReptile) {
                    onUpdateReptileDraft((p) => ({ ...p, skin: { ...p.skin, primaryColor: hex } }));
                  } else {
                    onUpdateAmphibianDraft((p) => ({
                      ...p,
                      skin: { ...p.skin, primaryColor: hex },
                    }));
                  }
                }}
              />
              <SwatchRow
                label="Color secundario"
                value={
                  isReptile ? reptileDraft.skin.secondaryColor : amphibianDraft.skin.secondaryColor
                }
                swatches={isReptile ? REPTILE_COLOR_SWATCHES : AMPHIBIAN_COLOR_SWATCHES}
                onChange={(hex) => {
                  if (isReptile) {
                    onUpdateReptileDraft((p) => ({
                      ...p,
                      skin: { ...p.skin, secondaryColor: hex },
                    }));
                  } else {
                    onUpdateAmphibianDraft((p) => ({
                      ...p,
                      skin: { ...p.skin, secondaryColor: hex },
                    }));
                  }
                }}
              />
              {!isReptile && ampSp.hasExternalGills ? (
                <SwatchRow
                  label="Color de branquias externas"
                  value={amphibianDraft.skin.gillColor}
                  swatches={AMPHIBIAN_GILL_SWATCHES}
                  onChange={(hex) =>
                    onUpdateAmphibianDraft((p) => ({ ...p, skin: { ...p.skin, gillColor: hex } }))
                  }
                />
              ) : (
                <SwatchRow
                  label="Color vientre / plastrón"
                  value={isReptile ? reptileDraft.skin.bellyColor : amphibianDraft.skin.bellyColor}
                  swatches={isReptile ? REPTILE_COLOR_SWATCHES : AMPHIBIAN_COLOR_SWATCHES}
                  onChange={(hex) => {
                    if (isReptile) {
                      onUpdateReptileDraft((p) => ({ ...p, skin: { ...p.skin, bellyColor: hex } }));
                    } else {
                      onUpdateAmphibianDraft((p) => ({
                        ...p,
                        skin: { ...p.skin, bellyColor: hex },
                      }));
                    }
                  }}
                />
              )}
            </div>
          </div>
        )}

        {/* TAB 5: EXTREMIDADES */}
        {activeTab === 'extremidades' && (
          <div className="space-y-2">
            {isReptile && !repSp.hasLimbs ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-600">
                <strong className="text-slate-900">{repSp.name}</strong> es una especie ápoda: su
                locomoción utiliza una cadena vertebral continua de 28 segmentos sin extremidades.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {isReptile ? (
                  <SliderField
                    label={repSp.hasFlippers ? 'Longitud de aletas' : 'Longitud de extremidades'}
                    value={reptileDraft.anatomy.limbLength}
                    min={repSp.limits.limbLength[0]}
                    max={repSp.limits.limbLength[1]}
                    onChange={(v) =>
                      onUpdateReptileDraft((p) => ({
                        ...p,
                        anatomy: { ...p.anatomy, limbLength: v },
                      }))
                    }
                  />
                ) : (
                  <>
                    <SliderField
                      label="Longitud de extremidades"
                      value={amphibianDraft.anatomy.limbLength}
                      min={ampSp.limits.limbLength[0]}
                      max={ampSp.limits.limbLength[1]}
                      onChange={(v) =>
                        onUpdateAmphibianDraft((p) => ({
                          ...p,
                          anatomy: { ...p.anatomy, limbLength: v },
                        }))
                      }
                    />
                    {ampSp.hasWebbedFeet && (
                      <SliderField
                        label="Membranas interdigitales"
                        value={amphibianDraft.anatomy.webbingAmount}
                        min={0.2}
                        max={1.2}
                        onChange={(v) =>
                          onUpdateAmphibianDraft((p) => ({
                            ...p,
                            anatomy: { ...p.anatomy, webbingAmount: v },
                          }))
                        }
                      />
                    )}
                  </>
                )}

                <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600">
                  <div className="font-semibold text-slate-800 mb-0.5">Adaptación anatómica</div>
                  {isReptile
                    ? repSp.hasStickyPads
                      ? 'Almohadillas adhesivas activas para superficies verticales e invertidas (paredes y techos).'
                      : repSp.hasFlippers
                        ? 'Aletas delanteras anchas optimizadas para nado básico y desplazamiento costero.'
                        : repSp.id === 'camaleon'
                          ? 'Manos prensiles cigodáctilas diseñadas para rodear ramas.'
                          : 'Dedos con garras articuladas anclados firmemente al torso.'
                    : ampSp.hasWebbedFeet
                      ? 'Patas posteriores articuladas con membranas interdigitales para impulso parabólico.'
                      : 'Extremidades cortas de apoyo para caminata y desplazamiento en fondo.'}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 6: COLA */}
        {activeTab === 'cola' && (
          <div className="space-y-2">
            {!isReptile && !ampSp.hasTail ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-600">
                <strong className="text-slate-900">{ampSp.name}</strong> es un anuro adulto sin cola
                externa. Selecciona salamandra, ajolote o cualquier reptil para ajustar la cola.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {isReptile ? (
                  <>
                    <SliderField
                      label="Longitud de cola"
                      value={reptileDraft.anatomy.tailLength}
                      min={repSp.limits.tailLength[0]}
                      max={repSp.limits.tailLength[1]}
                      onChange={(v) =>
                        onUpdateReptileDraft((p) => ({
                          ...p,
                          anatomy: { ...p.anatomy, tailLength: v },
                        }))
                      }
                    />
                    <SliderField
                      label="Grosor de cola"
                      value={reptileDraft.anatomy.tailThickness}
                      min={repSp.limits.tailThickness[0]}
                      max={repSp.limits.tailThickness[1]}
                      onChange={(v) =>
                        onUpdateReptileDraft((p) => ({
                          ...p,
                          anatomy: { ...p.anatomy, tailThickness: v },
                        }))
                      }
                    />
                  </>
                ) : (
                  <>
                    <SliderField
                      label="Longitud de cola"
                      value={amphibianDraft.anatomy.tailLength}
                      min={ampSp.limits.tailLength[0]}
                      max={ampSp.limits.tailLength[1]}
                      onChange={(v) =>
                        onUpdateAmphibianDraft((p) => ({
                          ...p,
                          anatomy: { ...p.anatomy, tailLength: v },
                        }))
                      }
                    />
                    <SliderField
                      label="Grosor / aleta caudal"
                      value={amphibianDraft.anatomy.tailThickness}
                      min={ampSp.limits.tailThickness[0]}
                      max={ampSp.limits.tailThickness[1]}
                      onChange={(v) =>
                        onUpdateAmphibianDraft((p) => ({
                          ...p,
                          anatomy: { ...p.anatomy, tailThickness: v },
                        }))
                      }
                    />
                  </>
                )}

                <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600">
                  <div className="font-semibold text-slate-800 mb-0.5">Estructura caudal</div>
                  {isReptile
                    ? repSp.hasRattle
                      ? 'Cascabel terminal articulado con vibración de alta frecuencia.'
                      : repSp.id === 'camaleon'
                        ? 'Cola prensil articulada en espiral para equilibrio arborícola.'
                        : repSp.id === 'cocodrilo'
                          ? 'Cola pesada con cresta dorsal para ondulación y propulsión.'
                          : 'Cola segmentada de 4 nodos articulados.'
                    : ampSp.hasLateralTailFin
                      ? 'Cola aplanada lateralmente con aleta dorsal-ventral para nado suave.'
                      : 'Cola flexible articulada para ondulación corporal.'}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 7: ANIMACIONES */}
        {activeTab === 'animaciones' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {isReptile
                ? repSp.compatibleAnimations.map((animId) => {
                    const active = reptileAnimation === animId;
                    const meta = REPTILE_ANIMATION_META[animId];
                    return (
                      <button
                        key={animId}
                        type="button"
                        aria-pressed={active}
                        data-testid={`herp-anim-${animId}`}
                        onClick={() => onSelectReptileAnim(animId)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })
                : ampSp.compatibleAnimations.map((animId) => {
                    const active = amphibianAnimation === animId;
                    const meta = AMPHIBIAN_ANIMATION_META[animId];
                    return (
                      <button
                        key={animId}
                        type="button"
                        aria-pressed={active}
                        data-testid={`herp-anim-${animId}`}
                        onClick={() => onSelectAmphibianAnim(animId)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-sky-700 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
            </div>

            {/* 3D Trajectory selector for snakes */}
            {isReptile && repSp.group === 'serpientes' && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-700">
                  Trayectoria 3D de serpiente
                </span>
                <div className="flex flex-wrap gap-1">
                  {[
                    {
                      label: 'Curva S',
                      pts: [
                        { x: -0.9, y: 0, z: -0.4 },
                        { x: -0.25, y: 0, z: 0.35 },
                        { x: 0.45, y: 0, z: -0.2 },
                        { x: 1.05, y: 0, z: 0.25 },
                      ],
                    },
                    {
                      label: 'Arco amplio',
                      pts: [
                        { x: -1.0, y: 0, z: -0.45 },
                        { x: 0, y: 0, z: 0.55 },
                        { x: 1.0, y: 0, z: -0.35 },
                      ],
                    },
                    {
                      label: 'Línea recta',
                      pts: [
                        { x: 0, y: 0, z: -1.05 },
                        { x: 0, y: 0, z: 0 },
                        { x: 0, y: 0, z: 1.05 },
                      ],
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdateReptileDraft((p) => ({ ...p, trajectory: preset.pts }))
                      }
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 8: COMPORTAMIENTO */}
        {activeTab === 'comportamiento' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {HERP_BEHAVIORS.map((beh) => {
              const disabled = beh.id === 'tomando_sol' && !isReptile && ampSp.id === 'ajolote';
              const active = activeBehavior === beh.id;
              return (
                <button
                  key={beh.id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  data-testid={`herp-behavior-${beh.id}`}
                  onClick={() => onSelectBehavior(beh.id)}
                  className={`px-2.5 py-2 rounded-xl border text-left transition-colors disabled:opacity-40 ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-xs font-semibold">{beh.label}</div>
                  <div
                    className={`text-[10px] leading-tight mt-0.5 ${
                      active ? 'text-emerald-100' : 'text-slate-500'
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
