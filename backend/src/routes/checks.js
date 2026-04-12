'use strict';

const express          = require('express');
const IORedis          = require('ioredis');
const { authenticate } = require('../middleware/auth');
const { auditLog }     = require('../middleware/audit');
const { Cases }        = require('../models');
const { enqueueCheck } = require('../queue');
const config           = require('../config');

const router = express.Router();
router.use(authenticate, auditLog);

const redis       = new IORedis(config.redis.url, { maxRetriesPerRequest: null });
const USER_LIMIT  = 10;
const WINDOW_SEC  = 3600; // 1 hour

// POST /api/checks  — submit a new merchant for EDD analysis
router.post('/', async (req, res) => {
  const { domain, enableMonitoring = false } = req.body;
  if (!domain || typeof domain !== 'string' || domain.trim().length < 3) {
    return res.status(400).json({ error: 'domain is required' });
  }

  // Per-user rate limit: 10 EDD submissions per hour
  const rateKey = `edd:ratelimit:user:${req.user.userId}`;
  const count   = await redis.incr(rateKey);
  if (count === 1) await redis.expire(rateKey, WINDOW_SEC);
  if (count > USER_LIMIT) {
    return res.status(429).json({ error: `EDD submission limit reached. You may submit up to ${USER_LIMIT} checks per hour.` });
  }

  // Normalize to base origin
  let normalizedDomain = domain.trim();
  if (!normalizedDomain.startsWith('http://') && !normalizedDomain.startsWith('https://')) {
    normalizedDomain = 'https://' + normalizedDomain;
  }
  try { normalizedDomain = new URL(normalizedDomain).origin; } catch { /* keep as-is */ }

  // Create a case record
  const newCase = await Cases.create({
    orgId:           req.user.orgId,
    userId:          req.user.userId,
    domain:          normalizedDomain,
    enableMonitoring: !!enableMonitoring,
  });

  // Enqueue the EDD job (non-blocking)
  await enqueueCheck(newCase.id, normalizedDomain, { enableMonitoring: !!enableMonitoring });

  res.status(202).json({
    caseId: newCase.id,
    status: 'pending',
    message: 'EDD analysis queued. Poll /api/cases/:caseId for status.',
  });
});

module.exports = router;
