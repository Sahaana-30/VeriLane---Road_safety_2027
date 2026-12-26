import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  assignRoleInFirestore,
  fetchAdminRolesFromFirestore,
  fetchAndVerifyAuditLogFromFirestore,
  isAppCheckConfigured,
  isUserAdminEmail,
  rejectRoleRequestInFirestore,
  revokeRoleInFirestore,
  submitRoleRequestToFirestore,
  verifyAllCaseChainsFromFirestore,
  verifyAuditEntries,
} from '../lib/firebase';
import type { Translations } from '../i18n/translations';
import {
  SERVICE_AREAS,
  type AuditLogEntry,
  type AuditVerifyResult,
  type CaseChainVerifyResult,
  type RoadCase,
  type RoleAssignment,
  type RoleRequestItem,
  type UserRole,
} from '../types/verilane';

interface AdminPageProps {
  cases: RoadCase[];
  user: User | null;
  serverRole: UserRole;
  serverAreas: string[];
  onSignIn: () => Promise<void>;
  t: Translations;
}

const PROTECTION_MATRIX = [
  {
    protection: 'Deny-by-default Firestore rules',
    attackBlocked: 'Unauthorized reads, writes, or enumeration of private collections and unlisted paths.',
  },
  {
    protection: 'Server-side Firebase ID token verification',
    attackBlocked: 'Forged user IDs, spoofed roles, and unsigned API requests bypassing login.',
  },
  {
    protection: 'Strict role separation (citizen / measurer / officer / admin) with area scoping',
    attackBlocked: 'Privilege escalation, self-assigned roles, citizens changing case status, or officers acting outside their assigned area.',
  },
  {
    protection: 'Immutable measurements & history rules',
    attackBlocked: 'Backdating, rewriting, or deleting baseline near-miss counts and case audit records.',
  },
  {
    protection: 'Split private author collection (caseAuthors)',
    attackBlocked: 'Public exposure or scraping of reporter emails, phone numbers, or user IDs on map and case pages.',
  },
  {
    protection: 'Storage upload type, size (500 KB), and magic-byte checks',
    attackBlocked: 'Disguised executables, SVG script payloads, EXIF/GPS leaks, and storage denial-of-wallet flooding.',
  },
  {
    protection: 'Server-side schema validation',
    attackBlocked: 'Malformed coordinates, oversized strings, shadow fields, and invalid status transitions.',
  },
  {
    protection: 'Sliding-window API rate limiting (429 + Retry-After)',
    attackBlocked: 'Spam reporting, brute-force token probing, and denial-of-service floods.',
  },
  {
    protection: 'Security headers & same-origin CORS (ALLOWED_ORIGINS optional)',
    attackBlocked: 'MIME-sniffing execution, referrer leakage, rogue sensor access, and cross-origin API theft.',
  },
  {
    protection: 'Optional Firebase App Check (disabled when site key is empty)',
    attackBlocked: 'Automated bot scripts and stolen API keys calling Firebase outside VeriLane once configured.',
  },
  {
    protection: 'No secrets in client code',
    attackBlocked: 'Credential extraction from browser bundles, source maps, or public repositories.',
  },
  {
    protection: 'Per-case SHA-256 hash-chained history log',
    attackBlocked: 'Silent tampering, gaps, reordering, or deletion inside any case history chain (detected per case by Verify integrity).',
  },
] as const;

export function AdminPage({
  cases,
  user,
  serverRole,
  serverAreas,
  onSignIn,
  t,
}: AdminPageProps) {
  const isAdmin = isUserAdminEmail(user) || serverRole === 'admin';

  const [roles, setRoles] = useState<RoleAssignment[]>([]);
  const [requests, setRequests] = useState<RoleRequestItem[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [integrity, setIntegrity] = useState<AuditVerifyResult | null>(null);
  const [caseChains, setCaseChains] = useState<CaseChainVerifyResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [targetUid, setTargetUid] = useState('');
  const [targetRole, setTargetRole] = useState<'measurer' | 'officer'>('measurer');
  const [targetAreas, setTargetAreas] = useState<string[]>(['Chennai']);
  const [assignBusy, setAssignBusy] = useState(false);

  const [reqRole, setReqRole] = useState<'measurer' | 'officer'>('measurer');
  const [reqAreas, setReqAreas] = useState<string[]>(['Chennai']);
  const [reqReason, setReqReason] = useState('');
  const [reqBusy, setReqBusy] = useState(false);
  const [reqDone, setReqDone] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const [roleRes, auditRes, chains] = await Promise.all([
        fetchAdminRolesFromFirestore(),
        fetchAndVerifyAuditLogFromFirestore(),
        verifyAllCaseChainsFromFirestore(cases),
      ]);
      setRoles(roleRes.roles);
      setRequests(roleRes.requests);
      setAuditEntries(auditRes.entries);
      setIntegrity(auditRes.integrity);
      setCaseChains(chains);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load admin data.');
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, cases]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const toggleArea = (current: string[], setter: (v: string[]) => void, area: string) => {
    setter(current.includes(area) ? current.filter((a) => a !== area) : [...current, area]);
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    if (!targetUid.trim()) {
      setError('Enter a valid Firebase user UID.');
      return;
    }
    if (targetAreas.length === 0) {
      setError('Select at least one area.');
      return;
    }
    setAssignBusy(true);
    try {
      const saved = await assignRoleInFirestore(targetUid.trim(), targetRole, true, targetAreas);
      setTargetUid('');
      setFeedback(`Assigned ${saved.role} role for ${saved.areas.join(', ')}.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign role.');
    } finally {
      setAssignBusy(false);
    }
  };

  const handleApproveRequest = async (reqItem: RoleRequestItem) => {
    setError('');
    setFeedback('');
    try {
      await assignRoleInFirestore(
        reqItem.uid,
        reqItem.requestedRole,
        true,
        reqItem.areas,
        reqItem.id,
      );
      setFeedback(`Approved ${reqItem.requestedRole} access for ${reqItem.areas.join(', ')}.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve request.');
    }
  };

  const handleRejectRequest = async (reqItem: RoleRequestItem) => {
    setError('');
    try {
      await rejectRoleRequestInFirestore(reqItem.id, reqItem.areas.join(','));
      setFeedback('Request rejected and recorded in history log.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reject request.');
    }
  };

  const handleRevoke = async (uid: string) => {
    setError('');
    try {
      await revokeRoleInFirestore(uid);
      setFeedback('Elevated role revoked back to citizen.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke role.');
    }
  };

  const handleVerifyIntegrity = async () => {
    setVerifying(true);
    setError('');
    try {
      const [result, chains] = await Promise.all([
        verifyAuditEntries(auditEntries),
        verifyAllCaseChainsFromFirestore(cases),
      ]);
      setIntegrity(result);
      setCaseChains(chains);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Integrity verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleRequestAccess = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    if (reqAreas.length === 0) {
      setError('Select at least one city area.');
      return;
    }
    if (reqReason.trim().length < 8) {
      setError('Please describe your local observation or civic role (min 8 characters).');
      return;
    }
    setReqBusy(true);
    try {
      await submitRoleRequestToFirestore({
        requestedRole: reqRole,
        areas: reqAreas,
        reason: reqReason.trim(),
        displayLabel: user?.displayName?.split(' ')[0] || 'Member',
      });
      setReqDone(true);
      setReqReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit request.');
    } finally {
      setReqBusy(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <header className="space-y-3 border-b border-vl-border pb-8">
        <p className="vl-kicker">Governance & Integrity</p>
        <h1 className="font-display text-3xl sm:text-5xl font-semibold text-vl-heading leading-[1.08] tracking-[-0.01em]">
          {t.shells.adminTitle}
        </h1>
        <p className="text-base text-vl-muted max-w-2xl leading-relaxed">
          {t.shells.adminSubtitle}
        </p>
      </header>

      {/* Current Session & App Check Status */}
      <section className="vl-card rounded-sm p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <ShieldCheck className="w-6 h-6 text-vl-gold shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-[13px] uppercase tracking-[0.12em] text-vl-muted">{t.shells.adminRoleStatus}</p>
            <p className="text-base font-medium text-vl-text">
              {user
                ? `${user.displayName || user.email} · ${isAdmin ? 'admin' : serverRole}${
                    serverAreas.length ? ` (${serverAreas.join(', ')})` : ''
                  }`
                : t.shells.adminNotSignedIn}
            </p>
            <p className="text-[13px] text-vl-muted">
              Firebase App Check:{' '}
              {isAppCheckConfigured
                ? 'Active (reCAPTCHA v3)'
                : 'Ready — add VITE_RECAPTCHA_SITE_KEY to enforce attestation'}
            </p>
          </div>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="vl-btn vl-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{t.controls.signIn}</span>
          </button>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-sm border border-vl-danger bg-vl-danger-soft px-4 py-3 text-sm text-vl-danger"
        >
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-sm border border-vl-emerald bg-vl-emerald-soft px-4 py-3 text-sm text-vl-emerald">
          {feedback}
        </div>
      )}

      {/* Non-admin role access request flow */}
      {user && !isAdmin && (
        <section className="vl-card rounded-sm p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5 border-b border-vl-border pb-4">
            <h2 className="font-display text-2xl font-semibold text-vl-heading">
              Request measurer or officer access
            </h2>
            <p className="text-sm text-vl-muted leading-relaxed">
              Roles can never be self-assigned. Submit your preferred area below for admin review.
            </p>
          </div>
          {reqDone ? (
            <p className="text-sm font-medium text-vl-emerald">
              Your access request has been logged for admin approval.
            </p>
          ) : (
            <form onSubmit={handleRequestAccess} className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(['measurer', 'officer'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReqRole(r)}
                    className={`min-h-[44px] px-5 py-2 rounded-sm border text-sm font-medium capitalize transition-colors cursor-pointer ${
                      reqRole === r
                        ? 'bg-vl-gold-soft text-vl-gold border-vl-gold'
                        : 'border-vl-border text-vl-muted hover:text-vl-text'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {SERVICE_AREAS.filter((a) => a !== 'ALL').map((area) => {
                  const active = reqAreas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleArea(reqAreas, setReqAreas, area)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-sm border text-[13px] font-medium tracking-[0.03em] transition-colors cursor-pointer ${
                        active
                          ? 'bg-vl-gold-soft border-vl-gold text-vl-gold'
                          : 'border-vl-border text-vl-muted hover:text-vl-text'
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
              <textarea
                rows={3}
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                maxLength={400}
                placeholder="Briefly describe your ward role, volunteer group, or observation experience."
                className="vl-input leading-relaxed"
              />
              <button
                type="submit"
                disabled={reqBusy}
                className="vl-btn vl-btn-primary min-h-[44px] px-6 disabled:opacity-50 cursor-pointer"
              >
                {reqBusy ? 'Submitting…' : 'Submit access request'}
              </button>
            </form>
          )}
        </section>
      )}

      {/* Admin Controls */}
      {isAdmin && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Assign / Approve by Area */}
            <section className="lg:col-span-5 vl-card rounded-sm p-6 space-y-5">
              <div className="flex items-center gap-2.5 border-b border-vl-border pb-4">
                <UserCheck className="w-5 h-5 text-vl-gold" />
                <h2 className="font-display text-2xl font-semibold text-vl-heading">
                  Approve role by area
                </h2>
              </div>
              <form onSubmit={handleAssignSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="vl-uid" className="block text-[13px] uppercase tracking-[0.12em] text-vl-muted">
                    Firebase User UID
                  </label>
                  <input
                    id="vl-uid"
                    type="text"
                    value={targetUid}
                    onChange={(e) => setTargetUid(e.target.value)}
                    placeholder="e.g. aBcDeFg123456"
                    className="vl-input w-full min-w-0 min-h-[44px] px-3.5 py-2 rounded-sm font-mono text-[13px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['measurer', 'officer'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setTargetRole(r)}
                      className={`min-h-[44px] rounded-sm border text-sm font-medium capitalize transition-colors cursor-pointer ${
                        targetRole === r
                          ? 'bg-vl-gold-soft text-vl-gold border-vl-gold'
                          : 'border-vl-border text-vl-muted hover:text-vl-text'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  <p className="text-[13px] uppercase tracking-[0.12em] text-vl-muted">
                    Assigned areas
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SERVICE_AREAS.map((area) => {
                      const active = targetAreas.includes(area);
                      return (
                        <button
                          key={area}
                          type="button"
                          onClick={() => toggleArea(targetAreas, setTargetAreas, area)}
                          className={`min-h-[38px] px-3 py-1 rounded-sm border text-[13px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-vl-gold-soft border-vl-gold text-vl-gold'
                              : 'border-vl-border text-vl-muted hover:text-vl-text'
                          }`}
                        >
                          {area}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={assignBusy}
                  className="vl-btn vl-btn-primary w-full min-h-[46px] disabled:opacity-50 cursor-pointer"
                >
                  {assignBusy ? 'Saving…' : 'Assign role & sync rules'}
                </button>
              </form>
            </section>

            {/* Pending Requests & Active Roles */}
            <section className="lg:col-span-7 space-y-6">
              <div className="vl-card rounded-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-vl-border bg-vl-panel flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-semibold text-vl-heading">
                    Pending access requests ({pendingRequests.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => void loadAdminData()}
                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-[13px] uppercase tracking-[0.08em] text-vl-muted hover:text-vl-gold transition-colors shrink-0 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
                {pendingRequests.length === 0 ? (
                  <p className="p-6 text-[14px] text-vl-muted">
                    No pending measurer or officer requests.
                  </p>
                ) : (
                  <ul className="divide-y divide-vl-border">
                    {pendingRequests.map((reqItem) => (
                      <li key={reqItem.id} className="p-5 sm:px-6 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-vl-muted">
                          <span className="font-semibold text-vl-text capitalize">
                            {reqItem.requestedRole}
                          </span>
                          <span>{reqItem.areas.join(' · ')}</span>
                        </div>
                        <p className="text-[14px] text-vl-text leading-relaxed">{reqItem.reason}</p>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => void handleApproveRequest(reqItem)}
                            className="vl-btn vl-btn-emerald min-h-[40px] px-4 rounded-sm text-[13px] cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRejectRequest(reqItem)}
                            className="vl-btn vl-btn-ghost min-h-[40px] px-4 rounded-sm text-[13px] cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="vl-card rounded-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-vl-border bg-vl-panel">
                  <h2 className="font-display text-xl font-semibold text-vl-heading">
                    Active role assignments ({roles.length})
                  </h2>
                </div>
                {roles.length === 0 ? (
                  <p className="p-6 text-[14px] text-vl-muted">
                    No elevated roles assigned yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-vl-border">
                    {roles.map((r) => (
                      <li key={r.uid} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-mono text-[13px] text-vl-muted truncate">
                            {r.uid}
                          </p>
                          <p className="text-[14px] font-medium text-vl-text capitalize">
                            {r.role} · {r.areas.join(', ') || 'None'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRevoke(r.uid)}
                          className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-sm border border-vl-danger text-[13px] font-medium text-vl-danger hover:bg-vl-danger-soft shrink-0 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Revoke</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>

          {/* Server-Written Hash-Chained History Log + Verify Integrity */}
          <section className="vl-card rounded-sm overflow-hidden">
            <div className="p-6 border-b border-vl-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-semibold text-vl-heading">
                  Per-case history log &amp; admin audit (SHA-256)
                </h2>
                <p className="text-sm text-vl-muted">
                  Each case keeps its own chain so every role can read only that case&apos;s previous entry before appending.
                </p>
              </div>
              <button
                type="button"
                disabled={verifying}
                onClick={() => void handleVerifyIntegrity()}
                className="vl-btn vl-btn-primary min-h-[44px] px-6 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {verifying ? 'Verifying…' : 'Verify integrity'}
              </button>
            </div>

            {/* Per-case chain results */}
            <div className="px-6 py-5 border-b border-vl-border space-y-3">
              <p className="text-[13px] uppercase tracking-[0.12em] text-vl-muted">
                Per-case chains ({caseChains.length} live {caseChains.length === 1 ? 'case' : 'cases'})
              </p>
              {caseChains.length === 0 ? (
                <p className="text-[14px] text-vl-muted">
                  No live cases yet. Submit a report to start its independent hash chain.
                </p>
              ) : (
                <ul className="space-y-2 text-[13px]">
                  {caseChains.map((ch) => (
                    <li
                      key={ch.caseId}
                      className={`rounded-sm border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${
                        ch.valid
                          ? 'bg-vl-emerald-soft border-vl-emerald text-vl-emerald'
                          : 'bg-vl-danger-soft border-vl-danger text-vl-danger'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        {ch.valid ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="font-mono font-semibold">{ch.caseCode}</span>
                        <span>— {ch.reason}</span>
                      </span>
                      <span className="font-mono tabular-nums opacity-85">
                        Head: {ch.headHash.slice(0, 12)}…
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {integrity && (
              <div
                className={`px-6 py-4 border-b border-vl-border flex flex-wrap items-center gap-x-4 gap-y-2 text-sm ${
                  integrity.valid
                    ? 'bg-vl-emerald-soft text-vl-emerald'
                    : 'bg-vl-danger-soft text-vl-danger'
                }`}
              >
                <span className="inline-flex items-center gap-2 font-semibold">
                  {integrity.valid ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0" />
                  )}
                  {integrity.valid
                    ? 'Admin role audit verified'
                    : `Admin audit integrity failed at entry #${integrity.brokenAtSeq}`}
                </span>
                <span className="text-[13px] tabular-nums">
                  {integrity.totalEntries} entries
                </span>
                <span className="font-mono text-[13px] truncate max-w-[260px]">
                  Head: {integrity.headHash.slice(0, 16)}…
                </span>
              </div>
            )}

            <div className="divide-y divide-vl-border max-h-[380px] overflow-y-auto">
              {auditEntries.map((entry) => (
                <div key={entry.id} className="p-4 sm:px-6 space-y-1.5 text-[13px]">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-vl-muted">
                    <span className="font-mono font-semibold text-vl-gold tabular-nums">
                      #{entry.seq}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-vl-text">{entry.action}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{entry.actorRole}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.area}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[14px] text-vl-text">{entry.summary}</p>
                  <p className="font-mono text-[13px] text-vl-muted break-all">
                    prev: {entry.prevHash.slice(0, 20)}… → hash: {entry.entryHash.slice(0, 20)}…
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Non-admin note on hash chain */}
      {!isAdmin && (
        <section className="vl-card rounded-sm p-6 flex items-start gap-3.5">
          <AlertTriangle className="w-5 h-5 text-vl-gold shrink-0 mt-0.5" />
          <p className="text-sm text-vl-muted leading-relaxed">
            Role approvals, area assignments, and the full server-written hash-chained audit ledger are restricted to verified admins.
          </p>
        </section>
      )}

      {/* Complete Security Protections & Attacks Blocked Table */}
      <section className="vl-card rounded-sm overflow-hidden">
        <div className="p-6 border-b border-vl-border flex items-start gap-3">
          <Lock className="w-5 h-5 text-vl-gold shrink-0 mt-1" />
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-vl-heading">
              Security protections &amp; attacks blocked
            </h2>
            <p className="text-sm text-vl-muted leading-relaxed">
              {t.shells.adminGovernanceBody}
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-vl-border bg-vl-panel text-[13px] uppercase tracking-[0.1em] text-vl-muted">
                <th className="py-3.5 px-6 font-medium">Protection</th>
                <th className="py-3.5 px-6 font-medium">Attack blocked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vl-border">
              {PROTECTION_MATRIX.map((row) => (
                <tr key={row.protection} className="hover:bg-vl-surface-2/60 transition-colors">
                  <td className="py-4 px-6 font-medium text-vl-text align-top">
                    {row.protection}
                  </td>
                  <td className="py-4 px-6 text-vl-muted leading-relaxed">
                    {row.attackBlocked}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
