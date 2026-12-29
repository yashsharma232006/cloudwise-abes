# CloudWise — Service-Model & Cloud Cost Advisor

## 1. Project Overview

- **Project Name:** CloudWise
- **Student Name:** Yash Sharma
- **University Roll Number:** `2500320101347`
- **Section:** CSE 3
- **Problem Chosen:** Problem 2 — CloudWise (ABES Cloud Hackathon 2026, Course 25VA302)
- **Summary (15 words or fewer):** Advises IaaS/PaaS/SaaS and deployment models, compares ABES Cloud costs, and simulates 24-hour auto-scaling.

---

## 2. System Parameters

All system parameters and the entire fictional **ABES Cloud** rate card live in a **single config file**:

- **File:** [`src/config/abesCloud.ts`](src/config/abesCloud.ts)

| Parameter | Value | Config Key |
| --- | --- | --- |
| Target utilisation | `70%` per instance (`0.7`) | `SYSTEM_PARAMETERS.targetUtilisation` |
| Minimum instances | `1`, at every hour | `SYSTEM_PARAMETERS.minInstances` |
| Scale-up delay | `1 hour` (new instance serves traffic only from next hour) | `SYSTEM_PARAMETERS.scaleUpDelayHours` |
| Billing month | `30 days` (`720 hours`) | `SYSTEM_PARAMETERS.daysPerMonth`, `hoursPerMonth` |
| On-premise amortization | `36 months` | `SYSTEM_PARAMETERS.onPremAmortizationMonths` |

**Core Formula:**

```text
instancesNeeded(hour) = max(minInstances, ceil(requestsPerSecond / (instanceCapacity × targetUtilisation)))
```

All recommendation rules (`S1–S4`, `D1–D4`) are defined in [`src/lib/cloudwise/recommend.ts`](src/lib/cloudwise/recommend.ts) and rendered live on the **`/how-we-decide`** page so code and documentation never drift.

---

## 3. Technical Architecture

![CloudWise Architecture Diagram](docs/architecture.png)

| Layer | Platform / Technology | Service Model | Why Chosen |
| --- | --- | --- | --- |
| **Frontend (UI)** | Next.js App Router (React 19, Tailwind CSS, Recharts) on **Vercel Hobby** | **PaaS** | Zero-config HTTPS hosting, global edge CDN, SSR for shareable `/scenario/[id]` pages, and automatic deployments from GitHub. |
| **Backend (API)** | Next.js Route Handlers as Serverless Functions on **Vercel Hobby** | **PaaS** | Stateless, scales to zero when idle (zero cost), automatic `VERCEL_GIT_COMMIT_SHA` exposed on `GET /health`, and co-located with UI. |
| **Database** | **Neon Free** or **Supabase Free** (PostgreSQL) | **PaaS / DBaaS** | Durable cloud persistence for saved scenarios and side-by-side comparison; app restarts never lose data. |
| **Object Storage** | Not required (PDF reports generated client-side via `jspdf`) | — | Keeps deployment zero-cost and avoids unnecessary external buckets. |
| **Source Code & CI/CD** | **GitHub** (public repository) connected to Vercel | **SaaS** | Version history inside the 48-hour window and automatic preview/production deploys on push. |
| **Optional AI Bonus** | **Hugging Face Inference API** (card-free token, optional) | **SaaS / Managed API** | Converts plain-English workload descriptions into form inputs; falls back transparently to a deterministic rule parser when `HF_TOKEN` is unset. |

**Deployment Model of CloudWise itself:** **Public Cloud** (multi-tenant free tiers on Vercel, Neon/Supabase, and GitHub), completely **stateless** (no user data lives in server memory or local disk), with **zero secrets committed** to source control.

---

## 4. Proof of Zero Cost

Every service used runs strictly on its free tier:

- **Vercel Hobby** (Free, personal/non-commercial; pauses on limit, never billed)
- **Neon Free** *or* **Supabase Free** PostgreSQL (Free forever tier; no card required)
- **GitHub Free** (Public repository)
- **Hugging Face Inference API** *(optional — free tier; app also works without any key)*

**Confirmation:** No credit or debit card was entered on any platform, and no paid plan, pay-as-you-go upgrade, or billing-backed trial was started.

---

## 5. Scaling to 800 Users

If all **800 students** open CloudWise at the exact same moment:

1. **Static & UI delivery:** Next.js pages served through Vercel's edge CDN easily handle 800 concurrent visitors with negligible load.
2. **Pure estimation (`/` and `POST /api/estimate`):** The calculation engine runs entirely in CPU memory in < 2 ms per request and requires zero database queries. Vercel automatically spawns parallel serverless function instances to handle burst concurrency.
3. **What fails first:** **PostgreSQL connection exhaustion** on the free database tier (`Neon Free` or `Supabase Free`) if hundreds of users simultaneously hit **Save Scenario** (`/api/scenarios`) or load uncached `/scenario/[id]` SSR pages during a cold start, plus free-tier compute/connection limits (and Vercel Hobby's function concurrency cap on sustained floods).
4. **How elasticity handles it:**
   - **Frontend/API layer:** Serverless horizontal auto-scaling spins up additional stateless function instances on demand and scales back to zero when idle.
   - **Database layer:** Enable PgBouncer / **Neon pooled connection string** (`-pooler` hostname) or Supabase Supavisor transaction pooling so hundreds of short-lived serverless invocations share a small pool of DB connections.
   - **Read caching:** Add HTTP `Cache-Control` / CDN caching on immutable `/scenario/[id]` GET reads (since saved scenarios are immutable snapshots) so repeated evaluator clicks never even hit Postgres.

---

## 6. Setup and API

### Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template (never commit .env.local)
cp .env.example .env.local

# 3. Verify calculation engine formulas against Page 1 parameters
npm run test:engine

# 4. Run development server
npm run dev
```

Open `http://localhost:3000`.

> Optional PostgreSQL schema: run [`db/schema.sql`](db/schema.sql) in your Neon/Supabase SQL editor (CloudWise also runs `CREATE TABLE IF NOT EXISTS` automatically on first database request).

### Environment Variables (from `.env.example`)

| Variable Name | Required | Purpose |
| --- | --- | --- |
| `ROLL_NO` | Yes | University roll number returned by `GET /health` |
| `GIT_COMMIT_SHA` | Optional | Short commit override for local testing (Vercel injects `VERCEL_GIT_COMMIT_SHA` automatically) |
| `DATABASE_URL` | Yes (for save/compare) | Neon or Supabase PostgreSQL connection string |
| `HF_TOKEN` | Optional | Card-free Hugging Face API token for AI plain-English workload auto-fill |
| `HF_MODEL` | Optional | Override default HF model (`Qwen/Qwen2.5-7B-Instruct`) |
| `EVALUATOR_EMAIL` | Optional | Evaluator test login email for `/login` |
| `EVALUATOR_PASSWORD` | Optional | Evaluator test login password for `/login` |
| `SESSION_SECRET` | Optional | Secret key used for HMAC-signing the optional `/login` cookie |

### API Endpoints

#### `GET /health`
Returns deployment verification JSON matching the repository commit:
```json
{
  "roll_no": "2500320101347",
  "problem": 2,
  "commit": "a1b2c3d"
}
```

#### `POST /api/estimate`
Validates a workload JSON payload and returns the complete recommendation, 30-day cost comparison (compute, storage, transfer separated), 24-hour elasticity simulation, optimal mixed plan, and 48-month break-even analysis.

Example request:
```bash
curl -X POST http://localhost:3000/api/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "users": 800,
    "trafficCurve": [10,8,5,5,8,15,35,80,190,290,320,280,210,270,310,295,220,120,80,65,55,40,25,15],
    "storageGb": 500,
    "dataOutGb": 1200,
    "needsOsControl": false,
    "dataMustStayOnCampus": true
  }'
```

Returns HTTP `200` with JSON keys: `systemParameters`, `workload`, `recommendation`, `costs` (including `primaryComparison`, `mixedPlan`, `breakEven`), and `simulation` (`hourlySeries`, `overProvisioningWastePct`, `monthlySavingsInr`, `slaBreachHours`). Invalid payloads return HTTP `400` with field-level Zod validation details.

#### `GET /api/scenarios` & `POST /api/scenarios`
Lists saved scenarios or persists a new scenario in PostgreSQL and returns its shareable URL (`/scenario/{id}`).

#### `GET /api/scenarios/[id]` & `DELETE /api/scenarios/[id]`
Retrieves or deletes a saved scenario by ID.

#### `POST /api/parse-workload` *(Optional AI Bonus)*
Accepts `{ "prompt": "plain English workload description" }` and returns a structured workload JSON to auto-fill the form (uses Hugging Face Inference API if `HF_TOKEN` is set, else deterministic rule parser).

#### `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`
Optional stateless HMAC-signed cookie authentication for `/login` using environment-variable credentials.

---

## 7. Important Links

- **Live Deployed Frontend:** https://cloudwise-abes-lake.vercel.app/
- **Health Endpoint:** https://cloudwise-abes-lake.vercel.app/health
- **Public GitHub Repository:** https://github.com/yashsharma232006/cloudwise-abes
- **Demo Video (2–3 min):** `[ADD UNLISTED YOUTUBE OR DRIVE URL]`
- **Architecture Diagram:** [docs/architecture.png](docs/architecture.png) (also vector source at [`docs/architecture.svg`](docs/architecture.svg))

---

## 8. Declaration

I declare that this project is my own individual work completed within the 48-hour hackathon window, and I can explain every file and make a live change during the viva.

**AI Tools Used:**
- Used **Google Antigravity** (AI coding assistant) for initial project scaffolding, UI component layout, SVG architecture diagram generation, and documentation drafting. All ABES Cloud rate card values, system parameters, decision rules (`S1–S4`, `D1–D4`), calculation verification tests, environment variables, and cloud deployments were reviewed, tested, and understood by me.
