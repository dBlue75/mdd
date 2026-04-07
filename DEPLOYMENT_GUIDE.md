# DS Authenticate — Deployment Guide for Developers

**Version:** 1.0
**Last Updated:** March 2026
**Audience:** Backend engineers, DevOps, Full-Stack developers

---

## Overview

This guide covers deploying the DS Authenticate MVP across three environments:
1. **Local Development** (docker-compose)
2. **Staging** (Railway + Vercel)
3. **Production** (Railway + Vercel + Supabase)

### Technology Stack (MVP)
- **Frontend:** React 18 + Vite → Vercel
- **Backend:** Node.js 20 + Express → Railway
- **Database:** PostgreSQL 15 → Supabase
- **Cache & Queue:** Redis + BullMQ → Railway add-on
- **Storage:** Supabase Storage (S3-compatible)
- **Containerization:** Docker + docker-compose

---

## Part 1: Local Development Setup

### Prerequisites
- Docker Desktop (v4.0+)
- Docker Compose (v2.0+)
- Node.js 20 LTS (for IDE tooling; backend runs in container)
- Git
- `.env` file (see section below)

### 1.1 Clone & Configure

```bash
# Clone repository
git clone <your-repo-url>
cd ds-authenticate

# Copy env template
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Edit .env with your local values
# backend/.env:
# DATABASE_URL=postgresql://postgres:postgres@postgres:5432/ds_authenticate
# REDIS_URL=redis://redis:6379
# ANTHROPIC_API_KEY=sk-ant-... (get from dashboard)
# JWT_SECRET=dev-secret-key-do-not-use-in-prod
```

### 1.2 Start Local Environment

```bash
# Start all services (PostgreSQL, Redis, Backend, Frontend)
docker-compose up

# Or in background:
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend
```

**Expected output:**
```
✓ PostgreSQL running on localhost:5432
✓ Redis running on localhost:6379
✓ Backend API running on http://localhost:5000
✓ Frontend running on http://localhost:3000
```

### 1.3 Verify Setup

```bash
# Backend health check
curl http://localhost:5000/health
# Expected: { "status": "ok", "timestamp": "..." }

# Frontend
open http://localhost:3000

# Database
psql postgresql://postgres:postgres@localhost:5432/ds_authenticate
SELECT version();
```

### 1.4 Database Initialization

The database schema is initialized automatically via `backend/scripts/init-db.sql` (run by docker-entrypoint-initdb.d).

**Tables created:**
- `organisations` (single org in MVP: id=1)
- `users` (test analyst, manager, admin)
- `cases` (EDD reports)
- `mcc_codes` (Visa/Mastercard merchant categories)
- `legal_documents` (74 regulatory docs)
- `audit_log` (action history)

**Verify schema:**
```bash
# Connect to database
docker exec -it ds-auth-postgres psql -U postgres -d ds_authenticate

# List tables
\dt

# Check indices
\di

# Exit
\q
```

### 1.5 Load Test Data

```bash
# Seed database with test users & sample cases
docker exec -it ds-auth-backend npm run seed

# Expected: 5 test users + 10 sample cases inserted
```

### 1.6 Stop Services

```bash
# Stop but keep volumes
docker-compose stop

# Remove containers but keep volumes
docker-compose down

# Full cleanup (deletes volumes)
docker-compose down -v
```

---

## Part 2: Backend Development Workflow

### 2.1 Local Backend Development

**Option A: In Docker (recommended for consistency)**
```bash
# Backend runs in container, recompile on file change
docker-compose up backend

# Backend logs
docker-compose logs -f backend

# Restart backend
docker-compose restart backend
```

**Option B: Native Node.js (for faster iteration)**
```bash
# Install dependencies
cd backend && npm install

# Start dev server (hot reload)
npm run dev

# Or: watch + compile
npm run watch
```

### 2.2 Environment Variables in Local Development

**backend/.env (for native Node)**
```
NODE_ENV=development
PORT=5000
LOG_LEVEL=debug

DATABASE_URL=postgresql://postgres:postgres@localhost:5432/ds_authenticate
REDIS_URL=redis://localhost:6379

ANTHROPIC_API_KEY=sk-ant-...
JWT_SECRET=dev-secret-key

CORS_ORIGIN=http://localhost:3000
```

### 2.3 Testing Backend Changes

```bash
# Run tests
npm run test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage

# Lint
npm run lint

# Format
npm run format
```

### 2.4 Database Migrations

**Create migration:**
```bash
npm run migrate:create -- --name add_new_table

# Edit: backend/migrations/[timestamp]_add_new_table.sql
```

**Run migrations:**
```bash
npm run migrate:up

# Rollback
npm run migrate:down
```

### 2.5 Debugging

**VS Code Debugger**
```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Debug Backend",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "dev"],
      "console": "integratedTerminal",
      "internalConsoleOptions": "neverOpen"
    }
  ]
}
```

**Docker container logs:**
```bash
docker-compose logs -f --tail=100 backend
```

---

## Part 3: Frontend Development Workflow

### 3.1 Local Frontend Development

```bash
# Frontend runs in container with Vite dev server
docker-compose up frontend

# Frontend logs
docker-compose logs -f frontend

# Frontend runs on http://localhost:3000
```

### 3.2 Environment Variables (frontend)

**frontend/.env**
```
VITE_API_BASE_URL=http://localhost:5000
VITE_ANTHROPIC_API_KEY=sk-ant-... (optional for client calls; should be backend-only)
```

### 3.3 Building Frontend for Production

```bash
# In container
docker exec -it ds-auth-frontend npm run build

# Output: frontend/dist/

# Or locally
cd frontend
npm install
npm run build
```

---

## Part 4: Deploying to Staging (Railway + Vercel)

### 4.1 Prerequisites

- Railway account (https://railway.app) with billing enabled
- Vercel account (https://vercel.com)
- GitHub repository connected to both
- Supabase PostgreSQL project created

### 4.2 Deploy Backend to Railway (Staging)

**Step 1: Connect GitHub to Railway**
```
1. Go to https://railway.app/dashboard
2. Click "New Project"
3. Select "Deploy from GitHub repo"
4. Connect your GitHub account
5. Select your ds-authenticate repo
```

**Step 2: Configure Backend Service**
```
1. Click "Add Service" → "GitHub Repo"
2. Select backend/ folder as root
3. Set environment:
   - NODE_ENV = staging
   - DATABASE_URL = [Supabase connection string from step 4.3]
   - REDIS_URL = [Railway Redis add-on URL from step 4.3]
   - ANTHROPIC_API_KEY = [from Anthropic dashboard]
   - JWT_SECRET = [strong random key]
   - PORT = 5000
4. Click Deploy
```

**Step 3: Set Deploy Trigger**
```
1. Go to Service → Deployments
2. Enable "Auto Deploy on Push" for staging branch
3. Select branch: staging
```

**Step 4: Verify Deployment**
```bash
# Get staging backend URL (e.g., https://ds-auth-backend-staging.railway.app)
# Test health endpoint
curl https://ds-auth-backend-staging.railway.app/health
# Expected: { "status": "ok" }
```

### 4.3 Set Up Supabase (Staging)

```
1. Go to https://supabase.com/dashboard
2. Create a new PostgreSQL project (staging-ds-authenticate)
3. Get connection string: postgresql://[user]:[password]@[host]:[port]/[db]
4. Save credentials in Railway secrets (above)
5. Run database schema migration:
   - Download schema SQL from backend/scripts/init-db.sql
   - Paste into Supabase SQL Editor
   - Execute
6. Seed test data:
   - Run seed script in Supabase SQL Editor or via psql
```

### 4.4 Set Up Redis (Staging)

**Option A: Railway Redis Add-on**
```
1. Go to Railway backend service
2. Click "Add Plugin"
3. Select "Redis"
4. Railway auto-injects REDIS_URL into environment
```

**Option B: Third-party (Upstash, Redis Cloud)**
```
1. Create account at https://upstash.com or https://rediscloud.com
2. Create Redis instance
3. Copy connection URL
4. Set REDIS_URL in Railway secrets
```

### 4.5 Deploy Frontend to Vercel (Staging)

```
1. Go to https://vercel.com/new
2. Select "Import Git Repository"
3. Find ds-authenticate repo
4. Select "Frontend" as root directory
5. Set environment variables:
   - VITE_API_BASE_URL = https://ds-auth-backend-staging.railway.app
   - VITE_ANTHROPIC_API_KEY = (leave empty — backend-only)
6. Click Deploy
```

**Verify:**
```bash
# Staging frontend URL (e.g., https://ds-auth-staging.vercel.app)
open https://ds-auth-staging.vercel.app
```

### 4.6 Test Staging Environment (End-to-End)

```bash
# 1. Login with test credentials
# User: analyst@test.local
# Password: test123

# 2. Submit a merchant URL
# URL: https://example.com

# 3. Check should complete in ~10-15 seconds
# Expected: DDR with 16-point checks

# 4. Export PDF
# Expected: PDF downloads successfully

# 5. View Case History
# Expected: Case appears in list

# 6. Check audit log (Admin panel)
# Expected: All actions logged
```

---

## Part 5: Deploying to Production (Railway + Vercel + Supabase)

### ⚠️ Pre-Launch Checklist

- [ ] All tests passing (`npm run test`)
- [ ] No console errors in frontend
- [ ] Security audit completed (API keys server-side only, CORS correct, RLS policies in place)
- [ ] Performance testing: P95 latency ≤ 15 seconds, >99% success rate
- [ ] Monitoring configured (error tracking, APM, logging)
- [ ] Backup strategy in place (Supabase automated backups)
- [ ] Rollback plan documented
- [ ] Support escalation path defined
- [ ] 1 week soft launch with 1 customer complete (feedback positive)

### 5.1 Create Production Environment

**Railway (Production Backend)**
```
1. Create new Railway project for production
2. Add GitHub service pointing to main branch
3. Configure environment variables:
   - NODE_ENV = production
   - LOG_LEVEL = warn
   - All secrets (API keys, JWT_SECRET, database URL)
4. Enable "Auto Deploy on Push" for main branch only
```

**Vercel (Production Frontend)**
```
1. Create new Vercel project for production
2. Deploy from main branch
3. Set environment variables (same as staging)
4. Configure custom domain (if applicable)
```

**Supabase (Production Database)**
```
1. Create separate PostgreSQL project (production-ds-authenticate)
2. Enable automatic backups (daily)
3. Enable point-in-time recovery (30 days)
4. Set connection string in Railway secrets
```

### 5.2 Data Migration (if applicable)

```bash
# If migrating from staging:
pg_dump -h staging-db-host -U postgres ds_authenticate > backup.sql
psql -h prod-db-host -U postgres -d ds_authenticate < backup.sql

# Or use Supabase Dashboard → Backups → Restore
```

### 5.3 Secrets Management (Production)

**Never commit secrets to Git!**

**Railway Secrets (production)**
```
ANTHROPIC_API_KEY = sk-ant-... (never log this)
JWT_SECRET = [strong 32+ char random key]
DATABASE_URL = postgresql://... (Supabase prod connection)
REDIS_URL = redis://... (Redis Cloud or Railway add-on)
SENTRY_DSN = https://... (for error tracking)
NEW_RELIC_LICENSE_KEY = ... (for APM, optional)
```

**Vercel Secrets**
```
VITE_API_BASE_URL = https://ds-auth-api.railway.app (prod backend)
```

### 5.4 Enable Monitoring & Alerting

**Sentry (Error Tracking)**
```bash
# 1. Create Sentry account at https://sentry.io
# 2. Create project: ds-authenticate
# 3. Get SENTRY_DSN
# 4. Install Sentry SDK in backend:
npm install --save @sentry/node @sentry/tracing
# 5. Configure in server.js:
import * as Sentry from "@sentry/node";
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 0.1, // 10% sampling
  environment: process.env.NODE_ENV,
});
# 6. Set alert: Sentry → Alerts → Alert Rules → "Error threshold exceeded"
```

**New Relic (APM)**
```bash
# 1. Create New Relic account
# 2. Install agent:
npm install newrelic
# 3. Create newrelic.js config
# 4. Set NEW_RELIC_LICENSE_KEY in Railway
# 5. Dashboard: monitor transaction times, throughput, errors
```

**CloudWatch (Logging)**
```bash
# 1. Backend logs automatically to CloudWatch (Railway)
# 2. View: Railway Dashboard → Logs
# 3. Alert: CloudWatch → Alarms → "Backend CPU > 80%"
```

### 5.5 Gradual Rollout (Canary Deployment)

**Option 1: Feature Flags (Recommended)**
```javascript
// backend/routes/checks.js
if (process.env.ENABLE_LEGAL_DOCS === 'true') {
  // Use legal doc injection
} else {
  // Use fallback (no legal docs)
}
```

**Option 2: Blue-Green Deployment**
```
1. Deploy new version to Railway staging
2. Test thoroughly
3. Switch traffic from old → new
4. Keep old version running for rollback
```

### 5.6 Production Health Checks

```bash
# Health endpoint
curl https://ds-auth-api.railway.app/health

# Database connectivity
curl https://ds-auth-api.railway.app/api/health/db

# Redis connectivity
curl https://ds-auth-api.railway.app/api/health/redis

# LLM API connectivity (Anthropic)
curl https://ds-auth-api.railway.app/api/health/anthropic
```

### 5.7 Rollback Plan

**If critical bug found post-launch:**

```bash
# Revert backend to previous commit
git revert HEAD
git push main

# Railway auto-deploys from main → automatic rollback

# Or manual rollback in Railway:
1. Go to Railway Dashboard → Deployments
2. Click on previous (working) deployment
3. Click "Redeploy"
4. Confirm rollback

# Verify
curl https://ds-auth-api.railway.app/health
```

---

## Part 6: Environment Variables & Secrets

### 6.1 Complete Environment Variable Reference

#### Backend (backend/.env)

| Variable | Dev | Staging | Production | Description |
|---|---|---|---|---|
| `NODE_ENV` | development | staging | production | Runtime environment |
| `PORT` | 5000 | 5000 | 5000 | Server port |
| `LOG_LEVEL` | debug | info | warn | Logging verbosity |
| `DATABASE_URL` | local docker | Supabase staging | Supabase prod | PostgreSQL connection |
| `REDIS_URL` | local docker | Railway Redis | Railway Redis | Redis connection |
| `ANTHROPIC_API_KEY` | sk-ant-... | sk-ant-... | sk-ant-... | API key (never log) |
| `JWT_SECRET` | dev-secret | [random 32 char] | [random 32 char] | Session signing key |
| `JWT_EXPIRY` | 3600 | 3600 | 3600 | Token lifetime (seconds) |
| `CORS_ORIGIN` | http://localhost:3000 | https://staging.vercel.app | https://prod.vercel.app | Frontend origin |
| `ENABLE_LEGAL_DOCS` | true | true | true | Legal doc injection |
| `ENABLE_PDF_GENERATION` | true | true | true | PDF generation |
| `MAX_CONCURRENT_CHECKS` | 50 | 50 | 50 | Job queue concurrency |
| `SENTRY_DSN` | - | - | https://... | Error tracking |

#### Frontend (frontend/.env)

| Variable | Dev | Staging | Production | Description |
|---|---|---|---|---|
| `VITE_API_BASE_URL` | http://localhost:5000 | https://api-staging... | https://api-prod... | Backend API URL |

### 6.2 Secret Rotation

**Rotate JWT_SECRET (every 90 days recommended)**

```bash
# 1. Generate new secret
openssl rand -base64 32

# 2. Update Railway secret
# Railway Dashboard → Environment Variables → JWT_SECRET → [paste new value]

# 3. Existing tokens remain valid until expiry (3600s)
# New tokens issued use new secret

# 4. No downtime required (asymmetric rotation)
```

**Rotate Anthropic API Key (if compromised)**

```bash
# 1. Create new key in Anthropic dashboard
# 2. Update Railway: ANTHROPIC_API_KEY = [new key]
# 3. Revoke old key in Anthropic dashboard
# 4. Railway auto-redeploys with new key
```

---

## Part 7: Troubleshooting

### Common Issues & Solutions

#### Issue: Backend won't start (local docker)
```bash
# Check logs
docker-compose logs backend

# Check environment
docker-compose config

# Rebuild
docker-compose build --no-cache backend

# Full reset
docker-compose down -v && docker-compose up
```

#### Issue: Database migration fails
```bash
# Check current schema
docker exec -it ds-auth-postgres psql -U postgres -d ds_authenticate -c "\dt"

# Manually run migration
docker exec -it ds-auth-postgres psql -U postgres -d ds_authenticate < migration.sql

# Check logs
docker-compose logs postgres
```

#### Issue: Redis connection refused
```bash
# Check Redis is running
docker-compose ps redis

# Test connection
docker-compose exec redis redis-cli ping
# Expected: PONG

# Restart Redis
docker-compose restart redis
```

#### Issue: Frontend can't reach backend
```bash
# Check CORS
curl -X OPTIONS http://localhost:5000/api/checks \
  -H "Origin: http://localhost:3000" \
  -v

# Check network
docker network ls
docker network inspect ds-auth-network

# Check backend is responding
curl http://localhost:5000/health
```

#### Issue: Anthropic API timeout
```bash
# Check API key is valid
curl https://api.anthropic.com/v1/messages \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2023-06-01"

# Check rate limits
# Dashboard → Usage → Rate Limits

# Check network:
curl -v https://api.anthropic.com
```

#### Issue: Production deployment stuck
```bash
# Check deployment logs
Railway Dashboard → Deployments → [latest] → Logs

# Check build output
Railway Dashboard → Environment → Build Logs

# Rollback
Railway Dashboard → Deployments → [previous] → Redeploy
```

---

## Part 8: Monitoring & Observability

### 8.1 Key Metrics to Monitor

| Metric | Target | Alert Threshold |
|---|---|---|
| **API Response Time (P95)** | <5s | >10s |
| **Report Generation Time (P95)** | <15s | >20s |
| **Successful Check Rate** | >99% | <98% |
| **Database CPU** | <40% | >70% |
| **Redis Memory** | <50% | >80% |
| **Anthropic API Errors** | <1% | >5% |
| **Uptime** | 99.9% | <99.5% |

### 8.2 Logging Strategy

**Structured Logging (JSON format)**
```javascript
// Good
logger.info('check_completed', {
  caseId: 'case_123',
  domain: 'example.com',
  duration_ms: 12500,
  tokens_input: 10900,
  tokens_output: 1500,
});

// Bad
logger.log('Check completed for example.com in 12.5s');
```

**Log Levels**
- `debug`: Detailed trace, temporary variables (dev only)
- `info`: Significant events (case submitted, check completed, PDF generated)
- `warn`: Potential issues (slow response, high token usage)
- `error`: Actionable failures (API timeout, JSON parse error)

### 8.3 Alerting

**Create alerts in Sentry:**
1. Go to Sentry → Alerts → Create Alert Rule
2. Condition: `level:error count() > 10 in 5m`
3. Action: Send to Slack + PagerDuty

**Create alerts in New Relic:**
1. Go to New Relic → Alerts → Create New Alert Policy
2. Condition: `transaction_duration > 20s for 5 minutes`
3. Notification: Email + Slack

---

## Part 9: Deployment Checklist

### Pre-Deployment

- [ ] All tests passing
- [ ] Code reviewed & approved
- [ ] No console errors
- [ ] Security audit passed
- [ ] Performance acceptable
- [ ] Secrets never logged
- [ ] Staging fully tested

### Deployment Day

- [ ] Create release branch: `git checkout -b release/v1.0.0`
- [ ] Update version in package.json
- [ ] Create git tag: `git tag -a v1.0.0`
- [ ] Push to main: `git push origin main --tags`
- [ ] Monitor Railway deployment (5–10 min)
- [ ] Verify health endpoints
- [ ] Test 3 critical user flows
- [ ] Monitor Sentry for errors (30 min)
- [ ] Announce to team/customers

### Post-Deployment

- [ ] Check uptime dashboard
- [ ] Review performance metrics
- [ ] Check support tickets
- [ ] Document any issues
- [ ] Plan next deployment

---

## Support & Escalation

### On-Call Runbook (for production incidents)

**If production is down:**
1. Check status page
2. Check Sentry for error spike
3. Check Railway health
4. Check database status (Supabase dashboard)
5. Escalate to on-call engineer
6. Consider rollback if <10 min post-deployment

**Contact:**
- On-call Engineer: [PagerDuty link]
- Product Owner: [email]
- Security Team: [email]

---

*Deployment Guide — DS Authenticate Product Team · March 2026*
