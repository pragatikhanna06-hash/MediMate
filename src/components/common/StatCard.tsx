import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  description: string;
  icon: LucideIcon;
  tone?: 'teal' | 'emerald' | 'amber' | 'rose' | 'slate' | 'sky';
  onClick?: () => void;
  compact?: boolean;
}

const TONE_MAP = {
  teal: 'bg-teal-500/10 text-teal-600 dark:bg-teal-400/10 dark:text-teal-300 ring-1 ring-inset ring-teal-500/20',
  emerald:
    'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300 ring-1 ring-inset ring-emerald-500/20',
  amber:
    'bg-amber-500/10 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300 ring-1 ring-inset ring-amber-500/20',
  rose: 'bg-rose-500/10 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300 ring-1 ring-inset ring-rose-500/20',
  sky: 'bg-sky-500/10 text-sky-600 dark:bg-sky-400/10 dark:text-sky-300 ring-1 ring-inset ring-sky-500/20',
  slate:
    'bg-slate-500/10 text-slate-600 dark:bg-slate-400/10 dark:text-slate-300 ring-1 ring-inset ring-slate-500/20',
};

export function StatCard({
  label,
  value,
  description,
  icon: Icon,
  tone = 'teal',
  onClick,
  compact = false,
}: StatCardProps) {
  const Wrapper: any = onClick ? motion.button : motion.div;
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`group text-left w-full ${
        onClick ? 'mm-surface-interactive hover:-translate-y-0.5 cursor-pointer' : 'mm-surface'
      } ${compact ? 'p-4' : 'p-5'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${TONE_MAP[tone]}`}>
          <Icon className="w-4 h-4" />
        </div>
        {onClick && (
          <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-teal-500 transition-colors shrink-0" />
        )}
      </div>
      <div className="mt-3.5">
        <p className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
          {value}
        </p>
        <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300 truncate">{label}</p>
        <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate">{description}</p>
      </div>
    </Wrapper>
  );
}
