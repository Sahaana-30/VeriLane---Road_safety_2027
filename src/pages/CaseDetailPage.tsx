import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  Printer,
  Share2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { MiniDetailMap } from '../components/LeafletMap';
import { CaseDetailSkeleton } from '../components/Skeletons';
import { StatusIndicator } from '../components/StatusIndicator';
import { VerdictPanel } from '../components/VerdictPanel';
import type { Translations } from '../i18n/translations';
import {
  fetchAndVerifyCaseHistory,
  fetchCaseEvents,
  fetchCaseMeasurements,
} from '../lib/firebase';
import { formatCoords } from '../lib/geo';
import {
  STATUS_STYLES,
  type CaseChainVerifyResult,
  type CaseEvent,
  type MeasurementRecord,
  type PageRoute,
  type RoadCase,
} from '../types/verilane';

interface CaseDetailPageProps {
  roadCase: RoadCase | null;
  loading: boolean;
  onNavigate: (route: PageRoute) => void;
  t: Translations;
}

function formatReadableDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function CaseDetailPage({
  roadCase,
  loading,
  onNavigate,
  t,
}: CaseDetailPageProps) {
  const [events, setEvents] = useState<CaseEvent[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementRecord[]>([]);
  const [chainResult, setChainResult] = useState<CaseChainVerifyResult | null>(null);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setChainResult(null);
    if (!roadCase) {
      setEvents([]);
      setMeasurements([]);
      return;
    }
    if (roadCase.isDemo) {
      setEvents(roadCase.demoEvents || []);
      setMeasurements(roadCase.demoMeasurements || []);
      return;
    }
    let active = true;
    setEventsLoading(true);
    Promise.all([
      fetchCaseEvents(roadCase.id).catch(() => []),
      fetchCaseMeasurements(roadCase.id).catch(() => []),
      fetchAndVerifyCaseHistory(roadCase.id, roadCase.caseCode).catch(() => null),
    ])
      .then(([evList, mList, chain]) => {
        if (!active) return;
        setEvents(evList.length > 0 ? evList : roadCase.demoEvents || []);
        setMeasurements(mList);
        setChainResult(chain);
      })
      .finally(() => {
        if (active) setEventsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [roadCase]);

  const handleVerifyCaseChain = async () => {
    if (!roadCase || roadCase.isDemo) return;
    setVerifyingChain(true);
    try {
      const res = await fetchAndVerifyCaseHistory(roadCase.id, roadCase.caseCode);
      setChainResult(res);
    } finally {
      setVerifyingChain(false);
    }
  };

  if (loading) {
    return <CaseDetailSkeleton />;
  }

  if (!roadCase) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <h1 className="font-display text-4xl font-semibold text-vl-heading">
          {t.caseDetail.notFoundTitle}
        </h1>
        <p className="text-[16px] text-vl-muted">{t.caseDetail.notFoundBody}</p>
        <button
          type="button"
          onClick={() => onNavigate('map')}
          className="vl-btn vl-btn-primary inline-flex items-center justify-center min-h-[46px] px-6 py-2.5 rounded-sm text-sm font-medium cursor-pointer"
        >
          {t.caseDetail.backToMap}
        </button>
      </div>
    );
  }

  const shareUrl = `${window.location.origin}${window.location.pathname}?case=${encodeURIComponent(roadCase.id)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `VeriLane ${roadCase.caseCode} — ${roadCase.title}`,
          text: `${roadCase.city}: ${roadCase.title} (${t.statuses[roadCase.status]})`,
          url: shareUrl,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      await handleCopy();
    }
  };

  return (
    <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-8">
      {/* Top Breadcrumb */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('map')}
          className="inline-flex items-center gap-2 min-h-[44px] text-[14px] font-medium text-vl-muted hover:text-vl-text cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.caseDetail.backToMap}</span>
        </button>
        {roadCase.isDemo && (
          <span className="text-[13px] font-medium text-vl-gold">{t.demoNoticeFull}</span>
        )}
      </div>

      {/* Case Headline */}
      <header className="space-y-4 border-b border-vl-border pb-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-vl-muted">
          <span className="font-mono font-semibold text-vl-gold tabular-nums">
            {roadCase.caseCode}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {roadCase.city}, {roadCase.area}
          </span>
          <span aria-hidden="true">·</span>
          <StatusIndicator status={roadCase.status} label={t.statuses[roadCase.status]} bordered />
        </div>
        <h1 className="font-display text-3xl sm:text-5xl font-semibold text-vl-heading text-balance leading-[1.08]">
          {roadCase.title}
        </h1>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-8">
          {/* Photo */}
          {roadCase.photoUrl || roadCase.photoDataUrl ? (
            <div className="rounded-sm overflow-hidden border border-vl-border bg-vl-surface-2">
              <img
                src={roadCase.photoUrl || roadCase.photoDataUrl}
                alt={roadCase.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[440px] object-cover"
              />
            </div>
          ) : (
            <div className="vl-card rounded-sm h-40 flex items-center justify-center gap-2 text-[15px] text-vl-muted">
              <MapPin className="w-5 h-5 text-vl-gold" />
              <span>{roadCase.city} · {roadCase.area}</span>
            </div>
          )}

          {/* Hazard Summary */}
          <section className="vl-card rounded-sm p-6 sm:p-8 space-y-6">
            <p className="text-[16px] text-vl-text font-normal leading-relaxed">
              {roadCase.description}
            </p>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-vl-border text-[15px]">
              <div>
                <dt className="vl-kicker mb-1">{t.caseDetail.hazardLabel}</dt>
                <dd className="font-medium text-vl-text">{t.hazards[roadCase.hazardType]}</dd>
              </div>
              <div>
                <dt className="vl-kicker mb-1">{t.caseDetail.affectedLabel}</dt>
                <dd className="font-medium text-vl-text">
                  {roadCase.roadUsers.map((u) => t.roadUsers[u]).join(' · ')}
                </dd>
              </div>
              <div>
                <dt className="vl-kicker mb-1">{t.caseDetail.reportedByLabel}</dt>
                <dd className="text-vl-text">Protected (anonymous public record)</dd>
              </div>
              <div>
                <dt className="vl-kicker mb-1">{t.caseDetail.coordinatesLabel}</dt>
                <dd className="font-mono text-[14px] text-vl-text tabular-nums">
                  {formatCoords(roadCase.lat, roadCase.lng)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Verdict Card, Before/After Slider, Chart & One-Click Certificate */}
          <VerdictPanel
            roadCase={roadCase}
            measurements={measurements}
            history={chainResult?.entries || []}
            chainResult={chainResult}
            shareUrl={shareUrl}
            showSlider
          />

          {/* Per-case Hash Chain Verification */}
          {!roadCase.isDemo && (
            <section className="vl-card rounded-sm p-6 sm:p-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-vl-emerald shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <h2 className="font-display text-2xl font-semibold text-vl-heading">
                      Case history hash chain
                    </h2>
                    <p className="text-[14px] text-vl-muted">
                      Independent SHA-256 chain for {roadCase.caseCode}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={verifyingChain}
                  onClick={() => void handleVerifyCaseChain()}
                  className="no-print vl-btn vl-btn-secondary min-h-[42px] px-5 py-2 rounded-sm text-[13px] font-medium cursor-pointer disabled:opacity-50"
                >
                  {verifyingChain ? 'Verifying…' : 'Verify integrity'}
                </button>
              </div>
              {chainResult && (
                <div
                  className="rounded-sm border px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]"
                  style={{
                    backgroundColor: chainResult.valid
                      ? 'var(--vl-emerald-soft)'
                      : 'var(--vl-danger-soft)',
                    borderColor: chainResult.valid
                      ? 'var(--vl-emerald)'
                      : 'var(--vl-danger-border)',
                    color: chainResult.valid ? 'var(--vl-emerald)' : 'var(--vl-danger)',
                  }}
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {chainResult.valid ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" />
                    )}
                    {chainResult.reason}
                  </span>
                  <span className="font-mono tabular-nums text-vl-text">
                    Head: {chainResult.headHash.slice(0, 14)}…
                  </span>
                </div>
              )}
            </section>
          )}

          {/* Status Timeline */}
          <section className="vl-card rounded-sm p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <p className="vl-kicker">History</p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
                {t.caseDetail.timelineTitle}
              </h2>
            </div>
            {eventsLoading ? (
              <p className="text-[15px] text-vl-muted">Loading…</p>
            ) : (
              <ol className="space-y-6">
                {events.map((ev, index) => {
                  const style = STATUS_STYLES[ev.status];
                  const isLast = index === events.length - 1;
                  return (
                    <li key={ev.id} className="relative flex gap-4">
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute left-[9px] top-6 -bottom-6 w-px bg-vl-border"
                        />
                      )}
                      <span
                        aria-hidden="true"
                        className="relative z-10 mt-1.5 w-5 h-5 rounded-full border-2 shrink-0"
                        style={{
                          backgroundColor: style.dotColor,
                          borderColor: 'var(--vl-surface)',
                        }}
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                          <span className={`font-semibold ${style.textClass}`}>
                            {t.statuses[ev.status]}
                          </span>
                          <span aria-hidden="true" className="text-vl-muted">·</span>
                          <span className="text-vl-muted tabular-nums">
                            {formatReadableDate(ev.createdAt)}
                          </span>
                          <span aria-hidden="true" className="text-vl-muted">·</span>
                          <span className="text-vl-muted capitalize">{ev.actorRole}</span>
                        </div>
                        <p className="text-[15px] text-vl-text font-normal leading-relaxed">
                          {ev.note}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        {/* Side Rail: Mini Map, QR Code, Share Link */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="no-print vl-card rounded-sm overflow-hidden">
            <MiniDetailMap
              lat={roadCase.lat}
              lng={roadCase.lng}
              status={roadCase.status}
              label={roadCase.caseCode}
            />
            <div className="px-4 py-3 text-[13px] text-vl-muted flex items-center justify-between gap-2 border-t border-vl-border">
              <span className="truncate">{roadCase.area}</span>
              <span className="font-mono tabular-nums shrink-0 text-vl-text">
                {roadCase.lat.toFixed(4)}, {roadCase.lng.toFixed(4)}
              </span>
            </div>
          </div>

          {/* QR Code Panel */}
          <section className="vl-card rounded-sm p-6 space-y-4">
            <div className="space-y-1">
              <p className="vl-kicker">Field label</p>
              <h2 className="font-display text-2xl font-semibold text-vl-heading">
                {t.caseDetail.qrTitle}
              </h2>
              <p className="text-[14px] text-vl-muted leading-relaxed">
                {t.caseDetail.qrSubtitle}
              </p>
            </div>
            <div
              className="p-5 rounded-sm border border-vl-border flex flex-col items-center gap-2.5"
              style={{ backgroundColor: 'var(--vl-qr-bg)' }}
            >
              <QRCodeSVG
                value={shareUrl}
                size={168}
                fgColor="var(--vl-qr-fg)"
                bgColor="var(--vl-qr-bg)"
                level="M"
              />
              <span
                className="font-mono text-[13px] font-semibold tabular-nums"
                style={{ color: 'var(--vl-qr-fg)' }}
              >
                VeriLane · {roadCase.caseCode}
              </span>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print vl-btn vl-btn-ghost w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm text-[14px] font-medium cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{t.caseDetail.printQr}</span>
            </button>
          </section>

          {/* Share Link Panel */}
          <section className="no-print vl-card rounded-sm p-6 space-y-4">
            <div className="space-y-1">
              <p className="vl-kicker">Share</p>
              <h2 className="font-display text-2xl font-semibold text-vl-heading">
                {t.caseDetail.shareTitle}
              </h2>
              <p className="text-[14px] text-vl-muted leading-relaxed">
                {t.caseDetail.shareSubtitle}
              </p>
            </div>
            <div
              className="px-3 py-2.5 rounded-sm border border-vl-border font-mono text-[13px] text-vl-muted truncate"
              style={{ backgroundColor: 'var(--vl-field-bg)' }}
            >
              {shareUrl}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="vl-btn vl-btn-primary min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm text-[13px] font-medium cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? t.caseDetail.linkCopied : t.caseDetail.copyLink}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="vl-btn vl-btn-ghost min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm text-[13px] font-medium cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>{t.caseDetail.shareBtn}</span>
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
