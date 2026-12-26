import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MoveHorizontal } from 'lucide-react';
import { TIME_OF_DAY_LABELS } from '../types/verilane';
import type { VerdictResult } from '../lib/verdict';

interface BeforeAfterSliderProps {
  verdict: VerdictResult;
  isDemo?: boolean;
  caseCode: string;
}

export function BeforeAfterSlider({ verdict, isDemo = false, caseCode }: BeforeAfterSliderProps) {
  const [split, setSplit] = useState(50);
  const reduce = useReducedMotion();

  const hasBefore = verdict.beforeRatePer1000 !== null;
  const hasAfter = verdict.afterRatePer1000 !== null;
  const maxRate = Math.max(verdict.beforeRatePer1000 ?? 0, verdict.afterRatePer1000 ?? 0, 10);
  const beforePct = hasBefore ? Math.max(6, Math.round(((verdict.beforeRatePer1000 ?? 0) / maxRate) * 100)) : 0;
  const afterPct = hasAfter ? Math.max(6, Math.round(((verdict.afterRatePer1000 ?? 0) / maxRate) * 100)) : 0;

  const isProven = verdict.status === 'closed_proven';
  const isReopened = verdict.status === 'reopened_failed';
  const showStamp = isProven || isReopened;

  const afterAccent = isProven
    ? 'var(--vl-emerald)'
    : isReopened
      ? 'var(--vl-danger)'
      : 'var(--vl-amber)';
  const afterSoft = isProven
    ? 'var(--vl-emerald-soft)'
    : isReopened
      ? 'var(--vl-danger-soft)'
      : 'var(--vl-amber-soft)';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-vl-muted">
        <span className="font-medium text-vl-text">Drag to compare Baseline vs Post-fix</span>
        <div className="flex items-center gap-3">
          {verdict.matchedTimeOfDay && (
            <span className="text-vl-gold font-medium">
              {TIME_OF_DAY_LABELS[verdict.matchedTimeOfDay]}
            </span>
          )}
          {isDemo && (
            <span className="font-medium text-vl-gold">Demo data</span>
          )}
        </div>
      </div>

      {/* Interactive split comparison surface */}
      <div className="relative rounded-sm border border-vl-border overflow-hidden select-none min-h-[212px] sm:min-h-[224px] bg-vl-panel">
        {/* Bottom layer: Post-fix (After) */}
        <div
          className="absolute inset-0 p-5 sm:p-6 flex flex-col justify-between gap-4"
          style={{ backgroundColor: afterSoft }}
        >
          <div className="flex items-start justify-between gap-3">
            <span
              className="text-[13px] uppercase tracking-[0.12em] font-semibold ml-auto text-right"
              style={{ color: afterAccent }}
            >
              After · Post-fix
            </span>
          </div>

          <div className="space-y-2.5 text-right max-w-[260px] ml-auto w-full">
            <p
              className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums leading-none tracking-tight"
              style={{ color: afterAccent }}
            >
              {hasAfter ? verdict.afterRatePer1000 : '—'}
            </p>
            <p className="text-[13px] text-vl-muted">
              {hasAfter
                ? 'serious conflicts / 1,000 crossings'
                : 'Not enough data'}
            </p>
            <div className="h-2.5 w-full rounded-sm bg-vl-border overflow-hidden flex justify-end">
              <div
                className="h-full rounded-sm transition-all duration-300"
                style={{ width: `${afterPct}%`, backgroundColor: afterAccent }}
              />
            </div>
            <p className="font-mono text-[13px] text-vl-text tabular-nums">
              {verdict.afterSerious} serious · {verdict.afterCrossings} crossings
            </p>
          </div>
        </div>

        {/* Top clipped layer: Baseline (Before) */}
        <div
          className="absolute inset-0 p-5 sm:p-6 flex flex-col justify-between gap-4 border-r"
          style={{
            backgroundColor: 'var(--vl-surface)',
            borderColor: 'var(--vl-gold-deco)',
            clipPath: `inset(0 ${100 - split}% 0 0)`,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-[13px] uppercase tracking-[0.12em] font-semibold text-vl-info">
              Before · Baseline
            </span>
          </div>

          <div className="space-y-2.5 max-w-[260px] w-full">
            <p className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums leading-none tracking-tight text-vl-info">
              {hasBefore ? verdict.beforeRatePer1000 : '—'}
            </p>
            <p className="text-[13px] text-vl-muted">
              {hasBefore
                ? 'serious conflicts / 1,000 crossings'
                : 'Not enough data'}
            </p>
            <div className="h-2.5 w-full rounded-sm bg-vl-border overflow-hidden">
              <div
                className="h-full rounded-sm transition-all duration-300"
                style={{ width: `${beforePct}%`, backgroundColor: 'var(--vl-info)' }}
              />
            </div>
            <p className="font-mono text-[13px] text-vl-text tabular-nums">
              {verdict.beforeSerious} serious · {verdict.beforeCrossings} crossings
            </p>
          </div>
        </div>

        {/* Vertical divider line & draggable handle */}
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 w-0.5 pointer-events-none z-10"
          style={{ left: `${split}%`, backgroundColor: 'var(--vl-gold-deco)' }}
        >
          <span
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full border flex items-center justify-center shadow-sm"
            style={{
              backgroundColor: 'var(--vl-surface)',
              borderColor: 'var(--vl-gold-deco)',
              color: 'var(--vl-gold)',
            }}
          >
            <MoveHorizontal className="w-4 h-4" />
          </span>
        </div>

        {/* Accessible native range overlay for touch, mouse & keyboard drag */}
        <input
          type="range"
          min={5}
          max={95}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label={`Before and after comparison slider for ${caseCode}`}
          className="vl-compare-range absolute inset-0 w-full h-full z-20 m-0"
        />
      </div>

      {/* Animated Proven / Reopened Stamp */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-[13px] text-vl-muted">
          {verdict.dropPercent !== null
            ? verdict.dropPercent >= 0
              ? `Measured change: -${verdict.dropPercent}% conflict rate`
              : `Measured change: +${Math.abs(verdict.dropPercent)}% conflict rate`
            : 'Need ≥ 30 matched crossings before and after for a verdict stamp.'}
        </span>

        {showStamp ? (
          <motion.span
            key={`${caseCode}-${verdict.status}-stamp`}
            initial={reduce ? false : { scale: 1.75, rotate: -14, opacity: 0 }}
            whileInView={{ scale: 1, rotate: -3, opacity: 1 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={
              reduce
                ? { duration: 0 }
                : { type: 'spring', stiffness: 320, damping: 20, delay: 0.08 }
            }
            className="inline-flex items-center px-4 py-1.5 rounded-sm border-2 font-display text-[14px] font-semibold uppercase tracking-[0.2em] select-none"
            style={{
              borderColor: isProven ? 'var(--vl-emerald)' : 'var(--vl-danger)',
              color: isProven ? 'var(--vl-emerald)' : 'var(--vl-danger)',
              backgroundColor: isProven ? 'var(--vl-emerald-soft)' : 'var(--vl-danger-soft)',
            }}
          >
            {isProven ? 'Proven' : 'Reopened'}
          </motion.span>
        ) : (
          <span
            className="inline-flex items-center px-3 py-1 rounded-sm border text-[13px] font-medium"
            style={{
              borderColor: 'var(--vl-amber-border)',
              color: 'var(--vl-amber)',
              backgroundColor: 'var(--vl-amber-soft)',
            }}
          >
            Pending evidence
          </span>
        )}
      </div>
    </div>
  );
}
