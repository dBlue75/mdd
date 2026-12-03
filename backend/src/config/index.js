'use strict';

require('dotenv').config();

function required(name) {
  const val = process.env[name];
  if (!val) throw new Error(`Missing required env var: ${name}`);
  return val;
}

function optional(name, fallback) {
  return process.env[name] || fallback;
}

const DEFAULT_VOTER_MODELS = ['claude-haiku-5-5', 'claude-haiku-5-5', 'claude-haiku-5-5'];
const MAX_VOTERS = 5; // every voter is a paid call per check

function parseModels(raw) {
  const list = String(raw || '').split(',').map(s => s.trim()).filter(Boolean);
  if (list.length === 0) return DEFAULT_VOTER_MODELS;
  if (list.length > MAX_VOTERS) {
    throw new Error(`ANTHROPIC_MODELS lists ${list.length} models; the maximum is ${MAX_VOTERS}`);
  }
  return list;
}

const config = {
  env:  optional('NODE_ENV', 'development'),
  port: parseInt(optional('PORT', '5000'), 10),

  log: {
    level:  optional('LOG_LEVEL', 'info'),
    format: optional('LOG_FORMAT', 'text'),
  },

  db: {
    url: required('DATABASE_URL'),
  },

  redis: {
    url: optional('REDIS_URL', 'redis://localhost:6379'),
  },

  anthropic: {
    apiKey: required('ANTHROPIC_API_KEY'),
    // One assessment run per entry; the runs are combined by majority vote.
    // ANTHROPIC_MODELS=a,b,c (three entries = three voters, one entry = no voting).
    // Falls back to the older single ANTHROPIC_MODEL, then to three Haiku voters.
    models: parseModels(process.env.ANTHROPIC_MODELS || process.env.ANTHROPIC_MODEL),
  },

  jwt: {
    secret: required('JWT_SECRET'),
    // Token lifetime = idle timeout. The frontend refreshes it while the user is active.
    expiry: parseInt(optional('JWT_EXPIRY', '1800'), 10), // seconds (30 min)
    // Hard cap on a session however active the user is.
    maxSessionSeconds: parseInt(optional('JWT_MAX_SESSION', '43200'), 10), // 12 h
  },

  cors: {
    origin: optional('CORS_ORIGIN', 'http://localhost:3000'),
  },

  aws: {
    accessKeyId:     optional('AWS_ACCESS_KEY_ID', ''),
    secretAccessKey: optional('AWS_SECRET_ACCESS_KEY', ''),
    region:          optional('AWS_REGION', 'ap-south-1'),
    s3Bucket:        optional('S3_BUCKET', ''),
  },

  features: {
    enablePdf:         optional('ENABLE_PDF_GENERATION', 'false') === 'true',
    maxConcurrentChecks: parseInt(optional('MAX_CONCURRENT_CHECKS', '5'), 10),
  },

  isProd: optional('NODE_ENV', 'development') === 'production',
  isDev:  optional('NODE_ENV', 'development') === 'development',
};

// Enforce minimum JWT secret strength regardless of environment
if (config.jwt.secret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long');
}

module.exports = config;
