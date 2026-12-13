# Tutor Balal — PWA, Voice & Core Architecture Guide

## 1. Progressive Web App (PWA) Setup

Tutor Balal (`https://tutor.balalpoulo.com`) is a full installable Angular 19 PWA:

- **Service Worker:** `@angular/service-worker` registered in `frontend/src/app/app.config.ts` (`enabled: !isDevMode()`, `registerWhenStable:30000`) and configured via `frontend/ngsw-config.json`.
- **Safe Caching Rules:**
  - Prefetches the Angular app shell (`index.html`, JS/CSS bundles, favicons, manifest).
  - Lazily caches icons (`icon-192.png`, `icon-512.png`, `icon-512-maskable.png`) and Google Fonts.
  - Uses `freshness` strategy for read-only `/api/config/features`, `/api/concepts*`, and `/api/reading/passages*`.
  - **Never caches** `/api/auth`, `/api/admin`, `/api/billing`, or mutating POST/PUT/PATCH/DELETE calls.
- **Cloudflare Cache Headers (`frontend/public/_headers`):** Serves `/ngsw-worker.js`, `/ngsw.json`, `/manifest.webmanifest`, and `/index.html` with `Cache-Control: no-cache, must-revalidate` so browsers always discover new releases immediately.
- **Icons & Manifest (`frontend/public/manifest.webmanifest`):** Includes dedicated `any` icons (`icon-192.png`, `icon-512.png`), a full-bleed safe-zone `maskable` icon (`icon-512-maskable.png`) for Android adaptive shapes, Apple touch icon (`180x180`), and quick-launch app shortcuts (**Math Helper**, **Reading Coach**, **Parent Dashboard**).
- **In-App PWA Banners (`frontend/src/app/core/services/pwa.service.ts`):**
  - **Install App Banner:** Native 1-tap install on Chrome/Edge/Android (`beforeinstallprompt`), and Share → Add to Home Screen tip on iOS Safari (dismissible for 14 days, auto-hidden when standalone).
  - **Update Ready Banner:** Detects `SwUpdate` `VERSION_READY` events and offers 1-click **Refresh Now**.
  - **Offline Banner:** Displays when the browser loses network connectivity.

---

## 2. Parent Account vs. Child Learner Separation

- Parent/Owner accounts (`parents`) are cleanly separated from child learner profiles (`students`).
- Signing up without adding a child no longer creates a placeholder `"<Parent>'s Learner"` row.
- Learner routes (`/math`, `/reading`, `/quests`, `/finance`, `/rewards`) are protected by `requireChildGuard`, which guides 0-child accounts to `/profiles` to add their first learner.
- On `/parents`, `/admin`, and `/profiles`, the header displays the **Parent / Owner Account chip** instead of a child's stars/streak HUD.

---

## 3. ElevenLabs Natural Voice Reliability

To avoid robotic browser TTS fallback during read-aloud and lessons (`backend/routes/tts.js` + `frontend/src/app/core/services/voice.service.ts`):

- **Persistent Disk Cache:** Synthesized MP3s are cached on the 5 GB Railway volume (`/data/tts-cache`) by SHA-256 hash so repeated phrases never re-hit ElevenLabs.
- **2-Slot Concurrency Limiter & In-Flight Coalescing:** Serializes bursts to ≤2 concurrent ElevenLabs requests, shares identical concurrent requests, and retries transient `429`/`5xx` responses with jittered backoff.
- **Gesture-Unlocked Audio & Next-Sentence Prefetch:** Reuses a gesture-unlocked `<audio>` element on mobile/iPad Safari and prefetches the next sentence in `ReadingCoachComponent` for gapless narration.
- **Daily Quota & Observability:** 300 uncached syntheses/day per family (staff exempt), with any ElevenLabs errors automatically logged to `/admin → 🚨 Error Logs` (`source: ai`).
