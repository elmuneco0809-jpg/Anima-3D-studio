/**
 * Workspace «¿Sabías que puedes sentarte en una puta silla?» — Archivo Insólito 04/07 (vertical 9:16).
 * Vista previa = exportación (mismo `renderFrame`), línea de tiempo multipista editable (Cinematic Timeline 1.0),
 * inspector de clips, transcripción → subtítulos, Music Engine 2.0 (estilo/semilla/partitura), guardar/abrir,
 * mezcla con compresión lateral, validación medida y exportación por el Universal Export Manager.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  TimelineHistory,
  deserializeTimeline,
  findTrack,
  serializeTimeline,
  setAutomationPoint,
  updateClip,
  updateTrack,
  validateTimeline,
  AUDIO_TRACK_KINDS,
  type CinematicTimelineProject,
  type TimelineAudioSource,
  type TimelineClip,
} from '../../editor/cinematicTimeline';
import { CinematicTimelineEditor } from '../../editor/CinematicTimelineEditor';
import { MUSIC_STYLE_IDS, MUSIC_STYLE_LIBRARY } from '../../audio/musicStyleLibrary';
import type { MusicStyleId } from '../../audio/musicScore';
import { encodeStereoWav } from '../../audio/musicScoreRenderer';
import { SOUND_EFFECT_CATALOG } from '../../audio/soundEngine';
import { downloadAudioBlob, downloadJsonFile } from '../../audio/audioLibrary';
import type { RenderedMasterMix } from '../../audio/audioMixer';
import { HUMAN_GESTURE_IDS, HUMAN_GESTURE_LABELS, HUMAN_MOOD_IDS } from '../../humanStudio/humanGestureLibrary';
import { detectIosSafari, exportUniversalVideo, UniversalExportError } from '../../export/universalExportEngine';
import { universalExportManager } from '../../export/universalExportManager';
import { type ExportResolutionId, type UniversalExportProgressEvent, type UniversalExportResult } from '../../export/universalExportTypes';
import { PRODUCTION_DESCRIPTORS } from '../productionDescriptors';
import {
  SILLA_AUDIO_URL,
  SILLA_PROJECT_ID,
  applyTranscriptToSillaProject,
  createSillaProject,
  sfxSourceKey,
  sillaMusicSpec,
  type SfxPayload,
} from './sillaProject';
import { SILLA_SAMPLE_RATE, buildSillaMasterMix, loadSillaNarration, measureVoiceDominance, renderSillaMusicAsync, renderSillaSfxSources, type SillaMusicRender } from './sillaAudio';
import type { SillaRenderEngine } from './sillaRenderer';

const STORAGE_KEY = 'anima.archivoSilla.project.v1';
const DESCRIPTOR = PRODUCTION_DESCRIPTORS.silla_archivo_insolito;
const EXPORT_OWNER_ID = 'archivoSilla';

export interface ArchivoSillaWorkspaceProps {
  initialTimeSec?: number;
  onBack?: () => void;
}

const btn = 'px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-600 bg-slate-800 text-slate-100 disabled:opacity-40 active:bg-slate-700';
const input = 'w-full rounded-md bg-slate-900 border border-slate-600 px-2 py-1 text-xs text-slate-100';

function loadInitialProject(): CinematicTimelineProject {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const p = deserializeTimeline(raw);
      if (p.id === SILLA_PROJECT_ID) return p;
    }
  } catch {
    /* proyecto guardado corrupto: se usa el original */
  }
  return createSillaProject();
}

export const ArchivoSillaWorkspace: React.FC<ArchivoSillaWorkspaceProps> = ({ initialTimeSec = 0, onBack }) => {
  const historyRef = useRef<TimelineHistory | null>(null);
  if (!historyRef.current) historyRef.current = new TimelineHistory(loadInitialProject());
  const [project, setProject] = useState<CinematicTimelineProject>(historyRef.current.current);
  const [timeSec, setTimeSec] = useState(initialTimeSec);
  const [playing, setPlaying] = useState(false);
  const [selClip, setSelClip] = useState<string | null>(null);
  const [selTrack, setSelTrack] = useState<string | null>('musica');
  const [status, setStatus] = useState('Preparando escena 3D…');
  const [engineReady, setEngineReady] = useState(false);
  const [narration, setNarration] = useState<TimelineAudioSource | null>(null);
  const [music, setMusic] = useState<SillaMusicRender | null>(null);
  const [musicBusy, setMusicBusy] = useState(false);
  const [mix, setMix] = useState<(RenderedMasterMix & { trackPeaks: Record<string, number>; missingSources: string[] }) | null>(null);
  const [dominance, setDominance] = useState<{ minDb: number; medianDb: number } | null>(null);
  const [transcript, setTranscript] = useState('');
  // iPhone: 720p por defecto (en Safari sin WebCodecs de audio se graba en tiempo real; menos píxeles = más cuadros)
  const [resolution, setResolution] = useState<ExportResolutionId>(() => (detectIosSafari() ? '720p' : '1080p'));
  const [exportProgress, setExportProgress] = useState<UniversalExportProgressEvent | null>(null);
  const [exportResult, setExportResult] = useState<UniversalExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [musicStyle, setMusicStyle] = useState<MusicStyleId>(((project.meta.musicSpec as { styleId?: MusicStyleId } | undefined)?.styleId ?? 'documental_cientifico') as MusicStyleId);
  const [musicSeed, setMusicSeed] = useState<number>(((project.meta.musicSpec as { seed?: number } | undefined)?.seed ?? 404) as number);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SillaRenderEngine | null>(null);
  const sfxCache = useRef(new Map<string, TimelineAudioSource>());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const playClock = useRef<{ ctxStart: number; t0: number } | null>(null);
  const timeRef = useRef(timeSec);
  timeRef.current = timeSec;
  const exportingRef = useRef(false);

  const commit = useCallback((next: CinematicTimelineProject, label?: string) => {
    const h = historyRef.current!;
    setProject(h.apply(next));
    if (label) setStatus(`✓ ${label}`);
  }, []);

  // guardado automático (reabrir = el mismo proyecto)
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, serializeTimeline(project));
      } catch {
        /* almacenamiento lleno o privado: el usuario puede descargar el JSON */
      }
    }, 500);
    return () => window.clearTimeout(id);
  }, [project]);

  // motor 3D (perezoso: Three.js + rigs) — un frame de espera para pintar el estado de carga
  useEffect(() => {
    let disposed = false;
    const id = window.setTimeout(async () => {
      const { SillaRenderEngine } = await import('./sillaRenderer');
      if (disposed) return;
      try {
        const eng = new SillaRenderEngine(historyRef.current!.current);
        engineRef.current = eng;
        setEngineReady(true);
        setStatus(`Escena lista · sentarse medido: penetración rígida ${(eng.plan.sit.metrics.rigidPenetrationM * 1000).toFixed(1)} mm, pies ${eng.plan.sit.contact.feetOnFloor ? 'en el suelo' : 'colgando'}, respaldo ${eng.plan.sit.contact.backContact ? 'apoyado' : 'sin apoyo'}`);
      } catch (e) {
        setStatus(`No se pudo iniciar WebGL: ${e instanceof Error ? e.message : String(e)}`);
      }
    }, 30);
    return () => {
      disposed = true;
      window.clearTimeout(id);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setProject(project);
  }, [project]);

  // narración maestra + música (worker)
  useEffect(() => {
    const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
    loadSillaNarration(`${base}${SILLA_AUDIO_URL}`)
      .then((n) => setNarration(n))
      .catch((e) => setStatus(`⚠ Narración: ${e instanceof Error ? e.message : String(e)}`));
  }, []);
  const renderMusic = useCallback((styleId: MusicStyleId, seed: number) => {
    setMusicBusy(true);
    const spec = { ...sillaMusicSpec(seed), styleId };
    renderSillaMusicAsync(spec, SILLA_SAMPLE_RATE).then((m) => {
      setMusic(m);
      setMusicBusy(false);
      const h = historyRef.current!;
      const cur = h.current;
      const clip = cur.clips.find((c) => c.trackId === 'musica');
      let next: CinematicTimelineProject = { ...cur, meta: { ...cur.meta, musicSpec: spec } };
      if (clip) next = { ...next, clips: next.clips.map((c) => (c.id === clip.id ? { ...c, sourceDurationSec: m.rendered.durationSec } : c)) };
      setProject(h.apply(next));
      setStatus(`♪ Música compuesta por el Music Engine 2.0 (${MUSIC_STYLE_LIBRARY[styleId].label}, semilla ${seed}, ${m.score.bpm} bpm, ${m.rendered.durationSec.toFixed(1)} s)`);
    });
  }, []);
  useEffect(() => {
    renderMusic(musicStyle, musicSeed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // mezcla (misma para vista previa y exportación); se recalcula solo si cambian las pistas de audio
  const audioKey = useMemo(() => {
    const ids = new Set(project.tracks.filter((t) => AUDIO_TRACK_KINDS.includes(t.kind)).map((t) => t.id));
    return JSON.stringify([project.tracks.filter((t) => ids.has(t.id)), project.clips.filter((c) => ids.has(c.trackId))]);
  }, [project]);
  useEffect(() => {
    if (!narration) return;
    const id = window.setTimeout(() => {
      const p = historyRef.current!.current;
      const sources: Record<string, TimelineAudioSource> = { narracion: narration, ...renderSillaSfxSources(p, SILLA_SAMPLE_RATE, sfxCache.current) };
      if (music) sources.musica = music.source;
      const m = buildSillaMasterMix(p, sources, SILLA_SAMPLE_RATE);
      setMix(m);
      setDominance(measureVoiceDominance(p, sources));
      if (playClock.current) restartAudio(m, timeRef.current);
    }, 250);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioKey, narration, music]);

  // ── reproducción ──
  const stopAudio = () => {
    try {
      audioSrcRef.current?.stop();
    } catch {
      /* ya detenido */
    }
    audioSrcRef.current = null;
    playClock.current = null;
  };
  const restartAudio = (m: RenderedMasterMix, at: number) => {
    stopAudio();
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    const buf = ctx.createBuffer(2, m.left.length, m.sampleRate);
    buf.copyToChannel(m.left as Float32Array<ArrayBuffer>, 0);
    buf.copyToChannel(m.right as Float32Array<ArrayBuffer>, 1);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0, Math.min(at, m.durationSec - 0.01));
    audioSrcRef.current = src;
    playClock.current = { ctxStart: ctx.currentTime, t0: at };
  };
  const togglePlay = () => {
    if (playing) {
      stopAudio();
      setPlaying(false);
      return;
    }
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx({ sampleRate: SILLA_SAMPLE_RATE });
    }
    void audioCtxRef.current.resume();
    const start = timeRef.current >= project.durationSec - 0.05 ? 0 : timeRef.current;
    if (mix) restartAudio(mix, start);
    else playClock.current = { ctxStart: audioCtxRef.current.currentTime, t0: start };
    setPlaying(true);
  };
  const seek = (t: number) => {
    const c = Math.max(0, Math.min(project.durationSec, t));
    setTimeSec(c);
    if (playing && mix) restartAudio(mix, c);
  };

  // bucle de vista previa: mismo renderFrame que la exportación
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const eng = engineRef.current;
      const cv = canvasRef.current;
      if (eng && cv && !exportingRef.current) {
        let t = timeRef.current;
        if (playing && playClock.current && audioCtxRef.current) {
          t = playClock.current.t0 + (audioCtxRef.current.currentTime - playClock.current.ctxStart);
          if (t >= project.durationSec) {
            t = project.durationSec;
            stopAudio();
            setPlaying(false);
          }
          setTimeSec(t);
        }
        const ctx = cv.getContext('2d');
        if (ctx) eng.renderFrame(ctx, t, cv.width, cv.height);
      }
      if (playing) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, engineReady, timeSec, project]);

  useEffect(() => () => {
    stopAudio();
    void audioCtxRef.current?.close();
  }, []);

  // ── exportación (Universal Export Manager → Universal Export Engine, 9:16) ──
  const handleExport = async () => {
    const eng = engineRef.current;
    if (!eng || !mix) return;
    if (mix.missingSources.length) {
      setExportError(`Faltan audios: ${mix.missingSources.join(', ')}`);
      return;
    }
    stopAudio();
    setPlaying(false);
    setExportError(null);
    setExportResult(null);
    try {
      const result = await universalExportManager.run(
        {
          ownerId: EXPORT_OWNER_ID,
          projectId: DESCRIPTOR.id,
          productionLabel: DESCRIPTOR.title,
          revision: DESCRIPTOR.revisionLabel,
          resolution,
          aspectRatio: '9:16',
          fps: 30,
          mode: 'cinematografico',
          rangeStartSec: 0,
          rangeEndSec: project.durationSec,
          segmented: false,
        },
        async (job) =>
          exportUniversalVideo({
            projectId: DESCRIPTOR.id,
            projectTitle: DESCRIPTOR.title,
            productionKind: 'custom',
            durationSec: project.durationSec,
            range: { startSec: 0, endSec: project.durationSec },
            mode: 'cinematografico',
            resolution,
            aspectRatio: '9:16',
            fps: 30,
            masterMix: mix,
            requireAudio: true,
            webglCanvas: eng.canvas,
            signal: job.signal,
            onProgress: (e) => {
              setExportProgress(e);
              job.progress(e);
            },
            beginExport: () => {
              exportingRef.current = true;
            },
            renderFrame: ({ timeSec: t, ctx, width, height }) => {
              eng.renderFrame(ctx, t, width, height);
            },
            endExport: () => {
              exportingRef.current = false;
            },
          })
      );
      setExportResult(result);
      setStatus(`🎬 Video exportado: ${result.formatLabel} · ${result.width}×${result.height} · ${result.durationSec.toFixed(2)} s`);
    } catch (e) {
      setExportError(e instanceof UniversalExportError ? e.info.message : e instanceof Error ? e.message : String(e));
    } finally {
      exportingRef.current = false;
    }
  };

  // ── inspector ──
  const clip: TimelineClip | undefined = selClip ? project.clips.find((c) => c.id === selClip) : undefined;
  const payload = clip?.payload as Record<string, unknown> | undefined;
  const setPayload = (patch: Record<string, unknown>, label = 'Editar clip') => {
    if (!clip) return;
    const next = { ...(clip.payload as object), ...patch } as Record<string, unknown>;
    const extra: Partial<TimelineClip> = {};
    if (next.kind === 'sfx') {
      extra.sourceId = sfxSourceKey(next as unknown as SfxPayload);
      const spec = SOUND_EFFECT_CATALOG.find((s) => s.id === next.id);
      const d = (next.durationSec as number | undefined) ?? spec?.defaultDurationSec ?? 0.6;
      extra.sourceDurationSec = d + ((next.reverbWet as number | undefined) ? 0.38 : 0);
    }
    commit(updateClip(project, clip.id, { payload: next, ...extra }), label);
  };
  const track = selTrack ? findTrack(project, selTrack) : undefined;
  const issues = useMemo(() => validateTimeline(project), [project]);
  const subtitleCount = project.clips.filter((c) => c.trackId === 'subtitulos' && (c.payload as { text?: string }).text).length;
  const eng = engineRef.current;

  const field = (labelTxt: string, el: React.ReactNode) => (
    <label className="block text-[11px] text-slate-300 mb-1.5">
      <span className="block mb-0.5">{labelTxt}</span>
      {el}
    </label>
  );

  // exportar exige la mezcla COMPLETA (narración + música + efectos): la vista previa puede sonar antes sin música
  const exportReady = engineReady && !!mix && !musicBusy && !!music && mix.missingSources.length === 0;
  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-slate-950 text-slate-100" data-testid="archivo-silla-workspace">
      <header className="flex items-center gap-2 border-b border-slate-800 px-3 py-2">
        {onBack && (
          <button className={btn} onClick={onBack}>
            ← Filmoteca
          </button>
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300 truncate">Archivo Insólito · Weekly Production 04/07 · 9:16</p>
          <h1 className="text-sm font-bold truncate">«¿Sabías que puedes sentarte en una puta silla?»</h1>
        </div>
      </header>
      <div className="flex flex-col lg:flex-row gap-3 p-3">
        {/* vista previa vertical */}
        <div className="flex flex-col items-center gap-2 lg:w-[380px] shrink-0">
          <div className="relative w-full max-w-[360px] aspect-[9/16] rounded-xl overflow-hidden border border-slate-700 bg-black">
            <canvas ref={canvasRef} width={540} height={960} className="w-full h-full block" data-testid="archivo-silla-preview" />
            {!engineReady && <div className="absolute inset-0 flex items-center justify-center text-amber-200 text-sm">Cargando laboratorio 3D…</div>}
          </div>
          <div className="flex items-center gap-2 w-full max-w-[360px]">
            <button className={btn} onClick={togglePlay} disabled={!engineReady}>
              {playing ? '❚❚ Pausa' : '▶ Reproducir'}
            </button>
            <input type="range" min={0} max={project.durationSec} step={0.01} value={timeSec} onChange={(e) => seek(Number(e.target.value))} className="flex-1" aria-label="Tiempo" />
            <span className="text-[11px] font-mono w-14 text-right">{timeSec.toFixed(2)}</span>
          </div>
          <p className="text-[11px] text-slate-400 max-w-[360px]">{status}</p>
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <CinematicTimelineEditor
            project={project}
            timeSec={timeSec}
            onSeek={seek}
            onChange={commit}
            selectedClipId={selClip}
            onSelectClip={setSelClip}
            selectedTrackId={selTrack}
            onSelectTrack={setSelTrack}
            canUndo={historyRef.current!.canUndo}
            canRedo={historyRef.current!.canRedo}
            onUndo={() => setProject(historyRef.current!.undo())}
            onRedo={() => setProject(historyRef.current!.redo())}
          />
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {/* inspector de clip */}
            <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
              <h2 className="text-xs font-bold text-amber-300 mb-2">Inspector {clip ? `· ${clip.label}` : ''}</h2>
              {!clip && <p className="text-[11px] text-slate-400">Toca un clip de la línea de tiempo para editarlo.</p>}
              {clip && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {field('Inicio (s)', <input className={input} type="number" step={0.01} value={clip.startSec} onChange={(e) => commit(updateClip(project, clip.id, { startSec: Math.max(0, Number(e.target.value)) }), 'Inicio')} />)}
                    {field('Duración (s)', <input className={input} type="number" step={0.01} value={clip.durationSec} onChange={(e) => commit(updateClip(project, clip.id, { durationSec: Math.max(1 / 30, Number(e.target.value)) }), 'Duración')} />)}
                  </div>
                  {payload?.kind === 'subtitulo' && (
                    <>
                      {field('Texto exacto de la narración', <textarea className={input} rows={2} value={String(payload.text ?? '')} onChange={(e) => setPayload({ text: e.target.value }, 'Subtítulo')} />)}
                      {field('Palabras en amarillo (comas)', <input className={input} value={((payload.keywords as string[]) ?? []).join(', ')} onChange={(e) => setPayload({ keywords: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }, 'Palabras clave')} />)}
                    </>
                  )}
                  {payload?.kind === 'gesto' && (
                    <div className="grid grid-cols-2 gap-2">
                      {field('Actor', <select className={input} value={String(payload.actor)} onChange={(e) => setPayload({ actor: e.target.value })}>{['daniel', 'cientifica', 'cientifico'].map((a) => <option key={a} value={a}>{a}</option>)}</select>)}
                      {field('Gesto', <select className={input} value={String(payload.gesture)} onChange={(e) => setPayload({ gesture: e.target.value })}>{HUMAN_GESTURE_IDS.map((g) => <option key={g} value={g}>{HUMAN_GESTURE_LABELS[g]}</option>)}</select>)}
                    </div>
                  )}
                  {payload?.kind === 'rostro' && (
                    <div className="grid grid-cols-2 gap-2">
                      {field('Actor', <select className={input} value={String(payload.actor)} onChange={(e) => setPayload({ actor: e.target.value })}>{['daniel', 'cientifica', 'cientifico'].map((a) => <option key={a} value={a}>{a}</option>)}</select>)}
                      {field('Expresión', <select className={input} value={String(payload.mood)} onChange={(e) => setPayload({ mood: e.target.value })}>{HUMAN_MOOD_IDS.map((m) => <option key={m} value={m}>{m}</option>)}</select>)}
                      {field('Intensidad', <input type="range" min={0} max={1} step={0.05} value={Number(payload.intensity ?? 1)} onChange={(e) => setPayload({ intensity: Number(e.target.value) })} />)}
                      <label className="text-[11px] flex items-center gap-1 mt-4"><input type="checkbox" checked={Boolean(payload.lookAtCamera)} onChange={(e) => setPayload({ lookAtCamera: e.target.checked })} /> Mira a cámara</label>
                    </div>
                  )}
                  {payload?.kind === 'camara' && (
                    <div className="grid grid-cols-2 gap-2">
                      {field('FOV inicial', <input className={input} type="number" value={(payload.from as { fov: number }).fov} onChange={(e) => setPayload({ from: { ...(payload.from as object), fov: Number(e.target.value) } }, 'Cámara')} />)}
                      {field('FOV final', <input className={input} type="number" value={(payload.to as { fov: number }).fov} onChange={(e) => setPayload({ to: { ...(payload.to as object), fov: Number(e.target.value) } }, 'Cámara')} />)}
                      {field('Sacudida', <input type="range" min={0} max={1} step={0.05} value={Number(payload.shake ?? 0)} onChange={(e) => setPayload({ shake: Number(e.target.value) })} />)}
                      {field('Movimiento', <select className={input} value={String(payload.ease)} onChange={(e) => setPayload({ ease: e.target.value })}>{['suave', 'lineal', 'entrada', 'salida'].map((x) => <option key={x}>{x}</option>)}</select>)}
                    </div>
                  )}
                  {payload?.kind === 'grafico' && (
                    <>
                      {field('Título', <input className={input} value={String(payload.title ?? '')} onChange={(e) => setPayload({ title: e.target.value })} />)}
                      {field('Subtítulo', <input className={input} value={String(payload.subtitle ?? '')} onChange={(e) => setPayload({ subtitle: e.target.value })} />)}
                    </>
                  )}
                  {payload?.kind === 'sfx' && (
                    <div className="grid grid-cols-2 gap-2">
                      {field('Efecto', <select className={input} value={String(payload.id)} onChange={(e) => setPayload({ id: e.target.value }, 'Efecto')}>{SOUND_EFFECT_CATALOG.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>)}
                      {field('Variante', <input className={input} type="number" value={Number(payload.variantSeed ?? 1)} onChange={(e) => setPayload({ variantSeed: Number(e.target.value) })} />)}
                      {field('Tono', <input type="range" min={0.5} max={2} step={0.05} value={Number(payload.pitch ?? 1)} onChange={(e) => setPayload({ pitch: Number(e.target.value) })} />)}
                      {field('Intensidad', <input type="range" min={0.2} max={1.5} step={0.05} value={Number(payload.intensity ?? 1)} onChange={(e) => setPayload({ intensity: Number(e.target.value) })} />)}
                    </div>
                  )}
                  {(payload?.kind === 'audio' || payload?.kind === 'sfx') && (
                    <div className="grid grid-cols-3 gap-2">
                      {field('Ganancia dB', <input className={input} type="number" step={0.5} value={clip.gainDb} onChange={(e) => commit(updateClip(project, clip.id, { gainDb: Number(e.target.value) }), 'Ganancia')} />)}
                      {field('Fundido entrada', <input className={input} type="number" step={0.05} min={0} value={clip.fadeInSec} onChange={(e) => commit(updateClip(project, clip.id, { fadeInSec: Math.max(0, Number(e.target.value)) }), 'Fundido')} />)}
                      {field('Fundido salida', <input className={input} type="number" step={0.05} min={0} value={clip.fadeOutSec} onChange={(e) => commit(updateClip(project, clip.id, { fadeOutSec: Math.max(0, Number(e.target.value)) }), 'Fundido')} />)}
                    </div>
                  )}
                </>
              )}
              {track && AUDIO_TRACK_KINDS.includes(track.kind) && (
                <div className="mt-2 border-t border-slate-700 pt-2">
                  <p className="text-[11px] text-slate-300 mb-1">Pista «{track.label}»: {track.gainDb.toFixed(1)} dB {track.duck ? `· cede ${track.duck.depthDb} dB bajo la voz` : ''}</p>
                  <input type="range" min={-40} max={6} step={0.5} value={track.gainDb} onChange={(e) => commit(updateTrack(project, track.id, { gainDb: Number(e.target.value) }))} className="w-full" aria-label="Ganancia de pista" />
                  <div className="flex gap-1.5 mt-1">
                    <button className={btn} onClick={() => commit(setAutomationPoint(project, track.id, timeSec, 0.5), 'Punto de volumen 50 %')}>+ Volumen 50 % aquí</button>
                    <button className={btn} onClick={() => commit(setAutomationPoint(project, track.id, timeSec, 1), 'Punto de volumen 100 %')}>+ 100 % aquí</button>
                    <button className={btn} disabled={!track.automation.length} onClick={() => commit(updateTrack(project, track.id, { automation: [] }), 'Automatización borrada')}>Quitar puntos</button>
                  </div>
                </div>
              )}
            </section>

            {/* subtítulos desde la transcripción */}
            <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
              <h2 className="text-xs font-bold text-amber-300 mb-1">Subtítulos ({subtitleCount} con texto)</h2>
              <p className="text-[11px] text-slate-400 mb-2">
                Pega la transcripción exacta (una línea por frase o texto corrido). Se alinea con las 15 frases medidas en el audio. <b>*palabra*</b> la pone en amarillo. No se inventa texto: sin transcripción no hay subtítulos.
              </p>
              <textarea className={input} rows={5} value={transcript} onChange={(e) => setTranscript(e.target.value)} placeholder="¿Sabías que…" />
              <button className={`${btn} mt-2`} disabled={!transcript.trim()} onClick={() => commit(applyTranscriptToSillaProject(project, transcript), 'Subtítulos alineados con la narración')}>
                Aplicar a la pista de subtítulos
              </button>
            </section>

            {/* música */}
            <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
              <h2 className="text-xs font-bold text-amber-300 mb-2">Música · Music Engine 2.0 (propio)</h2>
              <div className="grid grid-cols-2 gap-2">
                {field('Estilo', <select className={input} value={musicStyle} onChange={(e) => setMusicStyle(e.target.value as MusicStyleId)}>{MUSIC_STYLE_IDS.map((s) => <option key={s} value={s}>{MUSIC_STYLE_LIBRARY[s].label}</option>)}</select>)}
                {field('Semilla', <input className={input} type="number" value={musicSeed} onChange={(e) => setMusicSeed(Number(e.target.value))} />)}
              </div>
              <button className={btn} disabled={musicBusy} onClick={() => renderMusic(musicStyle, musicSeed)}>
                {musicBusy ? 'Componiendo…' : 'Componer de nuevo'}
              </button>
              {music && (
                <p className="text-[11px] text-slate-400 mt-2">
                  {music.score.bpm} bpm · {music.score.meter.join('/')} · {music.score.chordsPerBar.slice(0, 6).join(' ')}… · {music.score.markers.length} marcadores sincronizados · pico {music.rendered.peakDb.toFixed(1)} dBFS
                </p>
              )}
              <div className="flex flex-wrap gap-1.5 mt-2">
                <button className={btn} disabled={!music} onClick={() => music && downloadAudioBlob(new Blob([encodeStereoWav(music.rendered.left, music.rendered.right, music.rendered.sampleRate)], { type: 'audio/wav' }), `${DESCRIPTOR.filePrefix}_musica.wav`)}>
                  ⬇ Música WAV
                </button>
                <button className={btn} disabled={!music} onClick={() => music && downloadJsonFile(music.score, `${DESCRIPTOR.filePrefix}_partitura.json`)}>
                  ⬇ Partitura editable (JSON)
                </button>
              </div>
            </section>

            {/* proyecto + exportación + validación */}
            <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-3 md:col-span-2 xl:col-span-3">
              <h2 className="text-xs font-bold text-amber-300 mb-2">Proyecto, validación y exportación</h2>
              <div className="flex flex-wrap gap-1.5 mb-2">
                <button className={btn} onClick={() => downloadJsonFile(project, `${DESCRIPTOR.filePrefix}_proyecto.json`)}>💾 Guardar proyecto (JSON)</button>
                <label className={`${btn} cursor-pointer`}>
                  📂 Abrir proyecto
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={async (e: React.ChangeEvent<HTMLInputElement>) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        commit(deserializeTimeline(await f.text()), 'Proyecto abierto');
                      } catch (err) {
                        setStatus(`⚠ ${err instanceof Error ? err.message : String(err)}`);
                      }
                    }}
                  />
                </label>
                <button className={btn} onClick={() => commit(createSillaProject({ musicDurationSec: music?.rendered.durationSec }), 'Proyecto original restaurado')}>↺ Restaurar original</button>
                <button className={btn} disabled={!mix} onClick={() => mix && downloadAudioBlob(mix.wavBlob, `${DESCRIPTOR.filePrefix}_mezcla.wav`)}>⬇ Mezcla WAV</button>
              </div>
              <ul className="text-[11px] text-slate-300 space-y-0.5 mb-2">
                <li>Narración: {narration ? `${(narration.left.length / narration.sampleRate).toFixed(3)} s, intacta` : 'cargando…'} · Música: {music ? 'lista' : 'componiendo…'} · Efectos: {project.clips.filter((c) => (c.payload as { kind?: string }).kind === 'sfx').length}</li>
                <li>Voz sobre música+efectos (por frase): {dominance ? `mínimo ${dominance.minDb.toFixed(1)} dB · mediana ${dominance.medianDb.toFixed(1)} dB ${dominance.minDb >= 10 ? '✓' : '⚠ revisar'}` : '—'}</li>
                <li>Mezcla: pico {mix ? (20 * Math.log10(mix.peakLevel + 1e-9)).toFixed(1) : '—'} dBFS {mix?.missingSources.length ? `· ⚠ faltan ${mix.missingSources.length}` : ''}</li>
                <li>Sentarse: {eng ? `penetración rígida ${(eng.plan.sit.metrics.rigidPenetrationM * 1000).toFixed(1)} mm · deslizamiento de pies ${(eng.plan.sit.metrics.footSlideM * 1000).toFixed(1)} mm · peso sentado: asiento ${(eng.plan.seatedLoad.seatFrac * 100).toFixed(0)} % / pies ${(eng.plan.seatedLoad.feetFrac * 100).toFixed(0)} %` : '—'}</li>
                <li>Cámara: {eng ? `${eng.stats.cameraCollisions} ajustes anti-atravesar (máx. ${(eng.stats.cameraPulledMaxM * 100).toFixed(0)} cm) · ${eng.stats.lastFrameMs.toFixed(0)} ms/cuadro` : '—'}</li>
                <li>Línea de tiempo: {issues.length ? `⚠ ${issues.join(' · ')}` : 'sin solapes ni clips fuera de rango ✓'}</li>
              </ul>
              <div className="flex flex-wrap items-center gap-2">
                <select className={`${input} w-auto`} value={resolution} onChange={(e) => setResolution(e.target.value as ExportResolutionId)}>
                  <option value="1080p">1080×1920 · 30 fps</option>
                  <option value="720p">720×1280 · 30 fps (respaldo)</option>
                </select>
                <button
                  className={`${btn} bg-amber-500 text-black border-amber-400`}
                  disabled={!exportReady || exportingRef.current}
                  onClick={handleExport}
                  data-testid="archivo-silla-export"
                  data-ready={exportReady ? 'true' : 'false'}
                  title={exportReady ? undefined : 'Espera: la exportación necesita la narración, la música y todos los efectos en la mezcla'}
                >
                  {exportReady ? '🎬 Exportar video (MP4 H.264 + AAC si el navegador lo permite)' : musicBusy ? '♪ Componiendo la música… (exportar se habilita al terminar)' : '⏳ Preparando la mezcla…'}
                </button>
              </div>
              {exportProgress && !exportResult && !exportError && (
                <p className="text-[11px] text-sky-300 mt-2">
                  {exportProgress.stateLabel} · {exportProgress.percent.toFixed(0)} % · cuadro {exportProgress.renderedFrames}/{exportProgress.totalFrames}
                </p>
              )}
              {exportError && <p className="text-[11px] text-rose-300 mt-2">⚠ {exportError}</p>}
              {exportResult && (
                <p className="text-[11px] text-emerald-300 mt-2">
                  ✓ {exportResult.formatLabel} · {exportResult.width}×{exportResult.height} · {exportResult.durationSec.toFixed(2)} s ·{' '}
                  <a className="underline" href={exportResult.objectUrl} download={exportResult.fileName}>
                    descargar {exportResult.fileName}
                  </a>
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
      {/* iPhone / pantallas angostas: reproducir y EXPORTAR siempre a la mano (antes el botón quedaba al fondo del
          panel y había que encontrarlo con scroll). Mismo manejador y misma condición que el botón del panel. */}
      <div className="lg:hidden sticky bottom-0 z-30 mt-auto border-t border-slate-700 bg-slate-950/95 backdrop-blur px-3 pt-2 pb-safe-nav" data-testid="archivo-silla-mobile-bar">
        <div className="flex items-center gap-2">
          <button className={btn} onClick={togglePlay} disabled={!engineReady} aria-label={playing ? 'Pausa' : 'Reproducir'}>
            {playing ? '❚❚' : '▶'}
          </button>
          <span className="text-[11px] font-mono w-12 text-right">{timeSec.toFixed(1)}s</span>
          <button
            className={`${btn} flex-1 bg-amber-500 text-black border-amber-400`}
            disabled={!exportReady || exportingRef.current}
            onClick={handleExport}
            data-testid="archivo-silla-export-mobile"
            data-ready={exportReady ? 'true' : 'false'}
          >
            {exportingRef.current && exportProgress
              ? `Exportando… ${exportProgress.percent.toFixed(0)} %`
              : exportReady
                ? `🎬 Exportar video ${resolution === '1080p' ? '1080p' : '720p'}`
                : musicBusy
                  ? '♪ Componiendo música…'
                  : '⏳ Preparando mezcla…'}
          </button>
        </div>
        {exportError && <p className="text-[11px] text-rose-300 mt-1">⚠ {exportError}</p>}
        {exportResult && (
          <a className="mt-1 block text-[12px] font-semibold text-emerald-300 underline" href={exportResult.objectUrl} download={exportResult.fileName}>
            ✓ Listo · descargar {exportResult.fileName}
          </a>
        )}
      </div>
    </div>
  );
};

export default ArchivoSillaWorkspace;
