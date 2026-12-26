import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { User } from 'firebase/auth';
import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { AccuracyCheckPanel } from '../components/AccuracyCheckPanel';
import { StatusIndicator } from '../components/StatusIndicator';
import type { Translations } from '../i18n/translations';
import { isUserAdminEmail, saveMeasurementToFirestore } from '../lib/firebase';
import { detectTimeOfDay } from '../lib/verdict';
import {
  ALL_TIME_OF_DAY,
  TIME_OF_DAY_LABELS,
  type PageRoute,
  type RoadCase,
  type TimeOfDay,
  type UserRole,
} from '../types/verilane';

interface MeasurePageProps {
  cases: RoadCase[];
  user: User | null;
  userRole: UserRole;
  userAreas: string[];
  onNavigate: (route: PageRoute, caseId?: string) => void;
  onMeasurementSaved: (caseId: string, updated: Partial<RoadCase>) => void;
  t: Translations;
}

type TrackClass = 'rider' | 'person' | 'motorcycle' | 'bicycle' | 'car' | 'bus' | 'truck';

interface NormZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ActiveTrack {
  id: number;
  cls: TrackClass;
  cx: number;
  cy: number;
  normBbox: [number, number, number, number];
  inZone: boolean;
  countedCrossing: boolean;
  lastSeenSec: number;
}

interface ConflictEvent {
  id: string;
  timeSec: number;
  petSeconds: number;
  firstClass: TrackClass;
  secondClass: TrackClass;
  firstBbox?: [number, number, number, number];
  secondBbox?: [number, number, number, number];
  serious: boolean;
  source: 'auto' | 'manual';
  review: 'pending' | 'confirmed' | 'rejected';
}

const ALLOWED_CLASSES = new Set(['person', 'motorcycle', 'bicycle', 'car', 'bus', 'truck']);
const DEFAULT_ZONE: NormZone = { x: 0.25, y: 0.35, w: 0.5, h: 0.4 };

function readMeasureVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const CLASS_COLOR_VARS: Record<TrackClass, string> = {
  rider: '--vl-cls-rider',
  person: '--vl-cls-person',
  motorcycle: '--vl-cls-motorcycle',
  bicycle: '--vl-cls-bicycle',
  car: '--vl-cls-car',
  bus: '--vl-cls-bus',
  truck: '--vl-cls-truck',
};

function boxesOverlap(a: [number, number, number, number], b: [number, number, number, number]): boolean {
  const [ax, ay, aw, ah] = a;
  const [bx, by, bw, bh] = b;
  const ix = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
  const iy = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
  const inter = ix * iy;
  if (inter <= 0) return false;
  const minArea = Math.min(aw * ah, bw * bh);
  return minArea > 0 && inter / minArea >= 0.18;
}

function pointInZone(px: number, py: number, z: NormZone): boolean {
  return px >= z.x && px <= z.x + z.w && py >= z.y && py <= z.y + z.h;
}

function truncateLabel(text: string, maxLen = 46): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1).trimEnd()}…` : text;
}

export function MeasurePage({
  cases,
  user,
  userRole,
  userAreas,
  onNavigate,
  onMeasurementSaved,
  t,
}: MeasurePageProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(cases[0]?.id || '');
  const [phase, setPhase] = useState<'baseline' | 'postfix'>('baseline');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => detectTimeOfDay());
  const [mode, setMode] = useState<'video' | 'camera'>('video');

  const [model, setModel] = useState<cocoSsd.ObjectDetection | null>(null);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState('');

  const [sourceActive, setSourceActive] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [zone, setZone] = useState<NormZone>(DEFAULT_ZONE);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const [crossingsCount, setCrossingsCount] = useState(0);
  const [conflicts, setConflicts] = useState<ConflictEvent[]>([]);
  const [helmetWorn, setHelmetWorn] = useState(0);
  const [helmetMissing, setHelmetMissing] = useState(0);
  const [manualPet, setManualPet] = useState('1.2');

  const [saveBusy, setSaveBusy] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  const [activeAlert, setActiveAlert] = useState<{
    id: string;
    petSeconds: number;
    firstClass: TrackClass;
    secondClass: TrackClass;
  } | null>(null);
  const [replayEvent, setReplayEvent] = useState<ConflictEvent | null>(null);
  const [replayNote, setReplayNote] = useState('');
  const alertTimerRef = useRef<number | null>(null);
  const reduce = useReducedMotion();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastDetectRef = useRef(0);
  const sessionStartRef = useRef(0);

  const nextTrackIdRef = useRef(1);
  const tracksRef = useRef<ActiveTrack[]>([]);
  const lastExitRef = useRef<{
    trackId: number;
    cls: TrackClass;
    timeSec: number;
    normBbox: [number, number, number, number];
  } | null>(null);
  const zoneRef = useRef<NormZone>(zone);
  zoneRef.current = zone;

  const triggerSeriousAlert = useCallback((ev: ConflictEvent) => {
    if (!ev.serious) return;
    setActiveAlert({
      id: ev.id,
      petSeconds: ev.petSeconds,
      firstClass: ev.firstClass,
      secondClass: ev.secondClass,
    });
    if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
    alertTimerRef.current = window.setTimeout(() => {
      setActiveAlert(null);
    }, 2600);
  }, []);

  const selectedCase = cases.find((c) => c.id === selectedCaseId) || null;
  const isAdmin = isUserAdminEmail(user) || userRole === 'admin';
  const isApprovedForSpot =
    isAdmin ||
    (userRole === 'measurer' &&
      selectedCase !== null &&
      (userAreas.includes(selectedCase.city) || userAreas.includes('ALL')));

  // Default selectedCaseId once cases load asynchronously
  useEffect(() => {
    if (!selectedCaseId && cases.length > 0) {
      setSelectedCaseId(cases[0].id);
    }
  }, [cases, selectedCaseId]);

  // Clean up animation frame, alert timer & camera stream on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  // Revoke previous local object URL when changed or unmounted
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  // Keep conflict zone box and any replayed conflict user highlights updated while paused
  useEffect(() => {
    if (running) return;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas) return;
    const cw = video && video.videoWidth > 0 ? video.videoWidth : canvas.clientWidth || 640;
    const ch = video && video.videoHeight > 0 ? video.videoHeight : canvas.clientHeight || 360;
    if (cw <= 0 || ch <= 0) return;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cw, ch);
    if (!sourceActive) return;
    const zoneFill = readMeasureVar('--vl-canvas-zone-fill');
    const zoneStroke = readMeasureVar('--vl-canvas-zone-stroke');
    const labelBg = readMeasureVar('--vl-canvas-label-bg');
    const labelFg = readMeasureVar('--vl-canvas-label-fg');
    const boxText = readMeasureVar('--vl-canvas-box-text');
    ctx.fillStyle = zoneFill;
    ctx.strokeStyle = zoneStroke;
    ctx.lineWidth = 2.5;
    ctx.fillRect(zone.x * cw, zone.y * ch, zone.w * cw, zone.h * ch);
    ctx.strokeRect(zone.x * cw, zone.y * ch, zone.w * cw, zone.h * ch);
    ctx.fillStyle = labelBg;
    ctx.fillRect(zone.x * cw, Math.max(0, zone.y * ch - 24), 124, 24);
    ctx.fillStyle = labelFg;
    ctx.font = '600 13px sans-serif';
    ctx.fillText('Conflict Zone', zone.x * cw + 8, Math.max(16, zone.y * ch - 7));

    if (replayEvent) {
      const drawUserHighlight = (
        norm: [number, number, number, number],
        cls: TrackClass,
        tag: string,
      ) => {
        const [nx, ny, nw, nh] = norm;
        const x = nx * cw;
        const y = ny * ch;
        const w = nw * cw;
        const h = nh * ch;
        const col = replayEvent.serious
          ? readMeasureVar('--vl-danger')
          : readMeasureVar(CLASS_COLOR_VARS[cls]);
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = 4;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = col;
        const txt = `${tag}: ${cls}`;
        ctx.fillRect(x, Math.max(0, y - 24), Math.max(92, txt.length * 8 + 14), 24);
        ctx.fillStyle = boxText;
        ctx.font = '600 13px sans-serif';
        ctx.fillText(txt, x + 7, Math.max(16, y - 7));
        ctx.restore();
      };

      const b1 = replayEvent.firstBbox;
      const b2 = replayEvent.secondBbox;
      if (b1 && b2) {
        ctx.save();
        ctx.strokeStyle = replayEvent.serious
          ? readMeasureVar('--vl-danger')
          : readMeasureVar('--vl-gold-deco');
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo((b1[0] + b1[2] / 2) * cw, (b1[1] + b1[3] / 2) * ch);
        ctx.lineTo((b2[0] + b2[2] / 2) * cw, (b2[1] + b2[3] / 2) * ch);
        ctx.stroke();
        ctx.restore();
      }
      if (b1) drawUserHighlight(b1, replayEvent.firstClass, '1');
      if (b2) drawUserHighlight(b2, replayEvent.secondClass, '2');
    }
  }, [zone, running, sourceActive, replayEvent]);

  const ensureModelLoaded = async (): Promise<cocoSsd.ObjectDetection | null> => {
    if (model) return model;
    setModelLoading(true);
    setModelError('');
    try {
      await tf.ready();
      const loaded = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
      setModel(loaded);
      return loaded;
    } catch {
      setModelError('Could not load browser detection model. Check your connection and try again.');
      return null;
    } finally {
      setModelLoading(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setRunning(false);
    setSourceActive(false);
  };

  const handleStartCamera = async () => {
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setModelError('Camera access is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setMode('camera');
      setSourceActive(true);
      lastDetectRef.current = 0;
      sessionStartRef.current = 0;
      setModelError('');
    } catch {
      setModelError('Camera permission was denied. You can choose a local video file instead.');
    }
  };

  const handleVideoFile = (file: File | undefined) => {
    if (!file) return;
    stopCamera();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const localUrl = URL.createObjectURL(file);
    setVideoUrl(localUrl);
    setMode('video');
    setSourceActive(true);
    lastDetectRef.current = 0;
    sessionStartRef.current = 0;
    setModelError('');
  };

  const resetSessionCounters = () => {
    tracksRef.current = [];
    lastExitRef.current = null;
    nextTrackIdRef.current = 1;
    setCrossingsCount(0);
    setConflicts([]);
    setHelmetWorn(0);
    setHelmetMissing(0);
    setElapsedSec(0);
    setActiveAlert(null);
    setReplayEvent(null);
    setReplayNote('');
    setSaveMsg('');
    setSaveErr('');
  };

  const processFrame = useCallback(
    async (detector: cocoSsd.ObjectDetection) => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;

      const cw = video.videoWidth || 640;
      const ch = video.videoHeight || 360;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, cw, ch);

      // Draw conflict zone overlay
      const z = zoneRef.current;
      const zoneFill = readMeasureVar('--vl-canvas-zone-fill');
      const zoneStroke = readMeasureVar('--vl-canvas-zone-stroke');
      const labelBg = readMeasureVar('--vl-canvas-label-bg');
      const labelFg = readMeasureVar('--vl-canvas-label-fg');
      const boxText = readMeasureVar('--vl-canvas-box-text');
      ctx.fillStyle = zoneFill;
      ctx.strokeStyle = zoneStroke;
      ctx.lineWidth = 2.5;
      ctx.fillRect(z.x * cw, z.y * ch, z.w * cw, z.h * ch);
      ctx.strokeRect(z.x * cw, z.y * ch, z.w * cw, z.h * ch);

      ctx.fillStyle = labelBg;
      ctx.fillRect(z.x * cw, Math.max(0, z.y * ch - 24), 124, 24);
      ctx.fillStyle = labelFg;
      ctx.font = '600 13px sans-serif';
      ctx.fillText('Conflict Zone', z.x * cw + 8, Math.max(16, z.y * ch - 7));

      // Throttle inference (~6 fps) for smooth mobile performance
      const nowMs = performance.now();
      if (nowMs - lastDetectRef.current < 160) return;
      lastDetectRef.current = nowMs;

      const currentSec =
        mode === 'video' ? video.currentTime : (Date.now() - sessionStartRef.current) / 1000;
      setElapsedSec(Math.max(0, Math.round(currentSec)));

      const preds = await detector.detect(video, 20, 0.42);
      const relevant = preds.filter((p) => ALLOWED_CLASSES.has(p.class));

      // Pair person overlapping motorcycle as a single "rider"
      const persons = relevant.filter((p) => p.class === 'person');
      const motorcycles = relevant.filter((p) => p.class === 'motorcycle');
      const matchedPersonIdx = new Set<number>();

      const normalizedDetections: {
        cls: TrackClass;
        bbox: [number, number, number, number];
        cx: number;
        cy: number;
      }[] = [];

      motorcycles.forEach((moto) => {
        let hasRider = false;
        persons.forEach((per, idx) => {
          if (!matchedPersonIdx.has(idx) && boxesOverlap(moto.bbox, per.bbox)) {
            matchedPersonIdx.add(idx);
            hasRider = true;
          }
        });
        const [mx, my, mw, mh] = moto.bbox;
        normalizedDetections.push({
          cls: hasRider ? 'rider' : 'motorcycle',
          bbox: moto.bbox,
          cx: (mx + mw / 2) / cw,
          cy: (my + mh / 2) / ch,
        });
      });

      persons.forEach((per, idx) => {
        if (matchedPersonIdx.has(idx)) return;
        const [px, py, pw, ph] = per.bbox;
        normalizedDetections.push({
          cls: 'person',
          bbox: per.bbox,
          cx: (px + pw / 2) / cw,
          cy: (py + ph / 2) / ch,
        });
      });

      relevant.forEach((p) => {
        if (p.class === 'person' || p.class === 'motorcycle') return;
        const [x, y, w, h] = p.bbox;
        normalizedDetections.push({
          cls: p.class as TrackClass,
          bbox: p.bbox,
          cx: (x + w / 2) / cw,
          cy: (y + h / 2) / ch,
        });
      });

      // Match detections to existing tracks by nearest centroid
      const existingTracks = tracksRef.current;
      const usedTrackIds = new Set<number>();
      let newCrossings = 0;
      const newConflicts: ConflictEvent[] = [];

      normalizedDetections.forEach((det) => {
        let best: ActiveTrack | null = null;
        let bestDist = 0.14; // normalized max jump distance
        for (const tr of existingTracks) {
          if (usedTrackIds.has(tr.id)) continue;
          const d = Math.hypot(tr.cx - det.cx, tr.cy - det.cy);
          if (d < bestDist) {
            bestDist = d;
            best = tr;
          }
        }

        const nowInZone = pointInZone(det.cx, det.cy, z);
        const normBbox: [number, number, number, number] = [
          Math.max(0, det.bbox[0] / cw),
          Math.max(0, det.bbox[1] / ch),
          Math.max(0.02, det.bbox[2] / cw),
          Math.max(0.02, det.bbox[3] / ch),
        ];

        if (best) {
          usedTrackIds.add(best.id);
          const wasInZone = best.inZone;
          best.cx = det.cx;
          best.cy = det.cy;
          best.normBbox = normBbox;
          best.cls = det.cls;
          best.lastSeenSec = currentSec;
          best.inZone = nowInZone;

          // Entering conflict zone
          if (!wasInZone && nowInZone) {
            if (!best.countedCrossing) {
              best.countedCrossing = true;
              newCrossings += 1;
            }
            const lastExit = lastExitRef.current;
            if (lastExit && lastExit.trackId !== best.id) {
              const pet = currentSec - lastExit.timeSec;
              if (pet >= 0 && pet < 4.0) {
                newConflicts.push({
                  id: `cf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  timeSec: Number(currentSec.toFixed(1)),
                  petSeconds: Number(pet.toFixed(2)),
                  firstClass: lastExit.cls,
                  secondClass: best.cls,
                  firstBbox: lastExit.normBbox,
                  secondBbox: normBbox,
                  serious: pet < 1.5,
                  source: 'auto',
                  review: 'pending',
                });
              }
            }
          }

          // Leaving conflict zone
          if (wasInZone && !nowInZone) {
            lastExitRef.current = {
              trackId: best.id,
              cls: best.cls,
              timeSec: currentSec,
              normBbox,
            };
          }
        } else {
          const created: ActiveTrack = {
            id: nextTrackIdRef.current++,
            cls: det.cls,
            cx: det.cx,
            cy: det.cy,
            normBbox,
            inZone: nowInZone,
            countedCrossing: nowInZone,
            lastSeenSec: currentSec,
          };
          existingTracks.push(created);
          usedTrackIds.add(created.id);
          if (nowInZone) newCrossings += 1;
        }

        // Draw bounding box + label
        const [bx, by, bw, bh] = det.bbox;
        const color = readMeasureVar(CLASS_COLOR_VARS[det.cls]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = color;
        ctx.fillRect(bx, Math.max(0, by - 22), Math.max(66, det.cls.length * 8.5 + 14), 22);
        ctx.fillStyle = boxText;
        ctx.font = '600 13px sans-serif';
        ctx.fillText(det.cls, bx + 6, Math.max(15, by - 6));
      });

      // Prune stale tracks
      tracksRef.current = existingTracks.filter((tr) => Math.abs(currentSec - tr.lastSeenSec) < 1.8);

      if (newCrossings > 0) setCrossingsCount((c) => c + newCrossings);
      if (newConflicts.length > 0) {
        setConflicts((prev) => [...newConflicts, ...prev].slice(0, 80));
        const latestSerious = newConflicts.find((c) => c.serious);
        if (latestSerious) triggerSeriousAlert(latestSerious);
      }
    },
    [mode, triggerSeriousAlert],
  );

  useEffect(() => {
    if (!running || !model) return;
    let active = true;
    const loop = () => {
      if (!active) return;
      void processFrame(model);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [running, model, processFrame]);

  const handleToggleRun = async () => {
    if (running) {
      setRunning(false);
      videoRef.current?.pause();
      return;
    }
    const detector = await ensureModelLoaded();
    if (!detector) return;
    setReplayEvent(null);
    setReplayNote('');
    if (mode === 'video' && videoRef.current) {
      await videoRef.current.play().catch(() => {});
    }
    if (sessionStartRef.current === 0) {
      sessionStartRef.current = Date.now();
    }
    setRunning(true);
  };

  const handleReplayConflict = (cf: ConflictEvent) => {
    if (mode !== 'video' || !videoUrl || !videoRef.current) {
      setReplayNote('Load a local video file to replay conflicts 2 seconds before they happened (video stays on your device).');
      return;
    }
    setReplayNote('');
    setRunning(false);
    setReplayEvent(cf);
    const targetSec = Math.max(0, cf.timeSec - 2);
    try {
      videoRef.current.currentTime = targetSec;
      void videoRef.current.play().catch(() => {});
    } catch {
      setReplayNote('Could not seek this video format.');
    }
  };

  // Interactive zone drawing on overlay canvas
  const getNormPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleZonePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = getNormPoint(e);
  };

  const handleZonePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current) return;
    const cur = getNormPoint(e);
    const sx = dragStartRef.current.x;
    const sy = dragStartRef.current.y;
    setZone({
      x: Math.min(sx, cur.x),
      y: Math.min(sy, cur.y),
      w: Math.max(0.08, Math.abs(cur.x - sx)),
      h: Math.max(0.08, Math.abs(cur.y - sy)),
    });
  };

  const handleZonePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleAddManualConflict = () => {
    const parsed = Number(manualPet);
    const petVal = Number.isFinite(parsed) && parsed >= 0 ? parsed : 1.5;
    const ev: ConflictEvent = {
      id: `manual-${Date.now()}`,
      timeSec: Number(elapsedSec.toFixed(1)),
      petSeconds: Number(petVal.toFixed(2)),
      firstClass: 'rider',
      secondClass: 'car',
      firstBbox: [Math.max(0.05, zone.x + 0.08), Math.max(0.05, zone.y + 0.14), 0.18, 0.28],
      secondBbox: [Math.min(0.7, zone.x + zone.w * 0.52), Math.max(0.05, zone.y + 0.1), 0.22, 0.3],
      serious: petVal < 1.5,
      source: 'manual',
      review: 'confirmed',
    };
    setConflicts((prev) => [ev, ...prev]);
    if (ev.serious) triggerSeriousAlert(ev);
  };

  const setConflictReview = (id: string, review: 'confirmed' | 'rejected') => {
    setConflicts((prev) => prev.map((c) => (c.id === id ? { ...c, review } : c)));
  };

  const confirmedAuto = conflicts.filter((c) => c.source === 'auto' && c.review === 'confirmed');
  const rejectedCount = conflicts.filter((c) => c.review === 'rejected').length;
  const addedCount = conflicts.filter((c) => c.source === 'manual' && c.review !== 'rejected').length;
  const countedConflicts = [...confirmedAuto, ...conflicts.filter((c) => c.source === 'manual' && c.review !== 'rejected')];
  const seriousCount = countedConflicts.filter((c) => c.serious).length;
  const minPet = countedConflicts.length > 0 ? Math.min(...countedConflicts.map((c) => c.petSeconds)) : -1;
  const avgPet =
    countedConflicts.length > 0
      ? countedConflicts.reduce((s, c) => s + c.petSeconds, 0) / countedConflicts.length
      : -1;

  const hasDataToSave =
    crossingsCount > 0 ||
    countedConflicts.length > 0 ||
    helmetWorn > 0 ||
    helmetMissing > 0;
  const canSave =
    Boolean(user) &&
    isApprovedForSpot &&
    selectedCase !== null &&
    !selectedCase.isDemo &&
    hasDataToSave;
  const saveDisabledReason = !user
    ? 'Sign in with Google to save counts.'
    : !selectedCase
      ? 'Choose a road spot first.'
      : selectedCase.isDemo
        ? 'Demo spots are read-only. Submit a live report to save measurements.'
        : !isApprovedForSpot
          ? `Approved measurers for ${selectedCase.city} or admins can save counts.`
          : !hasDataToSave
            ? 'Record at least one crossing, conflict, or helmet count before saving.'
            : '';

  const handleSaveMeasurement = async () => {
    setSaveMsg('');
    setSaveErr('');
    if (!selectedCase) {
      setSaveErr('Choose a road spot first.');
      return;
    }
    if (!user) {
      setSaveErr('Sign in with Google to save measurements.');
      return;
    }
    if (!isApprovedForSpot) {
      setSaveErr('Only approved measurers for this city or admins can save official measurements.');
      return;
    }
    if (selectedCase.isDemo) {
      setSaveErr('Demo cases are read-only. Submit a live report first, then measure it.');
      return;
    }

    setSaveBusy(true);
    try {
      const saved = await saveMeasurementToFirestore({
        caseId: selectedCase.id,
        city: selectedCase.city,
        phase,
        timeOfDay,
        crossingsCount,
        confirmedConflicts: confirmedAuto.length,
        rejectedConflicts: rejectedCount,
        addedConflicts: addedCount,
        seriousConflicts: seriousCount,
        minPetSeconds: minPet,
        avgPetSeconds: avgPet,
        helmetWorn,
        helmetMissing,
        observationSeconds: Math.max(1, elapsedSec),
        actorRole: isAdmin ? 'admin' : 'measurer',
        existingBaseline: selectedCase.baselineNearMisses,
      });
      const total = saved.confirmedConflicts + saved.addedConflicts;
      onMeasurementSaved(selectedCase.id, {
        status: phase === 'baseline' ? 'measured' : 'remeasured',
        lastTimeOfDay: timeOfDay,
        ...(phase === 'baseline'
          ? {
              baselineNearMisses: total,
              baselineCrossings: saved.crossingsCount,
              baselineSeriousConflicts: saved.seriousConflicts,
            }
          : {
              postFixNearMisses: total,
              postFixCrossings: saved.crossingsCount,
              postFixSeriousConflicts: saved.seriousConflicts,
            }),
      });
      setSaveMsg('Saved numbers-only measurement and chained hash entry to Firestore (no video stored).');
    } catch (err) {
      setSaveErr(err instanceof Error ? err.message : 'Failed to save measurement.');
    } finally {
      setSaveBusy(false);
    }
  };

  return (
    <div className="vl-measure-plain max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <header className="space-y-3 border-b border-vl-border pb-8">
        <p className="vl-kicker">02 · Field Observation</p>
        <h1 className="font-display text-3xl sm:text-5xl font-semibold text-vl-heading leading-[1.08] tracking-[-0.01em]">
          {t.shells.measureTitle}
        </h1>
        <p className="text-base text-vl-muted max-w-3xl leading-relaxed">
          On-device TensorFlow.js detection — videos never leave your browser. Draw a conflict zone, measure PET (under 1.5 s is a serious conflict), review events, tally helmets, and save only counts and timestamps.
        </p>
      </header>

      {/* Spot, Phase & Time-of-Day Picker */}
      <section className="vl-card rounded-sm p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-2 lg:col-span-5 min-w-0 space-y-2">
          <label htmlFor="vl-measure-spot" className="block text-[13px] uppercase tracking-[0.1em] text-vl-muted">
            Road spot to measure
          </label>
          <select
            id="vl-measure-spot"
            value={selectedCaseId}
            onChange={(e) => setSelectedCaseId(e.target.value)}
            title={selectedCase ? `${selectedCase.caseCode} — ${selectedCase.city}: ${selectedCase.title}` : undefined}
            className="vl-input w-full min-w-0 min-h-[46px] px-3.5 py-2 rounded-sm text-[14px]"
          >
            {cases.map((c) => {
              const full = `${c.caseCode} — ${c.city}: ${c.title}`;
              return (
                <option key={c.id} value={c.id} title={full}>
                  {truncateLabel(full, 46)}
                </option>
              );
            })}
          </select>
        </div>
        <div className="lg:col-span-3 min-w-0 space-y-2">
          <p className="text-[13px] uppercase tracking-[0.1em] text-vl-muted">Phase</p>
          <div className="grid grid-cols-2 gap-1.5">
            {(['baseline', 'postfix'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPhase(p)}
                className={`min-h-[46px] min-w-0 px-2.5 rounded-sm border text-[13px] font-medium tracking-[0.04em] uppercase truncate transition-colors cursor-pointer ${
                  phase === p
                    ? 'bg-vl-gold-soft text-vl-gold border-vl-gold'
                    : 'bg-vl-panel border-vl-border text-vl-muted hover:text-vl-text'
                }`}
              >
                {p === 'baseline' ? 'Baseline' : 'Re-measure'}
              </button>
            ))}
          </div>
        </div>
        <div className="lg:col-span-2 min-w-0 space-y-2">
          <label htmlFor="vl-measure-tod" className="block text-[13px] uppercase tracking-[0.1em] text-vl-muted">
            Time of day
          </label>
          <select
            id="vl-measure-tod"
            value={timeOfDay}
            onChange={(e) => setTimeOfDay(e.target.value as TimeOfDay)}
            className="vl-input w-full min-w-0 min-h-[46px] px-3 py-2 rounded-sm text-[14px]"
          >
            {ALL_TIME_OF_DAY.map((tod) => (
              <option key={tod} value={tod}>
                {TIME_OF_DAY_LABELS[tod]}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2 lg:col-span-2 min-w-0 flex items-center justify-start lg:justify-end">
          {selectedCase && (
            <StatusIndicator status={selectedCase.status} label={t.statuses[selectedCase.status]} bordered />
          )}
        </div>
      </section>

      {selectedCase?.status === 'closed' && (
        <div className="rounded-sm border border-vl-emerald bg-vl-emerald-soft px-5 py-3.5 flex items-start gap-2.5 text-[14px] text-vl-text">
          <CheckCircle2 className="w-4 h-4 text-vl-emerald shrink-0 mt-1" />
          <p className="leading-relaxed">
            This spot is already marked <span className="font-semibold text-vl-emerald">Closed</span>. Measuring it again will record a new check against its proven baseline.
          </p>
        </div>
      )}

      {!isApprovedForSpot && (
        <div className="rounded-sm border border-vl-gold bg-vl-gold-soft px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[14px] text-vl-text">
          <span className="inline-flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-vl-gold shrink-0" />
            You can test detection locally. Approved measurers for {selectedCase?.city || 'this city'} or admins can save official counts.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="font-medium text-vl-gold underline underline-offset-4 whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            Request measurer access
          </button>
        </div>
      )}

      {/* Main Split: Video Canvas + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Source Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleStartCamera()}
              className={`vl-btn inline-flex items-center gap-2 min-h-[44px] px-4 cursor-pointer ${
                mode === 'camera' && sourceActive
                  ? 'vl-btn-primary'
                  : 'vl-btn-secondary'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Live camera</span>
            </button>

            <label className="vl-btn vl-btn-secondary inline-flex items-center gap-2 min-h-[44px] px-4 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Load local video</span>
              <input
                type="file"
                accept="video/*"
                className="sr-only"
                onChange={(e) => handleVideoFile(e.target.files?.[0])}
              />
            </label>

            {sourceActive && (
              <button
                type="button"
                disabled={modelLoading}
                onClick={() => void handleToggleRun()}
                className="vl-btn vl-btn-primary inline-flex items-center gap-2 min-h-[44px] px-5 disabled:opacity-60 cursor-pointer"
              >
                {running ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>
                  {modelLoading ? 'Loading COCO-SSD…' : running ? 'Pause' : 'Start detection'}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={!sourceActive}
              onClick={() => setZone(DEFAULT_ZONE)}
              className="vl-btn vl-btn-ghost inline-flex items-center gap-1.5 min-h-[44px] px-3.5 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset zone</span>
            </button>
          </div>

          {modelError && (
            <p className="text-[14px] text-vl-danger">{modelError}</p>
          )}

          {/* Video + Interactive Drawing Canvas — plain, no blur, glow, or tilt */}
          <div className="relative rounded-sm overflow-hidden border border-vl-border bg-vl-video aspect-video">
            <video
              ref={videoRef}
              src={mode === 'video' ? videoUrl || undefined : undefined}
              playsInline
              muted
              controls={false}
              className="w-full h-full object-contain"
            />
            <canvas
              ref={canvasRef}
              onPointerDown={sourceActive ? handleZonePointerDown : undefined}
              onPointerMove={sourceActive ? handleZonePointerMove : undefined}
              onPointerUp={sourceActive ? handleZonePointerUp : undefined}
              className={`absolute inset-0 w-full h-full touch-none ${
                sourceActive ? 'cursor-crosshair' : 'pointer-events-none'
              }`}
            />

            {/* Live serious near-miss alert flash ring & large PET badge */}
            <AnimatePresence>
              {activeAlert && (
                <>
                  <div
                    key={`ring-${activeAlert.id}`}
                    aria-hidden="true"
                    className="vl-alert-ring pointer-events-none absolute inset-0 rounded-sm border-[6px]"
                    style={{ borderColor: 'var(--vl-danger)' }}
                  />
                  <motion.div
                    key={`badge-${activeAlert.id}`}
                    role="status"
                    aria-live="assertive"
                    initial={reduce ? false : { opacity: 0, y: -12, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
                    transition={reduce ? { duration: 0 } : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 px-5 py-2.5 rounded-sm border-2 flex items-center gap-3 shadow-lg whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--vl-video-bg)',
                      borderColor: 'var(--vl-danger)',
                      color: 'var(--vl-video-ink)',
                    }}
                  >
                    <AlertTriangle className="w-5 h-5 shrink-0" style={{ color: 'var(--vl-danger)' }} />
                    <span className="font-mono text-xl sm:text-2xl font-semibold tabular-nums" style={{ color: 'var(--vl-danger)' }}>
                      PET {activeAlert.petSeconds.toFixed(1)} s
                    </span>
                    <span className="text-[13px] capitalize hidden sm:inline" style={{ color: 'var(--vl-video-muted)' }}>
                      {activeAlert.firstClass} / {activeAlert.secondClass}
                    </span>
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            {/* Replay indicator pill */}
            {replayEvent && !running && (
              <div
                className="absolute bottom-3 left-3 right-3 sm:right-auto z-20 px-3.5 py-2 rounded-sm border flex items-center justify-between gap-3 text-[13px]"
                style={{
                  backgroundColor: 'var(--vl-video-bg)',
                  borderColor: 'var(--vl-gold-deco)',
                  color: 'var(--vl-video-ink)',
                }}
              >
                <span className="font-mono tabular-nums truncate">
                  Replay t={Math.max(0, replayEvent.timeSec - 2).toFixed(1)}s · {replayEvent.firstClass} / {replayEvent.secondClass} (PET {replayEvent.petSeconds.toFixed(1)}s)
                </span>
                <button
                  type="button"
                  onClick={() => setReplayEvent(null)}
                  aria-label="Clear replay highlight"
                  className="shrink-0 cursor-pointer opacity-80 hover:opacity-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {!sourceActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-2.5 pointer-events-none">
                <Camera className="w-8 h-8 text-[var(--vl-gold-deco)]" />
                <p className="text-[16px] font-medium text-[var(--vl-video-ink)]">
                  Choose Live camera or Load local video
                </p>
                <p className="text-[14px] text-[var(--vl-video-muted)] max-w-sm leading-relaxed">
                  Runs TensorFlow.js COCO-SSD completely in your browser. Once loaded, drag on the frame to draw the conflict zone.
                </p>
              </div>
            )}
          </div>

          {replayNote && (
            <p className="text-[13px] text-vl-gold">{replayNote}</p>
          )}

          {/* Live Readout Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatTile label="Crossings" value={String(crossingsCount)} />
            <StatTile label="Confirmed conflicts" value={String(countedConflicts.length)} />
            <StatTile
              label="Serious (PET < 1.5s)"
              value={String(seriousCount)}
              accent="text-vl-danger"
            />
            <StatTile
              label="Min PET (s)"
              value={minPet >= 0 ? minPet.toFixed(2) : '—'}
              accent="text-vl-gold"
            />
          </div>

          {/* Manual vs Detected Accuracy Check */}
          <AccuracyCheckPanel
            caseCode={selectedCase?.caseCode || 'UNSELECTED'}
            city={selectedCase?.city || ''}
            isDemo={Boolean(selectedCase?.isDemo)}
            phase={phase}
            timeOfDay={timeOfDay}
            detectedCrossings={crossingsCount}
            detectedSerious={seriousCount}
          />
        </div>

        {/* Right Review Rail */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Helmet Tally */}
          <section className="vl-card rounded-sm p-5 space-y-4">
            <h2 className="font-display text-xl font-semibold text-vl-heading">
              Helmet tally
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setHelmetWorn((v) => v + 1)}
                  className="w-full min-h-[56px] rounded-sm bg-vl-emerald-soft border border-vl-emerald text-vl-emerald font-medium text-sm transition-colors cursor-pointer"
                >
                  +1 Worn ({helmetWorn})
                </button>
                <button
                  type="button"
                  onClick={() => setHelmetWorn((v) => Math.max(0, v - 1))}
                  className="w-full min-h-[34px] text-[13px] text-vl-muted hover:text-vl-text hover:underline cursor-pointer"
                >
                  Undo
                </button>
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setHelmetMissing((v) => v + 1)}
                  className="w-full min-h-[56px] rounded-sm bg-vl-danger-soft border border-vl-danger text-vl-danger font-medium text-[14px] transition-colors cursor-pointer"
                >
                  +1 No helmet ({helmetMissing})
                </button>
                <button
                  type="button"
                  onClick={() => setHelmetMissing((v) => Math.max(0, v - 1))}
                  className="w-full min-h-[34px] text-[13px] text-vl-muted hover:text-vl-text hover:underline cursor-pointer"
                >
                  Undo
                </button>
              </div>
            </div>
          </section>

          {/* Manual Add Conflict */}
          <section className="vl-card rounded-sm p-5 space-y-3">
            <h2 className="font-display text-xl font-semibold text-vl-heading">
              Add conflict manually
            </h2>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.1"
                min="0"
                max="60"
                value={manualPet}
                onChange={(e) => setManualPet(e.target.value)}
                aria-label="PET in seconds"
                className="vl-input min-w-0 flex-1 min-h-[46px] px-3.5 py-2 rounded-sm font-mono text-[14px]"
              />
              <button
                type="button"
                onClick={handleAddManualConflict}
                className="vl-btn vl-btn-secondary inline-flex items-center gap-1.5 min-h-[46px] px-4 rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-vl-gold" />
                <span>Add (s)</span>
              </button>
            </div>
          </section>

          {/* Conflict Review Queue */}
          <section className="vl-card rounded-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-vl-border bg-vl-panel flex items-center justify-between gap-2 text-[13px]">
              <span className="font-display font-semibold text-lg text-vl-heading">
                Conflicts ({conflicts.length})
              </span>
              <button
                type="button"
                onClick={resetSessionCounters}
                className="text-vl-muted hover:text-vl-text hover:underline cursor-pointer whitespace-nowrap"
              >
                Clear session
              </button>
            </div>
            {conflicts.length === 0 ? (
              <p className="p-5 text-[14px] text-vl-muted leading-relaxed">
                Detected PET events under 4.0 s appear here. Click any event to jump the local video 2 s before it and highlight both road users.
              </p>
            ) : (
              <ul className="divide-y divide-vl-border max-h-72 overflow-y-auto">
                <AnimatePresence initial={false}>
                  {conflicts.map((cf) => {
                    const isReplaying = replayEvent?.id === cf.id;
                    return (
                      <motion.li
                        key={cf.id}
                        initial={reduce ? false : { opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={reduce ? { duration: 0 } : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="p-4 space-y-2 text-[13px] transition-colors"
                        style={{
                          backgroundColor: isReplaying ? 'var(--vl-gold-soft)' : 'transparent',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleReplayConflict(cf)}
                          className="w-full text-left flex items-center justify-between gap-2 cursor-pointer group"
                          title="Replay 2 seconds before this conflict"
                        >
                          <span className="font-medium text-vl-text capitalize inline-flex items-center gap-1.5 group-hover:text-vl-gold transition-colors">
                            <Play className="w-3.5 h-3.5 text-vl-gold shrink-0" />
                            <span>{cf.firstClass} → {cf.secondClass}</span>
                          </span>
                          <span
                            className={`font-mono font-semibold tabular-nums shrink-0 ${
                              cf.serious ? 'text-vl-danger' : 'text-vl-gold'
                            }`}
                          >
                            PET {cf.petSeconds.toFixed(1)}s
                          </span>
                        </button>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-vl-muted tabular-nums">
                            t={cf.timeSec}s · {cf.source} · {cf.review}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConflictReview(cf.id, 'confirmed')}
                              aria-label="Confirm conflict"
                              className={`min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-sm border transition-colors cursor-pointer ${
                                cf.review === 'confirmed'
                                  ? 'bg-vl-emerald-soft text-vl-emerald border-vl-emerald'
                                  : 'border-vl-border text-vl-muted hover:text-vl-text'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConflictReview(cf.id, 'rejected')}
                              aria-label="Reject conflict"
                              className={`min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-sm border transition-colors cursor-pointer ${
                                cf.review === 'rejected'
                                  ? 'bg-vl-danger-soft text-vl-danger border-vl-danger'
                                  : 'border-vl-border text-vl-muted hover:text-vl-text'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            )}
          </section>

          {/* Save Numbers-Only Measurement */}
          <section className="vl-card rounded-sm p-5 space-y-3">
            {saveErr && (
              <p className="text-[14px] text-vl-danger">{saveErr}</p>
            )}
            {saveMsg && (
              <p className="text-[14px] text-vl-emerald inline-flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{saveMsg}</span>
              </p>
            )}
            <button
              type="button"
              disabled={saveBusy || !canSave}
              onClick={() => void handleSaveMeasurement()}
              className="vl-btn vl-btn-primary w-full min-h-[48px] px-4 rounded-sm inline-flex items-center justify-center gap-2 text-[14px] font-medium disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{saveBusy ? 'Saving…' : 'Save counts to Firestore'}</span>
            </button>
            {saveDisabledReason && (
              <p className="text-[13px] text-vl-muted leading-relaxed">
                {saveDisabledReason}
              </p>
            )}
            <p className="text-[13px] text-vl-muted leading-relaxed">
              Stores only counts, PET metrics, timestamps, spot ID, and measurer ID. No video or frames are ever uploaded.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  accent = 'text-vl-text',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="vl-stat-box rounded-sm p-4 space-y-1 min-w-0">
      <p className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums leading-none tracking-tight ${accent}`}>{value}</p>
      <p className="text-[13px] text-vl-muted leading-snug">{label}</p>
    </div>
  );
}
