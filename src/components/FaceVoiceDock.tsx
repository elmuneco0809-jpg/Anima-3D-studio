import { useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  Eye,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Smile,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
  FACIAL_EXPRESSION_ORDER,
  FACIAL_EXPRESSION_PRESETS,
  MOUTH_VISEME_ORDER,
  MOUTH_VISEME_PRESETS,
  type FacialExpressionId,
  type ManualFacialOverrides,
  type MouthVisemeId,
} from '../character/pedroFaceRig';
import type { CameraViewId } from '../character/pedroConfig';
import type { PedroDisplayMode } from '../character/pedroGlbAdapter';
import CollapsibleDockShell from './CollapsibleDockShell';
import { PedroSourceSwitcher } from './GlbModelDrawer';

export interface FaceVoiceDockProps {
  activeView: CameraViewId;
  isFreeOrbit: boolean;
  activeExpression: FacialExpressionId;
  manualOverrides: ManualFacialOverrides;
  audioLabel: string | null;
  audioDuration: number;
  audioTime: number;
  audioPlaying: boolean;
  audioLoading: boolean;
  audioError: string | null;
  mouthIntensity: number;
  liveAudioLevel: number;
  onSelectCameraAngle: (viewId: CameraViewId) => void;
  onSelectExpression: (expressionId: FacialExpressionId) => void;
  onUpdateManualOverrides: (patch: Partial<ManualFacialOverrides>) => void;
  onSelectViseme: (visemeId: MouthVisemeId) => void;
  onTriggerBlink: () => void;
  onResetFace: () => void;
  onUploadAudioFile: (file: File) => void;
  onLoadDemoAudio: () => void;
  onToggleAudioPlay: () => void;
  onRestartAudio: () => void;
  onSeekAudio: (timeSec: number) => void;
  onChangeMouthIntensity: (value: number) => void;
  hasGlb: boolean;
  pedroDisplayMode: PedroDisplayMode;
  dockExpanded: boolean;
  isCompactViewport: boolean;
  isLandscapeCompact: boolean;
  onToggleDockExpanded: () => void;
  onChangePedroDisplayMode: (mode: PedroDisplayMode) => void;
  glbDrawerSlot?: ReactNode;
}

type FaceDockTab = 'manual' | 'audio';

function formatTimeSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function FaceVoiceDock({
  activeView,
  isFreeOrbit,
  activeExpression,
  manualOverrides,
  audioLabel,
  audioDuration,
  audioTime,
  audioPlaying,
  audioLoading,
  audioError,
  mouthIntensity,
  liveAudioLevel,
  onSelectCameraAngle,
  onSelectExpression,
  onUpdateManualOverrides,
  onSelectViseme,
  onTriggerBlink,
  onResetFace,
  onUploadAudioFile,
  onLoadDemoAudio,
  onToggleAudioPlay,
  onRestartAudio,
  onSeekAudio,
  onChangeMouthIntensity,
  hasGlb,
  pedroDisplayMode,
  dockExpanded,
  isCompactViewport,
  isLandscapeCompact,
  onToggleDockExpanded,
  onChangePedroDisplayMode,
  glbDrawerSlot,
}: FaceVoiceDockProps) {
  const [activeTab, setActiveTab] = useState<FaceDockTab>('manual');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onUploadAudioFile(file);
    }
    event.target.value = '';
  };

  const isFrontClose = !isFreeOrbit && activeView === 'primer_plano';
  const isThreeQuarter = !isFreeOrbit && activeView === 'primer_plano_34';
  const activeExprMeta = FACIAL_EXPRESSION_PRESETS[activeExpression];

  const quickActions = audioLabel ? (
    <button
      type="button"
      onClick={onToggleAudioPlay}
      aria-label={audioPlaying ? 'Pausar audio' : 'Reproducir audio'}
      className={`inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
        audioPlaying
          ? 'bg-slate-900 text-white hover:bg-slate-800'
          : 'bg-orange-600 text-white hover:bg-orange-700'
      }`}
    >
      {audioPlaying ? (
        <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{audioPlaying ? 'Pausa' : 'Hablar'}</span>
    </button>
  ) : (
    <button
      type="button"
      onClick={onTriggerBlink}
      aria-label="Parpadear"
      className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
    >
      <Eye className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
      <span>Parpadear</span>
    </button>
  );

  return (
    <CollapsibleDockShell
      ariaLabel="Panel Cara y voz"
      summaryTitle={`Cara y voz · ${activeExprMeta.label}`}
      summaryMeta={audioLabel ? (audioPlaying ? 'Reproduciendo voz' : audioLabel) : 'Expresiones y voz'}
      expanded={dockExpanded}
      isCompact={isCompactViewport}
      isLandscapeCompact={isLandscapeCompact}
      maxWidthClass="max-w-[min(920px,96vw)]"
      aboveDockSlot={glbDrawerSlot}
      quickActions={quickActions}
      onToggleExpanded={onToggleDockExpanded}
    >
        {/* Row 1: Always-accessible 4 Expressions + Framing + Reset (works even while speaking!) */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 sm:gap-2 pb-1.5 sm:pb-2 border-b border-slate-100">
          <div
            role="group"
            aria-label="Expresiones faciales"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar w-full sm:w-auto sm:flex-wrap"
          >
            {FACIAL_EXPRESSION_ORDER.map((exprId) => {
              const meta = FACIAL_EXPRESSION_PRESETS[exprId];
              const isSelected = activeExpression === exprId;
              return (
                <button
                  key={exprId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectExpression(exprId)}
                  className={`shrink-0 min-h-[36px] px-2.5 sm:px-3 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                    isSelected
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'bg-slate-100/90 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950'
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto">
            <div
              role="group"
              aria-label="Encuadre facial"
              className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5"
            >
              <button
                type="button"
                aria-pressed={isFrontClose}
                onClick={() => onSelectCameraAngle('primer_plano')}
                className={`inline-flex items-center gap-1 min-h-[32px] sm:min-h-[36px] px-2 sm:px-2.5 py-1 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isFrontClose
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Primer plano</span>
              </button>
              <button
                type="button"
                aria-pressed={isThreeQuarter}
                onClick={() => onSelectCameraAngle('primer_plano_34')}
                className={`min-h-[32px] sm:min-h-[36px] px-2 sm:px-2.5 py-1 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isThreeQuarter
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                3/4
              </button>
            </div>

            <button
              type="button"
              onClick={onResetFace}
              className="inline-flex items-center gap-1 min-h-[34px] sm:min-h-[38px] px-2.5 sm:px-3 py-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[11px] sm:text-xs font-semibold text-slate-700 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Restablecer rostro</span>
            </button>
          </div>
        </div>

        {/* Row 2: Sub-tab Switcher (Manual Face Controls vs Audio Lip-Sync) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <div
            role="tablist"
            aria-label="Modo de control de Cara y voz"
            className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'manual'}
              onClick={() => setActiveTab('manual')}
              className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[32px] sm:min-h-[36px] px-2 sm:px-3 py-1 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeTab === 'manual'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Boca y rostro</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'audio'}
              onClick={() => setActiveTab('audio')}
              className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[32px] sm:min-h-[36px] px-2 sm:px-3 py-1 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                activeTab === 'audio'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Audio y voz</span>
            </button>
          </div>

          {hasGlb ? (
            <PedroSourceSwitcher
              compact
              mode={pedroDisplayMode}
              onChangeMode={onChangePedroDisplayMode}
            />
          ) : (
            <span className="hidden sm:inline text-[11px] text-slate-500 truncate">
              {activeTab === 'manual'
                ? FACIAL_EXPRESSION_PRESETS[activeExpression].description
                : audioLabel
                  ? `Audio activo: ${audioLabel}`
                  : 'Carga un MP3 o WAV local o usa la voz de prueba'}
            </span>
          )}
        </div>

        {/* Tab 1: Manual Visemes + Mouth/Brow/Gaze/Blink Controls */}
        {activeTab === 'manual' ? (
          <div className="space-y-2 max-h-[146px] sm:max-h-none overflow-y-auto pr-0.5">
            {/* 4 Manual Mouth Shapes (M/P/B, A, E/I, O/U) + Blink trigger */}
            <div className="flex items-center justify-between gap-1.5">
              <div
                role="group"
                aria-label="Formas de boca"
                className="flex items-center gap-1 overflow-x-auto no-scrollbar sm:flex-wrap"
              >
                {MOUTH_VISEME_ORDER.map((visId) => {
                  const meta = MOUTH_VISEME_PRESETS[visId];
                  const isActive = manualOverrides.viseme === visId;
                  return (
                    <button
                      key={visId}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() =>
                        onSelectViseme(isActive ? 'manual' : visId)
                      }
                      className={`shrink-0 min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onTriggerBlink}
                className="shrink-0 inline-flex items-center gap-1 min-h-[34px] px-2.5 sm:px-3 py-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[11px] sm:text-xs font-semibold text-slate-700 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                <Eye className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                <span>Parpadear</span>
              </button>
            </div>

            {/* Sliders Grid (compact 2-col on iPhone, 4-col on desktop) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 sm:gap-x-4 gap-y-1.5 sm:gap-y-2 pt-0.5">
              <label className="flex flex-col gap-0.5 sm:gap-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                  <span>Apertura de boca</span>
                  <span className="font-mono-tabular text-slate-500">
                    {Math.round(manualOverrides.jawOpen * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(manualOverrides.jawOpen * 100)}
                  onChange={(e) =>
                    onUpdateManualOverrides({
                      jawOpen: Number(e.target.value) / 100,
                    })
                  }
                  aria-label="Apertura de boca"
                  className="w-full h-5 sm:h-6 accent-orange-600 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-0.5 sm:gap-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                  <span className="inline-flex items-center gap-1">
                    <Smile className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    Cejas
                  </span>
                  <span className="font-mono-tabular text-slate-500">
                    {manualOverrides.browOffset > 0 ? '+' : ''}
                    {Math.round(manualOverrides.browOffset * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={2}
                  value={Math.round(manualOverrides.browOffset * 100)}
                  onChange={(e) =>
                    onUpdateManualOverrides({
                      browOffset: Number(e.target.value) / 100,
                    })
                  }
                  aria-label="Altura de cejas"
                  className="w-full h-5 sm:h-6 accent-slate-900 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-0.5 sm:gap-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                  <span>Mirada horizontal</span>
                  <span className="font-mono-tabular text-slate-500">
                    {manualOverrides.gazeX < -0.1
                      ? 'Der.'
                      : manualOverrides.gazeX > 0.1
                        ? 'Izq.'
                        : 'Centro'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={2}
                  value={Math.round(manualOverrides.gazeX * 100)}
                  onChange={(e) =>
                    onUpdateManualOverrides({
                      gazeX: Number(e.target.value) / 100,
                    })
                  }
                  aria-label="Mirada horizontal"
                  className="w-full h-5 sm:h-6 accent-slate-900 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-0.5 sm:gap-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                  <span>Mirada vertical</span>
                  <span className="font-mono-tabular text-slate-500">
                    {manualOverrides.gazeY > 0.1
                      ? 'Arriba'
                      : manualOverrides.gazeY < -0.1
                        ? 'Abajo'
                        : 'Centro'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={2}
                  value={Math.round(manualOverrides.gazeY * 100)}
                  onChange={(e) =>
                    onUpdateManualOverrides({
                      gazeY: Number(e.target.value) / 100,
                    })
                  }
                  aria-label="Mirada vertical"
                  className="w-full h-5 sm:h-6 accent-slate-900 cursor-pointer"
                />
              </label>
            </div>
          </div>
        ) : (
          /* Tab 2: Local MP3/WAV Upload + Demo Phrase + Transport + Scrub + Mouth Intensity */
          <div className="space-y-2 max-h-[156px] sm:max-h-none overflow-y-auto pr-0.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mp3,.wav,audio/mpeg,audio/wav,audio/*"
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-label="Cargar archivo de audio MP3 o WAV"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={audioLoading}
                  className="shrink-0 inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 py-1 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{audioLoading ? 'Procesando...' : 'Cargar MP3 / WAV'}</span>
                </button>

                <button
                  type="button"
                  onClick={onLoadDemoAudio}
                  disabled={audioLoading}
                  className="shrink-0 inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 py-1 rounded-xl border border-orange-200 bg-orange-50/80 hover:bg-orange-100/80 text-[11px] sm:text-xs font-semibold text-orange-800 transition-colors whitespace-nowrap disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                >
                  <Wand2 className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                  <span>Voz de prueba (con pausas)</span>
                </button>
              </div>

              <div
                role="group"
                aria-label="Controles de reproducción de audio"
                className="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={onToggleAudioPlay}
                  disabled={!audioLabel || audioLoading}
                  aria-pressed={audioPlaying}
                  className={`inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[40px] px-3 sm:px-3.5 py-1 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                    audioPlaying
                      ? 'bg-slate-900 text-white hover:bg-slate-800'
                      : 'bg-orange-600 text-white hover:bg-orange-700'
                  }`}
                >
                  {audioPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reproducir</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onRestartAudio}
                  disabled={!audioLabel || audioLoading}
                  className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 py-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[11px] sm:text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Reiniciar</span>
                </button>
              </div>
            </div>

            {audioError && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {audioError}
              </p>
            )}

            {/* Progress Scrub Bar + Mouth Intensity */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center">
              <div className="sm:col-span-8 flex flex-col gap-0.5 sm:gap-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slate-700 truncate">
                    {audioLabel ?? 'Sin audio cargado'}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <div
                      aria-hidden="true"
                      className="w-14 h-1.5 rounded-full bg-slate-100 overflow-hidden"
                    >
                      <div
                        className="h-full bg-orange-600 transition-[width] duration-75"
                        style={{ width: `${Math.round(Math.min(1, liveAudioLevel) * 100)}%` }}
                      />
                    </div>
                    <span className="font-mono-tabular text-slate-500">
                      {formatTimeSec(audioTime)} / {formatTimeSec(audioDuration)}
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.01, audioDuration)}
                  step={0.02}
                  value={Math.min(audioTime, Math.max(0.01, audioDuration))}
                  disabled={!audioLabel || audioDuration <= 0}
                  onChange={(e) => onSeekAudio(Number(e.target.value))}
                  aria-label="Progreso del audio"
                  className="w-full h-5 sm:h-6 accent-orange-600 cursor-pointer disabled:opacity-40"
                />
              </div>

              <label className="sm:col-span-4 flex flex-col gap-0.5 sm:gap-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                  <span>Intensidad de boca</span>
                  <span className="font-mono-tabular text-slate-500">
                    {Math.round(mouthIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={150}
                  step={5}
                  value={Math.round(mouthIntensity * 100)}
                  onChange={(e) => onChangeMouthIntensity(Number(e.target.value) / 100)}
                  aria-label="Intensidad de boca"
                  className="w-full h-5 sm:h-6 accent-slate-900 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}
    </CollapsibleDockShell>
  );
}
