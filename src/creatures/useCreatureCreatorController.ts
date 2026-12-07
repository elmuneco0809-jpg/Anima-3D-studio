import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CREATURE_ATTACHMENT_META,
  CREATURE_FUNCTIONAL_DEMOS,
  CREATURE_QUALITY_LIMITS,
  cloneCreatureConfig,
  createDefaultCreatureConfig,
  createZombifiedCreatureFromHuman,
  findCreatureSpecies,
  generateCreatureId,
  listZombifiableHumans,
  loadRawCreaturesFromStorage,
  makeShortCreatureName,
  normalizeCreatureConfig,
  parseCreatureConfigJson,
  randomizeCreatureConfig,
  saveCreaturesToStorage,
  serializeCreatureConfig,
  type CreatureAnimationId,
  type CreatureAttachmentItem,
  type CreatureAttachmentTypeId,
  type CreatureBehaviorId,
  type CreatureCameraPresetId,
  type CreatureConfig,
  type CreatureSpeciesId,
  type CreatureStageId,
  type CreatureTemplateId,
  type CreatureWaypoint,
} from '../../assets/creatures';
import type { CharacterConfig } from '../../assets/characters';

export type CreaturePlaybackRate = 1 | 0.5 | 0.25;

export interface CreatureCreatorStatus {
  type: 'success' | 'error';
  text: string;
}

export interface CreatureViewportState {
  draft: CreatureConfig;
  cameraPreset: CreatureCameraPresetId;
  cameraNonce: number;
  playbackRate: CreaturePlaybackRate;
  animPlaying: boolean;
  outlineEnabled: boolean;
  companionHumanId: 'elena-adult-f' | 'daniel' | null;
  activeDemoId: string | null;
}

const MAX_HISTORY = 24;

export function loadInitialCustomCreatures(): CreatureConfig[] {
  const raw = loadRawCreaturesFromStorage();
  const out: CreatureConfig[] = [];
  for (const item of raw) {
    const norm = normalizeCreatureConfig(item);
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

export function useCreatureCreatorController(
  customHumans: readonly CharacterConfig[],
  onCustomListChanged?: (next: readonly CreatureConfig[]) => void
) {
  const [customCreatures, setCustomCreatures] = useState<CreatureConfig[]>(() =>
    loadInitialCustomCreatures()
  );
  const [draft, setDraft] = useState<CreatureConfig>(() =>
    CREATURE_FUNCTIONAL_DEMOS[0].buildConfig()
  );
  const [cameraPreset, setCameraPreset] = useState<CreatureCameraPresetId>('cuerpo');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<CreaturePlaybackRate>(1);
  const [animPlaying, setAnimPlaying] = useState(true);
  const [outlineEnabled, setOutlineEnabled] = useState(true);
  const [companionHumanId, setCompanionHumanId] = useState<'elena-adult-f' | 'daniel' | null>(null);
  const [activeDemoId, setActiveDemoId] = useState<string | null>(CREATURE_FUNCTIONAL_DEMOS[0].id);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [statusMessage, setStatusMessage] = useState<CreatureCreatorStatus | null>(null);

  const [undoStack, setUndoStack] = useState<CreatureConfig[]>([]);
  const [redoStack, setRedoStack] = useState<CreatureConfig[]>([]);

  const zombifiableHumans = useMemo(
    () => listZombifiableHumans(customHumans),
    [customHumans]
  );

  const recenterCamera = useCallback(() => {
    setCameraNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(null), 4200);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  const persistList = useCallback(
    (next: CreatureConfig[]) => {
      setCustomCreatures(next);
      saveCreaturesToStorage(next);
      onCustomListChanged?.(next);
    },
    [onCustomListChanged]
  );

  const commitDraftChange = useCallback(
    (updater: (prev: CreatureConfig) => CreatureConfig) => {
      setDraft((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setUndoStack((h) => [...h.slice(-(MAX_HISTORY - 1)), cloneCreatureConfig(prev)]);
        setRedoStack([]);
        setHasUnsavedChanges(true);
        return { ...next, updatedAt: Date.now() };
      });
    },
    []
  );

  const handleSelectSpecies = useCallback((species: CreatureSpeciesId) => {
    const fresh = createDefaultCreatureConfig(species);
    setDraft((prev) => {
      setUndoStack((h) => [...h.slice(-(MAX_HISTORY - 1)), cloneCreatureConfig(prev)]);
      setRedoStack([]);
      return fresh;
    });
    setActiveDemoId(null);
    setCompanionHumanId(null);
    setHasUnsavedChanges(false);
    setCameraPreset('cuerpo');
    setCameraNonce((n) => n + 1);
  }, []);

  const handleSelectTemplate = useCallback(
    (template: CreatureTemplateId) => {
      setActiveDemoId(null);
      commitDraftChange((prev) => ({
        ...prev,
        template,
        anatomy: {
          ...prev.anatomy,
          tailLength:
            template === 'serpentino' || template === 'cuadrupedo'
              ? Math.max(1.1, prev.anatomy.tailLength)
              : prev.anatomy.tailLength,
        },
      }));
      setCameraNonce((n) => n + 1);
    },
    [commitDraftChange]
  );

  const handleSelectStage = useCallback(
    (stage: CreatureStageId) => {
      commitDraftChange((prev) => ({ ...prev, stage }));
    },
    [commitDraftChange]
  );

  const handleSelectCameraPreset = useCallback((preset: CreatureCameraPresetId) => {
    setCameraPreset(preset);
    setCameraNonce((n) => n + 1);
  }, []);

  const handleSelectAnimation = useCallback(
    (animationId: CreatureAnimationId) => {
      setActiveDemoId(null);
      commitDraftChange((prev) => ({
        ...prev,
        animation: { ...prev.animation, animationId },
      }));
      setAnimPlaying(true);
    },
    [commitDraftChange]
  );

  const handleSelectBehavior = useCallback(
    (mode: CreatureBehaviorId) => {
      setActiveDemoId(null);
      commitDraftChange((prev) => ({
        ...prev,
        behavior: { ...prev.behavior, mode },
      }));
    },
    [commitDraftChange]
  );

  const handleZombifyHuman = useCallback(
    (sourceId: string, stage: 1 | 2 | 3 = 2) => {
      const source =
        zombifiableHumans.find((h) => h.id === sourceId) ?? zombifiableHumans[0];
      if (!source) return;
      const zombified = createZombifiedCreatureFromHuman(source, stage);
      setDraft((prev) => {
        setUndoStack((h) => [...h.slice(-(MAX_HISTORY - 1)), cloneCreatureConfig(prev)]);
        setRedoStack([]);
        return {
          ...zombified,
          stage: prev.stage,
        };
      });
      setActiveDemoId(null);
      setCompanionHumanId(null);
      setHasUnsavedChanges(true);
      setCameraPreset('cuerpo');
      setCameraNonce((n) => n + 1);
      setStatusMessage({
        type: 'success',
        text: `Versión infectada creada a partir de «${source.name}» (Etapa ${stage}). El original permanece intacto.`,
      });
    },
    [zombifiableHumans]
  );

  const handleAddAttachment = useCallback(
    (type: CreatureAttachmentTypeId) => {
      const meta =
        CREATURE_ATTACHMENT_META.find((m) => m.id === type) ?? CREATURE_ATTACHMENT_META[0];
      const maxAllowed = CREATURE_QUALITY_LIMITS[draft.vfx.quality].maxAttachments;
      if (draft.attachments.length >= maxAllowed) {
        setStatusMessage({
          type: 'error',
          text: `Límite de ${maxAllowed} componentes en calidad ${draft.vfx.quality}. Sube la calidad o elimina un componente.`,
        });
        return;
      }
      const item: CreatureAttachmentItem = {
        id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        type: meta.id,
        anchor: meta.defaultAnchor,
        size: 1.0,
        pitchDeg: 0,
        yawDeg: 0,
        rollDeg: 0,
        color: meta.defaultColor,
        symmetrical: meta.defaultSymmetrical,
        count: meta.defaultSymmetrical ? 2 : 4,
      };
      commitDraftChange((prev) => ({
        ...prev,
        attachments: [...prev.attachments, item],
      }));
    },
    [draft.attachments.length, draft.vfx.quality, commitDraftChange]
  );

  const handleUpdateAttachment = useCallback(
    (id: string, patch: Partial<CreatureAttachmentItem>) => {
      commitDraftChange((prev) => ({
        ...prev,
        attachments: prev.attachments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      }));
    },
    [commitDraftChange]
  );

  const handleRemoveAttachment = useCallback(
    (id: string) => {
      commitDraftChange((prev) => ({
        ...prev,
        attachments: prev.attachments.filter((a) => a.id !== id),
      }));
    },
    [commitDraftChange]
  );

  const handleAddWaypoint = useCallback(() => {
    commitDraftChange((prev) => {
      if (prev.behavior.waypoints.length >= 8) return prev;
      const idx = prev.behavior.waypoints.length + 1;
      const nextWp: CreatureWaypoint = {
        id: `wp-${Date.now().toString(36)}-${idx}`,
        x: Number((Math.sin(idx * 1.45) * 1.6).toFixed(2)),
        z: Number((Math.cos(idx * 1.15) * 1.5).toFixed(2)),
      };
      return {
        ...prev,
        behavior: {
          ...prev.behavior,
          waypoints: [...prev.behavior.waypoints, nextWp],
        },
      };
    });
  }, [commitDraftChange]);

  const handleUpdateWaypoint = useCallback(
    (id: string, patch: Partial<CreatureWaypoint>) => {
      commitDraftChange((prev) => ({
        ...prev,
        behavior: {
          ...prev.behavior,
          waypoints: prev.behavior.waypoints.map((w) =>
            w.id === id ? { ...w, ...patch } : w
          ),
        },
      }));
    },
    [commitDraftChange]
  );

  const handleRemoveWaypoint = useCallback(
    (id: string) => {
      commitDraftChange((prev) => {
        if (prev.behavior.waypoints.length <= 2) return prev;
        return {
          ...prev,
          behavior: {
            ...prev.behavior,
            waypoints: prev.behavior.waypoints.filter((w) => w.id !== id),
          },
        };
      });
    },
    [commitDraftChange]
  );

  const handleRunDemo = useCallback((demoId: string) => {
    const demo = CREATURE_FUNCTIONAL_DEMOS.find((d) => d.id === demoId);
    if (!demo) return;
    const built = demo.buildConfig();
    setDraft(built);
    setCameraPreset(demo.cameraPreset);
    setCompanionHumanId(demo.companionHumanId ?? null);
    setActiveDemoId(demo.id);
    setAnimPlaying(true);
    setPlaybackRate(1);
    setHasUnsavedChanges(false);
    setCameraNonce((n) => n + 1);
    setStatusMessage({ type: 'success', text: `Demo activa: ${demo.shortTitle}` });
  }, []);

  const handleSaveCreature = useCallback(() => {
    const sp = findCreatureSpecies(draft.species);
    const cleanName = draft.name.trim() || sp.name;
    const toSave: CreatureConfig = {
      ...cloneCreatureConfig(draft),
      name: cleanName,
      shortName: makeShortCreatureName(cleanName, sp.shortName),
      updatedAt: Date.now(),
    };
    const exists = customCreatures.some((c) => c.id === toSave.id);
    const next = exists
      ? customCreatures.map((c) => (c.id === toSave.id ? toSave : c))
      : [toSave, ...customCreatures];
    persistList(next);
    setDraft(toSave);
    setHasUnsavedChanges(false);
    setStatusMessage({
      type: 'success',
      text: exists
        ? `Actualizada «${cleanName}»`
        : `Guardada «${cleanName}» en la biblioteca y disponible en Elenco/Escenarios.`,
    });
  }, [draft, customCreatures, persistList]);

  const handleDuplicateDraft = useCallback(() => {
    const sp = findCreatureSpecies(draft.species);
    const dup: CreatureConfig = {
      ...cloneCreatureConfig(draft),
      id: generateCreatureId(draft.species),
      name: `${draft.name || sp.name} copia`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    dup.shortName = makeShortCreatureName(dup.name, sp.shortName);
    setDraft(dup);
    setHasUnsavedChanges(true);
    setStatusMessage({ type: 'success', text: `Duplicado listo: «${dup.name}»` });
  }, [draft]);

  const handleEditCustomCreature = useCallback(
    (id: string) => {
      const found = customCreatures.find((c) => c.id === id);
      if (!found) return;
      setDraft(cloneCreatureConfig(found));
      setActiveDemoId(null);
      setCompanionHumanId(null);
      setHasUnsavedChanges(false);
      setCameraPreset('cuerpo');
      setCameraNonce((n) => n + 1);
    },
    [customCreatures]
  );

  const handleDeleteCustomCreature = useCallback(
    (id: string) => {
      const target = customCreatures.find((c) => c.id === id);
      const next = customCreatures.filter((c) => c.id !== id);
      persistList(next);
      if (target) {
        setStatusMessage({ type: 'success', text: `Eliminada «${target.name}»` });
      }
    },
    [customCreatures, persistList]
  );

  const handleExportJson = useCallback(() => {
    const slug = (draft.name || draft.species)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadJsonFile(`criatura-${slug || draft.species}.json`, serializeCreatureConfig(draft));
    setStatusMessage({
      type: 'success',
      text: 'CreatureConfig + CreatureAnimationConfig exportados en JSON.',
    });
  }, [draft]);

  const handleImportJson = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const res = parseCreatureConfigJson(text);
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: res.error });
        return;
      }
      const imported: CreatureConfig = {
        ...res.config,
        id: generateCreatureId(res.config.species),
        updatedAt: Date.now(),
      };
      setDraft(imported);
      setActiveDemoId(null);
      setCompanionHumanId(null);
      setHasUnsavedChanges(true);
      setCameraPreset('cuerpo');
      setCameraNonce((n) => n + 1);
      setStatusMessage({
        type: 'success',
        text: `Importada «${imported.name}» correctamente.`,
      });
    } catch {
      setStatusMessage({ type: 'error', text: 'No se pudo leer el archivo JSON.' });
    }
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-(MAX_HISTORY - 1)), cloneCreatureConfig(draft)]);
      setDraft(last);
      return prev.slice(0, -1);
    });
  }, [draft]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), cloneCreatureConfig(draft)]);
      setDraft(next);
      return prev.slice(0, -1);
    });
  }, [draft]);

  const handleRandomize = useCallback(() => {
    setActiveDemoId(null);
    setCompanionHumanId(null);
    commitDraftChange((prev) => randomizeCreatureConfig(prev));
    setCameraNonce((n) => n + 1);
    setStatusMessage({ type: 'success', text: 'Criatura aleatoria generada.' });
  }, [commitDraftChange]);

  const handleResetDraft = useCallback(() => {
    const fresh = createDefaultCreatureConfig(draft.species, { id: draft.id, stage: draft.stage });
    setDraft(fresh);
    setActiveDemoId(null);
    setCompanionHumanId(null);
    setHasUnsavedChanges(true);
    setCameraNonce((n) => n + 1);
  }, [draft.species, draft.id, draft.stage]);

  const viewportState: CreatureViewportState = useMemo(
    () => ({
      draft,
      cameraPreset,
      cameraNonce,
      playbackRate,
      animPlaying,
      outlineEnabled,
      companionHumanId,
      activeDemoId,
    }),
    [
      draft,
      cameraPreset,
      cameraNonce,
      playbackRate,
      animPlaying,
      outlineEnabled,
      companionHumanId,
      activeDemoId,
    ]
  );

  return {
    customCreatures,
    draft,
    cameraPreset,
    playbackRate,
    animPlaying,
    outlineEnabled,
    companionHumanId,
    activeDemoId,
    zombifiableHumans,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    hasUnsavedChanges,
    statusMessage,
    viewportState,
    recenterCamera,
    setPlaybackRate,
    setAnimPlaying,
    setOutlineEnabled,
    setCompanionHumanId,
    commitDraftChange,
    handleSelectSpecies,
    handleSelectTemplate,
    handleSelectStage,
    handleSelectCameraPreset,
    handleSelectAnimation,
    handleSelectBehavior,
    handleZombifyHuman,
    handleAddAttachment,
    handleUpdateAttachment,
    handleRemoveAttachment,
    handleAddWaypoint,
    handleUpdateWaypoint,
    handleRemoveWaypoint,
    handleRunDemo,
    handleSaveCreature,
    handleDuplicateDraft,
    handleEditCustomCreature,
    handleDeleteCustomCreature,
    handleExportJson,
    handleImportJson,
    handleUndo,
    handleRedo,
    handleRandomize,
    handleResetDraft,
  };
}
