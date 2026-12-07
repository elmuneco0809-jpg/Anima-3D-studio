import { useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  Pause,
  PenTool,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  Upload,
  Users,
} from 'lucide-react';
import {
  ANIMA_ACTION_LABELS,
  BEARD_STYLES,
  BODY_BUILDS,
  BODY_LIMITS,
  BODY_TEMPLATES,
  CREATOR_CAMERA_VIEWS,
  EYE_COLOR_SWATCHES,
  EYEBROW_SHAPES,
  FACE_LIMITS,
  FACE_SHAPES,
  FOOTWEAR_OPTIONS,
  HAIR_COLOR_SWATCHES,
  HAIR_STYLES,
  HUMAN_ANIMATIONS,
  LEGS_CLOTHING_OPTIONS,
  MUSTACHE_STYLES,
  SKIN_TONE_SWATCHES,
  TORSO_CLOTHING_OPTIONS,
  WARDROBE_COLOR_SWATCHES,
  type AnimaActionId,
  type BodyTemplateId,
  type BuiltInAnimaCharacterId,
  type CharacterConfig,
  type CreatorCameraViewId,
} from '../../assets/characters';
import CollapsibleDockShell from './CollapsibleDockShell';

export type CreatorTabId =
  | 'general'
  | 'cuerpo'
  | 'rostro'
  | 'cabello'
  | 'ropa'
  | 'accesorios'
  | 'animaciones';

const CREATOR_TABS: readonly { id: CreatorTabId; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'cuerpo', label: 'Cuerpo' },
  { id: 'rostro', label: 'Rostro' },
  { id: 'cabello', label: 'Cabello' },
  { id: 'ropa', label: 'Ropa' },
  { id: 'accesorios', label: 'Accesorios' },
  { id: 'animaciones', label: 'Animaciones' },
];

const BUILT_IN_HUMAN_TEMPLATES: readonly {
  id: Extract<BuiltInAnimaCharacterId, 'elena-adult-f' | 'daniel' | 'leo' | 'rosa'>;
  label: string;
  swatch: string;
}[] = [
  { id: 'elena-adult-f', label: 'Elena', swatch: '#4f7a96' },
  { id: 'daniel', label: 'Daniel', swatch: '#5e7f5a' },
  { id: 'leo', label: 'Leo', swatch: '#c97b42' },
  { id: 'rosa', label: 'Rosa', swatch: '#9c6776' },
];

export interface CharacterCreatorDockProps {
  draft: CharacterConfig;
  customCharacters: readonly CharacterConfig[];
  activeCameraView: CreatorCameraViewId;
  activeAction: AnimaActionId;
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
  onUpdateDraft: (updater: (prev: CharacterConfig) => CharacterConfig) => void;
  onNewFromScratch: (template?: BodyTemplateId) => void;
  onUseBuiltInTemplate: (
    builtInId: Extract<BuiltInAnimaCharacterId, 'elena-adult-f' | 'daniel' | 'leo' | 'rosa'>
  ) => void;
  onEditCustomCharacter: (id: string) => void;
  onDuplicateDraft: () => void;
  onDuplicateCustomCharacter: (id: string) => void;
  onDeleteCustomCharacter: (id: string) => void;
  onSaveCharacter: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetDraft: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onSelectCameraView: (view: CreatorCameraViewId) => void;
  onSelectAction: (action: AnimaActionId) => void;
  onToggleAnimPlaying: () => void;
  onToggleOutline: () => void;
  onOpenInCast: (id: string) => void;
}

function ColorSwatchRow({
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
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-600">{label}</span>
        <label className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular text-slate-500 cursor-pointer">
          <span>{value.toUpperCase()}</span>
          <input
            type="color"
            aria-label={`Selector libre de ${label.toLowerCase()}`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-6 h-6 rounded-md border border-slate-200 cursor-pointer bg-transparent p-0"
          />
        </label>
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        {swatches.map((hex) => {
          const active = value.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              aria-label={`${label}: ${hex}`}
              aria-pressed={active}
              onClick={() => onChange(hex)}
              className={`w-7 h-7 rounded-lg border transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                active
                  ? 'border-orange-600 ring-2 ring-orange-500/40 scale-105'
                  : 'border-black/15 hover:scale-105'
              }`}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>
    </div>
  );
}

function RangeControl({
  label,
  value,
  min,
  max,
  step,
  formatValue,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  formatValue: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700">
        <span>{label}</span>
        <span className="font-mono-tabular text-slate-500">{formatValue(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 accent-orange-600 cursor-pointer"
      />
    </label>
  );
}

function formatPercent(v: number): string {
  return `${Math.round(v * 100)}%`;
}

export default function CharacterCreatorDock({
  draft,
  customCharacters,
  activeCameraView,
  activeAction,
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
  onNewFromScratch,
  onUseBuiltInTemplate,
  onEditCustomCharacter,
  onDuplicateDraft,
  onDuplicateCustomCharacter,
  onDeleteCustomCharacter,
  onSaveCharacter,
  onUndo,
  onRedo,
  onResetDraft,
  onExportJson,
  onImportJsonFile,
  onSelectCameraView,
  onSelectAction,
  onToggleAnimPlaying,
  onToggleOutline,
  onOpenInCast,
}: CharacterCreatorDockProps) {
  const [activeTab, setActiveTab] = useState<CreatorTabId>('cuerpo');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const isSavedInLibrary = customCharacters.some((c) => c.id === draft.id);

  const handleImportChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
    }
    event.target.value = '';
  };

  const quickActions = (
    <>
      <button
        type="button"
        onClick={onSaveCharacter}
        aria-label="Guardar personaje"
        className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl bg-orange-600 text-white hover:bg-orange-700 active:bg-orange-800 text-xs font-semibold shadow-xs transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Guardar</span>
      </button>
    </>
  );

  return (
    <>
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportChange}
        className="sr-only"
        aria-label="Importar archivo JSON de personaje"
        data-testid="creator-import-json-input"
      />

      <CollapsibleDockShell
        ariaLabel="Creador de personajes"
        summaryTitle={draft.name || 'Nuevo personaje'}
        summaryMeta={`${draft.body.heightMeters.toFixed(2)} m · ${
          hasUnsavedChanges ? 'Sin guardar' : isSavedInLibrary ? 'Guardado' : 'Borrador'
        }`}
        summaryAccentColor={draft.clothing.torsoColor}
        expanded={dockExpanded}
        isCompact={isCompactViewport}
        isLandscapeCompact={isLandscapeCompact}
        maxWidthClass="max-w-[min(1080px,97vw)]"
        quickActions={quickActions}
        onToggleExpanded={onToggleDockExpanded}
      >
        {/* Top Action Strip: Camera Views + Undo/Redo/Reset/Save */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div
            role="group"
            aria-label="Vistas de cámara del creador"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
          >
            <Camera className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" aria-hidden="true" />
            {CREATOR_CAMERA_VIEWS.map((view) => {
              const active = activeCameraView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectCameraView(view.id)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span className="sm:hidden">{view.shortLabel}</span>
                  <span className="hidden sm:inline">{view.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Deshacer cambio"
              title="Deshacer"
              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] px-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-35 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Rehacer cambio"
              title="Rehacer"
              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] px-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-35 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onResetDraft}
              aria-label="Restablecer personaje actual"
              title="Restablecer"
              className="inline-flex items-center justify-center gap-1 min-h-[36px] px-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Restablecer</span>
            </button>
            <button
              type="button"
              onClick={onSaveCharacter}
              data-testid="creator-save-btn"
              className="inline-flex items-center justify-center gap-1 min-h-[36px] px-3 rounded-xl bg-orange-600 text-white hover:bg-orange-700 active:bg-orange-800 text-xs font-semibold shadow-xs transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              {hasUnsavedChanges || !isSavedInLibrary ? (
                <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{hasUnsavedChanges || !isSavedInLibrary ? 'Guardar' : 'Guardado'}</span>
            </button>
          </div>
        </div>

        {/* Status feedback banner (import validation / saved notification) */}
        {statusMessage && (
          <div
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium border ${
              statusMessage.type === 'error'
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* 7 Creator Tabs */}
        <div
          role="tablist"
          aria-label="Pestañas del creador de personajes"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 border-b border-slate-100"
        >
          {CREATOR_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  active
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body (bounded height so 3D viewport remains permanently visible) */}
        <div className="max-h-[36dvh] sm:max-h-[34dvh] overflow-y-auto pr-0.5 space-y-3">
          {activeTab === 'general' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-end">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Nombre del personaje
                  </span>
                  <input
                    type="text"
                    maxLength={48}
                    value={draft.name}
                    placeholder="Ej. Andrea, Técnico, Explorador..."
                    onChange={(e) =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        name: e.target.value,
                        shortName: e.target.value.trim().split(/\s+/)[0]?.slice(0, 12) || 'Nuevo',
                      }))
                    }
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:outline-2 focus:outline-orange-600"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onNewFromScratch('hombre_adulto')}
                    className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                    <span>Nuevo</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDuplicateDraft}
                    className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                    <span>Duplicar</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                    <span>Exportar JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                    <span>Importar JSON</span>
                  </button>
                </div>
              </div>

              {/* Templates: Built-in originals (cloned safely, never mutated) */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-600">
                  Usar personaje existente como plantilla (copia independiente)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BUILT_IN_HUMAN_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onUseBuiltInTemplate(tpl.id)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/20"
                        style={{ backgroundColor: tpl.swatch }}
                        aria-hidden="true"
                      />
                      <span>{tpl.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Saved Custom Characters («Mis personajes») */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-600">
                  Mis personajes guardados ({customCharacters.length})
                </span>
                {customCharacters.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px] text-slate-500">
                    Aún no has guardado personajes personalizados. Personaliza este borrador y toca «Guardar» para añadirlo a «Mis personajes» y usarlo en los escenarios.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                    {customCharacters.map((char) => {
                      const isEditing = char.id === draft.id;
                      return (
                        <div
                          key={char.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border p-2 ${
                            isEditing
                              ? 'bg-orange-50/70 border-orange-300'
                              : 'bg-slate-50/80 border-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onEditCustomCharacter(char.id)}
                            className="flex items-center gap-2 min-w-0 text-left flex-1"
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: char.clothing.torsoColor }}
                              aria-hidden="true"
                            />
                            <span className="min-w-0">
                              <span className="block text-xs font-semibold text-slate-900 truncate">
                                {char.name}
                              </span>
                              <span className="block font-mono-tabular text-[10px] text-slate-500">
                                {char.body.heightMeters.toFixed(2)} m
                              </span>
                            </span>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenInCast(char.id)}
                              title="Ver en Elenco"
                              aria-label={`Ver a ${char.name} en Elenco`}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-orange-600"
                            >
                              <Users className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateCustomCharacter(char.id)}
                              title="Duplicar"
                              aria-label={`Duplicar a ${char.name}`}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCustomCharacter(char.id)}
                              title="Eliminar personaje personalizado"
                              aria-label={`Eliminar a ${char.name}`}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'cuerpo' && (
            <div className="space-y-3">
              {/* Body Templates */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  Plantilla corporal inicial
                </span>
                <div className="flex flex-wrap gap-1">
                  {BODY_TEMPLATES.map((tpl) => {
                    const active = draft.body.template === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onNewFromScratch(tpl.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Complexion */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Complexión</span>
                <div className="grid grid-cols-4 gap-1">
                  {BODY_BUILDS.map((b) => {
                    const active = draft.body.build === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            body: { ...prev.body, build: b.id },
                          }))
                        }
                        className={`min-h-[36px] px-2 py-1 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Proportions Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2">
                <RangeControl
                  label="Estatura"
                  value={draft.body.heightMeters}
                  min={BODY_LIMITS.heightMeters.min}
                  max={BODY_LIMITS.heightMeters.max}
                  step={BODY_LIMITS.heightMeters.step}
                  formatValue={(v) => `${v.toFixed(2)} m`}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      body: { ...prev.body, heightMeters: v },
                    }))
                  }
                />
                <RangeControl
                  label="Anchura de hombros"
                  value={draft.body.shoulderWidth}
                  min={BODY_LIMITS.shoulderWidth.min}
                  max={BODY_LIMITS.shoulderWidth.max}
                  step={BODY_LIMITS.shoulderWidth.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      body: { ...prev.body, shoulderWidth: v },
                    }))
                  }
                />
                <RangeControl
                  label="Anchura de cadera"
                  value={draft.body.hipWidth}
                  min={BODY_LIMITS.hipWidth.min}
                  max={BODY_LIMITS.hipWidth.max}
                  step={BODY_LIMITS.hipWidth.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      body: { ...prev.body, hipWidth: v },
                    }))
                  }
                />
                <RangeControl
                  label="Tamaño de cabeza"
                  value={draft.body.headScale}
                  min={BODY_LIMITS.headScale.min}
                  max={BODY_LIMITS.headScale.max}
                  step={BODY_LIMITS.headScale.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      body: { ...prev.body, headScale: v },
                    }))
                  }
                />
                <RangeControl
                  label="Longitud de brazos"
                  value={draft.body.armLength}
                  min={BODY_LIMITS.armLength.min}
                  max={BODY_LIMITS.armLength.max}
                  step={BODY_LIMITS.armLength.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      body: { ...prev.body, armLength: v },
                    }))
                  }
                />
                <RangeControl
                  label="Longitud de piernas"
                  value={draft.body.legLength}
                  min={BODY_LIMITS.legLength.min}
                  max={BODY_LIMITS.legLength.max}
                  step={BODY_LIMITS.legLength.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      body: { ...prev.body, legLength: v },
                    }))
                  }
                />
                <RangeControl
                  label="Anchura del torso"
                  value={draft.body.torsoWidth}
                  min={BODY_LIMITS.torsoWidth.min}
                  max={BODY_LIMITS.torsoWidth.max}
                  step={BODY_LIMITS.torsoWidth.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      body: { ...prev.body, torsoWidth: v },
                    }))
                  }
                />
              </div>

              <ColorSwatchRow
                label="Tono de piel"
                value={draft.body.skinColor}
                swatches={SKIN_TONE_SWATCHES}
                onChange={(skinColor) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    body: { ...prev.body, skinColor },
                  }))
                }
              />
            </div>
          )}

          {activeTab === 'rostro' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">Forma del rostro</span>
                  <div className="grid grid-cols-4 gap-1">
                    {FACE_SHAPES.map((fs) => {
                      const active = draft.face.faceShape === fs.id;
                      return (
                        <button
                          key={fs.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              face: { ...prev.face, faceShape: fs.id },
                            }))
                          }
                          className={`min-h-[34px] px-1.5 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {fs.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">Forma de cejas</span>
                  <div className="grid grid-cols-4 gap-1">
                    {EYEBROW_SHAPES.map((eb) => {
                      const active = draft.face.eyebrowShape === eb.id;
                      return (
                        <button
                          key={eb.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              face: { ...prev.face, eyebrowShape: eb.id },
                            }))
                          }
                          className={`min-h-[34px] px-1.5 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {eb.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2">
                <RangeControl
                  label="Tamaño de ojos"
                  value={draft.face.eyeSize}
                  min={FACE_LIMITS.eyeSize.min}
                  max={FACE_LIMITS.eyeSize.max}
                  step={FACE_LIMITS.eyeSize.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      face: { ...prev.face, eyeSize: v },
                    }))
                  }
                />
                <RangeControl
                  label="Separación de ojos"
                  value={draft.face.eyeSpacing}
                  min={FACE_LIMITS.eyeSpacing.min}
                  max={FACE_LIMITS.eyeSpacing.max}
                  step={FACE_LIMITS.eyeSpacing.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      face: { ...prev.face, eyeSpacing: v },
                    }))
                  }
                />
                <RangeControl
                  label="Tamaño de nariz"
                  value={draft.face.noseSize}
                  min={FACE_LIMITS.noseSize.min}
                  max={FACE_LIMITS.noseSize.max}
                  step={FACE_LIMITS.noseSize.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      face: { ...prev.face, noseSize: v },
                    }))
                  }
                />
                <RangeControl
                  label="Anchura de mandíbula"
                  value={draft.face.jawWidth}
                  min={FACE_LIMITS.jawWidth.min}
                  max={FACE_LIMITS.jawWidth.max}
                  step={FACE_LIMITS.jawWidth.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      face: { ...prev.face, jawWidth: v },
                    }))
                  }
                />
                <RangeControl
                  label="Tamaño de boca"
                  value={draft.face.mouthSize}
                  min={FACE_LIMITS.mouthSize.min}
                  max={FACE_LIMITS.mouthSize.max}
                  step={FACE_LIMITS.mouthSize.step}
                  formatValue={formatPercent}
                  onChange={(v) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      face: { ...prev.face, mouthSize: v },
                    }))
                  }
                />
              </div>

              <ColorSwatchRow
                label="Color de ojos"
                value={draft.face.eyeColor}
                swatches={EYE_COLOR_SWATCHES}
                onChange={(eyeColor) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    face: { ...prev.face, eyeColor },
                  }))
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">Barba (opcional)</span>
                  <div className="grid grid-cols-4 gap-1">
                    {BEARD_STYLES.map((bs) => {
                      const active = draft.face.beardStyle === bs.id;
                      return (
                        <button
                          key={bs.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              face: { ...prev.face, beardStyle: bs.id },
                            }))
                          }
                          className={`min-h-[34px] px-1.5 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-orange-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {bs.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">Bigote (opcional)</span>
                  <div className="grid grid-cols-3 gap-1">
                    {MUSTACHE_STYLES.map((ms) => {
                      const active = draft.face.mustacheStyle === ms.id;
                      return (
                        <button
                          key={ms.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              face: { ...prev.face, mustacheStyle: ms.id },
                            }))
                          }
                          className={`min-h-[34px] px-1.5 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-orange-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {ms.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {(draft.face.beardStyle !== 'ninguna' || draft.face.mustacheStyle !== 'ninguno') && (
                <ColorSwatchRow
                  label="Color de barba y bigote"
                  value={draft.face.facialHairColor}
                  swatches={HAIR_COLOR_SWATCHES}
                  onChange={(facialHairColor) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      face: { ...prev.face, facialHairColor },
                    }))
                  }
                />
              )}
            </div>
          )}

          {activeTab === 'cabello' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  Estilo de cabello 3D ({HAIR_STYLES.length} modelos)
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {HAIR_STYLES.map((hs) => {
                    const active = draft.hair.style === hs.id;
                    return (
                      <button
                        key={hs.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            hair: { ...prev.hair, style: hs.id },
                          }))
                        }
                        className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {hs.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <ColorSwatchRow
                label="Color de cabello"
                value={draft.hair.color}
                swatches={HAIR_COLOR_SWATCHES}
                onChange={(color) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    hair: { ...prev.hair, color },
                  }))
                }
              />
            </div>
          )}

          {activeTab === 'ropa' && (
            <div className="space-y-3">
              {/* Torso */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-600">Prenda superior</span>
                <div className="flex flex-wrap gap-1">
                  {TORSO_CLOTHING_OPTIONS.map((opt) => {
                    const active = draft.clothing.torsoStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            clothing: { ...prev.clothing, torsoStyle: opt.id },
                          }))
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <ColorSwatchRow
                    label="Color superior"
                    value={draft.clothing.torsoColor}
                    swatches={WARDROBE_COLOR_SWATCHES}
                    onChange={(torsoColor) =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        clothing: { ...prev.clothing, torsoColor },
                      }))
                    }
                  />
                  <ColorSwatchRow
                    label="Color interior / detalle"
                    value={draft.clothing.torsoAccentColor}
                    swatches={WARDROBE_COLOR_SWATCHES}
                    onChange={(torsoAccentColor) =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        clothing: { ...prev.clothing, torsoAccentColor },
                      }))
                    }
                  />
                </div>
              </div>

              {/* Legs */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="text-[11px] font-semibold text-slate-600">Prenda inferior</span>
                <div className="grid grid-cols-4 gap-1">
                  {LEGS_CLOTHING_OPTIONS.map((opt) => {
                    const active = draft.clothing.legsStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            clothing: { ...prev.clothing, legsStyle: opt.id },
                          }))
                        }
                        className={`min-h-[34px] px-2 py-1 rounded-xl text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <ColorSwatchRow
                  label="Color inferior"
                  value={draft.clothing.legsColor}
                  swatches={WARDROBE_COLOR_SWATCHES}
                  onChange={(legsColor) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      clothing: { ...prev.clothing, legsColor },
                    }))
                  }
                />
              </div>

              {/* Footwear */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="text-[11px] font-semibold text-slate-600">Calzado</span>
                <div className="grid grid-cols-4 gap-1">
                  {FOOTWEAR_OPTIONS.map((opt) => {
                    const active = draft.clothing.footwearStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            clothing: { ...prev.clothing, footwearStyle: opt.id },
                          }))
                        }
                        className={`min-h-[34px] px-2 py-1 rounded-xl text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <ColorSwatchRow
                  label="Color de calzado"
                  value={draft.clothing.footwearColor}
                  swatches={WARDROBE_COLOR_SWATCHES}
                  onChange={(footwearColor) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      clothing: { ...prev.clothing, footwearColor },
                    }))
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'accesorios' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(
                [
                  { key: 'glasses', colorKey: 'glassesColor', label: 'Lentes' },
                  { key: 'cap', colorKey: 'capColor', label: 'Gorra' },
                  { key: 'hat', colorKey: 'hatColor', label: 'Sombrero' },
                  { key: 'scarf', colorKey: 'scarfColor', label: 'Bufanda' },
                  { key: 'watch', colorKey: 'watchColor', label: 'Reloj' },
                ] as const
              ).map((acc) => {
                const enabled = draft.accessories[acc.key];
                const color = draft.accessories[acc.colorKey];
                return (
                  <div
                    key={acc.key}
                    className={`rounded-xl border p-2.5 space-y-2 transition-colors ${
                      enabled
                        ? 'bg-orange-50/60 border-orange-200'
                        : 'bg-slate-50/70 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{acc.label}</span>
                      <button
                        type="button"
                        aria-pressed={enabled}
                        onClick={() =>
                          onUpdateDraft((prev) => {
                            const nextVal = !prev.accessories[acc.key];
                            const nextAcc = {
                              ...prev.accessories,
                              [acc.key]: nextVal,
                            };
                            // Avoid overlapping cap & hat simultaneously
                            if (acc.key === 'cap' && nextVal) nextAcc.hat = false;
                            if (acc.key === 'hat' && nextVal) nextAcc.cap = false;
                            return { ...prev, accessories: nextAcc };
                          })
                        }
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          enabled
                            ? 'bg-orange-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {enabled ? 'Activo' : 'Añadir'}
                      </button>
                    </div>

                    {enabled && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {WARDROBE_COLOR_SWATCHES.slice(0, 6).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Color de ${acc.label}: ${hex}`}
                            onClick={() =>
                              onUpdateDraft((prev) => ({
                                ...prev,
                                accessories: {
                                  ...prev.accessories,
                                  [acc.colorKey]: hex,
                                },
                              }))
                            }
                            className={`w-6 h-6 rounded-md border ${
                              color.toLowerCase() === hex.toLowerCase()
                                ? 'border-orange-600 ring-2 ring-orange-500/40'
                                : 'border-black/15'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <input
                          type="color"
                          aria-label={`Color personalizado de ${acc.label}`}
                          value={color}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              accessories: {
                                ...prev.accessories,
                                [acc.colorKey]: e.target.value,
                              },
                            }))
                          }
                          className="w-6 h-6 rounded-md border border-slate-200 cursor-pointer bg-transparent p-0"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'animaciones' && (
            <div className="space-y-2.5">
              <div
                role="group"
                aria-label="Animaciones de prueba"
                className="flex flex-wrap items-center gap-1.5"
              >
                {HUMAN_ANIMATIONS.map((actionId) => {
                  const active = activeAction === actionId;
                  return (
                    <button
                      key={actionId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectAction(actionId)}
                      className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {ANIMA_ACTION_LABELS[actionId]}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  aria-pressed={animPlaying}
                  onClick={onToggleAnimPlaying}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold"
                >
                  {animPlaying ? (
                    <Pause className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                  )}
                  <span>{animPlaying ? 'Pausar' : 'Reproducir'}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={outlineEnabled}
                  onClick={onToggleOutline}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                    outlineEnabled
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Contorno ANIMA</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </CollapsibleDockShell>
    </>
  );
}
