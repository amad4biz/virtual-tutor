# Tutor Balal — Production Deployment & Operations Guide

Step-by-step runbook for operating, redeploying, and completing optional production integrations (**Custom API Domain**, **Resend Emails**, and **Stripe Billing**) for Tutor Balal.

---

## 1. Current Live Infrastructure

| Layer | Provider | Live URL / Resource |
| :--- | :--- | :--- |
| **Frontend (Angular 19 PWA)** | Cloudflare Pages (`professor-owl`) | `https://tutor.balalpoulo.com` (`https://professor-owl.pages.dev`) |
| **Backend API (Node 20 / Express)** | Railway (`professor-owl` / `production`) | `https://tutor-api.balalpoulo.com` *(active custom domain)* |
| **Database (MySQL 9)** | Railway (`MySQL` service) | Private network `mysql.railway.internal:3306`, DB `railway` (TLS enabled) |
| **Persistent Storage** | Railway Volume (`professor-owl-data`) | 5 GB mounted at `/data` (`TTS_CACHE_DIR=/data/tts-cache`, `PUBLIC_VIDEOS_DIR=/data/videos`) |

### Resource IDs (Railway)
- **Project (`professor-owl`):** `bbd6c983-59e9-4f07-b6fb-dcebf63def9f`
- **Environment (`production`):** `3ea13ece-9ba6-4c09-b0df-acc131cc4e65`
- **Backend Service (`professor-owl-api`):** `2846a1e8-9ced-4f2e-9ffd-8bf6b814e452`
- **Database Service (`MySQL`):** `7c9db6c6-7947-44ea-8f3b-37763ca6bbc2`

---

## 2. How to Redeploy After Code Changes

### Redeploy Backend to Railway
`Dockerfile` automatically runs idempotent `node backend/database/initDb.js` before starting `backend/server.js`.
```powershell
railway up --project bbd6c983-59e9-4f07-b6fb-dcebf63def9f --environment production --service professor-owl-api --detach -m "Describe your release"
```
Verify health after rollout:
```powershell
curl.exe -sS https://tutor-api.balalpoulo.com/api/health
```
Expected: `{"status":"ok","service":"professor-owl-backend","dbConnected":true,"geminiConfigured":true,...}`

### Redeploy Frontend to Cloudflare Pages
```powershell
npm run build:frontend
wrangler pages deploy frontend/dist/frontend/browser --project-name professor-owl --branch main
```
Verify SPA & deep links:
```powershell
curl.exe -sSI https://tutor.balalpoulo.com/
curl.exe -sSI https://tutor.balalpoulo.com/rewards
```

---

## 3. Custom API Subdomain (`tutor-api.balalpoulo.com`) — Active ✅

The custom domain `tutor-api.balalpoulo.com` is verified, SSL-active, and wired into both Railway (`API_PUBLIC_URL`) and the frontend (`environment.prod.ts`). Keep these DNS records intact in your `balalpoulo.com` DNS panel (`ns1.da.hostns.io` / `ns2.da.hostns.io`):
| Type | Name / Host | Target / Value | TTL |
| :--- | :--- | :--- | :--- |
| `CNAME` | `tutor-api` | `j7g1gphr.up.railway.app.` | `3600` |
| `TXT` | `_railway-verify.tutor-api` | `railway-verify=26649c6d3efb9211a2116ab02a0a2d101e49dd758eb90d36770ecc7d4fe397af` | `3600` |

### Step 3.2 — Wait for Certificate Activation & Verify
Wait a few minutes (or check Railway Dashboard → **professor-owl-api → Settings → Networking** until `tutor-api.balalpoulo.com` shows a green checkmark), then test:
```powershell
curl.exe -sS https://tutor-api.balalpoulo.com/api/health
```

### Step 3.3 — Point Backend & Frontend to `tutor-api.balalpoulo.com`
1. Update Railway variable `API_PUBLIC_URL`:
   - In Railway → `professor-owl-api` → **Variables**, set:
     `API_PUBLIC_URL=https://tutor-api.balalpoulo.com`
2. Update `frontend/src/environments/environment.prod.ts`:
   ```ts
   apiBaseUrl: 'https://tutor-api.balalpoulo.com',
   ```
3. Rebuild and redeploy the frontend to Cloudflare Pages:
   ```powershell
   npm run build:frontend
   wrangler pages deploy frontend/dist/frontend/browser --project-name professor-owl --branch main
   ```

---

## 4. Live Parent Emails (Resend) — Active ✅

Resend is verified on `balalpoulo.com` (`resend._domainkey.balalpoulo.com`) and live on Railway (`EMAIL_PROVIDER=resend`, `EMAIL_FROM=Tutor Balal <tutor@balalpoulo.com>`, `EMAIL_REPLY_TO=tutor@balalpoulo.com`). See [docs/EMAIL_OPERATIONS.md](./docs/EMAIL_OPERATIONS.md) for the full 5-email inventory and 1-click Admin test instructions.

### Step 4.1 — Verify Your Sending Domain in Resend
1. Sign in at [resend.com/domains](https://resend.com/domains) and click **Add Domain**.
2. Add `balalpoulo.com` (or a dedicated subdomain like `mail.balalpoulo.com` so it won't interfere with existing domain email).
3. Copy the **DKIM / SPF / MX** DNS records Resend provides into your `balalpoulo.com` DNS panel and click **Verify DNS Records**.

### Step 4.2 — Create an API Key
1. Go to **Resend → API Keys → Create API Key** (permission: **Sending access**).
2. Copy the generated key (`re_...`).

### Step 4.3 — Set Railway Variables
In Railway → `professor-owl-api` → **Variables**, set:
| Variable | Value |
| :--- | :--- |
| `EMAIL_PROVIDER` | `resend` |
| `RESEND_API_KEY` | `re_...` *(your Resend key)* |
| `EMAIL_FROM` | `Tutor Balal <tutor@balalpoulo.com>` *(must match your verified Resend domain)* |
| `ENABLE_EMAIL_SCHEDULER` | `true` |

### Step 4.4 — Test Live Delivery
1. Open `https://tutor.balalpoulo.com/parents`, unlock with your 4-digit Parent PIN.
2. Scroll to **Parent Progress Email Updates** and click **Send Test Email Now**.
3. Confirm the digest arrives in your inbox and that the 1-click **Unsubscribe** link works.

---

## 5. Step-by-Step: Configure Stripe Billing & Webhooks

Currently `STRIPE_ENFORCE_PAYWALL` is unset (`false`) so all features are open without blocking trials.

### Step 5.1 — Create Products & Recurring Prices in Stripe
1. Open **Stripe Dashboard → Product catalog → Add product** (start in **Test mode** first, then repeat in **Live mode** when ready).
2. Create **Tutor Balal Family Pro** with two recurring prices:
   - **Monthly:** `$12.99 / month` → copy its Price ID (`price_...`) for `STRIPE_PRICE_MONTHLY`
   - **Annual:** `$99.00 / year` → copy its Price ID (`price_...`) for `STRIPE_PRICE_ANNUAL`

### Step 5.2 — Configure the Stripe Customer Portal
1. Open **Stripe Dashboard → Settings → Billing → Customer portal**.
2. Activate the Customer Portal so parents can self-manage invoices, payment methods, plan switches, and cancellations directly from the Parent Dashboard.

### Step 5.3 — Create the Stripe Webhook Endpoint
1. Open **Stripe Dashboard → Developers → Webhooks → Add endpoint**.
2. Set **Endpoint URL** to:
   - `https://tutor-api.balalpoulo.com/api/billing/webhook` *(after Step 3)*, **or**
   - `https://professor-owl-api-production.up.railway.app/api/billing/webhook` *(works immediately)*
3. Select these **5 exact events** (handled in `backend/services/billingService.js`):
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_failed`
4. Click **Add endpoint**, then reveal and copy the **Signing secret** (`whsec_...`).

### Step 5.4 — Set Railway Variables
In Railway → `professor-owl-api` → **Variables**, set:
| Variable | Value |
| :--- | :--- |
| `STRIPE_SECRET_KEY` | `sk_test_...` *(or `sk_live_...` when going live)* |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` *(from Step 5.3)* |
| `STRIPE_PRICE_MONTHLY` | `price_...` *(Monthly Price ID)* |
| `STRIPE_PRICE_ANNUAL` | `price_...` *(Annual Price ID)* |
| `STRIPE_TRIAL_DAYS` | `7` |
| `STRIPE_ENFORCE_PAYWALL` | `false` *(keep `false` while testing Checkout/Webhooks, then switch to `true` when ready to enforce subscriptions after trial)* |

### Step 5.5 — Verify Stripe End-to-End
1. Check `GET https://professor-owl-api-production.up.railway.app/api/billing/plans` → confirm `"stripeConfigured": true`.
2. In `https://tutor.balalpoulo.com/parents` (unlocked with Parent PIN), click **Upgrade**, complete a test checkout, and verify the webhook returns `200` in **Stripe → Developers → Webhooks** and updates the family's status to `active`.

---

## 6. Complete Railway Environment Variable Reference

| Variable | Current / Recommended Value | Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Enables HSTS and production mode |
| `PORT` | `3000` | Matches Railway domain target port |
| `JWT_SECRET` | *(generated 48-byte hex)* | Never commit to git |
| `JWT_EXPIRES_IN` | `7d` | Parent session duration |
| `DB_HOST` | `${{MySQL.MYSQLHOST}}` | Railway private network hostname |
| `DB_PORT` | `${{MySQL.MYSQLPORT}}` | `3306` |
| `DB_USER` | `${{MySQL.MYSQLUSER}}` | `root` |
| `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` | Managed by Railway MySQL |
| `DB_NAME` | `${{MySQL.MYSQLDATABASE}}` | `railway` |
| `DB_SSL` | `true` | Required for MySQL 9 TLS handshake |
| `DB_SSL_REJECT_UNAUTHORIZED` | `false` | Accepts Railway MySQL's self-signed CA |
| `APP_PUBLIC_URL` | `https://tutor.balalpoulo.com` | Used in email & Stripe return links |
| `API_PUBLIC_URL` | `https://tutor-api.balalpoulo.com` | Active custom API domain |
| `CORS_ORIGIN` | `https://tutor.balalpoulo.com,https://tutor-api.balalpoulo.com,https://professor-owl.pages.dev,http://localhost:4200,capacitor://localhost,http://localhost,https://localhost` | Comma-separated allowed origins (`APP_PUBLIC_URL`, `API_PUBLIC_URL`, and same-origin requests are also auto-allowed) |
| `TTS_CACHE_DIR` | `/data/tts-cache` | Stored on persistent Railway Volume |
| `PUBLIC_VIDEOS_DIR` | `/data/videos` | Stored on persistent Railway Volume |
| `GEMINI_API_KEY` | *(secret)* | Powers homework analysis, stories, quizzes, reading eval |
| `ELEVENLABS_API_KEY` | *(secret)* | Powers Tutor Balal voice synthesis |
| `ELEVENLABS_VOICE_ID` | `EXAVITQu4vr4xnSDxMaL` | Voice ID |
| `OWNER_EMAILS` | `amadou4life@gmail.com` | Grants Owner/Admin Console access (`/admin`) |
| `EMAIL_PROVIDER` | `resend` | Active via Resend (see [docs/EMAIL_OPERATIONS.md](./docs/EMAIL_OPERATIONS.md)) |
| `RESEND_API_KEY` | *(secret)* | Active Resend sending key |
| `EMAIL_FROM` | `Tutor Balal <tutor@balalpoulo.com>` | Verified on `balalpoulo.com` |
| `EMAIL_REPLY_TO` | `tutor@balalpoulo.com` | Routes parent replies cleanly |
| `ENABLE_EMAIL_SCHEDULER` | `true` | Runs parent digest scheduler |
| `STRIPE_SECRET_KEY` | *(secret)* | See Section 5 |
| `STRIPE_WEBHOOK_SECRET` | *(secret)* | See Section 5 |
| `STRIPE_PRICE_MONTHLY` | `price_...` | See Section 5 |
| `STRIPE_PRICE_ANNUAL` | `price_...` | See Section 5 |
| `STRIPE_TRIAL_DAYS` | `7` | Free trial length for new families |
| `STRIPE_ENFORCE_PAYWALL` | `false` / `true` | Flip to `true` after testing billing |
