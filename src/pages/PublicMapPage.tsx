import { useMemo, useState } from 'react';
import { ArrowRight, List, Map as MapIcon, RotateCcw, Search, X } from 'lucide-react';
import { PublicCasesMap } from '../components/LeafletMap';
import { MapListSkeleton } from '../components/Skeletons';
import { StatusIndicator } from '../components/StatusIndicator';
import type { Translations } from '../i18n/translations';
import { INDIA_CENTER, INDIA_CITY_PRESETS } from '../lib/geo';
import {
  ALL_HAZARDS,
  ALL_STATUSES,
  STATUS_STYLES,
  type CaseStatus,
  type HazardType,
  type PageRoute,
  type RoadCase,
} from '../types/verilane';

interface PublicMapPageProps {
  cases: RoadCase[];
  loading: boolean;
  onNavigate: (route: PageRoute, caseId?: string) => void;
  t: Translations;
}

export function PublicMapPage({ cases, loading, onNavigate, t }: PublicMapPageProps) {
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'all'>('all');
  const [hazardFilter, setHazardFilter] = useState<HazardType | 'all'>('all');
  const [queryText, setQueryText] = useState('');
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');
  const [selectedCase, setSelectedCase] = useState<RoadCase | null>(null);
  const [flyTarget, setFlyTarget] = useState<{
    center: [number, number];
    zoom: number;
    nonce: number;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return cases.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (hazardFilter !== 'all' && c.hazardType !== hazardFilter) return false;
      if (q) {
        const hay = `${c.caseCode} ${c.title} ${c.city} ${c.area}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cases, statusFilter, hazardFilter, queryText]);

  const handleSelectCase = (item: RoadCase) => {
    setSelectedCase(item);
    setFlyTarget({ center: [item.lat, item.lng], zoom: 15, nonce: Date.now() });
  };

  const handleReset = () => {
    setStatusFilter('all');
    setHazardFilter('all');
    setQueryText('');
    setSelectedCase(null);
    setFlyTarget({ center: INDIA_CENTER, zoom: 5, nonce: Date.now() });
  };

  return (
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-vl-border">
        <div className="space-y-2">
          <p className="vl-kicker">Public record</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-vl-heading leading-tight">
            {t.map.pageTitle}
          </h1>
          <p className="text-[16px] text-vl-muted font-normal">{t.map.pageSubtitle}</p>
        </div>

        {/* Mobile Map / List Toggle */}
        <div className="flex md:hidden items-center gap-1 p-1 rounded-sm border border-vl-border bg-vl-surface self-start">
          <button
            type="button"
            onClick={() => setMobileView('map')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 rounded-sm text-[13px] font-medium cursor-pointer transition-colors ${
              mobileView === 'map' ? 'vl-btn-primary' : 'text-vl-muted'
            }`}
          >
            <MapIcon className="w-4 h-4" />
            <span>{t.map.mapToggle}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 rounded-sm text-[13px] font-medium cursor-pointer transition-colors ${
              mobileView === 'list' ? 'vl-btn-primary' : 'text-vl-muted'
            }`}
          >
            <List className="w-4 h-4" />
            <span>{t.map.listToggle}</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="vl-card rounded-sm p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5 relative min-w-0">
            <Search
              className="w-4 h-4 text-vl-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={t.map.searchPlaceholder}
              className="vl-input w-full min-w-0 min-h-[44px] pl-10 pr-3.5 py-2 rounded-sm text-[15px]"
            />
          </div>
          <div className="sm:col-span-4 min-w-0">
            <select
              aria-label={t.map.allHazards}
              value={hazardFilter}
              onChange={(e) => setHazardFilter(e.target.value as HazardType | 'all')}
              className="vl-input w-full min-w-0 min-h-[44px] px-3 py-2 rounded-sm text-[15px]"
            >
              <option value="all">{t.map.allHazards}</option>
              {ALL_HAZARDS.map((h) => (
                <option key={h} value={h}>
                  {t.hazards[h]}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3 min-w-0">
            <select
              aria-label={t.map.cityJump}
              defaultValue=""
              onChange={(e) => {
                const preset = INDIA_CITY_PRESETS.find((c) => c.name === e.target.value);
                if (preset) {
                  setFlyTarget({ center: [preset.lat, preset.lng], zoom: 12, nonce: Date.now() });
                }
              }}
              className="vl-input w-full min-w-0 min-h-[44px] px-3 py-2 rounded-sm text-[15px]"
            >
              <option value="">{t.map.cityJump}</option>
              {INDIA_CITY_PRESETS.map((preset) => (
                <option key={preset.name} value={preset.name}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status filter controls */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-sm text-[13px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'vl-btn-primary'
                : 'border-vl-border text-vl-muted hover:text-vl-text hover:border-vl-border-strong'
            }`}
          >
            {t.map.filterAll}
          </button>
          {ALL_STATUSES.map((s) => {
            const active = statusFilter === s;
            const style = STATUS_STYLES[s];
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-sm text-[13px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? `${style.softBgClass} ${style.borderClass} ${style.textClass}`
                    : 'border-vl-border text-vl-muted hover:text-vl-text hover:border-vl-border-strong'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: style.dotColor }}
                />
                <span>{t.statuses[s]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split View: List + Map */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
        <aside
          className={`md:col-span-4 vl-card rounded-sm flex flex-col overflow-hidden max-h-[600px] ${
            mobileView === 'list' ? 'block' : 'hidden md:flex'
          }`}
        >
          <div className="px-4 py-3.5 border-b border-vl-border bg-vl-panel flex items-center justify-between text-[13px] text-vl-muted">
            <span className="font-medium tabular-nums">
              {filtered.length} {t.map.spotsShown}
            </span>
            {(statusFilter !== 'all' || hazardFilter !== 'all' || queryText) && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-vl-gold font-medium hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.map.resetFilters}</span>
              </button>
            )}
          </div>

          {loading ? (
            <MapListSkeleton />
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center space-y-3 my-auto">
              <p className="font-display text-2xl font-semibold text-vl-heading">{t.map.emptyTitle}</p>
              <p className="text-[14px] text-vl-muted">{t.map.emptyBody}</p>
              <button
                type="button"
                onClick={handleReset}
                className="vl-btn vl-btn-primary inline-flex items-center justify-center min-h-[42px] px-5 py-2 rounded-sm text-[13px] font-medium cursor-pointer"
              >
                {t.map.resetFilters}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-vl-border overflow-y-auto flex-1">
              {filtered.map((item) => {
                const active = selectedCase?.id === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectCase(item);
                        if (window.innerWidth < 768) {
                          onNavigate('case', item.id);
                        }
                      }}
                      className="w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--vl-gold-soft)' : 'transparent',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-[13px] text-vl-muted">
                        <span className="font-mono tabular-nums">{item.caseCode}</span>
                        {item.isDemo && (
                          <span className="text-vl-gold font-medium">{t.demoLabel}</span>
                        )}
                      </div>
                      <p className="font-display text-xl font-semibold text-vl-heading leading-snug">
                        {item.title}
                      </p>
                      <p className="text-[13px] text-vl-muted truncate">
                        {item.city} · {item.area}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <StatusIndicator status={item.status} label={t.statuses[item.status]} />
                        {item.baselineNearMisses > 0 && (
                          <span className="text-[13px] text-vl-muted tabular-nums font-mono">
                            {item.baselineNearMisses}
                            {item.postFixNearMisses >= 0 ? ` → ${item.postFixNearMisses}` : ''}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Leaflet Map Panel */}
        <div
          className={`md:col-span-8 relative rounded-sm overflow-hidden border border-vl-border bg-vl-surface-2 min-h-[440px] sm:min-h-[560px] ${
            mobileView === 'map' ? 'block' : 'hidden md:block'
          }`}
        >
          <PublicCasesMap
            center={INDIA_CENTER}
            zoom={5}
            cases={filtered}
            selectedCaseId={selectedCase?.id}
            onSelectCase={handleSelectCase}
            statusLabels={t.statuses}
            flyTarget={flyTarget}
            className="h-[460px] sm:h-[600px] w-full"
          />

          {selectedCase && (
            <div className="vl-card-elevated absolute left-4 right-4 bottom-4 z-[400] max-w-md rounded-sm p-5 animate-vl-enter">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-[13px] text-vl-muted">
                    <span className="font-mono tabular-nums">{selectedCase.caseCode}</span>
                    {selectedCase.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-vl-gold font-medium">{t.demoLabel}</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-vl-heading leading-snug">
                    {selectedCase.title}
                  </h2>
                  <p className="text-[13px] text-vl-muted truncate">
                    {selectedCase.city} · {t.hazards[selectedCase.hazardType]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCase(null)}
                  aria-label={t.controls.close}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-sm text-vl-muted hover:text-vl-text cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-4 pt-3 border-t border-vl-border flex items-center justify-between gap-3">
                <StatusIndicator
                  status={selectedCase.status}
                  label={t.statuses[selectedCase.status]}
                  bordered
                />
                <button
                  type="button"
                  onClick={() => onNavigate('case', selectedCase.id)}
                  className="vl-btn vl-btn-primary inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-sm text-[13px] font-medium whitespace-nowrap cursor-pointer"
                >
                  <span>{t.controls.viewCase}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
