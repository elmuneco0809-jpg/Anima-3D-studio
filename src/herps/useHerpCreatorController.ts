import { useCallback, useState } from 'react';
import {
  buildAmphibianDescriptor,
  buildReptileDescriptor,
  cloneAmphibianConfig,
  cloneReptileConfig,
  createDefaultAmphibianConfig,
  createDefaultReptileConfig,
  findAmphibianSpecies,
  findHerpDemo,
  findReptileSpecies,
  generateAmphibianId,
  generateReptileId,
  loadRawAmphibiansFromStorage,
  loadRawReptilesFromStorage,
  makeShortHerpName,
  normalizeAmphibianConfig,
  normalizeReptileConfig,
  parseAmphibianConfigJson,
  parseReptileConfigJson,
  randomizeAmphibianConfig,
  randomizeReptileConfig,
  resolveCompatibleAmphibianAnimation,
  resolveCompatibleAmphibianSurface,
  resolveCompatibleReptileAnimation,
  resolveCompatibleReptileSurface,
  saveAmphibiansToStorage,
  saveReptilesToStorage,
  serializeAmphibianConfig,
  serializeReptileConfig,
  type AmphibianAnimationId,
  type AmphibianConfig,
  type AmphibianSpeciesId,
  type HerpBehaviorId,
  type HerpCameraViewId,
  type HerpDemoId,
  type HerpSurfaceId,
  type ReptileAnimationId,
  type ReptileConfig,
  type ReptileSpeciesId,
} from '../../assets/herps';

export type HerpActiveKind = 'reptile' | 'amphibian';
export type HerpPlaybackRate = 1 | 0.5 | 0.25;

export interface HerpViewportState {
  activeKind: HerpActiveKind;
  reptileDraft: ReptileConfig;
  amphibianDraft: AmphibianConfig;
  reptileAnimation: ReptileAnimationId;
  amphibianAnimation: AmphibianAnimationId;
  animPlaying: boolean;
  playbackRate: HerpPlaybackRate;
  outlineEnabled: boolean;
  showJoints: boolean;
  showInsect: boolean;
  showWaterBed: boolean;
  cameraView: HerpCameraViewId;
  cameraNonce: number;
}

export function loadInitialCustomHerps(): {
  reptiles: ReptileConfig[];
  amphibians: AmphibianConfig[];
} {
  const reptiles = loadRawReptilesFromStorage()
    .map((raw) => normalizeReptileConfig(raw))
    .filter((r): r is ReptileConfig => r !== null);
  const amphibians = loadRawAmphibiansFromStorage()
    .map((raw) => normalizeAmphibianConfig(raw))
    .filter((a): a is AmphibianConfig => a !== null);
  return { reptiles, amphibians };
}

export function useHerpCreatorController(
  onRegistryUpdated: (
    nextReptiles: readonly ReptileConfig[],
    nextAmphibians: readonly AmphibianConfig[]
  ) => void
) {
  const [customReptiles, setCustomReptiles] = useState<ReptileConfig[]>(
    () => loadInitialCustomHerps().reptiles
  );
  const [customAmphibians, setCustomAmphibians] = useState<AmphibianConfig[]>(
    () => loadInitialCustomHerps().amphibians
  );

  const [activeKind, setActiveKind] = useState<HerpActiveKind>('reptile');
  const [reptileDraft, setReptileDraft] = useState<ReptileConfig>(() =>
    createDefaultReptileConfig('serpiente_cascabel')
  );
  const [amphibianDraft, setAmphibianDraft] = useState<AmphibianConfig>(() =>
    createDefaultAmphibianConfig('ajolote')
  );
  const [reptileAnimation, setReptileAnimation] = useState<ReptileAnimationId>('ondulacion_lateral');
  const [amphibianAnimation, setAmphibianAnimation] = useState<AmphibianAnimationId>('nado_basico');

  const [reptileUndo, setReptileUndo] = useState<ReptileConfig[]>([]);
  const [reptileRedo, setReptileRedo] = useState<ReptileConfig[]>([]);
  const [amphibianUndo, setAmphibianUndo] = useState<AmphibianConfig[]>([]);
  const [amphibianRedo, setAmphibianRedo] = useState<AmphibianConfig[]>([]);

  const [cameraView, setCameraView] = useState<HerpCameraViewId>('tres_cuartos');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [animPlaying, setAnimPlaying] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<HerpPlaybackRate>(1);
  const [outlineEnabled, setOutlineEnabled] = useState(true);
  const [showJoints, setShowJoints] = useState(false);
  const [showInsect, setShowInsect] = useState(false);
  const [showWaterBed, setShowWaterBed] = useState(false);
  const [activeDemoId, setActiveDemoId] = useState<HerpDemoId | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const persistReptiles = useCallback(
    (nextList: ReptileConfig[]) => {
      const res = saveReptilesToStorage(nextList);
      if (res.ok) {
        setCustomReptiles(nextList);
        onRegistryUpdated(nextList, customAmphibians);
      }
      return res;
    },
    [customAmphibians, onRegistryUpdated]
  );

  const persistAmphibians = useCallback(
    (nextList: AmphibianConfig[]) => {
      const res = saveAmphibiansToStorage(nextList);
      if (res.ok) {
        setCustomAmphibians(nextList);
        onRegistryUpdated(customReptiles, nextList);
      }
      return res;
    },
    [customReptiles, onRegistryUpdated]
  );

  const updateReptileDraft = useCallback((updater: (prev: ReptileConfig) => ReptileConfig) => {
    setReptileDraft((prev) => {
      const next = updater(cloneReptileConfig(prev));
      next.updatedAt = Date.now();
      setReptileUndo((stack) => [...stack.slice(-24), cloneReptileConfig(prev)]);
      setReptileRedo([]);
      return next;
    });
    setActiveDemoId(null);
    setHasUnsavedChanges(true);
    setStatusMessage(null);
  }, []);

  const updateAmphibianDraft = useCallback(
    (updater: (prev: AmphibianConfig) => AmphibianConfig) => {
      setAmphibianDraft((prev) => {
        const next = updater(cloneAmphibianConfig(prev));
        next.updatedAt = Date.now();
        setAmphibianUndo((stack) => [...stack.slice(-24), cloneAmphibianConfig(prev)]);
        setAmphibianRedo([]);
        return next;
      });
      setActiveDemoId(null);
      setHasUnsavedChanges(true);
      setStatusMessage(null);
    },
    []
  );

  const selectReptileSpecies = useCallback((species: ReptileSpeciesId) => {
    const next = createDefaultReptileConfig(species);
    setActiveKind('reptile');
    setReptileDraft(next);
    setReptileAnimation(next.defaultAnimation);
    setReptileUndo([]);
    setReptileRedo([]);
    setShowInsect(species === 'camaleon' && next.defaultAnimation === 'capturar_insecto');
    setShowWaterBed(species === 'tortuga_acuatica');
    setActiveDemoId(null);
    setHasUnsavedChanges(true);
    setStatusMessage(null);
    setCameraNonce((n) => n + 1);
  }, []);

  const selectAmphibianSpecies = useCallback((species: AmphibianSpeciesId) => {
    const next = createDefaultAmphibianConfig(species);
    setActiveKind('amphibian');
    setAmphibianDraft(next);
    setAmphibianAnimation(next.defaultAnimation);
    setAmphibianUndo([]);
    setAmphibianRedo([]);
    setShowInsect(false);
    setShowWaterBed(species === 'ajolote');
    setActiveDemoId(null);
    setHasUnsavedChanges(true);
    setStatusMessage(null);
    setCameraNonce((n) => n + 1);
  }, []);

  const launchDemo = useCallback((demoId: HerpDemoId) => {
    const demo = findHerpDemo(demoId);
    setActiveDemoId(demoId);
    setAnimPlaying(true);
    setShowInsect(Boolean(demo.showInsect));
    setShowWaterBed(Boolean(demo.showWaterBed));
    setCameraView(demo.cameraView);
    setCameraNonce((n) => n + 1);

    if (demo.kind === 'reptile') {
      const spId = demo.species as ReptileSpeciesId;
      const anim = demo.animation as ReptileAnimationId;
      const cfg = createDefaultReptileConfig(spId);
      cfg.defaultAnimation = anim;
      cfg.behavior = demo.behavior;
      cfg.surface = demo.surface;
      setActiveKind('reptile');
      setReptileDraft(cfg);
      setReptileAnimation(anim);
      setReptileUndo([]);
      setReptileRedo([]);
    } else {
      const spId = demo.species as AmphibianSpeciesId;
      const anim = demo.animation as AmphibianAnimationId;
      const cfg = createDefaultAmphibianConfig(spId);
      cfg.defaultAnimation = anim;
      cfg.behavior = demo.behavior;
      cfg.surface = demo.surface;
      setActiveKind('amphibian');
      setAmphibianDraft(cfg);
      setAmphibianAnimation(anim);
      setAmphibianUndo([]);
      setAmphibianRedo([]);
    }
    setStatusMessage({ type: 'success', text: `Demo activa: ${demo.title}` });
  }, []);

  const selectBehavior = useCallback(
    (behavior: HerpBehaviorId) => {
      if (activeKind === 'reptile') {
        updateReptileDraft((prev) => ({ ...prev, behavior }));
      } else {
        updateAmphibianDraft((prev) => ({ ...prev, behavior }));
      }
    },
    [activeKind, updateReptileDraft, updateAmphibianDraft]
  );

  const selectSurface = useCallback(
    (surface: HerpSurfaceId) => {
      if (activeKind === 'reptile') {
        const compatible = resolveCompatibleReptileSurface(reptileDraft.species, surface);
        updateReptileDraft((prev) => ({ ...prev, surface: compatible }));
        setShowWaterBed(reptileDraft.species === 'tortuga_acuatica' && compatible === 'suelo');
      } else {
        const compatible = resolveCompatibleAmphibianSurface(amphibianDraft.species, surface);
        updateAmphibianDraft((prev) => ({ ...prev, surface: compatible }));
        setShowWaterBed(amphibianDraft.species === 'ajolote' && compatible === 'suelo');
      }
      setCameraNonce((n) => n + 1);
    },
    [activeKind, reptileDraft.species, amphibianDraft.species, updateReptileDraft, updateAmphibianDraft]
  );

  const selectReptileAnim = useCallback(
    (anim: ReptileAnimationId) => {
      const resolved = resolveCompatibleReptileAnimation(reptileDraft.species, anim);
      setReptileAnimation(resolved);
      setReptileDraft((prev) => ({ ...prev, defaultAnimation: resolved }));
      setShowInsect(reptileDraft.species === 'camaleon' && resolved === 'capturar_insecto');
      setAnimPlaying(true);
    },
    [reptileDraft.species]
  );

  const selectAmphibianAnim = useCallback(
    (anim: AmphibianAnimationId) => {
      const resolved = resolveCompatibleAmphibianAnimation(amphibianDraft.species, anim);
      setAmphibianAnimation(resolved);
      setAmphibianDraft((prev) => ({ ...prev, defaultAnimation: resolved }));
      setShowWaterBed(amphibianDraft.species === 'ajolote' && resolved === 'nado_basico');
      setAnimPlaying(true);
    },
    [amphibianDraft.species]
  );

  const saveCurrentHerp = useCallback(() => {
    if (activeKind === 'reptile') {
      const sp = findReptileSpecies(reptileDraft.species);
      const saved: ReptileConfig = {
        ...cloneReptileConfig(reptileDraft),
        name: reptileDraft.name.trim() || sp.name,
        shortName: makeShortHerpName(reptileDraft.name.trim() || sp.name),
        defaultAnimation: reptileAnimation,
        outlineDefault: outlineEnabled,
        updatedAt: Date.now(),
      };
      const existsIdx = customReptiles.findIndex((r) => r.id === saved.id);
      const nextList =
        existsIdx >= 0
          ? customReptiles.map((r, i) => (i === existsIdx ? saved : r))
          : [...customReptiles, saved];
      const res = persistReptiles(nextList);
      if (res.ok) {
        setReptileDraft(saved);
        setHasUnsavedChanges(false);
        setStatusMessage({
          type: 'success',
          text: `«${saved.name}» guardado y disponible en Elenco y Escenarios.`,
        });
      } else {
        setStatusMessage({ type: 'error', text: res.error ?? 'Error al guardar reptil.' });
      }
    } else {
      const sp = findAmphibianSpecies(amphibianDraft.species);
      const saved: AmphibianConfig = {
        ...cloneAmphibianConfig(amphibianDraft),
        name: amphibianDraft.name.trim() || sp.name,
        shortName: makeShortHerpName(amphibianDraft.name.trim() || sp.name),
        defaultAnimation: amphibianAnimation,
        outlineDefault: outlineEnabled,
        updatedAt: Date.now(),
      };
      const existsIdx = customAmphibians.findIndex((a) => a.id === saved.id);
      const nextList =
        existsIdx >= 0
          ? customAmphibians.map((a, i) => (i === existsIdx ? saved : a))
          : [...customAmphibians, saved];
      const res = persistAmphibians(nextList);
      if (res.ok) {
        setAmphibianDraft(saved);
        setHasUnsavedChanges(false);
        setStatusMessage({
          type: 'success',
          text: `«${saved.name}» guardado y disponible en Elenco y Escenarios.`,
        });
      } else {
        setStatusMessage({ type: 'error', text: res.error ?? 'Error al guardar anfibio.' });
      }
    }
  }, [
    activeKind,
    reptileDraft,
    amphibianDraft,
    reptileAnimation,
    amphibianAnimation,
    outlineEnabled,
    customReptiles,
    customAmphibians,
    persistReptiles,
    persistAmphibians,
  ]);

  const duplicateCurrentDraft = useCallback(() => {
    if (activeKind === 'reptile') {
      const copy = cloneReptileConfig(reptileDraft);
      copy.id = generateReptileId(copy.species);
      copy.name = `${copy.name} (copia)`.slice(0, 38);
      copy.shortName = makeShortHerpName(copy.name);
      copy.createdAt = Date.now();
      copy.updatedAt = copy.createdAt;
      setReptileDraft(copy);
      setHasUnsavedChanges(true);
      setStatusMessage({ type: 'success', text: `Copia creada: «${copy.name}».` });
    } else {
      const copy = cloneAmphibianConfig(amphibianDraft);
      copy.id = generateAmphibianId(copy.species);
      copy.name = `${copy.name} (copia)`.slice(0, 38);
      copy.shortName = makeShortHerpName(copy.name);
      copy.createdAt = Date.now();
      copy.updatedAt = copy.createdAt;
      setAmphibianDraft(copy);
      setHasUnsavedChanges(true);
      setStatusMessage({ type: 'success', text: `Copia creada: «${copy.name}».` });
    }
  }, [activeKind, reptileDraft, amphibianDraft]);

  const editSavedHerp = useCallback(
    (id: string): boolean => {
      const rep = customReptiles.find((r) => r.id === id);
      if (rep) {
        const cloned = cloneReptileConfig(rep);
        setActiveKind('reptile');
        setReptileDraft(cloned);
        setReptileAnimation(cloned.defaultAnimation);
        setOutlineEnabled(cloned.outlineDefault);
        setShowInsect(cloned.species === 'camaleon' && cloned.defaultAnimation === 'capturar_insecto');
        setShowWaterBed(cloned.species === 'tortuga_acuatica');
        setHasUnsavedChanges(false);
        setCameraNonce((n) => n + 1);
        return true;
      }
      const amp = customAmphibians.find((a) => a.id === id);
      if (amp) {
        const cloned = cloneAmphibianConfig(amp);
        setActiveKind('amphibian');
        setAmphibianDraft(cloned);
        setAmphibianAnimation(cloned.defaultAnimation);
        setOutlineEnabled(cloned.outlineDefault);
        setShowInsect(false);
        setShowWaterBed(cloned.species === 'ajolote');
        setHasUnsavedChanges(false);
        setCameraNonce((n) => n + 1);
        return true;
      }
      return false;
    },
    [customReptiles, customAmphibians]
  );

  const duplicateSavedHerp = useCallback(
    (id: string) => {
      const rep = customReptiles.find((r) => r.id === id);
      if (rep) {
        const copy = cloneReptileConfig(rep);
        copy.id = generateReptileId(copy.species);
        copy.name = `${copy.name} (copia)`.slice(0, 38);
        copy.shortName = makeShortHerpName(copy.name);
        copy.createdAt = Date.now();
        copy.updatedAt = copy.createdAt;
        const res = persistReptiles([...customReptiles, copy]);
        if (res.ok) {
          setActiveKind('reptile');
          setReptileDraft(copy);
          setStatusMessage({ type: 'success', text: `Duplicado y guardado: «${copy.name}».` });
        }
        return;
      }
      const amp = customAmphibians.find((a) => a.id === id);
      if (amp) {
        const copy = cloneAmphibianConfig(amp);
        copy.id = generateAmphibianId(copy.species);
        copy.name = `${copy.name} (copia)`.slice(0, 38);
        copy.shortName = makeShortHerpName(copy.name);
        copy.createdAt = Date.now();
        copy.updatedAt = copy.createdAt;
        const res = persistAmphibians([...customAmphibians, copy]);
        if (res.ok) {
          setActiveKind('amphibian');
          setAmphibianDraft(copy);
          setStatusMessage({ type: 'success', text: `Duplicado y guardado: «${copy.name}».` });
        }
      }
    },
    [customReptiles, customAmphibians, persistReptiles, persistAmphibians]
  );

  const deleteSavedHerp = useCallback(
    (id: string) => {
      const rep = customReptiles.find((r) => r.id === id);
      if (rep) {
        const nextList = customReptiles.filter((r) => r.id !== id);
        const res = persistReptiles(nextList);
        if (res.ok) {
          setStatusMessage({ type: 'success', text: `«${rep.name}» eliminado.` });
        }
        return;
      }
      const amp = customAmphibians.find((a) => a.id === id);
      if (amp) {
        const nextList = customAmphibians.filter((a) => a.id !== id);
        const res = persistAmphibians(nextList);
        if (res.ok) {
          setStatusMessage({ type: 'success', text: `«${amp.name}» eliminado.` });
        }
      }
    },
    [customReptiles, customAmphibians, persistReptiles, persistAmphibians]
  );

  const undo = useCallback(() => {
    if (activeKind === 'reptile') {
      if (reptileUndo.length === 0) return;
      const previous = reptileUndo[reptileUndo.length - 1];
      setReptileUndo((s) => s.slice(0, -1));
      setReptileRedo((s) => [...s.slice(-24), cloneReptileConfig(reptileDraft)]);
      setReptileDraft(previous);
    } else {
      if (amphibianUndo.length === 0) return;
      const previous = amphibianUndo[amphibianUndo.length - 1];
      setAmphibianUndo((s) => s.slice(0, -1));
      setAmphibianRedo((s) => [...s.slice(-24), cloneAmphibianConfig(amphibianDraft)]);
      setAmphibianDraft(previous);
    }
  }, [activeKind, reptileUndo, amphibianUndo, reptileDraft, amphibianDraft]);

  const redo = useCallback(() => {
    if (activeKind === 'reptile') {
      if (reptileRedo.length === 0) return;
      const next = reptileRedo[reptileRedo.length - 1];
      setReptileRedo((s) => s.slice(0, -1));
      setReptileUndo((s) => [...s.slice(-24), cloneReptileConfig(reptileDraft)]);
      setReptileDraft(next);
    } else {
      if (amphibianRedo.length === 0) return;
      const next = amphibianRedo[amphibianRedo.length - 1];
      setAmphibianRedo((s) => s.slice(0, -1));
      setAmphibianUndo((s) => [...s.slice(-24), cloneAmphibianConfig(amphibianDraft)]);
      setAmphibianDraft(next);
    }
  }, [activeKind, reptileRedo, amphibianRedo, reptileDraft, amphibianDraft]);

  const resetDraft = useCallback(() => {
    if (activeKind === 'reptile') {
      const fresh = createDefaultReptileConfig(reptileDraft.species, { id: reptileDraft.id });
      setReptileDraft(fresh);
      setReptileAnimation(fresh.defaultAnimation);
      setHasUnsavedChanges(true);
    } else {
      const fresh = createDefaultAmphibianConfig(amphibianDraft.species, { id: amphibianDraft.id });
      setAmphibianDraft(fresh);
      setAmphibianAnimation(fresh.defaultAnimation);
      setHasUnsavedChanges(true);
    }
    setActiveDemoId(null);
    setStatusMessage({ type: 'success', text: 'Valores de especie restablecidos.' });
  }, [activeKind, reptileDraft.species, reptileDraft.id, amphibianDraft.species, amphibianDraft.id]);

  const randomizeDraft = useCallback(() => {
    if (activeKind === 'reptile') {
      updateReptileDraft((prev) => randomizeReptileConfig(prev));
    } else {
      updateAmphibianDraft((prev) => randomizeAmphibianConfig(prev));
    }
  }, [activeKind, updateReptileDraft, updateAmphibianDraft]);

  const exportJson = useCallback(() => {
    const json =
      activeKind === 'reptile'
        ? serializeReptileConfig({
            ...reptileDraft,
            defaultAnimation: reptileAnimation,
            outlineDefault: outlineEnabled,
          })
        : serializeAmphibianConfig({
            ...amphibianDraft,
            defaultAnimation: amphibianAnimation,
            outlineDefault: outlineEnabled,
          });
    const baseName = (activeKind === 'reptile' ? reptileDraft.shortName : amphibianDraft.shortName)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-');
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName || 'herp'}-${activeKind}-v1.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage({
      type: 'success',
      text: `Configuración ${activeKind === 'reptile' ? 'ReptileConfig v1' : 'AmphibianConfig v1'} exportada.`,
    });
  }, [
    activeKind,
    reptileDraft,
    amphibianDraft,
    reptileAnimation,
    amphibianAnimation,
    outlineEnabled,
  ]);

  const importJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const repTry = parseReptileConfigJson(text);
        if (repTry.config) {
          const imported = repTry.config;
          const collision = customReptiles.some((r) => r.id === imported.id);
          const finalCfg = collision
            ? { ...imported, id: generateReptileId(imported.species) }
            : imported;
          const res = persistReptiles([...customReptiles, finalCfg]);
          if (res.ok) {
            setActiveKind('reptile');
            setReptileDraft(finalCfg);
            setReptileAnimation(finalCfg.defaultAnimation);
            setHasUnsavedChanges(false);
            setCameraNonce((n) => n + 1);
            setStatusMessage({
              type: 'success',
              text: `Reptil «${finalCfg.name}» importado correctamente.`,
            });
          } else {
            setStatusMessage({ type: 'error', text: res.error ?? 'Error al guardar reptil importado.' });
          }
          return;
        }

        const ampTry = parseAmphibianConfigJson(text);
        if (ampTry.config) {
          const imported = ampTry.config;
          const collision = customAmphibians.some((a) => a.id === imported.id);
          const finalCfg = collision
            ? { ...imported, id: generateAmphibianId(imported.species) }
            : imported;
          const res = persistAmphibians([...customAmphibians, finalCfg]);
          if (res.ok) {
            setActiveKind('amphibian');
            setAmphibianDraft(finalCfg);
            setAmphibianAnimation(finalCfg.defaultAnimation);
            setHasUnsavedChanges(false);
            setCameraNonce((n) => n + 1);
            setStatusMessage({
              type: 'success',
              text: `Anfibio «${finalCfg.name}» importado correctamente.`,
            });
          } else {
            setStatusMessage({ type: 'error', text: res.error ?? 'Error al guardar anfibio importado.' });
          }
          return;
        }

        setStatusMessage({
          type: 'error',
          text: 'Formato JSON inválido. Se requiere ReptileConfig v1 o AmphibianConfig v1.',
        });
      } catch {
        setStatusMessage({ type: 'error', text: 'No se pudo leer el archivo JSON.' });
      }
    },
    [customReptiles, customAmphibians, persistReptiles, persistAmphibians]
  );

  const selectCameraView = useCallback((view: HerpCameraViewId) => {
    setCameraView(view);
    setCameraNonce((n) => n + 1);
  }, []);

  const recenterCamera = useCallback(() => {
    setCameraNonce((n) => n + 1);
  }, []);

  const viewportState: HerpViewportState = {
    activeKind,
    reptileDraft,
    amphibianDraft,
    reptileAnimation,
    amphibianAnimation,
    animPlaying,
    playbackRate,
    outlineEnabled,
    showJoints,
    showInsect,
    showWaterBed,
    cameraView,
    cameraNonce,
  };

  return {
    customReptiles,
    customAmphibians,
    descriptors: [
      ...customReptiles.map(buildReptileDescriptor),
      ...customAmphibians.map(buildAmphibianDescriptor),
    ],
    viewportState,
    activeKind,
    reptileDraft,
    amphibianDraft,
    reptileAnimation,
    amphibianAnimation,
    cameraView,
    animPlaying,
    playbackRate,
    outlineEnabled,
    showJoints,
    activeDemoId,
    canUndo: activeKind === 'reptile' ? reptileUndo.length > 0 : amphibianUndo.length > 0,
    canRedo: activeKind === 'reptile' ? reptileRedo.length > 0 : amphibianRedo.length > 0,
    hasUnsavedChanges,
    statusMessage,
    updateReptileDraft,
    updateAmphibianDraft,
    selectReptileSpecies,
    selectAmphibianSpecies,
    launchDemo,
    selectBehavior,
    selectSurface,
    selectReptileAnim,
    selectAmphibianAnim,
    saveCurrentHerp,
    duplicateCurrentDraft,
    editSavedHerp,
    duplicateSavedHerp,
    deleteSavedHerp,
    undo,
    redo,
    resetDraft,
    randomizeDraft,
    exportJson,
    importJsonFile,
    selectCameraView,
    recenterCamera,
    toggleAnimPlaying: useCallback(() => setAnimPlaying((p) => !p), []),
    setPlaybackRate,
    toggleOutline: useCallback(() => setOutlineEnabled((p) => !p), []),
    toggleJoints: useCallback(() => setShowJoints((p) => !p), []),
  };
}
