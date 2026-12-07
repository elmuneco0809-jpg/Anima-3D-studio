import { useRef, useState, type ChangeEvent } from 'react';
import {
  Activity,
  Camera,
  Download,
  Footprints,
  Layers,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  SkipBack,
  SkipForward,
  Upload,
} from 'lucide-react';
import {
  DISPLACEMENT_MODES,
  LOCOMOTION_CAMERA_VIEWS,
  LOCOMOTION_CATEGORIES,
  LOCOMOTION_VALIDATION_PRESETS,
  TEST_COURSES,
  getMotionsByCategory,
  type LocomotionArmOverrideId,
  type LocomotionFacialExpressionId,
} from '../locomotion';
import type { LocomotionLabController } from '../locomotion/useLocomotionLabController';

type LabTabId = 'movimiento' | 'ajustes' | 'capas' | 'escenario';

export interface LocomotionLabDockProps {
  controller: LocomotionLabController;
  isCompactViewport: boolean;
}

const EXPRESSION_OPTIONS: readonly {
  id: LocomotionFacialExpressionId;
  label: string;
}[] = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'sonrisa', label: 'Sonrisa' },
  { id: 'concentracion', label: 'Concentr.' },
  { id: 'miedo', label: 'Miedo' },
  { id: 'sorpresa', label: 'Sorpresa' },
];

const ARM_LAYER_OPTIONS: readonly {
  id: LocomotionArmOverrideId;
  label: string;
}[] = [
  { id: 'ninguno', label: 'Natural' },
  { id: 'saludar', label: 'Saludar' },
  { id: 'senalar', label: 'Señalar' },
  { id: 'proteger', label: 'Cubrirse' },
];

export default function LocomotionLabDock({
  controller,
}: LocomotionLabDockProps) {
  const [activeTab, setActiveTab] = useState<LabTabId>('movimiento');
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const { config, telemetry } = controller;
  const motionsInCategory = getMotionsByCategory(config.category);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) controller.importJsonFile(file);
    e.target.value = '';
  };

  return (
    <div
      className="flex flex-col gap-2.5 text-slate-800"
      data-testid="locomotion-lab-dock"
    >
      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Importar configuración de locomoción JSON"
      />

      {/* ── Transport & Live Biomechanics Bar ─────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={controller.togglePlaying}
            data-testid="loco-play-toggle"
            className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold whitespace-nowrap"
          >
            {controller.playing ? (
              <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{controller.playing ? 'Pausa' : 'Reproducir'}</span>
          </button>

          <button
            type="button"
            onClick={() => controller.stepFrames(-1)}
            aria-label="Retroceder un fotograma"
            title="Fotograma anterior (-1f)"
            data-testid="loco-step-back"
            className="inline-flex items-center justify-center min-h-[34px] min-w-[34px] px-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium"
          >
            <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => controller.stepFrames(1)}
            aria-label="Avanzar un fotograma"
            title="Fotograma siguiente (+1f)"
            data-testid="loco-step-forward"
            className="inline-flex items-center justify-center min-h-[34px] min-w-[34px] px-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium"
          >
            <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={controller.cycleSlowMo}
            title="Velocidad de cámara lenta"
            data-testid="loco-slowmo-btn"
            className={`inline-flex items-center justify-center min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold tabular-nums whitespace-nowrap ${
              controller.slowMoScale < 1
                ? 'bg-orange-50 border-orange-300 text-orange-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {controller.slowMoScale}x
          </button>

          <button
            type="button"
            onClick={controller.resetPlayback}
            aria-label="Reiniciar ciclo"
            title="Reiniciar a t = 0"
            className="inline-flex items-center justify-center min-h-[34px] min-w-[34px] px-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
          <span className="font-semibold text-slate-900 truncate max-w-[190px]">
            {telemetry.phaseLabel}
          </span>
          <span>{telemetry.timeSec.toFixed(2)} s</span>
          <span>{telemetry.speedMs.toFixed(2)} m/s</span>
          <span className="hidden sm:inline font-medium text-slate-700">
            Apoyo:{' '}
            <strong className={telemetry.leftGrounded ? 'text-emerald-700' : 'text-slate-400'}>
              I
            </strong>
            {' / '}
            <strong className={telemetry.rightGrounded ? 'text-emerald-700' : 'text-slate-400'}>
              D
            </strong>
          </span>
        </div>
      </div>

      {/* ── Primary Dock Tabs ─────────────────────────────────────────────── */}
      <div
        role="tablist"
        aria-label="Secciones del laboratorio de locomoción"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar"
      >
        {(
          [
            { id: 'movimiento', label: 'Movimiento', icon: Footprints },
            { id: 'ajustes', label: 'Ajustes e IK', icon: SlidersHorizontal },
            { id: 'capas', label: 'Capas', icon: Layers },
            { id: 'escenario', label: 'Escenario', icon: Camera },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`loco-tab-${id}`}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-orange-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* ── TAB 1: MOVIMIENTO ─────────────────────────────────────────────── */}
      {activeTab === 'movimiento' && (
        <div className="flex flex-col gap-2.5">
          {/* Character + Comparison mode row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500">
                Personaje principal
              </span>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {controller.characterOptions.map((c) => {
                  const active = config.characterId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`loco-char-${c.id}`}
                      onClick={() => controller.setCharacterId(c.id)}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {c.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500">
                Modo de evaluación
              </span>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'v2_unico', label: 'Motor 2.0' },
                    { id: 'comparar_v1_v2', label: 'Comparar v1 vs v2' },
                    { id: 'pareja_velocidades', label: 'Pareja (2 vel.)' },
                  ] as const
                ).map((m) => {
                  const active = config.compareMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`loco-compare-${m.id}`}
                      onClick={() => controller.setCompareMode(m.id)}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {config.compareMode === 'comparar_v1_v2' && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
              <span className="font-semibold text-slate-600">
                Izquierda: Motor anterior (v1 rígido)
              </span>
              <span className="font-semibold text-orange-700">
                Derecha: Motor Locomoción 2.0 (7 fases + IK)
              </span>
            </div>
          )}

          {config.compareMode === 'pareja_velocidades' && (
            <div className="flex flex-wrap items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-600">
                Segundo personaje:
              </span>
              {controller.characterOptions.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => controller.setSecondaryCharacterId(c.id)}
                  className={`min-h-[28px] px-2 rounded-md border text-[11px] font-medium whitespace-nowrap ${
                    config.secondaryCharacterId === c.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {c.shortLabel}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-2 text-[11px] font-medium text-slate-700 tabular-nums">
                <span>Vel. 2°: {config.secondarySpeedScale.toFixed(2)}x</span>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.05}
                  value={config.secondarySpeedScale}
                  onChange={(e) =>
                    controller.setSecondarySpeedScale(Number(e.target.value))
                  }
                  className="w-24 accent-orange-600"
                />
              </label>
            </div>
          )}

          {/* Category ribbon */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {LOCOMOTION_CATEGORIES.map((cat) => {
              const active = config.category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`loco-cat-${cat.id}`}
                  onClick={() => controller.setCategory(cat.id)}
                  className={`min-h-[30px] px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Variants in active category */}
          <div className="flex flex-wrap gap-1.5">
            {motionsInCategory.map((m) => {
              const active = config.motionId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  title={m.summary}
                  data-testid={`loco-motion-${m.id}`}
                  onClick={() => controller.setMotionId(m.id, false)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-orange-600 text-white border-orange-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {m.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Validation quick-test strip */}
          <div className="pt-1 border-t border-slate-200/80 flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-slate-500">
              Pruebas rápidas de validación
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {LOCOMOTION_VALIDATION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`loco-preset-${preset.id}`}
                  onClick={() => controller.applyValidationPreset(preset)}
                  className="min-h-[28px] px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-orange-50 hover:border-orange-300 text-slate-800 text-[11px] font-medium whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: AJUSTES E IK ───────────────────────────────────────────── */}
      {activeTab === 'ajustes' && (
        <div className="flex flex-col gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2">
            <label className="flex flex-col gap-0.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700 tabular-nums">
                <span>Velocidad</span>
                <span>{config.params.speedScale.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.0}
                step={0.05}
                value={config.params.speedScale}
                onChange={(e) =>
                  controller.updateParams({ speedScale: Number(e.target.value) })
                }
                className="accent-orange-600"
              />
            </label>

            <label className="flex flex-col gap-0.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700 tabular-nums">
                <span>Longitud de paso</span>
                <span>{Math.round(config.params.strideLengthScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={config.params.strideLengthScale}
                onChange={(e) =>
                  controller.updateParams({
                    strideLengthScale: Number(e.target.value),
                  })
                }
                className="accent-orange-600"
              />
            </label>

            <label className="flex flex-col gap-0.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700 tabular-nums">
                <span>Frecuencia de zancadas</span>
                <span>{Math.round(config.params.cadenceScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.6}
                step={0.05}
                value={config.params.cadenceScale}
                onChange={(e) =>
                  controller.updateParams({ cadenceScale: Number(e.target.value) })
                }
                className="accent-orange-600"
              />
            </label>

            <label className="flex flex-col gap-0.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700 tabular-nums">
                <span>Balanceo de brazos</span>
                <span>{Math.round(config.params.armSwingScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.8}
                step={0.05}
                value={config.params.armSwingScale}
                onChange={(e) =>
                  controller.updateParams({
                    armSwingScale: Number(e.target.value),
                  })
                }
                className="accent-orange-600"
              />
            </label>

            <label className="flex flex-col gap-0.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700 tabular-nums">
                <span>Inclinación corporal</span>
                <span>{config.params.torsoLeanDeg}°</span>
              </div>
              <input
                type="range"
                min={-15}
                max={30}
                step={1}
                value={config.params.torsoLeanDeg}
                onChange={(e) =>
                  controller.updateParams({ torsoLeanDeg: Number(e.target.value) })
                }
                className="accent-orange-600"
              />
            </label>

            <label className="flex flex-col gap-0.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700 tabular-nums">
                <span>Intensidad</span>
                <span>{Math.round(config.params.intensity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.5}
                step={0.05}
                value={config.params.intensity}
                onChange={(e) =>
                  controller.updateParams({ intensity: Number(e.target.value) })
                }
                className="accent-orange-600"
              />
            </label>

            <label className="flex flex-col gap-0.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700 tabular-nums">
                <span>Gravedad (saltos)</span>
                <span>{config.params.gravity.toFixed(1)} m/s²</span>
              </div>
              <input
                type="range"
                min={4.0}
                max={18.0}
                step={0.2}
                value={config.params.gravity}
                onChange={(e) =>
                  controller.updateParams({ gravity: Number(e.target.value) })
                }
                className="accent-orange-600"
              />
            </label>
          </div>

          {/* IK toggle + Displacement Mode */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
            <button
              type="button"
              aria-pressed={config.params.ikEnabled}
              data-testid="loco-ik-toggle"
              onClick={() =>
                controller.updateParams({ ikEnabled: !config.params.ikEnabled })
              }
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                config.params.ikEnabled
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                IK Piernas: {config.params.ikEnabled ? 'Activo' : 'Desactivado'}
              </span>
            </button>

            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">
                Desplazamiento:
              </span>
              {DISPLACEMENT_MODES.map((dm) => {
                const active = config.params.displacementMode === dm.id;
                return (
                  <button
                    key={dm.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`loco-disp-${dm.id}`}
                    onClick={() =>
                      controller.updateParams({ displacementMode: dm.id })
                    }
                    className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {dm.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: CAPAS CORPORALES ───────────────────────────────────────── */}
      {activeTab === 'capas' && (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={config.layers.talking}
              data-testid="loco-layer-talking"
              onClick={() =>
                controller.updateLayers({ talking: !config.layers.talking })
              }
              className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                config.layers.talking
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Hablar al moverse: {config.layers.talking ? 'Sí' : 'No'}
            </button>

            <button
              type="button"
              aria-pressed={config.layers.secondaryEnabled}
              onClick={() =>
                controller.updateLayers({
                  secondaryEnabled: !config.layers.secondaryEnabled,
                })
              }
              className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                config.layers.secondaryEnabled
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              Secundarios (respiración/balanceo):{' '}
              {config.layers.secondaryEnabled ? 'Sí' : 'No'}
            </button>

            <button
              type="button"
              aria-pressed={config.layers.headLookEnabled}
              onClick={() =>
                controller.updateLayers({
                  headLookEnabled: !config.layers.headLookEnabled,
                })
              }
              className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                config.layers.headLookEnabled
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              Mirar objetivo: {config.layers.headLookEnabled ? 'Sí' : 'No'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500">
                Expresión facial (compatible con Lab Facial)
              </span>
              <div className="flex flex-wrap gap-1">
                {EXPRESSION_OPTIONS.map((expr) => (
                  <button
                    key={expr.id}
                    type="button"
                    aria-pressed={config.layers.facialExpression === expr.id}
                    onClick={() =>
                      controller.updateLayers({ facialExpression: expr.id })
                    }
                    className={`min-h-[30px] px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                      config.layers.facialExpression === expr.id
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {expr.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500">
                Capa de brazos
              </span>
              <div className="flex flex-wrap gap-1">
                {ARM_LAYER_OPTIONS.map((arm) => (
                  <button
                    key={arm.id}
                    type="button"
                    aria-pressed={config.layers.armOverride === arm.id}
                    onClick={() =>
                      controller.updateLayers({ armOverride: arm.id })
                    }
                    className={`min-h-[30px] px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                      config.layers.armOverride === arm.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {arm.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {config.layers.headLookEnabled && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="flex flex-col gap-0.5 text-xs">
                <div className="flex justify-between font-medium text-slate-700 tabular-nums">
                  <span>Giro cabeza (Yaw)</span>
                  <span>{config.layers.headLookYawDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-55}
                  max={55}
                  step={1}
                  value={config.layers.headLookYawDeg}
                  onChange={(e) =>
                    controller.updateLayers({
                      headLookYawDeg: Number(e.target.value),
                    })
                  }
                  className="accent-orange-600"
                />
              </label>

              <label className="flex flex-col gap-0.5 text-xs">
                <div className="flex justify-between font-medium text-slate-700 tabular-nums">
                  <span>Inclinación cabeza (Pitch)</span>
                  <span>{config.layers.headLookPitchDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  step={1}
                  value={config.layers.headLookPitchDeg}
                  onChange={(e) =>
                    controller.updateLayers({
                      headLookPitchDeg: Number(e.target.value),
                    })
                  }
                  className="accent-orange-600"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 4: ESCENARIO, VISUALIZADORES Y EXPORTACIÓN ───────────────── */}
      {activeTab === 'escenario' && (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-slate-500">
              Escenario de pruebas (adaptación IK al terreno)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TEST_COURSES.map((c) => {
                const active = config.courseId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`loco-course-${c.id}`}
                    onClick={() => controller.setCourseId(c.id)}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                      active
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">
                Cámara:
              </span>
              {LOCOMOTION_CAMERA_VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={config.cameraView === v.id}
                  data-testid={`loco-cam-${v.id}`}
                  onClick={() => controller.setCameraView(v.id)}
                  className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                    config.cameraView === v.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={config.showJoints}
                data-testid="loco-joints-toggle"
                onClick={controller.toggleShowJoints}
                className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                  config.showJoints
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                Articulaciones
              </button>
              <button
                type="button"
                aria-pressed={config.showContacts}
                data-testid="loco-contacts-toggle"
                onClick={controller.toggleShowContacts}
                className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                  config.showContacts
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                Contactos
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={controller.exportJson}
                className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exportar JSON v1</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Importar JSON</span>
              </button>
            </div>
            {controller.statusMessage && (
              <span
                className={`text-xs font-medium ${
                  controller.statusMessage.type === 'error'
                    ? 'text-red-600'
                    : 'text-emerald-700'
                }`}
              >
                {controller.statusMessage.text}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
