import { useRef, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react';
import { ChevronDown, ChevronUp, Maximize2, Minimize2, X } from 'lucide-react';
import { getSmartPanelLabel, type SmartPanelState } from '../app/navigation';

export interface SmartPanelProps {
  title: string;
  subtitle?: string;
  state: SmartPanelState;
  onChangeState: (next: SmartPanelState) => void;
  isDesktop?: boolean;
  compactSummary?: ReactNode;
  children: ReactNode;
  headerActions?: ReactNode;
  testId?: string;
}

const STATE_ORDER: readonly SmartPanelState[] = ['closed', 'compact', 'medium', 'expanded'];

export default function SmartPanel({
  title,
  subtitle,
  state,
  onChangeState,
  isDesktop = false,
  compactSummary,
  children,
  headerActions,
  testId = 'smart-panel',
}: SmartPanelProps) {
  const touchStartYRef = useRef<number | null>(null);

  const stepState = (delta: 1 | -1) => {
    const idx = STATE_ORDER.indexOf(state);
    const nextIdx = Math.max(0, Math.min(STATE_ORDER.length - 1, idx + delta));
    onChangeState(STATE_ORDER[nextIdx]);
  };

  const handleTouchStart = (e: ReactTouchEvent) => {
    e.stopPropagation();
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: ReactTouchEvent) => {
    e.stopPropagation();
    if (touchStartYRef.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const dy = touchStartYRef.current - endY;
    touchStartYRef.current = null;
    if (Math.abs(dy) < 28) return;
    stepState(dy > 0 ? 1 : -1);
  };

  // Closed floating reopen pill (clean, non-obstructive, isolated from 3D orbit)
  if (state === 'closed') {
    return (
      <div
        data-testid={`${testId}-closed`}
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className={`pointer-events-auto fixed z-30 ${
          isDesktop
            ? 'left-4 bottom-4'
            : 'left-3 bottom-[calc(4.15rem+env(safe-area-inset-bottom))]'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeState('compact')}
          data-testid={`${testId}-reopen-btn`}
          aria-label={`Abrir panel ${title}`}
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300/90 dark:border-slate-700/90 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 shadow-lg backdrop-blur-md text-xs font-semibold hover:border-orange-500/70 transition-colors"
        >
          <ChevronUp className="w-4 h-4 text-orange-500 shrink-0" aria-hidden="true" />
          <span>{title}</span>
        </button>
      </div>
    );
  }

  const heightClass = isDesktop
    ? state === 'expanded'
      ? 'max-h-[calc(100dvh-5rem)]'
      : state === 'medium'
        ? 'max-h-[58dvh]'
        : 'max-h-[150px]'
    : state === 'expanded'
      ? 'h-[calc(100dvh-7.4rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]'
      : state === 'medium'
        ? 'h-[42dvh]'
        : 'max-h-[116px]';

  return (
    <section
      data-testid={testId}
      data-panel-state={state}
      aria-label={title}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className={`pointer-events-auto fixed z-30 flex flex-col border border-slate-200/90 dark:border-slate-700/80 bg-white/[0.97] dark:bg-[#111827]/[0.97] text-slate-900 dark:text-slate-100 shadow-2xl backdrop-blur-md transition-[height,max-height] duration-200 ${heightClass} ${
        isDesktop
          ? 'left-3 top-[56px] w-[340px] rounded-2xl'
          : 'inset-x-0 bottom-[calc(3.65rem+env(safe-area-inset-bottom))] rounded-t-2xl border-b-0'
      }`}
    >
      {/* Touch drag bar + Header */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="shrink-0 select-none border-b border-slate-200/80 dark:border-slate-800 px-3 pt-1.5 pb-2"
      >
        {!isDesktop && (
          <div className="mx-auto mb-1.5 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xs sm:text-sm font-bold tracking-tight truncate">{title}</h2>
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
                {getSmartPanelLabel(state)}
              </span>
            </div>
            {subtitle && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={() => stepState(-1)}
              aria-label="Reducir panel"
              title="Reducir panel"
              data-testid={`${testId}-shrink-btn`}
              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {state === 'compact' ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onChangeState(state === 'expanded' ? 'medium' : state === 'medium' ? 'expanded' : 'medium')}
              aria-label={state === 'expanded' ? 'Vista intermedia' : 'Expandir panel'}
              title={state === 'expanded' ? 'Vista intermedia' : 'Expandir panel'}
              data-testid={`${testId}-expand-btn`}
              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {state === 'expanded' ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2.5">
        {state === 'compact' && compactSummary ? compactSummary : children}
      </div>
    </section>
  );
}
