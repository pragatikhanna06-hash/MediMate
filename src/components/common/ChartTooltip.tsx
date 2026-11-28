import React from 'react';

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number | string;
    color?: string;
    payload?: any;
  }>;
  label?: string;
  valueSuffix?: string;
}

export function ChartTooltip({ active, payload, label, valueSuffix = '' }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg bg-white/95 dark:bg-[#0B1526]/95 backdrop-blur-md border border-slate-200 dark:border-white/[0.1] shadow-lg px-3.5 py-2.5 text-xs">
      {label && (
        <p className="font-display font-semibold text-slate-900 dark:text-white mb-1.5 pb-1 border-b border-slate-100 dark:border-white/[0.06]">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color || '#14B8A6' }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              {entry.value}
              {valueSuffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
