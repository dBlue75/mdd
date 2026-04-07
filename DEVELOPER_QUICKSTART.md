# DS Authenticate — Developer Quick Start Guide

**TL;DR:** 3 commands to get started. Read DEPLOYMENT_GUIDE.md for full details.

---

## 🚀 Get Started in 5 Minutes

### 1. Clone & Setup
```bash
git clone <your-repo-url>
cd ds-authenticate

# Copy environment files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Edit .env files with your Anthropic API key
# ANTHROPIC_API_KEY=sk-ant-...
```

### 2. Start Services
```bash
docker-compose up
```

### 3. Access Services
- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:5000
- **Test Login:** analyst@test.local / test123

---

## 📁 Project Structure

```
ds-authenticate/
├── backend/                      # Node.js + Express API
│   ├── src/
│   │   ├── server.js            # Express app entry
│   │   ├── routes/              # API routes (checks, cases, auth, etc.)
│   │   ├── services/            # Business logic (LLM, scraper, PDF, etc.)
│   │   ├── middleware/          # Auth, RBAC, logging, error handling
│   │   ├── models/              # Database models
│   │   └── config/              # Configuration
│   ├── package.json
│   └── .env                     # Environment variables (not in git)
│
├── frontend/                    # React + Vite
│   ├── src/
│   │   ├── main.jsx            # React entry
│   │   ├── App.jsx             # Root component
│   │   ├── pages/              # Page components (Login, Check, Cases, etc.)
│   │   ├── components/         # Reusable components
│   │   ├── services/           # API client, utilities
│   │   ├── styles/             # Global CSS
│   │   └── context/            # React Context (auth, notifications)
│   ├── vite.config.js
│   └── package.json
│
├── docker/
│   ├── Dockerfile.backend      # Backend container image
│   └── .dockerignore
│
├── docker-compose.yml          # Local dev environment
├── MVP_IMPLEMENTATION_PLAN.md   # 6-week implementation plan
├── DEPLOYMENT_GUIDE.md          # Detailed deployment instructions
└── data/                        # Legal docs, MCC taxonomy
    ├── MMDD Legal Docs/        # 74 regulatory PDFs (convert to .txt)
    └── MCC_Complete_List...xlsx
```

---

## 🔧 Common Commands

### Backend
```bash
# Start backend only (in docker)
docker-compose up backend

# Or native (faster iteration)
cd backend && npm run dev

# Run tests
npm run test

# Lint & format
npm run lint
npm run format

# Database migrations
npm run migrate:up
npm run migrate:down
```

### Frontend
```bash
# Start frontend only (in docker)
docker-compose up frontend

# Or native
cd frontend && npm run dev

# Build for production
npm run build
```

### Database
```bash
# Connect via psql
docker exec -it ds-auth-postgres psql -U postgres -d ds_authenticate

# View logs
docker-compose logs postgres

# Reset database (loses data!)
docker-compose down -v
docker-compose up postgres
```

### Docker
```bash
# View all services
docker-compose ps

# View logs
docker-compose logs -f [service]  # backend, frontend, postgres, redis

# Rebuild after dependency changes
docker-compose build --no-cache

# Full reset
docker-compose down -v
docker-compose up
```

---

## 🧪 Testing

### Backend Unit Tests
```bash
npm run test                   # Run once
npm run test:watch            # Watch mode
npm run test:coverage         # Coverage report
```

### Frontend Unit Tests
```bash
npm run test:ui               # Vitest UI mode
npm run test:coverage         # Coverage report
```

### End-to-End (Manual)
```bash
1. Start services: docker-compose up
2. Login: http://localhost:3000 → analyst@test.local / test123
3. Submit URL: https://example.com
4. Wait 10-15 seconds for check to complete
5. View DDR (16-point matrix should display)
6. Download PDF
7. View Case History
8. Check Audit Log
```

---

## 🔐 Secrets & Environment Variables

### Local Development
**backend/.env:**
```
NODE_ENV=development
ANTHROPIC_API_KEY=sk-ant-[YOUR-KEY-HERE]
JWT_SECRET=dev-secret-key
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/ds_authenticate
REDIS_URL=redis://redis:6379
```

**frontend/.env:**
```
VITE_API_BASE_URL=http://localhost:5000
```

### Staging / Production
- Secrets stored in **Railway** & **Vercel** environment variables
- Never commit `.env` to git (already in `.gitignore`)
- Use `.env.example` as template

---

## 📊 API Reference (Key Endpoints)

### Authentication
```
POST   /api/auth/login              # { email, password } → JWT token
GET    /api/auth/me                 # Get current user
POST   /api/auth/logout             # Revoke token
```

### Checks
```
POST   /api/checks                  # { domain } → { caseId }
GET    /api/cases                   # List all cases (paginated, filtered)
GET    /api/cases/:caseId           # Get full case + DDR
POST   /api/cases/:caseId/decision  # Record Final Decision
```

### Admin
```
GET    /api/audit-log               # Full action log (Admin only)
POST   /api/users                   # Create user (Admin only)
DELETE /api/users/:id               # Delete user (Admin only)
```

### Health
```
GET    /health                      # Backend alive?
GET    /api/health/db               # Database OK?
GET    /api/health/redis            # Redis OK?
GET    /api/health/anthropic        # Anthropic API OK?
```

---

## 🚨 Debugging

### Backend Errors
```bash
# Check logs
docker-compose logs -f backend

# Enable debug logging
# In backend/.env: LOG_LEVEL=debug

# Attach debugger (VS Code)
# Use launch config in .vscode/launch.json
```

### Frontend Errors
```bash
# Browser console (http://localhost:3000)
# DevTools → Console tab

# Vite build errors
docker-compose logs -f frontend
```

### Database Issues
```bash
# Connect directly
docker exec -it ds-auth-postgres psql -U postgres -d ds_authenticate

# Check tables
\dt

# Check indices
\di

# Check locks
SELECT * FROM pg_locks;
```

### LLM API Issues
```bash
# Check API key
echo $ANTHROPIC_API_KEY

# Test API call
curl https://api.anthropic.com/v1/messages \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2023-06-01"

# Check rate limits in Anthropic dashboard
```

---

## 📝 Development Workflow

### 1. Create Feature Branch
```bash
git checkout -b feature/my-feature
git push -u origin feature/my-feature
```

### 2. Make Changes & Test
```bash
# Backend changes
cd backend
npm run test
npm run lint

# Frontend changes
cd frontend
npm run test:ui

# End-to-end test
# Manually test in http://localhost:3000
```

### 3. Commit & Push
```bash
git add .
git commit -m "feat: add user search filter"
git push
```

### 4. Create PR
```
Go to GitHub → New Pull Request
- Title: "Add user search filter"
- Description: What changed, why, testing steps
- Link any related issues
- Request code review
```

### 5. Merge to Main
```
After PR approved:
- GitHub auto-deploys staging
- QA tests staging
- Merge to main
- GitHub auto-deploys production (via Railway)
```

---

## 📚 Key Documentation

| Document | Purpose |
|---|---|
| **MVP_IMPLEMENTATION_PLAN.md** | 6-week timeline, epics, sprints, estimates |
| **DEPLOYMENT_GUIDE.md** | Local dev, staging, production deployment |
| **PRD v2.0** (Notion) | Full product requirements & features |
| **MDD Architecture** (Notion) | Tech stack rationale, component selection |
| **Master Prompt** (Notion) | LLM prompt specification, 16-point framework |

---

## 🎯 Common Questions

### "How do I run just the backend?"
```bash
docker-compose up backend
# Or native: cd backend && npm run dev
```

### "How do I reset my database?"
```bash
docker-compose down -v
docker-compose up postgres
# Wait for health check, then start other services
```

### "How do I add a new environment variable?"
```bash
# 1. Add to backend/.env.example
# 2. Add to backend/.env (your local copy)
# 3. Update docker-compose.yml if needed
# 4. For staging/prod: update Railway/Vercel secrets
```

### "How do I run the test suite?"
```bash
npm run test                  # Backend
cd frontend && npm run test   # Frontend
```

### "Where do I change the 16-point framework?"
```bash
# System prompt: Notion → Master Generation Prompt v1.0
# Backend validation: backend/src/services/eddEngine.js
# Frontend display: frontend/src/components/CheckMatrix.jsx
```

### "How do I deploy to production?"
```bash
# See DEPLOYMENT_GUIDE.md → Part 5
# TL;DR: Push to main → Railway auto-deploys
```

---

## 🆘 Get Help

- **Architecture questions:** See MDD Architecture (Notion)
- **Feature requirements:** See PRD v2.0 (Notion)
- **Deployment issues:** See DEPLOYMENT_GUIDE.md
- **Code issues:** Check logs (docker-compose logs -f [service])
- **Team:** Slack #engineering or @product-team

---

*Quick Start — DS Authenticate · March 2026*
