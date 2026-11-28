import React, { useEffect } from 'react';
import { motion } from 'framer-motion';

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 2100);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060D1A] text-white overflow-hidden select-none px-6"
    >
      {/* Subtle Ambient Glowing Gradient */}
      <motion.div
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: [0.25, 0.45, 0.3], scale: [0.95, 1.08, 1] }}
        transition={{ duration: 2.2, ease: 'easeInOut' }}
        className="absolute w-[520px] h-[520px] rounded-full bg-gradient-to-tr from-teal-500/25 via-emerald-500/15 to-sky-500/20 blur-3xl pointer-events-none"
      />

      <div className="relative z-10 flex flex-col items-center text-center">
        {/* Animated Medical Cross + Heartbeat Pulse */}
        <motion.div
          initial={{ scale: 0.72, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-24 h-24 rounded-2xl bg-gradient-to-br from-teal-500/20 to-emerald-500/10 border border-teal-400/30 flex items-center justify-center shadow-2xl shadow-teal-950/50"
        >
          <svg width="56" height="56" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <motion.path
              d="M19 6h10v13h13v10H29v13H19V29H6V19h13V6z"
              fill="url(#medimateCrossGrad)"
              initial={{ opacity: 0.15, scale: 0.9 }}
              animate={{ opacity: [0.2, 0.35, 0.25], scale: 1 }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
            />
            <motion.path
              d="M7 24h7l4-9 6 18 5-12 3 3h9"
              stroke="#2DD4BF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.15, delay: 0.2, ease: 'easeInOut' }}
            />
            <defs>
              <linearGradient id="medimateCrossGrad" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
                <stop stopColor="#14B8A6" />
                <stop offset="1" stopColor="#10B981" />
              </linearGradient>
            </defs>
          </svg>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white"
        >
          MediMate
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mt-2.5 text-sm sm:text-base text-teal-200/80 font-medium tracking-wide"
        >
          Smarter Medication. Healthier Families.
        </motion.p>

        <motion.button
          type="button"
          onClick={onComplete}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.7 }}
          whileHover={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="mt-8 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          Continue to workspace
        </motion.button>
      </div>
    </motion.div>
  );
}
