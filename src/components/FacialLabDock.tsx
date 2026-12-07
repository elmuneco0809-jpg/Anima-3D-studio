import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Copy,
  Download,
  Eye,
  Film,
  Flame,
  FolderOpen,
  Layers,
  Mic,
  Package,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  SkipBack,
  Sliders,
  Smile,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Volume2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CharacterConfig } from '../../assets/characters';
import {
  FACIAL_GESTURE_CATALOG,
  FACIAL_GESTURE_ORDER,
  FACIAL_LAB_DEMOS,
  FACIAL_TRACK_META,
  UNIVERSAL_EXPRESSION_CATALOG,
  UNIVERSAL_EXPRESSION_ORDER,
  UNIVERSAL_VISEME_CATALOG,
  UNIVERSAL_VISEME_ORDER,
  type AudioLipSyncSettings,
  type FacialAnimationConfig,
  type FacialGestureId,
  type FacialInterpolationCurve,
  type FacialKeyframe,
  type FacialLabCameraViewId,
  type FacialLabDemoId,
  type FacialTrackId,
  type GazeTargetKind,
  type LipSyncModeId,
  type UniversalExpressionId,
  type UniversalFacialState,
  type UniversalVisemeId,
} from '../facial';
import CollapsibleDockShell from './CollapsibleDockShell';

const EXPRESSION_LIST = UNIVERSAL_EXPRESSION_ORDER.map((id) => UNIVERSAL_EXPRESSION_CATALOG[id]);
const VISEME_LIST = UNIVERSAL_VISEME_ORDER.map((id) => UNIVERSAL_VISEME_CATALOG[id]);
const GESTURE_LIST = FACIAL_GESTURE_ORDER.map((id) => FACIAL_GESTURE_CATALOG[id]);

export type FacialLabTabId =
  | 'expresiones'
  | 'boca'
  | 'ojos'
  | 'cejas'
  | 'gestos'
  | 'voz'
  | 'linea_temporal';

export interface FacialLabCharacterOption {
  id: string;
  label: string;
  subtitle: string;
}

export interface FacialLabDockProps {
  // Active performance & character state
  activeConfig: FacialAnimationConfig;
  characterOptions: readonly FacialLabCharacterOption[];
  customCharacters: readonly CharacterConfig[];
  multiActorMode: boolean;
  actors: readonly FacialAnimationConfig[];
  activeActorIndex: number;
  // Playback & timeline state
  playheadSec: number;
  isPlaying: boolean;
  loopEnabled: boolean;
  loopRange: [number, number] | null;
  waveformPeaks: readonly number[];
  audioLoading: boolean;
  audioError: string | null;
  // Camera & preview state
  cameraView: FacialLabCameraViewId;
  cameraZoom: number;
  compareNeutral: boolean;
  activeGesturePreview: {
    gesture: FacialGestureId;
    durationSec: number;
    intensity: number;
    loop: boolean;
  } | null;
  // Persistence
  savedAnimations: readonly FacialAnimationConfig[];
  statusMessage: { type: 'success' | 'error'; text: string } | null;
  // Shell props
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  // Handlers
  onSelectCharacter: (characterId: string) => void;
  onToggleMultiActorMode: () => void;
  onSelectActorIndex: (index: number) => void;
  onSelectCameraView: (view: FacialLabCameraViewId) => void;
  onChangeCameraZoom: (zoom: number) => void;
  onRecenterCamera: () => void;
  onToggleCompareNeutral: () => void;
  onTogglePlay: () => void;
  onStopPlayback: () => void;
  onScrubTo: (timeSec: number) => void;
  onToggleLoop: () => void;
  onChangeLoopRange: (range: [number, number] | null) => void;
  onUpdateConfig: (updater: (prev: FacialAnimationConfig) => FacialAnimationConfig) => void;
  onLoadDemo: (demoId: FacialLabDemoId) => void;
  onPreviewViseme: (viseme: UniversalVisemeId) => void;
  onTriggerManualBlink: (side: 'ambos' | 'izq' | 'der') => void;
  onStartGesturePreview: (
    gesture: FacialGestureId,
    durationSec: number,
    intensity: number,
    loop: boolean
  ) => void;
  onStopGesturePreview: () => void;
  onUploadAudio: (file: File) => void;
  onGenerateDemoAudio: () => void;
  onClearAudio: () => void;
  onGenerateTranscriptVisemes: () => void;
  onAddKeyframeAtPlayhead: (track: FacialTrackId, payload?: Partial<FacialKeyframe>) => void;
  onUpdateKeyframe: (id: string, patch: Partial<FacialKeyframe>) => void;
  onDuplicateKeyframe: (id: string) => void;
  onDeleteKeyframe: (id: string) => void;
  onResetRegion: (region: 'all' | 'boca' | 'ojos' | 'cejas') => void;
  onSavePerformance: () => void;
  onDuplicatePerformance: () => void;
  onLoadSavedPerformance: (id: string) => void;
  onDeleteSavedPerformance: (id: string) => void;
  onExportJson: (portableBundle: boolean) => void;
  onImportJsonFile: (file: File) => void;
}

const CAMERA_VIEWS: readonly { id: FacialLabCameraViewId; label: string }[] = [
  { id: 'primer_plano', label: 'Primer plano' },
  { id: 'frontal', label: 'Frontal' },
  { id: 'tres_cuartos', label: '3/4' },
  { id: 'lateral', label: 'Lateral' },
];

const LAB_TABS: readonly { id: FacialLabTabId; label: string }[] = [
  { id: 'expresiones', label: 'Expresiones' },
  { id: 'boca', label: 'Boca' },
  { id: 'ojos', label: 'Ojos' },
  { id: 'cejas', label: 'Cejas' },
  { id: 'gestos', label: 'Gestos' },
  { id: 'voz', label: 'Voz' },
  { id: 'linea_temporal', label: 'Línea temporal' },
];

const TRACK_COLORS: Record<FacialTrackId, string> = {
  audio: 'bg-sky-600 text-white',
  visemas: 'bg-orange-600 text-white',
  mandibula: 'bg-amber-600 text-white',
  expresiones: 'bg-emerald-600 text-white',
  intensidad: 'bg-teal-600 text-white',
  ojos: 'bg-indigo-600 text-white',
  cejas: 'bg-violet-600 text-white',
  parpadeos: 'bg-cyan-600 text-white',
  mirada: 'bg-blue-600 text-white',
  cabeza: 'bg-slate-700 text-white',
  gestos: 'bg-rose-600 text-white',
};

function SliderRow({
  label,
  value,
  min,
  max,
  step = 0.01,
  unit = '%',
  scaleDisplay = 100,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  scaleDisplay?: number;
  onChange: (next: number) => void;
}) {
  const display =
    unit === 's'
      ? `${value.toFixed(2)}s`
      : unit === '°'
        ? `${Math.round(value * scaleDisplay)}°`
        : `${Math.round(value * scaleDisplay)}${unit}`;
  return (
    <label className="flex flex-col gap-0.5 text-[11px] text-slate-700">
      <span className="flex items-center justify-between gap-2">
        <span className="font-medium truncate">{label}</span>
        <span className="font-mono text-[10px] text-slate-500 shrink-0">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 accent-orange-600 cursor-pointer"
      />
    </label>
  );
}

export default function FacialLabDock({
  activeConfig,
  characterOptions,
  multiActorMode,
  actors,
  activeActorIndex,
  playheadSec,
  isPlaying,
  loopEnabled,
  loopRange,
  waveformPeaks,
  audioLoading,
  audioError,
  cameraView,
  cameraZoom,
  compareNeutral,
  activeGesturePreview,
  savedAnimations,
  statusMessage,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  onToggleDockExpanded,
  onSelectCharacter,
  onToggleMultiActorMode,
  onSelectActorIndex,
  onSelectCameraView,
  onChangeCameraZoom,
  onRecenterCamera,
  onToggleCompareNeutral,
  onTogglePlay,
  onStopPlayback,
  onScrubTo,
  onToggleLoop,
  onChangeLoopRange,
  onUpdateConfig,
  onLoadDemo,
  onPreviewViseme,
  onTriggerManualBlink,
  onStartGesturePreview,
  onStopGesturePreview,
  onUploadAudio,
  onGenerateDemoAudio,
  onClearAudio,
  onGenerateTranscriptVisemes,
  onAddKeyframeAtPlayhead,
  onUpdateKeyframe,
  onDuplicateKeyframe,
  onDeleteKeyframe,
  onResetRegion,
  onSavePerformance,
  onDuplicatePerformance,
  onLoadSavedPerformance,
  onDeleteSavedPerformance,
  onExportJson,
  onImportJsonFile,
}: FacialLabDockProps) {
  const [activeTab, setActiveTab] = useState<FacialLabTabId>('expresiones');
  const [exprCategory, setExprCategory] = useState<'todas' | 'positivas' | 'negativas' | 'neutras_cognitivas'>('todas');
  const [selectedViseme, setSelectedViseme] = useState<UniversalVisemeId>('A');
  const [symmetricBrows, setSymmetricBrows] = useState(true);
  const [gestureDuration, setGestureDuration] = useState(1.4);
  const [gestureIntensity, setGestureIntensity] = useState(0.95);
  const [gestureLoop, setGestureLoop] = useState(false);
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [selectedTrack, setSelectedTrack] = useState<FacialTrackId>('visemas');
  const [selectedKeyframeId, setSelectedKeyframeId] = useState<string | null>(null);

  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const manual = activeConfig.manualOffsets;
  const activeCharacterLabel =
    characterOptions.find((c) => c.id === activeConfig.characterId)?.label ?? activeConfig.characterId;

  const selectedKeyframe = useMemo(
    () => activeConfig.keyframes.find((kf) => kf.id === selectedKeyframeId) ?? null,
    [activeConfig.keyframes, selectedKeyframeId]
  );

  // Draw audio waveform on canvas whenever waveformPeaks or playheadSec updates
  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark studio surface
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Grid lines every second
    const dur = Math.max(0.5, activeConfig.durationSec);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    for (let s = 1; s < Math.ceil(dur); s++) {
      const gx = (s / dur) * w;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    // Loop range highlight
    if (loopRange) {
      const lx0 = (loopRange[0] / dur) * w;
      const lx1 = (loopRange[1] / dur) * w;
      ctx.fillStyle = 'rgba(234, 88, 12, 0.18)';
      ctx.fillRect(lx0, 0, Math.max(2, lx1 - lx0), h);
    }

    // Waveform bars
    if (waveformPeaks.length > 0) {
      const audioStart = activeConfig.audioRef?.offsetSec ?? 0;
      const audioDur = activeConfig.audioRef?.durationSec ?? dur;
      const startX = (audioStart / dur) * w;
      const spanW = (audioDur / dur) * w;
      const barW = Math.max(1.5, spanW / waveformPeaks.length);

      ctx.fillStyle = '#38bdf8';
      for (let i = 0; i < waveformPeaks.length; i++) {
        const amp = Math.max(0.04, Math.min(1, waveformPeaks[i]));
        const bh = amp * (h * 0.82);
        const bx = startX + (i / waveformPeaks.length) * spanW;
        ctx.fillRect(bx, (h - bh) * 0.5, Math.max(1, barW - 0.6), bh);
      }
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('Sin pista de audio (carga MP3/WAV o audio sintético de prueba)', 10, h * 0.56);
    }

    // Playhead indicator
    const px = Math.max(0, Math.min(w, (playheadSec / dur) * w));
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }, [waveformPeaks, playheadSec, activeConfig.durationSec, activeConfig.audioRef, loopRange, activeTab]);

  const setManualField = <K extends keyof UniversalFacialState>(
    key: K,
    value: UniversalFacialState[K]
  ) => {
    onUpdateConfig((prev) => ({
      ...prev,
      manualOffsets: {
        ...prev.manualOffsets,
        [key]: value,
      },
    }));
  };

  const setAudioSetting = <K extends keyof AudioLipSyncSettings>(
    key: K,
    value: AudioLipSyncSettings[K]
  ) => {
    onUpdateConfig((prev) => ({
      ...prev,
      audioSettings: {
        ...prev.audioSettings,
        [key]: value,
      },
    }));
  };

  const handleAudioFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadAudio(file);
    e.target.value = '';
  };

  const handleJsonFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImportJsonFile(file);
    e.target.value = '';
  };

  const filteredExpressions = useMemo(() => {
    if (exprCategory === 'todas') return EXPRESSION_LIST;
    return EXPRESSION_LIST.filter((e) => e.category === exprCategory);
  }, [exprCategory]);

  const keyframesByTrack = useMemo(() => {
    const map = new Map<FacialTrackId, FacialKeyframe[]>();
    for (const meta of FACIAL_TRACK_META) map.set(meta.id, []);
    for (const kf of activeConfig.keyframes) {
      map.get(kf.track)?.push(kf);
    }
    return map;
  }, [activeConfig.keyframes]);

  const handleTimelineCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    onScrubTo(Number((frac * activeConfig.durationSec).toFixed(3)));
  };

  const activeExprLabel =
    UNIVERSAL_EXPRESSION_CATALOG[activeConfig.primaryExpression]?.label ??
    activeConfig.primaryExpression;
  const summaryMeta = `${activeCharacterLabel} · ${activeExprLabel} · ${playheadSec.toFixed(1)}s / ${activeConfig.durationSec.toFixed(1)}s`;

  const quickActions = (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={isPlaying ? 'Pausar animación facial' : 'Reproducir animación facial'}
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-orange-600 text-white hover:bg-orange-700"
      >
        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>
      <button
        type="button"
        onClick={onToggleCompareNeutral}
        className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
          compareNeutral
            ? 'bg-slate-900 text-white border-slate-900'
            : 'bg-white text-slate-700 border-slate-300'
        }`}
      >
        {compareNeutral ? 'Neutral' : 'A/B'}
      </button>
    </div>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Laboratorio de animación facial"
      summaryTitle="Laboratorio facial 1.0"
      summaryMeta={summaryMeta}
      summaryAccentColor="#ea580c"
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(1200px,98vw)]"
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
      {/* Hidden file inputs */}
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/wav,audio/mpeg,audio/mp3,.wav,.mp3,audio/*"
        className="hidden"
        onChange={handleAudioFileChange}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleJsonFileChange}
      />

      {/* Row 1: Character selector, Camera presets, A/B compare, Playback & Save/Export */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-200 pb-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Character selector */}
          <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
            <span className="sr-only">Personaje activo</span>
            <select
              data-testid="facial-lab-character-select"
              value={activeConfig.characterId}
              onChange={(e) => onSelectCharacter(e.target.value)}
              className="h-7 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900 focus:border-orange-500 focus:outline-none"
            >
              {characterOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.subtitle})
                </option>
              ))}
            </select>
          </label>

          {/* 2-character dialogue mode toggle & actor switcher */}
          <button
            type="button"
            data-testid="facial-lab-multiactor-toggle"
            onClick={onToggleMultiActorMode}
            className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
              multiActorMode
                ? 'bg-orange-600 text-white border-orange-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
            title="Activar diálogo independiente entre dos personajes"
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{multiActorMode ? '2 personajes' : '1 personaje'}</span>
          </button>

          {multiActorMode && actors.length > 1 && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              {actors.map((actor, idx) => {
                const actorLabel =
                  characterOptions.find((c) => c.id === actor.characterId)?.label ?? actor.characterId;
                return (
                  <button
                    key={actor.id}
                    type="button"
                    onClick={() => onSelectActorIndex(idx)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                      idx === activeActorIndex
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {idx + 1}. {actorLabel}
                  </button>
                );
              })}
            </div>
          )}

          {/* Camera presets */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {CAMERA_VIEWS.map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => onSelectCameraView(view.id)}
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                  cameraView === view.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {view.label}
              </button>
            ))}
          </div>

          {/* Zoom slider */}
          <label className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-600 px-1">
            <ZoomIn className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <input
              type="range"
              aria-label="Zoom cámara facial"
              min={0.65}
              max={1.9}
              step={0.05}
              value={cameraZoom}
              onChange={(e) => onChangeCameraZoom(parseFloat(e.target.value))}
              className="w-16 h-1.5 accent-orange-600 cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={onRecenterCamera}
            title="Recentrar cámara facial"
            className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Right group: Compare, Transport & Save/Export */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            data-testid="facial-lab-compare-toggle"
            onClick={onToggleCompareNeutral}
            className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
              compareNeutral
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{compareNeutral ? 'Viendo Neutral' : 'Comparar Neutral'}</span>
          </button>

          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-0.5">
            <button
              type="button"
              onClick={onStopPlayback}
              title="Volver al inicio"
              className="p-1 rounded text-slate-600 hover:bg-slate-200"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="facial-lab-play-toggle"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-600 text-white text-[11px] font-semibold hover:bg-orange-700"
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{isPlaying ? 'Pausa' : 'Reproducir'}</span>
            </button>
            <span className="font-mono text-[11px] text-slate-700 px-1">
              {playheadSec.toFixed(2)}s / {activeConfig.durationSec.toFixed(1)}s
            </span>
          </div>

          <button
            type="button"
            data-testid="facial-lab-save-btn"
            onClick={onSavePerformance}
            title="Guardar animación facial"
            className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Guardar</span>
          </button>
          <button
            type="button"
            onClick={onDuplicatePerformance}
            title="Duplicar animación"
            className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onExportJson(false)}
            title="Exportar JSON ligero"
            className="inline-flex items-center gap-1 h-7 px-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">JSON</span>
          </button>
          <button
            type="button"
            onClick={() => onExportJson(true)}
            title="Exportar paquete portable (incluye audio incrustado si existe)"
            className="inline-flex items-center gap-1 h-7 px-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            <Package className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Portable</span>
          </button>
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            title="Importar animación JSON"
            className="inline-flex items-center gap-1 h-7 px-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Importar</span>
          </button>
        </div>
      </div>

      {/* Row 2: 7-Tab navigation + Saved list + Status notice */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div role="tablist" aria-label="Secciones del Laboratorio facial" className="flex flex-wrap items-center gap-1">
          {LAB_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`facial-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {savedAnimations.length > 0 && (
            <div className="inline-flex items-center gap-1">
              <FolderOpen className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <select
                aria-label="Cargar animación guardada"
                value={savedAnimations.some((a) => a.id === activeConfig.id) ? activeConfig.id : ''}
                onChange={(e) => {
                  if (e.target.value) onLoadSavedPerformance(e.target.value);
                }}
                className="h-7 max-w-[165px] rounded-lg border border-slate-300 bg-white px-1.5 text-[11px] text-slate-700"
              >
                <option value="">Guardadas ({savedAnimations.length})</option>
                {savedAnimations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {savedAnimations.some((a) => a.id === activeConfig.id) && (
                <button
                  type="button"
                  onClick={() => onDeleteSavedPerformance(activeConfig.id)}
                  title="Eliminar animación guardada"
                  className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {statusMessage && (
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {statusMessage.text}
            </span>
          )}
        </div>
      </div>

      {/* Tab Content Panel */}
      <div className="max-h-[220px] sm:max-h-[240px] overflow-y-auto overscroll-contain pt-1 pr-1">
        {/* TAB 1: EXPRESIONES + 5 DEMOS */}
        {activeTab === 'expresiones' && (
          <div className="space-y-2">
            {/* 5 Built-in real demos */}
            <div className="rounded-xl border border-orange-200/80 bg-orange-50/70 p-2">
              <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-900 uppercase tracking-wide">
                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                  5 Demostraciones integradas (audio sintético de prueba)
                </span>
                <button
                  type="button"
                  onClick={() => onResetRegion('all')}
                  className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 underline"
                >
                  Restablecer a Neutral
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1">
                {FACIAL_LAB_DEMOS.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    data-testid={`facial-demo-${demo.id}`}
                    onClick={() => onLoadDemo(demo.id)}
                    title={demo.description}
                    className="px-2 py-1.5 rounded-lg border border-orange-200 bg-white text-left hover:border-orange-500 hover:bg-orange-50 transition-colors"
                  >
                    <div className="text-[11px] font-bold text-slate-900 truncate">{demo.shortLabel}</div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {demo.isMultiCharacter ? 'Daniel + Elena · 2 actores' : 'Audio sintético de prueba'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Emotion intensity + Dual emotion blend */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50/90 p-2">
              <SliderRow
                label="Intensidad emoción principal"
                value={activeConfig.expressionIntensity}
                min={0}
                max={1}
                onChange={(val) =>
                  onUpdateConfig((prev) => ({ ...prev, expressionIntensity: val }))
                }
              />
              <label className="flex flex-col gap-0.5 text-[11px] text-slate-700">
                <span className="font-medium">Emoción secundaria (mezcla)</span>
                <select
                  value={activeConfig.secondaryExpression}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      secondaryExpression: e.target.value as UniversalExpressionId,
                      secondaryWeight: prev.secondaryWeight > 0 ? prev.secondaryWeight : 0.35,
                    }))
                  }
                  className="h-7 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900"
                >
                  {EXPRESSION_LIST.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      {exp.label}
                    </option>
                  ))}
                </select>
              </label>
              <SliderRow
                label="Peso de mezcla secundaria"
                value={activeConfig.secondaryWeight}
                min={0}
                max={1}
                onChange={(val) =>
                  onUpdateConfig((prev) => ({ ...prev, secondaryWeight: val }))
                }
              />
            </div>

            {/* Category filter + add keyframe */}
            <div className="flex flex-wrap items-center justify-between gap-1">
              <div className="inline-flex items-center gap-1">
                {(
                  [
                    ['todas', 'Todas (20)'],
                    ['positivas', 'Positivas'],
                    ['negativas', 'Negativas'],
                    ['neutras_cognitivas', 'Cognitivas'],
                  ] as const
                ).map(([catId, catLabel]) => (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => setExprCategory(catId)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                      exprCategory === catId
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {catLabel}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  onAddKeyframeAtPlayhead('expresiones', {
                    expression: activeConfig.primaryExpression,
                    secondaryExpression: activeConfig.secondaryExpression,
                    secondaryWeight: activeConfig.secondaryWeight,
                    label: activeConfig.primaryExpression,
                  } as Partial<FacialKeyframe>)
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
              >
                <Plus className="w-3 h-3" />
                <span>Clave emoción en {playheadSec.toFixed(1)}s</span>
              </button>
            </div>

            {/* 20 full-face emotions grid */}
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-1">
              {filteredExpressions.map((exp) => {
                const selected = activeConfig.primaryExpression === exp.id;
                return (
                  <button
                    key={exp.id}
                    type="button"
                    data-testid={`facial-expr-${exp.id}`}
                    title={exp.description}
                    onClick={() =>
                      onUpdateConfig((prev) => {
                        const updatedKeyframes = prev.keyframes.map((kf) => {
                          if (
                            kf.track === 'expresiones' &&
                            playheadSec >= kf.timeSec - 0.02 &&
                            playheadSec <= kf.timeSec + kf.durationSec + 0.02
                          ) {
                            return { ...kf, expression: exp.id, label: exp.shortLabel };
                          }
                          return kf;
                        });
                        return {
                          ...prev,
                          primaryExpression: exp.id,
                          expressionIntensity:
                            exp.id === 'neutral' ? 1 : Math.max(0.75, prev.expressionIntensity),
                          keyframes: updatedKeyframes,
                        };
                      })
                    }
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border text-left truncate transition-colors ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-orange-400 hover:bg-orange-50/50'
                    }`}
                  >
                    {exp.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: BOCA Y 15 VISEMAS */}
        {activeTab === 'boca' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-800">
                <Smile className="w-3.5 h-3.5 text-orange-600" />
                15 Visemas del español latinoamericano
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onAddKeyframeAtPlayhead('visemas', {
                      viseme: selectedViseme,
                      weight: 0.95,
                      durationSec: 0.2,
                      label: selectedViseme,
                    } as Partial<FacialKeyframe>)
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-orange-600 text-white text-[11px] font-semibold hover:bg-orange-700"
                >
                  <Plus className="w-3 h-3" />
                  <span>Clave visema ({selectedViseme})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onResetRegion('boca')}
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Restablecer boca
                </button>
              </div>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-8 gap-1">
              {VISEME_LIST.map((v) => {
                const active = selectedViseme === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    data-testid={`facial-viseme-${v.id}`}
                    title={`${v.sounds} — Ej: ${v.example}`}
                    onClick={() => {
                      setSelectedViseme(v.id);
                      onPreviewViseme(v.id);
                    }}
                    className={`px-1.5 py-1 rounded-lg border text-center transition-colors ${
                      active
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-orange-400'
                    }`}
                  >
                    <div className="text-[11px] font-bold leading-tight">{v.shortLabel}</div>
                    <div className={`text-[9px] truncate ${active ? 'text-orange-100' : 'text-slate-500'}`}>
                      {v.example}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Fine mouth, lips, cheeks & tongue sliders */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 rounded-xl border border-slate-200 bg-slate-50/90 p-2">
              <SliderRow
                label="Mandíbula"
                value={manual.jawOpen ?? 0}
                min={0}
                max={1}
                onChange={(v) => setManualField('jawOpen', v)}
              />
              <SliderRow
                label="Anchura boca"
                value={manual.mouthWidth ?? 0}
                min={-1}
                max={1}
                onChange={(v) => setManualField('mouthWidth', v)}
              />
              <SliderRow
                label="Redondez labios"
                value={manual.lipRound ?? 0}
                min={0}
                max={1}
                onChange={(v) => setManualField('lipRound', v)}
              />
              <SliderRow
                label="Labio superior"
                value={manual.upperLipLift ?? 0}
                min={-0.35}
                max={1}
                onChange={(v) => setManualField('upperLipLift', v)}
              />
              <SliderRow
                label="Labio inferior"
                value={manual.lowerLipDrop ?? 0}
                min={-0.35}
                max={1}
                onChange={(v) => setManualField('lowerLipDrop', v)}
              />
              <SliderRow
                label="Comisura izq."
                value={manual.smileL ?? 0}
                min={-1}
                max={1}
                onChange={(v) => setManualField('smileL', v)}
              />
              <SliderRow
                label="Comisura der."
                value={manual.smileR ?? 0}
                min={-1}
                max={1}
                onChange={(v) => setManualField('smileR', v)}
              />
              <SliderRow
                label="Altura lengua"
                value={manual.tongueHeight ?? 0}
                min={0}
                max={1}
                onChange={(v) => setManualField('tongueHeight', v)}
              />
              <SliderRow
                label="Lengua adelante"
                value={manual.tongueOut ?? 0}
                min={0}
                max={1}
                onChange={(v) => setManualField('tongueOut', v)}
              />
              <SliderRow
                label="Mejilla izq."
                value={manual.cheekL ?? 0}
                min={-0.4}
                max={1}
                onChange={(v) => setManualField('cheekL', v)}
              />
              <SliderRow
                label="Mejilla der."
                value={manual.cheekR ?? 0}
                min={-0.4}
                max={1}
                onChange={(v) => setManualField('cheekR', v)}
              />
              <SliderRow
                label="Inflar mejillas"
                value={manual.cheekPuff ?? 0}
                min={0}
                max={1}
                onChange={(v) => setManualField('cheekPuff', v)}
              />
            </div>
          </div>
        )}

        {/* TAB 3: OJOS Y MIRADA */}
        {activeTab === 'ojos' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => onTriggerManualBlink('ambos')}
                  className="px-2 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
                >
                  Parpadear
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerManualBlink('izq')}
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Guiño izq.
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerManualBlink('der')}
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Guiño der.
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      manualOffsets: {
                        ...prev.manualOffsets,
                        eyeOpenL: -0.35,
                        eyeOpenR: -0.35,
                        eyeSquintL: 0.65,
                        eyeSquintR: 0.65,
                      },
                    }))
                  }
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Entrecerrar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      manualOffsets: {
                        ...prev.manualOffsets,
                        eyeOpenL: 0.32,
                        eyeOpenR: 0.32,
                        eyeSquintL: 0,
                        eyeSquintR: 0,
                      },
                    }))
                  }
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Muy abiertos
                </button>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={activeConfig.gazeTarget.autoBlink}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        gazeTarget: { ...prev.gazeTarget, autoBlink: e.target.checked },
                      }))
                    }
                    className="accent-orange-600"
                  />
                  Auto-parpadeo
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={activeConfig.gazeTarget.microMovements}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        gazeTarget: { ...prev.gazeTarget, microMovements: e.target.checked },
                      }))
                    }
                    className="accent-orange-600"
                  />
                  Micro-sacadas
                </label>
                <button
                  type="button"
                  onClick={() => onResetRegion('ojos')}
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Restablecer
                </button>
              </div>
            </div>

            {/* Gaze Target selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50/90 p-2">
              <div className="sm:col-span-2 flex flex-wrap items-center gap-1">
                <span className="text-[11px] font-bold text-slate-700 mr-1">Objetivo mirada:</span>
                {(
                  [
                    ['manual', 'Manual'],
                    ['camara', 'Cámara'],
                    ['personaje', 'Otro personaje'],
                    ['objeto', 'Objeto'],
                    ['escenario', 'Punto escenario'],
                  ] as [GazeTargetKind, string][]
                ).map(([kind, label]) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        gazeTarget: { ...prev.gazeTarget, kind },
                      }))
                    }
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                      activeConfig.gazeTarget.kind === kind
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <SliderRow
                label="Seguimiento de cabeza"
                value={activeConfig.gazeTarget.headFollow}
                min={0}
                max={1}
                onChange={(v) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    gazeTarget: { ...prev.gazeTarget, headFollow: v },
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5 rounded-xl border border-slate-200 bg-white p-2">
              <SliderRow
                label="Apertura ojo izq."
                value={manual.eyeOpenL ?? 0}
                min={-1}
                max={0.35}
                onChange={(v) => setManualField('eyeOpenL', v)}
              />
              <SliderRow
                label="Apertura ojo der."
                value={manual.eyeOpenR ?? 0}
                min={-1}
                max={0.35}
                onChange={(v) => setManualField('eyeOpenR', v)}
              />
              <SliderRow
                label="Entrecerrar izq."
                value={manual.eyeSquintL ?? 0}
                min={0}
                max={1}
                onChange={(v) => setManualField('eyeSquintL', v)}
              />
              <SliderRow
                label="Entrecerrar der."
                value={manual.eyeSquintR ?? 0}
                min={0}
                max={1}
                onChange={(v) => setManualField('eyeSquintR', v)}
              />
              <SliderRow
                label="Mirada horizontal (X)"
                value={manual.gazeX ?? 0}
                min={-1}
                max={1}
                onChange={(v) => setManualField('gazeX', v)}
              />
              <SliderRow
                label="Mirada vertical (Y)"
                value={manual.gazeY ?? 0}
                min={-1}
                max={1}
                onChange={(v) => setManualField('gazeY', v)}
              />
            </div>
          </div>
        )}

        {/* TAB 4: CEJAS, TENSIÓN Y CABEZA */}
        {activeTab === 'cejas' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={symmetricBrows}
                  onChange={(e) => setSymmetricBrows(e.target.checked)}
                  className="accent-orange-600"
                />
                <span>Vincular cejas simétricamente (desactivar para control L/R independiente)</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onAddKeyframeAtPlayhead('cejas', {
                      browRaiseL: manual.browRaiseL ?? 0,
                      browRaiseR: manual.browRaiseR ?? 0,
                      browTiltL: manual.browTiltL ?? 0,
                      browTiltR: manual.browTiltR ?? 0,
                      label: 'Cejas',
                    } as Partial<FacialKeyframe>)
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-600 text-white text-[11px] font-semibold"
                >
                  <Plus className="w-3 h-3" />
                  <span>Clave cejas</span>
                </button>
                <button
                  type="button"
                  onClick={() => onResetRegion('cejas')}
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Restablecer
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 rounded-xl border border-slate-200 bg-slate-50/90 p-2">
              <SliderRow
                label="Ceja izq. altura"
                value={manual.browRaiseL ?? 0}
                min={-1}
                max={1}
                onChange={(v) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    manualOffsets: {
                      ...prev.manualOffsets,
                      browRaiseL: v,
                      ...(symmetricBrows ? { browRaiseR: v } : {}),
                    },
                  }))
                }
              />
              <SliderRow
                label="Ceja der. altura"
                value={manual.browRaiseR ?? 0}
                min={-1}
                max={1}
                onChange={(v) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    manualOffsets: {
                      ...prev.manualOffsets,
                      browRaiseR: v,
                      ...(symmetricBrows ? { browRaiseL: v } : {}),
                    },
                  }))
                }
              />
              <SliderRow
                label="Ceja izq. inclinación"
                value={manual.browTiltL ?? 0}
                min={-1}
                max={1}
                onChange={(v) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    manualOffsets: {
                      ...prev.manualOffsets,
                      browTiltL: v,
                      ...(symmetricBrows ? { browTiltR: v } : {}),
                    },
                  }))
                }
              />
              <SliderRow
                label="Ceja der. inclinación"
                value={manual.browTiltR ?? 0}
                min={-1}
                max={1}
                onChange={(v) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    manualOffsets: {
                      ...prev.manualOffsets,
                      browTiltR: v,
                      ...(symmetricBrows ? { browTiltL: v } : {}),
                    },
                  }))
                }
              />
              <SliderRow
                label="Tensión facial"
                value={manual.tension ?? 0}
                min={0}
                max={1}
                onChange={(v) => setManualField('tension', v)}
              />
              <SliderRow
                label="Cabeza giro (Yaw)"
                value={manual.headYaw ?? 0}
                min={-0.45}
                max={0.45}
                unit="°"
                scaleDisplay={57.3}
                onChange={(v) => setManualField('headYaw', v)}
              />
              <SliderRow
                label="Cabeza cabeceo (Pitch)"
                value={manual.headPitch ?? 0}
                min={-0.3}
                max={0.32}
                unit="°"
                scaleDisplay={57.3}
                onChange={(v) => setManualField('headPitch', v)}
              />
              <SliderRow
                label="Cabeza ladeado (Roll)"
                value={manual.headRoll ?? 0}
                min={-0.28}
                max={0.28}
                unit="°"
                scaleDisplay={57.3}
                onChange={(v) => setManualField('headRoll', v)}
              />
            </div>
          </div>
        )}

        {/* TAB 5: 14 GESTOS ANIMADOS */}
        {activeTab === 'gestos' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 rounded-xl border border-slate-200 bg-slate-50/90 p-2 items-center">
              <SliderRow
                label="Duración gesto"
                value={gestureDuration}
                min={0.4}
                max={4.0}
                step={0.1}
                unit="s"
                scaleDisplay={1}
                onChange={setGestureDuration}
              />
              <SliderRow
                label="Intensidad"
                value={gestureIntensity}
                min={0.2}
                max={1.0}
                onChange={setGestureIntensity}
              />
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={gestureLoop}
                  onChange={(e) => setGestureLoop(e.target.checked)}
                  className="accent-orange-600"
                />
                <span>Repetir en bucle</span>
              </label>
              <div className="flex items-center justify-end gap-1">
                {activeGesturePreview && (
                  <button
                    type="button"
                    onClick={onStopGesturePreview}
                    className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                  >
                    Detener gesto
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1">
              {GESTURE_LIST.map((g) => {
                const running = activeGesturePreview?.gesture === g.id;
                return (
                  <div
                    key={g.id}
                    className={`rounded-lg border p-1.5 flex flex-col justify-between gap-1 ${
                      running
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`facial-gesture-${g.id}`}
                      title={g.description}
                      onClick={() =>
                        onStartGesturePreview(
                          g.id,
                          gestureDuration || g.defaultDurationSec,
                          gestureIntensity,
                          gestureLoop
                        )
                      }
                      className="text-left"
                    >
                      <div className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-900">
                        <Sparkles className="w-3 h-3 text-rose-500 shrink-0" />
                        <span className="truncate">{g.shortLabel}</span>
                      </div>
                      <div className="text-[10px] text-slate-500">{g.defaultDurationSec.toFixed(1)}s</div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onAddKeyframeAtPlayhead('gestos', {
                          gesture: g.id,
                          durationSec: gestureDuration,
                          intensity: gestureIntensity,
                          loop: gestureLoop,
                          label: g.shortLabel,
                        } as Partial<FacialKeyframe>)
                      }
                      className="text-[10px] font-semibold text-orange-700 hover:text-orange-900 text-left"
                    >
                      + A línea temporal
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 6: VOZ Y 3 MODOS DE LIP-SYNC */}
        {activeTab === 'voz' && (
          <div className="space-y-2">
            {/* 3 Lip-Sync Modes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {(
                [
                  [
                    'audio_auto',
                    'Modo A · Audio automático',
                    'Aproximación acústica por volumen y bandas (no reconocimiento fonético exacto).',
                  ],
                  [
                    'audio_texto',
                    'Modo B · Audio + texto (ES)',
                    'Aproximación temporal editable a partir de texto en español.',
                  ],
                  [
                    'manual',
                    'Modo C · Animación manual',
                    'Control directo colocando y editando visemas en la línea temporal.',
                  ],
                ] as [LipSyncModeId, string, string][]
              ).map(([modeId, title, desc]) => {
                const active = activeConfig.lipSyncMode === modeId;
                return (
                  <button
                    key={modeId}
                    type="button"
                    data-testid={`facial-mode-${modeId}`}
                    onClick={() =>
                      onUpdateConfig((prev) => ({ ...prev, lipSyncMode: modeId }))
                    }
                    className={`p-2 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-orange-600 bg-orange-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-slate-900">{title}</div>
                    <div className="text-[10px] text-slate-600 leading-snug mt-0.5">{desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Audio upload & synthetic test generator */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/90 p-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  disabled={audioLoading}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{audioLoading ? 'Analizando...' : 'Subir MP3 / WAV'}</span>
                </button>
                <button
                  type="button"
                  onClick={onGenerateDemoAudio}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-orange-300 bg-orange-50 text-orange-900 text-[11px] font-semibold hover:bg-orange-100"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Audio sintético de prueba</span>
                </button>
                {activeConfig.audioRef && (
                  <button
                    type="button"
                    onClick={onClearAudio}
                    className="px-2 py-1 rounded-lg border border-rose-200 bg-white text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Quitar audio
                  </button>
                )}
              </div>
              <div className="text-[11px] text-slate-700">
                {activeConfig.audioRef ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-sky-600" />
                    <strong>{activeConfig.audioRef.label}</strong>
                    <span className="text-slate-500">({activeConfig.audioRef.durationSec.toFixed(1)}s)</span>
                    {activeConfig.audioRef.isSyntheticDemo && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold">
                        Audio sintético de prueba
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-slate-500">Sin archivo de audio cargado</span>
                )}
              </div>
            </div>

            {audioError && (
              <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700">
                {audioError}
              </div>
            )}

            {/* Mode A Acoustic sliders + Mode B Spanish Transcript */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-xl border border-slate-200 bg-white p-2 space-y-1.5">
                <div className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-800">
                  <Sliders className="w-3.5 h-3.5 text-sky-600" />
                  <span>Ajustes de análisis acústico (Modo A)</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <SliderRow
                    label="Sensibilidad"
                    value={activeConfig.audioSettings.sensitivity}
                    min={0.3}
                    max={2.2}
                    onChange={(v) => setAudioSetting('sensitivity', v)}
                  />
                  <SliderRow
                    label="Intensidad boca"
                    value={activeConfig.audioSettings.intensity}
                    min={0.2}
                    max={1.6}
                    onChange={(v) => setAudioSetting('intensity', v)}
                  />
                  <SliderRow
                    label="Velocidad respuesta"
                    value={activeConfig.audioSettings.responseSpeed}
                    min={0.3}
                    max={2.0}
                    onChange={(v) => setAudioSetting('responseSpeed', v)}
                  />
                  <SliderRow
                    label="Puerta de silencio"
                    value={activeConfig.audioSettings.noiseGate}
                    min={0.01}
                    max={0.25}
                    onChange={(v) => setAudioSetting('noiseGate', v)}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-800">
                    <Flame className="w-3.5 h-3.5 text-orange-600" />
                    <span>Guion en español (Modo B editable)</span>
                  </span>
                  <button
                    type="button"
                    data-testid="facial-generate-transcript-btn"
                    onClick={onGenerateTranscriptVisemes}
                    className="px-2 py-0.5 rounded-lg bg-orange-600 text-white text-[11px] font-semibold hover:bg-orange-700"
                  >
                    Generar visemas
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={activeConfig.transcript}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, transcript: e.target.value }))
                  }
                  placeholder="Escribe el diálogo en español para generar visemas aproximados editables..."
                  className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:border-orange-500 focus:outline-none resize-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: LÍNEA TEMPORAL DE 11 PISTAS */}
        {activeTab === 'linea_temporal' && (
          <div className="space-y-1.5">
            {/* Timeline Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-800">
                  <Layers className="w-3.5 h-3.5 text-orange-600" />
                  11 Pistas faciales
                </span>
                <select
                  aria-label="Pista para nueva clave"
                  value={selectedTrack}
                  onChange={(e) => setSelectedTrack(e.target.value as FacialTrackId)}
                  className="h-6 rounded-md border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-800"
                >
                  {FACIAL_TRACK_META.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="facial-timeline-add-kf"
                  onClick={() => onAddKeyframeAtPlayhead(selectedTrack)}
                  className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-orange-600 text-white text-[11px] font-semibold hover:bg-orange-700"
                >
                  <Plus className="w-3 h-3" />
                  <span>Añadir clave</span>
                </button>
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-700">
                  <span>Duración:</span>
                  <input
                    type="number"
                    min={2}
                    max={30}
                    step={0.5}
                    value={activeConfig.durationSec}
                    onChange={(e) => {
                      const next = Math.max(2, Math.min(30, parseFloat(e.target.value) || 6));
                      onUpdateConfig((prev) => ({ ...prev, durationSec: next }));
                    }}
                    className="w-12 h-6 rounded border border-slate-300 px-1 text-[11px] font-mono"
                  />
                  <span>s</span>
                </label>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onToggleLoop}
                  className={`h-6 px-2 rounded-md text-[11px] font-semibold border ${
                    loopEnabled
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  Bucle
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeLoopRange(
                      loopRange
                        ? null
                        : [
                            Number(Math.max(0, playheadSec - 0.5).toFixed(2)),
                            Number(Math.min(activeConfig.durationSec, playheadSec + 1.5).toFixed(2)),
                          ]
                    )
                  }
                  className={`h-6 px-2 rounded-md text-[11px] font-semibold border ${
                    loopRange
                      ? 'bg-orange-600 text-white border-orange-600'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {loopRange ? `Frag ${loopRange[0]}–${loopRange[1]}s` : 'Fragmento'}
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                  title="Alejar línea temporal"
                  className="p-1 rounded border border-slate-300 bg-white text-slate-700"
                >
                  <ZoomOut className="w-3 h-3" />
                </button>
                <span className="text-[10px] font-mono text-slate-600">{timelineZoom}x</span>
                <button
                  type="button"
                  onClick={() => setTimelineZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
                  title="Acercar línea temporal"
                  className="p-1 rounded border border-slate-300 bg-white text-slate-700"
                >
                  <ZoomIn className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Waveform + Scrubber Canvas */}
            <div className="overflow-x-auto rounded-lg border border-slate-700 bg-slate-900">
              <div style={{ width: `${timelineZoom * 100}%`, minWidth: '100%' }}>
                <canvas
                  ref={waveformCanvasRef}
                  data-testid="facial-timeline-waveform"
                  width={900}
                  height={44}
                  onPointerDown={handleTimelineCanvasPointer}
                  onPointerMove={(e) => {
                    if (e.buttons === 1) handleTimelineCanvasPointer(e);
                  }}
                  className="w-full h-11 block cursor-ew-resize"
                />

                {/* 11 Interactive Tracks */}
                <div className="divide-y divide-slate-800 bg-slate-950/95">
                  {FACIAL_TRACK_META.map((track) => {
                    const kfs = keyframesByTrack.get(track.id) ?? [];
                    const dur = Math.max(0.5, activeConfig.durationSec);
                    return (
                      <div key={track.id} className="flex items-center h-6 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setSelectedTrack(track.id)}
                          className={`w-20 shrink-0 px-1.5 text-left font-semibold truncate border-r border-slate-800 h-full ${
                            selectedTrack === track.id
                              ? 'bg-slate-800 text-orange-300'
                              : 'text-slate-300 hover:bg-slate-900'
                          }`}
                        >
                          {track.label}
                        </button>
                        <div className="relative flex-1 h-full overflow-hidden">
                          {/* Playhead line across tracks */}
                          <div
                            className="pointer-events-none absolute top-0 bottom-0 w-px bg-orange-400/80 z-10"
                            style={{ left: `${(playheadSec / dur) * 100}%` }}
                          />
                          {kfs.map((kf) => {
                            const leftPct = (kf.timeSec / dur) * 100;
                            const widthPct = Math.max(2.4, (kf.durationSec / dur) * 100);
                            const isSel = kf.id === selectedKeyframeId;
                            const caption =
                              kf.label ??
                              (kf.track === 'visemas'
                                ? kf.viseme
                                : kf.track === 'expresiones'
                                  ? kf.expression
                                  : kf.track === 'gestos'
                                    ? kf.gesture
                                    : kf.track);
                            return (
                              <button
                                key={kf.id}
                                type="button"
                                onClick={() => {
                                  setSelectedKeyframeId(kf.id);
                                  onScrubTo(kf.timeSec);
                                }}
                                style={{
                                  left: `${Math.min(98, leftPct)}%`,
                                  width: `${Math.min(100 - leftPct, widthPct)}%`,
                                }}
                                className={`absolute top-0.5 bottom-0.5 rounded px-1 text-[9px] font-bold truncate transition-opacity ${
                                  TRACK_COLORS[kf.track]
                                } ${isSel ? 'ring-2 ring-white z-20' : 'opacity-90 hover:opacity-100'}`}
                                title={`${track.label}: ${caption} (${kf.timeSec.toFixed(2)}s · ${kf.durationSec.toFixed(2)}s)`}
                              >
                                {caption}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Selected Keyframe Editor */}
            {selectedKeyframe && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">
                    Clave [{selectedKeyframe.track}]
                  </span>
                  <label className="inline-flex items-center gap-1">
                    <span>t:</span>
                    <input
                      type="number"
                      step={0.05}
                      min={0}
                      max={activeConfig.durationSec}
                      value={selectedKeyframe.timeSec}
                      onChange={(e) =>
                        onUpdateKeyframe(selectedKeyframe.id, {
                          timeSec: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-14 h-6 rounded border border-slate-300 px-1 font-mono bg-white"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1">
                    <span>dur:</span>
                    <input
                      type="number"
                      step={0.05}
                      min={0.05}
                      max={activeConfig.durationSec}
                      value={selectedKeyframe.durationSec}
                      onChange={(e) =>
                        onUpdateKeyframe(selectedKeyframe.id, {
                          durationSec: Math.max(0.05, parseFloat(e.target.value) || 0.1),
                        })
                      }
                      className="w-14 h-6 rounded border border-slate-300 px-1 font-mono bg-white"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1">
                    <span>curva:</span>
                    <select
                      value={selectedKeyframe.curve}
                      onChange={(e) =>
                        onUpdateKeyframe(selectedKeyframe.id, {
                          curve: e.target.value as FacialInterpolationCurve,
                        })
                      }
                      className="h-6 rounded border border-slate-300 px-1 bg-white"
                    >
                      <option value="suave">Suave</option>
                      <option value="lineal">Lineal</option>
                      <option value="escalon">Escalón</option>
                    </select>
                  </label>

                  {selectedKeyframe.track === 'visemas' && (
                    <select
                      value={selectedKeyframe.viseme}
                      onChange={(e) =>
                        onUpdateKeyframe(selectedKeyframe.id, {
                          viseme: e.target.value as UniversalVisemeId,
                          label: e.target.value,
                        } as Partial<FacialKeyframe>)
                      }
                      className="h-6 rounded border border-slate-300 px-1 bg-white font-semibold"
                    >
                      {VISEME_LIST.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.shortLabel} ({v.sounds})
                        </option>
                      ))}
                    </select>
                  )}

                  {selectedKeyframe.track === 'expresiones' && (
                    <select
                      value={selectedKeyframe.expression}
                      onChange={(e) =>
                        onUpdateKeyframe(selectedKeyframe.id, {
                          expression: e.target.value as UniversalExpressionId,
                          label: e.target.value,
                        } as Partial<FacialKeyframe>)
                      }
                      className="h-6 rounded border border-slate-300 px-1 bg-white font-semibold"
                    >
                      {EXPRESSION_LIST.map((exp) => (
                        <option key={exp.id} value={exp.id}>
                          {exp.label}
                        </option>
                      ))}
                    </select>
                  )}

                  {selectedKeyframe.track === 'gestos' && (
                    <select
                      value={selectedKeyframe.gesture}
                      onChange={(e) =>
                        onUpdateKeyframe(selectedKeyframe.id, {
                          gesture: e.target.value as FacialGestureId,
                          label: e.target.value,
                        } as Partial<FacialKeyframe>)
                      }
                      className="h-6 rounded border border-slate-300 px-1 bg-white font-semibold"
                    >
                      {GESTURE_LIST.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.shortLabel}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onDuplicateKeyframe(selectedKeyframe.id)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 bg-white font-semibold hover:bg-slate-100"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Duplicar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteKeyframe(selectedKeyframe.id);
                      setSelectedKeyframeId(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-rose-300 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Eliminar</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </CollapsibleDockShell>
  );
}
