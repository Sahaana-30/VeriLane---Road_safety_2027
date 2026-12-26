# VeriLane

**Fixed means proven.** A mobile-first web application for protecting two-wheeler riders and pedestrians in India by requiring measured near-miss reductions before marking a dangerous road spot closed.

---

## 1. Theme and problem

**Theme:** Protecting two-wheeler riders and pedestrians.

On Indian roads, riders and pedestrians account for a large share of fatal crashes. The Home page displays 2024 fatality share figures (two-wheeler riders: 46.2%; pedestrians: 20.6%). Road fixes are frequently marked complete once patching, repainting, or signage is installed, without checking whether dangerous conflicts actually dropped. VeriLane replaces unverified completion claims with a repeatable **Report → Measure → Act → Re-measure → Verdict** workflow.

---

## 2. Solution overview

VeriLane tracks road hazards through six explicit statuses: **Reported**, **Measured**, **Action assigned**, **Re-measured**, **Closed**, and **Reopened**.

- **Home (`HomePage.tsx`)**: Editorial overview with an animated Three.js perspective road hero, 2024 counting figures, scroll-revealed 5-step flow, audience overview, privacy/security summary, and a **Try the demo** button opening a read-only judge walkthrough (`JudgeDemoModal.tsx`) that steps through all five stages using labelled demo data without sign-in or database writes.
- **Report (`ReportPage.tsx`)**: GPS or draggable OpenStreetMap pin picker, hazard type, affected road users, description, optional photo (resized, compressed, and re-encoded to strip location/EXIF metadata), and a live 50 m duplicate-spot warning. Reporting still succeeds without a photo if Storage is unavailable.
- **Public map (`PublicMapPage.tsx`)**: Searchable, filterable Leaflet/OpenStreetMap view with mobile Map/List toggle and pulsing hotspot markers sized by serious conflict rate (turning green/teal when a case is Closed). Demo cases are explicitly labelled.
- **Case detail (`CaseDetailPage.tsx`)**: Anonymous public hazard record (reporter identity is omitted), status timeline, mini map, scannable QR code, share link, per-case SHA-256 hash chain verification, draggable **Before / After slider** with animated **Proven** or **Reopened** stamp, verdict chart, CSV export, and one-click printable **Evidence Certificate**.
- **Measure (`MeasurePage.tsx`)**: Browser-only **TensorFlow.js COCO-SSD** (`lite_mobilenet_v2`) running on live camera or a local video file (videos are never uploaded). Tracks `person`, `motorcycle`, `bicycle`, `car`, `bus`, and `truck`; a person overlapping a motorcycle is grouped as a `rider`. Users draw a conflict zone once a video or camera is loaded, review detected conflicts (`PET < 1.5 s` is serious), tally helmets, replay conflicts from 2 seconds before on a loaded local video with both road users highlighted, and run an **Accuracy check** comparing manual counts against detected counts with video conditions and CSV export. Save is disabled until there is data and the signed-in user is permitted to save. Only numbers, timestamps, spot ID, and measurer ID are saved.
- **Officer dashboard (`OfficerPage.tsx`)**: Ranks spots by confirmed serious conflicts per 1,000 crossings, shows KPI figures, city risk map, filters (city, status, action type, overdue only, search), action assignment (patrol, barricade, marking, lighting, signage) with owner and deadline, and matched verdict application.
- **Admin (`AdminPage.tsx`)**: Google sign-in session/App Check status, access request submission for citizens, area-scoped role approvals/revocations (`measurer`, `officer`) for admins, per-case and admin SHA-256 hash chain integrity verification, and a table listing each security protection and the attack it blocks.
- **Languages & themes**: English, Tamil (`Noto Sans Tamil`), and Hindi (`Noto Sans Devanagari`), with Latin typography in Satoshi and tabular numerals in JetBrains Mono; full light and dark themes with CSS variables and reduced-motion support.

> **Demo data label:** Built-in sample records in `src/data/demoCases.ts` (for example `VL-CHN104` in Chennai and `VL-BLR209` in Bengaluru) are clearly labelled **Demo data** across the Home page, maps, Case detail, Officer dashboard, Evidence Certificate, Judge demo walkthrough, and Accuracy check exports. Demo cases are read-only and never write to Firestore.

---

## 3. How it works

### Verdict rule (`src/lib/verdict.ts`)

1. Compare **baseline** and **post-fix** sessions recorded from the **same time of day** (`morning`, `afternoon`, `evening`, `night`).
2. Compute `serious conflicts per 1,000 crossings`.
3. If no matching time-of-day sessions exist or either side has fewer than **30 crossings**, return **Not enough data**.
4. If the serious conflict rate fell by at least **30%**, recommend **Closed**; otherwise recommend **Reopened**.
5. Every verdict card, CSV export, and Evidence Certificate states: *PET (Post-Encroachment Time) indicates near-miss conflict risk and does not prove fewer crashes.*

### Architecture diagram

```text
+-------------------------------------------------------------------+
|                     Browser (React 19 + Vite)                     |
|                                                                   |
|  Home / Judge Demo   Report   Public Map   Case Detail   Officer  |
|  Measure (TF.js COCO-SSD, on-device video only, conflict replay,  |
|           live PET alert ring, Accuracy Check CSV export)         |
|  Admin (role requests/approvals, SHA-256 chain verifier)          |
|  Leaflet + OpenStreetMap   |   Three.js Hero   |   Framer Motion  |
+--------------+----------------------------+-----------------------+
               |                            |
   Bearer ID Token (optional                | Direct SDK (strict rules,
   App Check via reCAPTCHA v3)              | Auth + optional App Check)
               v                            v
+------------------------------+  +---------------------------------+
|   Express Server (server.ts) |  |            Firebase             |
|   - securityHeaders          |  |  - Auth (Google sign-in)        |
|   - apiCorsGuard             |  |  - Firestore (reports, roles,   |
|   - sliding-window limiter   |  |    role requests, immutable     |
|   - /api/health              |  |    measurements, per-case       |
|   - /api/cases/distance      |  |    SHA-256 history chains,      |
|   - /api/me                  |  |    private caseAuthors)         |
|   - /api/reports/validate    |  |  - Storage (optional compressed |
|   - /api/uploads/verify      |  |    report photos, <= 500 KB)    |
+------------------------------+  +---------------------------------+
```

### Security protections implemented in code

- Deny-by-default `firestore.rules` and `storage.rules` (split private `caseAuthors` collection keeps reporter identity off public pages; immutable measurements and history entries cannot be edited or deleted).
- Role separation (`citizen`, `measurer`, `officer`, `admin`) with city/area scoping; roles cannot be self-assigned.
- Server-side Firebase ID token verification (`server/security.ts`), schema validation, image data-URL type/size/magic-byte verification, sliding-window rate limiting (`429`), security headers, and optional CORS allowlist (`ALLOWED_ORIGINS`).
- Optional Firebase App Check (disabled automatically when `VITE_RECAPTCHA_SITE_KEY` is empty).
- Per-case SHA-256 hash-chained history log (`src/lib/hashChain.ts`) verified independently for each case.
- No private API secrets in client code; uploaded photos are compressed and re-encoded client-side to remove EXIF/GPS metadata.

---

## 4. Setup and run

### Prerequisites

- Node.js (compatible with Vite 8 and TypeScript 7) and npm
- A configured Firebase project (`firebase-applet-config.json` is already wired in this workspace) with Google Authentication and Firestore enabled

### Environment variables

Copy `.env.example` to `.env` if running locally outside the managed environment:

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional (injected by host) | Reserved in `.env.example` for host environment compatibility; the app does not invoke Gemini AI features at runtime. |
| `APP_URL` | Optional | Public URL of the running app. |
| `VITE_RECAPTCHA_SITE_KEY` | Optional | Public reCAPTCHA v3/Enterprise site key for Firebase App Check. When empty, App Check is disabled. |
| `ALLOWED_ORIGINS` | Optional | Comma-separated CORS origins allowed for `/api/*`. When empty, same-origin requests only. |
| `PORT` | Optional | Server port (defaults to `3000`). |

### Commands

```bash
# Install dependencies
npm install

# Run full-stack dev server (Express + Vite middleware on port 3000)
npm run dev

# Type-check
npm run lint

# Build production client bundle
npm run build

# Start production server (after build)
npm start
```

Health check endpoint: `GET /api/health`.

---

## 5. Data or components

### Core directories and files

- **Pages (`src/pages/`)**: `HomePage.tsx`, `ReportPage.tsx`, `PublicMapPage.tsx`, `CaseDetailPage.tsx`, `MeasurePage.tsx`, `OfficerPage.tsx`, `AdminPage.tsx` (note: `ShellPages.tsx` exists in the folder as an unused legacy file).
- **Components (`src/components/`)**: `AppShell.tsx`, `ThreeRoadHero.tsx`, `LeafletMap.tsx`, `StatusIndicator.tsx`, `VerdictPanel.tsx`, `BeforeAfterSlider.tsx`, `EvidenceCertificate.tsx`, `JudgeDemoModal.tsx`, `AccuracyCheckPanel.tsx`, `MotionPrimitives.tsx`, `Skeletons.tsx`, `ErrorBoundary.tsx`.
- **Libraries (`src/lib/`)**: `firebase.ts`, `api.ts`, `verdict.ts`, `accuracy.ts`, `hashChain.ts`, `imageUtils.ts`, `geo.ts`.
- **Data & i18n**: `src/data/demoCases.ts` (labelled sample cases), `src/i18n/translations.ts` (English, Tamil, Hindi), `src/types/verilane.ts`.
- **Server & rules**: `server.ts`, `server/security.ts`, `firestore.rules`, `storage.rules`, `firebase-blueprint.json`, `firebase-applet-config.json`.

### Stored data

- **Public `cases`**: case code, title, hazard type, affected road users, coordinates, city/area, status, action details, summary counts, and verdict fields. Does **not** contain reporter identity.
- **Private `caseAuthors`**: separated from public case reads.
- **Immutable `measurements`**: counts, PET metrics (`minPetSeconds`, `avgPetSeconds`), helmet counts, observation duration, phase, time of day, spot ID, measurer ID, timestamp. **No video or frames are stored.**
- **Immutable per-case history chains & admin audit**: SHA-256 hash-linked entries verified via the **Verify integrity** button.
- **Roles & role requests**: assigned by admins per area.
- **Demo data (`DEMO_CASES`)**: bundled static sample records, strictly read-only and labelled **Demo data**.

---

## 6. Results

Fill in this table after running real video tests on the **Measure** page (use the built-in **Accuracy check** panel and CSV export to record measurements):

| Test # | Video conditions (lighting / angle / traffic / weather) | Manual crossings | Detected crossings | Crossing diff (Detected − Manual) | Manual serious conflicts (PET < 1.5 s) | Detected serious conflicts (PET < 1.5 s) | Serious conflict diff (Detected − Manual) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |

### Known limits and where it fails

- **PET is a risk proxy, not crash proof**: Lower PET counts indicate fewer close near-misses in the observed window, not proof that future crashes are eliminated.
- **Small-sample threshold**: Verdicts require at least 30 crossings on both baseline and post-fix sides from the same time of day; otherwise the app shows **Not enough data**.
- **On-device detection limits**: `coco-ssd` (`lite_mobilenet_v2`) running at ~6 fps with nearest-centroid tracking can miscount or drop tracks during heavy occlusion, dense Indian mixed traffic, night/glare lighting, rain/fog, camera shake, or low eye-level angles.
- **Rider pairing heuristic**: A `person` overlapping a `motorcycle` (`IoU / minArea >= 0.18`) is grouped as a `rider`; crowded frames or pillions can be split or merged inaccurately.
- **Conflict replay scope**: Clicking a conflict timeline item to jump 2 seconds earlier works only with loaded local video files (not live camera streams), and highlight boxes reflect the track's last recorded normalized bounding box rather than frame-by-frame post-hoc tracking.
- **Storage availability**: If Firebase Storage is unavailable on a project without billing, reports save without photos.
- **Optional App Check & CORS**: When `VITE_RECAPTCHA_SITE_KEY` is blank, App Check is disabled; when `ALLOWED_ORIGINS` is blank, only same-origin API requests are allowed.
- **Live environment verification**: Automated build, type checks, verdict/accuracy logic checks, and `/api/health` checks have been run, while real-world camera accuracy, mobile touch gestures, and printed PDF visual layout must still be tested directly in a browser by the team.

---

## 7. Demo and pitch links

- **Demo video URL**: https://youtu.be/XaZJ001A-pg

---

## 8. Team

Team Name - VisionForge
Team Leader - Sahaana S
Team Members - K Dhiyaa Sharadha, S Kavipriya
Contact - sahaanas.aids2025@citchennai.net
