# EDMO 360 — AI Campaign Planner (Connected University)

An enterprise-style university admissions marketing platform built as an SDE internship assignment. **EDMO 360** enables Connected University's Marketing team to convert an event brief into compliant, approved, and launch-ready multi-channel campaigns—with strict server-side authorization, compliance validation, state-machine enforcement, optimistic concurrency checks, and an immutable audit trail.

> **Fictional Data Notice:** Connected University, all user accounts (`@example.edu`), budgets (USD), cost-per-registration assumptions, and campaign launch reference IDs are completely fictional demo data. Launches are simulated only—no real ad accounts are connected and no money is spent.

---

## Problem Statement

Higher-education admissions marketing teams routinely coordinate webinars, open houses, and application workshops across multiple paid channels. Manually translating an event brief into channel budgets, compliant copy, landing pages, and registration forms creates common risks:
- Unapproved or over-budget channel spend
- Misleading admissions/outcome claims (e.g., "guaranteed admission" or "guaranteed job")
- Non-compliant registration forms missing explicit, unchecked email consent
- Channel copy exceeding platform limits (e.g., Google Search 30/90 character rules)
- Lack of auditability or accidental edits after launch

EDMO 360 solves this with a guided, server-enforced workflow from **Event Brief** to **Simulated Launch**.

---

## Key Features

- **Role-Based JWT Authentication:** Server-enforced RBAC with bcrypt password hashing. `MARKETING` users have full planner access; `ADMISSIONS_ADVISOR` users see an access-restricted screen and receive HTTP `403` on every protected API endpoint. Unauthenticated calls return HTTP `401`.
- **Event Brief Management:** Validated intake form for event type, academic program, date/time/timezone, audience, registration goal, and paid USD budget—with one-click sample presets for reviewers.
- **Campaign Recommendation Engine:** Generates 4–5 tailored channels (Meta Ads, Google Search Ads, LinkedIn Ads, Retargeting, YouTube Ads) within the paid budget cap. Real-time frontend calculations plus strict server-side recomputation (`floor(budget / CPR)`).
- **Pluggable Text Generation Architecture:** Shared `TextGenerator` interface with:
  - `TemplateGenerator` (default, deterministic, zero API key or internet needed)
  - `LLMGenerator` (optional, env-configured OpenAI-compatible provider with Zod output validation and graceful fallback)
- **Asset Generation, Editing & Visual Previews:** Channel-specific ad copy cards, visual Connected University landing page preview, and visual registration form preview—supporting Edit, Save, Regenerate, Approve, and Request Changes with revision tracking.
- **Server-Side Compliance & Validation Service:** Enforces strict Google Search limits (30/90 chars) and demo limits for other channels, blocks prohibited admission/career outcome claims across all text fields, and rejects missing/non-checkbox/preselected/undisclosed email consent fields.
- **Strict Campaign State Machine:** Enforced server-side with optimistic concurrency (`version` / `revision` checks). Editing approved assets resets approval to `DRAFT`; editing approved plans invalidates dependent assets; launched campaigns are strictly read-only.
- **Simulated Launch & Confirmation Gates:** Explicit confirmation modal displaying budget, channels, registrations, and asset approvals. Generates simulated reference IDs (`EDMO-META-2026-XXXX`) and persists launch metadata in MongoDB.
- **Immutable Audit Logging:** Every meaningful action (briefs, budgets, approvals, edits, regenerations, rejections, launch) is logged server-side with actor ID, email, role, timestamp, and structured details. No update/delete endpoints are exposed.
- **Optional Stretch Feature — AI Planner Assistant:** Slide-over chat panel that parses natural-language prompts (e.g., *"Plan a webinar for the Online MBA on 2027-01-14 at 6:00 PM ET for 180 registrations with $4,000."*), asks for missing required details, and invokes the standard backend APIs without bypassing approval gates.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, TypeScript, Tailwind CSS 3, React Router 7, Lucide React, Recharts |
| **Backend** | Node.js 20+, Express 4, TypeScript, MongoDB, Mongoose 8, JWT, bcryptjs, Zod, Helmet, CORS |
| **Testing & Quality** | Vitest, Supertest, ESLint, TypeScript strict mode |
| **Deployment Targets** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## Architecture Diagram

```mermaid
flowchart LR
    U[Browser / React + Vite SPA] -->|JWT Bearer + JSON| API[Express REST API]
    API --> MW[Auth & Role Middleware<br/>401 / 403 Enforcement]
    MW --> VAL[Zod Request Validators]
    VAL --> CTRL[Controllers]
    CTRL --> SVC[Domain Services<br/>Campaign / Auth / Recommendation / Validation]
    SVC --> GEN[TextGenerator Interface]
    GEN --> TPL[TemplateGenerator<br/>Default Offline]
    GEN --> LLM[LLMGenerator<br/>Optional Env Key]
    SVC --> REPO[Repository Layer<br/>Optimistic Concurrency]
    REPO --> DB[(MongoDB / Atlas)]
    REPO --> MEM[(In-Memory Test Repo)]
```

---

## Database Model & Relationships

```mermaid
erDiagram
    USER ||--o{ CAMPAIGN : creates
    USER ||--o{ AUDIT_LOG : performs
    CAMPAIGN ||--o{ ASSET : owns
    CAMPAIGN ||--o{ AUDIT_LOG : tracks
    ASSET ||--o{ AUDIT_LOG : logs

    USER {
      ObjectId _id
      string name
      string email UK
      string passwordHash
      string role "MARKETING | ADMISSIONS_ADVISOR"
      string title
    }
    CAMPAIGN {
      ObjectId _id
      object brief
      array recommendations
      array selectedChannels
      object approvedPlan
      string state
      number version "Optimistic lock"
      string createdBy
      object launchInfo
    }
    ASSET {
      ObjectId _id
      string campaignId FK
      string type "AD_COPY | LANDING_PAGE | REGISTRATION_FORM"
      string channel "nullable"
      object content
      string status "DRAFT | NEEDS_CHANGES | APPROVED"
      number revision
      number approvedRevision
      array validationErrors
      string approvedBy
    }
    AUDIT_LOG {
      ObjectId _id
      string campaignId FK
      string assetId FK
      string userId
      string userEmail
      string role
      string action
      object details
      date timestamp
    }
```

---

## Campaign State Machine

```mermaid
stateDiagram-v2
    [*] --> BRIEF_CREATED
    BRIEF_CREATED --> RECOMMENDATIONS_READY: Generate Recommendations
    RECOMMENDATIONS_READY --> PLAN_APPROVED: Approve Valid Plan
    PLAN_APPROVED --> ASSETS_GENERATED: Generate Assets
    ASSETS_GENERATED --> READY_TO_LAUNCH: All Required Assets Approved
    READY_TO_LAUNCH --> ASSETS_GENERATED: Edit / Regenerate / Reject Any Asset
    PLAN_APPROVED --> RECOMMENDATIONS_READY: Edit Approved Plan (invalidates assets)
    ASSETS_GENERATED --> RECOMMENDATIONS_READY: Edit Approved Plan (invalidates assets)
    READY_TO_LAUNCH --> RECOMMENDATIONS_READY: Edit Approved Plan (invalidates assets)
    READY_TO_LAUNCH --> LAUNCHED: Confirm Simulated Launch
    LAUNCHED --> [*]: Read-Only (locked)
```

---

## Setup Instructions (5 Commands or Fewer)

Prerequisites: **Node.js 20+**, **npm 10+**, and **MongoDB** (local MongoDB Community Server or MongoDB Atlas URI).

```bash
npm install
cp .env.example backend/.env && echo "VITE_API_URL=http://localhost:5000/api" > frontend/.env
npm run seed
npm run dev
```

Open **http://localhost:5173** in your browser. The backend API runs on **http://localhost:5000**.

*(On Windows PowerShell, use `Copy-Item .env.example backend\.env` and `Set-Content frontend\.env "VITE_API_URL=http://localhost:5000/api"`.)*

---

## Fictional Demo Credentials

| Role | Email | Password | Access |
| --- | --- | --- | --- |
| **Marketing** | `marketing@example.edu` | `Marketing@123` | Full campaign planner access |
| **Admissions Advisor** | `advisor@example.edu` | `Advisor@123` | Restricted screen + HTTP `403` on APIs |

Running `npm run seed` also creates 3 fictional sample campaigns (`LAUNCHED`, `READY_TO_LAUNCH`, and `RECOMMENDATIONS_READY`) so reviewers can immediately explore every stage.

---

## Required Environment Variables

See [`.env.example`](.env.example) for the complete template.

| Variable | Location | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `NODE_ENV` | Backend | No | `development` | `development` or `production` |
| `PORT` | Backend | No | `5000` | API listening port |
| `MONGODB_URI` | Backend | Yes | `mongodb://127.0.0.1:27017/edmo360` | MongoDB / Atlas connection string |
| `JWT_SECRET` | Backend | Yes (prod) | Dev fallback only | Secret used to sign JWTs (min 16+ chars) |
| `JWT_EXPIRES_IN` | Backend | No | `8h` | Token lifetime |
| `CORS_ORIGINS` | Backend | Yes (prod) | `http://localhost:5173` | Comma-separated allowed frontend origins |
| `TEXT_GENERATOR` | Backend | No | `template` | `template` (default) or `llm` |
| `LLM_API_KEY` | Backend | Optional | empty | Only needed if `TEXT_GENERATOR=llm` |
| `LLM_BASE_URL` | Backend | Optional | `https://api.openai.com/v1` | OpenAI-compatible base URL |
| `LLM_MODEL` | Backend | Optional | `gpt-4o-mini` | Model name |
| `LLM_TIMEOUT_MS` | Backend | Optional | `15000` | Request timeout in ms |
| `LLM_FALLBACK_TO_TEMPLATE` | Backend | Optional | `true` | Falls back cleanly if LLM fails |
| `VITE_API_URL` | Frontend | Yes | `/api` | Backend API base URL (e.g., `https://api.example.com/api`) |

---

## REST API Documentation

All responses return consistent JSON: `{ success: true, data: ... }` or `{ success: false, error: { code, message, details? } }`.

| Method | Endpoint | Auth / Role | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service health, DB & generator status |
| `POST` | `/api/auth/login` | Public | Authenticate user, return JWT + user profile |
| `GET` | `/api/auth/me` | JWT (any role) | Return current authenticated user |
| `GET` | `/api/meta/config` | Marketing | Channel assumptions, limits, compliance rules |
| `GET` | `/api/campaigns` | Marketing | List campaigns (`?state=&program=&search=`) |
| `POST` | `/api/campaigns` | Marketing | Create event brief (`BRIEF_CREATED`) |
| `GET` | `/api/campaigns/:id` | Marketing | Get campaign, assets, and computed metrics |
| `PATCH` | `/api/campaigns/:id/brief` | Marketing | Update brief (resets downstream data) |
| `POST` | `/api/campaigns/:id/recommendations` | Marketing | Generate 4–5 channel recommendations |
| `PATCH` | `/api/campaigns/:id/plan` | Marketing | Edit selected channels/budgets (invalidates approved assets) |
| `POST` | `/api/campaigns/:id/approve-plan` | Marketing | Server-validated plan approval |
| `POST` | `/api/campaigns/:id/generate-assets` | Marketing | Generate ads, landing page & registration form |
| `GET` | `/api/campaigns/:id/assets` | Marketing | List campaign assets |
| `PATCH` | `/api/assets/:id` | Marketing | Edit asset (resets to `DRAFT`, increments revision) |
| `POST` | `/api/assets/:id/regenerate` | Marketing | Regenerate single asset (resets to `DRAFT`) |
| `POST` | `/api/assets/:id/approve` | Marketing | Validate & approve asset (promotes to `READY_TO_LAUNCH`) |
| `POST` | `/api/assets/:id/reject` | Marketing | Request changes with reason (`NEEDS_CHANGES`) |
| `POST` | `/api/campaigns/:id/launch` | Marketing | Revalidate all gates & simulate launch |
| `GET` | `/api/campaigns/:id/audit` | Marketing | Campaign-scoped immutable audit trail |
| `GET` | `/api/audit` | Marketing | Global immutable audit trail (`?search=&action=&campaignId=`) |
| `POST` | `/api/assistant` | Marketing | Optional stretch brief-parsing assistant |

---

## Testing

Run the full automated backend integration test suite (21 HTTP integration tests using Vitest + Supertest against an isolated injectable in-memory repository—no production DB or LLM key required):

```bash
npm test
```

Run type checks, lint, and production builds:

```bash
npm run typecheck
npm run lint
npm run build
```

---

## Deployment Preparation (Vercel + Render + MongoDB Atlas)

The repository is prepared (not yet deployed) with [`render.yaml`](render.yaml), [`vercel.json`](vercel.json), SPA rewrites, environment-based CORS allowlist, and `/api/health`. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for step-by-step instructions.

---

## Design Decisions

1. **Injectable Repository Layer:** Both `MongoRepositories` (Mongoose + unique/query indexes + atomic version updates) and `InMemoryRepositories` implement the same contract. This keeps tests fast, deterministic, and isolated from any external database while exercising the exact same HTTP controllers, auth middleware, validation, state machine, and audit logic.
2. **Optimistic Concurrency Control:** Every campaign mutation uses `version`-matched atomic updates (`findOneAndUpdate({ _id, version }, { $inc: { version: 1 } })`). Every asset mutation/approval checks `expectedRevision` to prevent stale approvals from bypassing compliance gates.
3. **Server-Side Source of Truth:** Budget totals, registration estimates, prohibited claim validation, consent checks, and state transitions are always computed and enforced on the backend—frontend checks provide instant feedback only.
4. **Offline-First Generator Architecture:** `TemplateGenerator` is the default so the full application runs deterministically without external API keys or network dependencies.

---

## Channel Cost & Limit Assumptions (Fictional)

| Channel | Fictional CPR (USD) | Lead Field Limit | Headline Limit | Description Limit | CTA Limit |
| --- | --- | --- | --- | --- | --- |
| **Meta Ads** | `$15` | 280 chars (`primaryText`) | 40 chars | 90 chars | 30 chars |
| **Google Search Ads** | `$20` | — | **30 chars** | **90 chars** | 25 chars |
| **LinkedIn Ads** | `$40` | 300 chars (`introText`) | 70 chars | 100 chars | 30 chars |
| **Retargeting** | `$12` | 240 chars (`primaryText`) | 40 chars | 90 chars | 30 chars |
| **YouTube Ads** | `$25` | 160 chars (`hook`) | 40 chars | 90 chars | 30 chars |

---

## Validation Limitations

- Prohibited-claim detection uses case-insensitive, normalized regular expressions targeting common misleading promises (guaranteed admission, 100% admission, guaranteed job/placement/salary/scholarship/career outcomes). **Rule-based checks do NOT constitute complete legal, FTC, or higher-education regulatory compliance.**
- Character limits outside Google Search (30/90) are sensible demo approximations and may differ from evolving ad platform specs.

---

## What to Build Next

- **Real Ad Platform Adapters:** Sandboxed connectors for Meta Marketing API, Google Ads API, and LinkedIn Campaign Manager behind the launch service.
- **Multi-Reviewer Approval Workflows:** Legal/compliance reviewer role separate from marketing authors, with email notifications.
- **Version Diff Viewer:** Side-by-side comparison between asset revisions and audit snapshots.
- **Analytics & Post-Launch Attribution:** Ingest simulated registration conversions to compare actual vs. projected CPR per channel.
- **Rate Limiting & Refresh Tokens:** Add Express rate limiting, HTTP-only refresh cookies, and CSRF protection for enterprise hardening.

---

## AI Tool Usage Disclosure

**Google Antigravity** was used to assist with implementation, architecture scaffolding, debugging, UI design, documentation, and automated test development for this assignment.
