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

describe('buildHtml — honest data coverage', () => {
  const { applyFacts, NOT_ASSESSED_CHECKS, CHECK_IDS } = require('../src/services/resultValidator');

  const allPass = Object.fromEntries(CHECK_IDS.map(id => [id, { status: 'PASS', finding: 'ok', assessment: 'ok' }]));
  const base = { merchantName: 'Acme', domain: 'acme.test', overallRisk: 'LOW', suggested_disposition: 'APPROVE', checks: allPass };

  // The same pipeline step that runs in production marks the data-less checks.
  const realistic = applyFacts(base, {});

  test('never names data sources the pipeline does not use', () => {
    const html = buildHtml(realistic);
    expect(html).not.toMatch(/similarweb|alexa|whois/i);
  });

  test('states how many checks were actually assessed and which were not', () => {
    const html = buildHtml(realistic);
    const assessed = CHECK_IDS.length - NOT_ASSESSED_CHECKS.length;
    expect(html).toContain(`${assessed} of ${CHECK_IDS.length} checks were assessed`);
    expect(html).toContain(`${NOT_ASSESSED_CHECKS.length} NOT ASSESSED`);
    expect(html).toContain('integrated yet: B.1, B.2, B.4, B.5, C.1, C.2.');
  });

  test('Part B and C intros name the checks that were not assessed', () => {
    const html = buildHtml(realistic);
    expect(html).toContain('Not assessed in this report:</strong> B.1 Public Reviews & Reputation, B.2 Web Traffic Analysis, B.4 Negative News / Legal Exposure, B.5 IP / Domain Verification');
    expect(html).toContain('Not assessed in this report:</strong> C.1 Domain Age, C.2 Stock Image Analysis');
  });

  test('shows no coverage warning when every check was assessed', () => {
    const html = buildHtml(base);
    expect(html).not.toContain('Data coverage');
    expect(html).not.toContain('NOT ASSESSED');
    expect(html).not.toContain('Not assessed in this report');
  });
});
