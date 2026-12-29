# Submission Checklist & Viva Prep Guide — Problem 2 (CloudWise)

## 1. Google / Microsoft Form Fields

| Form Field | What to Enter |
| --- | --- |
| University roll number | `2500320101347` |
| Full name | `Yash Sharma` |
| Section | `CSE 3` |
| Problem chosen | `2 CloudWise` |
| Deployed frontend URL | `https://cloudwise-abes-lake.vercel.app/` |
| Backend /health URL | `https://cloudwise-abes-lake.vercel.app/health` |
| Public GitHub repository URL | `https://github.com/yashsharma232006/cloudwise-abes` |
| Demo video link (2 to 3 min) | Unlisted YouTube or Google Drive (Anyone with link can view) |
| Architecture diagram | Upload `docs/architecture.png` (or PDF exported from `docs/architecture.svg`) |
| Cloud services used for each layer | `Frontend: Vercel Hobby (PaaS) | Backend: Vercel Serverless Functions (PaaS) | Database: Neon Free PostgreSQL (DBaaS) | Object Storage: None needed (client-side PDF) | Source & CI/CD: GitHub Public Repo (SaaS) | Optional AI Bonus: Hugging Face free Inference API (SaaS)` |
| Test login for evaluators | Set `EVALUATOR_EMAIL`, `EVALUATOR_PASSWORD`, `SESSION_SECRET` in Vercel env vars and paste the demo email/password here. Note that public calculator, `/scenario/[id]`, `/compare`, and `/health` also work directly without sign-in. |
| AI tools used and what for | `Used Google Antigravity (AI coding assistant) for initial project scaffolding, UI components, architecture SVG diagram, and documentation drafting. I reviewed and tested all ABES Cloud rate card math, system parameters, and deployment settings myself.` |
| Declaration checkbox | Check after verifying you can explain every file in the repo. |

---

## 2. Deployment Checklist (Zero-Cost!)

1. **Create a free Neon (or Supabase) PostgreSQL database** (use college email, **no credit card**).
   - Copy the **pooled** connection string (`DATABASE_URL`).
   - Optionally run `db/schema.sql` in the SQL editor (the app also auto-creates the table).
2. **Push this repo to a PUBLIC GitHub repository** from your own GitHub account.
   - Confirm `.env.local` is NOT committed (`.gitignore` already ignores it).
   - Make steady commits as you test/customize!
3. **Import the GitHub repo into Vercel Hobby** (college email, **no credit card**).
   - Add Environment Variables in Vercel Project Settings:
     - `ROLL_NO` = `2500320101347`
     - `DATABASE_URL` = your Neon/Supabase Postgres URL
     - *(Optional)* `EVALUATOR_EMAIL`, `EVALUATOR_PASSWORD`, `SESSION_SECRET`
     - *(Optional)* `HF_TOKEN` (card-free Hugging Face read token)
   - Deploy!
4. **Verify after deployment:**
   - Open `https://<your-app>.vercel.app/health` → confirm `roll_no`, `"problem": 2`, and `commit` matching your latest GitHub commit!
   - Test saving a scenario → open `/scenario/<id>` in an incognito window!
   - Test `/compare` with two saved scenarios!
   - Test `POST /api/estimate` using `curl` or Postman!
   - Keep the app open once a day for 7 days so Neon/Supabase never pauses!
   - **Do NOT push or redeploy after the Hour 48 deadline.**

---

## 3. 2–3 Minute Demo Video Script

- **0:00–0:25 — Intro & Live `/health`**: State your name, roll number, Problem 2 (CloudWise). Show the live Vercel URL and `/health` returning your roll number, problem `2`, and GitHub commit SHA.
- **0:25–1:00 — Advisor & Templates + AI Bonus**: Type a plain-English workload description into the auto-fill bar, then click **College ERP** and **Food Delivery** templates. Highlight how Service Model + Deployment Model recommendation changes with transparent reasons. Open **How We Decide** briefly.
- **1:00–1:45 — Cost Comparison & Elasticity Simulator**: Show Compute, Storage, and Transfer broken down separately. Switch the simulated instance tier in the 24-hour Elasticity chart, point out **Over-provisioning waste %**, **Money saved by scaling**, and the **red SLA breach dots** caused by the 1-hour scale-up delay.
- **1:45–2:15 — Bonus Features**: Show the **Mixed Plan Optimizer** (reserved base + on-demand burst), **48-month Break-Even Chart**, and click **Export PDF Report**.
- **2:15–2:45 — Persistence, Compare & REST API**: Click **Save & Generate Share Link**, open `/scenario/{id}` in a new tab, open `/compare` with two scenarios, and briefly run a `POST /api/estimate` request (or show its JSON response).
- **2:45–3:00 — Architecture & Zero-Cost Wrap-up**: Show `docs/architecture.svg` and confirm 100% free tier deployment with no card entered.

---

## 4. Viva Prep (3 Minutes — Quick Reference)

- **Where are the system parameters set?**
  - Single file: `src/config/abesCloud.ts` (`targetUtilisation: 0.7`, `minInstances: 1`, `scaleUpDelayHours: 1`).
- **Common live-change request during viva:**
  - *"Change target utilisation from 70% to 80% (or scale-up delay from 1 to 2 hours) and redeploy."*
  - Edit one line in `src/config/abesCloud.ts` → run `npm run test:engine` (if updating assertions too) or `git add . && git commit -m "chore: update target utilisation" && git push` → Vercel automatically redeploys in ~45 seconds! Both the UI, `/how-we-decide`, PDF export, and `POST /api/estimate` update automatically!
- **How does CloudWise calculate instances needed?**
  - `src/lib/cloudwise/simulator.ts` → `calculateInstancesNeeded(rps, capacity) = Math.max(minInstances, Math.ceil(rps / (capacity * targetUtilisation)))`.
- **How does the 1-hour scale-up delay work?**
  - At hour `h`, if `needed > ready`, active capacity stays capped at `ready` during hour `h` (causing an SLA breach), and the newly requested capacity arrives at hour `h + scaleUpDelayHours`. Scale-down takes effect immediately.
- **How does the Mixed Plan optimizer work?**
  - `src/lib/cloudwise/costs.ts` loops over all 3 VM sizes (Small, Medium, Large) and every possible reserved base count `r = 0..peak`, calculating `reservedCompute + onDemandBurstCompute`, and picks the global minimum.
- **What happens if 800 students open your app at once?**
  - Static UI loads via Vercel edge CDN; `POST /api/estimate` is pure stateless compute (<2 ms) and auto-scales horizontally. **First bottleneck:** free-tier PostgreSQL connection pool limit on simultaneous saves. **Fix:** pooled Neon/Supabase connection string (`-pooler`) + CDN caching for immutable `/scenario/[id]` reads.
- **Why is your app stateless?**
  - No scenario or session lives in server memory or local disk. Scenarios live in PostgreSQL; optional login uses an HMAC-signed HTTP-only cookie.
