/**
 * SOUND FX STUDIO 2.0 — Estudio independiente de efectos sonoros, foley, variantes y capas
 * Pedro Unified Studio — Audio Studio 2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Dice5,
  Download,
  FolderPlus,
  Layers,
  Play,
  Plus,
  RefreshCw,
  Save,
  Square,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  SOUND_EFFECT_CATALOG,
  SOUND_FX_CATEGORIES,
  generateSoundEffectVariants,
  renderLayeredSoundEffect,
  synthesizeSoundEffectStereo,
  type RenderedStereoSfx,
  type SoundEffectId,
  type SoundFxCategoryId,
  type SoundLayerItem,
} from './soundEngine';
import { encodePcmToWavBlob, VOICE_SAMPLE_RATE } from './voiceEngine';
import { saveAudioLibraryAsset, setAudioStudioHandoff } from './audioLibrary';

export interface SoundFxStudioWorkspaceProps {
  onBack?: () => void;
  embedded?: boolean;
  onNavigateAudioTab?: (tab: 'mixer' | 'library') => void;
}

const LAYER_PRESETS: readonly {
  name: string;
  layers: SoundLayerItem[];
}[] = [
  {
    name: 'Encendido de Consola Sci-Fi + Chispa',
    layers: [
      { id: 'lp-1', effectId: 'zumbido_maquinaria', offsetSec: 0, durationSec: 1.6, gain: 0.55, pitch: 1.0, pan: 0, reverbWet: 0.18 },
      { id: 'lp-2', effectId: 'chispa_electrica', offsetSec: 0.25, durationSec: 0.42, gain: 0.85, pitch: 1.12, pan: -0.35, distortion: 0.25 },
      { id: 'lp-3', effectId: 'senal_scifi_radar', offsetSec: 0.52, durationSec: 1.05, gain: 0.78, pitch: 1.0, pan: 0.25, reverbWet: 0.35 },
    ],
  },
  {
    name: 'Impacto Cinematográfico Pesado',
    layers: [
      { id: 'lp-4', effectId: 'whoosh_golpe', offsetSec: 0, durationSec: 0.28, gain: 0.8, pitch: 0.92, pan: -0.2 },
      { id: 'lp-5', effectId: 'impacto_estilizado', offsetSec: 0.16, durationSec: 0.38, gain: 1.0, pitch: 0.95, pan: 0, depthSub: 0.55 },
      { id: 'lp-6', effectId: 'golpe_subgrave_cine', offsetSec: 0.18, durationSec: 1.1, gain: 0.72, pitch: 0.9, pan: 0, reverbWet: 0.3 },
    ],
  },
  {
    name: 'Tormenta en Observatorio Nocturno',
    layers: [
      { id: 'lp-7', effectId: 'lluvia_nocturna', offsetSec: 0, durationSec: 3.4, gain: 0.65, pitch: 1.0, pan: -0.15 },
      { id: 'lp-8', effectId: 'viento_industrial', offsetSec: 0.2, durationSec: 3.0, gain: 0.52, pitch: 0.88, pan: 0.25 },
      { id: 'lp-9', effectId: 'trueno_lejano', offsetSec: 0.45, durationSec: 2.8, gain: 0.88, pitch: 0.92, pan: 0, depthSub: 0.5, reverbWet: 0.42 },
    ],
  },
];

export const SoundFxStudioWorkspace: React.FC<SoundFxStudioWorkspaceProps> = ({
  onBack,
  embedded = false,
  onNavigateAudioTab,
}) => {
  const [mode, setMode] = useState<'single' | 'layers'>('single');
  const [activeCategory, setActiveCategory] = useState<SoundFxCategoryId | 'todas'>('todas');
  const [selectedId, setSelectedId] = useState<SoundEffectId>('senal_scifi_radar');
  const [customName, setCustomName] = useState<string>('Señal de radar / baliza espacial');

  // Parameters
  const [durationSec, setDurationSec] = useState<number>(1.1);
  const [intensity, setIntensity] = useState<number>(1.0);
  const [pitch, setPitch] = useState<number>(1.0);
  const [depthSub, setDepthSub] = useState<number>(0.15);
  const [speed, setSpeed] = useState<number>(1.0);
  const [resonance, setResonance] = useState<number>(0.4);
  const [reverbWet, setReverbWet] = useState<number>(0.22);
  const [distortion, setDistortion] = useState<number>(0);
  const [distanceMeters, setDistanceMeters] = useState<number>(2.4);
  const [stereoPan, setStereoPan] = useState<number>(0);
  const [variantSeed, setVariantSeed] = useState<number>(1);

  // Layering state
  const [layers, setLayers] = useState<SoundLayerItem[]>(() =>
    LAYER_PRESETS[0]!.layers.map((l) => ({ ...l }))
  );
  const [layerMixName, setLayerMixName] = useState<string>(LAYER_PRESETS[0]!.name);

  // Multi-variant preview list
  const [variants, setVariants] = useState<Array<{ variantSeed: number; audio: RenderedStereoSfx }>>([]);

  // Audio playback & render state
  const [rendered, setRendered] = useState<RenderedStereoSfx | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Sound FX Studio 2.0 listo: 17 categorías, generador de variantes y mezclador de capas sonoras.'
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const filteredCatalog = useMemo(() => {
    if (activeCategory === 'todas') return SOUND_EFFECT_CATALOG;
    return SOUND_EFFECT_CATALOG.filter((s) => s.fxCategory === activeCategory);
  }, [activeCategory]);

  const activeSpec = useMemo(
    () => SOUND_EFFECT_CATALOG.find((s) => s.id === selectedId) ?? SOUND_EFFECT_CATALOG[0]!,
    [selectedId]
  );

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0c1017';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.stroke();

    if (!rendered || rendered.left.length === 0) return;
    const step = Math.max(1, Math.floor(rendered.left.length / w));
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      let min = 1;
      let max = -1;
      const start = x * step;
      const end = Math.min(rendered.left.length, start + step);
      for (let i = start; i < end; i++) {
        const v = (rendered.left[i]! + rendered.right[i]!) * 0.5;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      ctx.moveTo(x, h * 0.5 - max * (h * 0.42));
      ctx.lineTo(x, h * 0.5 - min * (h * 0.42));
    }
    ctx.stroke();
  }, [rendered]);

  const playRendered = useCallback((out: RenderedStereoSfx, autoPlay: boolean, label: string) => {
    setRendered(out);
    const blob = encodePcmToWavBlob([out.left, out.right], out.sampleRate);
    const nextUrl = URL.createObjectURL(blob);
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    setStatusMessage(`${label} (${out.durationSec.toFixed(2)}s · 24 kHz estéreo).`);
    if (autoPlay && audioRef.current) {
      audioRef.current.src = nextUrl;
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    }
  }, []);

  const generateCurrent = useCallback(
    (autoPlay = false, overrideSeed?: number) => {
      if (mode === 'layers') {
        const out = renderLayeredSoundEffect(layers, VOICE_SAMPLE_RATE);
        playRendered(out, autoPlay, `Capa compuesta «${layerMixName}»`);
        return out;
      }
      const seed = overrideSeed ?? variantSeed;
      const out = synthesizeSoundEffectStereo({
        id: selectedId,
        sampleRate: VOICE_SAMPLE_RATE,
        durationSec,
        intensity,
        pitch,
        depthSub,
        speed,
        resonance,
        reverbWet,
        distortion,
        distanceMeters,
        stereoPan,
        variantSeed: seed,
      });
      playRendered(out, autoPlay, `${activeSpec.label} (var #${seed})`);
      return out;
    },
    [
      activeSpec.label,
      depthSub,
      distanceMeters,
      distortion,
      durationSec,
      intensity,
      layerMixName,
      layers,
      mode,
      pitch,
      playRendered,
      resonance,
      reverbWet,
      selectedId,
      speed,
      stereoPan,
      variantSeed,
    ]
  );

  useEffect(() => {
    generateCurrent(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectSfx = (id: SoundEffectId) => {
    const spec = SOUND_EFFECT_CATALOG.find((s) => s.id === id);
    setSelectedId(id);
    if (spec) {
      setDurationSec(spec.defaultDurationSec);
      setCustomName(spec.label);
    }
    setVariants([]);
  };

  const handleGenerateFourVariants = () => {
    const batch = generateSoundEffectVariants(
      {
        id: selectedId,
        sampleRate: VOICE_SAMPLE_RATE,
        durationSec,
        intensity,
        pitch,
        depthSub,
        speed,
        resonance,
        reverbWet,
        distortion,
        distanceMeters,
        stereoPan,
        variantSeed: variantSeed + 1,
      },
      4
    );
    setVariants(batch);
    setVariantSeed(batch[0]!.variantSeed);
    playRendered(batch[0]!.audio, true, `4 variantes orgánicas generadas para ${activeSpec.label}`);
  };

  const handleSaveToLibrary = (sendToMixer = false) => {
    const out = rendered ?? generateCurrent(false);
    const isAmb =
      mode === 'single' &&
      (activeSpec.fxCategory === 'ambientes_urbanos_domesticos' ||
        activeSpec.fxCategory === 'clima' ||
        activeSpec.fxCategory === 'naturaleza');
    const name = mode === 'layers' ? layerMixName.trim() || 'Efecto en capas' : customName.trim() || activeSpec.label;
    const saved = saveAudioLibraryAsset({
      name,
      category: isAmb ? 'ambiente' : 'sfx',
      subcategory:
        mode === 'layers'
          ? 'Capas compuestas'
          : SOUND_FX_CATEGORIES.find((c) => c.id === activeSpec.fxCategory)?.label ?? 'SFX',
      tags:
        mode === 'layers'
          ? ['capas', ...layers.map((l) => l.effectId)]
          : [activeSpec.fxCategory, selectedId, `seed-${variantSeed}`],
      durationSec: out.durationSec,
      sampleRate: out.sampleRate,
      channels: 2,
      format: 'wav',
      provenance: 'sound_fx_studio',
      generationConfig:
        mode === 'layers'
          ? { mode: 'layers', layers }
          : {
              mode: 'single',
              selectedId,
              durationSec,
              intensity,
              pitch,
              depthSub,
              speed,
              resonance,
              reverbWet,
              distortion,
              distanceMeters,
              stereoPan,
              variantSeed,
            },
      payload: {
        left: out.left,
        right: out.right,
        wavBlob: encodePcmToWavBlob([out.left, out.right], out.sampleRate),
      },
    });
    if (sendToMixer) {
      setAudioStudioHandoff({
        target: 'audio_mixer',
        assetIds: [saved.id],
        title: saved.name,
      });
      onNavigateAudioTab?.('mixer');
      setStatusMessage(`«${saved.name}» guardado en Biblioteca y enviado a Audio Mixer.`);
    } else {
      setStatusMessage(`«${saved.name}» guardado en la Biblioteca Universal de Audio Studio 2.0.`);
    }
  };

  const handleDownloadWav = () => {
    if (!rendered) return;
    const blob = encodePcmToWavBlob([rendered.left, rendered.right], rendered.sampleRate);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sfx_${mode === 'layers' ? 'capas' : selectedId}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 45_000);
    setStatusMessage('Efecto sonoro WAV estéreo descargado.');
  };

  const handlePlayToggle = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) {
      generateCurrent(true);
      return;
    }
    if (isPlaying) {
      el.pause();
      el.currentTime = 0;
      setIsPlaying(false);
    } else {
      el.src = audioUrl;
      el.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  return (
    <div
      className={`flex flex-col bg-[#0b0f17] text-slate-100 ${
        embedded ? 'h-full min-h-0' : 'min-h-full'
      }`}
    >
      <audio
        ref={audioRef}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        className="hidden"
      />

      {/* Sub-header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#111723] px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          {!embedded && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver
            </button>
          )}
          <h2 className="text-sm font-semibold tracking-tight text-white flex items-center gap-2">
            <Zap className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Sound FX Studio 2.0</span>
            <span className="text-xs font-normal text-slate-400 hidden sm:inline">
              · 17 categorías · {SOUND_EFFECT_CATALOG.length} generadores · Variantes · Capas
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              mode === 'single'
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            Generador SFX (17 cat.)
          </button>
          <button
            type="button"
            onClick={() => setMode('layers')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              mode === 'layers'
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Mezcla por Capas ({layers.length})
          </button>
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#111723] px-3.5 py-2 text-xs text-slate-300">
            <span>{statusMessage}</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {rendered ? `${rendered.durationSec.toFixed(2)}s estéreo` : '24 kHz estéreo'}
            </span>
          </div>

          {mode === 'layers' ? (
            <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Sistema de Capas Sonoras (Efectos Compuestos)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Combina múltiples sonidos con desfase, ganancia, tono y paneo estéreo para crear efectos complejos.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {LAYER_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setLayerMixName(preset.name);
                        setLayers(preset.layers.map((l) => ({ ...l })));
                      }}
                      className="rounded-md border border-white/10 bg-[#0b0f17] px-2.5 py-1 text-[11px] text-slate-300 hover:border-emerald-400/50 hover:text-white"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={layerMixName}
                  onChange={(e) => setLayerMixName(e.target.value)}
                  placeholder="Nombre del efecto compuesto..."
                  className="flex-1 min-w-[200px] rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    setLayers((prev) => [
                      ...prev,
                      {
                        id: `layer-${Date.now()}`,
                        effectId: selectedId,
                        offsetSec: 0.2,
                        gain: 0.8,
                        pitch: 1.0,
                        pan: 0,
                        reverbWet: 0.15,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar Capa
                </button>
              </div>

              <div className="space-y-2">
                {layers.map((layer, idx) => (
                  <div
                    key={layer.id}
                    className="grid gap-2 sm:grid-cols-12 items-center rounded-lg border border-white/10 bg-[#0b0f17] p-2.5"
                  >
                    <div className="sm:col-span-4 flex items-center gap-2">
                      <span className="font-mono text-[11px] text-slate-500 w-5">#{idx + 1}</span>
                      <select
                        value={layer.effectId}
                        onChange={(e) =>
                          setLayers((prev) =>
                            prev.map((l) =>
                              l.id === layer.id
                                ? { ...l, effectId: e.target.value as SoundEffectId }
                                : l
                            )
                          )
                        }
                        className="w-full rounded border border-white/10 bg-[#111723] px-2 py-1 text-xs text-white"
                      >
                        {SOUND_EFFECT_CATALOG.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="sm:col-span-2 text-[11px] text-slate-400">
                      Inicio: <span className="font-mono text-emerald-300">{layer.offsetSec.toFixed(2)}s</span>
                      <input
                        type="range"
                        min={0}
                        max={3}
                        step={0.05}
                        value={layer.offsetSec}
                        onChange={(e) =>
                          setLayers((prev) =>
                            prev.map((l) =>
                              l.id === layer.id ? { ...l, offsetSec: Number(e.target.value) } : l
                            )
                          )
                        }
                        className="w-full accent-emerald-400"
                      />
                    </label>

                    <label className="sm:col-span-2 text-[11px] text-slate-400">
                      Ganancia: <span className="font-mono text-emerald-300">{Math.round(layer.gain * 100)}%</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1.4}
                        step={0.05}
                        value={layer.gain}
                        onChange={(e) =>
                          setLayers((prev) =>
                            prev.map((l) =>
                              l.id === layer.id ? { ...l, gain: Number(e.target.value) } : l
                            )
                          )
                        }
                        className="w-full accent-emerald-400"
                      />
                    </label>

                    <label className="sm:col-span-2 text-[11px] text-slate-400">
                      Tono: <span className="font-mono text-emerald-300">{layer.pitch.toFixed(2)}x</span>
                      <input
                        type="range"
                        min={0.55}
                        max={1.7}
                        step={0.05}
                        value={layer.pitch}
                        onChange={(e) =>
                          setLayers((prev) =>
                            prev.map((l) =>
                              l.id === layer.id ? { ...l, pitch: Number(e.target.value) } : l
                            )
                          )
                        }
                        className="w-full accent-emerald-400"
                      />
                    </label>

                    <label className="sm:col-span-1 text-[11px] text-slate-400">
                      Pan: <span className="font-mono text-slate-300">{layer.pan.toFixed(1)}</span>
                      <input
                        type="range"
                        min={-1}
                        max={1}
                        step={0.1}
                        value={layer.pan}
                        onChange={(e) =>
                          setLayers((prev) =>
                            prev.map((l) =>
                              l.id === layer.id ? { ...l, pan: Number(e.target.value) } : l
                            )
                          )
                        }
                        className="w-full accent-sky-400"
                      />
                    </label>

                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        aria-label={`Eliminar capa ${idx + 1}`}
                        onClick={() => setLayers((prev) => prev.filter((l) => l.id !== layer.id))}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-12">
              {/* Left: 17 Categories & Catalog */}
              <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#111723] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    17 Categorías de Efectos Sonoros
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {filteredCatalog.length} sonidos
                  </span>
                </div>

                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('todas')}
                    className={`rounded px-2 py-1 text-[11px] font-medium ${
                      activeCategory === 'todas'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Todas
                  </button>
                  {SOUND_FX_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`rounded px-2 py-1 text-[11px] font-medium ${
                        activeCategory === cat.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
                  {filteredCatalog.map((item) => {
                    const active = item.id === selectedId;
                    const catLabel =
                      SOUND_FX_CATEGORIES.find((c) => c.id === item.fxCategory)?.label ??
                      item.fxCategory;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectSfx(item.id)}
                        className={`w-full text-left rounded-lg border p-2.5 transition ${
                          active
                            ? 'border-emerald-400/70 bg-emerald-500/10'
                            : 'border-white/10 bg-[#0b0f17] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white truncate">
                            {item.label}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                            {item.defaultDurationSec}s
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                          {catLabel} · {item.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Physical / Acoustic Parameter Controls */}
              <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{activeSpec.label}</h3>
                    <p className="text-xs text-slate-400">{activeSpec.description}</p>
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Nombre al guardar en Biblioteca</span>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs text-white"
                  />
                </label>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {(
                    [
                      ['Duración (s)', durationSec, 0.15, 6.0, 0.05, setDurationSec, (v: number) => `${v.toFixed(2)}s`],
                      ['Intensidad', intensity, 0.25, 1.5, 0.05, setIntensity, (v: number) => `${Math.round(v * 100)}%`],
                      ['Frecuencia / Tono', pitch, 0.55, 1.85, 0.05, setPitch, (v: number) => `${v.toFixed(2)}x`],
                      ['Profundidad sub', depthSub, 0, 1, 0.05, setDepthSub, (v: number) => `${Math.round(v * 100)}%`],
                      ['Velocidad', speed, 0.5, 2.0, 0.05, setSpeed, (v: number) => `${v.toFixed(2)}x`],
                      ['Resonancia', resonance, 0, 1, 0.05, setResonance, (v: number) => `${Math.round(v * 100)}%`],
                      ['Reverberación', reverbWet, 0, 0.8, 0.04, setReverbWet, (v: number) => `${Math.round(v * 100)}%`],
                      ['Distorsión', distortion, 0, 1, 0.05, setDistortion, (v: number) => `${Math.round(v * 100)}%`],
                      ['Distancia (m)', distanceMeters, 0.5, 24, 0.5, setDistanceMeters, (v: number) => `${v.toFixed(1)} m`],
                      ['Paneo estéreo', stereoPan, -1, 1, 0.1, setStereoPan, (v: number) => (v === 0 ? 'Centro' : v < 0 ? `Izq ${Math.round(-v * 100)}%` : `Der ${Math.round(v * 100)}%`)],
                      ['Semilla variación', variantSeed, 1, 99, 1, setVariantSeed, (v: number) => `#${v}`],
                    ] as const
                  ).map(([label, val, min, max, step, setter, fmt]) => (
                    <label
                      key={label}
                      className="block rounded-lg border border-white/10 bg-[#0b0f17] p-2 space-y-1"
                    >
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">{label}</span>
                        <span className="font-mono text-emerald-300 tabular-nums">{fmt(val)}</span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={val}
                        onChange={(e) => setter(Number(e.target.value))}
                        className="w-full accent-emerald-400"
                      />
                    </label>
                  ))}
                </div>

                {/* Variants strip */}
                {variants.length > 0 && (
                  <div className="rounded-lg border border-white/10 bg-[#0b0f17] p-3 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-300">
                      Variantes generadas (haz clic para audicionar y elegir)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {variants.map((v) => (
                        <button
                          key={v.variantSeed}
                          type="button"
                          onClick={() => {
                            setVariantSeed(v.variantSeed);
                            playRendered(
                              v.audio,
                              true,
                              `${activeSpec.label} — Variante #${v.variantSeed}`
                            );
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-mono ${
                            variantSeed === v.variantSeed
                              ? 'bg-emerald-500 text-slate-950 font-semibold'
                              : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <Volume2 className="h-3 w-3" />
                          Var #{v.variantSeed}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Waveform + Primary Actions */}
          <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
            <canvas
              ref={waveCanvasRef}
              width={860}
              height={96}
              className="w-full h-[96px] rounded-lg border border-white/10"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => generateCurrent(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Generar y Escuchar
              </button>
              <button
                type="button"
                onClick={handlePlayToggle}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Detener' : 'Reproducir'}
              </button>
              {mode === 'single' && (
                <button
                  type="button"
                  onClick={handleGenerateFourVariants}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <Dice5 className="h-3.5 w-3.5 text-amber-400" />
                  Generar 4 Variantes
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSaveToLibrary(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                Guardar en Biblioteca
              </button>
              <button
                type="button"
                onClick={handleDownloadWav}
                disabled={!rendered}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar WAV Estéreo
              </button>
              {onNavigateAudioTab && (
                <button
                  type="button"
                  onClick={() => handleSaveToLibrary(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/20 whitespace-nowrap shrink-0"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  Enviar a Mixer
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SoundFxStudioWorkspace;
