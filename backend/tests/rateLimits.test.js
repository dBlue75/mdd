'use strict';

const express = require('express');
const request = require('supertest');
const { applyRateLimits } = require('../src/middleware/rateLimits');

function makeApp(env) {
  const app = express();
  applyRateLimits(app, env);
  app.post('/api/auth/login', (req, res) => res.status(401).json({ error: 'nope' }));
  return app;
}

describe('login rate limiting', () => {
  test('production: 5 attempts are handled, the 6th is blocked with 429', async () => {
    const app = makeApp('production');
    for (let i = 0; i < 5; i++) {
      const res = await request(app).post('/api/auth/login').send({});
      expect(res.status).toBe(401);
    }
    const blocked = await request(app).post('/api/auth/login').send({});
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/Too many login attempts/);
  });

  test('development is looser but still enforced (not switched off)', async () => {
    const app = makeApp('development');
    for (let i = 0; i < 50; i++) {
      const res = await request(app).post('/api/auth/login').send({});
      expect(res.status).toBe(401);
    }
    const blocked = await request(app).post('/api/auth/login').send({});
    expect(blocked.status).toBe(429);
  });
});
