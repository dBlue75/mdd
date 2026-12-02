'use strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://x:x@localhost/x';
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.JWT_SECRET = 'test-secret-min-32-characters-padding';

const express = require('express');
const request = require('supertest');

const mockCreateUser = jest.fn();
const mockFindByEmail = jest.fn();

jest.mock('../src/config/database', () => ({ query: jest.fn().mockResolvedValue({ rows: [] }) }));
jest.mock('../src/models', () => ({
  Users: { findByEmail: (...a) => mockFindByEmail(...a), listByOrg: jest.fn(), deactivate: jest.fn() },
  Cases: { dashboardStats: jest.fn() },
}));
jest.mock('../src/services/authService', () => ({ createUser: (...a) => mockCreateUser(...a) }));
// Act as an authenticated admin; role/permission logic is covered by rbac tests.
jest.mock('../src/middleware/auth', () => ({
  authenticate: (req, res, next) => { req.user = { userId: 'a1', orgId: 'o1', role: 'admin' }; next(); },
}));
jest.mock('../src/middleware/audit', () => ({ auditLog: (req, res, next) => next() }));

const { intParam } = require('../src/utils/params');
const { errorHandler, AppError } = require('../src/middleware/error');
const { buildHtml } = require('../src/services/pdfService');
const { formatFromHtml } = require('../src/services/scraperService');

describe('intParam', () => {
  test('falls back on junk, negatives and arrays', () => {
    expect(intParam('abc', { def: 20 })).toBe(20);
    expect(intParam(undefined, { def: 20 })).toBe(20);
    expect(intParam(['5'], { def: 20, min: 1, max: 100 })).toBe(5); // parseInt coerces; still a safe number
    expect(intParam('-5', { def: 0, min: 0 })).toBe(0);
  });
  test('clamps to the maximum', () => {
    expect(intParam('9999', { def: 20, min: 1, max: 100 })).toBe(100);
  });
});

describe('errorHandler', () => {
  const run = (err) => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    errorHandler(err, { path: '/x', method: 'GET' }, res, jest.fn());
    return res;
  };

  test('never exposes internal 500 error text', () => {
    const res = run(new Error('relation "cases" does not exist at character 15'));
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' });
  });

  test('still shows deliberate AppError messages', () => {
    const res = run(new AppError('Invalid email or password', 401));
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid email or password' });
  });
});

describe('report reference', () => {
  const result = { domain: 'a.test', checks: {} };
  const opts = { caseId: '8f14e45f-ceea-467f-a9ee-0123456789ab', completedAt: '2026-03-04T10:00:00Z' };

  test('is identical across downloads and derived from the case', () => {
    const a = buildHtml(result, opts);
    const b = buildHtml(result, opts);
    expect(a).toContain('DDR-2026-8F14E45F');
    expect(a).toBe(b);
  });
});

describe('scraper link filter', () => {
  test('ignores off-site links that merely mention the domain', () => {
    const html = `<html><body><footer>
      <a href="https://evil.test/privacy?ref=shop.example.com">Privacy</a>
      <a href="/privacy-policy">Privacy Policy</a>
    </footer></body></html>`;
    const out = formatFromHtml(html, 'https://shop.example.com');
    expect(out).toContain('shop.example.com/privacy-policy');
    expect(out).not.toContain('evil.test');
  });
});

describe('POST /api/admin/users validation', () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin', require('../src/routes/admin'));

  const good = { email: 'new@firm.test', password: 'CorrectHorse12', name: 'N', role: 'analyst' };
  beforeEach(() => {
    mockFindByEmail.mockReset().mockResolvedValue(null);
    mockCreateUser.mockReset().mockResolvedValue({ id: 'u1' });
  });

  test('accepts a valid request', async () => {
    const res = await request(app).post('/api/admin/users').send(good);
    expect(res.status).toBe(201);
    expect(mockCreateUser).toHaveBeenCalledWith(expect.objectContaining({ role: 'analyst' }));
  });

  test.each([
    ['short password', { password: 'Ab1' }],
    ['no digit', { password: 'OnlyLettersHere' }],
    ['no letter', { password: '123456789012' }],
    ['bad email', { email: 'not-an-email' }],
    ['missing role', { role: undefined }],
    ['unknown role', { role: 'superuser' }],
    ['non-string password', { password: { $ne: 1 } }],
  ])('rejects %s', async (_label, patch) => {
    const res = await request(app).post('/api/admin/users').send({ ...good, ...patch });
    expect(res.status).toBe(400);
    expect(mockCreateUser).not.toHaveBeenCalled();
  });
});

describe('admin list endpoints return the shapes the Admin page reads', () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin', require('../src/routes/admin'));

  test('GET /api/admin/audit-log returns items and the total row count for paging', async () => {
    const db = require('../src/config/database');
    db.query.mockReset();
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 'a1', action: 'GET /' }, { id: 'a2', action: 'POST /' }] })
      .mockResolvedValueOnce({ rows: [{ total: '137' }] });

    const res = await request(app).get('/api/admin/audit-log?limit=2&offset=0');

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.total).toBe(137);
    expect(db.query.mock.calls[1][0]).toMatch(/COUNT\(\*\)/);
    expect(db.query.mock.calls[1][1]).toEqual(['o1']);
  });

  test('GET /api/admin/users wraps the list in a users key', async () => {
    const { Users } = require('../src/models');
    Users.listByOrg.mockResolvedValueOnce([{ id: 'u1', email: 'a@b.test' }]);

    const res = await request(app).get('/api/admin/users');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.users)).toBe(true);
    expect(res.body.users[0].id).toBe('u1');
  });
});
