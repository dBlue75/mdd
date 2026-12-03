'use strict';

const db = require('../config/database');

// ── Users ─────────────────────────────────────────────────────────────────────

const Users = {
  async findByEmail(email) {
    const { rows } = await db.query(
      'SELECT * FROM users WHERE email = $1 AND is_active = TRUE LIMIT 1',
      [email.toLowerCase()]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const { rows } = await db.query(
      'SELECT id, org_id, email, name, role, is_active, created_at, last_login_at FROM users WHERE id = $1',
      [id]
    );
    return rows[0] || null;
  },

  async create({ orgId, email, passwordHash, name, role = 'analyst' }) {
    const { rows } = await db.query(
      `INSERT INTO users (org_id, email, password_hash, name, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, org_id, email, name, role, is_active, created_at`,
      [orgId, email.toLowerCase(), passwordHash, name, role]
    );
    return rows[0];
  },

  async updateLastLogin(id) {
    await db.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [id]);
  },

  async listByOrg(orgId) {
    const { rows } = await db.query(
      'SELECT id, org_id, email, name, role, is_active, created_at, last_login_at FROM users WHERE org_id = $1 ORDER BY created_at',
      [orgId]
    );
    return rows;
  },

  async deactivate(id, orgId) {
    const { rowCount } = await db.query(
      'UPDATE users SET is_active = FALSE WHERE id = $1 AND org_id = $2',
      [id, orgId]
    );
    return rowCount > 0;
  },
};

// ── Organisations ─────────────────────────────────────────────────────────────

const Orgs = {
  async findById(id) {
    const { rows } = await db.query('SELECT * FROM organisations WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async create({ name, plan = 'standard' }) {
    const { rows } = await db.query(
      'INSERT INTO organisations (name, plan) VALUES ($1, $2) RETURNING *',
      [name, plan]
    );
    return rows[0];
  },
};

// ── Cases ─────────────────────────────────────────────────────────────────────

const Cases = {
  async create({ orgId, userId, domain, enableMonitoring = false }) {
    const { rows } = await db.query(
      `INSERT INTO cases (org_id, user_id, domain, enable_monitoring)
       VALUES ($1, $2, $3, $4)
       RETURNING id, org_id, user_id, domain, status, enable_monitoring, created_at`,
      [orgId, userId, domain, enableMonitoring]
    );
    return rows[0];
  },

  async findById(id, orgId) {
    const { rows } = await db.query(
      `SELECT c.*, u.email as user_email, u.name as user_name
       FROM cases c
       JOIN users u ON u.id = c.user_id
       WHERE c.id = $1 AND c.org_id = $2`,
      [id, orgId]
    );
    return rows[0] || null;
  },

  async list({ orgId, status, limit = 20, offset = 0, search }) {
    const params = [orgId, limit, offset];
    let where = 'WHERE c.org_id = $1';

    if (status) {
      params.push(status);
      where += ` AND c.status = $${params.length}`;
    }

    if (search) {
      params.push(`%${search.toLowerCase()}%`);
      where += ` AND (LOWER(c.domain) LIKE $${params.length} OR LOWER(c.merchant_name) LIKE $${params.length})`;
    }

    const { rows } = await db.query(
      `SELECT c.id, c.domain, c.merchant_name, c.overall_risk, c.trust_score,
              c.recommendation, c.status, c.mcc_code, c.mcc_description,
              c.created_at, c.completed_at, u.email as user_email, u.name as user_name
       FROM cases c
       JOIN users u ON u.id = c.user_id
       ${where}
       ORDER BY c.created_at DESC
       LIMIT $2 OFFSET $3`,
      params
    );

    const countParams = [orgId];
    let countWhere = 'WHERE org_id = $1';
    if (status) { countParams.push(status); countWhere += ` AND status = $${countParams.length}`; }
    if (search) { countParams.push(`%${search.toLowerCase()}%`); countWhere += ` AND (LOWER(domain) LIKE $${countParams.length} OR LOWER(merchant_name) LIKE $${countParams.length})`; }

    const { rows: countRows } = await db.query(`SELECT COUNT(*) as total FROM cases ${countWhere}`, countParams);
    return { items: rows, total: parseInt(countRows[0].total, 10) };
  },

  async setProcessing(id) {
    await db.query(
      `UPDATE cases SET status = 'processing', processing_started_at = NOW(), progress = 5 WHERE id = $1`,
      [id]
    );
  },

  // Progress only ever moves forward, and only while the case is still processing.
  async setProgress(id, pct) {
    await db.query(
      `UPDATE cases SET progress = $2 WHERE id = $1 AND status = 'processing' AND progress < $2`,
      [id, Math.max(0, Math.min(99, Math.round(pct)))]
    );
  },

  async setCompleted(id, result, htmlSnapshot = null) {
    await db.query(
      `UPDATE cases
       SET status = 'completed',
           completed_at = NOW(),
           progress         = 100,
           merchant_name    = $2,
           overall_risk     = $3,
           mcc_code         = $4,
           mcc_description  = $5,
           recommendation   = $6,
           full_result_json = $7,
           html_snapshot    = $8
       WHERE id = $1`,
      [
        id,
        result.merchantName,
        result.overallRisk,
        result.mcc?.code,
        result.mcc?.description,
        result.suggested_disposition || result.recommendation,
        JSON.stringify(result),
        htmlSnapshot,
      ]
    );
  },

  async setFailed(id, errorMessage) {
    await db.query(
      `UPDATE cases SET status = 'failed', completed_at = NOW(), error_message = $2 WHERE id = $1`,
      [id, errorMessage]
    );
  },

  async findStuck(minutes = 10) {
    const { rows } = await db.query(
      `SELECT id, domain, enable_monitoring, reconcile_attempts FROM cases
       WHERE (status = 'processing' AND processing_started_at < NOW() - ($1 * INTERVAL '1 minute'))
          OR (status = 'pending'    AND created_at            < NOW() - ($1 * INTERVAL '1 minute'))`,
      [parseInt(minutes, 10)]
    );
    return rows;
  },

  async incrementReconcileAttempts(id) {
    await db.query('UPDATE cases SET reconcile_attempts = reconcile_attempts + 1 WHERE id = $1', [id]);
  },

  // Marks a stuck case failed, but only if it is still unfinished, so a case that
  // completed in the meantime is never overwritten.
  async failIfUnfinished(id, errorMessage) {
    const { rowCount } = await db.query(
      `UPDATE cases SET status = 'failed', completed_at = NOW(), error_message = $2
       WHERE id = $1 AND status IN ('pending', 'processing')`,
      [id, errorMessage]
    );
    return rowCount > 0;
  },

  async setPdfKey(id, s3Key) {
    await db.query('UPDATE cases SET pdf_s3_key = $2 WHERE id = $1', [id, s3Key]);
  },

  // Appends to case_decisions (history) and updates the latest-decision columns
  // on cases, in one transaction. Returns false if the case is not in this org.
  async recordDecision(id, orgId, userId, decision, notes) {
    return db.withTransaction(async (client) => {
      const { rowCount } = await client.query(
        `UPDATE cases
         SET analyst_decision = $3, analyst_notes = $4,
             analyst_decided_by = $5, analyst_decided_at = NOW()
         WHERE id = $1 AND org_id = $2`,
        [id, orgId, decision, notes || null, userId]
      );
      if (rowCount === 0) return false;
      await client.query(
        `INSERT INTO case_decisions (case_id, org_id, user_id, decision, notes)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, orgId, userId, decision, notes || null]
      );
      return true;
    });
  },

  async listDecisions(caseId, orgId) {
    const { rows } = await db.query(
      `SELECT d.id, d.decision, d.notes, d.created_at,
              u.email AS user_email, u.name AS user_name
       FROM case_decisions d
       JOIN users u ON u.id = d.user_id
       WHERE d.case_id = $1 AND d.org_id = $2
       ORDER BY d.created_at DESC`,
      [caseId, orgId]
    );
    return rows;
  },

  // Appends a row to case_annotations. Never touches cases.analyst_notes, which
  // holds the latest decision's notes and is overwritten by recordDecision.
  // The INSERT ... SELECT only inserts if the case belongs to this org.
  async addAnnotation(id, orgId, userId, note) {
    const { rowCount } = await db.query(
      `INSERT INTO case_annotations (case_id, org_id, user_id, note)
       SELECT id, org_id, $3, $4 FROM cases WHERE id = $1 AND org_id = $2`,
      [id, orgId, userId, note]
    );
    return rowCount > 0;
  },

  async listAnnotations(caseId, orgId) {
    const { rows } = await db.query(
      `SELECT a.id, a.note, a.created_at,
              u.email AS user_email, u.name AS user_name
       FROM case_annotations a
       JOIN users u ON u.id = a.user_id
       WHERE a.case_id = $1 AND a.org_id = $2
       ORDER BY a.created_at DESC`,
      [caseId, orgId]
    );
    return rows;
  },

  async dashboardStats(orgId) {
    const { rows } = await db.query(
      `SELECT
         COUNT(*)                                                  AS total,
         COUNT(*) FILTER (WHERE status = 'completed')             AS completed,
         COUNT(*) FILTER (WHERE status = 'failed')                AS failed,
         COUNT(*) FILTER (WHERE status IN ('pending','processing')) AS in_progress,
         COUNT(*) FILTER (WHERE overall_risk IN ('HIGH','CRITICAL'))   AS high_risk,
         COUNT(*) FILTER (WHERE analyst_decision = 'APPROVED')                AS approved,
         COUNT(*) FILTER (WHERE analyst_decision = 'APPROVE_WITH_CONDITIONS') AS approved_with_conditions,
         COUNT(*) FILTER (WHERE analyst_decision = 'DECLINED')                AS declined,
         COUNT(*) FILTER (WHERE analyst_decision = 'ESCALATE')                AS escalated,
         COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') AS last_30_days
       FROM cases
       WHERE org_id = $1`,
      [orgId]
    );
    return rows[0];
  },
};

module.exports = { Users, Orgs, Cases };
