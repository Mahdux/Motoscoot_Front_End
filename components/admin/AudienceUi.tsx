import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

/** Shared bits of the admin Audience tab (AudienceTab, CatalogPopularityPanel). */

export const KpiCard: React.FC<{
  icon: React.ElementType;
  label: string;
  value: string;
  hint?: string;
  tone?: 'primary' | 'success' | 'blue' | 'gray' | 'amber' | 'violet';
  delta?: number;
}> = ({ icon: Icon, label, value, hint, tone = 'primary', delta }) => {
  const tones: Record<string, string> = {
    primary: 'bg-primary/10 text-primary',
    success: 'bg-success-100 text-success-700',
    blue:    'bg-blue-100 text-blue-700',
    gray:    'bg-muted text-foreground',
    amber:   'bg-amber-100 text-amber-700',
    violet:  'bg-violet-100 text-violet-700',
  };
  const showDelta = typeof delta === 'number' && Number.isFinite(delta) && Math.abs(delta) >= 0.1;
  const positive = (delta ?? 0) >= 0;
  return (
    <div className="bg-card border border-border rounded-2xl p-5 relative overflow-hidden">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tones[tone]}`}>
          <Icon size={20} />
        </div>
        {showDelta && (
          <div className={`inline-flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-full ${
            positive ? 'bg-success-100 text-success-700' : 'bg-destructive/10 text-destructive'
          }`}>
            {positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
            {Math.abs(delta!).toFixed(1)}%
          </div>
        )}
      </div>
      <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{label}</div>
      <div className="text-2xl font-black text-foreground mt-1 tabular-nums">{value}</div>
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
    </div>
  );
};

/** Segmented control (periods, top N…): same look everywhere in the Audience tab. */
export function SegmentedSwitch<T extends string | number>({
  options, value, onChange, label, stretch = false,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: NoInfer<T>) => void;
  label: string;
  /** Phones: fill the row, equal buttons (no sideways scroll); natural width from `sm`. */
  stretch?: boolean;
}) {
  return (
    <div className={`${stretch ? 'flex w-full sm:inline-flex sm:w-auto' : 'inline-flex'} rounded-xl bg-muted p-1`} role="group" aria-label={label}>
      {options.map((p) => (
        <button
          key={String(p.value)}
          type="button"
          onClick={() => onChange(p.value)}
          aria-pressed={value === p.value}
          className={`${stretch ? 'flex-1 sm:flex-none px-1.5 sm:px-3' : 'px-3'} py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
            value === p.value
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
