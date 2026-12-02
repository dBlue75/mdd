'use strict';

const jwt    = require('jsonwebtoken');
const config = require('../config');
const { Users } = require('../models');

/**
 * Verifies JWT from the httpOnly cookie `mdd_jwt` (browser clients) or from
 * the Authorization Bearer header (API/curl clients). Cookie takes precedence.
 *
 * The user is then re-loaded from the database on every request, so a
 * deactivated account or a changed role takes effect immediately instead of
 * when the token expires. req.user is built from the database row, not from
 * the token: { userId, orgId, email, role, iat, authAt }.
 */
async function authenticate(req, res, next) {
  // Prefer httpOnly cookie; fall back to Authorization header for API clients
  let token = req.cookies?.mdd_jwt;

  if (!token) {
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    }
  }

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwt.secret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }

  try {
    const user = await Users.findById(payload.userId);
    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'Account not found or deactivated' });
    }
    req.user = {
      userId: user.id,
      orgId:  user.org_id,
      email:  user.email,
      role:   user.role,
      iat:    payload.iat,
      authAt: payload.authAt || payload.iat,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { authenticate };
