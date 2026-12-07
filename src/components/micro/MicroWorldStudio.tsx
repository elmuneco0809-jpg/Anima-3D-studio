import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_ANTHILL_CONFIG,
  DEFAULT_GARDEN_CONFIG,
  HORMIGA_PROD_AUDIO_URL,
  HORMIGA_PROD_DURATION_SEC,
  getMicroDemo,
  type AnthillConfig,
  type ComparisonPresetId,
  type GardenProceduralConfig,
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
  type MicroWorldStateSnapshot,
  type ScalePresetId,
  type SilkWebMode,
} from '../../../assets/micro';
import type { ArthropodSpeciesId } from '../../../assets/arthropods';
import {
  MicroWorldViewport,
  type MicroRecordingOptions,
  type MicroRecordingResult,
  type MicroWorldViewportHandle,
} from './MicroWorldViewport';
import { MicroWorldDock } from './MicroWorldDock';

interface MicroStudioState {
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
  durationSec: number;
}

function buildStateFromDemo(
  demoId: MicroDemoId,
  perf: MicroPerformanceProfileId
): MicroStudioState {
  const demo = getMicroDemo(demoId);
  return {
    activeDemoId: demo.id,
    scenario: demo.scenario,
    scalePreset: demo.scalePreset,
    characterHeightMeters: demo.characterHeightMeters,
    lighting: demo.lighting,
    camera: demo.camera,
    autoCamera: true,
    danielAction: demo.danielAction,
    danielEmotion: demo.danielEmotion,
    showElena: demo.showElena,
    showArthropod: demo.showArthropod,
    arthropodSpecies: demo.arthropodSpecies,
    interaction: demo.interaction,
    particleKind: demo.particleKind,
    particleDensity: 1.0,
    waterMode: demo.waterMode,
    silkWebMode: demo.silkWebMode,
    showScaleComparison: demo.showScaleComparison,
    comparisonPreset: demo.comparisonPreset,
    showPhysicsOverlay: demo.showPhysicsOverlay,
    cinemaMode: false,
    performanceProfile: perf,
    gardenConfig: { ...DEFAULT_GARDEN_CONFIG },
    anthillConfig: { ...DEFAULT_ANTHILL_CONFIG },
    durationSec: demo.durationSec,
  };
}

export interface MicroWorldStudioProps {
  initialDemoId?: MicroDemoId;
  initialProductionMode?: boolean;
  onOpenMicroSubtitles: () => void;
}

export const MicroWorldStudio: React.FC<MicroWorldStudioProps> = ({
  initialDemoId = 'demo_a_despertar',
  initialProductionMode = false,
  onOpenMicroSubtitles,
}) => {
  const viewportRef = useRef<MicroWorldViewportHandle | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const urlParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isRenderMode = urlParams?.get('renderMode') === '1';
  const initialProdMode = initialProductionMode || urlParams?.get('prod') === 'hormiga';

  const defaultPerf: MicroPerformanceProfileId =
    typeof window !== 'undefined' && window.innerWidth < 768 && !isRenderMode
      ? 'mobile_preview'
      : 'balanced';

  const [productionMode, setProductionMode] = useState<boolean>(initialProdMode);
  const [state, setState] = useState<MicroStudioState>(() => {
    const base = buildStateFromDemo(initialDemoId, defaultPerf);
    if (isRenderMode) {
      base.cinemaMode = true;
      base.showPhysicsOverlay = false;
      base.showScaleComparison = false;
    }
    if (initialProdMode) {
      base.durationSec = HORMIGA_PROD_DURATION_SEC;
    }
    return base;
  });

  const [isPlaying, setIsPlaying] = useState(() => {
    if (isRenderMode) return false;
    if (typeof window === 'undefined') return true;
    return urlParams?.get('paused') !== '1';
  });
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [seekSec, setSeekSec] = useState<number | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState('');
  const [recordedResults, setRecordedResults] = useState<MicroRecordingResult[]>([]);

  // Synchronize Alberto Rodríguez master audio during interactive Production 01 playback
  useEffect(() => {
    if (isRenderMode || !productionMode) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio(HORMIGA_PROD_AUDIO_URL);
      audioRef.current.preload = 'auto';
    }
    const audio = audioRef.current;
    if (isPlaying) {
      if (Math.abs(audio.currentTime - currentTimeSec) > 0.45) {
        audio.currentTime = Math.min(HORMIGA_PROD_DURATION_SEC, Math.max(0, currentTimeSec));
      }
      void audio.play().catch(() => undefined);
    } else {
      audio.pause();
    }
  }, [productionMode, isPlaying, isRenderMode]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handleLoadDemo = useCallback((demoId: MicroDemoId) => {
    setProductionMode(false);
    setState((prev) => buildStateFromDemo(demoId, prev.performanceProfile));
    setCurrentTimeSec(0);
    setSeekSec(0);
    setIsPlaying(true);
    viewportRef.current?.resetCameraToPreset();
  }, []);

  const handleStartHormigaProduction = useCallback(() => {
    setProductionMode(true);
    setState((prev) => ({
      ...prev,
      durationSec: HORMIGA_PROD_DURATION_SEC,
      characterHeightMeters: 0.005,
      showPhysicsOverlay: false,
      showScaleComparison: false,
    }));
    setCurrentTimeSec(0);
    setSeekSec(0);
    setIsPlaying(true);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  }, []);

  const handlePatchState = useCallback((patch: Record<string, unknown>) => {
    setState((prev) => ({ ...prev, ...patch } as MicroStudioState));
  }, []);

  const handleSeek = useCallback((sec: number) => {
    setCurrentTimeSec(sec);
    setSeekSec(sec);
    if (audioRef.current && productionMode) {
      audioRef.current.currentTime = Math.min(HORMIGA_PROD_DURATION_SEC, Math.max(0, sec));
    }
  }, [productionMode]);

  const handleStartRecording = useCallback((opts: MicroRecordingOptions) => {
    setState((prev) => ({ ...prev, cinemaMode: true }));
    setIsPlaying(true);
    viewportRef.current?.startRecording(opts);
  }, []);

  const handleStopRecording = useCallback(() => {
    viewportRef.current?.stopRecording();
    setState((prev) => ({ ...prev, cinemaMode: false }));
  }, []);

  const handleExportAnimaJson = useCallback(() => {
    const snapshot: MicroWorldStateSnapshot = {
      activeDemoId: state.activeDemoId,
      scenario: state.scenario,
      scalePreset: state.scalePreset,
      characterHeightMeters: state.characterHeightMeters,
      lighting: state.lighting,
      camera: state.camera,
      danielAction: state.danielAction,
      danielEmotion: state.danielEmotion,
      showElena: state.showElena,
      arthropodSpecies: state.arthropodSpecies,
      interaction: state.interaction,
      particleKind: state.particleKind,
      particleDensity: state.particleDensity,
      waterMode: state.waterMode,
      silkWebMode: state.silkWebMode,
      showScaleComparison: state.showScaleComparison,
      comparisonPreset: state.comparisonPreset,
      showPhysicsOverlay: state.showPhysicsOverlay,
      performanceProfile: state.performanceProfile,
      gardenConfig: state.gardenConfig,
      anthillConfig: state.anthillConfig,
      currentTimeSec,
    };
    viewportRef.current?.exportAnimaJson(snapshot);
  }, [state, currentTimeSec]);

  return (
    <div className="relative w-full h-full">
      <MicroWorldViewport
        ref={viewportRef}
        config={{
          activeDemoId: state.activeDemoId,
          scenario: state.scenario,
          characterHeightMeters: state.characterHeightMeters,
          lighting: state.lighting,
          camera: state.camera,
          danielAction: state.danielAction,
          danielEmotion: state.danielEmotion,
          showElena: state.showElena,
          showArthropod: state.showArthropod,
          arthropodSpecies: state.arthropodSpecies,
          interaction: state.interaction,
          particleKind: state.particleKind,
          particleDensity: state.particleDensity,
          waterMode: state.waterMode,
          silkWebMode: state.silkWebMode,
          showScaleComparison: state.showScaleComparison,
          comparisonPreset: state.comparisonPreset,
          showPhysicsOverlay: state.showPhysicsOverlay,
          cinemaMode: state.cinemaMode,
          performanceProfile: state.performanceProfile,
          gardenConfig: state.gardenConfig,
          anthillConfig: state.anthillConfig,
        }}
        isPlaying={isPlaying}
        durationSec={state.durationSec}
        externalSeekSec={seekSec}
        autoCamera={state.autoCamera}
        productionMode={productionMode}
        renderMode={isRenderMode}
        onTimeTick={setCurrentTimeSec}
        onRecordingStateChange={(rec, status, results) => {
          setIsRecording(rec);
          setRecordingStatus(status);
          setRecordedResults(results);
        }}
        onSelectDemoFromHook={handleLoadDemo}
      />

      {!isRenderMode && (
        <MicroWorldDock
          activeDemoId={state.activeDemoId}
          scenario={state.scenario}
          scalePreset={state.scalePreset}
          characterHeightMeters={state.characterHeightMeters}
          lighting={state.lighting}
          camera={state.camera}
          autoCamera={state.autoCamera}
          danielAction={state.danielAction}
          danielEmotion={state.danielEmotion}
          showElena={state.showElena}
          showArthropod={state.showArthropod}
          arthropodSpecies={state.arthropodSpecies}
          interaction={state.interaction}
          particleKind={state.particleKind}
          particleDensity={state.particleDensity}
          waterMode={state.waterMode}
          silkWebMode={state.silkWebMode}
          showScaleComparison={state.showScaleComparison}
          comparisonPreset={state.comparisonPreset}
          showPhysicsOverlay={state.showPhysicsOverlay}
          cinemaMode={state.cinemaMode}
          performanceProfile={state.performanceProfile}
          gardenConfig={state.gardenConfig}
          anthillConfig={state.anthillConfig}
          isPlaying={isPlaying}
          currentTimeSec={currentTimeSec}
          durationSec={state.durationSec}
          isRecording={isRecording}
          recordingStatus={recordingStatus}
          recordedResults={recordedResults}
          productionMode={productionMode}
          onStartHormigaProduction={handleStartHormigaProduction}
          onLoadDemo={handleLoadDemo}
          onPatchState={handlePatchState}
          onTogglePlay={() => setIsPlaying((v) => !v)}
          onSeek={handleSeek}
          onResetCamera={() => viewportRef.current?.resetCameraToPreset()}
          onStartRecording={handleStartRecording}
          onStopRecording={handleStopRecording}
          onExportGlb={() => {
            void viewportRef.current?.exportGlb();
          }}
          onExportAnimaJson={handleExportAnimaJson}
          onOpenMicroSubtitles={onOpenMicroSubtitles}
        />
      )}
    </div>
  );
};

export default MicroWorldStudio;
