'use strict';

const jwt    = require('jsonwebtoken');
const config = require('../config');

/**
 * Verifies JWT from the httpOnly cookie `ds_jwt` (browser clients) or from
 * the Authorization Bearer header (API/curl clients). Cookie takes precedence.
 * Attaches decoded payload to req.user: { userId, orgId, email, role }.
 */
function authenticate(req, res, next) {
  // Prefer httpOnly cookie; fall back to Authorization header for API clients
  let token = req.cookies?.ds_jwt;

  if (!token) {
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    }
  }

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, config.jwt.secret);
    req.user = payload;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
}

module.exports = { authenticate };
