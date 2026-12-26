import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { DEMO_CASES } from '../data/demoCases';
import { formatCoords } from '../lib/geo';
import { evaluateVerdict, PET_DISCLAIMER, seriousRatePer1000 } from '../lib/verdict';
import {
  ACTION_TYPE_LABELS,
  TIME_OF_DAY_LABELS,
  type RoadCase,
} from '../types/verilane';
import { BeforeAfterSlider } from './BeforeAfterSlider';

interface JudgeDemoModalProps {
  open: boolean;
  onClose: () => void;
  onOpenCase?: (caseId: string) => void;
}

const STEPS = [
  { key: 'report', label: '1. Report' },
  { key: 'measure', label: '2. Measure' },
  { key: 'action', label: '3. Action' },
  { key: 'remeasure', label: '4. Re-measure' },
  { key: 'verdict', label: '5. Verdict' },
] as const;

const DEMO_SCENARIOS: RoadCase[] = DEMO_CASES.filter(
  (c) => (c.demoMeasurements?.length || 0) >= 2 && (c.status === 'closed' || c.status === 'reopened'),
).slice(0, 2);

export function JudgeDemoModal({ open, onClose, onOpenCase }: JudgeDemoModalProps) {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const scenario = DEMO_SCENARIOS[scenarioIdx] || DEMO_CASES[0];
  const measurements = scenario.demoMeasurements || [];
  const baseline = measurements.find((m) => m.phase === 'baseline') || null;
  const postfix = measurements.find((m) => m.phase === 'postfix') || null;

  const verdict = useMemo(() => evaluateVerdict(measurements), [measurements]);

  if (!open) return null;

  const baseRate = baseline
    ? seriousRatePer1000(baseline.seriousConflicts, baseline.crossingsCount)
    : null;
  const postRate = postfix
    ? seriousRatePer1000(postfix.seriousConflicts, postfix.crossingsCount)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: 'var(--vl-overlay-bg)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Judge demo walkthrough"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-sm border flex flex-col max-h-[92svh] overflow-hidden my-auto"
        style={{
          backgroundColor: 'var(--vl-surface)',
          borderColor: 'var(--vl-border-strong)',
          boxShadow: 'var(--vl-shadow)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div
          className="px-5 py-4 border-b border-vl-border bg-vl-panel flex items-start justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-[13px] font-semibold uppercase tracking-[0.12em] px-2 py-0.5 rounded-sm border"
                style={{
                  borderColor: 'var(--vl-gold-deco)',
                  color: 'var(--vl-gold)',
                  backgroundColor: 'var(--vl-gold-soft)',
                }}
              >
                Demo data · Read-only
              </span>
              <span className="text-[13px] text-vl-muted">
                No sign-in · Never writes to the database
              </span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-vl-heading leading-tight">
              VeriLane Judge Walkthrough
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close judge demo"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-sm border border-vl-border text-vl-muted hover:text-vl-text shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scenario switcher + Stepper */}
        <div className="px-5 py-3.5 border-b border-vl-border space-y-3 bg-vl-bg">
          {DEMO_SCENARIOS.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="text-vl-muted font-medium">Sample case:</span>
              {DEMO_SCENARIOS.map((sc, idx) => {
                const active = idx === scenarioIdx;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setScenarioIdx(idx);
                      setStepIdx(0);
                    }}
                    className={`min-h-[36px] px-3 py-1 rounded-sm border text-[13px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'vl-btn-primary'
                        : 'border-vl-border bg-vl-surface text-vl-muted hover:text-vl-text'
                    }`}
                  >
                    {sc.caseCode} · {sc.city} ({sc.status === 'closed' ? 'Closed' : 'Reopened'})
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Demo steps">
            {STEPS.map((st, idx) => {
              const active = idx === stepIdx;
              const done = idx < stepIdx;
              return (
                <button
                  key={st.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStepIdx(idx)}
                  className={`min-h-[38px] px-2 py-1 rounded-sm border text-[13px] font-medium truncate cursor-pointer transition-colors ${
                    active
                      ? 'bg-vl-gold-soft border-vl-gold text-vl-gold'
                      : done
                        ? 'bg-vl-emerald-soft border-vl-emerald text-vl-emerald'
                        : 'border-vl-border bg-vl-surface text-vl-muted hover:text-vl-text'
                  }`}
                  title={st.label}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${scenario.id}-${stepIdx}`}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={reduce ? { duration: 0 } : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-5"
            >
              {stepIdx === 0 && (
                <>
                  <div className="space-y-1.5">
                    <p className="vl-kicker">Step 1 · Citizen Report (Demo data)</p>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
                      {scenario.title}
                    </h3>
                    <p className="text-[16px] text-vl-muted leading-relaxed">
                      {scenario.description}
                    </p>
                  </div>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px]">
                    <DemoStat label="Case ID" value={scenario.caseCode} mono />
                    <DemoStat label="Location" value={`${scenario.city} · ${scenario.area}`} />
                    <DemoStat label="Coordinates" value={formatCoords(scenario.lat, scenario.lng)} mono />
                    <DemoStat label="Reporter identity" value="Protected (anonymous public record)" />
                  </dl>
                  <p className="text-[13px] text-vl-muted flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-vl-emerald shrink-0 mt-0.5" />
                    <span>In live reporting, EXIF/GPS metadata is stripped from photos and duplicates within 50 m trigger a warning.</span>
                  </p>
                </>
              )}

              {stepIdx === 1 && (
                <>
                  <div className="space-y-1.5">
                    <p className="vl-kicker">Step 2 · Baseline Measurement (Demo data)</p>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
                      Record near-miss risk before any repair
                    </h3>
                    <p className="text-[16px] text-vl-muted leading-relaxed">
                      A trained measurer draws a conflict zone on local video (never uploaded) and records crossings plus confirmed serious conflicts (PET &lt; 1.5 s).
                    </p>
                  </div>
                  {baseline ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <DemoStat label="Crossings" value={String(baseline.crossingsCount)} mono />
                      <DemoStat label="Serious (PET<1.5s)" value={String(baseline.seriousConflicts)} mono />
                      <DemoStat label="Rate / 1,000" value={baseRate !== null ? String(baseRate) : '—'} mono />
                      <DemoStat label="Time of day" value={TIME_OF_DAY_LABELS[baseline.timeOfDay]} />
                    </div>
                  ) : (
                    <p className="text-[14px] text-vl-muted">No baseline demo session available.</p>
                  )}
                  <p className="text-[13px] text-vl-muted">
                    Only numbers, timestamps, spot ID, and measurer ID are saved in live mode.
                  </p>
                </>
              )}

              {stepIdx === 2 && (
                <>
                  <div className="space-y-1.5">
                    <p className="vl-kicker">Step 3 · Officer Action Assigned (Demo data)</p>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
                      Assign the fix, owner, and deadline
                    </h3>
                    <p className="text-[16px] text-vl-muted leading-relaxed">
                      {scenario.actionSummary || 'Field repair action assigned for this spot.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <DemoStat
                      label="Action type"
                      value={scenario.actionType ? ACTION_TYPE_LABELS[scenario.actionType] : 'Not set'}
                    />
                    <DemoStat
                      label="Owner / Agency"
                      value={scenario.actionOwner || scenario.assignedAgency || 'Unassigned'}
                    />
                    <DemoStat
                      label="Deadline"
                      value={scenario.actionDeadline || 'Not set'}
                      mono
                    />
                  </div>
                  <p className="text-[13px] text-vl-muted">
                    In live mode, only approved officers for {scenario.city} or admins can assign actions, and every change appends to the case&apos;s SHA-256 hash chain.
                  </p>
                </>
              )}

              {stepIdx === 3 && (
                <>
                  <div className="space-y-1.5">
                    <p className="vl-kicker">Step 4 · Post-Fix Re-Measurement (Demo data)</p>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
                      Measure again at the same time of day
                    </h3>
                    <p className="text-[16px] text-vl-muted leading-relaxed">
                      A spot is never marked fixed just because work happened. Re-measuring compares matched sessions from the same time of day with at least 30 crossings per side.
                    </p>
                  </div>
                  {postfix ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <DemoStat label="Crossings" value={String(postfix.crossingsCount)} mono />
                      <DemoStat label="Serious (PET<1.5s)" value={String(postfix.seriousConflicts)} mono />
                      <DemoStat label="Rate / 1,000" value={postRate !== null ? String(postRate) : '—'} mono />
                      <DemoStat label="Time of day" value={TIME_OF_DAY_LABELS[postfix.timeOfDay]} />
                    </div>
                  ) : (
                    <p className="text-[14px] text-vl-muted">No post-fix demo session available.</p>
                  )}
                </>
              )}

              {stepIdx === 4 && (
                <>
                  <div className="space-y-1.5">
                    <p className="vl-kicker">Step 5 · Proven Verdict (Demo data)</p>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
                      {verdict.label}
                    </h3>
                    <p className="text-[15px] text-vl-muted leading-relaxed">{verdict.reason}</p>
                  </div>
                  <BeforeAfterSlider
                    verdict={verdict}
                    isDemo
                    caseCode={scenario.caseCode}
                  />
                  <p className="text-[13px] text-vl-muted leading-relaxed border-t border-vl-border pt-3">
                    {PET_DISCLAIMER}
                  </p>
                  {onOpenCase && (
                    <div className="flex justify-start">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCase(scenario.id);
                        }}
                        className="vl-btn vl-btn-secondary inline-flex items-center gap-2 min-h-[42px] px-4 rounded-sm text-[13px] font-medium cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 text-vl-gold" />
                        <span>Inspect full demo case {scenario.caseCode}</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer nav */}
        <div className="px-5 py-4 border-t border-vl-border bg-vl-panel flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
            className="vl-btn vl-btn-ghost inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-sm text-[13px] font-medium disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <span className="text-[13px] font-mono text-vl-muted tabular-nums">
            Step {stepIdx + 1} / {STEPS.length}
          </span>

          {stepIdx < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIdx((s) => Math.min(STEPS.length - 1, s + 1))}
              className="vl-btn vl-btn-primary inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-sm text-[13px] font-medium cursor-pointer"
            >
              <span>Next: {STEPS[stepIdx + 1].label.replace(/^\d+\.\s*/, '')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx(0)}
              className="vl-btn vl-btn-secondary inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-sm text-[13px] font-medium cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart demo</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function DemoStat({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="vl-stat-box rounded-sm p-3.5 space-y-1 min-w-0">
      <p className="text-[13px] text-vl-muted truncate">{label}</p>
      <p
        className={`text-[15px] font-semibold text-vl-text leading-snug break-words ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value}
      </p>
    </div>
  );
}
