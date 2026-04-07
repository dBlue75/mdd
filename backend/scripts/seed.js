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

  // Create org (idempotent)
  const orgResult = await db.query(
    `INSERT INTO organisations (name, plan)
     VALUES ($1, $2)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [SEED_ORG.name, SEED_ORG.plan]
  );

  let orgId;
  if (orgResult.rows[0]) {
    orgId = orgResult.rows[0].id;
    logger.info(`Organisation created: ${SEED_ORG.name} (${orgId})`);
  } else {
    const existing = await db.query(
      'SELECT id FROM organisations WHERE name = $1 LIMIT 1',
      [SEED_ORG.name]
    );
    orgId = existing.rows[0]?.id;
    logger.info(`Organisation already exists: ${orgId}`);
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
