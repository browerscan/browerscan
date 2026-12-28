'use client';

import { motion, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { useEffect } from 'react';
import Link from 'next/link';
import { gradeColors } from '@/lib/utils';

interface HealthRingProps {
  score: number;
  grade: string;
  verdict: string;
  isLoading?: boolean;
  /** Checks without a usable reading. A high score with gaps is not a low-risk result. */
  gaps?: number;
}

const circleLength = 440;

export function HealthRing({ score, grade, verdict, isLoading, gaps = 0 }: HealthRingProps) {
  const still = useReducedMotion();
  const progress = useSpring(0, { stiffness: 90, damping: 20 });

  useEffect(() => {
    if (!isLoading) {
      if (still) progress.jump(score);
      else progress.set(score);
    }
  }, [progress, score, isLoading, still]);

  const dashOffset = useTransform(progress, (value) => circleLength - (circleLength * value) / 100);
  const tone = gradeColors[grade] ?? 'text-zinc-100';
  const label = gaps > 0 && score >= 85 ? 'Incomplete result' : verdict;

  // Loading animation
  useEffect(() => {
    if (isLoading) {
      let frame: number;
      let angle = 0;

      const animate = () => {
        angle = (angle + 2) % 100;
        progress.set(angle);
        frame = requestAnimationFrame(animate);
      };

      frame = requestAnimationFrame(animate);
      return () => cancelAnimationFrame(frame);
    }
  }, [isLoading, progress]);

  return (
    <div
      className="flex items-center gap-5 rounded-2xl border border-zinc-800 bg-[#101013] p-4 sm:p-6 lg:flex-col"
      role="region"
      aria-label="Trust score visualization"
    >
      <div
        className="relative flex shrink-0 items-center justify-center"
        role="img"
        aria-label={isLoading ? 'Analyzing your browser fingerprint' : `Trust score: ${score} out of 100, grade ${grade}, verdict: ${label}`}
      >
        <svg
          viewBox="0 0 160 160"
          className="h-28 w-28 lg:h-48 lg:w-48"
          aria-hidden="true"
        >
          {/* Background circle */}
          <circle
            cx="80"
            cy="80"
            r="70"
            stroke="#27272a"
            strokeWidth="8"
            fill="transparent"
            strokeLinecap="round"
          />
          {/* Progress circle with glow */}
          <motion.circle
            cx="80"
            cy="80"
            r="70"
            stroke="url(#ringGradient)"
            strokeWidth="8"
            fill="transparent"
            strokeDasharray={circleLength}
            style={{
              strokeDashoffset: dashOffset,
              filter: 'drop-shadow(0 0 8px rgba(16, 185, 129, 0.4))'
            }}
            strokeLinecap="round"
            className={isLoading ? 'opacity-60' : ''}
          />
          <defs>
            <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>
        </svg>

        {/* Center content */}
        <div
          className="absolute text-center"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {isLoading ? (
            <>
              <div className="text-4xl font-semibold text-zinc-400 animate-pulse" aria-label="Score not available">--</div>
              <p className="text-sm text-zinc-500 mt-2">Analyzing...</p>
            </>
          ) : (
            <>
              <motion.p
                className="text-4xl font-semibold leading-none text-zinc-50 lg:text-6xl"
                initial={still ? false : { scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.3, type: 'spring' }}
                aria-label={`Trust score ${score} out of 100`}
              >
                {score}
              </motion.p>
              <motion.p
                className={`mt-1 text-base font-semibold lg:text-xl ${tone}`}
                initial={still ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                aria-label={`Grade ${grade}`}
              >
                {grade}
              </motion.p>
            </>
          )}
        </div>
      </div>

      <div className="min-w-0 lg:text-center">
        <p className="text-lg font-semibold text-zinc-50">{isLoading ? 'Checking this browser' : label}</p>
        {!isLoading && gaps > 0 && <p className="mt-1 text-sm text-amber-200">{gaps} {gaps === 1 ? 'check' : 'checks'} could not be completed.</p>}
        <p className="mt-1 text-sm text-zinc-400">
          Our own rules. Other sites score differently.{' '}
          <Link href="/knowledge/methodology" className="text-emerald-300 underline underline-offset-4">How it works</Link>
        </p>
      </div>
    </div>
  );
}
