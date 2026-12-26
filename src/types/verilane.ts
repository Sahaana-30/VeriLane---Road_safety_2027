export type CaseStatus =
  | 'reported'
  | 'measured'
  | 'action_assigned'
  | 'remeasured'
  | 'closed'
  | 'reopened';

export type HazardType =
  | 'pothole'
  | 'faded_crossing'
  | 'blind_turn'
  | 'poor_lighting'
  | 'speeding_zone'
  | 'waterlogging'
  | 'encroachment'
  | 'broken_signal';

export type RoadUser =
  | 'two_wheelers'
  | 'pedestrians'
  | 'cyclists'
  | 'all_vulnerable';

export type UserRole = 'citizen' | 'measurer' | 'officer' | 'admin';

export type Language = 'en' | 'ta' | 'hi';

export type PageRoute =
  | 'home'
  | 'report'
  | 'map'
  | 'case'
  | 'measure'
  | 'officer'
  | 'admin';

export type ActionType = 'patrol' | 'barricade' | 'marking' | 'lighting' | 'signage';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export type VerdictStatus = 'insufficient_data' | 'closed_proven' | 'reopened_failed';

export const ALL_ACTION_TYPES: ActionType[] = [
  'patrol',
  'barricade',
  'marking',
  'lighting',
  'signage',
];

export const ACTION_TYPE_LABELS: Record<ActionType, string> = {
  patrol: 'Patrol',
  barricade: 'Barricade',
  marking: 'Marking',
  lighting: 'Lighting',
  signage: 'Signage',
};

export const ALL_TIME_OF_DAY: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'night'];

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  morning: 'Morning (06:00–11:00)',
  afternoon: 'Afternoon (11:00–16:00)',
  evening: 'Evening (16:00–21:00)',
  night: 'Night (21:00–06:00)',
};

export interface CaseEvent {
  id: string;
  caseId: string;
  status: CaseStatus;
  note: string;
  actorRole: UserRole | 'system';
  createdAt: string;
}

export interface CaseHistoryEntry {
  id: string;
  caseId: string;
  seq: number;
  prevHash: string;
  entryHash: string;
  timestampIso: string;
  actorRole: UserRole | 'system';
  action: string;
  area: string;
  summary: string;
  payloadHash: string;
}

export interface CaseChainVerifyResult {
  caseId: string;
  caseCode: string;
  valid: boolean;
  totalEntries: number;
  headHash: string;
  brokenAtSeq: number | null;
  reason: string;
  entries: CaseHistoryEntry[];
}

export interface RoadCase {
  id: string;
  caseCode: string;
  title: string;
  description: string;
  hazardType: HazardType;
  roadUsers: RoadUser[];
  status: CaseStatus;
  lat: number;
  lng: number;
  city: string;
  area: string;
  photoUrl: string;
  photoDataUrl: string;
  baselineNearMisses: number;
  postFixNearMisses: number;
  observationHours: number;
  assignedAgency: string;
  actionSummary: string;
  actionType: ActionType | '';
  actionOwner: string;
  actionDeadline: string;
  baselineCrossings: number;
  baselineSeriousConflicts: number;
  postFixCrossings: number;
  postFixSeriousConflicts: number;
  lastTimeOfDay: TimeOfDay | '';
  verdictStatus: VerdictStatus | '';
  verdictNote: string;
  isPublic: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  demoEvents?: CaseEvent[];
  demoMeasurements?: MeasurementRecord[];
}

export interface RoleAssignment {
  uid: string;
  role: UserRole;
  approved: boolean;
  areas: string[];
  updatedAt: string;
}

export interface RoleRequestItem {
  id: string;
  uid: string;
  displayLabel: string;
  requestedRole: 'measurer' | 'officer';
  areas: string[];
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AuditLogEntry {
  seq: number;
  id: string;
  prevHash: string;
  entryHash: string;
  timestamp: string;
  actorRole: UserRole | 'system';
  action: string;
  targetType: 'case' | 'measurement' | 'role' | 'upload' | 'system';
  targetId: string;
  area: string;
  summary: string;
  payloadHash: string;
}

export interface AuditVerifyResult {
  valid: boolean;
  totalEntries: number;
  headHash: string;
  brokenAtSeq: number | null;
  checkedAt: string;
}

/** Numbers-only measurement record (never stores video, images, or frames) */
export interface MeasurementRecord {
  id: string;
  caseId: string;
  measurerUid: string;
  phase: 'baseline' | 'postfix';
  timeOfDay: TimeOfDay;
  crossingsCount: number;
  confirmedConflicts: number;
  rejectedConflicts: number;
  addedConflicts: number;
  seriousConflicts: number;
  minPetSeconds: number; // -1 if no conflict recorded
  avgPetSeconds: number; // -1 if no conflict recorded
  helmetWorn: number;
  helmetMissing: number;
  observationSeconds: number;
  actorRole: 'measurer' | 'admin';
  createdAt: string;
}

export const FIELD_LIMITS = {
  titleMin: 4,
  titleMax: 120,
  descriptionMin: 10,
  descriptionMax: 1000,
  cityMin: 2,
  cityMax: 60,
  areaMin: 2,
  areaMax: 120,
  photoDataUrlMax: 200000,
  maxUploadBytes: 512000,
  caseCodePattern: /^VL-[A-Z0-9]{4,8}$/,
} as const;

export const SERVICE_AREAS = [
  'Chennai',
  'Bengaluru',
  'Mumbai',
  'Hyderabad',
  'Pune',
  'New Delhi',
  'ALL',
] as const;

export const ALL_STATUSES: CaseStatus[] = [
  'reported',
  'measured',
  'action_assigned',
  'remeasured',
  'closed',
  'reopened',
];

export const ALL_HAZARDS: HazardType[] = [
  'pothole',
  'faded_crossing',
  'blind_turn',
  'poor_lighting',
  'speeding_zone',
  'waterlogging',
  'encroachment',
  'broken_signal',
];

export const ALL_ROAD_USERS: RoadUser[] = [
  'two_wheelers',
  'pedestrians',
  'cyclists',
  'all_vulnerable',
];

export interface StatusStyle {
  hex: string;
  darkHex: string;
  textClass: string;
  softBgClass: string;
  borderClass: string;
  dotColor: string;
  orderIndex: number;
}

export const STATUS_STYLES: Record<CaseStatus, StatusStyle> = {
  reported: {
    hex: '#8C530D',
    darkHex: '#F2C066',
    textClass: 'text-vl-amber',
    softBgClass: 'bg-vl-amber-soft',
    borderClass: 'border-vl-amber-border',
    dotColor: 'var(--vl-amber)',
    orderIndex: 1,
  },
  measured: {
    hex: '#4B2D5A',
    darkHex: '#C9B8DC',
    textClass: 'text-vl-info',
    softBgClass: 'bg-vl-info-soft',
    borderClass: 'border-vl-info-border',
    dotColor: 'var(--vl-info)',
    orderIndex: 2,
  },
  action_assigned: {
    hex: '#8C530D',
    darkHex: '#F2C066',
    textClass: 'text-vl-amber',
    softBgClass: 'bg-vl-amber-soft',
    borderClass: 'border-vl-amber-border',
    dotColor: 'var(--vl-amber)',
    orderIndex: 3,
  },
  remeasured: {
    hex: '#4B2D5A',
    darkHex: '#C9B8DC',
    textClass: 'text-vl-info',
    softBgClass: 'bg-vl-info-soft',
    borderClass: 'border-vl-info-border',
    dotColor: 'var(--vl-info)',
    orderIndex: 4,
  },
  closed: {
    hex: '#0E6666',
    darkHex: '#5ED4CB',
    textClass: 'text-vl-emerald',
    softBgClass: 'bg-vl-emerald-soft',
    borderClass: 'border-vl-emerald',
    dotColor: 'var(--vl-emerald)',
    orderIndex: 5,
  },
  reopened: {
    hex: '#9C2B4B',
    darkHex: '#F28BA8',
    textClass: 'text-vl-danger',
    softBgClass: 'bg-vl-danger-soft',
    borderClass: 'border-vl-danger-border',
    dotColor: 'var(--vl-danger)',
    orderIndex: 6,
  },
};
