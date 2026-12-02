'use strict';

const express     = require('express');
const jwt         = require('jsonwebtoken');
const config      = require('../config');
const { login }   = require('../services/authService');
const { authenticate } = require('../middleware/auth');
const { Users }   = require('../models');

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  // Must be non-empty text: an object or array here would otherwise crash the
  // login service (email.toLowerCase) and surface as a 500.
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }
  if (email.length > 255 || password.length > 1024) {
    return res.status(400).json({ error: 'email or password is too long' });
  }

  const result = await login(email, password);

  // Set JWT in httpOnly cookie — not accessible to JavaScript, preventing XSS token theft
  res.cookie('mdd_jwt', result.token, {
    httpOnly: true,
    secure:   config.isProd,         // HTTPS only in production
    sameSite: 'strict',
    maxAge:   config.jwt.expiry * 1000,
  });

  // Return user info only — token is in the cookie, not in the response body
  res.json({ user: result.user });
});

// POST /api/auth/logout
router.post('/logout', authenticate, (req, res) => {
  res.clearCookie('mdd_jwt', { httpOnly: true, secure: config.isProd, sameSite: 'strict' });
  res.json({ message: 'Logged out' });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  const user = await Users.findById(req.user.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

// POST /api/auth/refresh — issue a fresh token while the user is active.
// Idle timeout: the token lives JWT_EXPIRY seconds (30 min), so a user who stops
// calling the API is logged out when it lapses. authenticate() has already
// confirmed the account still exists and is active.
// Absolute limit: a session cannot be extended past JWT_MAX_SESSION since login.
router.post('/refresh', authenticate, async (req, res) => {
  const sessionAgeSec = Math.floor(Date.now() / 1000) - req.user.authAt;
  if (sessionAgeSec > config.jwt.maxSessionSeconds) {
    return res.status(401).json({ error: 'Session expired. Please login again.' });
  }

  const payload = {
    userId: req.user.userId,
    orgId:  req.user.orgId,
    email:  req.user.email,
    role:   req.user.role,
    authAt: req.user.authAt,
  };
  const newToken = jwt.sign(payload, config.jwt.secret, { expiresIn: config.jwt.expiry });

  res.cookie('mdd_jwt', newToken, {
    httpOnly: true,
    secure:   config.isProd,
    sameSite: 'strict',
    maxAge:   config.jwt.expiry * 1000,
  });

  res.json({ ok: true });
});

module.exports = router;
