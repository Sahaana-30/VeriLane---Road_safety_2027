import { useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowRight,
  CameraOff,
  CheckCircle2,
  ClipboardCheck,
  EyeOff,
  Fingerprint,
  Link2,
  MapPin,
  Play,
  RotateCcw,
  ShieldAlert,
  Users,
  Wrench,
} from 'lucide-react';
import { JudgeDemoModal } from '../components/JudgeDemoModal';
import {
  CountUpNumber,
  Reveal,
  SplitWords,
  SpotlightCard,
  TiltCard,
} from '../components/MotionPrimitives';
import { CaseCardSkeleton } from '../components/Skeletons';
import { StatusIndicator } from '../components/StatusIndicator';
import { ThreeRoadHero } from '../components/ThreeRoadHero';
import type { Translations } from '../i18n/translations';
import type { PageRoute, RoadCase } from '../types/verilane';

interface HomePageProps {
  cases: RoadCase[];
  loading: boolean;
  onNavigate: (route: PageRoute, caseId?: string) => void;
  theme: 'light' | 'dark';
  t: Translations;
}

const STEP_ICONS = [MapPin, ClipboardCheck, Wrench, RotateCcw, CheckCircle2] as const;

const AUDIENCE_CARDS = [
  {
    index: '01',
    role: 'Citizens',
    summary:
      'Report dangerous crossings, potholes, blind turns, and dark stretches in under a minute—with GPS pinning, photo metadata removal, and anonymous public records.',
    actionLabel: 'Report a spot',
    route: 'report' as PageRoute,
  },
  {
    index: '02',
    role: 'Measurers',
    summary:
      'Run browser-only conflict detection on local video or live camera, verify PET near-misses under 1.5 s, tally helmets, and save only counts and timestamps.',
    actionLabel: 'Open Measure',
    route: 'measure' as PageRoute,
  },
  {
    index: '03',
    role: 'Officers',
    summary:
      'Review ranked hotspots by serious conflicts per 1,000 crossings, assign timed field actions by area, and close cases only when matched re-measurements drop at least 30%.',
    actionLabel: 'Officer dashboard',
    route: 'officer' as PageRoute,
  },
] as const;

const PRIVACY_PILLARS = [
  {
    icon: EyeOff,
    title: 'Anonymous public records',
    body: 'Public maps, case pages, and QR links never expose reporter names, emails, or user IDs.',
  },
  {
    icon: CameraOff,
    title: 'No video uploads',
    body: 'Measurement footage stays inside your browser using on-device TensorFlow.js detection. Only counts and timestamps are saved.',
  },
  {
    icon: Fingerprint,
    title: 'Stripped photo metadata',
    body: 'Attached hazard photos are compressed locally and stripped of embedded location and device metadata before storage.',
  },
  {
    icon: Link2,
    title: 'Per-case hash chain',
    body: 'Every case keeps an independent append-only SHA-256 chain so tampering or deletions can be detected per spot.',
  },
] as const;

export function HomePage({ cases, loading, onNavigate, theme, t }: HomePageProps) {
  const reduce = useReducedMotion();
  const flowRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: flowProgress } = useScroll({
    target: flowRef,
    offset: ['start 78%', 'end 68%'],
  });
  const flowScaleY = useSpring(flowProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const [demoOpen, setDemoOpen] = useState(false);
  const hasDemo = cases.some((c) => c.isDemo);
  const closedCount = cases.filter((c) => c.status === 'closed').length;
  const reopenedCount = cases.filter((c) => c.status === 'reopened').length;

  const measuredPairs = cases.filter(
    (c) => c.baselineNearMisses > 0 && c.postFixNearMisses >= 0,
  );
  const avgDrop =
    measuredPairs.length > 0
      ? Math.round(
          measuredPairs.reduce(
            (sum, c) =>
              sum + ((c.baselineNearMisses - c.postFixNearMisses) / c.baselineNearMisses) * 100,
            0,
          ) / measuredPairs.length,
        )
      : 0;

  const featured = cases.slice(0, 4);

  return (
    <div className="w-full">
      {/* SECTION 1: Full-Height Hero with Animated Three.js 3D Road */}
      <section
        className="relative min-h-[calc(100svh-4rem)] sm:min-h-[calc(100svh-6.5rem)] flex flex-col justify-center border-b overflow-hidden"
        style={{ backgroundColor: 'var(--vl-bg)', borderColor: 'var(--vl-border)' }}
      >
        <ThreeRoadHero theme={theme} />

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-20 sm:py-28 text-center">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-4xl mx-auto space-y-6"
          >
            <p className="vl-kicker">{t.home.eyebrow}</p>

            <h1 className="vl-hero-headline text-vl-heading text-balance">
              <SplitWords text={t.tagline} delay={0.08} stagger={0.075} />
            </h1>

            <p className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading max-w-2xl mx-auto leading-snug text-balance">
              {t.home.heroTitle}
            </p>

            <p className="text-[16px] sm:text-[17px] text-vl-muted font-normal leading-relaxed max-w-2xl mx-auto">
              {t.home.heroSubtitle}
            </p>

            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3.5 pt-4">
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="vl-btn vl-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[52px] px-8 py-3 rounded-sm text-[15px] font-medium tracking-[0.02em] cursor-pointer"
              >
                <span>{t.home.primaryCta}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="vl-btn vl-btn-secondary w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[52px] px-7 py-3 rounded-sm text-[15px] font-medium tracking-[0.02em] cursor-pointer"
              >
                <Play className="w-4 h-4 text-vl-gold" />
                <span>Try the demo</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="vl-btn vl-btn-ghost w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[52px] px-7 py-3 rounded-sm text-[15px] font-medium tracking-[0.02em] cursor-pointer"
              >
                <span>{t.home.secondaryCta}</span>
              </button>
            </div>
          </motion.div>
        </div>

        {/* Subtle bottom scroll anchor line */}
        <div
          className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 pb-8 flex items-center justify-between text-[13px] text-vl-muted"
        >
          <span className="truncate">{t.tagline}</span>
          {hasDemo && (
            <span className="text-vl-gold font-medium whitespace-nowrap">{t.demoLabel}</span>
          )}
        </div>
      </section>

      {/* SECTION 2: The Problem (Full-Height Editorial Section with 2024 Counting Figures) */}
      <section
        className="min-h-[85svh] flex flex-col justify-center border-b"
        style={{ backgroundColor: 'var(--vl-surface)', borderColor: 'var(--vl-border)' }}
      >
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-20 sm:py-28 space-y-16">
          <Reveal className="max-w-3xl space-y-4">
            <p className="vl-kicker">The problem</p>
            <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-vl-heading leading-[1.08] text-balance">
              Most road deaths in India happen to people with no steel frame around them.
            </h2>
            <p className="text-[16px] sm:text-[17px] text-vl-muted font-normal leading-relaxed max-w-2xl">
              Repainting a line or patching a corner is not proof. Dangerous junctions stay risky until near-misses fall for two-wheeler riders and pedestrians.
            </p>
          </Reveal>

          {/* Large Counting Figures: 46.2% and 20.6% (2024) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            <Reveal delay={0.05}>
              <SpotlightCard className="vl-card rounded-sm p-8 sm:p-10 h-full">
                <div className="space-y-5">
                  <p className="vl-kicker">Road deaths · 2024</p>
                  <p className="font-mono text-5xl sm:text-6xl lg:text-7xl font-semibold text-vl-gold tabular-nums leading-none tracking-tight">
                    <CountUpNumber value={46.2} decimals={1} suffix="%" />
                  </p>
                  <div className="h-px w-full bg-vl-border overflow-hidden">
                    <motion.div
                      initial={reduce ? false : { scaleX: 0 }}
                      whileInView={{ scaleX: 0.462 }}
                      viewport={{ once: true, amount: 0.4 }}
                      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                      style={{ transformOrigin: 'left center', backgroundColor: 'var(--vl-gold-deco)' }}
                      className="h-full w-full"
                    />
                  </div>
                  <p className="text-[16px] text-vl-text font-medium">Two-wheeler riders</p>
                  <p className="text-[15px] text-vl-muted font-normal leading-relaxed">
                    Share of India&apos;s road fatalities in 2024 involving riders and pillions on motorcycles and scooters.
                  </p>
                </div>
              </SpotlightCard>
            </Reveal>

            <Reveal delay={0.14}>
              <SpotlightCard className="vl-card rounded-sm p-8 sm:p-10 h-full">
                <div className="space-y-5">
                  <p className="vl-kicker">Road deaths · 2024</p>
                  <p className="font-mono text-5xl sm:text-6xl lg:text-7xl font-semibold text-vl-emerald tabular-nums leading-none tracking-tight">
                    <CountUpNumber value={20.6} decimals={1} suffix="%" />
                  </p>
                  <div className="h-px w-full bg-vl-border overflow-hidden">
                    <motion.div
                      initial={reduce ? false : { scaleX: 0 }}
                      whileInView={{ scaleX: 0.206 }}
                      viewport={{ once: true, amount: 0.4 }}
                      transition={{ duration: 0.9, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                      style={{ transformOrigin: 'left center', backgroundColor: 'var(--vl-emerald)' }}
                      className="h-full w-full"
                    />
                  </div>
                  <p className="text-[16px] text-vl-text font-medium">Pedestrians</p>
                  <p className="text-[15px] text-vl-muted font-normal leading-relaxed">
                    Share of road fatalities in 2024 among people walking across intersections, bus stops, and unlit shoulders.
                  </p>
                </div>
              </SpotlightCard>
            </Reveal>
          </div>

          {/* Live Platform Proof Metric Strip */}
          <Reveal delay={0.18} className="pt-8 border-t border-vl-border">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 text-[13px] text-vl-muted">
              <span className="vl-kicker">{t.home.metricsTitle}</span>
              {hasDemo && <span className="text-vl-gold">{t.demoNoticeFull}</span>}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
              <MetricCell value={cases.length} label={t.home.metrics.totalSpots} />
              <MetricCell
                value={closedCount}
                label={t.home.metrics.provenClosed}
                colorVar="var(--vl-emerald)"
              />
              <MetricCell
                value={reopenedCount}
                label={t.home.metrics.reopened}
                colorVar="var(--vl-danger)"
              />
              <MetricCell
                value={avgDrop}
                suffix="%"
                label={t.home.metrics.avgDrop}
                colorVar="var(--vl-gold)"
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* SECTION 3: The 5-Step Flow (Revealed Step by Step on Scroll) */}
      <section
        className="min-h-[85svh] flex flex-col justify-center border-b"
        style={{ backgroundColor: 'var(--vl-bg)', borderColor: 'var(--vl-border)' }}
      >
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-20 sm:py-28 space-y-14">
          <Reveal className="max-w-3xl space-y-4">
            <p className="vl-kicker">The verification method</p>
            <h2 className="font-display text-4xl sm:text-5xl font-semibold text-vl-heading text-balance">
              {t.home.flowTitle}
            </h2>
            <p className="text-[16px] sm:text-[17px] text-vl-muted font-normal leading-relaxed max-w-2xl">
              {t.home.flowSubtitle}
            </p>
          </Reveal>

          <div ref={flowRef} className="relative pl-6 sm:pl-9">
            {/* Background hairline track + scroll-drawing gold line */}
            <div
              aria-hidden="true"
              className="no-print absolute left-0 top-0 bottom-0 w-px bg-vl-border"
            >
              <motion.div
                className="w-[1.5px] -ml-[0.25px] h-full origin-top will-change-transform"
                style={{
                  backgroundColor: 'var(--vl-gold-deco)',
                  scaleY: reduce ? 1 : flowScaleY,
                }}
              />
            </div>

            <ol className="divide-y divide-vl-border border-y border-vl-border">
              {t.home.steps.map((step, idx) => {
                const Icon = STEP_ICONS[idx];
                const isVerdict = idx === 4;
                return (
                  <motion.li
                    key={step.num}
                    initial={reduce ? false : { opacity: 0, y: 22 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={{
                      duration: 0.55,
                      delay: idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="py-7 sm:py-9 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-start"
                  >
                    <div className="md:col-span-2 flex items-center gap-4">
                      <span
                        className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums leading-none"
                        style={{ color: isVerdict ? 'var(--vl-emerald)' : 'var(--vl-gold)' }}
                      >
                        {step.num}
                      </span>
                    </div>
                    <div className="md:col-span-4 flex items-center gap-3">
                      <span
                        className="w-9 h-9 rounded-sm border flex items-center justify-center shrink-0"
                        style={{
                          borderColor: isVerdict ? 'var(--vl-emerald)' : 'var(--vl-border-strong)',
                          color: isVerdict ? 'var(--vl-emerald)' : 'var(--vl-gold)',
                          backgroundColor: isVerdict ? 'var(--vl-emerald-soft)' : 'var(--vl-gold-soft)',
                        }}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <h3 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
                        {step.title}
                      </h3>
                    </div>
                    <p className="md:col-span-6 text-[16px] text-vl-muted font-normal leading-relaxed">
                      {step.desc}
                    </p>
                  </motion.li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* SECTION 4: Who It Helps — Citizens, Measurers, Officers */}
      <section
        className="min-h-[82svh] flex flex-col justify-center border-b"
        style={{ backgroundColor: 'var(--vl-surface)', borderColor: 'var(--vl-border)' }}
      >
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-20 sm:py-28 space-y-14">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-4">
              <p className="vl-kicker">Who it helps</p>
              <h2 className="font-display text-4xl sm:text-5xl font-semibold text-vl-heading text-balance">
                Built for everyone accountable for a safer street.
              </h2>
            </div>
            <Users className="w-7 h-7 text-vl-gold shrink-0 hidden md:block" aria-hidden="true" />
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {AUDIENCE_CARDS.map((item, idx) => (
              <Reveal key={item.role} delay={idx * 0.08} className="h-full">
                <TiltCard className="vl-card rounded-sm p-8 flex flex-col h-full justify-between space-y-8">
                  <div className="space-y-4">
                    <p className="vl-kicker">{item.index}</p>
                    <h3 className="font-display text-3xl font-semibold text-vl-heading">
                      {item.role}
                    </h3>
                    <p className="text-[16px] text-vl-muted font-normal leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                  <div className="pt-5 border-t border-vl-border">
                    <button
                      type="button"
                      onClick={() => onNavigate(item.route)}
                      className="vl-btn inline-flex items-center gap-2 text-[14px] font-medium text-vl-gold hover:underline cursor-pointer"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </TiltCard>
              </Reveal>
            ))}
          </div>

          {/* Featured Recorded Spots (Preserves existing Home data seamlessly) */}
          <div className="pt-10 border-t border-vl-border space-y-8">
            <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="vl-kicker">{t.demoLabel}</p>
                <h3 className="font-display text-3xl sm:text-4xl font-semibold text-vl-heading">
                  {t.home.recentTitle}
                </h3>
                <p className="text-[15px] text-vl-muted font-normal">{t.home.recentSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="vl-btn inline-flex items-center gap-1.5 min-h-[44px] text-[14px] font-medium text-vl-gold hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
              >
                <span>{t.home.viewAllMap}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </Reveal>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                  <CaseCardSkeleton key={i} />
                ))}
              </div>
            ) : featured.length === 0 ? (
              <div className="vl-card rounded-sm p-10 text-center space-y-4">
                <ShieldAlert className="w-7 h-7 text-vl-gold mx-auto" />
                <div className="space-y-1">
                  <h4 className="font-display text-2xl font-semibold text-vl-heading">
                    {t.home.emptyTitle}
                  </h4>
                  <p className="text-[15px] text-vl-muted">{t.home.emptyBody}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="vl-btn vl-btn-primary inline-flex items-center justify-center min-h-[46px] px-6 py-2.5 rounded-sm text-sm font-medium cursor-pointer"
                >
                  {t.home.primaryCta}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {featured.map((item, idx) => {
                  const drop =
                    item.baselineNearMisses > 0 && item.postFixNearMisses >= 0
                      ? Math.round(
                          ((item.baselineNearMisses - item.postFixNearMisses) /
                            item.baselineNearMisses) *
                            100,
                        )
                      : null;
                  return (
                    <Reveal key={item.id} delay={idx * 0.05} className="h-full">
                      <TiltCard
                        as="button"
                        onClick={() => onNavigate('case', item.id)}
                        className="group vl-card text-left flex flex-col w-full h-full rounded-sm cursor-pointer"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-vl-surface-2">
                          {item.photoUrl || item.photoDataUrl ? (
                            <img
                              src={item.photoUrl || item.photoDataUrl}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-vl-gold">
                              <MapPin className="w-7 h-7" />
                            </div>
                          )}
                        </div>
                        <div className="p-5 flex-1 flex flex-col gap-2.5">
                          <div className="flex items-center justify-between gap-2 text-[13px] text-vl-muted">
                            <span className="font-mono tabular-nums truncate">{item.caseCode}</span>
                            {item.isDemo && (
                              <span className="text-vl-gold font-medium whitespace-nowrap">
                                {t.demoLabel}
                              </span>
                            )}
                          </div>
                          <h4 className="font-display text-xl font-semibold text-vl-heading leading-snug line-clamp-2">
                            {item.title}
                          </h4>
                          <p className="text-[13px] text-vl-muted truncate">
                            {item.city} · {t.hazards[item.hazardType]}
                          </p>
                          <div className="mt-auto pt-3 border-t border-vl-border flex items-center justify-between gap-2">
                            <StatusIndicator status={item.status} label={t.statuses[item.status]} />
                            {drop !== null && (
                              <span className="text-[13px] font-mono font-semibold tabular-nums text-vl-emerald whitespace-nowrap">
                                -{drop}%
                              </span>
                            )}
                          </div>
                        </div>
                      </TiltCard>
                    </Reveal>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 5: Privacy and Security */}
      <section
        className="min-h-[80svh] flex flex-col justify-center border-b"
        style={{ backgroundColor: 'var(--vl-bg)', borderColor: 'var(--vl-border)' }}
      >
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-20 sm:py-28 space-y-14">
          <Reveal className="max-w-3xl space-y-4">
            <p className="vl-kicker">Privacy & security</p>
            <h2 className="font-display text-4xl sm:text-5xl font-semibold text-vl-heading text-balance">
              Built to protect riders, reporters, and the evidence trail.
            </h2>
            <p className="text-[16px] sm:text-[17px] text-vl-muted font-normal leading-relaxed max-w-2xl">
              Strict role separation, deny-by-default database rules, and tamper-evident chains keep every public case trustworthy without exposing personal identity.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 lg:gap-8">
            {PRIVACY_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <Reveal key={pillar.title} delay={idx * 0.06}>
                  <SpotlightCard className="vl-card rounded-sm p-8 h-full">
                    <div className="space-y-4">
                      <span
                        className="w-10 h-10 rounded-sm border flex items-center justify-center"
                        style={{
                          borderColor: 'var(--vl-emerald)',
                          color: 'var(--vl-emerald)',
                          backgroundColor: 'var(--vl-emerald-soft)',
                        }}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <h3 className="font-display text-2xl sm:text-3xl font-semibold text-vl-heading">
                        {pillar.title}
                      </h3>
                      <p className="text-[16px] text-vl-muted font-normal leading-relaxed">
                        {pillar.body}
                      </p>
                    </div>
                  </SpotlightCard>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 6: Closing Call to Action */}
      <section
        className="min-h-[62svh] flex flex-col justify-center"
        style={{ backgroundColor: 'var(--vl-surface)' }}
      >
        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-24 sm:py-32 text-center space-y-8">
          <Reveal className="space-y-6">
            <p className="vl-kicker">{t.tagline}</p>
            <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-vl-heading leading-[1.08] text-balance">
              {t.home.ruleCalloutTitle}
            </h2>
            <p className="text-[16px] sm:text-[17px] text-vl-muted font-normal leading-relaxed max-w-2xl mx-auto">
              {t.home.ruleCalloutBody}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-3">
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="vl-btn vl-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[52px] px-8 py-3 rounded-sm text-[15px] font-medium cursor-pointer"
              >
                <span>{t.home.primaryCta}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="vl-btn vl-btn-secondary w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[52px] px-8 py-3 rounded-sm text-[15px] font-medium cursor-pointer"
              >
                <span>{t.controls.openMap}</span>
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      <JudgeDemoModal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        onOpenCase={(caseId) => onNavigate('case', caseId)}
      />
    </div>
  );
}

function MetricCell({
  value,
  suffix = '',
  label,
  colorVar = 'var(--vl-text)',
}: {
  value: number;
  suffix?: string;
  label: string;
  colorVar?: string;
}) {
  return (
    <div className="vl-stat-box rounded-sm p-5 space-y-1.5 min-w-0">
      <p
        className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums leading-none tracking-tight"
        style={{ color: colorVar }}
      >
        <CountUpNumber value={value} suffix={suffix} />
      </p>
      <p className="text-[14px] text-vl-muted">{label}</p>
    </div>
  );
}
