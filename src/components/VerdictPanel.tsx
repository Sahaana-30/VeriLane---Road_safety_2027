import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  HelpCircle,
  Printer,
  XCircle,
} from 'lucide-react';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { EvidenceCertificate } from './EvidenceCertificate';
import {
  ACTION_TYPE_LABELS,
  TIME_OF_DAY_LABELS,
  type CaseChainVerifyResult,
  type CaseHistoryEntry,
  type MeasurementRecord,
  type RoadCase,
} from '../types/verilane';
import {
  PET_DISCLAIMER,
  VERDICT_DROP_THRESHOLD_PCT,
  buildCaseEvidenceCsv,
  evaluateVerdict,
  type VerdictResult,
} from '../lib/verdict';

interface VerdictPanelProps {
  roadCase: RoadCase;
  measurements: MeasurementRecord[];
  history?: CaseHistoryEntry[];
  chainResult?: CaseChainVerifyResult | null;
  shareUrl?: string;
  showSlider?: boolean;
  onPrint?: () => void;
  canApplyVerdict?: boolean;
  onApplyVerdict?: (verdict: VerdictResult) => Promise<void>;
  applyBusy?: boolean;
}

export function VerdictPanel({
  roadCase,
  measurements,
  history = [],
  chainResult = null,
  shareUrl,
  showSlider = false,
  onPrint,
  canApplyVerdict = false,
  onApplyVerdict,
  applyBusy = false,
}: VerdictPanelProps) {
  const reduce = useReducedMotion();
  const [certOpen, setCertOpen] = useState(false);
  const verdict = evaluateVerdict(measurements);
  const resolvedShareUrl =
    shareUrl ||
    `${window.location.origin}${window.location.pathname}?case=${encodeURIComponent(roadCase.id)}`;
  const maxRate = Math.max(
    verdict.beforeRatePer1000 ?? 0,
    verdict.afterRatePer1000 ?? 0,
    10,
  );
  const chartHeight = 148;
  const barWidth = 56;
  const beforeBarH =
    verdict.beforeRatePer1000 !== null
      ? Math.max(4, Math.round((verdict.beforeRatePer1000 / maxRate) * chartHeight))
      : 0;
  const afterBarH =
    verdict.afterRatePer1000 !== null
      ? Math.max(4, Math.round((verdict.afterRatePer1000 / maxRate) * chartHeight))
      : 0;
  const thresholdY =
    verdict.beforeRatePer1000 !== null
      ? chartHeight - Math.round(((verdict.beforeRatePer1000 * 0.7) / maxRate) * chartHeight)
      : null;

  const handleDownloadCsv = () => {
    const csv = buildCaseEvidenceCsv(roadCase, measurements, verdict, history);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verilane-${roadCase.caseCode.toLowerCase()}-evidence.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const bannerStyle =
    verdict.status === 'closed_proven'
      ? {
          backgroundColor: 'var(--vl-emerald-soft)',
          borderColor: 'var(--vl-emerald)',
          color: 'var(--vl-emerald)',
        }
      : verdict.status === 'reopened_failed'
        ? {
            backgroundColor: 'var(--vl-danger-soft)',
            borderColor: 'var(--vl-danger-border)',
            color: 'var(--vl-danger)',
          }
        : {
            backgroundColor: 'var(--vl-amber-soft)',
            borderColor: 'var(--vl-amber-border)',
            color: 'var(--vl-amber)',
          };

  const showStamp =
    verdict.status === 'closed_proven' || verdict.status === 'reopened_failed';

  const afterBarFill =
    verdict.status === 'closed_proven'
      ? 'var(--vl-emerald)'
      : verdict.status === 'reopened_failed'
        ? 'var(--vl-danger)'
        : 'var(--vl-amber)';

  return (
    <section className="vl-card rounded-sm p-6 sm:p-8 space-y-6 relative overflow-hidden">
      {/* Header + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <p className="vl-kicker">Verdict</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
            Before / After Verdict
          </h2>
          <p className="text-[14px] text-vl-muted leading-relaxed">
            Compares serious conflicts (PET &lt; 1.5 s) per 1,000 crossings from the same time of day. Closed requires ≥ {VERDICT_DROP_THRESHOLD_PCT}% reduction and ≥ 30 crossings per side.
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCertOpen(true)}
            className="vl-btn vl-btn-primary inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-sm text-[13px] font-medium cursor-pointer"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Certificate</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="vl-btn vl-btn-ghost inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-sm text-[13px] font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => (onPrint ? onPrint() : window.print())}
            className="vl-btn vl-btn-secondary inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-sm text-[13px] font-medium cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Interactive Before / After drag slider (Case detail) */}
      {showSlider && (
        <BeforeAfterSlider
          verdict={verdict}
          isDemo={roadCase.isDemo}
          caseCode={roadCase.caseCode}
        />
      )}

      {/* Verdict Status Banner + Animated Closed / Reopened Stamp */}
      <div
        className="relative rounded-sm border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={bannerStyle}
      >
        <div className="flex items-start gap-3 min-w-0">
          {verdict.status === 'closed_proven' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          ) : verdict.status === 'reopened_failed' ? (
            <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <HelpCircle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5 min-w-0">
            <p className="text-[15px] font-semibold text-vl-text">{verdict.label}</p>
            <p className="text-[13px] text-vl-muted leading-relaxed">{verdict.reason}</p>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0 self-start sm:self-center">
          {showStamp && (
            <motion.span
              key={`${roadCase.id}-${verdict.status}`}
              initial={reduce ? false : { scale: 1.85, rotate: -18, opacity: 0 }}
              animate={{ scale: 1, rotate: -4, opacity: 1 }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 320, damping: 20, delay: 0.12 }
              }
              aria-hidden="true"
              className="inline-block px-3 py-1 rounded-sm border font-display text-[13px] font-semibold uppercase tracking-[0.2em] select-none"
              style={{
                borderColor:
                  verdict.status === 'closed_proven' ? 'var(--vl-emerald)' : 'var(--vl-danger)',
                color:
                  verdict.status === 'closed_proven' ? 'var(--vl-emerald)' : 'var(--vl-danger)',
              }}
            >
              {verdict.status === 'closed_proven' ? 'Closed' : 'Reopened'}
            </motion.span>
          )}
          {verdict.dropPercent !== null && (
            <span className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-vl-text tracking-tight">
              {verdict.dropPercent >= 0 ? `-${verdict.dropPercent}%` : `+${Math.abs(verdict.dropPercent)}%`}
            </span>
          )}
        </div>
      </div>

      {/* Animated Drawing Chart + Key Readouts */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div
          className="md:col-span-6 rounded-sm border p-5"
          style={{
            backgroundColor: 'var(--vl-panel)',
            borderColor: 'var(--vl-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-vl-muted mb-4">
            <span>Serious conflicts / 1,000 crossings</span>
            {verdict.matchedTimeOfDay && (
              <span className="font-medium text-vl-gold">
                {TIME_OF_DAY_LABELS[verdict.matchedTimeOfDay]}
              </span>
            )}
          </div>
          <svg
            viewBox={`0 0 260 ${chartHeight + 42}`}
            className="w-full h-48"
            role="img"
            aria-label="Before and after serious conflict rate chart"
          >
            {/* Baseline */}
            <line
              x1="20"
              y1={chartHeight + 12}
              x2="240"
              y2={chartHeight + 12}
              style={{ stroke: 'var(--vl-chart-grid)' }}
              strokeWidth="1"
            />
            {/* 30% reduction target dashed line */}
            {thresholdY !== null && (
              <g>
                <motion.line
                  x1="20"
                  y1={thresholdY + 12}
                  x2="240"
                  y2={thresholdY + 12}
                  style={{ stroke: 'var(--vl-gold)' }}
                  strokeDasharray="4 4"
                  strokeWidth="1.25"
                  initial={reduce ? false : { pathLength: 0, opacity: 0 }}
                  whileInView={{ pathLength: 1, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: 0.2 }}
                />
                <text
                  x="248"
                  y={Math.max(13, thresholdY + 6)}
                  textAnchor="end"
                  style={{ fill: 'var(--vl-gold)' }}
                  className="text-[13px] font-mono font-medium"
                >
                  -30% target
                </text>
              </g>
            )}
            {/* Before Bar */}
            <motion.rect
              x="52"
              width={barWidth}
              rx="2"
              style={{ fill: 'var(--vl-info)' }}
              initial={reduce ? false : { y: chartHeight + 12, height: 0 }}
              whileInView={{ y: chartHeight + 12 - beforeBarH, height: beforeBarH }}
              viewport={{ once: true }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              y={chartHeight + 12 - beforeBarH}
              height={beforeBarH}
            />
            <text
              x={52 + barWidth / 2}
              y={chartHeight + 12 - beforeBarH - 6}
              textAnchor="middle"
              style={{ fill: 'var(--vl-text)' }}
              className="text-[13px] font-mono font-semibold"
            >
              {verdict.beforeRatePer1000 !== null ? verdict.beforeRatePer1000 : '—'}
            </text>
            <text
              x={52 + barWidth / 2}
              y={chartHeight + 31}
              textAnchor="middle"
              style={{ fill: 'var(--vl-muted)' }}
              className="text-[13px] font-medium"
            >
              Before
            </text>

            {/* After Bar */}
            <motion.rect
              x="152"
              width={barWidth}
              rx="2"
              style={{ fill: afterBarFill }}
              initial={reduce ? false : { y: chartHeight + 12, height: 0 }}
              whileInView={{ y: chartHeight + 12 - afterBarH, height: afterBarH }}
              viewport={{ once: true }}
              transition={{ duration: 0.65, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              y={chartHeight + 12 - afterBarH}
              height={afterBarH}
            />
            <text
              x={152 + barWidth / 2}
              y={chartHeight + 12 - afterBarH - 6}
              textAnchor="middle"
              style={{ fill: 'var(--vl-text)' }}
              className="text-[13px] font-mono font-semibold"
            >
              {verdict.afterRatePer1000 !== null ? verdict.afterRatePer1000 : '—'}
            </text>
            <text
              x={152 + barWidth / 2}
              y={chartHeight + 31}
              textAnchor="middle"
              style={{ fill: 'var(--vl-muted)' }}
              className="text-[13px] font-medium"
            >
              After
            </text>
          </svg>
        </div>

        <dl className="md:col-span-6 grid grid-cols-2 gap-4">
          <div className="vl-stat-box rounded-sm p-4 space-y-0.5 min-w-0">
            <dt className="text-[13px] text-vl-muted">Before crossings</dt>
            <dd className="font-mono text-2xl sm:text-3xl font-semibold text-vl-text tabular-nums tracking-tight">
              {verdict.beforeCrossings}
            </dd>
            <dd className="font-mono text-[13px] text-vl-muted tabular-nums">
              {verdict.beforeSerious} serious
            </dd>
          </div>
          <div className="vl-stat-box rounded-sm p-4 space-y-0.5 min-w-0">
            <dt className="text-[13px] text-vl-muted">After crossings</dt>
            <dd className="font-mono text-2xl sm:text-3xl font-semibold text-vl-text tabular-nums tracking-tight">
              {verdict.afterCrossings}
            </dd>
            <dd className="font-mono text-[13px] text-vl-muted tabular-nums">
              {verdict.afterSerious} serious
            </dd>
          </div>
          <div className="vl-stat-box rounded-sm p-4 space-y-0.5 col-span-2 min-w-0">
            <dt className="text-[13px] text-vl-muted">Action recorded</dt>
            <dd className="text-[15px] font-medium text-vl-text">
              {roadCase.actionType ? ACTION_TYPE_LABELS[roadCase.actionType] : 'Not assigned yet'}
              {roadCase.actionOwner || roadCase.assignedAgency
                ? ` · ${roadCase.actionOwner || roadCase.assignedAgency}`
                : ''}
            </dd>
            {roadCase.actionDeadline && (
              <dd className="font-mono text-[13px] text-vl-muted tabular-nums">
                Deadline: {roadCase.actionDeadline}
              </dd>
            )}
          </div>
        </dl>
      </div>

      {/* Optional officer apply-verdict button */}
      {canApplyVerdict && onApplyVerdict && verdict.status !== 'insufficient_data' && roadCase.status !== 'closed' && (
        <div className="no-print flex justify-end">
          <button
            type="button"
            disabled={applyBusy}
            onClick={() => void onApplyVerdict(verdict)}
            className="vl-btn vl-btn-emerald min-h-[44px] px-6 py-2.5 rounded-sm text-[14px] font-medium disabled:opacity-50 cursor-pointer"
          >
            {applyBusy
              ? 'Applying verdict…'
              : verdict.recommendedCaseStatus === 'closed'
                ? 'Apply verdict: Mark Closed'
                : 'Apply verdict: Mark Reopened'}
          </button>
        </div>
      )}

      {/* Mandatory PET Risk Disclaimer */}
      <div
        className="rounded-sm border px-4 py-3 flex items-start gap-2.5 text-[13px] text-vl-muted leading-relaxed"
        style={{ backgroundColor: 'var(--vl-bg)', borderColor: 'var(--vl-border)' }}
      >
        <AlertTriangle className="w-4 h-4 text-vl-gold shrink-0 mt-0.5" />
        <p>{PET_DISCLAIMER}</p>
      </div>

      <EvidenceCertificate
        open={certOpen}
        onClose={() => setCertOpen(false)}
        roadCase={roadCase}
        verdict={verdict}
        history={history}
        chainResult={chainResult}
        shareUrl={resolvedShareUrl}
      />
    </section>
  );
}
