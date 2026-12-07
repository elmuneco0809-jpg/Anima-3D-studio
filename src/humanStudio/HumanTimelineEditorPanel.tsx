import { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Pause,
  Play,
  Plus,
  Redo2,
  Repeat,
  RotateCcw,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  CANONICAL_HUMAN_JOINTS,
  duplicateAnimationClip,
  duplicateClipKeyframe,
  removeClipKeyframe,
  upsertClipKeyframe,
} from './humanAnimationEngine';
import {
  HUMAN_EXPRESSIONS,
  HUMAN_HAND_POSES,
  HUMAN_LOCOMOTION_MODES,
  HUMAN_POSE_PRESETS,
  HUMAN_VISEMES,
} from './humanPresets';
import { parseReusableClipJson, serializeReusableClipJson } from './humanStorage';
import type {
  HumanAnimationKeyframe,
  HumanCustomAnimationClip,
  HumanExpressionId,
  HumanHandPoseId,
  HumanJointId,
  HumanKeyframeEasingId,
  HumanLocomotionModeId,
  HumanPosePresetId,
  HumanVisemeId,
} from './humanTypes';

export interface HumanTimelineEditorPanelProps {
  clips: readonly HumanCustomAnimationClip[];
  activeClipId: string | null;
  clipTimeSec: number;
  clipPlaying: boolean;
  activeCharacterName: string;
  onSelectClip: (clipId: string | null) => void;
  onUpdateClip: (clip: HumanCustomAnimationClip) => void;
  onAddClip: (clip: HumanCustomAnimationClip) => void;
  onDeleteClip: (clipId: string) => void;
  onTogglePlay: () => void;
  onScrubTime: (timeSec: number) => void;
  onSwitchProtagonistForPreview?: (who: 'elena' | 'daniel' | 'pedro') => void;
  onNotify?: (msg: string) => void;
}

const EASING_OPTIONS: readonly { id: HumanKeyframeEasingId; label: string }[] = [
  { id: 'ease_in_out', label: 'Suave (Ease In/Out)' },
  { id: 'smoothstep', label: 'Smoothstep' },
  { id: 'spring', label: 'Elástico (Spring)' },
  { id: 'ease_in', label: 'Aceleración (Ease In)' },
  { id: 'ease_out', label: 'Frenado (Ease Out)' },
  { id: 'linear', label: 'Lineal' },
];

const DEG = 180 / Math.PI;
const RAD = Math.PI / 180;

function downloadJson(json: string, filename: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function HumanTimelineEditorPanel({
  clips,
  activeClipId,
  clipTimeSec,
  clipPlaying,
  activeCharacterName,
  onSelectClip,
  onUpdateClip,
  onAddClip,
  onDeleteClip,
  onTogglePlay,
  onScrubTime,
  onSwitchProtagonistForPreview,
  onNotify,
}: HumanTimelineEditorPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedKfIndex, setSelectedKfIndex] = useState(0);
  const [selectedJoint, setSelectedJoint] = useState<HumanJointId>('spine');
  const [undoHistory, setUndoHistory] = useState<HumanCustomAnimationClip[]>([]);
  const [redoHistory, setRedoHistory] = useState<HumanCustomAnimationClip[]>([]);

  const activeClip = useMemo(
    () => clips.find((c) => c.id === activeClipId) ?? null,
    [clips, activeClipId]
  );

  const safeKfIndex = activeClip
    ? Math.max(0, Math.min(activeClip.keyframes.length - 1, selectedKfIndex))
    : 0;
  const activeKf: HumanAnimationKeyframe | null = activeClip?.keyframes[safeKfIndex] ?? null;

  const commitClipChange = (nextClip: HumanCustomAnimationClip) => {
    if (activeClip) {
      setUndoHistory((prev) => [...prev.slice(-19), structuredClone(activeClip)]);
      setRedoHistory([]);
    }
    onUpdateClip(nextClip);
  };

  const handleClipUndo = () => {
    if (undoHistory.length === 0 || !activeClip) return;
    const prev = undoHistory[undoHistory.length - 1]!;
    setUndoHistory((s) => s.slice(0, -1));
    setRedoHistory((r) => [...r.slice(-19), structuredClone(activeClip)]);
    onUpdateClip(prev);
  };

  const handleClipRedo = () => {
    if (redoHistory.length === 0 || !activeClip) return;
    const next = redoHistory[redoHistory.length - 1]!;
    setRedoHistory((s) => s.slice(0, -1));
    setUndoHistory((u) => [...u.slice(-19), structuredClone(activeClip)]);
    onUpdateClip(next);
  };

  const patchActiveKeyframe = (mutator: (kf: HumanAnimationKeyframe) => void) => {
    if (!activeClip || !activeKf) return;
    const copy = structuredClone(activeKf);
    mutator(copy);
    const updated = upsertClipKeyframe(activeClip, copy);
    const newIdx = updated.keyframes.findIndex((k) => k.id === copy.id);
    if (newIdx >= 0) setSelectedKfIndex(newIdx);
    commitClipChange(updated);
  };

  const handleCreateNewClip = () => {
    const id = `clip-${Date.now().toString(36)}`;
    const fresh: HumanCustomAnimationClip = {
      id,
      name: `Actuación ${clips.length + 1}`,
      description: 'Clip reutilizable creado en Human Studio 2.0.',
      durationSec: 3.0,
      speed: 1.0,
      loop: true,
      reversed: false,
      transitionInSec: 0.3,
      keyframes: [
        {
          id: `${id}-kf-0`,
          timeSec: 0,
          posePreset: 'neutral',
          locomotion: 'reposo',
          expression: 'sonrisa',
          expressionWeight: 0.5,
          handPose: 'relajada',
          leftHandPose: 'relajada',
          rightHandPose: 'relajada',
          easing: 'ease_in_out',
        },
        {
          id: `${id}-kf-1`,
          timeSec: 1.4,
          posePreset: 'saludar',
          locomotion: 'reposo',
          expression: 'alegria',
          expressionWeight: 0.88,
          handPose: 'saludar',
          leftHandPose: 'relajada',
          rightHandPose: 'saludar',
          easing: 'spring',
        },
        {
          id: `${id}-kf-2`,
          timeSec: 3.0,
          posePreset: 'neutral',
          locomotion: 'reposo',
          expression: 'sonrisa',
          expressionWeight: 0.5,
          handPose: 'relajada',
          leftHandPose: 'relajada',
          rightHandPose: 'relajada',
          easing: 'ease_in_out',
        },
      ],
    };
    onAddClip(fresh);
    onSelectClip(fresh.id);
    setSelectedKfIndex(0);
    setUndoHistory([]);
    setRedoHistory([]);
    onScrubTime(0);
    onNotify?.(`Clip «${fresh.name}» creado con 3 fotogramas clave.`);
  };

  const handleImportClipFile = async (file: File) => {
    const text = await file.text();
    const parsed = parseReusableClipJson(text);
    if (!parsed.ok) {
      onNotify?.(`Error al importar clip: ${parsed.error}`);
      return;
    }
    const imported = {
      ...parsed.clip,
      id: `clip-imp-${Date.now().toString(36)}`,
    };
    onAddClip(imported);
    onSelectClip(imported.id);
    setSelectedKfIndex(0);
    onScrubTime(0);
    onNotify?.(`Clip reutilizable «${imported.name}» importado.`);
  };

  const jointOffset = activeKf?.jointOffsets?.[selectedJoint] ?? [0, 0, 0];

  return (
    <div data-testid="human-timeline-editor" className="space-y-3">
      {/* Header & Clip Library Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Editor de Clips Reales ({clips.length})
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="hs-clip-new"
              onClick={handleCreateNewClip}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.pedroClip.json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportClipFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Importar .pedroClip.json"
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-orange-500"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <select
          data-testid="hs-clip-selector"
          value={activeClipId ?? ''}
          onChange={(e) => {
            const val = e.target.value || null;
            onSelectClip(val);
            setSelectedKfIndex(0);
            setUndoHistory([]);
            setRedoHistory([]);
            if (val) onScrubTime(0);
          }}
          className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-semibold"
        >
          <option value="">(Modo libre del estudio — sin clip activo)</option>
          {clips.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.durationSec.toFixed(1)}s ({c.keyframes.length} kf)
            </option>
          ))}
        </select>

        {!activeClip && clips.length > 0 && (
          <button
            type="button"
            data-testid="hs-clip-activate-first"
            onClick={() => {
              onSelectClip(clips[0]!.id);
              setSelectedKfIndex(0);
              onScrubTime(0);
            }}
            className="w-full min-h-[38px] rounded-xl border border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300 text-xs font-bold"
          >
            Activar «{clips[0]!.name}» en {activeCharacterName}
          </button>
        )}
      </div>

      {activeClip && (
        <>
          {/* Clip Metadata + Duplicate / Export / Undo / Redo / Delete */}
          <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-2.5">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={activeClip.name}
                onChange={(e) =>
                  commitClipChange({ ...structuredClone(activeClip), name: e.target.value })
                }
                aria-label="Nombre del clip"
                className="flex-1 min-h-[34px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs font-bold"
              />
              <button
                type="button"
                onClick={handleClipUndo}
                disabled={undoHistory.length === 0}
                title="Deshacer edición de clip"
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-35"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleClipRedo}
                disabled={redoHistory.length === 0}
                title="Rehacer edición de clip"
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-35"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const dup = duplicateAnimationClip(activeClip);
                  onAddClip(dup);
                  onSelectClip(dup.id);
                  onNotify?.(`Clip duplicado como «${dup.name}».`);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[10px] font-semibold hover:border-orange-500"
              >
                <Copy className="w-3 h-3" />
                <span>Duplicar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const json = serializeReusableClipJson(activeClip);
                  const safe = (activeClip.name || 'clip').toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
                  downloadJson(json, `${safe}.pedroClip.json`);
                  onNotify?.('Clip reutilizable .pedroClip.json descargado.');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[10px] font-semibold hover:border-orange-500"
              >
                <Download className="w-3 h-3 text-orange-500" />
                <span>.pedroClip.json</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteClip(activeClip.id);
                  onNotify?.('Clip eliminado de la biblioteca.');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-500/40 text-rose-500 text-[10px] font-semibold ml-auto"
              >
                <Trash2 className="w-3 h-3" />
                <span>Borrar</span>
              </button>
            </div>

            {/* Cross-Character Reuse Bar */}
            {onSwitchProtagonistForPreview && (
              <div className="flex items-center gap-1 pt-1 border-t border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 mr-auto">
                  Reutilizar en:
                </span>
                {(['elena', 'daniel', 'pedro'] as const).map((who) => (
                  <button
                    key={who}
                    type="button"
                    onClick={() => onSwitchProtagonistForPreview(who)}
                    className="px-2 py-0.5 rounded-md border border-slate-300 dark:border-slate-700 text-[10px] font-bold capitalize hover:border-orange-500"
                  >
                    {who}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Transport + Scrubber + Interactive Keyframe Diamonds */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 p-2.5 space-y-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="hs-clip-play-toggle"
                onClick={onTogglePlay}
                className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold"
              >
                {clipPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{clipPlaying ? 'Pausar' : 'Reproducir'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  commitClipChange({ ...structuredClone(activeClip), loop: !activeClip.loop })
                }
                title="Bucle"
                className={`p-2 rounded-lg border text-xs ${
                  activeClip.loop
                    ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  commitClipChange({
                    ...structuredClone(activeClip),
                    reversed: !activeClip.reversed,
                  })
                }
                title="Invertir sentido"
                className={`p-2 rounded-lg border text-xs ${
                  activeClip.reversed
                    ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <span className="ml-auto font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {clipTimeSec.toFixed(2)}s / {activeClip.durationSec.toFixed(1)}s
              </span>
            </div>

            {/* Scrubber Slider */}
            <input
              type="range"
              aria-label="Línea temporal del clip"
              min={0}
              max={activeClip.durationSec}
              step={0.02}
              value={Math.min(activeClip.durationSec, clipTimeSec)}
              onChange={(e) => onScrubTime(parseFloat(e.target.value))}
              className="w-full accent-orange-500 h-2 rounded-lg cursor-pointer"
            />

            {/* Keyframe Marker Strip */}
            <div className="relative h-8 rounded-lg bg-slate-200/80 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-2 flex items-center">
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-orange-500 pointer-events-none"
                style={{
                  left: `${Math.max(2, Math.min(98, (clipTimeSec / Math.max(0.1, activeClip.durationSec)) * 100))}%`,
                }}
              />
              {activeClip.keyframes.map((kf, idx) => {
                const pct = (kf.timeSec / Math.max(0.1, activeClip.durationSec)) * 100;
                const isSelected = idx === safeKfIndex;
                return (
                  <button
                    key={kf.id ?? `kf-${idx}`}
                    type="button"
                    title={`Fotograma ${idx + 1} (${kf.timeSec.toFixed(2)}s)`}
                    onClick={() => {
                      setSelectedKfIndex(idx);
                      onScrubTime(kf.timeSec);
                    }}
                    style={{ left: `${Math.max(4, Math.min(96, pct))}%` }}
                    className={`absolute -translate-x-1/2 w-3.5 h-3.5 rotate-45 border transition-transform ${
                      isSelected
                        ? 'bg-orange-500 border-white scale-125 z-10'
                        : 'bg-sky-500 border-slate-900/40 hover:scale-110'
                    }`}
                  />
                );
              })}
            </div>

            {/* Duration, Speed & Add/Duplicate/Delete Keyframe */}
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <label className="flex items-center justify-between gap-1">
                <span>Duración (s)</span>
                <input
                  type="number"
                  min={0.5}
                  max={12}
                  step={0.2}
                  value={activeClip.durationSec}
                  onChange={(e) =>
                    commitClipChange({
                      ...structuredClone(activeClip),
                      durationSec: Math.max(0.5, Math.min(12, Number(e.target.value) || 2.5)),
                    })
                  }
                  className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-0.5 font-mono"
                />
              </label>
              <label className="flex items-center justify-between gap-1">
                <span>Velocidad</span>
                <input
                  type="number"
                  min={0.25}
                  max={2.5}
                  step={0.1}
                  value={activeClip.speed}
                  onChange={(e) =>
                    commitClipChange({
                      ...structuredClone(activeClip),
                      speed: Math.max(0.25, Math.min(2.5, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-0.5 font-mono"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="hs-kf-add"
                onClick={() => {
                  const base: HumanAnimationKeyframe = activeKf
                    ? {
                        ...structuredClone(activeKf),
                        id: `kf-${Date.now().toString(36)}`,
                        timeSec: Number(clipTimeSec.toFixed(2)),
                      }
                    : {
                        id: `kf-${Date.now().toString(36)}`,
                        timeSec: Number(clipTimeSec.toFixed(2)),
                        posePreset: 'neutral',
                        expression: 'sonrisa',
                        expressionWeight: 0.6,
                        handPose: 'relajada',
                        easing: 'ease_in_out',
                      };
                  const updated = upsertClipKeyframe(activeClip, base);
                  const idx = updated.keyframes.findIndex((k) => k.id === base.id);
                  if (idx >= 0) setSelectedKfIndex(idx);
                  commitClipChange(updated);
                }}
                className="min-h-[32px] rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[10px] font-bold"
              >
                + Clave aquí
              </button>
              <button
                type="button"
                onClick={() => commitClipChange(duplicateClipKeyframe(activeClip, safeKfIndex))}
                className="min-h-[32px] rounded-lg border border-slate-300 dark:border-slate-700 text-[10px] font-semibold"
              >
                Duplicar kf
              </button>
              <button
                type="button"
                disabled={activeClip.keyframes.length <= 1}
                onClick={() => {
                  const updated = removeClipKeyframe(activeClip, safeKfIndex);
                  setSelectedKfIndex(Math.max(0, safeKfIndex - 1));
                  commitClipChange(updated);
                }}
                className="min-h-[32px] rounded-lg border border-rose-500/40 text-rose-500 text-[10px] font-semibold disabled:opacity-35"
              >
                Quitar kf
              </button>
            </div>
          </div>

          {/* Selected Keyframe Inspector */}
          {activeKf && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                  Fotograma #{safeKfIndex + 1} · {activeKf.timeSec.toFixed(2)}s
                </span>
                <select
                  aria-label="Interpolación del fotograma"
                  value={activeKf.easing}
                  onChange={(e) =>
                    patchActiveKeyframe((kf) => {
                      kf.easing = e.target.value as HumanKeyframeEasingId;
                    })
                  }
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-1 text-[10px] font-semibold"
                >
                  {EASING_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1 text-[10px] font-semibold">
                  <span>Pose base</span>
                  <select
                    value={activeKf.posePreset}
                    onChange={(e) =>
                      patchActiveKeyframe((kf) => {
                        kf.posePreset = e.target.value as HumanPosePresetId;
                      })
                    }
                    className="w-full min-h-[32px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 text-[11px]"
                  >
                    {HUMAN_POSE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-[10px] font-semibold">
                  <span>Locomoción</span>
                  <select
                    value={activeKf.locomotion ?? 'reposo'}
                    onChange={(e) =>
                      patchActiveKeyframe((kf) => {
                        kf.locomotion = e.target.value as HumanLocomotionModeId;
                      })
                    }
                    className="w-full min-h-[32px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 text-[11px]"
                  >
                    {HUMAN_LOCOMOTION_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-[10px] font-semibold">
                  <span>Expresión</span>
                  <select
                    value={activeKf.expression}
                    onChange={(e) =>
                      patchActiveKeyframe((kf) => {
                        kf.expression = e.target.value as HumanExpressionId;
                      })
                    }
                    className="w-full min-h-[32px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 text-[11px]"
                  >
                    {HUMAN_EXPRESSIONS.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-[10px] font-semibold">
                  <span>Visema / Boca</span>
                  <select
                    value={activeKf.viseme ?? 'silencio'}
                    onChange={(e) =>
                      patchActiveKeyframe((kf) => {
                        const v = e.target.value as HumanVisemeId;
                        kf.viseme = v;
                        kf.visemeStrength = v === 'silencio' ? 0 : 0.65;
                      })
                    }
                    className="w-full min-h-[32px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 text-[11px]"
                  >
                    {HUMAN_VISEMES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-[10px] font-semibold">
                  <span>Mano izquierda</span>
                  <select
                    value={activeKf.leftHandPose ?? activeKf.handPose}
                    onChange={(e) =>
                      patchActiveKeyframe((kf) => {
                        kf.leftHandPose = e.target.value as HumanHandPoseId;
                      })
                    }
                    className="w-full min-h-[32px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 text-[11px]"
                  >
                    {HUMAN_HAND_POSES.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-[10px] font-semibold">
                  <span>Mano derecha</span>
                  <select
                    value={activeKf.rightHandPose ?? activeKf.handPose}
                    onChange={(e) =>
                      patchActiveKeyframe((kf) => {
                        kf.rightHandPose = e.target.value as HumanHandPoseId;
                        kf.handPose = e.target.value as HumanHandPoseId;
                      })
                    }
                    className="w-full min-h-[32px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 text-[11px]"
                  >
                    {HUMAN_HAND_POSES.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Root Position & Yaw */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Posición y giro raíz
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  <label className="space-y-0.5">
                    <span>X ({(activeKf.rootPosition?.[0] ?? 0).toFixed(2)}m)</span>
                    <input
                      type="range"
                      min={-1.5}
                      max={1.5}
                      step={0.05}
                      value={activeKf.rootPosition?.[0] ?? 0}
                      onChange={(e) =>
                        patchActiveKeyframe((kf) => {
                          const p = kf.rootPosition ?? [0, 0, 0];
                          kf.rootPosition = [parseFloat(e.target.value), p[1], p[2]];
                        })
                      }
                      className="w-full accent-orange-500"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Z ({(activeKf.rootPosition?.[2] ?? 0).toFixed(2)}m)</span>
                    <input
                      type="range"
                      min={-1.5}
                      max={1.5}
                      step={0.05}
                      value={activeKf.rootPosition?.[2] ?? 0}
                      onChange={(e) =>
                        patchActiveKeyframe((kf) => {
                          const p = kf.rootPosition ?? [0, 0, 0];
                          kf.rootPosition = [p[0], p[1], parseFloat(e.target.value)];
                        })
                      }
                      className="w-full accent-orange-500"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Giro ({Math.round((activeKf.rootRotationY ?? 0) * DEG)}°)</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={5}
                      value={Math.round((activeKf.rootRotationY ?? 0) * DEG)}
                      onChange={(e) =>
                        patchActiveKeyframe((kf) => {
                          kf.rootRotationY = parseFloat(e.target.value) * RAD;
                        })
                      }
                      className="w-full accent-orange-500"
                    />
                  </label>
                </div>
              </div>

              {/* Arm IK Targets */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold uppercase tracking-wider text-slate-500">
                    Objetivo IK brazo derecho
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      patchActiveKeyframe((kf) => {
                        kf.rightArmIK = kf.rightArmIK ? null : [-0.14, 1.26, 0.34];
                      })
                    }
                    className={`px-2 py-0.5 rounded font-bold ${
                      activeKf.rightArmIK
                        ? 'bg-orange-600 text-white'
                        : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {activeKf.rightArmIK ? 'IK Activo' : 'Activar IK'}
                  </button>
                </div>
                {activeKf.rightArmIK && (
                  <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                    {(['X', 'Y', 'Z'] as const).map((axis, axIdx) => (
                      <label key={axis} className="space-y-0.5">
                        <span>
                          {axis} ({activeKf.rightArmIK![axIdx]!.toFixed(2)})
                        </span>
                        <input
                          type="range"
                          min={axIdx === 1 ? 0.25 : -0.55}
                          max={axIdx === 1 ? 1.85 : 0.65}
                          step={0.02}
                          value={activeKf.rightArmIK![axIdx]}
                          onChange={(e) =>
                            patchActiveKeyframe((kf) => {
                              const cur: [number, number, number] = kf.rightArmIK
                                ? [...kf.rightArmIK]
                                : [-0.14, 1.26, 0.34];
                              cur[axIdx] = parseFloat(e.target.value);
                              kf.rightArmIK = cur;
                            })
                          }
                          className="w-full accent-orange-500"
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* 17-Joint Fine Rotation Editor */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <select
                    aria-label="Articulación a editar"
                    value={selectedJoint}
                    onChange={(e) => setSelectedJoint(e.target.value as HumanJointId)}
                    className="flex-1 min-h-[30px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-[11px] font-semibold"
                  >
                    {CANONICAL_HUMAN_JOINTS.map((j) => (
                      <option key={j.id} value={j.id}>
                        Articulación: {j.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      patchActiveKeyframe((kf) => {
                        if (kf.jointOffsets) delete kf.jointOffsets[selectedJoint];
                      })
                    }
                    className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[10px] font-semibold"
                  >
                    Cero
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  {(['Pitch X', 'Yaw Y', 'Roll Z'] as const).map((lbl, idx) => (
                    <label key={lbl} className="space-y-0.5">
                      <span>
                        {lbl} ({Math.round(jointOffset[idx]! * DEG)}°)
                      </span>
                      <input
                        type="range"
                        min={-85}
                        max={85}
                        step={2}
                        value={Math.round(jointOffset[idx]! * DEG)}
                        onChange={(e) =>
                          patchActiveKeyframe((kf) => {
                            const prev = kf.jointOffsets?.[selectedJoint] ?? [0, 0, 0];
                            const next: [number, number, number] = [prev[0], prev[1], prev[2]];
                            next[idx] = parseFloat(e.target.value) * RAD;
                            kf.jointOffsets = { ...(kf.jointOffsets ?? {}), [selectedJoint]: next };
                          })
                        }
                        className="w-full accent-orange-500"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
