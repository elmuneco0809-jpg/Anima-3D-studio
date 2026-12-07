import { useMemo, useState } from 'react';
import {
  Anchor,
  Building2,
  Camera,
  Castle,
  Download,
  Droplets,
  Film,
  Hammer,
  Home,
  Layers,
  Map as MapIcon,
  Pause,
  Play,
  Shield,
  Shirt,
  Sparkles,
  TrainFront,
  Users,
  Waves,
} from 'lucide-react';
import type { CharacterConfig } from '../../assets/characters';
import {
  BATHROOM_CAMERAS,
  CONSTANTINOPLE_CAMERAS,
  CONSTRUCTION_CAMERAS,
  CONSTRUCTION_PHASES,
  CROWD_PRESETS,
  HISTORICAL_ANIMATIONS,
  HISTORICAL_ANIMATION_CATEGORIES,
  HISTORICAL_ARCHETYPES,
  LEGION_CAMP_CAMERAS,
  PROGRESSIVE_STRUCTURE_PRESETS,
  ROMAN_FORUM_CAMERAS,
  resolveConstructionPhase,
  type BathroomCameraId,
  type BathroomSceneState,
  type ConstantinopleCameraId,
  type ConstantinopleSectorId,
  type ConstructionCameraId,
  type CrowdGeneratorConfig,
  type CrowdPresetId,
  type CrowdQualityId,
  type HistoricalAnimationCategoryId,
  type HistoricalAnimationId,
  type HistoricalCharacterArchetypeId,
  type HistoricalCivilizationStudioState,
  type LegionCampCameraId,
  type NavalSceneConfig,
  type ProgressiveStructurePresetId,
  type RomanForumCameraId,
} from '../../assets/civilizations';
import type { ScenarioId } from '../../assets/train';
import CollapsibleDockShell from './CollapsibleDockShell';

export type CivilizationTabId =
  | 'escenario'
  | 'arquetipos'
  | 'multitud'
  | 'construccion'
  | 'naval'
  | 'rendimiento';

const TABS: readonly { id: CivilizationTabId; label: string }[] = [
  { id: 'escenario', label: 'Escenarios' },
  { id: 'arquetipos', label: 'Personajes' },
  { id: 'multitud', label: 'Multitud' },
  { id: 'construccion', label: 'Obra' },
  { id: 'naval', label: 'Naval & Rutas' },
  { id: 'rendimiento', label: 'Calidad' },
];

const HISTORICAL_SCENARIO_OPTIONS: readonly {
  id: ScenarioId;
  shortLabel: string;
  label: string;
  kind: 'clasico' | 'civilizacion';
}[] = [
  { id: 'constantinopla', shortLabel: 'Constantinopla', label: 'Constantinopla Imperial', kind: 'civilizacion' },
  { id: 'foro_romano', shortLabel: 'Foro Romano', label: 'Foro Romano Clásico', kind: 'civilizacion' },
  { id: 'campamento_legiones', shortLabel: 'Legiones', label: 'Campamento de Legiones', kind: 'civilizacion' },
  { id: 'construccion_historica', shortLabel: 'Construcción', label: 'Construcción Histórica', kind: 'civilizacion' },
  { id: 'bano_moderno', shortLabel: 'Baño Moderno', label: 'Baño Moderno (Jabón)', kind: 'civilizacion' },
  { id: 'casa', shortLabel: 'Casa', label: 'Casa y patio', kind: 'clasico' },
  { id: 'ultimo_tren', shortLabel: 'Tren', label: 'El Último Tren', kind: 'clasico' },
];

const CONSTANTINOPLE_SECTOR_LABELS: readonly { id: ConstantinopleSectorId; label: string }[] = [
  { id: 'murallas', label: 'Murallas teodosianas' },
  { id: 'ciudad_interior', label: 'Ciudad interior (Mese)' },
  { id: 'puerto_comercial', label: 'Puerto del Cuerno' },
  { id: 'monumental', label: 'Basílica e Hipódromo' },
];

const BASE_ACTORS: readonly { id: BathroomSceneState['actorCharacterId']; label: string }[] = [
  { id: 'daniel', label: 'Daniel' },
  { id: 'pedro', label: 'Pedro' },
  { id: 'elena-adult-f', label: 'Elena' },
  { id: 'leo', label: 'Leo' },
  { id: 'rosa', label: 'Rosa' },
];

export interface CivilizationDockProps {
  activeScenario: ScenarioId;
  studioState: HistoricalCivilizationStudioState;
  selectedArchetypeId: HistoricalCharacterArchetypeId;
  selectedActorId: string;
  activeHistoricalAction: HistoricalAnimationId;
  actionPlaying: boolean;
  customCharacters: readonly CharacterConfig[];
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  onSelectScenario: (scenario: ScenarioId) => void;
  onToggleConstantinopleSector: (sector: ConstantinopleSectorId) => void;
  onSelectConstantinopleCamera: (cam: ConstantinopleCameraId) => void;
  onToggleConstantinopleWaves: () => void;
  onSelectForumCamera: (cam: RomanForumCameraId) => void;
  onSelectCampCamera: (cam: LegionCampCameraId) => void;
  onSelectConstructionCamera: (cam: ConstructionCameraId) => void;
  onSelectConstructionPreset: (preset: ProgressiveStructurePresetId) => void;
  onChangeConstructionProgress: (pct: number) => void;
  onToggleConstructionTimelapse: () => void;
  onChangeConstructionSpeed: (speed: number) => void;
  onSelectBathroomCamera: (cam: BathroomCameraId) => void;
  onUpdateBathroomState: (patch: Partial<BathroomSceneState>) => void;
  onSelectArchetype: (archetypeId: HistoricalCharacterArchetypeId) => void;
  onSelectActor: (actorId: string) => void;
  onSelectHistoricalAction: (actionId: HistoricalAnimationId) => void;
  onToggleActionPlaying: () => void;
  onEquipArchetypeInVestidor: () => void;
  onUpdateCrowdConfig: (patch: Partial<CrowdGeneratorConfig>) => void;
  onSelectCrowdPreset: (presetId: CrowdPresetId) => void;
  onUpdateNavalConfig: (patch: Partial<NavalSceneConfig>) => void;
  onOpenTradeMapModal: () => void;
  onExportAnimaBundle: () => void;
  onToggleShadows: () => void;
  onChangeRenderDistanceScale: (scale: number) => void;
  onOpenComedyTemplateVideo: () => void;
}

export default function CivilizationDock({
  activeScenario,
  studioState,
  selectedArchetypeId,
  selectedActorId,
  activeHistoricalAction,
  actionPlaying,
  customCharacters,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  onToggleDockExpanded,
  onSelectScenario,
  onToggleConstantinopleSector,
  onSelectConstantinopleCamera,
  onToggleConstantinopleWaves,
  onSelectForumCamera,
  onSelectCampCamera,
  onSelectConstructionCamera,
  onSelectConstructionPreset,
  onChangeConstructionProgress,
  onToggleConstructionTimelapse,
  onChangeConstructionSpeed,
  onSelectBathroomCamera,
  onUpdateBathroomState,
  onSelectArchetype,
  onSelectActor,
  onSelectHistoricalAction,
  onToggleActionPlaying,
  onEquipArchetypeInVestidor,
  onUpdateCrowdConfig,
  onSelectCrowdPreset,
  onUpdateNavalConfig,
  onOpenTradeMapModal,
  onExportAnimaBundle,
  onToggleShadows,
  onChangeRenderDistanceScale,
  onOpenComedyTemplateVideo,
}: CivilizationDockProps) {
  const [activeTab, setActiveTab] = useState<CivilizationTabId>('escenario');
  const [animCategory, setAnimCategory] = useState<HistoricalAnimationCategoryId>('militares');

  const activeScenarioMeta =
    HISTORICAL_SCENARIO_OPTIONS.find((s) => s.id === activeScenario) ??
    HISTORICAL_SCENARIO_OPTIONS[0];
  const selectedArchetype =
    HISTORICAL_ARCHETYPES.find((a) => a.id === selectedArchetypeId) ?? HISTORICAL_ARCHETYPES[0];
  const constructionPhase = resolveConstructionPhase(studioState.construction.progressPct);

  const filteredAnims = useMemo(
    () => HISTORICAL_ANIMATIONS.filter((a) => a.category === animCategory),
    [animCategory]
  );

  const cameraPresets = useMemo(() => {
    if (activeScenario === 'constantinopla') {
      return CONSTANTINOPLE_CAMERAS.map((c) => ({
        id: c.id,
        label: c.shortLabel,
        active: studioState.constantinople.cameraView === c.id,
        onClick: () => onSelectConstantinopleCamera(c.id),
      }));
    }
    if (activeScenario === 'foro_romano') {
      return ROMAN_FORUM_CAMERAS.map((c) => ({
        id: c.id,
        label: c.shortLabel,
        active: studioState.forumCamera === c.id,
        onClick: () => onSelectForumCamera(c.id),
      }));
    }
    if (activeScenario === 'campamento_legiones') {
      return LEGION_CAMP_CAMERAS.map((c) => ({
        id: c.id,
        label: c.shortLabel,
        active: studioState.campCamera === c.id,
        onClick: () => onSelectCampCamera(c.id),
      }));
    }
    if (activeScenario === 'construccion_historica') {
      return CONSTRUCTION_CAMERAS.map((c) => ({
        id: c.id,
        label: c.shortLabel,
        active: studioState.construction.cameraView === c.id,
        onClick: () => onSelectConstructionCamera(c.id),
      }));
    }
    if (activeScenario === 'bano_moderno') {
      return BATHROOM_CAMERAS.map((c) => ({
        id: c.id,
        label: c.shortLabel,
        active: studioState.bathroom.activeAction === 'mirarse_espejo' ? c.id === 'espejo' : false,
        onClick: () => onSelectBathroomCamera(c.id),
      }));
    }
    return [];
  }, [
    activeScenario,
    studioState.constantinople.cameraView,
    studioState.forumCamera,
    studioState.campCamera,
    studioState.construction.cameraView,
    studioState.bathroom.activeAction,
    onSelectConstantinopleCamera,
    onSelectForumCamera,
    onSelectCampCamera,
    onSelectConstructionCamera,
    onSelectBathroomCamera,
  ]);

  return (
    <CollapsibleDockShell
      ariaLabel="Civilizaciones e Historia"
      summaryTitle={`Historia · ${activeScenarioMeta.shortLabel}`}
      summaryMeta={`${selectedArchetype.shortName} · Multitud ${studioState.crowd.enabled ? studioState.crowd.count : 0}`}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1060px,96vw)]"
      onToggleExpanded={onToggleDockExpanded}
      quickActions={
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenTradeMapModal}
            aria-label="Abrir mapa de rutas comerciales"
            data-testid="civ-quick-map-btn"
            className="min-h-[36px] px-2.5 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <MapIcon className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            <span className="hidden sm:inline">Rutas</span>
          </button>
          <button
            type="button"
            onClick={onOpenComedyTemplateVideo}
            aria-label="Abrir corto Roma y Jabón en Estudio de Video"
            data-testid="civ-quick-comedy-btn"
            className="min-h-[36px] px-2.5 inline-flex items-center gap-1 rounded-xl bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
          >
            <Film className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Roma &amp; Jabón</span>
          </button>
        </div>
      }
    >
      <div className="space-y-2.5" data-testid="civilization-dock">
        {/* Scenario switcher strip */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {HISTORICAL_SCENARIO_OPTIONS.map((sc) => {
            const active = activeScenario === sc.id;
            const Icon =
              sc.id === 'constantinopla'
                ? Castle
                : sc.id === 'foro_romano'
                  ? Building2
                  : sc.id === 'campamento_legiones'
                    ? Shield
                    : sc.id === 'construccion_historica'
                      ? Hammer
                      : sc.id === 'bano_moderno'
                        ? Droplets
                        : sc.id === 'ultimo_tren'
                          ? TrainFront
                          : Home;
            return (
              <button
                key={sc.id}
                type="button"
                aria-pressed={active}
                data-testid={`civ-scenario-${sc.id}`}
                onClick={() => onSelectScenario(sc.id)}
                className={`min-h-[36px] px-2.5 inline-flex items-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : sc.kind === 'clasico'
                      ? 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{sc.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* 6 Tabs */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 p-1 rounded-xl bg-slate-100">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`civ-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[34px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: ESCENARIOS & CAMARAS & SECTORES / BANO */}
        {activeTab === 'escenario' && (
          <div className="space-y-2.5">
            {cameraPresets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 mr-1">
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  Cámaras:
                </span>
                {cameraPresets.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    data-testid={`civ-cam-${cam.id}`}
                    onClick={cam.onClick}
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      cam.active
                        ? 'bg-amber-700 text-white border-amber-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            )}

            {activeScenario === 'constantinopla' && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {CONSTANTINOPLE_SECTOR_LABELS.map((sec) => {
                  const on = studioState.constantinople.sectors[sec.id];
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      aria-pressed={on}
                      data-testid={`civ-sector-${sec.id}`}
                      onClick={() => onToggleConstantinopleSector(sec.id)}
                      className={`min-h-[38px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors ${
                        on
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                          : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{sec.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={studioState.constantinople.seaWaveMotion}
                  onClick={onToggleConstantinopleWaves}
                  className={`min-h-[38px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors ${
                    studioState.constantinople.seaWaveMotion
                      ? 'bg-sky-50 text-sky-900 border-sky-300'
                      : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  <Waves className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Oleaje Bósforo</span>
                </button>
              </div>
            )}

            {activeScenario === 'bano_moderno' && (
              <div className="space-y-2.5 rounded-xl border border-sky-200 bg-sky-50/50 p-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-600">Actor en el lavabo</span>
                    <select
                      data-testid="bathroom-actor-select"
                      value={studioState.bathroom.actorCharacterId}
                      onChange={(e) =>
                        onUpdateBathroomState({
                          actorCharacterId: e.target.value as BathroomSceneState['actorCharacterId'],
                        })
                      }
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                    >
                      {BASE_ACTORS.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-slate-600">Acción en el baño (10)</span>
                    <select
                      data-testid="bathroom-action-select"
                      value={studioState.bathroom.activeAction}
                      onChange={(e) =>
                        onUpdateBathroomState({
                          activeAction: e.target.value as HistoricalAnimationId,
                        })
                      }
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                    >
                      {HISTORICAL_ANIMATIONS.filter((a) => a.category === 'bano').map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-slate-600">Reflejo del espejo</span>
                    <select
                      data-testid="bathroom-mirror-mode-select"
                      value={studioState.bathroom.reflectionMode}
                      onChange={(e) =>
                        onUpdateBathroomState({
                          reflectionMode: e.target.value as BathroomSceneState['reflectionMode'],
                        })
                      }
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                    >
                      <option value="optimizado">Optimizado (móvil rápido)</option>
                      <option value="tiempo_real">Tiempo real (reflejo vivo)</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                  <button
                    type="button"
                    aria-pressed={studioState.bathroom.faucetOpen}
                    data-testid="bathroom-faucet-toggle"
                    onClick={() =>
                      onUpdateBathroomState({ faucetOpen: !studioState.bathroom.faucetOpen })
                    }
                    className={`min-h-[38px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold ${
                      studioState.bathroom.faucetOpen
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{studioState.bathroom.faucetOpen ? 'Grifo abierto' : 'Grifo cerrado'}</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={studioState.bathroom.comicSparkleEnabled}
                    onClick={() =>
                      onUpdateBathroomState({
                        comicSparkleEnabled: !studioState.bathroom.comicSparkleEnabled,
                      })
                    }
                    className={`min-h-[38px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium ${
                      studioState.bathroom.comicSparkleEnabled
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Destellos cómic</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBathroomState({
                        actionPlaying: !studioState.bathroom.actionPlaying,
                      })
                    }
                    className="min-h-[38px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    {studioState.bathroom.actionPlaying ? (
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{studioState.bathroom.actionPlaying ? 'Pausar acción' : 'Reanudar'}</span>
                  </button>

                  <label className="block space-y-0.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>Espuma de jabón</span>
                      <span className="font-mono font-semibold">
                        {Math.round(studioState.bathroom.soapFoamLevel * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={studioState.bathroom.soapFoamLevel}
                      onChange={(e) =>
                        onUpdateBathroomState({ soapFoamLevel: Number(e.target.value) })
                      }
                      className="w-full accent-sky-700"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ARQUETIPOS HISTÓRICOS & 42 ANIMACIONES */}
        {activeTab === 'arquetipos' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="block space-y-1">
                <span className="text-xs text-slate-600">Arquetipo histórico (8)</span>
                <select
                  data-testid="civ-archetype-select"
                  value={selectedArchetypeId}
                  onChange={(e) =>
                    onSelectArchetype(e.target.value as HistoricalCharacterArchetypeId)
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                >
                  {HISTORICAL_ARCHETYPES.map((arch) => (
                    <option key={arch.id} value={arch.id}>
                      {arch.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600">Personaje base</span>
                <select
                  data-testid="civ-actor-select"
                  value={selectedActorId}
                  onChange={(e) => onSelectActor(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                >
                  {BASE_ACTORS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                  {customCharacters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Personalizado)
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-end gap-1.5">
                <button
                  type="button"
                  onClick={onEquipArchetypeInVestidor}
                  className="flex-1 min-h-[38px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Shirt className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                  <span>Abrir en Vestidor</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleActionPlaying}
                  className="min-h-[38px] px-2.5 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {actionPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-600">{selectedArchetype.summary}</p>

            {/* 5 Animation Categories + Action Pills */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {HISTORICAL_ANIMATION_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setAnimCategory(cat.id)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                    animCategory === cat.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1">
              {filteredAnims.map((anim) => (
                <button
                  key={anim.id}
                  type="button"
                  aria-pressed={activeHistoricalAction === anim.id}
                  onClick={() => onSelectHistoricalAction(anim.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-medium transition-colors ${
                    activeHistoricalAction === anim.id
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {anim.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: MULTITUD Y FORMACIONES */}
        {activeTab === 'multitud' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {CROWD_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectCrowdPreset(preset.id)}
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-medium ${
                      studioState.crowd.presetId === preset.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-pressed={studioState.crowd.enabled}
                onClick={() => onUpdateCrowdConfig({ enabled: !studioState.crowd.enabled })}
                className={`min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold ${
                  studioState.crowd.enabled
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{studioState.crowd.enabled ? 'Multitud visible' : 'Multitud oculta'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Cantidad</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {studioState.crowd.count}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={36}
                  step={1}
                  value={studioState.crowd.count}
                  onChange={(e) => onUpdateCrowdConfig({ count: Number(e.target.value) })}
                  className="w-full accent-slate-900"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Espaciado</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {studioState.crowd.spacingMeters.toFixed(1)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={3.4}
                  step={0.1}
                  value={studioState.crowd.spacingMeters}
                  onChange={(e) => onUpdateCrowdConfig({ spacingMeters: Number(e.target.value) })}
                  className="w-full accent-slate-900"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-600">Nivel LOD</span>
                <select
                  value={studioState.crowd.quality}
                  onChange={(e) =>
                    onUpdateCrowdConfig({ quality: e.target.value as CrowdQualityId })
                  }
                  className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
                >
                  <option value="baja">Baja (móvil rápido)</option>
                  <option value="media">Media (equilibrada)</option>
                  <option value="alta">Alta (detalle casco/capa)</option>
                </select>
              </label>

              <label className="min-h-[36px] flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-800 cursor-pointer self-end">
                <span>Variación temporal</span>
                <input
                  type="checkbox"
                  checked={studioState.crowd.temporalVariation}
                  onChange={(e) =>
                    onUpdateCrowdConfig({ temporalVariation: e.target.checked })
                  }
                  className="h-4 w-4 accent-slate-900"
                />
              </label>
            </div>
          </div>
        )}

        {/* TAB 4: CONSTRUCCION PROGRESIVA */}
        {activeTab === 'construccion' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {PROGRESSIVE_STRUCTURE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectConstructionPreset(preset.id)}
                    className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold ${
                      studioState.construction.presetId === preset.id
                        ? 'bg-amber-700 text-white border-amber-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                {constructionPhase.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2 items-center">
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Progreso constructivo</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {studioState.construction.progressPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={studioState.construction.progressPct}
                  onChange={(e) => onChangeConstructionProgress(Number(e.target.value))}
                  className="w-full accent-amber-700"
                />
              </label>

              <button
                type="button"
                onClick={onToggleConstructionTimelapse}
                className="min-h-[38px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                {studioState.construction.timelapsePlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>
                  {studioState.construction.timelapsePlaying ? 'Pausar timelapse' : 'Timelapse'}
                </span>
              </button>

              <select
                aria-label="Velocidad de timelapse"
                value={studioState.construction.timelapseSpeed}
                onChange={(e) => onChangeConstructionSpeed(Number(e.target.value))}
                className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900"
              >
                <option value={0.5}>0.5×</option>
                <option value={1}>1×</option>
                <option value={2}>2×</option>
              </select>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
              {CONSTRUCTION_PHASES.map((ph) => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() =>
                    onChangeConstructionProgress(Math.round((ph.minPct + ph.maxPct) * 0.5))
                  }
                  className={`min-h-[32px] px-2 rounded-lg border text-[11px] font-medium truncate ${
                    constructionPhase.id === ph.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {ph.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: NAVAL & RUTAS & ANIMA EXPORT */}
        {activeTab === 'naval' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Intensidad de oleaje</span>
                  <span className="font-mono font-semibold">
                    {Math.round(studioState.naval.waveIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={studioState.naval.waveIntensity}
                  onChange={(e) => onUpdateNavalConfig({ waveIntensity: Number(e.target.value) })}
                  className="w-full accent-sky-700"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Viento en velas</span>
                  <span className="font-mono font-semibold">
                    {Math.round(studioState.naval.windStrength * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={studioState.naval.windStrength}
                  onChange={(e) => onUpdateNavalConfig({ windStrength: Number(e.target.value) })}
                  className="w-full accent-sky-700"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Velocidad de remos</span>
                  <span className="font-mono font-semibold">
                    {studioState.naval.rowSpeed.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2}
                  step={0.1}
                  value={studioState.naval.rowSpeed}
                  onChange={(e) => onUpdateNavalConfig({ rowSpeed: Number(e.target.value) })}
                  className="w-full accent-sky-700"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={studioState.naval.cargoTransferActive}
                onClick={() =>
                  onUpdateNavalConfig({
                    cargoTransferActive: !studioState.naval.cargoTransferActive,
                  })
                }
                className={`min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border text-xs font-medium ${
                  studioState.naval.cargoTransferActive
                    ? 'bg-sky-50 text-sky-900 border-sky-300'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                <Anchor className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Grúa de carga portuaria</span>
              </button>

              <button
                type="button"
                onClick={onOpenTradeMapModal}
                data-testid="civ-open-trade-map-btn"
                className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl bg-amber-700 text-xs font-semibold text-white hover:bg-amber-800"
              >
                <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Editar rutas Roma ↔ Constantinopla</span>
              </button>

              <button
                type="button"
                onClick={onExportAnimaBundle}
                data-testid="civ-export-anima-btn"
                className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exportar paquete ANIMA 3D (.json)</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 6: RENDIMIENTO */}
        {activeTab === 'rendimiento' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
              <label className="min-h-[40px] flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 cursor-pointer">
                <span>Sombras suaves de arquitectura y personajes</span>
                <input
                  type="checkbox"
                  checked={studioState.shadowsEnabled}
                  onChange={onToggleShadows}
                  className="h-4 w-4 accent-slate-900"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Escala de distancia de niebla / horizonte</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {Math.round(studioState.renderDistanceScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.25}
                  step={0.05}
                  value={studioState.renderDistanceScale}
                  onChange={(e) => onChangeRenderDistanceScale(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </label>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-600 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              Para iPhone y móviles: mantén el espejo del baño en modo <strong>Optimizado</strong>,
              usa LOD <strong>Baja/Media</strong> en multitudes de 16–36 personajes y apaga sectores
              inactivos de Constantinopla si no aparecen en plano.
            </p>
          </div>
        )}
      </div>
    </CollapsibleDockShell>
  );
}
