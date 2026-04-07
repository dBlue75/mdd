'use strict';

const logger = require('../utils/logger');

const ROLE_HIERARCHY = { analyst: 1, manager: 2, admin: 3 };

/**
 * Require the authenticated user to have at least the given role.
 * Usage: router.get('/admin', authenticate, requireRole('admin'), handler)
 *
 * All denials are logged at WARN level with user/route context for audit trails.
 */
function requireRole(minRole) {
  return (req, res, next) => {
    const userLevel = ROLE_HIERARCHY[req.user?.role] || 0;
    const minLevel  = ROLE_HIERARCHY[minRole] || 99;
    if (userLevel < minLevel) {
      logger.warn('RBAC denial — insufficient role', {
        userId:   req.user?.userId,
        userRole: req.user?.role,
        required: minRole,
        method:   req.method,
        path:     req.originalUrl,
        ip:       req.ip,
      });
      return res.status(403).json({ error: `Requires role: ${minRole}` });
    }
    next();
  };
}

module.exports = { requireRole, ROLE_HIERARCHY };
