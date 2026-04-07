'use strict';

const express     = require('express');
const config      = require('../config');
const { login }   = require('../services/authService');
const { authenticate } = require('../middleware/auth');
const { Users }   = require('../models');

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  const result = await login(email, password);

  // Set JWT in httpOnly cookie — not accessible to JavaScript, preventing XSS token theft
  res.cookie('ds_jwt', result.token, {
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
  res.clearCookie('ds_jwt', { httpOnly: true, sameSite: 'strict' });
  res.json({ message: 'Logged out' });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  const user = await Users.findById(req.user.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

// POST /api/auth/refresh — refresh JWT if current token is valid and not idle
// Enforces 30-minute idle timeout: if the current token is older than 30 minutes,
// it is rejected and the user must login again.
router.post('/refresh', authenticate, async (req, res) => {
  const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

  // Check if current token is older than idle timeout (using iat claim)
  const tokenIssuedAt = (req.user.iat || 0) * 1000; // convert from seconds to ms
  const ageMs = Date.now() - tokenIssuedAt;

  if (ageMs > IDLE_TIMEOUT_MS) {
    return res.status(401).json({ error: 'Session idle for 30 minutes. Please login again.' });
  }

  // Verify user still exists and is active
  const user = await Users.findById(req.user.userId);
  if (!user || !user.is_active) {
    return res.status(401).json({ error: 'User account not found or inactive' });
  }

  // Issue new JWT
  const payload = {
    userId: user.id,
    orgId:  user.org_id,
    email:  user.email,
    role:   user.role,
  };

  const newToken = require('jsonwebtoken').sign(payload, config.jwt.secret, { expiresIn: config.jwt.expiry });

  // Update session in httpOnly cookie
  res.cookie('ds_jwt', newToken, {
    httpOnly: true,
    secure:   config.isProd,
    sameSite: 'strict',
    maxAge:   config.jwt.expiry * 1000,
  });

  res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

module.exports = router;
