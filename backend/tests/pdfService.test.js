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

describe('buildHtml - key flag icons come from the tone, not from keywords', () => {
  const { CHECK_IDS, applyFacts } = require('../src/services/resultValidator');
  const checks = Object.fromEntries(CHECK_IDS.map(id => [id, { status: 'PASS', finding: 'ok', assessment: 'ok' }]));
  const render = (keyFlags) => buildHtml({ merchantName: 'A', domain: 'a.test', overallRisk: 'LOW', suggested_disposition: 'APPROVE', checks, keyFlags });
  const iconFor = (html, text) => {
    const row = html.split('<li ').find(r => r.includes(text));
    return row.match(/font-weight:900">([^<]+)</)[1];
  };

  test('positive shows a tick, negative a cross, neutral a dot', () => {
    const html = render([
      { text: 'flag-pos', tone: 'positive' },
      { text: 'flag-neg', tone: 'negative' },
      { text: 'flag-neu', tone: 'neutral' },
    ]);
    expect(iconFor(html, 'flag-pos')).toBe('✓');
    expect(iconFor(html, 'flag-neg')).toBe('✕');
    expect(iconFor(html, 'flag-neu')).toBe('·');
  });

  test('a negative flag containing the words verified and confirmed is not given a tick', () => {
    const html = render([{ text: 'Refund policy not confirmed; GST must be verified', tone: 'negative' }]);
    expect(iconFor(html, 'Refund policy not confirmed')).toBe('✕');
  });

  test('old plain-string flags render as neutral dots', () => {
    const html = render(['Verified and compliant merchant']);
    expect(iconFor(html, 'Verified and compliant')).toBe('·');
  });
});

describe('buildHtml - Not assessed badge, one name for the verdict, readable summary', () => {
  const { CHECK_IDS, applyFacts } = require('../src/services/resultValidator');
  const allPass = Object.fromEntries(CHECK_IDS.map(id => [id, { status: 'PASS', finding: 'ok', assessment: 'ok' }]));
  const result = applyFacts({
    merchantName: 'A', domain: 'a.test', overallRisk: 'LOW', suggested_disposition: 'APPROVE',
    checks: allPass, keyFlags: [], conditions: [],
  }, {});
  const html = buildHtml(result);

  test('data-less checks show a grey NOT ASSESSED badge, not INFO', () => {
    expect(html).toContain('– NOT ASSESSED');
    expect(html).not.toMatch(/>\s*i INFO\s*</);
  });

  test('the verdict is called Recommendation, never Disposition', () => {
    expect(html).toContain('>Recommendation</div>');
    expect(html).not.toMatch(/>Disposition</);
  });

  test('the check summary lists each count on its own line so nothing wraps mid-phrase', () => {
    const box = html.slice(html.indexOf('>Check Summary<'));
    expect(box).toContain('>6 NOT ASSESSED</div>');
    expect(box).toContain('white-space:nowrap');
  });
});

describe('report colours', () => {
  const html = buildHtml({
    merchantName: 'Shop', domain: 'shop.test', overallRisk: 'MEDIUM', suggested_disposition: 'APPROVE WITH CONDITIONS',
    summary: 'ok', checks: {}, keyFlags: [], conditions: [],
  });

  test('asks the browser to keep background colours when printing or saving as PDF', () => {
    expect(html).toContain('print-color-adjust:exact');
    expect(html).toContain('-webkit-print-color-adjust:exact');
  });

  test('uses the blue palette and no longer the old teal one', () => {
    expect(html).toContain('#004AAD');
    expect(html).toContain('#0A1F44');
    expect(html).not.toMatch(/#028090|#00A896|#F5F5F5/i);
  });

  test('uses the current product descriptor', () => {
    expect(html).toContain('Merchant Due Diligence');
    expect(html).not.toContain('Merchant Intelligence Platform');
  });
});
