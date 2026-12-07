/**
 * AUDIO MIXER 2.0 — Estudio multipista independiente con importación WAV/MP3 (ElevenLabs / Lyria),
 * edición de clips (recorte, desplazamiento, división, duplicación, fades, automatización),
 * EQ de 3 bandas, compresor, normalización y exportación de master + stems individuales WAV.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Download,
  Play,
  Plus,
  RefreshCw,
  Save,
  Scissors,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AUDIO_TRACK_ORDER,
  createDefaultAudioMixerConfig,
  duplicateMixerClip,
  getClipEffectiveDurationSec,
  getClipRawDurationSec,
  renderAudioMasterMix,
  renderIndividualTrackStem,
  splitMixerClip,
  type AudioMixerConfig,
  type AudioTrackId,
  type AudioTrackSettings,
  type MixerClipPlacement,
  type RenderedMasterMix,
} from './audioMixer';
import {
  buildWaveformBars,
  consumeAudioStudioHandoff,
  downloadAudioBlob,
  getAudioLibraryAsset,
  getAudioLibraryBinaryPayload,
  importExternalAudioFile,
  saveAudioLibraryAsset,
  useAudioLibrary,
  type AudioLibraryAsset,
} from './audioLibrary';
import { synthesizeSpanishVoiceCached, VOICE_SAMPLE_RATE } from './voiceEngine';
import { createDefaultMusicComposition, renderMusicStudioComposition } from './musicEngine';
import { synthesizeSoundEffectStereo } from './soundEngine';

export interface AudioMixerWorkspaceProps {
  onBack?: () => void;
  embedded?: boolean;
  onNavigateAudioTab?: (tab: 'subtitles' | 'library') => void;
}

const TRACK_COLORS: Record<AudioTrackId, string> = {
  dialogos: 'bg-amber-500/25 border-amber-400/60 text-amber-100',
  musica: 'bg-sky-500/25 border-sky-400/60 text-sky-100',
  efectos: 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100',
  ambiente: 'bg-teal-500/25 border-teal-400/60 text-teal-100',
  respiracion: 'bg-rose-500/25 border-rose-400/60 text-rose-100',
  foley: 'bg-orange-500/25 border-orange-400/60 text-orange-100',
  narracion: 'bg-violet-500/25 border-violet-400/60 text-violet-100',
};

function defaultTrackForCategory(cat: AudioLibraryAsset['category']): AudioTrackId {
  switch (cat) {
    case 'voz':
    case 'dialogo':
      return 'dialogos';
    case 'musica':
      return 'musica';
    case 'ambiente':
      return 'ambiente';
    case 'sfx':
      return 'efectos';
    default:
      return 'narracion';
  }
}

export const AudioMixerWorkspace: React.FC<AudioMixerWorkspaceProps> = ({
  onBack,
  embedded = false,
}) => {
  const libraryAssets = useAudioLibrary();
  const [config, setConfig] = useState<AudioMixerConfig>(() => createDefaultAudioMixerConfig());
  const [clips, setClips] = useState<MixerClipPlacement[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<AudioTrackId>('dialogos');
  const [mixName, setMixName] = useState<string>('Mezcla Master Audio Studio 2.0');
  const [durationSec, setDurationSec] = useState<number>(16);
  const [importTargetTrack, setImportTargetTrack] = useState<AudioTrackId>('narracion');
  const [masterMix, setMasterMix] = useState<RenderedMasterMix | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Audio Mixer 2.0 listo: importa WAV/MP3 externos (ElevenLabs, Lyria) o agrega recursos de la Biblioteca Universal.'
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) ?? null,
    [clips, selectedClipId]
  );

  const audioCapableLibrary = useMemo(
    () =>
      libraryAssets.filter(
        (a) => a.category !== 'subtitulo' && Boolean(getAudioLibraryBinaryPayload(a.id))
      ),
    [libraryAssets]
  );

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const addLibraryAssetToMixer = useCallback(
    (asset: AudioLibraryAsset, explicitTrack?: AudioTrackId) => {
      const payload = getAudioLibraryBinaryPayload(asset.id);
      if (!payload || (!payload.mono && !payload.left)) {
        setStatusMessage(`«${asset.name}» no tiene PCM en caché activa; genéralo de nuevo desde su estudio.`);
        return;
      }
      const targetTrack = explicitTrack ?? defaultTrackForCategory(asset.category);
      const trackClips = clips.filter((c) => c.trackId === targetTrack);
      const suggestedStart = trackClips.reduce((maxEnd, c) => {
        const end = c.startSec + getClipEffectiveDurationSec(c, VOICE_SAMPLE_RATE);
        return Math.max(maxEnd, end);
      }, 0);

      const newClip: MixerClipPlacement = {
        id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        trackId: targetTrack,
        label: asset.name,
        assetId: asset.id,
        startSec: Number(suggestedStart.toFixed(2)),
        mono: payload.mono,
        left: payload.left,
        right: payload.right,
        gain: 1.0,
        pan: 0,
        fadeInSec: 0.02,
        fadeOutSec: 0.05,
      };
      const rawEnd = newClip.startSec + getClipRawDurationSec(newClip, VOICE_SAMPLE_RATE);
      setClips((prev) => [...prev, newClip]);
      setSelectedClipId(newClip.id);
      setSelectedTrackId(targetTrack);
      setDurationSec((prev) => Math.max(prev, Math.ceil(rawEnd + 1)));
      setStatusMessage(`«${asset.name}» insertado en la pista ${config.tracks[targetTrack].label}.`);
    },
    [clips, config.tracks]
  );

  // Load initial demo clips OR consume incoming handoff from Voice / Music / SFX / Dialogue Studios
  useEffect(() => {
    const handoff = consumeAudioStudioHandoff('audio_mixer');
    if (handoff && handoff.assetIds.length > 0) {
      const added: MixerClipPlacement[] = [];
      let cursor = 0;
      handoff.assetIds.forEach((assetId) => {
        const asset = getAudioLibraryAsset(assetId);
        const payload = getAudioLibraryBinaryPayload(assetId);
        if (!asset || !payload || (!payload.mono && !payload.left)) return;
        const trackId = defaultTrackForCategory(asset.category);
        const clip: MixerClipPlacement = {
          id: `clip-ho-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          trackId,
          label: asset.name,
          assetId: asset.id,
          startSec: trackId === 'musica' || trackId === 'ambiente' ? 0 : Number(cursor.toFixed(2)),
          mono: payload.mono,
          left: payload.left,
          right: payload.right,
          gain: 1.0,
          pan: 0,
          fadeInSec: 0.02,
          fadeOutSec: 0.06,
        };
        if (trackId === 'dialogos') cursor += asset.durationSec + 0.35;
        added.push(clip);
      });
      if (added.length > 0) {
        setClips((prev) => [...prev, ...added]);
        setSelectedClipId(added[0]!.id);
        const maxEnd = Math.max(
          14,
          ...added.map((c) => c.startSec + getClipRawDurationSec(c, VOICE_SAMPLE_RATE) + 1)
        );
        setDurationSec((prev) => Math.max(prev, Math.ceil(maxEnd)));
        setStatusMessage(`Recibido desde otro estudio: ${added.length} pista(s) listas en Audio Mixer 2.0.`);
      }
    }
  }, []);

  const handleLoadQuickDemoMix = useCallback(() => {
    const musicComp = createDefaultMusicComposition('ciencia_ficcion');
    musicComp.durationSec = 12;
    const music = renderMusicStudioComposition(musicComp, VOICE_SAMPLE_RATE);
    const voice1 = synthesizeSpanishVoiceCached({
      id: 'mix-demo-v1',
      characterId: 'elena-adult-f',
      profileId: 'voice-elena',
      text: 'Señal detectada en la consola principal.',
      engine: 'formant_es_mx',
      emotion: 'serio',
      speed: 0.98,
      pitchShiftSemitones: 0,
      volume: 1.0,
    });
    const voice2 = synthesizeSpanishVoiceCached({
      id: 'mix-demo-v2',
      characterId: 'entidad-01',
      profileId: 'voice-entidad-01',
      text: 'Atención observatorio. Canal cuatro cero cuatro abierto.',
      engine: 'formant_es_mx',
      emotion: 'serio',
      speed: 0.9,
      pitchShiftSemitones: 0,
      volume: 1.0,
    });
    const sfxRadar = synthesizeSoundEffectStereo({
      id: 'senal_scifi_radar',
      sampleRate: VOICE_SAMPLE_RATE,
      durationSec: 1.1,
      reverbWet: 0.3,
    });
    const amb = synthesizeSoundEffectStereo({
      id: 'ambiente_observatorio',
      sampleRate: VOICE_SAMPLE_RATE,
      durationSec: 12,
    });

    const nextClips: MixerClipPlacement[] = [
      {
        id: 'demo-mix-mus',
        trackId: 'musica',
        label: 'Música Sci-Fi (12s)',
        startSec: 0,
        left: music.left,
        right: music.right,
        gain: 0.85,
        fadeInSec: 0.4,
        fadeOutSec: 1.0,
      },
      {
        id: 'demo-mix-amb',
        trackId: 'ambiente',
        label: 'Ambiente Observatorio',
        startSec: 0,
        left: amb.left,
        right: amb.right,
        gain: 0.7,
        fadeInSec: 0.5,
        fadeOutSec: 0.8,
      },
      {
        id: 'demo-mix-sfx',
        trackId: 'efectos',
        label: 'Baliza Radar Sci-Fi',
        startSec: 0.4,
        left: sfxRadar.left,
        right: sfxRadar.right,
        gain: 0.9,
        pan: -0.25,
      },
      ...(voice1.pcm
        ? [
            {
              id: 'demo-mix-v1',
              trackId: 'dialogos' as AudioTrackId,
              label: 'Elena — Señal detectada',
              startSec: 1.6,
              mono: voice1.pcm,
              gain: 1.05,
              pan: -0.1,
            },
          ]
        : []),
      ...(voice2.pcm
        ? [
            {
              id: 'demo-mix-v2',
              trackId: 'dialogos' as AudioTrackId,
              label: 'ENTIDAD-01 — Canal 404',
              startSec: 5.4,
              mono: voice2.pcm,
              gain: 1.0,
              pan: 0.12,
            },
          ]
        : []),
    ];
    setClips(nextClips);
    setSelectedClipId(nextClips[0]!.id);
    setDurationSec(12);
    setStatusMessage('Proyecto demo multipista cargado (Música + Ambiente + SFX + Elena + ENTIDAD-01).');
  }, []);

  const handleImportExternal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await importExternalAudioFile(file, {
        category: importTargetTrack === 'musica' ? 'musica' : 'externo',
        tags: ['mixer-import', importTargetTrack],
        targetSampleRate: VOICE_SAMPLE_RATE,
      });
      const newClip: MixerClipPlacement = {
        id: `clip-ext-${Date.now()}`,
        trackId: importTargetTrack,
        label: res.asset.name,
        assetId: res.asset.id,
        startSec: 0,
        left: res.left,
        right: res.right,
        gain: 1.0,
        pan: 0,
        fadeInSec: 0.03,
        fadeOutSec: 0.08,
      };
      setClips((prev) => [...prev, newClip]);
      setSelectedClipId(newClip.id);
      setDurationSec((prev) => Math.max(prev, Math.ceil(res.durationSec + 1)));
      setStatusMessage(
        `Archivo externo «${file.name}» (${res.durationSec.toFixed(1)}s) importado en ${config.tracks[importTargetTrack].label} y registrado en Biblioteca.`
      );
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'No se pudo importar el archivo WAV/MP3.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const renderMaster = useCallback(
    (autoPlay = false) => {
      if (clips.length === 0) {
        setStatusMessage('Agrega al menos un clip (o pulsa «Cargar demo multipista») antes de mezclar.');
        return null;
      }
      const computedDur = Math.max(
        durationSec,
        ...clips.map((c) => c.startSec + getClipEffectiveDurationSec(c, VOICE_SAMPLE_RATE) + 0.5)
      );
      const out = renderAudioMasterMix({
        durationSec: computedDur,
        sampleRate: VOICE_SAMPLE_RATE,
        config,
        clips,
      });
      setMasterMix(out);
      const url = URL.createObjectURL(out.wavBlob);
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setStatusMessage(
        `Master estéreo renderizado (${out.durationSec.toFixed(1)}s · pico ${Math.round(out.peakLevel * 100)}%${config.normalizeMaster ? ' · Normalizado' : ''}).`
      );
      if (autoPlay && audioRef.current) {
        audioRef.current.src = url;
        audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
      return out;
    },
    [clips, config, durationSec]
  );

  const handlePlayToggle = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) {
      renderMaster(true);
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

  const handleSaveMasterToLibrary = () => {
    const out = masterMix ?? renderMaster(false);
    if (!out) return;
    const saved = saveAudioLibraryAsset({
      name: mixName.trim() || 'Mezcla Master',
      category: 'mezcla',
      subcategory: 'Master Estéreo Multipista',
      tags: ['master', 'mixer-2.0', `${clips.length}-clips`],
      durationSec: out.durationSec,
      sampleRate: out.sampleRate,
      channels: 2,
      format: 'wav',
      provenance: 'audio_mixer',
      generationConfig: {
        masterVolume: config.masterVolume,
        autoDuckMusicOnDialogue: config.autoDuckMusicOnDialogue,
        normalizeMaster: config.normalizeMaster,
        clipCount: clips.length,
      },
      payload: {
        left: out.left,
        right: out.right,
        wavBlob: out.wavBlob,
      },
    });
    setStatusMessage(`«${saved.name}» guardado en la Biblioteca Universal de Audio Studio 2.0.`);
  };

  const handleExportTrackStem = (trackId: AudioTrackId) => {
    const trackClips = clips.filter((c) => c.trackId === trackId);
    if (trackClips.length === 0) {
      setStatusMessage(`La pista ${config.tracks[trackId].label} no tiene clips para exportar.`);
      return;
    }
    const stem = renderIndividualTrackStem({
      trackId,
      durationSec,
      sampleRate: VOICE_SAMPLE_RATE,
      config,
      clips,
    });
    downloadAudioBlob(stem.wavBlob, `stem_${trackId}.wav`);
    setStatusMessage(`Stem individual «${config.tracks[trackId].label}» exportado (WAV estéreo).`);
  };

  const updateTrack = (trackId: AudioTrackId, patch: Partial<AudioTrackSettings>) => {
    setConfig((prev) => ({
      ...prev,
      tracks: {
        ...prev.tracks,
        [trackId]: { ...prev.tracks[trackId], ...patch },
      },
    }));
  };

  const updateSelectedClip = (patch: Partial<MixerClipPlacement>) => {
    if (!selectedClipId) return;
    setClips((prev) => prev.map((c) => (c.id === selectedClipId ? { ...c, ...patch } : c)));
  };

  const handleSplitSelectedClip = () => {
    if (!selectedClip) return;
    const eff = getClipEffectiveDurationSec(selectedClip, VOICE_SAMPLE_RATE);
    const midpoint = selectedClip.startSec + eff * 0.5;
    const pair = splitMixerClip(selectedClip, midpoint, VOICE_SAMPLE_RATE);
    if (!pair) {
      setStatusMessage('El clip es demasiado corto para dividirlo.');
      return;
    }
    setClips((prev) => prev.flatMap((c) => (c.id === selectedClip.id ? [pair[0], pair[1]] : [c])));
    setSelectedClipId(pair[0].id);
    setStatusMessage(`Clip dividido en dos segmentos no destructivos en ${midpoint.toFixed(2)}s.`);
  };

  const handleDuplicateSelectedClip = () => {
    if (!selectedClip) return;
    const copy = duplicateMixerClip(selectedClip, VOICE_SAMPLE_RATE);
    setClips((prev) => [...prev, copy]);
    setSelectedClipId(copy.id);
    const end = copy.startSec + getClipEffectiveDurationSec(copy, VOICE_SAMPLE_RATE);
    setDurationSec((prev) => Math.max(prev, Math.ceil(end + 1)));
    setStatusMessage('Clip duplicado a continuación en la línea de tiempo.');
  };

  const activeTrack = config.tracks[selectedTrackId];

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
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/wav,audio/mpeg,audio/mp3,audio/ogg,audio/mp4,audio/m4a,audio/webm"
        onChange={handleImportExternal}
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
            <Sliders className="h-4 w-4 text-violet-400 shrink-0" />
            <span>Audio Mixer 2.0</span>
            <span className="text-xs font-normal text-slate-400 hidden sm:inline">
              · Multipista · ElevenLabs / Lyria WAV/MP3 · EQ 3 bandas · Stems
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handleLoadQuickDemoMix}
            className="inline-flex items-center gap-1 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2.5 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Cargar demo multipista
          </button>
          <select
            aria-label="Pista destino para importar archivo"
            value={importTargetTrack}
            onChange={(e) => setImportTargetTrack(e.target.value as AudioTrackId)}
            className="rounded-lg border border-white/10 bg-[#0b0f17] px-2 py-1.5 text-xs text-slate-200"
          >
            {AUDIO_TRACK_ORDER.map((id) => (
              <option key={id} value={id}>
                Importar a: {config.tracks[id].label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg bg-violet-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-400 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar WAV/MP3
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-6xl space-y-4">
          {/* Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#111723] px-3.5 py-2 text-xs text-slate-300">
            <span>{statusMessage}</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {clips.length} clips · {durationSec}s · 7 pistas
            </span>
          </div>

          {/* Multitrack Timeline */}
          <div className="rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Línea de Tiempo Multipista ({durationSec}s)
              </h3>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-slate-400">
                  <span>Duración:</span>
                  <input
                    type="number"
                    min={4}
                    max={180}
                    value={durationSec}
                    onChange={(e) => setDurationSec(Math.max(4, Math.min(180, Number(e.target.value) || 12)))}
                    className="w-16 rounded border border-white/10 bg-[#0b0f17] px-2 py-1 font-mono text-xs text-white"
                  />
                  <span>s</span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              {AUDIO_TRACK_ORDER.map((trackId) => {
                const track = config.tracks[trackId];
                const trackClips = clips.filter((c) => c.trackId === trackId);
                const isSelectedTrack = selectedTrackId === trackId;
                return (
                  <div
                    key={trackId}
                    className={`grid grid-cols-12 gap-2 items-center rounded-lg border p-2 ${
                      isSelectedTrack
                        ? 'border-violet-400/50 bg-[#151c2b]'
                        : 'border-white/10 bg-[#0b0f17]'
                    }`}
                  >
                    {/* Track Header */}
                    <div className="col-span-12 sm:col-span-4 lg:col-span-3 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedTrackId(trackId)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-xs font-semibold text-white truncate">{track.label}</div>
                        <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                          Vol {Math.round(track.volume * 100)}% · Pan {track.pan.toFixed(1)}
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Silenciar pista ${track.label}`}
                          onClick={() => updateTrack(trackId, { muted: !track.muted })}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            track.muted
                              ? 'bg-rose-500 text-white'
                              : 'border border-white/10 bg-white/5 text-slate-300'
                          }`}
                        >
                          M
                        </button>
                        <button
                          type="button"
                          aria-label={`Solo pista ${track.label}`}
                          onClick={() => updateTrack(trackId, { solo: !track.solo })}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            track.solo
                              ? 'bg-amber-400 text-slate-950'
                              : 'border border-white/10 bg-white/5 text-slate-300'
                          }`}
                        >
                          S
                        </button>
                        <button
                          type="button"
                          aria-label={`Exportar stem ${track.label}`}
                          title="Exportar stem WAV de esta pista"
                          onClick={() => handleExportTrackStem(trackId)}
                          className="rounded border border-white/10 bg-white/5 p-1 text-slate-300 hover:bg-white/15"
                        >
                          <Download className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {/* Track Lane */}
                    <div className="col-span-12 sm:col-span-8 lg:col-span-9 relative h-11 rounded bg-[#070a10] border border-white/5 overflow-hidden">
                      {trackClips.length === 0 ? (
                        <div className="flex h-full items-center px-3 text-[11px] text-slate-600">
                          Sin clips en {track.label}
                        </div>
                      ) : (
                        trackClips.map((clip) => {
                          const effDur = getClipEffectiveDurationSec(clip, VOICE_SAMPLE_RATE);
                          const leftPct = Math.min(96, (clip.startSec / Math.max(1, durationSec)) * 100);
                          const widthPct = Math.max(4, Math.min(100 - leftPct, (effDur / Math.max(1, durationSec)) * 100));
                          const bars = buildWaveformBars(clip.left ?? clip.mono, 18);
                          const sel = clip.id === selectedClipId;
                          return (
                            <button
                              key={clip.id}
                              type="button"
                              onClick={() => {
                                setSelectedClipId(clip.id);
                                setSelectedTrackId(trackId);
                              }}
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              className={`absolute top-1 bottom-1 rounded border px-1.5 text-left overflow-hidden flex flex-col justify-between transition ${
                                TRACK_COLORS[trackId]
                              } ${sel ? 'ring-2 ring-white/80 z-10' : 'opacity-90 hover:opacity-100'}`}
                            >
                              <span className="text-[10px] font-medium truncate leading-tight">
                                {clip.label || clip.id}
                              </span>
                              <div className="flex items-end gap-px h-4 opacity-70">
                                {bars.map((b, idx) => (
                                  <span
                                    key={idx}
                                    style={{ height: `${Math.round(b * 100)}%` }}
                                    className="flex-1 bg-current rounded-t-[1px]"
                                  />
                                ))}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom 3-Column Console: Library Picker | Clip Editor | Track EQ & Master */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Insert from Universal Audio Library */}
            <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Biblioteca Universal ({audioCapableLibrary.length})
                </h3>
                <span className="text-[11px] text-slate-400">1 clic para insertar</span>
              </div>
              {audioCapableLibrary.length === 0 ? (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Guarda voces, música o SFX desde sus estudios (o importa un WAV/MP3 de ElevenLabs o Lyria) y aparecerán aquí listos para mezclar.
                </p>
              ) : (
                <div className="max-h-[250px] overflow-y-auto space-y-1.5 pr-1">
                  {audioCapableLibrary.map((asset) => (
                    <div
                      key={asset.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-white truncate">{asset.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                          {asset.category} · {asset.durationSec.toFixed(1)}s
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addLibraryAssetToMixer(asset)}
                        className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-violet-500 whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3 w-3" />
                        Añadir
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Selected Clip Editor (Move, Trim, Split, Duplicate, Fades, Automation) */}
            <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Editor de Clip
                </h3>
                {selectedClip && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleSplitSelectedClip}
                      className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                      title="Dividir clip a la mitad"
                    >
                      <Scissors className="h-3 w-3" />
                      Dividir
                    </button>
                    <button
                      type="button"
                      onClick={handleDuplicateSelectedClip}
                      className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                      title="Duplicar clip"
                    >
                      <Copy className="h-3 w-3" />
                      Duplicar
                    </button>
                    <button
                      type="button"
                      aria-label="Eliminar clip seleccionado"
                      onClick={() => {
                        setClips((prev) => prev.filter((c) => c.id !== selectedClip.id));
                        setSelectedClipId(null);
                      }}
                      className="rounded border border-rose-500/30 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>

              {!selectedClip ? (
                <p className="text-xs text-slate-400">
                  Selecciona un clip en la línea de tiempo para ajustar desplazamiento, recorte, fades, automatización de volumen, dividirlo o duplicarlo.
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="font-medium text-white truncate">{selectedClip.label || selectedClip.id}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-0.5">
                      <span className="text-[11px] text-slate-400">Inicio (s)</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        max={durationSec}
                        value={selectedClip.startSec}
                        onChange={(e) =>
                          updateSelectedClip({ startSec: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-0.5">
                      <span className="text-[11px] text-slate-400">Ganancia</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1.5}
                        step={0.05}
                        value={selectedClip.gain ?? 1}
                        onChange={(e) => updateSelectedClip({ gain: Number(e.target.value) })}
                        className="w-full accent-violet-400"
                      />
                    </label>
                    <label className="block space-y-0.5">
                      <span className="text-[11px] text-slate-400">Recorte inicio (s)</span>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={Math.max(0, getClipRawDurationSec(selectedClip, VOICE_SAMPLE_RATE) - 0.1)}
                        value={selectedClip.trimStartSec ?? 0}
                        onChange={(e) =>
                          updateSelectedClip({ trimStartSec: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-0.5">
                      <span className="text-[11px] text-slate-400">Recorte fin (s)</span>
                      <input
                        type="number"
                        step={0.05}
                        min={0.1}
                        max={getClipRawDurationSec(selectedClip, VOICE_SAMPLE_RATE)}
                        value={
                          selectedClip.trimEndSec ??
                          Number(getClipRawDurationSec(selectedClip, VOICE_SAMPLE_RATE).toFixed(2))
                        }
                        onChange={(e) =>
                          updateSelectedClip({
                            trimEndSec: Math.max(0.1, Number(e.target.value) || 0.1),
                          })
                        }
                        className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-0.5">
                      <span className="text-[11px] text-slate-400">Fade-In (s)</span>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={4}
                        value={selectedClip.fadeInSec ?? 0.02}
                        onChange={(e) =>
                          updateSelectedClip({ fadeInSec: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-0.5">
                      <span className="text-[11px] text-slate-400">Fade-Out (s)</span>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={4}
                        value={selectedClip.fadeOutSec ?? 0.05}
                        onChange={(e) =>
                          updateSelectedClip({ fadeOutSec: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full rounded border border-white/10 bg-[#0b0f17] px-2 py-1 font-mono text-xs text-white"
                      />
                    </label>
                  </div>

                  {/* Automation Curve Presets */}
                  <div className="space-y-1 pt-1">
                    <span className="text-[11px] text-slate-400 block">
                      Automatización de volumen del clip
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          ['Plana', undefined],
                          [
                            'Crescendo',
                            [
                              { timeSec: 0, gain: 0.35 },
                              { timeSec: getClipEffectiveDurationSec(selectedClip, VOICE_SAMPLE_RATE), gain: 1.15 },
                            ],
                          ],
                          [
                            'Descenso',
                            [
                              { timeSec: 0, gain: 1.1 },
                              { timeSec: getClipEffectiveDurationSec(selectedClip, VOICE_SAMPLE_RATE), gain: 0.3 },
                            ],
                          ],
                          [
                            'Valle diálogo',
                            [
                              { timeSec: 0, gain: 1.0 },
                              { timeSec: getClipEffectiveDurationSec(selectedClip, VOICE_SAMPLE_RATE) * 0.35, gain: 0.35 },
                              { timeSec: getClipEffectiveDurationSec(selectedClip, VOICE_SAMPLE_RATE) * 0.7, gain: 0.35 },
                              { timeSec: getClipEffectiveDurationSec(selectedClip, VOICE_SAMPLE_RATE), gain: 1.0 },
                            ],
                          ],
                        ] as const
                      ).map(([label, curve]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() =>
                            updateSelectedClip({
                              automation: curve ? curve.map((pt) => ({ ...pt })) : undefined,
                            })
                          }
                          className="rounded border border-white/10 bg-[#0b0f17] px-2 py-1 text-[11px] text-slate-300 hover:border-violet-400/50 hover:text-white"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Track EQ / Compressor + Master Controls */}
            <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#111723] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Canal: {activeTrack.label}
                </h3>
                <span className="font-mono text-[11px] text-violet-300 tabular-nums">
                  {activeTrack.muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5" />}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <label className="block space-y-0.5">
                  <span className="text-slate-400">Volumen ({Math.round(activeTrack.volume * 100)}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.04}
                    value={activeTrack.volume}
                    onChange={(e) => updateTrack(selectedTrackId, { volume: Number(e.target.value) })}
                    className="w-full accent-violet-400"
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-slate-400">Paneo ({activeTrack.pan.toFixed(1)})</span>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.1}
                    value={activeTrack.pan}
                    onChange={(e) => updateTrack(selectedTrackId, { pan: Number(e.target.value) })}
                    className="w-full accent-violet-400"
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-slate-400">EQ Graves</span>
                  <input
                    type="range"
                    min={-0.8}
                    max={0.8}
                    step={0.05}
                    value={activeTrack.eqLow ?? 0}
                    onChange={(e) => updateTrack(selectedTrackId, { eqLow: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-slate-400">EQ Medios</span>
                  <input
                    type="range"
                    min={-0.8}
                    max={0.8}
                    step={0.05}
                    value={activeTrack.eqMid ?? 0}
                    onChange={(e) => updateTrack(selectedTrackId, { eqMid: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-slate-400">EQ Agudos</span>
                  <input
                    type="range"
                    min={-0.8}
                    max={0.8}
                    step={0.05}
                    value={activeTrack.eqHigh ?? 0}
                    onChange={(e) => updateTrack(selectedTrackId, { eqHigh: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-slate-400">Compresor ({Math.round((activeTrack.compressorAmount ?? 0) * 100)}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={activeTrack.compressorAmount ?? 0}
                    onChange={(e) =>
                      updateTrack(selectedTrackId, { compressorAmount: Number(e.target.value) })
                    }
                    className="w-full accent-amber-400"
                  />
                </label>
              </div>

              {/* Master Bus toggles */}
              <div className="border-t border-white/10 pt-2.5 space-y-1.5 text-xs">
                <label className="flex items-center justify-between text-slate-300 cursor-pointer">
                  <span>Auto-ducking música en diálogo</span>
                  <input
                    type="checkbox"
                    checked={config.autoDuckMusicOnDialogue}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        autoDuckMusicOnDialogue: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-violet-400"
                  />
                </label>
                <label className="flex items-center justify-between text-slate-300 cursor-pointer">
                  <span>Normalización de picos (-0.6 dBFS)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config.normalizeMaster)}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, normalizeMaster: e.target.checked }))
                    }
                    className="h-4 w-4 accent-violet-400"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Master Export Bar */}
          <div className="rounded-xl border border-white/10 bg-[#111723] p-4 flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={mixName}
              onChange={(e) => setMixName(e.target.value)}
              className="flex-1 min-w-[200px] rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2 text-xs text-white"
              placeholder="Nombre de la mezcla master..."
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => renderMaster(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-400 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Mezclar y Escuchar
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
                onClick={handleSaveMasterToLibrary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                Guardar en Biblioteca
              </button>
              <button
                type="button"
                onClick={() => {
                  const out = masterMix ?? renderMaster(false);
                  if (out) downloadAudioBlob(out.wavBlob, `${mixName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'master'}.wav`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar Master WAV
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AudioMixerWorkspace;
