/**
 * useVeterinaryLabController.ts
 * React state controller for PEDRO 3D STUDIO — Actualización 12.2:
 * Veterinary Anatomy Engine 1.0 & Comparative Anatomy Laboratory.
 * Handles workspace switching (Humana | Veterinaria | Comparada), 5 species,
 * 12 anatomical layers, 5 magnified sensory models, 10 demos, comparative scale modes,
 * localStorage persistence, and versioned ANIMA 3D Studio JSON export/import.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnatomyQualityLevel, CutPlaneAxis } from '../../assets/anatomy';
import {
  SPECIES_PHYSIOLOGY,
  VETERINARY_CINEMATIC_SEQUENCES,
  VETERINARY_DEMOS,
  VETERINARY_SPECIES_PROFILES,
  VETERINARY_SYSTEMS,
  VET_COMPARATIVE_STORAGE_KEY,
  VET_SAVED_CONFIGS_KEY,
  VET_SEQUENCES_STORAGE_KEY,
  VET_STORAGE_KEY,
  clampComparativeAnatomyConfig,
  clampVeterinaryAnatomyConfig,
  createDefaultComparativeAnatomyConfig,
  createDefaultVeterinaryAnatomyConfig,
  createDefaultVeterinaryAnimationConfig,
  defaultDigestiveModeForSpecies,
  defaultSensoryForSpecies,
  getCompatibleLocomotionsForSpecies,
  getComparativeSpeciesName,
  getVeterinaryOrganEntry,
  getVeterinaryOrgansForSpecies,
  parseComparativeAnatomyConfig,
  parseVeterinaryAnatomyConfig,
  parseVeterinaryAnimationConfig,
  parseVeterinarySequenceConfig,
  serializeComparativeAnatomyConfig,
  serializeVeterinaryAnatomyConfig,
  serializeVeterinaryAnimationConfig,
  serializeVeterinaryBundle,
  serializeVeterinarySequenceConfig,
  type AnatomyWorkspaceTab,
  type ComparativeAnatomyConfig,
  type ComparativeFocusId,
  type ComparativeScaleMode,
  type ComparativeSpeciesId,
  type SensoryStructureId,
  type VeterinaryAnatomyConfig,
  type VeterinaryAnimationConfig,
  type VeterinaryCameraPresetId,
  type VeterinaryDemoId,
  type VeterinaryLayerId,
  type VeterinarySavedPreset,
  type VeterinarySequenceConfig,
  type VeterinarySpeciesId,
  type VeterinarySystemId,
  type VeterinaryViewMode,
} from '../../assets/veterinary';

export interface VeterinaryViewportState {
  workspaceTab: AnatomyWorkspaceTab;
  config: VeterinaryAnatomyConfig;
  comparativeConfig: ComparativeAnatomyConfig;
  activeSequence: VeterinarySequenceConfig | null;
  sequenceScrubTimeSec: number | null;
  cameraNonce: number;
}

function safeLoadVetConfig(): VeterinaryAnatomyConfig {
  if (typeof window === 'undefined') return createDefaultVeterinaryAnatomyConfig('perro');
  try {
    const raw = window.localStorage.getItem(VET_STORAGE_KEY);
    if (!raw) return createDefaultVeterinaryAnatomyConfig('perro');
    const res = parseVeterinaryAnatomyConfig(raw);
    return res.ok ? res.config : createDefaultVeterinaryAnatomyConfig('perro');
  } catch {
    return createDefaultVeterinaryAnatomyConfig('perro');
  }
}

function safeLoadComparativeConfig(): ComparativeAnatomyConfig {
  if (typeof window === 'undefined') return createDefaultComparativeAnatomyConfig();
  try {
    const raw = window.localStorage.getItem(VET_COMPARATIVE_STORAGE_KEY);
    if (!raw) return createDefaultComparativeAnatomyConfig();
    const res = parseComparativeAnatomyConfig(raw);
    return res.ok ? res.comparative : createDefaultComparativeAnatomyConfig();
  } catch {
    return createDefaultComparativeAnatomyConfig();
  }
}

function safeLoadSavedPresets(): VeterinarySavedPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(VET_SAVED_CONFIGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.id === 'string' && x.config)
      .map((x) => ({
        id: String(x.id),
        savedAt: typeof x.savedAt === 'string' ? x.savedAt : new Date().toISOString(),
        config: clampVeterinaryAnatomyConfig(x.config),
      }))
      .slice(0, 20);
  } catch {
    return [];
  }
}

function safeLoadCustomSequences(): VeterinarySequenceConfig[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(VET_SEQUENCES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: VeterinarySequenceConfig[] = [];
    for (const item of parsed) {
      const res = parseVeterinarySequenceConfig(JSON.stringify(item));
      if (res.ok) valid.push(res.sequence);
    }
    return valid.slice(0, 12);
  } catch {
    return [];
  }
}

export function useVeterinaryLabController(initialTab: AnatomyWorkspaceTab = 'humana') {
  const [workspaceTab, setWorkspaceTabState] = useState<AnatomyWorkspaceTab>(initialTab);
  const [config, setConfig] = useState<VeterinaryAnatomyConfig>(() => safeLoadVetConfig());
  const [comparativeConfig, setComparativeConfig] = useState<ComparativeAnatomyConfig>(() =>
    safeLoadComparativeConfig(),
  );
  const [savedPresets, setSavedPresets] = useState<VeterinarySavedPreset[]>(() =>
    safeLoadSavedPresets(),
  );
  const [customSequences, setCustomSequences] = useState<VeterinarySequenceConfig[]>(() =>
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
      window.localStorage.setItem(VET_STORAGE_KEY, serializeVeterinaryAnatomyConfig(config));
    } catch {
      // ignore quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        VET_COMPARATIVE_STORAGE_KEY,
        serializeComparativeAnatomyConfig(comparativeConfig),
      );
    } catch {
      // ignore
    }
  }, [comparativeConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VET_SAVED_CONFIGS_KEY, JSON.stringify(savedPresets));
    } catch {
      // ignore
    }
  }, [savedPresets]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VET_SEQUENCES_STORAGE_KEY, JSON.stringify(customSequences));
    } catch {
      // ignore
    }
  }, [customSequences]);

  const setWorkspaceTab = useCallback((tab: AnatomyWorkspaceTab) => {
    setWorkspaceTabState(tab);
    setCameraNonce((n) => n + 1);
  }, []);

  const recenterCamera = useCallback(() => {
    setCameraNonce((n) => n + 1);
  }, []);

  const speciesOrgans = useMemo(
    () => getVeterinaryOrgansForSpecies(config.species),
    [config.species],
  );

  const selectedOrgan = useMemo(() => {
    const entry = getVeterinaryOrganEntry(config.selectedOrganId);
    if (entry && entry.species.includes(config.species)) return entry;
    return null;
  }, [config.selectedOrganId, config.species]);

  const allSequences = useMemo(
    () => [...VETERINARY_CINEMATIC_SEQUENCES, ...customSequences],
    [customSequences],
  );

  const activeSequence = useMemo(
    () =>
      config.activeSequenceId
        ? allSequences.find((s) => s.id === config.activeSequenceId) ?? null
        : null,
    [allSequences, config.activeSequenceId],
  );

  const setSpecies = useCallback(
    (species: VeterinarySpeciesId) => {
      const phys = SPECIES_PHYSIOLOGY[species];
      const allowedLocs = getCompatibleLocomotionsForSpecies(species);
      const organsForNext = getVeterinaryOrgansForSpecies(species);
      setConfig((prev) => {
        const keepOrgan = prev.selectedOrganId && organsForNext.some((o) => o.id === prev.selectedOrganId);
        const nextLoc = allowedLocs.includes(prev.animation.locomotion)
          ? prev.animation.locomotion
          : 'respiracion';
        return {
          ...prev,
          species,
          name: `Estudio veterinario (${VETERINARY_SPECIES_PROFILES[species].name})`,
          activeDemoId: null,
          activeSequenceId: null,
          isolatedOrganId: null,
          selectedOrganId: keepOrgan ? prev.selectedOrganId : 'corazon',
          sensoryStructure: defaultSensoryForSpecies(species),
          animation: {
            ...prev.animation,
            locomotion: nextLoc,
            heartRateBpm: phys.heartRateDefault,
            breathingRateRpm: phys.breathingDefault,
            digestiveMode: defaultDigestiveModeForSpecies(species),
          },
        };
      });
      setSequenceScrubTimeSec(null);
      setCameraNonce((n) => n + 1);
      notify(`Especie activa: ${VETERINARY_SPECIES_PROFILES[species].name} (${VETERINARY_SPECIES_PROFILES[species].scientificName})`);
    },
    [notify],
  );

  const setActiveSystem = useCallback((systemId: VeterinarySystemId) => {
    const info = VETERINARY_SYSTEMS.find((s) => s.id === systemId);
    setConfig((prev) => {
      const nextLayers = { ...prev.layers };
      if (systemId === 'todos') {
        nextLayers.piel = { visible: true, opacity: 0.2 };
        nextLayers.pelaje_plumaje = { visible: true, opacity: 0.24 };
        nextLayers.esqueleto = { visible: true, opacity: 0.94 };
        nextLayers.organos_internos = { visible: true, opacity: 1 };
        nextLayers.sistema_digestivo = { visible: true, opacity: 0.96 };
        nextLayers.sistema_respiratorio = { visible: true, opacity: 0.92 };
        nextLayers.sistema_circulatorio = { visible: true, opacity: 1 };
        nextLayers.sistema_nervioso = { visible: true, opacity: 0.94 };
        nextLayers.sistema_urinario = { visible: true, opacity: 0.95 };
      } else if (info) {
        for (const k of Object.keys(nextLayers) as VeterinaryLayerId[]) {
          const isIncluded = info.layerIds.includes(k);
          if (k === 'pelaje_plumaje') {
            nextLayers[k] = { visible: true, opacity: 0.14 };
          } else if (k === 'piel') {
            nextLayers[k] = { visible: true, opacity: 0.1 };
          } else if (k === 'esqueleto') {
            nextLayers[k] = { visible: true, opacity: systemId === 'esqueletico' ? 1 : 0.36 };
          } else {
            nextLayers[k] = { visible: isIncluded, opacity: isIncluded ? 0.96 : 0 };
          }
        }
      }
      const speciesList = getVeterinaryOrgansForSpecies(prev.species);
      const firstOrgan =
        systemId === 'todos'
          ? prev.selectedOrganId
          : speciesList.find((o) => o.system === systemId)?.id ?? prev.selectedOrganId;
      return {
        ...prev,
        activeSystem: systemId,
        activeDemoId: null,
        activeSequenceId: null,
        isolatedOrganId: null,
        selectedOrganId: firstOrgan,
        viewMode: systemId === 'todos' ? 'transparencia_corporal' : 'por_sistemas',
        layers: nextLayers,
      };
    });
    setSequenceScrubTimeSec(null);
  }, []);

  const setViewMode = useCallback((viewMode: VeterinaryViewMode) => {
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
          : viewMode === 'animal_completo' || viewMode === 'transparencia_corporal'
            ? 0
            : prev.explodeAmount,
      isolatedOrganId:
        viewMode === 'organo_aislado'
          ? (prev.isolatedOrganId ?? prev.selectedOrganId ?? 'corazon')
          : null,
    }));
    setSequenceScrubTimeSec(null);
    setCameraNonce((n) => n + 1);
  }, []);

  const setSensoryStructure = useCallback((sensoryStructure: SensoryStructureId) => {
    setConfig((prev) => ({
      ...prev,
      viewMode: 'camara_macro',
      sensoryStructure,
      activeSequenceId: null,
    }));
    setSequenceScrubTimeSec(null);
    setCameraNonce((n) => n + 1);
  }, []);

  const setSensoryCutaway = useCallback((sensoryCutaway: boolean) => {
    setConfig((prev) => ({ ...prev, sensoryCutaway }));
  }, []);

  const setSensoryTransparency = useCallback((sensoryTransparency: number) => {
    setConfig((prev) => ({
      ...prev,
      sensoryTransparency: Math.max(0, Math.min(1, sensoryTransparency)),
    }));
  }, []);

  const toggleLayerVisible = useCallback((layerId: VeterinaryLayerId) => {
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

  const setLayerOpacity = useCallback((layerId: VeterinaryLayerId, opacity: number) => {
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
        viewMode: alreadyIsolated ? 'transparencia_corporal' : 'organo_aislado',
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
      viewMode:
        clamped > 0.01
          ? 'vista_explosionada'
          : prev.viewMode === 'vista_explosionada'
            ? 'transparencia_corporal'
            : prev.viewMode,
    }));
  }, []);

  const resetExplodedView = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      explodeAmount: 0,
      viewMode: prev.viewMode === 'vista_explosionada' ? 'transparencia_corporal' : prev.viewMode,
    }));
    notify('Estructuras animales restablecidas a su posición anatómica.');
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

  const setCameraPreset = useCallback((cameraPreset: VeterinaryCameraPresetId) => {
    setConfig((prev) => ({ ...prev, cameraPreset, activeSequenceId: null }));
    setSequenceScrubTimeSec(null);
    setCameraNonce((n) => n + 1);
  }, []);

  const setShowLabels = useCallback((showLabels: boolean) => {
    setConfig((prev) => ({ ...prev, showLabels }));
  }, []);

  const setQuality = useCallback((quality: AnatomyQualityLevel) => {
    setConfig((prev) => ({ ...prev, quality }));
    setComparativeConfig((prev) => ({ ...prev, quality }));
  }, []);

  const patchAnimation = useCallback((patch: Partial<VeterinaryAnimationConfig>) => {
    setConfig((prev) => ({
      ...prev,
      animation: { ...prev.animation, ...patch },
    }));
  }, []);

  const applyDemo = useCallback(
    (demoId: VeterinaryDemoId) => {
      const demo = VETERINARY_DEMOS.find((d) => d.id === demoId);
      if (!demo) return;
      if (demo.opensComparative && demo.applyComparative) {
        setComparativeConfig((prev) => clampComparativeAnatomyConfig(demo.applyComparative!(prev)));
        setConfig((prev) => ({ ...prev, activeDemoId: demoId, activeSequenceId: null }));
        setWorkspaceTabState('comparada');
        setSequenceScrubTimeSec(null);
        setCameraNonce((n) => n + 1);
        notify(`Demostración comparada: ${demo.title}`);
        return;
      }
      if (demo.applyVet) {
        setConfig((prev) => clampVeterinaryAnatomyConfig(demo.applyVet!(prev)));
        setWorkspaceTabState('veterinaria');
        setSequenceScrubTimeSec(null);
        setCameraNonce((n) => n + 1);
        notify(`Demostración veterinaria: ${demo.title}`);
      }
    },
    [notify],
  );

  // Comparative lab setters
  const patchComparative = useCallback((patch: Partial<ComparativeAnatomyConfig>, recenter = false) => {
    setComparativeConfig((prev) => clampComparativeAnatomyConfig({ ...prev, ...patch }));
    if (recenter) setCameraNonce((n) => n + 1);
  }, []);

  const applyComparativePreset = useCallback(
    (
      leftSpecies: ComparativeSpeciesId,
      rightSpecies: ComparativeSpeciesId,
      focus: ComparativeFocusId,
      scaleMode?: ComparativeScaleMode,
    ) => {
      setComparativeConfig((prev) =>
        clampComparativeAnatomyConfig({
          ...prev,
          name: `${getComparativeSpeciesName(leftSpecies)} vs ${getComparativeSpeciesName(rightSpecies)}`,
          leftSpecies,
          rightSpecies,
          focus,
          scaleMode: scaleMode ?? prev.scaleMode,
        }),
      );
      setWorkspaceTabState('comparada');
      setCameraNonce((n) => n + 1);
      notify(
        `Comparación: ${getComparativeSpeciesName(leftSpecies)} vs ${getComparativeSpeciesName(rightSpecies)}`,
      );
    },
    [notify],
  );

  const selectSequence = useCallback(
    (sequenceId: string | null) => {
      const found = sequenceId ? allSequences.find((s) => s.id === sequenceId) ?? null : null;
      setConfig((prev) => ({
        ...prev,
        species: found ? found.species : prev.species,
        activeSequenceId: sequenceId,
        animation: {
          ...(found ? createDefaultVeterinaryAnimationConfig(found.species) : prev.animation),
          playing: sequenceId !== null ? true : prev.animation.playing,
        },
      }));
      setSequenceScrubTimeSec(null);
      setCameraNonce((n) => n + 1);
      if (found) notify(`Secuencia documental: ${found.name}`);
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
    const spName = VETERINARY_SPECIES_PROFILES[config.species].name;
    const newSeq: VeterinarySequenceConfig = {
      version: '1.0.0',
      id: `vet_seq_custom_${Date.now()}`,
      name: `Secuencia ${spName} (${config.name.slice(0, 20)})`,
      species: config.species,
      description: `Secuencia capturada del laboratorio veterinario (${spName}).`,
      durationSec: 8,
      loop: true,
      keyframes: [
        {
          timeSec: 0,
          label: 'Animal completo',
          cameraAzimuthDeg: 78,
          cameraElevationDeg: 10,
          cameraDistanceFactor: 1.06,
          targetYNormalized: 0.46,
          viewMode: 'animal_completo',
          explodeAmount: 0,
          cutPlaneDepth: 0,
          layerOpacities: { pelaje_plumaje: 1, piel: 0.9, esqueleto: 0.9, organos_internos: 1 },
          highlightOrganId: null,
        },
        {
          timeSec: 4,
          label: 'Estado capturado',
          cameraAzimuthDeg: 66,
          cameraElevationDeg: 7,
          cameraDistanceFactor: 0.82,
          targetYNormalized: 0.5,
          viewMode: config.viewMode,
          explodeAmount: config.explodeAmount,
          cutPlaneDepth: config.cutPlane.depth,
          layerOpacities: {
            pelaje_plumaje: config.layers.pelaje_plumaje.visible ? config.layers.pelaje_plumaje.opacity : 0,
            piel: config.layers.piel.visible ? config.layers.piel.opacity : 0,
            musculatura_superficial: config.layers.musculatura_superficial.visible
              ? config.layers.musculatura_superficial.opacity
              : 0,
            esqueleto: config.layers.esqueleto.visible ? config.layers.esqueleto.opacity : 0,
            organos_internos: config.layers.organos_internos.visible ? config.layers.organos_internos.opacity : 0,
            sistema_digestivo: config.layers.sistema_digestivo.visible ? config.layers.sistema_digestivo.opacity : 0,
            sistema_respiratorio: config.layers.sistema_respiratorio.visible
              ? config.layers.sistema_respiratorio.opacity
              : 0,
            sistema_circulatorio: config.layers.sistema_circulatorio.visible
              ? config.layers.sistema_circulatorio.opacity
              : 0,
            sistema_nervioso: config.layers.sistema_nervioso.visible ? config.layers.sistema_nervioso.opacity : 0,
            sistema_urinario: config.layers.sistema_urinario.visible ? config.layers.sistema_urinario.opacity : 0,
          },
          highlightOrganId: config.selectedOrganId,
        },
        {
          timeSec: 8,
          label: 'Cierre',
          cameraAzimuthDeg: 78,
          cameraElevationDeg: 10,
          cameraDistanceFactor: 1.06,
          targetYNormalized: 0.46,
          viewMode: 'animal_completo',
          explodeAmount: 0,
          cutPlaneDepth: 0,
          layerOpacities: { pelaje_plumaje: 1, piel: 0.9, esqueleto: 0.9, organos_internos: 1 },
          highlightOrganId: null,
        },
      ],
    };
    setCustomSequences((prev) => [newSeq, ...prev].slice(0, 12));
    setConfig((prev) => ({
      ...prev,
      activeSequenceId: newSeq.id,
      animation: { ...prev.animation, playing: true },
    }));
    setSequenceScrubTimeSec(null);
    notify(`Secuencia veterinaria guardada: ${newSeq.name}`);
  }, [config, notify]);

  const saveCurrentPreset = useCallback(
    (customName?: string) => {
      const label = (customName || config.name || 'Estudio veterinario').trim().slice(0, 80);
      const entry: VeterinarySavedPreset = {
        id: `vet_${Date.now()}`,
        savedAt: new Date().toISOString(),
        config: { ...config, name: label },
      };
      setSavedPresets((prev) => [entry, ...prev].slice(0, 20));
      setConfig((prev) => ({ ...prev, name: label }));
      notify(`Estudio guardado: ${label}`);
    },
    [config, notify],
  );

  const loadSavedPreset = useCallback(
    (presetId: string) => {
      const found = savedPresets.find((p) => p.id === presetId);
      if (!found) return;
      setConfig(clampVeterinaryAnatomyConfig(found.config));
      setWorkspaceTabState('veterinaria');
      setSequenceScrubTimeSec(null);
      setCameraNonce((n) => n + 1);
      notify(`Estudio cargado: ${found.config.name}`);
    },
    [savedPresets, notify],
  );

  const deleteSavedPreset = useCallback((presetId: string) => {
    setSavedPresets((prev) => prev.filter((p) => p.id !== presetId));
  }, []);

  const resetAll = useCallback(() => {
    setConfig(createDefaultVeterinaryAnatomyConfig('perro'));
    setComparativeConfig(createDefaultComparativeAnatomyConfig());
    setSequenceScrubTimeSec(null);
    setCameraNonce((n) => n + 1);
    notify('Laboratorio veterinario restablecido.');
  }, [notify]);

  const exportConfigJson = useCallback(
    (kind: 'vet_config' | 'vet_animation' | 'comparative' | 'sequence' | 'bundle') => {
      let json = '';
      let filename = 'VeterinaryAnatomyConfig.v1.json';
      if (kind === 'vet_config') {
        json = serializeVeterinaryAnatomyConfig(config);
        filename = 'VeterinaryAnatomyConfig.v1.json';
      } else if (kind === 'vet_animation') {
        json = serializeVeterinaryAnimationConfig(config.animation);
        filename = 'VeterinaryAnimationConfig.v1.json';
      } else if (kind === 'comparative') {
        json = serializeComparativeAnatomyConfig(comparativeConfig);
        filename = 'ComparativeAnatomyConfig.v1.json';
      } else if (kind === 'sequence') {
        const seq = activeSequence ?? VETERINARY_CINEMATIC_SEQUENCES[0];
        json = serializeVeterinarySequenceConfig(seq);
        filename = 'VeterinarySequenceConfig.v1.json';
      } else {
        json = serializeVeterinaryBundle(config, comparativeConfig, activeSequence);
        filename = 'Anima3D_VeterinaryAnatomyBundle.v1.json';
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
    [activeSequence, comparativeConfig, config, notify],
  );

  const importJsonString = useCallback(
    (rawJson: string): boolean => {
      try {
        const parsed = JSON.parse(rawJson);
        if (parsed?.schema === 'anima3d.veterinary_anatomy_bundle.v1' && parsed.veterinaryAnatomyConfig) {
          setConfig(clampVeterinaryAnatomyConfig(parsed.veterinaryAnatomyConfig));
          if (parsed.comparativeAnatomyConfig) {
            setComparativeConfig(clampComparativeAnatomyConfig(parsed.comparativeAnatomyConfig));
          }
          if (parsed.sequenceConfig) {
            const sr = parseVeterinarySequenceConfig(JSON.stringify(parsed.sequenceConfig));
            if (sr.ok) {
              setCustomSequences((prev) => [
                sr.sequence,
                ...prev.filter((s) => s.id !== sr.sequence.id),
              ]);
            }
          }
          setCameraNonce((n) => n + 1);
          notify('Paquete completo de anatomía veterinaria importado.');
          return true;
        }
        if (parsed?.leftSpecies && parsed?.rightSpecies) {
          const cr = parseComparativeAnatomyConfig(rawJson);
          if (!cr.ok) {
            notify(cr.error);
            return false;
          }
          setComparativeConfig(cr.comparative);
          setWorkspaceTabState('comparada');
          setCameraNonce((n) => n + 1);
          notify(`Comparación importada: ${cr.comparative.name}`);
          return true;
        }
        if (Array.isArray(parsed?.keyframes)) {
          const sr = parseVeterinarySequenceConfig(rawJson);
          if (!sr.ok) {
            notify(sr.error);
            return false;
          }
          setCustomSequences((prev) => [sr.sequence, ...prev.filter((s) => s.id !== sr.sequence.id)]);
          setConfig((prev) => ({
            ...prev,
            species: sr.sequence.species,
            activeSequenceId: sr.sequence.id,
          }));
          setWorkspaceTabState('veterinaria');
          notify(`Secuencia veterinaria importada: ${sr.sequence.name}`);
          return true;
        }
        if (typeof parsed?.heartRateBpm === 'number' && !parsed?.layers) {
          const ar = parseVeterinaryAnimationConfig(rawJson, config.species);
          if (!ar.ok) {
            notify(ar.error);
            return false;
          }
          setConfig((prev) => ({ ...prev, animation: ar.animation }));
          notify('Configuración de animación veterinaria importada.');
          return true;
        }
        const vr = parseVeterinaryAnatomyConfig(rawJson);
        if (!vr.ok) {
          notify(vr.error);
          return false;
        }
        setConfig(vr.config);
        setWorkspaceTabState('veterinaria');
        setCameraNonce((n) => n + 1);
        notify(`Estudio veterinario importado: ${vr.config.name}`);
        return true;
      } catch {
        notify('El texto JSON no tiene un formato válido.');
        return false;
      }
    },
    [config.species, notify],
  );

  const viewportState: VeterinaryViewportState = useMemo(
    () => ({
      workspaceTab,
      config,
      comparativeConfig,
      activeSequence,
      sequenceScrubTimeSec,
      cameraNonce,
    }),
    [activeSequence, cameraNonce, comparativeConfig, config, sequenceScrubTimeSec, workspaceTab],
  );

  return {
    workspaceTab,
    setWorkspaceTab,
    config,
    comparativeConfig,
    speciesOrgans,
    selectedOrgan,
    allSequences,
    activeSequence,
    sequenceScrubTimeSec,
    savedPresets,
    feedback,
    viewportState,
    recenterCamera,
    setSpecies,
    setActiveSystem,
    setViewMode,
    setSensoryStructure,
    setSensoryCutaway,
    setSensoryTransparency,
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
    patchComparative,
    applyComparativePreset,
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

export type VeterinaryLabController = ReturnType<typeof useVeterinaryLabController>;
