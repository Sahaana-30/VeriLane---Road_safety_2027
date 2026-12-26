import {
  TIME_OF_DAY_LABELS,
  type CaseHistoryEntry,
  type MeasurementRecord,
  type RoadCase,
  type TimeOfDay,
  type VerdictStatus,
} from '../types/verilane';

export const PET_DISCLAIMER =
  'PET (Post-Encroachment Time) indicates near-miss conflict risk and does not prove fewer crashes.';

export const MIN_CROSSINGS_FOR_VERDICT = 30;
export const VERDICT_DROP_THRESHOLD_PCT = 30;

export function detectTimeOfDay(date: Date = new Date()): TimeOfDay {
  const hour = date.getHours();
  if (hour >= 6 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 16) return 'afternoon';
  if (hour >= 16 && hour < 21) return 'evening';
  return 'night';
}

export function seriousRatePer1000(seriousConflicts: number, crossings: number): number | null {
  if (!Number.isFinite(crossings) || crossings <= 0) return null;
  const safeSerious = Math.max(0, seriousConflicts);
  return Math.round(((safeSerious / crossings) * 1000) * 10) / 10;
}

export function getCaseDisplayRate(roadCase: RoadCase): number | null {
  if (roadCase.postFixCrossings > 0 && roadCase.postFixSeriousConflicts >= 0) {
    return seriousRatePer1000(roadCase.postFixSeriousConflicts, roadCase.postFixCrossings);
  }
  if (roadCase.baselineCrossings > 0) {
    return seriousRatePer1000(roadCase.baselineSeriousConflicts, roadCase.baselineCrossings);
  }
  return null;
}

export function getCaseBaselineRate(roadCase: RoadCase): number | null {
  if (roadCase.baselineCrossings > 0) {
    return seriousRatePer1000(roadCase.baselineSeriousConflicts, roadCase.baselineCrossings);
  }
  return null;
}

export function isCaseOverdue(roadCase: RoadCase, todayIso?: string): boolean {
  if (!roadCase.actionDeadline || roadCase.status === 'closed') return false;
  const today = todayIso || new Date().toISOString().slice(0, 10);
  return roadCase.actionDeadline < today;
}

export interface VerdictResult {
  status: VerdictStatus;
  recommendedCaseStatus: 'remeasured' | 'closed' | 'reopened';
  label: string;
  reason: string;
  matchedTimeOfDay: TimeOfDay | null;
  beforeCrossings: number;
  beforeSerious: number;
  beforeRatePer1000: number | null;
  afterCrossings: number;
  afterSerious: number;
  afterRatePer1000: number | null;
  dropPercent: number | null;
  baselineSessions: number;
  postfixSessions: number;
  disclaimer: string;
}

function summarizeSessions(items: MeasurementRecord[]): { crossings: number; serious: number } {
  let crossings = 0;
  let serious = 0;
  for (const m of items) {
    crossings += Math.max(0, m.crossingsCount);
    serious += Math.max(0, m.seriousConflicts);
  }
  return { crossings, serious };
}

/**
 * Evaluates a case verdict comparing baseline vs post-fix sessions from the SAME time of day.
 * - If no matching time-of-day sessions exist OR either side has < 30 crossings -> "Not enough data"
 * - If serious conflicts per 1,000 crossings fell >= 30% -> "Closed"
 * - Otherwise -> "Reopened"
 */
export function evaluateVerdict(measurements: MeasurementRecord[]): VerdictResult {
  const baselines = measurements.filter((m) => m.phase === 'baseline');
  const postfixes = measurements.filter((m) => m.phase === 'postfix');

  if (baselines.length === 0 || postfixes.length === 0) {
    const beforeSum = summarizeSessions(baselines);
    const afterSum = summarizeSessions(postfixes);
    return {
      status: 'insufficient_data',
      recommendedCaseStatus: 'remeasured',
      label: 'Not enough data',
      reason:
        baselines.length === 0
          ? 'No baseline measurement recorded yet.'
          : 'No post-action re-measurement recorded yet.',
      matchedTimeOfDay: null,
      beforeCrossings: beforeSum.crossings,
      beforeSerious: beforeSum.serious,
      beforeRatePer1000: seriousRatePer1000(beforeSum.serious, beforeSum.crossings),
      afterCrossings: afterSum.crossings,
      afterSerious: afterSum.serious,
      afterRatePer1000: seriousRatePer1000(afterSum.serious, afterSum.crossings),
      dropPercent: null,
      baselineSessions: baselines.length,
      postfixSessions: postfixes.length,
      disclaimer: PET_DISCLAIMER,
    };
  }

  // Group by time-of-day bucket
  const baseByTod = new Map<TimeOfDay, MeasurementRecord[]>();
  const postByTod = new Map<TimeOfDay, MeasurementRecord[]>();
  for (const m of baselines) {
    const list = baseByTod.get(m.timeOfDay) || [];
    list.push(m);
    baseByTod.set(m.timeOfDay, list);
  }
  for (const m of postfixes) {
    const list = postByTod.get(m.timeOfDay) || [];
    list.push(m);
    postByTod.set(m.timeOfDay, list);
  }

  // Prefer the time-of-day bucket of the latest postfix session that also has a baseline
  const sortedPost = [...postfixes].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  let matchedTod: TimeOfDay | null = null;
  for (const p of sortedPost) {
    if (baseByTod.has(p.timeOfDay)) {
      matchedTod = p.timeOfDay;
      break;
    }
  }

  if (!matchedTod) {
    return {
      status: 'insufficient_data',
      recommendedCaseStatus: 'remeasured',
      label: 'Not enough data',
      reason: 'Before and after sessions must be from the same time of day.',
      matchedTimeOfDay: null,
      beforeCrossings: 0,
      beforeSerious: 0,
      beforeRatePer1000: null,
      afterCrossings: 0,
      afterSerious: 0,
      afterRatePer1000: null,
      dropPercent: null,
      baselineSessions: baselines.length,
      postfixSessions: postfixes.length,
      disclaimer: PET_DISCLAIMER,
    };
  }

  const matchedBase = baseByTod.get(matchedTod) || [];
  const matchedPost = postByTod.get(matchedTod) || [];
  const before = summarizeSessions(matchedBase);
  const after = summarizeSessions(matchedPost);
  const beforeRate = seriousRatePer1000(before.serious, before.crossings);
  const afterRate = seriousRatePer1000(after.serious, after.crossings);

  if (before.crossings < MIN_CROSSINGS_FOR_VERDICT || after.crossings < MIN_CROSSINGS_FOR_VERDICT) {
    return {
      status: 'insufficient_data',
      recommendedCaseStatus: 'remeasured',
      label: 'Not enough data',
      reason: `Matched ${TIME_OF_DAY_LABELS[matchedTod]} sessions need at least ${MIN_CROSSINGS_FOR_VERDICT} crossings each (before: ${before.crossings}, after: ${after.crossings}).`,
      matchedTimeOfDay: matchedTod,
      beforeCrossings: before.crossings,
      beforeSerious: before.serious,
      beforeRatePer1000: beforeRate,
      afterCrossings: after.crossings,
      afterSerious: after.serious,
      afterRatePer1000: afterRate,
      dropPercent: null,
      baselineSessions: matchedBase.length,
      postfixSessions: matchedPost.length,
      disclaimer: PET_DISCLAIMER,
    };
  }

  const bRate = beforeRate ?? 0;
  const aRate = afterRate ?? 0;
  const dropPercent =
    bRate > 0
      ? Math.round((((bRate - aRate) / bRate) * 100) * 10) / 10
      : aRate === 0
        ? 100
        : -100;

  if (dropPercent >= VERDICT_DROP_THRESHOLD_PCT) {
    return {
      status: 'closed_proven',
      recommendedCaseStatus: 'closed',
      label: 'Closed — improvement met',
      reason: `Serious conflicts per 1,000 crossings fell ${dropPercent}% (${bRate} → ${aRate}) in matched ${TIME_OF_DAY_LABELS[matchedTod]} sessions (threshold ≥ ${VERDICT_DROP_THRESHOLD_PCT}%).`,
      matchedTimeOfDay: matchedTod,
      beforeCrossings: before.crossings,
      beforeSerious: before.serious,
      beforeRatePer1000: bRate,
      afterCrossings: after.crossings,
      afterSerious: after.serious,
      afterRatePer1000: aRate,
      dropPercent,
      baselineSessions: matchedBase.length,
      postfixSessions: matchedPost.length,
      disclaimer: PET_DISCLAIMER,
    };
  }

  return {
    status: 'reopened_failed',
    recommendedCaseStatus: 'reopened',
    label: 'Reopened — below threshold',
    reason: `Serious conflicts per 1,000 crossings changed ${dropPercent >= 0 ? `-${dropPercent}%` : `+${Math.abs(dropPercent)}%`} (${bRate} → ${aRate}) in matched ${TIME_OF_DAY_LABELS[matchedTod]} sessions (needs ≥ ${VERDICT_DROP_THRESHOLD_PCT}% drop).`,
    matchedTimeOfDay: matchedTod,
    beforeCrossings: before.crossings,
    beforeSerious: before.serious,
    beforeRatePer1000: bRate,
    afterCrossings: after.crossings,
    afterSerious: after.serious,
    afterRatePer1000: aRate,
    dropPercent,
    baselineSessions: matchedBase.length,
    postfixSessions: matchedPost.length,
    disclaimer: PET_DISCLAIMER,
  };
}

/** Neutralize spreadsheet formula injection and escape CSV field */
export function csvEscape(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCaseEvidenceCsv(
  roadCase: RoadCase,
  measurements: MeasurementRecord[],
  verdict: VerdictResult,
  history: CaseHistoryEntry[],
): string {
  const lines: string[] = [];
  const row = (cells: unknown[]) => lines.push(cells.map(csvEscape).join(','));

  row(['VeriLane Evidence Report']);
  row(['Disclaimer', PET_DISCLAIMER]);
  row([]);
  row(['Case Code', roadCase.caseCode]);
  row(['Title', roadCase.title]);
  row(['City', roadCase.city]);
  row(['Area', roadCase.area]);
  row(['Status', roadCase.status]);
  row(['Hazard Type', roadCase.hazardType]);
  row(['Latitude', roadCase.lat]);
  row(['Longitude', roadCase.lng]);
  row(['Action Type', roadCase.actionType || '']);
  row(['Action Owner / Agency', roadCase.actionOwner || roadCase.assignedAgency || '']);
  row(['Action Deadline', roadCase.actionDeadline || '']);
  row(['Action Summary', roadCase.actionSummary || '']);
  row(['Verdict Label', verdict.label]);
  row(['Matched Time of Day', verdict.matchedTimeOfDay || 'None']);
  row(['Before Crossings', verdict.beforeCrossings]);
  row(['Before Serious Conflicts', verdict.beforeSerious]);
  row(['Before Rate (per 1,000 crossings)', verdict.beforeRatePer1000 ?? 'N/A']);
  row(['After Crossings', verdict.afterCrossings]);
  row(['After Serious Conflicts', verdict.afterSerious]);
  row(['After Rate (per 1,000 crossings)', verdict.afterRatePer1000 ?? 'N/A']);
  row(['Rate Reduction (%)', verdict.dropPercent ?? 'N/A']);
  row([]);
  row(['Measurements']);
  row([
    'Session ID',
    'Phase',
    'Time of Day',
    'Crossings',
    'Confirmed Conflicts',
    'Rejected Conflicts',
    'Added Conflicts',
    'Serious Conflicts (PET < 1.5s)',
    'Rate per 1000 Crossings',
    'Min PET (s)',
    'Avg PET (s)',
    'Helmet Worn',
    'Helmet Missing',
    'Observation (s)',
    'Role',
    'Created At',
  ]);
  for (const m of measurements) {
    row([
      m.id,
      m.phase,
      m.timeOfDay,
      m.crossingsCount,
      m.confirmedConflicts,
      m.rejectedConflicts,
      m.addedConflicts,
      m.seriousConflicts,
      seriousRatePer1000(m.seriousConflicts, m.crossingsCount) ?? 'N/A',
      m.minPetSeconds >= 0 ? m.minPetSeconds : 'N/A',
      m.avgPetSeconds >= 0 ? m.avgPetSeconds : 'N/A',
      m.helmetWorn,
      m.helmetMissing,
      m.observationSeconds,
      m.actorRole,
      m.createdAt,
    ]);
  }
  row([]);
  row(['Per-Case History Hash Chain']);
  row(['Seq', 'Timestamp', 'Actor Role', 'Action', 'Area', 'Summary', 'Prev Hash', 'Entry Hash']);
  for (const h of history) {
    row([
      h.seq,
      h.timestampIso,
      h.actorRole,
      h.action,
      h.area,
      h.summary,
      h.prevHash,
      h.entryHash,
    ]);
  }

  return lines.join('\n');
}
