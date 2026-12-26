import { csvEscape } from './verdict';
import type { TimeOfDay } from '../types/verilane';

export type LightingCondition = 'daylight' | 'dusk' | 'night' | 'glare';
export type CameraAngleCondition = 'overhead' | 'elevated' | 'eye_level';
export type TrafficDensityCondition = 'light' | 'moderate' | 'heavy';
export type WeatherCondition = 'clear' | 'rain' | 'fog';

export interface VideoConditions {
  lighting: LightingCondition;
  cameraAngle: CameraAngleCondition;
  trafficDensity: TrafficDensityCondition;
  weather: WeatherCondition;
  note: string;
}

export interface CountComparison {
  detected: number;
  manual: number | null;
  diff: number | null;
  percentDiff: number | null;
}

export function compareCounts(detected: number, manualRaw: string): CountComparison {
  const trimmed = manualRaw.trim();
  if (!trimmed) {
    return { detected, manual: null, diff: null, percentDiff: null };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
    return { detected, manual: null, diff: null, percentDiff: null };
  }
  const diff = detected - parsed;
  const percentDiff = parsed > 0 ? Math.round(((diff / parsed) * 100) * 10) / 10 : null;
  return { detected, manual: parsed, diff, percentDiff };
}

export function formatSignedDiff(diff: number | null): string {
  if (diff === null) return '—';
  if (diff > 0) return `+${diff}`;
  return String(diff);
}

export function formatPercentDiff(pct: number | null): string {
  if (pct === null) return '—';
  if (pct > 0) return `+${pct}%`;
  return `${pct}%`;
}

export function buildAccuracyCheckCsv(params: {
  caseCode: string;
  city: string;
  isDemo: boolean;
  phase: 'baseline' | 'postfix';
  timeOfDay: TimeOfDay;
  detectedCrossings: number;
  manualCrossingsRaw: string;
  detectedSerious: number;
  manualSeriousRaw: string;
  conditions: VideoConditions;
  recordedAtIso: string;
}): string {
  const crossingsCmp = compareCounts(params.detectedCrossings, params.manualCrossingsRaw);
  const seriousCmp = compareCounts(params.detectedSerious, params.manualSeriousRaw);

  const lines: string[] = [];
  const row = (cells: unknown[]) => lines.push(cells.map(csvEscape).join(','));

  row(['VeriLane Measure Accuracy Check']);
  row(['Data Label', params.isDemo ? 'Demo data spot' : 'Live spot']);
  row(['Recorded At', params.recordedAtIso]);
  row(['Case Code', params.caseCode || 'N/A']);
  row(['City', params.city || 'N/A']);
  row(['Phase', params.phase]);
  row(['Time of Day', params.timeOfDay]);
  row([]);
  row(['Metric', 'Detected', 'Manual', 'Difference (Detected - Manual)', 'Percent Difference (%)']);
  row([
    'Crossings',
    crossingsCmp.detected,
    crossingsCmp.manual ?? 'Not entered',
    crossingsCmp.diff ?? 'N/A',
    crossingsCmp.percentDiff ?? 'N/A',
  ]);
  row([
    'Serious Conflicts (PET < 1.5s)',
    seriousCmp.detected,
    seriousCmp.manual ?? 'Not entered',
    seriousCmp.diff ?? 'N/A',
    seriousCmp.percentDiff ?? 'N/A',
  ]);
  row([]);
  row(['Video Conditions']);
  row(['Lighting', params.conditions.lighting]);
  row(['Camera Angle', params.conditions.cameraAngle]);
  row(['Traffic Density', params.conditions.trafficDensity]);
  row(['Weather', params.conditions.weather]);
  row(['Note', params.conditions.note.trim()]);

  return lines.join('\n');
}
