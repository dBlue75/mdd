# DS Authenticate — Implementation Plan Master Prompt

**Version:** 1.0
**Date:** March 2026
**Purpose:** Generate a complete, phased implementation plan for the DS Authenticate Merchant EDD Platform that can be executed using Claude Code and team engineering effort.

---

## CONTEXT SYNTHESIS

You are architecting the implementation of **DS Authenticate**, a full-stack web platform for merchant Enhanced Due Diligence (EDD) compliance checks. The platform will be built according to the PRD (Merchant EDD Platform PRD v2.0) and the Technical Architecture document (MDD Architecture).

### Core Parameters
- **Monthly Scale:** 15,000 reports/month (~500/day, ~21/hour peak)
- **User Base:** 30 total platform users max (Analysts, Compliance Managers, Admins)
- **Core Output:** Automated DDR generation for Indian acquiring banks/PAs
- **Technology Stack:**
  - Frontend: React 18 + Vite + Vercel
  - Backend: Node.js 20 + Express + Railway
  - Database: PostgreSQL (Supabase)
  - LLM: Claude Sonnet 4.6 + prompt caching
  - Job Queue: BullMQ + Redis
  - Scraping: axios + Cheerio
  - PDF: Puppeteer
  - Auth: Supabase Auth

### Key Architectural Decisions (Non-Negotiable)
1. **16-point compliance framework** (Domain A: 8 checks, Domain B: 5 checks, Domain C: 3 checks)
2. **No Trust Score** — platform generates only "suggested disposition" (APPROVE / APPROVE WITH CONDITIONS / DECLINE)
3. **Two-mode LLM architecture:**
   - JSON Mode (API flow, 2,000 max tokens)
   - Narrative Mode (PDF generation, 5,000/7,000 tokens)
4. **Multi-tenant SaaS** with org_id row-level security (each bank sees only its own cases)
5. **Legal document injection** — 74 regulatory docs cached at runtime, selected by business type
6. **Permanent data retention** — no TTL, all cases kept forever for audit trail
7. **RBAC:** Analysts can record own Final Decision but cannot override one set by Compliance Manager
8. **Scraper pattern:** httpx + BeautifulSoup4 for lightweight, no-third-party-data extraction

### Existing Assets
- **React prototype:** `/projectMerchantEdd/code/ds-authenticate-ddr.jsx` — DDR UI with brand tokens, TrustGauge component, 16-point matrix renderer (security flaw: browser-side API key exposure to fix)
- **Legal documents:** `/projectMerchantEdd/data/MMDD Legal Docs/` — 74 PDF legal documents (~74MB)
- **MCC taxonomy:** `/projectMerchantEdd/data/MCC_Complete_List_India_Restrictions.xlsx`
- **Master prompt:** DS Merchant EDD - Web Report — Master Generation Prompt v1.0 (Notion)

---

## IMPLEMENTATION PLANNING TASK

Generate a **production-ready implementation plan** that includes:

### 1. Phasing Strategy
Break the platform build into logical, shipper phases (e.g., MVP, Phase 1, Phase 2, Phase 3) such that:
- Each phase delivers measurable business value or de-risks critical path items
- Phase gates are clear (what is the DoD for phase completion?)
- Parallel work is identified where possible
- Long-lead dependencies are started early

**Recommended approach:**
- **MVP (6 weeks):** Single-tenant, minimal feature set to validate product-market fit (no Admin panel, no Dashboard, no Ongoing EDD)
- **Phase 1 (4 weeks):** Multi-tenancy, RBAC, Admin panel, Dashboard
- **Phase 2 (4 weeks):** Legal document engine, advanced filtering, CSV export
- **Phase 3 (3 weeks):** Analytics, reporting, performance optimization
- **Phase 3.5 (2 weeks):** Scale testing, SOC 2 prep, Migration to AWS path (if needed)

You may reorganize these if you see a better sequencing.

### 2. Work Breakdown Structure (WBS)
For each phase, provide:
- **Epics** (major capability clusters, e.g., "Auth & User Management", "LLM Engine", "PDF Generation")
- **User Stories** (INVEST-style: independent, negotiable, valuable, estimable, small, testable)
- **Technical Tasks** (setup, integration, infrastructure, migration, etc.)
- **Acceptance Criteria** per story
- **Dependencies** (internal and external, e.g., Supabase project setup, Anthropic API key, Railway container config)

### 3. Effort Estimation
Estimate in **story points** (Fibonacci scale: 1, 2, 3, 5, 8, 13, 21, 34) or **days** of effort per story.

Include:
- **Frontend work** (React components, form handling, validation, error states)
- **Backend work** (API routes, database queries, LLM integration, job queue)
- **Infrastructure** (Supabase schema, PostgreSQL indexes, Redis setup, Railway deployment)
- **Integration** (third-party APIs: Anthropic, Supabase, etc.)
- **Testing** (unit, integration, E2E, security)
- **DevOps & Deployment** (CI/CD pipeline, monitoring, logging, error tracking)

### 4. Sprint Plan (2-Week Sprints)
Suggest a **4–6 sprint roadmap** across the MVP + Phase 1 + Phase 2 timeline (~16 weeks), with:
- Sprint goals
- Committed stories (capacity-based)
- Risk/blockers identified
- Review & demo outcomes

### 5. Technical Spikes & Risk Mitigation
Identify:
- **High-risk items** (e.g., Can we reliably scrape Indian merchant sites with axios + Cheerio? Does Anthropic prompt caching work as expected for our legal context block? Will BullMQ handle 50 concurrent jobs reliably?)
- **Unknowns** (e.g., exact token count for a full DDR in Narrative mode, Supabase RLS policy performance at 50K records)
- **Spikes** (short investigations to de-risk; e.g., 1-day spike to test Puppeteer PDF rendering with brand assets)

### 6. Team & Skill Requirements
Specify:
- **Team composition** (e.g., 1 Full-Stack Lead, 2 Fullstack Engineers, 1 DevOps/Infrastructure, 1 QA, 1 Product Owner)
- **Required skill sets** (React, Node.js, PostgreSQL, Anthropic API, Docker, etc.)
- **Hiring gaps** (if team doesn't exist yet)
- **Onboarding plan** (PRD review, architecture walkthrough, local dev setup)

### 7. Infrastructure & DevOps Plan
Detail:
- **Local development setup** (Node.js, PostgreSQL, Redis, environment variables)
- **Staging environment** (mirrors production config; used for QA, E2E tests, load tests)
- **Production environment** (Vercel for React frontend, Railway for Node backend, Supabase for DB, S3 for legal docs cache)
- **CI/CD pipeline** (GitHub Actions? GitLab CI? Tests → Lint → Build → Deploy to Staging → Approval → Deploy to Prod)
- **Monitoring & logging** (error tracking, APM, database query logs, LLM call metrics)
- **Secrets management** (Anthropic API key, Supabase credentials, JWT secret, etc.)

### 8. Data Migration & Integration Strategy
Address:
- **Legal documents:** Converting 74 PDFs → clean .txt files, loading into PostgreSQL `legal_documents` table, pre-caching at runtime
- **MCC taxonomy:** Importing `MCC_Complete_List_India_Restrictions.xlsx` → PostgreSQL `mcc_codes` table with indexes
- **Demo data:** Creating seed data for Analysts, Compliance Managers, Admins, and sample case histories
- **User onboarding:** How will bank users be provisioned? (CSV import? Manual admin creation? SAML-ready architecture?)

### 9. Testing Strategy
Outline:
- **Unit tests** (services, utilities, prompt engineering modules)
- **Integration tests** (API → DB, Anthropic API calls, job queue processing)
- **End-to-end tests** (user flows: login → submit URL → view DDR → export PDF)
- **Performance tests** (can we handle 50 concurrent report generations? P95 latency ≤15s?)
- **Security tests** (is the API key server-side only? Does RLS prevent tenant data leakage? Do sessions timeout correctly?)
- **Compliance tests** (DPDP Act 2023 — is user data encrypted at rest? Are audit logs tamper-proof?)

### 10. Launch & Go-Live Plan
Define:
- **Soft launch** (private beta with 1–2 trusted bank customers)
- **Hard launch** (public availability)
- **Rollback plan** (if critical bugs found post-launch)
- **Monitoring post-launch** (SLA targets: 99.9% uptime? <2s API response time P95?)
- **Support & escalation** (who owns production incidents? Pager duty? On-call rotation?)

### 11. Post-MVP Roadmap (Phase 2, 3, 3.5)
Sketch:
- **Ongoing EDD Module** (continuous re-checks on at-risk merchants; uses case history as seed data)
- **Advanced Analytics** (trend detection, risk cohorts, churn prediction)
- **SSO/SAML integration** (for enterprise bank customers)
- **On-premise deployment** (AWS VPC or self-hosted option)
- **SOC 2 Type II certification** (if clients demand it)

---

## OUTPUT FORMAT

Structure your implementation plan as a **JSON or Markdown document** with the following shape:

```
Implementation Plan — DS Authenticate Merchant EDD Platform

## Executive Summary
- Timeline: X weeks
- Team size: Y engineers
- Key milestones: Z

## Phase X: [Phase Name]
### Epic X.1: [Epic Name]
**User Stories:**
- US-X.1.1: [As a X, I want Y, so that Z] (estimate: N points / M days)
  - AC1: [Acceptance Criterion]
  - AC2: [Acceptance Criterion]
  - Dependencies: [list of dependencies]

**Technical Tasks:**
- TT-X.1.1: [Task name] (estimate: N points)
- TT-X.1.2: [Task name] (estimate: N points)

### Risk Register
- Risk 1: [description] → Mitigation: [action]
- Risk 2: [description] → Mitigation: [action]

## Sprint Plan
Sprint 1 (Weeks 1–2): [Sprint Goal]
- [US-X.X.X] — estimate
- [US-X.X.X] — estimate

## Infrastructure & DevOps
- Local setup: [steps]
- Staging: [config]
- Prod: [config]
- CI/CD: [pipeline steps]

## Testing Strategy
- Unit tests: [scope]
- Integration tests: [scope]
- E2E tests: [user flows]

## Team & Roles
- [Role]: [Responsibility]
- [Role]: [Responsibility]

## Go-Live Checklist
- [ ] Feature flag for legal doc injection ready
- [ ] Puppeteer PDF rendering tested with real merchant sites
- [ ] Load test: 50 concurrent LLM calls without rate-limit breaches
- [ ] Audit log table seeded and RLS policies verified
- [ ] Backup / restore procedure documented
```

---

## KEY CONSTRAINTS & GUARDRAILS

As you design the implementation plan, respect:

1. **No Trust Score** — remove or avoid any reference. The platform is 100% suggestion-based (suggested_disposition, not recommendation).
2. **16-point framework fixed** — no scope creep on check additions until Phase 2+.
3. **Permanent data retention** — no archival/purge; architect for unbounded growth.
4. **Legal doc injection non-negotiable** — all FAIL/CRITICAL FAIL findings must cite the injected statutory text.
5. **Anthropic API cost budget** — keep caching strategy tight; aim for ≤$500/month at 15K reports/month.
6. **Multi-tenancy from day 1** (if moving to Phase 1) — org_id row-level security must be enforced at DB level.
7. **Security first** — API key server-side only, JWT on all endpoints, no plaintext passwords, SSL/TLS everywhere.
8. **RBAC clarity** — analysts can record own Final Decision; Compliance Managers can override; no exceptions.

---

## DELIVERY EXPECTATIONS

The implementation plan should be:
- **Actionable** — a junior engineer can pick a user story and know exactly what to build
- **Scoped** — every story has a clear boundary and DoD (Definition of Done)
- **Phased** — clear go/no-go gates between phases
- **Realistic** — effort estimates account for integration complexity, testing, and unknowns
- **Risk-aware** — high-risk items are front-loaded; spikes are scheduled early
- **Team-ready** — ready for hand-off to engineering team; includes onboarding plan

---

## QUESTIONS TO ANSWER IN THE PLAN

Your plan should address:

1. **In what order should we build the features?** (Why this sequencing? What is the critical path?)
2. **What is the MVP feature set?** (What ships in week 6? What waits for Phase 1?)
3. **How do we de-risk the unknowns?** (Spikes for Puppeteer, scraper, prompt caching — when, by whom?)
4. **How do we scale from 1 to 30 users without major rework?** (Multi-tenancy from the start? Or added later?)
5. **What is the testing strategy?** (How do we ensure the 16-point framework works as specified? How do we test LLM output quality?)
6. **How do we go live safely?** (Feature flags? Canary deployment? Rollback plan?)
7. **What happens post-MVP?** (What's the Phase 2 focus? Ongoing EDD? Advanced analytics?)
8. **Who owns what?** (Team structure? Skill requirements? Hiring needs?)
9. **What could go wrong?** (Risks and mitigations upfront)
10. **What is the total timeline and cost?** (Engineering effort in weeks/months? Estimated AWS/Anthropic/third-party costs?)

---

## NOW: GENERATE THE PLAN

Based on all the above context, the PRD, the Technical Architecture, and the constraints:

**Generate a production-ready, phased implementation plan** for DS Authenticate.

Use the output format specified. Be detailed enough that a team of engineers can start executing immediately. Be realistic in effort estimation. Be clear on dependencies and risks.

Output as a structured document (Markdown or JSON) that can be saved, shared, and tracked.

---

*End of Master Prompt.*
