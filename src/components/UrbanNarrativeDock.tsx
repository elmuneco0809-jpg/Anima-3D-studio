import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Activity,
  Brain,
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Download,
  Eye,
  Film,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Tv,
  Upload,
  Users,
  Volume2,
} from 'lucide-react';
import {
  BRAIN_VISUAL_MODES,
  CITY_EVOLUTION_STATES,
  CITY_SECTORS,
  NARRATIVE_INTERIORS,
  TIME_OF_DAY_PRESETS,
  TRAFFIC_STATES,
  URBAN_CHARACTER_ARCHETYPES,
  URBAN_PERFORMANCE_PROFILES,
  URBAN_WARDROBE_PRESETS,
  buildUrbanAnimaExchangePackage,
  evaluateNarrativeClock,
  getCityEvolutionPreset,
  playFictionalTvSpeakerAudioCue,
  type BrainVisualModeId,
  type CityEvolutionStateId,
  type CitySectorId,
  type NarrativeInteriorId,
  type NarrativeStageMode,
  type TimeOfDayId,
  type TrafficStateId,
  type UrbanArchetypeId,
  type UrbanPerformanceProfileId,
  type UrbanWardrobePresetId,
} from '../../assets/urban';
import {
  CHARACTER_INTERACTIONS,
  DIRECTOR_CAMERA_PRESETS,
  FATIGUE_PRESETS,
  LIP_SYNC_MODE_LABELS,
  NARRATIVE_AUDIO_CHANNELS,
  NARRATIVE_EXPRESSIONS,
  NARRATIVE_GAZE_MODES,
  NARRATIVE_TRACKS,
  URBAN_ANIMATIONS,
  URBAN_ANIMATION_CATEGORIES,
  URBAN_NARRATIVE_DEMOS,
  appendSceneToProject,
  buildSpanishVisemeCuesFromText,
  createFatigueProfileFromPercent,
  createFatigueProfileFromPreset,
  duplicateTimelineClip,
  evaluateNarrativeTimelineAtTime,
  extractAmplitudeEnvelope20Hz,
  getNarrativeProjectDuration,
  parseNarrativeProjectJson,
  saveNarrativeProjectToStorage,
  serializeNarrativeProject,
  synthesizeDemoDialogueWav,
  type CharacterInteractionId,
  type DirectorCameraPresetId,
  type ExpressionMixEntry,
  type FatiguePresetId,
  type NarrativeAudioChannelId,
  type NarrativeExpressionId,
  type NarrativeGazeModeId,
  type NarrativeLipSyncMode,
  type UrbanAnimationCategoryId,
  type UrbanAnimationId,
  type UrbanNarrativeDemoId,
  type UrbanNarrativeProject,
} from '../narrative';
import {
  clearExportCheckpoint,
  loadExportCheckpoint,
  type NarrativeExportProgress,
  type NarrativeSegmentExportResult,
} from '../video/narrativeExporter';
import type { UrbanNarrativeViewportHandle } from './UrbanNarrativeViewport';

type DockTabId = 'demos' | 'ciudad' | 'actuacion' | 'dialogos' | 'timeline';

export interface UrbanNarrativeDockProps {
  project: UrbanNarrativeProject;
  currentTimeSec: number;
  isPlaying: boolean;
  cameraFollowTimeline: boolean;
  brainMode: BrainVisualModeId;
  brainSymbolicVisible: boolean;
  brainHeadTransition: number;
  secondaryExpressionMix: ExpressionMixEntry | null;
  viewportRef: React.RefObject<UrbanNarrativeViewportHandle | null>;
  onChangeProject: (next: UrbanNarrativeProject) => void;
  onSeekTime: (sec: number) => void;
  onTogglePlay: () => void;
  onToggleCameraFollow: () => void;
  onSelectDemo: (demoId: UrbanNarrativeDemoId) => void;
  onSelectEpisode01?: () => void;
  onOpenFinishedOverlay?: () => void;
  onChangeBrainConfig: (next: {
    mode: BrainVisualModeId;
    symbolicVisible: boolean;
    headTransition: number;
  }) => void;
  onChangeSecondaryExpression: (mix: ExpressionMixEntry | null) => void;
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function UrbanNarrativeDock(props: UrbanNarrativeDockProps) {
  const {
    project,
    currentTimeSec,
    isPlaying,
    cameraFollowTimeline,
    brainMode,
    brainSymbolicVisible,
    brainHeadTransition,
    secondaryExpressionMix,
    viewportRef,
    onChangeProject,
    onSeekTime,
    onTogglePlay,
    onToggleCameraFollow,
    onSelectDemo,
    onSelectEpisode01,
    onOpenFinishedOverlay,
    onChangeBrainConfig,
    onChangeSecondaryExpression,
  } = props;

  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTabId>('demos');
  const [selectedActorIdx, setSelectedActorIdx] = useState(0);
  const [animCategory, setAnimCategory] = useState<UrbanAnimationCategoryId>('domesticas');
  const [narrativeClockVal, setNarrativeClockVal] = useState(0.28);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<NarrativeExportProgress | null>(null);
  const [exportedSegments, setExportedSegments] = useState<NarrativeSegmentExportResult[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const projectFileRef = useRef<HTMLInputElement | null>(null);
  const audioFileRef = useRef<HTMLInputElement | null>(null);
  const [pendingAudioChannel, setPendingAudioChannel] = useState<NarrativeAudioChannelId>('dialogo_1');
  const [lipSyncModeSelect, setLipSyncModeSelect] = useState<NarrativeLipSyncMode>('visemas_fonemas');

  const evaluated = useMemo(
    () => evaluateNarrativeTimelineAtTime(project, currentTimeSec),
    [project, currentTimeSec]
  );
  const totalDuration = useMemo(() => getNarrativeProjectDuration(project), [project]);
  const activeScene = evaluated.scene;
  const activeActors = project.characters;
  const currentActor = activeActors[selectedActorIdx] ?? activeActors[0] ?? null;
  const savedCheckpoint = useMemo(() => loadExportCheckpoint(), [exportedSegments.length, exporting]);

  const mutateActiveScene = (
    updater: (scene: UrbanNarrativeProject['scenes'][number]) => UrbanNarrativeProject['scenes'][number]
  ) => {
    const nextScenes = project.scenes.map((s) => (s.id === activeScene.id ? updater(s) : s));
    onChangeProject({ ...project, updatedAt: new Date().toISOString(), scenes: nextScenes });
  };

  const mutateActor = (
    actorId: string,
    updater: (actor: UrbanNarrativeProject['characters'][number]) => UrbanNarrativeProject['characters'][number]
  ) => {
    const nextChars = project.characters.map((c) => (c.id === actorId ? updater(c) : c));
    // Also clear conflicting scene override for immediate live feedback
    const nextScenes = project.scenes.map((s) => {
      if (s.id !== activeScene.id) return s;
      const filtered = s.characterOverrides.filter((ov) => ov.characterId !== actorId);
      if (filtered.length === s.characterOverrides.length) return s;
      return { ...s, characterOverrides: filtered };
    });
    onChangeProject({
      ...project,
      updatedAt: new Date().toISOString(),
      characters: nextChars,
      scenes: nextScenes,
    });
  };

  const handlePlayDemoADialogueAudio = () => {
    try {
      const cues =
        project.dialogues[0]?.visemeCues ??
        buildSpanishVisemeCuesFromText('¿Sigues despierta? Son las tres de la madrugada.', 0, 3.6);
      const wav = synthesizeDemoDialogueWav({
        visemeCues: cues,
        durationSec: project.dialogues[0]?.durationSec ?? 3.6,
        basePitchHz: 145,
      });
      const blob = new Blob([wav.buffer as ArrayBuffer], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.play().catch(() => {});
      setStatusMessage('Reproduciendo audio sintético legal de prueba sincronizado con visemas.');
    } catch {
      setStatusMessage('No se pudo reproducir el audio de prueba en este navegador.');
    }
  };

  const handleImportAudioFile = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    try {
      const url = URL.createObjectURL(file);
      const buf = await file.arrayBuffer();
      let durationSec = 4.0;
      let env: number[] | undefined;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const decoded = await ctx.decodeAudioData(buf.slice(0));
          durationSec = Number(decoded.duration.toFixed(2));
          env = extractAmplitudeEnvelope20Hz(decoded.getChannelData(0), decoded.sampleRate);
          await ctx.close();
        }
      } catch {
        // Fallback duration if decode fails
      }
      const trackForChannel =
        pendingAudioChannel === 'narracion'
          ? ('narracion' as const)
          : pendingAudioChannel === 'musica'
            ? ('musica' as const)
            : pendingAudioChannel === 'ambiente'
              ? ('ambiente' as const)
              : pendingAudioChannel === 'efectos'
                ? ('efectos_sonido' as const)
                : ('dialogos' as const);

      const nextClips = [
        ...project.clips,
        {
          id: `aud-${Date.now().toString(36)}`,
          trackId: trackForChannel,
          label: file.name,
          startSec: Number(currentTimeSec.toFixed(2)),
          durationSec,
          notes: `${pendingAudioChannel} · ${url}`,
        },
      ];

      const isDialogueTrack =
        pendingAudioChannel === 'dialogo_1' || pendingAudioChannel === 'dialogo_2';
      const primaryActorId =
        pendingAudioChannel === 'dialogo_1'
          ? (project.characters[0]?.id ?? 'daniel')
          : (project.characters[1]?.id ?? project.characters[0]?.id ?? 'elena');
      const otherActorId =
        project.characters.find((c) => c.id !== primaryActorId)?.id;

      const nextDialogues = isDialogueTrack
        ? [
            ...project.dialogues,
            {
              id: `dlg-${Date.now().toString(36)}`,
              channel: pendingAudioChannel,
              characterId: primaryActorId,
              interlocutorId: otherActorId,
              startSec: Number(currentTimeSec.toFixed(2)),
              durationSec,
              text: `Audio importado (${file.name})`,
              emotion: 'preocupacion' as const,
              lipSyncMode: env ? ('amplitud_aproximada' as const) : lipSyncModeSelect,
              visemeCues: [],
              amplitudeEnvelope20Hz: env,
              audioFileName: file.name,
              intensity: 0.9,
            },
          ]
        : project.dialogues;

      onChangeProject({
        ...project,
        clips: nextClips,
        dialogues: nextDialogues,
        updatedAt: new Date().toISOString(),
      });
      setStatusMessage(
        `Audio "${file.name}" importado en pista ${pendingAudioChannel} (${durationSec}s · ${env ? 'sincronización aproximada por amplitud' : 'sin envolvente'}).`
      );
    } catch {
      setStatusMessage('Error al importar el archivo de audio.');
    }
  };

  const handleImportProjectJson = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    const text = await file.text();
    const parsed = parseNarrativeProjectJson(text);
    if (parsed.project) {
      onChangeProject(parsed.project);
      onSeekTime(0);
      setStatusMessage(`Proyecto "${parsed.project.title}" restaurado correctamente.`);
    } else {
      setStatusMessage(parsed.error ?? 'Error al restaurar JSON.');
    }
  };

  const handleExportGlb = async () => {
    try {
      setStatusMessage('Generando archivo binario GLB interoperable con ANIMA 3D Studio...');
      const buffer = await viewportRef.current?.exportGlbScene();
      if (!buffer) return;
      downloadBlob(
        new Blob([buffer], { type: 'model/gltf-binary' }),
        `pedro_urban_${activeScene.stageMode}_${activeScene.interiorId}.glb`
      );
      setStatusMessage('Modelo/escena exportado en formato glTF/GLB real.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error al exportar GLB.');
    }
  };

  const handleExportAnimaExchangeJson = () => {
    const pkg = buildUrbanAnimaExchangePackage();
    downloadBlob(
      new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' }),
      'ANIMA_3D_UrbanNarrative_ExchangePackage_v1.json'
    );
    setStatusMessage(`Paquete de intercambio ANIMA 3D exportado (${pkg.assets.length} recursos + 5 demos + adaptadores).`);
  };

  const handleExportSegments = async (onlyActiveScene: boolean) => {
    if (!viewportRef.current || exporting) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setExporting(true);
    setExportProgress(null);
    setStatusMessage(
      onlyActiveScene
        ? `Exportando escena activa (${project.aspectRatio} · ${project.resolution} · ${project.fps} FPS)...`
        : `Exportando ${project.scenes.length} escenas de forma segmentada...`
    );
    try {
      const segs = await viewportRef.current.exportVideoSegments({
        sceneIndices: onlyActiveScene ? [evaluated.sceneIndex] : undefined,
        signal: ctrl.signal,
        onProgress: (p) => setExportProgress(p),
        onSegmentComplete: (seg) => {
          setExportedSegments((prev) => [seg, ...prev.slice(0, 9)]);
        },
      });
      setStatusMessage(
        `Exportación finalizada: ${segs.length} segmento(s) en formato real ${segs[0]?.formatLabel ?? 'video'}.`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Exportación detenida.');
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const addArchetypeActor = (archetypeId: UrbanArchetypeId) => {
    const meta = URBAN_CHARACTER_ARCHETYPES.find((a) => a.id === archetypeId);
    if (!meta) return;
    const nextIdx = project.characters.length;
    const newActor: UrbanNarrativeProject['characters'][number] = {
      id: `${archetypeId}_${Date.now().toString(36).slice(-4)}`,
      label: meta.label,
      sourceKind: 'urban_archetype',
      archetypeId,
      wardrobe: meta.defaultWardrobe,
      visible: true,
      position: [((nextIdx % 4) - 1.5) * 1.15, 0, -0.4 + Math.floor(nextIdx / 4) * 1.2],
      yaw: 0,
      action: 'mirar_alrededor_inquieto',
      expression: 'preocupacion',
      gazeMode: 'mirar_horizonte',
      fatigue: createFatigueProfileFromPercent(25),
    };
    onChangeProject({
      ...project,
      characters: [...project.characters, newActor],
      updatedAt: new Date().toISOString(),
    });
    setSelectedActorIdx(nextIdx);
    setStatusMessage(`Arquetipo "${meta.label}" incorporado a la escena.`);
  };

  const toggleSector = (sectorId: CitySectorId) => {
    mutateActiveScene((s) => ({
      ...s,
      stageMode: 'ciudad_exterior',
      activeSectors: { ...s.activeSectors, [sectorId]: !s.activeSectors[sectorId] },
    }));
  };

  const applyCityEvolution = (stateId: CityEvolutionStateId) => {
    const preset = getCityEvolutionPreset(stateId);
    const trafficByState: Record<CityEvolutionStateId, TrafficStateId> = {
      normalidad: 'normal',
      actividad_nocturna: 'normal',
      agotamiento_colectivo: 'congestionado',
      disrupcion_social: 'irregular',
      ciudad_silenciosa: 'detenido',
    };
    mutateActiveScene((s) => ({
      ...s,
      stageMode: 'ciudad_exterior',
      cityState: stateId,
      cityParams: { ...preset.params },
      trafficState: trafficByState[stateId],
    }));
  };

  const applyNarrativeClockVal = (phase: number) => {
    setNarrativeClockVal(phase);
    const snap = evaluateNarrativeClock(phase);
    const nextChars = project.characters.map((c) => ({
      ...c,
      fatigue: createFatigueProfileFromPercent(snap.recommendedFatiguePct),
    }));
    const nextScenes = project.scenes.map((s) =>
      s.id === activeScene.id
        ? {
            ...s,
            cityState: snap.cityState,
            cityParams: { ...snap.cityParams },
            trafficState: snap.trafficState,
            timeOfDay: snap.timeOfDay,
            weather: { ...snap.weather },
          }
        : s
    );
    onChangeProject({
      ...project,
      characters: nextChars,
      scenes: nextScenes,
      updatedAt: new Date().toISOString(),
    });
  };

  const tabItems: { id: DockTabId; label: string; icon: typeof Clapperboard }[] = [
    { id: 'demos', label: 'Ep. 01 / Demos', icon: Clapperboard },
    { id: 'ciudad', label: 'Ciudad / Int.', icon: Building2 },
    { id: 'actuacion', label: 'Actuación', icon: Users },
    { id: 'dialogos', label: 'Diálogos / Ciencia', icon: Brain },
    { id: 'timeline', label: 'Exportar Video', icon: Film },
  ];

  return (
    <div className="pointer-events-auto fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-1/2 z-20 w-[96vw] max-w-4xl -translate-x-1/2 rounded-2xl border border-white/15 bg-slate-950/90 text-slate-100 shadow-2xl backdrop-blur-xl lg:bottom-3">
      {/* Compact Top Bar: Play/Scrub + Tabs + Collapse */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            data-testid="narrative-play-toggle"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500 text-slate-950 transition hover:bg-sky-400"
            title={isPlaying ? 'Pausar línea temporal' : 'Reproducir línea temporal'}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onSeekTime(0)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
            title="Volver al inicio"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleCameraFollow}
            className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
              cameraFollowTimeline
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
            title="Alternar cámara dirigida por timeline vs cámara libre OrbitControls"
          >
            <Camera className="mr-1 inline h-3 w-3" />
            {cameraFollowTimeline ? 'Cám. Dirigida' : 'Cám. Libre'}
          </button>
          <span className="ml-1 font-mono text-[11px] text-slate-300">
            {currentTimeSec.toFixed(1)}s / {totalDuration.toFixed(1)}s
          </span>
          {onOpenFinishedOverlay && (
            <button
              type="button"
              data-testid="dock-export-mp4-btn"
              onClick={onOpenFinishedOverlay}
              className="ml-1 inline-flex items-center gap-1 rounded-lg bg-sky-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 shadow-sm hover:bg-sky-300 transition"
              title="Ver y descargar Episodio 01 en MP4 o abrir opciones de exportación"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              MP4
            </button>
          )}
        </div>

        {/* Workspace tabs */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`narrative-tab-${tab.id}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setCollapsed(false);
                }}
                className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
            title={collapsed ? 'Expandir panel' : 'Contraer panel'}
          >
            {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Global Timeline Scrubber */}
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-1.5">
        <input
          type="range"
          min={0}
          max={totalDuration}
          step={0.05}
          value={Math.min(totalDuration, currentTimeSec)}
          onChange={(e) => onSeekTime(parseFloat(e.target.value))}
          aria-label="Línea temporal narrativa"
          className="h-1.5 flex-1 cursor-pointer accent-sky-400"
        />
        <span className="hidden text-[10px] text-slate-400 sm:inline">
          Escena {evaluated.sceneIndex + 1}/{project.scenes.length}
        </span>
      </div>

      {/* Expandable Tab Content */}
      {!collapsed && (
        <div className="max-h-[34vh] overflow-y-auto px-3 py-2.5 text-xs sm:max-h-[36vh]">
          {statusMessage && (
            <div className="mb-2 flex items-center justify-between rounded-lg border border-sky-500/30 bg-sky-950/50 px-2.5 py-1.5 text-[11px] text-sky-200">
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                className="ml-2 text-sky-300 hover:text-white"
              >
                ×
              </button>
            </div>
          )}

          {/* ── TAB 1: EPISODIO 01 + DEMOS A–E ── */}
          {activeTab === 'demos' && (
            <div className="space-y-2.5">
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 ${
                  project.id === 'la_ciudad_ep01'
                    ? 'border-sky-400/70 bg-sky-500/20 text-white'
                    : 'border-sky-400/30 bg-sky-950/40 text-slate-100'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                    ARCHIVO INSÓLITO · PRODUCCIÓN COMPLETA (78 s · 35 PLANOS · 9:16)
                  </p>
                  <p className="text-xs font-bold text-white">
                    La Ciudad Que Nunca Duerme — Episodio 01: Las Tres de la Madrugada
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {onSelectEpisode01 && (
                    <button
                      type="button"
                      data-testid="load-ep01-btn"
                      onClick={() => {
                        onSelectEpisode01();
                        setStatusMessage('Episodio 01 cargado (78.0 s, 35 planos, audio maestro sincronizado).');
                      }}
                      className="rounded-lg bg-sky-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-sky-300 transition"
                    >
                      Cargar Ep. 01 (Editable)
                    </button>
                  )}
                  {onOpenFinishedOverlay && (
                    <button
                      type="button"
                      data-testid="open-ep01-mp4-btn"
                      onClick={onOpenFinishedOverlay}
                      className="rounded-lg border border-sky-300/40 bg-slate-950/70 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-slate-900 transition"
                    >
                      <Film className="mr-1 inline h-3.5 w-3.5" />
                      Ver / Descargar MP4
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                {URBAN_NARRATIVE_DEMOS.map((demo) => {
                  const active = project.id === demo.id;
                  return (
                    <button
                      key={demo.id}
                      type="button"
                      data-testid={`demo-btn-${demo.id}`}
                      onClick={() => {
                        onSelectDemo(demo.id);
                        setStatusMessage(`${demo.code} cargada: ${demo.title}`);
                      }}
                      className={`flex flex-col rounded-xl border p-2 text-left transition ${
                        active
                          ? 'border-sky-400/70 bg-sky-500/20 text-white'
                          : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="text-[10px] font-bold tracking-wider text-sky-300">
                        {demo.code}
                      </span>
                      <span className="mt-0.5 text-[11px] font-semibold leading-tight">
                        {demo.title}
                      </span>
                      <span className="mt-1 line-clamp-2 text-[10px] text-slate-400">
                        {demo.summary}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick scene jumpers for the active demo + POV/Audio instant test buttons */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {project.scenes.map((sc, idx) => (
                  <button
                    key={sc.id}
                    type="button"
                    data-testid={`demo-scene-jump-${idx}`}
                    onClick={() => onSeekTime(sc.startSec + 0.1)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      evaluated.sceneIndex === idx
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {idx + 1}. {sc.title.slice(0, 34)}
                  </button>
                ))}
                {project.id === 'demo_a_tres_madrugada' && (
                  <button
                    type="button"
                    onClick={handlePlayDemoADialogueAudio}
                    className="rounded-lg border border-pink-400/40 bg-pink-500/20 px-2.5 py-1 text-[11px] font-semibold text-pink-100 hover:bg-pink-500/30"
                  >
                    <Volume2 className="mr-1 inline h-3.5 w-3.5" />
                    Probar audio Lip-Sync
                  </button>
                )}
                {project.id === 'demo_d_algo_no_esta_bien' && (
                  <button
                    type="button"
                    data-testid="toggle-pov-objective"
                    onClick={() => onSeekTime(evaluated.isSubjectivePov ? 5.8 : 0.4)}
                    className="rounded-lg border border-violet-400/50 bg-violet-500/20 px-2.5 py-1 text-[11px] font-semibold text-violet-100 hover:bg-violet-500/30"
                  >
                    <Eye className="mr-1 inline h-3.5 w-3.5" />
                    Alternar {evaluated.isSubjectivePov ? '→ Cámara Externa (Vacío)' : '→ POV Subjetivo (Silueta)'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ── TAB 2: CIUDAD MODULAR, EVOLUCIÓN, INTERIORES, TRÁFICO & RELOJ ── */}
          {activeTab === 'ciudad' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sky-300">Modo de escenario</span>
                  <div className="flex gap-1">
                    {(['ciudad_exterior', 'interior', 'ciencia_cerebro'] as NarrativeStageMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => mutateActiveScene((s) => ({ ...s, stageMode: m }))}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          activeScene.stageMode === m ? 'bg-sky-500 text-slate-950' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {m === 'ciudad_exterior' ? 'Ciudad' : m === 'interior' ? 'Interior' : 'Cerebro'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5 City Sectors */}
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">5 Sectores modulares</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {CITY_SECTORS.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => toggleSector(sec.id)}
                        className={`rounded-md border px-2 py-1 text-[10px] font-medium ${
                          activeScene.activeSectors[sec.id]
                            ? 'border-sky-400/50 bg-sky-500/20 text-sky-100'
                            : 'border-white/10 bg-white/5 text-slate-400'
                        }`}
                      >
                        {sec.code} · {sec.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5 City Evolution States */}
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">Evolución urbana (01–05)</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {CITY_EVOLUTION_STATES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => applyCityEvolution(st.id)}
                        className={`rounded-md border px-2 py-1 text-[10px] font-medium ${
                          activeScene.cityState === st.id
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                            : 'border-white/10 bg-white/5 text-slate-300'
                        }`}
                      >
                        {st.code} {st.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Unified Narrative Clock + Time of Day + Traffic State */}
                <div className="space-y-1.5 pt-1">
                  <label className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Reloj narrativo unificado</span>
                    <span className="font-mono text-sky-300">{Math.round(narrativeClockVal * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={narrativeClockVal}
                    onChange={(e) => applyNarrativeClockVal(parseFloat(e.target.value))}
                    className="h-1.5 w-full accent-amber-400"
                  />
                  <div className="flex flex-wrap gap-1">
                    {TIME_OF_DAY_PRESETS.map((tod) => (
                      <button
                        key={tod.id}
                        type="button"
                        onClick={() =>
                          mutateActiveScene((s) => ({
                            ...s,
                            timeOfDay: tod.id as TimeOfDayId,
                            weather: {
                              ...s.weather,
                              timeOfDay: tod.id,
                              streetLighting: tod.streetLightsOn ? 0.95 : 0.08,
                            },
                          }))
                        }
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          activeScene.timeOfDay === tod.id ? 'bg-indigo-500 text-white' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {tod.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 pt-1">
                    <span className="text-[10px] text-slate-400">Tráfico:</span>
                    {TRAFFIC_STATES.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => mutateActiveScene((s) => ({ ...s, trafficState: tr.id as TrafficStateId }))}
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          activeScene.trafficState === tr.id ? 'bg-emerald-500 text-slate-950 font-semibold' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {tr.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: On-Demand Interiors + Granular City/Home/Supermarket/TV controls */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <span className="font-semibold text-emerald-300">Interiores bajo demanda (1 activo en RAM)</span>
                <div className="flex flex-wrap gap-1">
                  {NARRATIVE_INTERIORS.map((intr) => (
                    <button
                      key={intr.id}
                      type="button"
                      data-testid={`interior-btn-${intr.id}`}
                      onClick={() =>
                        mutateActiveScene((s) => ({
                          ...s,
                          stageMode: 'interior',
                          interiorId: intr.id as NarrativeInteriorId,
                        }))
                      }
                      className={`rounded-md border px-2 py-1 text-[10px] font-medium ${
                        activeScene.stageMode === 'interior' && activeScene.interiorId === intr.id
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      {intr.shortLabel}
                    </button>
                  ))}
                </div>

                {/* Contextual sliders: City granular params OR Home/Supermarket/TV */}
                {activeScene.stageMode === 'ciudad_exterior' ? (
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1 text-[10px]">
                    {(
                      [
                        ['pedestrianDensity', 'Peatones'],
                        ['trafficDensity', 'Tráfico'],
                        ['activityLevel', 'Actividad'],
                        ['cleanliness', 'Limpieza'],
                        ['publicServiceStatus', 'Servicios'],
                        ['abandonedVehicles', 'Autos aband.'],
                        ['emergencyPresence', 'Emergencias'],
                        ['lightsIntensity', 'Alumbrado'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="space-y-0.5">
                        <div className="flex justify-between">
                          <span className="text-slate-300">{label}</span>
                          <span className="font-mono text-sky-300">
                            {Math.round(activeScene.cityParams[key] * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={activeScene.cityParams[key]}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            mutateActiveScene((s) => ({
                              ...s,
                              cityParams: { ...s.cityParams, [key]: val },
                            }));
                          }}
                          className="h-1 w-full accent-sky-400"
                        />
                      </label>
                    ))}
                  </div>
                ) : activeScene.interiorId === 'supermercado' ? (
                  <div className="space-y-1.5 pt-1">
                    <label className="flex justify-between text-[11px]">
                      <span>Abastecimiento de estanterías</span>
                      <span className="font-mono text-emerald-300">
                        {Math.round(activeScene.supermarketStockLevel * 100)}%
                      </span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activeScene.supermarketStockLevel}
                      onChange={(e) =>
                        mutateActiveScene((s) => ({
                          ...s,
                          supermarketStockLevel: parseFloat(e.target.value),
                        }))
                      }
                      className="h-1.5 w-full accent-emerald-400"
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5 pt-1 text-[10px]">
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['interiorLightLevel', 'Luz interior'],
                          ['clutterLevel', 'Desorden casa'],
                          ['doorOpen', 'Puerta abierta'],
                          ['curtainsOpen', 'Cortinas'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <label key={k}>
                          <div className="flex justify-between">
                            <span>{lbl}</span>
                            <span className="font-mono text-emerald-300">
                              {Math.round(activeScene.homeControls[k] * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={activeScene.homeControls[k]}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              mutateActiveScene((s) => ({
                                ...s,
                                homeControls: { ...s.homeControls, [k]: val },
                              }));
                            }}
                            className="h-1 w-full accent-emerald-400"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          mutateActiveScene((s) => ({
                            ...s,
                            homeControls: { ...s.homeControls, tvOn: !s.homeControls.tvOn },
                          }))
                        }
                        className={`rounded-md border px-2 py-1 text-[10px] font-semibold ${
                          activeScene.homeControls.tvOn
                            ? 'border-sky-400/50 bg-sky-500/20 text-sky-100'
                            : 'border-white/10 bg-white/5 text-slate-400'
                        }`}
                      >
                        <Tv className="mr-1 inline h-3 w-3" />
                        TV {activeScene.homeControls.tvOn ? 'Encendida' : 'Apagada'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playFictionalTvSpeakerAudioCue();
                          setStatusMessage('Emitiendo señal ficticia con filtro de altavoz de TV.');
                        }}
                        className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/10"
                      >
                        Audio TV (Filtro)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB 3: ACTUACIÓN HUMANA, FATIGA 0–100%, 45 ANIMACIONES & 16 INTERACCIONES IK ── */}
          {activeTab === 'actuacion' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-semibold text-sky-300">Personajes en escena ({activeActors.length})</span>
                  <select
                    aria-label="Añadir arquetipo urbano"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        addArchetypeActor(e.target.value as UrbanArchetypeId);
                        e.target.value = '';
                      }
                    }}
                    className="rounded-md border border-white/15 bg-slate-900 px-2 py-1 text-[10px] text-slate-100"
                  >
                    <option value="">+ Añadir arquetipo (13)...</option>
                    {URBAN_CHARACTER_ARCHETYPES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Actor selector pills */}
                <div className="flex flex-wrap gap-1">
                  {activeActors.map((a, i) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setSelectedActorIdx(i)}
                      className={`rounded-md border px-2 py-1 text-[10px] font-semibold ${
                        selectedActorIdx === i
                          ? 'border-sky-400 bg-sky-500/25 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      {a.label} ({a.fatigue.levelPercent}%)
                    </button>
                  ))}
                  {activeActors.length === 0 && (
                    <span className="text-[11px] text-slate-400">
                      Añade un arquetipo urbano o carga DEMO A/C para editar actuaciones individuales.
                    </span>
                  )}
                </div>

                {currentActor && (
                  <>
                    {/* Fatigue 0–100% + 5 Presets */}
                    <div className="space-y-1 border-t border-white/10 pt-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-amber-300">
                          <Activity className="mr-1 inline h-3 w-3" />
                          Agotamiento narrativo (independiente)
                        </span>
                        <span className="font-mono text-amber-200">{currentActor.fatigue.levelPercent}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={2}
                        value={currentActor.fatigue.levelPercent}
                        onChange={(e) =>
                          mutateActor(currentActor.id, (a) => ({
                            ...a,
                            fatigue: createFatigueProfileFromPercent(parseInt(e.target.value, 10)),
                          }))
                        }
                        className="h-1.5 w-full accent-amber-400"
                      />
                      <div className="flex flex-wrap gap-1">
                        {FATIGUE_PRESETS.map((fp) => (
                          <button
                            key={fp.id}
                            type="button"
                            onClick={() =>
                              mutateActor(currentActor.id, (a) => ({
                                ...a,
                                fatigue: createFatigueProfileFromPreset(fp.id as FatiguePresetId),
                              }))
                            }
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              currentActor.fatigue.presetId === fp.id
                                ? 'bg-amber-500 text-slate-950 font-semibold'
                                : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {fp.code} {fp.shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 8 Reusable Wardrobes */}
                    <div className="flex flex-wrap items-center gap-1 pt-1">
                      <span className="text-[10px] text-slate-400">Vestuario:</span>
                      {URBAN_WARDROBE_PRESETS.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() =>
                            mutateActor(currentActor.id, (a) => ({
                              ...a,
                              wardrobe: w.id as UrbanWardrobePresetId,
                            }))
                          }
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            currentActor.wardrobe === w.id ? 'bg-emerald-500 text-slate-950 font-semibold' : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {w.shortLabel}
                        </button>
                      ))}
                    </div>

                    {/* 17 Blendable Expressions + Gaze */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-slate-400">Expresión principal (17)</span>
                        <select
                          value={currentActor.expression}
                          onChange={(e) =>
                            mutateActor(currentActor.id, (a) => ({
                              ...a,
                              expression: e.target.value as NarrativeExpressionId,
                            }))
                          }
                          className="w-full rounded-md border border-white/15 bg-slate-900 px-2 py-1 text-[11px]"
                        >
                          {NARRATIVE_EXPRESSIONS.map((ex) => (
                            <option key={ex.id} value={ex.id}>
                              {ex.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-slate-400">Atención visual / Mirada (8)</span>
                        <select
                          value={currentActor.gazeMode}
                          onChange={(e) =>
                            mutateActor(currentActor.id, (a) => ({
                              ...a,
                              gazeMode: e.target.value as NarrativeGazeModeId,
                            }))
                          }
                          className="w-full rounded-md border border-white/15 bg-slate-900 px-2 py-1 text-[11px]"
                        >
                          {NARRATIVE_GAZE_MODES.map((gz) => (
                            <option key={gz.id} value={gz.id}>
                              {gz.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Secondary expression blend slider */}
                    <div className="flex items-center gap-2 pt-1">
                      <select
                        value={secondaryExpressionMix?.expression ?? 'neutral'}
                        onChange={(e) =>
                          onChangeSecondaryExpression({
                            expression: e.target.value as NarrativeExpressionId,
                            weight: secondaryExpressionMix?.weight ?? 0.45,
                          })
                        }
                        className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-[10px]"
                      >
                        {NARRATIVE_EXPRESSIONS.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            Mezcla: {ex.shortLabel}
                          </option>
                        ))}
                      </select>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={secondaryExpressionMix?.weight ?? 0}
                        onChange={(e) =>
                          onChangeSecondaryExpression({
                            expression: secondaryExpressionMix?.expression ?? 'preocupacion',
                            weight: parseFloat(e.target.value),
                          })
                        }
                        className="h-1 flex-1 accent-pink-400"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Right Column: 45 Narrative Animations + 16 Synchronized IK Interactions */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-semibold text-violet-300">45 Animaciones humanas</span>
                  <div className="flex gap-1">
                    {URBAN_ANIMATION_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setAnimCategory(cat.id)}
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          animCategory === cat.id ? 'bg-violet-500 text-white font-semibold' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {cat.id === 'domesticas' ? 'Dom.' : cat.id === 'agotamiento' ? 'Fatiga' : cat.id === 'emocionales' ? 'Emoc.' : 'Méd.'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                  {URBAN_ANIMATIONS.filter((a) => a.category === animCategory).map((anim) => (
                    <button
                      key={anim.id}
                      type="button"
                      disabled={!currentActor}
                      onClick={() =>
                        currentActor &&
                        mutateActor(currentActor.id, (a) => ({
                          ...a,
                          action: anim.id as UrbanAnimationId,
                        }))
                      }
                      className={`rounded-md border px-2 py-0.5 text-[10px] ${
                        currentActor?.action === anim.id
                          ? 'border-violet-400 bg-violet-500/25 text-white font-semibold'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {anim.shortLabel}
                    </button>
                  ))}
                </div>

                {/* 16 Synchronized Two-Character Interactions with 2-Bone Arm IK */}
                <div className="border-t border-white/10 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-300">
                      16 Interacciones sincronizadas (IK contacto)
                    </span>
                    {activeScene.interaction && (
                      <button
                        type="button"
                        onClick={() => mutateActiveScene((s) => ({ ...s, interaction: null }))}
                        className="text-[10px] text-rose-300 hover:underline"
                      >
                        Desactivar
                      </button>
                    )}
                  </div>
                  <div className="mt-1 flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                    {CHARACTER_INTERACTIONS.map((inter) => (
                      <button
                        key={inter.id}
                        type="button"
                        onClick={() =>
                          mutateActiveScene((s) => ({
                            ...s,
                            interaction: {
                              interactionId: inter.id as CharacterInteractionId,
                              initiatorId: project.characters[0]?.id ?? 'daniel',
                              receiverId: project.characters[1]?.id ?? project.characters[0]?.id ?? 'elena',
                              anchorPosition: [0, 0, 0],
                              anchorYaw: 0,
                              distanceMeters: inter.defaultDistanceMeters,
                            },
                          }))
                        }
                        className={`rounded border px-2 py-0.5 text-[10px] ${
                          activeScene.interaction?.interactionId === inter.id
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100 font-semibold'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {inter.shortLabel}
                        {inter.usesPhysicalContactIK ? ' · IK' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 4: DIÁLOGOS / LIP-SYNC + CIENCIA DEL SUEÑO + PERCEPCIÓN ALTERADA POV ── */}
          {activeTab === 'dialogos' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-pink-300">Diálogos (6 pistas) & Lip Sync</span>
                  <button
                    type="button"
                    onClick={() => audioFileRef.current?.click()}
                    className="rounded-md bg-pink-500/25 px-2 py-1 text-[10px] font-semibold text-pink-100 ring-1 ring-pink-400/40 hover:bg-pink-500/35"
                  >
                    <Upload className="mr-1 inline h-3 w-3" />
                    Importar WAV/MP3
                  </button>
                  <input
                    ref={audioFileRef}
                    type="file"
                    accept="audio/wav,audio/mpeg,.wav,.mp3"
                    onChange={handleImportAudioFile}
                    className="hidden"
                  />
                </div>

                {/* 6 audio channels */}
                <div className="flex flex-wrap gap-1">
                  {NARRATIVE_AUDIO_CHANNELS.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setPendingAudioChannel(ch.id)}
                      className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                        pendingAudioChannel === ch.id
                          ? 'bg-pink-500 text-slate-950 font-semibold'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {ch.shortLabel} (
                      {ch.id === 'dialogo_1' || ch.id === 'dialogo_2'
                        ? project.dialogues.filter((d) => d.channel === ch.id).length
                        : project.clips.filter((c) => c.notes?.startsWith(ch.id)).length}
                      )
                    </button>
                  ))}
                </div>

                {/* Explicit Dual Lip-Sync mode badge (never misrepresents amplitude as phonetic) */}
                <div className="rounded-lg border border-white/10 bg-slate-900/70 p-2 text-[10px]">
                  <div className="flex gap-1.5">
                    {(['visemas_fonemas', 'amplitud_aproximada'] as NarrativeLipSyncMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setLipSyncModeSelect(m)}
                        className={`rounded px-2 py-0.5 font-semibold ${
                          lipSyncModeSelect === m ? 'bg-sky-500 text-slate-950' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {LIP_SYNC_MODE_LABELS[m].badge}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-slate-400">{LIP_SYNC_MODE_LABELS[lipSyncModeSelect].accuracyNotice}</p>
                </div>

                {/* Altered Perception POV controls */}
                <div className="space-y-1 border-t border-white/10 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-violet-300">
                      <Sparkles className="mr-1 inline h-3 w-3" />
                      Percepción alterada (sin destellos)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        mutateActiveScene((s) => {
                          const nextPov = s.cameraPreset !== 'camara_subjetiva_pov';
                          return {
                            ...s,
                            cameraPreset: nextPov ? 'camara_subjetiva_pov' : 'plano_medio',
                            alteredPerception: { ...s.alteredPerception, enabled: nextPov },
                          };
                        })
                      }
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        evaluated.isSubjectivePov ? 'bg-violet-500 text-white' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {evaluated.isSubjectivePov ? 'POV Activo' : 'Cámara Externa'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    {(
                      [
                        ['blur', 'Desenfoque'],
                        ['doubleVision', 'Visión doble'],
                        ['desaturation', 'Desaturación'],
                        ['peripheralDarkening', 'Oscur. periférico'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <label key={k}>
                        <div className="flex justify-between">
                          <span>{lbl}</span>
                          <span>{Math.round(activeScene.alteredPerception[k] * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={activeScene.alteredPerception[k]}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            mutateActiveScene((s) => ({
                              ...s,
                              alteredPerception: { ...s.alteredPerception, [k]: val },
                            }));
                          }}
                          className="h-1 w-full accent-violet-400"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Brain & Sleep Scientific Visualization (Anatomical vs Symbolic!) */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-cyan-300">
                    <Brain className="mr-1 inline h-3.5 w-3.5" />
                    Neurociencia y Sueño 3D
                  </span>
                  <button
                    type="button"
                    data-testid="open-brain-science-btn"
                    onClick={() => mutateActiveScene((s) => ({ ...s, stageMode: 'ciencia_cerebro' }))}
                    className="rounded-md bg-cyan-500/25 px-2 py-0.5 text-[10px] font-semibold text-cyan-100 ring-1 ring-cyan-400/40"
                  >
                    Abrir Cerebro 3D
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  {BRAIN_VISUAL_MODES.map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => {
                        mutateActiveScene((s) => ({ ...s, stageMode: 'ciencia_cerebro' }));
                        onChangeBrainConfig({
                          mode: bm.id,
                          symbolicVisible: bm.kind === 'simbolico_conceptual',
                          headTransition: brainHeadTransition,
                        });
                      }}
                      className={`rounded border px-2 py-0.5 text-[10px] ${
                        brainMode === bm.id
                          ? 'border-cyan-400 bg-cyan-500/25 text-white font-semibold'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      {bm.shortLabel}
                    </button>
                  ))}
                </div>

                {/* Explicit Anatomical vs Symbolic Distinction Notice */}
                <div className="rounded-lg border border-cyan-500/25 bg-slate-900/70 p-2 text-[10px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300">
                      {BRAIN_VISUAL_MODES.find((b) => b.id === brainMode)?.badge}
                    </span>
                    <label className="flex items-center gap-1 text-slate-300">
                      <input
                        type="checkbox"
                        checked={brainSymbolicVisible}
                        onChange={(e) =>
                          onChangeBrainConfig({
                            mode: brainMode,
                            symbolicVisible: e.target.checked,
                            headTransition: brainHeadTransition,
                          })
                        }
                      />
                      Capa simbólica
                    </label>
                  </div>
                  <p className="mt-1 text-slate-400">
                    {BRAIN_VISUAL_MODES.find((b) => b.id === brainMode)?.disclaimer}
                  </p>
                </div>

                <label className="block space-y-0.5 text-[10px]">
                  <div className="flex justify-between">
                    <span>Transición cabeza → interior cerebral</span>
                    <span className="font-mono text-cyan-300">{Math.round(brainHeadTransition * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={brainHeadTransition}
                    onChange={(e) =>
                      onChangeBrainConfig({
                        mode: brainMode,
                        symbolicVisible: brainSymbolicVisible,
                        headTransition: parseFloat(e.target.value),
                      })
                    }
                    className="h-1.5 w-full accent-cyan-400"
                  />
                </label>
              </div>
            </div>
          )}

          {/* ── TAB 5: 15-TRACK TIMELINE, 17 CAMERAS, PROFILES, SEGMENTED EXPORT & ANIMA EXCHANGE ── */}
          {activeTab === 'timeline' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-300">
                    Línea temporal ({NARRATIVE_TRACKS.length} pistas)
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const next = appendSceneToProject(project, `Escena ${project.scenes.length + 1}`);
                        onChangeProject(next);
                        setStatusMessage('Nueva escena añadida a la línea temporal.');
                      }}
                      className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 ring-1 ring-emerald-400/40"
                    >
                      <Plus className="mr-0.5 inline h-3 w-3" />
                      Escena
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        saveNarrativeProjectToStorage(project);
                        downloadBlob(
                          new Blob([serializeNarrativeProject(project)], { type: 'application/json' }),
                          `${project.id}.narrative.json`
                        );
                        setStatusMessage('Proyecto guardado en navegador y descargado como JSON.');
                      }}
                      className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200 ring-1 ring-sky-400/40"
                    >
                      <Save className="mr-0.5 inline h-3 w-3" />
                      Guardar
                    </button>
                    <button
                      type="button"
                      onClick={() => projectFileRef.current?.click()}
                      className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-200"
                    >
                      Restaurar
                    </button>
                    <input
                      ref={projectFileRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportProjectJson}
                      className="hidden"
                    />
                  </div>
                </div>

                {/* 17 Director Camera Presets */}
                <label className="block space-y-0.5">
                  <span className="text-[10px] text-slate-400">Director cinematográfico (17 presets)</span>
                  <select
                    value={activeScene.cameraPreset}
                    onChange={(e) => {
                      const presetId = e.target.value as DirectorCameraPresetId;
                      const preset = DIRECTOR_CAMERA_PRESETS.find((c) => c.id === presetId);
                      if (!preset) return;
                      mutateActiveScene((s) => ({
                        ...s,
                        cameraPreset: presetId,
                        cameraFov: preset.defaultFov,
                        alteredPerception: {
                          ...s.alteredPerception,
                          enabled: preset.isSubjectivePov ? true : s.alteredPerception.enabled,
                        },
                      }));
                    }}
                    className="w-full rounded-md border border-white/15 bg-slate-900 px-2 py-1 text-[11px]"
                  >
                    {DIRECTOR_CAMERA_PRESETS.map((cam) => (
                      <option key={cam.id} value={cam.id}>
                        {cam.label} (FOV {cam.defaultFov}°)
                      </option>
                    ))}
                  </select>
                </label>

                {/* Compact 15-track overview + clip duplicator */}
                <div className="max-h-24 space-y-1 overflow-y-auto pr-1">
                  {NARRATIVE_TRACKS.map((tr) => {
                    const clipsOnTrack = project.clips.filter((c) => c.trackId === tr.id);
                    return (
                      <div key={tr.id} className="flex items-center gap-1.5 text-[10px]">
                        <span
                          className="w-24 shrink-0 truncate font-medium"
                          style={{ color: tr.colorHex }}
                        >
                          {tr.label}
                        </span>
                        <div className="flex flex-1 flex-wrap gap-1 rounded bg-slate-900/70 px-1.5 py-0.5">
                          {clipsOnTrack.length === 0 ? (
                            <span className="text-slate-600">—</span>
                          ) : (
                            clipsOnTrack.map((clip) => (
                              <button
                                key={clip.id}
                                type="button"
                                onClick={() => onChangeProject(duplicateTimelineClip(project, clip.id))}
                                title="Clic para duplicar clip"
                                className="rounded bg-white/10 px-1.5 text-[9px] text-slate-200 hover:bg-white/20"
                              >
                                {clip.label.slice(0, 18)} ({clip.durationSec}s) +
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Performance Profiles, Segmented Export & ANIMA 3D Exchange + ZIP */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-semibold text-sky-300">Perfil (iPhone 11 / Exportación)</span>
                  <div className="flex gap-1">
                    {URBAN_PERFORMANCE_PROFILES.map((pf) => (
                      <button
                        key={pf.id}
                        type="button"
                        onClick={() =>
                          onChangeProject({
                            ...project,
                            performanceProfile: pf.id as UrbanPerformanceProfileId,
                          })
                        }
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          project.performanceProfile === pf.id
                            ? 'bg-sky-500 text-slate-950 font-semibold'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {pf.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Format / Resolution / FPS selectors */}
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  {(['16:9', '9:16'] as const).map((ar) => (
                    <button
                      key={ar}
                      type="button"
                      onClick={() => onChangeProject({ ...project, aspectRatio: ar })}
                      className={`rounded px-2 py-0.5 font-semibold ${
                        project.aspectRatio === ar ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {ar}
                    </button>
                  ))}
                  {(['720p', '1080p', '2160p'] as const).map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => onChangeProject({ ...project, resolution: res })}
                      className={`rounded px-2 py-0.5 font-semibold ${
                        project.resolution === res ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                  {([24, 30] as const).map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => onChangeProject({ ...project, fps })}
                      className={`rounded px-2 py-0.5 font-semibold ${
                        project.fps === fps ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {fps} FPS
                    </button>
                  ))}
                </div>

                {/* Segmented Export Actions */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportSegments(true)}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    Exportar escena actual
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportSegments(false)}
                    className="rounded-lg bg-sky-500 px-2.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                  >
                    Exportar por segmentos ({project.scenes.length})
                  </button>
                  {exporting && (
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      className="rounded-lg bg-rose-500 px-2.5 py-1 text-[10px] font-bold text-white"
                    >
                      Cancelar
                    </button>
                  )}
                </div>

                {exportProgress && (
                  <div className="space-y-0.5 text-[10px]">
                    <div className="flex justify-between text-sky-200">
                      <span>{exportProgress.sceneTitle.slice(0, 32)}</span>
                      <span>{Math.round(exportProgress.overallProgress * 100)}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-emerald-400 transition-all"
                        style={{ width: `${Math.round(exportProgress.overallProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {exportedSegments.length > 0 && (
                  <div className="space-y-1 rounded-lg bg-slate-900/75 p-1.5 text-[10px]">
                    {exportedSegments.slice(0, 2).map((seg) => (
                      <div key={seg.url} className="flex flex-wrap items-center justify-between gap-1">
                        <a
                          href={seg.url}
                          download={seg.fileName}
                          className="font-semibold text-emerald-300 underline"
                        >
                          <Download className="mr-1 inline h-3 w-3" />
                          {seg.fileName} ({seg.formatLabel})
                        </a>
                        {seg.ffmpegConvertHint && (
                          <span className="block w-full truncate font-mono text-[9px] text-slate-400" title={seg.ffmpegConvertHint}>
                            Conversión MP4: {seg.ffmpegConvertHint}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {savedCheckpoint && !exporting && (
                  <div className="flex items-center justify-between rounded bg-amber-500/15 px-2 py-1 text-[10px] text-amber-200">
                    <span>
                      Punto de recuperación: {savedCheckpoint.completedSceneIndices.length}/{savedCheckpoint.totalScenes} escenas
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        clearExportCheckpoint();
                        setStatusMessage('Punto de recuperación limpiado.');
                      }}
                      className="underline"
                    >
                      Limpiar
                    </button>
                  </div>
                )}

                {/* ANIMA 3D Studio Exchange + GLB (generated on-the-fly, 0 bytes on disk) */}
                <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-2">
                  <button
                    type="button"
                    onClick={handleExportGlb}
                    className="rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    Exportar .GLB
                  </button>
                  <button
                    type="button"
                    onClick={handleExportAnimaExchangeJson}
                    className="rounded-md border border-indigo-400/40 bg-indigo-500/15 px-2 py-1 text-[10px] font-semibold text-indigo-200 hover:bg-indigo-500/25"
                  >
                    Paquete ANIMA JSON
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
