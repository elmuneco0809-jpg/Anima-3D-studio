import { useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Feather,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  AlertTriangle,
  Crosshair,
} from 'lucide-react';
import {
  BIRD_FLIGHT_AUTONOMOUS_LIST,
  BIRD_FLIGHT_DEMOS,
  BIRD_FLIGHT_ENVIRONMENTS,
  BIRD_FLIGHT_LOCOMOTION_LABELS,
  BIRD_FLIGHT_MANEUVERS,
  BIRD_FLIGHT_STATE_LABELS,
  BIRD_FLIGHT_SURFACE_LABELS,
  BIRD_SPECIES_CATALOG,
  getEffectiveFlightLimits,
  type BirdAgeStage,
  type BirdConfig,
  type BirdFlightAutonomousMode,
  type BirdFlightConfig,
  type BirdFlightDemoId,
  type BirdFlightEnvironmentId,
  type BirdFlightLocomotionMode,
  type BirdFlightManeuverId,
  type BirdFlightState,
  type BirdFlightSurfaceType,
  type BirdFlightWaypoint,
  type BirdSpeciesId,
} from '../../assets/birds';

export type FlightCameraMode = 'follow' | 'free';
export type FlightLabTabId = 'demos' | 'maniobras' | 'trayectoria' | 'autonomo' | 'anima';

export interface FlightLiveTelemetry {
  state: BirdFlightState;
  timeSec: number;
  durationSec: number;
  altitudeM: number;
  speedMps: number;
  landingValid: boolean;
  landingReason?: string;
  avoidedObstacleCount: number;
}

export interface FlightLabDockProps {
  config: BirdFlightConfig;
  activeDemoId: BirdFlightDemoId | null;
  customBirds: readonly BirdConfig[];
  savedFlights: readonly BirdFlightConfig[];
  playing: boolean;
  slowMoScale: 1 | 0.5 | 0.25;
  cameraMode: FlightCameraMode;
  showTrajectory: boolean;
  showJoints: boolean;
  selectedWaypointId: string | null;
  telemetry: FlightLiveTelemetry;
  statusBanner: { type: 'success' | 'error'; text: string } | null;
  onSelectDemo: (demoId: BirdFlightDemoId) => void;
  onSelectBirdSource: (birdId: string, species: BirdSpeciesId, ageStage: BirdAgeStage) => void;
  onChangeEnvironment: (env: BirdFlightEnvironmentId) => void;
  onApplyManeuver: (maneuver: BirdFlightManeuverId) => void;
  onUpdateConfig: (updater: (prev: BirdFlightConfig) => BirdFlightConfig) => void;
  onTogglePlaying: () => void;
  onResetPlayback: () => void;
  onSeekTime: (timeSec: number) => void;
  onChangeSlowMo: (scale: 1 | 0.5 | 0.25) => void;
  onChangeCameraMode: (mode: FlightCameraMode) => void;
  onToggleShowTrajectory: () => void;
  onToggleShowJoints: () => void;
  onSelectWaypoint: (id: string | null) => void;
  onTriggerThreat: () => void;
  onSaveFlight: () => void;
  onLoadSavedFlight: (id: string) => void;
  onDuplicateSavedFlight: (id: string) => void;
  onDeleteSavedFlight: (id: string) => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
}

const FLIGHT_TABS: readonly { id: FlightLabTabId; label: string }[] = [
  { id: 'demos', label: 'Demos (6)' },
  { id: 'maniobras', label: 'Maniobras' },
  { id: 'trayectoria', label: 'Trayectoria' },
  { id: 'autonomo', label: 'Autónomo' },
  { id: 'anima', label: 'ANIMA' },
];

const SURFACE_OPTIONS: readonly BirdFlightSurfaceType[] = [
  'suelo',
  'rama',
  'percha',
  'roca',
  'tejado',
  'mueble',
  'agua_anclaje',
];

const LOCOMOTION_OPTIONS: readonly BirdFlightLocomotionMode[] = [
  'auto',
  'vuelo_activo',
  'planeo',
  'estacionario',
  'salto_asistido',
  'lateral',
  'reversa',
];

export default function FlightLabDock({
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
  onSelectDemo,
  onSelectBirdSource,
  onChangeEnvironment,
  onApplyManeuver,
  onUpdateConfig,
  onTogglePlaying,
  onResetPlayback,
  onSeekTime,
  onChangeSlowMo,
  onChangeCameraMode,
  onToggleShowTrajectory,
  onToggleShowJoints,
  onSelectWaypoint,
  onTriggerThreat,
  onSaveFlight,
  onLoadSavedFlight,
  onDuplicateSavedFlight,
  onDeleteSavedFlight,
  onExportJson,
  onImportJsonFile,
}: FlightLabDockProps) {
  const [activeTab, setActiveTab] = useState<FlightLabTabId>('demos');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const limits = getEffectiveFlightLimits(config.species, config.ageStage);
  const activeWp: BirdFlightWaypoint | null =
    config.waypoints.find((w) => w.id === selectedWaypointId) ?? config.waypoints[0] ?? null;

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImportJsonFile(file);
    e.target.value = '';
  };

  const handleBirdSelectChange = (value: string) => {
    const custom = customBirds.find((b) => b.id === value);
    if (custom) {
      onSelectBirdSource(custom.id, custom.species, custom.ageStage);
      return;
    }
    const spId = value.replace(/^species:/, '') as BirdSpeciesId;
    onSelectBirdSource(`species:${spId}`, spId, config.ageStage);
  };

  const updateActiveWaypoint = (patch: Partial<BirdFlightWaypoint>) => {
    if (!activeWp) return;
    onUpdateConfig((prev) => {
      const nextWps = prev.waypoints.map((w) => (w.id === activeWp.id ? { ...w, ...patch } : w));
      return {
        ...prev,
        waypoints: nextWps,
        takeoffPoint: [...nextWps[0].position],
        landingPoint: [...nextWps[nextWps.length - 1].position],
      };
    });
  };

  const handleAddWaypoint = () => {
    onUpdateConfig((prev) => {
      const last = prev.waypoints[prev.waypoints.length - 1];
      const nextIdx = prev.waypoints.length + 1;
      const newWp: BirdFlightWaypoint = {
        id: `wp-${Date.now().toString(36)}`,
        label: `Punto ${nextIdx}`,
        position: last
          ? [
              Number((last.position[0] + 1.4).toFixed(2)),
              Number(Math.min(limits.maxAltitude, Math.max(0.8, last.position[1] + 0.4)).toFixed(2)),
              Number((last.position[2] - 0.8).toFixed(2)),
            ]
          : [0, 2.0, 0],
        segmentSpeed: limits.cruiseSpeed,
        locomotion: 'auto',
        holdSec: 0,
      };
      onSelectWaypoint(newWp.id);
      const nextWps = [...prev.waypoints, newWp];
      return {
        ...prev,
        waypoints: nextWps,
        landingPoint: [...newWp.position],
      };
    });
  };

  const handleRemoveWaypoint = (id: string) => {
    if (config.waypoints.length <= 2) return;
    onUpdateConfig((prev) => {
      const nextWps = prev.waypoints.filter((w) => w.id !== id);
      if (selectedWaypointId === id) onSelectWaypoint(nextWps[0]?.id ?? null);
      return {
        ...prev,
        waypoints: nextWps,
        takeoffPoint: [...nextWps[0].position],
        landingPoint: [...nextWps[nextWps.length - 1].position],
      };
    });
  };

  return (
    <div className="flex flex-col gap-2 text-slate-900 select-none" data-testid="flight-lab-dock">
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-label="Importar archivo JSON de vuelo"
        onChange={handleImportChange}
      />

      {/* Row 1: Bird selector, Playback, Slow-Mo, Camera Mode, Overlays */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded-xl border border-slate-200">
            <Feather className="w-3.5 h-3.5 text-orange-600 shrink-0" />
            <label htmlFor="flight-bird-select" className="sr-only">
              Seleccionar ave
            </label>
            <select
              id="flight-bird-select"
              data-testid="flight-bird-select"
              value={config.birdId}
              onChange={(e) => handleBirdSelectChange(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none max-w-[150px]"
            >
              {customBirds.length > 0 && (
                <optgroup label="Mis aves guardadas">
                  {customBirds.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Especies (15)">
                {BIRD_SPECIES_CATALOG.map((sp) => (
                  <option key={sp.id} value={`species:${sp.id}`}>
                    {sp.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <button
            type="button"
            data-testid="flight-play-btn"
            onClick={onTogglePlaying}
            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors"
            aria-label={playing ? 'Pausar vuelo' : 'Reproducir vuelo'}
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pausar' : 'Volar'}</span>
          </button>

          <button
            type="button"
            data-testid="flight-reset-btn"
            onClick={onResetPlayback}
            className="inline-flex items-center gap-1 min-h-[34px] px-2 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200"
            title="Reiniciar secuencia de vuelo"
            aria-label="Reiniciar vuelo"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Slow-motion selector */}
          <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200" role="group" aria-label="Velocidad de reproducción">
            {([1, 0.5, 0.25] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                data-testid={`flight-slowmo-${sc}`}
                aria-pressed={slowMoScale === sc}
                onClick={() => onChangeSlowMo(sc)}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  slowMoScale === sc
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {sc === 1 ? '1x' : sc === 0.5 ? '0.5x' : '0.25x'}
              </button>
            ))}
          </div>
        </div>

        {/* Right controls: Camera Mode + Trajectory + Joints */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200" role="group" aria-label="Modo de cámara de vuelo">
            <button
              type="button"
              data-testid="flight-cam-follow"
              aria-pressed={cameraMode === 'follow'}
              onClick={() => onChangeCameraMode('follow')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                cameraMode === 'follow' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Camera className="w-3 h-3" />
              <span>Seguimiento</span>
            </button>
            <button
              type="button"
              data-testid="flight-cam-free"
              aria-pressed={cameraMode === 'free'}
              onClick={() => onChangeCameraMode('free')}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                cameraMode === 'free' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Libre
            </button>
          </div>

          <button
            type="button"
            data-testid="flight-toggle-trajectory"
            aria-pressed={showTrajectory}
            onClick={onToggleShowTrajectory}
            className={`inline-flex items-center gap-1 min-h-[32px] px-2 py-1 rounded-xl text-[11px] font-semibold border transition-colors ${
              showTrajectory
                ? 'bg-orange-50 text-orange-700 border-orange-300'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {showTrajectory ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            <span>Ruta</span>
          </button>

          <button
            type="button"
            data-testid="flight-toggle-joints"
            aria-pressed={showJoints}
            onClick={onToggleShowJoints}
            className={`inline-flex items-center gap-1 min-h-[32px] px-2 py-1 rounded-xl text-[11px] font-semibold border transition-colors ${
              showJoints
                ? 'bg-sky-50 text-sky-700 border-sky-300'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            <Crosshair className="w-3 h-3" />
            <span>Articulaciones</span>
          </button>
        </div>
      </div>

      {/* Row 2: Live Flight State + Deterministic Timeline Scrubber */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
        <span
          data-testid="flight-state-badge"
          className="px-2 py-0.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap"
        >
          {BIRD_FLIGHT_STATE_LABELS[telemetry.state]}
        </span>
        <span className="text-[11px] font-mono text-slate-600 whitespace-nowrap">
          Alt {telemetry.altitudeM.toFixed(1)}m · {telemetry.speedMps.toFixed(1)} m/s
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(0.5, telemetry.durationSec)}
          step={0.05}
          value={Math.min(telemetry.durationSec, telemetry.timeSec)}
          onChange={(e) => onSeekTime(Number(e.target.value))}
          aria-label="Línea temporal del vuelo"
          data-testid="flight-scrubber"
          disabled={config.autonomousMode !== 'ninguno'}
          className="flex-1 min-w-[110px] accent-orange-600 h-1.5"
        />
        <span className="text-[11px] font-mono text-slate-600 whitespace-nowrap">
          {telemetry.timeSec.toFixed(1)}s / {telemetry.durationSec.toFixed(1)}s
        </span>
      </div>

      {/* Status or collision/landing alert */}
      {statusBanner && (
        <div
          data-testid="flight-status-banner"
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-medium border ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {!telemetry.landingValid && telemetry.landingReason && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{telemetry.landingReason}</span>
        </div>
      )}

      {/* Row 3: Section Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5" role="tablist" aria-label="Pestañas del Laboratorio de vuelo">
        {FLIGHT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            data-testid={`flight-tab-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'bg-orange-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}

        {/* Scenario switcher inline */}
        <div className="ml-auto flex items-center gap-1 shrink-0">
          {BIRD_FLIGHT_ENVIRONMENTS.map((env) => (
            <button
              key={env.id}
              type="button"
              data-testid={`flight-env-${env.id}`}
              aria-pressed={config.environment === env.id}
              onClick={() => onChangeEnvironment(env.id)}
              className={`px-2 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap border transition-colors ${
                config.environment === env.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {env.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-h-[195px] overflow-y-auto pr-0.5">
        {activeTab === 'demos' && (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {BIRD_FLIGHT_DEMOS.map((demo) => {
                const isActive = activeDemoId === demo.id;
                return (
                  <button
                    key={demo.id}
                    type="button"
                    data-testid={`flight-demo-${demo.id}`}
                    aria-pressed={isActive}
                    onClick={() => onSelectDemo(demo.id)}
                    className={`text-left p-2 rounded-xl border transition-colors ${
                      isActive
                        ? 'bg-orange-50 border-orange-500 text-orange-950'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight">{demo.shortTitle}</div>
                    <div className="text-[10px] text-slate-600 leading-snug mt-0.5 line-clamp-2">
                      {demo.description}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
              <strong>Perfil activo:</strong> {limits.limitNote}
            </p>
          </div>
        )}

        {activeTab === 'maniobras' && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1.5">
              {BIRD_FLIGHT_MANEUVERS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`flight-maneuver-${m.id}`}
                  onClick={() => onApplyManeuver(m.id)}
                  title={m.description}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-slate-100 hover:bg-orange-100 hover:text-orange-900 text-slate-800 border border-slate-200"
                >
                  {m.label}
                </button>
              ))}
              <div className="ml-auto inline-flex items-center gap-1">
                {(['adulto', 'juvenil'] as const).map((age) => (
                  <button
                    key={age}
                    type="button"
                    data-testid={`flight-age-${age}`}
                    aria-pressed={config.ageStage === age}
                    onClick={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        ageStage: age,
                      }))
                    }
                    className={`px-2 py-1 rounded-xl text-[11px] font-semibold border ${
                      config.ageStage === age
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {age === 'adulto' ? 'Adulto' : 'Juvenil'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                <span>Velocidad ({config.speedMultiplier.toFixed(2)}x)</span>
                <input
                  type="range"
                  min={0.4}
                  max={1.8}
                  step={0.05}
                  value={config.speedMultiplier}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, speedMultiplier: Number(e.target.value) }))
                  }
                  className="accent-orange-600"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                <span>Altitud ({config.altitudeOffset >= 0 ? '+' : ''}{config.altitudeOffset.toFixed(1)} m)</span>
                <input
                  type="range"
                  min={-1.2}
                  max={3.5}
                  step={0.1}
                  value={config.altitudeOffset}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, altitudeOffset: Number(e.target.value) }))
                  }
                  className="accent-orange-600"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                <span>Frecuencia aleteo ({config.flapFrequencyScale.toFixed(2)}x)</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  value={config.flapFrequencyScale}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, flapFrequencyScale: Number(e.target.value) }))
                  }
                  className="accent-orange-600"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                <span>Amplitud alas ({config.flapAmplitudeScale.toFixed(2)}x)</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.4}
                  step={0.05}
                  value={config.flapAmplitudeScale}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, flapAmplitudeScale: Number(e.target.value) }))
                  }
                  className="accent-orange-600"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                <span>Radio de giro ({config.turnRadiusPreference.toFixed(1)} m)</span>
                <input
                  type="range"
                  min={0.4}
                  max={4.5}
                  step={0.1}
                  value={config.turnRadiusPreference}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, turnRadiusPreference: Number(e.target.value) }))
                  }
                  className="accent-orange-600"
                />
              </label>
              <div className="flex items-end">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.loop}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({ ...prev, loop: e.target.checked }))
                    }
                    className="accent-orange-600 w-3.5 h-3.5"
                  />
                  <span>Repetir trayectoria</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'trayectoria' && (
          <div className="flex flex-col gap-2">
            {/* Waypoint chips + Add */}
            <div className="flex flex-wrap items-center gap-1">
              {config.waypoints.map((wp, idx) => (
                <button
                  key={wp.id}
                  type="button"
                  data-testid={`flight-wp-${idx}`}
                  aria-pressed={activeWp?.id === wp.id}
                  onClick={() => onSelectWaypoint(wp.id)}
                  className={`px-2 py-1 rounded-xl text-[11px] font-semibold border transition-colors ${
                    activeWp?.id === wp.id
                      ? 'bg-orange-600 text-white border-orange-600'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {idx + 1}. {wp.label}
                </button>
              ))}
              <button
                type="button"
                data-testid="flight-add-wp"
                onClick={handleAddWaypoint}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100"
              >
                <Plus className="w-3 h-3" />
                <span>Punto</span>
              </button>
            </div>

            {activeWp && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                  <span>X ({activeWp.position[0].toFixed(1)} m)</span>
                  <input
                    type="range"
                    min={-10}
                    max={15}
                    step={0.1}
                    value={activeWp.position[0]}
                    onChange={(e) =>
                      updateActiveWaypoint({
                        position: [Number(e.target.value), activeWp.position[1], activeWp.position[2]],
                      })
                    }
                    className="accent-orange-600"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                  <span>Altura Y ({activeWp.position[1].toFixed(1)} m)</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(2, limits.maxAltitude)}
                    step={0.1}
                    value={activeWp.position[1]}
                    onChange={(e) =>
                      updateActiveWaypoint({
                        position: [activeWp.position[0], Number(e.target.value), activeWp.position[2]],
                      })
                    }
                    className="accent-orange-600"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                  <span>Z ({activeWp.position[2].toFixed(1)} m)</span>
                  <input
                    type="range"
                    min={-10}
                    max={10}
                    step={0.1}
                    value={activeWp.position[2]}
                    onChange={(e) =>
                      updateActiveWaypoint({
                        position: [activeWp.position[0], activeWp.position[1], Number(e.target.value)],
                      })
                    }
                    className="accent-orange-600"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                  <span>Vel. tramo ({activeWp.segmentSpeed.toFixed(1)} m/s)</span>
                  <input
                    type="range"
                    min={0.5}
                    max={Math.max(2, limits.maxSpeed)}
                    step={0.1}
                    value={activeWp.segmentSpeed}
                    onChange={(e) => updateActiveWaypoint({ segmentSpeed: Number(e.target.value) })}
                    className="accent-orange-600"
                  />
                </label>

                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                  <span>Locomoción</span>
                  <select
                    value={activeWp.locomotion}
                    onChange={(e) =>
                      updateActiveWaypoint({ locomotion: e.target.value as BirdFlightLocomotionMode })
                    }
                    className="bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-[11px]"
                  >
                    {LOCOMOTION_OPTIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {BIRD_FLIGHT_LOCOMOTION_LABELS[loc]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                  <span>Superficie despegue</span>
                  <select
                    value={config.takeoffSurface}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        takeoffSurface: e.target.value as BirdFlightSurfaceType,
                      }))
                    }
                    className="bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-[11px]"
                  >
                    {SURFACE_OPTIONS.map((surf) => (
                      <option key={surf} value={surf}>
                        {BIRD_FLIGHT_SURFACE_LABELS[surf]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-slate-700">
                  <span>Superficie aterrizaje</span>
                  <select
                    value={config.landingSurface}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        landingSurface: e.target.value as BirdFlightSurfaceType,
                      }))
                    }
                    className="bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-[11px]"
                  >
                    {SURFACE_OPTIONS.map((surf) => (
                      <option key={surf} value={surf}>
                        {BIRD_FLIGHT_SURFACE_LABELS[surf]}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-end justify-end">
                  <button
                    type="button"
                    disabled={config.waypoints.length <= 2}
                    onClick={() => handleRemoveWaypoint(activeWp.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 disabled:opacity-40"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Quitar</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'autonomo' && (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {BIRD_FLIGHT_AUTONOMOUS_LIST.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`flight-auto-${item.id}`}
                  aria-pressed={config.autonomousMode === item.id}
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      autonomousMode: item.id as BirdFlightAutonomousMode,
                    }))
                  }
                  className={`text-left p-2 rounded-xl border transition-colors ${
                    config.autonomousMode === item.id
                      ? 'bg-orange-50 border-orange-500 text-orange-950'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-[11px] font-bold leading-tight">{item.label}</div>
                  <div className="text-[10px] text-slate-600 leading-snug mt-0.5 line-clamp-2">
                    {item.description}
                  </div>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
              <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
                <span>Radio de zona: {config.autonomousZoneRadius.toFixed(1)} m</span>
                <input
                  type="range"
                  min={2}
                  max={9}
                  step={0.5}
                  value={config.autonomousZoneRadius}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      autonomousZoneRadius: Number(e.target.value),
                    }))
                  }
                  className="accent-orange-600 w-24"
                />
              </label>
              <button
                type="button"
                data-testid="flight-trigger-threat"
                onClick={onTriggerThreat}
                className="px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200"
              >
                Simular amenaza cercana
              </button>
            </div>
          </div>
        )}

        {activeTab === 'anima' && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={config.name}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({ ...prev, name: e.target.value.slice(0, 48) }))
                }
                aria-label="Nombre de secuencia de vuelo"
                placeholder="Nombre de secuencia de vuelo"
                className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
              />
              <button
                type="button"
                data-testid="flight-save-btn"
                onClick={onSaveFlight}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Guardar</span>
              </button>
              <button
                type="button"
                data-testid="flight-export-btn"
                onClick={onExportJson}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar JSON</span>
              </button>
              <button
                type="button"
                data-testid="flight-import-btn"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar</span>
              </button>
            </div>

            {savedFlights.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {savedFlights.map((sf) => (
                  <div
                    key={sf.id}
                    className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-xl border text-[11px] ${
                      sf.id === config.id
                        ? 'bg-orange-50 border-orange-400 text-orange-950'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onLoadSavedFlight(sf.id)}
                      className="font-semibold hover:underline"
                    >
                      {sf.name} ({sf.durationSec.toFixed(1)}s)
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateSavedFlight(sf.id)}
                      aria-label={`Duplicar ${sf.name}`}
                      className="p-1 text-slate-500 hover:text-slate-900"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSavedFlight(sf.id)}
                      aria-label={`Eliminar ${sf.name}`}
                      className="p-1 text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">
                Aún no hay secuencias guardadas. Guarda esta trayectoria en formato versionado <strong>BirdFlightConfig v1</strong> para ANIMA 3D Studio.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
