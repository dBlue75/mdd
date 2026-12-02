'use strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://x:x@localhost/x';
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.JWT_SECRET = 'test-secret-min-32-characters-padding';

const { buildHtml } = require('../src/services/pdfService');

const EVIL = '<script>alert(1)</script><img src=x onerror=alert(2)>';

describe('buildHtml — untrusted content is escaped', () => {
  const html = buildHtml({
    merchantName: EVIL,
    domain: EVIL,
    summary: EVIL,
    overallRisk: EVIL,
    keyFlags: [EVIL],
    conditions: [EVIL],
    mcc: { code: EVIL, description: EVIL },
    merchantDetails: { brandName: EVIL, legalEntity: EVIL, registeredAddress: EVIL },
    checks: {
      redirect: { status: 'PASS', finding: EVIL, assessment: EVIL },
      banned: { status: 'FAIL', finding: EVIL },
    },
  });

  test('no raw script or event-handler markup survives', () => {
    expect(html).not.toMatch(/<script>alert/);
    expect(html).not.toMatch(/<img src=x/);
  });

  test('content is rendered as visible escaped text', () => {
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  test('contains no script tag at all before the route adds its own', () => {
    expect(html).not.toMatch(/<script/i);
  });
});
