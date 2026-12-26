import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { HotspotCasesMap } from '../components/LeafletMap';
import { CountUpNumber, Reveal } from '../components/MotionPrimitives';
import { StatusIndicator } from '../components/StatusIndicator';
import { VerdictPanel } from '../components/VerdictPanel';
import type { Translations } from '../i18n/translations';
import {
  applyCaseVerdict,
  assignOfficerAction,
  fetchCaseHistory,
  fetchCaseMeasurements,
  isUserAdminEmail,
} from '../lib/firebase';
import {
  MIN_CROSSINGS_FOR_VERDICT,
  getCaseDisplayRate,
  isCaseOverdue,
  type VerdictResult,
} from '../lib/verdict';
import {
  ACTION_TYPE_LABELS,
  ALL_ACTION_TYPES,
  ALL_STATUSES,
  type ActionType,
  type CaseHistoryEntry,
  type CaseStatus,
  type MeasurementRecord,
  type PageRoute,
  type RoadCase,
  type UserRole,
} from '../types/verilane';

interface OfficerPageProps {
  cases: RoadCase[];
  user: User | null;
  userRole: UserRole;
  userAreas: string[];
  onNavigate: (route: PageRoute, caseId?: string) => void;
  onCaseUpdated: (caseId: string, patch: Partial<RoadCase>) => void;
  t: Translations;
}

export function OfficerPage({
  cases,
  user,
  userRole,
  userAreas,
  onNavigate,
  onCaseUpdated,
  t,
}: OfficerPageProps) {
  const [cityFilter, setCityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'ALL'>('ALL');
  const [actionFilter, setActionFilter] = useState<ActionType | 'ALL'>('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [search, setSearch] = useState('');

  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [measurements, setMeasurements] = useState<MeasurementRecord[]>([]);
  const [history, setHistory] = useState<CaseHistoryEntry[]>([]);

  const [actionType, setActionType] = useState<ActionType>('marking');
  const [actionOwner, setActionOwner] = useState('');
  const [actionDeadline, setActionDeadline] = useState('');
  const [actionSummary, setActionSummary] = useState('');
  const [busy, setBusy] = useState(false);
  const [verdictBusy, setVerdictBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const isAdmin = isUserAdminEmail(user) || userRole === 'admin';
  const todayIso = new Date().toISOString().slice(0, 10);

  const cities = useMemo(() => {
    const set = new Set<string>();
    cases.forEach((c) => {
      if (c.city) set.add(c.city);
    });
    return Array.from(set).sort();
  }, [cases]);

  const rankedFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases
      .map((roadCase) => {
        const ratePer1000 = getCaseDisplayRate(roadCase);
        const overdue = isCaseOverdue(roadCase, todayIso);
        const maxCrossings = Math.max(roadCase.baselineCrossings, roadCase.postFixCrossings, 0);
        return { roadCase, ratePer1000, overdue, maxCrossings };
      })
      .filter(({ roadCase, overdue }) => {
        if (cityFilter !== 'ALL' && roadCase.city !== cityFilter) return false;
        if (statusFilter !== 'ALL' && roadCase.status !== statusFilter) return false;
        if (actionFilter !== 'ALL' && roadCase.actionType !== actionFilter) return false;
        if (overdueOnly && !overdue) return false;
        if (
          q &&
          !`${roadCase.caseCode} ${roadCase.title} ${roadCase.city} ${roadCase.area} ${roadCase.actionOwner}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.ratePer1000 === null && b.ratePer1000 === null) return 0;
        if (a.ratePer1000 === null) return 1;
        if (b.ratePer1000 === null) return -1;
        return b.ratePer1000 - a.ratePer1000;
      });
  }, [cases, cityFilter, statusFilter, actionFilter, overdueOnly, search, todayIso]);

  useEffect(() => {
    if (!selectedCaseId && rankedFiltered.length > 0) {
      setSelectedCaseId(rankedFiltered[0].roadCase.id);
    } else if (
      selectedCaseId &&
      rankedFiltered.length > 0 &&
      !rankedFiltered.some((item) => item.roadCase.id === selectedCaseId)
    ) {
      setSelectedCaseId(rankedFiltered[0].roadCase.id);
    }
  }, [rankedFiltered, selectedCaseId]);

  const selectedEntry = rankedFiltered.find((i) => i.roadCase.id === selectedCaseId) || null;
  const selectedCase = selectedEntry?.roadCase || null;

  useEffect(() => {
    setFeedback('');
    setError('');
    if (!selectedCase) {
      setMeasurements([]);
      setHistory([]);
      return;
    }
    setActionType((selectedCase.actionType as ActionType) || 'marking');
    setActionOwner(selectedCase.actionOwner || selectedCase.assignedAgency || '');
    setActionDeadline(selectedCase.actionDeadline || '');
    setActionSummary(selectedCase.actionSummary || '');

    if (selectedCase.isDemo) {
      setMeasurements(selectedCase.demoMeasurements || []);
      setHistory([]);
      return;
    }
    let active = true;
    Promise.all([
      fetchCaseMeasurements(selectedCase.id).catch(() => []),
      fetchCaseHistory(selectedCase.id).catch(() => []),
    ]).then(([mList, hList]) => {
      if (!active) return;
      setMeasurements(mList);
      setHistory(hList);
    });
    return () => {
      active = false;
    };
  }, [selectedCase?.id, selectedCase?.updatedAt]);

  const canActOnSelected =
    selectedCase !== null &&
    !selectedCase.isDemo &&
    selectedCase.status !== 'closed' &&
    Boolean(user) &&
    (isAdmin ||
      (userRole === 'officer' &&
        (userAreas.includes(selectedCase.city) || userAreas.includes('ALL'))));

  const kpi = useMemo(() => {
    const activeSpots = rankedFiltered.filter((i) => i.roadCase.status !== 'closed').length;
    const overdueCount = rankedFiltered.filter((i) => i.overdue).length;
    const closedCount = rankedFiltered.filter((i) => i.roadCase.status === 'closed').length;
    const reopenedCount = rankedFiltered.filter((i) => i.roadCase.status === 'reopened').length;
    const validRates = rankedFiltered
      .map((i) => i.ratePer1000)
      .filter((r): r is number => r !== null);
    const avgRate =
      validRates.length > 0
        ? Math.round((validRates.reduce((a, b) => a + b, 0) / validRates.length) * 10) / 10
        : null;
    return { activeSpots, overdueCount, closedCount, reopenedCount, avgRate };
  }, [rankedFiltered]);

  const hasDemo = rankedFiltered.some((i) => i.roadCase.isDemo);

  const handleAssignAction = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    if (!selectedCase || !canActOnSelected) {
      setError('Only approved officers for this city or admins can assign actions on live cases.');
      return;
    }
    if (actionOwner.trim().length < 2) {
      setError('Enter an owner or agency name.');
      return;
    }
    setBusy(true);
    try {
      const patch = await assignOfficerAction({
        caseId: selectedCase.id,
        city: selectedCase.city,
        actionType,
        actionOwner,
        actionDeadline,
        actionSummary,
        actorRole: isAdmin ? 'admin' : 'officer',
      });
      onCaseUpdated(selectedCase.id, patch);
      setFeedback(`Assigned ${ACTION_TYPE_LABELS[actionType]} action to ${actionOwner.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign action.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyVerdict = async (verdict: VerdictResult) => {
    if (!selectedCase || !canActOnSelected) return;
    setFeedback('');
    setError('');
    setVerdictBusy(true);
    try {
      const patch = await applyCaseVerdict({
        caseId: selectedCase.id,
        city: selectedCase.city,
        verdict,
        actorRole: isAdmin ? 'admin' : 'officer',
      });
      onCaseUpdated(selectedCase.id, patch);
      setFeedback(`Verdict applied: ${verdict.label}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not apply verdict.');
    } finally {
      setVerdictBusy(false);
    }
  };

  return (
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-8">
      <header className="space-y-2 border-b border-vl-border pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="vl-kicker">Operations</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-vl-heading leading-tight">
            {t.shells.officerTitle}
          </h1>
          <p className="text-[16px] text-vl-muted font-normal max-w-2xl">
            Ranked by confirmed serious conflicts (PET &lt; 1.5 s) per 1,000 crossings. Assign actions, track deadlines, and apply matched before/after verdicts.
          </p>
        </div>
        {hasDemo && (
          <span className="text-[13px] font-medium text-vl-gold shrink-0">{t.demoNoticeFull}</span>
        )}
      </header>

      {/* Key Figures Strip */}
      <Reveal>
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <KpiCard label="Active spots" value={kpi.activeSpots} />
          <KpiCard
            label="Avg serious / 1k"
            value={kpi.avgRate}
            decimals={1}
            colorVar="var(--vl-gold)"
          />
          <KpiCard label="Overdue actions" value={kpi.overdueCount} colorVar="var(--vl-danger)" />
          <KpiCard label="Closed (proven)" value={kpi.closedCount} colorVar="var(--vl-emerald)" />
          <KpiCard label="Reopened" value={kpi.reopenedCount} colorVar="var(--vl-danger)" />
        </section>
      </Reveal>

      {/* Filters */}
      <section className="vl-card rounded-sm p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div className="sm:col-span-2 lg:col-span-4 relative min-w-0">
          <Search className="w-4 h-4 text-vl-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, spot, area, owner…"
            className="vl-input w-full min-w-0 min-h-[44px] pl-9 pr-3 rounded-sm text-[14px]"
          />
        </div>
        <select
          aria-label="Filter by city"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="vl-input w-full min-w-0 lg:col-span-2 min-h-[44px] px-3 rounded-sm text-[14px]"
        >
          <option value="ALL">All cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as CaseStatus | 'ALL')}
          className="vl-input w-full min-w-0 lg:col-span-2 min-h-[44px] px-3 rounded-sm text-[14px]"
        >
          <option value="ALL">All statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t.statuses[s]}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by action type"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value as ActionType | 'ALL')}
          className="vl-input w-full min-w-0 lg:col-span-2 min-h-[44px] px-3 rounded-sm text-[14px]"
        >
          <option value="ALL">All actions</option>
          {ALL_ACTION_TYPES.map((a) => (
            <option key={a} value={a}>
              {ACTION_TYPE_LABELS[a]}
            </option>
          ))}
        </select>
        <label className="lg:col-span-2 min-w-0 inline-flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-sm border border-vl-border bg-vl-panel text-[13px] font-medium text-vl-text cursor-pointer whitespace-nowrap">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => setOverdueOnly(e.target.checked)}
            className="w-4 h-4 accent-[var(--vl-gold)] shrink-0"
          />
          <span>Overdue only</span>
        </label>
      </section>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6">
          {/* Map Hotspots */}
          <div className="vl-card rounded-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-vl-border bg-vl-panel flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span className="font-display text-xl font-semibold text-vl-heading">City risk map</span>
              <span className="text-vl-muted">
                Sized by rate · High ≥120/1k or overdue · Mid 60–119 · Closed turns green
              </span>
            </div>
            <HotspotCasesMap
              center={[17.44, 78.46]}
              zoom={5}
              items={rankedFiltered}
              selectedCaseId={selectedCaseId}
              onSelectCase={(item) => setSelectedCaseId(item.id)}
              className="h-[320px] w-full"
            />
          </div>

          {/* Ranked Spots List */}
          <section className="vl-card rounded-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-vl-border bg-vl-panel flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold text-vl-heading">
                Ranked spots ({rankedFiltered.length})
              </h2>
              <span className="text-[13px] text-vl-muted shrink-0">Highest risk first</span>
            </div>
            {rankedFiltered.length === 0 ? (
              <p className="p-8 text-[16px] text-vl-muted text-center">
                No spots match these filters.
              </p>
            ) : (
              <ul className="divide-y divide-vl-border max-h-[540px] overflow-y-auto">
                {rankedFiltered.map(({ roadCase, ratePer1000, overdue, maxCrossings }, idx) => {
                  const selected = roadCase.id === selectedCaseId;
                  const rateColor =
                    ratePer1000 === null
                      ? 'var(--vl-muted)'
                      : ratePer1000 >= 120
                        ? 'var(--vl-danger)'
                        : ratePer1000 >= 60
                          ? 'var(--vl-gold)'
                          : 'var(--vl-emerald)';
                  return (
                    <li key={roadCase.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedCaseId(roadCase.id)}
                        className="w-full p-4 text-left flex items-start justify-between gap-3 transition-colors cursor-pointer"
                        style={{
                          backgroundColor: selected ? 'var(--vl-gold-soft)' : 'transparent',
                        }}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-vl-muted">
                            <span className="font-mono font-semibold text-vl-gold tabular-nums">
                              #{idx + 1}
                            </span>
                            <span className="font-mono tabular-nums">{roadCase.caseCode}</span>
                            <span aria-hidden="true">·</span>
                            <span>{roadCase.city}</span>
                            {roadCase.isDemo && (
                              <span className="text-vl-gold font-medium">· Demo</span>
                            )}
                            {overdue && (
                              <span
                                className="inline-flex items-center gap-1 font-semibold"
                                style={{ color: 'var(--vl-danger)' }}
                              >
                                <CalendarClock className="w-3 h-3" />
                                Overdue
                              </span>
                            )}
                          </div>
                          <p className="font-display text-xl font-semibold text-vl-heading truncate">
                            {roadCase.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <StatusIndicator
                              status={roadCase.status}
                              label={t.statuses[roadCase.status]}
                            />
                            {roadCase.actionType && (
                              <span className="text-[13px] text-vl-muted">
                                {ACTION_TYPE_LABELS[roadCase.actionType]}
                                {roadCase.actionDeadline ? ` · due ${roadCase.actionDeadline}` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className="font-mono text-xl sm:text-2xl font-semibold tabular-nums leading-none tracking-tight"
                            style={{ color: rateColor }}
                          >
                            {ratePer1000 !== null ? ratePer1000 : '—'}
                          </p>
                          <p className="text-[13px] text-vl-muted mt-1 whitespace-nowrap">
                            {maxCrossings < MIN_CROSSINGS_FOR_VERDICT
                              ? 'Not enough data'
                              : 'serious / 1k'}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right Detail: Action Assignment + Verdict Panel */}
        <div className="lg:col-span-6 space-y-6">
          {selectedCase ? (
            <>
              <section className="vl-card rounded-sm p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="font-mono text-[13px] font-semibold text-vl-gold tabular-nums">
                      {selectedCase.caseCode} · {selectedCase.city}, {selectedCase.area}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
                      {selectedCase.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('case', selectedCase.id)}
                    className="inline-flex items-center gap-1 min-h-[38px] text-[13px] font-medium text-vl-gold hover:underline shrink-0 cursor-pointer"
                  >
                    <span>Open case</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {!canActOnSelected && (
                  <div
                    className="rounded-sm border px-4 py-3 flex items-start gap-2.5 text-[13px]"
                    style={{
                      backgroundColor: 'var(--vl-gold-soft)',
                      borderColor: 'var(--vl-border-strong)',
                      color: 'var(--vl-text)',
                    }}
                  >
                    <ShieldAlert className="w-4 h-4 text-vl-gold shrink-0 mt-0.5" />
                    <span>
                      {selectedCase.isDemo
                        ? 'Demo data is read-only. Submit and measure a live report to assign actions and save verdicts.'
                        : selectedCase.status === 'closed'
                          ? 'This case is closed with verified improvement.'
                          : `Approved officers for ${selectedCase.city} or admins can assign actions and apply verdicts.`}
                    </span>
                  </div>
                )}

                {error && (
                  <p role="alert" className="text-[13px]" style={{ color: 'var(--vl-danger)' }}>
                    {error}
                  </p>
                )}
                {feedback && (
                  <p
                    className="text-[13px] inline-flex items-center gap-1.5"
                    style={{ color: 'var(--vl-emerald)' }}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{feedback}</span>
                  </p>
                )}

                <form onSubmit={handleAssignAction} className="space-y-4">
                  <div className="flex items-center gap-2 text-[14px] font-medium text-vl-text">
                    <ClipboardCheck className="w-4 h-4 text-vl-gold" />
                    <span>Assign field action</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ALL_ACTION_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        disabled={!canActOnSelected}
                        onClick={() => setActionType(type)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-sm border text-[13px] font-medium cursor-pointer disabled:opacity-50 transition-colors ${
                          actionType === type
                            ? 'vl-btn-primary'
                            : 'border-vl-border text-vl-text hover:border-vl-border-strong'
                        }`}
                      >
                        {ACTION_TYPE_LABELS[type]}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="vl-off-owner" className="block text-[13px] font-medium text-vl-text">
                        Owner / Agency
                      </label>
                      <input
                        id="vl-off-owner"
                        type="text"
                        disabled={!canActOnSelected}
                        value={actionOwner}
                        maxLength={120}
                        onChange={(e) => setActionOwner(e.target.value)}
                        placeholder="e.g. GCC Zone 13 Traffic Team"
                        className="vl-input w-full min-h-[42px] px-3 rounded-sm text-[14px] disabled:opacity-50"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="vl-off-deadline" className="block text-[13px] font-medium text-vl-text">
                        Deadline
                      </label>
                      <input
                        id="vl-off-deadline"
                        type="date"
                        disabled={!canActOnSelected}
                        value={actionDeadline}
                        onChange={(e) => setActionDeadline(e.target.value)}
                        className="vl-input w-full min-h-[42px] px-3 rounded-sm text-[14px] disabled:opacity-50"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    disabled={!canActOnSelected}
                    value={actionSummary}
                    maxLength={400}
                    onChange={(e) => setActionSummary(e.target.value)}
                    placeholder="Scope of fix (e.g. install LED poles, repaint tabletop crossing, deploy evening patrol)."
                    className="vl-input w-full px-3 py-2.5 rounded-sm text-[14px] disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!canActOnSelected || busy}
                    className="vl-btn vl-btn-primary min-h-[46px] px-6 py-2.5 rounded-sm text-[14px] font-medium disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? 'Saving…' : 'Assign action & log hash entry'}
                  </button>
                </form>
              </section>

              <VerdictPanel
                roadCase={selectedCase}
                measurements={measurements}
                history={history}
                canApplyVerdict={canActOnSelected}
                onApplyVerdict={handleApplyVerdict}
                applyBusy={verdictBusy}
              />
            </>
          ) : (
            <div className="vl-card rounded-sm p-10 text-center text-[15px] text-vl-muted">
              <AlertTriangle className="w-6 h-6 mx-auto mb-3 text-vl-gold" />
              Select a ranked spot to inspect its verdict and assign an action.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  decimals = 0,
  colorVar = 'var(--vl-text)',
}: {
  label: string;
  value: number | null;
  decimals?: number;
  colorVar?: string;
}) {
  return (
    <div className="vl-stat-box rounded-sm p-5 space-y-1 min-w-0">
      <p
        className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums leading-none tracking-tight"
        style={{ color: colorVar }}
      >
        {value === null ? '—' : <CountUpNumber value={value} decimals={decimals} />}
      </p>
      <p className="text-[13px] text-vl-muted leading-snug">{label}</p>
    </div>
  );
}
