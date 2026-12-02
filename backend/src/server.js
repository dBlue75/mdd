'use strict';

require('express-async-errors');
require('dotenv').config();

const express       = require('express');
const cors          = require('cors');
const helmet        = require('helmet');
const morgan        = require('morgan');
const rateLimit     = require('express-rate-limit');
const cookieParser  = require('cookie-parser');

const config      = require('./config');
const logger      = require('./utils/logger');
const db          = require('./config/database');
const routes      = require('./routes');
const { startWorker }     = require('./queue/worker');
const { startReconciler } = require('./queue/reconcile');
const { errorHandler, notFound } = require('./middleware/error');
const mccService  = require('./services/mccService');

const app = express();

// ── Security & Parsing ────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'", "'unsafe-inline'"],   // required for Vite dev HMR
      styleSrc:   ["'self'", "'unsafe-inline'"],   // required for inline styles
      imgSrc:     ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc:    ["'self'", 'https:', 'data:'],
      objectSrc:  ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
}));
app.use(cors({ origin: config.cors.origin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
// Trust exactly one proxy hop (nginx/ALB in front of Node). Rate limiter uses
// req.ip which is derived from X-Forwarded-For when trust proxy is set.
app.set('trust proxy', 1);

// ── Logging ───────────────────────────────────────────────────────────────────
app.use(morgan('short', {
  stream: { write: (msg) => logger.http(msg.trim()) },
  skip:   (req) => req.path === '/health',
}));

// ── Rate Limiting ─────────────────────────────────────────────────────────────
// Always on. Development gets 10x looser limits so local work is not blocked,
// but brute-force protection is never switched off.
const scale = config.env === 'production' ? 1 : 10;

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

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api', routes);

// ── Health Check ──────────────────────────────────────────────────────────────
// Single unauthenticated liveness endpoint — no sub-system details exposed
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// ── Error Handling ────────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ── Startup ───────────────────────────────────────────────────────────────────
async function start() {
  // Verify DB connection
  try {
    await db.checkHealth();
    logger.info('Database connection verified');
  } catch (err) {
    logger.error('Database connection failed', { error: err.message });
    process.exit(1);
  }

  // Pre-load MCC codes
  mccService.loadMccCodes();

  // Start BullMQ worker
  startWorker();
  startReconciler();

  // Listen
  app.listen(config.port, () => {
    logger.info(`DS Authenticate API started`, {
      port: config.port,
      env:  config.env,
    });
  });
}

start().catch((err) => {
  logger.error('Startup failed', { error: err.message });
  process.exit(1);
});

module.exports = app;
