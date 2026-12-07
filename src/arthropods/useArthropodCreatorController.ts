import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ARTHROPOD_FUNCTIONAL_DEMOS,
  cloneArthropodConfig,
  createDefaultArthropodConfig,
  createDefaultMacroCameraSettings,
  findArthropodSpecies,
  generateArthropodId,
  loadRawArthropodsFromStorage,
  makeShortArthropodName,
  normalizeArthropodConfig,
  parseArthropodConfigJson,
  randomizeArthropodConfig,
  resolveCompatibleArthropodAnimation,
  resolveCompatibleArthropodSurface,
  saveArthropodsToStorage,
  serializeArthropodConfig,
  type ArthropodAnimationId,
  type ArthropodBehaviorId,
  type ArthropodCameraPresetId,
  type ArthropodConfig,
  type ArthropodEnvironmentPropId,
  type ArthropodMacroCameraSettings,
  type ArthropodSpeciesId,
  type ArthropodSurfaceId,
  type ArthropodTrajectoryPoint,
} from '../../assets/arthropods';

export type ArthropodPlaybackRate = 1 | 0.5 | 0.25;

export interface ArthropodCreatorStatus {
  type: 'success' | 'error';
  text: string;
}

export interface ArthropodViewportState {
  draft: ArthropodConfig;
  activeAnimation: ArthropodAnimationId;
  activeSurface: ArthropodSurfaceId;
  activeProp: ArthropodEnvironmentPropId;
  showPreyInsect: boolean;
  macroCamera: ArthropodMacroCameraSettings;
  cameraNonce: number;
  playbackRate: ArthropodPlaybackRate;
  animPlaying: boolean;
  outlineEnabled: boolean;
  showJoints: boolean;
  cinematicOverride: boolean;
}

const MAX_HISTORY = 24;

export function loadInitialCustomArthropods(): ArthropodConfig[] {
  const raw = loadRawArthropodsFromStorage();
  const out: ArthropodConfig[] = [];
  for (const item of raw) {
    const norm = normalizeArthropodConfig(item);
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

export function useArthropodCreatorController(
  onCustomListChanged?: (next: readonly ArthropodConfig[]) => void
) {
  const [customArthropods, setCustomArthropods] = useState<ArthropodConfig[]>(() =>
    loadInitialCustomArthropods()
  );
  const [draft, setDraft] = useState<ArthropodConfig>(() =>
    createDefaultArthropodConfig('hormiga')
  );
  const [activeAnimation, setActiveAnimation] = useState<ArthropodAnimationId>('transportar_objeto');
  const [activeSurface, setActiveSurface] = useState<ArthropodSurfaceId>('suelo');
  const [activeProp, setActiveProp] = useState<ArthropodEnvironmentPropId>('restos_vegetales');
  const [showPreyInsect, setShowPreyInsect] = useState(false);
  const [macroCamera, setMacroCamera] = useState<ArthropodMacroCameraSettings>(() =>
    createDefaultMacroCameraSettings()
  );
  const [cameraNonce, setCameraNonce] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<ArthropodPlaybackRate>(1);
  const [animPlaying, setAnimPlaying] = useState(true);
  const [outlineEnabled, setOutlineEnabled] = useState(true);
  const [showJoints, setShowJoints] = useState(false);
  const [activeDemoId, setActiveDemoId] = useState<string | null>('demo_hormiga_alimento');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [statusMessage, setStatusMessage] = useState<ArthropodCreatorStatus | null>(null);

  const [undoStack, setUndoStack] = useState<ArthropodConfig[]>([]);
  const [redoStack, setRedoStack] = useState<ArthropodConfig[]>([]);

  const recenterCamera = useCallback(() => {
    setCameraNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  const persistList = useCallback(
    (next: ArthropodConfig[]) => {
      setCustomArthropods(next);
      saveArthropodsToStorage(next);
      onCustomListChanged?.(next);
    },
    [onCustomListChanged]
  );

  const commitDraftChange = useCallback(
    (updater: (prev: ArthropodConfig) => ArthropodConfig) => {
      setDraft((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setUndoStack((h) => [...h.slice(-(MAX_HISTORY - 1)), cloneArthropodConfig(prev)]);
        setRedoStack([]);
        setHasUnsavedChanges(true);
        return { ...next, updatedAt: Date.now() };
      });
    },
    []
  );

  const handleSelectSpecies = useCallback((species: ArthropodSpeciesId) => {
    const sp = findArthropodSpecies(species);
    const fresh = createDefaultArthropodConfig(species);
    setDraft((prev) => {
      setUndoStack((h) => [...h.slice(-(MAX_HISTORY - 1)), cloneArthropodConfig(prev)]);
      setRedoStack([]);
      return fresh;
    });
    setActiveAnimation(sp.defaultAnimation);
    setActiveSurface(sp.defaultSurface);
    setActiveProp(sp.defaultProp);
    setShowPreyInsect(sp.id === 'mantis_religiosa' && sp.defaultAnimation === 'capturar_presa');
    setActiveDemoId(null);
    setHasUnsavedChanges(false);
    setCameraNonce((n) => n + 1);
  }, []);

  const handleSelectSurface = useCallback(
    (surface: ArthropodSurfaceId) => {
      const safe = resolveCompatibleArthropodSurface(draft.species, surface);
      setActiveSurface(safe);
      commitDraftChange((prev) => ({ ...prev, surface: safe }));
      setCameraNonce((n) => n + 1);
    },
    [draft.species, commitDraftChange]
  );

  const handleSelectProp = useCallback(
    (prop: ArthropodEnvironmentPropId) => {
      setActiveProp(prop);
      commitDraftChange((prev) => ({ ...prev, environmentProp: prop }));
    },
    [commitDraftChange]
  );

  const handleSelectAnimation = useCallback(
    (anim: ArthropodAnimationId) => {
      const safe = resolveCompatibleArthropodAnimation(draft.species, anim);
      setActiveAnimation(safe);
      setShowPreyInsect(draft.species === 'mantis_religiosa' && safe === 'capturar_presa');
      setDraft((prev) => ({ ...prev, defaultAnimation: safe, updatedAt: Date.now() }));
      setActiveDemoId(null);
      setAnimPlaying(true);
    },
    [draft.species]
  );

  const handleSelectBehavior = useCallback(
    (behavior: ArthropodBehaviorId) => {
      setActiveDemoId(null);
      commitDraftChange((prev) => ({ ...prev, behavior }));
    },
    [commitDraftChange]
  );

  const handleSelectCameraPreset = useCallback((preset: ArthropodCameraPresetId) => {
    setMacroCamera((prev) => ({
      ...prev,
      enabled: preset !== 'escala_real',
      preset,
    }));
    setCameraNonce((n) => n + 1);
  }, []);

  const handleUpdateMacroCamera = useCallback(
    (patch: Partial<ArthropodMacroCameraSettings>) => {
      setMacroCamera((prev) => ({ ...prev, ...patch }));
      if (
        patch.enabled !== undefined ||
        patch.preset !== undefined ||
        patch.distanceFactor !== undefined
      ) {
        setCameraNonce((n) => n + 1);
      }
    },
    []
  );

  const handleRunDemo = useCallback((demoId: string) => {
    const demo = ARTHROPOD_FUNCTIONAL_DEMOS.find((d) => d.id === demoId);
    if (!demo) return;
    const fresh = createDefaultArthropodConfig(demo.species);
    fresh.defaultAnimation = demo.animation;
    fresh.behavior = demo.behavior;
    fresh.surface = demo.surface;
    fresh.environmentProp = demo.environmentProp;

    setDraft(fresh);
    setActiveAnimation(demo.animation);
    setActiveSurface(demo.surface);
    setActiveProp(demo.environmentProp);
    setShowPreyInsect(Boolean(demo.showPreyInsect));
    setMacroCamera((prev) => ({
      ...prev,
      enabled: true,
      preset: demo.cameraPreset,
      distanceFactor: demo.macroDistance,
    }));
    setActiveDemoId(demo.id);
    setAnimPlaying(true);
    setPlaybackRate(1);
    setHasUnsavedChanges(false);
    setCameraNonce((n) => n + 1);
    setStatusMessage({ type: 'success', text: `Demo activa: ${demo.title}` });
  }, []);

  const handleSaveArthropod = useCallback(() => {
    const sp = findArthropodSpecies(draft.species);
    const cleanName = draft.name.trim() || sp.name;
    const toSave: ArthropodConfig = {
      ...cloneArthropodConfig(draft),
      name: cleanName,
      shortName: makeShortArthropodName(cleanName, sp.shortName),
      defaultAnimation: activeAnimation,
      surface: activeSurface,
      environmentProp: activeProp,
      outlineDefault: outlineEnabled,
      updatedAt: Date.now(),
    };
    const exists = customArthropods.some((a) => a.id === toSave.id);
    const next = exists
      ? customArthropods.map((a) => (a.id === toSave.id ? toSave : a))
      : [toSave, ...customArthropods];
    persistList(next);
    setDraft(toSave);
    setHasUnsavedChanges(false);
    setStatusMessage({
      type: 'success',
      text: exists ? `Actualizado «${cleanName}»` : `Guardado «${cleanName}» en la biblioteca`,
    });
  }, [draft, activeAnimation, activeSurface, activeProp, outlineEnabled, customArthropods, persistList]);

  const handleDuplicateDraft = useCallback(() => {
    const dup: ArthropodConfig = {
      ...cloneArthropodConfig(draft),
      id: generateArthropodId(draft.species),
      name: `${draft.name || findArthropodSpecies(draft.species).name} copia`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    dup.shortName = makeShortArthropodName(dup.name, findArthropodSpecies(draft.species).shortName);
    setDraft(dup);
    setHasUnsavedChanges(true);
    setStatusMessage({ type: 'success', text: `Duplicado listo: «${dup.name}»` });
  }, [draft]);

  const handleEditCustomArthropod = useCallback(
    (id: string) => {
      const found = customArthropods.find((a) => a.id === id);
      if (!found) return;
      const cloned = cloneArthropodConfig(found);
      setDraft(cloned);
      setActiveAnimation(resolveCompatibleArthropodAnimation(cloned.species, cloned.defaultAnimation));
      setActiveSurface(resolveCompatibleArthropodSurface(cloned.species, cloned.surface));
      setActiveProp(cloned.environmentProp);
      setShowPreyInsect(cloned.species === 'mantis_religiosa' && cloned.defaultAnimation === 'capturar_presa');
      setOutlineEnabled(cloned.outlineDefault);
      setActiveDemoId(null);
      setHasUnsavedChanges(false);
      setCameraNonce((n) => n + 1);
    },
    [customArthropods]
  );

  const handleDeleteCustomArthropod = useCallback(
    (id: string) => {
      const target = customArthropods.find((a) => a.id === id);
      const next = customArthropods.filter((a) => a.id !== id);
      persistList(next);
      if (target) {
        setStatusMessage({ type: 'success', text: `Eliminado «${target.name}»` });
      }
    },
    [customArthropods, persistList]
  );

  const handleExportJson = useCallback(() => {
    const slug = (draft.name || draft.species)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadJsonFile(`artropodo-${slug || draft.species}.json`, serializeArthropodConfig(draft));
    setStatusMessage({ type: 'success', text: 'ArthropodConfig exportado en JSON.' });
  }, [draft]);

  const handleImportJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const res = parseArthropodConfigJson(text);
        if (!res.ok) {
          setStatusMessage({ type: 'error', text: res.error });
          return;
        }
        const imported = { ...res.config, id: generateArthropodId(res.config.species) };
        setDraft(imported);
        setActiveAnimation(imported.defaultAnimation);
        setActiveSurface(imported.surface);
        setActiveProp(imported.environmentProp);
        setOutlineEnabled(imported.outlineDefault);
        setHasUnsavedChanges(true);
        setActiveDemoId(null);
        setCameraNonce((n) => n + 1);
        setStatusMessage({ type: 'success', text: `Importado «${imported.name}» correctamente.` });
      } catch {
        setStatusMessage({ type: 'error', text: 'No se pudo leer el archivo seleccionado.' });
      }
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-(MAX_HISTORY - 1)), cloneArthropodConfig(draft)]);
      setDraft(last);
      setActiveAnimation(resolveCompatibleArthropodAnimation(last.species, last.defaultAnimation));
      setActiveSurface(resolveCompatibleArthropodSurface(last.species, last.surface));
      setActiveProp(last.environmentProp);
      return prev.slice(0, -1);
    });
  }, [draft]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), cloneArthropodConfig(draft)]);
      setDraft(next);
      setActiveAnimation(resolveCompatibleArthropodAnimation(next.species, next.defaultAnimation));
      setActiveSurface(resolveCompatibleArthropodSurface(next.species, next.surface));
      setActiveProp(next.environmentProp);
      return prev.slice(0, -1);
    });
  }, [draft]);

  const handleRandomize = useCallback(() => {
    commitDraftChange((prev) => randomizeArthropodConfig(prev));
    setStatusMessage({ type: 'success', text: 'Variación anatómica y de exoesqueleto generada.' });
  }, [commitDraftChange]);

  const handleResetDraft = useCallback(() => {
    const fresh = createDefaultArthropodConfig(draft.species, draft.id);
    setDraft(fresh);
    setActiveAnimation(fresh.defaultAnimation);
    setActiveSurface(fresh.surface);
    setActiveProp(fresh.environmentProp);
    setHasUnsavedChanges(true);
    setActiveDemoId(null);
    setCameraNonce((n) => n + 1);
  }, [draft.species, draft.id]);

  const handleAddTrajectoryPoint = useCallback(() => {
    const sp = findArthropodSpecies(draft.species);
    commitDraftChange((prev) => {
      const idx = prev.trajectory.points.length + 1;
      const pt: ArthropodTrajectoryPoint = {
        id: `wp-${Date.now().toString(36)}-${idx}`,
        x: Number((Math.sin(idx * 1.4) * 0.24).toFixed(2)),
        y: sp.canFly ? Number((0.18 + (idx % 3) * 0.05).toFixed(2)) : 0,
        z: Number((Math.cos(idx * 1.2) * 0.24).toFixed(2)),
      };
      return {
        ...prev,
        trajectory: {
          ...prev.trajectory,
          enabled: true,
          points: [...prev.trajectory.points.slice(0, 11), pt],
        },
      };
    });
  }, [draft.species, commitDraftChange]);

  const handleRemoveTrajectoryPoint = useCallback(
    (id: string) => {
      commitDraftChange((prev) => {
        if (prev.trajectory.points.length <= 2) return prev;
        return {
          ...prev,
          trajectory: {
            ...prev.trajectory,
            points: prev.trajectory.points.filter((p) => p.id !== id),
          },
        };
      });
    },
    [commitDraftChange]
  );

  const handleUpdateTrajectoryPoint = useCallback(
    (id: string, patch: Partial<ArthropodTrajectoryPoint>) => {
      commitDraftChange((prev) => ({
        ...prev,
        trajectory: {
          ...prev.trajectory,
          points: prev.trajectory.points.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        },
      }));
    },
    [commitDraftChange]
  );

  const viewportState: ArthropodViewportState = useMemo(
    () => ({
      draft,
      activeAnimation,
      activeSurface,
      activeProp,
      showPreyInsect,
      macroCamera,
      cameraNonce,
      playbackRate,
      animPlaying,
      outlineEnabled,
      showJoints,
      cinematicOverride: activeDemoId !== null,
    }),
    [
      draft,
      activeAnimation,
      activeSurface,
      activeProp,
      showPreyInsect,
      macroCamera,
      cameraNonce,
      playbackRate,
      animPlaying,
      outlineEnabled,
      showJoints,
      activeDemoId,
    ]
  );

  return {
    customArthropods,
    draft,
    activeAnimation,
    activeSurface,
    activeProp,
    showPreyInsect,
    macroCamera,
    playbackRate,
    animPlaying,
    outlineEnabled,
    showJoints,
    activeDemoId,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    hasUnsavedChanges,
    statusMessage,
    viewportState,
    recenterCamera,
    setPlaybackRate,
    setAnimPlaying,
    setOutlineEnabled,
    setShowJoints,
    commitDraftChange,
    handleSelectSpecies,
    handleSelectSurface,
    handleSelectProp,
    handleSelectAnimation,
    handleSelectBehavior,
    handleSelectCameraPreset,
    handleUpdateMacroCamera,
    handleRunDemo,
    handleSaveArthropod,
    handleDuplicateDraft,
    handleEditCustomArthropod,
    handleDeleteCustomArthropod,
    handleExportJson,
    handleImportJson,
    handleUndo,
    handleRedo,
    handleRandomize,
    handleResetDraft,
    handleAddTrajectoryPoint,
    handleRemoveTrajectoryPoint,
    handleUpdateTrajectoryPoint,
  };
}
