'use strict';

const { Pool } = require('pg');
const config   = require('./index');
const logger   = require('../utils/logger');

const pool = new Pool({
  connectionString: config.db.url,
  max:              20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  logger.error('Unexpected PostgreSQL client error', { error: err.message });
});

pool.on('connect', () => {
  logger.debug('New PostgreSQL connection established');
});

/**
 * Execute a query with an optional array of parameters.
 * Returns the full pg QueryResult.
 */
async function query(text, params) {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    logger.debug('DB query executed', { ms: Date.now() - start, rows: result.rowCount });
    return result;
  } catch (err) {
    logger.error('DB query failed', { error: err.message, query: text });
    throw err;
  }
}

/**
 * Obtain a client for transaction support.
 * Caller is responsible for calling client.release().
 */
async function getClient() {
  return pool.connect();
}

/**
 * Run a callback inside a transaction.
 * Automatically commits on success or rolls back on error.
 */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function checkHealth() {
  const result = await pool.query('SELECT 1 AS ok');
  return result.rows[0].ok === 1;
}

module.exports = { query, getClient, withTransaction, checkHealth, pool };
