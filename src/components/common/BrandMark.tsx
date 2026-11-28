import React from 'react';

export function BrandMark({
  size = 32,
  showWordmark = true,
  inverted = false,
}: {
  size?: number;
  showWordmark?: boolean;
  inverted?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <div
        className="flex items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-sm shrink-0"
        style={{ width: size, height: size }}
      >
        <svg
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z"
            fill="currentColor"
            fillOpacity="0.22"
          />
          <path
            d="M4 12h3.5l2-4.5 3 9 2.5-6 1.5 1.5H20"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {showWordmark && (
        <span
          className={`font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 ${
            inverted ? 'text-white' : 'text-slate-900 dark:text-white'
          }`}
        >
          MediMate
        </span>
      )}
    </div>
  );
}
