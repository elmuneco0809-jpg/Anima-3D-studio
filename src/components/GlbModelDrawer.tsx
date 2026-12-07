import { Pause, Play, RotateCw, Square, Trash2, Upload, X } from 'lucide-react';
import {
  formatFileSize,
  type LoadedGlbSummary,
  type PedroDisplayMode,
  type YawQuarterTurns,
} from '../character/pedroGlbAdapter';

export interface PedroSourceSwitcherProps {
  mode: PedroDisplayMode;
  onChangeMode: (mode: PedroDisplayMode) => void;
  compact?: boolean;
}

export function PedroSourceSwitcher({
  mode,
  onChangeMode,
  compact = false,
}: PedroSourceSwitcherProps) {
  const options: { id: PedroDisplayMode; label: string; shortLabel: string }[] = [
    { id: 'base', label: 'Pedro base', shortLabel: 'Base' },
    { id: 'glb', label: 'GLB cargado', shortLabel: 'GLB' },
    { id: 'compare', label: 'Comparar', shortLabel: 'Comparar' },
  ];

  return (
    <div
      role="group"
      aria-label="Fuente del modelo de Pedro"
      className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100/95 border border-slate-200/80 p-0.5 shrink-0"
    >
      {options.map((opt) => {
        const active = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChangeMode(opt.id)}
            className={`${
              compact
                ? 'min-h-[32px] px-1.5 sm:px-2.5 text-[11px] sm:text-xs'
                : 'min-h-[36px] px-2.5 sm:px-3 text-xs'
            } py-1 rounded-[10px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
              active
                ? opt.id === 'glb'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <span className="sm:hidden">{opt.shortLabel}</span>
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface GlbModelDrawerProps {
  summary: LoadedGlbSummary;
  yawQuarterTurns: YawQuarterTurns;
  activeClipIndex: number | null;
  animPlaying: boolean;
  loading: boolean;
  onRotate90: () => void;
  onSelectClip: (clipIndex: number | null) => void;
  onToggleAnimPlaying: () => void;
  onStopAnim: () => void;
  onReplaceGlb: () => void;
  onRemoveGlb: () => void;
  onClose: () => void;
}

function describeFacialCapabilities(summary: LoadedGlbSummary): string {
  const { capabilities } = summary;
  const parts: string[] = [];
  if (capabilities.hasMorphLipSync && capabilities.hasMorphExpressions) {
    parts.push('Morph targets de boca y expresiones');
  } else if (capabilities.hasMorphLipSync) {
    parts.push('Morph targets de boca/voz');
  } else if (capabilities.hasMorphExpressions) {
    parts.push('Morph targets de expresiones');
  }

  const boneBits: string[] = [];
  if (capabilities.hasJawBone) boneBits.push('mandíbula');
  if (capabilities.hasEyeBones) boneBits.push('ojos');
  if (capabilities.hasHeadBone) boneBits.push('cabeza');
  if (boneBits.length > 0) {
    parts.push(`huesos (${boneBits.join(', ')})`);
  }

  if (parts.length === 0) {
    return 'Malla sin rig facial detectado · disponible para inspección 360° y comparación a 1.75 m';
  }
  return `Rig facial vinculado: ${parts.join(' + ')}`;
}

export default function GlbModelDrawer({
  summary,
  yawQuarterTurns,
  activeClipIndex,
  animPlaying,
  loading,
  onRotate90,
  onSelectClip,
  onToggleAnimPlaying,
  onStopAnim,
  onReplaceGlb,
  onRemoveGlb,
  onClose,
}: GlbModelDrawerProps) {
  const yawDegrees = yawQuarterTurns * 90;
  const hasAnimations = summary.animations.length > 0;

  return (
    <section
      id="pedro-glb-drawer"
      aria-label="Ajustes del modelo GLB cargado"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto mb-2 w-full max-w-[min(920px,96vw)] rounded-2xl bg-white/[0.97] border border-slate-200 shadow-md shadow-slate-900/5 p-3 space-y-2.5 max-h-[38dvh] overflow-y-auto"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              {summary.fileName}
            </h2>
            <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
              {formatFileSize(summary.fileSizeBytes)}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className="font-mono-tabular font-semibold text-slate-700">
              {summary.calibratedHeightMeters.toFixed(2)} m
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{summary.meshCount} mallas</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{summary.boneCount} huesos</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{summary.morphTargetCount} morphs</span>
            {hasAnimations && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {summary.animations.length}{' '}
                  {summary.animations.length === 1 ? 'clip' : 'clips'}
                </span>
              </>
            )}
          </p>
          <p className="mt-1 text-[11px] text-slate-600">
            {describeFacialCapabilities(summary)}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel del modelo GLB"
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Quick orientation & file management row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onRotate90}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            <RotateCw className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
            <span>Girar 90°</span>
            <span className="font-mono-tabular text-[11px] text-slate-500">{yawDegrees}°</span>
          </button>

          <button
            type="button"
            onClick={onReplaceGlb}
            disabled={loading}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>{loading ? 'Cargando...' : 'Cambiar GLB'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onRemoveGlb}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-700 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Quitar GLB</span>
        </button>
      </div>

      {/* Embedded GLB Animation Clips */}
      {hasAnimations && (
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-700">
              Animaciones del archivo GLB
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleAnimPlaying}
                disabled={activeClipIndex === null}
                aria-pressed={animPlaying && activeClipIndex !== null}
                className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  animPlaying && activeClipIndex !== null
                    ? 'bg-slate-900 text-white'
                    : 'bg-orange-600 text-white hover:bg-orange-700'
                }`}
              >
                {animPlaying && activeClipIndex !== null ? (
                  <>
                    <Pause className="w-3 h-3" aria-hidden="true" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>Reproducir</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onStopAnim}
                disabled={activeClipIndex === null}
                className="inline-flex items-center gap-1 min-h-[32px] px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 whitespace-nowrap disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                <Square className="w-3 h-3 text-slate-500" aria-hidden="true" />
                <span>Detener</span>
              </button>
            </div>
          </div>

          <div
            role="group"
            aria-label="Clips de animación del GLB"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap"
          >
            {summary.animations.map((clip) => {
              const isSelected = activeClipIndex === clip.index;
              return (
                <button
                  key={clip.index}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectClip(isSelected ? null : clip.index)}
                  className={`shrink-0 inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{clip.name}</span>
                  <span className="font-mono-tabular text-[10px] opacity-75">
                    {clip.duration.toFixed(1)}s
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
