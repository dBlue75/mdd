# DS Authenticate — Technical Architecture

**Platform:** DS Authenticate — Merchant EDD Platform
**PRD Version:** v2.1 (March 2026)
**Scale:** 15,000 reports/month · 30 platform users · Multi-tenant SaaS

---

## 1. Architecture Overview

DS Authenticate is a six-layer architecture optimised for a specific workload: moderate-volume, high-value AI-powered compliance report generation for Indian acquiring banks.

**The six layers:**

| Layer | Purpose | Primary Technology |
|---|---|---|
| Client | SPA for compliance analysts | React + Vite (Vercel) |
| API Gateway | Auth, routing, orchestration | Node.js + Express (Railway) |
| Processing Pipeline | Scraping, MCC lookup, doc selection, prompt assembly | BullMQ + internal services |
| AI Engine | 16-point compliance analysis | Anthropic Claude Sonnet 4.6 |
| Output Services | JSON validation, PDF generation | Custom validator + Puppeteer |
| Data Layer | Persistence, caching, file storage | PostgreSQL + Redis + S3 |

---

## 2. Component Selection — Assumptions and Rationale

### 2.1 Frontend — React + Vite + React Router on Vercel

| Attribute | Detail |
|---|---|
| **Selected** | React 18 + Vite + React Router v6 |
| **Deployed on** | Vercel (CDN-backed) |
| **Assumption** | An existing JSX prototype (`ds-authenticate-ddr.jsx`) already implements the DDR UI, brand tokens (teal #028090, mint #00A896, cream #F5F5F5), the TrustGauge component, and the 16-point check matrix renderer. This prototype is the starting point — not a throwaway. |
| **Why React** | The prototype is already React JSX. Rewriting in Vue/Svelte/Angular would discard working UI code for no architectural benefit at this scale. |
| **Why Vite** | Sub-second HMR during development. Vite's build output is a static bundle — no server-side rendering needed for a 30-user internal tool. |
| **Why Vercel** | Zero-config React deployment. Automatic HTTPS, global CDN, preview deploys per branch. At 30 users the free/Pro tier is sufficient (~$0–$20/month). No Kubernetes or container orchestration needed. |
| **Assumption: No SSR** | This is an internal compliance tool, not a public-facing site. SEO is irrelevant. Client-side rendering is appropriate. |
| **Assumption: Desktop only** | PRD specifies desktop browsers only for v1. No responsive/mobile layout required. |

### 2.2 Backend API — Node.js + Express on Railway

| Attribute | Detail |
|---|---|
| **Selected** | Node.js 20 LTS + Express 4.x |
| **Deployed on** | Railway (container-based PaaS) |
| **Assumption** | The team has stronger JavaScript/TypeScript skills than Python. If Python is preferred, the alternative is FastAPI — the architecture supports either; the scraping and LLM call patterns are identical. |
| **Why Node.js** | Single language across frontend and backend (JS/TS). Express is battle-tested for REST APIs. The async event loop handles the IO-bound workload (HTTP scraping + LLM API calls) efficiently without threading. |
| **Why Express over Fastify/Koa** | Express has the largest middleware ecosystem. At 21 requests/hour peak, framework performance differences are negligible. Developer familiarity is more valuable than marginal throughput gains. |
| **Why Railway over AWS/GCP** | Railway provides managed containers with env var management, automatic deploys from Git, and zero DevOps overhead. At 15,000 reports/month, a single Railway container ($5–$20/month) is sufficient. AWS ECS/EKS would require a dedicated DevOps engineer for the same outcome. |
| **Assumption: Single instance** | 30 users, ~50 peak concurrent requests. A single Node.js process with BullMQ offloading is adequate. Horizontal scaling is deferred to v2 (if needed beyond 50K reports/month). |
| **Assumption: Monolith, not microservices** | At this scale, a modular monolith (scraper, MCC, doc selector, LLM caller as internal modules) is faster to build, debug, and deploy than separate services. Microservices are premature optimisation for a 30-user platform. |

### 2.3 Authentication — Supabase Auth

| Attribute | Detail |
|---|---|
| **Selected** | Supabase Auth (managed) |
| **Assumption** | Email/password is sufficient for v1. SSO/SAML is deferred (OP-02) but Supabase Auth natively supports SAML providers when needed. |
| **Why Supabase Auth over Auth0** | Supabase Auth is bundled with the database (Supabase PostgreSQL) — one fewer vendor, one fewer billing relationship, unified SDK. Auth0's free tier caps at 7,000 MAU which is fine, but Supabase gives auth + DB + storage as a single managed service. |
| **Why not roll our own** | JWT implementation, password hashing (bcrypt), session management, email OTP, and rate limiting are all solved problems. Building custom auth introduces security risk for zero architectural benefit. |
| **Assumption: 3-role RBAC** | Analyst, Compliance Manager, Admin. Role is stored in the `users` table and checked via middleware on every API route. No complex permission matrix — each role maps to a static set of allowed API endpoints. |
| **Assumption: Multi-tenant via org_id** | Every query includes `WHERE org_id = :user_org_id`. Supabase RLS (Row-Level Security) policies enforce this at the database level, preventing data leakage even if application code has a bug. |

### 2.4 Job Queue — BullMQ (Redis-backed)

| Attribute | Detail |
|---|---|
| **Selected** | BullMQ 5.x on Redis |
| **Assumption** | The report generation pipeline takes 8–15 seconds (scrape + MCC + doc select + LLM call). This is too long for a synchronous HTTP request. The queue decouples the API response from the processing pipeline. |
| **Why BullMQ** | Purpose-built for Node.js. Supports job priorities, retries with exponential backoff, concurrency limits, and dead letter queues. The alternative (RabbitMQ, SQS) would require separate infrastructure and a different SDK — overkill for this workload. |
| **Why Redis** | BullMQ requires Redis. Redis also serves as session cache and rate limiter. A single Redis instance (Railway add-on or Upstash, ~$5–$10/month) handles all three roles. |
| **Assumption: Concurrency limit of 50** | PRD specifies ≤50 simultaneous LLM requests. BullMQ's `concurrency` option enforces this at the queue level. If Anthropic's rate limit is lower, the queue naturally throttles. |
| **Assumption: No dead letter queue in v1** | Failed jobs after 2 retries are logged to the `audit_log` table with error details. A formal DLQ and alerting pipeline is deferred to v2. |

### 2.5 Web Scraper — axios + Cheerio

| Attribute | Detail |
|---|---|
| **Selected** | axios (HTTP client) + Cheerio (HTML parser) |
| **Assumption** | Most merchant websites are server-rendered HTML or simple SPAs with content in the initial HTML response. JavaScript-heavy SPAs (React/Angular) that load content dynamically are a minority of Indian merchant sites. |
| **Why not Puppeteer/Playwright for scraping** | Headless browser scraping is 10x slower (~5s vs ~0.5s) and requires significantly more memory (~200MB per page). At 500 pages/day, this adds 40+ minutes of compute time and requires a beefier server. For the 80% case (static HTML), axios + Cheerio is faster, cheaper, and more reliable. |
| **Why not Firecrawl** | Firecrawl is a third-party API ($0.001–$0.004 per page). At 15,000 pages/month, that's $15–$60/month for a commodity operation. axios + Cheerio is free and keeps data in-house — important for BFSI compliance teams who prefer no third-party data sharing. |
| **Assumption: Scrape failure handling** | If a site blocks scraping (robots.txt, 403, Cloudflare), the pipeline proceeds with URL-only analysis. The affected checks are marked "Not verifiable — access restricted." This graceful degradation is defined in the master prompt. |
| **Assumption: ~2,000 tokens extracted** | The scraper extracts page title, meta description, visible text (first 5,000 chars), product names, prices, footer content, and policy page links. This is cleaned and compressed to ~2,000 tokens before LLM injection. |

### 2.6 MCC Lookup API — PostgreSQL table

| Attribute | Detail |
|---|---|
| **Selected** | PostgreSQL table `mcc_codes` served via `/api/mcc/lookup` |
| **Data source** | `MCC_Complete_List_India_Restrictions.xlsx` imported at setup |
| **Assumption** | The MCC taxonomy is relatively static (updated ~2x/year by Visa/Mastercard). A database table is easier to update (SQL INSERT/UPDATE) than re-embedding in the system prompt. |
| **Why not embed in prompt** | The full MCC list is ~800 rows × ~50 tokens = ~40,000 tokens. Embedding this in every API call would cost $120/month in input tokens alone, and it doesn't change between calls. A lookup API returns only the top 3 relevant MCCs (~300 tokens) per call. |
| **Why not a separate microservice** | The MCC lookup is a single `SELECT` query against a table in the same PostgreSQL instance. A REST endpoint in the same Express app (`/api/mcc/lookup?q=...`) is the simplest implementation. |

### 2.7 Legal Document Reference Engine — Document Selector + .txt files

| Attribute | Detail |
|---|---|
| **Selected** | Pre-categorised .txt files + PostgreSQL `legal_documents` table + deterministic selector |
| **Assumption** | A vector database (Pinecone, Weaviate) is not needed. The 74 legal documents map to 14 categories with pre-defined check relevance. A deterministic query (`WHERE business_domains && {inferred_domains} ORDER BY risk_weight DESC LIMIT 6`) is more predictable, auditable, and cheaper than semantic search. |
| **Why .txt not PDF** | The 74 source PDFs total ~74MB and include formatting, images, and headers that waste LLM context. Converting to clean .txt at setup time extracts only the compliance-relevant text, reducing to ~2–5MB total. The .txt files are static — no runtime conversion cost. |
| **Why 6 documents per call** | Target is ≤6,000 additional tokens of legal context. At ~1,000 tokens per doc (key sections only), 6 docs is the budget. For large acts (IT Act, IPC), only the relevant chapters are extracted — not the full statute. |
| **Assumption: Prompt caching covers legal docs** | The legal context block is static for a given business category. Anthropic's 1-hour cache TTL means that after the first call for a given category, all subsequent calls read from cache at $0.30/MTok instead of $3.00/MTok. At 500 reports/day, the legal layer costs ~$104/month — justified by the statutory citation quality it enables. |

### 2.8 LLM Engine — Anthropic Claude Sonnet 4.6

| Attribute | Detail |
|---|---|
| **Selected** | Claude Sonnet 4.6 (model: `claude-sonnet-4-6`) |
| **Assumption** | Claude Sonnet provides the best price/performance for structured compliance analysis. Claude Opus would improve nuance but at 5x the cost (~$2,500/month at scale). Claude Haiku would be cheaper but lacks the reasoning depth for legal citation and multi-factor risk assessment. |
| **Why Anthropic over OpenAI/Google** | The existing system prompt and prototype were built on Claude. The prompt engineering investment (16-point framework, legal citation rules, suggestive language constraints) is Claude-specific. Porting to GPT-4o or Gemini would require significant prompt re-engineering and re-testing. |
| **Two-mode architecture** | JSON Mode (2,000 max tokens) for the platform API flow — fast, structured, parseable. Narrative Mode (5,000/7,000 fallback) for PDF generation — full 8-section DDR report via the master prompt. Both modes share the same cached system prompt and legal context. |
| **Assumption: Temperature 0** | Deterministic outputs are essential for compliance. The same merchant URL should produce the same risk assessment every time (given the same page content). Temperature 0 eliminates randomness. |
| **Assumption: 1 API call per report (JSON Mode)** | The platform makes one synchronous LLM call for the check result. A second asynchronous call (Narrative Mode) generates the PDF. Total: 2 Anthropic calls per report. Cost model in Section 16 of the PRD accounts for both. |
| **Assumption: API key server-side only** | The existing prototype (`ds-authenticate-ddr.jsx`) calls Anthropic directly from the browser, exposing the API key. The production architecture moves all LLM calls to the backend. The API key is stored as an environment variable on Railway, never shipped to the client. |

### 2.9 PDF Generation — Puppeteer

| Attribute | Detail |
|---|---|
| **Selected** | Puppeteer (headless Chromium) |
| **Assumption** | PDF must match the DS Authenticate brand system exactly — teal gradient headers, Trebuchet MS headings, Calibri body, colour-coded status chips. HTML-to-PDF libraries (jsPDF, pdfmake) cannot reliably render complex CSS layouts. Puppeteer renders actual HTML in a real browser engine, ensuring pixel-perfect PDFs. |
| **Why not wkhtmltopdf** | wkhtmltopdf uses an outdated WebKit engine that doesn't support modern CSS (flexbox, grid, CSS variables). Puppeteer uses Chromium — the same engine as Chrome — so the PDF matches what the analyst sees on screen. |
| **Assumption: Async generation** | PDF generation takes 3–10 seconds. The DDR result is returned to the frontend immediately (from JSON Mode). The PDF is generated asynchronously; the frontend polls or receives a WebSocket notification when the PDF URL is ready. |
| **Assumption: White-label ready** | The PDF template reads branding config (`logo_url`, `primary_colour`, `org_display_name`) from the `organisations` table. DS Authenticate branding is the default; Enterprise tier overrides with org-specific branding. |

### 2.10 Database — PostgreSQL via Supabase

| Attribute | Detail |
|---|---|
| **Selected** | PostgreSQL 15 via Supabase (managed) |
| **Assumption** | PostgreSQL is the most appropriate database for this workload: structured relational data (users, orgs, cases), JSONB support for flexible result storage, array types for `business_domains[]` and `relevant_checks[]`, and row-level security for multi-tenancy. |
| **Why Supabase over raw RDS/Cloud SQL** | Supabase bundles Auth + PostgreSQL + Storage + Realtime in one service. At 30 users and 15,000 cases/month, the Pro plan ($25/month) is sufficient. AWS RDS would cost more and require separate auth/storage services. |
| **Why not MongoDB** | The data model is inherently relational (users belong to orgs, cases belong to users and orgs, audit log references both). MongoDB would require manual join logic and has no built-in RLS equivalent. |
| **Assumption: Permanent retention** | No TTL on any record. The `cases` table grows by ~15,000 rows/month (~180,000/year). At ~2KB per row (including `full_result_json`), that's ~360MB/year — trivial for PostgreSQL. |
| **Assumption: Indexes** | Primary indexes on `org_id`, `domain`, `created_at`, `status`, `overall_risk`. GIN index on `docs_referenced` for array containment queries. Full-text search on `merchant_name` and `domain`. |

### 2.11 File Storage — Supabase Storage

| Attribute | Detail |
|---|---|
| **Selected** | Supabase Storage (S3-compatible) |
| **Assumption** | Each PDF is 150–400KB. At 15,000 PDFs/month, storage grows by ~3–6GB/month. Supabase Storage Pro includes 100GB; this supports ~18 months before any storage upgrade. |
| **Why not raw S3** | Supabase Storage provides signed URL generation, access policies, and integration with Supabase Auth out of the box. Raw S3 would require separate IAM policies, CloudFront for signed URLs, and custom integration code. |
| **Assumption: Signed URLs** | PDFs are not publicly accessible. Each download link is a time-limited signed URL (suggested: 1-hour expiry). The URL is regenerated on each Case Detail view load. Permanent retention means the file always exists; the URL just needs refreshing. |

### 2.12 Hosting Decision — Vercel + Railway

| Attribute | Detail |
|---|---|
| **Assumption** | The team does not have a dedicated DevOps engineer. Managed PaaS (Vercel for frontend, Railway for backend) eliminates container orchestration, load balancer configuration, SSL certificate management, and scaling policy setup. |
| **Why not AWS/GCP/Azure** | All three cloud providers could host this platform. But at 30 users and $600–$800/month total platform cost, the operational overhead of managing VPCs, security groups, IAM roles, and deployment pipelines is disproportionate to the workload. Railway + Vercel provide equivalent reliability with zero infrastructure management. |
| **When to migrate to AWS** | If the platform exceeds 50,000 reports/month, requires SOC 2 Type II compliance, or needs to deploy inside a bank's VPC (on-premise requirement), the architecture should migrate to AWS ECS/Fargate with RDS and S3. The application code does not change — only the deployment target. |

---

## 3. Mermaid Diagrams

Three diagrams are provided as standalone `.mermaid` files in this directory:

| File | Diagram | Description |
|---|---|---|
| `system-architecture.mermaid` | System Architecture | Six-layer component view showing all services, data stores, and connections |
| `data-flow.mermaid` | Report Generation Sequence | Step-by-step data flow from URL submission to PDF delivery, including both prompt modes |
| `database-erd.mermaid` | Database ERD | Entity-relationship diagram for all 6 PostgreSQL tables with field types and relationships |

To render: paste the `.mermaid` file contents into [mermaid.live](https://mermaid.live), VS Code with the Mermaid extension, or any Mermaid-compatible renderer.

---

## 4. Key Architectural Decisions Summary

| # | Decision | Chosen | Rejected | Why |
|---|---|---|---|---|
| 1 | Backend language | Node.js + Express | Python FastAPI | Single language with frontend; existing team skills assumed |
| 2 | Scraping approach | axios + Cheerio | Puppeteer / Firecrawl | 10x faster, no third-party data sharing, sufficient for static HTML |
| 3 | MCC source | PostgreSQL Lookup API | Embedded in prompt | Saves ~40K tokens/call; updatable without prompt changes |
| 4 | Legal docs retrieval | Deterministic selector + .txt | Vector DB (Pinecone) | Auditable, predictable, cheaper; 14-category mapping is sufficient |
| 5 | LLM model | Claude Sonnet 4.6 | Opus (too expensive) / Haiku (too shallow) | Best price/performance for structured compliance analysis |
| 6 | Two-mode prompts | JSON (API) + Narrative (PDF) | Single mode | JSON is fast and parseable for the platform; narrative is needed for the full DDR report |
| 7 | PDF generation | Puppeteer | jsPDF / wkhtmltopdf | Pixel-perfect brand rendering via real Chromium engine |
| 8 | Database | PostgreSQL (Supabase) | MongoDB / DynamoDB | Relational data model; native RLS for multi-tenancy; JSONB for flexible storage |
| 9 | Job queue | BullMQ (Redis) | RabbitMQ / SQS | Native Node.js; Redis serves triple duty (queue + cache + rate limiter) |
| 10 | Hosting | Vercel + Railway | AWS ECS / GCP Cloud Run | Zero-DevOps; sufficient for 30-user scale; migrate to cloud when >50K/month |
| 11 | Auth | Supabase Auth | Auth0 / Custom | Bundled with DB + storage; SAML-extensible for v2 |
| 12 | Deployment model | Multi-tenant SaaS | Single-tenant | org_id + RLS isolates tenant data; single codebase serves all clients |

---

*Architecture Document — DS Authenticate Product Team · March 2026*
