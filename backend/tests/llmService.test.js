'use strict';

/**
 * US-3.1 — LLM Service unit tests
 *
 * These tests exercise the JSON-parsing and output-validation logic without
 * hitting the real Anthropic API.  The Anthropic SDK is mocked so tests run
 * offline and deterministically.
 */

// ── Env stubs required before any module loads ────────────────────────────────
process.env.DATABASE_URL    = 'postgresql://test:test@localhost:5432/test';
process.env.ANTHROPIC_API_KEY = 'sk-test-00000000000000000000000000000000';
process.env.JWT_SECRET      = 'test-secret-at-least-32-characters-long!!';

// ── Mock the Anthropic SDK ────────────────────────────────────────────────────
// These tests are about parsing and prompt safety, so they run a single voter.
// Voting has its own tests (voting.test.js, llmVoting.test.js).
process.env.ANTHROPIC_MODELS = 'claude-haiku-5-5';

const mockCreate = jest.fn();
jest.mock('@anthropic-ai/sdk', () => jest.fn().mockImplementation(() => ({
  messages: { create: (...args) => mockCreate(...args) },
})));

const { analyzeMerchant, SYSTEM_PROMPT } = require('../src/services/llmService');

// Helper: build a fake Anthropic response wrapping the given text
function fakeResponse(text, stopReason = 'end_turn') {
  return {
    content:     [{ type: 'text', text }],
    stop_reason: stopReason,
    usage:       { input_tokens: 400, output_tokens: 300 },
  };
}

// Canonical valid 16-check result
const VALID_RESULT = {
  merchantName: 'Acme Store',
  domain: 'https://acme.example.com',
  summary: 'Acme Store is a legitimate Indian e-commerce merchant selling electronics. No prohibited content detected. Recommended for approval.',
  overallRisk: 'LOW',
  suggested_disposition: 'APPROVE',
  mcc: { code: '5732', description: 'Electronics Stores' },
  checks: {
    redirect:       { status: 'PASS',    finding: 'Domain resolves directly without redirect.' },
    banned:         { status: 'PASS',    finding: 'No prohibited products detected.' },
    bizmodel:       { status: 'PASS',    finding: 'Clear electronics retail business model.' },
    mcc:            { status: 'PASS',    finding: 'MCC 5732 (Electronics Stores) is a strong match.' },
    mandatory:      { status: 'PASS',    finding: 'T&C, Privacy Policy, Refund Policy, and Contact page present.' },
    fake:           { status: 'PASS',    finding: 'No counterfeit product signals detected.' },
    multimodel:     { status: 'PASS',    finding: 'Single-category electronics retail; no multi-model risk.' },
    licence:        { status: 'INFO',    finding: 'No special regulatory licence required for electronics retail.' },
    reviews:        { status: 'PASS',    finding: 'Google rating 4.3/5 across 200+ reviews; no fraud complaints.' },
    traffic:        { status: 'PASS',    finding: 'Consistent monthly traffic of ~15,000 sessions.' },
    compliance:     { status: 'PASS',    finding: 'Grievance officer details and seller identity disclosed.' },
    negative:       { status: 'PASS',    finding: 'No negative news or legal proceedings found.' },
    ip:             { status: 'PASS',    finding: 'Domain registered to Acme Pvt Ltd, Delhi — consistent with website.' },
    domain_age:     { status: 'PASS',    finding: 'Domain registered 4 years ago; consistent with claimed history.' },
    stock_images:   { status: 'CAUTION', finding: 'Several product images appear to be stock photos; verify inventory.' },
    indian_address: { status: 'PASS',    finding: 'Registered address in New Delhi with valid GST number present.' },
  },
  keyFlags: ['Clean MCC match', 'Positive reviews', 'Stock images flagged for review'],
  conditions: [],
};

// Minimal "all 16 checks present" assertion
function assertAll16Checks(result) {
  const EXPECTED = [
    'redirect', 'banned', 'bizmodel', 'mcc', 'mandatory', 'fake', 'multimodel', 'licence',
    'reviews', 'traffic', 'compliance', 'negative', 'ip', 'domain_age', 'stock_images', 'indian_address',
  ];
  expect(result.checks).toBeDefined();
  for (const key of EXPECTED) {
    expect(result.checks[key]).toBeDefined();
    expect(['PASS', 'CAUTION', 'FAIL', 'CRITICAL', 'INFO']).toContain(result.checks[key].status);
    expect(typeof result.checks[key].finding).toBe('string');
    expect(result.checks[key].finding.length).toBeGreaterThan(0);
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('SYSTEM_PROMPT — structure', () => {
  test('contains all 16 check keys', () => {
    const keys = [
      'redirect', 'banned', 'bizmodel', 'mcc', 'mandatory', 'fake', 'multimodel', 'licence',
      'reviews', 'traffic', 'compliance', 'negative', 'ip',
      'domain_age', 'stock_images', 'indian_address',
    ];
    for (const key of keys) {
      expect(SYSTEM_PROMPT).toContain(`"${key}"`);
    }
  });

  test('uses suggested_disposition, not recommendation', () => {
    expect(SYSTEM_PROMPT).toContain('suggested_disposition');
    expect(SYSTEM_PROMPT).not.toContain('"recommendation"');
  });

  test('references Domain A, B, C groupings', () => {
    expect(SYSTEM_PROMPT).toContain('DOMAIN A');
    expect(SYSTEM_PROMPT).toContain('DOMAIN B');
    expect(SYSTEM_PROMPT).toContain('DOMAIN C');
  });

  test('covers required Indian regulatory context', () => {
    expect(SYSTEM_PROMPT).toContain('RBI');
    expect(SYSTEM_PROMPT).toContain('PECA');
    expect(SYSTEM_PROMPT).toContain('COTPA');
    expect(SYSTEM_PROMPT).toContain('Consumer Protection');
  });
});

async function run(responseText, stopReason = 'end_turn') {
  mockCreate.mockResolvedValue(fakeResponse(responseText, stopReason));
  return analyzeMerchant('https://acme.example.com', 'some scraped content');
}

beforeEach(() => mockCreate.mockReset());

describe('analyzeMerchant — happy path', () => {
  test('parses clean JSON response', async () => {
    const result = await run(JSON.stringify(VALID_RESULT));
    expect(result.merchantName).toBe('Acme Store');
    expect(result.suggested_disposition).toBe('APPROVE');
    expect(result.overallRisk).toBe('LOW');
    assertAll16Checks(result);
  });
});

describe('analyzeMerchant — JSON parsing edge cases', () => {
  test('strips markdown code fences before parsing', async () => {
    const result = await run('```json\n' + JSON.stringify(VALID_RESULT) + '\n```');
    expect(result.merchantName).toBe('Acme Store');
    assertAll16Checks(result);
  });

  test('extracts JSON from preamble text', async () => {
    const result = await run('Here is the analysis:\n\n' + JSON.stringify(VALID_RESULT));
    expect(result.suggested_disposition).toBe('APPROVE');
  });

  test('uses jsonrepair to fix trailing commas', async () => {
    const broken = JSON.stringify(VALID_RESULT).replace('"conditions":[]', '"conditions":[],');
    expect(broken).not.toBe(JSON.stringify(VALID_RESULT)); // the corruption was really applied
    expect(() => JSON.parse(broken)).toThrow();
    const result = await run(broken);
    expect(result.merchantName).toBe('Acme Store');
  });

  test('throws when response is truncated (stop_reason=max_tokens)', async () => {
    await expect(run(JSON.stringify(VALID_RESULT).slice(0, 100), 'max_tokens'))
      .rejects.toThrow(/cut off/i);
  });

  test('throws after all retries on unparseable output', async () => {
    await expect(run('not json at all %%%')).rejects.toThrow();
    expect(mockCreate.mock.calls.length).toBeGreaterThan(1);
  });
});

describe('analyzeMerchant — high-risk output', () => {
  test('parses CRITICAL risk with DECLINE disposition', async () => {
    const highRiskResult = {
      ...VALID_RESULT,
      overallRisk: 'CRITICAL',
      suggested_disposition: 'DECLINE',
      checks: {
        ...VALID_RESULT.checks,
        banned: { status: 'CRITICAL', finding: 'Site sells tobacco products, violating COTPA 2003.' },
        negative: { status: 'FAIL', finding: 'ED investigation reported in national media.' },
        domain_age: { status: 'FAIL', finding: 'Domain registered 3 weeks ago; high-risk signal.' },
      },
      keyFlags: ['COTPA violation', 'ED investigation', 'New domain'],
    };
    const result = await run(JSON.stringify(highRiskResult));
    expect(result.overallRisk).toBe('CRITICAL');
    expect(result.suggested_disposition).toBe('DECLINE');
    expect(result.checks.banned.status).toBe('CRITICAL');
    assertAll16Checks(result);
  });
});

describe('analyzeMerchant — APPROVE WITH CONDITIONS', () => {
  test('returns conditions array when disposition is APPROVE WITH CONDITIONS', async () => {
    const conditionalResult = {
      ...VALID_RESULT,
      overallRisk: 'MEDIUM',
      suggested_disposition: 'APPROVE WITH CONDITIONS',
      conditions: [
        'Merchant must provide FSSAI licence within 30 days',
        'Update grievance officer details on the website',
      ],
    };
    const result = await run(JSON.stringify(conditionalResult));
    expect(result.suggested_disposition).toBe('APPROVE WITH CONDITIONS');
    expect(result.conditions.length).toBe(2);
    assertAll16Checks(result);
  });
});
