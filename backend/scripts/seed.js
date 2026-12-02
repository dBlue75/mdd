'use strict';

require('dotenv').config();

const db     = require('../src/config/database');
const bcrypt = require('bcryptjs');
const logger = require('../src/utils/logger');

const SEED_ORG  = { name: 'DS Authenticate — Dev', plan: 'standard' };
const SEED_USERS = [
  { email: 'admin@test.local',   password: 'admin123',   name: 'Dev Admin',   role: 'admin'   },
  { email: 'manager@test.local', password: 'manager123', name: 'Dev Manager', role: 'manager' },
  { email: 'analyst@test.local', password: 'test123',    name: 'Dev Analyst', role: 'analyst' },
];

async function seed() {
  logger.info('Starting database seed…');

  // Run schema
  const fs   = require('fs');
  const path = require('path');
  const sql  = fs.readFileSync(path.join(__dirname, 'init-db.sql'), 'utf8');
  await db.query(sql);
  logger.info('Schema applied');

  // Create org (idempotent). organisations.name has no unique constraint, so look
  // it up first instead of relying on ON CONFLICT, which never fires here.
  let orgId;
  const existing = await db.query(
    'SELECT id FROM organisations WHERE name = $1 LIMIT 1',
    [SEED_ORG.name]
  );
  if (existing.rows[0]) {
    orgId = existing.rows[0].id;
    logger.info(`Organisation already exists: ${orgId}`);
  } else {
    const created = await db.query(
      'INSERT INTO organisations (name, plan) VALUES ($1, $2) RETURNING id',
      [SEED_ORG.name, SEED_ORG.plan]
    );
    orgId = created.rows[0].id;
    logger.info(`Organisation created: ${SEED_ORG.name} (${orgId})`);
  }

  // Create users
  for (const u of SEED_USERS) {
    const hash = await bcrypt.hash(u.password, 10);
    await db.query(
      `INSERT INTO users (org_id, email, password_hash, name, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING`,
      [orgId, u.email, hash, u.name, u.role]
    );
    logger.info(`User seeded: ${u.email} (${u.role})`);
  }

  logger.info('Seed complete');
  process.exit(0);
}

seed().catch((err) => {
  logger.error('Seed failed', { error: err.message, stack: err.stack });
  process.exit(1);
});
