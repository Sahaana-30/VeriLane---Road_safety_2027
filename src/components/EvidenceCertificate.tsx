import { useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { AlertTriangle, CheckCircle2, Printer, ShieldCheck, X, XCircle } from 'lucide-react';
import {
  ACTION_TYPE_LABELS,
  TIME_OF_DAY_LABELS,
  type CaseChainVerifyResult,
  type CaseHistoryEntry,
  type RoadCase,
} from '../types/verilane';
import { MIN_CROSSINGS_FOR_VERDICT, PET_DISCLAIMER, VERDICT_DROP_THRESHOLD_PCT, type VerdictResult } from '../lib/verdict';

interface EvidenceCertificateProps {
  open: boolean;
  onClose: () => void;
  roadCase: RoadCase;
  verdict: VerdictResult;
  history: CaseHistoryEntry[];
  chainResult?: CaseChainVerifyResult | null;
  shareUrl: string;
}

export function EvidenceCertificate({
  open,
  onClose,
  roadCase,
  verdict,
  history,
  chainResult,
  shareUrl,
}: EvidenceCertificateProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const latestHistory = history.length > 0 ? history[history.length - 1] : null;
  const headHash = chainResult?.headHash || latestHistory?.entryHash || '';
  const issuedDate = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const handlePrintCertificate = () => {
    document.body.classList.add('vl-printing-cert');
    const cleanup = () => {
      document.body.classList.remove('vl-printing-cert');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1200);
  };

  const isProven = verdict.status === 'closed_proven';
  const isReopened = verdict.status === 'reopened_failed';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: 'var(--vl-overlay-bg)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`Evidence certificate for ${roadCase.caseCode}`}
      onClick={onClose}
    >
      <div
        id="vl-evidence-certificate"
        className="relative w-full max-w-2xl rounded-sm border-2 p-6 sm:p-8 space-y-6 my-auto"
        style={{
          backgroundColor: 'var(--vl-print-bg)',
          borderColor: 'var(--vl-print-ink)',
          color: 'var(--vl-print-ink)',
          boxShadow: 'var(--vl-shadow)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Screen-only toolbar */}
        <div className="no-print flex items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--vl-print-border)' }}>
          <span className="text-[13px] uppercase tracking-[0.14em] font-semibold" style={{ color: 'var(--vl-print-ink)' }}>
            Evidence Certificate Preview
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintCertificate}
              className="vl-btn vl-btn-primary inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-sm text-[13px] font-medium cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-sm border cursor-pointer"
              style={{ borderColor: 'var(--vl-print-border)', color: 'var(--vl-print-ink)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Certificate Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--vl-print-border)' }}>
          <div className="space-y-1.5 min-w-0">
            <p className="text-[13px] uppercase tracking-[0.16em] font-semibold" style={{ color: 'var(--vl-gold)' }}>
              VeriLane · Fixed means proven
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight" style={{ color: 'var(--vl-print-ink)' }}>
              Road Safety Verdict Certificate
            </h2>
            <p className="font-mono text-[14px] font-semibold tabular-nums">
              {roadCase.caseCode} · {roadCase.city}, {roadCase.area}
            </p>
            <p className="text-[14px] opacity-80">{roadCase.title}</p>
          </div>
          <div className="shrink-0 flex flex-col sm:items-end gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm border-2 font-display text-[13px] font-semibold uppercase tracking-[0.18em]"
              style={{
                borderColor: isProven
                  ? 'var(--vl-emerald)'
                  : isReopened
                    ? 'var(--vl-danger)'
                    : 'var(--vl-amber)',
                color: isProven
                  ? 'var(--vl-emerald)'
                  : isReopened
                    ? 'var(--vl-danger)'
                    : 'var(--vl-amber)',
              }}
            >
              {isProven ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : isReopened ? (
                <XCircle className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
              <span>{isProven ? 'Proven' : isReopened ? 'Reopened' : 'Not enough data'}</span>
            </span>
            <span className="text-[13px] opacity-75">Issued {issuedDate}</span>
            {roadCase.isDemo && (
              <span
                className="text-[13px] font-semibold uppercase tracking-[0.08em] px-2.5 py-0.5 rounded-sm border"
                style={{ borderColor: 'var(--vl-gold-deco)', color: 'var(--vl-gold)' }}
              >
                Demo data
              </span>
            )}
          </div>
        </div>

        {/* Numbers Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <CertStat
            label="Before / 1k"
            value={verdict.beforeRatePer1000 !== null ? String(verdict.beforeRatePer1000) : '—'}
            sub={`${verdict.beforeSerious} / ${verdict.beforeCrossings} crossings`}
          />
          <CertStat
            label="After / 1k"
            value={verdict.afterRatePer1000 !== null ? String(verdict.afterRatePer1000) : '—'}
            sub={`${verdict.afterSerious} / ${verdict.afterCrossings} crossings`}
          />
          <CertStat
            label="Rate change"
            value={
              verdict.dropPercent !== null
                ? verdict.dropPercent >= 0
                  ? `-${verdict.dropPercent}%`
                  : `+${Math.abs(verdict.dropPercent)}%`
                : '—'
            }
            sub={`Target ≥ -${VERDICT_DROP_THRESHOLD_PCT}%`}
          />
          <CertStat
            label="Time of day"
            value={verdict.matchedTimeOfDay ? TIME_OF_DAY_LABELS[verdict.matchedTimeOfDay] : '—'}
            sub={roadCase.actionType ? ACTION_TYPE_LABELS[roadCase.actionType] : 'No action logged'}
          />
        </div>

        {/* Action & Integrity + QR */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center border-y py-5" style={{ borderColor: 'var(--vl-print-border)' }}>
          <div className="sm:col-span-8 space-y-3 text-[13px]">
            <div>
              <p className="uppercase tracking-[0.12em] opacity-70 font-medium">Verdict Basis</p>
              <p className="text-[14px] leading-relaxed mt-0.5">{verdict.reason}</p>
            </div>
            {(roadCase.actionOwner || roadCase.assignedAgency || roadCase.actionDeadline) && (
              <div>
                <p className="uppercase tracking-[0.12em] opacity-70 font-medium">Action Owner &amp; Deadline</p>
                <p className="text-[14px] mt-0.5">
                  {roadCase.actionOwner || roadCase.assignedAgency || 'Unassigned'}
                  {roadCase.actionDeadline ? ` · Due ${roadCase.actionDeadline}` : ''}
                </p>
              </div>
            )}
            <div className="space-y-1">
              <p className="uppercase tracking-[0.12em] opacity-70 font-medium inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>History Hash (SHA-256)</span>
              </p>
              {roadCase.isDemo ? (
                <p className="font-mono text-[13px] opacity-80">
                  Demo record — no live hash chain
                </p>
              ) : headHash ? (
                <p className="font-mono text-[13px] break-all">
                  {headHash}
                  {chainResult ? ` (${chainResult.valid ? 'Verified' : 'Check failed'})` : ''}
                </p>
              ) : (
                <p className="font-mono text-[13px] opacity-80">
                  No chained history entries loaded yet.
                </p>
              )}
            </div>
          </div>

          <div className="sm:col-span-4 flex flex-col items-center gap-1.5">
            <div className="p-2.5 rounded-sm border" style={{ borderColor: 'var(--vl-print-border)', backgroundColor: 'var(--vl-qr-bg)' }}>
              <QRCodeSVG
                value={shareUrl}
                size={112}
                fgColor="var(--vl-qr-fg)"
                bgColor="var(--vl-qr-bg)"
                level="M"
              />
            </div>
            <span className="font-mono text-[13px] font-medium">Scan to verify</span>
          </div>
        </div>

        {/* Limits & Disclaimer */}
        <div className="space-y-1.5 text-[13px] leading-relaxed opacity-85">
          <p className="font-semibold uppercase tracking-[0.1em]">Method &amp; Limits</p>
          <p>{PET_DISCLAIMER}</p>
          <p>
            Comparisons match baseline and post-fix sessions from the same time of day and require at least {MIN_CROSSINGS_FOR_VERDICT} crossings on each side. Serious conflicts are defined as PET under 1.5 s. Public records omit reporter identity.
          </p>
        </div>
      </div>
    </div>
  );
}

function CertStat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-sm border p-3 space-y-1 min-w-0" style={{ borderColor: 'var(--vl-print-border)' }}>
      <p className="text-[13px] uppercase tracking-[0.08em] opacity-70 truncate">{label}</p>
      <p className="font-mono text-xl font-semibold tabular-nums leading-tight truncate">{value}</p>
      <p className="text-[13px] opacity-75 truncate">{sub}</p>
    </div>
  );
}
