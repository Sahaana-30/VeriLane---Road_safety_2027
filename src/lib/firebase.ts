import { initializeApp } from 'firebase/app';
import { ReCaptchaV3Provider, initializeAppCheck } from 'firebase/app-check';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  ActionType,
  AuditLogEntry,
  AuditVerifyResult,
  CaseChainVerifyResult,
  CaseEvent,
  CaseHistoryEntry,
  CaseStatus,
  HazardType,
  Language,
  MeasurementRecord,
  RoadCase,
  RoadUser,
  RoleAssignment,
  RoleRequestItem,
  TimeOfDay,
  UserRole,
  VerdictStatus,
} from '../types/verilane';
import { generateCaseCode } from './geo';
import {
  GENESIS_HASH,
  computeCaseHistoryHash,
  sha256HexWeb,
  verifySingleCaseChain,
} from './hashChain';
import type { VerdictResult } from './verdict';

const app = initializeApp(firebaseConfig);

// App Check is optional: disabled cleanly when VITE_RECAPTCHA_SITE_KEY & recaptchaSiteKey are empty
const appCheckSiteKey = (
  (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined) ||
  firebaseConfig.recaptchaSiteKey ||
  ''
).trim();

export const isAppCheckConfigured = Boolean(appCheckSiteKey);

if (typeof window !== 'undefined' && appCheckSiteKey) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    // Stay functional if App Check fails to initialize in restricted browser contexts
  }
}

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
const googleProvider = new GoogleAuthProvider();

export { GENESIS_HASH } from './hashChain';

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const;
export type OperationTypeValue = (typeof OperationType)[keyof typeof OperationType];

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationTypeValue;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationTypeValue,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function getFreshIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken();
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  const user = cred.user;
  if (user.emailVerified) {
    const profileRef = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(profileRef);
      if (!snap.exists()) {
        await setDoc(profileRef, {
          uid: user.uid,
          displayName: (user.displayName || 'Citizen').slice(0, 80),
          email: (user.email || '').slice(0, 160),
          language: 'en' satisfies Language,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }
  return user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function isUserAdminEmail(user: User | null): boolean {
  return Boolean(user?.emailVerified && user.email === 'sahaanamoorthy2008@gmail.com');
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

async function computeAuditHash(entry: {
  seq: number;
  prevHash: string;
  timestampIso: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  area: string;
  summary: string;
  payloadHash: string;
}): Promise<string> {
  const canonical = [
    String(entry.seq),
    entry.prevHash,
    entry.timestampIso,
    entry.actorRole,
    entry.action,
    entry.targetType,
    entry.targetId,
    entry.area,
    entry.summary,
    entry.payloadHash,
  ].join('|');
  return sha256HexWeb(canonical);
}

function docToCase(id: string, data: Record<string, unknown>): RoadCase {
  return {
    id,
    caseCode: String(data.caseCode ?? 'VL-0000'),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    hazardType: (data.hazardType as HazardType) ?? 'pothole',
    roadUsers: Array.isArray(data.roadUsers)
      ? (data.roadUsers as RoadUser[])
      : ['two_wheelers'],
    status: (data.status as CaseStatus) ?? 'reported',
    lat: Number(data.lat ?? 0),
    lng: Number(data.lng ?? 0),
    city: String(data.city ?? ''),
    area: String(data.area ?? ''),
    photoUrl: String(data.photoUrl ?? ''),
    photoDataUrl: String(data.photoDataUrl ?? ''),
    baselineNearMisses: Number(data.baselineNearMisses ?? 0),
    postFixNearMisses: Number(data.postFixNearMisses ?? -1),
    observationHours: Number(data.observationHours ?? 0),
    assignedAgency: String(data.assignedAgency ?? ''),
    actionSummary: String(data.actionSummary ?? ''),
    actionType: (data.actionType as ActionType | '') ?? '',
    actionOwner: String(data.actionOwner ?? ''),
    actionDeadline: String(data.actionDeadline ?? ''),
    baselineCrossings: Number(data.baselineCrossings ?? 0),
    baselineSeriousConflicts: Number(data.baselineSeriousConflicts ?? 0),
    postFixCrossings: Number(data.postFixCrossings ?? -1),
    postFixSeriousConflicts: Number(data.postFixSeriousConflicts ?? -1),
    lastTimeOfDay: (data.lastTimeOfDay as TimeOfDay | '') ?? '',
    verdictStatus: (data.verdictStatus as VerdictStatus | '') ?? '',
    verdictNote: String(data.verdictNote ?? ''),
    isPublic: Boolean(data.isPublic ?? true),
    isDemo: Boolean(data.isDemo ?? false),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

// ---- Cases ----
export async function fetchPublicCases(): Promise<RoadCase[]> {
  const path = 'cases';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => docToCase(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCaseById(caseId: string): Promise<RoadCase | null> {
  const path = `cases/${caseId}`;
  try {
    const snap = await getDoc(doc(db, 'cases', caseId));
    if (!snap.exists()) return null;
    return docToCase(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCaseEvents(caseId: string): Promise<CaseEvent[]> {
  const path = `cases/${caseId}/events`;
  try {
    const q = query(
      collection(db, 'cases', caseId, 'events'),
      orderBy('createdAt', 'asc'),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        caseId: String(data.caseId ?? caseId),
        status: (data.status as CaseStatus) ?? 'reported',
        note: String(data.note ?? ''),
        actorRole: (data.actorRole as UserRole | 'system') ?? 'citizen',
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCaseMeasurements(caseId: string): Promise<MeasurementRecord[]> {
  const path = `cases/${caseId}/measurements`;
  try {
    const q = query(
      collection(db, 'cases', caseId, 'measurements'),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        caseId: String(data.caseId ?? caseId),
        measurerUid: String(data.measurerUid ?? ''),
        phase: data.phase === 'postfix' ? 'postfix' : 'baseline',
        timeOfDay:
          data.timeOfDay === 'morning' ||
          data.timeOfDay === 'afternoon' ||
          data.timeOfDay === 'evening' ||
          data.timeOfDay === 'night'
            ? data.timeOfDay
            : 'evening',
        crossingsCount: Number(data.crossingsCount ?? 0),
        confirmedConflicts: Number(data.confirmedConflicts ?? 0),
        rejectedConflicts: Number(data.rejectedConflicts ?? 0),
        addedConflicts: Number(data.addedConflicts ?? 0),
        seriousConflicts: Number(data.seriousConflicts ?? 0),
        minPetSeconds: Number(data.minPetSeconds ?? -1),
        avgPetSeconds: Number(data.avgPetSeconds ?? -1),
        helmetWorn: Number(data.helmetWorn ?? 0),
        helmetMissing: Number(data.helmetMissing ?? 0),
        observationSeconds: Number(data.observationSeconds ?? 0),
        actorRole: data.actorRole === 'admin' ? 'admin' : 'measurer',
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---- Per-case SHA-256 hash-chained history (every role reads ONLY that case's previous entry) ----
export async function appendCaseHistoryEntry(input: {
  caseId: string;
  actorRole: UserRole | 'system';
  action: string;
  area: string;
  summary: string;
  payload: Record<string, unknown>;
}): Promise<CaseHistoryEntry> {
  const historyCol = collection(db, 'cases', input.caseId, 'history');
  let prevSeq = 0;
  let prevHash = GENESIS_HASH;
  try {
    const latestSnap = await getDocs(query(historyCol, orderBy('seq', 'desc'), limit(1)));
    if (!latestSnap.empty) {
      const last = latestSnap.docs[0].data() as Record<string, unknown>;
      prevSeq = Number(last.seq ?? 0);
      prevHash = String(last.entryHash ?? GENESIS_HASH);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cases/${input.caseId}/history`);
  }

  const seq = prevSeq + 1;
  const timestampIso = new Date().toISOString();
  const payloadHash = await sha256HexWeb(JSON.stringify(input.payload));
  const base = {
    caseId: input.caseId,
    seq,
    prevHash,
    timestampIso,
    actorRole: input.actorRole,
    action: input.action.slice(0, 64),
    area: (input.area || 'ALL').slice(0, 80),
    summary: input.summary.slice(0, 300),
    payloadHash,
  };
  const entryHash = await computeCaseHistoryHash(base);
  const entryRef = doc(historyCol);
  try {
    await setDoc(entryRef, {
      ...base,
      entryHash,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cases/${input.caseId}/history/${entryRef.id}`);
  }
  return {
    id: entryRef.id,
    ...base,
    entryHash,
  };
}

export async function fetchCaseHistory(caseId: string): Promise<CaseHistoryEntry[]> {
  const path = `cases/${caseId}/history`;
  try {
    const q = query(collection(db, path), orderBy('seq', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        caseId: String(data.caseId ?? caseId),
        seq: Number(data.seq ?? 1),
        prevHash: String(data.prevHash ?? GENESIS_HASH),
        entryHash: String(data.entryHash ?? ''),
        timestampIso: String(data.timestampIso ?? toIso(data.createdAt)),
        actorRole: (data.actorRole as UserRole | 'system') ?? 'system',
        action: String(data.action ?? ''),
        area: String(data.area ?? 'ALL'),
        summary: String(data.summary ?? ''),
        payloadHash: String(data.payloadHash ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAndVerifyCaseHistory(
  caseId: string,
  caseCode: string,
): Promise<CaseChainVerifyResult> {
  const entries = await fetchCaseHistory(caseId);
  return verifySingleCaseChain(caseId, caseCode, entries);
}

export async function verifyAllCaseChainsFromFirestore(
  cases: Pick<RoadCase, 'id' | 'caseCode' | 'isDemo'>[],
): Promise<CaseChainVerifyResult[]> {
  const liveCases = cases.filter((c) => !c.isDemo);
  return Promise.all(liveCases.map((c) => fetchAndVerifyCaseHistory(c.id, c.caseCode)));
}

/** Upload photo to Storage; if Storage is unavailable, continue without photo cleanly */
async function tryUploadCasePhotoToStorage(
  caseId: string,
  dataUrl: string,
): Promise<{ photoUrl: string; photoSkipped: boolean }> {
  if (!dataUrl) return { photoUrl: '', photoSkipped: false };
  try {
    const resp = await fetch(dataUrl);
    const blob = await resp.blob();
    const fileRef = ref(storage, `cases/${caseId}/photos/evidence-${Date.now()}.jpg`);
    await uploadBytes(fileRef, blob, {
      contentType: 'image/jpeg',
      cacheControl: 'public, max-age=31536000, immutable',
    });
    const url = await getDownloadURL(fileRef);
    return { photoUrl: url, photoSkipped: false };
  } catch {
    // Storage unavailable — reporting MUST still work without photos
    return { photoUrl: '', photoSkipped: true };
  }
}

export interface CreateCaseInput {
  title: string;
  description: string;
  hazardType: HazardType;
  roadUsers: RoadUser[];
  lat: number;
  lng: number;
  city: string;
  area: string;
  photoDataUrl: string;
}

export async function createCaseReport(
  input: CreateCaseInput,
): Promise<{ roadCase: RoadCase; photoSkipped: boolean }> {
  const user = auth.currentUser;
  if (!user) throw new Error('SIGN_IN_REQUIRED');

  const caseRef = doc(collection(db, 'cases'));
  const authorRef = doc(db, 'caseAuthors', caseRef.id);
  const eventRef = doc(collection(db, 'cases', caseRef.id, 'events'));
  const caseCode = generateCaseCode();

  const { photoUrl, photoSkipped } = await tryUploadCasePhotoToStorage(
    caseRef.id,
    input.photoDataUrl,
  );

  const payload = {
    caseCode,
    title: input.title.trim().slice(0, 120),
    description: input.description.trim().slice(0, 1000),
    hazardType: input.hazardType,
    roadUsers: input.roadUsers.slice(0, 4),
    status: 'reported' as CaseStatus,
    lat: Number(input.lat.toFixed(6)),
    lng: Number(input.lng.toFixed(6)),
    city: input.city.trim().slice(0, 60),
    area: input.area.trim().slice(0, 120),
    photoUrl,
    photoDataUrl: '',
    baselineNearMisses: 0,
    postFixNearMisses: -1,
    observationHours: 0,
    assignedAgency: '',
    actionSummary: '',
    actionType: '',
    actionOwner: '',
    actionDeadline: '',
    baselineCrossings: 0,
    baselineSeriousConflicts: 0,
    postFixCrossings: -1,
    postFixSeriousConflicts: -1,
    lastTimeOfDay: '',
    verdictStatus: '',
    verdictNote: '',
    isPublic: true,
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const authorPayload = {
    caseId: caseRef.id,
    ownerUid: user.uid,
    createdAt: serverTimestamp(),
  };

  const eventPayload = {
    caseId: caseRef.id,
    status: 'reported' as CaseStatus,
    note: photoSkipped
      ? 'Spot submitted without photo (Storage unavailable).'
      : 'Spot submitted with verified location pin.',
    actorRole: 'citizen' as const,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(caseRef, payload);
    batch.set(authorRef, authorPayload);
    batch.set(eventRef, eventPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cases/${caseRef.id}`);
  }

  await appendCaseHistoryEntry({
    caseId: caseRef.id,
    actorRole: isUserAdminEmail(user) ? 'admin' : 'citizen',
    action: 'case.reported',
    area: payload.city,
    summary: `New hazard report ${caseCode} filed (${payload.hazardType}).`,
    payload: { caseId: caseRef.id, caseCode, city: payload.city, hazardType: payload.hazardType },
  }).catch(() => {});

  const nowIso = new Date().toISOString();
  return {
    photoSkipped,
    roadCase: {
      id: caseRef.id,
      caseCode,
      title: payload.title,
      description: payload.description,
      hazardType: payload.hazardType,
      roadUsers: payload.roadUsers,
      status: 'reported',
      lat: payload.lat,
      lng: payload.lng,
      city: payload.city,
      area: payload.area,
      photoUrl: payload.photoUrl,
      photoDataUrl: '',
      baselineNearMisses: 0,
      postFixNearMisses: -1,
      observationHours: 0,
      assignedAgency: '',
      actionSummary: '',
      actionType: '',
      actionOwner: '',
      actionDeadline: '',
      baselineCrossings: 0,
      baselineSeriousConflicts: 0,
      postFixCrossings: -1,
      postFixSeriousConflicts: -1,
      lastTimeOfDay: '',
      verdictStatus: '',
      verdictNote: '',
      isPublic: true,
      isDemo: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      demoEvents: [
        {
          id: eventRef.id,
          caseId: caseRef.id,
          status: 'reported',
          note: eventPayload.note,
          actorRole: 'citizen',
          createdAt: nowIso,
        },
      ],
    },
  };
}

// ---- Save numbers-only measurement from browser COCO-SSD Measure page ----
export interface SaveMeasurementInput {
  caseId: string;
  city: string;
  phase: 'baseline' | 'postfix';
  timeOfDay: TimeOfDay;
  crossingsCount: number;
  confirmedConflicts: number;
  rejectedConflicts: number;
  addedConflicts: number;
  seriousConflicts: number;
  minPetSeconds: number;
  avgPetSeconds: number;
  helmetWorn: number;
  helmetMissing: number;
  observationSeconds: number;
  actorRole: 'measurer' | 'admin';
  existingBaseline: number;
}

export async function saveMeasurementToFirestore(
  input: SaveMeasurementInput,
): Promise<MeasurementRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('SIGN_IN_REQUIRED');

  const measRef = doc(collection(db, 'cases', input.caseId, 'measurements'));
  const caseRef = doc(db, 'cases', input.caseId);
  const eventRef = doc(collection(db, 'cases', input.caseId, 'events'));

  const totalConflicts = Math.max(0, input.confirmedConflicts + input.addedConflicts);
  const obsHours = Math.max(0.01, Math.round((input.observationSeconds / 3600) * 100) / 100);
  const nextStatus: CaseStatus = input.phase === 'baseline' ? 'measured' : 'remeasured';

  const measPayload = {
    caseId: input.caseId,
    measurerUid: user.uid,
    phase: input.phase,
    timeOfDay: input.timeOfDay,
    crossingsCount: Math.round(input.crossingsCount),
    confirmedConflicts: Math.round(input.confirmedConflicts),
    rejectedConflicts: Math.round(input.rejectedConflicts),
    addedConflicts: Math.round(input.addedConflicts),
    seriousConflicts: Math.round(input.seriousConflicts),
    minPetSeconds: Number(input.minPetSeconds.toFixed(2)),
    avgPetSeconds: Number(input.avgPetSeconds.toFixed(2)),
    helmetWorn: Math.round(input.helmetWorn),
    helmetMissing: Math.round(input.helmetMissing),
    observationSeconds: Math.round(input.observationSeconds),
    actorRole: input.actorRole,
    createdAt: serverTimestamp(),
  };

  const verdictNote =
    input.phase === 'baseline'
      ? `Baseline (${input.timeOfDay}): ${totalConflicts} conflicts (${input.seriousConflicts} serious PET < 1.5s), ${input.crossingsCount} crossings.`
      : `Re-measure (${input.timeOfDay}): ${totalConflicts} conflicts (${input.seriousConflicts} serious PET < 1.5s), ${input.crossingsCount} crossings.`;

  const casePatch =
    input.phase === 'baseline'
      ? {
          status: nextStatus,
          baselineNearMisses: totalConflicts,
          baselineCrossings: Math.round(input.crossingsCount),
          baselineSeriousConflicts: Math.round(input.seriousConflicts),
          lastTimeOfDay: input.timeOfDay,
          observationHours: obsHours,
          verdictNote: verdictNote.slice(0, 300),
          updatedAt: serverTimestamp(),
        }
      : {
          status: nextStatus,
          postFixNearMisses: totalConflicts,
          postFixCrossings: Math.round(input.crossingsCount),
          postFixSeriousConflicts: Math.round(input.seriousConflicts),
          lastTimeOfDay: input.timeOfDay,
          observationHours: obsHours,
          verdictNote: verdictNote.slice(0, 300),
          updatedAt: serverTimestamp(),
        };

  const eventPayload = {
    caseId: input.caseId,
    status: nextStatus,
    note: verdictNote.slice(0, 400),
    actorRole: input.actorRole,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(measRef, measPayload);
    batch.update(caseRef, casePatch);
    batch.set(eventRef, eventPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cases/${input.caseId}/measurements`);
  }

  await appendCaseHistoryEntry({
    caseId: input.caseId,
    actorRole: input.actorRole,
    action: 'measurement.saved',
    area: input.city,
    summary: `${input.phase} (${input.timeOfDay}) saved: ${input.seriousConflicts} serious / ${input.crossingsCount} crossings.`,
    payload: {
      measurementId: measRef.id,
      phase: input.phase,
      timeOfDay: input.timeOfDay,
      seriousConflicts: input.seriousConflicts,
      crossingsCount: input.crossingsCount,
    },
  }).catch(() => {});

  return {
    id: measRef.id,
    ...measPayload,
    createdAt: new Date().toISOString(),
  };
}

// ---- Officer action assignment & Verdict application ----
export async function assignOfficerAction(input: {
  caseId: string;
  city: string;
  actionType: ActionType;
  actionOwner: string;
  actionDeadline: string;
  actionSummary: string;
  actorRole: 'officer' | 'admin';
}): Promise<Partial<RoadCase>> {
  const user = auth.currentUser;
  if (!user) throw new Error('SIGN_IN_REQUIRED');

  const owner = input.actionOwner.trim().slice(0, 120);
  const summary = input.actionSummary.trim().slice(0, 400);
  const deadline = input.actionDeadline.trim().slice(0, 20);
  const note = `Action assigned (${input.actionType}): ${owner}${deadline ? ` · due ${deadline}` : ''}. ${summary}`.slice(0, 400);

  const caseRef = doc(db, 'cases', input.caseId);
  const eventRef = doc(collection(db, 'cases', input.caseId, 'events'));

  try {
    const batch = writeBatch(db);
    batch.update(caseRef, {
      status: 'action_assigned' as CaseStatus,
      actionType: input.actionType,
      actionOwner: owner,
      assignedAgency: owner,
      actionDeadline: deadline,
      actionSummary: summary,
      verdictNote: note.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    batch.set(eventRef, {
      caseId: input.caseId,
      status: 'action_assigned' as CaseStatus,
      note,
      actorRole: input.actorRole,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cases/${input.caseId}`);
  }

  await appendCaseHistoryEntry({
    caseId: input.caseId,
    actorRole: input.actorRole,
    action: 'action.assigned',
    area: input.city,
    summary: `Assigned ${input.actionType} to ${owner}${deadline ? ` (due ${deadline})` : ''}.`,
    payload: {
      caseId: input.caseId,
      actionType: input.actionType,
      actionOwner: owner,
      actionDeadline: deadline,
    },
  }).catch(() => {});

  return {
    status: 'action_assigned',
    actionType: input.actionType,
    actionOwner: owner,
    assignedAgency: owner,
    actionDeadline: deadline,
    actionSummary: summary,
    verdictNote: note.slice(0, 300),
    updatedAt: new Date().toISOString(),
  };
}

export async function applyCaseVerdict(input: {
  caseId: string;
  city: string;
  verdict: VerdictResult;
  actorRole: 'officer' | 'admin';
}): Promise<Partial<RoadCase>> {
  const user = auth.currentUser;
  if (!user) throw new Error('SIGN_IN_REQUIRED');
  if (input.verdict.status === 'insufficient_data') {
    throw new Error('Not enough data: matched time-of-day sessions need at least 30 crossings each.');
  }

  const nextStatus: CaseStatus = input.verdict.recommendedCaseStatus === 'closed' ? 'closed' : 'reopened';
  const note = `${input.verdict.label}: ${input.verdict.reason}`.slice(0, 400);

  const caseRef = doc(db, 'cases', input.caseId);
  const eventRef = doc(collection(db, 'cases', input.caseId, 'events'));

  try {
    const batch = writeBatch(db);
    batch.update(caseRef, {
      status: nextStatus,
      verdictStatus: input.verdict.status,
      verdictNote: note.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    batch.set(eventRef, {
      caseId: input.caseId,
      status: nextStatus,
      note,
      actorRole: input.actorRole,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cases/${input.caseId}`);
  }

  await appendCaseHistoryEntry({
    caseId: input.caseId,
    actorRole: input.actorRole,
    action: nextStatus === 'closed' ? 'verdict.closed' : 'verdict.reopened',
    area: input.city,
    summary: note.slice(0, 300),
    payload: {
      caseId: input.caseId,
      status: nextStatus,
      verdictStatus: input.verdict.status,
      matchedTimeOfDay: input.verdict.matchedTimeOfDay,
      beforeRatePer1000: input.verdict.beforeRatePer1000,
      afterRatePer1000: input.verdict.afterRatePer1000,
      dropPercent: input.verdict.dropPercent,
    },
  }).catch(() => {});

  return {
    status: nextStatus,
    verdictStatus: input.verdict.status,
    verdictNote: note.slice(0, 300),
    updatedAt: new Date().toISOString(),
  };
}

// ---- Persistent Firestore Roles & Role Requests ----
export async function fetchMyFirestoreRole(uid: string): Promise<{
  role: UserRole;
  approved: boolean;
  areas: string[];
}> {
  if (isUserAdminEmail(auth.currentUser)) {
    return { role: 'admin', approved: true, areas: ['ALL'] };
  }
  const path = `roles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'roles', uid));
    if (!snap.exists()) return { role: 'citizen', approved: false, areas: [] };
    const data = snap.data() as Record<string, unknown>;
    return {
      role: (data.role as UserRole) ?? 'citizen',
      approved: Boolean(data.approved),
      areas: Array.isArray(data.areas) ? (data.areas as string[]) : [],
    };
  } catch {
    return { role: 'citizen', approved: false, areas: [] };
  }
}

export async function fetchAdminRolesFromFirestore(): Promise<{
  roles: RoleAssignment[];
  requests: RoleRequestItem[];
}> {
  try {
    const [rolesSnap, reqSnap] = await Promise.all([
      getDocs(query(collection(db, 'roles'), limit(100))),
      getDocs(query(collection(db, 'roleRequests'), orderBy('createdAt', 'desc'), limit(100))),
    ]);
    const roles: RoleAssignment[] = rolesSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: d.id,
        role: (data.role as UserRole) ?? 'citizen',
        approved: Boolean(data.approved),
        areas: Array.isArray(data.areas) ? (data.areas as string[]) : [],
        updatedAt: toIso(data.updatedAt),
      };
    });
    const requests: RoleRequestItem[] = reqSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        uid: String(data.uid ?? ''),
        displayLabel: String(data.displayLabel ?? 'Member'),
        requestedRole: data.requestedRole === 'officer' ? 'officer' : 'measurer',
        areas: Array.isArray(data.areas) ? (data.areas as string[]) : [],
        reason: String(data.reason ?? ''),
        status: (data.status as 'pending' | 'approved' | 'rejected') ?? 'pending',
        createdAt: toIso(data.createdAt),
      };
    });
    return { roles, requests };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'roles');
  }
}

export async function submitRoleRequestToFirestore(input: {
  requestedRole: 'measurer' | 'officer';
  areas: string[];
  reason: string;
  displayLabel: string;
}): Promise<RoleRequestItem> {
  const user = auth.currentUser;
  if (!user) throw new Error('SIGN_IN_REQUIRED');
  const reqRef = doc(collection(db, 'roleRequests'));
  const payload = {
    uid: user.uid,
    displayLabel: input.displayLabel.trim().slice(0, 60) || 'Member',
    requestedRole: input.requestedRole,
    areas: input.areas.slice(0, 6),
    reason: input.reason.trim().slice(0, 400),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(reqRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `roleRequests/${reqRef.id}`);
  }
  void appendAuditEntryToFirestore({
    actorRole: 'citizen',
    action: 'role.requested',
    targetType: 'role',
    targetId: reqRef.id,
    area: input.areas.join(','),
    summary: `Access request submitted for ${input.requestedRole} (${input.areas.join(', ')}).`,
    payload: { requestId: reqRef.id, requestedRole: input.requestedRole, areas: input.areas },
  }).catch(() => {});

  return {
    id: reqRef.id,
    uid: user.uid,
    displayLabel: payload.displayLabel,
    requestedRole: payload.requestedRole,
    areas: payload.areas,
    reason: payload.reason,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
}

export async function assignRoleInFirestore(
  uid: string,
  role: UserRole,
  approved: boolean,
  areas: string[],
  requestId?: string,
): Promise<RoleAssignment> {
  const path = `roles/${uid}`;
  try {
    await setDoc(doc(db, 'roles', uid), {
      uid,
      role,
      approved,
      areas: approved ? areas.slice(0, 10) : [],
      updatedAt: serverTimestamp(),
    });
    if (requestId) {
      await updateDoc(doc(db, 'roleRequests', requestId), {
        status: approved ? 'approved' : 'rejected',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
  await appendAuditEntryToFirestore({
    actorRole: 'admin',
    action: 'role.assigned',
    targetType: 'role',
    targetId: uid,
    area: areas.join(',') || 'NONE',
    summary: `Role set to ${role} for ${areas.join(', ') || 'citizen scope'}.`,
    payload: { role, approved, areas },
  });
  return {
    uid,
    role,
    approved,
    areas: approved ? areas : [],
    updatedAt: new Date().toISOString(),
  };
}

export async function revokeRoleInFirestore(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'roles', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `roles/${uid}`);
  }
  await appendAuditEntryToFirestore({
    actorRole: 'admin',
    action: 'role.revoked',
    targetType: 'role',
    targetId: uid,
    area: 'ALL',
    summary: 'Elevated role revoked back to citizen.',
    payload: { action: 'revoked' },
  });
}

export async function rejectRoleRequestInFirestore(requestId: string, areaLabel: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'roleRequests', requestId), {
      status: 'rejected',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `roleRequests/${requestId}`);
  }
  await appendAuditEntryToFirestore({
    actorRole: 'admin',
    action: 'role.request_rejected',
    targetType: 'role',
    targetId: requestId,
    area: areaLabel || 'ALL',
    summary: 'Role access request rejected.',
    payload: { requestId },
  });
}

// ---- Persistent Firestore SHA-256 Hash-Chained Audit Log ----
export async function appendAuditEntryToFirestore(input: {
  actorRole: UserRole | 'system';
  action: string;
  targetType: AuditLogEntry['targetType'];
  targetId: string;
  area: string;
  summary: string;
  payload: Record<string, unknown>;
}): Promise<AuditLogEntry> {
  let prevSeq = 0;
  let prevHash = GENESIS_HASH;
  try {
    if (isUserAdminEmail(auth.currentUser)) {
      const latestSnap = await getDocs(
        query(collection(db, 'auditLog'), orderBy('seq', 'desc'), limit(1)),
      );
      if (!latestSnap.empty) {
        const last = latestSnap.docs[0].data() as Record<string, unknown>;
        prevSeq = Number(last.seq ?? 0);
        prevHash = String(last.entryHash ?? GENESIS_HASH);
      }
    }
  } catch {
    // Non-admins can still append an isolated hash entry linked from genesis
  }

  const timestampIso = new Date().toISOString();
  const seq = prevSeq + 1;
  const payloadHash = await sha256HexWeb(JSON.stringify(input.payload));
  const base = {
    seq,
    prevHash,
    timestampIso,
    actorRole: input.actorRole,
    action: input.action.slice(0, 64),
    targetType: input.targetType,
    targetId: input.targetId.slice(0, 128),
    area: (input.area || 'ALL').slice(0, 80),
    summary: input.summary.slice(0, 300),
    payloadHash,
  };
  const entryHash = await computeAuditHash(base);
  const entryRef = doc(collection(db, 'auditLog'));
  await setDoc(entryRef, {
    ...base,
    entryHash,
    createdAt: serverTimestamp(),
  });
  return {
    id: entryRef.id,
    seq,
    prevHash,
    entryHash,
    timestamp: timestampIso,
    actorRole: input.actorRole,
    action: base.action,
    targetType: input.targetType,
    targetId: base.targetId,
    area: base.area,
    summary: base.summary,
    payloadHash,
  };
}

export async function fetchAndVerifyAuditLogFromFirestore(): Promise<{
  entries: AuditLogEntry[];
  integrity: AuditVerifyResult;
}> {
  const path = 'auditLog';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('seq', 'asc'), limit(150)));
    const entries: AuditLogEntry[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        seq: Number(data.seq ?? 1),
        prevHash: String(data.prevHash ?? GENESIS_HASH),
        entryHash: String(data.entryHash ?? ''),
        timestamp: String(data.timestampIso ?? toIso(data.createdAt)),
        actorRole: (data.actorRole as UserRole | 'system') ?? 'system',
        action: String(data.action ?? ''),
        targetType: (data.targetType as AuditLogEntry['targetType']) ?? 'system',
        targetId: String(data.targetId ?? ''),
        area: String(data.area ?? 'ALL'),
        summary: String(data.summary ?? ''),
        payloadHash: String(data.payloadHash ?? ''),
      };
    });

    const integrity = await verifyAuditEntries(entries);
    return {
      entries: entries.slice().reverse(),
      integrity,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function verifyAuditEntries(entriesAsc: AuditLogEntry[]): Promise<AuditVerifyResult> {
  const sorted = [...entriesAsc].sort((a, b) => a.seq - b.seq);
  let expectedPrev = GENESIS_HASH;
  for (const entry of sorted) {
    const recomputed = await computeAuditHash({
      seq: entry.seq,
      prevHash: entry.prevHash,
      timestampIso: entry.timestamp,
      actorRole: entry.actorRole,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      area: entry.area,
      summary: entry.summary,
      payloadHash: entry.payloadHash,
    });
    if (recomputed !== entry.entryHash) {
      return {
        valid: false,
        totalEntries: sorted.length,
        headHash: sorted[sorted.length - 1]?.entryHash || GENESIS_HASH,
        brokenAtSeq: entry.seq,
        checkedAt: new Date().toISOString(),
      };
    }
    if (entry.actorRole === 'admin' && sorted.indexOf(entry) > 0 && entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        totalEntries: sorted.length,
        headHash: sorted[sorted.length - 1]?.entryHash || GENESIS_HASH,
        brokenAtSeq: entry.seq,
        checkedAt: new Date().toISOString(),
      };
    }
    expectedPrev = entry.entryHash;
  }
  return {
    valid: true,
    totalEntries: sorted.length,
    headHash: sorted[sorted.length - 1]?.entryHash || GENESIS_HASH,
    brokenAtSeq: null,
    checkedAt: new Date().toISOString(),
  };
}
