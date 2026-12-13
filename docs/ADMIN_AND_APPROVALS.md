# Tutor Balal — Admin Console, Usage Analytics & Approval Gate Guide

Access the Control Center at **`https://tutor.balalpoulo.com/admin`** (or `/admin/login`) using an `owner` or `admin` account (`amadou4life@gmail.com`). Regular parent accounts never see the Admin tab and are blocked on all `/api/admin/*` endpoints (`403 ADMIN_REQUIRED`).

---

## 1. 📊 Usage & Approvals Tab (Default View)

Tracks real engagement across `homework_sessions`, `reading_sessions`, `skill_quest_runs`, `finance_sessions`, and returning logins (`parents.last_login_at`):

- **Top KPI Cards:**
  - **Total Signups** (`+X in last 7d` & total child profiles)
  - **Actively Using (7d)** (% of approved families with ≥1 lesson in last 7d or prior lessons + recent login)
  - **Signed Up — Not Using** (*Never Started* with 0 lessons ever, plus *Dormant 30d+* and *Cooling Off 8–30d*)
  - **Pending Approval** (with badge count whenever accounts wait for review)
  - **Open Errors (24h)**
- **Pending Approval Queue:** Pinned at the top whenever free signups are waiting, with 1-click **✅ Approve** (sends welcome email), **🚫 Reject**, and **🗑️ Delete Spam** (Owner-only).
- **Filterable Family Directory:** Filter in 1 click by `All`, `⏳ Pending`, `🟢 Active`, `⚪ Not Using`, `🟡 Cooling`, or `🚫 Rejected`, or search by name, email, or child name.

---

## 2. 🛡️ Free-Mode Account Approval Gate & Anti-Spam

- Controlled by **`Require Approval When Free`** (default **ON**, toggleable in `/admin → 🎛️ Features & Payments` or the Usage tab):
  - **When Payments are OFF + Gate is ON:** New non-staff signups enter `approval_status = 'pending'`. No JWT token is issued, so unapproved accounts cannot sign in or call Gemini/ElevenLabs endpoints. You receive an Owner email alert and approve real families in 1 click.
  - **When Payments are ON:** New signups are auto-approved immediately (no manual bottleneck for paying/trial customers).
- **Built-in Anti-Bot Defenses:** Registration includes an invisible honeypot field (`website`) and a tighter **5 registrations / hour / IP** rate limit.
- **Immediate Revocation:** Blocking or rejecting an account invalidates its auth access cache immediately (`requireAuth` blocks further API calls with `403 ACCOUNT_REJECTED`).

---

## 3. 🎛️ Features & Payments Tab

- **Master Switch — `Payments: OFF / ON`:**
  - **OFF (Free Mode):** Public pricing cards (`$12.99/mo` & `$99/yr`), "7-Day Free Trial" buttons, and Parent Dashboard billing cards are completely hidden. All enabled modules are free.
  - **ON:** Public pricing cards, dynamic trial-day labels, and Stripe upgrade buttons appear automatically with no redeploy needed.
- **Paywall Enforcement (`Soft` vs. `Enforced`):** When Payments are ON, decide whether Paid modules are locked for expired-trial families (`Enforced`) or stay open while allowing voluntary upgrades (`Soft`). Owner & Admin accounts always bypass locks for testing.
- **9 Per-Module Toggles:** Independently **Enable / Disable** and mark **Free / Paid** for:
  - Core modules: `math`, `reading`, `quests`, `finance`, `rewards`
  - AI & voice features: `ai_homework_scan`, `ai_story_maker`, `ai_mini_lesson`, `elevenlabs_voice`

---

## 4. 🚨 Error Logs, 📧 Emails & 👨‍👩‍👧 Families Tabs

- **Error Logs (`/admin → 🚨 Error Logs`):** Captures backend 5xx/429 failures, Gemini/ElevenLabs/DB/email errors, and uncaught frontend crashes (with tokens/passwords automatically redacted). Filter by status, source, severity, or keyword, resolve entries, or clear resolved logs.
- **Emails & Reports:** Global email kill switch, auto-scheduler toggle, daily manual send cap, live test email button, and recent delivery log.
- **Families:** Inspect family subscriptions, configure per-family digest frequency, preview/send progress emails, and grant/revoke `admin` roles (Owner-only).
