# Implementation Plan — DS Authenticate Merchant EDD Platform

**Version:** 1.0
**Date:** March 2026
**Status:** Ready for Engineering Kickoff

---

## Executive Summary

**Timeline:** 19 weeks (5 phases)
**Team Size:** 3.5 FTE engineers + 0.5 FTE QA + 0.2 FTE Product
**Total Engineering Effort:** ~760 story points across 95 user stories
**Estimated Monthly Run Cost (post-launch):** ~$600–$800/month (infrastructure + API)

**Key Milestones:**

| Milestone | Week | Gate |
|---|---|---|
| MVP soft launch (1 bank customer) | Week 6 | End-to-end DDR generation working in production |
| Phase 1 complete (multi-tenancy + admin) | Week 10 | 2+ bank customers onboarded, data fully isolated |
| Phase 2 complete (analytics + export) | Week 14 | Dashboard live, CSV/Excel export, advanced filters |
| Phase 3 complete (performance + polish) | Week 17 | P95 ≤10s, 99.9% uptime, monitoring full |
| Phase 3.5 complete (scale readiness) | Week 19 | SOC 2 prep done, AWS migration path documented |

**Critical Path:** Legal doc extraction (Week 1–2) → System prompt dev (Week 2–3) → LLM engine integration (Week 3–4) → Frontend DDR rendering (Week 4–5) → Production deployment (Week 6)

---

## Phase 0: MVP (Weeks 1–6)

**Goal:** Single-tenant, feature-complete EDD platform deployed to production with 1 bank customer in soft launch. Includes all 16-point checks, legal document injection, PDF generation, and case history.

**What ships:** Auth, URL Check, 16-Point Engine, Legal Docs, PDF, Case History, Audit Trail
**What doesn't ship:** Multi-tenancy enforcement, Admin Panel, Dashboard, Ongoing EDD, SSO/SAML, CSV export

---

### Epic 0.1: Project Setup & Infrastructure

#### US-0.1.1: Monorepo & Local Dev Environment
**As a** developer, **I want** a working local dev environment in under 10 minutes, **so that** I can start coding immediately.
**Estimate:** 3 points / 1 day
**Acceptance Criteria:**
- GitHub repo created with structure: `frontend/`, `backend/`, `data/`, `docker/`, `docs/`
- `docker-compose up` starts PostgreSQL 15, Redis 7, Node.js backend, React Vite frontend
- `.env.example` documents all required environment variables
- `.gitignore` excludes `.env`, `node_modules/`, legal PDFs (only `.txt` versions committed)
- README covers: project overview, stack, local setup, API key requirements
**Dependencies:** Docker Desktop installed, GitHub access

#### US-0.1.2: Supabase Project & Database Schema
**As a** developer, **I want** the full database schema deployed to Supabase, **so that** I can write queries against real tables.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Supabase project created (Pro plan, $25/month)
- 6 tables migrated: `organisations`, `users`, `cases`, `mcc_codes`, `legal_documents`, `audit_log`
- Schema matches architecture ERD exactly (field types, constraints, FKs)
- Indexes created: `org_id`, `domain`, `created_at`, `status`, `overall_risk`, GIN on `docs_referenced`, full-text on `merchant_name` + `domain`
- `org_id` column present in all tenant-scoped tables (structural prep for Phase 1 multi-tenancy)
- RLS policies drafted but NOT enforced in MVP (enforcement in Phase 1)
- Initial org created (id=1, name="DS Authenticate Dev")
- Backup & restore procedure documented
**Dependencies:** Supabase account, credit card on file

#### US-0.1.3: Anthropic API Integration Test
**As a** developer, **I want** to validate Anthropic API connectivity and prompt caching, **so that** I can confirm token budgets before building the engine.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Anthropic API key provisioned, stored in `.env` (never committed)
- Test script: sends system prompt + sample merchant data → receives structured JSON
- Token counting validated: system prompt (~4,000 tokens) + legal context (~6,000 tokens) + merchant data (~900 tokens) = ~10,900 input
- Prompt caching tested: second call within 1 hour uses cached system prompt (verify via `cache_creation_input_tokens` vs `cache_read_input_tokens` in response)
- Cost per call validated against Section 16 budget ($0.033/report target)
**Dependencies:** Anthropic account with billing enabled

#### US-0.1.4: Legal Document Extraction & Loading
**As a** compliance analyst, **I want** the platform to cite actual statutory text in findings, **so that** DDR reports are defensible in audits.
**Estimate:** 13 points / 5 days
**Acceptance Criteria:**
- All 74 PDFs from `/data/MMDD Legal Docs/` converted to clean `.txt` files
- Each `.txt` contains: document title, relevant sections only (no images, headers, page numbers)
- Total `.txt` size: 2–5MB (down from 74MB)
- Files organized into 14 categories (Criminal Law, Consumer Protection, Digital/IT, Payments, etc.)
- `legal_documents` table seeded: `doc_id`, `title`, `category`, `business_domains[]`, `relevant_checks[]`, `risk_weight`, `file_path`
- Document selector query tested:
  ```sql
  SELECT doc_id, title, file_path FROM legal_documents
  WHERE business_domains && ARRAY['retail','ecommerce']
  ORDER BY risk_weight DESC LIMIT 6;
  ```
- Mapping table documented: MCC → business domains → legal docs
- Each `.txt` validated by product owner for completeness
**Dependencies:** 74 PDF files accessible, team member with legal/compliance knowledge

#### US-0.1.5: MCC Taxonomy Import
**As a** developer, **I want** the MCC lookup API working, **so that** the LLM engine can cross-reference merchant categories.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- `MCC_Complete_List_India_Restrictions.xlsx` parsed and imported into `mcc_codes` table
- ~800 rows with columns: `code`, `description`, `category`, `risk_flags`, `restricted_in_india`
- REST endpoint: `GET /api/mcc/lookup?q=electronics` returns top 3 matches
- Indexed on `code` (unique) and `description` (full-text)
**Dependencies:** MCC xlsx file

#### US-0.1.6: Secrets & Environment Management
**As a** developer, **I want** all secrets managed securely, **so that** API keys are never exposed.
**Estimate:** 2 points / 0.5 days
**Acceptance Criteria:**
- `.env.example` lists all variables (no values)
- Railway secrets configured: `ANTHROPIC_API_KEY`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`
- Vercel env vars configured: `VITE_API_BASE_URL`
- `docker-compose.yml` reads from `.env`
- Documentation: how to rotate each secret
**Dependencies:** Railway + Vercel accounts

**Technical Tasks:**
- TT-0.1.1: Write `init-db.sql` migration script (3 points)
- TT-0.1.2: Create PDF→TXT extraction script (Python: PyPDF2 + text cleanup) (5 points)
- TT-0.1.3: Create MCC XLSX→PostgreSQL import script (2 points)
- TT-0.1.4: Configure Railway project with Dockerfile (2 points)

---

### Epic 0.2: Authentication & RBAC

#### US-0.2.1: Login UI (React)
**As a** platform user, **I want** a login page with email/password, **so that** I can access the platform securely.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Login page: email input, password input, "Sign In" button, error messages
- "Forgot Password?" link → email OTP recovery flow
- Protected routes redirect unauthenticated users to `/login`
- Auth state managed via React Context (or Zustand)
- Logout button in app header
- Session stored in memory (not localStorage — httpOnly cookie in Phase 1)
**Dependencies:** Supabase Auth configured

#### US-0.2.2: Backend Auth Middleware
**As a** backend developer, **I want** JWT verification on all protected routes, **so that** only authenticated users access the API.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Express middleware: verifies Supabase JWT on every request (except `/health`, `/api/auth/login`)
- `POST /api/auth/login` → validates credentials, returns JWT + user object (id, name, email, role, org_id)
- `GET /api/auth/me` → returns current user from token
- Session timeout: 30 minutes idle → token expires
- Invalid/expired token → 401 Unauthorized
- All responses include `user.role` and `user.org_id` (hardcoded org_id=1 in MVP)
**Dependencies:** Supabase Auth

#### US-0.2.3: Role-Based Access Control
**As an** admin, **I want** role enforcement on every API route, **so that** analysts can't access admin functions.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- 3 roles: `Analyst`, `ComplianceManager`, `Admin`
- Middleware: `requireRole(['Analyst', 'ComplianceManager'])` guards routes
- Route permissions:
  - Analyst: `POST /api/checks`, `GET /api/cases`, `GET /api/cases/:id`, `POST /api/cases/:id/decision` (own cases only)
  - ComplianceManager: all Analyst routes + `POST /api/cases/:id/annotation`, override Final Decision
  - Admin: all routes + `GET /api/audit-log`, `POST /api/users`, `DELETE /api/users/:id`
- Unauthorized access → 403 Forbidden
- RBAC matrix documented
**Dependencies:** Auth middleware (US-0.2.2)

#### US-0.2.4: Seed Test Users
**As a** developer, **I want** pre-created test accounts, **so that** I can test all 3 roles locally.
**Estimate:** 1 point / 0.5 days
**Acceptance Criteria:**
- Seed script creates: `analyst@test.local`, `manager@test.local`, `admin@test.local` (password: `test123`)
- Script is idempotent (safe to re-run)
- All users have verified email (bypass OTP in dev)
**Dependencies:** Supabase Auth configured

---

### Epic 0.3: Web Scraper

#### US-0.3.1: Merchant Website Scraper
**As the** EDD engine, **I want** to extract structured content from merchant websites, **so that** checks A.3, A.5, A.6, A.7 have real page data.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Module: `services/scraper.js`
- Input: merchant URL (string)
- Output: `{ scraped: true, title, meta_description, visible_text (first 5000 chars), product_names[], prices[], footer_content, policy_links[], ssl_valid, ssl_issuer }`
- HTTP client: axios with 5-second timeout, browser-like User-Agent
- HTML parser: Cheerio
- Graceful failure: if 403/robots.txt/Cloudflare/timeout → `{ scraped: false, reason: "access_restricted" }`
- Content compressed to ~2,000 tokens before LLM injection
- Tested on 20 real Indian merchant sites (retail, fintech, SaaS, marketplace, food delivery)
- No third-party data sharing (all scraping in-house)
**Dependencies:** None (pure npm packages)

---

### Epic 0.4: LLM Engine (16-Point Framework)

#### US-0.4.1: System Prompt Engineering
**As a** product owner, **I want** the 16-point framework encoded in a structured system prompt, **so that** Claude produces consistent, citable compliance findings.
**Estimate:** 13 points / 5 days
**Acceptance Criteria:**
- System prompt v1.0 covers:
  - Domain A (8 checks): A.1 URL Redirection, A.2 Banned Content, A.3 Business Model, A.4 MCC Alignment, A.5 Mandatory Fields, A.6 Fake/Copy Items, A.7 Business Model Categories, A.8 Industry Licence
  - Domain B (5 checks): B.1 Public Reviews, B.2 Search Traffic, B.3 Website Compliance (6 sub-criteria), B.4 Negative Information, B.5 IP/Domain Verification
  - Domain C (3 checks): C.1 Domain Age, C.2 Stock Images, C.3 Indian Address
- Output schema enforced: `merchantName`, `domain`, `summary`, `overallRisk` (LOW|MEDIUM-LOW|MEDIUM|HIGH|CRITICAL), `suggested_disposition` (APPROVE|APPROVE WITH CONDITIONS|DECLINE), `mcc`, `checks` (16 keys), `keyFlags`, `conditions`
- Status values: PASS | CAUTION | FAIL | CRITICAL FAIL | INFO
- Legal citation rules: FAIL/CRITICAL FAIL must cite injected statutory text; CAUTION may cite
- Temperature: 0 (deterministic)
- No Trust Score anywhere in prompt
- Suggestive language only ("suggested disposition", not "recommendation")
- 5 test cases validated:
  1. Legitimate e-commerce (expect APPROVE)
  2. Banned category — tobacco (expect DECLINE)
  3. Missing compliance fields (expect APPROVE WITH CONDITIONS)
  4. JS-heavy SPA — scraper fails gracefully (expect degraded but valid output)
  5. Domain <1 year old (expect CAUTION on C.1)
**Dependencies:** Master Generation Prompt (Notion), legal docs loaded

#### US-0.4.2: JSON Mode API Route
**As a** frontend, **I want** to call `POST /api/checks` and receive a structured JSON result, **so that** I can render the DDR inline.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Route: `POST /api/checks` → `{ domain: "example.com" }`
- Pipeline:
  1. Validate URL
  2. Check for duplicate (return previous case_id if exists, with confirmation flag)
  3. Create case record (status=PENDING)
  4. Queue BullMQ job
  5. Return `{ caseId, status: "PENDING" }`
- Job handler:
  1. Scrape merchant site (US-0.3.1)
  2. Infer MCC via lookup API
  3. Select legal documents (deterministic selector, ≤6 docs)
  4. Assemble prompt: system prompt + `<legal_context>` block + scraped content + MCC context
  5. Call Anthropic API (JSON mode, max_tokens=2000, temperature=0)
  6. Parse JSON response (validate against schema)
  7. Store `full_result_json` in cases table
  8. Update case: status=COMPLETED, overall_risk, suggested_disposition
  9. Log to audit_log
- Error handling:
  - API timeout → retry (2x, exponential backoff: 1s, 3s)
  - JSON parse failure → store raw output, set status=FAILED, log error
  - Rate limit (429) → BullMQ backoff
- Cost tracking: log input_tokens, output_tokens, cache_read_tokens per call
**Dependencies:** System prompt (US-0.4.1), scraper (US-0.3.1), BullMQ (US-0.6.1), legal docs (US-0.1.4)

#### US-0.4.3: Document Selector Service
**As the** LLM engine, **I want** the right legal documents selected per merchant, **so that** citations are relevant to the business type.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Module: `services/documentSelector.js`
- Input: `{ mcc_code, business_domains[], inferred_category }`
- Output: `{ docs: [{ doc_id, title, content_snippet }], total_tokens }`
- Query: `WHERE business_domains && $1 ORDER BY risk_weight DESC LIMIT 6`
- Total injected tokens ≤ 6,000 (enforced by truncation if needed)
- Fallback: if no domain match, select top 6 highest-risk-weight docs (universal coverage)
- Unit tests: 5 scenarios (retail, fintech, pharma, gambling, generic)
**Dependencies:** Legal docs table seeded (US-0.1.4)

#### US-0.4.4: MCC Inference Service
**As the** LLM engine, **I want** MCC codes inferred from scraped content, **so that** Check A.4 can cross-reference declared vs. inferred MCC.
**Estimate:** 3 points / 1 day
**Acceptance Criteria:**
- Module: `services/mccInference.js`
- Input: `{ scraped_text, domain }`
- Output: `{ primary_mcc: { code, description }, alternatives: [{ code, description }] }`
- Logic: keyword extraction from scraped text → fuzzy match against `mcc_codes` table → return top 3
- Tested: 10 merchant sites with known MCCs
**Dependencies:** MCC table seeded (US-0.1.5)

---

### Epic 0.5: Frontend — Check Interface & Case Views

#### US-0.5.1: App Layout & Navigation
**As a** user, **I want** a consistent navigation layout, **so that** I can move between Check, Cases, and Settings pages.
**Estimate:** 3 points / 1 day
**Acceptance Criteria:**
- Header: DS Authenticate logo (teal #028090), user name, role badge, logout button
- Sidebar: Home, Check, Cases (active item highlighted in mint #00A896)
- Main content area (cream #F5F5F5 background)
- Fonts: Trebuchet MS headings, Calibri body
- Desktop-only layout (no mobile responsive required per PRD)
**Dependencies:** None

#### US-0.5.2: URL Check Page
**As an** analyst, **I want** to submit a merchant URL and see the full DDR inline, **so that** I can make an onboarding decision.
**Estimate:** 13 points / 5 days
**Acceptance Criteria:**
- Page: `/check`
- URL input with validation (valid HTTP/HTTPS, not empty)
- "Run Check" button → calls `POST /api/checks`
- Loading state: spinner + rotating status messages ("Scraping website...", "Analyzing merchant...", "Generating report...")
- Duplicate URL dialog: "This merchant was last checked on [date]. Run a fresh check?" (confirm to proceed)
- Success state renders full DDR:
  - KPI strip: risk level (color-coded chip), suggested disposition (chip), MCC (code + description)
  - Executive Summary (2–3 sentences)
  - Key Signals (flagged items)
  - 16-Point Check Matrix: table with Check ID, Name, Status chip (PASS green / CAUTION yellow / FAIL red / CRITICAL FAIL dark red / INFO grey), Finding text
  - Conditions (if APPROVE WITH CONDITIONS)
- "Export PDF" button → triggers async PDF generation
- Error state: user-friendly message + retry button
- Polling: frontend polls `GET /api/cases/:caseId` every 2 seconds until status=COMPLETED (WebSocket in Phase 2)
**Dependencies:** Backend API (US-0.4.2), layout (US-0.5.1)

#### US-0.5.3: Case History Page
**As an** analyst, **I want** to see all past checks in a searchable table, **so that** I can find previous merchant reports.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Page: `/cases`
- Table columns: Case ID, Merchant Name, Domain, Risk Level (chip), Suggested Disposition (chip), Analyst, Date, PDF link
- Pagination: 25/page, prev/next buttons
- Search: text input → filters by merchant_name or domain (debounced, 300ms)
- Filters: risk level (multi-select), disposition (multi-select), date range (date pickers)
- Sort: Date desc (default), Risk Level, Disposition
- Row click → navigates to `/cases/:caseId`
**Dependencies:** Backend `GET /api/cases` route

#### US-0.5.4: Case Detail Page
**As an** analyst, **I want** to view a full case with all checks, legal references, and audit trail, **so that** I can make and record a Final Decision.
**Estimate:** 13 points / 5 days
**Acceptance Criteria:**
- Page: `/cases/:caseId`
- Sections rendered:
  1. **Header:** Case ID, DDR Reference, Merchant Name, Domain, Date, Analyst, Org
  2. **Suggested Disposition:** AI risk level + disposition (read-only, color-coded)
  3. **Final Decision:** Dropdown (APPROVE / DECLINE / APPROVE WITH CONDITIONS) + justification textarea + "Confirm" button
     - Once confirmed: locked with timestamp and user
     - Compliance Manager can override (new dropdown + reason)
     - Analyst CANNOT modify a decision set by Compliance Manager
  4. **16-Point Check Matrix:** All 16 checks (A.1–C.3), status chip + finding
  5. **Legal References:** List of legal documents cited in this report
  6. **Full DDR:** Collapsible section with narrative text (populated after PDF generation)
  7. **PDF Download:** Signed URL button (regenerated on each load, 1-hour expiry)
  8. **Audit Trail:** Chronological log (submission, decision, override, annotation)
  9. **Compliance Manager Notes:** Text area (editable by Manager/Admin only)
- Final Decision logic:
  - Analyst records decision → logged in audit_log
  - If Manager already set a decision → analyst sees locked state with override info
  - Manager can override → old decision + reason logged
**Dependencies:** Backend routes: `GET /api/cases/:id`, `POST /api/cases/:id/decision`, `POST /api/cases/:id/annotation`

---

### Epic 0.6: Job Queue & Async Processing

#### US-0.6.1: BullMQ & Redis Setup
**As a** backend developer, **I want** an async job queue, **so that** report generation doesn't block HTTP requests.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Redis instance running (Docker locally, Railway add-on for prod)
- BullMQ queue: `eddChecks` (concurrency: 50, retries: 2, backoff: exponential)
- BullMQ queue: `pdfGeneration` (concurrency: 10, retries: 1)
- Failed jobs logged to `audit_log` with error details
- Queue dashboard: Bull Board UI at `/admin/queues` (Admin role only)
**Dependencies:** Redis Docker image, Railway Redis add-on

#### US-0.6.2: PDF Generation Job
**As an** analyst, **I want** a branded PDF of the DDR, **so that** I can share it with compliance committees.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Triggered after JSON mode check completes (or on "Export PDF" click)
- Calls Anthropic API in Narrative Mode (5,000/7,000 tokens) for full DDR text
- HTML template renders DDR: header, KPI strip, executive summary, key signals, 16-point matrix, conditions, disclaimer
- CSS: DS Authenticate brand (teal gradient headers, Trebuchet MS, Calibri, color-coded chips)
- Puppeteer converts HTML → PDF
- PDF uploaded to Supabase Storage: `/pdfs/DDR_[MerchantName]_[YYYYMMDD]_[CaseID].pdf`
- Signed URL stored in `cases.pdf_url` (1-hour expiry, regenerated on access)
- Case updated: `pdf_generated_at = NOW()`
- Audit log: `PDF_GENERATED`
**Dependencies:** Puppeteer installed in Docker image, Supabase Storage configured

---

### Epic 0.7: Backend API Routes & Persistence

#### US-0.7.1: Case CRUD API
**As a** frontend developer, **I want** a complete REST API for cases, **so that** I can build all UI views.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- `POST /api/checks` → create case + queue job → `{ caseId, status }`
- `GET /api/cases` → paginated list (query: page, limit, search, risk_level, disposition, date_start, date_end, sort_by)
- `GET /api/cases/:id` → full case record including `full_result_json`
- `POST /api/cases/:id/decision` → `{ final_decision, reason }` → audit logged
- `POST /api/cases/:id/annotation` → `{ note }` (ComplianceManager/Admin only) → audit logged
- `GET /api/cases/:id/pdf-url` → signed URL (regenerated, 1-hour expiry)
- All routes require auth + appropriate role
**Dependencies:** Database schema, auth middleware

#### US-0.7.2: Audit Logging Service
**As a** compliance officer, **I want** every action logged immutably, **so that** the platform passes regulatory audits.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Every POST/PATCH/DELETE creates audit_log entry: `action`, `user_id`, `case_id`, `old_value`, `new_value`, `timestamp`, `ip_address`
- Actions logged: `CREATE_CASE`, `SUBMIT_CHECK`, `CHECK_COMPLETED`, `CHECK_FAILED`, `SET_DECISION`, `OVERRIDE_DECISION`, `ADD_ANNOTATION`, `PDF_GENERATED`
- `GET /api/audit-log` (Admin only): paginated, filterable by case_id, user_id, action, date_range
- Audit log is append-only (no UPDATE/DELETE operations allowed)
**Dependencies:** Database schema

---

### Epic 0.8: Testing & Launch Prep

#### US-0.8.1: Unit & Integration Tests
**Estimate:** 13 points / 5 days
**Acceptance Criteria:**
- Backend (Jest): auth middleware, RBAC, document selector, MCC inference, JSON parsing, audit logging
- Frontend (Vitest): login validation, check matrix rendering, case list filtering
- Integration: mock Anthropic API → submit URL → verify case persisted with correct fields
- Coverage target: ≥70% for backend services, ≥60% for frontend components
**Dependencies:** All features built

#### US-0.8.2: Performance Testing
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Tool: k6 or Artillery
- Scenario: 50 concurrent check submissions, sustained 10 minutes
- Targets: P95 ≤ 15s, success ≥ 99%, CPU < 80%, memory < 2GB
- Bottleneck identified and documented
**Dependencies:** Staging environment

#### US-0.8.3: Security Audit
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- [ ] API key not in frontend JS bundle
- [ ] JWT validated on every route
- [ ] HTTPS enforced (Vercel + Railway default)
- [ ] SQL injection prevented (parameterized queries)
- [ ] CORS allows only frontend domain
- [ ] Rate limiting: login 5/min, checks 100/day per user
- [ ] Audit log append-only
- [ ] Secrets sanitized from logs
- Manual pentest: attempt cross-user data access, role escalation, expired JWT reuse
**Dependencies:** Full system running

#### US-0.8.4: Production Deployment
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Railway: backend container deployed from `main` branch
- Vercel: frontend deployed from `main` branch
- Supabase: production database with schema + indexes + seed data
- Redis: Railway add-on provisioned
- All secrets set in Railway + Vercel
- Health endpoints responding: `/health`, `/api/health/db`, `/api/health/redis`
- Sentry configured for error tracking
- Soft launch: 1 bank customer onboarded, monitored for 1 week
**Dependencies:** All tests passing, security audit done

#### US-0.8.5: Developer Documentation
**Estimate:** 3 points / 1 day
**Acceptance Criteria:**
- README.md, API docs (OpenAPI/Swagger), DB schema docs, deployment guide, troubleshooting runbook
**Dependencies:** All features built

---

### MVP Story Point Summary

| Epic | Stories | Points |
|---|---|---|
| 0.1 Infrastructure | 6 stories + 4 TTs | 49 |
| 0.2 Auth & RBAC | 4 stories | 16 |
| 0.3 Scraper | 1 story | 8 |
| 0.4 LLM Engine | 4 stories | 29 |
| 0.5 Frontend | 4 stories | 37 |
| 0.6 Job Queue & PDF | 2 stories | 13 |
| 0.7 API & Persistence | 2 stories | 13 |
| 0.8 Testing & Launch | 5 stories | 31 |
| **Total MVP** | **28 stories + 4 TTs** | **196 points** |

---

## Phase 1: Multi-Tenancy & Admin (Weeks 7–10)

**Goal:** Enable 2+ bank customers with full data isolation, user management, and operational dashboard.

**What ships:** Multi-tenancy (RLS enforcement), Admin Panel, Dashboard, RBAC hardening

---

### Epic 1.1: Multi-Tenancy

#### US-1.1.1: Enable Row-Level Security Policies
**As a** bank, **I want** my data completely isolated from other banks, **so that** there is zero data leakage risk.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- RLS policies enforced on `cases`, `users`, `audit_log` tables
- Policy: `USING (org_id = current_setting('app.org_id')::int)`
- Backend middleware sets `app.org_id` per-request based on JWT claims
- Pentest: User from Org A cannot see Org B cases via API manipulation
- Verified with 2 test orgs and 10 cases each
**Dependencies:** MVP complete

#### US-1.1.2: Organisation Management
**As an** admin, **I want** to create and configure organisations, **so that** new bank customers can be onboarded.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- `POST /api/orgs` (super-admin only): create org with name, display_name, logo_url, primary_colour
- `GET /api/orgs` (super-admin): list all orgs
- `PATCH /api/orgs/:id`: update org settings
- Org branding stored in `organisations` table (used by PDF white-label in Phase 2+)
**Dependencies:** RLS enabled

#### US-1.1.3: User-to-Org Assignment
**As an** admin, **I want** to assign users to specific organisations, **so that** each bank manages its own analysts.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- `POST /api/users` includes `org_id` field
- User can only be assigned to one org
- Login response includes `org_id`
- Admin panel shows users grouped by org
**Dependencies:** Org management (US-1.1.2)

---

### Epic 1.2: Admin Panel

#### US-1.2.1: User Management UI
**As an** admin, **I want** to create, edit, and deactivate user accounts, **so that** I can manage platform access.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Page: `/admin/users`
- Table: Name, Email, Role, Org, Status (Active/Deactivated), Last Login
- Actions: Create User (modal form), Edit Role, Deactivate (soft delete), Reactivate
- Validation: email unique, role must be valid
- Audit log entry for every admin action
**Dependencies:** Backend user CRUD routes

#### US-1.2.2: Platform Usage Stats
**As an** admin, **I want** to see API usage and system health, **so that** I can monitor platform costs.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Page: `/admin/stats`
- Cards: API calls this month, checks completed, storage used (GB), avg response time
- Chart: daily API call volume (last 30 days)
- Table: per-org breakdown (checks count, storage)
**Dependencies:** Audit log data, database queries

#### US-1.2.3: Audit Log Viewer
**As an** admin, **I want** to search and filter the audit log, **so that** I can investigate compliance events.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Page: `/admin/audit-log`
- Table: Timestamp, User, Action, Case ID, Details
- Filters: action type, user, case_id, date range
- Export: CSV download (admin only)
- Pagination: 50 per page
**Dependencies:** Audit log API

---

### Epic 1.3: Dashboard

#### US-1.3.1: Operational Dashboard
**As a** compliance manager, **I want** a dashboard showing team throughput and risk distribution, **so that** I can monitor operations.
**Estimate:** 13 points / 5 days
**Acceptance Criteria:**
- Page: `/dashboard` (ComplianceManager + Admin only)
- KPI cards: Total Checks (MTD), APPROVE count, DECLINE count, APPROVE WITH CONDITIONS count
- Risk Distribution: bar chart (LOW / MEDIUM-LOW / MEDIUM / HIGH / CRITICAL)
- Volume Trend: line graph — daily check volume, last 30 days
- Recent Activity: last 10 cases (analyst, merchant, disposition, timestamp)
- Per-Analyst Throughput: table (analyst name, weekly count, monthly count)
- Filters: date range, analyst
- Auto-refresh every 60 seconds
- Charts: Recharts library (React-native, no external deps)
**Dependencies:** Case data API, auth (ComplianceManager role)

---

### Phase 1 Story Point Summary

| Epic | Stories | Points |
|---|---|---|
| 1.1 Multi-Tenancy | 3 stories | 18 |
| 1.2 Admin Panel | 3 stories | 18 |
| 1.3 Dashboard | 1 story | 13 |
| **Total Phase 1** | **7 stories** | **49 points** |

---

## Phase 2: Advanced Features & Export (Weeks 11–14)

**Goal:** CSV/Excel export, advanced case filtering, white-label PDF, WebSocket notifications.

---

### Epic 2.1: Data Export

#### US-2.1.1: CSV Export
**As a** compliance manager, **I want** to export case history as CSV, **so that** I can share data with auditors.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Button: "Export CSV" on Case History page
- Exports filtered dataset (respects current search/filter)
- Columns: Case ID, Merchant, Domain, Risk, Disposition, Analyst, Date, Final Decision
- Max export: 10,000 rows (paginated generation for larger sets)
**Dependencies:** Case list API

#### US-2.1.2: Excel Export
**As a** compliance manager, **I want** Excel export with formatting, **so that** I can present data in management reports.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Button: "Export Excel" on Case History page
- .xlsx file with: header row, column widths, risk level color coding, auto-filters
- Uses xlsx or exceljs npm library
**Dependencies:** Case list API

---

### Epic 2.2: Real-Time Notifications

#### US-2.2.1: WebSocket Notifications
**As an** analyst, **I want** real-time updates when my check completes, **so that** I don't have to keep polling.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- WebSocket server (ws or socket.io) integrated into Express backend
- Events: `check_completed`, `check_failed`, `pdf_ready`
- Frontend subscribes on check submission; receives event when done
- Fallback: polling every 2s if WebSocket connection fails
- Connection authenticated via JWT
**Dependencies:** BullMQ job completion events

---

### Epic 2.3: White-Label PDF

#### US-2.3.1: Organisation Branding in PDFs
**As a** bank customer, **I want** PDFs with my logo and colours, **so that** reports look like internal documents.
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- PDF template reads `logo_url`, `primary_colour`, `org_display_name` from `organisations` table
- Default: DS Authenticate branding
- Enterprise tier: org-specific branding
- Logo rendered in PDF header (max 200x60px, auto-scaled)
- Primary colour applied to header gradient and section dividers
**Dependencies:** Org management (Phase 1), Puppeteer PDF template

---

### Epic 2.4: Advanced Filtering

#### US-2.4.1: Date Range & Multi-Field Filters
**As an** analyst, **I want** to filter cases by date range, multiple risk levels, and analyst, **so that** I can find specific reports quickly.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Date picker: start date + end date
- Multi-select: risk level (checkboxes)
- Multi-select: disposition (checkboxes)
- Analyst dropdown (ComplianceManager+ only)
- Filters persist in URL query params (shareable links)
- Backend: all filters combine with AND logic
**Dependencies:** Case list API

#### US-2.4.2: Saved Filters
**As a** compliance manager, **I want** to save frequent filter combinations, **so that** I can run recurring reports quickly.
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- "Save Filter" button → name the filter → stored in user preferences (localStorage or DB)
- Saved filters appear in dropdown above filter panel
- Delete saved filter option
**Dependencies:** Advanced filtering (US-2.4.1)

---

### Phase 2 Story Point Summary

| Epic | Stories | Points |
|---|---|---|
| 2.1 Export | 2 stories | 10 |
| 2.2 WebSocket | 1 story | 8 |
| 2.3 White-Label | 1 story | 8 |
| 2.4 Filtering | 2 stories | 10 |
| **Total Phase 2** | **6 stories** | **36 points** |

---

## Phase 3: Performance & Polish (Weeks 15–17)

**Goal:** Optimize performance, add monitoring depth, UI polish, and edge case handling.

---

### Epic 3.1: Performance Optimization

#### US-3.1.1: Database Query Optimization
**Estimate:** 8 points / 3 days
- EXPLAIN ANALYZE all case list queries
- Add composite indexes where needed (org_id + created_at, org_id + status)
- Implement connection pooling (pg-pool, max 20 connections)
- Target: case list loads <1s for 50K records

#### US-3.1.2: LLM Response Caching
**Estimate:** 5 points / 2 days
- Cache identical URL checks for 24 hours (Redis key: `check:{domain}:{content_hash}`)
- If cached, return previous result instantly (0s latency)
- Cache hit logged in audit_log as `CACHE_HIT`
- Cache bypass if user confirms fresh check via duplicate dialog

#### US-3.1.3: Frontend Bundle Optimization
**Estimate:** 5 points / 2 days
- Code splitting: lazy-load Dashboard, Admin, Case Detail pages
- Tree shaking: remove unused Recharts components
- Image optimization: compress logo, icons
- Target: initial bundle <500KB, Lighthouse score >90

---

### Epic 3.2: Monitoring & Observability

#### US-3.2.1: Structured Logging Pipeline
**Estimate:** 5 points / 2 days
- JSON structured logs with: timestamp, level, service, trace_id, user_id, action
- Log levels: debug (dev), info (staging), warn (prod)
- Correlate logs across scraper → LLM → PDF pipeline via trace_id

#### US-3.2.2: APM & Alerting
**Estimate:** 5 points / 2 days
- New Relic or Datadog agent configured
- Key transactions monitored: `/api/checks` (P95), `/api/cases` (P95)
- Alerts: error rate >5%, P95 >20s, database CPU >70%
- Dashboard: real-time throughput, error rate, latency percentiles

---

### Epic 3.3: UI Polish

#### US-3.3.1: Error States & Empty States
**Estimate:** 3 points / 1 day
- All pages: loading skeleton, error boundary with retry, empty state ("No cases yet")
- Toast notifications for: check submitted, check completed, PDF ready, error

#### US-3.3.2: Keyboard Navigation & Accessibility
**Estimate:** 3 points / 1 day
- Tab navigation through forms
- Enter key submits forms
- ARIA labels on interactive elements
- Color contrast meets WCAG AA

---

### Phase 3 Story Point Summary

| Epic | Stories | Points |
|---|---|---|
| 3.1 Performance | 3 stories | 18 |
| 3.2 Monitoring | 2 stories | 10 |
| 3.3 UI Polish | 2 stories | 6 |
| **Total Phase 3** | **7 stories** | **34 points** |

---

## Phase 3.5: Scale Readiness (Weeks 18–19)

**Goal:** Prepare for enterprise scale, SOC 2, and AWS migration path.

---

### Epic 3.5.1: Scale Testing

#### US-3.5.1.1: Load Test at 50K Reports/Month
**Estimate:** 8 points / 3 days
- Simulate 50K reports/month (1,667/day, 70/hour)
- Verify: BullMQ handles concurrency, Redis memory stable, PostgreSQL query times stable
- Identify scaling trigger point (when to add second Railway instance)

#### US-3.5.1.2: Data Growth Stress Test
**Estimate:** 5 points / 2 days
- Seed 500K case records in staging
- Verify: case list pagination <2s, search <1s, dashboard queries <3s
- Document index recommendations for >1M records

---

### Epic 3.5.2: Enterprise Readiness

#### US-3.5.2.1: SOC 2 Gap Assessment
**Estimate:** 5 points / 2 days
- Review SOC 2 Type II requirements against current architecture
- Document gaps: encryption at rest, access logging, vulnerability scanning, incident response
- Create remediation plan (estimated effort per gap)

#### US-3.5.2.2: AWS Migration Path Document
**Estimate:** 5 points / 2 days
- Architecture diagram: AWS ECS/Fargate + RDS + ElastiCache + S3
- Migration steps: data export from Supabase → RDS, Vercel → CloudFront + S3
- Cost estimate: AWS at 50K reports/month
- Decision criteria: when to trigger migration (>50K/month OR SOC 2 required OR VPC deployment)

#### US-3.5.2.3: SSO/SAML Architecture Design
**Estimate:** 3 points / 1 day
- Design: Supabase Auth SAML provider configuration
- Integration steps for Azure AD, Google Workspace, Okta
- Estimated implementation effort: 3–5 days when customer requests it

---

### Phase 3.5 Story Point Summary

| Epic | Stories | Points |
|---|---|---|
| 3.5.1 Scale Testing | 2 stories | 13 |
| 3.5.2 Enterprise Readiness | 3 stories | 13 |
| **Total Phase 3.5** | **5 stories** | **26 points** |

---

## Sprint Plan (2-Week Sprints)

**Team capacity:** 3 engineers × 20 points/sprint = 60 points/sprint

### Sprint 1 (Weeks 1–2): Foundation & Infrastructure
**Goal:** Local dev working, database deployed, legal docs extracted, API key validated.

| Story | Points | Owner |
|---|---|---|
| US-0.1.1 Monorepo setup | 3 | Lead |
| US-0.1.2 Supabase schema | 8 | Backend |
| US-0.1.3 Anthropic API test | 5 | Lead |
| US-0.1.4 Legal doc extraction | 13 | Backend + Product |
| US-0.1.5 MCC import | 5 | Backend |
| US-0.1.6 Secrets management | 2 | Lead |
| US-0.2.1 Login UI | 5 | Frontend |
| US-0.2.2 Auth middleware | 5 | Lead |
| US-0.2.4 Seed users | 1 | Backend |
| TT-0.1.1 init-db.sql | 3 | Backend |
| TT-0.1.2 PDF→TXT script | 5 | Backend |
| **Sprint Total** | **55** | |

**Demo:** Login works. Database has tables. Legal docs are .txt files. MCC lookup returns results.

---

### Sprint 2 (Weeks 3–4): Core Engine & Primary UI
**Goal:** Submit URL → get DDR → see results inline. PDF generation working.

| Story | Points | Owner |
|---|---|---|
| US-0.2.3 RBAC | 5 | Lead |
| US-0.3.1 Scraper | 8 | Backend |
| US-0.4.1 System prompt | 13 | Lead + Product |
| US-0.4.2 JSON mode API | 8 | Backend |
| US-0.4.3 Document selector | 5 | Backend |
| US-0.4.4 MCC inference | 3 | Backend |
| US-0.5.1 Layout | 3 | Frontend |
| US-0.5.2 Check page | 13 | Frontend |
| **Sprint Total** | **58** | |

**Demo:** End-to-end check: submit URL → scrape → LLM → DDR rendered with 16 checks, legal citations visible.

---

### Sprint 3 (Weeks 5–6): Cases, PDF, Testing, Launch
**Goal:** Case history, PDF generation, audit trail, tests passing, production deployed.

| Story | Points | Owner |
|---|---|---|
| US-0.5.3 Case history | 8 | Frontend |
| US-0.5.4 Case detail | 13 | Frontend |
| US-0.6.1 BullMQ setup | 5 | Backend |
| US-0.6.2 PDF generation | 8 | Backend |
| US-0.7.1 Case CRUD API | 8 | Backend |
| US-0.7.2 Audit logging | 5 | Backend |
| US-0.8.1 Tests | 13 | All |
| US-0.8.3 Security audit | 5 | Lead |
| US-0.8.4 Deploy to prod | 5 | Lead |
| US-0.8.5 Documentation | 3 | Lead |
| TT-0.1.3 MCC import script | 2 | Backend |
| TT-0.1.4 Railway Dockerfile | 2 | Lead |
| **Sprint Total** | **77** | |

**Note:** Sprint 3 is overloaded at 77 points vs 60 capacity. Mitigation: US-0.8.2 (performance testing) deferred to Sprint 4 if needed. Frontend may need overtime on Case Detail (US-0.5.4).

**Demo:** Full platform demo to first bank customer. Soft launch begins.

---

### Sprint 4 (Weeks 7–8): Multi-Tenancy & Admin
**Goal:** RLS enforced, 2nd org onboarded, admin panel live.

| Story | Points | Owner |
|---|---|---|
| US-0.8.2 Performance testing (carryover) | 5 | Lead |
| US-1.1.1 RLS policies | 8 | Backend |
| US-1.1.2 Org management | 5 | Backend |
| US-1.1.3 User-to-org assignment | 5 | Backend |
| US-1.2.1 User management UI | 8 | Frontend |
| US-1.2.2 Platform stats | 5 | Frontend |
| US-1.2.3 Audit log viewer | 5 | Frontend |
| **Sprint Total** | **41** | |

**Demo:** Two orgs configured. Org A analyst cannot see Org B cases. Admin panel manages both.

---

### Sprint 5 (Weeks 9–10): Dashboard & Phase 1 Completion
**Goal:** Operational dashboard live. Phase 1 complete.

| Story | Points | Owner |
|---|---|---|
| US-1.3.1 Dashboard | 13 | Frontend |
| US-2.1.1 CSV export | 5 | Backend |
| US-2.1.2 Excel export | 5 | Backend |
| US-2.2.1 WebSocket notifications | 8 | Backend |
| US-2.4.1 Advanced filters | 5 | Frontend |
| **Sprint Total** | **36** | |

**Demo:** Dashboard with KPI cards, charts, per-analyst throughput. CSV/Excel export working. Real-time notifications.

---

### Sprint 6 (Weeks 11–12): White-Label, Filters, Performance
**Goal:** Enterprise PDF branding, saved filters, performance optimization begun.

| Story | Points | Owner |
|---|---|---|
| US-2.3.1 White-label PDF | 8 | Backend |
| US-2.4.2 Saved filters | 5 | Frontend |
| US-3.1.1 DB query optimization | 8 | Backend |
| US-3.1.2 LLM response caching | 5 | Backend |
| US-3.1.3 Frontend bundle optimization | 5 | Frontend |
| US-3.2.1 Structured logging | 5 | Lead |
| **Sprint Total** | **36** | |

---

### Sprint 7 (Weeks 13–14): Monitoring, Polish, Phase 2 Complete
**Goal:** Full monitoring, UI polish, Phase 2 done.

| Story | Points | Owner |
|---|---|---|
| US-3.2.2 APM & alerting | 5 | Lead |
| US-3.3.1 Error/empty states | 3 | Frontend |
| US-3.3.2 Accessibility | 3 | Frontend |
| **Sprint Total** | **11** | |

**Slack sprint** — use remaining capacity for bug fixes, tech debt, documentation updates.

---

### Sprint 8 (Weeks 15–17): Phase 3 Complete
**Goal:** Performance validated at scale, monitoring deep.

| Story | Points | Owner |
|---|---|---|
| US-3.5.1.1 Load test 50K | 8 | Lead |
| US-3.5.1.2 Data growth test | 5 | Backend |
| US-3.5.2.1 SOC 2 gap assessment | 5 | Lead |
| US-3.5.2.2 AWS migration doc | 5 | Lead |
| US-3.5.2.3 SSO/SAML design | 3 | Lead |
| **Sprint Total** | **26** | |

**Demo:** Load test results presented. SOC 2 gap report delivered. AWS migration path documented.

---

## Technical Spikes & Risk Mitigation

### Spikes (Schedule in Sprint 1)

| Spike | Duration | Owner | Question to Answer |
|---|---|---|---|
| S-1: Indian merchant scraping viability | 1 day | Backend | Can axios+Cheerio extract meaningful content from 80%+ of Indian merchant sites? Test 30 real URLs. |
| S-2: Puppeteer PDF brand rendering | 0.5 day | Backend | Does Puppeteer render teal gradients, Trebuchet MS, Calibri, color chips correctly in PDF? |
| S-3: Anthropic prompt caching behavior | 0.5 day | Lead | Does cache_read_input_tokens appear in response after 2nd call? What's the actual cost reduction? |
| S-4: Supabase RLS performance | 0.5 day | Backend | Does RLS add measurable latency to case list queries at 50K records? |
| S-5: Token budget validation | 0.5 day | Lead | Does system prompt + legal context + merchant data fit within 10,900 input tokens? What's the actual range? |

### Risk Register

| # | Risk | Impact | Probability | Mitigation |
|---|---|---|---|---|
| R-1 | Indian merchant sites block scraping (Cloudflare, 403) | Degraded check accuracy | High | Graceful fallback: "Not verifiable — access restricted." Test on 30 sites in Sprint 1. |
| R-2 | Anthropic rate limit exceeded at 50 concurrent | Checks queue indefinitely | Medium | BullMQ concurrency=50. Spike S-3 validates. Backoff + DLQ in place. |
| R-3 | Legal doc extraction produces garbage text | Citations are meaningless | Medium | Product validates first 10 docs manually. Iterate extraction script. |
| R-4 | Puppeteer crashes in Docker (memory) | PDFs fail | Medium | Limit concurrency to 10. Use `--no-sandbox --disable-gpu` flags. Puppeteer-core with system Chromium. |
| R-5 | LLM output truncates in 2K tokens (JSON mode) | Incomplete findings | Medium | Validate token count on 10 test cases. If tight, increase to 3K tokens (cost impact: ~$30/month). |
| R-6 | Supabase RLS adds >500ms to queries | Case list too slow | Low | Spike S-4. Fallback: application-level `WHERE org_id=X` instead of RLS. |
| R-7 | Sprint 3 overloaded (77 pts vs 60 capacity) | MVP delayed by 1 week | High | Defer performance testing (US-0.8.2) to Sprint 4. Assign Case Detail (US-0.5.4) to 2 engineers. |
| R-8 | First bank customer rejects DDR format | Product-market fit risk | Medium | Soft launch with 1 week of daily feedback. Iterate prompt + PDF template before hard launch. |

---

## Team & Skill Requirements

### Team Composition

| Role | FTE | Responsibility |
|---|---|---|
| **Full-Stack Lead** | 1.0 | Architecture, auth, LLM integration, security, deployment, code review |
| **Backend Engineer (Senior)** | 1.0 | API routes, scraper, document selector, BullMQ, PDF, database |
| **Frontend Engineer** | 1.0 | React UI, all page components, charts, state management |
| **QA Engineer** | 0.5 | Test planning, unit/integration/E2E tests, performance testing |
| **Product Manager** | 0.2 | Spec refinement, legal doc validation, customer demos, feedback |
| **Total** | **3.7 FTE** | |

### Required Skills

| Skill | Who | Level |
|---|---|---|
| Node.js + Express | Lead, Backend | Expert |
| React 18 + Vite | Frontend | Expert |
| PostgreSQL + SQL | Lead, Backend | Advanced |
| Supabase (Auth, Storage, RLS) | Lead | Intermediate |
| Anthropic API + Prompt Engineering | Lead | Advanced |
| BullMQ + Redis | Backend | Intermediate |
| Puppeteer | Backend | Intermediate |
| Docker + docker-compose | All | Intermediate |
| Jest / Vitest | All | Intermediate |
| Railway + Vercel deployment | Lead | Intermediate |

### Onboarding Plan (Day 1–3)

| Day | Activity | Owner |
|---|---|---|
| Day 1 | PRD v2.0 read-through + architecture walkthrough | Product + Lead |
| Day 2 | Local dev setup (docker-compose up) + Supabase/Anthropic sandbox access | Lead |
| Day 3 | Pair programming on US-0.1.1 (repo setup) + first LLM test call | Lead + each engineer |

---

## Infrastructure & DevOps

### Local Development
```
docker-compose up
→ PostgreSQL (localhost:5432)
→ Redis (localhost:6379)
→ Backend (http://localhost:5000)
→ Frontend (http://localhost:3000)
```

### Staging
- Railway: Node.js backend (staging branch auto-deploy)
- Vercel: React frontend (staging branch)
- Supabase: separate staging project
- Redis: Railway add-on

### Production
- Railway: Node.js backend (main branch, manual promote from staging)
- Vercel: React frontend (main branch)
- Supabase: production project (Pro plan, automated daily backups)
- Redis: Railway add-on (or Upstash for persistence)
- Monitoring: Sentry (errors), New Relic (APM)

### Secrets Management
- Railway: environment variables (encrypted at rest)
- Vercel: environment variables (encrypted)
- Rotation: JWT_SECRET every 90 days, Anthropic API key on compromise
- Never logged, never committed, never in frontend bundles

---

## Testing Strategy

### Unit Tests (Jest / Vitest)
- Backend services: auth middleware, RBAC guards, document selector, MCC inference, JSON parser, audit logger
- Frontend components: login form, check matrix, case list, filters
- Coverage target: ≥70% backend, ≥60% frontend

### Integration Tests
- API → Database: CRUD operations on all tables
- API → Anthropic: mock LLM response, verify JSON parsing and storage
- API → BullMQ → Redis: job queued, processed, completed
- Auth flow: login → token → protected route → logout

### End-to-End Tests (Manual in MVP, Playwright in Phase 2)
- Flow 1: Login → Submit URL → View DDR → Export PDF → View in Case History
- Flow 2: Login as Manager → View Case → Override Decision → Check Audit Trail
- Flow 3: Login as Admin → Create User → Assign Role → Verify Access

### Performance Tests (k6)
- 50 concurrent check submissions, 10-minute sustained
- P95 ≤ 15 seconds, success ≥ 99%, CPU < 80%
- Case list query: <1s at 50K records

### Security Tests
- API key not in frontend bundle (grep for `sk-ant`)
- JWT expired → 401 (not 200)
- Cross-org data access → 403 (not 200)
- SQL injection: parameterized queries verified
- Rate limiting: login brute-force blocked after 5 attempts

---

## Cost Model (Post-Launch)

### Monthly Infrastructure (at 15K reports/month)

| Service | Plan | Cost |
|---|---|---|
| Vercel | Pro | $20/month |
| Railway (backend + Redis) | Usage-based | $20–$40/month |
| Supabase (DB + Auth + Storage) | Pro | $25/month |
| Anthropic API (15K reports × 2 calls) | Usage | ~$498/month |
| Sentry | Developer | $0 (free tier) |
| New Relic | Free tier | $0 |
| **Total** | | **~$563–$583/month** |

### Anthropic API Breakdown
- JSON mode: 15K calls × 10,900 input × $3/MTok + 15K × 1,500 output × $15/MTok = $490/month
- Narrative mode: 15K calls (cached) × ~5,000 output × $15/MTok = ~$1,125/month BEFORE caching
- With prompt caching (30–40% reduction): ~$498/month combined
- Target: ≤ $500/month at 15K reports

---

## Go-Live Checklist

### Pre-Launch (Week 5–6)
- [ ] All 16 checks producing correct status labels for 5 test URLs
- [ ] Legal doc citations present in ≥80% of FAIL/CRITICAL FAIL findings
- [ ] PDF renders correctly (brand colours, fonts, chips, layout)
- [ ] API key confirmed server-side only (grep frontend bundle)
- [ ] JWT auth working on all routes
- [ ] Rate limiting active
- [ ] Audit log capturing all actions
- [ ] Database indexes verified (EXPLAIN ANALYZE on key queries)
- [ ] 50-concurrent load test passed (P95 ≤ 15s)
- [ ] Sentry configured and receiving test errors
- [ ] Railway + Vercel + Supabase production environments ready
- [ ] All secrets set (no `.env` files in production)
- [ ] Backup strategy: Supabase daily automated backups enabled

### Soft Launch (Week 6)
- [ ] 1 bank customer onboarded (5 analysts, 1 compliance manager)
- [ ] Customer runs 50 real checks in first week
- [ ] Daily feedback sync with customer
- [ ] Bug triage: P0 fixed same day, P1 within 48 hours
- [ ] Monitor: error rate, latency, API costs

### Hard Launch (Week 7+)
- [ ] Soft launch feedback incorporated
- [ ] No P0 bugs open
- [ ] Customer approves DDR format and accuracy
- [ ] Support escalation path documented
- [ ] Phase 1 sprint planning begins

---

## Post-MVP Roadmap Summary

| Phase | Timeline | Key Deliverables |
|---|---|---|
| **Phase 1** | Weeks 7–10 | Multi-tenancy (RLS), Admin Panel, Dashboard |
| **Phase 2** | Weeks 11–14 | CSV/Excel export, WebSocket, white-label PDF, advanced filters |
| **Phase 3** | Weeks 15–17 | Performance optimization, monitoring, UI polish |
| **Phase 3.5** | Weeks 18–19 | Load testing at 50K, SOC 2 assessment, AWS migration doc, SSO design |
| **Phase 4** (future) | TBD | Ongoing EDD module, advanced analytics, on-premise deployment |

---

## Grand Total

| Phase | Stories | Points | Weeks |
|---|---|---|---|
| MVP | 32 | 196 | 6 |
| Phase 1 | 7 | 49 | 4 |
| Phase 2 | 6 | 36 | 4 |
| Phase 3 | 7 | 34 | 3 |
| Phase 3.5 | 5 | 26 | 2 |
| **Total** | **57 stories** | **341 points** | **19 weeks** |

---

*Implementation Plan — DS Authenticate Product Team · March 2026*
