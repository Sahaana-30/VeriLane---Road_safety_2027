import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  LocateFixed,
  Lock,
  LogIn,
  Trash2,
} from 'lucide-react';
import { PinPickerMap } from '../components/LeafletMap';
import { StatusIndicator } from '../components/StatusIndicator';
import type { Translations } from '../i18n/translations';
import { validateReportOnServer } from '../lib/api';
import { createCaseReport } from '../lib/firebase';
import { distanceMeters, formatCoords, INDIA_CITY_PRESETS } from '../lib/geo';
import {
  compressAndStripImage,
  formatBytes,
  type ProcessedImageResult,
} from '../lib/imageUtils';
import {
  ALL_HAZARDS,
  ALL_ROAD_USERS,
  FIELD_LIMITS,
  type HazardType,
  type PageRoute,
  type RoadCase,
  type RoadUser,
} from '../types/verilane';

interface ReportPageProps {
  existingCases: RoadCase[];
  user: User | null;
  onSignIn: () => Promise<void>;
  onCaseCreated: (created: RoadCase) => void;
  onNavigate: (route: PageRoute, caseId?: string) => void;
  t: Translations;
}

export function ReportPage({
  existingCases,
  user,
  onSignIn,
  onCaseCreated,
  onNavigate,
  t,
}: ReportPageProps) {
  const defaultCity = INDIA_CITY_PRESETS[0];
  const [pin, setPin] = useState<{ lat: number; lng: number }>({
    lat: defaultCity.lat,
    lng: defaultCity.lng,
  });
  const [flyTarget, setFlyTarget] = useState<{
    center: [number, number];
    zoom: number;
    nonce: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'ready' | 'denied'>('idle');

  const [city, setCity] = useState(defaultCity.name);
  const [area, setArea] = useState('');
  const [title, setTitle] = useState('');
  const [hazardType, setHazardType] = useState<HazardType>('pothole');
  const [roadUsers, setRoadUsers] = useState<RoadUser[]>(['two_wheelers']);
  const [description, setDescription] = useState('');

  const [photo, setPhoto] = useState<ProcessedImageResult | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [ackDuplicate, setAckDuplicate] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedCase, setSubmittedCase] = useState<RoadCase | null>(null);
  const [photoSkippedNote, setPhotoSkippedNote] = useState(false);

  // Live 50-meter duplicate detection against all existing cases
  const nearbyDuplicate = useMemo(() => {
    let closest: { item: RoadCase; meters: number } | null = null;
    for (const item of existingCases) {
      const m = distanceMeters(pin.lat, pin.lng, item.lat, item.lng);
      if (m <= 50 && (!closest || m < closest.meters)) {
        closest = { item, meters: m };
      }
    }
    return closest;
  }, [existingCases, pin.lat, pin.lng]);

  const handlePinChange = (lat: number, lng: number) => {
    setPin({ lat, lng });
    setAckDuplicate(false);
    setGpsStatus('ready');
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    setLocating(true);
    setGpsStatus('idle');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        setPin({ lat: nextLat, lng: nextLng });
        setFlyTarget({ center: [nextLat, nextLng], zoom: 16, nonce: Date.now() });
        setGpsStatus('ready');
        setLocating(false);
      },
      () => {
        setGpsStatus('denied');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 },
    );
  };

  const handleCityPreset = (presetName: string) => {
    const preset = INDIA_CITY_PRESETS.find((p) => p.name === presetName);
    if (!preset) return;
    setCity(preset.name);
    setPin({ lat: preset.lat, lng: preset.lng });
    setFlyTarget({ center: [preset.lat, preset.lng], zoom: 13, nonce: Date.now() });
    setAckDuplicate(false);
  };

  const toggleRoadUser = (u: RoadUser) => {
    setRoadUsers((prev) =>
      prev.includes(u) ? prev.filter((item) => item !== u) : [...prev, u],
    );
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setPhotoError('');
    try {
      const processed = await compressAndStripImage(file);
      setPhoto(processed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Failed to process photo.');
      setPhoto(null);
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (title.trim().length < FIELD_LIMITS.titleMin) {
      setFormError(t.report.validationTitle);
      return;
    }
    if (city.trim().length < FIELD_LIMITS.cityMin || area.trim().length < FIELD_LIMITS.areaMin) {
      setFormError(t.report.validationPlace);
      return;
    }
    if (roadUsers.length === 0) {
      setFormError(t.report.validationUsers);
      return;
    }
    if (description.trim().length < FIELD_LIMITS.descriptionMin) {
      setFormError(t.report.validationDesc);
      return;
    }
    if (nearbyDuplicate && !ackDuplicate) {
      setFormError(t.report.duplicateTitle);
      return;
    }
    if (!user) {
      setFormError(t.report.signInNotice);
      return;
    }

    setSubmitting(true);
    try {
      await validateReportOnServer({
        title,
        description,
        hazardType,
        roadUsers,
        lat: pin.lat,
        lng: pin.lng,
        city,
        area,
        photoDataUrl: photo?.dataUrl || '',
      });
      const { roadCase: created, photoSkipped } = await createCaseReport({
        title,
        description,
        hazardType,
        roadUsers,
        lat: pin.lat,
        lng: pin.lng,
        city,
        area,
        photoDataUrl: photo?.dataUrl || '',
      });
      setPhotoSkippedNote(Boolean(photoSkipped));
      onCaseCreated(created);
      setSubmittedCase(created);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save report.';
      setFormError(message === 'SIGN_IN_REQUIRED' ? t.report.signInNotice : message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedCase) {
    return (
      <div className="max-w-2xl mx-auto px-5 sm:px-6 py-14 sm:py-20">
        <div className="vl-card vl-card-elevated rounded-sm p-8 sm:p-10 text-center space-y-6">
          <div className="w-14 h-14 mx-auto rounded-full bg-vl-emerald-soft text-vl-emerald border border-vl-border flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="space-y-2.5">
            <p className="vl-kicker font-mono tabular-nums">{submittedCase.caseCode}</p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-vl-heading leading-tight">
              {t.report.successTitle}
            </h1>
            <p className="text-base text-vl-muted max-w-md mx-auto leading-relaxed">
              {t.report.successBody}
            </p>
            {photoSkippedNote && (
              <p className="text-sm text-vl-gold max-w-md mx-auto pt-1">
                Photo storage is unavailable right now, so this report was saved without a photo.
              </p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('case', submittedCase.id)}
              className="vl-btn vl-btn-primary min-h-[48px] px-7 cursor-pointer"
            >
              {t.report.viewSubmittedCase}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="vl-btn vl-btn-secondary min-h-[48px] px-7 cursor-pointer"
            >
              {t.controls.openMap}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-6 lg:px-8 py-10 sm:py-14">
      <header className="space-y-3 border-b border-vl-border pb-8 mb-10">
        <p className="vl-kicker">01 · Citizen Intake</p>
        <h1 className="font-display text-3xl sm:text-5xl font-semibold text-vl-heading leading-[1.08] tracking-[-0.01em]">
          {t.report.pageTitle}
        </h1>
        <p className="text-base text-vl-muted max-w-2xl leading-relaxed">
          {t.report.pageSubtitle}
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Step 1: Location & 50m Duplicate Detection */}
        <section className="vl-card rounded-sm p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-vl-border pb-4">
            <h2 className="font-display text-2xl font-semibold text-vl-heading">
              {t.report.locationSection}
            </h2>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={locating}
              className="vl-btn vl-btn-secondary inline-flex items-center justify-center gap-2 min-h-[44px] px-5 disabled:opacity-60 cursor-pointer"
            >
              <LocateFixed className="w-4 h-4 text-vl-gold" />
              <span>{locating ? t.report.locating : t.report.useGps}</span>
            </button>
          </div>

          {/* Quick City Jump buttons */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {INDIA_CITY_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => handleCityPreset(preset.name)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-sm text-[13px] font-medium tracking-[0.04em] uppercase whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  city === preset.name
                    ? 'bg-vl-gold-soft text-vl-gold border-vl-gold'
                    : 'border-vl-border text-vl-muted hover:text-vl-text hover:border-vl-border-strong'
                }`}
              >
                {preset.name}
              </button>
            ))}
          </div>

          <div className="rounded-sm overflow-hidden border border-vl-border">
            <PinPickerMap
              center={[pin.lat, pin.lng]}
              zoom={14}
              pin={pin}
              onPinChange={handlePinChange}
              flyTarget={flyTarget}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-vl-muted">
            <span>{t.report.pinHint}</span>
            <span className="font-mono text-[13px] tabular-nums font-medium text-vl-text">
              {formatCoords(pin.lat, pin.lng)}
            </span>
          </div>

          {gpsStatus === 'denied' && (
            <p className="text-sm text-vl-gold">{t.report.gpsDenied}</p>
          )}
          {gpsStatus === 'ready' && (
            <p className="text-sm text-vl-emerald">{t.report.gpsReady}</p>
          )}

          {/* Live Duplicate Warning within 50m */}
          {nearbyDuplicate && (
            <div
              role="alert"
              className="rounded-sm border border-vl-gold bg-vl-gold-soft p-5 space-y-4"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-vl-gold shrink-0 mt-0.5" />
                <div className="space-y-1.5 min-w-0">
                  <p className="text-sm font-semibold text-vl-text">
                    {t.report.duplicateTitle} ({nearbyDuplicate.meters} m)
                  </p>
                  <p className="text-sm text-vl-muted leading-relaxed">
                    {t.report.duplicateBody}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-2 text-[13px] text-vl-text">
                    <span className="font-mono font-semibold">{nearbyDuplicate.item.caseCode}</span>
                    <span aria-hidden="true" className="text-vl-muted">·</span>
                    <span className="font-medium truncate">{nearbyDuplicate.item.title}</span>
                    <span aria-hidden="true" className="text-vl-muted">·</span>
                    <StatusIndicator
                      status={nearbyDuplicate.item.status}
                      label={t.statuses[nearbyDuplicate.item.status]}
                    />
                  </div>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('case', nearbyDuplicate.item.id)}
                  className="vl-btn vl-btn-primary min-h-[44px] px-5 rounded-sm text-[13px] cursor-pointer"
                >
                  {t.report.duplicateViewBtn}
                </button>
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-vl-text cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={ackDuplicate}
                    onChange={(e) => setAckDuplicate(e.target.checked)}
                    className="w-4 h-4 accent-[var(--vl-gold)]"
                  />
                  <span>{t.report.duplicateAck}</span>
                </label>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
            <div className="space-y-2 min-w-0">
              <label
                htmlFor="vl-city"
                className="block text-[13px] uppercase tracking-[0.12em] font-medium text-vl-muted"
              >
                {t.report.cityLabel}
              </label>
              <input
                id="vl-city"
                type="text"
                value={city}
                maxLength={FIELD_LIMITS.cityMax}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t.report.cityPlaceholder}
                className="vl-input w-full min-w-0 min-h-[44px] px-3.5 py-2 rounded-sm text-[15px]"
              />
            </div>
            <div className="space-y-2 min-w-0">
              <label
                htmlFor="vl-area"
                className="block text-[13px] uppercase tracking-[0.12em] font-medium text-vl-muted"
              >
                {t.report.areaLabel}
              </label>
              <input
                id="vl-area"
                type="text"
                value={area}
                maxLength={FIELD_LIMITS.areaMax}
                onChange={(e) => setArea(e.target.value)}
                placeholder={t.report.areaPlaceholder}
                className="vl-input w-full min-w-0 min-h-[44px] px-3.5 py-2 rounded-sm text-[15px]"
              />
            </div>
          </div>
        </section>

        {/* Step 2: Hazard Details */}
        <section className="vl-card rounded-sm p-5 sm:p-8 space-y-6">
          <h2 className="font-display text-2xl font-semibold text-vl-heading border-b border-vl-border pb-4">
            {t.report.detailsSection}
          </h2>

          <div className="space-y-2">
            <label
              htmlFor="vl-title"
              className="block text-[13px] uppercase tracking-[0.12em] font-medium text-vl-muted"
            >
              {t.report.titleLabel}
            </label>
            <input
              id="vl-title"
              type="text"
              value={title}
              maxLength={FIELD_LIMITS.titleMax}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.report.titlePlaceholder}
              className="vl-input w-full min-w-0 min-h-[44px] px-3.5 py-2 rounded-sm text-[15px]"
            />
          </div>

          <div className="space-y-2.5">
            <p className="text-[13px] uppercase tracking-[0.12em] font-medium text-vl-muted">
              {t.report.hazardLabel}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ALL_HAZARDS.map((h) => {
                const selected = hazardType === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHazardType(h)}
                    className={`min-h-[48px] px-4 py-2.5 rounded-sm border text-left text-sm transition-colors cursor-pointer ${
                      selected
                        ? 'bg-vl-gold-soft text-vl-text border-vl-gold font-medium'
                        : 'bg-vl-surface border-vl-border text-vl-muted hover:text-vl-text hover:border-vl-border-strong'
                    }`}
                  >
                    {t.hazards[h]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-[13px] uppercase tracking-[0.12em] font-medium text-vl-muted">
              {t.report.roadUserLabel}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ALL_ROAD_USERS.map((u) => {
                const selected = roadUsers.includes(u);
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => toggleRoadUser(u)}
                    className={`min-h-[48px] px-3 py-2 rounded-sm border text-center text-sm transition-colors cursor-pointer ${
                      selected
                        ? 'bg-vl-gold-soft border-vl-gold text-vl-gold font-medium'
                        : 'bg-vl-surface border-vl-border text-vl-muted hover:text-vl-text hover:border-vl-border-strong'
                    }`}
                  >
                    {t.roadUsers[u]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="vl-desc"
                className="block text-[13px] uppercase tracking-[0.12em] font-medium text-vl-muted"
              >
                {t.report.descriptionLabel}
              </label>
              <span className="font-mono text-[13px] text-vl-muted tabular-nums">
                {description.length}/{FIELD_LIMITS.descriptionMax}
              </span>
            </div>
            <textarea
              id="vl-desc"
              rows={4}
              value={description}
              maxLength={FIELD_LIMITS.descriptionMax}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.report.descriptionPlaceholder}
              className="vl-input w-full min-w-0 px-3.5 py-2.5 rounded-sm text-[15px] leading-relaxed"
            />
          </div>
        </section>

        {/* Step 3: Optional Photo with EXIF/GPS Stripping */}
        <section className="vl-card rounded-sm p-5 sm:p-8 space-y-5">
          <div className="space-y-1.5 border-b border-vl-border pb-4">
            <h2 className="font-display text-2xl font-semibold text-vl-heading">
              {t.report.photoSection}
            </h2>
            <p className="text-sm text-vl-muted leading-relaxed">
              {t.report.photoHint}
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoChange}
            className="sr-only"
            id="vl-photo-input"
          />

          {photo ? (
            <div className="space-y-4">
              <div className="relative rounded-sm overflow-hidden border border-vl-border max-h-72 bg-vl-surface-2">
                <img
                  src={photo.dataUrl}
                  alt="Compressed hazard photo preview"
                  className="w-full max-h-72 object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="flex flex-wrap items-center gap-2 text-vl-emerald font-medium">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>{t.report.metadataRemoved}</span>
                  <span aria-hidden="true" className="text-vl-muted">·</span>
                  <span className="text-vl-muted font-mono text-[13px] tabular-nums">
                    {t.report.compressedSummary} {formatBytes(photo.originalBytes)} →{' '}
                    {formatBytes(photo.compressedBytes)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className="vl-btn vl-btn-ghost inline-flex items-center gap-1.5 min-h-[40px] px-3.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t.report.removePhoto}</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={photoBusy}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[104px] rounded-sm border border-dashed border-vl-border-strong bg-vl-surface-2 hover:border-vl-gold flex flex-col items-center justify-center gap-2 text-sm font-medium text-vl-text transition-colors cursor-pointer"
            >
              <Camera className="w-5 h-5 text-vl-gold" />
              <span>{photoBusy ? t.report.processingPhoto : t.report.choosePhoto}</span>
            </button>
          )}

          {photoError && (
            <p className="text-sm text-vl-danger">{photoError}</p>
          )}
        </section>

        {/* Auth Notice & Submit */}
        <section className="space-y-4">
          {!user && (
            <div className="vl-card rounded-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-vl-muted leading-relaxed">
                {t.report.signInNotice}
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="vl-btn vl-btn-secondary inline-flex items-center justify-center gap-2 min-h-[44px] px-5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-vl-gold" />
                <span>{t.report.signInAndSubmit}</span>
              </button>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="rounded-sm border border-vl-danger bg-vl-danger-soft px-4 py-3 text-sm text-vl-danger"
            >
              {formError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="vl-btn vl-btn-ghost min-h-[48px] px-6 cursor-pointer"
            >
              {t.controls.back}
            </button>
            <button
              type="submit"
              disabled={submitting || !user}
              className="vl-btn vl-btn-primary min-h-[48px] px-8 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? t.report.submitting : t.report.submitBtn}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
