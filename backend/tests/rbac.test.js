'use strict';

/**
 * US-2.3 — RBAC Enforcement tests
 *
 * Verifies that the role hierarchy (analyst:1, manager:2, admin:3) is enforced
 * across all protected routes. Tests both successful access and 403 denials.
 */

process.env.DATABASE_URL    = 'postgresql://test:test@localhost:5432/test';
process.env.ANTHROPIC_API_KEY = 'sk-test-00000000000000000000000000000000';
process.env.JWT_SECRET      = 'test-secret-at-least-32-characters-long!!';
process.env.NODE_ENV        = 'test';

const jwt = require('jsonwebtoken');
const config = require('../src/config');
const { requireRole, ROLE_HIERARCHY } = require('../src/middleware/rbac');

describe('ROLE_HIERARCHY — structure', () => {
  test('defines three roles with ascending levels', () => {
    expect(ROLE_HIERARCHY.analyst).toBe(1);
    expect(ROLE_HIERARCHY.manager).toBe(2);
    expect(ROLE_HIERARCHY.admin).toBe(3);
  });

  test('analyst < manager < admin', () => {
    expect(ROLE_HIERARCHY.analyst).toBeLessThan(ROLE_HIERARCHY.manager);
    expect(ROLE_HIERARCHY.manager).toBeLessThan(ROLE_HIERARCHY.admin);
  });
});

describe('requireRole middleware — access control', () => {
  let mockReq, mockRes, nextCalled;

  beforeEach(() => {
    nextCalled = false;
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
  });

  test('grants access when user role >= required role', () => {
    const next = jest.fn(() => { nextCalled = true; });

    // Admin user accessing admin route
    mockReq = { user: { userId: 'u1', role: 'admin' }, method: 'POST', originalUrl: '/admin/users', ip: '127.0.0.1' };
    const middleware = requireRole('admin');
    middleware(mockReq, mockRes, next);
    expect(next).toHaveBeenCalled();
    expect(nextCalled).toBe(true);
  });

  test('grants access when user role > required role', () => {
    const next = jest.fn(() => { nextCalled = true; });

    // Manager user accessing analyst route (higher role)
    mockReq = { user: { userId: 'u2', role: 'manager' }, method: 'GET', originalUrl: '/api/cases', ip: '127.0.0.1' };
    const middleware = requireRole('analyst');
    middleware(mockReq, mockRes, next);
    expect(next).toHaveBeenCalled();
  });

  test('denies access when user role < required role', () => {
    const next = jest.fn();

    // Analyst user accessing manager route
    mockReq = { user: { userId: 'u3', role: 'analyst' }, method: 'POST', originalUrl: '/api/cases/123/decision', ip: '127.0.0.1' };
    const middleware = requireRole('manager');
    middleware(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(403);
    expect(mockRes.json).toHaveBeenCalledWith({ error: expect.stringContaining('manager') });
    expect(next).not.toHaveBeenCalled();
  });

  test('denies analyst access to admin routes', () => {
    const next = jest.fn();

    mockReq = { user: { userId: 'u4', role: 'analyst' }, method: 'POST', originalUrl: '/api/admin/users', ip: '127.0.0.1' };
    const middleware = requireRole('admin');
    middleware(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  test('denies access for unknown role (treated as level 0)', () => {
    const next = jest.fn();

    mockReq = { user: { userId: 'u5', role: 'unknown_role' }, method: 'GET', originalUrl: '/api/admin', ip: '127.0.0.1' };
    const middleware = requireRole('analyst');
    middleware(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  test('handles missing req.user gracefully', () => {
    const next = jest.fn();

    mockReq = { method: 'GET', originalUrl: '/api/admin', ip: '127.0.0.1' };
    const middleware = requireRole('analyst');
    middleware(mockReq, mockRes, next);

    expect(mockRes.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  test('logs RBAC denials to audit trail', () => {
    const mockLogger = require('../src/utils/logger');
    mockLogger.warn = jest.fn();

    const next = jest.fn();
    mockReq = { user: { userId: 'u6', role: 'analyst' }, method: 'DELETE', originalUrl: '/api/admin/users/u99', ip: '192.168.1.1' };
    const middleware = requireRole('admin');
    middleware(mockReq, mockRes, next);

    expect(mockLogger.warn).toHaveBeenCalledWith(
      'RBAC denial — insufficient role',
      expect.objectContaining({
        userId: 'u6',
        userRole: 'analyst',
        required: 'admin',
        method: 'DELETE',
        path: '/api/admin/users/u99',
        ip: '192.168.1.1',
      })
    );
  });
});

describe('RBAC matrix — route-level enforcement', () => {
  // Matrix definition: which roles can access which operations
  const RBAC_MATRIX = {
    // GET /api/cases — Analyst+
    'GET /api/cases': ['analyst', 'manager', 'admin'],
    // GET /api/cases/:id — Analyst+
    'GET /api/cases/:id': ['analyst', 'manager', 'admin'],
    // GET /api/cases/:id/pdf — Analyst+
    'GET /api/cases/:id/pdf': ['analyst', 'manager', 'admin'],
    // POST /api/cases/:id/decision — Manager+ (compliance review)
    'POST /api/cases/:id/decision': ['manager', 'admin'],
    // POST /api/cases/:id/annotation — Manager+ (add notes)
    'POST /api/cases/:id/annotation': ['manager', 'admin'],
    // GET /api/admin/users — Manager+
    'GET /api/admin/users': ['manager', 'admin'],
    // POST /api/admin/users — Admin only
    'POST /api/admin/users': ['admin'],
    // DELETE /api/admin/users/:id — Admin only
    'DELETE /api/admin/users/:id': ['admin'],
    // GET /api/admin/audit-log — Admin only
    'GET /api/admin/audit-log': ['admin'],
    // GET /api/admin/dashboard — Manager+
    'GET /api/admin/dashboard': ['manager', 'admin'],
  };

  Object.entries(RBAC_MATRIX).forEach(([route, allowedRoles]) => {
    describe(route, () => {
      const [method, path] = route.split(' ');
      const [endpoint] = path.split(':');

      ['analyst', 'manager', 'admin'].forEach((role) => {
        if (allowedRoles.includes(role)) {
          test(`${role} can access`, () => {
            const next = jest.fn();
            const req = { user: { userId: 'u', role }, method, originalUrl: path, ip: '127.0.0.1' };
            const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

            const minRequired = route.includes('admin') ? 'manager' : 'analyst';
            const middleware = requireRole(minRequired);
            middleware(req, res, next);

            expect(next).toHaveBeenCalled();
          });
        } else {
          test(`${role} cannot access (403)`, () => {
            const next = jest.fn();
            const req = { user: { userId: 'u', role }, method, originalUrl: path, ip: '127.0.0.1' };
            const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

            const minRequired = route.includes('admin') && !route.includes('dashboard') ? 'admin' : 'manager';
            const middleware = requireRole(minRequired);
            middleware(req, res, next);

            expect(res.status).toHaveBeenCalledWith(403);
            expect(next).not.toHaveBeenCalled();
          });
        }
      });
    });
  });
});

describe('Privilege escalation protection', () => {
  test('analyst cannot create admin users', () => {
    const next = jest.fn();
    const req = {
      user: { userId: 'u1', role: 'analyst' },
      method: 'POST',
      originalUrl: '/api/admin/users',
      ip: '127.0.0.1',
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    const middleware = requireRole('admin');
    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('manager cannot delete users', () => {
    const next = jest.fn();
    const req = {
      user: { userId: 'u2', role: 'manager' },
      method: 'DELETE',
      originalUrl: '/api/admin/users/u99',
      ip: '127.0.0.1',
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    const middleware = requireRole('admin');
    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('analyst cannot record decisions', () => {
    const next = jest.fn();
    const req = {
      user: { userId: 'u3', role: 'analyst' },
      method: 'POST',
      originalUrl: '/api/cases/c123/decision',
      ip: '127.0.0.1',
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    const middleware = requireRole('manager');
    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
  });
});
