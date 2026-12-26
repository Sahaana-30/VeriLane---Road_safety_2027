import type { User } from 'firebase/auth';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { StatusIndicator } from '../components/StatusIndicator';
import type { Translations } from '../i18n/translations';
import { isUserAdminEmail } from '../lib/firebase';
import type { PageRoute, RoadCase } from '../types/verilane';

interface SharedShellProps {
  cases: RoadCase[];
  onNavigate: (route: PageRoute, caseId?: string) => void;
  t: Translations;
}

export function MeasureShellPage({ cases, onNavigate, t }: SharedShellProps) {
  const queue = cases.filter(
    (c) => c.status === 'reported' || c.status === 'action_assigned',
  );
  const hasDemo = queue.some((c) => c.isDemo);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 animate-vl-enter">
      <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {t.shells.comingSoonNote}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1F3A] dark:text-white">
          {t.shells.measureTitle}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
          {t.shells.measureSubtitle}
        </p>
      </header>

      <section className="rounded-2xl bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
          {t.shells.measureProtocolSteps.map((step, i) => (
            <li key={i} className="flex gap-3 items-start">
              <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400 tabular-nums pt-0.5">
                0{i + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
            {t.shells.measureQueueTitle}
          </h2>
          {hasDemo && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {t.demoLabel}
            </span>
          )}
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
          {queue.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
              {t.home.emptyTitle}
            </div>
          ) : (
            queue.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate('case', item.id)}
                className="w-full p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">{item.caseCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.city}</span>
                  </div>
                  <p className="font-display text-sm sm:text-base font-bold text-[#0B1F3A] dark:text-white truncate">
                    {item.title}
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <StatusIndicator status={item.status} label={t.statuses[item.status]} bordered />
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export function OfficerShellPage({ cases, onNavigate, t }: SharedShellProps) {
  const reopened = cases.filter((c) => c.status === 'reopened').length;
  const pending = cases.filter((c) => c.status === 'measured').length;
  const active = cases.filter(
    (c) =>
      c.status === 'reopened' ||
      c.status === 'measured' ||
      c.status === 'action_assigned' ||
      c.status === 'remeasured',
  );
  const hasDemo = cases.some((c) => c.isDemo);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 animate-vl-enter">
      <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {t.shells.comingSoonNote}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1F3A] dark:text-white">
          {t.shells.officerTitle}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
          {t.shells.officerSubtitle}
        </p>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-slate-800 p-5 space-y-1">
          <p className="font-display text-3xl font-extrabold tabular-nums text-red-700 dark:text-red-400">
            {reopened}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {t.shells.officerReopenedLabel}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-slate-800 p-5 space-y-1">
          <p className="font-display text-3xl font-extrabold tabular-nums text-blue-700 dark:text-blue-400">
            {pending}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {t.shells.officerPendingLabel}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-xl bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-slate-800 p-5 space-y-1">
          <p className="font-display text-3xl font-extrabold tabular-nums text-[#0B1F3A] dark:text-white">
            {active.length}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {t.shells.officerAssignedTitle}
          </p>
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
            {t.shells.officerAssignedTitle}
          </h2>
          {hasDemo && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {t.demoLabel}
            </span>
          )}
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
          {active.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate('case', item.id)}
              className="w-full p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">{item.caseCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.city}</span>
                  {item.assignedAgency && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.assignedAgency}</span>
                    </>
                  )}
                </div>
                <p className="font-display text-sm sm:text-base font-bold text-[#0B1F3A] dark:text-white truncate">
                  {item.title}
                </p>
              </div>
              <StatusIndicator status={item.status} label={t.statuses[item.status]} bordered />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

interface AdminShellProps {
  user: User | null;
  onSignIn: () => Promise<void>;
  t: Translations;
}

export function AdminShellPage({ user, onSignIn, t }: AdminShellProps) {
  const admin = isUserAdminEmail(user);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 animate-vl-enter">
      <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {t.shells.comingSoonNote}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1F3A] dark:text-white">
          {t.shells.adminTitle}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
          {t.shells.adminSubtitle}
        </p>
      </header>

      <section className="rounded-2xl bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          <h2 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
            {t.shells.adminGovernanceTitle}
          </h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {t.shells.adminGovernanceBody}
        </p>
      </section>

      <section className="rounded-2xl bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-[#0B1F3A] dark:text-amber-400 shrink-0" />
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.shells.adminRoleStatus}
            </p>
            <p className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
              {user
                ? `${user.displayName || user.email} · ${admin ? 'Admin' : 'Citizen'}`
                : t.shells.adminNotSignedIn}
            </p>
          </div>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#0B1F3A] dark:bg-amber-500 text-white dark:text-[#0B1F3A] text-sm font-semibold cursor-pointer"
          >
            {t.controls.signIn}
          </button>
        )}
      </section>
    </div>
  );
}
