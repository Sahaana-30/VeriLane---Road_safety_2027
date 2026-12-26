/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import type { User } from 'firebase/auth';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DEMO_CASES } from './data/demoCases';
import { TRANSLATIONS } from './i18n/translations';
import {
  fetchCaseById,
  fetchMyFirestoreRole,
  fetchPublicCases,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
} from './lib/firebase';
import { AdminPage } from './pages/AdminPage';
import { CaseDetailPage } from './pages/CaseDetailPage';
import { HomePage } from './pages/HomePage';
import { MeasurePage } from './pages/MeasurePage';
import { OfficerPage } from './pages/OfficerPage';
import { PublicMapPage } from './pages/PublicMapPage';
import { ReportPage } from './pages/ReportPage';
import type { Language, PageRoute, RoadCase, UserRole } from './types/verilane';

function getInitialRouteAndCase(): { route: PageRoute; caseId: string | null } {
  const params = new URLSearchParams(window.location.search);
  const caseParam = params.get('case');
  if (caseParam) {
    return { route: 'case', caseId: caseParam };
  }
  const pageParam = params.get('page') as PageRoute | null;
  const validPages: PageRoute[] = ['home', 'report', 'map', 'measure', 'officer', 'admin'];
  if (pageParam && validPages.includes(pageParam)) {
    return { route: pageParam, caseId: null };
  }
  return { route: 'home', caseId: null };
}

function readInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem('verilane_lang');
    if (saved === 'en' || saved === 'ta' || saved === 'hi') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

function readInitialTheme(): 'light' | 'dark' {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export default function App() {
  const initial = useMemo(() => getInitialRouteAndCase(), []);
  const [route, setRoute] = useState<PageRoute>(initial.route);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(initial.caseId);
  const [language, setLanguage] = useState<Language>(() => readInitialLanguage());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => readInitialTheme());
  const [user, setUser] = useState<User | null>(null);
  const [serverRole, setServerRole] = useState<UserRole>('citizen');
  const [serverAreas, setServerAreas] = useState<string[]>([]);

  const [liveCases, setLiveCases] = useState<RoadCase[]>([]);
  const [casesLoading, setCasesLoading] = useState(true);
  const [directFetchedCase, setDirectFetchedCase] = useState<RoadCase | null>(null);
  const [directLoading, setDirectLoading] = useState(false);

  const t = TRANSLATIONS[language];

  // Auth listener + fetch server-assigned role
  useEffect(() => {
    const unsub = subscribeAuth((u) => {
      setUser(u);
      if (!u) {
        setServerRole('citizen');
        setServerAreas([]);
        return;
      }
      void fetchMyFirestoreRole(u.uid)
        .then((res) => {
          setServerRole(res.role);
          setServerAreas(res.areas);
        })
        .catch(() => {
          setServerRole('citizen');
          setServerAreas([]);
        });
    });
    return unsub;
  }, []);

  // Load public Firestore cases once on startup (merges cleanly with clearly labelled Demo data)
  useEffect(() => {
    let active = true;
    setCasesLoading(true);
    fetchPublicCases()
      .then((records) => {
        if (active) setLiveCases(records);
      })
      .catch(() => {
        // Keep demo data available gracefully even if offline
        if (active) setLiveCases([]);
      })
      .finally(() => {
        if (active) setCasesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Handle browser back/forward buttons
  useEffect(() => {
    const onPopState = () => {
      const next = getInitialRouteAndCase();
      setRoute(next.route);
      setSelectedCaseId(next.caseId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep <html lang="..."> updated for screen readers & script rendering
  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem('verilane_lang', language);
    } catch {
      // Ignore
    }
  }, [language]);

  // Toggle .dark class on <html>
  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        localStorage.setItem('verilane_theme', next);
      } catch {
        // Ignore
      }
      return next;
    });
  };

  // Combined list: real Firestore cases first, then clearly labeled Demo data
  const allCases = useMemo(() => {
    const liveIds = new Set(liveCases.map((c) => c.id));
    const filteredDemo = DEMO_CASES.filter((d) => !liveIds.has(d.id));
    return [...liveCases, ...filteredDemo];
  }, [liveCases]);

  // Direct fetch fallback if someone opens a shared link for a case not yet in liveCases
  useEffect(() => {
    if (route !== 'case' || !selectedCaseId) {
      setDirectFetchedCase(null);
      return;
    }
    const existing = allCases.find((c) => c.id === selectedCaseId);
    if (existing) {
      setDirectFetchedCase(null);
      return;
    }
    let active = true;
    setDirectLoading(true);
    fetchCaseById(selectedCaseId)
      .then((item) => {
        if (active) setDirectFetchedCase(item);
      })
      .catch(() => {
        if (active) setDirectFetchedCase(null);
      })
      .finally(() => {
        if (active) setDirectLoading(false);
      });
    return () => {
      active = false;
    };
  }, [route, selectedCaseId, allCases]);

  const activeCase = useMemo(() => {
    if (!selectedCaseId) return null;
    return allCases.find((c) => c.id === selectedCaseId) || directFetchedCase;
  }, [selectedCaseId, allCases, directFetchedCase]);

  const handleNavigate = (target: PageRoute, caseId?: string) => {
    setRoute(target);
    const nextCaseId = target === 'case' ? caseId || selectedCaseId : null;
    setSelectedCaseId(nextCaseId);

    const url = new URL(window.location.href);
    url.searchParams.delete('page');
    url.searchParams.delete('case');
    if (target === 'case' && nextCaseId) {
      url.searchParams.set('case', nextCaseId);
    } else if (target !== 'home') {
      url.searchParams.set('page', target);
    }
    window.history.pushState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign-in cancelled or failed:', err);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleCaseCreated = (created: RoadCase) => {
    setLiveCases((prev) => [created, ...prev]);
  };

  const handleCaseUpdated = (caseId: string, patch: Partial<RoadCase>) => {
    setLiveCases((prev) => prev.map((c) => (c.id === caseId ? { ...c, ...patch } : c)));
  };

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AppShell
          route={route}
          onNavigate={(target) => handleNavigate(target)}
          language={language}
          onLanguageChange={setLanguage}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          user={user}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          t={t}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`${route}-${selectedCaseId || 'root'}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 flex flex-col"
            >
              {route === 'home' && (
                <HomePage
                  cases={allCases}
                  loading={casesLoading && liveCases.length === 0 && DEMO_CASES.length === 0}
                  onNavigate={handleNavigate}
                  theme={theme}
                  t={t}
                />
              )}
        {route === 'report' && (
          <ReportPage
            existingCases={allCases}
            user={user}
            onSignIn={handleSignIn}
            onCaseCreated={handleCaseCreated}
            onNavigate={handleNavigate}
            t={t}
          />
        )}
        {route === 'map' && (
          <PublicMapPage
            cases={allCases}
            loading={casesLoading && liveCases.length === 0 && DEMO_CASES.length === 0}
            onNavigate={handleNavigate}
            t={t}
          />
        )}
        {route === 'case' && (
          <CaseDetailPage
            roadCase={activeCase}
            loading={directLoading}
            onNavigate={(target) => handleNavigate(target)}
            t={t}
          />
        )}
        {route === 'measure' && (
          <MeasurePage
            cases={allCases}
            user={user}
            userRole={serverRole}
            userAreas={serverAreas}
            onNavigate={handleNavigate}
            onMeasurementSaved={handleCaseUpdated}
            t={t}
          />
        )}
        {route === 'officer' && (
          <OfficerPage
            cases={allCases}
            user={user}
            userRole={serverRole}
            userAreas={serverAreas}
            onNavigate={handleNavigate}
            onCaseUpdated={handleCaseUpdated}
            t={t}
          />
        )}
              {route === 'admin' && (
                <AdminPage
                  cases={allCases}
                  user={user}
                  serverRole={serverRole}
                  serverAreas={serverAreas}
                  onSignIn={handleSignIn}
                  t={t}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </AppShell>
      </ErrorBoundary>
    </MotionConfig>
  );
}
