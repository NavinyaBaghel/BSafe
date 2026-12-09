# BSafe — Cybersecurity & Digital Trust

Transparent rule-based phishing/scam detection, trackable cyber-fraud reporting with human review triage, and interactive digital safety training in one connected web app.

> **100% Rule-Based Core (Works Offline):** All suspicious content scoring, reporting, human triage, learning modules, simulations, and quizzes run in deterministic JavaScript with zero external API calls required. Optional **Automated (AI)** helpers are clearly separated and automatically hidden when `GEMINI_API_KEY` is not set.

---

## The Problem
Across India, citizens increasingly encounter fake KYC/PAN expiry SMS alerts, UPI collect-request PIN traps, lookalike banking domains, courier fee links, and "digital arrest" extortion calls. Most people cannot tell why a link or message is risky, have no clear way to track a fraud report or challenge a false positive, and rarely get hands-on practice spotting real-world scam patterns.

## Who It's For
- **Citizens (`user`)**: Check suspicious URLs, SMS/WhatsApp messages, and emails with transparent rule explanations; report cyber fraud or request review of false positives; and build safer habits via modules, simulations, and quizzes.
- **Reviewers (`reviewer`)**: Triage incoming citizen reports, update statuses and notes, classify reports (`Suspicious`, `Legitimate`, `Inconclusive`) without overwriting frozen automated scores, and monitor the **Review Triage Board**.

## Track 04 Feature Mapping

| Compulsory Feature | Where It Lives | What to Click in a Demo |
| --- | --- | --- |
| **1. Suspicious Content Checker** | `Checker` (`src/pages/CheckerPage.tsx`, `src/lib/rules/*`) | Paste a URL/SMS/email or click **Fake SBI KYC SMS** → **Analyze** → inspect Risk Gauge, highlighted spans, and Triggered Rules. |
| **2. Cyber Fraud Reporting & Status Tracking** | `Report Fraud`, `My Reports` / `Reports Dashboard`, `Triage Board` (`ReportFormPage.tsx`, `ReportsPage.tsx`, `ReportDetailPage.tsx`, `DefencePage.tsx`) | Click **Report this as fraud** (or **I think this result is wrong: request review**), submit, switch to Reviewer, and classify on **Reports Dashboard** or **Triage Board**. |
| **3. Cybersecurity Awareness & Interactive Learning** | `Learn`, `Quizzes`, `Progress` (`LearnPage.tsx`, `QuizzesPage.tsx`, `ProgressPage.tsx`) | Open a module → switch to **Spot the Scam** simulation → take a 5-question **Quiz** → view score history and unlocked badges in **Progress**. |

## Core Flow
`Check` (deterministic 0–100 rule score) → `Report` (frozen `automated` snapshot + optional review request) → `Review` (human classification on **Review Triage Board** into **Reviewed & Cleared** vs. **Suspicious & Unresolved**) → `Learn` (matched awareness module, simulation, and quiz).

See [docs/DEMO.md](docs/DEMO.md) for a 3-minute walkthrough script with exact test inputs.

---

## Screenshots

| Citizen Home (Desktop) | Suspicious Content Checker (High Risk) |
| --- | --- |
| ![Citizen Home Desktop](docs/screenshots/home-citizen-desktop.png) | ![Checker High Risk Desktop](docs/screenshots/checker-high-desktop.png) |

| Report Fraud Form | Reviewer Reports Dashboard |
| --- | --- |
| ![Report Form Desktop](docs/screenshots/report-form-desktop.png) | ![Reviewer Dashboard Desktop](docs/screenshots/reviewer-dashboard-desktop.png) |

| Review Triage Board | Learning & Progress |
| --- | --- |
| ![Review Triage Board Desktop](docs/screenshots/triage-board-desktop.png) | ![Progress Desktop](docs/screenshots/progress-desktop.png) |

Mobile views are also included in `docs/screenshots/` (`home-citizen-mobile.png`, `checker-high-mobile.png`, `triage-board-mobile.png`) alongside `learn-quiz-desktop.png`.

---

## Quick Start

**Prerequisites:** Node.js `>=20` and `npm`

```bash
npm install
npm run lint
npm test
npm run build
npm start
```

Open `http://localhost:3000` (health check: `GET /api/health` → `{ "ok": true, "aiEnabled": false }`).

For local development with Vite HMR:
```bash
npm run dev
```

## Demo Accounts
- **Citizen User**: `user@demo.com` / `user123`
- **Reviewer**: `reviewer@demo.com` / `review123`

---

## Demo Limitations
- **Browser-only persistence**: Accounts, sessions, checks, fraud reports, and learning progress live in `window.localStorage` (not a shared multi-user database). Clearing browser storage resets to the seeded demo dataset.
- **Client-side auth & role resolution**: Passwords are hashed client-side using Web Crypto PBKDF2-SHA-256 (`100,000` iterations, random 16-byte salt) in `bsafe_accounts_v2`, and reviewer mutations re-resolve the account role from `bsafe_accounts_v2` by user ID rather than trusting the session object. A production deployment would enforce authentication, signed `httpOnly` sessions, and authorization server-side.
- **Image/PDF attachments**: Images are downscaled client-side (`max 1280px`, JPEG `0.8`) and PDFs are capped at `800 KB` to stay within the ~5 MB browser `localStorage` quota.

---

## Deploy

BSafe ships with a [render.yaml](render.yaml) blueprint for hosting as a single Node service:

- **Build command**: `npm ci && npm run build`
- **Start command**: `npm start` (binds to `0.0.0.0:$PORT`, defaults to `3000`)
- **Health check**: `/api/health`
- **Environment variables**:
  - `NODE_ENV=production`
  - `PORT=3000` (set automatically by Render/PaaS)
  - `TRUST_PROXY=true` (when behind a reverse proxy)
  - `GEMINI_API_KEY` *(optional)* — omit to keep AI helpers disabled
  - `GEMINI_MODEL` *(optional, default `gemini-3.5-flash-lite`)*
  - `GEMINI_EMBEDDING_MODEL` *(optional, default `gemini-embedding-001`)*

> **Live URL:** `<DEPLOYED_APP_URL_PLACEHOLDER>` *(not yet deployed)*

---

## Architecture Overview

```mermaid
flowchart LR
  User["Citizen / Reviewer Browser"] --> AppShell["AppShell + SPA Router (src/App.tsx)"]

  subgraph Client["Client App (React 19 + Vite 8 + Tailwind CSS v4)"]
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
    API["Optional AI Endpoints (/api/ai/*)"] --> Gemini["@google/genai"]
    Static["Vite Dev Middleware / dist/ Static"]
  end

  Checker -. "Optional Automated (AI)" .-> API
  Learn -. "Optional AI Practice Question" .-> API
```

---

## Deterministic Rule Engine (`src/lib/rules/`)

- **Score Calculation**: Each triggered rule adds its `weight` once per check (`score = Math.min(100, sum)`). Risk levels: **Low** (`0–24`), **Medium** (`25–59`), **High** (`60–100`).
- **12 URL rules** (`urlRules.ts`):
  - `url-brand-impersonation` (`+32`), `url-ip-address` (`+30`), `url-punycode` (`+30`), `url-at-symbol` (`+28`), `url-lookalike-chars` (`+28`), `url-shortener` (`+20`), `url-suspicious-tld` (`+20`), `url-excessive-subdomains` (`+16`), `url-hyphen-stuffed` (`+16`), `url-no-https` (`+15`), `url-suspicious-keywords` (`+15`), `url-very-long` (`+12`, >90 chars).
- **10 Text rules + embedded URL extraction** (`textRules.ts` & `scorer.ts`):
  - `text-sensitive-credentials` (`+35`), `text-upi-collect-trick` (`+35`), `text-remote-access` (`+34`), `text-advance-fee` (`+30`), `text-threats` (`+28`), `text-urgency` (`+22`), `text-fake-kyc` (`+22`), `text-prize-lottery-job` (`+22`), `text-shouting-grammar` (`+10`), `text-generic-greeting` (`+8`).
  - `text-contains-link` (`+8`) when URLs are found inside a message/email (ignoring abbreviations like `Rs.500`), plus all 12 URL rules run on each extracted URL.
- **2 Email Sender rules** (`textRules.ts`):
  - `sender-lookalike-domain` (`+30`), `sender-free-email-impersonation` (`+28`).

---

## Review Triage Board (`src/pages/DefencePage.tsx`)
- **Strict Separation**: Placement is decided solely by `manualReview` — an automated `Low` score alone never clears an item into **Reviewed & Cleared**.
  - **Reviewed & Cleared**: Only items classified as `Legitimate` by a human reviewer.
  - **Suspicious & Unresolved**: Items awaiting review, classified `Inconclusive`, or classified `Suspicious` (non-resolved). Items marked `Suspicious` + `Resolved` move into a collapsed **Neutralised threats** strip.
  - **Rejected reports** are excluded from both panels with a visible count.
- **Overall Threat Indicator**:
  - Active **Suspicious & Unresolved** items contribute points based on frozen automated level (`High = 3`, `Medium = 2`, `Low = 1`) plus `+1` if manually confirmed `Suspicious`.
  - `Inconclusive`, **Reviewed & Cleared**, and neutralised items add `0`.
  - Thresholds: **Calm** (`0–3`), **Elevated** (`4–8`), **Critical** (`9+`).

---

## `localStorage` Persistence Keys

| Key | Contents |
| --- | --- |
| `bsafe_accounts_v2` | Salted PBKDF2-SHA-256 user/reviewer accounts (legacy `v1` discarded on load) |
| `bsafe_session_v1` | Active signed-in user session |
| `bsafe_checks_v1` | Saved Suspicious Content Checker history (up to 100) |
| `bsafe_reports_v2` | Fraud reports, frozen `automated` snapshots, `reviewRequest`, `manualReview`, `reviewHistory`, and `notes` |
| `bsafe_module_completions_v1` | Completed learning modules per user |
| `bsafe_quiz_attempts_v1` | Quiz scores and pass/fail attempts |
| `bsafe_sim_completions_v1` | Completed Spot-the-Scam simulations |
| `bsafe_badges_v1` | Earned achievement badges |
| `bsafe_guidance_dismissed_v1` | Whether the citizen Dashboard "How BSafe works" strip was dismissed |

---

## Optional Server AI Endpoints (`server.ts`)

| Method & Path | Purpose | Model |
| --- | --- | --- |
| `GET /api/health` | Server health & `aiEnabled` status | — |
| `POST /api/ai/explain` | Plain-language explanation & next steps | `GEMINI_MODEL` (default `gemini-3.5-flash-lite`) |
| `POST /api/ai/second-opinion` | Structured contextual signals & verification tip | `GEMINI_MODEL` (`ThinkingLevel.HIGH`) |
| `POST /api/ai/threat-search` | Google Search-grounded Indian scam advisories | `GEMINI_MODEL` (`googleSearch`) |
| `POST /api/ai/quiz` | Generate an extra module practice question | `GEMINI_MODEL` |
| `POST /api/ai/semantic-match` | Cosine-similarity matching against guides & reports | `GEMINI_EMBEDDING_MODEL` (default `gemini-embedding-001`) |
