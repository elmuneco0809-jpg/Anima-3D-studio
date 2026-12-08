/**
 * Controles compartidos de Human Studio (deslizador con valor y chip seleccionable).
 */
import type { ReactNode } from 'react';

export function SliderRow({
  label,
  value,
  min,
  max,
  step = 0.01,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300">
        <span>{label}</span>
        <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
          {Number(value).toFixed(step >= 1 ? 0 : 2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-orange-500 h-2 rounded-lg cursor-pointer"
      />
    </label>
  );
}

export function Chip({
  active,
  onClick,
  children,
  testId,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={`min-h-[32px] rounded-lg border px-1 text-[11px] font-semibold ${
        active ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300' : 'border-slate-300 dark:border-slate-700'
      }`}
    >
      {children}
    </button>
  );
}
