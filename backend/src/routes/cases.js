'use strict';

const crypto         = require('crypto');
const express        = require('express');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { auditLog }   = require('../middleware/audit');
const { Cases }      = require('../models');
const { intParam }   = require('../utils/params');
const { buildHtml }  = require('../services/pdfService');

const router = express.Router();
router.use(authenticate, auditLog);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validateUUID(req, res, next) {
  if (!UUID_RE.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid ID format' });
  }
  next();
}

// GET /api/cases  — list cases for the org (paginated)
router.get('/', async (req, res) => {
  const limit  = intParam(req.query.limit,  { def: 20, min: 1, max: 100 });
  const offset = intParam(req.query.offset, { def: 0,  min: 0 });
  const status = typeof req.query.status === 'string' ? req.query.status : null;
  const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 100) : null;

  const result = await Cases.list({
    orgId: req.user.orgId,
    status,
    limit,
    offset,
    search,
  });

  res.json(result);
});

// GET /api/cases/:id  — get a single case with full result
router.get('/:id', validateUUID, async (req, res) => {
  const c = await Cases.findById(req.params.id, req.user.orgId);
  if (!c) return res.status(404).json({ error: 'Case not found' });
  const [decisions, annotations] = await Promise.all([
    Cases.listDecisions(c.id, req.user.orgId),
    Cases.listAnnotations(c.id, req.user.orgId),
  ]);
  res.json({ ...c, decisions, annotations });
});

// GET /api/cases/:id/pdf  — download report as HTML (printed as PDF client-side)
//                          or as a raw PDF buffer when puppeteer is available
router.get('/:id/pdf', validateUUID, async (req, res) => {
  const c = await Cases.findById(req.params.id, req.user.orgId);
  if (!c) return res.status(404).json({ error: 'Case not found' });
  if (c.status !== 'completed') {
    return res.status(400).json({ error: 'Report not yet completed' });
  }

  const result = c.full_result_json;
  if (!result) return res.status(404).json({ error: 'Report data not available' });

  // Return printable HTML with auto-print so browser opens Save-as-PDF dialog
  const baseHtml = buildHtml(result, { caseId: c.id, completedAt: c.completed_at });
  // Per-response nonce: only our own print script may run; injected scripts are blocked.
  const nonce = crypto.randomBytes(16).toString('base64');
  const html = baseHtml.replace(
    '</body>',
    `<script nonce="${nonce}">window.onload=function(){setTimeout(function(){window.print();},400);}</script></body>`
  );
  const filename = `DDR-${(result.merchantName||result.domain||c.id).replace(/[^a-zA-Z0-9-]/g,'_')}.pdf`;
  res.setHeader('Content-Security-Policy',
    `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.send(html);
});

// POST /api/cases/:id/decision  — record final disposition (ComplianceManager+)
router.post('/:id/decision', validateUUID, requireRole('manager'), async (req, res) => {
  const { decision, notes } = req.body;
  if (!decision) return res.status(400).json({ error: 'decision is required' });

  const VALID_DECISIONS = ['APPROVED', 'DECLINED', 'ESCALATE', 'APPROVE_WITH_CONDITIONS'];
  if (!VALID_DECISIONS.includes(decision)) {
    return res.status(400).json({ error: `decision must be one of: ${VALID_DECISIONS.join(', ')}` });
  }

  if (notes !== undefined && notes !== null && (typeof notes !== 'string' || notes.length > 5000)) {
    return res.status(400).json({ error: 'notes must be text of at most 5000 characters' });
  }

  const c = await Cases.findById(req.params.id, req.user.orgId);
  if (!c) return res.status(404).json({ error: 'Case not found' });
  // A decision needs a finished report to decide on. The frontend hides the form,
  // but the API must enforce it too.
  if (c.status !== 'completed') {
    return res.status(409).json({ error: `A decision can only be recorded on a completed case (this case is ${c.status})` });
  }

  const updated = await Cases.recordDecision(req.params.id, req.user.orgId, req.user.userId, decision, notes);
  if (!updated) return res.status(404).json({ error: 'Case not found' });

  // Written to the audit log by auditLog(); notes are kept in case_decisions only.
  res.locals.auditExtra = { decision };
  res.json({ message: 'Decision recorded', caseId: c.id, decision });
});

// POST /api/cases/:id/annotation  — add a review note without changing disposition (ComplianceManager+)
router.post('/:id/annotation', validateUUID, requireRole('manager'), async (req, res) => {
  const { note } = req.body;
  if (!note || typeof note !== 'string' || note.trim().length === 0) {
    return res.status(400).json({ error: 'note is required' });
  }
  if (note.length > 5000) {
    return res.status(400).json({ error: 'note must be at most 5000 characters' });
  }

  const c = await Cases.findById(req.params.id, req.user.orgId);
  if (!c) return res.status(404).json({ error: 'Case not found' });

  const updated = await Cases.addAnnotation(req.params.id, req.user.orgId, req.user.userId, note.trim());
  if (!updated) return res.status(404).json({ error: 'Case not found' });

  res.json({ message: 'Annotation added', caseId: c.id });
});

module.exports = router;
