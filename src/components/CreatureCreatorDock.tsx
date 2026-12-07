import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Pause,
  PenTool,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Shuffle,
  Skull,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  CREATURE_ANCHOR_LABELS,
  CREATURE_ANIMATION_LABELS,
  CREATURE_ATTACHMENT_META,
  CREATURE_BEHAVIOR_META,
  CREATURE_CAMERA_PRESETS,
  CREATURE_CATEGORY_META,
  CREATURE_FUNCTIONAL_DEMOS,
  CREATURE_MATERIAL_META,
  CREATURE_QUALITY_LIMITS,
  CREATURE_STAGE_META,
  CREATURE_TEMPLATE_META,
  CREATURE_VFX_META,
  TRANSFORMATION_PRESET_META,
  checkTransformationCompatibility,
  findCreatureSpecies,
  getCreaturesByCategory,
  type CreatureAnimationId,
  type CreatureAttachmentAnchorId,
  type CreatureAttachmentItem,
  type CreatureAttachmentTypeId,
  type CreatureBehaviorId,
  type CreatureCameraPresetId,
  type CreatureCategoryId,
  type CreatureConfig,
  type CreatureExpressionId,
  type CreatureMaterialTypeId,
  type CreatureQualityLevel,
  type CreatureSpeciesId,
  type CreatureStageId,
  type CreatureTemplateId,
  type CreatureTransformationPresetId,
  type CreatureWaypoint,
  type ZombifiableHumanSource,
  type ZombificationEyeStyleId,
} from '../../assets/creatures';
import type { CreaturePlaybackRate } from '../creatures/useCreatureCreatorController';
import CollapsibleDockShell from './CollapsibleDockShell';

export type CreatureCreatorTabId =
  | 'plantillas'
  | 'anatomia'
  | 'rostro'
  | 'componentes'
  | 'materiales'
  | 'transformaciones'
  | 'animaciones'
  | 'comportamiento'
  | 'efectos';

const CREATURE_TABS: readonly { id: CreatureCreatorTabId; label: string }[] = [
  { id: 'plantillas', label: 'Plantillas' },
  { id: 'anatomia', label: 'Anatomía' },
  { id: 'rostro', label: 'Rostro' },
  { id: 'componentes', label: 'Componentes' },
  { id: 'materiales', label: 'Materiales' },
  { id: 'transformaciones', label: 'Transformaciones' },
  { id: 'animaciones', label: 'Animaciones' },
  { id: 'comportamiento', label: 'Comportamiento' },
  { id: 'efectos', label: 'Efectos' },
];

const GENERAL_HORROR_ANIMS: readonly CreatureAnimationId[] = [
  'caminar_lento',
  'caminar_irregular',
  'arrastrar_pierna',
  'correr',
  'gatear',
  'arrastrarse',
  'agachado',
  'acechar',
  'girar_cabeza',
  'respirar_agitado',
  'temblar',
  'contorsionarse',
  'aparecer',
  'desaparecer',
  'caer',
  'levantarse',
  'inmovil',
  'postura_amenazante',
];

const SPECIALTY_ANIM_GROUPS: readonly {
  title: string;
  items: readonly CreatureAnimationId[];
}[] = [
  {
    title: 'Zombis e infectados',
    items: ['tambalear', 'extender_brazos', 'levantarse_suelo', 'correr_irregular'],
  },
  {
    title: 'Esqueletos',
    items: ['girar_articulaciones', 'desmontarse', 'reconstruirse'],
  },
  {
    title: 'Bestias y mutantes',
    items: ['caminar_cuatro_patas', 'saltar', 'rugir', 'postura_defensiva'],
  },
  {
    title: 'Entidades sobrenaturales',
    items: ['flotar', 'desplazar_silencio', 'desvanecerse', 'materializarse', 'oscilar', 'emitir_particulas'],
  },
  {
    title: 'Extraterrestres',
    items: ['observar_objetivo', 'extremidades_independientes', 'interactuar_objeto'],
  },
];

const EXPRESSION_OPTIONS: readonly { id: CreatureExpressionId; label: string }[] = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'acecho', label: 'Acecho' },
  { id: 'ira', label: 'Ira' },
  { id: 'terror', label: 'Terror' },
  { id: 'vacio', label: 'Vacío' },
  { id: 'rugido', label: 'Rugido' },
];

const ZOMBIE_EYE_STYLES: readonly { id: ZombificationEyeStyleId; label: string }[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'palido', label: 'Pálido' },
  { id: 'inyectado', label: 'Inyectado' },
  { id: 'turbio', label: 'Turbio' },
  { id: 'luminoso', label: 'Luminoso' },
];

const CREATURE_SWATCHES = [
  '#8f9b85',
  '#cbd1c7',
  '#405e45',
  '#4c433c',
  '#e4dcc9',
  '#363b47',
  '#191b22',
  '#cfe6f5',
  '#2c4d5b',
  '#7c6fb0',
  '#f59e0b',
  '#ef4444',
  '#38bdf8',
  '#d9f99d',
];

export interface CreatureCreatorDockProps {
  draft: CreatureConfig;
  customCreatures: readonly CreatureConfig[];
  zombifiableHumans: readonly ZombifiableHumanSource[];
  cameraPreset: CreatureCameraPresetId;
  playbackRate: CreaturePlaybackRate;
  animPlaying: boolean;
  outlineEnabled: boolean;
  companionHumanId: 'elena-adult-f' | 'daniel' | null;
  activeDemoId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  hasUnsavedChanges: boolean;
  statusMessage: { type: 'success' | 'error'; text: string } | null;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  onUpdateDraft: (updater: (prev: CreatureConfig) => CreatureConfig) => void;
  onSelectSpecies: (species: CreatureSpeciesId) => void;
  onSelectTemplate: (template: CreatureTemplateId) => void;
  onSelectStage: (stage: CreatureStageId) => void;
  onSelectCameraPreset: (preset: CreatureCameraPresetId) => void;
  onSelectAnimation: (anim: CreatureAnimationId) => void;
  onSelectBehavior: (mode: CreatureBehaviorId) => void;
  onSelectPlaybackRate: (rate: CreaturePlaybackRate) => void;
  onToggleAnimPlaying: () => void;
  onToggleOutline: () => void;
  onSetCompanionHuman: (id: 'elena-adult-f' | 'daniel' | null) => void;
  onZombifyHuman: (sourceId: string, stage: 1 | 2 | 3) => void;
  onAddAttachment: (type: CreatureAttachmentTypeId) => void;
  onUpdateAttachment: (id: string, patch: Partial<CreatureAttachmentItem>) => void;
  onRemoveAttachment: (id: string) => void;
  onAddWaypoint: () => void;
  onUpdateWaypoint: (id: string, patch: Partial<CreatureWaypoint>) => void;
  onRemoveWaypoint: (id: string) => void;
  onRunDemo: (demoId: string) => void;
  onSaveCreature: () => void;
  onDuplicateDraft: () => void;
  onEditCustomCreature: (id: string) => void;
  onDeleteCustomCreature: (id: string) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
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
        className="w-full accent-orange-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
      />
    </label>
  );
}

function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700">{label}</span>
        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={label}
            className="w-6 h-5 rounded border border-slate-300 cursor-pointer bg-transparent"
          />
          <span className="font-mono-tabular uppercase">{value}</span>
        </label>
      </div>
      <div className="flex flex-wrap gap-1">
        {CREATURE_SWATCHES.map((hex) => (
          <button
            key={`${label}-${hex}`}
            type="button"
            onClick={() => onChange(hex)}
            aria-label={`${label} ${hex}`}
            className={`w-5 h-5 rounded-full border transition-transform ${
              value.toLowerCase() === hex.toLowerCase()
                ? 'border-slate-900 scale-110 ring-1 ring-slate-900'
                : 'border-slate-300 hover:scale-105'
            }`}
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>
    </div>
  );
}

export default function CreatureCreatorDock({
  draft,
  customCreatures,
  zombifiableHumans,
  cameraPreset,
  playbackRate,
  animPlaying,
  outlineEnabled,
  companionHumanId,
  activeDemoId,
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
  onSelectTemplate,
  onSelectStage,
  onSelectCameraPreset,
  onSelectAnimation,
  onSelectBehavior,
  onSelectPlaybackRate,
  onToggleAnimPlaying,
  onToggleOutline,
  onSetCompanionHuman,
  onZombifyHuman,
  onAddAttachment,
  onUpdateAttachment,
  onRemoveAttachment,
  onAddWaypoint,
  onUpdateWaypoint,
  onRemoveWaypoint,
  onRunDemo,
  onSaveCreature,
  onDuplicateDraft,
  onEditCustomCreature,
  onDeleteCustomCreature,
  onExportJson,
  onImportJson,
  onUndo,
  onRedo,
  onRandomize,
  onResetDraft,
  onOpenInCast,
}: CreatureCreatorDockProps) {
  const [activeTab, setActiveTab] = useState<CreatureCreatorTabId>('plantillas');
  const [selectedCategory, setSelectedCategory] = useState<CreatureCategoryId>(draft.category);
  const [zombifySourceId, setZombifySourceId] = useState<string>(
    draft.zombification.sourceSnapshot?.sourceId ?? zombifiableHumans[0]?.id ?? 'daniel'
  );
  const [compareTargetTemplate, setCompareTargetTemplate] =
    useState<CreatureTemplateId>('cuadrupedo');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSelectedCategory(draft.category);
  }, [draft.category]);

  const speciesPreset = findCreatureSpecies(draft.species);
  const categorySpecies = getCreaturesByCategory(selectedCategory);
  const stageMeta =
    CREATURE_STAGE_META.find((s) => s.id === draft.stage) ?? CREATURE_STAGE_META[0];
  const qualityLimits = CREATURE_QUALITY_LIMITS[draft.vfx.quality];
  const compatReport = checkTransformationCompatibility(draft.template, compareTargetTemplate);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJson(file);
      e.target.value = '';
    }
  };

  return (
    <CollapsibleDockShell
      ariaLabel="Controles del Creador de criaturas"
      summaryTitle="Creador de criaturas"
      summaryMeta={`${draft.name} · ${stageMeta.shortLabel} · ${draft.anatomy.heightMeters.toFixed(2)}m`}
      summaryAccentColor="#ea580c"
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1100px,97vw)]"
      onToggleExpanded={onToggleDockExpanded}
      quickActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAnimPlaying}
            className="h-8 px-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1"
            aria-label={animPlaying ? 'Pausar animación de criatura' : 'Reproducir animación de criatura'}
          >
            {animPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{animPlaying ? 'Pausa' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={onSaveCreature}
            className="h-8 px-2.5 rounded-lg bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Guardar</span>
          </button>
        </div>
      }
    >
      <div
        className="flex flex-col gap-2"
        data-testid="creature-creator-dock"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Importar JSON de criatura"
        />

        {/* Top Header Row: Name + Actions + Camera + Playback */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Skull className="w-4 h-4 text-orange-600 shrink-0" />
            <input
              type="text"
              value={draft.name}
              onChange={(e) =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  name: e.target.value,
                }))
              }
              aria-label="Nombre de la criatura"
              placeholder="Nombre de la criatura"
              className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 min-w-[140px] max-w-[220px] flex-1"
            />
            <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-medium text-slate-600">
              {speciesPreset.shortName} · {draft.attachments.length}/{qualityLimits.maxAttachments} comp.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={onToggleAnimPlaying}
              className="h-7 px-2 rounded-lg bg-slate-900 text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-800"
              aria-label={animPlaying ? 'Pausar animación' : 'Reproducir animación'}
            >
              {animPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{animPlaying ? 'Pausa' : 'Play'}</span>
            </button>

            {([1, 0.5, 0.25] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => onSelectPlaybackRate(rate)}
                aria-pressed={playbackRate === rate}
                className={`h-7 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                  playbackRate === rate
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {rate}x
              </button>
            ))}

            <button
              type="button"
              onClick={onToggleOutline}
              aria-pressed={outlineEnabled}
              title="Alternar contorno estilizado"
              className={`h-7 px-2 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 ${
                outlineEnabled
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              <PenTool className="w-3 h-3" />
              <span className="hidden sm:inline">Trazo</span>
            </button>

            <button
              type="button"
              onClick={onRandomize}
              title="Generar criatura aleatoria"
              className="h-7 px-2 rounded-lg text-[11px] font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
            >
              <Shuffle className="w-3 h-3" />
              <span className="hidden sm:inline">Aleatorio</span>
            </button>

            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Deshacer"
              className="h-7 w-7 rounded-lg bg-white text-slate-700 border border-slate-200 disabled:opacity-40 inline-flex items-center justify-center hover:bg-slate-50"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Rehacer"
              className="h-7 w-7 rounded-lg bg-white text-slate-700 border border-slate-200 disabled:opacity-40 inline-flex items-center justify-center hover:bg-slate-50"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetDraft}
              aria-label="Restablecer criatura"
              title="Restablecer valores de la especie"
              className="h-7 w-7 rounded-lg bg-white text-slate-700 border border-slate-200 inline-flex items-center justify-center hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDuplicateDraft}
              aria-label="Duplicar criatura"
              title="Duplicar criatura"
              className="h-7 w-7 rounded-lg bg-white text-slate-700 border border-slate-200 inline-flex items-center justify-center hover:bg-slate-50"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onExportJson}
              aria-label="Exportar JSON de criatura"
              title="Exportar CreatureConfig JSON"
              className="h-7 w-7 rounded-lg bg-white text-slate-700 border border-slate-200 inline-flex items-center justify-center hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Importar JSON de criatura"
              title="Importar CreatureConfig JSON"
              className="h-7 w-7 rounded-lg bg-white text-slate-700 border border-slate-200 inline-flex items-center justify-center hover:bg-slate-50"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onSaveCreature}
              className="h-7 px-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
            >
              {hasUnsavedChanges ? <Save className="w-3 h-3" /> : <Check className="w-3 h-3" />}
              <span>Guardar</span>
            </button>
          </div>
        </div>

        {/* Camera + Stage Quick Strip */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-1 text-slate-500 font-semibold mr-1">
              <Camera className="w-3 h-3" />
              Cámara:
            </span>
            {CREATURE_CAMERA_PRESETS.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => onSelectCameraPreset(cam.id)}
                aria-pressed={cameraPreset === cam.id}
                className={`px-2 py-0.5 rounded-md font-semibold border transition-colors ${
                  cameraPreset === cam.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-slate-500 font-semibold mr-1">Escenario:</span>
            {CREATURE_STAGE_META.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStage(st.id)}
                aria-pressed={draft.stage === st.id}
                className={`px-2 py-0.5 rounded-md font-semibold border transition-colors ${
                  draft.stage === st.id
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {st.shortLabel}
              </button>
            ))}
          </div>
        </div>

        {statusMessage && (
          <div
            role="status"
            className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
              statusMessage.type === 'error'
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* 9 Tabs Navigation */}
        <div
          role="tablist"
          aria-label="Secciones del Creador de criaturas"
          className="shrink-0 flex items-center gap-1 overflow-x-auto pb-1.5 border-b border-slate-200"
        >
          {CREATURE_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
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

        <div className="min-h-0 max-h-[215px] sm:max-h-[190px] overflow-y-auto pr-0.5">
        {/* TAB 1: PLANTILLAS (Demos + 25 Species + 6 Templates + Quick Zombify + Saved) */}
        {activeTab === 'plantillas' && (
          <div className="flex flex-col gap-3">
            {/* 8 Functional Demos */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                <Sparkles className="w-3.5 h-3.5 text-orange-600" />
                <span>8 demostraciones funcionales</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {CREATURE_FUNCTIONAL_DEMOS.map((demo) => {
                  const isActive = activeDemoId === demo.id;
                  return (
                    <button
                      key={demo.id}
                      type="button"
                      onClick={() => onRunDemo(demo.id)}
                      aria-pressed={isActive}
                      title={demo.description}
                      className={`px-2 py-1.5 rounded-lg text-left text-[11px] font-semibold border transition-colors ${
                        isActive
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-orange-50'
                      }`}
                    >
                      <div className="truncate">{demo.shortTitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6 Categories + 25 Species Catalog */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1">
                {CREATURE_CATEGORY_META.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    aria-pressed={selectedCategory === cat.id}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                      selectedCategory === cat.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {cat.shortLabel}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
                {categorySpecies.map((sp) => {
                  const selected = draft.species === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => onSelectSpecies(sp.id)}
                      aria-pressed={selected}
                      className={`p-2 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'bg-orange-50 border-orange-500 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">{sp.name}</span>
                        <span
                          className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                          style={{ backgroundColor: sp.material.primaryColor }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-2">
                        {sp.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6 Anatomical Templates */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                Plantilla anatómica base
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5">
                {CREATURE_TEMPLATE_META.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    aria-pressed={draft.template === tpl.id}
                    className={`p-2 rounded-lg border text-left ${
                      draft.template === tpl.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-[11px] font-bold truncate">{tpl.shortLabel}</div>
                    <div
                      className={`text-[10px] truncate ${
                        draft.template === tpl.id ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {tpl.limbSummary}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Zombification from Existing Human */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <UserPlus className="w-4 h-4 text-orange-600 shrink-0" />
                <div className="text-xs">
                  <div className="font-bold text-slate-800">
                    Zombificar personaje humano (no destructivo)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Conserva identidad, cabello y ropa sin alterar al humano original.
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Personaje humano a zombificar"
                  value={zombifySourceId}
                  onChange={(e) => setZombifySourceId(e.target.value)}
                  className="h-7 px-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                >
                  {zombifiableHumans.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
                {([1, 2, 3] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onZombifyHuman(zombifySourceId, st)}
                    className="h-7 px-2.5 rounded-lg bg-slate-900 hover:bg-orange-600 text-white text-[11px] font-semibold transition-colors"
                  >
                    Etapa {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Saved Custom Creatures Library */}
            {customCreatures.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                  Criaturas guardadas ({customCreatures.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {customCreatures.map((cr) => (
                    <div
                      key={cr.id}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onEditCustomCreature(cr.id)}
                        className="font-semibold text-slate-800 hover:text-orange-600"
                      >
                        {cr.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenInCast(cr.id)}
                        aria-label={`Ver ${cr.name} en Elenco`}
                        title="Abrir en Elenco"
                        className="p-0.5 text-slate-500 hover:text-slate-900"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomCreature(cr.id)}
                        aria-label={`Eliminar ${cr.name}`}
                        title="Eliminar criatura"
                        className="p-0.5 text-slate-400 hover:text-red-600"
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

        {/* TAB 2: ANATOMÍA (14+ controls) */}
        {activeTab === 'anatomia' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            <SliderField
              label="Estatura"
              value={draft.anatomy.heightMeters}
              min={0.75}
              max={3.2}
              step={0.05}
              displayValue={`${draft.anatomy.heightMeters.toFixed(2)} m`}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, heightMeters: v } }))
              }
            />
            <SliderField
              label="Complexión"
              value={draft.anatomy.build}
              min={0.55}
              max={1.65}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, build: v } }))
              }
            />
            <SliderField
              label="Longitud corporal"
              value={draft.anatomy.bodyLength}
              min={0.7}
              max={1.65}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, bodyLength: v } }))
              }
            />
            <SliderField
              label="Tamaño de cabeza"
              value={draft.anatomy.headScale}
              min={0.65}
              max={1.6}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, headScale: v } }))
              }
            />
            <SliderField
              label="Longitud de cuello"
              value={draft.anatomy.neckLength}
              min={0.55}
              max={1.85}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, neckLength: v } }))
              }
            />
            <SliderField
              label="Anchura hombros"
              value={draft.anatomy.shoulderWidth}
              min={0.65}
              max={1.65}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, shoulderWidth: v } }))
              }
            />
            <SliderField
              label="Longitud brazos"
              value={draft.anatomy.armLength}
              min={0.7}
              max={1.85}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, armLength: v } }))
              }
            />
            <SliderField
              label="Longitud piernas"
              value={draft.anatomy.legLength}
              min={0.7}
              max={1.85}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, legLength: v } }))
              }
            />
            <SliderField
              label="Longitud dedos"
              value={draft.anatomy.fingerLength}
              min={0.7}
              max={2.0}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, fingerLength: v } }))
              }
            />
            <SliderField
              label="Curvatura columna"
              value={draft.anatomy.spineCurvature}
              min={-0.35}
              max={1.0}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, spineCurvature: v } }))
              }
            />
            <SliderField
              label="Postura inclinación"
              value={draft.anatomy.postureLean}
              min={-0.25}
              max={0.85}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, postureLean: v } }))
              }
            />
            <SliderField
              label="Tamaño mandíbula"
              value={draft.anatomy.jawSize}
              min={0.6}
              max={1.65}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, jawSize: v } }))
              }
            />
            <SliderField
              label="Tamaño de ojos"
              value={draft.anatomy.eyeSize}
              min={0.45}
              max={1.9}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, eyeSize: v } }))
              }
            />
            <SliderField
              label="Separación ojos"
              value={draft.anatomy.eyeSpacing}
              min={0.65}
              max={1.45}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, eyeSpacing: v } }))
              }
            />
            <SliderField
              label="Longitud de cola"
              value={draft.anatomy.tailLength}
              min={0}
              max={1.8}
              onChange={(v) =>
                onUpdateDraft((p) => ({ ...p, anatomy: { ...p.anatomy, tailLength: v } }))
              }
            />
          </div>
        )}

        {/* TAB 3: ROSTRO (Facial Animation Engine 1.0 + Non-humanoid jaws) */}
        {activeTab === 'rostro' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {EXPRESSION_OPTIONS.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() =>
                      onUpdateDraft((p) => ({
                        ...p,
                        face: { ...p.face, expression: exp.id },
                      }))
                    }
                    aria-pressed={draft.face.expression === exp.id}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                      draft.face.expression === exp.id
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {exp.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.face.useHumanoidFaceRig}
                    onChange={(e) =>
                      onUpdateDraft((p) => ({
                        ...p,
                        face: { ...p.face, useHumanoidFaceRig: e.target.checked },
                      }))
                    }
                  />
                  <span>Rig facial humanoide (Lab Facial 1.0)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.face.independentEyes}
                    onChange={(e) =>
                      onUpdateDraft((p) => ({
                        ...p,
                        face: { ...p.face, independentEyes: e.target.checked },
                      }))
                    }
                  />
                  <span>Ojos independientes</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.face.lipSyncEnabled}
                    onChange={(e) =>
                      onUpdateDraft((p) => ({
                        ...p,
                        face: { ...p.face, lipSyncEnabled: e.target.checked },
                      }))
                    }
                  />
                  <span>Sincronización labial</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              <SliderField
                label="Apertura boca / mandíbula"
                value={draft.face.jawOpen}
                min={0}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, face: { ...p.face, jawOpen: v } }))
                }
              />
              <SliderField
                label="Comisuras (tensión)"
                value={draft.face.lipSpread}
                min={-1}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, face: { ...p.face, lipSpread: v } }))
                }
              />
              <SliderField
                label="Fruncir labios"
                value={draft.face.lipPucker}
                min={0}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, face: { ...p.face, lipPucker: v } }))
                }
              />
              <SliderField
                label="Parpadeo"
                value={draft.face.blink}
                min={0}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, face: { ...p.face, blink: v } }))
                }
              />
              <SliderField
                label="Mirada horizontal"
                value={draft.face.eyeYaw}
                min={-1}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, face: { ...p.face, eyeYaw: v } }))
                }
              />
              <SliderField
                label="Mirada vertical"
                value={draft.face.eyePitch}
                min={-1}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, face: { ...p.face, eyePitch: v } }))
                }
              />
              <SliderField
                label="Intensidad de rugido"
                value={draft.face.roarIntensity}
                min={0}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, face: { ...p.face, roarIntensity: v } }))
                }
              />
              <SliderField
                label="Apertura quelíceros / mand. extra"
                value={draft.face.nonHumanoidMandibleFlare}
                min={0}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({
                    ...p,
                    face: { ...p.face, nonHumanoidMandibleFlare: v },
                  }))
                }
              />
              {draft.face.independentEyes && (
                <>
                  <SliderField
                    label="Ojo derecho H"
                    value={draft.face.eyeYawR}
                    min={-1}
                    max={1}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, face: { ...p.face, eyeYawR: v } }))
                    }
                  />
                  <SliderField
                    label="Ojo derecho V"
                    value={draft.face.eyePitchR}
                    min={-1}
                    max={1}
                    onChange={(v) =>
                      onUpdateDraft((p) => ({ ...p, face: { ...p.face, eyePitchR: v } }))
                    }
                  />
                </>
              )}
              {draft.face.lipSyncEnabled && (
                <SliderField
                  label="Nivel de voz (lip-sync)"
                  value={draft.face.lipSyncLevel}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({ ...p, face: { ...p.face, lipSyncLevel: v } }))
                  }
                />
              )}
            </div>
          </div>
        )}

        {/* TAB 4: COMPONENTES (14 Modular Anchored Attachments) */}
        {activeTab === 'componentes' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                  Añadir componente modular ({draft.attachments.length}/{qualityLimits.maxAttachments})
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {CREATURE_ATTACHMENT_META.map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => onAddAttachment(att.id)}
                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-orange-100 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 border border-slate-200"
                  >
                    <Plus className="w-3 h-3 text-orange-600" />
                    <span>{att.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {draft.attachments.length === 0 ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500 text-center">
                Sin componentes adicionales. Pulsa cualquier botón superior para anclar cuernos, alas, garras, tentáculos u ojos adicionales al esqueleto.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {draft.attachments.map((item) => {
                  const meta = CREATURE_ATTACHMENT_META.find((m) => m.id === item.type);
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {meta?.label ?? item.type}
                          </span>
                          <select
                            aria-label={`Anclaje para ${meta?.label ?? item.type}`}
                            value={item.anchor}
                            onChange={(e) =>
                              onUpdateAttachment(item.id, {
                                anchor: e.target.value as CreatureAttachmentAnchorId,
                              })
                            }
                            className="h-7 px-2 rounded-md border border-slate-300 bg-white text-[11px] font-semibold text-slate-800"
                          >
                            {Object.entries(CREATURE_ANCHOR_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                          <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                            <input
                              type="checkbox"
                              checked={item.symmetrical}
                              onChange={(e) =>
                                onUpdateAttachment(item.id, { symmetrical: e.target.checked })
                              }
                            />
                            <span>Simétrico</span>
                          </label>
                          <input
                            type="color"
                            value={item.color}
                            aria-label={`Color de ${meta?.label ?? item.type}`}
                            onChange={(e) =>
                              onUpdateAttachment(item.id, { color: e.target.value })
                            }
                            className="w-6 h-5 rounded border border-slate-300 cursor-pointer"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveAttachment(item.id)}
                          aria-label={`Quitar ${meta?.label ?? item.type}`}
                          className="h-7 px-2 rounded-md text-red-600 hover:bg-red-50 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Quitar</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        <SliderField
                          label="Tamaño"
                          value={item.size}
                          min={0.4}
                          max={2.0}
                          onChange={(v) => onUpdateAttachment(item.id, { size: v })}
                        />
                        <SliderField
                          label="Cantidad"
                          value={item.count}
                          min={1}
                          max={8}
                          step={1}
                          displayValue={`${item.count}`}
                          onChange={(v) => onUpdateAttachment(item.id, { count: Math.round(v) })}
                        />
                        <SliderField
                          label="Inclinación"
                          value={item.pitchDeg}
                          min={-60}
                          max={60}
                          step={2}
                          displayValue={`${item.pitchDeg}°`}
                          onChange={(v) => onUpdateAttachment(item.id, { pitchDeg: v })}
                        />
                        <SliderField
                          label="Giro"
                          value={item.yawDeg}
                          min={-90}
                          max={90}
                          step={2}
                          displayValue={`${item.yawDeg}°`}
                          onChange={(v) => onUpdateAttachment(item.id, { yawDeg: v })}
                        />
                        <SliderField
                          label="Rotación"
                          value={item.rollDeg}
                          min={-60}
                          max={60}
                          step={2}
                          displayValue={`${item.rollDeg}°`}
                          onChange={(v) => onUpdateAttachment(item.id, { rollDeg: v })}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: MATERIALES (11 Material Types + Palette + Glow/Opacity/Roughness) */}
        {activeTab === 'materiales' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {CREATURE_MATERIAL_META.map((mat) => (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() =>
                    onUpdateDraft((p) => ({
                      ...p,
                      material: {
                        ...p.material,
                        type: mat.id as CreatureMaterialTypeId,
                        roughness: mat.defaultRoughness,
                        opacity: mat.id === 'transparencia_espectral' ? 0.65 : p.material.opacity,
                        emissionIntensity:
                          mat.id === 'bioluminiscencia'
                            ? Math.max(0.45, p.material.emissionIntensity)
                            : p.material.emissionIntensity,
                        eyeGlowIntensity:
                          mat.id === 'ojos_luminosos'
                            ? Math.max(0.95, p.material.eyeGlowIntensity)
                            : p.material.eyeGlowIntensity,
                      },
                    }))
                  }
                  aria-pressed={draft.material.type === mat.id}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                    draft.material.type === mat.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {mat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ColorRow
                label="Color principal (piel / cuerpo)"
                value={draft.material.primaryColor}
                onChange={(hex) =>
                  onUpdateDraft((p) => ({ ...p, material: { ...p.material, primaryColor: hex } }))
                }
              />
              <ColorRow
                label="Color secundario"
                value={draft.material.secondaryColor}
                onChange={(hex) =>
                  onUpdateDraft((p) => ({
                    ...p,
                    material: { ...p.material, secondaryColor: hex },
                  }))
                }
              />
              <ColorRow
                label="Acento / detalles"
                value={draft.material.accentColor}
                onChange={(hex) =>
                  onUpdateDraft((p) => ({ ...p, material: { ...p.material, accentColor: hex } }))
                }
              />
              <ColorRow
                label="Color de ojos"
                value={draft.material.eyeColor}
                onChange={(hex) =>
                  onUpdateDraft((p) => ({ ...p, material: { ...p.material, eyeColor: hex } }))
                }
              />
              <ColorRow
                label="Color de emisión"
                value={draft.material.emissionColor}
                onChange={(hex) =>
                  onUpdateDraft((p) => ({
                    ...p,
                    material: { ...p.material, emissionColor: hex },
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <SliderField
                label="Emisión corporal"
                value={draft.material.emissionIntensity}
                min={0}
                max={1.4}
                onChange={(v) =>
                  onUpdateDraft((p) => ({
                    ...p,
                    material: { ...p.material, emissionIntensity: v },
                  }))
                }
              />
              <SliderField
                label="Brillo ocular"
                value={draft.material.eyeGlowIntensity}
                min={0}
                max={1.4}
                onChange={(v) =>
                  onUpdateDraft((p) => ({
                    ...p,
                    material: { ...p.material, eyeGlowIntensity: v },
                  }))
                }
              />
              <SliderField
                label="Opacidad"
                value={draft.material.opacity}
                min={0.15}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, material: { ...p.material, opacity: v } }))
                }
              />
              <SliderField
                label="Rugosidad"
                value={draft.material.roughness}
                min={0.15}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, material: { ...p.material, roughness: v } }))
                }
              />
            </div>
          </div>
        )}

        {/* TAB 6: TRANSFORMACIONES + ZOMBIFICACIÓN NO DESTRUCTIVA */}
        {activeTab === 'transformaciones' && (
          <div className="flex flex-col gap-3">
            {/* TransformationEngine Presets */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                Motor de transformación progresiva (TransformationEngine)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {TRANSFORMATION_PRESET_META.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() =>
                      onUpdateDraft((p) => ({
                        ...p,
                        transformation: {
                          ...p.transformation,
                          preset: pr.id as CreatureTransformationPresetId,
                          autoPlay: pr.id !== 'ninguna',
                          progress: pr.id === 'ninguna' ? 0 : Math.max(0.5, p.transformation.progress),
                        },
                      }))
                    }
                    aria-pressed={draft.transformation.preset === pr.id}
                    className={`p-2 rounded-lg border text-left ${
                      draft.transformation.preset === pr.id
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{pr.label}</div>
                    <div
                      className={`text-[10px] ${
                        draft.transformation.preset === pr.id ? 'text-orange-100' : 'text-slate-500'
                      }`}
                    >
                      {pr.description}
                    </div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
                <SliderField
                  label="Progreso manual"
                  value={draft.transformation.progress}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      transformation: { ...p.transformation, progress: v, autoPlay: false },
                    }))
                  }
                />
                <SliderField
                  label="Duración"
                  value={draft.transformation.durationSec}
                  min={1.5}
                  max={14}
                  step={0.5}
                  displayValue={`${draft.transformation.durationSec.toFixed(1)} s`}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      transformation: { ...p.transformation, durationSec: v },
                    }))
                  }
                />
                <SliderField
                  label="Encorvamiento destino"
                  value={draft.transformation.targetHunch}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      transformation: { ...p.transformation, targetHunch: v },
                    }))
                  }
                />
                <div className="flex flex-col gap-1 text-xs">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.transformation.autoPlay}
                      onChange={(e) =>
                        onUpdateDraft((p) => ({
                          ...p,
                          transformation: { ...p.transformation, autoPlay: e.target.checked },
                        }))
                      }
                    />
                    <span>Animar automático</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.transformation.pingPong}
                      onChange={(e) =>
                        onUpdateDraft((p) => ({
                          ...p,
                          transformation: { ...p.transformation, pingPong: e.target.checked },
                        }))
                      }
                    />
                    <span>Ciclo ida y vuelta</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Zombification Parameters */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.zombification.enabled}
                      onChange={(e) =>
                        onUpdateDraft((p) => ({
                          ...p,
                          zombification: { ...p.zombification, enabled: e.target.checked },
                        }))
                      }
                    />
                    <span>Zombificación progresiva</span>
                  </label>
                  {draft.zombification.sourceSnapshot && (
                    <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-800 text-[11px] font-semibold">
                      Base: {draft.zombification.sourceSnapshot.sourceName}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Seleccionar humano base para zombificación"
                    value={zombifySourceId}
                    onChange={(e) => setZombifySourceId(e.target.value)}
                    className="h-7 px-2 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                  >
                    {zombifiableHumans.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                  {([1, 2, 3] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onZombifyHuman(zombifySourceId, st)}
                      aria-pressed={draft.zombification.enabled && draft.zombification.stage === st}
                      className={`h-7 px-2 rounded-md text-[11px] font-semibold border ${
                        draft.zombification.enabled && draft.zombification.stage === st
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Etapa {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-600">Ojos infectados:</span>
                {ZOMBIE_EYE_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      onUpdateDraft((p) => ({
                        ...p,
                        zombification: { ...p.zombification, enabled: true, eyeAppearance: st.id },
                      }))
                    }
                    aria-pressed={draft.zombification.eyeAppearance === st.id}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                      draft.zombification.eyeAppearance === st.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <SliderField
                  label="Intensidad general"
                  value={draft.zombification.intensity}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, intensity: v },
                    }))
                  }
                />
                <SliderField
                  label="Palidez"
                  value={draft.zombification.paleness}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, paleness: v },
                    }))
                  }
                />
                <SliderField
                  label="Ojeras"
                  value={draft.zombification.darkCircles}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, darkCircles: v },
                    }))
                  }
                />
                <SliderField
                  label="Aspecto enfermizo"
                  value={draft.zombification.sickliness}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, sickliness: v },
                    }))
                  }
                />
                <SliderField
                  label="Suciedad"
                  value={draft.zombification.dirt}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, dirt: v },
                    }))
                  }
                />
                <SliderField
                  label="Cicatrices"
                  value={draft.zombification.scars}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, scars: v },
                    }))
                  }
                />
                <SliderField
                  label="Raspaduras"
                  value={draft.zombification.scrapes}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, scrapes: v },
                    }))
                  }
                />
                <SliderField
                  label="Desgaste de ropa"
                  value={draft.zombification.clothingWear}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, clothingWear: v },
                    }))
                  }
                />
                <SliderField
                  label="Encorvamiento"
                  value={draft.zombification.hunch}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, hunch: v },
                    }))
                  }
                />
                <SliderField
                  label="Asimetría movimiento"
                  value={draft.zombification.asymmetry}
                  min={0}
                  max={1}
                  onChange={(v) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      zombification: { ...p.zombification, enabled: true, asymmetry: v },
                    }))
                  }
                />
              </div>
            </div>

            {/* Compatibility / Technical Limitation Notice */}
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col gap-1.5 text-xs text-amber-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Compatibilidad entre plantillas</span>
                </div>
                <select
                  aria-label="Plantilla destino a verificar"
                  value={compareTargetTemplate}
                  onChange={(e) => setCompareTargetTemplate(e.target.value as CreatureTemplateId)}
                  className="h-6 px-2 rounded border border-amber-300 bg-white text-[11px] font-semibold text-slate-800"
                >
                  {CREATURE_TEMPLATE_META.map((t) => (
                    <option key={t.id} value={t.id}>
                      Destino: {t.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] leading-snug">
                {compatReport.limitationNote ??
                  'Misma topología: interpolación continua hueso a hueso disponible sin cortes.'}
              </p>
            </div>
          </div>
        )}

        {/* TAB 7: ANIMACIONES (18 Horror + 20 Category-Specific) */}
        {activeTab === 'animaciones' && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
              <SliderField
                label="Velocidad"
                value={draft.animation.speed}
                min={0.2}
                max={2.4}
                step={0.05}
                displayValue={`${draft.animation.speed.toFixed(2)}x`}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, animation: { ...p.animation, speed: v } }))
                }
              />
              <SliderField
                label="Intensidad"
                value={draft.animation.intensity}
                min={0.2}
                max={1.5}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, animation: { ...p.animation, intensity: v } }))
                }
              />
              <SliderField
                label="Asimetría"
                value={draft.animation.asymmetry}
                min={0}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, animation: { ...p.animation, asymmetry: v } }))
                }
              />
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-700">
                <span>Referencia audio (cue)</span>
                <input
                  type="text"
                  value={draft.animation.audioCueRef}
                  placeholder="ej. rugido_pasillo.wav"
                  onChange={(e) =>
                    onUpdateDraft((p) => ({
                      ...p,
                      animation: { ...p.animation, audioCueRef: e.target.value },
                    }))
                  }
                  className="h-7 px-2 rounded-md border border-slate-300 bg-white text-xs text-slate-800"
                />
              </label>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                Animaciones generales de terror (18)
              </span>
              <div className="flex flex-wrap gap-1">
                {GENERAL_HORROR_ANIMS.map((anim) => (
                  <button
                    key={anim}
                    type="button"
                    onClick={() => onSelectAnimation(anim)}
                    aria-pressed={draft.animation.animationId === anim}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                      draft.animation.animationId === anim
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {CREATURE_ANIMATION_LABELS[anim]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SPECIALTY_ANIM_GROUPS.map((grp) => (
                <div key={grp.title} className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-700 mb-1.5">{grp.title}</div>
                  <div className="flex flex-wrap gap-1">
                    {grp.items.map((anim) => (
                      <button
                        key={anim}
                        type="button"
                        onClick={() => onSelectAnimation(anim)}
                        aria-pressed={draft.animation.animationId === anim}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold border ${
                          draft.animation.animationId === anim
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {CREATURE_ANIMATION_LABELS[anim]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 8: COMPORTAMIENTO (10 Cinematic Behaviors + Manual Scrubbing + Companion) */}
        {activeTab === 'comportamiento' && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
              {CREATURE_BEHAVIOR_META.map((beh) => (
                <button
                  key={beh.id}
                  type="button"
                  onClick={() => onSelectBehavior(beh.id)}
                  aria-pressed={draft.behavior.mode === beh.id}
                  className={`p-2 rounded-lg border text-left ${
                    draft.behavior.mode === beh.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] font-bold">{beh.label}</div>
                  <div
                    className={`text-[10px] ${
                      draft.behavior.mode === beh.id ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {beh.description}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
              <div className="flex flex-col gap-1 text-xs">
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.behavior.manualControl}
                    onChange={(e) =>
                      onUpdateDraft((p) => ({
                        ...p,
                        behavior: { ...p.behavior, manualControl: e.target.checked },
                      }))
                    }
                  />
                  <span>Control manual escena</span>
                </label>
                <div className="flex items-center gap-1 mt-1">
                  <span className="text-[11px] font-semibold text-slate-600">Objetivo humano:</span>
                  <select
                    aria-label="Personaje humano de referencia en escena"
                    value={companionHumanId ?? ''}
                    onChange={(e) =>
                      onSetCompanionHuman(
                        e.target.value === 'elena-adult-f' || e.target.value === 'daniel'
                          ? e.target.value
                          : null
                      )
                    }
                    className="h-6 px-1.5 rounded border border-slate-300 bg-white text-[11px] font-semibold text-slate-800"
                  >
                    <option value="">Ninguno</option>
                    <option value="elena-adult-f">Elena</option>
                    <option value="daniel">Daniel</option>
                  </select>
                </div>
              </div>

              <SliderField
                label="Avance manual"
                value={draft.behavior.manualProgress}
                min={0}
                max={1}
                onChange={(v) =>
                  onUpdateDraft((p) => ({
                    ...p,
                    behavior: { ...p.behavior, manualControl: true, manualProgress: v },
                  }))
                }
              />
              <SliderField
                label="Velocidad recorrido"
                value={draft.behavior.speedFactor}
                min={0.25}
                max={2.4}
                step={0.05}
                displayValue={`${draft.behavior.speedFactor.toFixed(2)}x`}
                onChange={(v) =>
                  onUpdateDraft((p) => ({
                    ...p,
                    behavior: { ...p.behavior, speedFactor: v },
                  }))
                }
              />
              <SliderField
                label="Objetivo X"
                value={draft.behavior.targetX}
                min={-3.5}
                max={3.5}
                step={0.1}
                displayValue={`${draft.behavior.targetX.toFixed(1)} m`}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, behavior: { ...p.behavior, targetX: v } }))
                }
              />
              <SliderField
                label="Objetivo Z"
                value={draft.behavior.targetZ}
                min={-3.5}
                max={3.5}
                step={0.1}
                displayValue={`${draft.behavior.targetZ.toFixed(1)} m`}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, behavior: { ...p.behavior, targetZ: v } }))
                }
              />
              <SliderField
                label="Fuente sonido X"
                value={draft.behavior.soundX}
                min={-3.5}
                max={3.5}
                step={0.1}
                displayValue={`${draft.behavior.soundX.toFixed(1)} m`}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, behavior: { ...p.behavior, soundX: v } }))
                }
              />
              <SliderField
                label="Fuente sonido Z"
                value={draft.behavior.soundZ}
                min={-3.5}
                max={3.5}
                step={0.1}
                displayValue={`${draft.behavior.soundZ.toFixed(1)} m`}
                onChange={(v) =>
                  onUpdateDraft((p) => ({ ...p, behavior: { ...p.behavior, soundZ: v } }))
                }
              />
            </div>

            {draft.behavior.mode === 'seguir_trayectoria' && (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700">
                    Puntos de trayectoria ({draft.behavior.waypoints.length})
                  </span>
                  <button
                    type="button"
                    onClick={onAddWaypoint}
                    className="h-7 px-2 rounded-md bg-slate-900 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Añadir punto</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {draft.behavior.waypoints.map((wp, idx) => (
                    <div
                      key={wp.id}
                      className="flex items-center gap-2 bg-white p-1.5 rounded-lg border border-slate-200 text-xs"
                    >
                      <span className="font-bold text-slate-500 w-6">P{idx + 1}</span>
                      <SliderField
                        label="X"
                        value={wp.x}
                        min={-3}
                        max={3}
                        step={0.1}
                        displayValue={`${wp.x.toFixed(1)}`}
                        onChange={(v) => onUpdateWaypoint(wp.id, { x: v })}
                      />
                      <SliderField
                        label="Z"
                        value={wp.z}
                        min={-3}
                        max={3}
                        step={0.1}
                        displayValue={`${wp.z.toFixed(1)}`}
                        onChange={(v) => onUpdateWaypoint(wp.id, { z: v })}
                      />
                      <button
                        type="button"
                        onClick={() => onRemoveWaypoint(wp.id)}
                        disabled={draft.behavior.waypoints.length <= 2}
                        aria-label={`Eliminar punto ${idx + 1}`}
                        className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30"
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

        {/* TAB 9: EFECTOS (8 VFX Channels + Mobile Quality Budget) */}
        {activeTab === 'efectos' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs">
                <span className="font-bold text-slate-800">Calidad visual y presupuesto móvil:</span>{' '}
                <span className="text-slate-600">
                  Máx. {qualityLimits.maxParticles} partículas · {qualityLimits.maxAttachments} comp.
                </span>
              </div>
              <div className="flex items-center gap-1">
                {(['movil', 'equilibrado', 'alto'] as CreatureQualityLevel[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() =>
                      onUpdateDraft((p) => ({ ...p, vfx: { ...p.vfx, quality: q } }))
                    }
                    aria-pressed={draft.vfx.quality === q}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border capitalize ${
                      draft.vfx.quality === q
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {q === 'movil' ? 'Móvil (iPhone)' : q}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CREATURE_VFX_META.map((vfx) => {
                const ch = draft.vfx.channels[vfx.id];
                return (
                  <div
                    key={vfx.id}
                    className={`p-2 rounded-xl border flex flex-col gap-2 ${
                      ch.enabled ? 'bg-orange-50/60 border-orange-300' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ch.enabled}
                          onChange={(e) =>
                            onUpdateDraft((p) => ({
                              ...p,
                              vfx: {
                                ...p.vfx,
                                channels: {
                                  ...p.vfx.channels,
                                  [vfx.id]: { ...ch, enabled: e.target.checked },
                                },
                              },
                            }))
                          }
                        />
                        <span>{vfx.label}</span>
                      </label>
                      <input
                        type="color"
                        value={ch.color}
                        aria-label={`Color de ${vfx.label}`}
                        onChange={(e) =>
                          onUpdateDraft((p) => ({
                            ...p,
                            vfx: {
                              ...p.vfx,
                              channels: {
                                ...p.vfx.channels,
                                [vfx.id]: { ...ch, color: e.target.value },
                              },
                            },
                          }))
                        }
                        className="w-6 h-5 rounded border border-slate-300 cursor-pointer"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <SliderField
                        label="Intensidad"
                        value={ch.intensity}
                        min={0.05}
                        max={1}
                        onChange={(v) =>
                          onUpdateDraft((p) => ({
                            ...p,
                            vfx: {
                              ...p.vfx,
                              channels: {
                                ...p.vfx.channels,
                                [vfx.id]: { ...ch, enabled: true, intensity: v },
                              },
                            },
                          }))
                        }
                      />
                      <SliderField
                        label="Duración"
                        value={ch.durationSec}
                        min={1}
                        max={15}
                        step={0.5}
                        displayValue={`${ch.durationSec.toFixed(1)} s`}
                        onChange={(v) =>
                          onUpdateDraft((p) => ({
                            ...p,
                            vfx: {
                              ...p.vfx,
                              channels: {
                                ...p.vfx.channels,
                                [vfx.id]: { ...ch, durationSec: v },
                              },
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </div>
      </div>
    </CollapsibleDockShell>
  );
}
