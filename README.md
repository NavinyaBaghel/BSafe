# BSafe — Cybersecurity & Digital Trust Platform

BSafe is a connected React + TypeScript + Express web application for detecting phishing links, scam SMS, and fraudulent emails using transparent, deterministic JavaScript rules, reporting cyber fraud with human-in-the-loop triage, and building safer digital habits through interactive modules, scam simulations, and quizzes.

> **100% Rule-Based Core (Works Offline):** The core product (Suspicious Content Checker, fraud reporting, review triage, learning modules, simulations, and quizzes) is pure deterministic JavaScript and runs completely offline with no API key. Optional **Automated (AI)** helpers are clearly separated and disabled automatically when `GEMINI_API_KEY` is not configured.

---

## Architecture Overview

```mermaid
flowchart LR
  User["Citizen / Reviewer Browser"] --> AppShell["AppShell + SPA Router (src/App.tsx)"]

  subgraph Client["Client App (React 19 + Vite + Tailwind CSS v4)"]
    AppShell --> Auth["AuthPage"]
    AppShell --> Home["DashboardPage"]
    AppShell --> Checker["CheckerPage"]
    AppShell --> ReportForm["ReportFormPage"]
    AppShell --> Reports["ReportsPage & ReportDetailPage"]
    AppShell --> Defence["DefencePage (Review Triage Board)"]
    AppShell --> Learn["LearnPage, QuizzesPage & ProgressPage"]

    Checker --> RuleEngine["Deterministic Rule Engine (src/lib/rules/*)"]
    ReportForm --> RuleEngine
    Auth --> Repos["localStorage Repositories (src/lib/data/*)"]
    Checker --> Repos
    ReportForm --> Repos
    Reports --> Repos
    Defence --> Repos
    Learn --> Repos
    Repos --> LS[("window.localStorage")]
  end

  subgraph Server["Express Server (server.ts)"]
    API["Optional AI Endpoints (/api/ai/*)"] --> Gemini["@google/genai (gemini-4-hydrogen & gemini-embedding-2)"]
    Static["Vite Dev Middleware / dist/ Static"]
  end

  Checker -. "Optional Automated (AI)" .-> API
  Learn -. "Optional AI Practice Question" .-> API
```

### Core Design Principles
- **Transparent Rule-Based Scoring**: Risk scores (`0–100`) and levels (`Low` `0–24`, `Medium` `25–59`, `High` `60–100`) are computed strictly by 24 deterministic JavaScript rules (plus `text-contains-link` for embedded URLs) in the browser. Optional AI helpers never modify the rule score, verdict, or defence panel placement.
- **Frozen Automated Snapshots vs. Human Review**: When a report is created from the Checker or with suspicious content, the rule-engine output is frozen into `automated`. Human reviewers classify reports (`Suspicious`, `Legitimate`, `Inconclusive`) into an append-only `reviewHistory` without ever overwriting `automated`.
- **Single Connected SPA with `localStorage` Persistence**: All accounts, sessions, check history, fraud reports, module completions, quiz attempts, scam simulations, and badges persist in `window.localStorage` and are seeded automatically on first load.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, `motion` |
| Backend / Dev Server | Express 4, `tsx`, `dotenv` |
| Optional AI Layer | `@google/genai` (`gemini-4-hydrogen`, `gemini-embedding-2`) |
| Persistence | Browser `localStorage` (with in-memory fallback for Node tests) |
| Testing | Node built-in test runner (`node:test`) via `tsx --test`, `tsc --noEmit` |

---

## Project Structure

```text
BSafe/
├── index.html                      # Document shell & fonts
├── package.json                    # Scripts & dependencies
├── server.ts                       # Express server, Vite middleware, optional /api/ai/* routes
├── tsconfig.json                   # TypeScript configuration
├── vite.config.ts                  # Vite + Tailwind v4 configuration
├── .env.example                    # Environment variable template (GEMINI_API_KEY, APP_URL)
└── src/
    ├── App.tsx                     # Root SPA state, role routing, cross-page prefill flows
    ├── main.tsx                    # React entry point
    ├── index.css                   # Tailwind CSS v4 entry & theme styles
    ├── components/
    │   ├── AiInsightsPanel.tsx     # Optional Automated (AI) explain, second-opinion & advisory lookup
    │   ├── AppShell.tsx            # Shared sidebar & responsive mobile navigation
    │   ├── HighlightedText.tsx     # Inline character-offset highlighting of triggered spans
    │   ├── RiskGauge.tsx           # 0–100 semicircular gauge & rule breakdown summary
    │   ├── RuleList.tsx            # Expandable list of triggered rule weights & explanations
    │   ├── ScoreHistoryChart.tsx   # Quiz score trend visualization
    │   ├── StatusIndicator.tsx     # Report triage status badge
    │   ├── Timeline.tsx            # Report status & reviewer note timeline
    │   └── ToastContainer.tsx      # Ephemeral notification toasts
    ├── content/
    │   ├── modules.ts              # 5 awareness modules (Phishing, UPI, KYC, Social Eng, Passwords/OTP)
    │   ├── quizzes.ts              # 5 module quizzes (25 total questions)
    │   ├── seedReports.ts          # 12 seeded reports with computed `automated` snapshots
    │   └── simulations.ts          # 8 interactive Spot-the-Scam simulations
    ├── lib/
    │   ├── ai/prompts.ts           # System instructions, forbidden-word filter, cosine similarity
    │   ├── data/
    │   │   ├── authRepo.ts         # Demo/registered accounts & session persistence
    │   │   ├── categoryMap.ts      # Fraud category <-> learning module mapping
    │   │   ├── checksRepo.ts       # Saved suspicious content checks
    │   │   ├── learningRepo.ts     # Module completions, quiz attempts, simulations, badges
    │   │   ├── reportsRepo.ts      # Fraud reports, classification, review requests, threat formula
    │   │   ├── repos.test.ts       # Unit tests for repos, roles, classification & Defence protocol
    │   │   ├── storage.ts          # Safe localStorage wrapper with Node test memory store
    │   │   └── types.ts            # Shared TypeScript domain interfaces
    │   └── rules/
    │       ├── scorer.ts           # URL extraction, rule orchestration, score/level mapping
    │       ├── scorer.test.ts      # Unit tests for deterministic URL, text & sender rules
    │       ├── textRules.ts        # 9 SMS/message rules + 2 sender impersonation rules
    │       ├── types.ts            # Rule & AnalysisResult types
    │       └── urlRules.ts         # 12 URL phishing & obfuscation rules
    └── pages/
        ├── AuthPage.tsx            # Sign-in, registration & one-click demo accounts
        ├── CheckerPage.tsx         # Suspicious URL/message/email analyzer & history
        ├── DashboardPage.tsx       # Role-aware Home (Citizen vs. Reviewer operations)
        ├── DefencePage.tsx         # Review Triage Board (Reviewed & Cleared vs Suspicious & Unresolved)
        ├── LearnPage.tsx           # Learning modules, AI practice question & Spot-the-Scam
        ├── ProgressPage.tsx        # Completion stats, quiz history & earned badges
        ├── QuizzesPage.tsx         # Timed/scored module quizzes
        ├── ReportDetailPage.tsx    # Automated vs. Manual comparison, review request & triage
        ├── ReportFormPage.tsx      # Cyber fraud & false-positive review request submission
        └── ReportsPage.tsx         # Filterable My Reports / Reviewer Reports Dashboard
```

---

## Key Features & Workflows

### 1. Deterministic Suspicious Content Checker
Located in `src/lib/rules/`:
- **Score Calculation**: Each triggered rule adds its `weight` once per check (`score = Math.min(100, sum)`). Risk levels: **Low** (`0–24`), **Medium** (`25–59`), **High** (`60–100`).
- **12 URL rules** (`urlRules.ts`):
  - `url-brand-impersonation` (`+32`), `url-ip-address` (`+30`), `url-punycode` (`+30`), `url-at-symbol` (`+28`), `url-lookalike-chars` (`+28`), `url-shortener` (`+20`), `url-suspicious-tld` (`+20`), `url-excessive-subdomains` (`+16`), `url-hyphen-stuffed` (`+16`), `url-no-https` (`+15`), `url-suspicious-keywords` (`+15`), `url-very-long` (`+12`, >90 chars).
- **10 Text rules + embedded URL extraction** (`textRules.ts` & `scorer.ts`):
  - `text-sensitive-credentials` (`+35`), `text-upi-collect-trick` (`+35`), `text-remote-access` (`+34`), `text-advance-fee` (`+30`), `text-threats` (`+28`), `text-urgency` (`+22`), `text-fake-kyc` (`+22`), `text-prize-lottery-job` (`+22`), `text-shouting-grammar` (`+10`), `text-generic-greeting` (`+8`).
  - `text-contains-link` (`+8`) when URLs are found inside a message/email (ignoring abbreviations like `Rs.500`), plus all 12 URL rules run on each extracted URL.
- **2 Email Sender rules** (`textRules.ts`):
  - `sender-lookalike-domain` (`+30`), `sender-free-email-impersonation` (`+28`).
- **Connected Actions**: From any check result, users can **Report this as fraud**, click **I think this result is wrong: request review**, or jump directly to the matched learning module.

### 2. Review Triage Board (Reviewed & Cleared vs. Suspicious & Unresolved)
Located in `src/pages/DefencePage.tsx` and `src/lib/data/reportsRepo.ts`:
- **Strict Separation**: Placement is decided solely by `manualReview` — an automated `Low` score alone never clears an item into **Reviewed & Cleared**.
  - **Reviewed & Cleared**: Only items classified as `Legitimate` by a human reviewer.
  - **Suspicious & Unresolved**: Items awaiting review, classified `Inconclusive`, or classified `Suspicious` (non-resolved). Items marked `Suspicious` + `Resolved` move into a collapsed **Neutralised threats** strip.
  - **Rejected reports** are excluded from both panels with a visible count.
- **Overall Threat Indicator**:
  - Active **Suspicious & Unresolved** items contribute points based on frozen automated level (`High = 3`, `Medium = 2`, `Low = 1`) plus `+1` if manually confirmed `Suspicious`.
  - `Inconclusive`, **Reviewed & Cleared**, and neutralised items add `0`.
  - Thresholds: **Calm** (`0–3`), **Elevated** (`4–8`), **Critical** (`9+`).
- **Role Enforcement**: Data-layer checks in `reportsRepo.ts` prevent non-reviewers from classifying reports or changing statuses, and require a minimum 10-character reason for both review requests and reviewer classifications.

### 3. Learning Hub, Simulations, Quizzes & Badges
- **5 Learning Modules** (`src/content/modules.ts`), **8 Spot-the-Scam Simulations** (`src/content/simulations.ts`), and **5 Quizzes** (`src/content/quizzes.ts`, passing threshold `60%`).
- **5 Unlockable Badges**: `first-quiz`, `scam-spotter`, `all-modules`, `quiz-ace`, and `fraud-reporter`.

---

## `localStorage` Persistence Keys

| Key | Contents |
| --- | --- |
| `bsafe_accounts_v1` | Registered + seeded demo user/reviewer accounts |
| `bsafe_session_v1` | Active signed-in user session |
| `bsafe_checks_v1` | Saved Suspicious Content Checker history (up to 100) |
| `bsafe_reports_v2` | Fraud reports, frozen `automated` snapshots, `reviewRequest`, `manualReview`, `reviewHistory`, and `notes` |
| `bsafe_module_completions_v1` | Completed learning modules per user |
| `bsafe_quiz_attempts_v1` | Quiz scores and pass/fail attempts |
| `bsafe_sim_completions_v1` | Completed Spot-the-Scam simulations |
| `bsafe_badges_v1` | Earned achievement badges |

---

## Optional Server AI Endpoints (`server.ts`)

When `GEMINI_API_KEY` is configured in `.env`, the Express server exposes rate-limited (`25 req / 60s` per IP) helper endpoints labeled **Automated (AI)** in the UI. When unconfigured or unreachable, every endpoint returns `{ unavailable: true }` and the app continues functioning offline with deterministic rules:

| Method & Path | Purpose | Model |
| --- | --- | --- |
| `GET /api/health` | Server health check | — |
| `POST /api/ai/explain` | Plain-language explanation & next steps | `GEMINI_MODEL` (default `gemini-3.5-flash-lite`) |
| `POST /api/ai/second-opinion` | Structured contextual signals & verification tip | `GEMINI_MODEL` (`ThinkingLevel.HIGH`) |
| `POST /api/ai/threat-search` | Google Search-grounded Indian scam advisories | `GEMINI_MODEL` (`googleSearch`) |
| `POST /api/ai/quiz` | Generate an extra module practice question | `GEMINI_MODEL` |
| `POST /api/ai/semantic-match` | Cosine-similarity matching against guides & reports | `GEMINI_EMBEDDING_MODEL` (default `gemini-embedding-001`) |

---

## Run Locally

**Prerequisites:** Node.js (v20+ recommended)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and optionally set `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Start the development server (Express + Vite on port `3000`):
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`.

### Demo Accounts
- **Citizen User**: `user@demo.com` / `user123`
- **Reviewer**: `reviewer@demo.com` / `review123`

### Demo Limitations
This is a front-end-only demo: accounts, sessions, checks, fraud reports, and learning progress live in browser `localStorage`. Role checks re-resolve the account role from the local accounts store rather than trusting the session object alone, but a production deployment would enforce authentication, session signing, and reviewer authorization server-side.

### Scripts & Verification
```bash
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Production Vite client build -> dist/
npm start        # Run server.ts with Node
npx tsx --test src/lib/data/repos.test.ts src/lib/rules/scorer.test.ts
```
