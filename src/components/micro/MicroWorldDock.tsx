import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Download,
  Droplets,
  Eye,
  EyeOff,
  Film,
  Layers,
  Microscope,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  Sparkles,
  Subtitles,
  Volume2,
} from 'lucide-react';
import {
  ARTHROPOD_SPECIES_CATALOG,
  type ArthropodSpeciesId,
} from '../../../assets/arthropods';
import {
  MACRO_CAMERA_PRESETS,
  MACRO_LIGHTING_PRESETS,
  MACRO_SOUNDS,
  MICRO_DEMOS,
  MICRO_EMOTIONS,
  MICRO_INTERACTIONS,
  MICRO_PARTICLE_META,
  MICRO_PERFORMANCE_PROFILES,
  MICRO_SCENARIOS,
  MICRO_SURVIVAL_ACTIONS,
  MacroAudioEngine,
  SCALE_COMPARISON_PRESET_IDS,
  SCALE_PRESETS,
  buildScaleComparisonPreset,
  convertFromMeters,
  convertToMeters,
  formatPhysicalDimension,
  type AnthillConfig,
  type ComparisonPresetId,
  type GardenProceduralConfig,
  type GardenSectorId,
  type MacroCameraPresetId,
  type MacroLightingPresetId,
  type MicroDemoId,
  type MicroEmotionId,
  type MicroInteractionId,
  type MicroParticleKindId,
  type MicroPerformanceProfileId,
  type MicroScenarioId,
  type MicroSurvivalActionId,
  type MicroWaterMode,
  type PhysicalUnitId,
  type ScalePresetId,
  type SilkWebMode,
} from '../../../assets/micro';
import type {
  MicroRecordingOptions,
  MicroRecordingResult,
} from './MicroWorldViewport';

type MicroDockTabId =
  | 'demos'
  | 'escala'
  | 'escenarios'
  | 'elenco'
  | 'agua_seda'
  | 'camara_luz'
  | 'exportar';

export interface MicroWorldDockProps {
  activeDemoId: MicroDemoId;
  scenario: MicroScenarioId;
  scalePreset: ScalePresetId;
  characterHeightMeters: number;
  lighting: MacroLightingPresetId;
  camera: MacroCameraPresetId;
  autoCamera: boolean;
  danielAction: MicroSurvivalActionId;
  danielEmotion: MicroEmotionId;
  showElena: boolean;
  showArthropod: boolean;
  arthropodSpecies: ArthropodSpeciesId;
  interaction: MicroInteractionId;
  particleKind: MicroParticleKindId;
  particleDensity: number;
  waterMode: MicroWaterMode;
  silkWebMode: SilkWebMode;
  showScaleComparison: boolean;
  comparisonPreset: ComparisonPresetId;
  showPhysicsOverlay: boolean;
  cinemaMode: boolean;
  performanceProfile: MicroPerformanceProfileId;
  gardenConfig: GardenProceduralConfig;
  anthillConfig: AnthillConfig;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  isRecording: boolean;
  recordingStatus: string;
  recordedResults: readonly MicroRecordingResult[];
  productionMode?: boolean;
  onStartHormigaProduction?: () => void;
  onLoadDemo: (demoId: MicroDemoId) => void;
  onPatchState: (patch: Record<string, unknown>) => void;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onResetCamera: () => void;
  onStartRecording: (opts: MicroRecordingOptions) => void;
  onStopRecording: () => void;
  onExportGlb: () => void;
  onExportAnimaJson: () => void;
  onOpenMicroSubtitles: () => void;
}

export const MicroWorldDock: React.FC<MicroWorldDockProps> = ({
  activeDemoId,
  scenario,
  scalePreset,
  characterHeightMeters,
  lighting,
  camera,
  autoCamera,
  danielAction,
  danielEmotion,
  showElena,
  showArthropod,
  arthropodSpecies,
  interaction,
  particleKind,
  particleDensity,
  waterMode,
  silkWebMode,
  showScaleComparison,
  comparisonPreset,
  showPhysicsOverlay,
  cinemaMode,
  performanceProfile,
  gardenConfig,
  anthillConfig,
  isPlaying,
  currentTimeSec,
  durationSec,
  isRecording,
  recordingStatus,
  recordedResults,
  productionMode = false,
  onStartHormigaProduction,
  onLoadDemo,
  onPatchState,
  onTogglePlay,
  onSeek,
  onResetCamera,
  onStartRecording,
  onStopRecording,
  onExportGlb,
  onExportAnimaJson,
  onOpenMicroSubtitles,
}) => {
  const [expanded, setExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [activeTab, setActiveTab] = useState<MicroDockTabId>('demos');
  const [unit, setUnit] = useState<PhysicalUnitId>('mm');
  const [tinyAudioFilter, setTinyAudioFilter] = useState(true);
  const [recOpts, setRecOpts] = useState<MicroRecordingOptions>({
    aspect: '9:16',
    resolution: '720p',
    fps: 30,
    segmented: false,
    segmentDurationSec: 5,
  });
  const [exportFeedback, setExportFeedback] = useState<string>('');

  const audioRef = useRef<MacroAudioEngine | null>(null);
  const playMacroSound = (soundId: (typeof MACRO_SOUNDS)[number]['id']) => {
    if (!audioRef.current) audioRef.current = new MacroAudioEngine();
    audioRef.current.setSubjectiveTinyFilter(tinyAudioFilter);
    audioRef.current.playSound(soundId);
  };

  const activeDemo = useMemo(
    () => MICRO_DEMOS.find((d) => d.id === activeDemoId) ?? MICRO_DEMOS[0],
    [activeDemoId]
  );

  // In Cinema Mode, display only one tiny corner exit button so the frame is 99% pure 3D cinema
  if (cinemaMode) {
    return (
      <div className="fixed bottom-[calc(4.1rem+env(safe-area-inset-bottom))] lg:bottom-4 right-4 z-30 flex items-center gap-2">
        {isRecording && (
          <button
            type="button"
            onClick={onStopRecording}
            className="flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold px-3.5 py-2 shadow-xl"
          >
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            Detener grabación
          </button>
        )}
        <button
          type="button"
          onClick={() => onPatchState({ cinemaMode: false })}
          aria-label="Salir del modo cine"
          className="flex items-center gap-1.5 rounded-xl bg-[#0d111a]/92 border border-slate-700 text-slate-100 hover:bg-slate-800 text-xs font-semibold px-3 py-2 shadow-xl"
        >
          <Eye className="w-3.5 h-3.5" />
          Mostrar controles
        </button>
      </div>
    );
  }

  const tabs: { id: MicroDockTabId; label: string; icon: React.ReactNode }[] = [
    { id: 'demos', label: 'Demos A–F', icon: <Clapperboard className="w-3.5 h-3.5" /> },
    { id: 'escala', label: 'Escala y Física', icon: <Ruler className="w-3.5 h-3.5" /> },
    { id: 'escenarios', label: 'Escenarios', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'elenco', label: 'Elenco e Insectos', icon: <Microscope className="w-3.5 h-3.5" /> },
    { id: 'agua_seda', label: 'Agua, Seda y Audio', icon: <Droplets className="w-3.5 h-3.5" /> },
    { id: 'camara_luz', label: 'Cámara y Luz', icon: <Camera className="w-3.5 h-3.5" /> },
    { id: 'exportar', label: 'Grabar / ANIMA', icon: <Film className="w-3.5 h-3.5" /> },
  ];

  const unitValue = convertFromMeters(characterHeightMeters, unit);

  return (
    <section
      aria-label="Estudio Micro Mundo Vol. 01"
      data-testid="micro-world-dock"
      className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:bottom-2.5 left-1/2 -translate-x-1/2 z-20 w-[calc(100vw-16px)] max-w-[1040px] rounded-2xl border border-slate-700/90 bg-[#0d111a]/95 text-slate-100 shadow-2xl overflow-hidden"
    >
      {/* Top Transport & Quick Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pausar reproducción' : 'Reproducir escena'}
            className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onSeek(0)}
            aria-label="Reiniciar tiempo a cero"
            className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-2 min-w-[130px] sm:min-w-[200px]">
            <input
              type="range"
              aria-label="Línea de tiempo micro mundo"
              min={0}
              max={durationSec}
              step={0.05}
              value={currentTimeSec}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="w-24 sm:w-36 accent-amber-400 cursor-pointer"
            />
            <span className="text-[11px] font-mono text-slate-300 tabular-nums">
              {currentTimeSec.toFixed(1)}s / {durationSec}s
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-semibold text-amber-300">
            <Sparkles className="w-3 h-3" />
            {productionMode
              ? 'PROD 01 · Hormiga (5 mm · 44 planos)'
              : `${activeDemo.code} · ${formatPhysicalDimension(characterHeightMeters)}`}
          </span>

          <button
            type="button"
            onClick={() => onPatchState({ cinemaMode: true })}
            aria-label="Activar modo cine limpio sin interfaz"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Modo cine</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Contraer panel Micro Mundo' : 'Expandir panel Micro Mundo'}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-100"
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{expanded ? 'Contraer' : 'Estudio'}</span>
          </button>
        </div>
      </div>

      {/* Expandable 7-Tab Production Controls */}
      {expanded && (
        <div>
          {/* Horizontal Tab Rail */}
          <div
            role="tablist"
            aria-label="Secciones de Micro Mundo"
            className="flex items-center gap-1 px-2.5 py-1.5 border-b border-slate-800 overflow-x-auto no-scrollbar bg-[#090c13]"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Active Tab Content */}
          <div className="p-3 max-h-[34vh] sm:max-h-[250px] overflow-y-auto">
            {/* TAB 1: DEMOS A–F */}
            {activeTab === 'demos' && (
              <div className="space-y-2.5">
                {onStartHormigaProduction && (
                  <button
                    type="button"
                    onClick={onStartHormigaProduction}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors flex flex-wrap items-center justify-between gap-2 ${
                      productionMode
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-slate-900/95 border-amber-500/40 hover:border-amber-400 text-slate-100'
                    }`}
                  >
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        Producción 01 · Archivo Insólito · 111.2 s · 44 planos · Audio maestro
                      </div>
                      <div className="text-xs font-bold mt-0.5">
                        ¿Qué pasaría si fueras del tamaño de una hormiga? (Reproducción 3D en vivo)
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-bold">
                      {productionMode ? 'Activa' : 'Reproducir 3D'}
                    </span>
                  </button>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    <strong className="text-slate-200">Archivo Insólito · Vol. 01:</strong> 6 demos interactivas editables + Producción 01 completa.
                  </span>
                  <span className="text-amber-300 font-medium">6 Demos editables y reproducibles</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {MICRO_DEMOS.map((demo) => {
                    const selected = !productionMode && demo.id === activeDemoId;
                    return (
                      <button
                        key={demo.id}
                        type="button"
                        onClick={() => onLoadDemo(demo.id)}
                        className={`text-left p-2.5 rounded-xl border transition-colors ${
                          selected
                            ? 'bg-amber-500/15 border-amber-400 text-white'
                            : 'bg-slate-900/90 border-slate-800 hover:border-slate-600 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                            {demo.code} · {demo.durationSec}s
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatPhysicalDimension(demo.characterHeightMeters)}
                          </span>
                        </div>
                        <div className="text-xs font-bold mt-0.5">{demo.title}</div>
                        <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">{demo.summary}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: ESCALA Y FÍSICA */}
            {activeTab === 'escala' && (
              <div className="space-y-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Presets de escala (Unidad base: metro · Reescalado de precisión WebGL)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SCALE_PRESETS.map((preset) => {
                      const active = scalePreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            onPatchState({
                              scalePreset: preset.id,
                              characterHeightMeters:
                                preset.id === 'custom'
                                  ? characterHeightMeters
                                  : preset.characterHeightMeters,
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                            active
                              ? 'bg-sky-500 text-slate-950 border-sky-400'
                              : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                          }`}
                        >
                          {preset.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-900 border border-slate-800 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="micro-height-input" className="text-[11px] font-semibold text-slate-200">
                        Altura física de Daniel
                      </label>
                      <div className="flex items-center gap-1">
                        {(['m', 'cm', 'mm', 'um'] as PhysicalUnitId[]).map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => setUnit(u)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              unit === u ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {u === 'um' ? 'µm' : u}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="micro-height-input"
                        type="number"
                        step="any"
                        value={Number(unitValue.toFixed(unit === 'm' ? 4 : 2))}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          if (!Number.isFinite(raw) || raw <= 0) return;
                          const meters = Math.max(0.00005, Math.min(2.0, convertToMeters(raw, unit)));
                          onPatchState({ scalePreset: 'custom', characterHeightMeters: meters });
                        }}
                        className="w-28 rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-xs font-mono text-white"
                      />
                      <span className="text-[11px] text-slate-400">
                        = {formatPhysicalDimension(characterHeightMeters)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showPhysicsOverlay}
                          onChange={(e) => onPatchState({ showPhysicsOverlay: e.target.checked })}
                          className="accent-amber-400"
                        />
                        Mostrar física de escala
                      </label>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showScaleComparison}
                          onChange={(e) => onPatchState({ showScaleComparison: e.target.checked })}
                          className="accent-sky-400"
                        />
                        Mostrar regla 3D
                      </label>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-900 border border-slate-800 p-2.5 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      Herramienta visual de comparación (dimensiones reales)
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SCALE_COMPARISON_PRESET_IDS.map((cid) => {
                        const meta = buildScaleComparisonPreset(cid, characterHeightMeters);
                        const active = comparisonPreset === cid && showScaleComparison;
                        return (
                          <button
                            key={cid}
                            type="button"
                            onClick={() =>
                              onPatchState({
                                comparisonPreset: cid,
                                showScaleComparison: true,
                              })
                            }
                            className={`text-left px-2 py-1.5 rounded-lg text-[10px] font-semibold border truncate ${
                              active
                                ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            {meta.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: ESCENARIOS (Domestic A–E, Procedural Garden F, Modular Anthill G) */}
            {activeTab === 'escenarios' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
                  {MICRO_SCENARIOS.map((sc) => {
                    const active = scenario === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() =>
                          onPatchState({
                            scenario: sc.id,
                            lighting: sc.defaultLighting,
                            camera: sc.defaultCamera,
                            arthropodSpecies: sc.defaultArthropod,
                          })
                        }
                        className={`p-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-amber-500/15 border-amber-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{sc.shortLabel}</div>
                        <div className="text-[9px] uppercase text-slate-400 mt-0.5">{sc.category}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Procedural Garden Controls */}
                {scenario === 'jardin_macro' && (
                  <div className="rounded-xl bg-slate-900 border border-emerald-700/40 p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-emerald-300">
                        Jardín Macroscópico Procedural (3 Sectores conectables)
                      </span>
                      <div className="flex gap-1">
                        {(
                          [
                            ['sector_pradera', 'Pradera'],
                            ['sector_roca_musgo', 'Rocas y musgo'],
                            ['sector_charco_hojas', 'Charco y hojas'],
                          ] as [GardenSectorId, string][]
                        ).map(([sid, lbl]) => (
                          <button
                            key={sid}
                            type="button"
                            onClick={() =>
                              onPatchState({ gardenConfig: { ...gardenConfig, sector: sid } })
                            }
                            className={`px-2 py-1 rounded text-[10px] font-semibold ${
                              gardenConfig.sector === sid
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                      <label className="space-y-1">
                        <span>Densidad hierba ({gardenConfig.vegetationDensity.toFixed(1)})</span>
                        <input
                          type="range"
                          min={0.3}
                          max={1.5}
                          step={0.1}
                          value={gardenConfig.vegetationDensity}
                          onChange={(e) =>
                            onPatchState({
                              gardenConfig: { ...gardenConfig, vegetationDensity: Number(e.target.value) },
                            })
                          }
                          className="w-full accent-emerald-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Altura hierba ({gardenConfig.grassHeight.toFixed(1)}×)</span>
                        <input
                          type="range"
                          min={0.5}
                          max={1.8}
                          step={0.1}
                          value={gardenConfig.grassHeight}
                          onChange={(e) =>
                            onPatchState({
                              gardenConfig: { ...gardenConfig, grassHeight: Number(e.target.value) },
                            })
                          }
                          className="w-full accent-emerald-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Humedad ({Math.round(gardenConfig.moisture * 100)}%)</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={gardenConfig.moisture}
                          onChange={(e) =>
                            onPatchState({
                              gardenConfig: { ...gardenConfig, moisture: Number(e.target.value) },
                            })
                          }
                          className="w-full accent-sky-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Viento ({gardenConfig.windIntensity.toFixed(1)})</span>
                        <input
                          type="range"
                          min={0}
                          max={1.5}
                          step={0.1}
                          value={gardenConfig.windIntensity}
                          onChange={(e) =>
                            onPatchState({
                              gardenConfig: { ...gardenConfig, windIntensity: Number(e.target.value) },
                            })
                          }
                          className="w-full accent-emerald-400"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Modular Anthill Controls */}
                {scenario === 'hormiguero' && (
                  <div className="rounded-xl bg-slate-900 border border-orange-700/40 p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-orange-300">
                        Hormiguero Modular (Cría: huevos/larvas/pupas · Depósito · Obreras)
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onPatchState({ anthillConfig: { ...anthillConfig, viewMode: 'scientific_cutaway' } })
                          }
                          className={`px-2 py-1 rounded text-[10px] font-semibold ${
                            anthillConfig.viewMode === 'scientific_cutaway'
                              ? 'bg-orange-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          Corte científico
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onPatchState({ anthillConfig: { ...anthillConfig, viewMode: 'cinematic' } })
                          }
                          className={`px-2 py-1 rounded text-[10px] font-semibold ${
                            anthillConfig.viewMode === 'cinematic'
                              ? 'bg-orange-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          Modo cinematográfico
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                      <label className="space-y-1">
                        <span>Túneles ({anthillConfig.tunnelCount})</span>
                        <input
                          type="range"
                          min={3}
                          max={8}
                          step={1}
                          value={anthillConfig.tunnelCount}
                          onChange={(e) =>
                            onPatchState({
                              anthillConfig: { ...anthillConfig, tunnelCount: Number(e.target.value) },
                            })
                          }
                          className="w-full accent-orange-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Obreras ({anthillConfig.antCount})</span>
                        <input
                          type="range"
                          min={4}
                          max={12}
                          step={1}
                          value={anthillConfig.antCount}
                          onChange={(e) =>
                            onPatchState({
                              anthillConfig: { ...anthillConfig, antCount: Number(e.target.value) },
                            })
                          }
                          className="w-full accent-orange-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Actividad ({anthillConfig.colonyActivity.toFixed(1)}×)</span>
                        <input
                          type="range"
                          min={0.2}
                          max={1.5}
                          step={0.1}
                          value={anthillConfig.colonyActivity}
                          onChange={(e) =>
                            onPatchState({
                              anthillConfig: { ...anthillConfig, colonyActivity: Number(e.target.value) },
                            })
                          }
                          className="w-full accent-orange-400"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 pt-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={anthillConfig.includeQueen}
                          onChange={(e) =>
                            onPatchState({
                              anthillConfig: { ...anthillConfig, includeQueen: e.target.checked },
                            })
                          }
                          className="accent-orange-400"
                        />
                        <span>Incluir reina (opcional)</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: ELENCO E INSECTOS */}
            {activeTab === 'elenco' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
                <div className="space-y-1.5">
                  <label htmlFor="micro-action-select" className="block text-[10px] font-bold uppercase text-amber-300">
                    Acción de supervivencia de Daniel (24)
                  </label>
                  <select
                    id="micro-action-select"
                    value={danielAction}
                    onChange={(e) => onPatchState({ danielAction: e.target.value })}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  >
                    {MICRO_SURVIVAL_ACTIONS.map((a) => (
                      <option key={a.id} value={a.id}>
                        [{a.category}] {a.label}
                      </option>
                    ))}
                  </select>

                  <label htmlFor="micro-emotion-select" className="block text-[10px] font-bold uppercase text-slate-400 pt-1">
                    Actuación emocional (8)
                  </label>
                  <select
                    id="micro-emotion-select"
                    value={danielEmotion}
                    onChange={(e) => onPatchState({ danielEmotion: e.target.value })}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  >
                    {MICRO_EMOTIONS.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.label}
                      </option>
                    ))}
                  </select>

                  <label className="flex items-center gap-2 pt-1 cursor-pointer text-slate-200">
                    <input
                      type="checkbox"
                      checked={showElena}
                      onChange={(e) => onPatchState({ showElena: e.target.checked })}
                      className="accent-amber-400"
                    />
                    Añadir a Elena en la misma escena
                  </label>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="micro-species-select" className="block text-[10px] font-bold uppercase text-sky-300">
                      Artrópodo unificado (tamaño real)
                    </label>
                    <label className="flex items-center gap-1 text-[10px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showArthropod}
                        onChange={(e) => onPatchState({ showArthropod: e.target.checked })}
                        className="accent-sky-400"
                      />
                      Visible
                    </label>
                  </div>
                  <select
                    id="micro-species-select"
                    value={arthropodSpecies}
                    onChange={(e) =>
                      onPatchState({ arthropodSpecies: e.target.value, showArthropod: true })
                    }
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  >
                    {ARTHROPOD_SPECIES_CATALOG.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name} ({formatPhysicalDimension(sp.realLengthMeters)})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    Motor multipata existente reutilizado en escala física real: no fuerza agresividad automática hacia humanos diminutos.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="micro-interaction-select" className="block text-[10px] font-bold uppercase text-emerald-300">
                    Interacción Humano + Artrópodo (9)
                  </label>
                  <select
                    id="micro-interaction-select"
                    value={interaction}
                    onChange={(e) => {
                      const found = MICRO_INTERACTIONS.find((i) => i.id === e.target.value);
                      if (found) {
                        onPatchState({
                          interaction: found.id,
                          arthropodSpecies: found.species,
                          danielAction: found.danielAction,
                          danielEmotion: found.danielEmotion,
                        });
                      }
                    }}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  >
                    {MICRO_INTERACTIONS.map((inter) => (
                      <option key={inter.id} value={inter.id}>
                        {inter.behaviorBasis === 'biologically_inspired' ? '● Bio:' : '◆ Dirigida:'} {inter.label}
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const curr = MICRO_INTERACTIONS.find((i) => i.id === interaction);
                    if (!curr) return null;
                    return (
                      <div className="rounded-lg bg-slate-900 border border-slate-800 p-2 text-[10px] text-slate-300">
                        <span className="font-bold text-emerald-300">
                          {curr.behaviorBasis === 'biologically_inspired'
                            ? 'Inspiración biológica'
                            : 'Ficción dirigida por usuario'}
                        </span>
                        : {curr.summary}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* TAB 5: AGUA, SEDA, PARTÍCULAS Y AUDIO MACRO */}
            {activeTab === 'agua_seda' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
                <div className="space-y-2 rounded-xl bg-slate-900 border border-slate-800 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-sky-300">
                    Agua y tensión superficial (procedural)
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        ['none', 'Sin agua'],
                        ['droplet_leaf', 'Gota en hoja'],
                        ['surface_tension_edu', 'Modo educativo'],
                        ['stream', 'Corriente + espuma'],
                      ] as [MicroWaterMode, string][]
                    ).map(([wm, lbl]) => (
                      <button
                        key={wm}
                        type="button"
                        onClick={() => onPatchState({ waterMode: wm })}
                        className={`px-2 py-1 rounded text-[10px] font-semibold ${
                          waterMode === wm ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="text-[10px] font-bold uppercase text-purple-300 pt-1">
                    Seda y telarañas vibrantes
                  </div>
                  <div className="flex gap-1">
                    {(
                      [
                        ['none', 'Sin red'],
                        ['orb_weaver', 'Orbital'],
                        ['domestic_cobweb', 'Irregular'],
                      ] as [SilkWebMode, string][]
                    ).map(([sm, lbl]) => (
                      <button
                        key={sm}
                        type="button"
                        onClick={() => onPatchState({ silkWebMode: sm })}
                        className={`flex-1 px-2 py-1 rounded text-[10px] font-semibold ${
                          silkWebMode === sm ? 'bg-purple-500 text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <p className="text-[9px] text-slate-400">
                    Nota: no todas las arañas tejen telarañas de captura; muchas cazan sin red.
                  </p>
                </div>

                <div className="space-y-2 rounded-xl bg-slate-900 border border-slate-800 p-2.5">
                  <label htmlFor="micro-particle-select" className="block text-[10px] font-bold uppercase text-amber-300">
                    Partículas micro (12 clases)
                  </label>
                  <select
                    id="micro-particle-select"
                    value={particleKind}
                    onChange={(e) => onPatchState({ particleKind: e.target.value as MicroParticleKindId })}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2 py-1.5 text-xs text-white"
                  >
                    {(Object.keys(MICRO_PARTICLE_META) as MicroParticleKindId[]).map((pk) => (
                      <option key={pk} value={pk}>
                        {MICRO_PARTICLE_META[pk].label}
                      </option>
                    ))}
                  </select>
                  <label className="block text-[10px] text-slate-300 space-y-1">
                    <span>Densidad de partículas ({Math.round(particleDensity * 100)}%)</span>
                    <input
                      type="range"
                      min={0.2}
                      max={1.5}
                      step={0.1}
                      value={particleDensity}
                      onChange={(e) => onPatchState({ particleDensity: Number(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </label>
                </div>

                <div className="space-y-1.5 rounded-xl bg-slate-900 border border-slate-800 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-emerald-300 flex items-center gap-1">
                      <Volume2 className="w-3 h-3" /> Audio Macro (13)
                    </span>
                    <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tinyAudioFilter}
                        onChange={(e) => setTinyAudioFilter(e.target.checked)}
                        className="accent-emerald-400"
                      />
                      Filtro diminuto
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1 max-h-[118px] overflow-y-auto pr-1">
                    {MACRO_SOUNDS.map((snd) => (
                      <button
                        key={snd.id}
                        type="button"
                        onClick={() => playMacroSound(snd.id)}
                        title={`${snd.classification === 'biological_real' ? 'Biológico real' : 'Estilizado cinematográfico'}: ${snd.description}`}
                        className="text-left px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[10px] text-slate-200 truncate"
                      >
                        <span className={snd.classification === 'biological_real' ? 'text-emerald-400 mr-1' : 'text-amber-400 mr-1'}>
                          •
                        </span>
                        {snd.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: CÁMARA, ILUMINACIÓN Y RENDIMIENTO iPhone 11 */}
            {activeTab === 'camara_luz' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
                <div className="space-y-1.5">
                  <label htmlFor="micro-camera-select" className="block text-[10px] font-bold uppercase text-amber-300">
                    Cámara Cinematográfica Macro (14)
                  </label>
                  <select
                    id="micro-camera-select"
                    value={camera}
                    onChange={(e) => {
                      onPatchState({ camera: e.target.value as MacroCameraPresetId });
                      onResetCamera();
                    }}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  >
                    {MACRO_CAMERA_PRESETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label} ({c.focalLengthMm}mm)
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2 pt-1">
                    <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoCamera}
                        onChange={(e) => onPatchState({ autoCamera: e.target.checked })}
                        className="accent-amber-400"
                      />
                      Auto-encuadre macro
                    </label>
                    <button
                      type="button"
                      onClick={onResetCamera}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold"
                    >
                      Recolocar
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="micro-light-select" className="block text-[10px] font-bold uppercase text-sky-300">
                    Iluminación Macro (8 Presets)
                  </label>
                  <select
                    id="micro-light-select"
                    value={lighting}
                    onChange={(e) => onPatchState({ lighting: e.target.value as MacroLightingPresetId })}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  >
                    {MACRO_LIGHTING_PRESETS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="micro-perf-select" className="block text-[10px] font-bold uppercase text-emerald-300">
                    Perfil de rendimiento (iPhone 11)
                  </label>
                  <select
                    id="micro-perf-select"
                    value={performanceProfile}
                    onChange={(e) =>
                      onPatchState({ performanceProfile: e.target.value as MicroPerformanceProfileId })
                    }
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  >
                    {(Object.keys(MICRO_PERFORMANCE_PROFILES) as MicroPerformanceProfileId[]).map((pid) => (
                      <option key={pid} value={pid}>
                        {MICRO_PERFORMANCE_PROFILES[pid].label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400">
                    {MICRO_PERFORMANCE_PROFILES[performanceProfile].summary}
                  </p>
                </div>
              </div>
            )}

            {/* TAB 7: GRABACIÓN, EXPORTACIÓN Y ANIMA 3D STUDIO */}
            {activeTab === 'exportar' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-2.5 space-y-2">
                  <div className="text-[10px] font-bold uppercase text-amber-300">
                    Grabación cinematográfica limpia (sin HUD)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['9:16', '16:9'] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => setRecOpts((o) => ({ ...o, aspect: a }))}
                        className={`px-2 py-1 rounded text-[10px] font-bold ${
                          recOpts.aspect === a ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {a}
                      </button>
                    ))}
                    {(['720p', '1080p'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRecOpts((o) => ({ ...o, resolution: r }))}
                        className={`px-2 py-1 rounded text-[10px] font-bold ${
                          recOpts.resolution === r ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                    {([24, 30] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setRecOpts((o) => ({ ...o, fps: f }))}
                        className={`px-2 py-1 rounded text-[10px] font-bold ${
                          recOpts.fps === f ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {f} FPS
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-[10px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recOpts.segmented}
                      onChange={(e) => setRecOpts((o) => ({ ...o, segmented: e.target.checked }))}
                      className="accent-amber-400"
                    />
                    Exportar en clips segmentados cada 5 s (ideal iPhone 11)
                  </label>
                  <div className="flex items-center gap-2">
                    {!isRecording ? (
                      <button
                        type="button"
                        onClick={() => onStartRecording(recOpts)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs"
                      >
                        <Film className="w-3.5 h-3.5" />
                        Grabar escena limpia
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onStopRecording}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500 text-white font-bold text-xs animate-pulse"
                      >
                        Detener y descargar
                      </button>
                    )}
                  </div>
                  {recordingStatus && (
                    <p className="text-[10px] text-sky-300">{recordingStatus}</p>
                  )}
                  {recordedResults.length > 0 && (
                    <div className="space-y-1 pt-1">
                      {recordedResults.slice(-2).map((res) => (
                        <div key={res.filename} className="rounded bg-slate-950 p-1.5 border border-slate-800">
                          <div className="flex items-center justify-between gap-2">
                            <a
                              href={res.blobUrl}
                              download={res.filename}
                              className="text-[10px] font-bold text-amber-300 underline truncate"
                            >
                              Descargar {res.filename}
                            </a>
                            <span className="text-[9px] text-slate-400">{res.extension.toUpperCase()}</span>
                          </div>
                          {!res.isHonestNativeMp4 && (
                            <p className="text-[9px] text-slate-400 mt-0.5 font-mono truncate" title={res.ffmpegHint}>
                              {res.ffmpegHint}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-slate-900 border border-slate-800 p-2.5 space-y-2">
                  <div className="text-[10px] font-bold uppercase text-emerald-300">
                    Intercambio ANIMA 3D Studio & Subtítulos
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Exporta dimensiones en metros, IDs estables, rigs, configuraciones procedurales y escena GLB sin alterar recursos existentes.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onExportAnimaJson();
                        setExportFeedback('Manifiesto JSON ANIMA 3D Studio descargado.');
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar JSON ANIMA
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onExportGlb();
                        setExportFeedback('Exportando escena Micro Mundo en formato GLB...');
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar GLB
                    </button>
                    <button
                      type="button"
                      onClick={onOpenMicroSubtitles}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                    >
                      <Subtitles className="w-3.5 h-3.5" />
                      Abrir Subtítulos (MICRO SCIENCE)
                    </button>
                  </div>
                  {exportFeedback && (
                    <p className="text-[10px] text-emerald-300">{exportFeedback}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
