import { useEffect, useRef, useState } from 'react';
import { Square } from 'lucide-react';
import {
  computeSafeFrameRect,
  formatTimecode,
  type SafeFrameRect,
  type VideoAspectRatioId,
  type VideoShotOverlay,
} from '../video/videoTimeline';
import type { VideoExportProgress } from '../video/videoRecorder';

export interface VideoViewfinderOverlayProps {
  visible: boolean;
  aspectRatio: VideoAspectRatioId;
  showSafeGrid: boolean;
  playheadSec: number;
  totalDurationSec: number;
  fadeAlpha: number;
  activeShotLabel: string;
  activeStageShortLabel?: string;
  activeShotOverlay?: VideoShotOverlay;
  dockExpanded?: boolean;
  isPlaying?: boolean;
  isExporting: boolean;
  exportProgress: VideoExportProgress | null;
  onCancelExport: () => void;
}

export default function VideoViewfinderOverlay({
  visible,
  aspectRatio,
  showSafeGrid,
  playheadSec,
  totalDurationSec,
  fadeAlpha,
  activeShotLabel,
  activeStageShortLabel,
  activeShotOverlay,
  dockExpanded = false,
  isPlaying = false,
  isExporting,
  exportProgress,
  onCancelExport,
}: VideoViewfinderOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    if (!visible) return;
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [visible]);

  if (!visible) return null;

  const rect: SafeFrameRect =
    size.w > 0 && size.h > 0
      ? computeSafeFrameRect(size.w, size.h, aspectRatio)
      : { x: 0, y: 0, width: 0, height: 0 };

  const topBarH = rect.y;
  const bottomBarH = Math.max(0, size.h - (rect.y + rect.height));
  const leftBarW = rect.x;
  const rightBarW = Math.max(0, size.w - (rect.x + rect.width));

  const titleText = activeShotOverlay?.title?.trim() ?? '';
  const subtitleText = activeShotOverlay?.subtitle?.trim() ?? '';
  const overlayStyle = activeShotOverlay?.style ?? 'documental';

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none"
      data-testid="video-viewfinder-overlay"
      data-aspect={aspectRatio}
    >
      {/* Letterbox / Pillarbox matte masks showing exact export framing */}
      {rect.width > 0 && rect.height > 0 && (
        <>
          {topBarH > 0 && (
            <div
              className="absolute left-0 right-0 top-0 bg-black/50"
              style={{ height: topBarH }}
            />
          )}
          {bottomBarH > 0 && (
            <div
              className="absolute left-0 right-0 bottom-0 bg-black/50"
              style={{ height: bottomBarH }}
            />
          )}
          {leftBarW > 0 && (
            <div
              className="absolute left-0 bg-black/50"
              style={{ top: rect.y, width: leftBarW, height: rect.height }}
            />
          )}
          {rightBarW > 0 && (
            <div
              className="absolute right-0 bg-black/50"
              style={{ top: rect.y, width: rightBarW, height: rect.height }}
            />
          )}

          {/* Exact output frame border + corner marks + optional rule-of-thirds */}
          <div
            className="absolute border border-white/55 overflow-hidden"
            style={{
              left: rect.x,
              top: rect.y,
              width: rect.width,
              height: rect.height,
            }}
          >
            {/* WYSIWYG Scene Title Preview (matches exported canvas burn-in) */}
            {!isExporting && titleText && (
              <div
                data-testid="video-preview-title"
                className={
                  overlayStyle === 'cinematico'
                    ? 'absolute inset-x-0 top-0 pt-[12%] sm:pt-[9%] pb-10 px-6 bg-gradient-to-b from-black/75 via-black/30 to-transparent text-center'
                    : 'absolute left-[4.5%] top-[14%] sm:top-[12%] max-w-[82%]'
                }
              >
                {overlayStyle === 'cinematico' ? (
                  <p className="text-sm sm:text-lg font-semibold tracking-wide text-white drop-shadow">
                    {titleText}
                  </p>
                ) : overlayStyle === 'minimal' ? (
                  <div className="inline-block rounded-lg border border-slate-900/15 bg-white/90 px-3 py-1.5 shadow-sm">
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                      {titleText}
                    </p>
                  </div>
                ) : (
                  <div className="inline-block rounded-lg border border-white/15 bg-slate-900/85 px-3.5 py-2 shadow-md">
                    <p className="text-xs sm:text-sm font-bold text-slate-50 leading-snug">
                      {titleText}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* WYSIWYG Narrative Subtitle Preview (matches exported canvas burn-in) */}
            {!isExporting && subtitleText && (
              <div
                data-testid="video-preview-subtitle"
                className={`absolute inset-x-0 flex justify-center px-4 transition-all duration-200 ${
                  dockExpanded && !isPlaying
                    ? 'bottom-[46%] sm:bottom-[44%]'
                    : 'bottom-[7%] sm:bottom-[6%]'
                }`}
              >
                <div
                  className={`max-w-[86%] rounded-lg px-3.5 py-1.5 text-center shadow-md ${
                    overlayStyle === 'cinematico' ? 'bg-black/80' : 'bg-slate-900/85'
                  }`}
                >
                  <p className="text-[11px] sm:text-xs font-medium text-white leading-snug line-clamp-2">
                    {subtitleText}
                  </p>
                </div>
              </div>
            )}

            {/* Smooth black transition preview inside safe frame */}
            {fadeAlpha > 0.005 && (
              <div
                className="absolute inset-0 bg-black"
                style={{ opacity: Math.min(1, Math.max(0, fadeAlpha)) }}
              />
            )}

            {/* Minimal corner framing marks */}
            <span className="absolute -top-px -left-px h-4 w-4 border-t-2 border-l-2 border-white/90" />
            <span className="absolute -top-px -right-px h-4 w-4 border-t-2 border-r-2 border-white/90" />
            <span className="absolute -bottom-px -left-px h-4 w-4 border-b-2 border-l-2 border-white/90" />
            <span className="absolute -bottom-px -right-px h-4 w-4 border-b-2 border-r-2 border-white/90" />

            {/* Optional rule-of-thirds composition grid */}
            {showSafeGrid && (
              <>
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
              </>
            )}

            {/* Discreet unboxed framing readout inside top-right of viewfinder */}
            {!isExporting && (
              <div
                className="absolute right-3 top-2.5 sm:top-20 px-2 py-1 rounded bg-black/60 text-[11px] font-medium text-white/95 flex items-center gap-2"
                aria-hidden="true"
              >
                <span className="font-mono tabular-nums">{aspectRatio}</span>
                <span className="opacity-60">·</span>
                <span className="font-mono tabular-nums">
                  {formatTimecode(playheadSec)} / {formatTimecode(totalDurationSec)}
                </span>
                {activeStageShortLabel && (
                  <>
                    <span className="hidden sm:inline opacity-60">·</span>
                    <span className="hidden sm:inline">{activeStageShortLabel}</span>
                  </>
                )}
                <span className="hidden md:inline opacity-60">·</span>
                <span className="hidden md:inline max-w-[160px] truncate">{activeShotLabel}</span>
              </div>
            )}
          </div>
        </>
      )}

      {/* Recording / Export progress bar */}
      {isExporting && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Exportando video</h2>
                <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[230px]">
                  {exportProgress?.shotLabel || activeShotLabel}
                </p>
              </div>
              <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                {Math.round((exportProgress?.progress ?? 0) * 100)}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-rose-600 transition-transform duration-100 origin-left"
                style={{
                  transform: `scaleX(${Math.max(0.02, exportProgress?.progress ?? 0)})`,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
              <span>
                {formatTimecode(exportProgress?.elapsedSec ?? 0)} /{' '}
                {formatTimecode(exportProgress?.totalSec ?? totalDurationSec)}
              </span>
              <span>Formato {aspectRatio}</span>
            </div>

            <button
              type="button"
              onClick={onCancelExport}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 active:bg-slate-100 transition-colors"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Cancelar exportación
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
