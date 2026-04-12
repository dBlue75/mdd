-- DS Authenticate — PostgreSQL Schema
-- Run once on a fresh database. Safe to re-run (IF NOT EXISTS).

-- ── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Organisations ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS organisations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(255) NOT NULL,
  plan        VARCHAR(50)  NOT NULL DEFAULT 'standard',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── Users ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        UUID         NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name          VARCHAR(255),
  role          VARCHAR(50)  NOT NULL DEFAULT 'analyst'
                  CHECK (role IN ('analyst', 'manager', 'admin')),
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_org_id ON users(org_id);
CREATE INDEX IF NOT EXISTS idx_users_email  ON users(email);

-- ── Cases (EDD Reports) ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cases (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                UUID         NOT NULL REFERENCES organisations(id),
  user_id               UUID         NOT NULL REFERENCES users(id),
  domain                VARCHAR(500) NOT NULL,
  merchant_name         VARCHAR(255),
  overall_risk          VARCHAR(50),   -- LOW | MEDIUM-LOW | MEDIUM | HIGH | CRITICAL
  trust_score           INTEGER,
  mcc_code              VARCHAR(10),
  mcc_description       VARCHAR(255),
  recommendation        VARCHAR(100),  -- APPROVE | APPROVE WITH CONDITIONS | DECLINE
  status                VARCHAR(50)  NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  full_result_json      JSONB,
  error_message         TEXT,
  pdf_s3_key            VARCHAR(500),
  analyst_decision      VARCHAR(30),   -- APPROVED | DECLINED | ESCALATE | APPROVE_WITH_CONDITIONS
  analyst_notes         TEXT,
  processing_started_at TIMESTAMPTZ,
  completed_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cases_org_id     ON cases(org_id);
CREATE INDEX IF NOT EXISTS idx_cases_user_id    ON cases(user_id);
CREATE INDEX IF NOT EXISTS idx_cases_status     ON cases(status);
CREATE INDEX IF NOT EXISTS idx_cases_domain     ON cases(domain);
CREATE INDEX IF NOT EXISTS idx_cases_created_at ON cases(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cases_risk       ON cases(overall_risk);

-- ── Ongoing Monitoring columns (added post-MVP) ───────────────────────────────
ALTER TABLE cases ADD COLUMN IF NOT EXISTS enable_monitoring BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS html_snapshot     TEXT;

-- ── Audit Log ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_log (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        UUID,
  user_id       UUID,
  action        VARCHAR(100) NOT NULL,
  resource_type VARCHAR(100),
  resource_id   UUID,
  metadata      JSONB,
  ip_address    VARCHAR(50),
  user_agent    TEXT,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_org_id     ON audit_log(org_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_user_id    ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at DESC);
