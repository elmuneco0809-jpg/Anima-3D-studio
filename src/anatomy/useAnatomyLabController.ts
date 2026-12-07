/**
 * useAnatomyLabController.ts
 * React state controller for the Human Anatomy Laboratory («Laboratorio anatómico»).
 * Handles character selection + compatibility checks, 11 layers, organ selection/isolation,
 * 8 visualization modes, cutaway plane, exploded view + reset, magnified micro-structures,
 * playback/slow-mo, cinematic sequences, 8 functional demos, localStorage persistence, and JSON export/import.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ANATOMY_CATALOG,
  ANATOMY_CINEMATIC_SEQUENCES,
  ANATOMY_DEMOS,
  ANATOMY_SAVED_CONFIGS_KEY,
  ANATOMY_SEQUENCES_STORAGE_KEY,
  ANATOMY_STORAGE_KEY,
  BIOLOGICAL_SYSTEMS,
  type AnatomyAnimationConfig,
  type AnatomyCameraPresetId,
  type AnatomyCharacterOption,
  type AnatomyConfig,
  type AnatomyDemoId,
  type AnatomyLayerId,
  type AnatomySavedPreset,
  type AnatomySequenceConfig,
  type AnatomyViewMode,
  type BiologicalSystemId,
  type CustomHumanInputLike,
  type CutPlaneAxis,
  type MagnifiedStructureId,
  buildAnatomyCharacterOptions,
  clampAnatomyConfig,
  createDefaultAnatomyConfig,
  getOrganCatalogEntry,
  parseAnatomyAnimationConfig,
  parseAnatomyConfig,
  parseAnatomySequenceConfig,
  resolveAnatomyCharacter,
  serializeAnatomyAnimationConfig,
  serializeAnatomyBundle,
  serializeAnatomyConfig,
  serializeAnatomySequenceConfig,
} from '../../assets/anatomy';

export interface AnatomyViewportState {
  config: AnatomyConfig;
  character: AnatomyCharacterOption;
  activeSequence: AnatomySequenceConfig | null;
  sequenceScrubTimeSec: number | null;
  cameraNonce: number;
}

function safeLoadConfig(): AnatomyConfig {
  if (typeof window === 'undefined') return createDefaultAnatomyConfig();
  try {
    const raw = window.localStorage.getItem(ANATOMY_STORAGE_KEY);
    if (!raw) return createDefaultAnatomyConfig();
    const res = parseAnatomyConfig(raw);
    return res.ok ? res.config : createDefaultAnatomyConfig();
  } catch {
    return createDefaultAnatomyConfig();
  }
}

function safeLoadSavedPresets(): AnatomySavedPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ANATOMY_SAVED_CONFIGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.id === 'string' && x.config)
      .map((x) => ({
        id: String(x.id),
        savedAt: typeof x.savedAt === 'string' ? x.savedAt : new Date().toISOString(),
        config: clampAnatomyConfig(x.config),
      }))
      .slice(0, 20);
  } catch {
    return [];
  }
}

function safeLoadCustomSequences(): AnatomySequenceConfig[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ANATOMY_SEQUENCES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: AnatomySequenceConfig[] = [];
    for (const item of parsed) {
      const res = parseAnatomySequenceConfig(JSON.stringify(item));
      if (res.ok) valid.push(res.sequence);
    }
    return valid.slice(0, 12);
  } catch {
    return [];
  }
}

export function useAnatomyLabController(customHumans: readonly CustomHumanInputLike[] = []) {
  const [config, setConfig] = useState<AnatomyConfig>(() => safeLoadConfig());
  const [savedPresets, setSavedPresets] = useState<AnatomySavedPreset[]>(() => safeLoadSavedPresets());
  const [customSequences, setCustomSequences] = useState<AnatomySequenceConfig[]>(() =>
    safeLoadCustomSequences(),
  );
  const [sequenceScrubTimeSec, setSequenceScrubTimeSec] = useState<number | null>(null);
  const [cameraNonce, setCameraNonce] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setFeedback(msg);
    if (typeof window !== 'undefined') {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 3200);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(ANATOMY_STORAGE_KEY, serializeAnatomyConfig(config));
    } catch {
      // ignore quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ANATOMY_SAVED_CONFIGS_KEY, JSON.stringify(savedPresets));
    } catch {
      // ignore
    }
  }, [savedPresets]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ANATOMY_SEQUENCES_STORAGE_KEY, JSON.stringify(customSequences));
    } catch {
      // ignore
    }
  }, [customSequences]);

  const characterOptions = useMemo(
    () => buildAnatomyCharacterOptions(customHumans),
    [customHumans],
  );

  const activeCharacter = useMemo(
    () => resolveAnatomyCharacter(config.characterId, characterOptions),
    [config.characterId, characterOptions],
  );

  const allSequences = useMemo(
    () => [...ANATOMY_CINEMATIC_SEQUENCES, ...customSequences],
    [customSequences],
  );

  const activeSequence = useMemo(
    () => (config.activeSequenceId ? allSequences.find((s) => s.id === config.activeSequenceId) ?? null : null),
    [config.activeSequenceId, allSequences],
  );

  const selectedOrgan = useMemo(
    () => getOrganCatalogEntry(config.selectedOrganId),
    [config.selectedOrganId],
  );

  const recenterCamera = useCallback(() => {
    setCameraNonce((n) => n + 1);
  }, []);

  const setCharacterId = useCallback(
    (characterId: string) => {
      const target = resolveAnatomyCharacter(characterId, characterOptions);
      setConfig((prev) => ({ ...prev, characterId }));
      if (!target.compatible) {
        notify(`Aviso de compatibilidad: ${target.label} mantiene la plantilla adulta sin distorsionar órganos.`);
      } else {
        notify(`Modelo anatómico adaptado a ${target.label}.`);
      }
      setCameraNonce((n) => n + 1);
    },
    [characterOptions, notify],
  );

  const setActiveSystem = useCallback((systemId: BiologicalSystemId) => {
    const info = BIOLOGICAL_SYSTEMS.find((s) => s.id === systemId);
    setConfig((prev) => {
      const nextLayers = { ...prev.layers };
      if (systemId === 'todos') {
        nextLayers.piel = { visible: true, opacity: 0.24 };
        nextLayers.esqueleto = { visible: true, opacity: 0.92 };
        nextLayers.organos_internos = { visible: true, opacity: 1 };
        nextLayers.sistema_digestivo = { visible: true, opacity: 0.95 };
        nextLayers.sistema_respiratorio = { visible: true, opacity: 0.92 };
        nextLayers.sistema_circulatorio = { visible: true, opacity: 1 };
        nextLayers.sistema_nervioso = { visible: true, opacity: 0.95 };
        nextLayers.sistema_urinario = { visible: true, opacity: 0.95 };
      } else if (info) {
        for (const k of Object.keys(nextLayers) as AnatomyLayerId[]) {
          const isIncluded = info.layerIds.includes(k);
          if (k === 'piel') {
            nextLayers[k] = { visible: true, opacity: 0.14 };
          } else if (k === 'esqueleto') {
            nextLayers[k] = { visible: true, opacity: systemId === 'esqueletico' ? 1 : 0.36 };
          } else {
            nextLayers[k] = { visible: isIncluded, opacity: isIncluded ? 0.96 : 0 };
          }
        }
      }
      const firstOrgan =
        systemId === 'todos'
          ? prev.selectedOrganId
          : ANATOMY_CATALOG.find((o) => o.system === systemId)?.id ?? prev.selectedOrganId;
      return {
        ...prev,
        activeSystem: systemId,
        activeDemoId: null,
        activeSequenceId: null,
        isolatedOrganId: null,
        selectedOrganId: firstOrgan,
        viewMode: systemId === 'todos' ? 'piel_transparente' : 'por_sistemas',
        layers: nextLayers,
      };
    });
    setSequenceScrubTimeSec(null);
  }, []);

  const setViewMode = useCallback((viewMode: AnatomyViewMode) => {
    setConfig((prev) => ({
      ...prev,
      viewMode,
      activeSequenceId: null,
      cutPlane: {
        ...prev.cutPlane,
        enabled: viewMode === 'corte_anatomico',
      },
      explodeAmount:
        viewMode === 'vista_explosionada'
          ? Math.max(0.45, prev.explodeAmount)
          : viewMode === 'cuerpo_completo' || viewMode === 'piel_transparente'
            ? 0
            : prev.explodeAmount,
      isolatedOrganId:
        viewMode === 'organo_aislado' ? (prev.isolatedOrganId ?? prev.selectedOrganId ?? 'corazon') : null,
    }));
    setSequenceScrubTimeSec(null);
    setCameraNonce((n) => n + 1);
  }, []);

  const setMagnifiedStructure = useCallback((magnifiedStructure: MagnifiedStructureId) => {
    setConfig((prev) => ({
      ...prev,
      viewMode: 'vista_ampliada',
      magnifiedStructure,
      activeSequenceId: null,
    }));
    setSequenceScrubTimeSec(null);
    setCameraNonce((n) => n + 1);
  }, []);

  const toggleLayerVisible = useCallback((layerId: AnatomyLayerId) => {
    setConfig((prev) => ({
      ...prev,
      activeSequenceId: null,
      layers: {
        ...prev.layers,
        [layerId]: {
          ...prev.layers[layerId],
          visible: !prev.layers[layerId].visible,
          opacity: prev.layers[layerId].opacity < 0.08 ? 0.85 : prev.layers[layerId].opacity,
        },
      },
    }));
  }, []);

  const setLayerOpacity = useCallback((layerId: AnatomyLayerId, opacity: number) => {
    const clamped = Math.max(0, Math.min(1, opacity));
    setConfig((prev) => ({
      ...prev,
      activeSequenceId: null,
      layers: {
        ...prev.layers,
        [layerId]: {
          visible: clamped > 0.01,
          opacity: clamped,
        },
      },
    }));
  }, []);

  const selectOrgan = useCallback((organId: string | null, focusCamera = false) => {
    setConfig((prev) => ({
      ...prev,
      selectedOrganId: organId,
      isolatedOrganId: prev.viewMode === 'organo_aislado' ? organId : prev.isolatedOrganId,
    }));
    if (focusCamera) {
      setCameraNonce((n) => n + 1);
    }
  }, []);

  const toggleOrganHidden = useCallback((organId: string) => {
    setConfig((prev) => {
      const exists = prev.hiddenOrganIds.includes(organId);
      return {
        ...prev,
        hiddenOrganIds: exists
          ? prev.hiddenOrganIds.filter((id) => id !== organId)
          : [...prev.hiddenOrganIds, organId],
      };
    });
  }, []);

  const isolateSelectedOrgan = useCallback(() => {
    setConfig((prev) => {
      const target = prev.selectedOrganId ?? 'corazon';
      const alreadyIsolated = prev.viewMode === 'organo_aislado' && prev.isolatedOrganId === target;
      return {
        ...prev,
        activeSequenceId: null,
        viewMode: alreadyIsolated ? 'piel_transparente' : 'organo_aislado',
        isolatedOrganId: alreadyIsolated ? null : target,
      };
    });
    setCameraNonce((n) => n + 1);
  }, []);

  const setExplodeAmount = useCallback((explodeAmount: number) => {
    const clamped = Math.max(0, Math.min(1, explodeAmount));
    setConfig((prev) => ({
      ...prev,
      activeSequenceId: null,
      explodeAmount: clamped,
      viewMode: clamped > 0.01 ? 'vista_explosionada' : prev.viewMode === 'vista_explosionada' ? 'piel_transparente' : prev.viewMode,
    }));
  }, []);

  const resetExplodedView = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      explodeAmount: 0,
      viewMode: prev.viewMode === 'vista_explosionada' ? 'piel_transparente' : prev.viewMode,
    }));
    notify('Componentes anatómicos restablecidos a su posición original.');
  }, [notify]);

  const setCutPlaneAxis = useCallback((axis: CutPlaneAxis) => {
    setConfig((prev) => ({
      ...prev,
      viewMode: 'corte_anatomico',
      cutPlane: { ...prev.cutPlane, enabled: true, axis },
    }));
  }, []);

  const setCutPlaneDepth = useCallback((depth: number) => {
    setConfig((prev) => ({
      ...prev,
      viewMode: 'corte_anatomico',
      cutPlane: { ...prev.cutPlane, enabled: true, depth: Math.max(-1, Math.min(1, depth)) },
    }));
  }, []);

  const toggleCutPlaneInverted = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      cutPlane: { ...prev.cutPlane, inverted: !prev.cutPlane.inverted },
    }));
  }, []);

  const setCameraPreset = useCallback((cameraPreset: AnatomyCameraPresetId) => {
    setConfig((prev) => ({ ...prev, cameraPreset, activeSequenceId: null }));
    setSequenceScrubTimeSec(null);
    setCameraNonce((n) => n + 1);
  }, []);

  const setShowLabels = useCallback((showLabels: boolean) => {
    setConfig((prev) => ({ ...prev, showLabels }));
  }, []);

  const setQuality = useCallback((quality: AnatomyConfig['quality']) => {
    setConfig((prev) => ({ ...prev, quality }));
  }, []);

  const patchAnimation = useCallback((patch: Partial<AnatomyAnimationConfig>) => {
    setConfig((prev) => ({
      ...prev,
      animation: { ...prev.animation, ...patch },
    }));
  }, []);

  const applyDemo = useCallback(
    (demoId: AnatomyDemoId) => {
      const demo = ANATOMY_DEMOS.find((d) => d.id === demoId);
      if (!demo) return;
      setConfig((prev) => clampAnatomyConfig(demo.apply(prev)));
      setSequenceScrubTimeSec(null);
      setCameraNonce((n) => n + 1);
      notify(`Demostración activa: ${demo.title}`);
    },
    [notify],
  );

  const selectSequence = useCallback(
    (sequenceId: string | null) => {
      setConfig((prev) => ({
        ...prev,
        activeSequenceId: sequenceId,
        animation: { ...prev.animation, playing: sequenceId !== null ? true : prev.animation.playing },
      }));
      setSequenceScrubTimeSec(null);
      setCameraNonce((n) => n + 1);
      if (sequenceId) {
        const seq = allSequences.find((s) => s.id === sequenceId);
        if (seq) notify(`Secuencia cinematográfica: ${seq.name}`);
      }
    },
    [allSequences, notify],
  );

  const scrubSequence = useCallback((timeSec: number | null) => {
    setSequenceScrubTimeSec(timeSec);
    if (timeSec !== null) {
      setConfig((prev) => ({ ...prev, animation: { ...prev.animation, playing: false } }));
    }
  }, []);

  const captureCurrentKeyframeToCustomSequence = useCallback(() => {
    const newSeq: AnatomySequenceConfig = {
      version: '1.0.0',
      id: `seq_custom_${Date.now()}`,
      name: `Secuencia ${config.name.slice(0, 28)}`,
      description: 'Secuencia creada desde el estado actual del Laboratorio anatómico.',
      durationSec: 8,
      loop: true,
      keyframes: [
        {
          timeSec: 0,
          label: 'Inicio panorámico',
          cameraPreset: 'frontal',
          cameraAzimuthDeg: 0,
          cameraElevationDeg: 8,
          cameraDistanceFactor: 1.05,
          targetYNormalized: 0.52,
          viewMode: 'cuerpo_completo',
          explodeAmount: 0,
          cutPlaneDepth: 0,
          layerOpacities: { piel: 0.9, esqueleto: 0.9, organos_internos: 1, sistema_circulatorio: 1 },
          highlightOrganId: null,
        },
        {
          timeSec: 4,
          label: 'Estado capturado',
          cameraPreset: config.cameraPreset,
          cameraAzimuthDeg: 18,
          cameraElevationDeg: 6,
          cameraDistanceFactor: 0.62,
          targetYNormalized: 0.64,
          viewMode: config.viewMode,
          explodeAmount: config.explodeAmount,
          cutPlaneDepth: config.cutPlane.depth,
          layerOpacities: {
            piel: config.layers.piel.visible ? config.layers.piel.opacity : 0,
            musculatura_superficial: config.layers.musculatura_superficial.visible
              ? config.layers.musculatura_superficial.opacity
              : 0,
            esqueleto: config.layers.esqueleto.visible ? config.layers.esqueleto.opacity : 0,
            organos_internos: config.layers.organos_internos.visible ? config.layers.organos_internos.opacity : 0,
            sistema_circulatorio: config.layers.sistema_circulatorio.visible ? config.layers.sistema_circulatorio.opacity : 0,
            sistema_respiratorio: config.layers.sistema_respiratorio.visible ? config.layers.sistema_respiratorio.opacity : 0,
            sistema_digestivo: config.layers.sistema_digestivo.visible ? config.layers.sistema_digestivo.opacity : 0,
            sistema_nervioso: config.layers.sistema_nervioso.visible ? config.layers.sistema_nervioso.opacity : 0,
            sistema_urinario: config.layers.sistema_urinario.visible ? config.layers.sistema_urinario.opacity : 0,
          },
          highlightOrganId: config.selectedOrganId,
        },
        {
          timeSec: 8,
          label: 'Cierre',
          cameraPreset: 'frontal',
          cameraAzimuthDeg: 0,
          cameraElevationDeg: 8,
          cameraDistanceFactor: 1.05,
          targetYNormalized: 0.52,
          viewMode: 'cuerpo_completo',
          explodeAmount: 0,
          cutPlaneDepth: 0,
          layerOpacities: { piel: 0.9, esqueleto: 0.9, organos_internos: 1, sistema_circulatorio: 1 },
          highlightOrganId: null,
        },
      ],
    };
    setCustomSequences((prev) => [newSeq, ...prev].slice(0, 12));
    setConfig((prev) => ({ ...prev, activeSequenceId: newSeq.id, animation: { ...prev.animation, playing: true } }));
    setSequenceScrubTimeSec(null);
    notify(`Secuencia guardada: ${newSeq.name}`);
  }, [config, notify]);

  const saveCurrentPreset = useCallback(
    (customName?: string) => {
      const label = (customName || config.name || 'Configuración anatómica').trim().slice(0, 80);
      const entry: AnatomySavedPreset = {
        id: `anat_${Date.now()}`,
        savedAt: new Date().toISOString(),
        config: { ...config, name: label },
      };
      setSavedPresets((prev) => [entry, ...prev].slice(0, 20));
      setConfig((prev) => ({ ...prev, name: label }));
      notify(`Configuración guardada: ${label}`);
    },
    [config, notify],
  );

  const loadSavedPreset = useCallback(
    (presetId: string) => {
      const found = savedPresets.find((p) => p.id === presetId);
      if (!found) return;
      setConfig(clampAnatomyConfig(found.config));
      setSequenceScrubTimeSec(null);
      setCameraNonce((n) => n + 1);
      notify(`Cargada configuración: ${found.config.name}`);
    },
    [savedPresets, notify],
  );

  const deleteSavedPreset = useCallback((presetId: string) => {
    setSavedPresets((prev) => prev.filter((p) => p.id !== presetId));
  }, []);

  const resetAll = useCallback(() => {
    setConfig(createDefaultAnatomyConfig());
    setSequenceScrubTimeSec(null);
    setCameraNonce((n) => n + 1);
    notify('Laboratorio anatómico restablecido.');
  }, [notify]);

  const exportConfigJson = useCallback(
    (kind: 'config' | 'animation' | 'sequence' | 'bundle') => {
      let json = '';
      let filename = 'anatomy_config.json';
      if (kind === 'config') {
        json = serializeAnatomyConfig(config);
        filename = 'AnatomyConfig.v1.json';
      } else if (kind === 'animation') {
        json = serializeAnatomyAnimationConfig(config.animation);
        filename = 'AnatomyAnimationConfig.v1.json';
      } else if (kind === 'sequence') {
        const seq = activeSequence ?? ANATOMY_CINEMATIC_SEQUENCES[0];
        json = serializeAnatomySequenceConfig(seq);
        filename = 'AnatomySequenceConfig.v1.json';
      } else {
        json = serializeAnatomyBundle(config, activeSequence);
        filename = 'Anima3D_HumanAnatomyBundle.v1.json';
      }

      if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      notify(`Exportado ${filename}`);
      return json;
    },
    [activeSequence, config, notify],
  );

  const importJsonString = useCallback(
    (rawJson: string): boolean => {
      try {
        const parsed = JSON.parse(rawJson);
        if (parsed?.schema === 'anima3d.human_anatomy_bundle.v1' && parsed.anatomyConfig) {
          setConfig(clampAnatomyConfig(parsed.anatomyConfig));
          if (parsed.sequenceConfig) {
            const sr = parseAnatomySequenceConfig(JSON.stringify(parsed.sequenceConfig));
            if (sr.ok) setCustomSequences((prev) => [sr.sequence, ...prev.filter((s) => s.id !== sr.sequence.id)]);
          }
          setCameraNonce((n) => n + 1);
          notify('Paquete completo de anatomía importado.');
          return true;
        }
        if (Array.isArray(parsed?.keyframes)) {
          const sr = parseAnatomySequenceConfig(rawJson);
          if (!sr.ok) {
            notify(sr.error);
            return false;
          }
          setCustomSequences((prev) => [sr.sequence, ...prev.filter((s) => s.id !== sr.sequence.id)]);
          setConfig((prev) => ({ ...prev, activeSequenceId: sr.sequence.id }));
          notify(`Secuencia importada: ${sr.sequence.name}`);
          return true;
        }
        if (typeof parsed?.heartRateBpm === 'number' && !parsed?.layers) {
          const ar = parseAnatomyAnimationConfig(rawJson);
          if (!ar.ok) {
            notify(ar.error);
            return false;
          }
          setConfig((prev) => ({ ...prev, animation: ar.animation }));
          notify('Configuración de animación anatómica importada.');
          return true;
        }
        const cr = parseAnatomyConfig(rawJson);
        if (!cr.ok) {
          notify(cr.error);
          return false;
        }
        setConfig(cr.config);
        setCameraNonce((n) => n + 1);
        notify(`Configuración importada: ${cr.config.name}`);
        return true;
      } catch {
        notify('El texto JSON no tiene un formato válido.');
        return false;
      }
    },
    [notify],
  );

  const viewportState: AnatomyViewportState = useMemo(
    () => ({
      config,
      character: activeCharacter,
      activeSequence,
      sequenceScrubTimeSec,
      cameraNonce,
    }),
    [activeCharacter, activeSequence, cameraNonce, config, sequenceScrubTimeSec],
  );

  return {
    config,
    characterOptions,
    activeCharacter,
    allSequences,
    activeSequence,
    sequenceScrubTimeSec,
    selectedOrgan,
    savedPresets,
    feedback,
    viewportState,
    recenterCamera,
    setCharacterId,
    setActiveSystem,
    setViewMode,
    setMagnifiedStructure,
    toggleLayerVisible,
    setLayerOpacity,
    selectOrgan,
    toggleOrganHidden,
    isolateSelectedOrgan,
    setExplodeAmount,
    resetExplodedView,
    setCutPlaneAxis,
    setCutPlaneDepth,
    toggleCutPlaneInverted,
    setCameraPreset,
    setShowLabels,
    setQuality,
    patchAnimation,
    applyDemo,
    selectSequence,
    scrubSequence,
    captureCurrentKeyframeToCustomSequence,
    saveCurrentPreset,
    loadSavedPreset,
    deleteSavedPreset,
    resetAll,
    exportConfigJson,
    importJsonString,
  };
}

export type AnatomyLabController = ReturnType<typeof useAnatomyLabController>;
