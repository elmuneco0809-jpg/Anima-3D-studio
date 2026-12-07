/**
 * MUSIC STUDIO 2.0 — Estudio independiente de composición cinematográfica y fases musicales
 * Pedro Unified Studio — Audio Studio 2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Dice5,
  Download,
  Film,
  FolderPlus,
  Layers,
  Music,
  Play,
  RefreshCw,
  Save,
  Sliders,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import {
  MUSIC_INSTRUMENT_CATALOG,
  MUSIC_PROGRESSIONS,
  MUSIC_RHYTHM_STYLES,
  MUSIC_SCALES,
  MUSIC_STUDIO_GENRES,
  MUSIC_STUDIO_KEYS,
  createDefaultMusicComposition,
  createDefaultMusicPhases,
  deleteSavedMusicComposition,
  interpretMusicPromptToParams,
  loadSavedMusicCompositions,
  renderMusicStudioComposition,
  saveMusicComposition,
  type MusicGenreId,
  type MusicInstrumentId,
  type MusicKeyId,
  type MusicProgressionId,
  type MusicRhythmStyleId,
  type MusicScaleId,
  type MusicStudioComposition,
  type MusicTimelinePhase,
  type RenderedStereoAudio,
} from './musicEngine';
import { encodePcmToWavBlob, VOICE_SAMPLE_RATE } from './voiceEngine';
import { saveAudioLibraryAsset, setAudioStudioHandoff } from './audioLibrary';

export interface MusicStudioWorkspaceProps {
  onBack?: () => void;
  embedded?: boolean;
  onNavigateAudioTab?: (tab: 'mixer' | 'library') => void;
  onSendToCinemaTimeline?: (composition: MusicStudioComposition) => void;
}

export const MusicStudioWorkspace: React.FC<MusicStudioWorkspaceProps> = ({
  onBack,
  embedded = false,
  onNavigateAudioTab,
  onSendToCinemaTimeline,
}) => {
  const [composition, setComposition] = useState<MusicStudioComposition>(() =>
    createDefaultMusicComposition('ciencia_ficcion')
  );
  const [promptInput, setPromptInput] = useState<string>('');
  const [promptNotice, setPromptNotice] = useState<string | null>(null);
  const [rendered, setRendered] = useState<RenderedStereoAudio | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'compositor' | 'fases'>('compositor');
  const [statusMessage, setStatusMessage] = useState<string>(
    'Music Studio 2.0 listo: 10 presets cinematográficos, 10 instrumentos (incluidas campanas), escalas y línea de fases.'
  );
  const [savedList, setSavedList] = useState<MusicStudioComposition[]>(() =>
    loadSavedMusicCompositions()
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const featuredPresets = useMemo(
    () => MUSIC_STUDIO_GENRES.filter((g) => g.featuredPreset),
    []
  );
  const activeGenreSpec = useMemo(
    () => MUSIC_STUDIO_GENRES.find((g) => g.id === composition.genre) ?? MUSIC_STUDIO_GENRES[0]!,
    [composition.genre]
  );
  const phases: MusicTimelinePhase[] = useMemo(
    () => composition.phases ?? createDefaultMusicPhases(),
    [composition.phases]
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

    // Draw phase markers behind waveform
    phases.forEach((ph, idx) => {
      const x1 = ph.startRatio * w;
      const x2 = ph.endRatio * w;
      ctx.fillStyle =
        ph.kind === 'silencio'
          ? 'rgba(15,23,42,0.7)'
          : ph.kind === 'climax'
            ? 'rgba(245,158,11,0.09)'
            : idx % 2 === 0
              ? 'rgba(56,189,248,0.05)'
              : 'rgba(148,163,184,0.04)';
      ctx.fillRect(x1, 0, Math.max(1, x2 - x1), h);
      if (idx > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo(x1, 0);
        ctx.lineTo(x1, h);
        ctx.stroke();
      }
    });

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.stroke();

    if (!rendered || rendered.left.length === 0) return;
    const pcm = rendered.left;
    const step = Math.max(1, Math.floor(pcm.length / w));
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      let min = 1;
      let max = -1;
      const start = x * step;
      const end = Math.min(pcm.length, start + step);
      for (let i = start; i < end; i++) {
        const v = pcm[i]!;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      ctx.moveTo(x, h * 0.5 - max * (h * 0.42));
      ctx.lineTo(x, h * 0.5 - min * (h * 0.42));
    }
    ctx.stroke();
  }, [rendered, phases]);

  const generateAudio = useCallback(
    (autoPlay = false, targetComp?: MusicStudioComposition) => {
      const comp = targetComp ?? composition;
      const out = renderMusicStudioComposition(comp, VOICE_SAMPLE_RATE);
      setRendered(out);
      const blob = encodePcmToWavBlob([out.left, out.right], out.sampleRate);
      const url = URL.createObjectURL(blob);
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setStatusMessage(
        `«${comp.name}» generado (${out.durationSec.toFixed(1)}s · ${comp.tempoBpm} BPM · ${comp.key} · var #${comp.variantSeed ?? 1}).`
      );
      if (autoPlay && audioRef.current) {
        audioRef.current.src = url;
        audioRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {});
      }
      return out;
    },
    [composition]
  );

  useEffect(() => {
    generateAudio(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectGenre = (genreId: MusicGenreId) => {
    const next = createDefaultMusicComposition(genreId);
    next.durationSec = composition.durationSec;
    setComposition(next);
    generateAudio(false, next);
  };

  const handleApplyPromptTranslator = () => {
    if (!promptInput.trim()) {
      setStatusMessage('Escribe una descripción musical (ej. "terror psicológico lento con campanas y cuerdas").');
      return;
    }
    const res = interpretMusicPromptToParams(promptInput);
    res.composition.durationSec = composition.durationSec;
    setComposition(res.composition);
    setPromptNotice(`${res.matchedHints.join(' · ')} — ${res.honestNotice}`);
    generateAudio(true, res.composition);
  };

  const handleNewVariant = () => {
    const next: MusicStudioComposition = {
      ...composition,
      id: `mus-comp-${Date.now()}`,
      variantSeed: (composition.variantSeed ?? 1) + 1,
    };
    setComposition(next);
    generateAudio(true, next);
  };

  const handlePlayToggle = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) {
      generateAudio(true);
      return;
    }
    if (isPlaying) {
      el.pause();
      el.currentTime = 0;
      setIsPlaying(false);
    } else {
      el.src = audioUrl;
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setStatusMessage('Toca de nuevo para reproducir audio en el navegador.'));
    }
  };

  const handleSaveToLibrary = (sendToMixer = false) => {
    const out = rendered ?? generateAudio(false);
    const wavBlob = encodePcmToWavBlob([out.left, out.right], out.sampleRate);
    const saved = saveAudioLibraryAsset({
      name: composition.name,
      category: 'musica',
      subcategory: activeGenreSpec.label,
      tags: [
        composition.genre,
        composition.key,
        composition.scale ?? 'menor_natural',
        `${composition.tempoBpm}bpm`,
      ],
      durationSec: out.durationSec,
      sampleRate: out.sampleRate,
      channels: 2,
      format: 'wav',
      provenance: 'music_studio',
      generationConfig: { ...composition },
      honestNotice:
        'Composición estéreo generada localmente por Music Engine 2.0 (10 instrumentos procedurales + reverberación Schroeder).',
      payload: {
        left: out.left,
        right: out.right,
        wavBlob,
      },
    });
    setSavedList(saveMusicComposition({ ...composition, id: saved.id }));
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
    a.download = `musica_${composition.genre}_${composition.tempoBpm}bpm.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 45_000);
    setStatusMessage('Pista musical estéreo WAV descargada.');
  };

  const updateInstrument = (id: MusicInstrumentId, val: number) => {
    setComposition((prev) => ({
      ...prev,
      instruments: { ...prev.instruments, [id]: val },
    }));
  };

  const updatePhase = (phaseId: string, patch: Partial<MusicTimelinePhase>) => {
    setComposition((prev) => ({
      ...prev,
      phases: (prev.phases ?? createDefaultMusicPhases()).map((ph) =>
        ph.id === phaseId ? { ...ph, ...patch } : ph
      ),
    }));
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
            <Music className="h-4 w-4 text-sky-400 shrink-0" />
            <span>Music Studio 2.0</span>
            <span className="text-xs font-normal text-slate-400 hidden sm:inline">
              · 10 presets · 10 instrumentos · Escalas · Fases temporales
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSubTab('compositor')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              activeSubTab === 'compositor'
                ? 'bg-sky-500 text-slate-950'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Compositor e Instrumentos
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('fases')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              activeSubTab === 'fases'
                ? 'bg-sky-500 text-slate-950'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Línea de Fases ({phases.length})
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-6xl space-y-4">
          {/* Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#111723] px-3.5 py-2 text-xs text-slate-300">
            <span>{statusMessage}</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {composition.tempoBpm} BPM · {composition.key} · {composition.durationSec}s estéreo
            </span>
          </div>

          {/* Honest Prompt-to-Parameters Translator */}
          <div className="rounded-xl border border-white/10 bg-[#111723] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="music-prompt-input" className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                Traductor de descripción a parámetros musicales
              </label>
              <span className="text-[11px] text-slate-400">
                Motor procedural local (no es Lyria neuronal)
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="music-prompt-input"
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyPromptTranslator();
                }}
                placeholder="Ej: terror psicológico lento con campanas y cuerdas, o ciencia ficción con sintetizador..."
                className="flex-1 rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2 text-xs text-white placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={handleApplyPromptTranslator}
                className="rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 whitespace-nowrap shrink-0"
              >
                Traducir y Componer
              </button>
            </div>
            {promptNotice && (
              <p className="text-[11px] text-sky-200/80 leading-relaxed">{promptNotice}</p>
            )}
          </div>

          {/* 10 Required Genre Presets */}
          <div className="rounded-xl border border-white/10 bg-[#111723] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                10 Presets Cinematográficos Obligatorios
              </h3>
              <span className="text-[11px] text-slate-400">{activeGenreSpec.description}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {featuredPresets.map((preset) => {
                const active = composition.genre === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectGenre(preset.id)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-sky-400 bg-sky-500/15 text-white'
                        : 'border-white/10 bg-[#0b0f17] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{preset.label}</div>
                    <div className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                      {preset.defaultTempoBpm} BPM · {preset.defaultKey}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeSubTab === 'fases' ? (
            <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Línea Temporal de Fases Musicales
                  </h3>
                  <p className="text-xs text-slate-400">
                    Define cómo evoluciona la intensidad e instrumentación de la pieza desde la introducción hasta la resolución.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setComposition((prev) => ({ ...prev, phases: createDefaultMusicPhases() }))
                  }
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10"
                >
                  Restablecer 5 fases
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {phases.map((ph) => {
                  const startSec = ph.startRatio * composition.durationSec;
                  const endSec = ph.endRatio * composition.durationSec;
                  return (
                    <div
                      key={ph.id}
                      className="rounded-lg border border-white/10 bg-[#0b0f17] p-3 space-y-2"
                    >
                      <div className="text-xs font-semibold text-white">{ph.label}</div>
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {startSec.toFixed(1)}s – {endSec.toFixed(1)}s
                      </div>
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Intensidad</span>
                          <span className="font-mono text-sky-300 tabular-nums">
                            {Math.round(ph.intensityMul * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1.4}
                          step={0.05}
                          value={ph.intensityMul}
                          onChange={(e) =>
                            updatePhase(ph.id, { intensityMul: Number(e.target.value) })
                          }
                          className="w-full accent-sky-400"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-12">
              {/* Musical Parameters */}
              <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Parámetros Musicales
                </h3>

                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Nombre de composición</span>
                  <input
                    type="text"
                    value={composition.name}
                    onChange={(e) =>
                      setComposition((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5 text-xs text-white"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Tonalidad</span>
                    <select
                      value={composition.key}
                      onChange={(e) =>
                        setComposition((prev) => ({ ...prev, key: e.target.value as MusicKeyId }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-white"
                    >
                      {MUSIC_STUDIO_KEYS.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Escala</span>
                    <select
                      value={composition.scale ?? 'menor_natural'}
                      onChange={(e) =>
                        setComposition((prev) => ({
                          ...prev,
                          scale: e.target.value as MusicScaleId,
                        }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-white"
                    >
                      {MUSIC_SCALES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Progresión armónica</span>
                    <select
                      value={composition.progression ?? 'epica'}
                      onChange={(e) =>
                        setComposition((prev) => ({
                          ...prev,
                          progression: e.target.value as MusicProgressionId,
                        }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-white"
                    >
                      {MUSIC_PROGRESSIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Patrón rítmico</span>
                    <select
                      value={composition.rhythmStyle ?? 'pulso_suave'}
                      onChange={(e) =>
                        setComposition((prev) => ({
                          ...prev,
                          rhythmStyle: e.target.value as MusicRhythmStyleId,
                        }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-white"
                    >
                      {MUSIC_RHYTHM_STYLES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="space-y-2.5 pt-1">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Tempo (BPM)</span>
                      <span className="font-mono text-sky-300 tabular-nums">
                        {composition.tempoBpm} BPM
                      </span>
                    </div>
                    <input
                      type="range"
                      min={56}
                      max={160}
                      step={2}
                      value={composition.tempoBpm}
                      onChange={(e) =>
                        setComposition((prev) => ({ ...prev, tempoBpm: Number(e.target.value) }))
                      }
                      className="w-full accent-sky-400"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Duración</span>
                      <span className="font-mono text-sky-300 tabular-nums">
                        {composition.durationSec}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={120}
                      step={4}
                      value={composition.durationSec}
                      onChange={(e) =>
                        setComposition((prev) => ({
                          ...prev,
                          durationSec: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-400"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Intensidad global</span>
                      <span className="font-mono text-sky-300 tabular-nums">
                        {Math.round(composition.intensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={1.3}
                      step={0.05}
                      value={composition.intensity}
                      onChange={(e) =>
                        setComposition((prev) => ({ ...prev, intensity: Number(e.target.value) }))
                      }
                      className="w-full accent-sky-400"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Ambiente / Reverberación</span>
                      <span className="font-mono text-sky-300 tabular-nums">
                        {Math.round(composition.reverbWet * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.65}
                      step={0.02}
                      value={composition.reverbWet}
                      onChange={(e) =>
                        setComposition((prev) => ({ ...prev, reverbWet: Number(e.target.value) }))
                      }
                      className="w-full accent-sky-400"
                    />
                  </label>
                </div>
              </div>

              {/* 10 Virtual Instruments Mixer */}
              <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Orquestación e Instrumentos (10)
                  </h3>
                  <span className="text-[11px] text-slate-400">Incluye Campanas / Celesta</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {MUSIC_INSTRUMENT_CATALOG.map((instSpec) => {
                    const level = composition.instruments[instSpec.id] ?? 0;
                    return (
                      <div
                        key={instSpec.id}
                        className="rounded-lg border border-white/10 bg-[#0b0f17] p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => updateInstrument(instSpec.id, level > 0.05 ? 0 : 0.72)}
                            className={`text-xs font-medium text-left truncate ${
                              level > 0.05 ? 'text-white' : 'text-slate-500 line-through'
                            }`}
                          >
                            {instSpec.shortLabel}
                          </button>
                          <span className="font-mono text-[11px] text-sky-300 tabular-nums">
                            {Math.round(level * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.04}
                          value={level}
                          onChange={(e) => updateInstrument(instSpec.id, Number(e.target.value))}
                          className="w-full accent-sky-400"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Waveform + Actions */}
          <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
            <canvas
              ref={waveCanvasRef}
              width={860}
              height={104}
              className="w-full h-[104px] rounded-lg border border-white/10"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => generateAudio(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 whitespace-nowrap shrink-0"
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
              <button
                type="button"
                onClick={handleNewVariant}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <Dice5 className="h-3.5 w-3.5 text-amber-400" />
                Generar Variante
              </button>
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
              {onSendToCinemaTimeline && (
                <button
                  type="button"
                  onClick={() => onSendToCinemaTimeline(composition)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
                >
                  <Film className="h-3.5 w-3.5" />
                  Usar en Cine
                </button>
              )}
            </div>
          </div>

          {/* Saved Compositions */}
          {savedList.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Composiciones Guardadas ({savedList.length})
              </h3>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {savedList.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setComposition(item);
                        generateAudio(true, item);
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-xs font-medium text-white truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {item.tempoBpm} BPM · {item.key} · {item.durationSec}s
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Eliminar composición ${item.name}`}
                      onClick={() => setSavedList(deleteSavedMusicComposition(item.id))}
                      className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MusicStudioWorkspace;
