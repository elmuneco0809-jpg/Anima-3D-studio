import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileCode2,
  FileText,
  Film,
  Image as ImageIcon,
  Mic,
  MicOff,
  Palette,
  Plus,
  Sparkles,
  Type,
  Upload,
  Users,
  Wand2,
} from 'lucide-react';
import {
  ACTIVE_ANIM_LABELS,
  DIRECTOR_EXAMPLE_COMMANDS,
  ENTRANCE_ANIM_LABELS,
  EXIT_ANIM_LABELS,
  ON_DEMAND_LOCAL_MODELS,
  POSITION_PRESET_COORDS,
  REDISTRIBUTABLE_FONTS,
  SAFE_ZONE_PRESETS,
  SUBTITLE_PRESETS,
  createSafeZoneConfig,
  detectExportCapabilities,
  detectTranscriptionCapabilities,
  type DirectorCommandResult,
  type KeywordHighlightRule,
  type SafeZonePlatformId,
  type SubtitleActiveAnimId,
  type SubtitleCaption,
  type SubtitleDirectionId,
  type SubtitleEasingId,
  type SubtitleEntranceAnimId,
  type SubtitleExitAnimId,
  type SubtitleExportProgress,
  type SubtitleExportResult,
  type SubtitlePositionPresetId,
  type SubtitlePresetId,
  type SubtitleProject,
  type SubtitleSpeaker,
  type SubtitleWord,
} from '../../subtitles';

export type InspectorTabId =
  | 'palabra'
  | 'estilo'
  | 'animacion'
  | 'personajes'
  | 'director'
  | 'transcripcion'
  | 'exportar';

export interface SubtitleInspectorProps {
  activeTab: InspectorTabId;
  onChangeTab: (tab: InspectorTabId) => void;
  project: SubtitleProject;
  currentTimeSec: number;
  selectedCaption: SubtitleCaption | null;
  selectedWord: SubtitleWord | null;
  comparePresetId: SubtitlePresetId | null;
  isDictating: boolean;
  interimDictation: string;
  exporting: boolean;
  exportProgress: SubtitleExportProgress | null;
  exportResult: SubtitleExportResult | null;
  exportError: string | null;
  /** INF3.0 (A-03): presente cuando el audio no se pudo conectar; exportar sin audio es una elección explícita. */
  onExportWithoutAudio?: () => void;
  hasAutosave: boolean;
  onUpdateWord: (captionId: string, wordId: string, patch: Partial<Omit<SubtitleWord, 'id'>>) => void;
  onUpdateCaption: (captionId: string, updater: (cap: SubtitleCaption) => SubtitleCaption) => void;
  onApplyPreset: (presetId: SubtitlePresetId, scope: 'selected' | 'all') => void;
  onSetComparePreset: (presetId: SubtitlePresetId | null) => void;
  onUpdateSafeZone: (next: SubtitleProject['safeZone']) => void;
  onAddKeyframeAtPlayhead: (captionId: string) => void;
  onAddTrackingPointAtPlayhead: (captionId: string) => void;
  onUploadCustomFont: (file: File) => void;
  onUpdateSpeaker: (speakerId: string, patch: Partial<SubtitleSpeaker>) => void;
  onAddKeywordRule: (rule: Omit<KeywordHighlightRule, 'id'>) => void;
  onToggleKeywordRule: (ruleId: string) => void;
  onApplyKeywordRules: () => void;
  onPreviewDirectorCommand: (instruction: string) => DirectorCommandResult;
  onApplyDirectorResult: (result: DirectorCommandResult) => void;
  onUndo: () => void;
  onToggleDictation: () => void;
  onImportTranscriptText: (content: string, fileName: string) => void;
  onAddManualCaption: (text: string) => void;
  onMarkWordBoundaryNow: () => void;
  onExportVideo: (mode: 'composite' | 'chroma_key', segmented?: boolean) => void;
  onCancelExport: () => void;
  onExportTransparentPng: () => void;
  onExportSubtitleFormat: (fmt: 'srt' | 'vtt' | 'ass' | 'txt' | 'json' | 'project') => void;
  onImportProjectFile: (file: File) => void;
  onRestoreAutosave: () => void;
  onChangeChromaKeyColor: (hex: string) => void;
}

const TIMING_BADGE_MAP = {
  real_word: {
    label: 'Sincronización real por palabra',
    cls: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  },
  estimated_from_phrase: {
    label: 'Alineación estimada desde frase',
    cls: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
  manual: {
    label: 'Ajuste manual por palabra',
    cls: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
  },
};

export default function SubtitleInspector(props: SubtitleInspectorProps) {
  const {
    activeTab,
    onChangeTab,
    project,
    currentTimeSec,
    selectedCaption,
    selectedWord,
    comparePresetId,
    isDictating,
    interimDictation,
    exporting,
    exportProgress,
    exportResult,
    exportError,
    onExportWithoutAudio,
    hasAutosave,
    onUpdateWord,
    onUpdateCaption,
    onApplyPreset,
    onSetComparePreset,
    onUpdateSafeZone,
    onAddKeyframeAtPlayhead,
    onAddTrackingPointAtPlayhead,
    onUploadCustomFont,
    onUpdateSpeaker,
    onAddKeywordRule,
    onToggleKeywordRule,
    onApplyKeywordRules,
    onPreviewDirectorCommand,
    onApplyDirectorResult,
    onUndo,
    onToggleDictation,
    onImportTranscriptText,
    onAddManualCaption,
    onMarkWordBoundaryNow,
    onExportVideo,
    onCancelExport,
    onExportTransparentPng,
    onExportSubtitleFormat,
    onImportProjectFile,
    onRestoreAutosave,
    onChangeChromaKeyColor,
  } = props;

  const [directorInput, setDirectorInput] = useState('');
  const [directorPreview, setDirectorPreview] = useState<DirectorCommandResult | null>(null);
  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleColor, setNewRuleColor] = useState('#FBBF24');
  const [pasteTranscript, setPasteTranscript] = useState('');
  const [manualText, setManualText] = useState('');
  const [selectedLocalModel, setSelectedLocalModel] = useState('web_speech_native');
  const [localModelNotice, setLocalModelNotice] = useState<string | null>(null);

  const fontFileRef = useRef<HTMLInputElement | null>(null);
  const transcriptFileRef = useRef<HTMLInputElement | null>(null);
  const projectFileRef = useRef<HTMLInputElement | null>(null);

  const exportCaps = useMemo(() => detectExportCapabilities(), []);
  const transcriptionCaps = useMemo(() => detectTranscriptionCapabilities(), []);

  const allFonts = useMemo(
    () => [
      ...REDISTRIBUTABLE_FONTS.map((f) => ({ family: f.family, label: `${f.label} (${f.license})` })),
      ...project.customFonts.map((cf) => ({ family: cf.familyName, label: `${cf.familyName} (Propia)` })),
    ],
    [project.customFonts]
  );

  const tabs: { id: InspectorTabId; label: string; icon: typeof Type }[] = [
    { id: 'palabra', label: 'Palabra', icon: Type },
    { id: 'estilo', label: 'Estilo', icon: Palette },
    { id: 'animacion', label: 'Anim.', icon: Sparkles },
    { id: 'personajes', label: 'Voces', icon: Users },
    { id: 'director', label: 'Director', icon: Wand2 },
    { id: 'transcripcion', label: 'Audio/SRT', icon: Mic },
    { id: 'exportar', label: 'Exportar', icon: Download },
  ];

  const handleFontFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadCustomFont(file);
    e.target.value = '';
  };

  const handleTranscriptFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportTranscriptText(text, file.name);
    e.target.value = '';
  };

  const handleProjectFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImportProjectFile(file);
    e.target.value = '';
  };

  return (
    <aside
      aria-label="Inspector de ANIMA Subtitle Studio"
      className="flex h-full flex-col border-l border-white/10 bg-slate-900/95 text-slate-100"
    >
      {/* Inspector Tab Bar */}
      <div
        role="tablist"
        aria-label="Secciones del inspector"
        className="flex items-center gap-1 overflow-x-auto lg:flex-wrap border-b border-white/10 bg-slate-950/90 px-2 py-1.5 no-scrollbar"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`sub-tab-${tab.id}`}
              onClick={() => onChangeTab(tab.id)}
              className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition touch-manipulation ${
                active
                  ? 'bg-sky-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3 text-xs space-y-3">
        {/* ── TAB 1: PALABRA INDIVIDUAL ── */}
        {activeTab === 'palabra' && (
          <>
            {!selectedCaption ? (
              <p className="rounded-xl border border-white/10 bg-white/5 p-3 text-slate-300">
                Selecciona un subtítulo en la línea temporal o toca una palabra directamente sobre
                la vista previa para editarla.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      Fragmento seleccionado
                    </span>
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                        TIMING_BADGE_MAP[selectedCaption.timingSource].cls
                      }`}
                    >
                      {TIMING_BADGE_MAP[selectedCaption.timingSource].label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] text-slate-400">Inicio (s)</span>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        value={selectedCaption.startSec}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          onUpdateCaption(selectedCaption.id, (c) => ({
                            ...c,
                            startSec: v,
                            endSec: Math.max(v + 0.15, c.endSec),
                          }));
                        }}
                        className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">Final (s)</span>
                      <input
                        type="number"
                        step={0.05}
                        min={0.1}
                        value={selectedCaption.endSec}
                        onChange={(e) => {
                          const v = Math.max(selectedCaption.startSec + 0.15, Number(e.target.value) || 0.2);
                          onUpdateCaption(selectedCaption.id, (c) => ({ ...c, endSec: v }));
                        }}
                        className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 font-mono text-xs text-white"
                      />
                    </label>
                  </div>
                </div>

                {selectedWord ? (
                  <div className="rounded-xl border border-amber-400/30 bg-slate-950/70 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        Palabra: «{selectedWord.text}»
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold ${
                          TIMING_BADGE_MAP[selectedWord.timingSource].cls
                        }`}
                      >
                        {selectedWord.timingSource === 'real_word'
                          ? 'Real'
                          : selectedWord.timingSource === 'manual'
                            ? 'Manual'
                            : 'Estimada'}
                      </span>
                    </div>

                    <label className="block">
                      <span className="text-[10px] text-slate-400">Texto de palabra</span>
                      <input
                        type="text"
                        data-testid="word-text-input"
                        value={selectedWord.text}
                        onChange={(e) =>
                          onUpdateWord(selectedCaption.id, selectedWord.id, { text: e.target.value })
                        }
                        className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-sm font-semibold text-white"
                      />
                    </label>

                    <div className="grid grid-cols-3 gap-2">
                      <label className="block">
                        <span className="text-[10px] text-slate-400">Inicio (s)</span>
                        <input
                          type="number"
                          step={0.02}
                          value={selectedWord.startSec}
                          onChange={(e) =>
                            onUpdateWord(selectedCaption.id, selectedWord.id, {
                              startSec: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1 font-mono text-xs text-white"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-slate-400">Final (s)</span>
                        <input
                          type="number"
                          step={0.02}
                          value={selectedWord.endSec}
                          onChange={(e) =>
                            onUpdateWord(selectedCaption.id, selectedWord.id, {
                              endSec: Math.max(selectedWord.startSec + 0.04, Number(e.target.value) || 0.1),
                            })
                          }
                          className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1 font-mono text-xs text-white"
                        />
                      </label>
                      <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                        <span className="block text-[10px] text-slate-400">Duración</span>
                        <span className="font-mono text-xs font-bold text-sky-300">
                          {(selectedWord.endSec - selectedWord.startSec).toFixed(2)}s
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] text-slate-400">Color palabra</span>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <input
                            type="color"
                            value={selectedWord.color ?? selectedCaption.style.color}
                            onChange={(e) =>
                              onUpdateWord(selectedCaption.id, selectedWord.id, { color: e.target.value })
                            }
                            className="h-8 w-10 cursor-pointer rounded border border-white/20 bg-transparent"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateWord(selectedCaption.id, selectedWord.id, { color: undefined })
                            }
                            className="rounded border border-white/15 px-2 py-1 text-[10px] text-slate-300 hover:bg-white/10"
                          >
                            Heredar
                          </button>
                        </div>
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-slate-400">
                          Énfasis ({selectedWord.emphasis}/3)
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={3}
                          step={1}
                          value={selectedWord.emphasis}
                          onChange={(e) => {
                            const emp = Number(e.target.value);
                            onUpdateWord(selectedCaption.id, selectedWord.id, {
                              emphasis: emp,
                              sizeScale: emp === 0 ? 1 : 1 + emp * 0.1,
                            });
                          }}
                          className="mt-2 w-full accent-amber-400"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] text-slate-400">
                          Escala ({Math.round((selectedWord.sizeScale ?? 1) * 100)}%)
                        </span>
                        <input
                          type="range"
                          min={0.65}
                          max={2.0}
                          step={0.05}
                          value={selectedWord.sizeScale ?? 1}
                          onChange={(e) =>
                            onUpdateWord(selectedCaption.id, selectedWord.id, {
                              sizeScale: Number(e.target.value),
                            })
                          }
                          className="mt-1 w-full accent-sky-400"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-slate-400">
                          Rotación ({selectedWord.rotationDeg ?? 0}°)
                        </span>
                        <input
                          type="range"
                          min={-25}
                          max={25}
                          step={1}
                          value={selectedWord.rotationDeg ?? 0}
                          onChange={(e) =>
                            onUpdateWord(selectedCaption.id, selectedWord.id, {
                              rotationDeg: Number(e.target.value),
                            })
                          }
                          className="mt-1 w-full accent-sky-400"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] text-slate-400">
                          Desplaz. X ({selectedWord.offsetX ?? 0}px)
                        </span>
                        <input
                          type="range"
                          min={-80}
                          max={80}
                          step={2}
                          value={selectedWord.offsetX ?? 0}
                          onChange={(e) =>
                            onUpdateWord(selectedCaption.id, selectedWord.id, {
                              offsetX: Number(e.target.value),
                            })
                          }
                          className="mt-1 w-full accent-sky-400"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-slate-400">
                          Desplaz. Y ({selectedWord.offsetY ?? 0}px)
                        </span>
                        <input
                          type="range"
                          min={-80}
                          max={80}
                          step={2}
                          value={selectedWord.offsetY ?? 0}
                          onChange={(e) =>
                            onUpdateWord(selectedCaption.id, selectedWord.id, {
                              offsetY: Number(e.target.value),
                            })
                          }
                          className="mt-1 w-full accent-sky-400"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] text-slate-400">Entrada (palabra)</span>
                        <select
                          value={selectedWord.entranceAnim ?? ''}
                          onChange={(e) =>
                            onUpdateWord(selectedCaption.id, selectedWord.id, {
                              entranceAnim: (e.target.value || undefined) as SubtitleEntranceAnimId | undefined,
                            })
                          }
                          className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
                        >
                          <option value="">Heredar del fragmento</option>
                          {Object.entries(ENTRANCE_ANIM_LABELS).map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-slate-400">Activa (palabra)</span>
                        <select
                          value={selectedWord.activeAnim ?? ''}
                          onChange={(e) =>
                            onUpdateWord(selectedCaption.id, selectedWord.id, {
                              activeAnim: (e.target.value || undefined) as SubtitleActiveAnimId | undefined,
                            })
                          }
                          className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
                        >
                          <option value="">Heredar del fragmento</option>
                          {Object.entries(ACTIVE_ANIM_LABELS).map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    Toca cualquier palabra en la tira superior de la línea temporal o directamente
                    sobre el video para ajustar su color, tamaño, posición o tiempos.
                  </p>
                )}
              </div>
            )}
          </>
        )}

        {/* ── TAB 2: ESTILO, 10 PRESETS, POSICIÓN ESPACIAL Y ZONAS SEGURAS ── */}
        {activeTab === 'estilo' && (
          <div className="space-y-3">
            {/* 10 Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  10 Presets Profesionales
                </h3>
                {comparePresetId && (
                  <button
                    type="button"
                    onClick={() => onSetComparePreset(null)}
                    className="text-[10px] font-semibold text-amber-300 underline"
                  >
                    Cerrar comparador
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {SUBTITLE_PRESETS.map((preset) => {
                  const isActive =
                    (selectedCaption?.presetId ?? project.activePresetId) === preset.id;
                  return (
                    <div
                      key={preset.id}
                      className={`rounded-xl border p-2 transition ${
                        isActive
                          ? 'border-sky-400/70 bg-sky-500/15'
                          : 'border-white/10 bg-slate-950/55 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: preset.swatch }}
                          />
                          <span className="truncate text-[11px] font-bold text-white">
                            {preset.code} · {preset.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            data-testid={`preset-apply-one-${preset.id}`}
                            onClick={() => onApplyPreset(preset.id, 'selected')}
                            className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-100 hover:bg-sky-400 hover:text-slate-950"
                          >
                            Fragmento
                          </button>
                          <button
                            type="button"
                            data-testid={`preset-apply-all-${preset.id}`}
                            onClick={() => onApplyPreset(preset.id, 'all')}
                            className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-sky-400 hover:text-slate-950"
                          >
                            Todo
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSetComparePreset(comparePresetId === preset.id ? null : preset.id)
                            }
                            className={`rounded px-1.5 py-0.5 pointer-coarse:min-w-9 text-[10px] font-semibold ${
                              comparePresetId === preset.id
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white/5 text-slate-400 hover:text-white'
                            }`}
                            title="Comparar estilo dividido en pantalla"
                          >
                            VS
                          </button>
                        </div>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-400 leading-snug">{preset.summary}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Typography Controls */}
            {selectedCaption && (
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    Tipografía del fragmento
                  </span>
                  <button
                    type="button"
                    onClick={() => fontFileRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-white/10"
                  >
                    <Upload className="h-3 w-3" aria-hidden="true" />
                    Importar fuente
                  </button>
                  <input
                    ref={fontFileRef}
                    type="file"
                    accept=".ttf,.otf,.woff,.woff2"
                    className="hidden"
                    onChange={handleFontFileChange}
                  />
                </div>

                <select
                  value={selectedCaption.style.fontFamily}
                  onChange={(e) =>
                    onUpdateCaption(selectedCaption.id, (c) => ({
                      ...c,
                      style: { ...c.style, fontFamily: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  {allFonts.map((f) => (
                    <option key={f.family} value={f.family}>
                      {f.label}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      Tamaño ({selectedCaption.style.fontSizePx}px)
                    </span>
                    <input
                      type="range"
                      min={20}
                      max={92}
                      value={selectedCaption.style.fontSizePx}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, fontSizePx: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-sky-400"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      Grosor ({selectedCaption.style.fontWeight})
                    </span>
                    <input
                      type="range"
                      min={400}
                      max={900}
                      step={100}
                      value={selectedCaption.style.fontWeight}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, fontWeight: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-sky-400"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateCaption(selectedCaption.id, (c) => ({
                        ...c,
                        style: { ...c.style, italic: !c.style.italic },
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold italic ${
                      selectedCaption.style.italic
                        ? 'border-sky-400 bg-sky-400/20 text-sky-200'
                        : 'border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    Cursiva
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateCaption(selectedCaption.id, (c) => ({
                        ...c,
                        style: { ...c.style, uppercase: !c.style.uppercase },
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      selectedCaption.style.uppercase
                        ? 'border-sky-400 bg-sky-400/20 text-sky-200'
                        : 'border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    MAYÚS
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateCaption(selectedCaption.id, (c) => ({
                        ...c,
                        style: { ...c.style, gradientEnabled: !c.style.gradientEnabled },
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      selectedCaption.style.gradientEnabled
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    Degradado
                  </button>
                  {(['left', 'center', 'right'] as const).map((al) => (
                    <button
                      key={al}
                      type="button"
                      onClick={() =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, align: al },
                        }))
                      }
                      className={`rounded-lg border px-2 py-1 text-[10px] font-semibold uppercase ${
                        selectedCaption.style.align === al
                          ? 'border-sky-400 bg-sky-400/20 text-sky-200'
                          : 'border-white/15 bg-white/5 text-slate-400'
                      }`}
                    >
                      {al === 'left' ? 'Izq' : al === 'center' ? 'Cen' : 'Der'}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-slate-400">Texto</span>
                    <input
                      type="color"
                      value={selectedCaption.style.color}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, color: e.target.value },
                        }))
                      }
                      className="mt-0.5 h-7 w-full cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">Activa</span>
                    <input
                      type="color"
                      value={selectedCaption.style.activeWordColor}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, activeWordColor: e.target.value },
                        }))
                      }
                      className="mt-0.5 h-7 w-full cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">Contorno</span>
                    <input
                      type="color"
                      value={selectedCaption.style.strokeColor}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, strokeColor: e.target.value },
                        }))
                      }
                      className="mt-0.5 h-7 w-full cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      Contorno ({selectedCaption.style.strokeWidthPx}px)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={12}
                      step={0.5}
                      value={selectedCaption.style.strokeWidthPx}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, strokeWidthPx: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-sky-400"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      Fondo ({Math.round(selectedCaption.style.backgroundOpacity * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedCaption.style.backgroundOpacity}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, backgroundOpacity: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-sky-400"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      Sombra ({selectedCaption.style.shadowBlurPx}px)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={34}
                      value={selectedCaption.style.shadowBlurPx}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, shadowBlurPx: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-sky-400"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      Resplandor ({selectedCaption.style.glowBlurPx}px)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      value={selectedCaption.style.glowBlurPx}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, glowBlurPx: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-sky-400"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      Espaciado ({selectedCaption.style.letterSpacingPx.toFixed(1)}px)
                    </span>
                    <input
                      type="range"
                      min={-1}
                      max={8}
                      step={0.2}
                      value={selectedCaption.style.letterSpacingPx}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, letterSpacingPx: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-sky-400"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      Opacidad ({Math.round(selectedCaption.style.opacity * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={selectedCaption.style.opacity}
                      onChange={(e) =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          style: { ...c.style, opacity: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-sky-400"
                    />
                  </label>
                </div>

                {/* Spatial Composition & Keyframes */}
                <div className="border-t border-white/10 pt-2 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    Composición espacial y fotogramas clave
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {(Object.entries(POSITION_PRESET_COORDS) as [
                      Exclude<SubtitlePositionPresetId, 'custom'>,
                      (typeof POSITION_PRESET_COORDS)['bottom_center'],
                    ][]).map(([pid, meta]) => (
                      <button
                        key={pid}
                        type="button"
                        onClick={() =>
                          onUpdateCaption(selectedCaption.id, (c) => ({
                            ...c,
                            positionPreset: pid,
                            posX: meta.posX,
                            posY: meta.posY,
                            maxWidthPct: meta.maxWidthPct,
                            style: {
                              ...c.style,
                              fontSizePx:
                                pid === 'cinematic_giant'
                                  ? Math.max(58, Math.round(c.style.fontSizePx * 1.28))
                                  : c.style.fontSizePx,
                            },
                          }))
                        }
                        className={`rounded-lg border px-2 py-1 text-left text-[10px] font-semibold ${
                          selectedCaption.positionPreset === pid
                            ? 'border-sky-400 bg-sky-400/20 text-sky-100'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {meta.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onAddKeyframeAtPlayhead(selectedCaption.id)}
                      className="rounded-lg bg-amber-400/20 border border-amber-400/40 px-2.5 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-400/30"
                    >
                      + Keyframe posición ({currentTimeSec.toFixed(1)}s)
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddTrackingPointAtPlayhead(selectedCaption.id)}
                      className="rounded-lg bg-sky-500/15 border border-sky-400/40 px-2.5 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25"
                    >
                      + Punto seguimiento ({selectedCaption.trackingPoints.length})
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Social Safe Zones */}
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                Zonas seguras para redes sociales
              </span>
              <select
                value={project.safeZone.platform}
                onChange={(e) =>
                  onUpdateSafeZone(
                    createSafeZoneConfig(e.target.value as SafeZonePlatformId, true)
                  )
                }
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                {Object.values(SAFE_ZONE_PRESETS).map((sz) => (
                  <option key={sz.platform} value={sz.platform}>
                    {sz.label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] text-slate-400">
                    Margen inf. ({project.safeZone.bottomPct}%)
                  </span>
                  <input
                    type="range"
                    min={4}
                    max={35}
                    value={project.safeZone.bottomPct}
                    onChange={(e) =>
                      onUpdateSafeZone({
                        ...project.safeZone,
                        bottomPct: Number(e.target.value),
                        bottomCtaHeightPct: Math.max(0, Number(e.target.value) - 2),
                      })
                    }
                    className="mt-1 w-full accent-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-400">
                    Barra der. ({project.safeZone.rightRailWidthPct}%)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={26}
                    value={project.safeZone.rightRailWidthPct}
                    onChange={(e) =>
                      onUpdateSafeZone({
                        ...project.safeZone,
                        rightRailWidthPct: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full accent-sky-400"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 3: MOTOR DE ANIMACIÓN TIPOGRÁFICA ── */}
        {activeTab === 'animacion' && selectedCaption && (
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
              Motor de animación tipográfica (scrub-safe)
            </h3>

            <label className="block">
              <span className="text-[10px] text-slate-400">Animación de entrada (12 tipos)</span>
              <select
                value={selectedCaption.animation.entrance}
                onChange={(e) =>
                  onUpdateCaption(selectedCaption.id, (c) => ({
                    ...c,
                    animation: {
                      ...c.animation,
                      entrance: e.target.value as SubtitleEntranceAnimId,
                    },
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                {Object.entries(ENTRANCE_ANIM_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[10px] text-slate-400">Animación durante reproducción (11 tipos)</span>
              <select
                value={selectedCaption.animation.active}
                onChange={(e) =>
                  onUpdateCaption(selectedCaption.id, (c) => ({
                    ...c,
                    animation: {
                      ...c.animation,
                      active: e.target.value as SubtitleActiveAnimId,
                    },
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                {Object.entries(ACTIVE_ANIM_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[10px] text-slate-400">Animación de salida (7 tipos)</span>
              <select
                value={selectedCaption.animation.exit}
                onChange={(e) =>
                  onUpdateCaption(selectedCaption.id, (c) => ({
                    ...c,
                    animation: {
                      ...c.animation,
                      exit: e.target.value as SubtitleExitAnimId,
                    },
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                {Object.entries(EXIT_ANIM_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] text-slate-400">Curva de interpolación</span>
                <select
                  value={selectedCaption.animation.easing}
                  onChange={(e) =>
                    onUpdateCaption(selectedCaption.id, (c) => ({
                      ...c,
                      animation: { ...c.animation, easing: e.target.value as SubtitleEasingId },
                    }))
                  }
                  className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
                >
                  <option value="ease_out">Ease Out</option>
                  <option value="ease_in_out">Ease In-Out</option>
                  <option value="back_out">Back Out (Impacto)</option>
                  <option value="elastic_out">Elastic Out</option>
                  <option value="bounce_out">Bounce Out</option>
                  <option value="linear">Lineal</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">Dirección</span>
                <select
                  value={selectedCaption.animation.direction}
                  onChange={(e) =>
                    onUpdateCaption(selectedCaption.id, (c) => ({
                      ...c,
                      animation: {
                        ...c.animation,
                        direction: e.target.value as SubtitleDirectionId,
                      },
                    }))
                  }
                  className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
                >
                  <option value="up">Hacia arriba</option>
                  <option value="down">Hacia abajo</option>
                  <option value="left">Desde izquierda</option>
                  <option value="right">Desde derecha</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] text-slate-400">
                  Duración entrada ({selectedCaption.animation.entranceDurationSec.toFixed(2)}s)
                </span>
                <input
                  type="range"
                  min={0.06}
                  max={0.8}
                  step={0.02}
                  value={selectedCaption.animation.entranceDurationSec}
                  onChange={(e) =>
                    onUpdateCaption(selectedCaption.id, (c) => ({
                      ...c,
                      animation: { ...c.animation, entranceDurationSec: Number(e.target.value) },
                    }))
                  }
                  className="mt-1 w-full accent-sky-400"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">
                  Velocidad ({selectedCaption.animation.speed.toFixed(2)}×)
                </span>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.05}
                  value={selectedCaption.animation.speed}
                  onChange={(e) =>
                    onUpdateCaption(selectedCaption.id, (c) => ({
                      ...c,
                      animation: { ...c.animation, speed: Number(e.target.value) },
                    }))
                  }
                  className="mt-1 w-full accent-sky-400"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">
                  Intensidad ({Math.round(selectedCaption.animation.intensity * 100)}%)
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={1.5}
                  step={0.05}
                  value={selectedCaption.animation.intensity}
                  onChange={(e) =>
                    onUpdateCaption(selectedCaption.id, (c) => ({
                      ...c,
                      animation: { ...c.animation, intensity: Number(e.target.value) },
                    }))
                  }
                  className="mt-1 w-full accent-sky-400"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">
                  Amplitud ({selectedCaption.animation.amplitude}px)
                </span>
                <input
                  type="range"
                  min={2}
                  max={28}
                  step={1}
                  value={selectedCaption.animation.amplitude}
                  onChange={(e) =>
                    onUpdateCaption(selectedCaption.id, (c) => ({
                      ...c,
                      animation: { ...c.animation, amplitude: Number(e.target.value) },
                    }))
                  }
                  className="mt-1 w-full accent-sky-400"
                />
              </label>
            </div>
          </div>
        )}

        {/* ── TAB 4: PERSONAJES, PENSAMIENTOS INTERNOS Y DETECCIÓN DE PALABRAS ── */}
        {activeTab === 'personajes' && (
          <div className="space-y-3">
            {selectedCaption && (
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  Hablante del fragmento actual
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {project.speakers.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() =>
                        onUpdateCaption(selectedCaption.id, (c) => ({
                          ...c,
                          speakerId: sp.id,
                          style: {
                            ...c.style,
                            color: c.isInternalThought ? sp.thoughtColor : sp.color,
                            fontFamily: sp.fontFamily,
                          },
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                        selectedCaption.speakerId === sp.id
                          ? 'border-sky-400 bg-sky-500/20 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: sp.color }}
                      />
                      {sp.name}
                    </button>
                  ))}
                </div>

                <label className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 cursor-pointer">
                  <div>
                    <span className="block text-[11px] font-semibold text-white">
                      Pensamiento interno (no audible)
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Sube la posición y aplica cursiva sutil diferenciada del diálogo.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={selectedCaption.isInternalThought}
                    onChange={(e) => {
                      const thought = e.target.checked;
                      const sp = project.speakers.find((s) => s.id === selectedCaption.speakerId);
                      onUpdateCaption(selectedCaption.id, (c) => ({
                        ...c,
                        isInternalThought: thought,
                        posY: thought ? (sp?.thoughtPosY ?? 0.6) : (sp?.posY ?? 0.78),
                        style: {
                          ...c.style,
                          italic: thought ? true : false,
                          opacity: thought ? 0.86 : 1,
                        },
                      }));
                    }}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>
              </div>
            )}

            {/* Speaker Palette Editor */}
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                Estilos por personaje
              </span>
              <div className="space-y-1.5">
                {project.speakers.map((sp) => (
                  <div
                    key={sp.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5"
                  >
                    <span className="text-[11px] font-semibold text-slate-100">{sp.name}</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={sp.color}
                        onChange={(e) => onUpdateSpeaker(sp.id, { color: e.target.value })}
                        className="h-6 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                      />
                      <span className="font-mono text-[10px] text-slate-400">
                        Y:{Math.round(sp.posY * 100)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Keyword Detection & Custom Lists */}
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Detección de palabras importantes
                </span>
                <button
                  type="button"
                  onClick={onApplyKeywordRules}
                  className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950 hover:bg-amber-300"
                >
                  Aplicar reglas
                </button>
              </div>
              <div className="space-y-1">
                {project.keywordRules.map((rule) => (
                  <label
                    key={rule.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={() => onToggleKeywordRule(rule.id)}
                        className="h-3.5 w-3.5 accent-amber-400"
                      />
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: rule.color }}
                      />
                      <span className="truncate text-[11px] font-medium text-slate-200">
                        {rule.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-[9px] text-slate-400">
                      {rule.patterns.length} patrones
                    </span>
                  </label>
                ))}
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  placeholder="Ej: IMPERIO ROMANO, CEREBRO..."
                  value={newRulePattern}
                  onChange={(e) => setNewRulePattern(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
                />
                <input
                  type="color"
                  value={newRuleColor}
                  onChange={(e) => setNewRuleColor(e.target.value)}
                  className="h-8 w-8 shrink-0 cursor-pointer rounded border border-white/15 bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newRulePattern.trim();
                    if (!clean) return;
                    const patterns = clean
                      .split(',')
                      .map((p) => p.trim())
                      .filter(Boolean);
                    onAddKeywordRule({
                      name: `Lista: ${patterns[0]}`,
                      category: 'custom',
                      enabled: true,
                      matchMode: patterns.some((p) => p.includes(' ')) ? 'phrase' : 'word',
                      patterns,
                      color: newRuleColor,
                      sizeScale: 1.24,
                      entranceAnim: 'pop',
                      emphasis: 3,
                    });
                    setNewRulePattern('');
                  }}
                  className="inline-flex h-8 shrink-0 items-center rounded-lg bg-sky-400 px-2 text-slate-950 font-bold"
                  aria-label="Añadir regla personalizada"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 5: DIRECTOR INTELIGENTE DE SUBTÍTULOS ── */}
        {activeTab === 'director' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-sky-400/30 bg-slate-950/70 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Wand2 className="h-4 w-4 text-sky-300" aria-hidden="true" />
                <h3 className="text-xs font-bold text-white">Director Inteligente de Subtítulos</h3>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Escribe una indicación creativa en español. El motor determinista previsualiza los
                cambios reales sobre el proyecto antes de aplicarlos y permite deshacerlos.
              </p>

              <textarea
                rows={3}
                data-testid="director-instruction-input"
                placeholder="Ej: Resalta las palabras científicas en amarillo..."
                value={directorInput}
                onChange={(e) => setDirectorInput(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 p-2.5 text-xs text-white placeholder:text-slate-500"
              />

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  data-testid="director-preview-btn"
                  onClick={() => setDirectorPreview(onPreviewDirectorCommand(directorInput))}
                  className="flex-1 rounded-xl bg-sky-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
                >
                  Previsualizar cambios
                </button>
                <button
                  type="button"
                  onClick={onUndo}
                  className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                >
                  Deshacer
                </button>
              </div>

              {directorPreview && (
                <div
                  data-testid="director-preview-result"
                  className={`rounded-xl border p-2.5 space-y-2 ${
                    directorPreview.understood
                      ? 'border-emerald-400/40 bg-emerald-500/10'
                      : 'border-amber-400/40 bg-amber-500/10'
                  }`}
                >
                  <p className="text-[11px] font-medium text-white">{directorPreview.summary}</p>
                  {directorPreview.understood && (
                    <button
                      type="button"
                      data-testid="director-apply-btn"
                      onClick={() => {
                        onApplyDirectorResult(directorPreview);
                        setDirectorPreview(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-300"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Aplicar cambios al proyecto
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1 pt-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Instrucciones rápidas
                </span>
                <div className="flex flex-col gap-1">
                  {DIRECTOR_EXAMPLE_COMMANDS.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => {
                        setDirectorInput(cmd);
                        setDirectorPreview(onPreviewDirectorCommand(cmd));
                      }}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-left text-[11px] text-slate-200 hover:border-sky-400/50 hover:bg-sky-500/10"
                    >
                      «{cmd}»
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 6: RECONOCIMIENTO DE VOZ, IMPORTACIÓN Y SUBTÍTULOS MANUALES ── */}
        {activeTab === 'transcripcion' && (
          <div className="space-y-3">
            {/* A. Reconocimiento local */}
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                A. Reconocimiento local (bajo demanda · 0 MB en ZIP)
              </span>
              <select
                value={selectedLocalModel}
                onChange={(e) => {
                  setSelectedLocalModel(e.target.value);
                  setLocalModelNotice(null);
                }}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
              >
                {ON_DEMAND_LOCAL_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.approxDownloadMb > 0 ? `(${m.approxDownloadMb} MB)` : ''}
                  </option>
                ))}
              </select>
              {selectedLocalModel === 'web_speech_native' ? (
                <button
                  type="button"
                  onClick={onToggleDictation}
                  className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    isDictating
                      ? 'bg-rose-500 text-white'
                      : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                  }`}
                >
                  {isDictating ? (
                    <>
                      <MicOff className="h-4 w-4" aria-hidden="true" />
                      Detener dictado local
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      Iniciar dictado local (Web Speech)
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setLocalModelNotice(
                      'Los pesos Whisper ONNX/WASM no se incluyen en el ZIP principal para mantener la app ligera. En iPhone 11 se recomienda usar Dictado Web Speech, importar SRT/JSON de Whisper/Gemini o sincronización manual.'
                    )
                  }
                  className="w-full rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                >
                  Consultar requisitos de descarga bajo demanda
                </button>
              )}
              {interimDictation && (
                <p className="rounded bg-sky-500/10 px-2 py-1 text-[11px] text-sky-200">
                  Capturando: {interimDictation}
                </p>
              )}
              {localModelNotice && (
                <p className="text-[10px] text-amber-200 leading-relaxed">{localModelNotice}</p>
              )}
              <p className="text-[10px] text-slate-400">
                Web Speech: {transcriptionCaps.hasWebSpeechApi ? 'Disponible' : 'No soportado'} ·
                WebGPU: {transcriptionCaps.hasWebGpu ? 'Sí' : 'No'} · WASM:{' '}
                {transcriptionCaps.hasWasmSimd ? 'Sí' : 'No'}
              </p>
            </div>

            {/* B. Reconocimiento mediante API (Credenciales protegidas + aviso de costo) */}
            <div className="rounded-xl border border-amber-400/25 bg-amber-950/20 p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  B. Proveedores API externos (aviso de costos y seguridad)
                </span>
              </div>
              <p className="text-[10px] text-slate-300 leading-relaxed">
                Las credenciales nunca se almacenan ni se solicitan en el navegador. Para usar
                transcripción externa (Gemini / Whisper API), configura la ruta segura del servidor
                en <code className="text-sky-300">.env</code>. Los servicios externos pueden generar
                costos por minuto de audio procesado.
              </p>
            </div>

            {/* C. Importación de transcripciones */}
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                C. Importar SRT, VTT, ASS, TXT o JSON (Gemini / Whisper)
              </span>
              <button
                type="button"
                onClick={() => transcriptFileRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Cargar archivo de subtítulos (.SRT/.VTT/.ASS/.TXT/.JSON)
              </button>
              <input
                ref={transcriptFileRef}
                type="file"
                accept=".srt,.vtt,.ass,.ssa,.txt,.json"
                className="hidden"
                onChange={handleTranscriptFileChange}
              />
              <textarea
                rows={3}
                placeholder="O pega aquí SRT, VTT, TXT o JSON de Whisper/Gemini con tiempos por palabra..."
                value={pasteTranscript}
                onChange={(e) => setPasteTranscript(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-slate-900 p-2 text-[11px] text-white"
              />
              <button
                type="button"
                disabled={!pasteTranscript.trim()}
                onClick={() => {
                  onImportTranscriptText(pasteTranscript, 'pasted.txt');
                  setPasteTranscript('');
                }}
                className="w-full rounded-lg bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 disabled:opacity-40"
              >
                Importar texto pegado
              </button>
            </div>

            {/* D. Subtítulos manuales sin IA */}
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                D. Subtítulos manuales (100% sin IA ni red)
              </span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Escribe frase en el cabezal actual..."
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!manualText.trim()) return;
                    onAddManualCaption(manualText.trim());
                    setManualText('');
                  }}
                  className="rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  Añadir
                </button>
              </div>
              <button
                type="button"
                disabled={!selectedWord}
                onClick={onMarkWordBoundaryNow}
                className="w-full rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
              >
                Sincronizar palabra seleccionada al cabezal ({currentTimeSec.toFixed(2)}s)
              </button>
            </div>
          </div>
        )}

        {/* ── TAB 7: EXPORTACIÓN PROFESIONAL Y RECUPERACIÓN ── */}
        {activeTab === 'exportar' && (
          <div className="space-y-3">
            {/* Capabilities */}
            <div className="rounded-xl border border-sky-400/25 bg-slate-950/70 p-2.5 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                Capacidades reales de este navegador
              </span>
              <p className="text-[11px] text-slate-200 leading-snug">{exportCaps.summary}</p>
              <p className="text-[10px] text-slate-400">
                Canvas Stream: {exportCaps.hasCanvasCaptureStream ? 'Sí' : 'No'} · MediaRecorder:{' '}
                {exportCaps.hasMediaRecorder ? 'Sí' : 'No'} · WebCodecs:{' '}
                {exportCaps.hasWebCodecs ? 'Sí' : 'No'}
              </p>
            </div>

            {/* Video Exports */}
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-white">
                Video completo y capas independientes
              </span>
              <button
                type="button"
                data-testid="export-subtitled-video-btn"
                disabled={exporting}
                onClick={() => onExportVideo('composite', false)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-400 px-3.5 py-2.5 text-xs font-bold text-slate-950 shadow-lg hover:bg-sky-300 disabled:opacity-50"
              >
                <Film className="h-4 w-4" aria-hidden="true" />
                Exportar video con subtítulos ({project.resolutionWidth}×{project.resolutionHeight})
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => onExportVideo('composite', true)}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40"
                >
                  Exportar segmento (iPhone)
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={onExportTransparentPng}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  PNG transparente
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={project.chromaKeyColor}
                  onChange={(e) => onChangeChromaKeyColor(e.target.value)}
                  className="h-8 w-10 shrink-0 cursor-pointer rounded border border-white/15 bg-transparent"
                  title="Color de fondo Chroma Key"
                />
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => onExportVideo('chroma_key', false)}
                  className="flex-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                >
                  Exportar sobre fondo Chroma Key
                </button>
              </div>

              {exporting && exportProgress && (
                <div className="space-y-1.5 rounded-lg border border-sky-400/30 bg-sky-950/40 p-2">
                  <div className="flex items-center justify-between text-[10px] text-sky-200">
                    <span>{exportProgress.message}</span>
                    <button
                      type="button"
                      onClick={onCancelExport}
                      className="font-bold text-rose-300 underline"
                    >
                      Cancelar
                    </button>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-sky-400 transition-all"
                      style={{ width: `${Math.round(exportProgress.ratio * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {exportError && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-950/40 p-2 text-[11px] text-rose-200">
                  {exportError}
                </p>
              )}
              {onExportWithoutAudio && (
                <button
                  type="button"
                  onClick={onExportWithoutAudio}
                  data-testid="subtitle-export-without-audio"
                  className="w-full rounded-lg border border-amber-400/50 bg-amber-950/30 px-3 py-1.5 text-[11px] font-semibold text-amber-200"
                >
                  Exportar sin audio (elección explícita; el video no tendrá sonido)
                </button>
              )}

              {exportResult && (
                <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/30 p-2.5 space-y-1.5">
                  <p className="text-[11px] font-bold text-emerald-200">
                    Listo: {exportResult.fileName} ({exportResult.width}×{exportResult.height} ·{' '}
                    {exportResult.durationSec}s · Audio:{' '}
                    {exportResult.preservedAudio ? 'conservado' : 'sin pista de audio'})
                  </p>
                  {exportResult.audioWarning && (
                    <p className="text-[11px] text-amber-200">{exportResult.audioWarning}</p>
                  )}
                  <a
                    href={exportResult.url}
                    download={exportResult.fileName}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-[11px] font-bold text-slate-950"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Descargar .{exportResult.containerExt.toUpperCase()}
                  </a>
                  {exportResult.ffmpegConvertHint && (
                    <div className="space-y-0.5 pt-1">
                      <span className="text-[10px] text-slate-400">
                        Conversión exacta a MP4 H.264/AAC con FFmpeg:
                      </span>
                      <code className="block break-all rounded bg-slate-950 p-1.5 font-mono text-[9px] text-sky-200">
                        {exportResult.ffmpegConvertHint}
                      </code>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Subtitle Files Export */}
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                Exportar archivos de subtítulos
              </span>
              <p className="text-[10px] text-amber-200/90 leading-snug">
                Nota: Los formatos SRT y VTT conservan texto y tiempos, pero no guardan animaciones
                personalizadas, degradados ni efectos tipográficos (usa ASS o video renderizado para
                conservar estilos).
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['srt', 'vtt', 'ass', 'txt', 'json'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    data-testid={`export-fmt-${fmt}`}
                    onClick={() => onExportSubtitleFormat(fmt)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-[11px] font-bold uppercase text-slate-100 hover:bg-sky-400 hover:text-slate-950"
                  >
                    <FileText className="h-3 w-3" aria-hidden="true" />.{fmt}
                  </button>
                ))}
              </div>
            </div>

            {/* Versioned Project Format */}
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                Proyecto editable (.animaSubtitle.json)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="export-project-json-btn"
                  onClick={() => onExportSubtitleFormat('project')}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-white/20"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  Guardar .animaSubtitle.json
                </button>
                <button
                  type="button"
                  onClick={() => projectFileRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                >
                  <Upload className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  Abrir proyecto
                </button>
                <input
                  ref={projectFileRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleProjectFileChange}
                />
              </div>
              {hasAutosave && (
                <button
                  type="button"
                  onClick={onRestoreAutosave}
                  className="w-full rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
                >
                  Recuperar último proyecto guardado automáticamente
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
