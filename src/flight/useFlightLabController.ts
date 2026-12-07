import { useCallback, useMemo, useState } from 'react';
import {
  applyManeuverTemplate,
  bakeFlightConfigForExport,
  buildEnvironmentPresetFlight,
  cloneBirdConfig,
  cloneBirdFlightConfig,
  createDefaultBirdConfig,
  createDemoFlightConfig,
  generateFlightConfigId,
  getFlightProfileIdForSpecies,
  loadRawFlightConfigsFromStorage,
  normalizeBirdFlightConfig,
  parseBirdFlightConfigJson,
  saveFlightConfigsToStorage,
  serializeBirdFlightConfig,
  type BirdAgeStage,
  type BirdConfig,
  type BirdFlightConfig,
  type BirdFlightDemoId,
  type BirdFlightEnvironmentId,
  type BirdFlightManeuverId,
  type BirdSpeciesId,
} from '../../assets/birds';
import type {
  FlightCameraMode,
  FlightLabDockProps,
  FlightLiveTelemetry,
} from '../components/FlightLabDock';

export function useFlightLabController(customBirds: readonly BirdConfig[]) {
  const [config, setConfig] = useState<BirdFlightConfig>(() =>
    createDemoFlightConfig('demo_aguila_bosque')
  );
  const [activeDemoId, setActiveDemoId] = useState<BirdFlightDemoId | null>('demo_aguila_bosque');
  const [savedFlights, setSavedFlights] = useState<BirdFlightConfig[]>(() =>
    loadRawFlightConfigsFromStorage()
      .map((raw) => normalizeBirdFlightConfig(raw))
      .filter((item): item is BirdFlightConfig => item !== null)
  );
  const [playing, setPlaying] = useState(true);
  const [slowMoScale, setSlowMoScale] = useState<1 | 0.5 | 0.25>(1);
  const [cameraMode, setCameraMode] = useState<FlightCameraMode>('follow');
  const [showTrajectory, setShowTrajectory] = useState(true);
  const [showJoints, setShowJoints] = useState(false);
  const [selectedWaypointId, setSelectedWaypointId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [resetNonce, setResetNonce] = useState(0);
  const [seekNonce, setSeekNonce] = useState(0);
  const [seekTime, setSeekTime] = useState(0);
  const [threatNonce, setThreatNonce] = useState(0);
  const [recenterNonce, setRecenterNonce] = useState(0);

  const [telemetry, setTelemetry] = useState<FlightLiveTelemetry>({
    state: 'planeo',
    timeSec: 0,
    durationSec: 12,
    altitudeM: 4.4,
    speedMps: 4.5,
    landingValid: true,
    avoidedObstacleCount: 0,
  });

  const birdConfig = useMemo<BirdConfig>(() => {
    const customMatch = customBirds.find((b) => b.id === config.birdId);
    if (customMatch) {
      const cloned = cloneBirdConfig(customMatch);
      cloned.ageStage = config.ageStage;
      return cloned;
    }
    const base = createDefaultBirdConfig(config.species);
    base.ageStage = config.ageStage;
    return base;
  }, [config.birdId, config.species, config.ageStage, customBirds]);

  const handleSelectDemo = useCallback((demoId: BirdFlightDemoId) => {
    const next = createDemoFlightConfig(demoId);
    setConfig(next);
    setActiveDemoId(demoId);
    setSelectedWaypointId(next.waypoints[0]?.id ?? null);
    setPlaying(true);
    setStatusBanner(null);
  }, []);

  const handleSelectBirdSource = useCallback(
    (birdId: string, species: BirdSpeciesId, ageStage: BirdAgeStage) => {
      setActiveDemoId(null);
      setStatusBanner(null);
      setConfig((prev) => ({
        ...cloneBirdFlightConfig(prev),
        birdId,
        species,
        ageStage,
        profileId: getFlightProfileIdForSpecies(species),
        updatedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const handleChangeEnvironment = useCallback((env: BirdFlightEnvironmentId) => {
    setActiveDemoId(null);
    setStatusBanner(null);
    setConfig((prev) => {
      const adapted = buildEnvironmentPresetFlight(prev, env);
      setSelectedWaypointId(adapted.waypoints[0]?.id ?? null);
      return adapted;
    });
  }, []);

  const handleApplyManeuver = useCallback((maneuver: BirdFlightManeuverId) => {
    setActiveDemoId(null);
    setStatusBanner(null);
    setConfig((prev) => {
      const next = applyManeuverTemplate(prev, maneuver);
      setSelectedWaypointId(next.waypoints[0]?.id ?? null);
      return next;
    });
    setPlaying(true);
  }, []);

  const handleUpdateConfig = useCallback(
    (updater: (prev: BirdFlightConfig) => BirdFlightConfig) => {
      setStatusBanner(null);
      setConfig((prev) => {
        const next = updater(prev);
        return {
          ...next,
          profileId: getFlightProfileIdForSpecies(next.species),
          updatedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const handleTogglePlaying = useCallback(() => {
    setPlaying((p) => !p);
  }, []);

  const handleResetPlayback = useCallback(() => {
    setResetNonce((n) => n + 1);
    setPlaying(true);
  }, []);

  const handleSeekTime = useCallback((timeSec: number) => {
    setSeekTime(timeSec);
    setSeekNonce((n) => n + 1);
  }, []);

  const handleTriggerThreat = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      autonomousMode: 'alejarse_amenaza',
      updatedAt: new Date().toISOString(),
    }));
    setPlaying(true);
    setThreatNonce((n) => n + 1);
  }, []);

  const handleSaveFlight = useCallback(() => {
    const cleanName = config.name.trim() || `Vuelo ${config.species}`;
    const baked = bakeFlightConfigForExport(
      {
        ...cloneBirdFlightConfig(config),
        name: cleanName,
        updatedAt: new Date().toISOString(),
      },
      6
    );
    const existsIdx = savedFlights.findIndex((f) => f.id === baked.id);
    const nextList =
      existsIdx >= 0
        ? savedFlights.map((f, i) => (i === existsIdx ? baked : f))
        : [...savedFlights, baked];

    const res = saveFlightConfigsToStorage(nextList);
    if (!res.ok) {
      setStatusBanner({
        type: 'error',
        text: res.error ?? 'No se pudo verificar el guardado en almacenamiento local.',
      });
      return;
    }
    setConfig(baked);
    setSavedFlights(nextList);
    setStatusBanner({
      type: 'success',
      text: `Secuencia "${cleanName}" guardada y verificada (${baked.keyframes.length} fotogramas ANIMA v1).`,
    });
  }, [config, savedFlights]);

  const handleLoadSavedFlight = useCallback(
    (id: string) => {
      const found = savedFlights.find((f) => f.id === id);
      if (!found) return;
      const cloned = cloneBirdFlightConfig(found);
      setConfig(cloned);
      setActiveDemoId(null);
      setSelectedWaypointId(cloned.waypoints[0]?.id ?? null);
      setResetNonce((n) => n + 1);
      setStatusBanner({ type: 'success', text: `Secuencia "${cloned.name}" cargada.` });
    },
    [savedFlights]
  );

  const handleDuplicateSavedFlight = useCallback(
    (id: string) => {
      const found = savedFlights.find((f) => f.id === id);
      if (!found) return;
      const copy: BirdFlightConfig = {
        ...cloneBirdFlightConfig(found),
        id: generateFlightConfigId(found.species),
        name: `${found.name} copia`.slice(0, 48),
        updatedAt: new Date().toISOString(),
      };
      const nextList = [...savedFlights, copy];
      const res = saveFlightConfigsToStorage(nextList);
      if (!res.ok) {
        setStatusBanner({ type: 'error', text: res.error ?? 'Error al duplicar secuencia.' });
        return;
      }
      setSavedFlights(nextList);
      setConfig(copy);
      setStatusBanner({ type: 'success', text: `Duplicada como "${copy.name}".` });
    },
    [savedFlights]
  );

  const handleDeleteSavedFlight = useCallback(
    (id: string) => {
      const nextList = savedFlights.filter((f) => f.id !== id);
      const res = saveFlightConfigsToStorage(nextList);
      if (!res.ok) {
        setStatusBanner({ type: 'error', text: res.error ?? 'Error al eliminar secuencia.' });
        return;
      }
      setSavedFlights(nextList);
      setStatusBanner({ type: 'success', text: 'Secuencia eliminada del almacén local.' });
    },
    [savedFlights]
  );

  const handleExportJson = useCallback(() => {
    const baked = bakeFlightConfigForExport(config, 8);
    const json = serializeBirdFlightConfig(baked);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeSlug = (baked.name || baked.species)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.href = url;
    a.download = `anima-vuelo-${safeSlug || baked.species}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusBanner({
      type: 'success',
      text: `Exportado BirdFlightConfig v1 (${baked.keyframes.length} fotogramas clave).`,
    });
  }, [config]);

  const handleImportJsonFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onerror = () => {
      setStatusBanner({ type: 'error', text: 'No se pudo leer el archivo seleccionado.' });
    };
    reader.onload = () => {
      const rawText = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseBirdFlightConfigJson(rawText);
      if (!parsed.config) {
        setStatusBanner({
          type: 'error',
          text: parsed.error ?? 'El archivo JSON no es un BirdFlightConfig válido.',
        });
        return;
      }
      setConfig(parsed.config);
      setActiveDemoId(null);
      setSelectedWaypointId(parsed.config.waypoints[0]?.id ?? null);
      setResetNonce((n) => n + 1);
      setStatusBanner({
        type: 'success',
        text: `Secuencia "${parsed.config.name}" importada correctamente.`,
      });
    };
    reader.readAsText(file);
  }, []);

  const onRecenterCamera = useCallback(() => {
    setRecenterNonce((n) => n + 1);
  }, []);

  const dockProps: FlightLabDockProps = {
    config,
    activeDemoId,
    customBirds,
    savedFlights,
    playing,
    slowMoScale,
    cameraMode,
    showTrajectory,
    showJoints,
    selectedWaypointId,
    telemetry,
    statusBanner,
    onSelectDemo: handleSelectDemo,
    onSelectBirdSource: handleSelectBirdSource,
    onChangeEnvironment: handleChangeEnvironment,
    onApplyManeuver: handleApplyManeuver,
    onUpdateConfig: handleUpdateConfig,
    onTogglePlaying: handleTogglePlaying,
    onResetPlayback: handleResetPlayback,
    onSeekTime: handleSeekTime,
    onChangeSlowMo: setSlowMoScale,
    onChangeCameraMode: setCameraMode,
    onToggleShowTrajectory: () => setShowTrajectory((v) => !v),
    onToggleShowJoints: () => setShowJoints((v) => !v),
    onSelectWaypoint: setSelectedWaypointId,
    onTriggerThreat: handleTriggerThreat,
    onSaveFlight: handleSaveFlight,
    onLoadSavedFlight: handleLoadSavedFlight,
    onDuplicateSavedFlight: handleDuplicateSavedFlight,
    onDeleteSavedFlight: handleDeleteSavedFlight,
    onExportJson: handleExportJson,
    onImportJsonFile: handleImportJsonFile,
  };

  const onTelemetry = useCallback((next: FlightLiveTelemetry) => {
    setTelemetry((prev) => {
      if (
        prev.state === next.state &&
        prev.landingValid === next.landingValid &&
        prev.landingReason === next.landingReason &&
        prev.avoidedObstacleCount === next.avoidedObstacleCount &&
        Math.abs(prev.durationSec - next.durationSec) < 0.01 &&
        Math.abs(prev.timeSec - next.timeSec) < 0.04 &&
        Math.abs(prev.speedMps - next.speedMps) < 0.08 &&
        Math.abs(prev.altitudeM - next.altitudeM) < 0.05
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  return {
    config,
    birdConfig,
    playing,
    slowMoScale,
    cameraMode,
    showTrajectory,
    showJoints,
    selectedWaypointId,
    resetNonce,
    seekNonce,
    seekTime,
    threatNonce,
    recenterNonce,
    onTelemetry,
    onRecenterCamera,
    dockProps,
  };
}
