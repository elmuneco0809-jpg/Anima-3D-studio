/**
 * AnatomyLabDock.tsx
 * Interactive collapsible bottom dock for PEDRO 3D STUDIO — Actualización 12.1:
 * «Laboratorio anatómico» (Human Anatomy Engine for ANIMA 3D Studio).
 */

import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Download,
  Eye,
  EyeOff,
  Film,
  Focus,
  Layers,
  Microscope,
  Pause,
  Play,
  RotateCcw,
  Save,
  Scissors,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ANATOMY_CAMERA_PRESETS,
  ANATOMY_CATALOG,
  ANATOMY_DEMOS,
  ANATOMY_LAYERS_CATALOG,
  ANATOMY_VIEW_MODES,
  BIOLOGICAL_SYSTEMS,
  EDUCATIONAL_DISCLAIMER_GENERAL,
  MAGNIFIED_STRUCTURES,
  type AnatomyPostureAnimationId,
  type CutPlaneAxis,
  type DigestiveAnimationMode,
  type NervousSignalMode,
} from '../../assets/anatomy';
import type { AnatomyLabController } from '../anatomy/useAnatomyLabController';
import type { AnatomyWorkspaceTab } from '../../assets/veterinary';
import CollapsibleDockShell from './CollapsibleDockShell';
import { AnatomyWorkspaceSwitcher } from './VeterinaryLabDock';

export interface AnatomyLabDockProps {
  controller: AnatomyLabController;
  dockExpanded: boolean;
  isCompact: boolean;
  isLandscapeCompact?: boolean;
  onToggleDockExpanded: () => void;
  workspaceTab?: AnatomyWorkspaceTab;
  onSelectWorkspaceTab?: (tab: AnatomyWorkspaceTab) => void;
}

type AnatomyTabId =
  | 'demos'
  | 'capas'
  | 'organos'
  | 'modos'
  | 'animaciones'
  | 'cine'
  | 'guardar';

const POSTURE_OPTIONS: readonly { id: AnatomyPostureAnimationId; label: string }[] = [
  { id: 'reposo', label: 'Reposo' },
  { id: 'respiracion_lenta', label: 'Resp. lenta' },
  { id: 'respiracion_acelerada', label: 'Resp. rápida' },
  { id: 'flexion_brazo', label: 'Flexión brazo' },
  { id: 'caminar', label: 'Caminar' },
  { id: 'sentadilla', label: 'Sentadilla' },
];

const DIGESTIVE_MODES: readonly { id: DigestiveAnimationMode; label: string }[] = [
  { id: 'inactivo', label: 'Inactivo' },
  { id: 'deglucion', label: 'Deglución' },
  { id: 'peristaltismo', label: 'Peristaltismo' },
  { id: 'transito_completo', label: 'Tránsito total' },
  { id: 'secrecion_biliar', label: 'Secreción biliar' },
];

const NERVOUS_MODES: readonly { id: NervousSignalMode; label: string }[] = [
  { id: 'inactivo', label: 'Inactivo' },
  { id: 'movimiento_voluntario', label: 'Mov. voluntario' },
  { id: 'reflejo', label: 'Reflejo' },
  { id: 'procesamiento_sensorial', label: 'Sensorial' },
  { id: 'cerebro_musculos', label: 'Cerebro-músculo' },
];

export default function AnatomyLabDock({
  controller,
  dockExpanded,
  isCompact,
  isLandscapeCompact = false,
  onToggleDockExpanded,
  workspaceTab = 'humana',
  onSelectWorkspaceTab,
}: AnatomyLabDockProps) {
  const [activeTab, setActiveTab] = useState<AnatomyTabId>('demos');
  const [organSearch, setOrganSearch] = useState('');
  const [presetNameDraft, setPresetNameDraft] = useState(controller.config.name);
  const [importDraft, setImportDraft] = useState('');

  const {
    config,
    characterOptions,
    activeCharacter,
    allSequences,
    activeSequence,
    sequenceScrubTimeSec,
    selectedOrgan,
    savedPresets,
    feedback,
  } = controller;

  const activeSystemInfo = useMemo(
    () => BIOLOGICAL_SYSTEMS.find((s) => s.id === config.activeSystem) ?? BIOLOGICAL_SYSTEMS[0],
    [config.activeSystem],
  );

  const activeModeInfo = useMemo(
    () => ANATOMY_VIEW_MODES.find((m) => m.id === config.viewMode) ?? ANATOMY_VIEW_MODES[1],
    [config.viewMode],
  );

  const activeMagnifiedInfo = useMemo(
    () => MAGNIFIED_STRUCTURES.find((m) => m.id === config.magnifiedStructure) ?? MAGNIFIED_STRUCTURES[0],
    [config.magnifiedStructure],
  );

  const filteredOrgans = useMemo(() => {
    const q = organSearch.trim().toLowerCase();
    return ANATOMY_CATALOG.filter((o) => {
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
  }, [config.activeSystem, organSearch]);

  const summaryTitle = `Laboratorio anatómico · ${activeSystemInfo.shortLabel}`;
  const summaryMeta = `${activeCharacter.label} · ${activeModeInfo.shortLabel}${
    selectedOrgan ? ` · ${selectedOrgan.name}` : ''
  }`;

  const quickActions = (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => controller.patchAnimation({ playing: !config.animation.playing })}
        title={config.animation.playing ? 'Pausar animación' : 'Reproducir animación'}
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
      >
        {config.animation.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>
      <button
        type="button"
        onClick={controller.recenterCamera}
        title="Centrar cámara anatómica"
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
      >
        <Camera className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Laboratorio anatómico"
      summaryTitle={summaryTitle}
      summaryMeta={summaryMeta}
      summaryAccentColor={activeSystemInfo.accent}
      expanded={dockExpanded}
      isCompact={isCompact}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1140px,97vw)]"
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      <div
        className="flex flex-col gap-1.5"
        data-testid="anatomy-lab-dock"
        data-anatomy-mode={config.viewMode}
        data-anatomy-system={config.activeSystem}
        data-anatomy-organ={config.selectedOrganId ?? ''}
        data-anatomy-character={config.characterId}
        data-anatomy-compatible={String(activeCharacter.compatible)}
        data-anatomy-explode={config.explodeAmount.toFixed(2)}
        data-anatomy-cut={config.cutPlane.enabled ? config.cutPlane.axis : 'off'}
        data-anatomy-demo={config.activeDemoId ?? ''}
      >
        {/* Top compact header strip (shrink-0 prevents Flexbox compression) */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 px-1">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            {onSelectWorkspaceTab ? (
              <AnatomyWorkspaceSwitcher
                activeTab={workspaceTab}
                onSelectTab={onSelectWorkspaceTab}
              />
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-bold">
                <Microscope className="w-3.5 h-3.5 shrink-0" />
                Laboratorio anatómico
              </span>
            )}
            <select
              aria-label="Seleccionar personaje anatómico"
              data-testid="anatomy-character-select"
              value={config.characterId}
              onChange={(e) => controller.setCharacterId(e.target.value)}
              className="h-7 max-w-[190px] rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {characterOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                  {!opt.compatible ? ' (No compatible)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => controller.patchAnimation({ playing: !config.animation.playing })}
              data-testid="anatomy-play-toggle"
              className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 transition-colors"
            >
              {config.animation.playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {config.animation.playing ? 'Pausa' : 'Reproducir'}
            </button>
            <button
              type="button"
              onClick={() =>
                controller.patchAnimation({
                  speedMultiplier: config.animation.speedMultiplier === 1 ? 0.4 : config.animation.speedMultiplier === 0.4 ? 0.25 : 1,
                })
              }
              title="Alternar cámara lenta"
              className={`h-7 px-2 rounded-lg border text-[11px] font-semibold transition-colors ${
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
              data-testid="anatomy-isolate-btn"
              className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg border text-[11px] font-semibold transition-colors ${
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
              data-testid="anatomy-labels-toggle"
              className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg border text-[11px] font-semibold transition-colors ${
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
              onClick={controller.recenterCamera}
              title="Centrar vista"
              className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Compatibility warning banner when an unsupported character is selected */}
        {!activeCharacter.compatible && (
          <div
            role="status"
            data-testid="anatomy-incompatibility-banner"
            className="shrink-0 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-bold">Compatibilidad limitada: </span>
              {activeCharacter.incompatibilityReason}
            </div>
          </div>
        )}

        {/* Selected organ / magnified info compact bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1 text-[11px]">
          {config.viewMode === 'vista_ampliada' ? (
            <div className="min-w-0 flex-1">
              <span className="font-bold text-slate-900">{activeMagnifiedInfo.label}: </span>
              <span className="text-slate-700">{activeMagnifiedInfo.summary} </span>
              <span className="text-teal-800 font-medium">{activeMagnifiedInfo.educationalNote}</span>
            </div>
          ) : selectedOrgan ? (
            <div className="min-w-0 flex-1" data-testid="anatomy-selected-info">
              <span className="font-bold text-slate-900">{selectedOrgan.name}</span>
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
              Haz clic en cualquier órgano 3D o selecciónalo en el árbol para ver su función.
            </div>
          )}
          {feedback && (
            <span className="shrink-0 rounded bg-teal-600 px-2 py-0.5 text-[10px] font-semibold text-white">
              {feedback}
            </span>
          )}
        </div>

        {/* Tablist (shrink-0 guaranteed!) */}
        <div
          role="tablist"
          aria-label="Secciones del Laboratorio anatómico"
          className="shrink-0 flex items-center gap-1 overflow-x-auto pb-0.5"
        >
          {(
            [
              { id: 'demos', label: 'Demos y sistemas', icon: Sparkles },
              { id: 'capas', label: 'Capas (11)', icon: Layers },
              { id: 'organos', label: 'Órganos', icon: Search },
              { id: 'modos', label: 'Modos y corte', icon: Scissors },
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
                data-testid={`anatomy-tab-${id}`}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1 shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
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

        {/* Scrollable inner tab body */}
        <div className="max-h-[188px] overflow-y-auto overscroll-contain pr-0.5 space-y-2">
          {/* TAB 1: DEMOS & BIOLOGICAL SYSTEMS */}
          {activeTab === 'demos' && (
            <div className="space-y-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                  Sistemas biológicos
                </div>
                <div className="flex flex-wrap gap-1">
                  {BIOLOGICAL_SYSTEMS.map((sys) => {
                    const active = config.activeSystem === sys.id;
                    return (
                      <button
                        key={sys.id}
                        type="button"
                        data-testid={`anatomy-system-${sys.id}`}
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
                  8 demostraciones educativas listas para usar
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ANATOMY_DEMOS.map((demo) => {
                    const active = config.activeDemoId === demo.id;
                    return (
                      <button
                        key={demo.id}
                        type="button"
                        data-testid={`anatomy-demo-${demo.id}`}
                        onClick={() => controller.applyDemo(demo.id)}
                        className={`text-left rounded-lg border px-2 py-1.5 transition-colors ${
                          active
                            ? 'bg-teal-50 border-teal-500 text-teal-950'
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
              <p className="text-[10px] text-slate-500">{EDUCATIONAL_DISCLAIMER_GENERAL}</p>
            </div>
          )}

          {/* TAB 2: 11 ANATOMICAL LAYERS */}
          {activeTab === 'capas' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
              {ANATOMY_LAYERS_CATALOG.map((layer) => {
                const st = config.layers[layer.id];
                return (
                  <div
                    key={layer.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                  >
                    <button
                      type="button"
                      data-testid={`anatomy-layer-toggle-${layer.id}`}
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
                          {layer.shortLabel}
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
                        onChange={(e) => controller.setLayerOpacity(layer.id, Number(e.target.value) / 100)}
                        className="w-full h-1.5 accent-teal-600 cursor-pointer"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: INTERACTIVE ORGAN TREE */}
          {activeTab === 'organos' && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={organSearch}
                    onChange={(e) => setOrganSearch(e.target.value)}
                    placeholder="Buscar hueso, músculo u órgano (ej. corazón, bíceps, hígado, lóbulo frontal)..."
                    className="w-full h-7 pl-7 pr-2 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                          ? 'bg-teal-50 border-teal-500 text-teal-950'
                          : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`anatomy-organ-${org.id}`}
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

          {/* TAB 4: 8 VIEW MODES, CUTAWAY, EXPLODED, MAGNIFIED */}
          {activeTab === 'modos' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1">
                {ANATOMY_VIEW_MODES.map((m) => {
                  const active = config.viewMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`anatomy-mode-${m.id}`}
                      onClick={() => controller.setViewMode(m.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {m.label}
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
                    aria-label="Nivel de vista explosionada"
                    data-testid="anatomy-explode-slider"
                    min={0}
                    max={100}
                    value={Math.round(config.explodeAmount * 100)}
                    onChange={(e) => controller.setExplodeAmount(Number(e.target.value) / 100)}
                    className="w-full h-1.5 accent-teal-600"
                  />
                  <button
                    type="button"
                    data-testid="anatomy-explode-reset"
                    onClick={controller.resetExplodedView}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700 hover:text-teal-900"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Restablecer posiciones originales
                  </button>
                </div>

                {/* Anatomical Cutaway Plane */}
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
                        data-testid={`anatomy-cut-${axis}`}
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
                    aria-label="Profundidad del plano de corte"
                    min={-100}
                    max={100}
                    value={Math.round(config.cutPlane.depth * 100)}
                    onChange={(e) => controller.setCutPlaneDepth(Number(e.target.value) / 100)}
                    className="w-full h-1.5 accent-teal-600"
                  />
                </div>

                {/* Magnified Micro-Structures */}
                <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1">
                  <div className="text-[11px] font-bold text-slate-800">
                    Vista ampliada (microestructuras)
                  </div>
                  <div className="flex gap-1">
                    {MAGNIFIED_STRUCTURES.map((mag) => (
                      <button
                        key={mag.id}
                        type="button"
                        data-testid={`anatomy-magnified-${mag.id}`}
                        onClick={() => controller.setMagnifiedStructure(mag.id)}
                        className={`flex-1 py-1 rounded border text-[10px] font-semibold ${
                          config.viewMode === 'vista_ampliada' && config.magnifiedStructure === mag.id
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {mag.id === 'alveolos' ? 'Alvéolos' : mag.id === 'neurona' ? 'Neurona' : 'Nefrona'}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-500 leading-tight">
                    Intercambio O₂/CO₂, sinapsis neuronal y filtración glomerular.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ANIMATIONS, PHYSIOLOGY, CAMERA & QUALITY */}
          {activeTab === 'animaciones' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-800">Postura y movimiento</div>
                <div className="flex flex-wrap gap-1">
                  {POSTURE_OPTIONS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => controller.patchAnimation({ posture: p.id })}
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                        config.animation.posture === p.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between text-[10px] pt-1">
                  <span className="font-semibold text-slate-700">Cámara</span>
                  <div className="flex gap-1">
                    {ANATOMY_CAMERA_PRESETS.map((cp) => (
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

              <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-800">Latido cardíaco</span>
                  <span className="font-mono text-rose-700 font-bold">
                    {config.animation.heartRateBpm} BPM
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Frecuencia cardíaca en BPM"
                  min={45}
                  max={160}
                  value={config.animation.heartRateBpm}
                  onChange={(e) => controller.patchAnimation({ heartRateBpm: Number(e.target.value) })}
                  className="w-full h-1.5 accent-rose-600"
                />
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-800">Frecuencia respiratoria</span>
                  <span className="font-mono text-teal-700 font-bold">
                    {config.animation.breathingRateRpm} rpm
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Frecuencia respiratoria"
                  min={8}
                  max={34}
                  value={config.animation.breathingRateRpm}
                  onChange={(e) => controller.patchAnimation({ breathingRateRpm: Number(e.target.value) })}
                  className="w-full h-1.5 accent-teal-600"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold text-slate-800">Digestivo</span>
                  <select
                    aria-label="Modo digestivo"
                    value={config.animation.digestiveMode}
                    onChange={(e) =>
                      controller.patchAnimation({
                        digestiveMode: e.target.value as DigestiveAnimationMode,
                      })
                    }
                    className="h-6 rounded border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-semibold"
                  >
                    {DIGESTIVE_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold text-slate-800">Señal nerviosa</span>
                  <select
                    aria-label="Modo de señal nerviosa"
                    value={config.animation.nervousMode}
                    onChange={(e) =>
                      controller.patchAnimation({
                        nervousMode: e.target.value as NervousSignalMode,
                      })
                    }
                    className="h-6 rounded border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-semibold"
                  >
                    {NERVOUS_MODES.map((m) => (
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
                        data-testid={`anatomy-seq-${seq.id}`}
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
                    aria-label="Línea de tiempo de secuencia anatómica"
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
                      Reanudar reproducción
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-600">
                  Selecciona una secuencia documental para animar transiciones de cámara, opacidad de capas y órganos en cualquier instante.
                </p>
              )}
            </div>
          )}

          {/* TAB 7: SAVE, LOAD & VERSIONED JSON EXPORT/IMPORT */}
          {activeTab === 'guardar' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-800">
                  Guardar en biblioteca local
                </div>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={presetNameDraft}
                    onChange={(e) => setPresetNameDraft(e.target.value)}
                    placeholder="Nombre del estudio anatómico"
                    className="flex-1 h-7 px-2 rounded-lg border border-slate-200 text-[11px]"
                  />
                  <button
                    type="button"
                    data-testid="anatomy-save-preset-btn"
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
                          className="truncate font-semibold text-slate-800 hover:text-teal-700 text-left flex-1"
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
                    onClick={() => controller.exportConfigJson('config')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-800"
                  >
                    <Download className="w-3 h-3" />
                    AnatomyConfig
                  </button>
                  <button
                    type="button"
                    onClick={() => controller.exportConfigJson('animation')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-800"
                  >
                    <Download className="w-3 h-3" />
                    Animation
                  </button>
                  <button
                    type="button"
                    onClick={() => controller.exportConfigJson('sequence')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-800"
                  >
                    <Download className="w-3 h-3" />
                    Sequence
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
                    placeholder="Pega JSON de AnatomyConfig / Sequence..."
                    className="flex-1 h-7 px-2 rounded-lg border border-slate-200 text-[10px] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (controller.importJsonString(importDraft)) setImportDraft('');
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
    </CollapsibleDockShell>
  );
}
