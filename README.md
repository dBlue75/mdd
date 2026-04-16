# DS Authenticate — Merchant Intelligence Platform

A merchant Enhanced Due Diligence (EDD) platform for BFSI India. Automates risk-based onboarding decisions for Visa/Mastercard merchant pipelines using a 16-point compliance framework and AI-powered scoring engine.

---

## Documentation

All product, engineering, legal, and research documents are maintained in the project's Obsidian vault:

**`obsidianMaster/personalBrain/projectMdd`**

Start at **MDD Hub.md** for navigation across all docs.

---

## Repository Structure

```
mdd/
├── frontend/        React + Vite SPA
├── backend/         Node.js + Express API
├── architecture/    (code-level notes only)
└── data/            Reference data used by the application
```

---

## Quick Start

See `02 - Engineering/Developer Quickstart.md` in the Obsidian vault, or:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker-compose up
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
