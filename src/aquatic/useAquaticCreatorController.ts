import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AQUATIC_FUNCTIONAL_DEMOS,
  cloneAquaticConfig,
  cloneSwimmingSequenceConfig,
  createDefaultAquaticConfig,
  createDefaultSwimmingSequence,
  findAquaticSpecies,
  generateAquaticId,
  generateSwimmingSequenceId,
  loadRawAquaticFromStorage,
  loadRawSwimmingSequencesFromStorage,
  makeShortAquaticName,
  normalizeAquaticConfig,
  normalizeSwimmingSequenceConfig,
  parseAquaticConfigJson,
  parseSwimmingSequenceJson,
  randomizeAquaticConfig,
  resolveCompatibleAquaticAnimation,
  saveAquaticToStorage,
  saveSwimmingSequencesToStorage,
  serializeAquaticConfig,
  serializeSwimmingSequenceConfig,
  type AquaticAnimationId,
  type AquaticBehaviorId,
  type AquaticCameraMode,
  type AquaticConfig,
  type AquaticCrossSpeciesId,
  type AquaticEnvironmentId,
  type AquaticSpeciesId,
  type SwimmingSequenceConfig,
  type SwimmingWaypoint,
} from '../../assets/aquatic';

export type AquaticPlaybackRate = 1 | 0.5 | 0.25;

export interface AquaticCreatorStatus {
  type: 'success' | 'error';
  text: string;
}

export interface AquaticViewportState {
  subjectSource: 'aquatic' | 'cross';
  draft: AquaticConfig;
  crossSpecies: AquaticCrossSpeciesId;
  sequence: SwimmingSequenceConfig;
  activeAnimation: AquaticAnimationId;
  cameraMode: AquaticCameraMode;
  cameraNonce: number;
  playbackRate: AquaticPlaybackRate;
  animPlaying: boolean;
  outlineEnabled: boolean;
  showJoints: boolean;
}

const MAX_HISTORY = 24;

export function loadInitialCustomAquatic(): AquaticConfig[] {
  const raw = loadRawAquaticFromStorage();
  const out: AquaticConfig[] = [];
  for (const item of raw) {
    const norm = normalizeAquaticConfig(item);
    if (norm) out.push(norm);
  }
  return out;
}

function loadValidatedSequences(): SwimmingSequenceConfig[] {
  const raw = loadRawSwimmingSequencesFromStorage();
  const out: SwimmingSequenceConfig[] = [];
  for (const item of raw) {
    const norm = normalizeSwimmingSequenceConfig(item);
    if (norm) out.push(norm);
  }
  return out;
}

function downloadJsonFile(fileName: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function useAquaticCreatorController(
  onCustomListChanged?: (next: readonly AquaticConfig[]) => void
) {
  const [customAquatic, setCustomAquatic] = useState<AquaticConfig[]>(() =>
    loadInitialCustomAquatic()
  );
  const [savedSequences, setSavedSequences] = useState<SwimmingSequenceConfig[]>(() =>
    loadValidatedSequences()
  );

  const [subjectSource, setSubjectSource] = useState<'aquatic' | 'cross'>('aquatic');
  const [draft, setDraft] = useState<AquaticConfig>(() =>
    createDefaultAquaticConfig('pez_payaso')
  );
  const [crossSpecies, setCrossSpecies] = useState<AquaticCrossSpeciesId>('ajolote');
  const [sequence, setSequence] = useState<SwimmingSequenceConfig>(() =>
    createDefaultSwimmingSequence('pez_payaso', 'aquatic', 'arrecife_coral')
  );

  const [activeAnimation, setActiveAnimation] = useState<AquaticAnimationId>('nadar_lento');
  const [cameraMode, setCameraModeState] = useState<AquaticCameraMode>('seguimiento');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<AquaticPlaybackRate>(1);
  const [animPlaying, setAnimPlaying] = useState(true);
  const [outlineEnabled, setOutlineEnabled] = useState(true);
  const [showJoints, setShowJoints] = useState(false);
  const [activeDemoId, setActiveDemoId] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [statusMessage, setStatusMessage] = useState<AquaticCreatorStatus | null>(null);

  const [undoStack, setUndoStack] = useState<AquaticConfig[]>([]);
  const [redoStack, setRedoStack] = useState<AquaticConfig[]>([]);

  const setCameraMode = useCallback((mode: AquaticCameraMode) => {
    setCameraModeState(mode);
    setCameraNonce((n) => n + 1);
  }, []);

  const recenterCamera = useCallback(() => {
    setCameraNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  const commitDraftChange = useCallback(
    (updater: (prev: AquaticConfig) => AquaticConfig) => {
      setSubjectSource('aquatic');
      setDraft((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setUndoStack((hist) => [...hist.slice(-(MAX_HISTORY - 1)), cloneAquaticConfig(prev)]);
        setRedoStack([]);
        setHasUnsavedChanges(true);
        return { ...next, updatedAt: Date.now() };
      });
    },
    []
  );

  const handleSelectSpecies = useCallback((species: AquaticSpeciesId) => {
    const sp = findAquaticSpecies(species);
    const fresh = createDefaultAquaticConfig(species);
    setSubjectSource('aquatic');
    setDraft((prev) => {
      setUndoStack((h) => [...h.slice(-(MAX_HISTORY - 1)), cloneAquaticConfig(prev)]);
      setRedoStack([]);
      return fresh;
    });
    setActiveAnimation(sp.defaultAnimation);
    setSequence(createDefaultSwimmingSequence(species, 'aquatic', sp.defaultEnvironment));
    setActiveDemoId(null);
    setHasUnsavedChanges(false);
  }, []);

  const handleSelectCrossSpecies = useCallback((species: AquaticCrossSpeciesId) => {
    setSubjectSource('cross');
    setCrossSpecies(species);
    setSequence(createDefaultSwimmingSequence(species, 'cross'));
    setActiveAnimation('nadar_lento');
    setActiveDemoId(null);
  }, []);

  const handleSelectEnvironment = useCallback((env: AquaticEnvironmentId) => {
    setSequence((prev) => ({ ...prev, environment: env, updatedAt: Date.now() }));
    setDraft((prev) => ({ ...prev, environment: env, updatedAt: Date.now() }));
  }, []);

  const handleSelectBehavior = useCallback((behavior: AquaticBehaviorId) => {
    setDraft((prev) => ({ ...prev, behavior, updatedAt: Date.now() }));
    setHasUnsavedChanges(true);
  }, []);

  const handleSelectAnimation = useCallback(
    (anim: AquaticAnimationId) => {
      if (subjectSource === 'aquatic') {
        const resolved = resolveCompatibleAquaticAnimation(draft.species, anim);
        setActiveAnimation(resolved);
        setDraft((prev) => ({ ...prev, defaultAnimation: resolved, updatedAt: Date.now() }));
      } else {
        setActiveAnimation(anim);
      }
      setAnimPlaying(true);
    },
    [draft.species, subjectSource]
  );

  const handleUpdateSequence = useCallback(
    (updater: (prev: SwimmingSequenceConfig) => SwimmingSequenceConfig) => {
      setSequence((prev) => ({ ...updater(prev), updatedAt: Date.now() }));
    },
    []
  );

  const handleAddWaypoint = useCallback(() => {
    setSequence((prev) => {
      if (prev.waypoints.length >= 10) return prev;
      const last = prev.waypoints[prev.waypoints.length - 1] ?? { x: 0, y: 0.8, z: 0 };
      const idx = prev.waypoints.length + 1;
      const nextWp: SwimmingWaypoint = {
        id: `wp-${Date.now().toString(36)}-${idx}`,
        x: Number(Math.max(-3.0, Math.min(3.0, -last.x * 0.65 + 0.55)).toFixed(2)),
        y: Number(Math.max(0.25, Math.min(1.6, last.y + (idx % 2 === 0 ? 0.18 : -0.14))).toFixed(2)),
        z: Number(Math.max(-2.6, Math.min(2.6, -last.z * 0.7)).toFixed(2)),
        speedMultiplier: 1.0,
      };
      return { ...prev, waypoints: [...prev.waypoints, nextWp], updatedAt: Date.now() };
    });
  }, []);

  const handleRemoveWaypoint = useCallback((wpId: string) => {
    setSequence((prev) => {
      if (prev.waypoints.length <= 2) return prev;
      return {
        ...prev,
        waypoints: prev.waypoints.filter((w) => w.id !== wpId),
        updatedAt: Date.now(),
      };
    });
  }, []);

  const handleUpdateWaypoint = useCallback(
    (wpId: string, patch: Partial<SwimmingWaypoint>) => {
      setSequence((prev) => ({
        ...prev,
        waypoints: prev.waypoints.map((w) => (w.id === wpId ? { ...w, ...patch } : w)),
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const handleRunDemo = useCallback((demoId: string) => {
    const demo = AQUATIC_FUNCTIONAL_DEMOS.find((d) => d.id === demoId);
    if (!demo) return;

    setActiveDemoId(demo.id);
    setCameraMode(demo.cameraMode);
    setAnimPlaying(true);
    setPlaybackRate(1);

    if (demo.subjectSource === 'aquatic') {
      const spId = demo.species as AquaticSpeciesId;
      const fresh = createDefaultAquaticConfig(spId, {
        environment: demo.environment,
        behavior: demo.behavior,
      });
      fresh.defaultAnimation = demo.animation;
      setSubjectSource('aquatic');
      setDraft(fresh);
      setActiveAnimation(demo.animation);
    } else {
      setSubjectSource('cross');
      setCrossSpecies(demo.species as AquaticCrossSpeciesId);
      setActiveAnimation(demo.animation);
    }

    const baseSeq = createDefaultSwimmingSequence(
      demo.species,
      demo.subjectSource,
      demo.environment
    );
    setSequence({
      ...baseSeq,
      name: demo.shortLabel,
      durationSec: demo.durationSec,
      baseSpeed: demo.baseSpeed,
      followTrajectory: demo.followTrajectory,
      showTrajectoryLine: demo.showTrajectoryLine,
      causticsEnabled: demo.causticsEnabled,
      waypoints: demo.waypoints.map((w) => ({ ...w })),
    });
    setStatusMessage({ type: 'success', text: `Demo activa: ${demo.label}` });
  }, []);

  const handleSaveAquatic = useCallback(() => {
    const sp = findAquaticSpecies(draft.species);
    const cleanName = draft.name.trim() || sp.name;
    const toSave: AquaticConfig = cloneAquaticConfig({
      ...draft,
      name: cleanName,
      shortName: makeShortAquaticName(cleanName),
      defaultAnimation: resolveCompatibleAquaticAnimation(draft.species, activeAnimation),
      environment: sequence.environment,
      updatedAt: Date.now(),
    });

    const nextList = customAquatic.some((item) => item.id === toSave.id)
      ? customAquatic.map((item) => (item.id === toSave.id ? toSave : item))
      : [toSave, ...customAquatic];

    const res = saveAquaticToStorage(nextList);
    if (!res.ok) {
      setStatusMessage({
        type: 'error',
        text: res.error ?? 'Error al guardar el animal acuático.',
      });
      return null;
    }
    setCustomAquatic(nextList);
    onCustomListChanged?.(nextList);
    setDraft(toSave);
    setHasUnsavedChanges(false);
    setStatusMessage({
      type: 'success',
      text: `«${toSave.name}» guardado y disponible en Elenco y Escenarios.`,
    });
    return toSave;
  }, [activeAnimation, customAquatic, draft, onCustomListChanged, sequence.environment]);

  const handleDuplicateDraft = useCallback(() => {
    const sp = findAquaticSpecies(draft.species);
    const copyName = `${draft.name.trim() || sp.name} copia`;
    const copy: AquaticConfig = cloneAquaticConfig({
      ...draft,
      id: generateAquaticId(draft.species),
      name: copyName,
      shortName: makeShortAquaticName(copyName),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    setSubjectSource('aquatic');
    setDraft(copy);
    setHasUnsavedChanges(true);
    setStatusMessage({ type: 'success', text: `Copia «${copy.name}» lista para personalizar.` });
  }, [draft]);

  const handleEditCustomAquatic = useCallback(
    (id: string) => {
      const found = customAquatic.find((item) => item.id === id);
      if (!found) return false;
      const cloned = cloneAquaticConfig(found);
      setSubjectSource('aquatic');
      setDraft(cloned);
      setActiveAnimation(cloned.defaultAnimation);
      setSequence(createDefaultSwimmingSequence(cloned.species, 'aquatic', cloned.environment));
      setHasUnsavedChanges(false);
      setActiveDemoId(null);
      return true;
    },
    [customAquatic]
  );

  const handleDeleteCustomAquatic = useCallback(
    (id: string) => {
      const next = customAquatic.filter((item) => item.id !== id);
      const res = saveAquaticToStorage(next);
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: res.error ?? 'No se pudo eliminar.' });
        return;
      }
      setCustomAquatic(next);
      onCustomListChanged?.(next);
      setStatusMessage({ type: 'success', text: 'Animal acuático eliminado.' });
    },
    [customAquatic, onCustomListChanged]
  );

  const handleSaveSequence = useCallback(() => {
    const cleanName = sequence.name.trim() || `Ruta ${sequence.subjectSpecies}`;
    const toSave = cloneSwimmingSequenceConfig({
      ...sequence,
      id: sequence.id || generateSwimmingSequenceId(sequence.subjectSpecies),
      name: cleanName,
      updatedAt: Date.now(),
    });
    const nextList = savedSequences.some((s) => s.id === toSave.id)
      ? savedSequences.map((s) => (s.id === toSave.id ? toSave : s))
      : [toSave, ...savedSequences];

    const res = saveSwimmingSequencesToStorage(nextList);
    if (!res.ok) {
      setStatusMessage({ type: 'error', text: res.error ?? 'No se pudo guardar la trayectoria.' });
      return;
    }
    setSavedSequences(nextList);
    setSequence(toSave);
    setStatusMessage({ type: 'success', text: `Trayectoria «${toSave.name}» guardada.` });
  }, [savedSequences, sequence]);

  const handleLoadSequence = useCallback(
    (id: string) => {
      const found = savedSequences.find((s) => s.id === id);
      if (!found) return;
      setSequence(cloneSwimmingSequenceConfig(found));
      setStatusMessage({ type: 'success', text: `Trayectoria «${found.name}» cargada.` });
    },
    [savedSequences]
  );

  const handleDeleteSequence = useCallback(
    (id: string) => {
      const next = savedSequences.filter((s) => s.id !== id);
      const res = saveSwimmingSequencesToStorage(next);
      if (!res.ok) return;
      setSavedSequences(next);
      setStatusMessage({ type: 'success', text: 'Trayectoria eliminada.' });
    },
    [savedSequences]
  );

  const handleExportAquaticJson = useCallback(() => {
    const slug = (draft.name || draft.species).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadJsonFile(`acuatico-${slug}.json`, serializeAquaticConfig(draft));
    setStatusMessage({ type: 'success', text: 'Configuración acuática exportada en JSON.' });
  }, [draft]);

  const handleImportAquaticJson = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseAquaticConfigJson(text);
      if (!parsed.config) {
        setStatusMessage({ type: 'error', text: parsed.error ?? 'JSON acuático inválido.' });
        return;
      }
      setSubjectSource('aquatic');
      setDraft(parsed.config);
      setActiveAnimation(parsed.config.defaultAnimation);
      setSequence(
        createDefaultSwimmingSequence(parsed.config.species, 'aquatic', parsed.config.environment)
      );
      setHasUnsavedChanges(true);
      setStatusMessage({
        type: 'success',
        text: `Importado «${parsed.config.name}». Pulsa Guardar para conservarlo.`,
      });
    };
    reader.readAsText(file);
  }, []);

  const handleExportSequenceJson = useCallback(() => {
    const slug = (sequence.name || sequence.subjectSpecies)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    downloadJsonFile(`trayectoria-acuatica-${slug}.json`, serializeSwimmingSequenceConfig(sequence));
    setStatusMessage({ type: 'success', text: 'Trayectoria submarina exportada en JSON.' });
  }, [sequence]);

  const handleImportSequenceJson = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseSwimmingSequenceJson(text);
      if (!parsed.sequence) {
        setStatusMessage({ type: 'error', text: parsed.error ?? 'JSON de trayectoria inválido.' });
        return;
      }
      setSequence(parsed.sequence);
      setStatusMessage({
        type: 'success',
        text: `Trayectoria «${parsed.sequence.name}» importada.`,
      });
    };
    reader.readAsText(file);
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-(MAX_HISTORY - 1)), cloneAquaticConfig(draft)]);
      setDraft(last);
      return prev.slice(0, -1);
    });
  }, [draft]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), cloneAquaticConfig(draft)]);
      setDraft(next);
      return prev.slice(0, -1);
    });
  }, [draft]);

  const handleRandomize = useCallback(() => {
    commitDraftChange((prev) => randomizeAquaticConfig(prev));
  }, [commitDraftChange]);

  const handleResetDraft = useCallback(() => {
    const fresh = createDefaultAquaticConfig(draft.species, { id: draft.id, name: draft.name });
    commitDraftChange(() => fresh);
    setSequence(createDefaultSwimmingSequence(draft.species, 'aquatic', fresh.environment));
  }, [commitDraftChange, draft.id, draft.name, draft.species]);

  const viewportState = useMemo<AquaticViewportState>(
    () => ({
      subjectSource,
      draft,
      crossSpecies,
      sequence,
      activeAnimation,
      cameraMode,
      cameraNonce,
      playbackRate,
      animPlaying,
      outlineEnabled,
      showJoints,
    }),
    [
      subjectSource,
      draft,
      crossSpecies,
      sequence,
      activeAnimation,
      cameraMode,
      cameraNonce,
      playbackRate,
      animPlaying,
      outlineEnabled,
      showJoints,
    ]
  );

  return {
    customAquatic,
    savedSequences,
    subjectSource,
    draft,
    crossSpecies,
    sequence,
    activeAnimation,
    cameraMode,
    cameraNonce,
    playbackRate,
    animPlaying,
    outlineEnabled,
    showJoints,
    activeDemoId,
    hasUnsavedChanges,
    statusMessage,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    viewportState,
    setCameraMode,
    recenterCamera,
    setPlaybackRate,
    setAnimPlaying,
    setOutlineEnabled,
    setShowJoints,
    commitDraftChange,
    handleSelectSpecies,
    handleSelectCrossSpecies,
    handleSelectEnvironment,
    handleSelectBehavior,
    handleSelectAnimation,
    handleUpdateSequence,
    handleAddWaypoint,
    handleRemoveWaypoint,
    handleUpdateWaypoint,
    handleRunDemo,
    handleSaveAquatic,
    handleDuplicateDraft,
    handleEditCustomAquatic,
    handleDeleteCustomAquatic,
    handleSaveSequence,
    handleLoadSequence,
    handleDeleteSequence,
    handleExportAquaticJson,
    handleImportAquaticJson,
    handleExportSequenceJson,
    handleImportSequenceJson,
    handleUndo,
    handleRedo,
    handleRandomize,
    handleResetDraft,
  };
}
