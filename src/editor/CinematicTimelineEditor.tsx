/**
 * Editor visual de Cinematic Timeline 1.0 (reutilizable por cualquier producción): pistas independientes, clips con
 * mover / recortar (asas) / dividir / duplicar / borrar, marcadores arrastrables, imán, silencio/solo/bloqueo,
 * automatización de volumen visible y zoom. Funciona con ratón y con el dedo (Pointer Events, iPhone Safari).
 * Las ediciones en curso se previsualizan y se confirman UNA vez al soltar (una entrada de deshacer por gesto).
 */
import React, { useMemo, useRef, useState } from 'react';
import {
  AUDIO_TRACK_KINDS,
  clipEnd,
  duplicateClip,
  moveClip,
  moveMarker,
  removeClip,
  snapSec,
  splitClip,
  trimClipEnd,
  trimClipStart,
  updateTrack,
  addMarker,
  type CinematicTimelineProject,
  type TimelineClip,
  type TimelineTrackKind,
} from './cinematicTimeline';

const KIND_COLOR: Record<TimelineTrackKind, string> = {
  narracion: '#38bdf8',
  musica: '#a78bfa',
  sfx: '#f472b6',
  escena: '#64748b',
  animacion: '#4ade80',
  camara: '#fbbf24',
  subtitulos: '#f8fafc',
  graficos: '#22d3ee',
  medios: '#fb923c',
  transicion: '#f87171',
  utileria: '#a3e635',
};

export interface CinematicTimelineEditorProps {
  project: CinematicTimelineProject;
  timeSec: number;
  onSeek: (t: number) => void;
  onChange: (next: CinematicTimelineProject, label: string) => void;
  selectedClipId: string | null;
  onSelectClip: (id: string | null) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Pista seleccionada (para la automatización de volumen). */
  selectedTrackId?: string | null;
  onSelectTrack?: (id: string) => void;
}

type Drag =
  | { kind: 'move' | 'trimL' | 'trimR'; clipId: string; x0: number; start0: number; end0: number; trackId: string; dt: number; targetTrack?: string }
  | { kind: 'marker'; id: string; x0: number; sec0: number; dt: number }
  | { kind: 'scrub' };

const HEADER_W = 128;
const ROW_H = 34;

export const CinematicTimelineEditor: React.FC<CinematicTimelineEditorProps> = (props) => {
  const { project: p, timeSec } = props;
  const [pxPerSec, setPxPerSec] = useState(26);
  const [snap, setSnap] = useState(true);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const laneRef = useRef<HTMLDivElement | null>(null);
  const width = Math.max(320, p.durationSec * pxPerSec + 40);

  const apply = (fn: () => CinematicTimelineProject, label: string) => {
    try {
      props.onChange(fn(), label);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const sel = props.selectedClipId ? p.clips.find((c) => c.id === props.selectedClipId) : undefined;
  const xToSec = (clientX: number) => {
    const r = laneRef.current?.getBoundingClientRect();
    return r ? Math.max(0, Math.min(p.durationSec, (clientX - r.left) / pxPerSec)) : 0;
  };

  // vista previa del gesto en curso
  const preview = useMemo(() => {
    if (!drag || drag.kind === 'scrub') return null;
    if (drag.kind === 'marker') return { markerId: drag.id, sec: drag.sec0 + drag.dt };
    let s = drag.start0;
    let e = drag.end0;
    if (drag.kind === 'move') {
      s = drag.start0 + drag.dt;
      e = drag.end0 + drag.dt;
    } else if (drag.kind === 'trimL') s = Math.min(drag.end0 - 1 / 30, drag.start0 + drag.dt);
    else e = Math.max(drag.start0 + 1 / 30, drag.end0 + drag.dt);
    return { clipId: drag.clipId, s, e, track: drag.targetTrack ?? drag.trackId };
  }, [drag]);

  const onPointerMove = (ev: React.PointerEvent) => {
    if (!drag) return;
    if (drag.kind === 'scrub') {
      props.onSeek(xToSec(ev.clientX));
      return;
    }
    let dt = (ev.clientX - drag.x0) / pxPerSec;
    if (drag.kind === 'marker') {
      const s = snap ? snapSec(p, drag.sec0 + dt, 8 / pxPerSec) : drag.sec0 + dt;
      setDrag({ ...drag, dt: s - drag.sec0 });
      return;
    }
    if (snap) {
      const edge = drag.kind === 'trimR' ? drag.end0 : drag.start0;
      dt = snapSec(p, edge + dt, 8 / pxPerSec, drag.clipId) - edge;
      if (drag.kind === 'move') {
        // también imanta el final
        const endSnap = snapSec(p, drag.end0 + dt, 8 / pxPerSec, drag.clipId) - drag.end0;
        if (Math.abs(endSnap - dt) > 1e-6 && Math.abs(endSnap) < Math.abs(dt) + 8 / pxPerSec) dt = endSnap;
      }
    }
    // cambiar de pista (mismo tipo) arrastrando en vertical
    let targetTrack: string | undefined;
    if (drag.kind === 'move') {
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-track-id]') as HTMLElement | null;
      const tid = el?.dataset.trackId;
      const from = p.tracks.find((t) => t.id === drag.trackId);
      const to = p.tracks.find((t) => t.id === tid);
      if (to && from && to.kind === from.kind) targetTrack = to.id;
    }
    setDrag({ ...drag, dt, targetTrack });
  };

  const onPointerUp = () => {
    if (!drag) return;
    const d = drag;
    setDrag(null);
    if (d.kind === 'scrub') return;
    if (d.kind === 'marker') {
      if (Math.abs(d.dt) > 1e-4) apply(() => moveMarker(p, d.id, d.sec0 + d.dt), 'Mover marcador');
      return;
    }
    if (Math.abs(d.dt) < 1e-4 && !(d.targetTrack && d.targetTrack !== d.trackId)) return;
    if (d.kind === 'move') apply(() => moveClip(p, d.clipId, d.start0 + d.dt, d.targetTrack), 'Mover clip');
    else if (d.kind === 'trimL') apply(() => trimClipStart(p, d.clipId, d.start0 + d.dt), 'Recortar inicio');
    else apply(() => trimClipEnd(p, d.clipId, d.end0 + d.dt), 'Recortar final');
  };

  const startClipDrag = (ev: React.PointerEvent, c: TimelineClip, kind: 'move' | 'trimL' | 'trimR') => {
    ev.stopPropagation();
    (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId);
    props.onSelectClip(c.id);
    props.onSelectTrack?.(c.trackId);
    if (p.tracks.find((t) => t.id === c.trackId)?.locked) return;
    setDrag({ kind, clipId: c.id, x0: ev.clientX, start0: c.startSec, end0: clipEnd(c), trackId: c.trackId, dt: 0 });
  };

  const btn = 'px-2 py-1 rounded-md text-[11px] font-semibold border border-slate-600 bg-slate-800 text-slate-100 disabled:opacity-40 active:bg-slate-700';
  const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;

  return (
    <div className="select-none text-slate-100" data-testid="cinematic-timeline-editor">
      <div className="flex flex-wrap items-center gap-1.5 mb-2">
        <button className={btn} disabled={!sel || !(timeSec > sel.startSec && timeSec < clipEnd(sel))} onClick={() => sel && apply(() => splitClip(p, sel.id, timeSec), 'Dividir')}>
          ✂ Dividir en el cursor
        </button>
        <button className={btn} disabled={!sel} onClick={() => sel && apply(() => { const r = duplicateClip(p, sel.id); props.onSelectClip(r.clipId); return r.project; }, 'Duplicar')}>
          ⧉ Duplicar
        </button>
        <button className={btn} disabled={!sel} onClick={() => sel && apply(() => { props.onSelectClip(null); return removeClip(p, sel.id); }, 'Borrar')}>
          🗑 Borrar
        </button>
        <button className={btn} onClick={() => apply(() => addMarker(p, { id: `mk_${Date.now().toString(36)}`, sec: timeSec, label: `Marcador ${fmt(timeSec)}`, kind: 'usuario' }), 'Marcador')}>
          ◆ Marcador
        </button>
        <button className={btn} disabled={!props.canUndo} onClick={props.onUndo}>↶ Deshacer</button>
        <button className={btn} disabled={!props.canRedo} onClick={props.onRedo}>↷ Rehacer</button>
        <button className={`${btn} pointer-coarse:min-w-9`} aria-label="Alejar" onClick={() => setPxPerSec((z) => Math.max(8, z / 1.4))}>−</button>
        <button className={`${btn} pointer-coarse:min-w-9`} aria-label="Acercar" onClick={() => setPxPerSec((z) => Math.min(240, z * 1.4))}>+</button>
        <label className="flex items-center gap-1 text-[11px] text-slate-300">
          <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Imán
        </label>
        <span className="text-[11px] text-slate-400 ml-auto font-mono">{fmt(timeSec)} / {fmt(p.durationSec)}</span>
      </div>
      {err && <div className="text-[11px] text-rose-300 mb-1">⚠ {err}</div>}
      <div className="overflow-x-auto overflow-y-auto max-h-[46vh] rounded-lg border border-slate-700 bg-slate-950" onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
        <div style={{ width: width + HEADER_W, position: 'relative' }}>
          {/* regla */}
          <div className="flex sticky top-0 z-20 bg-slate-900 border-b border-slate-700" style={{ height: 26 }}>
            <div className="sticky left-0 z-30 bg-slate-900 border-r border-slate-700 text-[10px] text-slate-400 px-2 flex items-center" style={{ width: HEADER_W, minWidth: HEADER_W }}>
              Pistas
            </div>
            <div
              ref={laneRef}
              className="relative cursor-pointer"
              style={{ width }}
              onPointerDown={(ev) => {
                (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId);
                props.onSeek(xToSec(ev.clientX));
                setDrag({ kind: 'scrub' });
              }}
            >
              {Array.from({ length: Math.ceil(p.durationSec) + 1 }, (_, s) => (
                <div key={s} className="absolute top-0 h-full border-l border-slate-700 text-[9px] text-slate-500 pl-0.5" style={{ left: s * pxPerSec }}>
                  {s % (pxPerSec < 16 ? 5 : 1) === 0 ? `${s}s` : ''}
                </div>
              ))}
              {p.markers.map((m) => {
                const sec = preview && 'markerId' in preview && preview.markerId === m.id ? preview.sec : m.sec;
                return (
                  <div
                    key={m.id}
                    title={`${m.label} (${m.sec.toFixed(2)} s) — arrastra para mover`}
                    className="absolute top-0 h-full z-10"
                    style={{ left: sec * pxPerSec - 5, width: 10 }}
                    onPointerDown={(ev) => {
                      ev.stopPropagation();
                      (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId);
                      props.onSeek(m.sec);
                      setDrag({ kind: 'marker', id: m.id, x0: ev.clientX, sec0: m.sec, dt: 0 });
                    }}
                  >
                    <div className="mx-auto w-2.5 h-2.5 rotate-45 bg-amber-400 mt-1" />
                  </div>
                );
              })}
            </div>
          </div>
          {/* pistas */}
          {p.tracks.map((t) => {
            const color = KIND_COLOR[t.kind];
            const isAudio = AUDIO_TRACK_KINDS.includes(t.kind);
            const clips = p.clips.filter((c) => c.trackId === t.id || (preview && 'clipId' in preview && preview.clipId === c.id && preview.track === t.id));
            return (
              <div key={t.id} className={`flex border-b border-slate-800 ${props.selectedTrackId === t.id ? 'bg-slate-900/70' : ''}`} style={{ height: ROW_H }}>
                <div className="sticky left-0 z-10 bg-slate-900 border-r border-slate-700 px-1.5 flex items-center gap-1" style={{ width: HEADER_W, minWidth: HEADER_W }} onClick={() => props.onSelectTrack?.(t.id)}>
                  <span className="w-1.5 h-4 rounded-sm" style={{ background: color }} />
                  <span className="text-[10px] leading-tight truncate flex-1" title={t.label}>{t.label}</span>
                  {isAudio && (
                    <>
                      <button title="Silenciar" data-touch="compact" className={`text-[9px] min-w-[26px] h-[26px] px-1 rounded ${t.muted ? 'bg-rose-500 text-white' : 'bg-slate-700'}`} onClick={(e) => { e.stopPropagation(); apply(() => updateTrack(p, t.id, { muted: !t.muted }), 'Silencio'); }}>M</button>
                      <button title="Solo" data-touch="compact" className={`text-[9px] min-w-[26px] h-[26px] px-1 rounded ${t.solo ? 'bg-amber-400 text-black' : 'bg-slate-700'}`} onClick={(e) => { e.stopPropagation(); apply(() => updateTrack(p, t.id, { solo: !t.solo }), 'Solo'); }}>S</button>
                    </>
                  )}
                  <button title="Bloquear" data-touch="compact" className={`text-[9px] min-w-[26px] h-[26px] px-1 rounded ${t.locked ? 'bg-sky-500 text-white' : 'bg-slate-700'}`} onClick={(e) => { e.stopPropagation(); apply(() => updateTrack(p, t.id, { locked: !t.locked }), 'Bloqueo'); }}>🔒</button>
                </div>
                <div className="relative" style={{ width }} data-track-id={t.id}>
                  {clips.map((c) => {
                    const pv = preview && 'clipId' in preview && preview.clipId === c.id ? preview : null;
                    if (pv && pv.track !== t.id) return null;
                    const s = pv ? pv.s : c.startSec;
                    const e = pv ? pv.e : clipEnd(c);
                    const selected = props.selectedClipId === c.id;
                    return (
                      <div
                        key={c.id}
                        className={`absolute top-1 bottom-1 rounded-md overflow-hidden text-[9px] leading-tight px-1.5 flex items-center ${selected ? 'ring-2 ring-white z-10' : ''}`}
                        style={{ left: s * pxPerSec, width: Math.max(4, (e - s) * pxPerSec), background: `${color}${selected ? 'cc' : '66'}`, color: '#0b1220', touchAction: 'none' }}
                        title={`${c.label}\n${c.startSec.toFixed(2)}–${clipEnd(c).toFixed(2)} s`}
                        onPointerDown={(ev) => startClipDrag(ev, c, 'move')}
                      >
                        <div className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize bg-black/25" onPointerDown={(ev) => startClipDrag(ev, c, 'trimL')} />
                        <span className="truncate font-semibold pointer-events-none">{c.label}</span>
                        <div className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize bg-black/25" onPointerDown={(ev) => startClipDrag(ev, c, 'trimR')} />
                      </div>
                    );
                  })}
                  {isAudio && t.automation.length > 0 && (
                    <svg className="absolute inset-0 pointer-events-none" width={width} height={ROW_H}>
                      <polyline
                        fill="none"
                        stroke="#fde68a"
                        strokeWidth={1.5}
                        points={[{ sec: 0, gain: t.automation[0]!.gain }, ...t.automation, { sec: p.durationSec, gain: t.automation[t.automation.length - 1]!.gain }]
                          .map((a) => `${a.sec * pxPerSec},${ROW_H - 3 - (Math.min(1.5, a.gain) / 1.5) * (ROW_H - 6)}`)
                          .join(' ')}
                      />
                      {t.automation.map((a, i) => (
                        <circle key={i} cx={a.sec * pxPerSec} cy={ROW_H - 3 - (Math.min(1.5, a.gain) / 1.5) * (ROW_H - 6)} r={3} fill="#fde68a" />
                      ))}
                    </svg>
                  )}
                </div>
              </div>
            );
          })}
          {/* cursor de reproducción */}
          <div className="absolute top-0 bottom-0 w-px bg-rose-400 z-20 pointer-events-none" style={{ left: HEADER_W + timeSec * pxPerSec }} />
        </div>
      </div>
    </div>
  );
};

export default CinematicTimelineEditor;
