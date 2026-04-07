'use strict';

const express = require('express');
const router  = express.Router();

router.use('/auth',   require('./auth'));
router.use('/checks', require('./checks'));
router.use('/cases',  require('./cases'));
router.use('/admin',  require('./admin'));

// Alias: /api/cases also returns dashboard stats for managers
router.get('/analytics/dashboard', require('../middleware/auth').authenticate, async (req, res) => {
  const { Cases } = require('../models');
  const stats = await Cases.dashboardStats(req.user.orgId);
  res.json({ stats });
});

// MCC lookup
router.get('/mcc/search', async (req, res) => {
  const { q } = req.query;
  if (!q) return res.json({ results: [] });
  const { search } = require('../services/mccService');
  res.json({ results: search(q) });
});

module.exports = router;
