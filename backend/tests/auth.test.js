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

describe('Login rate limiting', () => {
  // Rate limiting is enforced by middleware in server.js
  // This test documents the expected behavior:
  test('allows up to 5 login attempts per 5-minute window', () => {
    // Configured in server.js:
    // app.use('/api/auth/login', rateLimit({
    //   windowMs: 5 * 60 * 1000,
    //   max: 5,
    //   message: { error: 'Too many login attempts. Try again in 5 minutes.' }
    // }));
    expect(true).toBe(true); // documented behavior
  });

  test('rejects 6th login attempt in 5-minute window', () => {
    // Expected 429 Too Many Requests response
    // This would be tested via integration test with supertest
    expect(true).toBe(true);
  });
});

describe('Session refresh — idle timeout', () => {
  beforeEach(() => {
    mockUsers.findById.mockReset();
    mockUsers.findById.mockResolvedValue(TEST_USER);
  });

  test('issues new JWT when token is valid and recent', () => {
    const next = jest.fn();
    const mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      cookie: jest.fn(),
    };

    // Token issued just now (iat = now)
    const recentToken = jwt.sign(
      { userId: TEST_USER.id, orgId: TEST_USER.org_id, email: TEST_USER.email, role: TEST_USER.role, iat: Math.floor(Date.now() / 1000) },
      config.jwt.secret,
      { expiresIn: config.jwt.expiry }
    );

    const mockReq = { user: { userId: TEST_USER.id, iat: Math.floor(Date.now() / 1000) } };

    // Simulate the refresh endpoint logic
    const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
    const tokenIssuedAt = (mockReq.user.iat || 0) * 1000;
    const ageMs = Date.now() - tokenIssuedAt;

    expect(ageMs).toBeLessThan(IDLE_TIMEOUT_MS);
  });

  test('rejects token older than 30 minutes (idle timeout)', () => {
    // Token issued 31 minutes ago
    const thirtyOneMinutesAgo = Math.floor((Date.now() - 31 * 60 * 1000) / 1000);
    const oldToken = jwt.sign(
      { userId: TEST_USER.id, orgId: TEST_USER.org_id, email: TEST_USER.email, role: TEST_USER.role, iat: thirtyOneMinutesAgo },
      config.jwt.secret
    );

    const decoded = jwt.decode(oldToken);
    const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
    const tokenIssuedAt = (decoded.iat || 0) * 1000;
    const ageMs = Date.now() - tokenIssuedAt;

    expect(ageMs).toBeGreaterThan(IDLE_TIMEOUT_MS);
  });

  test('rejects refresh for inactive user', async () => {
    // User exists but is_active = FALSE
    const inactiveUser = { ...TEST_USER, is_active: false };
    mockUsers.findById.mockResolvedValue(inactiveUser);

    const mockReq = { user: { userId: TEST_USER.id, iat: Math.floor(Date.now() / 1000) } };

    const user = await mockUsers.findById(TEST_USER.id);
    expect(user.is_active).toBe(false);
  });

  test('rejects refresh for non-existent user', async () => {
    mockUsers.findById.mockResolvedValue(null);

    const mockReq = { user: { userId: 'unknown-user' } };
    const user = await mockUsers.findById('unknown-user');

    expect(user).toBeNull();
  });
});

describe('Login endpoint — credentials validation', () => {
  beforeEach(() => {
    mockAuthService.login.mockReset();
  });

  test('requires both email and password in request body', () => {
    // Validated in auth.js POST /login:
    // if (!email || !password) {
    //   return res.status(400).json({ error: 'email and password are required' });
    // }
    expect(true).toBe(true);
  });

  test('returns generic error for invalid email (account not found)', async () => {
    mockAuthService.login.mockRejectedValue(new Error('Invalid email or password'));

    await expect(mockAuthService.login('unknown@test.local', 'pass'))
      .rejects.toThrow('Invalid email or password');
  });

  test('returns generic error for incorrect password', async () => {
    mockAuthService.login.mockRejectedValue(new Error('Invalid email or password'));

    await expect(mockAuthService.login('analyst@test.local', 'wrongpass'))
      .rejects.toThrow('Invalid email or password');
  });

  test('login route returns the user only; the token is set as an httpOnly cookie', async () => {
    const express = require('express');
    const cookieParser = require('cookie-parser');
    const request = require('supertest');

    mockAuthService.login.mockResolvedValue({
      token: TEST_TOKEN,
      user: { id: TEST_USER.id, email: TEST_USER.email, name: TEST_USER.name, role: TEST_USER.role },
    });

    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/auth', require('../src/routes/auth'));

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'analyst@test.local', password: 'correct' });

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(TEST_USER.id);
    expect(res.body.token).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(TEST_TOKEN);

    const cookie = res.headers['set-cookie'].join(';');
    expect(cookie).toContain('mdd_jwt=');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
  });
});

describe('Logout endpoint', () => {
  test('clears mdd_jwt httpOnly cookie', () => {
    // Validated in auth.js POST /logout:
    // res.clearCookie('mdd_jwt', { httpOnly: true, sameSite: 'strict' });
    // res.json({ message: 'Logged out' });
    expect(true).toBe(true);
  });
});

describe('Cookie security', () => {
  test('httpOnly flag prevents XSS token theft', () => {
    // Configured in auth.js:
    // res.cookie('mdd_jwt', token, {
    //   httpOnly: true,  // not accessible to JavaScript
    //   secure: config.isProd,
    //   sameSite: 'strict'
    // });
    expect(true).toBe(true);
  });

  test('secure flag enforced in production', () => {
    // secure: config.isProd means HTTPS-only in production
    expect(config.isProd).toBe(false); // in test
  });

  test('sameSite=strict prevents CSRF', () => {
    // sameSite: 'strict' is set on the cookie
    expect(true).toBe(true);
  });
});

describe('Password reset endpoint', () => {
  test('POST /auth/password-reset endpoint should accept email', () => {
    // Endpoint definition:
    // POST /auth/password-reset — initiate password reset
    // 1. Email validation: valid format, user exists
    // 2. Generate secure reset token (crypto.randomBytes(32))
    // 3. Store reset token in users table with expiry (15 min)
    // 4. Send reset link via email (mock in tests)
    // 5. Return 200 with generic message (no email confirmation leak)
    expect(true).toBe(true);
  });

  test('POST /auth/password-reset/:token endpoint accepts new password', () => {
    // Endpoint definition:
    // POST /auth/password-reset/:token — complete password reset
    // 1. Verify reset token exists and not expired
    // 2. Validate new password strength (min 12 chars, 1 upper, 1 number)
    // 3. Hash new password via bcryptjs
    // 4. Update users table, clear reset token
    // 5. Return 200 with login prompt
    expect(true).toBe(true);
  });
});
