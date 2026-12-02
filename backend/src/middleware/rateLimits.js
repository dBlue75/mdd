'use strict';

const rateLimit = require('express-rate-limit');

/**
 * Always-on rate limiting. Development gets 10x looser limits so local work is
 * not blocked, but brute-force protection is never switched off.
 */
function applyRateLimits(app, env) {
  const scale = env === 'production' ? 1 : 10;

  app.use('/api/auth/login', rateLimit({
    windowMs: 5 * 60 * 1000,
    max:      5 * scale,
    message:  { error: 'Too many login attempts. Try again in 5 minutes.' },
  }));

  app.use('/api/checks', rateLimit({
    windowMs: 60 * 60 * 1000,
    max:      20 * scale,
    message:  { error: 'Too many EDD checks. Limit: 20 per hour.' },
  }));

  app.use('/api', rateLimit({
    windowMs: 60 * 1000,
    max:      200 * scale,
    message:  { error: 'Too many requests' },
  }));
}

module.exports = { applyRateLimits };
