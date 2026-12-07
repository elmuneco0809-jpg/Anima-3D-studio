import { useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { ChevronDown, ChevronUp, Maximize2, Minimize2, X } from 'lucide-react';
import type { SmartPanelState } from '../app/navigation';

export interface CollapsibleDockShellProps {
  ariaLabel: string;
  summaryTitle: string;
  summaryMeta?: string;
  summaryAccentColor?: string;
  expanded: boolean;
  isCompact: boolean;
  isLandscapeCompact?: boolean;
  maxWidthClass?: string;
  aboveDockSlot?: ReactNode;
  quickActions?: ReactNode;
  onToggleExpanded: () => void;
  children: ReactNode;
}

const SWIPE_THRESHOLD_PX = 24;

export default function CollapsibleDockShell({
  ariaLabel,
  summaryTitle,
  summaryMeta,
  summaryAccentColor,
  expanded,
  isCompact,
  isLandscapeCompact = false,
  maxWidthClass = 'max-w-[min(1120px,97vw)]',
  aboveDockSlot,
  quickActions,
  onToggleExpanded,
  children,
}: CollapsibleDockShellProps) {
  const touchStartYRef = useRef<number | null>(null);
  const [mobileHidden, setMobileHidden] = useState(false);
  const [mobileTall, setMobileTall] = useState(false);

  const panelState: SmartPanelState = mobileHidden
    ? 'closed'
    : !expanded
      ? 'compact'
      : mobileTall
        ? 'expanded'
        : 'medium';

  const handleBarTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.touches.length === 1) {
      touchStartYRef.current = event.touches[0].clientY;
    }
  };

  const handleBarTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    if (startY === null || event.changedTouches.length === 0) return;

    const deltaY = event.changedTouches[0].clientY - startY;
    if (deltaY < -SWIPE_THRESHOLD_PX) {
      if (!expanded) {
        setMobileTall(false);
        onToggleExpanded();
      } else if (!mobileTall) {
        setMobileTall(true);
      }
    } else if (deltaY > SWIPE_THRESHOLD_PX) {
      if (expanded && mobileTall) {
        setMobileTall(false);
      } else if (expanded) {
        onToggleExpanded();
      } else if (isCompact) {
        setMobileHidden(true);
      }
    }
  };

  const stopCanvasPropagation = {
    onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
    onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
    onWheel: (e: React.WheelEvent) => e.stopPropagation(),
  };

  if (mobileHidden) {
    return (
      <div
        {...stopCanvasPropagation}
        className="pointer-events-auto fixed left-3 bottom-[calc(4.1rem+env(safe-area-inset-bottom))] lg:bottom-4 z-20"
      >
        <button
          type="button"
          onClick={() => setMobileHidden(false)}
          data-testid="dock-reopen-closed-btn"
          aria-label={`Mostrar panel ${summaryTitle}`}
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/95 dark:bg-[#111827]/95 text-slate-900 dark:text-slate-100 shadow-lg backdrop-blur-md text-xs font-semibold"
        >
          <ChevronUp className="w-4 h-4 text-orange-500 shrink-0" aria-hidden="true" />
          <span className="truncate max-w-[180px]">{summaryTitle}</span>
        </button>
      </div>
    );
  }

  const expandedBodyHeightClass = isCompact
    ? mobileTall
      ? 'max-h-[62dvh]'
      : isLandscapeCompact
        ? 'max-h-[42dvh]'
        : 'max-h-[38dvh]'
    : 'max-h-[42dvh]';

  return (
    <div
      data-panel-state={panelState}
      className="pointer-events-none fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] lg:bottom-0 z-20 flex flex-col items-center pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-1.5 lg:px-4 lg:pb-3"
    >
      {aboveDockSlot && (
        <div
          {...stopCanvasPropagation}
          className="pointer-events-none flex w-full flex-col items-center"
        >
          {aboveDockSlot}
        </div>
      )}

      <nav
        aria-label={ariaLabel}
        {...stopCanvasPropagation}
        className={`pointer-events-auto w-full ${
          !expanded && !isCompact ? 'max-w-[min(560px,94vw)]' : maxWidthClass
        } rounded-2xl bg-white/[0.97] dark:bg-[#111827]/[0.96] border border-slate-200/95 dark:border-slate-700/80 shadow-xl shadow-slate-950/20 overflow-hidden touch-manipulation transition-[max-width,opacity,transform] duration-150 ease-out`}
      >
        {/* Summary & Smart Panel 4-state handle */}
        {(isCompact || !expanded) && (
          <div
            onTouchStart={handleBarTouchStart}
            onTouchEnd={handleBarTouchEnd}
            className={`relative flex items-center justify-between gap-1.5 px-2 py-1 sm:px-3 ${
              expanded
                ? 'bg-slate-50/90 dark:bg-slate-900/90 border-b border-slate-200/75 dark:border-slate-800'
                : 'bg-white/95 dark:bg-[#111827]/95'
            }`}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 h-1 w-8 rounded-full bg-slate-300/80 dark:bg-slate-600/80"
            />

            <button
              type="button"
              onClick={() => {
                setMobileTall(false);
                onToggleExpanded();
              }}
              aria-expanded={expanded}
              aria-label={expanded ? `Plegar ${ariaLabel}` : `Desplegar ${ariaLabel}`}
              data-testid="dock-collapse-toggle"
              className="inline-flex items-center gap-2 min-h-[44px] flex-1 min-w-0 px-1.5 pt-1.5 pb-0.5 rounded-xl text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <span
                className={`inline-flex items-center justify-center w-7 h-7 rounded-xl shrink-0 transition-colors ${
                  expanded
                    ? 'bg-slate-900 dark:bg-slate-700 text-white'
                    : 'bg-orange-600 text-white shadow-xs'
                }`}
              >
                {expanded ? (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                )}
              </span>

              <span className="min-w-0 flex flex-col">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
                  {summaryAccentColor && (
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: summaryAccentColor }}
                    />
                  )}
                  <span className="truncate">{summaryTitle}</span>
                </span>
                {summaryMeta && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                    {summaryMeta}
                  </span>
                )}
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0 pt-1">
              {quickActions}
              {isCompact && expanded && (
                <button
                  type="button"
                  onClick={() => setMobileTall((t) => !t)}
                  aria-label={mobileTall ? 'Altura intermedia' : 'Expandir panel'}
                  title={mobileTall ? 'Altura intermedia' : 'Expandir panel'}
                  data-testid="dock-expand-tall-btn"
                  className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                >
                  {mobileTall ? (
                    <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              )}
              {isCompact && (
                <button
                  type="button"
                  onClick={() => setMobileHidden(true)}
                  aria-label="Ocultar panel para despejar visor"
                  title="Despejar visor"
                  data-testid="dock-close-panel-btn"
                  className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Expanded body */}
        {expanded && (
          <div className="relative bg-white/[0.98] dark:bg-slate-100/[0.97] text-slate-900">
            {!isCompact && (
              <button
                type="button"
                onClick={onToggleExpanded}
                aria-expanded={true}
                aria-label={`Plegar ${ariaLabel}`}
                title="Plegar panel"
                data-testid="dock-collapse-toggle"
                className="hidden sm:inline-flex items-center justify-center absolute right-1.5 top-1.5 z-10 w-7 h-7 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/80 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <div
              className={`${expandedBodyHeightClass} overflow-y-auto overscroll-contain ${
                isCompact ? 'p-2 space-y-1.5' : 'p-1.5 sm:p-2 sm:pr-9 space-y-1.5'
              }`}
            >
              {children}
            </div>
          </div>
        )}
      </nav>
    </div>
  );
}
