'use strict';

const db     = require('../config/database');
const logger = require('../utils/logger');

/**
 * Logs every authenticated API call to the audit_log table.
 * Non-blocking — errors are logged but do not fail the request.
 */
function auditLog(req, res, next) {
  // Only log authenticated requests
  if (!req.user) return next();

  res.on('finish', () => {
    const action = `${req.method} ${req.route?.path || req.path}`;
    db.query(
      `INSERT INTO audit_log (org_id, user_id, action, resource_type, resource_id, metadata, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        req.user.orgId,
        req.user.userId,
        action,
        req.params?.id ? (req.baseUrl.split('/').pop() || 'resource') : null,
        req.params?.id || null,
        JSON.stringify({ statusCode: res.statusCode, query: req.query, ...res.locals.auditExtra }),
        req.ip || req.connection?.remoteAddress,
        req.headers['user-agent'] || null,
      ]
    ).catch((err) => logger.error('Audit log insert failed', { error: err.message }));
  });

  next();
}

module.exports = { auditLog };
