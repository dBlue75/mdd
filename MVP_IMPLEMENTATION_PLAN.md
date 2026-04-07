# DS Authenticate — MVP Implementation Plan

**Version:** 1.0
**Date:** March 2026
**Timeline:** 6 weeks (March 31 — May 12, 2026)
**Team Size:** 3 engineers (1 Full-Stack Lead, 2 Senior Engineers) + 1 QA
**Deployment:** Single-tenant SaaS on Vercel (frontend) + Railway (backend) + Supabase (database)

---

## Executive Summary

The MVP is a **single-tenant, feature-complete merchant EDD platform** that validates product-market fit with an early bank customer. It includes all 16-point compliance checks, legal document injection with statutory citation, PDF generation, and a case history audit trail. The MVP does **not** include multi-tenancy, the Admin panel, the Dashboard, or Ongoing EDD — these are Phase 1+ features.

**Key deliverables:**
- Authenticated web UI (React + Vite on Vercel)
- REST API (Node.js + Express on Railway)
- PostgreSQL database (Supabase) with audit trail
- 16-point EDD engine (Claude Sonnet 4.6 with legal context injection)
- PDF generation (Puppeteer)
- Case history (searchable, filterable)
- Deployed, production-ready, with monitoring

**Success criteria:**
- Report generation P95 latency ≤ 15 seconds
- >99% successful check completion rate
- Zero data leakage between logical tenants (prep for Phase 1 multi-tenancy)
- All 16 checks functioning with legal doc citations
- Audit trail capturing all analyst actions

---

## Phase Structure

### MVP: Weeks 1–6 (March 31 — May 12)
**Gate:** Working end-to-end system deployed to production with 1 customer in soft launch

---

## Detailed Work Breakdown

### Epic 1: Project Setup & Infrastructure (Weeks 1–2)

**Purpose:** Establish development environments, repositories, CI/CD baseline, monitoring, and secrets management. De-risk third-party integrations (Anthropic, Supabase, Railway).

#### US-1.1: Repository Setup & Local Dev Environment
**Estimate:** 3 points / 1 day
**Acceptance Criteria:**
- GitHub repo created (or existing repo organized) with structure:
  ```
  ds-authenticate/
  ├── frontend/          # React+Vite
  ├── backend/           # Node+Express
  ├── docs/              # README, deployment guides
  ├── data/              # Legal docs (.txt), MCC xlsx
  └── docker-compose.yml # Local dev
  ```
- `.gitignore` excludes: `.env`, `node_modules/`, `.vscode/settings.json`, 74 legal PDFs (commit only .txt versions)
- README.md covers: Project overview, stack, local setup, Supabase/Anthropic API keys needed
- All developers can run `docker-compose up` and have a working local environment within 10 minutes

**Dependencies:**
- Docker Desktop installed on all dev machines
- GitHub repo access

---

#### US-1.2: Anthropic API Integration & Prompt Caching Setup
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Anthropic API key provisioned and stored in Railway secrets (not git)
- Test script validates API connectivity and token counting
- Prompt caching configured: 1-hour TTL for system prompt + legal context block
- First LLM call completes successfully; cost and token usage logged
- System prompt v1.0 (from Master Prompt document) loaded and tested in isolation

**Dependencies:**
- Anthropic API account & billing enabled
- Master prompt document finalized (already done: Master Generation Prompt v1.0 in Notion)

**Notes:**
- Token counting is critical for cost modeling (Section 16 of PRD). Use Anthropic's tokenizer to validate that a full legal context block + merchant HTML + system prompt stays within budget (~10,900 input tokens target).

---

#### US-1.3: Supabase Project Setup & Schema Creation
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Supabase project created and configured (Pro plan)
- PostgreSQL schema migrated: tables `organisations`, `users`, `cases`, `mcc_codes`, `legal_documents`, `audit_log` (per architecture ERD)
- Primary indexes created: `org_id`, `domain`, `created_at`, `status`, `overall_risk`
- GIN index on `docs_referenced` array
- Full-text search index on `merchant_name` and `domain`
- Row-level security policies drafted (for Phase 1 multi-tenancy; not enforced in MVP)
- Auth provider configured (email/password)
- Initial user created (test analyst, compliance manager, admin)
- Backup & restore procedure documented

**Dependencies:**
- Supabase account created
- Database migration tool chosen (e.g., Flyway, Liquibase, or manual SQL)

**Notes:**
- Keep schema design clean & extensible. Multi-tenancy (org_id) is baked in structurally, even if not enforced in MVP. This ensures Phase 1 is a policy/UI change, not a schema refactor.
- Permanent data retention: no TTL, no archival. Design for unbounded growth (~180K rows/year in `cases` table).

---

#### US-1.4: Legal Documents Processing & Loading
**Estimate:** 13 points / 5 days
**Acceptance Criteria:**
- All 74 PDF legal documents (~/data/MMDD Legal Docs/) converted to clean .txt files
  - Each .txt contains: document title, relevant sections, no images/formatting junk
  - Total size: ~2–5MB (vs. original ~74MB)
- `.txt` files organized by category (14 categories: Criminal Law, Consumer Protection, etc.)
- PostgreSQL `legal_documents` table seeded with:
  - doc_id, title, category, business_domains (ARRAY), relevant_checks (ARRAY), risk_weight, content (JSONB or TEXT)
- Document selector query finalized:
  ```sql
  SELECT * FROM legal_documents
  WHERE business_domains && ARRAY['retail', 'ecommerce']
  ORDER BY risk_weight DESC
  LIMIT 6
  ```
- Documentation: which doc is used for which check (mapping table)

**Dependencies:**
- 74 legal PDFs available and accessible
- Team member with compliance/legal knowledge to validate category mappings

**Notes:**
- This is high-effort upfront but pays dividends in statutory citation quality. Invest time here.
- Create a mapping document: MCC code → business domains → relevant legal docs. This is the document selector's lookup table.

---

#### US-1.5: MCC Taxonomy Import & Lookup API
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- MCC_Complete_List_India_Restrictions.xlsx parsed and imported into `mcc_codes` PostgreSQL table
- Test endpoint `/api/mcc/lookup?q=5411` returns top 3 matching MCCs with code, description, risk_flags
- Rate limiting on `/api/mcc/lookup` (e.g., 100 req/min per IP)
- Seeded `mcc_codes` table with indexes on `code` and `description`

**Dependencies:**
- MCC xlsx file available and up-to-date

---

#### US-1.6: Secret Management & Environment Variables
**Estimate:** 3 points / 1 day
**Acceptance Criteria:**
- `.env.example` created (lists all required variables without values)
- `.env` (real) in `.gitignore` and never committed
- Railway secrets configured: ANTHROPIC_API_KEY, SUPABASE_URL, SUPABASE_KEY, JWT_SECRET, REDIS_URL
- Vercel environment variables configured: REACT_APP_API_BASE_URL (backend URL)
- Local docker-compose.yml reads from `.env`
- Documentation: how to set up `.env` for local dev, how to update secrets in Railway

**Dependencies:**
- Railway & Vercel accounts created

---

### Epic 2: Authentication & User Management (Weeks 1–2, parallel with Epic 1)

**Purpose:** Secure login, session management, role-based access control (RBAC).

#### US-2.1: Supabase Auth Integration (Frontend)
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Login page (React component):
  - Email + password inputs
  - "Sign In" button
  - Error messages (invalid credentials, server error)
  - "Forgot Password?" link (email OTP recovery)
- Session token stored in localStorage (will be moved to httpOnly cookie in Phase 1)
- Protected routes: any unauthenticated request redirects to `/login`
- Auth context provider wraps the app (React Context or Zustand for state)
- Logout button on every page
- Password reset flow works end-to-end

**Dependencies:**
- Supabase Auth configured (from US-1.3)

---

#### US-2.2: Supabase Auth Integration (Backend)
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Verify JWT token middleware on all protected routes (Node.js + Express)
- `/api/auth/login` endpoint: accepts email + password, returns JWT + user info
- `/api/auth/logout` endpoint: revokes token (optional for MVP)
- `/api/auth/me` endpoint: returns authenticated user's data
- Session timeout: 30 minutes idle → automatic logout
- All API responses include `user.role` and `user.org_id` (hardcoded to 1 org in MVP; dynamic in Phase 1)

---

#### US-2.3: RBAC Enforcement (Backend)
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Three roles defined: Analyst, ComplianceManager, Admin
- Role-based middleware: `requireRole(['Analyst', 'ComplianceManager'])` guard on routes
- Analyst routes: POST `/api/checks`, GET `/api/cases`, GET `/api/cases/:caseId`
- Compliance Manager routes: ^+ POST `/api/cases/:caseId/decision`, POST `/api/cases/:caseId/annotation`
- Admin routes: ^+ POST `/api/users`, DELETE `/api/users/:id`, GET `/api/audit-log`
- All routes return 403 if user lacks required role
- Documentation: RBAC matrix (role → allowed endpoints)

---

#### US-2.4: Test Users & Seeding
**Estimate:** 2 points / 0.5 days
**Acceptance Criteria:**
- Seed script creates 5 test users in Supabase Auth:
  - analyst@test.local (password: test123)
  - manager@test.local (password: test123)
  - admin@test.local (password: test123)
- All test users have verified email (bypass OTP in dev)
- Seed script is idempotent and documented

---

### Epic 3: LLM Engine & 16-Point Framework (Weeks 2–4)

**Purpose:** Claude Sonnet integration, 16-point check implementation, JSON/Narrative mode prompts, legal context injection.

#### US-3.1: System Prompt Development (16-Point Framework)
**Estimate:** 13 points / 5 days
**Owner:** Product + 1 Senior Engineer
**Acceptance Criteria:**
- System prompt v1.0 finalized (from Master Generation Prompt in Notion) covering:
  - Domain A: 8 checks (A.1 URL Redirection, A.2 Banned Content, ..., A.8 Industry Licence)
  - Domain B: 5 checks (B.1 Reviews, B.2 Traffic, B.3 Website Compliance, B.4 Negative Info, B.5 IP Verification)
  - Domain C: 3 checks (C.1 Domain Age, C.2 Stock Images, C.3 Indian Address)
  - Output schema: merchantName, domain, summary, overallRisk (LOW/MEDIUM-LOW/MEDIUM/HIGH/CRITICAL), suggested_disposition (APPROVE/APPROVE WITH CONDITIONS/DECLINE), checks (object with 16 keys), keyFlags, conditions
- Legal context injection rules: every FAIL/CRITICAL FAIL must cite injected statutory text; CAUTION may cite; INFO is advisory
- Temperature set to 0 (deterministic)
- Max tokens: 2,000 for JSON mode, 5,000/7,000 for Narrative mode
- Test cases prepared: 5 merchant URLs covering:
  - Legitimate e-commerce site (expect APPROVE)
  - High-risk: banned category (expect DECLINE)
  - Medium-risk: missing compliance fields (expect APPROVE WITH CONDITIONS)
  - Edge case: JavaScript-heavy site (scraper fails gracefully)
  - Edge case: domain under 1 year old (expect CAUTION on C.1)

**Dependencies:**
- Master Generation Prompt finalized (done)
- Understanding of 16-point framework (done via PRD)

**Notes:**
- This is the heart of the product. Allocate senior engineer for quality. Test extensively before shipping.

---

#### US-3.2: JSON Mode Prompt & API Implementation
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Backend route: `POST /api/checks`
  - Input: `{ domain: "example.com", scraped_content?: "...", mcc_inferred?: "5411" }`
  - Output: Structured JSON (per schema in US-3.1)
  - Calls Anthropic API with system prompt + legal context block (selected via document selector)
  - Caches system prompt + legal context (1-hour TTL per category)
  - On success: returns JSON + stores raw response in audit log
  - On failure (API timeout, invalid JSON, parse error): returns 500 with error message
- Request queuing: uses BullMQ (from Epic 7) to handle spikes
- Retry logic: 2 retries with exponential backoff (1s, 3s)
- Logging: all LLM inputs/outputs (excluding sensitive merchant data) logged for debugging
- Cost tracking: input tokens, output tokens, cache hits logged per request

**Dependencies:**
- System prompt finalized (US-3.1)
- BullMQ setup (Epic 7)
- Legal docs loaded (US-1.4)

---

#### US-3.3: Narrative Mode Prompt & PDF Generation
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Narrative mode system prompt generated from system prompt v1.0, expanded for full DDR generation (5,000 primary / 7,000 fallback tokens)
- Async route: `POST /api/cases/:caseId/generate-pdf`
  - Triggers async job (via BullMQ) to call LLM in Narrative mode
  - Returns 202 Accepted with job_id
  - Frontend polls or listens for WebSocket notification when PDF is ready
- PDF generation via Puppeteer:
  - HTML template renders the full DDR (8 sections: header, KPI strip, exec summary, key signals, check matrix, conditions, disclaimer, audit footer)
  - CSS applies DS Authenticate brand system (teal #028090, mint #00A896, cream #F5F5F5, Trebuchet MS headings, Calibri body)
  - Puppeteer renders HTML → PDF → stored in Supabase Storage
- Signed URL generated (1-hour expiry) and stored in cases table
- PDF filename: `DDR_[MerchantName]_[YYYYMMDD]_[CaseID].pdf`

**Dependencies:**
- System prompt finalized (US-3.1)
- Puppeteer tested locally
- Supabase Storage configured
- HTML template design (can reuse from ds-authenticate-ddr.jsx prototype)

---

#### US-3.4: Web Scraper (axios + Cheerio)
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Backend service: `scraper.js` (Node.js)
  - Input: merchant URL
  - Output: `{ title, meta_description, text (first 5000 chars), product_names[], prices[], footer_content, policy_links[] }`
  - HTTP client: axios (2-second timeout)
  - HTML parser: Cheerio
  - User-Agent set to legitimate browser string (prevent bot detection)
  - Graceful failure: if domain blocks scraping (403, robots.txt, Cloudflare), return `{ scraped: false, reason: "access_restricted" }`
  - Extracted content compressed to ~2,000 tokens before LLM injection
- Route: `POST /api/scrape?url=...` (for testing; not exposed to frontend in prod)
- Tested on 20 real Indian merchant sites (retail, saas, fintech, marketplace)

**Dependencies:**
- None (axios + Cheerio are npm packages)

---

#### US-3.5: MCC Inference (via Lookup API)
**Estimate:** 3 points / 1 day
**Acceptance Criteria:**
- Backend infers MCC from merchant domain + scraped content
- Query logic: `/api/mcc/lookup?q=<inferred_business_type>` returns top 3 MCCs
- Example: "online electronics retailer" → top 3: 5942 (Books, Periodicals, and Newspapers), 5311 (Department Stores), 5399 (General Merchandise)
- Inferred MCC passed to LLM as context (used in Check A.4: MCC Alignment)

**Dependencies:**
- MCC table seeded (US-1.5)

---

### Epic 4: Frontend — Merchant Check Interface (Weeks 3–4)

**Purpose:** Build the primary user interface for submitting URLs and viewing results.

#### US-4.1: Layout & Navigation
**Estimate:** 3 points / 1 day
**Acceptance Criteria:**
- React layout component:
  - Header: DS Authenticate logo, user name, logout button
  - Sidebar: Navigation (Home, Check, Cases, Settings)
  - Main content area
- Responsive grid layout (desktop-first, per PRD spec)
- Color scheme: DS Authenticate brand tokens (teal #028090, mint #00A896, cream #F5F5F5)
- Fonts: Trebuchet MS headings, Calibri body

**Dependencies:**
- Figma design or wireframe (if available; otherwise, code to the PRD layout)

---

#### US-4.2: URL Check Page
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Page component: `/check`
- Form:
  - Text input: "Merchant Domain" (validates URL format)
  - Button: "Run Check"
  - Error state: invalid URL → error message, no API call
- Loading state:
  - Rotating spinner
  - Status messages: "Scraping website...", "Analyzing merchant...", "Generating report..." (animation)
  - Estimated time: ~10–15 seconds
- Success state:
  - Full DDR rendered inline:
    - KPI strip (risk level, disposition, key flags)
    - Executive Summary (2–3 sentences)
    - Key Signals (bulleted list)
    - 16-Point Check Matrix (16 rows: Check ID, Name, Status chip (PASS/CAUTION/FAIL/CRITICAL FAIL), Finding)
    - Conditions (bulleted list)
  - "Export PDF" button → triggers async PDF generation
  - "Save to Case History" button → manually saves (or auto-saved on submit?)
- Error state:
  - API timeout → "Request took too long. Please try again."
  - JSON parse error → "Report generation failed. Please contact support."
  - Retry button
- Duplicate URL check:
  - If URL exists in case history, show confirmation dialog: "This merchant was last checked on [date]. Run a fresh check?"
  - User must confirm to proceed (no hard block)

**Dependencies:**
- Backend `/api/checks` endpoint (US-3.2)
- Frontend state management (React Context or Zustand)

**Notes:**
- Reuse React components from existing `ds-authenticate-ddr.jsx` prototype where possible.

---

#### US-4.3: Case History Page
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Page component: `/cases`
- Table with columns:
  - Case ID
  - Merchant Name
  - Domain
  - Risk Level (color chip: green/yellow/red/darkred/black for LOW/MEDIUM-LOW/MEDIUM/HIGH/CRITICAL)
  - Suggested Disposition (chip: green "APPROVE", yellow "APPROVE WITH CONDITIONS", red "DECLINE")
  - Analyst Name
  - Date/Time
  - PDF Link (download icon)
- Pagination: 25 per page
- Search: by merchant name or domain (text input, live search)
- Filters: risk level, disposition, date range (sidebar or modal)
- Sort: Date (default desc), Risk Level, Disposition
- Row click → navigates to Case Detail page

**Dependencies:**
- Backend route: `GET /api/cases` (with pagination, search, filter params)

---

#### US-4.4: Case Detail Page
**Estimate:** 13 points / 5 days
**Acceptance Criteria:**
- Page component: `/cases/:caseId`
- Read-only render of full case:
  - Header: Case ID, DDR Reference, Merchant Name, Domain, Date, Analyst Name, Org
  - Suggested Disposition: risk level + disposition (AI recommendation)
  - Final Decision: analyst-editable field (dropdown or text area) + justification (for audit trail)
  - 16-Point Check Matrix: all 16 checks in A.1–C.3 order, status chip + finding
  - Legal References: list of 74 legal docs referenced in this report
  - Full DDR: collapsible section with narrative text
  - PDF Download: signed URL link (1-hour expiry)
  - Audit Trail: chronological log of all actions (submission, decision change, PDF generation, etc.)
  - Compliance Manager Notes: annotation field (editable by Manager/Admin only)
- Final Decision flow:
  - Analyst submits URL → check runs → DDR appears
  - Analyst records Final Decision (dropdown: APPROVE / DECLINE / APPROVE WITH CONDITIONS) + optional reason
  - Button: "Confirm Final Decision"
  - Once confirmed, shows lock icon and timestamp (cannot change)
- If Compliance Manager views the same case:
  - Can override Final Decision
  - Reason for override recorded in audit log

**Dependencies:**
- Backend routes: `GET /api/cases/:caseId`, `POST /api/cases/:caseId/decision`, `POST /api/cases/:caseId/annotation`

---

### Epic 5: Backend API & Case Persistence (Weeks 3–4, parallel with Epic 4)

**Purpose:** Build API routes, database persistence, audit logging.

#### US-5.1: Case CRUD API
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Route: `POST /api/checks`
  - Input: `{ domain: "example.com" }`
  - Output: `{ caseId: "case_...", status: "PENDING" }`
  - Creates case record in DB with status = PENDING
  - Queues job in BullMQ for async processing
- Route: `GET /api/cases`
  - Query params: `page`, `limit`, `search` (merchant_name or domain), `risk_level`, `disposition`, `date_range_start`, `date_range_end`, `sort_by` (date|risk|disposition)
  - Output: paginated list of cases with columns per US-4.3
- Route: `GET /api/cases/:caseId`
  - Output: full case record including raw LLM result (JSON)
- Route: `PATCH /api/cases/:caseId`
  - Update case status (PENDING → COMPLETED)
  - Triggered by async LLM job completion
- Route: `POST /api/cases/:caseId/decision`
  - Input: `{ final_decision: "APPROVE | DECLINE | APPROVE_WITH_CONDITIONS", reason: "..." }`
  - Output: updated case
  - Logged in audit_log with user_id, timestamp, old_value, new_value

**Dependencies:**
- Supabase database schema (US-1.3)

---

#### US-5.2: Audit Logging
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Every action creates an audit_log entry:
  - action (CREATE_CASE, SUBMIT_CHECK, SET_FINAL_DECISION, ADD_ANNOTATION, etc.)
  - user_id
  - case_id (if applicable)
  - old_value (if update)
  - new_value (if update)
  - timestamp
  - ip_address (for security)
- Middleware: auto-logs all POST/PATCH/DELETE requests
- Route: `GET /api/audit-log` (Admin only)
  - Query params: case_id, user_id, action, date_range
  - Output: paginated log entries

**Dependencies:**
- Supabase audit_log table schema

---

#### US-5.3: PDF URL & Signed Links
**Estimate:** 3 points / 1 day
**Acceptance Criteria:**
- PDF stored in Supabase Storage: `/pdfs/[org_id]/DDR_[merchant_name]_[date]_[case_id].pdf`
- Signed URL generated (1-hour expiry) on case detail view
- Route: `GET /api/cases/:caseId/pdf-url` returns `{ url: "https://..." }`
- PDF link expires after 1 hour; refreshed on subsequent page load

**Dependencies:**
- Supabase Storage configured

---

### Epic 6: Job Queue & Async Processing (Weeks 2–3)

**Purpose:** Decouple report generation from HTTP request/response cycle using BullMQ + Redis.

#### US-6.1: BullMQ & Redis Setup
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Redis instance (local Docker for dev, Railway add-on for prod)
- BullMQ queue created: `eddChecks`
- Concurrency limit: 50 (enforced via BullMQ `concurrency` option)
- Queue options: retries (2), backoff (exponential)
- Dead Letter Queue: failed jobs logged to audit_log with error details
- Redis connection pooling configured

**Dependencies:**
- Redis Docker image configured in docker-compose.yml
- Railway Redis add-on provisioned

---

#### US-6.2: LLM Check Job Handler
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Job handler: `handlers/eddCheckJob.js`
  - Input: `{ caseId, domain, scrapedContent, mccInferred }`
  - Steps:
    1. Fetch case record
    2. Select legal docs (via document selector)
    3. Call Anthropic LLM (JSON mode) with legal context
    4. Parse JSON response
    5. Store result in case.full_result_json
    6. Update case.status = "COMPLETED"
    7. Update case.overall_risk, case.suggested_disposition
    8. Log to audit_log: "COMPLETED_CHECK"
  - Error handling:
    - API failure: retry with backoff
    - JSON parse error: store error, set status = "FAILED", log error
    - Rate limit (429): retry with exponential backoff
- Queue event listeners: on job completion, emit WebSocket notification (or REST poll fallback)

**Dependencies:**
- BullMQ & Redis setup (US-6.1)
- LLM engine (Epic 3)

---

#### US-6.3: PDF Generation Job Handler
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Job handler: `handlers/pdfGenerationJob.js`
  - Input: `{ caseId }`
  - Steps:
    1. Fetch case record + full_result_json
    2. Render HTML template (DDR format)
    3. Call Puppeteer to convert HTML → PDF
    4. Upload PDF to Supabase Storage
    5. Update case.pdf_url (signed URL)
    6. Update case.pdf_generated_at = now()
    7. Log to audit_log: "PDF_GENERATED"
  - Error handling: on failure, log error but don't fail case (PDF generation is optional)
- Queue event listeners: emit WebSocket notification when PDF ready

**Dependencies:**
- BullMQ & Redis setup (US-6.1)
- PDF generation logic (US-3.3)

---

### Epic 7: Testing, Performance, Deployment (Weeks 5–6)

**Purpose:** Validate functionality, performance, security; prepare for production launch.

#### US-7.1: Unit & Integration Tests
**Estimate:** 13 points / 5 days
**Acceptance Criteria:**
- Test framework: Jest (Node.js backend), Vitest (React frontend)
- Backend test coverage:
  - Auth middleware (valid token, expired token, missing token → 401)
  - RBAC enforcement (analyst can't access admin routes)
  - LLM call (mock Anthropic API; validate request format, response parsing)
  - Document selector (verify correct docs loaded for MCC)
  - Database queries (CRUD operations, filters)
  - Audit logging (every action logged correctly)
- Frontend test coverage:
  - Login form validation (empty email → error, invalid URL → error)
  - Case detail render (all 16 checks display correctly)
  - Case history search & filter
- Integration tests:
  - End-to-end: submit URL → LLM call → case persisted → PDFgenerated
  - Mock Anthropic API responses
- Test data: 5 seed cases with known expected outputs

**Dependencies:**
- Jest/Vitest configured
- Test data prepared

---

#### US-7.2: Performance Testing
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Load test: 50 concurrent check submissions
  - Target: P95 latency ≤ 15 seconds
  - Success rate ≥ 99%
  - CPU usage < 80%, memory < 2GB
- Tool: Apache JMeter or k6
- Test scenarios:
  - Ramp-up: 0 → 50 users over 5 minutes
  - Sustained: 50 users for 10 minutes
  - Ramp-down: 50 → 0 users
- Logging: latency, errors, resource usage by endpoint
- Bottleneck identification: where is the slowdown? (LLM API, Puppeteer, database?)

**Dependencies:**
- Staging environment mirroring production

---

#### US-7.3: Security Audit
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- Checklist:
  - [ ] API key stored server-side only (not in JS bundles)
  - [ ] JWT tokens validated on every request
  - [ ] HTTPS enforced (Vercel + Railway default)
  - [ ] SQL injection prevention (parameterized queries)
  - [ ] CORS configured correctly (allow only frontend domain)
  - [ ] Rate limiting on sensitive endpoints (login: 5/min; check: 100/day per user)
  - [ ] Audit log tamper-proof (append-only, no deletion)
  - [ ] Secrets never logged (sanitize sensitive data before logging)
- Manual pen testing: attempt to:
  - Access another user's cases (org_id isolation)
  - Elevate role from Analyst → Admin (should fail)
  - Re-submit expired JWT token (should fail)
  - Query audit log as Analyst (should get 403)

**Dependencies:**
- Security mindset from team

---

#### US-7.4: Deployment & Go-Live
**Estimate:** 8 points / 3 days
**Acceptance Criteria:**
- Staging environment fully functional & mirrors production
- Production checklist:
  - [ ] All environment variables set in Railway, Vercel, Supabase
  - [ ] Monitoring configured: error tracking (Sentry), APM (New Relic or similar), logging (CloudWatch)
  - [ ] Backup strategy: automated daily backups of PostgreSQL (Supabase handles this)
  - [ ] Rollback plan: if critical bug post-launch, how do we revert?
  - [ ] Support escalation path: who owns prod incidents? On-call rotation? Pagerduty?
  - [ ] Documentation: runbooks for common issues (API key rotation, user reset, case data export)
- Soft launch: deploy to 1 trusted customer, monitor for 1 week
- Hard launch: public availability

**Dependencies:**
- All prior epics complete

---

#### US-7.5: MVP Documentation & Handoff
**Estimate:** 5 points / 2 days
**Acceptance Criteria:**
- README.md: project overview, tech stack, local setup
- Architecture Decision Record (ADR): why single-tenant MVP? Why Claude Sonnet? Why BullMQ?
- API documentation: OpenAPI/Swagger spec for all routes
- Database schema documentation: ERD + column definitions
- Deployment guide: step-by-step to deploy to Railway + Vercel + Supabase
- Troubleshooting guide: common errors & fixes
- PRD → Product team review: gather feedback for Phase 1

---

## Sprint Breakdown

### Sprint 1–2 (Weeks 1–2): Foundation
**Goal:** Local dev environment working, third-party APIs integrated, schema in place.

**Committed Stories:**
- US-1.1: Repository & local dev (3 pts)
- US-1.2: Anthropic API (5 pts)
- US-1.3: Supabase schema (8 pts)
- US-1.4: Legal docs processing (13 pts)
- US-1.5: MCC import (5 pts)
- US-1.6: Secrets (3 pts)
- US-2.1: Auth frontend (5 pts)
- US-2.2: Auth backend (5 pts)
- US-3.1: System prompt (13 pts)

**Total:** 60 points (assumes 2-week sprint capacity of 30 pts/engineer × 2 engineers = 60 pts available)

**Risks:**
- Legal doc extraction takes longer than expected → mitigate: assign 1.5 engineers full-time to US-1.4
- Supabase setup complexity → mitigate: pre-create project in week 0

---

### Sprint 3–4 (Weeks 3–4): Core Features
**Goal:** LLM engine complete, primary UI done, case persistence working.

**Committed Stories:**
- US-2.3: RBAC (5 pts)
- US-2.4: Test users (2 pts)
- US-3.2: JSON mode (8 pts)
- US-3.3: Narrative mode & PDF (8 pts)
- US-3.4: Scraper (5 pts)
- US-3.5: MCC inference (3 pts)
- US-4.1: Layout (3 pts)
- US-4.2: Check page (8 pts)
- US-4.3: Case history (8 pts)
- US-5.1: Case CRUD (8 pts)
- US-5.2: Audit logging (5 pts)
- US-6.1: BullMQ & Redis (5 pts)
- US-6.2: LLM job handler (8 pts)

**Total:** 95 points (sprint capacity ~60 pts, but this is critical path; may require 3 engineers or 1.5× capacity)

**Risks:**
- Frontend rendering of 16-check matrix bugs out → mitigate: demo daily
- LLM output parsing fails → mitigate: unit test edge cases (truncation, malformed JSON)

---

### Sprint 5–6 (Weeks 5–6): Polish & Launch
**Goal:** Tests pass, performance good, go-live ready.

**Committed Stories:**
- US-4.4: Case detail (13 pts)
- US-5.3: PDF URLs (3 pts)
- US-6.3: PDF job handler (5 pts)
- US-7.1: Unit & integration tests (13 pts)
- US-7.2: Performance testing (8 pts)
- US-7.3: Security audit (5 pts)
- US-7.4: Deployment & go-live (8 pts)
- US-7.5: Documentation (5 pts)

**Total:** 60 points

**Risks:**
- Performance test reveals bottleneck → mitigate: have optimization reserve (caching, indexing)
- Security audit finds RLS policy bug → mitigate: Postgres expert on team

---

## Team & Roles

| Role | Responsibility | Estimated FTE |
|---|---|---|
| **Full-Stack Lead (Senior Engineer)** | Architecture, auth, LLM integration, security, deployment | 1.0 |
| **Backend Engineer (Senior)** | API routes, database, job queue, performance | 1.0 |
| **Frontend Engineer** | React UI, case detail, case history, auth UI | 0.8 |
| **QA / Test Engineer** | Test planning, unit/integration/E2E tests, perf testing, launch readiness | 0.5 |
| **Product Manager** (part-time) | Spec refinement, demos, customer sync | 0.2 |

**Total:** ~3.5 FTE

**Skill Requirements:**
- Node.js + Express
- React 18 + Vite
- PostgreSQL + Supabase
- Anthropic API
- BullMQ + Redis
- Puppeteer
- Jest / Vitest
- Docker & deployment

**Onboarding Plan:**
- Day 1: PRD review + architecture walkthrough (Full-Stack Lead)
- Day 2: Local dev setup (docker-compose up) + Supabase/Anthropic sandbox (each engineer)
- Day 3–5: Pair programming on US-1.1–1.3 (Full-Stack Lead + each engineer)

---

## Infrastructure & Deployment

### Local Development
```bash
docker-compose up
# Starts PostgreSQL, Redis, backend (Node), frontend (Vite dev server)
# App accessible at http://localhost:3000 (frontend), http://localhost:5000 (backend)
```

### Staging Environment
- Railway: Node.js backend container (mirrored prod config)
- Vercel: React frontend (staging branch)
- Supabase: separate project (database snapshot from prod, or isolated schema)
- Manual QA + E2E tests before prod deploy

### Production Environment
- **Frontend:** Vercel (CDN-backed, automatic HTTPS, preview deploys)
- **Backend:** Railway container (1 instance, auto-scaling if needed later)
- **Database:** Supabase PostgreSQL (Pro plan, automated backups)
- **Storage:** Supabase Storage (S3-compatible, signed URLs for PDFs)
- **Secrets:** Railway env vars (ANTHROPIC_API_KEY, SUPABASE_KEY, JWT_SECRET)
- **Monitoring:** Sentry (error tracking), New Relic (APM), CloudWatch (logs)

### CI/CD Pipeline (Manual for MVP)
```
1. Engineer pushes to main branch
2. GitHub Actions runs:
   - npm run lint
   - npm run test
   - npm run build
3. If all pass:
   - Deploy frontend to Vercel staging
   - Deploy backend to Railway staging
4. QA runs smoke tests on staging
5. Engineer manually promotes staging → prod (one-click)
```

---

## Risk Register & Mitigation

| Risk | Impact | Probability | Mitigation |
|---|---|---|---|
| Anthropic API rate limit exceeded | MVP halted; customers blocked | Medium | Spike week 2 to load-test; implement queue concurrency limit (50) |
| Puppeteer PDF rendering fails | Reports can't be generated | Medium | Spike week 3; test on 10 real merchant sites; use Playwright fallback if needed |
| Legal doc extraction low quality | LLM citations are vague | High | Assign product person to manually validate first 5 docs; create mapping table |
| Supabase RLS policies don't isolate org_id | Data leakage risk | Low | Spike week 1; write pentest script; manual audit before launch |
| LLM output truncates in 2K tokens | Findings incomplete | Medium | Estimate token count upfront; implement fallback mode (7K tokens) |
| PostgreSQL schema doesn't support Phase 1 multi-tenancy | Refactor needed post-MVP | Low | Design with org_id baked in; RLS policies drafted but not enforced |

---

## Success Metrics

### Functional
- [ ] All 16 checks execute without error
- [ ] Legally cited findings (≥80% of FAIL/CRITICAL FAIL decisions cite injected docs)
- [ ] P95 report generation latency ≤ 15 seconds
- [ ] >99% successful check completion rate
- [ ] PDF generated for ≥99% of completed checks
- [ ] Case history search/filter responds < 1 second

### User Experience
- [ ] First-time user (analyst) can submit check within 2 minutes of login
- [ ] DDR is readable & action-able (Compliance Manager can make decision from it)
- [ ] No confusing error states

### Business
- [ ] 1 customer in soft launch, positive feedback
- [ ] <5 bug reports in first week
- [ ] <2 hours of daily support needed to keep customer happy

---

## Phase 1 Priorities (Post-MVP)

Once MVP launches, Phase 1 will focus on:
1. **Multi-tenancy** (org_id enforcement, data isolation verification)
2. **Admin Panel** (user management, API key rotation, usage monitoring)
3. **Dashboard** (KPI cards, volume trends, per-analyst throughput)
4. **Advanced Features** (CSV export, case filtering by date range, annotation/notes)

Phase 1 timeline: 4 weeks (parallel with MVP stability & customer onboarding).

---

*Implementation Plan — DS Authenticate Product Team · March 2026*
