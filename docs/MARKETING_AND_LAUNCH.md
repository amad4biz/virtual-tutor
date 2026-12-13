# Tutor Balal — Marketing & Soft-Launch Playbook

Launching first to your kids’ classmates’ parents is the strongest possible starting move: you already have real-world trust, shared grade-level homework/spelling lists, and zero ad cost.

---

## 1. Your "Founding School Families" Offer

Keep the offer dead simple, generous, and zero-friction (no credit card required right now):

- **Phase 1 (Now — Payments OFF):** Give classmates’ families **free access through the end of the school year (or 3–6 months free)**.
- **Phase 2 (When you turn Payments ON later):** Lock in a **Founding Family 50% Lifetime Discount** (e.g., **$49/year** instead of $99/year, or **$6.49/mo**) — and let them know upfront they will *never* be surprise-billed because you aren't collecting cards today.
- **Why this works right now with your live setup:**
  - Public pricing cards and "7-Day Free Trial" labels are **hidden** while Payments are OFF.
  - Your **Free-Mode Approval Gate** is **ON**, so when a classmate’s parent signs up, you receive an email alert, click **✅ Approve** in `/admin`, and they get their welcome email — while bots stay blocked.

---

## 2. Copy-Paste Outreach Messages

> **Tip:** Always link first-time parents to **`https://tutor.balalpoulo.com/about`** so they read your personal parent story first.

### A. Short Group Text / WhatsApp / Class Parent Chat
> Hey everyone! Quick share — I built a free, ad-free web app called **Tutor Balal** at home to help my two kids practice reading out loud, math homework (it teaches step-by-step without spoiling the answer), and their weekly spelling lists.
>
> Since we’re all in the same boat with elementary homework, I’d love to give any parents in the class **free access for the next few months** (plus a founding family discount if I ever charge later — no card needed).
>
> Here’s the short story behind why I built it: https://tutor.balalpoulo.com/about
>
> It works right on an iPad, phone, or laptop (you can even install it to your home screen). Just sign up and I’ll approve your account right away — and please tell me honestly what works or what I should improve!

### B. 1-on-1 Text to 5–10 Closer Parents (Highest Conversion)
> Hey [Name]! Random question — I built a little learning app for my two kids to practice reading out loud, math, and their school spelling words without ads or screen-time junk. Would you and [Child's Name] want free access for a few months to try it out? I'd genuinely love honest parent feedback.
>
> You can check it out here: https://tutor.balalpoulo.com/about (no credit card or anything — I just approve accounts manually to keep spam out).

### C. Respectful Note for Your Kids’ Teachers
> Hi [Teacher's Name],
>
> Thank you so much for everything you do for [Child's Name]! As a side project at home, I built a small, COPPA-safe, zero-ad practice app (**Tutor Balal**) for my two kids to practice reading out loud, math concepts (using hints and Twin Problems so it never gives away homework answers), and their weekly spelling lists.
>
> If you ever think other families in the class might find it helpful for 10-minute home practice, I’m happy to give our school families free access through the end of the school year. Totally zero pressure — just wanted to share! https://tutor.balalpoulo.com/about
>
> Best,
> Thierno

---

## 3. 4-Week Soft-Launch Roadmap

### Week 1 — Inner Circle (5–10 Classmate Families)
- Send the **1-on-1 text** to 5–10 parents you know well.
- Approve each account in **`/admin → 📊 Usage & Approvals`**.
- Check daily:
  - `/admin → 🚨 Error Logs` (fix any real-world iPhone/iPad/Android quirk immediately).
  - `/admin → 📊 Usage & Approvals` → watch **Actively Using (7d)** vs. **Never Started**.
- **Day 3 gentle follow-up** for *Never Started* families: *"Hey! Thanks for signing up — if you want a super easy first try, tap **Reading** and let [Child] read one 1-minute story out loud, or paste this week’s spelling words in **Quests**!"*

### Week 2 — Weekly Spelling Lists & Reading Streaks Hook
- Record a quick **30-second screen recording on your phone** showing:
  1. Pasting this week’s school spelling list into **Quests**
  2. A child reading 2 sentences out loud in **Reading Coach** with Tutor Balal’s voice feedback
  3. Setting a **Family Prize Challenge** (*"Earn 30 stars → Pizza Night!"*)
- Share that 30-second clip + link in the class parent WhatsApp/Facebook group.

### Week 3 — Social Proof & Grade-Wide Referral
- Check `/admin → 📊 Usage & Approvals` → filter by **🟢 Active (7d)**.
- Ask your 3–5 most active parents for a 1-sentence quote for the homepage (first name only, e.g., *"Sarah, Grade 3 mom"*), and invite them to share with 1 friend/family member with K–6 kids.

### Week 4+ — Organic Growth Before Paid Ads
1. **Short-Form Parent Demo Videos (Reels / TikTok / YouTube Shorts):**
   - *"I’m a dad of two, and I got tired of AI just handing my kid the math answer — so I built this."*
   - *"How my kids actually practice reading out loud for 10 minutes without arguing."*
   - *"Teaching elementary kids about money (coins, saving jars & lemonade stand profit) in 5 minutes a day."*
2. **Local Parenting & Homeschool Groups:** Share your story (`/about`) + free early-access invite where allowed.
3. **Turn On Paid Plans When Ready:** Configure Stripe keys & webhook (see [DEPLOYMENT.md](../DEPLOYMENT.md)), create `FOUNDING50` / `SCHOOLFREE` Stripe promo codes for early supporters, and flip **💳 Enable Payments** ON in `/admin`.

---

## 4. Metrics to Watch in `/admin` Before Turning On Payments

| Metric | Target Before Paid Launch | Meaning |
| :--- | :--- | :--- |
| **Activation Rate** (Approved with ≥1 lesson) | **≥ 60%** | Onboarding & child setup are clear |
| **Actively Using (7d)** | **10–15+ weekly families** | Real repeat habit without reminders |
| **Open Errors (24h)** | **0** | Stable across phones, tablets & browsers |
| **Parent Digest Opt-Ins** | **≥ 40% of active families** | Parents value weekly progress summaries |
