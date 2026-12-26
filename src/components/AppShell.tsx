import { useState, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import type { User } from 'firebase/auth';
import {
  Activity,
  Home,
  LogIn,
  LogOut,
  Map as MapIcon,
  MoreHorizontal,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { Language, PageRoute } from '../types/verilane';

interface AppShellProps {
  route: PageRoute;
  onNavigate: (route: PageRoute) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  t: Translations;
  children: ReactNode;
}

const LANG_OPTIONS: { code: Language; short: string; label: string }[] = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'ta', short: 'தமிழ்', label: 'தமிழ்' },
  { code: 'hi', short: 'हिन्दी', label: 'हिन्दी' },
];

export function AppShell({
  route,
  onNavigate,
  language,
  onLanguageChange,
  theme,
  onToggleTheme,
  user,
  onSignIn,
  onSignOut,
  t,
  children,
}: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const progressScaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });
  const showProgressBar = !reduce && route !== 'measure';

  const navLinks: { id: PageRoute; label: string }[] = [
    { id: 'home', label: t.nav.home },
    { id: 'map', label: t.nav.map },
    { id: 'measure', label: t.nav.measure },
    { id: 'officer', label: t.nav.officer },
    { id: 'admin', label: t.nav.admin },
  ];

  const handleNav = (target: PageRoute) => {
    setMoreOpen(false);
    onNavigate(target);
  };

  return (
    <div
      className="min-h-screen flex flex-col overflow-x-clip transition-colors duration-200"
      style={{ backgroundColor: 'var(--vl-bg)', color: 'var(--vl-text)' }}
    >
      {/* Thin gold reading/scroll progress bar (transform scaleX only) */}
      {showProgressBar && (
        <motion.div
          aria-hidden="true"
          className="no-print fixed top-0 left-0 right-0 h-[2px] z-50 origin-left pointer-events-none"
          style={{ scaleX: progressScaleX, backgroundColor: 'var(--vl-gold-deco)' }}
        />
      )}

      {/* Top Bar: Wordmark — 5 concise links — 1 primary action */}
      <header
        className="no-print sticky top-0 z-30 h-16 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--vl-header-bg)',
          borderColor: 'var(--vl-border)',
        }}
      >
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single refined wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="font-display text-2xl font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] flex items-center text-vl-heading"
          >
            Veri<span className="text-vl-gold">Lane</span>
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-8 min-w-0" aria-label="Main navigation">
            {navLinks.map((item) => {
              const active = route === item.id || (route === 'case' && item.id === 'map');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`relative py-2 text-[14px] tracking-[0.02em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-vl-text font-medium'
                      : 'text-vl-muted hover:text-vl-text font-normal'
                  }`}
                >
                  {item.label}
                  {active &&
                    (reduce ? (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 right-0 -bottom-[17px] h-px bg-vl-gold-deco"
                      />
                    ) : (
                      <motion.span
                        layoutId="vl-nav-underline"
                        aria-hidden="true"
                        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                        className="absolute left-0 right-0 -bottom-[17px] h-[1.5px] bg-vl-gold-deco"
                      />
                    ))}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('report')}
              className="vl-btn vl-btn-primary hidden sm:inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-sm text-[13px] font-medium tracking-[0.02em] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.controls.reportSpot}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.controls.lightMode : t.controls.darkMode}
              className="vl-btn sm:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-sm text-vl-text cursor-pointer border border-vl-border"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Quiet desktop utility ribbon */}
      <div
        className="no-print hidden sm:block border-b"
        style={{ backgroundColor: 'var(--vl-bg)', borderColor: 'var(--vl-border)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-10 flex items-center justify-between gap-4 text-[13px] text-vl-muted">
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span className="tracking-[0.12em] uppercase text-vl-gold font-medium text-[13px] truncate">
              {t.tagline}
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-1" role="group" aria-label={t.controls.language}>
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onLanguageChange(opt.code)}
                  className={`px-2 py-1 rounded-sm text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
                    language === opt.code
                      ? 'text-vl-text font-semibold bg-vl-surface border border-vl-border'
                      : 'text-vl-muted hover:text-vl-text border border-transparent'
                  }`}
                >
                  {opt.short}
                </button>
              ))}
            </div>

            <span aria-hidden="true" className="text-vl-border">|</span>

            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 text-vl-muted hover:text-vl-text whitespace-nowrap cursor-pointer transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? t.controls.lightMode : t.controls.darkMode}</span>
            </button>

            <span aria-hidden="true" className="text-vl-border">|</span>

            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 text-vl-text hover:text-vl-gold whitespace-nowrap cursor-pointer transition-colors"
              >
                <span className="max-w-[120px] truncate">{user.displayName?.split(' ')[0] || 'Account'}</span>
                <LogOut className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 text-vl-gold hover:underline font-medium whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>{t.controls.signIn}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content — fills remaining viewport height so footer always sits at the bottom */}
      <main className="flex-1 flex flex-col pb-20 md:pb-0">{children}</main>

      {/* Editorial Footer */}
      <footer
        className="no-print border-t pb-20 md:pb-0 mt-auto"
        style={{ backgroundColor: 'var(--vl-footer-bg)', borderColor: 'var(--vl-border)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <span className="font-display text-xl font-semibold text-vl-heading block">
              Veri<span className="text-vl-gold">Lane</span>
            </span>
            <p className="text-[13px] text-vl-muted max-w-md leading-relaxed">
              {t.footer.note} · {t.footer.privacy}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-vl-muted">
            <button
              type="button"
              onClick={() => handleNav('map')}
              className="hover:text-vl-text transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.nav.map}
            </button>
            <button
              type="button"
              onClick={() => handleNav('report')}
              className="hover:text-vl-text transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.nav.report}
            </button>
            <button
              type="button"
              onClick={() => handleNav('measure')}
              className="hover:text-vl-text transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.nav.measure}
            </button>
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="hover:text-vl-text transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.nav.admin}
            </button>
            <span className="text-vl-gold font-medium whitespace-nowrap">{t.footer.dataLabel}</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md pb-safe"
        style={{
          backgroundColor: 'var(--vl-header-bg)',
          borderColor: 'var(--vl-border)',
        }}
      >
        <div className="grid grid-cols-5 h-[56px] items-center">
          <MobileTab
            active={route === 'home'}
            label={t.nav.home}
            onClick={() => handleNav('home')}
            icon={<Home className="w-[18px] h-[18px]" />}
          />
          <MobileTab
            active={route === 'map' || route === 'case'}
            label={t.nav.map}
            onClick={() => handleNav('map')}
            icon={<MapIcon className="w-[18px] h-[18px]" />}
          />
          <MobileTab
            active={route === 'report'}
            label={t.nav.report}
            onClick={() => handleNav('report')}
            highlight
            icon={<PlusCircle className="w-[18px] h-[18px]" />}
          />
          <MobileTab
            active={route === 'measure'}
            label={t.nav.measure}
            onClick={() => handleNav('measure')}
            icon={<Activity className="w-[18px] h-[18px]" />}
          />
          <MobileTab
            active={moreOpen || route === 'officer' || route === 'admin'}
            label={t.nav.more}
            onClick={() => setMoreOpen(true)}
            icon={<MoreHorizontal className="w-[18px] h-[18px]" />}
          />
        </div>
      </nav>

      {/* Mobile Bottom Sheet */}
      {moreOpen && (
        <div className="no-print md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0"
            style={{ backgroundColor: 'var(--vl-overlay-bg)' }}
            onClick={() => setMoreOpen(false)}
            aria-hidden="true"
          />
          <div
            className="relative border-t rounded-t-2xl p-6 pb-8 space-y-5 animate-vl-enter"
            style={{
              backgroundColor: 'var(--vl-surface)',
              borderColor: 'var(--vl-border-strong)',
              boxShadow: 'var(--vl-shadow)',
            }}
          >
            <div className="w-10 h-px bg-vl-border-strong mx-auto" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-vl-heading">
                Veri<span className="text-vl-gold">Lane</span>
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={t.controls.close}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-sm text-vl-muted hover:text-vl-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-vl-border border-y border-vl-border">
              <button
                type="button"
                onClick={() => handleNav('officer')}
                className="w-full min-h-[52px] flex items-center gap-3 text-left text-[15px] font-medium text-vl-text cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-vl-gold" />
                <span>{t.nav.officer}</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className="w-full min-h-[52px] flex items-center gap-3 text-left text-[15px] font-medium text-vl-text cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-vl-gold" />
                <span>{t.nav.admin}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              <p className="vl-kicker">{t.controls.language}</p>
              <div className="grid grid-cols-3 gap-2">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onLanguageChange(opt.code)}
                    className={`min-h-[44px] rounded-sm text-sm font-medium border transition-colors cursor-pointer ${
                      language === opt.code
                        ? 'vl-btn-primary'
                        : 'border-vl-border text-vl-text bg-vl-bg'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onSignOut();
                  }}
                  className="vl-btn vl-btn-secondary w-full min-h-[48px] rounded-sm flex items-center justify-center gap-2 text-sm font-medium cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>
                    {t.controls.signOut} ({user.displayName?.split(' ')[0]})
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onSignIn();
                  }}
                  className="vl-btn vl-btn-primary w-full min-h-[48px] rounded-sm flex items-center justify-center gap-2 text-sm font-medium cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t.controls.signIn}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface MobileTabProps {
  active: boolean;
  label: string;
  onClick: () => void;
  icon: ReactNode;
  highlight?: boolean;
}

function MobileTab({ active, label, onClick, icon, highlight = false }: MobileTabProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[44px] min-w-0 h-full flex flex-col items-center justify-center gap-0.5 text-[13px] tracking-[0.01em] whitespace-nowrap cursor-pointer transition-colors ${
        active
          ? 'text-vl-gold font-semibold'
          : highlight
          ? 'text-vl-emerald font-medium'
          : 'text-vl-muted'
      }`}
    >
      {icon}
      <span className="truncate max-w-[68px]">{label}</span>
    </button>
  );
}
