# Merchant Due Diligence

Merchant Due Diligence turns a merchant's website into a risk-rated onboarding decision. A compliance analyst enters a domain, and gets a structured report that scores the merchant against a 16-point checklist, rates overall risk, and recommends whether to approve, approve with conditions, or decline. A compliance manager then records the final decision, with a full audit trail.

It is built for risk and compliance teams at Indian banks, payment aggregators and acquirers who onboard merchants onto Visa and Mastercard card acceptance, and who need to evidence that due diligence was done under RBI and card-network rules.

**[Watch the demo video](https://drive.google.com/file/d/1ZCcUQdXVu7qZOaubzGiMz5gyny9jneIS/view?usp=drive_link)**

## What it does

1. **Takes a domain.** An analyst submits a merchant website, optionally ticking "Keep monitoring this merchant".
2. **Reads the site.** The backend fetches the homepage and up to three key sub-pages (contact, about, policy pages) and extracts the text that matters for compliance. Private and internal addresses are blocked, and every redirect hop is checked.
3. **Runs independent assessments.** The extracted content goes to Claude, which scores the 16 checks and proposes a risk level and recommendation. By default three assessors run in parallel and their results are combined by majority vote, so a single odd answer does not decide the outcome.
4. **Applies rules in code.** Anything that must not depend on the model is enforced after the vote: the redirect check is decided from the real final URL, a site with no policy links cannot pass the disclosures check, and the verdict can only get stricter (see "How the verdict is decided").
5. **Produces a report.** The result is stored as a case with an overall risk, a suggested disposition, a merchant MCC suggestion, merchant details found on the site, key flags, and a finding and detailed assessment for each check. The report can be printed or saved as a PDF from the browser.
6. **Records a human decision.** A manager approves, declines, escalates or approves with conditions, and can add review notes. Every authenticated action is written to an audit log.

## Screenshots

**Start a check.** Enter a merchant website. The framework panel shows which of the 16 checks are assessed today and what each one looks for.

![New check](docs/screenshots/newCheck.png)

**Check in progress.** A progress bar tracks the independent assessors. The analyst can leave the page, and the case appears in Case history.

![Check running](docs/screenshots/checkRunning.png)

**The result.** Overall risk, recommendation, suggested MCC and an executive summary, with a downloadable report.

![Check result](docs/screenshots/checkResult.png)

**Key signals and the check-by-check findings.**

![Key signals and checks](docs/screenshots/checkResultDetails.png)

**Case history.** Every check is kept as a case that can be searched and filtered by status.

![Case history](docs/screenshots/caseHistory.png)

## The 16 checks

| Domain | Check | Status today |
|---|---|---|
| A. Website | A.1 URL redirection | Assessed (decided in code) |
| | A.2 Prohibited content | Assessed |
| | A.3 Business model | Assessed |
| | A.4 MCC alignment | Assessed |
| | A.5 Mandatory disclosures | Assessed |
| | A.6 Counterfeit risk | Assessed |
| | A.7 Multi-model risk | Assessed |
| | A.8 Regulatory licence | Assessed |
| B. Public domain | B.1 Public reviews | Not assessed |
| | B.2 Web traffic | Not assessed |
| | B.3 E-commerce compliance | Assessed |
| | B.4 Negative signals | Not assessed |
| | B.5 IP and domain verification | Not assessed |
| C. Additional | C.1 Domain age | Not assessed |
| | C.2 Stock image risk | Not assessed |
| | C.3 Indian address verification | Assessed |

"Not assessed" checks need an external data source (review sites, traffic data, news and legal records, WHOIS and IP lookups, image analysis) that is not connected yet. They are always shown as "Not assessed" in the app and the report rather than guessed. Ten of the sixteen checks are assessed today.

The regulatory context applied is Indian: PECA 2019, COTPA 2003, RBI Payment Aggregator Guidelines, the Consumer Protection (E-Commerce) Rules 2020 and the IT Act 2000.

## How the verdict is decided

Overall risk is one of LOW, MEDIUM-LOW, MEDIUM, HIGH or CRITICAL. The suggested disposition is APPROVE, APPROVE WITH CONDITIONS or DECLINE. Each check is PASS, CAUTION, FAIL, CRITICAL or INFO.

- **Majority vote.** With several assessors, the winning value for risk, disposition and each check is the one most assessors chose. With no majority, the middle value wins, and on an even split the stricter value wins. A split is noted in the report's key flags.
- **Rules that override the model.** Any CRITICAL check forces risk to at least HIGH and the disposition to DECLINE. Any FAIL forces risk to at least MEDIUM and rules out a plain APPROVE. Text on the merchant's site that tries to instruct the AI assessor forces risk to at least HIGH and rules out a plain APPROVE. Every adjustment is shown as a key flag and stored for audit.
- **Untrusted input.** Website text is treated as data, never as instructions. Model output is validated against a strict schema before it is saved.

The recommendation is decision support. The final decision is always recorded by a person.

## Roles

| Role | Can do |
|---|---|
| Analyst | Submit checks, view cases and reports, use the dashboard |
| Compliance manager | Everything an analyst can, plus record final decisions, add annotations, and view the user list |
| Admin | Everything a manager can, plus create and deactivate users and read the audit log |

Data is isolated per organisation. There is no self sign-up: an admin creates accounts.

## Tech stack

- **Frontend:** React 18, React Router, Vite
- **Backend:** Node.js 20 and Express, with JWT sessions in an httpOnly cookie
- **Data:** PostgreSQL for cases, users and the audit log; Redis with BullMQ for the job queue
- **AI:** Anthropic Claude through the official SDK, server side only
- **Local environment:** Docker Compose

## Repository structure

```
mdd/
├── backend/         Express API, job queue, scraper, assessment and voting logic
│   ├── src/         routes, services, middleware, queue, models
│   ├── scripts/     init-db.sql (schema) and seed.js (dev org and users)
│   └── tests/       Jest tests
├── frontend/        React app: landing page, login, new check, cases, case detail, dashboard, admin
├── data/            mcc_codes.json, the MCC reference list
├── docker/          Backend Dockerfile
├── design/          Design source files and the landing page and app design spec
├── docs/            Screenshots used in this README
├── architecture/    Early design sketches (Mermaid), see the note below
├── tests/scraper/   Offline scraper test runner with saved merchant page fixtures
└── docker-compose.yml
```

The Mermaid diagrams in `architecture/` come from an early design and no longer match the build (they show Supabase, a different model and server-side PDF generation). Treat the code as the source of truth.

## Quick start

You need Docker with Compose, and an Anthropic API key.

```bash
# 1. Environment files
cp backend/.env.example backend/.env

# 2. Secrets: create a file named requiredApiKeys in the repo root (git-ignored)
#    ANTHROPIC_API_KEY=your-key
#    JWT_SECRET=a-random-string-of-at-least-32-characters
#    Generate a secret with: openssl rand -hex 32

# 3. Start everything
docker-compose up

# 4. In a second terminal, create the dev organisation and users
docker-compose exec backend node scripts/seed.js
```

- App: http://localhost:3000
- API: http://localhost:5001 (container port 5000), health check at `/health`

`seed.js` creates one organisation and three dev accounts, one per role. The emails and passwords are in `backend/scripts/seed.js`. They are for local use only; never seed a shared or production database with them.

If a port is already taken, set `DB_PORT`, `REDIS_PORT`, `BACKEND_PORT` or `FRONTEND_PORT` in a `.env` file next to `docker-compose.yml`.

## Configuration

Backend (`backend/.env`, with secrets in `requiredApiKeys`):

| Variable | Purpose | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Anthropic key. Required. Put it in `requiredApiKeys`. | none |
| `JWT_SECRET` | Session signing secret, at least 32 characters. Required. Put it in `requiredApiKeys`. | none |
| `DATABASE_URL` | PostgreSQL connection string. Required. | set by Docker Compose |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `ANTHROPIC_MODELS` | Comma-separated models, one assessor each, up to 5. One entry means no voting. Every extra assessor is an extra paid call per check. | three Haiku assessors |
| `JWT_EXPIRY` | Idle session timeout in seconds | 1800 |
| `JWT_MAX_SESSION` | Hard session cap in seconds | 43200 |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:3000` |
| `MAX_CONCURRENT_CHECKS` | Checks processed in parallel | 5 |
| `ENABLE_PDF_GENERATION`, `AWS_*`, `S3_BUCKET` | Reserved for server-side PDF storage. Not needed for local use. | off |

Frontend (`frontend/.env`, optional):

- `VITE_REQUEST_ACCESS_URL` sets where the "Request access" link on the landing page points (a `mailto:` address or a form URL). Leave it empty to hide the link.
- `VITE_API_BASE_URL` is for running the frontend outside Docker only. Under Docker, leave it unset so requests go through the Vite proxy; setting it makes the browser call the API directly and bypasses the proxy.

## API overview

All routes are under `/api` and need a session, except login.

| Route | Purpose | Minimum role |
|---|---|---|
| `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, `GET /auth/me` | Session handling | none for login, otherwise any |
| `POST /checks` | Submit a domain. Returns a case id and status `pending` (HTTP 202). | Analyst |
| `GET /cases`, `GET /cases/:id` | List cases (paged, filter by status, search by domain or merchant name) and read one with its decisions and notes. Poll a case until its status is `completed` or `failed`. | Analyst |
| `GET /cases/:id/pdf` | Printable report that opens the browser's print dialog | Analyst |
| `POST /cases/:id/decision` | Record the final decision on a completed case | Manager |
| `POST /cases/:id/annotation` | Add a review note | Manager |
| `GET /analytics/dashboard`, `GET /admin/dashboard` | Case statistics for the organisation | Analyst, Manager |
| `GET /mcc/search?q=` | Search the MCC reference list | Analyst |
| `GET /admin/users`, `POST /admin/users`, `DELETE /admin/users/:id`, `GET /admin/audit-log` | User and audit administration | Manager to list users, Admin for the rest |

Limits: 10 check submissions per user per hour, plus IP-based limits on login, checks and general API traffic (looser outside production).

A case that stays pending or processing for more than 10 minutes is automatically re-queued, up to three times, and then marked failed.

## Running tests

```bash
cd backend  && npm install && npm test     # Jest: auth, RBAC, voting, validation, scraper security, prompt injection and more
cd frontend && npm install && npm test     # Vitest: landing page, login, app pages
node tests/scraper/run.js                  # offline scraper check against saved merchant pages, no network or API calls
```

## Current limitations

- Six of the sixteen checks are not assessed until external data sources are connected.
- The merchant is assessed from what its website shows. Nothing is verified against government registries such as GST or MCA.
- "Keep monitoring this merchant" saves a snapshot of the page with the case. Comparing it with later snapshots is not built yet.
- Reports are printed to PDF from the browser. Server-side PDF generation and S3 storage are not wired up.
- There is no self sign-up. "Request access" points to an external link set by `VITE_REQUEST_ACCESS_URL`.
