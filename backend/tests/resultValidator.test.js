'use strict';

const {
  validateResult, applyFacts, CHECK_IDS, NOT_ASSESSED_CHECKS, NOT_ASSESSED_TEXT,
} = require('../src/services/resultValidator');

function raw(overrides = {}) {
  const checks = {};
  for (const id of CHECK_IDS) checks[id] = { status: 'PASS', finding: `${id} ok`, assessment: 'detail' };
  return {
    merchantName: 'Acme',
    domain: 'https://acme.test',
    summary: 'Fine.',
    overallRisk: 'LOW',
    suggested_disposition: 'APPROVE',
    mcc: { code: '5732', description: 'Electronics' },
    merchantDetails: { brandName: 'Acme' },
    checks,
    keyFlags: ['a'],
    conditions: [],
    ...overrides,
  };
}

describe('validateResult', () => {
  test('accepts a well-formed result', () => {
    const r = validateResult(raw());
    expect(r.overallRisk).toBe('LOW');
    expect(Object.keys(r.checks)).toHaveLength(16);
  });

  test('rejects an invalid overallRisk', () => {
    expect(() => validateResult(raw({ overallRisk: 'SUPER SAFE' }))).toThrow(/overallRisk/);
  });

  test('rejects an invalid disposition', () => {
    expect(() => validateResult(raw({ suggested_disposition: 'WAVE THROUGH' }))).toThrow(/disposition/);
  });

  test('rejects non-object input', () => {
    expect(() => validateResult('hello')).toThrow();
    expect(() => validateResult(null)).toThrow();
    expect(() => validateResult([])).toThrow();
  });

  test('unknown check status becomes INFO', () => {
    const input = raw();
    input.checks.banned.status = 'AMAZING';
    expect(validateResult(input).checks.banned.status).toBe('INFO');
  });

  test('missing checks are filled in', () => {
    const input = raw();
    delete input.checks.licence;
    expect(validateResult(input).checks.licence.status).toBe('INFO');
  });

  test('strings are cut to database column limits', () => {
    const r = validateResult(raw({ merchantName: 'x'.repeat(1000) }));
    expect(r.merchantName.length).toBeLessThanOrEqual(255);
  });

  test('a non 4-digit MCC code is dropped', () => {
    expect(validateResult(raw({ mcc: { code: '5732-LONG-INVENTED', description: 'x' } })).mcc).toBeNull();
  });

  test('unknown top-level fields are removed', () => {
    const r = validateResult(raw({ __proto_evil: 'x', approvedByAdmin: true }));
    expect(r.approvedByAdmin).toBeUndefined();
    expect(r.__proto_evil).toBeUndefined();
  });
});

describe('applyFacts', () => {
  const base = () => validateResult(raw());

  test('data-less checks are forced to Not assessed regardless of model output', () => {
    const r = applyFacts(base(), {});
    for (const id of NOT_ASSESSED_CHECKS) {
      expect(r.checks[id].status).toBe('INFO');
      expect(r.checks[id].finding).toBe(NOT_ASSESSED_TEXT);
    }
  });

  test('redirect to a different domain is a CAUTION decided in code', () => {
    const r = applyFacts(base(), { url: 'https://acme.test', finalUrl: 'https://other.example/' });
    expect(r.checks.redirect.status).toBe('CAUTION');
    expect(r.checks.redirect.finding).toContain('other.example');
  });

  test('www redirect on the same domain passes', () => {
    const r = applyFacts(base(), { url: 'https://acme.test', finalUrl: 'https://www.acme.test/' });
    expect(r.checks.redirect.status).toBe('PASS');
  });

  test('mandatory cannot PASS when the site has no policy links', () => {
    const r = applyFacts(base(), { links: ['https://acme.test/products'] });
    expect(r.checks.mandatory.status).toBe('CAUTION');
  });

  test('mandatory stays PASS when policy links exist', () => {
    const r = applyFacts(base(), { links: ['https://acme.test/privacy-policy'] });
    expect(r.checks.mandatory.status).toBe('PASS');
  });
});
