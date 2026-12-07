import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  Check,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  ImagePlus,
  Pause,
  Play,
  RotateCcw,
  Save,
  Shirt,
  Shuffle,
  Sliders,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ANIMA_ACTION_LABELS,
  CREATOR_CAMERA_VIEWS,
  type AnimaActionId,
  type CharacterConfig,
  type CreatorCameraViewId,
} from '../../assets/characters';
import {
  BUILT_IN_LOGOS,
  GARMENT_CONDITIONS,
  GARMENT_MATERIALS,
  PROFESSION_FAMILIES,
  PROFESSION_UNIFORMS,
  WARDROBE_ANCHOR_LABELS,
  WARDROBE_SLOTS,
  WARDROBE_SWATCH_COLORS,
  findWardrobeItem,
  getWardrobeItemsForSlot,
  type BuiltInLogoId,
  type GarmentConditionId,
  type GarmentMaterialId,
  type LogoPlacementId,
  type OutfitConfig,
  type ProfessionFamilyId,
  type WardrobeAnchorId,
  type WardrobeSlotEntry,
  type WardrobeSlotId,
} from '../../assets/wardrobe';
import type { PedroPoseId } from '../character/pedroPose';
import CollapsibleDockShell from './CollapsibleDockShell';
import { UniformPresetThumb, WardrobeItemThumb } from './WardrobeItemThumb';

export type WardrobeTabId = 'uniformes' | 'prendas' | 'personalizar' | 'conjuntos';

const TEST_ACTIONS: readonly AnimaActionId[] = ['idle', 'walk', 'run', 'sit', 'wave'];

const LOGO_PLACEMENTS: readonly { id: LogoPlacementId; label: string }[] = [
  { id: 'pecho_izq', label: 'Pecho izq.' },
  { id: 'pecho_centro', label: 'Pecho centro' },
  { id: 'espalda', label: 'Espalda' },
  { id: 'gorra_frente', label: 'Frente gorra' },
];

const BUILT_IN_WARDROBE_TARGETS: readonly {
  id: 'daniel' | 'elena-adult-f' | 'leo' | 'rosa';
  label: string;
}[] = [
  { id: 'daniel', label: 'Daniel' },
  { id: 'elena-adult-f', label: 'Elena' },
  { id: 'leo', label: 'Leo' },
  { id: 'rosa', label: 'Rosa' },
];

export interface WardrobeDockProps {
  /** Target being dressed: 'pedro', built-in human ID, or custom character ID */
  targetId: 'pedro' | string;
  customCharacters: readonly CharacterConfig[];
  /** Current active outfit on the selected target (null = original Pedro / base character clothing) */
  activeOutfit: OutfitConfig | null;
  savedOutfits: readonly OutfitConfig[];
  /** Active pose (for Pedro) or animation (for custom characters) */
  pedroPose: PedroPoseId;
  activeAction: AnimaActionId;
  animPlaying: boolean;
  cameraView: CreatorCameraViewId;
  statusMessage: { type: 'success' | 'error'; text: string } | null;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  onSelectTarget: (targetId: 'pedro' | string) => void;
  onOpenCreatorNew: () => void;
  onSelectCameraView: (view: CreatorCameraViewId) => void;
  onSelectPedroPose: (pose: PedroPoseId) => void;
  onSelectAction: (action: AnimaActionId) => void;
  onToggleAnimPlaying: () => void;
  onEquipUniformPreset: (presetId: string) => void;
  onEquipSlotItem: (slot: WardrobeSlotId, itemId: string) => void;
  onRemoveSlotItem: (slot: WardrobeSlotId) => void;
  onUpdateSlotEntry: (slot: WardrobeSlotId, patch: Partial<WardrobeSlotEntry>) => void;
  onClearOutfit: () => void;
  onRandomizeOutfit: () => void;
  onSaveOutfitAs: (name: string) => void;
  onApplySavedOutfit: (outfitId: string) => void;
  onDeleteSavedOutfit: (outfitId: string) => void;
  onExportOutfitJson: () => void;
  onImportOutfitJsonFile: (file: File) => void;
  onUploadCustomPngLogo: (slot: WardrobeSlotId, file: File) => void;
}

export default function WardrobeDock({
  targetId,
  customCharacters,
  activeOutfit,
  savedOutfits,
  pedroPose,
  activeAction,
  animPlaying,
  cameraView,
  statusMessage,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  onToggleDockExpanded,
  onSelectTarget,
  onOpenCreatorNew,
  onSelectCameraView,
  onSelectPedroPose,
  onSelectAction,
  onToggleAnimPlaying,
  onEquipUniformPreset,
  onEquipSlotItem,
  onRemoveSlotItem,
  onUpdateSlotEntry,
  onClearOutfit,
  onRandomizeOutfit,
  onSaveOutfitAs,
  onApplySavedOutfit,
  onDeleteSavedOutfit,
  onExportOutfitJson,
  onImportOutfitJsonFile,
  onUploadCustomPngLogo,
}: WardrobeDockProps) {
  const [activeTab, setActiveTab] = useState<WardrobeTabId>('uniformes');
  const [familyFilter, setFamilyFilter] = useState<'todos' | ProfessionFamilyId>('todos');
  const [activeSlot, setActiveSlot] = useState<WardrobeSlotId>('torso_exterior');
  const [saveNameDraft, setSaveNameDraft] = useState('');
  const importJsonInputRef = useRef<HTMLInputElement | null>(null);
  const uploadLogoInputRef = useRef<HTMLInputElement | null>(null);

  const isPedro = targetId === 'pedro';
  const builtInTarget = BUILT_IN_WARDROBE_TARGETS.find((b) => b.id === targetId) ?? null;
  const targetCharacter =
    isPedro || builtInTarget
      ? null
      : customCharacters.find((c) => c.id === targetId) ?? null;
  const targetDisplayName = isPedro
    ? 'Pedro'
    : builtInTarget?.label ?? targetCharacter?.name ?? 'Personaje';

  const equippedSlotIds = useMemo(() => {
    if (!activeOutfit) return [] as WardrobeSlotId[];
    return WARDROBE_SLOTS.map((s) => s.id).filter((id) => Boolean(activeOutfit.slots[id]));
  }, [activeOutfit]);

  const equippedCount = equippedSlotIds.length;

  const filteredUniforms = useMemo(() => {
    if (familyFilter === 'todos') return PROFESSION_UNIFORMS;
    return PROFESSION_UNIFORMS.filter((u) => u.family === familyFilter);
  }, [familyFilter]);

  const slotItems = useMemo(() => getWardrobeItemsForSlot(activeSlot), [activeSlot]);

  // In "Personalizar", focus on activeSlot if equipped, otherwise first equipped slot
  const editSlot: WardrobeSlotId =
    activeOutfit?.slots[activeSlot]
      ? activeSlot
      : equippedSlotIds[0] ?? activeSlot;
  const editEntry = activeOutfit?.slots[editSlot] ?? null;
  const editCatalogItem = editEntry ? findWardrobeItem(editEntry.itemId) : undefined;

  const customLogosList = useMemo(() => {
    if (!activeOutfit) return [];
    return Object.values(activeOutfit.customLogos);
  }, [activeOutfit]);

  const handleImportJsonChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImportOutfitJsonFile(file);
    }
    event.target.value = '';
  };

  const handleLogoFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onUploadCustomPngLogo(editSlot, file);
    }
    event.target.value = '';
  };

  const handleSaveSubmit = () => {
    const trimmed = saveNameDraft.trim() || activeOutfit?.name || 'Conjunto personalizado';
    onSaveOutfitAs(trimmed);
    setSaveNameDraft('');
  };

  const summaryTitle = `Vestidor · ${targetDisplayName}`;
  const summaryMeta =
    equippedCount > 0
      ? `${activeOutfit?.name || 'Personalizado'} · ${equippedCount} ${equippedCount === 1 ? 'pieza' : 'piezas'}`
      : isPedro
        ? 'Uniforme original IntechNology'
        : 'Vestuario base del personaje';

  const quickActions = (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={onRandomizeOutfit}
        aria-label="Generar vestuario aleatorio"
        title="Vestuario aleatorio"
        data-testid="wardrobe-quick-random"
        className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 active:bg-slate-100 text-xs font-semibold transition-colors whitespace-nowrap"
      >
        <Shuffle className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
      </button>
      {equippedCount > 0 && (
        <button
          type="button"
          onClick={onClearOutfit}
          aria-label={isPedro ? 'Restaurar uniforme original de Pedro' : 'Quitar todas las prendas'}
          title={isPedro ? 'Restaurar uniforme original' : 'Quitar todo'}
          className="inline-flex items-center justify-center min-h-[40px] px-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      )}
    </div>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Vestidor profesional y equipamiento"
      summaryTitle={summaryTitle}
      summaryMeta={summaryMeta}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1040px,96vw)]"
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      <input
        ref={importJsonInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportJsonChange}
        className="sr-only"
        aria-label="Importar conjunto JSON"
        data-testid="wardrobe-import-json-input"
      />
      <input
        ref={uploadLogoInputRef}
        type="file"
        accept="image/png"
        onChange={handleLogoFileChange}
        className="sr-only"
        aria-label="Subir logotipo PNG transparente"
        data-testid="wardrobe-upload-logo-input"
      />

      <div className="flex flex-col gap-2">
        {/* Top strip: Target selector + Camera + Live Animation (never resets on outfit swap) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 border-b border-slate-200/80">
          {/* Character Target Picker */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              aria-pressed={isPedro}
              onClick={() => onSelectTarget('pedro')}
              data-testid="wardrobe-target-pedro"
              className={`min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isPedro
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Pedro
            </button>
            {BUILT_IN_WARDROBE_TARGETS.map((builtIn) => {
              const active = targetId === builtIn.id;
              return (
                <button
                  key={builtIn.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTarget(builtIn.id)}
                  data-testid={`wardrobe-target-${builtIn.id}`}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-amber-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {builtIn.label}
                </button>
              );
            })}
            {customCharacters.map((char) => {
              const active = targetId === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTarget(char.id)}
                  data-testid={`wardrobe-target-${char.id}`}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {char.name || 'Personalizado'}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onOpenCreatorNew}
              title="Crear nuevo personaje en el Creador"
              className="inline-flex items-center gap-1 min-h-[36px] px-2 py-1 rounded-xl border border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:text-slate-900 hover:border-slate-400 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Nuevo</span>
            </button>
          </div>

          {/* Camera & Animation live controls */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
            <div
              role="group"
              aria-label="Ángulo de cámara"
              className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl shrink-0"
            >
              <Camera className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5 hidden sm:block" aria-hidden="true" />
              {CREATOR_CAMERA_VIEWS.map((view) => {
                const active = cameraView === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectCameraView(view.id)}
                    className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-white/70'
                    }`}
                  >
                    {view.shortLabel}
                  </button>
                );
              })}
            </div>

            {isPedro ? (
              <div
                role="group"
                aria-label="Pose de Pedro"
                className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl shrink-0"
              >
                <button
                  type="button"
                  aria-pressed={pedroPose === 'relajado'}
                  onClick={() => onSelectPedroPose('relajado')}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                    pedroPose === 'relajado'
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  Relajado
                </button>
                <button
                  type="button"
                  aria-pressed={pedroPose === 'tpose'}
                  onClick={() => onSelectPedroPose('tpose')}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                    pedroPose === 'tpose'
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-700 hover:bg-white/70'
                  }`}
                >
                  Pose T
                </button>
              </div>
            ) : (
              <div
                role="group"
                aria-label="Animación de prueba"
                className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl shrink-0"
              >
                <button
                  type="button"
                  onClick={onToggleAnimPlaying}
                  aria-label={animPlaying ? 'Pausar animación' : 'Reproducir animación'}
                  className="inline-flex items-center justify-center min-h-[32px] min-w-[32px] rounded-lg bg-white text-slate-800 border border-slate-200 hover:bg-slate-50"
                >
                  {animPlaying ? (
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                {TEST_ACTIONS.map((act) => {
                  const active = activeAction === act;
                  return (
                    <button
                      key={act}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectAction(act)}
                      className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                        active
                          ? 'bg-orange-600 text-white'
                          : 'text-slate-700 hover:bg-white/70'
                      }`}
                    >
                      {ANIMA_ACTION_LABELS[act]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Navigation tabs + status toast */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Herramientas del vestidor"
            className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl overflow-x-auto no-scrollbar"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'uniformes'}
              onClick={() => setActiveTab('uniformes')}
              data-testid="wardrobe-tab-uniformes"
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'uniformes'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shirt className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Uniformes</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'prendas'}
              onClick={() => setActiveTab('prendas')}
              data-testid="wardrobe-tab-prendas"
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'prendas'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Prendas ({equippedCount}/10)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'personalizar'}
              onClick={() => setActiveTab('personalizar')}
              data-testid="wardrobe-tab-personalizar"
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'personalizar'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Personalizar</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'conjuntos'}
              onClick={() => setActiveTab('conjuntos')}
              data-testid="wardrobe-tab-conjuntos"
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'conjuntos'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Conjuntos ({savedOutfits.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {statusMessage && (
              <span
                role="status"
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                  statusMessage.type === 'error'
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {statusMessage.text}
              </span>
            )}
            <button
              type="button"
              onClick={onRandomizeOutfit}
              data-testid="wardrobe-random-btn"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
              <span>Aleatorio</span>
            </button>
            <button
              type="button"
              onClick={onClearOutfit}
              data-testid="wardrobe-clear-btn"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isPedro ? 'Original Pedro' : 'Quitar todo'}</span>
            </button>
          </div>
        </div>

        {/* TAB 1: UNIFORMES (23 profesionales + 6 cotidianos) */}
        {activeTab === 'uniformes' && (
          <div className="flex flex-col gap-2">
            {/* Family Filter Bar */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                aria-pressed={familyFilter === 'todos'}
                onClick={() => setFamilyFilter('todos')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  familyFilter === 'todos'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Todos ({PROFESSION_UNIFORMS.length})
              </button>
              {PROFESSION_FAMILIES.map((fam) => {
                const active = familyFilter === fam.id;
                return (
                  <button
                    key={fam.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFamilyFilter(fam.id)}
                    data-testid={`wardrobe-family-${fam.id}`}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-orange-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {fam.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Uniform Thumbnail Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-1.5 max-h-[26dvh] sm:max-h-[220px] overflow-y-auto pr-0.5">
              {filteredUniforms.map((preset) => {
                const isActive = activeOutfit?.professionPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onEquipUniformPreset(preset.id)}
                    data-testid={`uniform-preset-${preset.id}`}
                    className={`flex items-center gap-2 p-1.5 rounded-xl border text-left transition-colors min-h-[54px] ${
                      isActive
                        ? 'bg-orange-50/90 border-orange-500 text-slate-900 shadow-xs'
                        : 'bg-white border-slate-200/90 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <UniformPresetThumb preset={preset} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-tight truncate">{preset.name}</p>
                      <p className="text-[10px] text-slate-500 leading-tight line-clamp-2 mt-0.5">
                        {preset.summary}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: PRENDAS POR ESPACIO (10 espacios independientes) */}
        {activeTab === 'prendas' && (
          <div className="flex flex-col gap-2">
            {/* 10 Independent Slot Buttons */}
            <div
              role="group"
              aria-label="Espacios de vestuario"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5"
            >
              {WARDROBE_SLOTS.map((slot) => {
                const active = activeSlot === slot.id;
                const equipped = Boolean(activeOutfit?.slots[slot.id]);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveSlot(slot.id)}
                    data-testid={`wardrobe-slot-${slot.id}`}
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : equipped
                          ? 'bg-orange-50 text-orange-900 border-orange-200 hover:bg-orange-100/70'
                          : 'bg-slate-100 text-slate-700 border-transparent hover:bg-slate-200'
                    }`}
                  >
                    <span>{slot.shortLabel}</span>
                    {equipped && (
                      <Check
                        className={`w-3 h-3 shrink-0 ${active ? 'text-orange-400' : 'text-orange-600'}`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Slot Items Grid + Remove Button */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-1.5 max-h-[26dvh] sm:max-h-[220px] overflow-y-auto pr-0.5">
              {/* Remove garment option */}
              <button
                type="button"
                aria-pressed={!activeOutfit?.slots[activeSlot]}
                onClick={() => onRemoveSlotItem(activeSlot)}
                data-testid={`wardrobe-remove-${activeSlot}`}
                className={`flex items-center gap-2 p-1.5 rounded-xl border text-left transition-colors min-h-[54px] ${
                  !activeOutfit?.slots[activeSlot]
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 border-dashed border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    !activeOutfit?.slots[activeSlot] ? 'bg-white/15 text-white' : 'bg-white border border-slate-200 text-slate-500'
                  }`}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold leading-tight">Quitar prenda</p>
                  <p
                    className={`text-[10px] leading-tight mt-0.5 ${
                      !activeOutfit?.slots[activeSlot] ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Dejar espacio libre
                  </p>
                </div>
              </button>

              {slotItems.map((item) => {
                const equippedEntry = activeOutfit?.slots[activeSlot];
                const isEquipped = equippedEntry?.itemId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isEquipped}
                    onClick={() => onEquipSlotItem(activeSlot, item.id)}
                    data-testid={`wardrobe-item-${item.id}`}
                    className={`flex items-center gap-2 p-1.5 rounded-xl border text-left transition-colors min-h-[54px] ${
                      isEquipped
                        ? 'bg-orange-50/90 border-orange-500 text-slate-900 shadow-xs'
                        : 'bg-white border-slate-200/90 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <WardrobeItemThumb
                      item={item}
                      primaryColor={isEquipped ? equippedEntry.primaryColor : undefined}
                      secondaryColor={isEquipped ? equippedEntry.secondaryColor : undefined}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-tight truncate">{item.label}</p>
                      <p className="text-[10px] text-slate-500 leading-tight truncate mt-0.5">
                        {item.shortLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: PERSONALIZAR (Color, material, tamaño, longitud, visibilidad, anclaje, estado, logotipo PNG) */}
        {activeTab === 'personalizar' && (
          <div className="flex flex-col gap-2">
            {equippedSlotIds.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center">
                <p className="text-xs font-semibold text-slate-700">
                  No hay prendas equipadas todavía.
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Equipa un uniforme profesional o una prenda individual para ajustar color, desgaste, material o logotipo PNG.
                </p>
              </div>
            ) : (
              <>
                {/* Equipped slot switcher (pinned, never squished) */}
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
                  {equippedSlotIds.map((slotId) => {
                    const slotMeta = WARDROBE_SLOTS.find((s) => s.id === slotId);
                    const entry = activeOutfit?.slots[slotId];
                    const itemMeta = entry ? findWardrobeItem(entry.itemId) : undefined;
                    const active = editSlot === slotId;
                    return (
                      <button
                        key={slotId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setActiveSlot(slotId)}
                        className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <span>{slotMeta?.shortLabel}:</span>
                        <span className="font-normal opacity-90">{itemMeta?.shortLabel ?? entry?.itemId}</span>
                      </button>
                    );
                  })}
                </div>

                {editEntry && editCatalogItem && (
                  <div className="max-h-[25dvh] sm:max-h-[210px] overflow-y-auto pr-0.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-slate-50/90 border border-slate-200/80 rounded-xl p-2.5">
                      {/* Left Column: Colors + Material + Size/Length + Visibility + Anchor */}
                      <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {editCatalogItem.label}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSlotEntry(editSlot, { visible: !editEntry.visible })
                            }
                            aria-pressed={editEntry.visible}
                            className={`inline-flex items-center gap-1 min-h-[30px] px-2 rounded-lg border text-[11px] font-semibold ${
                              editEntry.visible
                                ? 'bg-white text-slate-800 border-slate-200'
                                : 'bg-slate-200 text-slate-500 border-slate-300'
                            }`}
                          >
                            {editEntry.visible ? (
                              <Eye className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{editEntry.visible ? 'Visible' : 'Oculta'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveSlotItem(editSlot)}
                            className="inline-flex items-center gap-1 min-h-[30px] px-2 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 text-[11px] font-semibold"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>Quitar</span>
                          </button>
                        </div>
                      </div>

                      {/* Primary & Secondary Colors */}
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold text-slate-600">
                            Color principal
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={editEntry.primaryColor}
                              onChange={(e) =>
                                onUpdateSlotEntry(editSlot, { primaryColor: e.target.value })
                              }
                              aria-label="Color principal de prenda"
                              className="w-8 h-8 rounded-lg border border-slate-300 cursor-pointer bg-white p-0.5 shrink-0"
                            />
                            <span className="font-mono-tabular text-[11px] text-slate-600 uppercase">
                              {editEntry.primaryColor}
                            </span>
                          </div>
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold text-slate-600">
                            Color secundario
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={editEntry.secondaryColor}
                              onChange={(e) =>
                                onUpdateSlotEntry(editSlot, { secondaryColor: e.target.value })
                              }
                              aria-label="Color secundario de prenda"
                              className="w-8 h-8 rounded-lg border border-slate-300 cursor-pointer bg-white p-0.5 shrink-0"
                            />
                            <span className="font-mono-tabular text-[11px] text-slate-600 uppercase">
                              {editEntry.secondaryColor}
                            </span>
                          </div>
                        </label>
                      </div>

                      {/* Quick Swatch Palette (includes Pedro IntechNology orange & navy) */}
                      <div className="flex flex-wrap items-center gap-1">
                        {WARDROBE_SWATCH_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Aplicar color ${hex}`}
                            onClick={() => onUpdateSlotEntry(editSlot, { primaryColor: hex })}
                            className={`w-6 h-6 rounded-md border transition-transform active:scale-95 ${
                              editEntry.primaryColor.toLowerCase() === hex.toLowerCase()
                                ? 'border-slate-900 ring-2 ring-orange-500'
                                : 'border-slate-300'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>

                      {/* Material */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-semibold text-slate-600">Material</span>
                        <div className="flex flex-wrap gap-1">
                          {GARMENT_MATERIALS.map((mat) => {
                            const active = editEntry.material === mat.id;
                            return (
                              <button
                                key={mat.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  onUpdateSlotEntry(editSlot, {
                                    material: mat.id as GarmentMaterialId,
                                  })
                                }
                                className={`min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                  active
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {mat.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Size & Length sliders */}
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-0.5">
                          <span className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                            <span>Tamaño</span>
                            <span className="font-mono-tabular text-slate-800">
                              {Math.round(editEntry.size * 100)}%
                            </span>
                          </span>
                          <input
                            type="range"
                            min={0.85}
                            max={1.25}
                            step={0.01}
                            value={editEntry.size}
                            onChange={(e) =>
                              onUpdateSlotEntry(editSlot, { size: Number(e.target.value) })
                            }
                            className="w-full accent-orange-600"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                            <span>Longitud</span>
                            <span className="font-mono-tabular text-slate-800">
                              {Math.round(editEntry.length * 100)}%
                            </span>
                          </span>
                          <input
                            type="range"
                            min={0.75}
                            max={1.3}
                            step={0.01}
                            value={editEntry.length}
                            onChange={(e) =>
                              onUpdateSlotEntry(editSlot, { length: Number(e.target.value) })
                            }
                            className="w-full accent-orange-600"
                          />
                        </label>
                      </div>

                      {/* Anchor point selector if item supports multiple anchors */}
                      {editCatalogItem.allowedAnchors.length > 1 && (
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-semibold text-slate-600">
                            Punto de anclaje
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {editCatalogItem.allowedAnchors.map((anchor: WardrobeAnchorId) => {
                              const active = editEntry.anchorPoint === anchor;
                              return (
                                <button
                                  key={anchor}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    onUpdateSlotEntry(editSlot, { anchorPoint: anchor })
                                  }
                                  className={`min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                                    active
                                      ? 'bg-orange-600 text-white border-orange-600'
                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {WARDROBE_ANCHOR_LABELS[anchor]}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Column: Condition + Intensity + Logo / PNG Upload */}
                    <div className="flex flex-col gap-2">
                      {/* Garment Visual Condition */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-semibold text-slate-600">
                          Estado de la prenda
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {GARMENT_CONDITIONS.map((cond) => {
                            const active = editEntry.condition === cond.id;
                            return (
                              <button
                                key={cond.id}
                                type="button"
                                aria-pressed={active}
                                title={cond.description}
                                onClick={() =>
                                  onUpdateSlotEntry(editSlot, {
                                    condition: cond.id as GarmentConditionId,
                                    conditionIntensity:
                                      cond.id === 'nueva'
                                        ? 0
                                        : Math.max(0.55, editEntry.conditionIntensity || 0.65),
                                  })
                                }
                                data-testid={`wardrobe-condition-${cond.id}`}
                                className={`min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                  active
                                    ? 'bg-orange-600 text-white border-orange-600'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {cond.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                        {editEntry.condition !== 'nueva' && (
                          <label className="flex flex-col gap-0.5 mt-1">
                            <span className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                              <span>Intensidad ({editEntry.condition})</span>
                              <span className="font-mono-tabular text-slate-800">
                                {Math.round(editEntry.conditionIntensity * 100)}%
                              </span>
                            </span>
                            <input
                              type="range"
                              min={0.1}
                              max={1}
                              step={0.05}
                              value={editEntry.conditionIntensity}
                              onChange={(e) =>
                                onUpdateSlotEntry(editSlot, {
                                  conditionIntensity: Number(e.target.value),
                                })
                              }
                              className="w-full accent-orange-600"
                            />
                          </label>
                        )}
                      </div>

                      {/* Logo / Transparent PNG Emblem Section */}
                      {editCatalogItem.supportsLogo && (
                        <div className="flex flex-col gap-1.5 border-t border-slate-200/80 pt-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-600">
                              Logotipo en prenda
                            </span>
                            <button
                              type="button"
                              onClick={() => uploadLogoInputRef.current?.click()}
                              data-testid="wardrobe-upload-png-btn"
                              className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg border border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100 text-[11px] font-semibold whitespace-nowrap"
                            >
                              <ImagePlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Subir PNG</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {BUILT_IN_LOGOS.map((logo) => {
                              const currentLogoId = editEntry.logo?.logoId ?? 'ninguno';
                              const active = currentLogoId === logo.id;
                              return (
                                <button
                                  key={logo.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    onUpdateSlotEntry(editSlot, {
                                      logo:
                                        logo.id === 'ninguno'
                                          ? undefined
                                          : {
                                              logoId: logo.id as BuiltInLogoId,
                                              placement:
                                                editEntry.logo?.placement ??
                                                (editSlot === 'cabeza'
                                                  ? 'gorra_frente'
                                                  : 'pecho_izq'),
                                              scale: editEntry.logo?.scale ?? 1,
                                            },
                                    })
                                  }
                                  className={`min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                                    active
                                      ? 'bg-slate-900 text-white border-slate-900'
                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {logo.shortLabel}
                                </button>
                              );
                            })}
                            {customLogosList.map((asset) => {
                              const active =
                                editEntry.logo?.logoId === 'custom' &&
                                editEntry.logo?.customLogoId === asset.id;
                              return (
                                <button
                                  key={asset.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    onUpdateSlotEntry(editSlot, {
                                      logo: {
                                        logoId: 'custom',
                                        customLogoId: asset.id,
                                        placement:
                                          editEntry.logo?.placement ??
                                          (editSlot === 'cabeza' ? 'gorra_frente' : 'pecho_centro'),
                                        scale: editEntry.logo?.scale ?? 1,
                                      },
                                    })
                                  }
                                  className={`inline-flex items-center gap-1 min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                                    active
                                      ? 'bg-orange-600 text-white border-orange-600'
                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  <img
                                    src={asset.dataUrl}
                                    alt=""
                                    className="w-4 h-4 object-contain rounded-xs"
                                  />
                                  <span className="max-w-[80px] truncate">{asset.name}</span>
                                </button>
                              );
                            })}
                          </div>

                          {editEntry.logo && editEntry.logo.logoId !== 'ninguno' && (
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <div className="flex items-center gap-1">
                                {LOGO_PLACEMENTS.filter((p) =>
                                  editSlot === 'cabeza'
                                    ? p.id === 'gorra_frente'
                                    : p.id !== 'gorra_frente'
                                ).map((place) => {
                                  const active = editEntry.logo?.placement === place.id;
                                  return (
                                    <button
                                      key={place.id}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() =>
                                        onUpdateSlotEntry(editSlot, {
                                          logo: {
                                            ...editEntry.logo!,
                                            placement: place.id,
                                          },
                                        })
                                      }
                                      className={`min-h-[28px] px-2 rounded-lg text-[11px] font-semibold border ${
                                        active
                                          ? 'bg-slate-900 text-white border-slate-900'
                                          : 'bg-white text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      {place.label}
                                    </button>
                                  );
                                })}
                              </div>
                              <label className="flex items-center gap-1.5 flex-1 min-w-[120px]">
                                <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                                  Escala
                                </span>
                                <input
                                  type="range"
                                  min={0.6}
                                  max={1.5}
                                  step={0.05}
                                  value={editEntry.logo.scale}
                                  onChange={(e) =>
                                    onUpdateSlotEntry(editSlot, {
                                      logo: {
                                        ...editEntry.logo!,
                                        scale: Number(e.target.value),
                                      },
                                    })
                                  }
                                  className="w-full accent-orange-600"
                                />
                              </label>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 4: CONJUNTOS GUARDADOS + EXPORTAR / IMPORTAR JSON */}
        {activeTab === 'conjuntos' && (
          <div className="flex flex-col gap-2 max-h-[28dvh] sm:max-h-[230px] overflow-y-auto pr-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={saveNameDraft}
                onChange={(e) => setSaveNameDraft(e.target.value)}
                placeholder={activeOutfit?.name || 'Nombre del conjunto (ej. Bombero nocturno)'}
                aria-label="Nombre del conjunto a guardar"
                data-testid="wardrobe-save-name-input"
                className="flex-1 min-w-[160px] min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-500"
              />
              <button
                type="button"
                disabled={equippedCount === 0}
                onClick={handleSaveSubmit}
                data-testid="wardrobe-save-outfit-btn"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Guardar conjunto</span>
              </button>
              <button
                type="button"
                disabled={equippedCount === 0}
                onClick={onExportOutfitJson}
                data-testid="wardrobe-export-json-btn"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                <span>Exportar JSON</span>
              </button>
              <button
                type="button"
                onClick={() => importJsonInputRef.current?.click()}
                data-testid="wardrobe-import-json-btn"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                <span>Importar JSON</span>
              </button>
            </div>

            {savedOutfits.length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl px-3 py-3 text-center">
                Aún no has guardado conjuntos personalizados. Equipa un uniforme o combina prendas y pulsa «Guardar conjunto».
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
                {savedOutfits.map((saved) => {
                  const pieceCount = Object.keys(saved.slots).length;
                  const isCurrent = activeOutfit?.id === saved.id;
                  return (
                    <div
                      key={saved.id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-xl border ${
                        isCurrent
                          ? 'bg-orange-50/80 border-orange-400'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onApplySavedOutfit(saved.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="text-xs font-bold text-slate-900 truncate">{saved.name}</p>
                        <p className="text-[11px] text-slate-500 font-mono-tabular">
                          {pieceCount} {pieceCount === 1 ? 'pieza' : 'piezas'}
                          {Object.keys(saved.customLogos).length > 0 ? ' · PNG' : ''}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSavedOutfit(saved.id)}
                        aria-label={`Eliminar conjunto ${saved.name}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </CollapsibleDockShell>
  );
}
