import { useState } from 'react';
import { ClipboardCheck, Download } from 'lucide-react';
import {
  buildAccuracyCheckCsv,
  compareCounts,
  formatPercentDiff,
  formatSignedDiff,
  type CameraAngleCondition,
  type LightingCondition,
  type TrafficDensityCondition,
  type VideoConditions,
  type WeatherCondition,
} from '../lib/accuracy';
import type { TimeOfDay } from '../types/verilane';

interface AccuracyCheckPanelProps {
  caseCode: string;
  city: string;
  isDemo: boolean;
  phase: 'baseline' | 'postfix';
  timeOfDay: TimeOfDay;
  detectedCrossings: number;
  detectedSerious: number;
}

export function AccuracyCheckPanel({
  caseCode,
  city,
  isDemo,
  phase,
  timeOfDay,
  detectedCrossings,
  detectedSerious,
}: AccuracyCheckPanelProps) {
  const [manualCrossings, setManualCrossings] = useState('');
  const [manualSerious, setManualSerious] = useState('');
  const [conditions, setConditions] = useState<VideoConditions>({
    lighting: 'daylight',
    cameraAngle: 'elevated',
    trafficDensity: 'moderate',
    weather: 'clear',
    note: '',
  });
  const [exportMsg, setExportMsg] = useState('');

  const crossingsCmp = compareCounts(detectedCrossings, manualCrossings);
  const seriousCmp = compareCounts(detectedSerious, manualSerious);
  const hasAnyManual = crossingsCmp.manual !== null || seriousCmp.manual !== null;

  const handleExport = () => {
    const csv = buildAccuracyCheckCsv({
      caseCode,
      city,
      isDemo,
      phase,
      timeOfDay,
      detectedCrossings,
      manualCrossingsRaw: manualCrossings,
      detectedSerious,
      manualSeriousRaw: manualSerious,
      conditions,
      recordedAtIso: new Date().toISOString(),
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verilane-accuracy-${(caseCode || 'session').toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportMsg('Exported accuracy check CSV (local file only).');
  };

  return (
    <section className="vl-card rounded-sm p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-vl-border pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-vl-gold shrink-0" />
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-vl-heading">
              Accuracy check
            </h2>
          </div>
          <p className="text-[14px] text-vl-muted leading-relaxed">
            Compare manual counts from the same video against the detected counts above. Record video conditions and export the result as CSV.
          </p>
        </div>
        {isDemo && (
          <span className="text-[13px] font-medium text-vl-gold shrink-0">Demo data spot</span>
        )}
      </div>

      {/* Manual inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5 min-w-0">
          <label htmlFor="vl-acc-crossings" className="block text-[13px] uppercase tracking-[0.1em] text-vl-muted">
            Manual crossings
          </label>
          <input
            id="vl-acc-crossings"
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={manualCrossings}
            onChange={(e) => {
              setManualCrossings(e.target.value);
              setExportMsg('');
            }}
            placeholder="Enter manual count"
            className="vl-input w-full min-w-0 min-h-[44px] px-3.5 py-2 rounded-sm font-mono text-[14px]"
          />
        </div>
        <div className="space-y-1.5 min-w-0">
          <label htmlFor="vl-acc-serious" className="block text-[13px] uppercase tracking-[0.1em] text-vl-muted">
            Manual serious conflicts (PET &lt; 1.5s)
          </label>
          <input
            id="vl-acc-serious"
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={manualSerious}
            onChange={(e) => {
              setManualSerious(e.target.value);
              setExportMsg('');
            }}
            placeholder="Enter manual count"
            className="vl-input w-full min-w-0 min-h-[44px] px-3.5 py-2 rounded-sm font-mono text-[14px]"
          />
        </div>
      </div>

      {/* Comparison Table */}
      <div className="overflow-x-auto rounded-sm border border-vl-border">
        <table className="w-full text-left border-collapse text-[14px]">
          <thead>
            <tr className="bg-vl-panel border-b border-vl-border text-[13px] uppercase tracking-[0.08em] text-vl-muted">
              <th className="py-2.5 px-3.5 font-medium">Metric</th>
              <th className="py-2.5 px-3.5 font-medium text-right">Detected</th>
              <th className="py-2.5 px-3.5 font-medium text-right">Manual</th>
              <th className="py-2.5 px-3.5 font-medium text-right">Diff</th>
              <th className="py-2.5 px-3.5 font-medium text-right">% Diff</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-vl-border">
            <tr>
              <td className="py-3 px-3.5 font-medium text-vl-text">Crossings</td>
              <td className="py-3 px-3.5 font-mono tabular-nums text-right text-vl-text">
                {crossingsCmp.detected}
              </td>
              <td className="py-3 px-3.5 font-mono tabular-nums text-right text-vl-text">
                {crossingsCmp.manual !== null ? crossingsCmp.manual : '—'}
              </td>
              <td className="py-3 px-3.5 font-mono tabular-nums text-right text-vl-gold font-semibold">
                {formatSignedDiff(crossingsCmp.diff)}
              </td>
              <td className="py-3 px-3.5 font-mono tabular-nums text-right text-vl-muted">
                {formatPercentDiff(crossingsCmp.percentDiff)}
              </td>
            </tr>
            <tr>
              <td className="py-3 px-3.5 font-medium text-vl-text">Serious conflicts</td>
              <td className="py-3 px-3.5 font-mono tabular-nums text-right text-vl-text">
                {seriousCmp.detected}
              </td>
              <td className="py-3 px-3.5 font-mono tabular-nums text-right text-vl-text">
                {seriousCmp.manual !== null ? seriousCmp.manual : '—'}
              </td>
              <td className="py-3 px-3.5 font-mono tabular-nums text-right text-vl-gold font-semibold">
                {formatSignedDiff(seriousCmp.diff)}
              </td>
              <td className="py-3 px-3.5 font-mono tabular-nums text-right text-vl-muted">
                {formatPercentDiff(seriousCmp.percentDiff)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Video conditions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="space-y-1.5 min-w-0">
          <label htmlFor="vl-cond-light" className="block text-[13px] text-vl-muted">
            Lighting
          </label>
          <select
            id="vl-cond-light"
            value={conditions.lighting}
            onChange={(e) => setConditions((c) => ({ ...c, lighting: e.target.value as LightingCondition }))}
            className="vl-input w-full min-w-0 min-h-[42px] px-3 py-1.5 rounded-sm text-[14px]"
          >
            <option value="daylight">Daylight</option>
            <option value="dusk">Dusk / Dawn</option>
            <option value="night">Night</option>
            <option value="glare">Strong glare</option>
          </select>
        </div>
        <div className="space-y-1.5 min-w-0">
          <label htmlFor="vl-cond-angle" className="block text-[13px] text-vl-muted">
            Camera angle
          </label>
          <select
            id="vl-cond-angle"
            value={conditions.cameraAngle}
            onChange={(e) => setConditions((c) => ({ ...c, cameraAngle: e.target.value as CameraAngleCondition }))}
            className="vl-input w-full min-w-0 min-h-[42px] px-3 py-1.5 rounded-sm text-[14px]"
          >
            <option value="overhead">Overhead</option>
            <option value="elevated">Elevated / Pole</option>
            <option value="eye_level">Eye-level</option>
          </select>
        </div>
        <div className="space-y-1.5 min-w-0">
          <label htmlFor="vl-cond-traffic" className="block text-[13px] text-vl-muted">
            Traffic density
          </label>
          <select
            id="vl-cond-traffic"
            value={conditions.trafficDensity}
            onChange={(e) => setConditions((c) => ({ ...c, trafficDensity: e.target.value as TrafficDensityCondition }))}
            className="vl-input w-full min-w-0 min-h-[42px] px-3 py-1.5 rounded-sm text-[14px]"
          >
            <option value="light">Light</option>
            <option value="moderate">Moderate</option>
            <option value="heavy">Heavy / Queued</option>
          </select>
        </div>
        <div className="space-y-1.5 min-w-0">
          <label htmlFor="vl-cond-weather" className="block text-[13px] text-vl-muted">
            Weather
          </label>
          <select
            id="vl-cond-weather"
            value={conditions.weather}
            onChange={(e) => setConditions((c) => ({ ...c, weather: e.target.value as WeatherCondition }))}
            className="vl-input w-full min-w-0 min-h-[42px] px-3 py-1.5 rounded-sm text-[14px]"
          >
            <option value="clear">Clear</option>
            <option value="rain">Rain / Wet road</option>
            <option value="fog">Fog / Haze</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="vl-cond-note" className="block text-[13px] text-vl-muted">
          Conditions note (optional)
        </label>
        <input
          id="vl-cond-note"
          type="text"
          maxLength={240}
          value={conditions.note}
          onChange={(e) => setConditions((c) => ({ ...c, note: e.target.value }))}
          placeholder="e.g. Trees blocked left lane, slight camera shake"
          className="vl-input w-full min-w-0 min-h-[42px] px-3.5 py-2 rounded-sm text-[14px]"
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <p className="text-[13px] text-vl-muted">
          {exportMsg ||
            (hasAnyManual
              ? 'Difference = Detected − Manual. % Diff is left blank when manual count is 0.'
              : 'Enter at least one manual whole number to calculate difference and export.')}
        </p>
        <button
          type="button"
          disabled={!hasAnyManual}
          onClick={handleExport}
          className="vl-btn vl-btn-secondary inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-sm text-[13px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          <Download className="w-4 h-4 text-vl-gold" />
          <span>Export accuracy CSV</span>
        </button>
      </div>
    </section>
  );
}
