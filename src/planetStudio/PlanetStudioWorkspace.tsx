import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Download,
  Eye,
  FileJson,
  FlaskConical,
  Globe2,
  Layers,
  Lock,
  Moon,
  Orbit,
  Package,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  ASTRONOMICAL_SCALE_MODES,
  DAY_NIGHT_PRESET_HOURS,
  GRAVITY_MODEL_SIMPLIFICATIONS,
  ORBITAL_MODEL_DISCLOSURE,
  computeLocalSolarState,
  computePlanetaryDerivedPhysics,
  computeTangentialVelocityAtLatitude,
  formatAstronomicalDistance,
  formatMassKg,
  sampleGravityFalloffCurve,
  type AstronomicalScaleMode,
  type DayNightPhaseId,
} from '../physics';
import PlanetStudioViewport, { type PlanetStudioViewportHandle } from './PlanetStudioViewport';
import {
  ATMOSPHERE_PRESETS,
  EARTH_STATE_PRESETS,
  PLANETARY_CAMERA_PRESETS,
  PLANET_BASE_TEMPLATES,
  PLANET_STUDIO_DEMOS,
  RING_PRESETS,
  SOLAR_SYSTEM_CATALOG,
  SPACE_ENVIRONMENT_PRESETS,
  WHAT_IF_SCENARIOS,
  applyEarthStatePreset,
  buildDemoBodyProfile,
  cloneBodyProfile,
  createPlanetFromTemplate,
  generateProceduralPlanetProfile,
  getPlanetDemoById,
  getSolarSystemBodyById,
  getWhatIfScenarioById,
  reconcilePhysicalParameters,
} from './solarSystemCatalog';
import {
  DEFAULT_OVERLAYS,
  DEFAULT_SOLAR_LIGHTING,
  buildAnimaPlanetSidecar,
  createDefaultPlanetProject,
  deleteCustomPlanet,
  loadSavedCustomPlanets,
  parsePlanetProjectJson,
  saveCustomPlanet,
  savePlanetProject,
  serializePlanetProjectJson,
} from './planetStorage';
import type {
  AtmospherePresetId,
  CelestialBodyProfile,
  EarthLayerFlags,
  InteriorViewMode,
  MoonInstanceConfig,
  OverlayVisibilityConfig,
  PlanetBaseTemplateId,
  PlanetDemoId,
  PlanetQualityProfileId,
  PlanetSceneStageMode,
  PlanetSimulationMode,
  PlanetaryCameraPresetId,
  ProceduralTraitLocks,
  RingPresetId,
  SolarLightingConfig,
  SpaceEnvironmentPresetId,
  WhatIfExperimentId,
} from './planetTypes';

export interface PlanetStudioWorkspaceProps {
  isDesktop: boolean;
  initialBodyId?: string | null;
  initialDemoId?: PlanetDemoId | null;
  onCustomPlanetsChanged?: (bodies: CelestialBodyProfile[]) => void;
}

type InspectorAreaId =
  | 'cuerpo'
  | 'superficie'
  | 'atmosfera'
  | 'movimiento'
  | 'gravedad'
  | 'satelites'
  | 'iluminacion'
  | 'interior'
  | 'experimentos'
  | 'exportacion';

type MobileSheetState = 'closed' | 'compact' | 'medium' | 'expanded';

const INSPECTOR_AREAS: readonly { id: InspectorAreaId; num: string; label: string }[] = [
  { id: 'cuerpo', num: '01', label: 'Cuerpo celeste' },
  { id: 'superficie', num: '02', label: 'Superficie' },
  { id: 'atmosfera', num: '03', label: 'Atmósfera' },
  { id: 'movimiento', num: '04', label: 'Movimiento' },
  { id: 'gravedad', num: '05', label: 'Gravedad' },
  { id: 'satelites', num: '06', label: 'Satélites' },
  { id: 'iluminacion', num: '07', label: 'Iluminación' },
  { id: 'interior', num: '08', label: 'Interior' },
  { id: 'experimentos', num: '09', label: 'Experimentos' },
  { id: 'exportacion', num: '10', label: 'Exportación' },
];

const DEFAULT_LOCKS: ProceduralTraitLocks = {
  colors: false,
  continents: false,
  oceans: false,
  craters: false,
  atmosphere: false,
  clouds: false,
  rings: false,
};

function downloadTextFile(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PlanetStudioWorkspace({
  isDesktop,
  initialBodyId,
  initialDemoId,
  onCustomPlanetsChanged,
}: PlanetStudioWorkspaceProps) {
  const viewportRef = useRef<PlanetStudioViewportHandle | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [customPlanets, setCustomPlanets] = useState<CelestialBodyProfile[]>(() =>
    loadSavedCustomPlanets()
  );

  // Core Planet Studio State
  const [activeBody, setActiveBody] = useState<CelestialBodyProfile>(() => {
    if (initialDemoId) {
      return buildDemoBodyProfile(getPlanetDemoById(initialDemoId));
    }
    if (initialBodyId) {
      const saved = loadSavedCustomPlanets().find((b) => b.id === initialBodyId);
      return saved ? cloneBodyProfile(saved) : getSolarSystemBodyById(initialBodyId);
    }
    return getSolarSystemBodyById('tierra');
  });

  const [simulationMode, setSimulationMode] = useState<PlanetSimulationMode>('cientifico');
  const [scaleMode, setScaleMode] = useState<AstronomicalScaleMode>('educativa');
  const [stageMode, setStageMode] = useState<PlanetSceneStageMode>('cuerpo_unico');
  const [spaceEnvironment, setSpaceEnvironment] =
    useState<SpaceEnvironmentPresetId>('banda_galactica');
  const [cameraPreset, setCameraPreset] =
    useState<PlanetaryCameraPresetId>('orbita_cinematografica');
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [lighting, setLighting] = useState<SolarLightingConfig>(() => ({
    ...DEFAULT_SOLAR_LIGHTING,
  }));
  const [overlays, setOverlays] = useState<OverlayVisibilityConfig>(() => ({
    ...DEFAULT_OVERLAYS,
  }));
  const [whatIfId, setWhatIfId] = useState<WhatIfExperimentId>('ninguno');
  const [activeDemoId, setActiveDemoId] = useState<PlanetDemoId | null>(
    initialDemoId ?? 'demo_01_tierra_cinematografica'
  );
  const [comparisonBodyId, setComparisonBodyId] = useState<string>('marte');
  const [qualityProfile, setQualityProfile] = useState<PlanetQualityProfileId>(() =>
    isDesktop ? 'balanced' : 'mobile'
  );

  // Playback & Time Engine
  const [isPlaying, setIsPlaying] = useState(true);
  const [timeWarp, setTimeWarp] = useState(1);
  const [simTimeSec, setSimTimeSec] = useState(0);

  // Live telemetry from viewport
  const [liveTelemetry, setLiveTelemetry] = useState({
    whatIfProgress: 0,
    effectiveRotationMultiplier: 1,
    effectiveGravityMs2: 9.81,
    fps: 60,
  });

  // Procedural generator locks
  const [locks, setLocks] = useState<ProceduralTraitLocks>({ ...DEFAULT_LOCKS });

  // UI Dock / Mobile Sheet state
  const [openArea, setOpenArea] = useState<InspectorAreaId>('cuerpo');
  const [desktopDockOpen, setDesktopDockOpen] = useState(true);
  const [mobileSheetState, setMobileSheetState] = useState<MobileSheetState>('compact');
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  // Apply initialDemoId or initialBodyId when navigated from Recursos/Inicio
  useEffect(() => {
    if (initialDemoId) {
      applyDemo(initialDemoId);
    } else if (initialBodyId) {
      const saved = customPlanets.find((b) => b.id === initialBodyId);
      const found = saved ? cloneBodyProfile(saved) : getSolarSystemBodyById(initialBodyId);
      setActiveBody(found);
      setStageMode('cuerpo_unico');
      setWhatIfId('ninguno');
      setActiveDemoId(null);
      setCameraPreset('orbita_cinematografica');
      setCameraRequestNonce((n) => n + 1);
    }
  }, [initialBodyId, initialDemoId]);

  const applyDemo = (demoId: PlanetDemoId) => {
    const demo = getPlanetDemoById(demoId);
    const body = buildDemoBodyProfile(demo);
    setActiveBody(body);
    setStageMode(demo.stageMode);
    setScaleMode(demo.scaleMode);
    setSimulationMode(demo.simulationMode);
    setSpaceEnvironment(demo.spaceEnvironment);
    setWhatIfId(demo.whatIfId);
    setActiveDemoId(demo.id);
    setTimeWarp(demo.timeWarp);
    setSimTimeSec(0);
    setIsPlaying(true);
    setLighting((prev) => ({
      ...prev,
      sunAzimuthDeg: demo.sunAzimuthDeg,
      sunDeclinationDeg: demo.sunDeclinationDeg,
    }));
    setOverlays({
      ...DEFAULT_OVERLAYS,
      ...demo.overlays,
    });
    setCameraPreset(demo.cameraPreset);
    setCameraRequestNonce((n) => n + 1);
    if (demo.id === 'demo_04_interior_terrestre') {
      setOpenArea('interior');
    } else if (demo.id === 'demo_08_tierra_deja_de_girar') {
      setOpenArea('experimentos');
    } else if (demo.id === 'demo_06_saturno_anillos') {
      setOpenArea('satelites');
    } else if (demo.id === 'demo_02_dia_y_noche') {
      setOpenArea('iluminacion');
    }
  };

  const applyWhatIf = (id: WhatIfExperimentId) => {
    setWhatIfId(id);
    setSimTimeSec(0);
    setIsPlaying(true);
    const sc = getWhatIfScenarioById(id);
    if (!sc) return;
    if (sc.targetBodyId === 'tierra' && !activeBody.isEarthModel) {
      setActiveBody(getSolarSystemBodyById('tierra'));
    }
    setStageMode('cuerpo_unico');
    setOverlays((prev) => ({
      ...prev,
      showInertiaVectors: sc.enableInertiaVectors,
      showGravityVectors: sc.enableGravityVectors,
      showAxis: true,
    }));
    setCameraPreset(sc.cameraPreset);
    setCameraRequestNonce((n) => n + 1);
  };

  const derivedPhysics = useMemo(
    () =>
      computePlanetaryDerivedPhysics(
        activeBody.massKg,
        activeBody.radiusMeters,
        activeBody.rotationPeriodHours,
        activeBody.rotationStopped,
        activeBody.equatorialRadiusMeters
      ),
    [
      activeBody.massKg,
      activeBody.radiusMeters,
      activeBody.rotationPeriodHours,
      activeBody.rotationStopped,
      activeBody.equatorialRadiusMeters,
    ]
  );

  const effectiveSurfaceGravity =
    activeBody.cinematicGravityOverrideMs2 ?? derivedPhysics.surfaceGravityMs2;

  const gravityCurve = useMemo(
    () => sampleGravityFalloffCurve(activeBody.massKg, activeBody.radiusMeters, 5, 12),
    [activeBody.massKg, activeBody.radiusMeters]
  );

  const localSolarState = useMemo(
    () =>
      computeLocalSolarState({
        latitudeDeg: lighting.localLatitudeDeg,
        longitudeDeg: lighting.localLongitudeDeg,
        localSolarHour: lighting.localSolarHour,
        axialTiltDeg: activeBody.axialTiltDeg,
        orbitalDayOfYear: lighting.orbitalDayOfYear,
      }),
    [
      lighting.localLatitudeDeg,
      lighting.localLongitudeDeg,
      lighting.localSolarHour,
      lighting.orbitalDayOfYear,
      activeBody.axialTiltDeg,
    ]
  );

  const activeWhatIf = getWhatIfScenarioById(whatIfId);

  const buildCurrentProject = () => {
    const proj = createDefaultPlanetProject(activeBody, `Proyecto ${activeBody.name}`);
    proj.simulationMode = simulationMode;
    proj.scaleMode = scaleMode;
    proj.stageMode = stageMode;
    proj.spaceEnvironment = spaceEnvironment;
    proj.cameraPreset = cameraPreset;
    proj.activeDemoId = activeDemoId;
    proj.whatIfId = whatIfId;
    proj.lighting = { ...lighting };
    proj.overlays = { ...overlays };
    proj.comparisonBodyId = comparisonBodyId;
    return proj;
  };

  const handleSaveCustomBody = () => {
    const nextBody: CelestialBodyProfile = {
      ...cloneBodyProfile(activeBody),
      id: activeBody.isCustom ? activeBody.id : `custom-${activeBody.id}-${Date.now().toString(36)}`,
      isCustom: true,
    };
    const list = saveCustomPlanet(nextBody);
    setCustomPlanets(list);
    setActiveBody(nextBody);
    onCustomPlanetsChanged?.(list);
    showToast(`Guardado "${nextBody.name}" en tu biblioteca de planetas.`);
  };

  const handleDeleteCustomBody = (id: string) => {
    const list = deleteCustomPlanet(id);
    setCustomPlanets(list);
    onCustomPlanetsChanged?.(list);
    showToast('Planeta personalizado eliminado.');
  };

  const handleExportProjectJson = () => {
    const proj = buildCurrentProject();
    savePlanetProject(proj);
    downloadTextFile(
      `${activeBody.name.toLowerCase().replace(/[^a-z0-9]+/gi, '_')}.pedroPlanet.json`,
      serializePlanetProjectJson(proj)
    );
    showToast('Archivo .pedroPlanet.json exportado y guardado.');
  };

  const handleExportAnimaSidecar = () => {
    const proj = buildCurrentProject();
    const pkg = buildAnimaPlanetSidecar(proj);
    downloadTextFile(
      `anima_planet_${activeBody.name.toLowerCase().replace(/[^a-z0-9]+/gi, '_')}.json`,
      JSON.stringify(pkg, null, 2)
    );
    showToast('Paquete sidecar ANIMA 3D Studio exportado.');
  };

  const handleExportGlb = async () => {
    const ok = await viewportRef.current?.exportGlb(
      `pedro_planet_${activeBody.name.toLowerCase().replace(/[^a-z0-9]+/gi, '_')}.glb`
    );
    showToast(
      ok
        ? 'Modelo 3D .glb exportado correctamente.'
        : 'No se pudo generar el archivo GLB en este momento.'
    );
  };

  const handleCapturePng = () => {
    const dataUrl = viewportRef.current?.capturePng();
    if (!dataUrl) {
      showToast('No se pudo capturar el lienzo 3D.');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `planet_studio_${activeBody.id}_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('Captura PNG guardada.');
  };

  const handleImportPlanetFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    file.text().then((text) => {
      const parsed = parsePlanetProjectJson(text);
      if (!parsed) {
        showToast('El archivo no es un .pedroPlanet.json válido.');
        return;
      }
      setActiveBody(parsed.activeBody);
      setSimulationMode(parsed.simulationMode);
      setScaleMode(parsed.scaleMode);
      setStageMode(parsed.stageMode);
      setSpaceEnvironment(parsed.spaceEnvironment);
      setLighting(parsed.lighting);
      setOverlays(parsed.overlays);
      setWhatIfId(parsed.whatIfId);
      setCameraPreset(parsed.cameraPreset);
      setCameraRequestNonce((n) => n + 1);
      showToast(`Proyecto "${parsed.name}" importado correctamente.`);
    });
  };

  const handleCreateFromTemplate = (tpl: PlanetBaseTemplateId) => {
    const seed = Math.floor(100 + Math.random() * 8900);
    const created = createPlanetFromTemplate(tpl, seed);
    setActiveBody(created);
    setStageMode('cuerpo_unico');
    setWhatIfId('ninguno');
    setActiveDemoId(null);
    setCameraPreset('orbita_cinematografica');
    setCameraRequestNonce((n) => n + 1);
    setOpenArea('superficie');
  };

  const handleRegenerateSeed = (customSeed?: number) => {
    const nextSeed = customSeed ?? Math.floor(1 + Math.random() * 99999);
    const regenerated = generateProceduralPlanetProfile(nextSeed, activeBody, locks);
    setActiveBody(regenerated);
  };

  const handleAddMoon = () => {
    const idx = activeBody.moons.length + 1;
    const newMoon: MoonInstanceConfig = {
      id: `moon-custom-${Date.now().toString(36)}`,
      name: `Luna ${idx}`,
      radiusMeters: Math.round(activeBody.radiusMeters * 0.22),
      massKg: activeBody.massKg * 0.012,
      primaryColorHex: idx % 2 === 0 ? '#d8e8f5' : '#b8b2a8',
      secondaryColorHex: '#736d65',
      craterIntensity: 0.7,
      icy: idx % 2 === 0,
      semiMajorAxisMeters: activeBody.radiusMeters * (12 + idx * 8),
      visualOrbitRadiusMultiple: 2.3 + idx * 0.72,
      eccentricity: 0.04,
      inclinationDeg: idx * 4,
      orbitalPeriodHours: 140 * idx,
      initialPhaseDeg: (idx * 75) % 360,
      tidallyLocked: true,
      retrograde: false,
    };
    setActiveBody((prev) => ({ ...prev, moons: [...prev.moons, newMoon] }));
  };

  const toggleEarthLayer = (key: keyof EarthLayerFlags) => {
    setActiveBody((prev) => {
      const nextLayers = { ...prev.earthLayers, [key]: !prev.earthLayers[key] };
      const next: CelestialBodyProfile = {
        ...prev,
        earthLayers: nextLayers,
        earthStatePreset: 'tierra_personalizada',
      };
      if (key === 'nubes') next.clouds = { ...prev.clouds, enabled: nextLayers.nubes };
      if (key === 'atmosfera') next.atmosphere = { ...prev.atmosphere, enabled: nextLayers.atmosfera };
      if (key === 'oceanos') next.ocean = { ...prev.ocean, enabled: nextLayers.oceanos };
      if (key === 'capasInternas' && !nextLayers.capasInternas) {
        next.interior = { ...prev.interior, mode: 'cerrado' };
      }
      return next;
    });
  };

  const cycleMobileSheet = () => {
    setMobileSheetState((prev) =>
      prev === 'closed'
        ? 'compact'
        : prev === 'compact'
          ? 'medium'
          : prev === 'medium'
            ? 'expanded'
            : 'closed'
    );
  };

  const primaryBodies = SOLAR_SYSTEM_CATALOG.filter((b) => b.category !== 'satelite');
  const satelliteBodies = SOLAR_SYSTEM_CATALOG.filter((b) => b.category === 'satelite');

  // Render the active inspector section content (10 organized collapsible areas)
  const renderInspectorSectionContent = (areaId: InspectorAreaId) => {
    switch (areaId) {
      case 'cuerpo':
        return (
          <div className="space-y-3">
            {/* Stage Mode Switcher */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Escena planetaria
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['cuerpo_unico', 'Cuerpo único'],
                    ['sistema_solar', 'Sistema Solar'],
                    ['eclipse_solar', 'Eclipse Solar'],
                    ['eclipse_lunar', 'Eclipse Lunar'],
                    ['comparacion', 'Comparar escalas'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`planet-stage-${mode}`}
                    onClick={() => {
                      setStageMode(mode);
                      setCameraRequestNonce((n) => n + 1);
                    }}
                    className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                      stageMode === mode
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {stageMode === 'comparacion' && (
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 space-y-1.5">
                <label className="block text-[10px] uppercase tracking-wider text-slate-400">
                  Comparar contra:
                </label>
                <select
                  value={comparisonBodyId}
                  onChange={(e) => setComparisonBodyId(e.target.value)}
                  className="w-full min-h-[34px] rounded-md border border-slate-700 bg-slate-900 px-2 text-xs text-slate-100"
                >
                  {SOLAR_SYSTEM_CATALOG.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({formatAstronomicalDistance(b.radiusMeters, 'km')})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Editable Name + Save */}
            <div className="flex gap-1.5 items-center">
              <input
                type="text"
                aria-label="Nombre del cuerpo celeste"
                value={activeBody.name}
                onChange={(e) => setActiveBody((prev) => ({ ...prev, name: e.target.value }))}
                className="flex-1 min-h-[36px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs font-semibold text-slate-100"
              />
              <button
                type="button"
                data-testid="planet-save-custom-btn"
                onClick={handleSaveCustomBody}
                title="Guardar en biblioteca personal"
                className="min-h-[36px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Guardar</span>
              </button>
            </div>

            {/* 12 Primary Solar System Bodies */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Sistema Solar (12 cuerpos principales · NASA/JPL)
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {primaryBodies.map((b) => {
                  const selected = activeBody.id === b.id && stageMode === 'cuerpo_unico';
                  return (
                    <button
                      key={b.id}
                      type="button"
                      data-testid={`solar-body-${b.id}`}
                      onClick={() => {
                        setActiveBody(cloneBodyProfile(b));
                        setStageMode('cuerpo_unico');
                        setWhatIfId('ninguno');
                        setActiveDemoId(null);
                        setCameraRequestNonce((n) => n + 1);
                      }}
                      className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-semibold border text-left truncate transition-colors ${
                        selected
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      {b.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 9 Representative Natural Satellites */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Satélites naturales (9 lunas representativas)
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {satelliteBodies.map((b) => {
                  const selected = activeBody.id === b.id && stageMode === 'cuerpo_unico';
                  return (
                    <button
                      key={b.id}
                      type="button"
                      data-testid={`solar-body-${b.id}`}
                      onClick={() => {
                        setActiveBody(cloneBodyProfile(b));
                        setStageMode('cuerpo_unico');
                        setWhatIfId('ninguno');
                        setActiveDemoId(null);
                        setCameraRequestNonce((n) => n + 1);
                      }}
                      className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-medium border text-left truncate transition-colors ${
                        selected
                          ? 'bg-indigo-600 border-indigo-400 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {b.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 11 Planet Creator Base Templates */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-400 mb-1.5">
                Planet Creator · Crear desde plantilla (11 tipos)
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {PLANET_BASE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    data-testid={`planet-template-${tpl.id}`}
                    onClick={() => handleCreateFromTemplate(tpl.id)}
                    className="min-h-[32px] px-2 py-1 rounded-lg border border-slate-800 bg-slate-950 hover:border-amber-500/70 text-[11px] text-slate-200 text-left truncate"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Saved Planets */}
            {customPlanets.length > 0 && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 mb-1.5">
                  Tus planetas guardados ({customPlanets.length})
                </p>
                <div className="space-y-1">
                  {customPlanets.map((cp) => (
                    <div
                      key={cp.id}
                      className="flex items-center justify-between gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveBody(cloneBodyProfile(cp));
                          setStageMode('cuerpo_unico');
                          setWhatIfId('ninguno');
                        }}
                        className="text-left text-xs font-semibold text-slate-200 truncate flex-1"
                      >
                        {cp.name}
                      </button>
                      <button
                        type="button"
                        aria-label={`Eliminar ${cp.name}`}
                        onClick={() => handleDeleteCustomBody(cp.id)}
                        className="p-1 text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[10px] text-slate-400 leading-relaxed border-t border-slate-800 pt-2">
              <strong className="text-slate-300">Fuente:</strong> {activeBody.scientificSource}.{' '}
              {activeBody.summary}
            </p>
          </div>
        );

      case 'superficie':
        return (
          <div className="space-y-3">
            {/* Earth Studio Dedicated Layer & State Panel */}
            {activeBody.isEarthModel && (
              <div className="rounded-lg border border-sky-800/60 bg-sky-950/30 p-2.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold text-sky-300">
                    Earth Studio · 9 Capas independientes
                  </p>
                  {activeBody.isHypothetical && (
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      Hipotético
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['superficie', 'Superficie'],
                      ['continentes', 'Continentes'],
                      ['oceanos', 'Océanos'],
                      ['relieve', 'Relieve'],
                      ['casquetesPolares', 'Casquetes polares'],
                      ['atmosfera', 'Atmósfera'],
                      ['nubes', 'Nubes'],
                      ['iluminacionNocturna', 'Luces nocturnas'],
                      ['capasInternas', 'Capas internas'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      data-testid={`earth-layer-${key}`}
                      onClick={() => toggleEarthLayer(key)}
                      className={`min-h-[30px] px-2 rounded-md text-[11px] font-medium border text-left flex items-center justify-between ${
                        activeBody.earthLayers[key]
                          ? 'bg-sky-600/30 border-sky-500/70 text-sky-100'
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                      }`}
                    >
                      <span className="truncate">{label}</span>
                      <span className="font-mono text-[10px]">
                        {activeBody.earthLayers[key] ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                    Estados de la Tierra (10 variantes)
                  </label>
                  <select
                    data-testid="earth-state-select"
                    value={activeBody.earthStatePreset}
                    onChange={(e) =>
                      setActiveBody((prev) =>
                        applyEarthStatePreset(prev, e.target.value as typeof prev.earthStatePreset)
                      )
                    }
                    className="w-full min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
                  >
                    {EARTH_STATE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} [{p.badge}]
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Seeded Procedural Planet Generator + Trait Locks */}
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-200">
                  Generador procedural por semilla
                </span>
                <button
                  type="button"
                  data-testid="planet-regenerate-seed-btn"
                  onClick={() => handleRegenerateSeed()}
                  className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold"
                >
                  <Shuffle className="w-3 h-3" aria-hidden="true" />
                  <span>Regenerar</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-slate-400">Semilla:</label>
                <input
                  type="number"
                  value={activeBody.procedural.seed}
                  onChange={(e) =>
                    setActiveBody((prev) => ({
                      ...prev,
                      procedural: { ...prev.procedural, seed: Number(e.target.value) || 1 },
                    }))
                  }
                  className="w-24 min-h-[30px] rounded border border-slate-700 bg-slate-900 px-2 font-mono text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => handleRegenerateSeed(activeBody.procedural.seed)}
                  className="min-h-[30px] px-2 rounded border border-slate-700 text-[11px] text-slate-300 hover:border-sky-500"
                >
                  Aplicar
                </button>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {(
                  [
                    ['colors', 'Colores'],
                    ['continents', 'Continentes'],
                    ['oceans', 'Océanos'],
                    ['craters', 'Cráteres'],
                    ['atmosphere', 'Atmósfera'],
                    ['clouds', 'Nubes'],
                    ['rings', 'Anillos'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setLocks((prev) => ({ ...prev, [k]: !prev[k] }))}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] border ${
                      locks[k]
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    {locks[k] ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                    <span>{lbl}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Surface Sliders & Colors */}
            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Primario</span>
                  <input
                    type="color"
                    value={activeBody.primaryColorHex}
                    onChange={(e) =>
                      setActiveBody((prev) => ({ ...prev, primaryColorHex: e.target.value }))
                    }
                    className="w-full h-8 rounded border border-slate-700 bg-slate-900 cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Secundario</span>
                  <input
                    type="color"
                    value={activeBody.secondaryColorHex}
                    onChange={(e) =>
                      setActiveBody((prev) => ({ ...prev, secondaryColorHex: e.target.value }))
                    }
                    className="w-full h-8 rounded border border-slate-700 bg-slate-900 cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Océano</span>
                  <input
                    type="color"
                    value={activeBody.ocean.colorHex}
                    onChange={(e) =>
                      setActiveBody((prev) => ({
                        ...prev,
                        ocean: { ...prev.ocean, colorHex: e.target.value },
                      }))
                    }
                    className="w-full h-8 rounded border border-slate-700 bg-slate-900 cursor-pointer"
                  />
                </label>
              </div>

              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Relieve / Montañas</span>
                  <span className="font-mono">{Math.round(activeBody.procedural.reliefIntensity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={activeBody.procedural.reliefIntensity}
                  onChange={(e) =>
                    setActiveBody((prev) => ({
                      ...prev,
                      procedural: { ...prev.procedural, reliefIntensity: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-sky-500"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Cráteres</span>
                  <span className="font-mono">{Math.round(activeBody.procedural.craterCount)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={2}
                  value={activeBody.procedural.craterCount}
                  onChange={(e) =>
                    setActiveBody((prev) => ({
                      ...prev,
                      procedural: { ...prev.procedural, craterCount: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-sky-500"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Cobertura de hielo</span>
                  <span className="font-mono">{Math.round(activeBody.procedural.iceCoverage * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.04}
                  value={activeBody.procedural.iceCoverage}
                  onChange={(e) =>
                    setActiveBody((prev) => ({
                      ...prev,
                      procedural: { ...prev.procedural, iceCoverage: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-sky-500"
                />
              </label>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-300">Océano visual (sin fluido 3D)</span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveBody((prev) => ({
                      ...prev,
                      ocean: { ...prev.ocean, enabled: !prev.ocean.enabled },
                    }))
                  }
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                    activeBody.ocean.enabled
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {activeBody.ocean.enabled ? 'Activo' : 'Seco'}
                </button>
              </div>
              {activeBody.ocean.enabled && (
                <label className="block">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Nivel oceánico visual</span>
                    <span className="font-mono">{Math.round(activeBody.ocean.level * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.95}
                    step={0.03}
                    value={activeBody.ocean.level}
                    onChange={(e) =>
                      setActiveBody((prev) => ({
                        ...prev,
                        ocean: { ...prev.ocean, level: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-sky-500"
                  />
                </label>
              )}
            </div>
          </div>
        );

      case 'atmosfera':
        return (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Preset atmosférico (8 perfiles)
              </label>
              <select
                value={activeBody.atmosphere.preset}
                onChange={(e) => {
                  const preset = e.target.value as AtmospherePresetId;
                  const cfg = ATMOSPHERE_PRESETS[preset];
                  setActiveBody((prev) => ({
                    ...prev,
                    atmosphere: {
                      enabled: cfg.enabled,
                      preset: cfg.preset,
                      colorHex: cfg.colorHex,
                      secondaryColorHex: cfg.secondaryColorHex,
                      density: cfg.density,
                      thickness: cfg.thickness,
                      glowIntensity: cfg.glowIntensity,
                      scatterIntensity: cfg.scatterIntensity,
                    },
                  }));
                }}
                className="w-full min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
              >
                {Object.values(ATMOSPHERE_PRESETS).map((p) => (
                  <option key={p.preset} value={p.preset}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {activeBody.atmosphere.enabled && (
              <div className="space-y-2">
                <label className="block">
                  <div className="flex justify-between text-[11px]">
                    <span>Densidad atmosférica</span>
                    <span className="font-mono">{Math.round(activeBody.atmosphere.density * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.04}
                    value={activeBody.atmosphere.density}
                    onChange={(e) =>
                      setActiveBody((prev) => ({
                        ...prev,
                        atmosphere: { ...prev.atmosphere, density: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-sky-500"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between text-[11px]">
                    <span>Grosor del halo</span>
                    <span className="font-mono">{Math.round(activeBody.atmosphere.thickness * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.025}
                    max={0.15}
                    step={0.005}
                    value={activeBody.atmosphere.thickness}
                    onChange={(e) =>
                      setActiveBody((prev) => ({
                        ...prev,
                        atmosphere: { ...prev.atmosphere, thickness: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-sky-500"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-[11px]">Color de dispersión</span>
                  <input
                    type="color"
                    value={activeBody.atmosphere.colorHex}
                    onChange={(e) =>
                      setActiveBody((prev) => ({
                        ...prev,
                        atmosphere: { ...prev.atmosphere, colorHex: e.target.value },
                      }))
                    }
                    className="w-12 h-7 rounded border border-slate-700 bg-slate-900"
                  />
                </label>
              </div>
            )}

            <div className="border-t border-slate-800 pt-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Capa independiente de nubes</span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveBody((prev) => ({
                      ...prev,
                      clouds: { ...prev.clouds, enabled: !prev.clouds.enabled },
                    }))
                  }
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                    activeBody.clouds.enabled ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {activeBody.clouds.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
              {activeBody.clouds.enabled && (
                <>
                  <label className="block">
                    <div className="flex justify-between text-[11px]">
                      <span>Cobertura nubosa</span>
                      <span className="font-mono">{Math.round(activeBody.clouds.coverage * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={0.95}
                      step={0.05}
                      value={activeBody.clouds.coverage}
                      onChange={(e) =>
                        setActiveBody((prev) => ({
                          ...prev,
                          clouds: { ...prev.clouds, coverage: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between text-[11px]">
                      <span>Opacidad</span>
                      <span className="font-mono">{Math.round(activeBody.clouds.opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={activeBody.clouds.opacity}
                      onChange={(e) =>
                        setActiveBody((prev) => ({
                          ...prev,
                          clouds: { ...prev.clouds, opacity: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between text-[11px]">
                      <span>Velocidad relativa independiente</span>
                      <span className="font-mono">{activeBody.clouds.relativeSpeedMultiplier.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={3.5}
                      step={0.05}
                      value={activeBody.clouds.relativeSpeedMultiplier}
                      onChange={(e) =>
                        setActiveBody((prev) => ({
                          ...prev,
                          clouds: { ...prev.clouds, relativeSpeedMultiplier: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-sky-500"
                    />
                  </label>
                </>
              )}
            </div>
          </div>
        );

      case 'movimiento':
        return (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="planet-stop-rotation-btn"
                onClick={() =>
                  setActiveBody((prev) => ({
                    ...prev,
                    rotationStopped: !prev.rotationStopped,
                  }))
                }
                className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold border ${
                  activeBody.rotationStopped
                    ? 'bg-amber-600 border-amber-400 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                {activeBody.rotationStopped ? 'Reanudar rotación' : 'Detener rotación'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveBody((prev) => ({
                    ...prev,
                    retrogradeRotation: !prev.retrogradeRotation,
                  }))
                }
                className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold border ${
                  activeBody.retrogradeRotation
                    ? 'bg-purple-600 border-purple-400 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                {activeBody.retrogradeRotation ? 'Sentido: Retrógrado' : 'Sentido: Prógrado'}
              </button>
            </div>

            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Inclinación axial</span>
                <span className="font-mono">{activeBody.axialTiltDeg.toFixed(2)}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={0.5}
                value={activeBody.axialTiltDeg}
                onChange={(e) =>
                  setActiveBody((prev) => ({ ...prev, axialTiltDeg: Number(e.target.value) }))
                }
                className="w-full accent-sky-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Período de rotación sideral</span>
                <span className="font-mono">{activeBody.rotationPeriodHours.toFixed(2)} h</span>
              </div>
              <input
                type="range"
                min={2}
                max={240}
                step={0.5}
                value={Math.min(240, activeBody.rotationPeriodHours)}
                onChange={(e) =>
                  setActiveBody((prev) => ({
                    ...prev,
                    rotationPeriodHours: Number(e.target.value),
                  }))
                }
                className="w-full accent-sky-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Multiplicador de giro visual</span>
                <span className="font-mono">{activeBody.rotationSpeedMultiplier.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={0.2}
                value={activeBody.rotationSpeedMultiplier}
                onChange={(e) =>
                  setActiveBody((prev) => ({
                    ...prev,
                    rotationSpeedMultiplier: Number(e.target.value),
                    rotationStopped: Number(e.target.value) === 0,
                  }))
                }
                className="w-full accent-sky-500"
              />
            </label>

            {/* Keplerian Orbit Parameters */}
            <div className="border-t border-slate-800 pt-2.5 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                Mecánica orbital kepleriana
              </p>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="rounded bg-slate-950 border border-slate-800 p-2">
                  <p className="text-[10px] text-slate-400 font-sans">Semieje mayor</p>
                  <p className="font-bold text-slate-100">
                    {formatAstronomicalDistance(activeBody.orbit.semiMajorAxisMeters)}
                  </p>
                </div>
                <div className="rounded bg-slate-950 border border-slate-800 p-2">
                  <p className="text-[10px] text-slate-400 font-sans">Excentricidad (e)</p>
                  <p className="font-bold text-slate-100">
                    {activeBody.orbit.eccentricity.toFixed(4)}
                  </p>
                </div>
              </div>
              <label className="block">
                <div className="flex justify-between text-[11px]">
                  <span>Excentricidad orbital</span>
                  <span className="font-mono">{activeBody.orbit.eccentricity.toFixed(3)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.65}
                  step={0.01}
                  value={activeBody.orbit.eccentricity}
                  onChange={(e) =>
                    setActiveBody((prev) => ({
                      ...prev,
                      orbit: { ...prev.orbit, eccentricity: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-sky-500"
                />
              </label>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                {ORBITAL_MODEL_DISCLOSURE} Detener la rotación nunca detiene la traslación ni elimina la gravedad.
              </p>
            </div>
          </div>
        );

      case 'gravedad':
        return (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <p className="text-[10px] font-sans text-slate-400">Gravedad superficial (g)</p>
                <p className="text-base font-bold text-emerald-400">
                  {effectiveSurfaceGravity.toFixed(2)}{' '}
                  <span className="text-[10px] text-slate-400">m/s²</span>
                </p>
                <p className="text-[10px] text-slate-400">
                  {(effectiveSurfaceGravity / 9.80665).toFixed(2)} g⊕
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <p className="text-[10px] font-sans text-slate-400">Velocidad de escape</p>
                <p className="text-base font-bold text-sky-400">
                  {(derivedPhysics.escapeVelocityMs / 1000).toFixed(2)}{' '}
                  <span className="text-[10px] text-slate-400">km/s</span>
                </p>
                <p className="text-[10px] text-slate-400">
                  Órbita baja: {(derivedPhysics.lowOrbitVelocityMs / 1000).toFixed(2)} km/s
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <p className="text-[10px] font-sans text-slate-400">Densidad media (ρ)</p>
                <p className="font-bold text-slate-100">
                  {Math.round(derivedPhysics.meanDensityKgM3).toLocaleString('es-ES')} kg/m³
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
                <p className="text-[10px] font-sans text-slate-400">Masa total (M)</p>
                <p className="font-bold text-slate-100 text-[11px]">
                  {formatMassKg(activeBody.massKg)}
                </p>
              </div>
            </div>

            {activeBody.cinematicGravityOverrideMs2 !== null && (
              <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                Modo cinematográfico activo: gravedad artística desacoplada de g = G·M/R².
              </div>
            )}

            {/* Coupled SI Sliders */}
            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Radio medio (R)</span>
                <span className="font-mono">
                  {formatAstronomicalDistance(activeBody.radiusMeters, 'km')}
                </span>
              </div>
              <input
                type="range"
                min={500_000}
                max={75_000_000}
                step={250_000}
                value={Math.min(75_000_000, Math.max(500_000, activeBody.radiusMeters))}
                onChange={(e) =>
                  setActiveBody((prev) =>
                    reconcilePhysicalParameters(
                      prev,
                      { field: 'radiusMeters', value: Number(e.target.value) },
                      simulationMode
                    )
                  )
                }
                className="w-full accent-emerald-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Densidad media (kg/m³)</span>
                <span className="font-mono">{Math.round(derivedPhysics.meanDensityKgM3)}</span>
              </div>
              <input
                type="range"
                min={500}
                max={12000}
                step={50}
                value={Math.min(12000, Math.max(500, Math.round(derivedPhysics.meanDensityKgM3)))}
                onChange={(e) =>
                  setActiveBody((prev) =>
                    reconcilePhysicalParameters(
                      prev,
                      { field: 'meanDensityKgM3', value: Number(e.target.value) },
                      simulationMode
                    )
                  )
                }
                className="w-full accent-emerald-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Gravedad superficial objetivo (m/s²)</span>
                <span className="font-mono">{effectiveSurfaceGravity.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={35}
                step={0.1}
                value={Math.min(35, Math.max(0.5, effectiveSurfaceGravity))}
                onChange={(e) =>
                  setActiveBody((prev) =>
                    reconcilePhysicalParameters(
                      prev,
                      { field: 'surfaceGravityMs2', value: Number(e.target.value) },
                      simulationMode
                    )
                  )
                }
                className="w-full accent-emerald-500"
              />
            </label>

            {/* Gravity Falloff SVG Curve (1/r^2) */}
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                Decaimiento gravitacional a(r) = G·M / r² (1R → 5R)
              </p>
              <svg viewBox="0 0 220 72" className="w-full h-16">
                <line x1="20" y1="60" x2="210" y2="60" stroke="#334155" strokeWidth="1" />
                <line x1="20" y1="8" x2="20" y2="60" stroke="#334155" strokeWidth="1" />
                <polyline
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2"
                  points={gravityCurve
                    .map((pt, i) => {
                      const x = 20 + (i / (gravityCurve.length - 1)) * 188;
                      const y = 60 - (pt.percentOfSurface / 100) * 50;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                <text x="22" y="16" fill="#94a3b8" fontSize="8">
                  100% (1R)
                </text>
                <text x="176" y="54" fill="#94a3b8" fontSize="8">
                  4% (5R)
                </text>
              </svg>
            </div>

            <button
              type="button"
              onClick={() =>
                setOverlays((prev) => ({ ...prev, showGravityVectors: !prev.showGravityVectors }))
              }
              className={`w-full min-h-[34px] rounded-lg text-xs font-semibold border ${
                overlays.showGravityVectors
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-200'
              }`}
            >
              {overlays.showGravityVectors
                ? 'Ocultar vectores de gravedad 3D'
                : 'Mostrar vectores de gravedad 3D'}
            </button>

            <ul className="space-y-1 text-[10px] text-slate-400 list-disc pl-3.5">
              {GRAVITY_MODEL_SIMPLIFICATIONS.slice(0, 2).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        );

      case 'satelites':
        return (
          <div className="space-y-3 text-xs">
            {/* Ring System */}
            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                Sistema de anillos planetarios
              </p>
              <select
                data-testid="ring-preset-select"
                value={activeBody.rings.preset}
                onChange={(e) => {
                  const preset = e.target.value as RingPresetId;
                  const cfg = RING_PRESETS[preset];
                  setActiveBody((prev) => ({
                    ...prev,
                    rings: {
                      enabled: cfg.enabled,
                      preset: cfg.preset,
                      innerRadiusMultiple: cfg.innerRadiusMultiple,
                      outerRadiusMultiple: cfg.outerRadiusMultiple,
                      tiltDeg: cfg.tiltDeg,
                      colorPrimaryHex: cfg.colorPrimaryHex,
                      colorSecondaryHex: cfg.colorSecondaryHex,
                      opacity: cfg.opacity,
                      bandCount: cfg.bandCount,
                      particleDensity: cfg.particleDensity,
                      isHypothetical: cfg.isHypothetical,
                    },
                  }));
                }}
                className="w-full min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
              >
                {Object.values(RING_PRESETS).map((r) => (
                  <option key={r.preset} value={r.preset}>
                    {r.label}
                  </option>
                ))}
              </select>

              {activeBody.rings.enabled && (
                <>
                  <label className="block">
                    <div className="flex justify-between text-[11px]">
                      <span>Opacidad de anillos</span>
                      <span className="font-mono">{Math.round(activeBody.rings.opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.04}
                      value={activeBody.rings.opacity}
                      onChange={(e) =>
                        setActiveBody((prev) => ({
                          ...prev,
                          rings: { ...prev.rings, opacity: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-amber-500"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between text-[11px]">
                      <span>Radio exterior</span>
                      <span className="font-mono">{activeBody.rings.outerRadiusMultiple.toFixed(2)} R</span>
                    </div>
                    <input
                      type="range"
                      min={1.6}
                      max={3.2}
                      step={0.05}
                      value={activeBody.rings.outerRadiusMultiple}
                      onChange={(e) =>
                        setActiveBody((prev) => ({
                          ...prev,
                          rings: { ...prev.rings, outerRadiusMultiple: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-amber-500"
                    />
                  </label>
                </>
              )}
            </div>

            {/* Moon Creator */}
            <div className="border-t border-slate-800 pt-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                  Creador de lunas ({activeBody.moons.length})
                </p>
                <button
                  type="button"
                  data-testid="add-moon-btn"
                  onClick={handleAddMoon}
                  className="inline-flex items-center gap-1 min-h-[28px] px-2 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Añadir luna</span>
                </button>
              </div>

              {activeBody.moons.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  Este cuerpo no tiene satélites activos. Pulsa «Añadir luna» para crear uno en órbita.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeBody.moons.map((m, idx) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-slate-800 bg-slate-950 p-2 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <input
                          type="text"
                          value={m.name}
                          onChange={(e) =>
                            setActiveBody((prev) => ({
                              ...prev,
                              moons: prev.moons.map((item, i) =>
                                i === idx ? { ...item, name: e.target.value } : item
                              ),
                            }))
                          }
                          className="bg-transparent font-semibold text-xs text-slate-100 w-32 focus:outline-none"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveBody((prev) => ({
                                ...prev,
                                moons: prev.moons.map((item, i) =>
                                  i === idx ? { ...item, tidallyLocked: !item.tidallyLocked } : item
                                ),
                              }))
                            }
                            className={`px-1.5 py-0.5 rounded text-[10px] border ${
                              m.tidallyLocked
                                ? 'bg-sky-600/30 border-sky-500 text-sky-200'
                                : 'bg-slate-900 border-slate-700 text-slate-400'
                            }`}
                          >
                            {m.tidallyLocked ? 'Acoplada' : 'Libre'}
                          </button>
                          <button
                            type="button"
                            aria-label={`Quitar ${m.name}`}
                            onClick={() =>
                              setActiveBody((prev) => ({
                                ...prev,
                                moons: prev.moons.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1 text-slate-400 hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <label className="block">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>Distancia orbital visual</span>
                          <span className="font-mono">{m.visualOrbitRadiusMultiple.toFixed(2)} R</span>
                        </div>
                        <input
                          type="range"
                          min={1.7}
                          max={6.0}
                          step={0.1}
                          value={m.visualOrbitRadiusMultiple}
                          onChange={(e) =>
                            setActiveBody((prev) => ({
                              ...prev,
                              moons: prev.moons.map((item, i) =>
                                i === idx
                                  ? { ...item, visualOrbitRadiusMultiple: Number(e.target.value) }
                                  : item
                              ),
                            }))
                          }
                          className="w-full accent-sky-500"
                        />
                      </label>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );

      case 'iluminacion':
        return (
          <div className="space-y-3 text-xs">
            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Ángulo solar (Azimut)</span>
                <span className="font-mono">{Math.round(lighting.sunAzimuthDeg)}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={2}
                value={lighting.sunAzimuthDeg}
                onChange={(e) =>
                  setLighting((prev) => ({ ...prev, sunAzimuthDeg: Number(e.target.value) }))
                }
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Declinación solar</span>
                <span className="font-mono">{Math.round(lighting.sunDeclinationDeg)}°</span>
              </div>
              <input
                type="range"
                min={-35}
                max={35}
                step={1}
                value={lighting.sunDeclinationDeg}
                onChange={(e) =>
                  setLighting((prev) => ({ ...prev, sunDeclinationDeg: Number(e.target.value) }))
                }
                className="w-full accent-amber-500"
              />
            </label>

            {/* Day & Night Controller + Terrestrial Adapter Readout */}
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                Controlador de Día y Noche (Adaptador terrestre)
              </p>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(DAY_NIGHT_PRESET_HOURS) as DayNightPhaseId[]).map((phase) => (
                  <button
                    key={phase}
                    type="button"
                    onClick={() => {
                      const hour = DAY_NIGHT_PRESET_HOURS[phase];
                      const az = ((hour - 6) / 24) * 360;
                      setLighting((prev) => ({
                        ...prev,
                        localSolarHour: hour,
                        dayNightPhasePreset: phase,
                        sunAzimuthDeg: (az + 360) % 360,
                      }));
                    }}
                    className={`px-2 py-1 rounded text-[10px] font-semibold capitalize border ${
                      lighting.dayNightPhasePreset === phase
                        ? 'bg-amber-600 border-amber-400 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    {phase}
                  </button>
                ))}
              </div>
              <div className="text-[11px] space-y-0.5 font-mono text-slate-300">
                <p>
                  Fase: <span className="text-amber-300 font-sans font-semibold">{localSolarState.phaseLabel}</span> · Elevación {localSolarState.solarElevationDeg.toFixed(1)}°
                </p>
                <p className="font-sans text-[11px] text-sky-300">{localSolarState.seasonLabel}</p>
              </div>
              <label className="block">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Día orbital del año (Estaciones por inclinación)</span>
                  <span className="font-mono">Día {Math.round(lighting.orbitalDayOfYear)}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={365}
                  step={1}
                  value={lighting.orbitalDayOfYear}
                  onChange={(e) => {
                    const day = Number(e.target.value);
                    const nextSolar = computeLocalSolarState({
                      latitudeDeg: lighting.localLatitudeDeg,
                      longitudeDeg: lighting.localLongitudeDeg,
                      localSolarHour: lighting.localSolarHour,
                      axialTiltDeg: activeBody.axialTiltDeg,
                      orbitalDayOfYear: day,
                    });
                    setLighting((prev) => ({
                      ...prev,
                      orbitalDayOfYear: day,
                      sunDeclinationDeg: nextSolar.solarDeclinationDeg,
                    }));
                  }}
                  className="w-full accent-sky-500"
                />
              </label>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                {localSolarState.seasonExplanation}
              </p>
            </div>

            {/* Space Environment */}
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Entorno espacial (8 fondos procedurales)
              </label>
              <select
                value={spaceEnvironment}
                onChange={(e) => setSpaceEnvironment(e.target.value as SpaceEnvironmentPresetId)}
                className="w-full min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
              >
                {SPACE_ENVIRONMENT_PRESETS.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        );

      case 'interior':
        return (
          <div className="space-y-3 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-orange-400">
              Planetary Interior Studio
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['cerrado', 'Planeta completo'],
                  ['corte_cuna', 'Corte en cuña'],
                  ['hemisferio', 'Hemisferio'],
                  ['separado', 'Capas separadas'],
                ] as [InteriorViewMode, string][]
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`interior-mode-${m}`}
                  onClick={() => {
                    setActiveBody((prev) => ({
                      ...prev,
                      interior: {
                        ...prev.interior,
                        mode: m,
                        separationAmount: m === 'separado' ? Math.max(0.45, prev.interior.separationAmount) : prev.interior.separationAmount,
                      },
                    }));
                    if (m !== 'cerrado') {
                      setCameraPreset('corte_transversal');
                      setCameraRequestNonce((n) => n + 1);
                    }
                  }}
                  className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold border ${
                    activeBody.interior.mode === m
                      ? 'bg-orange-600 border-orange-400 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeBody.interior.mode === 'corte_cuna' && (
              <label className="block">
                <div className="flex justify-between text-[11px]">
                  <span>Ángulo del corte transversal</span>
                  <span className="font-mono">{Math.round(activeBody.interior.cutAngleDeg)}°</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={175}
                  step={5}
                  value={activeBody.interior.cutAngleDeg}
                  onChange={(e) =>
                    setActiveBody((prev) => ({
                      ...prev,
                      interior: { ...prev.interior, cutAngleDeg: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-orange-500"
                />
              </label>
            )}

            {activeBody.interior.mode === 'separado' && (
              <label className="block">
                <div className="flex justify-between text-[11px]">
                  <span>Separación de capas</span>
                  <span className="font-mono">{Math.round(activeBody.interior.separationAmount * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={activeBody.interior.separationAmount}
                  onChange={(e) =>
                    setActiveBody((prev) => ({
                      ...prev,
                      interior: { ...prev.interior, separationAmount: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-orange-500"
                />
              </label>
            )}

            {/* Layer Legend */}
            <div className="space-y-1.5">
              {activeBody.interior.layers.map((layer) => (
                <div
                  key={layer.id}
                  className="rounded-lg border border-slate-800 bg-slate-950 p-2 space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: layer.colorHex }}
                      />
                      {layer.name}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      ~{layer.thicknessKm.toLocaleString('es-ES')} km
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-snug">
                    {layer.stateDescription}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500">
                    {layer.temperatureK} · {layer.composition}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              {activeBody.interior.scientificNote}
            </p>
          </div>
        );

      case 'experimentos':
        return (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                What If Scenario Builder (8 experimentos)
              </p>
              {whatIfId !== 'ninguno' && (
                <button
                  type="button"
                  onClick={() => applyWhatIf('ninguno')}
                  className="text-[10px] text-slate-400 hover:text-white underline"
                >
                  Desactivar
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              {WHAT_IF_SCENARIOS.map((sc) => {
                const active = whatIfId === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    data-testid={`whatif-${sc.id}`}
                    onClick={() => applyWhatIf(sc.id)}
                    className={`w-full text-left rounded-lg border p-2 transition-colors ${
                      active
                        ? 'bg-amber-600/25 border-amber-400 text-amber-100'
                        : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[11px]">{sc.title}</span>
                      <span
                        className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded shrink-0 ${
                          sc.plausibility === 'plausible'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {sc.plausibility === 'plausible' ? 'Plausible' : 'Hipotético'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeWhatIf && (
              <div className="rounded-lg border border-amber-500/40 bg-slate-950 p-2.5 space-y-2">
                <p className="text-[11px] font-bold text-amber-300">{activeWhatIf.title}</p>
                <p className="text-[11px] text-slate-200 leading-relaxed">{activeWhatIf.summary}</p>
                <div className="space-y-1">
                  <div className="flex justify-between font-mono text-[10px] text-slate-400">
                    <span>Progreso del evento</span>
                    <span>{Math.round(liveTelemetry.whatIfProgress * 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${Math.round(liveTelemetry.whatIfProgress * 100)}%` }}
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed border-t border-slate-800 pt-1.5">
                  {activeWhatIf.scientificDisclosure}
                </p>
              </div>
            )}

            {/* Inertia Tangential Velocity Table by Latitude */}
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                  Velocidad tangencial por latitud v(φ) = ω·R·cos φ
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1 font-mono text-[10px]">
                {[0, 30, 45, 60, 75, 90].map((lat) => {
                  const v = computeTangentialVelocityAtLatitude(
                    activeBody.rotationPeriodHours,
                    activeBody.equatorialRadiusMeters,
                    lat,
                    false
                  );
                  return (
                    <div key={lat} className="rounded bg-slate-900 px-1.5 py-1">
                      <span className="text-slate-400">{lat}°: </span>
                      <span className="text-amber-300 font-semibold">
                        {Math.round(v.speedKmh).toLocaleString('es-ES')}
                      </span>
                      <span className="text-slate-500"> km/h</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );

      case 'exportacion':
        return (
          <div className="space-y-3 text-xs">
            <div className="space-y-1.5">
              <button
                type="button"
                data-testid="planet-export-glb-btn"
                onClick={handleExportGlb}
                className="w-full min-h-[38px] px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Exportar modelo 3D (.glb)</span>
              </button>
              <button
                type="button"
                data-testid="planet-capture-png-btn"
                onClick={handleCapturePng}
                className="w-full min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold inline-flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Capturar imagen (.png)</span>
              </button>
              <button
                type="button"
                data-testid="planet-export-json-btn"
                onClick={handleExportProjectJson}
                className="w-full min-h-[36px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:border-sky-500 text-slate-100 font-semibold inline-flex items-center justify-center gap-2"
              >
                <FileJson className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Guardar proyecto (.pedroPlanet.json)</span>
              </button>
              <button
                type="button"
                data-testid="planet-export-anima-btn"
                onClick={handleExportAnimaSidecar}
                className="w-full min-h-[36px] px-3 rounded-lg border border-orange-500/50 bg-orange-600/20 hover:bg-orange-600/30 text-orange-200 font-semibold inline-flex items-center justify-center gap-2"
              >
                <Package className="w-4 h-4" aria-hidden="true" />
                <span>Exportar paquete ANIMA 3D Studio</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="w-full min-h-[34px] px-3 rounded-lg border border-slate-700 bg-slate-950 hover:border-slate-500 text-slate-300 font-semibold inline-flex items-center justify-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Importar .pedroPlanet.json</span>
              </button>
            </div>

            {/* Quality Profile */}
            <div className="border-t border-slate-800 pt-2.5 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Perfil de rendimiento (iPhone 11 / Escritorio)
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['mobile', 'Móvil'],
                    ['balanced', 'Equilibrado'],
                    ['cinematic', 'Cine'],
                  ] as const
                ).map(([q, lbl]) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQualityProfile(q)}
                    className={`min-h-[32px] rounded-md text-[11px] font-semibold border ${
                      qualityProfile === q
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                GLB conserva geometría, texturas PBR horneadas, nubes y anillos. Shaders atmosféricos, órbitas keplerianas y línea de tiempo What If se transfieren en el sidecar ANIMA JSON.
              </p>
            </div>
          </div>
        );
    }
  };

  const renderAccordionStack = () => (
    <div className="divide-y divide-slate-800/90">
      {INSPECTOR_AREAS.map((area) => {
        const expanded = openArea === area.id;
        return (
          <div key={area.id}>
            <button
              type="button"
              data-testid={`planet-area-${area.id}`}
              aria-expanded={expanded}
              onClick={() => setOpenArea(area.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors ${
                expanded
                  ? 'bg-slate-900 text-white'
                  : 'bg-[#0b101b] text-slate-300 hover:bg-slate-900/70'
              }`}
            >
              <span className="inline-flex items-center gap-2 text-xs font-semibold">
                <span className="font-mono text-[10px] text-sky-400">{area.num}</span>
                <span>{area.label}</span>
              </span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              )}
            </button>
            {expanded && (
              <div className="px-3 py-3 bg-[#090d17]">{renderInspectorSectionContent(area.id)}</div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      data-testid="planet-studio-workspace"
      className="relative w-full h-full bg-[#040710] text-slate-100 overflow-hidden"
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".json,.pedroPlanet.json,application/json"
        onChange={handleImportPlanetFile}
        className="sr-only"
      />

      {/* Full-bleed 3D Planetary Viewport (Zero backdrop-filter over canvas!) */}
      <div className="absolute inset-0">
        <PlanetStudioViewport
          ref={viewportRef}
          activeBody={activeBody}
          comparisonBodyId={comparisonBodyId}
          stageMode={stageMode}
          scaleMode={scaleMode}
          spaceEnvironment={spaceEnvironment}
          cameraPreset={cameraPreset}
          cameraRequestNonce={cameraRequestNonce}
          lighting={lighting}
          overlays={overlays}
          whatIfId={whatIfId}
          qualityProfile={qualityProfile}
          isPlaying={isPlaying}
          timeWarp={timeWarp}
          simTimeSec={simTimeSec}
          onSimTimeTick={setSimTimeSec}
          onTelemetryUpdate={setLiveTelemetry}
        />
      </div>

      {/* Top Precision Telemetry & Demo Strip (positioned neatly below Taller/Studio header) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="pointer-events-auto fixed inset-x-0 top-[calc(5.85rem+env(safe-area-inset-top))] z-20 px-2.5 sm:px-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0b101b] px-2.5 py-1.5">
          {/* Active Body & Physical Mode Readout */}
          <div className="flex items-center gap-2 min-w-0">
            <Globe2 className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white truncate max-w-[140px] sm:max-w-none">
                  Planet Studio · {activeBody.name}
                </span>
                <span className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
                  {ASTRONOMICAL_SCALE_MODES[scaleMode].badge}
                </span>
                {activeBody.isHypothetical && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    HIPOTÉTICO
                  </span>
                )}
              </div>
              <p className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                g = {liveTelemetry.effectiveGravityMs2.toFixed(2)} m/s² · R ={' '}
                {formatAstronomicalDistance(activeBody.radiusMeters, 'km')} · v_eq ={' '}
                {Math.round(derivedPhysics.equatorialTangentialSpeedKmh).toLocaleString('es-ES')} km/h
              </p>
            </div>
          </div>

          {/* Mode & Scale Selectors + Quick Demos */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 shrink-0">
              <button
                type="button"
                data-testid="planet-mode-cientifico"
                onClick={() => {
                  setSimulationMode('cientifico');
                  setActiveBody((prev) => ({ ...prev, cinematicGravityOverrideMs2: null }));
                }}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold ${
                  simulationMode === 'cientifico'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Científico
              </button>
              <button
                type="button"
                data-testid="planet-mode-cinematografico"
                onClick={() => setSimulationMode('cinematografico')}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold ${
                  simulationMode === 'cinematografico'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Cinematográfico
              </button>
            </div>

            <select
              aria-label="Modo de escala astronómica"
              data-testid="planet-scale-select"
              value={scaleMode}
              onChange={(e) => setScaleMode(e.target.value as AstronomicalScaleMode)}
              className="min-h-[28px] rounded-lg border border-slate-700 bg-slate-950 px-2 text-[11px] font-semibold text-slate-200 shrink-0"
            >
              <option value="educativa">Escala: Educativa</option>
              <option value="cientifica">Escala: Científica</option>
              <option value="cinematografica">Escala: Cine</option>
            </select>

            <div className="hidden lg:flex items-center gap-1 shrink-0">
              {PLANET_STUDIO_DEMOS.map((demo) => {
                const isActive = activeDemoId === demo.id;
                return (
                  <button
                    key={demo.id}
                    type="button"
                    data-testid={`planet-demo-btn-${demo.id}`}
                    title={`${demo.code}: ${demo.title}`}
                    onClick={() => applyDemo(demo.id)}
                    className={`min-h-[28px] px-2 rounded-md text-[10px] font-semibold border whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-orange-600 border-orange-400 text-white'
                        : demo.isPriorityDemo
                          ? 'bg-amber-950/70 border-amber-500/60 text-amber-200 hover:bg-amber-900'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {demo.code.replace('DEMO ', 'D')} · {demo.title.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Status Toast */}
      {statusToast && (
        <div
          role="status"
          className="fixed right-4 top-[calc(9.5rem+env(safe-area-inset-top))] z-40 rounded-lg border border-emerald-500/50 bg-[#0b101b] px-3 py-2 text-xs font-medium text-emerald-300"
        >
          {statusToast}
        </div>
      )}

      {/* Desktop Collapsible Left Inspector Dock (10 Organized Areas) */}
      {isDesktop && (
        <aside
          data-testid="planet-desktop-dock"
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className={`pointer-events-auto fixed left-3 top-[calc(9.5rem+env(safe-area-inset-top))] bottom-16 z-20 flex transition-all ${
            desktopDockOpen ? 'w-[332px]' : 'w-11'
          }`}
        >
          {desktopDockOpen ? (
            <div className="flex flex-col w-full h-full rounded-xl border border-slate-800 bg-[#0b101b] overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-[#0d1322] shrink-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200">
                  Inspector Planet Studio
                </span>
                <button
                  type="button"
                  aria-label="Colapsar inspector"
                  onClick={() => setDesktopDockOpen(false)}
                  className="p-1 rounded hover:bg-slate-800 text-slate-400"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain">
                {renderAccordionStack()}
              </div>
            </div>
          ) : (
            <button
              type="button"
              aria-label="Expandir inspector Planet Studio"
              onClick={() => setDesktopDockOpen(true)}
              className="h-11 w-11 rounded-xl border border-slate-800 bg-[#0b101b] hover:border-sky-500 inline-flex items-center justify-center text-sky-400"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </aside>
      )}

      {/* Right Floating Live Info Card for Demo 08 / Interior / Eclipse */}
      {isDesktop && (activeWhatIf || activeBody.interior.mode !== 'cerrado' || stageMode === 'eclipse_solar' || stageMode === 'eclipse_lunar') && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed right-3 top-[calc(9.5rem+env(safe-area-inset-top))] z-20 w-72 rounded-xl border border-slate-800 bg-[#0b101b] p-3 space-y-1.5 text-xs"
        >
          {activeWhatIf ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-300 inline-flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                  {activeWhatIf.title}
                </span>
                <span className="font-mono text-[10px] text-amber-400">
                  {Math.round(liveTelemetry.whatIfProgress * 100)}%
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">{activeWhatIf.summary}</p>
              <div className="grid grid-cols-2 gap-1.5 pt-1 font-mono text-[10px]">
                <div className="rounded bg-slate-950 border border-slate-800 px-2 py-1">
                  <span className="text-slate-400 block font-sans">Rotación corteza</span>
                  <span className="text-white font-bold">
                    {(liveTelemetry.effectiveRotationMultiplier * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="rounded bg-slate-950 border border-slate-800 px-2 py-1">
                  <span className="text-slate-400 block font-sans">Gravedad activa</span>
                  <span className="text-emerald-400 font-bold">
                    {liveTelemetry.effectiveGravityMs2.toFixed(2)} m/s²
                  </span>
                </div>
              </div>
            </>
          ) : activeBody.interior.mode !== 'cerrado' ? (
            <>
              <p className="font-bold text-orange-300 inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                Corte interior · {activeBody.name}
              </p>
              <div className="space-y-1">
                {activeBody.interior.layers.map((l) => (
                  <div key={l.id} className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-slate-200">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: l.colorHex }}
                      />
                      {l.name}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{l.thicknessKm} km</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="font-bold text-sky-300 inline-flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                {stageMode === 'eclipse_solar' ? 'Eclipse Solar (Sol → Luna → Tierra)' : 'Eclipse Lunar (Sol → Tierra → Luna)'}
              </p>
              <p className="text-[11px] text-slate-300 leading-snug">
                Escala educativa de alineación en sicigia con cono de umbra proyectado.
              </p>
            </>
          )}
        </div>
      )}

      {/* Bottom Time Transport, Overlays & 13 Camera Presets Bar */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className={`pointer-events-auto fixed left-2 right-2 sm:left-3 sm:right-3 z-20 ${
          isDesktop ? 'bottom-3' : 'bottom-[calc(3.85rem+env(safe-area-inset-bottom))]'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-1.5 rounded-xl border border-slate-800 bg-[#0b101b] px-2 py-1.5 ${
            isDesktop ? 'flex-wrap' : 'flex-nowrap overflow-x-auto no-scrollbar'
          }`}
        >
          {/* Playback Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-label="Retroceder paso"
              onClick={() => setSimTimeSec((t) => Math.max(0, t - 0.5))}
              className="min-h-[32px] min-w-[30px] inline-flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200"
            >
              <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="planet-play-pause-btn"
              aria-label={isPlaying ? 'Pausar simulación' : 'Reproducir simulación'}
              onClick={() => setIsPlaying((v) => !v)}
              className="min-h-[32px] px-2.5 inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isPlaying ? 'Pausar' : 'Play'}</span>
            </button>
            <button
              type="button"
              aria-label="Avanzar paso"
              onClick={() => setSimTimeSec((t) => t + 0.5)}
              className="min-h-[32px] min-w-[30px] inline-flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200"
            >
              <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Reiniciar tiempo"
              onClick={() => setSimTimeSec(0)}
              className="min-h-[32px] min-w-[30px] hidden sm:inline-flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <select
              aria-label="Aceleración temporal"
              value={timeWarp}
              onChange={(e) => setTimeWarp(Number(e.target.value))}
              className="min-h-[32px] rounded-lg border border-slate-700 bg-slate-950 px-1.5 font-mono text-[11px] text-slate-200"
            >
              <option value={0.25}>0.25×</option>
              <option value={1}>1×</option>
              <option value={4}>4×</option>
              <option value={12}>12×</option>
              <option value={48}>48×</option>
            </select>

            <span className="hidden md:inline-block font-mono tabular-nums text-[11px] text-slate-400 px-1.5">
              t = {simTimeSec.toFixed(1)}s
            </span>
          </div>

          {/* Quick Overlay Toggles */}
          <div className="flex items-center gap-1 shrink-0">
            {(
              [
                ['showAxis', 'Eje', Compass],
                ['showOrbits', 'Órbitas', Orbit],
                ['showGravityVectors', 'Gravedad', Eye],
                ['showInertiaVectors', 'Inercia', Sparkles],
              ] as const
            ).map(([key, label, Icon]) => {
              const on = overlays[key];
              return (
                <button
                  key={key}
                  type="button"
                  data-testid={`overlay-toggle-${key}`}
                  onClick={() => setOverlays((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className={`min-h-[30px] px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border shrink-0 ${
                    on
                      ? 'bg-sky-600/30 border-sky-400 text-sky-100'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3 h-3" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* 13 Planetary Camera Presets + Mobile Inspector Trigger */}
          <div className="flex items-center gap-1.5 shrink-0">
            <select
              aria-label="Cámara planetaria"
              data-testid="planet-camera-select"
              value={cameraPreset}
              onChange={(e) => {
                const nextCam = e.target.value as PlanetaryCameraPresetId;
                setCameraPreset(nextCam);
                setCameraRequestNonce((n) => n + 1);
              }}
              className="min-h-[32px] rounded-lg border border-slate-700 bg-slate-950 px-2 text-[11px] font-semibold text-slate-100 max-w-[140px] sm:max-w-[165px]"
            >
              {PLANETARY_CAMERA_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  Cámara: {c.label}
                </option>
              ))}
            </select>

            {!isDesktop && (
              <button
                type="button"
                data-testid="planet-mobile-sheet-toggle"
                onClick={cycleMobileSheet}
                className="min-h-[32px] px-2.5 rounded-lg bg-orange-600 text-white text-[11px] font-semibold shrink-0"
              >
                {mobileSheetState === 'closed' ? 'Panel' : 'Tamaño'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile 4-State Bottom Sheet (iPhone 11 responsive: closed | compact | medium | expanded) */}
      {!isDesktop && mobileSheetState !== 'closed' && (
        <div
          data-testid="planet-mobile-sheet"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className={`pointer-events-auto fixed inset-x-2 bottom-[calc(7.35rem+env(safe-area-inset-bottom))] z-30 rounded-2xl border border-slate-700 bg-[#0b101b] flex flex-col overflow-hidden transition-all ${
            mobileSheetState === 'compact'
              ? 'max-h-[24vh]'
              : mobileSheetState === 'medium'
                ? 'max-h-[45vh]'
                : 'max-h-[68vh]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-[#0e1526] shrink-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="text-[11px] font-bold text-white shrink-0">Planet Studio</span>
              <select
                aria-label="Demostraciones rápidas Planet Studio"
                value={activeDemoId ?? ''}
                onChange={(e) => {
                  if (e.target.value) applyDemo(e.target.value as PlanetDemoId);
                }}
                className="min-h-[28px] min-w-0 max-w-[148px] truncate rounded border border-slate-700 bg-slate-950 px-1.5 text-[11px] text-amber-300"
              >
                <option value="">Demos (01–08)…</option>
                {PLANET_STUDIO_DEMOS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code}: {d.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={cycleMobileSheet}
                className="px-2 py-1 rounded bg-slate-800 text-[10px] font-semibold text-slate-200"
              >
                Tamaño
              </button>
              <button
                type="button"
                onClick={() => setMobileSheetState('closed')}
                className="px-2 py-1 rounded bg-slate-800 text-[10px] font-semibold text-slate-400"
              >
                Cerrar
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain">{renderAccordionStack()}</div>
        </div>
      )}
    </div>
  );
}
