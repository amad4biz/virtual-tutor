# Tutor Balal — Email Operations Guide

**Live Status:** ✅ **Active via Resend** (`Tutor Balal <tutor@balalpoulo.com>`, `Reply-To: tutor@balalpoulo.com`, DKIM verified on `balalpoulo.com`).

---

## 1. All 5 Emails Built Into Tutor Balal

| # | Email | Trigger | Recipient | Source | Admin Kill Switch? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Parent Email Verification**<br>*"🦉 Verify your Tutor Balal parent email"* | Instant signup (when approval gate is OFF) or clicking **Resend Verification** in Parent Dashboard (24h single-use token) | Parent | `backend/routes/auth.js` | No — always sends |
| **2** | **Password Reset**<br>*"🔐 Reset your Tutor Balal parent password"* | Clicking **Forgot Password** on `/auth` (30m single-use token) | Parent | `backend/routes/auth.js` | No — always sends |
| **3** | **New Pending Signup Alert**<br>*"🛡️ New Tutor Balal signup waiting for approval"* | Whenever a new family registers while Free-Mode Approval Gate is ON | Owner (`OWNER_EMAILS`) | `backend/routes/auth.js` | No — always sends |
| **4** | **Account Approved Welcome**<br>*"🎉 Your Tutor Balal family account is approved!"* | Clicking **✅ Approve** on a pending family in `/admin` | Parent | `backend/routes/admin.js` | No — always sends |
| **5** | **Parent Progress Update Digest**<br>*"🦉 Weekly / Daily Learning Update for {Child}"* | Automatic daily/weekly scheduler OR manual **Send Now** in Parent Dashboard / `/admin` (includes missed reading words, coaching tips & 1-click Unsubscribe) | Parent (up to 2 addresses) | `backend/services/emailScheduler.js` & `parentReportBuilder.js` | **Yes** — requires **Global Email Sending: ON** in `/admin → 📧 Emails & Reports` |

---

## 2. Production Configuration (Railway `professor-owl-api`)

| Variable | Value |
| :--- | :--- |
| `EMAIL_PROVIDER` | `resend` |
| `RESEND_API_KEY` | *(secret stored in Railway)* |
| `EMAIL_FROM` | `Tutor Balal <tutor@balalpoulo.com>` |
| `EMAIL_REPLY_TO` | `tutor@balalpoulo.com` |
| `ENABLE_EMAIL_SCHEDULER` | `true` |
| `OWNER_EMAILS` | `amadou4life@gmail.com` |

---

## 3. Day-to-Day Operations & Monitoring

- **1-Click Test Delivery:** Open `https://tutor.balalpoulo.com/admin` → **📧 Emails & Reports** → click **🧪 Send Test Email to Me** anytime to confirm live Resend delivery.
- **Enable Scheduled Digests:** In `/admin → 📧 Emails & Reports`, toggle **Global Email Sending** ON when you want opted-in families to receive automated daily/weekly digests (and optionally control the daily manual send cap per family).
- **Failure Visibility:** Any Resend or SMTP delivery failure is automatically logged to **`/admin → 🚨 Error Logs`** under `source: email` (with secrets scrubbed).
