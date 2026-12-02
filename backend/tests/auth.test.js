'use strict';

/**
 * US-2.2 — Authentication & Session Management tests
 *
 * Tests for:
 * - JWT verification (httpOnly cookie + Bearer header fallback)
 * - Login endpoint with rate limiting (5 attempts / 5 minutes)
 * - Session refresh with 30-minute idle timeout
 * - Password reset endpoint documentation
 *
 * Requires supertest and a test database setup.
 */

process.env.DATABASE_URL    = 'postgresql://test:test@localhost:5432/test';
process.env.ANTHROPIC_API_KEY = 'sk-test-00000000000000000000000000000000';
process.env.JWT_SECRET      = 'test-secret-at-least-32-characters-long!!';
process.env.NODE_ENV        = 'test';
process.env.CORS_ORIGIN     = 'http://localhost:3000';

const jwt = require('jsonwebtoken');
const config = require('../src/config');

// ── Mock database and services ────────────────────────────────────────────────
const mockDb = {
  query: jest.fn(),
};

jest.mock('../src/config/database', () => mockDb);

const mockUsers = {
  findByEmail: jest.fn(),
  findById: jest.fn(),
  updateLastLogin: jest.fn(),
  create: jest.fn(),
};

const mockAuthService = {
  login: jest.fn(),
  hashPassword: jest.fn(),
  createUser: jest.fn(),
};

jest.mock('../src/models', () => ({
  Users: mockUsers,
  Cases: {},
}));

jest.mock('../src/services/authService', () => mockAuthService);

// Required after the mocks above: the middleware imports ../models at load time.
const { authenticate } = require('../src/middleware/auth');

// ── Test Fixtures ─────────────────────────────────────────────────────────────

const TEST_USER = {
  id: 'user-001',
  org_id: 'org-001',
  email: 'analyst@test.local',
  name: 'Test Analyst',
  role: 'analyst',
  is_active: true,
  password_hash: '$2a$12$...',
};

const TEST_TOKEN = jwt.sign(
  {
    userId: TEST_USER.id,
    orgId: TEST_USER.org_id,
    email: TEST_USER.email,
    role: TEST_USER.role,
  },
  config.jwt.secret,
  { expiresIn: config.jwt.expiry }
);

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('JWT Authentication — token verification', () => {
  let mockReq, mockRes, nextCalled;

  beforeEach(() => {
    nextCalled = false;
    mockUsers.findById.mockReset();
    mockUsers.findById.mockResolvedValue(TEST_USER);
    mockReq = { cookies: {}, headers: {} };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
  });

  test('extracts JWT from httpOnly cookie (preferred)', async () => {
    const next = jest.fn(() => { nextCalled = true; });
    mockReq.cookies.mdd_jwt = TEST_TOKEN;

    await authenticate(mockReq, mockRes, next);

    expect(next).toHaveBeenCalled();
    expect(mockReq.user).toBeDefined();
    expect(mockReq.user.userId).toBe(TEST_USER.id);
    expect(mockReq.user.role).toBe('analyst');
  });

  test('falls back to Authorization Bearer header if no cookie', async () => {
    const next = jest.fn(() => { nextCalled = true; });
    mockReq.headers.authorization = `Bearer ${TEST_TOKEN}`;

    await authenticate(mockReq, mockRes, next);

    expect(next).toHaveBeenCalled();
    expect(mockReq.user.userId).toBe(TEST_USER.id);
  });

  test('prefers cookie over Authorization header', async () => {
    const next = jest.fn(() => { nextCalled = true; });
    const adminToken = jwt.sign(
      { userId: 'admin-001', orgId: 'org-001', email: 'admin@test.local', role: 'admin' },
      config.jwt.secret
    );

    mockReq.cookies.mdd_jwt = TEST_TOKEN;
    mockReq.headers.authorization = `Bearer ${adminToken}`;

    await authenticate(mockReq, mockRes, next);

    expect(mockReq.user.role).toBe('analyst');
  });

  test('rejects request with missing token', async () => {
    const next = jest.fn();

    await authenticate(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Authentication required' });
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects expired JWT', async () => {
    const next = jest.fn();
    const expiredToken = jwt.sign(
      { userId: TEST_USER.id, orgId: TEST_USER.org_id, email: TEST_USER.email, role: 'analyst' },
      config.jwt.secret,
      { expiresIn: '-1s' }  // already expired
    );

    mockReq.cookies.mdd_jwt = expiredToken;

    await authenticate(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Token expired' });
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects invalid/tampered JWT', async () => {
    const next = jest.fn();
    mockReq.cookies.mdd_jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid.signature';

    await authenticate(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Invalid token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects malformed Authorization header (not Bearer)', async () => {
    const next = jest.fn();
    mockReq.headers.authorization = `Basic ${TEST_TOKEN}`;

    await authenticate(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Authentication required' });
  });

  test('rejects a valid token whose user has been deactivated', async () => {
    const next = jest.fn();
    mockUsers.findById.mockResolvedValue({ ...TEST_USER, is_active: false });
    mockReq.cookies.mdd_jwt = TEST_TOKEN;

    await authenticate(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects a valid token whose user no longer exists', async () => {
    const next = jest.fn();
    mockUsers.findById.mockResolvedValue(null);
    mockReq.cookies.mdd_jwt = TEST_TOKEN;

    await authenticate(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('role comes from the database, not the token', async () => {
    const next = jest.fn();
    // Token still says analyst; the user has since been demoted/promoted in the DB
    mockUsers.findById.mockResolvedValue({ ...TEST_USER, role: 'manager' });
    mockReq.cookies.mdd_jwt = TEST_TOKEN;

    await authenticate(mockReq, mockRes, next);

    expect(next).toHaveBeenCalled();
    expect(mockReq.user.role).toBe('manager');
  });

  test('a database error is passed to the error handler, not swallowed', async () => {
    const next = jest.fn();
    const boom = new Error('db down');
    mockUsers.findById.mockRejectedValue(boom);
    mockReq.cookies.mdd_jwt = TEST_TOKEN;

    await authenticate(mockReq, mockRes, next);

    expect(next).toHaveBeenCalledWith(boom);
  });
});

// ── Route tests: the real auth router, with the user model and login service mocked ──

require('express-async-errors'); // server.js loads this; without it a rejected async handler hangs the request
const express = require('express');
const cookieParser = require('cookie-parser');
const request = require('supertest');
const { errorHandler, AppError } = require('../src/middleware/error');

function buildApp(router = require('../src/routes/auth')) {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', router);
  app.use(errorHandler);
  return app;
}

const tokenFrom = (res) => {
  const header = (res.headers['set-cookie'] || []).find(c => c.startsWith('mdd_jwt='));
  const m = header && header.match(/^mdd_jwt=([^;]*)/);
  return m ? m[1] : null;
};

const LOGIN_RESULT = {
  token: TEST_TOKEN,
  user: { id: TEST_USER.id, email: TEST_USER.email, name: TEST_USER.name, role: TEST_USER.role },
};

describe('POST /api/auth/login', () => {
  beforeEach(() => mockAuthService.login.mockReset());

  test.each([
    ['no body', {}],
    ['email only', { email: 'analyst@test.local' }],
    ['password only', { password: 'x' }],
    ['email as an object', { email: { $ne: '' }, password: 'x' }],
    ['email as an array', { email: ['a@test.local'], password: 'x' }],
    ['password as a number', { email: 'analyst@test.local', password: 12345 }],
    ['password as an object', { email: 'analyst@test.local', password: { a: 1 } }],
    ['an over-long email', { email: `${'a'.repeat(250)}@test.local`, password: 'x' }],
    ['an over-long password', { email: 'analyst@test.local', password: 'x'.repeat(1025) }],
  ])('returns 400 for %s and never calls the login service', async (_label, body) => {
    const res = await request(buildApp()).post('/api/auth/login').send(body);
    expect(res.status).toBe(400);
    expect(mockAuthService.login).not.toHaveBeenCalled();
  });

  test('wrong credentials return 401 with a generic message and set no cookie', async () => {
    mockAuthService.login.mockRejectedValue(new AppError('Invalid email or password', 401));
    const res = await request(buildApp()).post('/api/auth/login')
      .send({ email: 'unknown@test.local', password: 'bad' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid email or password');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  test('success returns the user only; the token is an httpOnly SameSite=Strict cookie', async () => {
    mockAuthService.login.mockResolvedValue(LOGIN_RESULT);
    const res = await request(buildApp()).post('/api/auth/login')
      .send({ email: 'analyst@test.local', password: 'correct' });

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(TEST_USER.id);
    expect(res.body.token).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(TEST_TOKEN);

    const cookie = res.headers['set-cookie'].join(';');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).not.toMatch(/;\s*Secure/i); // not production
  });

  test('in production the cookie is also marked Secure', async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    let prodApp;
    jest.isolateModules(() => {
      prodApp = buildApp(require('../src/routes/auth'));
    });
    process.env.NODE_ENV = previous;

    mockAuthService.login.mockResolvedValue(LOGIN_RESULT);
    const res = await request(prodApp).post('/api/auth/login')
      .send({ email: 'analyst@test.local', password: 'correct' });
    expect(res.headers['set-cookie'].join(';')).toMatch(/;\s*Secure/i);
  });
});

describe('POST /api/auth/logout', () => {
  beforeEach(() => {
    mockUsers.findById.mockReset();
    mockUsers.findById.mockResolvedValue(TEST_USER);
  });

  test('requires a session', async () => {
    const res = await request(buildApp()).post('/api/auth/logout');
    expect(res.status).toBe(401);
  });

  test('clears the mdd_jwt cookie', async () => {
    const res = await request(buildApp()).post('/api/auth/logout')
      .set('Cookie', `mdd_jwt=${TEST_TOKEN}`);
    expect(res.status).toBe(200);
    const cookie = res.headers['set-cookie'].find(c => c.startsWith('mdd_jwt='));
    expect(cookie).toMatch(/^mdd_jwt=;/);
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });
});

describe('POST /api/auth/refresh', () => {
  const now = () => Math.floor(Date.now() / 1000);
  const sign = (extra = {}) => jwt.sign(
    { userId: TEST_USER.id, orgId: TEST_USER.org_id, email: TEST_USER.email, role: TEST_USER.role, ...extra },
    config.jwt.secret,
    { expiresIn: config.jwt.expiry }
  );

  beforeEach(() => {
    mockUsers.findById.mockReset();
    mockUsers.findById.mockResolvedValue(TEST_USER);
  });

  test('issues a new token for an active session and keeps the original login time', async () => {
    const authAt = now() - 3600; // logged in an hour ago
    const res = await request(buildApp()).post('/api/auth/refresh')
      .set('Cookie', `mdd_jwt=${sign({ authAt })}`);

    expect(res.status).toBe(200);
    const fresh = jwt.decode(tokenFrom(res));
    expect(fresh.authAt).toBe(authAt);
    expect(fresh.userId).toBe(TEST_USER.id);
    expect(fresh.exp - fresh.iat).toBe(config.jwt.expiry);
  });

  test('refuses once the absolute session limit has passed, however active the user is', async () => {
    const authAt = now() - config.jwt.maxSessionSeconds - 60;
    const res = await request(buildApp()).post('/api/auth/refresh')
      .set('Cookie', `mdd_jwt=${sign({ authAt })}`);
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/Session expired/);
    expect(tokenFrom(res)).toBeNull();
  });

  test('an expired token (idle past the timeout) cannot be refreshed', async () => {
    const expired = jwt.sign({ userId: TEST_USER.id, role: 'analyst' }, config.jwt.secret, { expiresIn: '-1s' });
    const res = await request(buildApp()).post('/api/auth/refresh').set('Cookie', `mdd_jwt=${expired}`);
    expect(res.status).toBe(401);
  });

  test('a deactivated user cannot refresh', async () => {
    mockUsers.findById.mockResolvedValue({ ...TEST_USER, is_active: false });
    const res = await request(buildApp()).post('/api/auth/refresh').set('Cookie', `mdd_jwt=${sign()}`);
    expect(res.status).toBe(401);
    expect(tokenFrom(res)).toBeNull();
  });

  test('requires a session', async () => {
    const res = await request(buildApp()).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });
});

describe('Password reset', () => {
  // The endpoints do not exist yet. These are visible reminders, not passing tests.
  test.todo('POST /auth/password-reset accepts an email and returns the same response whether or not the account exists');
  test.todo('POST /auth/password-reset/:token rejects expired or reused tokens and enforces the password policy');
});
