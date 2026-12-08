/**
 * Cinematic Timeline 1.0 — modelo editorial multipista reutilizable (no atado a ninguna producción).
 *
 * Una sola línea de tiempo con pistas independientes (narración, música, efectos, escenas 3D, animaciones,
 * cámaras, subtítulos, gráficos, medios externos, transiciones) y operaciones puras de edición: recortar, dividir,
 * mover, duplicar, borrar, marcadores con imán, automatización de volumen por pista y fundidos por clip.
 * La mezcla de audio (`mixTimelineAudio`) es la MISMA para la vista previa y la exportación.
 * Todas las operaciones devuelven un proyecto nuevo (inmutable) → deshacer/rehacer trivial (`TimelineHistory`).
 */

export type TimelineTrackKind =
  | 'narracion'
  | 'musica'
  | 'sfx'
  | 'escena'
  | 'animacion'
  | 'camara'
  | 'subtitulos'
  | 'graficos'
  | 'medios'
  | 'transicion'
  /** Utilería animada (aparece/desaparece/actúa) y bloqueo de actores (marcas de posición por plano). */
  | 'utileria';

/** Pistas cuyo contenido es audio (entran en la mezcla). */
export const AUDIO_TRACK_KINDS: readonly TimelineTrackKind[] = ['narracion', 'musica', 'sfx', 'medios'];

export interface TimelineAutomationPoint {
  sec: number;
  /** Ganancia lineal (1 = nominal). */
  gain: number;
}

export interface TimelineTrack {
  id: string;
  kind: TimelineTrackKind;
  label: string;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  /** Ganancia de la pista (dB). */
  gainDb: number;
  /** Automatización de volumen (lineal, interpolada); vacía = 1. */
  automation: TimelineAutomationPoint[];
  /**
   * Compresión lateral (ducking): la pista baja hasta `depthDb` cuando la pista clave (p. ej. la narración) suena
   * por encima de `thresholdDb`. Así los efectos y la música nunca tapan la voz, sin automatización a mano.
   */
  duck?: TimelineDuck;
}

export interface TimelineDuck {
  keyTrackId: string;
  depthDb: number;
  thresholdDb?: number;
  attackSec?: number;
  releaseSec?: number;
}

export interface TimelineClip<P = Record<string, unknown>> {
  id: string;
  trackId: string;
  label: string;
  startSec: number;
  durationSec: number;
  /** Medio fuente (audio) y punto de entrada dentro de él: recortar el inicio avanza `sourceInSec`. */
  sourceId?: string;
  sourceInSec: number;
  /** Duración total del medio fuente (límite de recorte); indefinida = sin límite (clips generativos). */
  sourceDurationSec?: number;
  gainDb: number;
  fadeInSec: number;
  fadeOutSec: number;
  /** Datos propios del tipo de clip (plano de cámara, texto, acción, efecto...). */
  payload: P;
}

export interface TimelineMarker {
  id: string;
  sec: number;
  label: string;
  kind: string;
}

export interface CinematicTimelineProject {
  version: 1;
  id: string;
  title: string;
  durationSec: number;
  fps: number;
  width: number;
  height: number;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  markers: TimelineMarker[];
  meta: Record<string, unknown>;
}

export const MIN_CLIP_SEC = 1 / 30;

const round = (v: number) => Math.round(v * 1e6) / 1e6;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const dbToGain = (db: number) => Math.pow(10, db / 20);

export function createTrack(id: string, kind: TimelineTrackKind, label: string, opts: Partial<TimelineTrack> = {}): TimelineTrack {
  return { id, kind, label, muted: false, solo: false, locked: false, gainDb: 0, automation: [], ...opts };
}

export function createClip<P>(c: Pick<TimelineClip<P>, 'id' | 'trackId' | 'label' | 'startSec' | 'durationSec' | 'payload'> & Partial<TimelineClip<P>>): TimelineClip<P> {
  return { sourceInSec: 0, gainDb: 0, fadeInSec: 0, fadeOutSec: 0, ...c };
}

export function createTimelineProject(p: Pick<CinematicTimelineProject, 'id' | 'title' | 'durationSec'> & Partial<CinematicTimelineProject>): CinematicTimelineProject {
  return { version: 1, fps: 30, width: 1080, height: 1920, tracks: [], clips: [], markers: [], meta: {}, ...p };
}

export const clipEnd = (c: Pick<TimelineClip, 'startSec' | 'durationSec'>) => c.startSec + c.durationSec;
export const findTrack = (p: CinematicTimelineProject, id: string) => p.tracks.find((t) => t.id === id);
export const findClip = (p: CinematicTimelineProject, id: string) => p.clips.find((c) => c.id === id);
export const clipsOfTrack = (p: CinematicTimelineProject, trackId: string) =>
  p.clips.filter((c) => c.trackId === trackId).sort((a, b) => a.startSec - b.startSec);

/** Clips activos en `sec` (opcionalmente de un tipo de pista), en orden de pista y de inicio. */
export function clipsAt(p: CinematicTimelineProject, sec: number, kind?: TimelineTrackKind): TimelineClip[] {
  const order = new Map(p.tracks.map((t, i) => [t.id, i]));
  const kindOf = new Map(p.tracks.map((t) => [t.id, t.kind]));
  return p.clips
    .filter((c) => sec >= c.startSec && sec < clipEnd(c) && (!kind || kindOf.get(c.trackId) === kind))
    .sort((a, b) => (order.get(a.trackId)! - order.get(b.trackId)!) || a.startSec - b.startSec);
}

function nextId(p: CinematicTimelineProject, base: string): string {
  const used = new Set(p.clips.map((c) => c.id));
  for (let i = 2; ; i++) {
    const id = `${base}_${i}`;
    if (!used.has(id)) return id;
  }
}

function editable(p: CinematicTimelineProject, clipId: string): TimelineClip {
  const c = findClip(p, clipId);
  if (!c) throw new Error(`clip inexistente: ${clipId}`);
  if (findTrack(p, c.trackId)?.locked) throw new Error(`pista bloqueada: ${c.trackId}`);
  return c;
}

const replaceClip = (p: CinematicTimelineProject, id: string, next: TimelineClip | TimelineClip[]): CinematicTimelineProject => ({
  ...p,
  clips: p.clips.flatMap((c) => (c.id === id ? next : [c])),
});

/** Imán: el instante más cercano entre marcadores, bordes de clips y 0 dentro de `tolSec`. */
export function snapSec(p: CinematicTimelineProject, sec: number, tolSec = 0.1, excludeClipId?: string): number {
  let best = sec;
  let bestD = tolSec;
  const cands = [0, p.durationSec, ...p.markers.map((m) => m.sec)];
  for (const c of p.clips) if (c.id !== excludeClipId) cands.push(c.startSec, clipEnd(c));
  for (const s of cands) {
    const d = Math.abs(s - sec);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function addTrack(p: CinematicTimelineProject, track: TimelineTrack): CinematicTimelineProject {
  if (findTrack(p, track.id)) throw new Error(`pista duplicada: ${track.id}`);
  return { ...p, tracks: [...p.tracks, track] };
}

export function updateTrack(p: CinematicTimelineProject, id: string, patch: Partial<Omit<TimelineTrack, 'id' | 'kind'>>): CinematicTimelineProject {
  if (!findTrack(p, id)) throw new Error(`pista inexistente: ${id}`);
  return { ...p, tracks: p.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

export function addClip(p: CinematicTimelineProject, clip: TimelineClip): CinematicTimelineProject {
  if (!findTrack(p, clip.trackId)) throw new Error(`pista inexistente: ${clip.trackId}`);
  if (findClip(p, clip.id)) throw new Error(`clip duplicado: ${clip.id}`);
  return { ...p, clips: [...p.clips, { ...clip, startSec: round(Math.max(0, clip.startSec)), durationSec: round(Math.max(MIN_CLIP_SEC, clip.durationSec)) }] };
}

export function updateClip(p: CinematicTimelineProject, id: string, patch: Partial<Omit<TimelineClip, 'id'>>): CinematicTimelineProject {
  const c = editable(p, id);
  return replaceClip(p, id, { ...c, ...patch });
}

export function removeClip(p: CinematicTimelineProject, id: string): CinematicTimelineProject {
  editable(p, id);
  return { ...p, clips: p.clips.filter((c) => c.id !== id) };
}

/** Mover (y opcionalmente cambiar de pista del mismo tipo). El inicio nunca es negativo. */
export function moveClip(p: CinematicTimelineProject, id: string, startSec: number, trackId?: string): CinematicTimelineProject {
  const c = editable(p, id);
  let tid = c.trackId;
  if (trackId && trackId !== c.trackId) {
    const from = findTrack(p, c.trackId)!;
    const to = findTrack(p, trackId);
    if (!to) throw new Error(`pista inexistente: ${trackId}`);
    if (to.locked) throw new Error(`pista bloqueada: ${trackId}`);
    if (to.kind !== from.kind) throw new Error(`un clip de ${from.kind} no va en una pista de ${to.kind}`);
    tid = trackId;
  }
  return replaceClip(p, id, { ...c, trackId: tid, startSec: round(Math.max(0, startSec)) });
}

/** Recorta el inicio: el final queda fijo y la fuente avanza (no se estira ni acelera el audio). */
export function trimClipStart(p: CinematicTimelineProject, id: string, newStartSec: number): CinematicTimelineProject {
  const c = editable(p, id);
  const end = clipEnd(c);
  // límite izquierdo: no antes del inicio de la fuente ni de 0
  const minStart = Math.max(0, c.startSec - c.sourceInSec);
  const s = clamp(newStartSec, minStart, end - MIN_CLIP_SEC);
  const delta = s - c.startSec;
  return replaceClip(p, id, { ...c, startSec: round(s), durationSec: round(end - s), sourceInSec: round(c.sourceInSec + delta), fadeInSec: Math.min(c.fadeInSec, end - s) });
}

/** Recorta el final: el inicio queda fijo; no pasa del final de la fuente. */
export function trimClipEnd(p: CinematicTimelineProject, id: string, newEndSec: number): CinematicTimelineProject {
  const c = editable(p, id);
  const maxEnd = c.sourceDurationSec !== undefined ? c.startSec + (c.sourceDurationSec - c.sourceInSec) : Infinity;
  const e = clamp(newEndSec, c.startSec + MIN_CLIP_SEC, maxEnd);
  const d = e - c.startSec;
  return replaceClip(p, id, { ...c, durationSec: round(d), fadeOutSec: Math.min(c.fadeOutSec, d) });
}

/** Divide en `sec` (estrictamente dentro): dos clips contiguos que suenan igual que el original. */
export function splitClip(p: CinematicTimelineProject, id: string, sec: number): CinematicTimelineProject {
  const c = editable(p, id);
  if (sec <= c.startSec + MIN_CLIP_SEC * 0.5 || sec >= clipEnd(c) - MIN_CLIP_SEC * 0.5) throw new Error('la división debe caer dentro del clip');
  const left = sec - c.startSec;
  const a: TimelineClip = { ...c, durationSec: round(left), fadeOutSec: 0 };
  const b: TimelineClip = {
    ...c,
    id: nextId(p, c.id),
    startSec: round(sec),
    durationSec: round(c.durationSec - left),
    sourceInSec: round(c.sourceInSec + left),
    fadeInSec: 0,
    payload: { ...(c.payload as object), splitFrom: c.id, splitOffsetSec: round(((c.payload as { splitOffsetSec?: number }).splitOffsetSec ?? 0) + left) },
  };
  return replaceClip(p, id, [a, b]);
}

/** Duplica (por defecto justo después del original). */
export function duplicateClip(p: CinematicTimelineProject, id: string, atSec?: number): { project: CinematicTimelineProject; clipId: string } {
  const c = editable(p, id);
  const nid = nextId(p, c.id);
  const copy: TimelineClip = { ...c, id: nid, startSec: round(Math.max(0, atSec ?? clipEnd(c))), payload: structuredCloneSafe(c.payload) };
  return { project: { ...p, clips: [...p.clips, copy] }, clipId: nid };
}

function structuredCloneSafe<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function addMarker(p: CinematicTimelineProject, m: TimelineMarker): CinematicTimelineProject {
  if (p.markers.some((x) => x.id === m.id)) throw new Error(`marcador duplicado: ${m.id}`);
  return { ...p, markers: [...p.markers, { ...m, sec: round(clamp(m.sec, 0, p.durationSec)) }].sort((a, b) => a.sec - b.sec) };
}

export function moveMarker(p: CinematicTimelineProject, id: string, sec: number): CinematicTimelineProject {
  return { ...p, markers: p.markers.map((m) => (m.id === id ? { ...m, sec: round(clamp(sec, 0, p.durationSec)) } : m)).sort((a, b) => a.sec - b.sec) };
}

export function removeMarker(p: CinematicTimelineProject, id: string): CinematicTimelineProject {
  return { ...p, markers: p.markers.filter((m) => m.id !== id) };
}

/** Inserta/actualiza un punto de automatización (mismo instante ±1 ms = reemplazo). */
export function setAutomationPoint(p: CinematicTimelineProject, trackId: string, sec: number, gain: number): CinematicTimelineProject {
  const t = findTrack(p, trackId);
  if (!t) throw new Error(`pista inexistente: ${trackId}`);
  const pts = t.automation.filter((a) => Math.abs(a.sec - sec) > 1e-3);
  pts.push({ sec: round(Math.max(0, sec)), gain: clamp(gain, 0, 4) });
  pts.sort((a, b) => a.sec - b.sec);
  return updateTrack(p, trackId, { automation: pts });
}

export function removeAutomationPoint(p: CinematicTimelineProject, trackId: string, sec: number): CinematicTimelineProject {
  const t = findTrack(p, trackId);
  if (!t) throw new Error(`pista inexistente: ${trackId}`);
  return updateTrack(p, trackId, { automation: t.automation.filter((a) => Math.abs(a.sec - sec) > 1e-3) });
}

/** Ganancia de automatización en `sec` (lineal entre puntos; constante fuera). */
export function automationGainAt(points: readonly TimelineAutomationPoint[], sec: number): number {
  if (!points.length) return 1;
  if (sec <= points[0]!.sec) return points[0]!.gain;
  for (let i = 1; i < points.length; i++) {
    const b = points[i]!;
    if (sec <= b.sec) {
      const a = points[i - 1]!;
      const u = b.sec > a.sec ? (sec - a.sec) / (b.sec - a.sec) : 1;
      return a.gain + (b.gain - a.gain) * u;
    }
  }
  return points[points.length - 1]!.gain;
}

/** Ganancia del clip en un instante local (fundidos de entrada/salida con curva de igual potencia). */
export function clipGainAt(c: TimelineClip, localSec: number): number {
  let g = dbToGain(c.gainDb);
  if (c.fadeInSec > 0 && localSec < c.fadeInSec) g *= Math.sin((Math.max(0, localSec) / c.fadeInSec) * Math.PI * 0.5);
  const toEnd = c.durationSec - localSec;
  if (c.fadeOutSec > 0 && toEnd < c.fadeOutSec) g *= Math.sin((Math.max(0, toEnd) / c.fadeOutSec) * Math.PI * 0.5);
  return g;
}

export interface TimelineAudioSource {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
}

export interface TimelineMixResult {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
  peak: number;
  /** Pico por pista (lineal) para medidores. */
  trackPeaks: Record<string, number>;
  /** Clips de audio sin fuente disponible (se reportan, nunca se inventan). */
  missingSources: string[];
}

/**
 * Mezcla todas las pistas de audio respetando recortes (`sourceInSec`), ganancias, fundidos, automatización,
 * silencio y solo. Remuestreo lineal si la fuente tiene otra frecuencia. Sin limitador oculto: si el pico supera
 * `ceiling` se aplica una ganancia global única y se informa en `peak` (antes del ajuste).
 */
export function mixTimelineAudio(
  p: CinematicTimelineProject,
  sources: Readonly<Record<string, TimelineAudioSource>>,
  opts: { sampleRate?: number; ceiling?: number; onlyTrackIds?: readonly string[] } = {}
): TimelineMixResult {
  const sr = opts.sampleRate ?? 48000;
  const n = Math.max(1, Math.round(p.durationSec * sr));
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const trackPeaks: Record<string, number> = {};
  const missing: string[] = [];
  const audioTracks = p.tracks.filter((t) => AUDIO_TRACK_KINDS.includes(t.kind));
  const anySolo = audioTracks.some((t) => t.solo);
  // 1) cada pista en su propio búfer (necesario para la compresión lateral)
  const renderTrack = (t: TimelineTrack): { l: Float32Array; r: Float32Array } => {
    const l = new Float32Array(n);
    const r = new Float32Array(n);
    const tg = dbToGain(t.gainDb);
    for (const c of clipsOfTrack(p, t.id)) {
      const src = c.sourceId ? sources[c.sourceId] : undefined;
      if (!src) {
        missing.push(c.id);
        continue;
      }
      const i0 = Math.max(0, Math.round(c.startSec * sr));
      const i1 = Math.min(n, Math.round(clipEnd(c) * sr));
      for (let i = i0; i < i1; i++) {
        const tSec = i / sr;
        const local = tSec - c.startSec;
        const sp = (c.sourceInSec + local) * src.sampleRate;
        const k = Math.floor(sp);
        if (k < 0 || k + 1 >= src.left.length) {
          if (k >= src.left.length) break;
          continue;
        }
        const f = sp - k;
        const g = tg * clipGainAt(c, local) * automationGainAt(t.automation, tSec);
        l[i]! += (src.left[k]! + (src.left[k + 1]! - src.left[k]!) * f) * g;
        r[i]! += (src.right[k]! + (src.right[k + 1]! - src.right[k]!) * f) * g;
      }
    }
    return { l, r };
  };
  const rendered = new Map<string, { l: Float32Array; r: Float32Array }>();
  const get = (t: TimelineTrack) => {
    let b = rendered.get(t.id);
    if (!b) {
      b = renderTrack(t);
      rendered.set(t.id, b);
    }
    return b;
  };
  for (const t of audioTracks) {
    if (opts.onlyTrackIds && !opts.onlyTrackIds.includes(t.id)) continue;
    if (t.muted || (anySolo && !t.solo)) continue;
    const b = get(t);
    // 2) compresión lateral por la pista clave (aunque la clave esté silenciada en la mezcla, su señal manda)
    let duckGain: Float32Array | null = null;
    const key = t.duck ? p.tracks.find((x) => x.id === t.duck!.keyTrackId) : undefined;
    if (t.duck && key && key.id !== t.id) {
      duckGain = computeDuckGain(get(key), t.duck, sr);
    }
    let tp = 0;
    for (let i = 0; i < n; i++) {
      const g = duckGain ? duckGain[i]! : 1;
      const l = b.l[i]! * g;
      const r = b.r[i]! * g;
      L[i]! += l;
      R[i]! += r;
      const a = Math.max(Math.abs(l), Math.abs(r));
      if (a > tp) tp = a;
    }
    trackPeaks[t.id] = tp;
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]!), Math.abs(R[i]!));
  const ceiling = opts.ceiling ?? 0.97;
  if (peak > ceiling) {
    const k = ceiling / peak;
    for (let i = 0; i < n; i++) {
      L[i]! *= k;
      R[i]! *= k;
    }
  }
  return { left: L, right: R, sampleRate: sr, durationSec: n / sr, peak, trackPeaks, missingSources: missing };
}

/** Ganancia de compresión lateral muestra a muestra (seguidor de envolvente con ataque/relajación). */
export function computeDuckGain(key: { l: Float32Array; r: Float32Array }, d: TimelineDuck, sr: number): Float32Array {
  const n = key.l.length;
  const out = new Float32Array(n);
  const att = Math.exp(-1 / (Math.max(0.001, d.attackSec ?? 0.02) * sr));
  const rel = Math.exp(-1 / (Math.max(0.005, d.releaseSec ?? 0.25) * sr));
  const thr = d.thresholdDb ?? -40;
  let env = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.max(Math.abs(key.l[i]!), Math.abs(key.r[i]!));
    env = x > env ? att * env + (1 - att) * x : rel * env + (1 - rel) * x;
    const lev = 20 * Math.log10(env + 1e-9);
    const amt = Math.min(1, Math.max(0, (lev - thr) / 10));
    out[i] = dbToGain(-d.depthDb * amt);
  }
  return out;
}

/** Problemas de coherencia (no lanza): solapes dentro de una pista exclusiva, clips fuera de rango, etc. */
export function validateTimeline(p: CinematicTimelineProject, exclusiveKinds: readonly TimelineTrackKind[] = ['camara', 'subtitulos']): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  for (const c of p.clips) {
    if (ids.has(c.id)) out.push(`id repetido ${c.id}`);
    ids.add(c.id);
    if (!findTrack(p, c.trackId)) out.push(`${c.id}: pista inexistente ${c.trackId}`);
    if (c.startSec < 0 || c.durationSec < MIN_CLIP_SEC * 0.99) out.push(`${c.id}: rango inválido`);
    if (c.sourceDurationSec !== undefined && c.sourceInSec + c.durationSec > c.sourceDurationSec + 1e-3) out.push(`${c.id}: más largo que su fuente`);
  }
  for (const t of p.tracks) {
    if (!exclusiveKinds.includes(t.kind)) continue;
    const cs = clipsOfTrack(p, t.id);
    for (let i = 1; i < cs.length; i++) if (cs[i]!.startSec < clipEnd(cs[i - 1]!) - 1e-4) out.push(`${t.id}: ${cs[i - 1]!.id} se solapa con ${cs[i]!.id}`);
  }
  return out;
}

export function serializeTimeline(p: CinematicTimelineProject): string {
  return JSON.stringify(p);
}

/** Carga con validación de forma (rechaza archivos ajenos o corruptos con un error claro). */
export function deserializeTimeline(text: string): CinematicTimelineProject {
  const o = JSON.parse(text) as Partial<CinematicTimelineProject>;
  if (o.version !== 1 || typeof o.id !== 'string' || !Array.isArray(o.tracks) || !Array.isArray(o.clips) || typeof o.durationSec !== 'number')
    throw new Error('no es un proyecto de Cinematic Timeline 1.0');
  for (const t of o.tracks) if (typeof t.id !== 'string' || typeof t.kind !== 'string') throw new Error('pista mal formada');
  for (const c of o.clips) if (typeof c.id !== 'string' || typeof c.startSec !== 'number' || typeof c.durationSec !== 'number') throw new Error('clip mal formado');
  return { markers: [], meta: {}, fps: 30, width: 1080, height: 1920, title: o.id, ...o } as CinematicTimelineProject;
}

/** Deshacer/rehacer sobre proyectos inmutables. */
export class TimelineHistory {
  private past: CinematicTimelineProject[] = [];
  private future: CinematicTimelineProject[] = [];
  constructor(public current: CinematicTimelineProject, private limit = 100) {}
  apply(next: CinematicTimelineProject): CinematicTimelineProject {
    if (next === this.current) return next;
    this.past.push(this.current);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
    this.current = next;
    return next;
  }
  undo(): CinematicTimelineProject {
    const prev = this.past.pop();
    if (prev) {
      this.future.push(this.current);
      this.current = prev;
    }
    return this.current;
  }
  redo(): CinematicTimelineProject {
    const nx = this.future.pop();
    if (nx) {
      this.past.push(this.current);
      this.current = nx;
    }
    return this.current;
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
}
