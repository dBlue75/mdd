'use strict';

/**
 * Role-based access, tested against the REAL cases and admin routers and the REAL
 * requireRole middleware. Only authentication (role comes from a test header) and
 * the data layer are faked, so these tests fail if a route loses its role guard.
 */

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://x:x@localhost/x';
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.JWT_SECRET = 'test-secret-min-32-characters-padding';

const express = require('express');
const request = require('supertest');

jest.mock('../src/config/database', () => ({
  query: jest.fn().mockResolvedValue({ rows: [] }),
  withTransaction: jest.fn(),
}));
jest.mock('../src/models', () => ({
  Users: {
    findByEmail: jest.fn().mockResolvedValue(null),
    listByOrg: jest.fn().mockResolvedValue([]),
    deactivate: jest.fn().mockResolvedValue(false),
  },
  Cases: {
    list: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    findById: jest.fn().mockResolvedValue(null),
    listDecisions: jest.fn().mockResolvedValue([]),
    listAnnotations: jest.fn().mockResolvedValue([]),
    recordDecision: jest.fn().mockResolvedValue(false),
    addAnnotation: jest.fn().mockResolvedValue(false),
    dashboardStats: jest.fn().mockResolvedValue({}),
  },
}));
jest.mock('../src/services/authService', () => ({
  createUser: jest.fn().mockResolvedValue({ id: 'new' }),
}));
jest.mock('../src/middleware/audit', () => ({ auditLog: (req, res, next) => next() }));
jest.mock('../src/middleware/auth', () => ({
  // Role is taken from the x-test-role header; no header means not logged in.
  authenticate: (req, res, next) => {
    const role = req.headers['x-test-role'];
    if (!role) return res.status(401).json({ error: 'Authentication required' });
    req.user = { userId: '00000000-0000-4000-8000-000000000001', orgId: 'org-1', role };
    return next();
  },
}));

const app = express();
app.use(express.json());
app.use('/api/cases', require('../src/routes/cases'));
app.use('/api/admin', require('../src/routes/admin'));

const ID = '11111111-2222-4333-8444-555555555555';
const VALID_USER = { email: 'new@firm.test', password: 'CorrectHorse12', role: 'analyst' };

// [method, path, body, minimum role that may call it]
const ROUTES = [
  ['get',    '/api/cases',                       null,                              'analyst'],
  ['get',    `/api/cases/${ID}`,                 null,                              'analyst'],
  ['get',    `/api/cases/${ID}/pdf`,             null,                              'analyst'],
  ['post',   `/api/cases/${ID}/decision`,        { decision: 'APPROVED' },          'manager'],
  ['post',   `/api/cases/${ID}/annotation`,      { note: 'a note' },                'manager'],
  ['get',    '/api/admin/users',                 null,                              'manager'],
  ['get',    '/api/admin/dashboard',             null,                              'manager'],
  ['post',   '/api/admin/users',                 VALID_USER,                        'admin'],
  ['delete', `/api/admin/users/${ID}`,           null,                              'admin'],
  ['get',    '/api/admin/audit-log',             null,                              'admin'],
];

const LEVEL = { analyst: 1, manager: 2, admin: 3 };

describe('route-level role enforcement (real routers)', () => {
  describe.each(ROUTES)('%s %s', (method, path, body, minRole) => {
    test('rejects an unauthenticated request with 401', async () => {
      const res = await request(app)[method](path).send(body || undefined);
      expect(res.status).toBe(401);
    });

    test.each(['analyst', 'manager', 'admin'])('as %s', async (role) => {
      const res = await request(app)[method](path).set('x-test-role', role).send(body || undefined);
      if (LEVEL[role] >= LEVEL[minRole]) {
        expect(res.status).not.toBe(403);
      } else {
        expect(res.status).toBe(403);
      }
    });
  });

  test('a role that is not in the hierarchy is denied everywhere', async () => {
    for (const [method, path, body] of ROUTES.filter(r => r[3] !== 'analyst')) {
      const res = await request(app)[method](path).set('x-test-role', 'intern').send(body || undefined);
      expect(res.status).toBe(403);
    }
  });
});

describe('privilege escalation', () => {
  test('a manager cannot create an admin account', async () => {
    const { createUser } = require('../src/services/authService');
    createUser.mockClear();
    const res = await request(app)
      .post('/api/admin/users').set('x-test-role', 'manager')
      .send({ ...VALID_USER, role: 'admin' });
    expect(res.status).toBe(403);
    expect(createUser).not.toHaveBeenCalled();
  });

  test('an analyst cannot record a decision, and nothing is written', async () => {
    const { Cases } = require('../src/models');
    Cases.recordDecision.mockClear();
    const res = await request(app)
      .post(`/api/cases/${ID}/decision`).set('x-test-role', 'analyst')
      .send({ decision: 'APPROVED' });
    expect(res.status).toBe(403);
    expect(Cases.recordDecision).not.toHaveBeenCalled();
  });
});

describe('annotation routes', () => {
  const { Cases } = require('../src/models');
  const CASE = { id: ID, org_id: 'org-1', status: 'completed' };

  afterEach(() => {
    Cases.findById.mockReset().mockResolvedValue(null);
    Cases.addAnnotation.mockReset().mockResolvedValue(false);
    Cases.listAnnotations.mockReset().mockResolvedValue([]);
  });

  test('records the author of the note', async () => {
    Cases.findById.mockResolvedValue(CASE);
    Cases.addAnnotation.mockResolvedValue(true);
    const res = await request(app)
      .post(`/api/cases/${ID}/annotation`).set('x-test-role', 'manager')
      .send({ note: '  called the merchant  ' });
    expect(res.status).toBe(200);
    expect(Cases.addAnnotation).toHaveBeenCalledWith(
      ID, 'org-1', '00000000-0000-4000-8000-000000000001', 'called the merchant');
  });

  test('rejects a note over 5000 characters without writing', async () => {
    const res = await request(app)
      .post(`/api/cases/${ID}/annotation`).set('x-test-role', 'manager')
      .send({ note: 'x'.repeat(5001) });
    expect(res.status).toBe(400);
    expect(Cases.addAnnotation).not.toHaveBeenCalled();
  });

  test('case detail includes the annotations list', async () => {
    Cases.findById.mockResolvedValue(CASE);
    Cases.listAnnotations.mockResolvedValue([{ id: 'a1', note: 'n' }]);
    const res = await request(app).get(`/api/cases/${ID}`).set('x-test-role', 'analyst');
    expect(res.status).toBe(200);
    expect(res.body.annotations).toEqual([{ id: 'a1', note: 'n' }]);
    expect(Cases.listAnnotations).toHaveBeenCalledWith(ID, 'org-1');
  });
});

describe('decisions require a completed case', () => {
  const { Cases } = require('../src/models');

  afterEach(() => {
    Cases.findById.mockReset().mockResolvedValue(null);
    Cases.recordDecision.mockReset().mockResolvedValue(false);
  });

  test.each(['pending', 'processing', 'failed'])('rejects a decision on a %s case without writing', async (status) => {
    Cases.findById.mockResolvedValue({ id: ID, org_id: 'org-1', status });
    const res = await request(app)
      .post(`/api/cases/${ID}/decision`).set('x-test-role', 'manager')
      .send({ decision: 'APPROVED' });
    expect(res.status).toBe(409);
    expect(res.body.error).toContain(status);
    expect(Cases.recordDecision).not.toHaveBeenCalled();
  });

  test('records a decision on a completed case', async () => {
    Cases.findById.mockResolvedValue({ id: ID, org_id: 'org-1', status: 'completed' });
    Cases.recordDecision.mockResolvedValue(true);
    const res = await request(app)
      .post(`/api/cases/${ID}/decision`).set('x-test-role', 'manager')
      .send({ decision: 'APPROVED', notes: 'ok' });
    expect(res.status).toBe(200);
    expect(Cases.recordDecision).toHaveBeenCalledWith(
      ID, 'org-1', '00000000-0000-4000-8000-000000000001', 'APPROVED', 'ok');
  });
});
