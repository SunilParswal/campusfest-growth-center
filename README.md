# CampusFest Growth Center — RISA Labs Growth APM Assignment

**Candidate:** Sunil Parswal  
**Selected Track:** Challenge A — Attendee Growth (Maximize Verified Unique External Visitors)  
**Target City:** Bengaluru (Bengaluru Urban, Tier 1 India)  
**Strategy Deck (3 Slides):** [CampusFest_Growth_Strategy_3_Slides.pdf](docs/CampusFest_Growth_Strategy_3_Slides.pdf) ([HTML source](docs/strategy-slides.html))  
**Live GitHub Repository:** https://github.com/SunilParswal/campusfest-growth-center  
**Live Deployed Application (Vercel):** https://campusfest-growth-center-khaki.vercel.app

---

## 1. Problem Statement
Design a defensible, data-driven attendee growth strategy for a major two-day Tier 1 Indian college festival and build a **functional Growth Center** web application—combining a live analytics dashboard, campaign management, task execution tracking, and an embedded AI Growth Analyst grounded in the live database.

---

## 2. Challenge Selection & Comparative Dataset Assessment

We audited both raw Excel workbooks exported from the assignment PDF links before selecting a track:

| Dimension | Challenge A: Attendee Growth (`attendee_dataset.xlsx`) | Challenge B: Sponsorship Growth (`sponsor_dataset.xlsx`) |
|---|---|---|
| **Dataset Footprint** | 11 sheets, **27,965 raw rows** (27,939 deduplicated records) | 12 sheets, **2,143 raw rows** (2,137 deduplicated records) |
| **Financial & Budget Data** | **Complete:** 481 daily marketing rows with real INR net spend (`₹2,74,000` including 4 negative vendor credits) vs. versioned budget (`₹2,40,000` → `₹3,00,000`). | **Missing:** `confirmed_value_inr` (`₹22,40,000` total; `₹20,00,000` cash, `₹2,40,000` in-kind) is explicitly **not cash collected** (*"No tax or cash receipt model"*). **Zero** campaign spend/budget records exist. |
| **Funnel & Telemetry Depth** | Full funnel: anonymous daily metrics (`impressions`, `clicks`, `sessions`), 3,685 `People`, 11,650 `Interest_and_Engagement` events, 2,840 `Registrations`, 5,907 `Registration_History` states, 3,370 `Check-ins`. | 180 `Brands`, 270 `Sponsor_contacts`, 6 campaigns (`SC01`–`SC06`), 950 `Sponsor_interactions`, 433 `Brand_qualification` rows, 58 `Partner_opportunities`, 228 `Opportunity_history` rows, 3 `Sponsor_activations`. |
| **Hidden Bottlenecks** | `C02` + `C03` burned **55.5% of spend (`₹1,52,000`)** for **25.1% of visitors (515)**; 575 confirmed no-shows; zero-lift nurture email blasts; 88 waitlisted + 29 interested + 183 cancelled; 60 gate-denied/pending people. | Cold outbound (`SC01`, `SC03`, `SC06`) produced **0 confirmed deals** from 33 opportunities while warm/inbound (`SC02`, `SC04`, `SC05`) closed all 24 deals; Kabir Shah owns 126/180 brands (70%). |
| **Prompt Fit** | Supports **100% data-backed** budget utilization, CAC, funnel conversion, time-series trends, and AI simulations without fabricating historical spend or collection receipts. | Requires simulating core Challenge B metrics (*"cash collected before festival"*, *"collection timelines"*, *"budget allocation"*) absent from the source data. |

**Decision:** **Challenge A (Attendee Growth)** was selected because every dashboard metric, CAC calculation, conversion diagnostic, and AI simulation can be computed directly from historical source telemetry. Furthermore, an embedded Excel threaded comment on `Targets!A2` (`xl/comments1.xml`) explicitly notes *"let them pick the target. this is small"* / *"this is previous year target their team had"*, confirming `2,200` was only the prior-year baseline.

---

## 3. City Selection: Bengaluru (Bengaluru Urban)

| Criterion | Evidence & Classification |
|---|---|
| **Target Audience & Density** | **[Researched Fact — AISHE]** Bengaluru Urban ranks **#1 district in India** for college density with **1,106–1,148 colleges**; Karnataka has a **41.8% GER** and ~69 colleges per lakh eligible youth (vs. 32 national median). |
| **College Ecosystem** | **[Researched Fact]** Flagship campus cluster (IISc, IIIT-B, IIM-B, NLSIU, RVCE *8th Mile*, BMSCE *Utsav* 30k–40k cumulative, PES *Aatmatrisha* 20k–30k cumulative, Christ, MSRIT, Jain) creates deep competition and club culture without one cross-city unified fest. |
| **Corporate & Sponsor Fit** | **[Researched + Dataset]** India's highest density of D2C, EV mobility, EdTech, and tech startups—mirroring synthetic dataset sponsor categories (*Beardo*, *Mosaic Mobility*, *Maple Devices*, *Aster Learning*). |
| **Accessibility & Execution** | **[Researched Fact — BMRCL]** Namma Metro carries **7.57–8.51 lakh** average daily riders (peaking at **10.82 lakh**), linking major campus corridors cleanly with temperate April weekend weather. |

---

## 4. Dataset Analysis, Cleaning & Baseline Metrics (`CampusFest 2025`)

### Data Cleaning Rules Applied (`scripts/build-baseline.mjs` & `src/lib/analytics.ts`)
1. **Deduplication on Stable IDs:** Removed **2** duplicate rows in `Daily Marketing` (`AD-C01-0228`, `AD-C03-0213` → 481 unique), **4** in `Registration History` (`RH000101`, `RH000556`, `RH001112`, `RH002023` → 5,907 unique), and **20** in `Check-ins` (`CHK000001`–`CHK000020` → 3,370 unique).
2. **External Audience Isolation:** Filtered `People` (`3,685` total) to **`3,625 external`** individuals, excluding **60 non-external records** (`40 internal`, `10 staff`, `10 test`). Caught and excluded 20 internal/staff/test check-ins (`N0002`–`N0015` appeared under `C06 Organic Search`).
3. **Identity vs. Display Name:** Preserved `person_id` joins rather than `person_name` (3 display names repeat across 6 distinct people: `Pranav Menon`, `Karan Batra`, `Harsh Kapoor`).
4. **Asia/Kolkata (`+05:30`) End-of-Day Snapshots:** Cutoff filter selects latest eligible `targets` and latest full-state `registration_history` version per `registration_id` with `effective_at <= YYYY-MM-DDT23:59:59+05:30`.
5. **Verified Admission Rule:** Counted unique external `person_id`s where `result = 'admitted'` AND `verification = 'verified'`. Excluded **50 `denied|verified`** and **30 `pending|unverified`** attempts (60 unique external people never admitted).
6. **Net Ledger Spend:** Included all 4 negative vendor-credit rows (`-₹1,000`, `-₹3,000` on Apr 10; `-₹2,000` on Apr 16; `-₹500` on Apr 18) for net spend of **`₹2,74,000`**.

### Audited Baseline Metrics (Deduped Historical Actuals at `2025-04-20`)
- **Targets (`Attendee revised plan`, Mar 15):** 3,600 identified leads | 3,200 registrations | **2,200 unique external visitors** | ₹3,00,000 budget (upgraded from Launch Plan: 3,200 / 2,800 / 1,800 / ₹2,40,000).
- **Overall Funnel:** `1,029,015` impressions → `32,070` clicks (`3.12%` CTR) → `24,645` landing sessions → `3,625` identified external people (`3,500` campaign + `125` walk-in) → `2,800` external registrations (`80.0%` campaign Lead→Reg) → `2,500` confirmed (`89.3%`, plus `183` cancelled, `88` waitlisted, `29` interested) → **`2,050` unique verified external visitors** (`1,925` registered at **`77.0%` show-up** + `125` walk-ins).
- **Goal Variance:** **-150 visitors (-6.8%)** vs. 2,200 goal; **-400 registrations (-12.5%)** vs. 3,200 goal; **₹2,74,000** net spend (`91.3%` of ₹3.0L budget); **₹133.66 blended CAC**.
- **Day-Split:** Apr 12 = `1,430` unique visitors; Apr 13 = `1,345`; attended both days = `725` (`50.7%` Day-1 retention).

### Campaign-Level Baseline Performance

| Campaign | Net Spend | Leads | Regs (L→R) | Confirmed | Verified Visitors | Show-Up % | Opt-Out % | CAC / Visitor |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `C05` Student Referrals | ₹19,000 | 410 | 350 (85.4%) | 320 | **275** | 85.9% | 3.4% | **₹69.09** |
| `C06` Organic Search | ₹14,000 | 290 | 250 (86.2%) | 225 | **195** | 86.7% | 3.8% | **₹71.79** |
| `C04` College Partnerships | ₹31,000 | 500 | 450 (90.0%) | 420 | **385** | **91.7%** | 3.2% | **₹80.52** |
| `C07` Community Groups | ₹16,000 | 250 | 200 (80.0%) | 185 | **165** | 89.2% | 4.0% | **₹96.97** |
| `C01` Campus Ambassadors | ₹42,000 | 600 | 520 (86.7%) | 480 | **390** | 81.3% | 3.0% | **₹107.69** |
| `C02` Paid Social | **₹93,000** | 960 | 680 (70.8%) | 580 | **340** | **58.6%** | **12.2%** | **₹273.53** |
| `C03` Creator Partners | **₹59,000** | 490 | 350 (71.4%) | 290 | **175** | **60.3%** | **8.8%** | **₹337.14** |
| *Walk-Ins (Unattributed)* | ₹0 | 125 | 0 | 0 | **125** | — | — | — |

### Behavioral & Cohort Diagnostics (Observational)
- **Engagement vs. Show-Up (Confirmed External):** Event question submitters (`85.7%`, 150/175) and brochure downloaders (`82.4%`, 1,120/1,360 vs `70.6%` non-downloaders) attended strongly. Nurture email sends yielded virtually **zero lift** (`77.2%` sent vs `76.9%` not sent) and triggered `178` post-email opt-outs.
- **Monthly Registration Show-Up:** Jan `86.4%` → **Feb `71.4%`** (driven by `C02 Paid Social` surging to 396/894 Feb regs) → Mar `79.1%` → Apr `81.4%`.

---

## 5. Growth Model, Assumptions & Fact Separation

| Category | Explicit Distinction |
|---|---|
| **Dataset Facts** | All 2025 baseline counts, spend (`₹2,74,000`), funnel rates (`80.0%` L→R, `89.3%` R→C, `77.0%` C→V), campaign CACs (`₹69.09`–`₹337.14`), and engagement rates. |
| **Researched Facts** | AISHE Bengaluru Urban college count (`1,106–1,148`), Karnataka GER (`41.8%`), BMRCL Namma Metro ridership (`7.57–8.51L` avg, `10.82L` peak), Bengaluru college fest footprints (BMSCE *Utsav* 30k–40k, PES *Aatmatrisha* 20k–30k), Meta India student CPC (`₹10–₹30`) & CPM (`₹80–₹300` + 18% GST). |
| **Model Assumptions** | Bengaluru student TAM (`800,000` ≈ 1,106 colleges × ~720 avg students) & SAM (`600,000` across 3 priority segments); 2026 marketing budget (`₹6,00,000`); 2-day venue capacity (`5,000/day`); 2026 Base/Stretch conversion improvements (`+3.9pp` Lead→Reg, `+6.8pp` Base / `+8.7pp` Stretch Show-up); 20% marginal saturation discount on what-if `+₹50k` scaling. |
| **Operational Seed Values** | Per-campaign 2025 budget caps summing to `₹3,00,000` (since the source workbook only provides the aggregate `₹3,00,000` revised budget) and pre-seeded operational `tasks` (`TSK-001`–`TSK-006`). |

### Quantitative Target Model (Base = 5,000 | Stretch = 6,500)
- **2026 Base Case:** `180,000` reachable students → `7,500` identified leads (`7,150` campaign + `350` walk-ins) → `6,000` registrations (`83.9%`) → `5,550` confirmed (`92.5%`) → `4,650` reg visitors (`83.8%` show-up) + `350` walk-ins = **`5,000` unique visitors** on **`₹6,00,000` budget** (**`₹120.00` CAC**; `3,500/day` avg gate load = `70%` of `5,000/day` capacity).
- **2026 Stretch Case:** `240,000` reachable → `9,400` leads (`8,900` + `500` buddy walk-ins) → `7,500` registrations (`84.3%`) → `7,000` confirmed (`93.3%`) → `6,000` reg visitors (`85.7%` show-up) + `500` walk-ins = **`6,500` unique visitors** on **`₹6,00,000` budget** (**`₹92.31` CAC**; `4,713/day` avg load = `94.3%` capacity).

### Five Differentiated Strategies & RICE Prioritization

| Rank | Strategy | Decision | Baseline → Target (Inc.) | Budget | RICE Score |
|---:|---|---|---:|---:|---:|
| #1 | Inter-College Club Cohort Alliances & Pods (`C04`+`C01`) | **DOUBLE DOWN** | `775 → 2,150 (+1,375)` | ₹2,10,000 | **2,902.5** |
| #2 | "3+1 Squad Pass" Viral Referral & Day-2 Loop (`C05`+Walk-ins) | **DOUBLE DOWN** | `400 → 1,350 (+950)` | ₹1,15,000 | **2,295.0** |
| #3 | Interactive Programme Builder, Search & Lifecycle CRO (`C06`+`C07`+CRO) | **TEST & SCALE** | `360 → 850 (+490)` | ₹95,000 | **1,133.3** |
| #4 | Deposit-Gated Click-to-WhatsApp Paid Social Pilot (`C02`) | **SMALL-SCALE TEST** | `340 → 450 (+110)` | ₹90,000 | **247.5** |
| #5 | Flat-Fee Creators → Performance Rev-Share / Sponsor Only (`C03`) | **REJECT FLAT-FEE** | `175 → 200 (+25)` | ₹30,000 | **40.0** |
| — | T-4w Dynamic Scaling Reserve (deployed to #1/#2 if #4 fails gate) | **RESERVE** | — | ₹60,000 | — |

---

## 6. Technical Architecture & Database Schema

- **Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS v4, Recharts, Lucide Icons, SQLite via Node.js 22 native `node:sqlite` (`DatabaseSync`), Google Gemini REST Function-Calling API (`gemini-3-flash-preview` / `gemini-3.1-flash-lite` fallback chain) + deterministic SQL Analytical Engine fallback.
- **Database Schema (`data/growth_center.db`):** 15 normalized tables initialized from immutable `data/baseline_campusfest_2025.json` (`event_meta`, `targets`, `team_members`, `campaigns`, `daily_marketing`, `people`, `interest_engagement`, `registrations`, `registration_history`, `checkins`, `sponsor_activations`, `tasks`, `strategy_bets`, `ai_conversations`, `ai_messages`, `ai_action_proposals`).
- **AI Analyst Tools (`src/lib/analyst-tools.ts`):** `get_overview_metrics`, `get_campaign_performance`, `get_engagement_diagnostics`, `get_time_trends`, `get_tasks`, `run_what_if_simulation`, and `propose_action` (creates `pending` confirmation cards; database mutations execute strictly inside `/api/proposals/[id]/resolve` only upon explicit user approval).

### Tools, Plans, Sources & Attribution (`Reused / Modified / Verified`)

| Tool / Library / Data Source | Plan / License | Source Link | What Was Reused, Built/Modified, and Verified |
|---|---|---|---|
| **Next.js 15 + React 19 + TypeScript** | Free / MIT & Apache-2.0 | https://nextjs.org/ · https://react.dev/ | Reused App Router framework; built custom full-stack API routes (`/api/analytics`, `/api/campaigns`, `/api/tasks`, `/api/chat`, `/api/proposals`) and 4 UI modules; verified with `tsc --noEmit` & `next build`. |
| **Tailwind CSS v4** | Free / MIT | https://tailwindcss.com/ | Reused utility framework; designed responsive SaaS command-center theme (`globals.css`, desktop + mobile drawer layouts); verified across desktop & mobile widths. |
| **Recharts (`^2.15.1`)** | Free / MIT | https://recharts.org/ | Reused `BarChart`, `ComposedChart`, `AreaChart` components; wired to dynamic SQLite aggregates (`AnalyticsDashboard.tsx`) with custom INR/percentage tooltips; verified zero hardcoded numbers. |
| **Lucide React Icons** | Free / ISC | https://lucide.dev/ | Reused UI icons across navigation, KPI cards, modals, and AI proposal cards. |
| **Node.js 22 Native SQLite (`node:sqlite`)** | Free / MIT | https://nodejs.org/api/sqlite.html | Reused built-in `DatabaseSync`; designed custom 15-table normalized schema, WAL mode, transactional baseline reset, and Vercel `/tmp` fallback (`src/lib/db.ts`); verified persistence across server restarts. |
| **Google Gemini API (`gemini-3-flash-preview` / `gemini-3.1-flash-lite`)** | Free Tier / Pay-as-you-go (`GEMINI_API_KEY`) | https://ai.google.dev/ | Integrated REST function-calling loop (`src/lib/gemini-analyst.ts`) over live SQLite tools plus deterministic Live SQL Engine fallback (`src/lib/sql-analyst.ts`); verified SQL tool grounding, confirmation gates, and missing-data refusals. |
| **Assignment Datasets (`Attendee` & `Sponsor` Workbooks)** | Supplied Historical Synthetic Data | [Attendee Sheet](https://docs.google.com/spreadsheets/d/1o7JKPu3AWkhlblF4i4qf7BEH5YTgW0O0/edit) · [Sponsor Sheet](https://docs.google.com/spreadsheets/d/1iVkqfl7FPr-uiAiBy5aFZtWS92_8O3zv/edit) | Audited both workbooks; deduplicated 26 Attendee IDs (`scripts/build-baseline.mjs`), excluded 60 non-external profiles, reconciled `Registration_History` & `Check-ins` (`admitted+verified`); verified against original Excel counts. |
| **External Market Research (AISHE, BMRCL, Meta India)** | Public Reports | [AISHE](https://aishe.gov.in/) · [Namma Metro / The Hindu](https://www.thehindu.com/) · [Meta Ads Benchmarks](https://ibact.digital/) | Used Bengaluru Urban college count (`1,106–1,148`), Namma Metro daily riders (`7.57–8.51L`), and Meta student CPC (`₹10–30`) to ground Slide 1 TAM/SAM and CAC assumptions. |
| **GitHub CLI + Render / Vercel** | Free Tiers | https://github.com/ · https://render.com/ · https://vercel.com/ | Hosted repo on GitHub; added `render.yaml` Blueprint for persistent Node 22 SQLite hosting and Vercel `/tmp` safe fallback (`vercel.com/pricing`). |

---

## 7. Setup, Deployment & Verification

### Local Setup

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Enable live Gemini 2.5 Flash function-calling
# Copy .env.example to .env.local and add your GEMINI_API_KEY
# (Or paste it inside the UI "API Key" button in the AI Analyst header)

# 3. Start development or production server
npm run dev
# App runs at http://localhost:3000

# 4. Run full automated QA test suite (against running server)
npm run test:qa
```

### One-Click Cloud Deployment Notes
- **Render (Recommended for Persistent SQLite):** Included [`render.yaml`](render.yaml) runs Node `22.14.0` (`npm install && npm run build` → `npm run start`) with `data/growth_center.db`; add optional `GEMINI_API_KEY` in Render dashboard.
- **Vercel:** `src/lib/db.ts` automatically detects `process.env.VERCEL` and stores `growth_center.db` in `/tmp/campusfest-data` (note: serverless `/tmp` resets on cold starts unless `src/lib/db.ts` is connected to Supabase/Neon Postgres).

### QA Test Results (Verified via `scripts/qa-test.mjs` & `scripts/run-qa-full.ps1`)
All **27 automated API/analytics/AI assertions**, SSR page rendering (`GET / HTTP 200`), and **SQLite persistence across server restart** passed with exit code `0` on the production Next.js build (`next start`):
- **Baseline & Data Hygiene:** Verified `2,050` visitors (`1,925` reg + `125` walk-in), `2,800` regs, `2,500` confirmed, `183` cancelled, `88` waitlisted, `29` interested, `₹2,74,000` net spend, `₹133.66` CAC, `80.0%` L→R, `77.0%` show-up, `60` non-external exclusions, and per-campaign funnels (`C04=385`, `C02=340`, `C03=175`, `C05=275`).
- **IST Cutoff Snapshots:** Verified `2025-03-14` (`1,800` launch plan goal, `0` check-ins, `1,549` projected visitors) vs `2025-03-15` (`2,200` revised plan goal).
- **CRUD & Live Propagation:** Verified Campaign creation (`C08`), metric logging (`+150` visitors → `2,200`, `+₹25,000` spend → `₹2,99,000`), editing (`paused`, `₹55,000`), cascade deletion back to `2,050`, and Task create/update/delete.
- **AI Analyst & Human-in-the-Loop Workflow:** Verified all 8 prompt test queries, `pending` task confirmation gate (`6` tasks before approval → `7` after `/api/proposals/[id]/resolve`), follow-up comparison (`C03` vs `C05`), unfamiliar Day-1/Day-2 query (`1,430` / `1,345` / `725`), uncertainty refusals (demographics + Beardo bank receipts), live reaction to mutated targets (`3,000` goal → `-950` gap), and clean baseline restore. *(Note: QA ran in Live SQL Analytical Engine mode since `GEMINI_API_KEY` was unset in the test environment.)*
- **Persistence Across Restart:** Verified newly created task `TSK-976071` persisted in `data/growth_center.db` after stopping and restarting `next start`, then restored baseline.
- **Live Vercel Production Verification:** Executed `QA_BASE_URL=https://campusfest-growth-center-khaki.vercel.app node scripts/qa-test.mjs` — **all 27/27 checks passed** (`exit code 0`), plus verified public HTTP `200` on `/`, `/api/analytics`, and `/api/chat`, and cross-route `/tmp` SQLite synchronization on Vercel (`POST /api/tasks` reflected immediately in `GET /api/analytics`).

### Known Limitations
1. Local SQLite persistence (`data/growth_center.db`) is ideal for local/VM evaluation; for ephemeral serverless hosting (e.g. Vercel free tier), swap `src/lib/db.ts` to PostgreSQL/Supabase.
2. When `GEMINI_API_KEY` is omitted, the AI Growth Analyst runs on the deterministic Live SQL Analytical Engine (covering live metrics, comparisons, what-if math, proposals, follow-ups, and missing-data checks), whereas free-form phrasing nuances improve further with `GEMINI_API_KEY` set.
3. Historical `daily_marketing` reports spend in 60 posted batches (leaving 421 zero-spend days with impressions/clicks), so daily spend-per-day pacing should be read at weekly or campaign totals.

---

## 8. End-to-End Product Demonstration Script (9 Steps)
1. **Open Dashboard (Module A):** Observe **2,050 / 2,200** visitors (`-150` gap), **₹2,74,000 / ₹3,00,000** spend, **575** confirmed no-shows, and the **Spend % vs. Visitor %** chart spotlighting `C02` (`₹273.53` CAC) and `C03` (`₹337.14` CAC).
2. **Test IST Snapshot Slider:** Switch `IST Snapshot Cutoff` to `2025-03-14` (`1,800` launch goal, `0` check-ins) and `2025-03-15` (`2,200` revised goal), then back to `Latest`.
3. **Ask AI Analyst to Diagnose (Module D):** Click `"Why are we behind our growth target?"` → verify it cites live SQL numbers (`-150` gap, `C02`+`C03` 55.5% spend burn, zero-lift nurture emails).
4. **Simulate What-If & Follow-up:** Ask `"What happens if our conversion rate improves by 10%?"` and `"Which campaign should receive an additional ₹50,000?"`.
5. **Request Action Proposal:** Ask `"Create a task to improve the weakest-performing campaign."` → verify a **Pending Confirmation** card appears for `C03 Creator Partners` without mutating DB yet.
6. **Approve Proposal:** Click **`Approve & Execute`** → verify SQLite persists the new `ai_copilot` task and `Tasks & Execution` badge increments immediately.
7. **Verify Live Update in Module C & Follow-up:** Switch to `Tasks & Execution`, inspect the newly created task, update status/notes, and ask the AI `"What are the three most important actions for the team this week?"` to see it reflect the updated DB state.
8. **Mutate Campaign Data (Module B):** Create a new campaign or record new metrics (`+150` visitors), watch Dashboard KPIs jump to `2,200`, and test AI uncertainty (`"What is the attendee age and gender breakdown?"`).
9. **Reset Baseline:** Click **`Reset Data`** in the header to restore the exact untouched CampusFest 2025 dataset.
