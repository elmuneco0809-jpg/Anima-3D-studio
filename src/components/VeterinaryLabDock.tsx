/**
 * VeterinaryLabDock.tsx
 * Interactive collapsible bottom dock for PEDRO 3D STUDIO — Actualización 12.2:
 * Veterinary Anatomy Engine 1.0 & Comparative Anatomy Laboratory.
 */

import { useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Camera,
  Download,
  Eye,
  EyeOff,
  Film,
  Focus,
  GitCompare,
  Layers,
  Microscope,
  Pause,
  Play,
  RotateCcw,
  Save,
  Scale,
  Scissors,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CutPlaneAxis } from '../../assets/anatomy';
import {
  COMPARATIVE_FOCUSES,
  COMPARATIVE_SPECIES_IDS,
  SENSORY_STRUCTURES_CATALOG,
  SPECIES_PHYSIOLOGY,
  VETERINARY_CAMERA_PRESETS,
  VETERINARY_DEMOS,
  VETERINARY_LAYERS_CATALOG,
  VETERINARY_SPECIES_IDS,
  VETERINARY_SPECIES_PROFILES,
  VETERINARY_SYSTEMS,
  VETERINARY_VIEW_MODES,
  VET_EDUCATIONAL_DISCLAIMER,
  getComparativeEducationalSummary,
  getComparativeSpeciesHeight,
  getComparativeSpeciesName,
  getCompatibleLocomotionsForSpecies,
  type AnatomyWorkspaceTab,
  type ComparativeSpeciesId,
  type VeterinaryDigestiveMode,
  type VeterinaryLocomotionId,
  type VeterinaryNervousMode,
} from '../../assets/veterinary';
import type { VeterinaryLabController } from '../anatomy/useVeterinaryLabController';
import CollapsibleDockShell from './CollapsibleDockShell';

export interface VeterinaryLabDockProps {
  controller: VeterinaryLabController;
  dockExpanded: boolean;
  isCompact: boolean;
  isLandscapeCompact?: boolean;
  onToggleDockExpanded: () => void;
}

type VetTabId = 'demos' | 'capas' | 'organos' | 'modos' | 'animaciones' | 'cine' | 'guardar';

const LOCOMOTION_LABELS: Record<VeterinaryLocomotionId, string> = {
  reposo: 'Reposo',
  respiracion: 'Respiración',
  caminar: 'Caminar',
  trotar: 'Trotar',
  correr: 'Correr',
  saltar: 'Saltar',
  rumia: 'Rumia',
  mover_alas: 'Mover alas',
};

const DIGESTIVE_MODE_OPTIONS: readonly { id: VeterinaryDigestiveMode; label: string }[] = [
  { id: 'inactivo', label: 'Inactivo' },
  { id: 'transito', label: 'Tránsito digestivo' },
  { id: 'fermentacion_posterior', label: 'Fermentación equina' },
  { id: 'ingestion_rumia', label: 'Ingestión y rumia' },
  { id: 'trituracion_molleja', label: 'Trituración en molleja' },
];

const NERVOUS_MODE_OPTIONS: readonly { id: VeterinaryNervousMode; label: string }[] = [
  { id: 'inactivo', label: 'Inactivo' },
  { id: 'movimiento_voluntario', label: 'Mov. voluntario' },
  { id: 'reflejo', label: 'Reflejo' },
  { id: 'procesamiento_sensorial', label: 'Sensorial' },
  { id: 'coordinacion_motora', label: 'Coordinación' },
  { id: 'cerebro_musculos', label: 'Cerebro-músculo' },
];

export function AnatomyWorkspaceSwitcher({
  activeTab,
  onSelectTab,
}: {
  activeTab: AnatomyWorkspaceTab;
  onSelectTab: (tab: AnatomyWorkspaceTab) => void;
}) {
  const tabs: readonly { id: AnatomyWorkspaceTab; label: string }[] = [
    { id: 'humana', label: 'Humana' },
    { id: 'veterinaria', label: 'Veterinaria' },
    { id: 'comparada', label: 'Comparada' },
  ];
  return (
    <div
      role="group"
      aria-label="Modo del laboratorio anatómico"
      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 shrink-0"
    >
      {tabs.map((t) => {
        const active = activeTab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            data-testid={`anatomy-workspace-${t.id}`}
            onClick={() => onSelectTab(t.id)}
            className={`px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
              active
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

export default function VeterinaryLabDock({
  controller,
  dockExpanded,
  isCompact,
  isLandscapeCompact = false,
  onToggleDockExpanded,
}: VeterinaryLabDockProps) {
  const [activeTab, setActiveTab] = useState<VetTabId>('demos');
  const [organSearch, setOrganSearch] = useState('');
  const [presetNameDraft, setPresetNameDraft] = useState(controller.config.name);
  const [importDraft, setImportDraft] = useState('');
  const [showSources, setShowSources] = useState(false);

  const {
    workspaceTab,
    config,
    comparativeConfig,
    speciesOrgans,
    selectedOrgan,
    allSequences,
    activeSequence,
    sequenceScrubTimeSec,
    savedPresets,
    feedback,
  } = controller;

  const isComparative = workspaceTab === 'comparada';
  const speciesProfile = VETERINARY_SPECIES_PROFILES[config.species];
  const speciesPhys = SPECIES_PHYSIOLOGY[config.species];
  const compatibleLocomotions = useMemo(
    () => getCompatibleLocomotionsForSpecies(config.species),
    [config.species],
  );

  const activeModeInfo = useMemo(
    () => VETERINARY_VIEW_MODES.find((m) => m.id === config.viewMode) ?? VETERINARY_VIEW_MODES[1],
    [config.viewMode],
  );

  const activeSensoryInfo = useMemo(
    () =>
      SENSORY_STRUCTURES_CATALOG.find((s) => s.id === config.sensoryStructure) ??
      SENSORY_STRUCTURES_CATALOG[0],
    [config.sensoryStructure],
  );

  const filteredOrgans = useMemo(() => {
    const q = organSearch.trim().toLowerCase();
    return speciesOrgans.filter((o) => {
      if (config.activeSystem !== 'todos' && o.system !== config.activeSystem && !q) {
        return false;
      }
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.functionSummary.toLowerCase().includes(q) ||
        o.system.toLowerCase().includes(q)
      );
    });
  }, [config.activeSystem, organSearch, speciesOrgans]);

  const comparativeSummary = useMemo(
    () =>
      getComparativeEducationalSummary(
        comparativeConfig.leftSpecies,
        comparativeConfig.rightSpecies,
        comparativeConfig.focus,
      ),
    [comparativeConfig.focus, comparativeConfig.leftSpecies, comparativeConfig.rightSpecies],
  );

  const leftHeightM = getComparativeSpeciesHeight(comparativeConfig.leftSpecies);
  const rightHeightM = getComparativeSpeciesHeight(comparativeConfig.rightSpecies);

  const summaryTitle = isComparative
    ? `Anatomía comparada · ${getComparativeSpeciesName(comparativeConfig.leftSpecies)} vs ${getComparativeSpeciesName(comparativeConfig.rightSpecies)}`
    : `Anatomía veterinaria · ${speciesProfile.name}`;

  const summaryMeta = isComparative
    ? `${COMPARATIVE_FOCUSES.find((f) => f.id === comparativeConfig.focus)?.shortLabel ?? comparativeConfig.focus} · ${
        comparativeConfig.scaleMode === 'real_relativa' ? 'Escala real relativa' : 'Escala normalizada'
      }`
    : `${activeModeInfo.shortLabel}${selectedOrgan ? ` · ${selectedOrgan.name}` : ''}`;

  const isPlaying = isComparative ? comparativeConfig.playing : config.animation.playing;

  const quickActions = (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() =>
          isComparative
            ? controller.patchComparative({ playing: !comparativeConfig.playing })
            : controller.patchAnimation({ playing: !config.animation.playing })
        }
        title={isPlaying ? 'Pausar animación' : 'Reproducir animación'}
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
      >
        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>
      <button
        type="button"
        onClick={controller.recenterCamera}
        title="Centrar cámara"
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
      >
        <Camera className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <CollapsibleDockShell
      ariaLabel={isComparative ? 'Laboratorio de anatomía comparada' : 'Laboratorio de anatomía veterinaria'}
      summaryTitle={summaryTitle}
      summaryMeta={summaryMeta}
      summaryAccentColor={isComparative ? '#0f766e' : speciesProfile.accentColor}
      expanded={dockExpanded}
      isCompact={isCompact}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1140px,97vw)]"
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      {isComparative ? (
        /* ========================= COMPARATIVE ANATOMY WORKSPACE ========================= */
        <div
          className="flex flex-col gap-1.5"
          data-testid="comparative-lab-dock"
          data-comp-left={comparativeConfig.leftSpecies}
          data-comp-right={comparativeConfig.rightSpecies}
          data-comp-focus={comparativeConfig.focus}
          data-comp-scale={comparativeConfig.scaleMode}
          data-comp-style={comparativeConfig.viewStyle}
        >
          {/* Header Row */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 px-1">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <AnatomyWorkspaceSwitcher
                activeTab={workspaceTab}
                onSelectTab={controller.setWorkspaceTab}
              />
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-800 whitespace-nowrap">
                <GitCompare className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                Comparada
              </span>
              <div className="flex items-center gap-1">
                <select
                  aria-label="Especie izquierda"
                  data-testid="comp-left-select"
                  value={comparativeConfig.leftSpecies}
                  onChange={(e) =>
                    controller.patchComparative(
                      { leftSpecies: e.target.value as ComparativeSpeciesId },
                      true,
                    )
                  }
                  className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-800"
                >
                  {COMPARATIVE_SPECIES_IDS.map((sp) => (
                    <option key={sp} value={sp}>
                      Izq: {getComparativeSpeciesName(sp)} ({getComparativeSpeciesHeight(sp).toFixed(2)} m)
                    </option>
                  ))}
                </select>
                <span className="text-[11px] font-bold text-slate-400">vs</span>
                <select
                  aria-label="Especie derecha"
                  data-testid="comp-right-select"
                  value={comparativeConfig.rightSpecies}
                  onChange={(e) =>
                    controller.patchComparative(
                      { rightSpecies: e.target.value as ComparativeSpeciesId },
                      true,
                    )
                  }
                  className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-800"
                >
                  {COMPARATIVE_SPECIES_IDS.map((sp) => (
                    <option key={sp} value={sp}>
                      Der: {getComparativeSpeciesName(sp)} ({getComparativeSpeciesHeight(sp).toFixed(2)} m)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => controller.patchComparative({ playing: !comparativeConfig.playing })}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
              >
                {comparativeConfig.playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {comparativeConfig.playing ? 'Pausa' : 'Reproducir'}
              </button>
              <button
                type="button"
                onClick={() => controller.patchComparative({ showLabels: !comparativeConfig.showLabels })}
                className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg border text-[11px] font-semibold ${
                  comparativeConfig.showLabels
                    ? 'bg-slate-800 border-slate-800 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <Tag className="w-3 h-3" />
                Etiquetas
              </button>
              <button
                type="button"
                onClick={() => controller.exportConfigJson('comparative')}
                title="Exportar ComparativeAnatomyConfig JSON"
                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Download className="w-3 h-3" />
                JSON
              </button>
              <button
                type="button"
                onClick={controller.recenterCamera}
                title="Centrar vista comparada"
                className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Explicit Scale Indicator Banner + Toggle */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
            <div className="flex items-center gap-2 min-w-0 flex-1" data-testid="comp-scale-indicator">
              <Scale className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <div className="min-w-0">
                <span className="font-bold text-slate-900">
                  {comparativeConfig.scaleMode === 'real_relativa'
                    ? 'Escala activa: Real relativa'
                    : 'Escala activa: Normalizada (altura igualada a 1.38 m)'}
                </span>
                <span className="mx-1.5 text-slate-400">·</span>
                <span className="text-slate-600">
                  Altura adulta ref.: {getComparativeSpeciesName(comparativeConfig.leftSpecies)}{' '}
                  {leftHeightM.toFixed(2)} m vs{' '}
                  {getComparativeSpeciesName(comparativeConfig.rightSpecies)}{' '}
                  {rightHeightM.toFixed(2)} m
                </span>
              </div>
            </div>

            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shrink-0">
              <button
                type="button"
                data-testid="comp-scale-real_relativa"
                onClick={() => controller.patchComparative({ scaleMode: 'real_relativa' }, true)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap transition-colors ${
                  comparativeConfig.scaleMode === 'real_relativa'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Escala real relativa
              </button>
              <button
                type="button"
                data-testid="comp-scale-normalizada"
                onClick={() => controller.patchComparative({ scaleMode: 'normalizada' }, true)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap transition-colors ${
                  comparativeConfig.scaleMode === 'normalizada'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Escala normalizada
              </button>
            </div>
          </div>

          {/* Comparative Controls Body */}
          <div className="max-h-[188px] overflow-y-auto overscroll-contain pr-0.5 space-y-2">
            {/* 8 Comparative Focuses */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                Comparación anatómica dirigida (8 enfoques)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                {COMPARATIVE_FOCUSES.map((f) => {
                  const active = comparativeConfig.focus === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      data-testid={`comp-focus-${f.id}`}
                      onClick={() => controller.patchComparative({ focus: f.id }, true)}
                      className={`text-left px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {f.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Educational Summary + Quick Documentary Pairs + View Style */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                <div className="text-[11px] text-slate-800 leading-snug" data-testid="comp-summary">
                  <span className="font-bold text-slate-900">Nota comparativa: </span>
                  {comparativeSummary}
                </div>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      controller.applyComparativePreset('humano', 'gato', 'esqueletos', 'normalizada')
                    }
                    className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold text-slate-700"
                  >
                    Humano vs Gato (Esqueleto)
                  </button>
                  <button
                    type="button"
                    data-testid="comp-preset-resp-mammal-bird"
                    onClick={() =>
                      controller.applyComparativePreset('perro', 'gallina', 'respiratorio', 'normalizada')
                    }
                    className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold text-slate-700"
                  >
                    Mamífero vs Ave (Respiratorio)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      controller.applyComparativePreset('vaca', 'caballo', 'digestivo', 'real_relativa')
                    }
                    className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold text-slate-700"
                  >
                    Vaca vs Caballo (Digestivo)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      controller.applyComparativePreset('humano', 'caballo', 'extremidades', 'real_relativa')
                    }
                    className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold text-slate-700"
                  >
                    Humano vs Caballo (Extremidades)
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-800">Estilo visual</div>
                <div className="flex gap-1">
                  {(
                    [
                      { id: 'transparencia', label: 'Transparencia' },
                      { id: 'rayos_x', label: 'Rayos X' },
                      { id: 'solido', label: 'Sólido' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => controller.patchComparative({ viewStyle: st.id })}
                      className={`flex-1 py-1 rounded border text-[10px] font-semibold ${
                        comparativeConfig.viewStyle === st.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                {feedback && (
                  <div className="rounded bg-teal-600 px-2 py-0.5 text-[10px] font-semibold text-white truncate">
                    {feedback}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ========================= VETERINARY ANATOMY WORKSPACE ========================= */
        <div
          className="flex flex-col gap-1.5"
          data-testid="veterinary-lab-dock"
          data-vet-species={config.species}
          data-vet-mode={config.viewMode}
          data-vet-system={config.activeSystem}
          data-vet-organ={config.selectedOrganId ?? ''}
          data-vet-sensory={config.sensoryStructure}
          data-vet-explode={config.explodeAmount.toFixed(2)}
          data-vet-cut={config.cutPlane.enabled ? config.cutPlane.axis : 'off'}
          data-vet-demo={config.activeDemoId ?? ''}
        >
          {/* Top Header Row: Workspace Switcher + 5 Species + Playback/Camera */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 px-1">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <AnatomyWorkspaceSwitcher
                activeTab={workspaceTab}
                onSelectTab={controller.setWorkspaceTab}
              />
              <div
                role="group"
                aria-label="Seleccionar especie animal"
                className="inline-flex items-center gap-1 overflow-x-auto"
              >
                {VETERINARY_SPECIES_IDS.map((sp) => {
                  const prof = VETERINARY_SPECIES_PROFILES[sp];
                  const active = config.species === sp;
                  return (
                    <button
                      key={sp}
                      type="button"
                      data-testid={`vet-species-${sp}`}
                      onClick={() => controller.setSpecies(sp)}
                      className={`px-2 py-0.5 h-7 rounded-lg border text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-amber-700 border-amber-700 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {prof.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => controller.patchAnimation({ playing: !config.animation.playing })}
                data-testid="vet-play-toggle"
                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
              >
                {config.animation.playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {config.animation.playing ? 'Pausa' : 'Reproducir'}
              </button>
              <button
                type="button"
                onClick={() =>
                  controller.patchAnimation({
                    speedMultiplier:
                      config.animation.speedMultiplier === 1
                        ? 0.4
                        : config.animation.speedMultiplier === 0.4
                          ? 0.25
                          : 1,
                  })
                }
                title="Alternar cámara lenta"
                className={`h-7 px-2 rounded-lg border text-[11px] font-semibold ${
                  config.animation.speedMultiplier < 1
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {config.animation.speedMultiplier}x
              </button>
              <button
                type="button"
                onClick={controller.isolateSelectedOrgan}
                data-testid="vet-isolate-btn"
                className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg border text-[11px] font-semibold ${
                  config.viewMode === 'organo_aislado'
                    ? 'bg-teal-600 border-teal-600 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Focus className="w-3 h-3" />
                {config.viewMode === 'organo_aislado' ? 'Ver todo' : 'Aislar'}
              </button>
              <button
                type="button"
                onClick={() => controller.setShowLabels(!config.showLabels)}
                data-testid="vet-labels-toggle"
                className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg border text-[11px] font-semibold ${
                  config.showLabels
                    ? 'bg-slate-800 border-slate-800 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Tag className="w-3 h-3" />
                Etiquetas
              </button>
              <button
                type="button"
                onClick={() => setShowSources((v) => !v)}
                title="Referencias veterinarias y simplificaciones"
                className={`inline-flex items-center justify-center h-7 w-7 rounded-lg border ${
                  showSources
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={controller.recenterCamera}
                title="Centrar vista veterinaria"
                className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Optional Species Reference Sources & Simplifications Drawer */}
          {showSources && (
            <div className="shrink-0 rounded-lg border border-slate-200 bg-amber-50/70 px-2.5 py-1.5 text-[10px] text-slate-800 space-y-0.5">
              <div>
                <span className="font-bold">
                  {speciesProfile.name} ({speciesProfile.scientificName})
                </span>
                {' · '}
                {speciesProfile.stanceLabel} · Altura ref.: {speciesProfile.heightMeters.toFixed(2)} m
              </div>
              <div>
                <span className="font-semibold">Fuentes anatómicas: </span>
                {speciesProfile.sources.join(' | ')}
              </div>
              <div className="text-slate-600">
                <span className="font-semibold">Simplificación educativa: </span>
                {speciesProfile.simplifications}
              </div>
            </div>
          )}

          {/* Selected Organ / Sensory Macro Educational Bar */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1 text-[11px]">
            {config.viewMode === 'camara_macro' ? (
              <div className="min-w-0 flex-1" data-testid="vet-sensory-info">
                <span className="font-bold text-slate-900">{activeSensoryInfo.name}: </span>
                <span className="text-slate-700">{activeSensoryInfo.summary} </span>
                <span className="text-teal-800 font-medium">{activeSensoryInfo.educationalNote}</span>
              </div>
            ) : selectedOrgan ? (
              <div className="min-w-0 flex-1" data-testid="vet-selected-info">
                <span className="font-bold text-slate-900">{selectedOrgan.name}</span>
                <span className="mx-1 text-slate-400">·</span>
                <span className="text-slate-500 font-medium">{speciesProfile.name}</span>
                <span className="mx-1 text-slate-400">·</span>
                <span className="text-slate-700">{selectedOrgan.functionSummary}</span>
                {selectedOrgan.educationalNote && (
                  <span className="ml-1.5 text-amber-800 font-medium">
                    ({selectedOrgan.educationalNote})
                  </span>
                )}
              </div>
            ) : (
              <div className="text-slate-600">
                Haz clic sobre cualquier estructura anatómica 3D de {speciesProfile.name} o elígela en Órganos.
              </div>
            )}
            {feedback && (
              <span className="shrink-0 rounded bg-teal-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                {feedback}
              </span>
            )}
          </div>

          {/* 7-Tab Navigation */}
          <div
            role="tablist"
            aria-label="Secciones del laboratorio veterinario"
            className="shrink-0 flex items-center gap-1 overflow-x-auto pb-0.5"
          >
            {(
              [
                { id: 'demos', label: 'Demos (10)', icon: Sparkles },
                { id: 'capas', label: 'Capas (12)', icon: Layers },
                { id: 'organos', label: 'Órganos', icon: Search },
                { id: 'modos', label: 'Modos y macro', icon: Scissors },
                { id: 'animaciones', label: 'Animaciones', icon: Activity },
                { id: 'cine', label: 'Cine', icon: Film },
                { id: 'guardar', label: 'Guardar / JSON', icon: Save },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`vet-tab-${id}`}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Scrollable Tab Content */}
          <div className="max-h-[188px] overflow-y-auto overscroll-contain pr-0.5 space-y-2">
            {/* TAB 1: 10 DEMOS + SYSTEMS */}
            {activeTab === 'demos' && (
              <div className="space-y-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                    Sistemas anatómicos ({speciesProfile.name})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {VETERINARY_SYSTEMS.map((sys) => {
                      const active = config.activeSystem === sys.id;
                      return (
                        <button
                          key={sys.id}
                          type="button"
                          data-testid={`vet-system-${sys.id}`}
                          onClick={() => controller.setActiveSystem(sys.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full border border-black/20"
                            style={{ backgroundColor: sys.accent }}
                          />
                          {sys.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                    10 demostraciones veterinarias y comparadas listas para usar
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {VETERINARY_DEMOS.map((demo) => {
                      const active = config.activeDemoId === demo.id;
                      return (
                        <button
                          key={demo.id}
                          type="button"
                          data-testid={`vet-demo-${demo.id}`}
                          onClick={() => controller.applyDemo(demo.id)}
                          className={`text-left rounded-lg border px-2 py-1.5 transition-colors ${
                            active
                              ? 'bg-amber-50 border-amber-500 text-amber-950'
                              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-[11px] font-bold leading-tight truncate">
                            {demo.shortTitle}
                          </div>
                          <div className="text-[10px] text-slate-500 leading-tight line-clamp-2 mt-0.5">
                            {demo.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-[10px] text-slate-500">{VET_EDUCATIONAL_DISCLAIMER}</p>
              </div>
            )}

            {/* TAB 2: 12 ANATOMICAL LAYERS */}
            {activeTab === 'capas' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                {VETERINARY_LAYERS_CATALOG.map((layer) => {
                  const st = config.layers[layer.id];
                  const displayLabel =
                    layer.id === 'pelaje_plumaje' ? speciesProfile.coatLabel : layer.shortLabel;
                  return (
                    <div
                      key={layer.id}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                    >
                      <button
                        type="button"
                        data-testid={`vet-layer-toggle-${layer.id}`}
                        onClick={() => controller.toggleLayerVisible(layer.id)}
                        title={st.visible ? `Ocultar ${layer.label}` : `Mostrar ${layer.label}`}
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-md shrink-0 transition-colors ${
                          st.visible
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        {st.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-800 truncate">
                            <span
                              className="w-2 h-2 rounded-full shrink-0 border border-black/20"
                              style={{ backgroundColor: layer.swatch }}
                            />
                            {displayLabel}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">
                            {Math.round(st.opacity * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label={`Opacidad de ${layer.label}`}
                          min={0}
                          max={100}
                          value={Math.round(st.opacity * 100)}
                          onChange={(e) =>
                            controller.setLayerOpacity(layer.id, Number(e.target.value) / 100)
                          }
                          className="w-full h-1.5 accent-amber-700 cursor-pointer"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 3: SPECIES-SPECIFIC INTERACTIVE ORGANS */}
            {activeTab === 'organos' && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={organSearch}
                      onChange={(e) => setOrganSearch(e.target.value)}
                      placeholder={`Buscar estructura en ${speciesProfile.name} (ej. rumen, molleja, sacos aéreos, ciego, casco)...`}
                      className="w-full h-7 pl-7 pr-2 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  </div>
                  {config.hiddenOrganIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        config.hiddenOrganIds.forEach((id) => controller.toggleOrganHidden(id))
                      }
                      className="h-7 px-2 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Mostrar ocultos ({config.hiddenOrganIds.length})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1">
                  {filteredOrgans.map((org) => {
                    const isSelected = config.selectedOrganId === org.id;
                    const isHidden = config.hiddenOrganIds.includes(org.id);
                    return (
                      <div
                        key={org.id}
                        className={`flex items-center gap-1 rounded-lg border px-1.5 py-1 transition-colors ${
                          isSelected
                            ? 'bg-amber-50 border-amber-500 text-amber-950'
                            : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          data-testid={`vet-organ-${org.id}`}
                          onClick={() => controller.selectOrgan(org.id, true)}
                          className="flex-1 min-w-0 text-left text-[11px] font-semibold truncate"
                        >
                          {org.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => controller.toggleOrganHidden(org.id)}
                          title={isHidden ? 'Mostrar estructura' : 'Ocultar estructura'}
                          className="p-0.5 text-slate-400 hover:text-slate-700 shrink-0"
                        >
                          {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: 8 VIEW MODES, EXPLODED, CUTAWAY & 5 MAGNIFIED SENSORY STRUCTURES */}
            {activeTab === 'modos' && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1">
                  {VETERINARY_VIEW_MODES.map((m) => {
                    const active = config.viewMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`vet-mode-${m.id}`}
                        onClick={() => controller.setViewMode(m.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {m.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {/* Exploded View */}
                  <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-800">Vista explosionada</span>
                      <span className="font-mono text-slate-500">
                        {Math.round(config.explodeAmount * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Nivel de vista explosionada veterinaria"
                      data-testid="vet-explode-slider"
                      min={0}
                      max={100}
                      value={Math.round(config.explodeAmount * 100)}
                      onChange={(e) => controller.setExplodeAmount(Number(e.target.value) / 100)}
                      className="w-full h-1.5 accent-amber-700"
                    />
                    <button
                      type="button"
                      data-testid="vet-explode-reset"
                      onClick={controller.resetExplodedView}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700 hover:text-teal-900"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restablecer posiciones
                    </button>
                  </div>

                  {/* Cutaway Plane */}
                  <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-800">Corte anatómico</span>
                      <button
                        type="button"
                        onClick={controller.toggleCutPlaneInverted}
                        className="text-[10px] font-semibold text-slate-600 hover:text-slate-900 underline"
                      >
                        Invertir lado
                      </button>
                    </div>
                    <div className="flex gap-1">
                      {(['sagital', 'coronal', 'transversal'] as CutPlaneAxis[]).map((axis) => (
                        <button
                          key={axis}
                          type="button"
                          data-testid={`vet-cut-${axis}`}
                          onClick={() => controller.setCutPlaneAxis(axis)}
                          className={`flex-1 py-0.5 rounded border text-[10px] font-semibold capitalize ${
                            config.cutPlane.enabled && config.cutPlane.axis === axis
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {axis}
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      aria-label="Profundidad de corte anatómico"
                      min={-100}
                      max={100}
                      value={Math.round(config.cutPlane.depth * 100)}
                      onChange={(e) => controller.setCutPlaneDepth(Number(e.target.value) / 100)}
                      className="w-full h-1.5 accent-amber-700"
                    />
                  </div>

                  {/* 5 Magnified Sensory Models */}
                  <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                        <Microscope className="w-3 h-3 text-teal-700" />
                        Sensores ampliados (5)
                      </span>
                      <button
                        type="button"
                        onClick={() => controller.setSensoryCutaway(!config.sensoryCutaway)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          config.sensoryCutaway
                            ? 'bg-teal-700 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Corte {config.sensoryCutaway ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {SENSORY_STRUCTURES_CATALOG.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          data-testid={`vet-sensory-${s.id}`}
                          onClick={() => controller.setSensoryStructure(s.id)}
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                            config.viewMode === 'camara_macro' && config.sensoryStructure === s.id
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {s.shortLabel}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-600">
                      <span>Transp.</span>
                      <input
                        type="range"
                        aria-label="Transparencia de la estructura sensorial"
                        min={10}
                        max={100}
                        value={Math.round(config.sensoryTransparency * 100)}
                        onChange={(e) =>
                          controller.setSensoryTransparency(Number(e.target.value) / 100)
                        }
                        className="flex-1 h-1.5 accent-teal-600"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: SPECIES-CALIBRATED ANIMATIONS & PHYSIOLOGY */}
            {activeTab === 'animaciones' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-800">Locomoción ({speciesProfile.name})</span>
                    <button
                      type="button"
                      onClick={() =>
                        controller.patchAnimation({
                          highlightActiveMuscles: !config.animation.highlightActiveMuscles,
                        })
                      }
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        config.animation.highlightActiveMuscles
                          ? 'bg-rose-700 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Músc. activos
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {compatibleLocomotions.map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        data-testid={`vet-loc-${loc}`}
                        onClick={() => controller.patchAnimation({ locomotion: loc })}
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                          config.animation.locomotion === loc
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {LOCOMOTION_LABELS[loc]}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[10px] pt-0.5">
                    <span className="font-semibold text-slate-700">Cámara</span>
                    <div className="flex gap-1">
                      {VETERINARY_CAMERA_PRESETS.map((cp) => (
                        <button
                          key={cp.id}
                          type="button"
                          onClick={() => controller.setCameraPreset(cp.id)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            config.cameraPreset === cp.id
                              ? 'bg-teal-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {cp.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-800">Frecuencia cardíaca</span>
                    <span className="font-mono text-rose-700 font-bold">
                      {config.animation.heartRateBpm} lpm
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Frecuencia cardíaca veterinaria"
                    min={speciesPhys.heartRateMin}
                    max={speciesPhys.heartRateMax}
                    value={Math.min(
                      speciesPhys.heartRateMax,
                      Math.max(speciesPhys.heartRateMin, config.animation.heartRateBpm),
                    )}
                    onChange={(e) =>
                      controller.patchAnimation({ heartRateBpm: Number(e.target.value) })
                    }
                    className="w-full h-1.5 accent-rose-600"
                  />
                  <div className="text-[9px] text-slate-500 leading-tight">
                    {speciesPhys.heartRateNote}
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-0.5">
                    <span className="font-bold text-slate-800">Respiración</span>
                    <span className="font-mono text-teal-700 font-bold">
                      {config.animation.breathingRateRpm} rpm
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Frecuencia respiratoria veterinaria"
                    min={speciesPhys.breathingMin}
                    max={speciesPhys.breathingMax}
                    value={Math.min(
                      speciesPhys.breathingMax,
                      Math.max(speciesPhys.breathingMin, config.animation.breathingRateRpm),
                    )}
                    onChange={(e) =>
                      controller.patchAnimation({ breathingRateRpm: Number(e.target.value) })
                    }
                    className="w-full h-1.5 accent-teal-600"
                  />
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="font-bold text-slate-800">Digestivo</span>
                    <select
                      aria-label="Modo digestivo animal"
                      value={config.animation.digestiveMode}
                      onChange={(e) =>
                        controller.patchAnimation({
                          digestiveMode: e.target.value as VeterinaryDigestiveMode,
                        })
                      }
                      className="h-6 rounded border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-semibold max-w-[140px]"
                    >
                      {DIGESTIVE_MODE_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="font-bold text-slate-800">Nervioso</span>
                    <select
                      aria-label="Modo de señal nerviosa animal"
                      value={config.animation.nervousMode}
                      onChange={(e) =>
                        controller.patchAnimation({
                          nervousMode: e.target.value as VeterinaryNervousMode,
                        })
                      }
                      className="h-6 rounded border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-semibold max-w-[140px]"
                    >
                      {NERVOUS_MODE_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px] pt-0.5">
                    <span className="font-bold text-slate-800">Calidad GPU</span>
                    <div className="flex gap-1">
                      {(['movil', 'equilibrado', 'alto'] as const).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => controller.setQuality(q)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold capitalize ${
                            config.quality === q
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {q === 'movil' ? 'iPhone 11' : q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: CINEMATIC SEQUENCES */}
            {activeTab === 'cine' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap gap-1">
                    {allSequences.map((seq) => {
                      const active = config.activeSequenceId === seq.id;
                      return (
                        <button
                          key={seq.id}
                          type="button"
                          data-testid={`vet-seq-${seq.id}`}
                          onClick={() => controller.selectSequence(active ? null : seq.id)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {seq.name}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={controller.captureCurrentKeyframeToCustomSequence}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
                  >
                    <Film className="w-3 h-3" />
                    Capturar secuencia
                  </button>
                </div>

                {activeSequence ? (
                  <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-teal-950">{activeSequence.name}</span>
                      <span className="font-mono text-teal-800">
                        {sequenceScrubTimeSec !== null
                          ? `${sequenceScrubTimeSec.toFixed(1)}s`
                          : 'Reproduciendo'}{' '}
                        / {activeSequence.durationSec}s
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Línea de tiempo de secuencia veterinaria"
                      min={0}
                      max={activeSequence.durationSec * 10}
                      value={Math.round((sequenceScrubTimeSec ?? 0) * 10)}
                      onChange={(e) => controller.scrubSequence(Number(e.target.value) / 10)}
                      className="w-full h-1.5 accent-teal-600"
                    />
                    <div className="flex flex-wrap gap-1">
                      {activeSequence.keyframes.map((kf, idx) => (
                        <button
                          key={`${kf.timeSec}-${idx}`}
                          type="button"
                          onClick={() => controller.scrubSequence(kf.timeSec)}
                          className="px-2 py-0.5 rounded bg-white border border-teal-200 text-[10px] font-semibold text-teal-900 hover:bg-teal-100"
                        >
                          {kf.timeSec}s · {kf.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          controller.scrubSequence(null);
                          controller.patchAnimation({ playing: true });
                        }}
                        className="px-2 py-0.5 rounded bg-teal-600 text-white text-[10px] font-semibold"
                      >
                        Reanudar
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-600">
                    Selecciona una secuencia documental veterinaria para animar cámara, transparencia de pelaje/plumaje y órganos internos.
                  </p>
                )}
              </div>
            )}

            {/* TAB 7: SAVE, LOAD & ANIMA 3D JSON EXPORT/IMPORT */}
            {activeTab === 'guardar' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-800">
                    Guardar estudio veterinario local
                  </div>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={presetNameDraft}
                      onChange={(e) => setPresetNameDraft(e.target.value)}
                      placeholder="Nombre del estudio veterinario"
                      className="flex-1 h-7 px-2 rounded-lg border border-slate-200 text-[11px]"
                    />
                    <button
                      type="button"
                      data-testid="vet-save-preset-btn"
                      onClick={() => controller.saveCurrentPreset(presetNameDraft)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold"
                    >
                      <Save className="w-3 h-3" />
                      Guardar
                    </button>
                    <button
                      type="button"
                      onClick={controller.resetAll}
                      title="Restablecer todo"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {savedPresets.length > 0 && (
                    <div className="space-y-1 max-h-[82px] overflow-y-auto">
                      {savedPresets.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-1 rounded bg-slate-50 px-2 py-1 text-[11px]"
                        >
                          <button
                            type="button"
                            onClick={() => controller.loadSavedPreset(p.id)}
                            className="truncate font-semibold text-slate-800 hover:text-amber-700 text-left flex-1"
                          >
                            {p.config.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => controller.deleteSavedPreset(p.id)}
                            className="text-slate-400 hover:text-rose-600 p-0.5"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-800">
                    Exportar / Importar JSON (ANIMA 3D Studio v1)
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => controller.exportConfigJson('vet_config')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-800"
                    >
                      <Download className="w-3 h-3" />
                      VeterinaryConfig
                    </button>
                    <button
                      type="button"
                      onClick={() => controller.exportConfigJson('vet_animation')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-800"
                    >
                      <Download className="w-3 h-3" />
                      Animation
                    </button>
                    <button
                      type="button"
                      onClick={() => controller.exportConfigJson('comparative')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-800"
                    >
                      <Download className="w-3 h-3" />
                      Comparative
                    </button>
                    <button
                      type="button"
                      onClick={() => controller.exportConfigJson('bundle')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-teal-600 hover:bg-teal-700 text-[10px] font-semibold text-white"
                    >
                      <Download className="w-3 h-3" />
                      Paquete completo
                    </button>
                  </div>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={importDraft}
                      onChange={(e) => setImportDraft(e.target.value)}
                      placeholder="Pega JSON veterinario o comparado aquí..."
                      className="flex-1 h-7 px-2 rounded-lg border border-slate-200 text-[10px] font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (controller.importJsonString(importDraft)) {
                          setImportDraft('');
                        }
                      }}
                      className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-slate-900 text-white text-[10px] font-semibold"
                    >
                      <Upload className="w-3 h-3" />
                      Importar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </CollapsibleDockShell>
  );
}
