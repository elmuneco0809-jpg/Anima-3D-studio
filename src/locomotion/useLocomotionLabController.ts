import { useCallback, useMemo, useState } from 'react';
import type { CharacterConfig } from '../../assets/characters';
import {
  createDefaultLocomotionLabConfig,
  findMotionEntry,
  getMotionsByCategory,
  normalizeLocomotionLabConfig,
  parseLocomotionConfigJson,
  serializeLocomotionConfig,
  type LocomotionCameraViewId,
  type LocomotionCategoryId,
  type LocomotionCharacterId,
  type LocomotionLabConfig,
  type LocomotionLayerConfig,
  type LocomotionMotionId,
  type LocomotionParameters,
  type LocomotionValidationPreset,
  type TestCourseId,
} from './LocomotionConfig';

export interface LocomotionTelemetry {
  timeSec: number;
  phaseLabel: string;
  speedMs: number;
  leftGrounded: boolean;
  rightGrounded: boolean;
  pelvisDropMm: number;
  isAirborne: boolean;
}

export interface LocomotionCharacterOption {
  id: LocomotionCharacterId;
  label: string;
  shortLabel: string;
  isCustom?: boolean;
}

const BUILT_IN_LOCOMOTION_CHARACTERS: readonly LocomotionCharacterOption[] = [
  { id: 'pedro', label: 'Pedro (1.75 m)', shortLabel: 'Pedro' },
  { id: 'elena-adult-f', label: 'Elena (1.70 m)', shortLabel: 'Elena' },
  { id: 'daniel', label: 'Daniel (1.78 m)', shortLabel: 'Daniel' },
  { id: 'leo', label: 'Leo · Niño (1.22 m)', shortLabel: 'Leo' },
  { id: 'rosa', label: 'Rosa · Mayor (1.62 m)', shortLabel: 'Rosa' },
];

export interface LocomotionLabController {
  config: LocomotionLabConfig;
  characterOptions: readonly LocomotionCharacterOption[];
  playing: boolean;
  slowMoScale: 1 | 0.5 | 0.25;
  timeNonce: number;
  forcedTimeSec: number | null;
  recenterNonce: number;
  telemetry: LocomotionTelemetry;
  statusMessage: { type: 'ok' | 'error'; text: string } | null;
  onTelemetry: (next: LocomotionTelemetry) => void;
  setCharacterId: (id: LocomotionCharacterId) => void;
  setSecondaryCharacterId: (id: LocomotionCharacterId) => void;
  setCategory: (category: LocomotionCategoryId) => void;
  setMotionId: (motionId: LocomotionMotionId, adoptCourse?: boolean) => void;
  updateParams: (patch: Partial<LocomotionParameters>) => void;
  updateLayers: (patch: Partial<LocomotionLayerConfig>) => void;
  setCourseId: (courseId: TestCourseId) => void;
  setCompareMode: (mode: LocomotionLabConfig['compareMode']) => void;
  setSecondarySpeedScale: (v: number) => void;
  setCameraView: (view: LocomotionCameraViewId) => void;
  toggleShowJoints: () => void;
  toggleShowContacts: () => void;
  togglePlaying: () => void;
  cycleSlowMo: () => void;
  setSlowMoScale: (scale: 1 | 0.5 | 0.25) => void;
  stepFrames: (deltaFrames: number) => void;
  seekTime: (timeSec: number) => void;
  resetPlayback: () => void;
  recenterCamera: () => void;
  applyValidationPreset: (preset: LocomotionValidationPreset) => void;
  exportJson: () => void;
  importJsonFile: (file: File) => void;
}

const DEFAULT_TELEMETRY: LocomotionTelemetry = {
  timeSec: 0,
  phaseLabel: 'Contacto inicial',
  speedMs: 1.24,
  leftGrounded: true,
  rightGrounded: true,
  pelvisDropMm: 0,
  isAirborne: false,
};

export function useLocomotionLabController(
  customCharacters: readonly CharacterConfig[]
): LocomotionLabController {
  const [config, setConfig] = useState<LocomotionLabConfig>(() =>
    createDefaultLocomotionLabConfig()
  );
  const [playing, setPlaying] = useState(true);
  const [slowMoScale, setSlowMoScale] = useState<1 | 0.5 | 0.25>(1);
  const [timeNonce, setTimeNonce] = useState(0);
  const [forcedTimeSec, setForcedTimeSec] = useState<number | null>(null);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [telemetry, setTelemetry] = useState<LocomotionTelemetry>(DEFAULT_TELEMETRY);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  const characterOptions = useMemo<readonly LocomotionCharacterOption[]>(() => {
    const customs: LocomotionCharacterOption[] = customCharacters.map((c) => ({
      id: c.id,
      label: `${c.name || 'Personalizado'} (${c.body.heightMeters.toFixed(2)} m)`,
      shortLabel: (c.name || 'Pers.').slice(0, 12),
      isCustom: true,
    }));
    return [...BUILT_IN_LOCOMOTION_CHARACTERS, ...customs];
  }, [customCharacters]);

  const setCharacterId = useCallback((id: LocomotionCharacterId) => {
    setConfig((prev) => ({ ...prev, characterId: id }));
  }, []);

  const setSecondaryCharacterId = useCallback((id: LocomotionCharacterId) => {
    setConfig((prev) => ({ ...prev, secondaryCharacterId: id }));
  }, []);

  const setCategory = useCallback((category: LocomotionCategoryId) => {
    setConfig((prev) => {
      if (prev.category === category) return prev;
      const first = getMotionsByCategory(category)[0];
      if (!first) return { ...prev, category };
      return {
        ...prev,
        category,
        motionId: first.id,
        courseId: first.recommendedCourse,
      };
    });
    setForcedTimeSec(0);
    setTimeNonce((n) => n + 1);
  }, []);

  const setMotionId = useCallback(
    (motionId: LocomotionMotionId, adoptCourse = false) => {
      const meta = findMotionEntry(motionId);
      setConfig((prev) => ({
        ...prev,
        category: meta.category,
        motionId: meta.id,
        courseId: adoptCourse ? meta.recommendedCourse : prev.courseId,
      }));
      setForcedTimeSec(0);
      setTimeNonce((n) => n + 1);
    },
    []
  );

  const updateParams = useCallback((patch: Partial<LocomotionParameters>) => {
    setConfig((prev) => ({
      ...prev,
      params: { ...prev.params, ...patch },
    }));
  }, []);

  const updateLayers = useCallback((patch: Partial<LocomotionLayerConfig>) => {
    setConfig((prev) => ({
      ...prev,
      layers: { ...prev.layers, ...patch },
    }));
  }, []);

  const setCourseId = useCallback((courseId: TestCourseId) => {
    setConfig((prev) => ({ ...prev, courseId }));
  }, []);

  const setCompareMode = useCallback(
    (compareMode: LocomotionLabConfig['compareMode']) => {
      setConfig((prev) => ({
        ...prev,
        compareMode,
        params:
          compareMode === 'comparar_v1_v2'
            ? { ...prev.params, displacementMode: 'fijo' }
            : prev.params,
      }));
      setRecenterNonce((n) => n + 1);
    },
    []
  );

  const setSecondarySpeedScale = useCallback((v: number) => {
    setConfig((prev) => ({
      ...prev,
      secondarySpeedScale: Math.max(0.4, Math.min(2.0, v)),
    }));
  }, []);

  const setCameraView = useCallback((cameraView: LocomotionCameraViewId) => {
    setConfig((prev) => ({ ...prev, cameraView }));
    setRecenterNonce((n) => n + 1);
  }, []);

  const toggleShowJoints = useCallback(() => {
    setConfig((prev) => ({ ...prev, showJoints: !prev.showJoints }));
  }, []);

  const toggleShowContacts = useCallback(() => {
    setConfig((prev) => ({ ...prev, showContacts: !prev.showContacts }));
  }, []);

  const togglePlaying = useCallback(() => {
    setPlaying((p) => !p);
  }, []);

  const cycleSlowMo = useCallback(() => {
    setSlowMoScale((s) => (s === 1 ? 0.5 : s === 0.5 ? 0.25 : 1));
  }, []);

  const stepFrames = useCallback(
    (deltaFrames: number) => {
      const frameStep = 1 / 30;
      setPlaying(false);
      const nextTime = Math.max(0, Number((telemetry.timeSec + deltaFrames * frameStep).toFixed(4)));
      setForcedTimeSec(nextTime);
      setTimeNonce((n) => n + 1);
    },
    [telemetry.timeSec]
  );

  const seekTime = useCallback((timeSec: number) => {
    const safe = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
    setForcedTimeSec(safe);
    setTimeNonce((n) => n + 1);
  }, []);

  const resetPlayback = useCallback(() => {
    setForcedTimeSec(0);
    setTimeNonce((n) => n + 1);
  }, []);

  const recenterCamera = useCallback(() => {
    setRecenterNonce((n) => n + 1);
  }, []);

  const applyValidationPreset = useCallback(
    (preset: LocomotionValidationPreset) => {
      setConfig((prev) => {
        const nextChar =
          preset.id === 'stairs_climb' && customCharacters.length > 0
            ? customCharacters[0].id
            : preset.patch.characterId ?? prev.characterId;
        const merged: LocomotionLabConfig = normalizeLocomotionLabConfig({
          ...prev,
          ...preset.patch,
          characterId: nextChar,
          params: {
            ...prev.params,
            ...(preset.patch.params ?? {}),
          },
          layers: {
            ...prev.layers,
            ...(preset.patch.layers ?? {}),
          },
        });
        return merged;
      });
      setPlaying(true);
      setForcedTimeSec(0);
      setTimeNonce((n) => n + 1);
      setRecenterNonce((n) => n + 1);
    },
    [customCharacters]
  );

  const exportJson = useCallback(() => {
    const json = serializeLocomotionConfig(config);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `locomocion-${config.characterId}-${config.motionId}-v1.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage({ type: 'ok', text: 'Configuración exportada (JSON v1).' });
  }, [config]);

  const importJsonFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseLocomotionConfigJson(text);
      if (result.ok) {
        setConfig(result.config);
        setForcedTimeSec(0);
        setTimeNonce((n) => n + 1);
        setRecenterNonce((n) => n + 1);
        setStatusMessage({ type: 'ok', text: 'Configuración importada.' });
      } else {
        setStatusMessage({ type: 'error', text: result.error });
      }
    };
    reader.readAsText(file);
  }, []);

  const onTelemetry = useCallback((next: LocomotionTelemetry) => {
    setTelemetry((prev) => {
      if (
        prev.phaseLabel === next.phaseLabel &&
        prev.leftGrounded === next.leftGrounded &&
        prev.rightGrounded === next.rightGrounded &&
        prev.isAirborne === next.isAirborne &&
        prev.pelvisDropMm === next.pelvisDropMm &&
        Math.abs(prev.timeSec - next.timeSec) < 0.04 &&
        Math.abs(prev.speedMs - next.speedMs) < 0.02
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  return {
    config,
    characterOptions,
    playing,
    slowMoScale,
    timeNonce,
    forcedTimeSec,
    recenterNonce,
    telemetry,
    statusMessage,
    onTelemetry,
    setCharacterId,
    setSecondaryCharacterId,
    setCategory,
    setMotionId,
    updateParams,
    updateLayers,
    setCourseId,
    setCompareMode,
    setSecondarySpeedScale,
    setCameraView,
    toggleShowJoints,
    toggleShowContacts,
    togglePlaying,
    cycleSlowMo,
    setSlowMoScale,
    stepFrames,
    seekTime,
    resetPlayback,
    recenterCamera,
    applyValidationPreset,
    exportJson,
    importJsonFile,
  };
}
