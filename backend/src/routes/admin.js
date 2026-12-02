'use strict';

const express           = require('express');
const { authenticate }  = require('../middleware/auth');
const { requireRole }   = require('../middleware/rbac');
const { auditLog }      = require('../middleware/audit');
const { createUser }    = require('../services/authService');
const { Users, Cases }  = require('../models');
const db                = require('../config/database');
const { intParam }      = require('../utils/params');

const router = express.Router();
router.use(authenticate, requireRole('manager'), auditLog);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/admin/users  — list all users in the org
router.get('/users', async (req, res) => {
  const users = await Users.listByOrg(req.user.orgId);
  res.json({ users });
});

// POST /api/admin/users  — create a new user (admin only)
router.post('/users', requireRole('admin'), async (req, res) => {
  const { email, password, name, role } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }
  if (!EMAIL_RE.test(email) || email.length > 255) {
    return res.status(400).json({ error: 'Invalid email address' });
  }
  // Minimum policy for accounts handling compliance data
  if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return res.status(400).json({ error: 'Password must be at least 12 characters and include a letter and a number' });
  }
  if (!['analyst', 'manager', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  if (name !== undefined && (typeof name !== 'string' || name.length > 255)) {
    return res.status(400).json({ error: 'name must be text of at most 255 characters' });
  }

  const existing = await Users.findByEmail(email);
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const user = await createUser({
    orgId:    req.user.orgId,
    email,
    password,
    name,
    role,
  });

  res.status(201).json({ user });
});

// DELETE /api/admin/users/:id  — deactivate user (admin only)
router.delete('/users/:id', requireRole('admin'), async (req, res) => {
  if (!UUID_RE.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid ID format' });
  }
  if (req.params.id === req.user.userId) {
    return res.status(400).json({ error: 'Cannot deactivate your own account' });
  }

  const ok = await Users.deactivate(req.params.id, req.user.orgId);
  if (!ok) return res.status(404).json({ error: 'User not found' });

  res.json({ message: 'User deactivated' });
});

// GET /api/admin/audit-log  — full audit log (admin only)
router.get('/audit-log', requireRole('admin'), async (req, res) => {
  const limit  = intParam(req.query.limit,  { def: 50, min: 1, max: 200 });
  const offset = intParam(req.query.offset, { def: 0,  min: 0 });

  const { rows } = await db.query(
    `SELECT al.*, u.email as user_email
     FROM audit_log al
     LEFT JOIN users u ON u.id = al.user_id
     WHERE al.org_id = $1
     ORDER BY al.created_at DESC
     LIMIT $2 OFFSET $3`,
    [req.user.orgId, limit, offset]
  );
  const { rows: countRows } = await db.query(
    'SELECT COUNT(*) AS total FROM audit_log WHERE org_id = $1',
    [req.user.orgId]
  );
  res.json({ items: rows, total: Number(countRows[0]?.total ?? 0) });
});

// GET /api/admin/dashboard  — stats for the org
router.get('/dashboard', async (req, res) => {
  const stats = await Cases.dashboardStats(req.user.orgId);
  res.json({ stats });
});

module.exports = router;
