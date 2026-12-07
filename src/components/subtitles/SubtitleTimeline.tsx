import { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Layers,
  Merge,
  Plus,
  Redo2,
  Repeat,
  Scissors,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SubtitleCaption, SubtitleProject } from '../../subtitles';

export interface SubtitleTimelineProps {
  project: SubtitleProject;
  currentTimeSec: number;
  selectedCaptionId: string | null;
  selectedWordId: string | null;
  waveform: number[];
  canUndo: boolean;
  canRedo: boolean;
  hasCopiedStyle: boolean;
  segmentLoop: { startSec: number; endSec: number } | null;
  onSeek: (sec: number) => void;
  onSelectCaption: (captionId: string | null) => void;
  onSelectWord: (captionId: string, wordId: string) => void;
  onUpdateCaptionTiming: (captionId: string, startSec: number, endSec: number) => void;
  onAddCaptionAtPlayhead: () => void;
  onSplitSelected: () => void;
  onMergeSelected: () => void;
  onDeleteSelected: () => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  onDuplicateStyleToAll: () => void;
  onAddMarkerAtPlayhead: () => void;
  onToggleSegmentLoop: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export default function SubtitleTimeline(props: SubtitleTimelineProps) {
  const {
    project,
    currentTimeSec,
    selectedCaptionId,
    selectedWordId,
    waveform,
    canUndo,
    canRedo,
    hasCopiedStyle,
    segmentLoop,
    onSeek,
    onSelectCaption,
    onSelectWord,
    onUpdateCaptionTiming,
    onAddCaptionAtPlayhead,
    onSplitSelected,
    onMergeSelected,
    onDeleteSelected,
    onCopyStyle,
    onPasteStyle,
    onDuplicateStyleToAll,
    onAddMarkerAtPlayhead,
    onToggleSegmentLoop,
    onUndo,
    onRedo,
  } = props;

  const [zoom, setZoom] = useState(1.4);
  const trackScrollRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    captionId: string;
    mode: 'move' | 'start' | 'end';
    originX: number;
    origStart: number;
    origEnd: number;
  } | null>(null);

  const totalDuration = useMemo(() => {
    const maxCap = project.captions.reduce((m, c) => Math.max(m, c.endSec), 0);
    return Math.max(8, project.media.durationSec || 0, maxCap + 1);
  }, [project.captions, project.media.durationSec]);

  const pxPerSec = 42 * zoom;
  const trackWidthPx = Math.max(560, Math.round(totalDuration * pxPerSec));

  const selectedCaption: SubtitleCaption | null = useMemo(
    () => project.captions.find((c) => c.id === selectedCaptionId) ?? null,
    [project.captions, selectedCaptionId]
  );

  // Only show speaker lanes that have at least one caption (keeps timeline crisp)
  const activeSpeakers = useMemo(() => {
    const usedIds = new Set(project.captions.map((c) => c.speakerId));
    const list = project.speakers.filter((s) => usedIds.has(s.id));
    return list.length > 0 ? list : project.speakers.slice(0, 2);
  }, [project.captions, project.speakers]);

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left);
    onSeek(Math.min(totalDuration, x / pxPerSec));
  };

  const handleCaptionPointerDown = (
    e: React.PointerEvent,
    cap: SubtitleCaption,
    mode: 'move' | 'start' | 'end'
  ) => {
    e.stopPropagation();
    onSelectCaption(cap.id);
    dragStateRef.current = {
      captionId: cap.id,
      mode,
      originX: e.clientX,
      origStart: cap.startSec,
      origEnd: cap.endSec,
    };

    const onMove = (ev: PointerEvent) => {
      const st = dragStateRef.current;
      if (!st) return;
      const deltaSec = (ev.clientX - st.originX) / pxPerSec;
      const dur = st.origEnd - st.origStart;
      if (st.mode === 'move') {
        const nextStart = Math.max(0, Math.min(totalDuration - dur, st.origStart + deltaSec));
        onUpdateCaptionTiming(
          st.captionId,
          Number(nextStart.toFixed(2)),
          Number((nextStart + dur).toFixed(2))
        );
      } else if (st.mode === 'start') {
        const nextStart = Math.max(0, Math.min(st.origEnd - 0.25, st.origStart + deltaSec));
        onUpdateCaptionTiming(st.captionId, Number(nextStart.toFixed(2)), st.origEnd);
      } else {
        const nextEnd = Math.max(st.origStart + 0.25, Math.min(totalDuration, st.origEnd + deltaSec));
        onUpdateCaptionTiming(st.captionId, st.origStart, Number(nextEnd.toFixed(2)));
      }
    };

    const onUp = () => {
      dragStateRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const playheadX = Math.max(0, Math.min(trackWidthPx, currentTimeSec * pxPerSec));

  const rulerTicks = useMemo(() => {
    const step = zoom >= 3 ? 1 : zoom >= 1.5 ? 2 : 5;
    const ticks: number[] = [];
    for (let t = 0; t <= totalDuration; t += step) ticks.push(t);
    return ticks;
  }, [totalDuration, zoom]);

  return (
    <section
      aria-label="Línea temporal profesional de subtítulos"
      className="flex flex-col border-t border-white/10 bg-slate-950 text-slate-100 select-none"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-white/10 bg-slate-900/90 px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onAddCaptionAtPlayhead}
            data-testid="timeline-add-caption"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400 active:scale-[0.98] touch-manipulation"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Subtítulo</span>
          </button>
          <button
            type="button"
            disabled={!selectedCaption || selectedCaption.words.length < 2}
            onClick={onSplitSelected}
            title="Dividir subtítulo seleccionado"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40 touch-manipulation"
          >
            <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Dividir</span>
          </button>
          <button
            type="button"
            disabled={!selectedCaption}
            onClick={onMergeSelected}
            title="Unir con el siguiente subtítulo"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40 touch-manipulation"
          >
            <Merge className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Unir</span>
          </button>
          <button
            type="button"
            disabled={!selectedCaption}
            onClick={onCopyStyle}
            title="Copiar estilo del fragmento"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40 touch-manipulation"
          >
            <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Copiar estilo</span>
          </button>
          <button
            type="button"
            disabled={!selectedCaption || !hasCopiedStyle}
            onClick={onPasteStyle}
            title="Pegar estilo copiado"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40 touch-manipulation"
          >
            <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Pegar</span>
          </button>
          <button
            type="button"
            disabled={!selectedCaption}
            onClick={onDuplicateStyleToAll}
            title="Aplicar estilo de este fragmento a todo el grupo"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40 touch-manipulation"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Aplicar a grupo</span>
          </button>
          <button
            type="button"
            onClick={onAddMarkerAtPlayhead}
            title="Añadir marcador en el cabezal"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-white/10 touch-manipulation"
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Marcador</span>
          </button>
          <button
            type="button"
            onClick={onToggleSegmentLoop}
            title="Reproducir segmento del subtítulo seleccionado en bucle"
            className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold touch-manipulation ${
              segmentLoop
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Segmento</span>
          </button>
          {selectedCaption && (
            <button
              type="button"
              onClick={onDeleteSelected}
              title="Eliminar subtítulo seleccionado"
              className="inline-flex min-h-[32px] items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-rose-300 hover:bg-rose-500/20 touch-manipulation"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label="Deshacer"
            title="Deshacer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 disabled:opacity-35 touch-manipulation"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label="Rehacer"
            title="Rehacer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 disabled:opacity-35 touch-manipulation"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <div className="ml-1 flex items-center gap-1 rounded-lg border border-white/10 bg-slate-950/70 px-1.5 py-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.35).toFixed(2))))}
              aria-label="Alejar línea temporal"
              className="p-1 text-slate-300 hover:text-white"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="font-mono text-[10px] text-slate-300">{zoom.toFixed(1)}×</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(6, Number((z + 0.35).toFixed(2))))}
              aria-label="Acercar línea temporal"
              className="p-1 text-slate-300 hover:text-white"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Individual Word Strip for Active/Selected Caption */}
      {selectedCaption && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-slate-900/50 px-2.5 py-1.5 no-scrollbar">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Palabras:
          </span>
          {selectedCaption.words.map((word) => {
            const isSel = word.id === selectedWordId;
            const isNow = currentTimeSec >= word.startSec && currentTimeSec <= word.endSec;
            return (
              <button
                key={word.id}
                type="button"
                onClick={() => {
                  onSelectWord(selectedCaption.id, word.id);
                  onSeek(word.startSec + 0.02);
                }}
                className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-semibold transition touch-manipulation ${
                  isSel
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : isNow
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                      : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <span style={{ color: word.color }}>{word.text}</span>
                <span className="ml-1 font-mono text-[9px] text-slate-400">
                  {word.startSec.toFixed(1)}s
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Multi-Track Scrollable Timeline */}
      <div className="flex max-h-[185px] sm:max-h-[215px] overflow-hidden">
        {/* Left Track Headers */}
        <div className="w-24 shrink-0 border-r border-white/10 bg-slate-900/80 text-[10px] font-semibold text-slate-400">
          <div className="flex h-6 items-center border-b border-white/10 px-2 text-[9px] uppercase tracking-wider">
            Tiempo
          </div>
          <div className="flex h-8 items-center gap-1 border-b border-white/10 px-2">
            <Layers className="h-3 w-3 text-sky-400" aria-hidden="true" />
            <span className="truncate">Audio/Vid</span>
          </div>
          {activeSpeakers.map((sp) => (
            <div
              key={sp.id}
              className="flex h-9 items-center gap-1.5 border-b border-white/10 px-2"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: sp.color }}
              />
              <span className="truncate text-slate-200">{sp.name}</span>
            </div>
          ))}
        </div>

        {/* Right Scrollable Tracks */}
        <div
          ref={trackScrollRef}
          className="relative flex-1 overflow-x-auto overflow-y-auto"
        >
          <div style={{ width: `${trackWidthPx}px` }} className="relative">
            {/* Time Ruler + Markers */}
            <div
              onPointerDown={handleRulerPointerDown}
              className="relative h-6 cursor-pointer border-b border-white/10 bg-slate-900/60"
            >
              {rulerTicks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${t * pxPerSec}px` }}
                  className="pointer-events-none absolute top-0 bottom-0 border-l border-white/15 pl-1 font-mono text-[9px] text-slate-400"
                >
                  {t}s
                </div>
              ))}
              {project.markers.map((mk) => (
                <button
                  key={mk.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeek(mk.timeSec);
                  }}
                  style={{ left: `${mk.timeSec * pxPerSec}px` }}
                  title={`${mk.label} (${mk.timeSec.toFixed(1)}s)`}
                  className="absolute top-0.5 -translate-x-1/2 rounded px-1 text-[9px] font-bold text-slate-950 shadow"
                >
                  <span
                    className="inline-block rounded px-1 py-0.5"
                    style={{ backgroundColor: mk.color }}
                  >
                    {mk.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Audio Waveform + Video Track */}
            <div
              onPointerDown={handleRulerPointerDown}
              className="relative flex h-8 cursor-pointer items-center border-b border-white/10 bg-slate-900/35 px-0.5"
            >
              {segmentLoop && (
                <div
                  style={{
                    left: `${segmentLoop.startSec * pxPerSec}px`,
                    width: `${Math.max(8, (segmentLoop.endSec - segmentLoop.startSec) * pxPerSec)}px`,
                  }}
                  className="pointer-events-none absolute inset-y-0 border-x border-emerald-400 bg-emerald-500/15"
                />
              )}
              <div className="flex h-6 w-full items-center gap-[1px]">
                {waveform.map((peak, i) => (
                  <div
                    key={i}
                    style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
                    className="flex-1 rounded-full bg-sky-400/55"
                  />
                ))}
              </div>
            </div>

            {/* Speaker Subtitle Lanes */}
            {activeSpeakers.map((sp) => {
              const laneCaps = project.captions.filter((c) => c.speakerId === sp.id);
              return (
                <div
                  key={sp.id}
                  className="relative h-9 border-b border-white/10 bg-slate-950/60"
                >
                  {laneCaps.map((cap) => {
                    const left = cap.startSec * pxPerSec;
                    const width = Math.max(26, (cap.endSec - cap.startSec) * pxPerSec);
                    const isSel = cap.id === selectedCaptionId;
                    return (
                      <div
                        key={cap.id}
                        style={{ left: `${left}px`, width: `${width}px` }}
                        onPointerDown={(e) => handleCaptionPointerDown(e, cap, 'move')}
                        className={`group absolute top-1 bottom-1 flex cursor-grab items-center overflow-hidden rounded-md border px-2 text-[10px] font-medium transition active:cursor-grabbing ${
                          isSel
                            ? 'z-10 border-amber-400 bg-sky-500/35 text-white ring-1 ring-amber-400/60'
                            : 'border-white/15 bg-slate-800/90 text-slate-200 hover:border-sky-400/50'
                        }`}
                      >
                        {/* Left Trim Handle */}
                        <div
                          onPointerDown={(e) => handleCaptionPointerDown(e, cap, 'start')}
                          className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-white/10 hover:bg-amber-400/70"
                        />
                        <span className="truncate pl-1 pr-1">
                          {cap.isInternalThought ? '💭 ' : ''}
                          {cap.text}
                        </span>
                        {/* Keyframe Diamonds */}
                        {cap.keyframes.map((kf) => {
                          const relPct =
                            ((kf.timeSec - cap.startSec) / Math.max(0.05, cap.endSec - cap.startSec)) *
                            100;
                          return (
                            <span
                              key={kf.id}
                              style={{ left: `${Math.max(4, Math.min(96, relPct))}%` }}
                              title={`Keyframe @ ${kf.timeSec.toFixed(2)}s`}
                              className="pointer-events-none absolute bottom-0.5 h-1.5 w-1.5 -translate-x-1/2 rotate-45 bg-amber-300"
                            />
                          );
                        })}
                        {/* Right Trim Handle */}
                        <div
                          onPointerDown={(e) => handleCaptionPointerDown(e, cap, 'end')}
                          className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-white/10 hover:bg-amber-400/70"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead Cursor */}
            <div
              style={{ left: `${playheadX}px` }}
              className="pointer-events-none absolute inset-y-0 z-20 w-[2px] bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]"
            >
              <div className="h-2.5 w-2.5 -translate-x-[4px] rounded-b-sm bg-rose-500" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
