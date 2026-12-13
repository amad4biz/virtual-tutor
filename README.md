# 🦉 Tutor Balal — Elementary Virtual Tutor (Grades K–6)

A full-stack monorepo for an elementary school (Grades K–6) virtual tutor app focused on **Math Homework Help** (without spoiling answers!) and **Interactive Reading Coaching**.

## Architecture

- **Frontend (`frontend/`)**: Angular 19 standalone components, TypeScript, modular plain CSS (mobile-first, high-contrast, `>= 48px` touch targets), HTML5 canvas image compression, `MediaRecorder` read-aloud studio, 4-second video polling, and a Parent Progress Dashboard.
- **Backend (`backend/`)**: Node.js + Express (`"type": "module"`), `multer`, `@google/genai` (`gemini-2.5-flash`) with strict Structured Outputs (`responseSchema`), `mysql2/promise`, and BullMQ queue producer.
- **Media Worker (`media-worker/`)**: Node.js + `bullmq` + `ioredis` + `fluent-ffmpeg` + ElevenLabs TTS (`eleven_turbo_v2_5`) to sync 8-second Google Flow (`@WhiteboardStyle` & `@TutorOwl`) clips with generated voiceover using `ffprobe` + `tpad` freeze-frame extension + FFmpeg `concat`.
- **Database (`backend/database/schema.sql`)**: MySQL 8+ (`virtual_tutor_db`) pre-seeded with 1 parent (`Jordan Rivera`), 1 Grade 3 student (`Maya`), and 2 cached math concepts.

## Prerequisites

- **Node.js 20+** and **npm 10+**
- **MySQL 8+**
- **Redis** (for BullMQ `explainer-video-queue`)
- **FFmpeg & FFprobe** on `PATH` (for background explainer video stitching)
- API keys: `GEMINI_API_KEY` and `ELEVENLABS_API_KEY`

## Quick Start

1. **Install all workspace dependencies**:
   ```bash
   npm run install:all
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your `DB_*`, `REDIS_URL`, `GEMINI_API_KEY`, and `ELEVENLABS_API_KEY` values.

3. **Initialize MySQL database & seed data**:
   ```bash
   npm run db:init
   ```

4. **Start API (`:3000`), Media Worker, and Angular (`:4200`) simultaneously**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:4200` (Angular proxies `/api` and `/videos` to `http://localhost:3000`).

### Local Development Accounts (`localhost` only)

| Account | Email | Local Password | Parent PIN | Role |
| :--- | :--- | :--- | :--- | :--- |
| **Local Owner** | `amadou4life@gmail.com` | `BalalLocal123!` | `1234` | `owner` |
| **Seeded Demo Family** | `jordan.rivera@professorowl.app` | `OwlTutor123!` | `1234` | `owner` (dev) |

> **Note:** These passwords are for **local MySQL (`localhost`) development only** and do not affect your live Railway production database.

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check (DB & Gemini key status) |
| `POST` | `/api/homework/analyze` | Analyze homework image -> Twin Problem, Socratic hints, Flow storyboard & video queue |
| `POST` | `/api/homework/practice-concept` | Start instant Twin Problem session from a cached concept |
| `GET` | `/api/concepts` | List cached concept library items |
| `GET` | `/api/concepts/:conceptTag/video` | Poll explainer video rendering status & MP4 URL |
| `GET` | `/api/reading/passages` | Curated K–6 starter reading passages |
| `POST` | `/api/reading/scan-page` | Gemini Vision OCR for photographed storybook pages |
| `POST` | `/api/reading/evaluate` | Gemini Audio read-aloud evaluation (accuracy %, WPM, word map, 1 phonics rule) |
| `GET/POST/PUT/DELETE` | `/api/dashboard/students` | Child profile CRUD |
| `POST` | `/api/dashboard/sessions/:id/complete` | Complete homework session, award stars & update mastery |
| `GET` | `/api/dashboard/parent/:studentId` | Parent dashboard KPIs, concept mastery, phonics gaps & activity |
| `PATCH` | `/api/dashboard/phonics/:gapId` | Update phonics gap status (`active`, `improving`, `mastered`) |

## Production Deployment, Playbooks & Operations

- **[DEPLOYMENT.md](./DEPLOYMENT.md)** — Live Railway + Cloudflare Pages architecture, redeploy commands, custom domains (`tutor.balalpoulo.com` & `tutor-api.balalpoulo.com`), and Stripe billing setup.
- **[docs/README.md](./docs/README.md)** — Full documentation index:
  - [Marketing & Soft-Launch Playbook](./docs/MARKETING_AND_LAUNCH.md)
  - [Email Operations Guide](./docs/EMAIL_OPERATIONS.md)
  - [Admin Console & Approval Gate Guide](./docs/ADMIN_AND_APPROVALS.md)
  - [PWA & Core Architecture Guide](./docs/PWA_AND_ARCHITECTURE.md)
