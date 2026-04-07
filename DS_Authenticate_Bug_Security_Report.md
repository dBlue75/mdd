# DS Authenticate — Bug & Security Report
**Full codebase audit · March 27, 2026**

Issues are grouped by severity. Fix the 🔴 Critical items before any production deployment.

---

## 🔴 Critical — Security Vulnerabilities

### 1. SSRF Vulnerability in Scraper (`backend/src/services/scraperService.js`)
**File:** `scraperService.js` · **Lines:** 15–87

The `scrape(url)` function accepts any URL from the user, including internal hostnames and IP ranges, and passes it directly to `axios.get()` with no blocklist. An authenticated attacker could submit `http://localhost`, `http://127.0.0.1:5432`, `http://192.168.x.x`, or `http://169.254.169.254` (AWS metadata) as a "merchant domain" and probe internal services.

**Impact:** Internal network enumeration, potential access to AWS metadata credentials, database port scanning.

**Fix needed:** Validate that the resolved IP is not in a private/reserved range before making the HTTP request. Use a library like `ssrfFilter` or resolve the hostname to an IP first and check against RFC-1918 blocklists.

---

### 2. JWT Token Stored in `localStorage` (`frontend/src/context/AuthContext.jsx`, `frontend/src/services/api.js`)
**Files:** `AuthContext.jsx` lines 13, 28 · `api.js` line 13

Both the JWT token (`ds_token`) and the user object (`ds_user`) are persisted in `localStorage`. Any JavaScript running on the page — including from a third-party library, a CDN compromise, or an XSS injection — can read and steal these tokens.

**Impact:** Token theft → full account compromise with no session revocation possible.

**Fix needed:** Store the JWT in an `httpOnly; Secure; SameSite=Strict` cookie set by the server. Remove all `localStorage.setItem/getItem` calls for auth tokens.

---

### 3. Real `.env` Files Present with Sensitive Placeholders (`backend/.env`)
**File:** `backend/.env` · **Lines:** 16, 21

The actual `.env` file (not just `.env.example`) exists in the project folder with:
- `ANTHROPIC_API_KEY={Key}` — a literal placeholder that will cause all LLM calls to fail silently or error until replaced
- `JWT_SECRET=change-this-to-a-secure-random-string-min-32-chars` — a non-random, publicly known secret string

**Critical:** There is **no `.gitignore` file** in the project root. If this folder is ever initialised as a Git repo, `.env` will be committed and both files pushed to the remote — exposing credentials.

**Fix needed:**
- Add a `.gitignore` at the project root that includes `*.env`, `.env`, `.env.local`
- Change `optional('ANTHROPIC_API_KEY', '')` → `required('ANTHROPIC_API_KEY')` in `config/index.js`
- Replace the JWT secret with a cryptographically random value (`openssl rand -hex 32`)

---

### 4. JWT Secret Weak-Default Bypass (`backend/src/config/index.js`)
**File:** `config/index.js` · **Lines:** 38, 63–65

The production guard only catches secrets starting with `'dev-secret'`:
```js
if (config.isProd && config.jwt.secret.startsWith('dev-secret')) {
  throw new Error('JWT_SECRET must be set in production');
}
```
The actual `.env` value `change-this-to-a-secure-random-string-min-32-chars` does **not** start with `'dev-secret'`, so this guard silently passes even in production. Anyone who knows the secret (it's in the `.env` file in the repo) can forge valid JWTs for any user.

**Fix needed:** Use `required('JWT_SECRET')` so the server refuses to start without it, and validate minimum entropy (length ≥ 32 chars, not a known default string).

---

### 5. Content Security Policy Disabled (`backend/src/server.js`)
**File:** `server.js` · **Line:** 23

```js
app.use(helmet({ contentSecurityPolicy: false }));
```
CSP is the primary browser-side defence against XSS. Disabling it entirely removes that protection across the whole application.

**Fix needed:** Enable CSP with a strict policy. At minimum: `default-src 'self'`, allowing only the specific CDNs/fonts in use.

---

### 6. Unauthenticated Health Endpoints (`backend/src/server.js`)
**File:** `server.js` · **Lines:** 52–62

Both `/health` and `/api/health/db` return infrastructure information (database up/down status, server alive) with no authentication. In a BFSI context this is unnecessary information disclosure.

**Fix needed:** Either require an internal secret header for health checks, restrict to internal network IPs, or consolidate to a single unauthenticated `/health` that returns only `{"status":"ok"}` with no sub-system details.

---

## 🟠 High — Bugs

### 7. Decision Endpoint Silently Discards Data (`backend/src/routes/cases.js`)
**File:** `cases.js` · **Lines:** 58–67

The `POST /api/cases/:id/decision` route accepts `{ decision, notes }`, returns `200 OK`, but **never writes anything to the database**. The comment says "full decision tracking in v2" but the current code returns success while losing the analyst's decision entirely.

```js
// Store decision as metadata in audit log (full decision tracking in v2)
res.json({ message: 'Decision recorded', caseId: c.id, decision });  // ← nothing is written
```

**Impact:** Analysts think they have recorded a decision; the data is silently lost. Compliance audit trail is broken.

**Fix needed:** Either implement the DB write now, or return `501 Not Implemented` so callers know not to rely on it.

---

### 8. Login Has No Dedicated Rate Limit — Brute-Force Risk (`backend/src/server.js`)
**File:** `server.js` · **Lines:** 42–46

The `/api/checks` endpoint has a strict rate limit (20/hour). But the `/api/auth/login` endpoint only gets the global `200 requests/minute` limit. That allows 200 login attempts per minute from one IP — enough for a fast brute-force attack on analyst accounts.

**Fix needed:** Add a tight dedicated rate limiter specifically on `/api/auth/login` (e.g., 10 attempts per 15 minutes per IP).

---

### 9. Silent Error Swallowing in `CasesPage` (`frontend/src/pages/CasesPage.jsx`)
**File:** `CasesPage.jsx` · **Line:** 58

```js
} catch { /* handled by axios interceptor */ }
```
The axios interceptor only handles 401s. Any other error (500, network failure, timeout) is completely swallowed — the user sees nothing; the loading spinner just disappears.

**Fix needed:** Catch and display error state to the user for non-401 failures.

---

### 10. Polling Silently Ignores Errors (`frontend/src/pages/CaseDetailPage.jsx`)
**File:** `CaseDetailPage.jsx` · **Line:** 63

```js
const res = await casesAPI.get(id).catch(() => null);
```
If the backend goes down during a polling cycle, the page just stays in "Processing…" forever with no indication of a problem.

**Fix needed:** Count consecutive poll failures and surface an error message after N failures (e.g., 3).

---

### 11. No UUID Validation on Route Parameters (`backend/src/routes/cases.js`, `admin.js`)
**Files:** `cases.js` line 33, `admin.js` line 46

`req.params.id` is passed directly to `Cases.findById()` without validating that it's a valid UUID. While parameterised queries prevent SQL injection, non-UUID strings cause unnecessary DB round-trips and pollute logs with pg type-mismatch errors.

**Fix needed:** Add `if (!/^[0-9a-f-]{36}$/i.test(req.params.id))` guard at the start of each route handler, returning a 400 immediately.

---

## 🟡 Medium — Bad Coding Habits

### 12. Massive Code Duplication Across Frontend Pages
**Files:** `NewCheckPage.jsx`, `CaseDetailPage.jsx`, `CasesPage.jsx`

The following are copy-pasted identically across 2–3 files:
- `DS` color palette object
- `CHECKS` array (12-point check definitions)
- `STATUS_MAP` object
- `RISK_COLOR` and `REC_COLOR` maps
- `scoreColor()` function

This means a change to a single check label or colour must be made in multiple places. If one is missed, the UI becomes inconsistent.

**Fix needed:** Extract all shared constants into `src/constants/checks.js` and `src/constants/theme.js`, and import them where needed.

---

### 13. Function Name Violates JS Naming Convention (`backend/src/services/llmService.js`)
**File:** `llmService.js` · **Line:** 74

```js
async function analyzemerchant(domain, scrapedContent) {
```
Should be `analyzeMerchant` (camelCase). Minor, but it breaks the naming convention of every other function in the codebase and makes grep/IDE navigation harder.

---

### 14. Database URL Hardcoded as Fallback (`backend/src/config/index.js`)
**File:** `config/index.js` · **Line:** 25

```js
url: optional('DATABASE_URL', 'postgresql://postgres:postgres@localhost:5432/ds_authenticate'),
```
Default credentials `postgres:postgres` are used silently if `DATABASE_URL` is not set. This means a misconfigured server connects to whatever `localhost:5432` is available using default credentials.

**Fix needed:** Use `required('DATABASE_URL')` so the server fails fast if the variable is missing.

---

### 15. All Frontend Styling Uses Inline Styles
**Files:** All `.jsx` files

Every component uses `style={{...}}` inline. This means:
- No CSS caching by the browser
- No ability to override styles globally (e.g., theming)
- Components are enormous and hard to read
- No dark mode or responsive design support without massive refactoring

**Fix needed:** Migrate to CSS Modules, Tailwind, or a CSS-in-JS library like `styled-components`.

---

### 16. No Input Validation Library on Backend
**Files:** `auth.js`, `checks.js`, `admin.js`

Request body validation is done ad-hoc with `if (!email || !password)` checks. There is no schema validation (e.g., Zod, Joi, express-validator). This means:
- Easy to miss edge cases (empty strings, wrong types, arrays instead of strings)
- No consistent error response format for validation failures

**Fix needed:** Add Zod or Joi schemas for every route's `req.body`.

---

### 17. No React Error Boundary in Frontend
**File:** `frontend/src/App.jsx`

There is no `ErrorBoundary` component wrapping the route tree. If any page component throws an unhandled error, the entire React app unmounts and shows a blank white screen.

**Fix needed:** Wrap the router in an `<ErrorBoundary>` that shows a friendly error page with a retry/home button.

---

### 18. `trust proxy` Set Without Explanation (`backend/src/server.js`)
**File:** `server.js` · **Line:** 27

```js
app.set('trust proxy', 1);
```
This tells Express to trust exactly one proxy hop for `req.ip`. If the deployment topology changes (e.g., adding Cloudflare in front of nginx), the rate limiter will see the wrong IP and could be bypassed. No comment explains the intended topology.

**Fix needed:** Add a comment explaining the expected proxy setup. Validate against the actual deployment architecture before going to production.

---

## 🟢 Low — Informational

| # | Location | Note |
|---|---|---|
| 19 | `backend/src/routes/cases.js:38–55` | PDF route serves HTML, not PDF. The endpoint comments say "HTML printed as PDF client-side". This works but is misleading — consider renaming to `/report` |
| 20 | `backend/src/queue/index.js:13` | BullMQ `attempts: 2` means only 1 retry. Consider `attempts: 3` for transient LLM failures |
| 21 | `backend/src/routes/cases.js:58` | `requireRole('analyst')` on the decision endpoint means analysts can record decisions — but managers and admins cannot, which is counter-intuitive. Should be `requireRole('analyst')` minimum, not exact match |
| 22 | `frontend/src/pages/NewCheckPage.jsx` | `CHECKS` and `STATUS_MAP` constants defined but never used in this file (only the gauge and submission flow exist here). Dead code. |
| 23 | All routes | No API versioning (`/api/v1/`). Breaking changes to response shapes will be hard to manage as the platform grows |

---

## Summary

| Severity | Count | Items |
|---|---|---|
| 🔴 Critical | 6 | SSRF, localStorage JWT, exposed .env, JWT secret bypass, CSP disabled, unauth health endpoints |
| 🟠 High | 5 | Silent decision loss, brute-force login, error swallowing (2×), no UUID validation |
| 🟡 Medium | 7 | Code duplication, naming, DB default, inline styles, no validation library, no error boundary, trust proxy |
| 🟢 Low | 5 | See table above |

**Immediate priorities before production:** Fix #1 (SSRF), #2 (localStorage JWT), #3 (no .gitignore + .env in repo), #4 (JWT secret bypass), #7 (silent data loss on decision).

---

*Audit conducted via live codebase review — March 27, 2026*
