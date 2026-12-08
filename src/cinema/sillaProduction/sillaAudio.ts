/**
 * Audio de «La ciencia de sentarse»: narración maestra (intacta), música del Music Engine 2.0 (propia) y efectos del
 * motor de SFX propio, mezclados con la línea de tiempo editable (`mixTimelineAudio`) — misma mezcla en la vista
 * previa y en la exportación. Incluye la medición de inteligibilidad (voz sobre música+efectos en cada frase).
 */
import { composeScore, type ComposeSpec } from '../../audio/musicComposer';
import { encodeStereoWav, renderScore, type RenderedScore } from '../../audio/musicScoreRenderer';
import type { MusicScore } from '../../audio/musicScore';
import { synthesizeSoundEffect } from '../../audio/soundEngine';
import type { RenderedMasterMix } from '../../audio/audioMixer';
import {
  AUDIO_TRACK_KINDS,
  mixTimelineAudio,
  type CinematicTimelineProject,
  type TimelineAudioSource,
} from '../../editor/cinematicTimeline';
import { SILLA_PHRASES, sfxSourceKey, type SfxPayload } from './sillaProject';

export const SILLA_SAMPLE_RATE = 48000;

/** Decodifica el MP3 maestro en el navegador (sin tocar sus muestras: solo PCM a la frecuencia del contexto). */
export async function loadSillaNarration(url: string): Promise<TimelineAudioSource & { durationSec: number }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo cargar la narración (${res.status}).`);
  const buf = await res.arrayBuffer();
  const Ctx = (window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext) as typeof OfflineAudioContext;
  const ctx = new Ctx(2, 1, SILLA_SAMPLE_RATE);
  const audio = await new Promise<AudioBuffer>((resolve, reject) => {
    // Safari antiguo: solo la forma con callbacks
    const p = ctx.decodeAudioData(buf, resolve, reject) as unknown as Promise<AudioBuffer> | undefined;
    if (p && typeof p.then === 'function') p.then(resolve, reject);
  });
  const left = audio.getChannelData(0).slice();
  const right = audio.numberOfChannels > 1 ? audio.getChannelData(1).slice() : left;
  return { left, right, sampleRate: audio.sampleRate, durationSec: audio.duration };
}

export interface SillaMusicRender {
  score: MusicScore;
  rendered: RenderedScore;
  source: TimelineAudioSource;
}

/** Compone y sintetiza la banda sonora (determinista por semilla). */
export function renderSillaMusic(spec: ComposeSpec, sampleRate = SILLA_SAMPLE_RATE, score?: MusicScore): SillaMusicRender {
  const sc = score ?? composeScore(spec);
  const rendered = renderScore(sc, { sampleRate });
  return { score: sc, rendered, source: { left: rendered.left, right: rendered.right, sampleRate: rendered.sampleRate } };
}

/** Sintetiza cada efecto distinto de la línea de tiempo (caché por parámetros). */
export function renderSillaSfxSources(project: CinematicTimelineProject, sampleRate = SILLA_SAMPLE_RATE, cache: Map<string, TimelineAudioSource> = new Map()): Record<string, TimelineAudioSource> {
  const out: Record<string, TimelineAudioSource> = {};
  const sfxTracks = new Set(project.tracks.filter((t) => t.kind === 'sfx').map((t) => t.id));
  for (const c of project.clips) {
    if (!sfxTracks.has(c.trackId)) continue;
    const p = c.payload as unknown as SfxPayload;
    if (p.kind !== 'sfx') continue;
    const key = sfxSourceKey(p);
    let src = cache.get(key);
    if (!src) {
      const mono = synthesizeSoundEffect({ ...p, sampleRate });
      src = { left: mono, right: mono, sampleRate };
      cache.set(key, src);
    }
    out[key] = src;
  }
  return out;
}

export function buildSillaMasterMix(project: CinematicTimelineProject, sources: Readonly<Record<string, TimelineAudioSource>>, sampleRate = SILLA_SAMPLE_RATE): RenderedMasterMix & { trackPeaks: Record<string, number>; missingSources: string[] } {
  const m = mixTimelineAudio(project, sources, { sampleRate, ceiling: 0.94 });
  const wav = encodeStereoWav(m.left, m.right, m.sampleRate);
  return {
    left: m.left,
    right: m.right,
    sampleRate: m.sampleRate,
    durationSec: m.durationSec,
    peakLevel: Math.min(0.94, m.peak),
    wavBlob: new Blob([wav], { type: 'audio/wav' }),
    requiredDurationSec: project.durationSec,
    trackPeaks: m.trackPeaks,
    missingSources: m.missingSources,
    warnings: m.missingSources.length ? [`Sin audio para: ${m.missingSources.join(', ')}`] : [],
  };
}

const rmsDb = (l: Float32Array, r: Float32Array, a: number, b: number) => {
  let s = 0;
  let n = 0;
  for (let i = Math.max(0, a); i < Math.min(l.length, b); i++) {
    s += l[i]! * l[i]! + r[i]! * r[i]!;
    n += 2;
  }
  return 10 * Math.log10(Math.max(1e-12, s / Math.max(1, n)));
};

/**
 * Inteligibilidad medida: por frase, RMS de la narración frente a la suma de música + efectos (mismas ganancias
 * que la mezcla final). Devuelve la diferencia (dB) por frase; > 10 dB = voz claramente dominante.
 */
export function measureVoiceDominance(project: CinematicTimelineProject, sources: Readonly<Record<string, TimelineAudioSource>>, sampleRate = 16000): { perPhraseDb: number[]; minDb: number; medianDb: number } {
  const voiceIds = project.tracks.filter((t) => t.kind === 'narracion').map((t) => t.id);
  const bedIds = project.tracks.filter((t) => AUDIO_TRACK_KINDS.includes(t.kind) && t.kind !== 'narracion').map((t) => t.id);
  const v = mixTimelineAudio(project, sources, { sampleRate, ceiling: 100, onlyTrackIds: voiceIds });
  const b = mixTimelineAudio(project, sources, { sampleRate, ceiling: 100, onlyTrackIds: bedIds });
  const per = SILLA_PHRASES.map((ph) => {
    const a = Math.round(ph.startSec * sampleRate);
    const e = Math.round(ph.endSec * sampleRate);
    return rmsDb(v.left, v.right, a, e) - rmsDb(b.left, b.right, a, e);
  });
  const sorted = [...per].sort((x, y) => x - y);
  return { perPhraseDb: per, minDb: sorted[0] ?? 0, medianDb: sorted[Math.floor(sorted.length / 2)] ?? 0 };
}

/**
 * Igual que `renderSillaMusic` pero en un Web Worker cuando existe (la UI sigue respondiendo); si no hay Worker
 * (o falla), cae a la síntesis síncrona. El resultado es idéntico (determinista por partitura y semilla).
 */
export function renderSillaMusicAsync(spec: ComposeSpec, sampleRate = SILLA_SAMPLE_RATE, score?: MusicScore): Promise<SillaMusicRender> {
  if (typeof Worker === 'undefined') return Promise.resolve(renderSillaMusic(spec, sampleRate, score));
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./sillaMusicWorker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve(renderSillaMusic(spec, sampleRate, score));
      return;
    }
    worker.onmessage = (e: MessageEvent<{ ok: boolean; score: MusicScore; left: Float32Array; right: Float32Array; sampleRate: number; durationSec: number; peakDb: number; rmsDb: number }>) => {
      worker.terminate();
      const d = e.data;
      if (!d.ok) return resolve(renderSillaMusic(spec, sampleRate, score));
      const rendered: RenderedScore = { left: d.left, right: d.right, sampleRate: d.sampleRate, durationSec: d.durationSec, peakDb: d.peakDb, rmsDb: d.rmsDb };
      resolve({ score: d.score, rendered, source: { left: d.left, right: d.right, sampleRate: d.sampleRate } });
    };
    worker.onerror = () => {
      worker.terminate();
      resolve(renderSillaMusic(spec, sampleRate, score));
    };
    worker.postMessage({ id: 1, spec, score, sampleRate });
  });
}
