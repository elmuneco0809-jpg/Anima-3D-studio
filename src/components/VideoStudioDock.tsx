import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Copy,
  Download,
  Film,
  Grid3x3,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Video,
  Volume2,
} from 'lucide-react';
import { ANATOMY_DEMOS } from '../../assets/anatomy';
import type { AnimaActionId } from '../../assets/characters';
import {
  CROWD_PRESETS,
  HISTORICAL_ANIMATIONS,
  HISTORICAL_ARCHETYPES,
} from '../../assets/civilizations';
import { VETERINARY_DEMOS } from '../../assets/veterinary';
import {
  FACIAL_EXPRESSION_PRESETS,
  type FacialExpressionId,
} from '../character/pedroFaceRig';
import { PEDRO_POSES, type PedroPoseId } from '../character/pedroPose';
import {
  VIDEO_ANIMAL_SUBMODES,
  VIDEO_COMPANION_ACTIONS,
  VIDEO_COMPARATIVE_PRESETS,
  VIDEO_MOTION_PRESETS,
  VIDEO_STAGES,
  VIDEO_STAGE_GROUPS,
  VIDEO_TEMPLATES,
  formatTimecode,
  getShotTimeRange,
  getTotalTimelineDuration,
  getVideoStageMeta,
  isAnatomyVideoStage,
  type VideoAnimalSubMode,
  type VideoAspectRatioId,
  type VideoComparativePresetId,
  type VideoEasingId,
  type VideoMotionPresetId,
  type VideoOverlayStyle,
  type VideoProject,
  type VideoResolutionId,
  type VideoShot,
  type VideoShotOverlay,
  type VideoShotStageContext,
  type VideoStageId,
  type VideoTemplateId,
  type VideoTransitionId,
} from '../video/videoTimeline';
import CollapsibleDockShell from './CollapsibleDockShell';

type VideoTabId = 'tomas' | 'textos' | 'camara' | 'audio' | 'exportar';

const CREATURE_VIDEO_SPECIES: readonly { id: string; label: string }[] = [
  { id: 'actual', label: 'Usar criatura activa del taller' },
  { id: 'entidad_sombras', label: 'Entidad de Sombras' },
  { id: 'acechador_bosque', label: 'Acechador del Bosque' },
  { id: 'criatura_sin_rostro', label: 'Criatura Sin Rostro' },
  { id: 'zombi_clasico', label: 'Zombi Clásico' },
  { id: 'esqueleto_humano', label: 'Esqueleto Humano' },
  { id: 'hombre_lobo', label: 'Hombre Lobo' },
  { id: 'fantasma', label: 'Fantasma Espectral' },
  { id: 'extraterrestre_humanoide', label: 'Extraterrestre Humanoide' },
];

const CREATURE_VIDEO_STAGES: readonly { id: string; label: string }[] = [
  { id: 'actual', label: 'Usar entorno activo' },
  { id: 'estudio', label: 'Estudio claro' },
  { id: 'bosque_nocturno', label: 'Bosque nocturno' },
  { id: 'habitacion_abandonada', label: 'Habitación abandonada' },
  { id: 'pasillo_laboratorio', label: 'Pasillo de laboratorio' },
];

const CREATURE_VIDEO_ANIMS: readonly { id: string; label: string }[] = [
  { id: 'actual', label: 'Usar animación activa' },
  { id: 'acechar', label: 'Acechar' },
  { id: 'caminar_lento', label: 'Caminar lento' },
  { id: 'correr', label: 'Correr' },
  { id: 'rugir', label: 'Rugir' },
  { id: 'postura_amenazante', label: 'Postura amenazante' },
  { id: 'contorsionarse', label: 'Contorsionarse' },
  { id: 'aparecer', label: 'Aparecer' },
];

export interface VideoStudioDockProps {
  project: VideoProject;
  selectedShotIndex: number;
  playheadSec: number;
  isPlaying: boolean;
  isExporting: boolean;
  exportError: string | null;
  /** INF3.0: la exportación se detuvo porque el audio obligatorio falló; permite elegir «Exportar sin audio». */
  exportAudioBlocked?: boolean;
  onExportWithoutAudio?: () => void;
  statusMessage: { type: 'success' | 'error'; text: string } | null;
  // Shared audio clip from Cara y voz
  audioLabel: string | null;
  audioDuration: number;
  audioLoading: boolean;
  // Collapsible shell state
  isCompact: boolean;
  isLandscapeCompact?: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  // Stage, template & sequence actions
  onSelectShotStage: (index: number, stage: VideoStageId) => void;
  onLoadTemplate: (templateId: VideoTemplateId) => void;
  onSelectShot: (index: number) => void;
  onAddShot: () => void;
  onDuplicateShot: (index: number) => void;
  onMoveShot: (index: number, delta: -1 | 1) => void;
  onDeleteShot: (index: number) => void;
  onUpdateShot: (index: number, patch: Partial<VideoShot>) => void;
  // Camera capture & preview
  onCaptureShotStart: (index: number) => void;
  onCaptureShotEnd: (index: number) => void;
  onPreviewShotStart: (index: number) => void;
  onPreviewShotEnd: (index: number) => void;
  onApplyMotionPreset: (index: number, preset: VideoMotionPresetId) => void;
  // Playback
  onTogglePlay: () => void;
  onRewind: () => void;
  onScrub: (timeSec: number) => void;
  // Audio controls
  onUploadAudioFile: (file: File) => void;
  onLoadDemoAudio: () => void;
  onLoadProceduralSoundtrack: () => void;
  onUpdateAudioSettings: (patch: Partial<VideoProject['audio']>) => void;
  // Export & project IO
  onSelectAspectRatio: (ratio: VideoAspectRatioId) => void;
  onSelectResolution: (res: VideoResolutionId) => void;
  onToggleSafeGrid: () => void;
  onStartExport: () => void;
  onExportScriptJson: () => void;
  onImportScriptJson: (file: File) => void;
}

const TABS: readonly { id: VideoTabId; label: string }[] = [
  { id: 'tomas', label: 'Tomas' },
  { id: 'textos', label: 'Textos' },
  { id: 'camara', label: 'Cámara' },
  { id: 'audio', label: 'Audio' },
  { id: 'exportar', label: 'Exportar' },
];

export default function VideoStudioDock({
  project,
  selectedShotIndex,
  playheadSec,
  isPlaying,
  isExporting,
  exportError,
  exportAudioBlocked = false,
  onExportWithoutAudio,
  statusMessage,
  audioLabel,
  audioDuration,
  audioLoading,
  isCompact,
  isLandscapeCompact,
  expanded,
  onToggleExpanded,
  onSelectShotStage,
  onLoadTemplate,
  onSelectShot,
  onAddShot,
  onDuplicateShot,
  onMoveShot,
  onDeleteShot,
  onUpdateShot,
  onCaptureShotStart,
  onCaptureShotEnd,
  onPreviewShotStart,
  onPreviewShotEnd,
  onApplyMotionPreset,
  onTogglePlay,
  onRewind,
  onScrub,
  onUploadAudioFile,
  onLoadDemoAudio,
  onLoadProceduralSoundtrack,
  onUpdateAudioSettings,
  onSelectAspectRatio,
  onSelectResolution,
  onToggleSafeGrid,
  onStartExport,
  onExportScriptJson,
  onImportScriptJson,
}: VideoStudioDockProps) {
  const [activeTab, setActiveTab] = useState<VideoTabId>('tomas');
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const safeIndex = Math.max(0, Math.min(project.shots.length - 1, selectedShotIndex));
  const activeShot = project.shots[safeIndex] ?? project.shots[0];
  const totalSec = getTotalTimelineDuration(project.shots);

  const handleAudioChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onUploadAudioFile(file);
  };

  const handleJsonChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onImportScriptJson(file);
  };

  const updateStageContext = (patch: Partial<VideoShotStageContext>) => {
    if (!activeShot) return;
    const nextCtx: VideoShotStageContext = {
      ...(activeShot.stageContext ?? {}),
      ...patch,
    };
    onUpdateShot(safeIndex, { stageContext: nextCtx });
  };

  const updateOverlay = (patch: Partial<VideoShotOverlay>) => {
    if (!activeShot) return;
    onUpdateShot(safeIndex, {
      overlay: {
        ...activeShot.overlay,
        ...patch,
      },
    });
  };

  const activeStageMeta = getVideoStageMeta(activeShot?.stage ?? project.stage);
  const shotIsAnatomy = isAnatomyVideoStage(activeShot?.stage ?? project.stage);
  const shotIsCivilization =
    activeShot?.stage === 'constantinopla' ||
    activeShot?.stage === 'foro_romano' ||
    activeShot?.stage === 'campamento_legiones' ||
    activeShot?.stage === 'construccion_historica' ||
    activeShot?.stage === 'bano_moderno' ||
    activeShot?.stage === 'puerto_comercial';
  const shotHasPedro =
    activeShot?.stage === 'pedro' ||
    activeShot?.stage === 'casa' ||
    activeShot?.stage === 'ultimo_tren';
  const shotHasCompanion =
    activeShot?.stage === 'personajes' ||
    activeShot?.stage === 'creador' ||
    activeShot?.stage === 'casa';

  return (
    <CollapsibleDockShell
      ariaLabel="Estudio de Video"
      isCompact={isCompact}
      isLandscapeCompact={isLandscapeCompact}
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
      maxWidthClass="max-w-3xl"
      summaryTitle="Estudio de Video"
      summaryMeta={`${activeStageMeta.shortLabel} · ${project.aspectRatio} · ${formatTimecode(totalSec)} · ${project.shots.length} tomas`}
      quickActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={isExporting}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
            aria-label={isPlaying ? 'Pausar secuencia' : 'Reproducir secuencia'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isPlaying ? 'Pausar' : 'Reproducir'}</span>
          </button>
          <button
            type="button"
            onClick={onStartExport}
            disabled={isExporting}
            className="min-h-[36px] inline-flex items-center justify-center gap-1 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Exportar</span>
          </button>
        </div>
      }
    >
      <div className="space-y-3" data-testid="video-studio-dock">
        {/* Hidden file inputs */}
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg"
          onChange={handleAudioChange}
          className="hidden"
        />
        <input
          ref={jsonInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleJsonChange}
          className="hidden"
        />

        {/* Always-visible Timeline Transport & Proportional Multi-World Shot Bar */}
        <div className="space-y-2 pb-2 border-b border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePlay}
                disabled={isExporting}
                data-testid="video-play-toggle"
                className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pausar' : 'Reproducir'}</span>
              </button>
              <button
                type="button"
                onClick={onRewind}
                disabled={isExporting}
                aria-label="Ir al inicio"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
              <span>{formatTimecode(playheadSec)}</span>
              <span className="text-slate-400"> / </span>
              <span className="text-slate-500">{formatTimecode(totalSec)}</span>
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 shrink-0">
              {(['16:9', '9:16'] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  data-testid={`video-ratio-${ratio}`}
                  onClick={() => onSelectAspectRatio(ratio)}
                  className={`min-h-[32px] px-2.5 rounded-md text-xs font-mono tabular-nums font-medium transition-colors whitespace-nowrap ${
                    project.aspectRatio === ratio
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          {/* Proportional Shot Strip (shows shot index, world stage & duration) */}
          <div className="flex items-stretch gap-1 w-full overflow-x-auto">
            {project.shots.map((shot, idx) => {
              const range = getShotTimeRange(project.shots, idx);
              const pct = totalSec > 0 ? (shot.durationSec / totalSec) * 100 : 100;
              const isSelected = idx === safeIndex;
              const isCurrentPlayhead =
                playheadSec >= range.startSec &&
                (playheadSec < range.endSec || idx === project.shots.length - 1);
              const meta = getVideoStageMeta(shot.stage);
              return (
                <button
                  key={shot.id}
                  type="button"
                  data-testid={`video-shot-btn-${idx}`}
                  onClick={() => {
                    const prevShot = idx > 0 ? project.shots[idx - 1] : null;
                    const safeStart =
                      prevShot && prevShot.transition === 'fundido'
                        ? Math.min(range.startSec + 0.55, (range.startSec + range.endSec) * 0.5)
                        : range.startSec;
                    onSelectShot(idx);
                    onScrub(safeStart);
                  }}
                  style={{ flexBasis: `${pct}%` }}
                  className={`min-h-[40px] min-w-[66px] px-2 py-1 rounded-lg text-left transition-colors overflow-hidden border ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : isCurrentPlayhead
                        ? 'bg-slate-100 text-slate-900 border-slate-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-semibold leading-tight">
                    <span className="truncate">T{idx + 1}</span>
                    <span className="font-mono tabular-nums opacity-75 shrink-0">
                      {shot.durationSec.toFixed(1)}s
                    </span>
                  </div>
                  <div className="text-[10px] opacity-80 truncate leading-tight mt-0.5">
                    {meta.shortLabel}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Draggable Timeline Scrubber */}
          <input
            type="range"
            min={0}
            max={Math.max(0.5, totalSec)}
            step={0.05}
            value={Math.min(totalSec, playheadSec)}
            onChange={(e) => onScrub(Number(e.target.value))}
            aria-label="Línea de tiempo"
            className="w-full h-2 accent-slate-900 cursor-pointer"
          />
        </div>

        {/* 5 Single-line Studio Tabs */}
        <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`video-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] px-1 rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Feedback / error line */}
        {(exportError || statusMessage) && (
          <p
            role="status"
            className={`text-xs px-3 py-2 rounded-lg border ${
              exportError || statusMessage?.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {exportError || statusMessage?.text}
          </p>
        )}
        {exportAudioBlocked && onExportWithoutAudio && !isExporting && (
          <button
            type="button"
            onClick={onExportWithoutAudio}
            className="w-full text-xs font-semibold px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
          >
            Exportar sin audio (elección explícita; el video no tendrá sonido)
          </button>
        )}

        {/* TAB 1: TOMAS (Plantillas + Mundo libre por toma + Contexto) */}
        {activeTab === 'tomas' && activeShot && (
          <div className="space-y-2.5">
            {/* Production templates strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0">
                Plantillas:
              </span>
              {VIDEO_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  data-testid={`video-template-${tpl.id}`}
                  title={tpl.description}
                  onClick={() => onLoadTemplate(tpl.id)}
                  className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    tpl.featured
                      ? 'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-700 hover:text-white hover:border-rose-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900'
                  }`}
                >
                  {tpl.shortLabel}
                </button>
              ))}
            </div>

            {/* Shot name + reorder/CRUD buttons */}
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
              <input
                type="text"
                value={activeShot.label}
                maxLength={50}
                onChange={(e) => onUpdateShot(safeIndex, { label: e.target.value })}
                aria-label="Nombre de la toma"
                className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-400"
              />
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onAddShot}
                  title="Añadir nueva toma"
                  aria-label="Añadir nueva toma"
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateShot(safeIndex)}
                  title="Duplicar toma"
                  aria-label="Duplicar toma"
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveShot(safeIndex, -1)}
                  disabled={safeIndex === 0}
                  title="Mover toma antes"
                  aria-label="Mover toma antes"
                  className="min-h-[40px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-35"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveShot(safeIndex, 1)}
                  disabled={safeIndex === project.shots.length - 1}
                  title="Mover toma después"
                  aria-label="Mover toma después"
                  className="min-h-[40px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-35"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteShot(safeIndex)}
                  disabled={project.shots.length <= 1}
                  title="Eliminar toma"
                  aria-label="Eliminar toma"
                  className="min-h-[40px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-35"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Per-shot 3D World selector + Duration + Transition */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs text-slate-600">Mundo 3D de esta toma</span>
                <select
                  data-testid="video-shot-stage-select"
                  value={activeShot.stage}
                  onChange={(e) => onSelectShotStage(safeIndex, e.target.value as VideoStageId)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900"
                >
                  {VIDEO_STAGE_GROUPS.map((grp) => (
                    <optgroup key={grp.id} label={grp.label}>
                      {VIDEO_STAGES.filter((s) => s.group === grp.id).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Duración</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {activeShot.durationSec.toFixed(1)} s
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={0.5}
                  value={activeShot.durationSec}
                  onChange={(e) =>
                    onUpdateShot(safeIndex, { durationSec: Number(e.target.value) })
                  }
                  className="w-full accent-slate-900 mt-2"
                />
              </label>

              <div className="space-y-1">
                <span className="block text-xs text-slate-600">Transición al salir</span>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-100">
                  {(
                    [
                      { id: 'corte', label: 'Corte' },
                      { id: 'fundido', label: 'Fundido' },
                    ] as const
                  ).map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() =>
                        onUpdateShot(safeIndex, { transition: tr.id as VideoTransitionId })
                      }
                      className={`min-h-[34px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        activeShot.transition === tr.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tr.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Contextual Controls for the active shot's 3D World */}
            {(shotHasPedro || shotHasCompanion) && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {shotHasPedro && (
                  <>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-600">Pose de Pedro</span>
                      <select
                        value={activeShot.pedroPose}
                        onChange={(e) =>
                          onUpdateShot(safeIndex, { pedroPose: e.target.value as PedroPoseId })
                        }
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                      >
                        {PEDRO_POSES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs text-slate-600">Expresión de Pedro</span>
                      <select
                        value={activeShot.pedroExpression}
                        onChange={(e) =>
                          onUpdateShot(safeIndex, {
                            pedroExpression: e.target.value as FacialExpressionId,
                          })
                        }
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                      >
                        {Object.values(FACIAL_EXPRESSION_PRESETS).map((exp) => (
                          <option key={exp.id} value={exp.id}>
                            {exp.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}

                {shotHasCompanion && (
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-600">Acción personaje</span>
                    <select
                      value={activeShot.companionAction}
                      onChange={(e) =>
                        onUpdateShot(safeIndex, {
                          companionAction: e.target.value as AnimaActionId,
                        })
                      }
                      className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                    >
                      {VIDEO_COMPANION_ACTIONS.map((act) => (
                        <option key={act.id} value={act.id}>
                          {act.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            {activeShot.stage === 'anatomia_humana' && (
              <label className="block space-y-1">
                <span className="text-xs text-slate-600">
                  Configuración de Anatomía Humana para esta toma
                </span>
                <select
                  data-testid="video-anatomy-demo-select"
                  value={activeShot.stageContext?.anatomyDemoId ?? 'actual'}
                  onChange={(e) => updateStageContext({ anatomyDemoId: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                >
                  <option value="actual">Usar estado actual del laboratorio humano</option>
                  {ANATOMY_DEMOS.map((demo) => (
                    <option key={demo.id} value={demo.id}>
                      {demo.title} — {demo.subtitle}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {activeShot.stage === 'anatomia_veterinaria' && (
              <label className="block space-y-1">
                <span className="text-xs text-slate-600">
                  Demostración Veterinaria para esta toma
                </span>
                <select
                  data-testid="video-vet-demo-select"
                  value={activeShot.stageContext?.vetDemoId ?? 'actual'}
                  onChange={(e) => updateStageContext({ vetDemoId: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                >
                  <option value="actual">Usar especie y capas activas del laboratorio</option>
                  {VETERINARY_DEMOS.filter((d) => !d.opensComparative).map((demo) => (
                    <option key={demo.id} value={demo.id}>
                      {demo.shortTitle} — {demo.subtitle}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {activeShot.stage === 'anatomia_comparada' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600">Par comparativo</span>
                  <select
                    data-testid="video-comp-preset-select"
                    value={activeShot.stageContext?.comparativePresetId ?? 'actual'}
                    onChange={(e) =>
                      updateStageContext({
                        comparativePresetId: e.target.value as VideoComparativePresetId,
                      })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                  >
                    {VIDEO_COMPARATIVE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <span className="block text-xs text-slate-600">Escala comparativa</span>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-100">
                    {(
                      [
                        { id: 'normalizada', label: 'Normalizada' },
                        { id: 'real_relativa', label: 'Real relativa' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateStageContext({ comparativeScaleMode: opt.id })}
                        className={`min-h-[34px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          (activeShot.stageContext?.comparativeScaleMode ?? 'normalizada') ===
                          opt.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeShot.stage === 'animales' && (
              <label className="block space-y-1">
                <span className="text-xs text-slate-600">Grupo de fauna para esta toma</span>
                <select
                  data-testid="video-animal-mode-select"
                  value={activeShot.stageContext?.animalMode ?? 'actual'}
                  onChange={(e) =>
                    updateStageContext({ animalMode: e.target.value as VideoAnimalSubMode })
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                >
                  {VIDEO_ANIMAL_SUBMODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {activeShot.stage === 'criaturas' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-600">Especie de criatura</span>
                  <select
                    data-testid="video-creature-species-select"
                    value={activeShot.stageContext?.creatureSpecies ?? 'actual'}
                    onChange={(e) => updateStageContext({ creatureSpecies: e.target.value })}
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                  >
                    {CREATURE_VIDEO_SPECIES.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-slate-600">Atmósfera de terror</span>
                  <select
                    data-testid="video-creature-stage-select"
                    value={activeShot.stageContext?.creatureStage ?? 'actual'}
                    onChange={(e) => updateStageContext({ creatureStage: e.target.value })}
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                  >
                    {CREATURE_VIDEO_STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-slate-600">Animación de criatura</span>
                  <select
                    data-testid="video-creature-anim-select"
                    value={activeShot.stageContext?.creatureAnim ?? 'actual'}
                    onChange={(e) => updateStageContext({ creatureAnim: e.target.value })}
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                  >
                    {CREATURE_VIDEO_ANIMS.map((an) => (
                      <option key={an.id} value={an.id}>
                        {an.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {shotIsCivilization && (
              <div className="space-y-2.5 rounded-xl border border-amber-200/80 bg-amber-50/40 p-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-600">Arquetipo histórico</span>
                    <select
                      data-testid="video-historical-archetype-select"
                      value={activeShot.stageContext?.historicalArchetype ?? 'actual'}
                      onChange={(e) =>
                        updateStageContext({
                          historicalArchetype:
                            e.target.value === 'actual' ? undefined : e.target.value,
                        })
                      }
                      className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                    >
                      <option value="actual">Usar actor / arquetipo activo</option>
                      {HISTORICAL_ARCHETYPES.map((arch) => (
                        <option key={arch.id} value={arch.id}>
                          {arch.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-slate-600">Animación histórica / baño</span>
                    <select
                      data-testid="video-historical-action-select"
                      value={activeShot.stageContext?.historicalAction ?? 'actual'}
                      onChange={(e) =>
                        updateStageContext({
                          historicalAction:
                            e.target.value === 'actual' ? undefined : e.target.value,
                        })
                      }
                      className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                    >
                      <option value="actual">Animación automática del escenario</option>
                      {HISTORICAL_ANIMATIONS.map((anim) => (
                        <option key={anim.id} value={anim.id}>
                          {anim.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {(activeShot.stage === 'foro_romano' ||
                  activeShot.stage === 'campamento_legiones') && (
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-600">Formación de multitud</span>
                    <select
                      value={activeShot.stageContext?.crowdPreset ?? 'actual'}
                      onChange={(e) =>
                        updateStageContext({
                          crowdPreset: e.target.value === 'actual' ? undefined : e.target.value,
                        })
                      }
                      className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                    >
                      <option value="actual">Usar formación activa</option>
                      {CROWD_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {activeShot.stage === 'construccion_historica' && (
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>Progreso de obra en esta toma</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {activeShot.stageContext?.constructionProgress ?? 68}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={2}
                      value={activeShot.stageContext?.constructionProgress ?? 68}
                      onChange={(e) =>
                        updateStageContext({ constructionProgress: Number(e.target.value) })
                      }
                      className="w-full accent-amber-700"
                    />
                  </label>
                )}

                {activeShot.stage === 'bano_moderno' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="min-h-[40px] flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 cursor-pointer">
                      <span>Grifo abierto con agua</span>
                      <input
                        type="checkbox"
                        checked={activeShot.stageContext?.bathroomFaucetOn ?? true}
                        onChange={(e) =>
                          updateStageContext({ bathroomFaucetOn: e.target.checked })
                        }
                        className="h-4 w-4 accent-slate-900"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-600">Espejo en esta toma</span>
                      <select
                        value={activeShot.stageContext?.bathroomMirrorMode ?? 'optimizado'}
                        onChange={(e) =>
                          updateStageContext({
                            bathroomMirrorMode: e.target.value as 'optimizado' | 'tiempo_real',
                          })
                        }
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                      >
                        <option value="optimizado">Modo optimizado (rápido)</option>
                        <option value="tiempo_real">Reflejo en tiempo real</option>
                      </select>
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: TEXTOS Y ETIQUETAS (Quemados en el video exportado) */}
        {activeTab === 'textos' && activeShot && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs text-slate-600">Título de escena (en pantalla)</span>
                <input
                  type="text"
                  data-testid="video-overlay-title-input"
                  value={activeShot.overlay.title}
                  maxLength={80}
                  placeholder="Ej. Sistema Circulatorio · Capítulo 1"
                  onChange={(e) => updateOverlay({ title: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                />
              </label>

              <div className="space-y-1">
                <span className="block text-xs text-slate-600">Estilo gráfico</span>
                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-slate-100">
                  {(
                    [
                      { id: 'documental', label: 'Documental' },
                      { id: 'cinematico', label: 'Cine' },
                      { id: 'minimal', label: 'Minimal' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      data-testid={`video-overlay-style-${st.id}`}
                      onClick={() => updateOverlay({ style: st.id as VideoOverlayStyle })}
                      className={`min-h-[34px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        activeShot.overlay.style === st.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-slate-600">Subtítulo narrativo (parte inferior)</span>
              <input
                type="text"
                data-testid="video-overlay-subtitle-input"
                value={activeShot.overlay.subtitle}
                maxLength={180}
                placeholder="Texto narrativo que se imprimirá dentro del video exportado..."
                onChange={(e) => updateOverlay({ subtitle: e.target.value })}
                className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:border-slate-400"
              />
            </label>

            <label className="min-h-[44px] flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 cursor-pointer">
              <div>
                <span className="font-medium text-slate-900">
                  Imprimir etiquetas anatómicas en el video
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {shotIsAnatomy
                    ? 'Activo en esta toma anatómica: los nombres de órganos y especies se graban en el MP4/WebM.'
                    : 'Se aplicará automáticamente cuando la toma use Anatomía Humana, Veterinaria o Comparada.'}
                </p>
              </div>
              <input
                type="checkbox"
                data-testid="video-overlay-anatomy-labels-toggle"
                checked={activeShot.overlay.showAnatomyLabels}
                onChange={(e) => updateOverlay({ showAnatomyLabels: e.target.checked })}
                className="h-4 w-4 accent-slate-900 shrink-0"
              />
            </label>
          </div>
        )}

        {/* TAB 3: CÁMARA */}
        {activeTab === 'camara' && activeShot && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600">
              Mueve la escena con el dedo o ratón para encuadrar y guarda el punto inicial y final
              de <span className="font-medium text-slate-900">{activeShot.label}</span>.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => onCaptureShotStart(safeIndex)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                Fijar inicio
              </button>
              <button
                type="button"
                onClick={() => onCaptureShotEnd(safeIndex)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                Fijar fin
              </button>
              <button
                type="button"
                onClick={() => onPreviewShotStart(safeIndex)}
                className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Ver inicio
              </button>
              <button
                type="button"
                onClick={() => onPreviewShotEnd(safeIndex)}
                className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Ver fin
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs text-slate-600">
                Movimiento rápido desde el encuadre inicial
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {VIDEO_MOTION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyMotionPreset(safeIndex, preset.id)}
                    className="min-h-[40px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap truncate"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100">
              <span className="text-xs text-slate-600">Curva de movimiento</span>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100">
                {(
                  [
                    { id: 'suave', label: 'Suave' },
                    { id: 'lineal', label: 'Lineal' },
                  ] as const
                ).map((ease) => (
                  <button
                    key={ease.id}
                    type="button"
                    onClick={() => onUpdateShot(safeIndex, { easing: ease.id as VideoEasingId })}
                    className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors ${
                      activeShot.easing === ease.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ease.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: AUDIO Y LIP-SYNC */}
        {activeTab === 'audio' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {audioLabel ? audioLabel : 'Sin pista de audio cargada'}
                </p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                  {audioLabel
                    ? `Duración ${formatTimecode(audioDuration)} · Compartido con Voz`
                    : 'Sube un MP3/WAV o prueba la frase de voz integrada'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="video-load-soundtrack-btn"
                  onClick={onLoadProceduralSoundtrack}
                  disabled={audioLoading}
                  className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-700 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-40 whitespace-nowrap"
                >
                  <Music className="w-3.5 h-3.5" />
                  Banda sonora 15 s
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  disabled={audioLoading}
                  className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Subir audio
                </button>
                <button
                  type="button"
                  onClick={onLoadDemoAudio}
                  disabled={audioLoading}
                  className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Frase demo
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 cursor-pointer">
                <span>Incluir audio en video exportado</span>
                <input
                  type="checkbox"
                  checked={project.audio.includeAudio}
                  onChange={(e) => onUpdateAudioSettings({ includeAudio: e.target.checked })}
                  className="h-4 w-4 accent-slate-900"
                />
              </label>

              <label className="min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 cursor-pointer">
                <span>Sincronizar labios de Pedro</span>
                <input
                  type="checkbox"
                  checked={project.audio.syncLipSync}
                  onChange={(e) => onUpdateAudioSettings({ syncLipSync: e.target.checked })}
                  className="h-4 w-4 accent-slate-900"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Inicio del audio en el video</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {project.audio.audioOffsetSec.toFixed(1)} s
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(5, Math.floor(totalSec))}
                  step={0.1}
                  value={project.audio.audioOffsetSec}
                  onChange={(e) =>
                    onUpdateAudioSettings({ audioOffsetSec: Number(e.target.value) })
                  }
                  className="w-full accent-slate-900"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Volumen de pista</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {Math.round(project.audio.volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={project.audio.volume}
                  onChange={(e) => onUpdateAudioSettings({ volume: Number(e.target.value) })}
                  className="w-full accent-slate-900"
                />
              </label>
            </div>
          </div>
        )}

        {/* TAB 5: EXPORTAR */}
        {activeTab === 'exportar' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="block text-xs text-slate-600">Formato de video</span>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-100">
                  {(
                    [
                      { id: '16:9', label: '16:9 Horizontal' },
                      { id: '9:16', label: '9:16 Vertical' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectAspectRatio(opt.id)}
                      className={`min-h-[38px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        project.aspectRatio === opt.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="block text-xs text-slate-600">Calidad (30 fps)</span>
                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-slate-100">
                  {(
                    [
                      { id: '720p', label: 'HD 720p' },
                      { id: '1080p', label: 'Full HD 1080p' },
                      { id: '2160p', label: '4K UHD' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectResolution(opt.id as VideoResolutionId)}
                      className={`min-h-[38px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        project.resolution === opt.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={onToggleSafeGrid}
                className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                  project.showSafeGrid
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Grid3x3 className="w-3.5 h-3.5" />
                Cuadrícula 3×3
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onExportScriptJson}
                  className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Guardar guion
                </button>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Cargar guion
                </button>
              </div>
            </div>

            <p
              data-testid="video-export-realtime-note"
              className="text-[11px] leading-relaxed text-slate-600 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
            >
              La grabación mediante <span className="font-mono font-medium">MediaRecorder</span> captura
              los fotogramas en tiempo real mientras se reproduce la escena, por lo que los FPS y la
              fluidez final dependen directamente de la potencia gráfica del dispositivo.
            </p>

            <button
              type="button"
              data-testid="video-export-primary-btn"
              onClick={onStartExport}
              disabled={isExporting}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-semibold text-white hover:bg-rose-700 active:bg-rose-800 disabled:opacity-40 transition-colors"
            >
              <Film className="w-4 h-4" />
              <span>
                Exportar video ({project.aspectRatio} · {formatTimecode(totalSec)})
              </span>
            </button>
          </div>
        )}
      </div>
    </CollapsibleDockShell>
  );
}
