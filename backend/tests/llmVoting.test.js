'use strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://x:x@localhost/x';
process.env.ANTHROPIC_API_KEY = 'sk-test-00000000000000000000000000000000';
process.env.JWT_SECRET = 'test-secret-min-32-characters-padding';

const mockCreate = jest.fn();
jest.mock('@anthropic-ai/sdk', () => jest.fn().mockImplementation(() => ({
  messages: { create: (...a) => mockCreate(...a) },
})));

const { CHECK_IDS } = require('../src/services/resultValidator');

function okResponse({ risk = 'LOW', disposition = 'APPROVE', statuses = {} } = {}) {
  const checks = {};
  for (const id of CHECK_IDS) checks[id] = { status: statuses[id] || 'PASS', finding: 'ok', assessment: 'ok' };
  const body = {
    merchantName: 'Acme', domain: 'd', summary: 's', overallRisk: risk, suggested_disposition: disposition,
    mcc: { code: '5732', description: 'E' }, checks, keyFlags: [], conditions: [],
  };
  return { content: [{ type: 'text', text: JSON.stringify(body) }], stop_reason: 'end_turn', usage: {} };
}

// Loads a fresh llmService with the given ANTHROPIC_MODELS (config reads it at load time).
function load(models) {
  process.env.ANTHROPIC_MODELS = models;
  jest.resetModules();
  return require('../src/services/llmService');
}

const THREE = 'claude-haiku-5-5,claude-haiku-5-5,claude-haiku-5-5';

describe('three-voter assessment', () => {
  beforeEach(() => mockCreate.mockReset());

  test('makes one call per voter with the configured model, and sends no temperature', async () => {
    const { analyzeMerchant } = load(THREE);
    mockCreate.mockResolvedValue(okResponse());

    await analyzeMerchant('https://acme.test', 'content');

    expect(mockCreate).toHaveBeenCalledTimes(3);
    for (const [args] of mockCreate.mock.calls) {
      expect(args.model).toBe('claude-haiku-5-5');
      // Claude 5 models reject the temperature parameter (HTTP 400), so it must not be sent.
      expect(args).not.toHaveProperty('temperature');
    }
  });

  test('the majority decides when the voters disagree', async () => {
    const { analyzeMerchant } = load(THREE);
    mockCreate
      .mockResolvedValueOnce(okResponse({ risk: 'HIGH', disposition: 'DECLINE', statuses: { banned: 'FAIL' } }))
      .mockResolvedValueOnce(okResponse())
      .mockResolvedValueOnce(okResponse());

    const r = await analyzeMerchant('https://acme.test', 'content');

    expect(r.overallRisk).toBe('LOW');
    expect(r.suggested_disposition).toBe('APPROVE');
    expect(r.checks.banned.status).toBe('PASS');
    expect(r.voting).toMatchObject({ voters: 3, unanimous: false });
  });

  test('one voter failing is tolerated: the other two are combined', async () => {
    const { analyzeMerchant } = load(THREE);
    let n = 0;
    mockCreate.mockImplementation(async () => {
      if (n++ < 2) return okResponse();
      throw new Error('voter three is down');
    });

    const r = await analyzeMerchant('https://acme.test', 'content');

    expect(r.voting.voters).toBe(2);
    expect(r.overallRisk).toBe('LOW');
  }, 15000);

  test('two voters failing fails the check with the underlying error', async () => {
    const { analyzeMerchant } = load(THREE);
    let n = 0;
    mockCreate.mockImplementation(async () => {
      if (n++ < 1) return okResponse();
      throw new Error('api unavailable');
    });

    await expect(analyzeMerchant('https://acme.test', 'content')).rejects.toThrow('api unavailable');
  }, 15000);

  test('an unparseable answer from one voter does not sink the check', async () => {
    const { analyzeMerchant } = load(THREE);
    let n = 0;
    mockCreate.mockImplementation(async () => {
      if (n++ < 2) return okResponse();
      return { content: [{ type: 'text', text: 'not json %%%' }], stop_reason: 'end_turn', usage: {} };
    });

    const r = await analyzeMerchant('https://acme.test', 'content');
    expect(r.voting.voters).toBe(2);
  }, 15000);
});

describe('single-model mode', () => {
  beforeEach(() => mockCreate.mockReset());

  test('one model means one call, no temperature, and no voting record', async () => {
    const { analyzeMerchant } = load('claude-haiku-5-5');
    mockCreate.mockResolvedValue(okResponse());

    const r = await analyzeMerchant('https://acme.test', 'content');

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate.mock.calls[0][0]).not.toHaveProperty('temperature');
    expect(r.voting).toBeUndefined();
  });

  test('the older single ANTHROPIC_MODEL setting still works', () => {
    delete process.env.ANTHROPIC_MODELS;
    process.env.ANTHROPIC_MODEL = 'claude-sonnet-5-5';
    jest.resetModules();
    jest.doMock('dotenv', () => ({ config: () => ({}) })); // ignore any local .env file
    expect(require('../src/config').anthropic.models).toEqual(['claude-sonnet-5-5']);
    jest.dontMock('dotenv');
    delete process.env.ANTHROPIC_MODEL;
  });

  test('with nothing set the default is three Haiku voters', () => {
    delete process.env.ANTHROPIC_MODELS;
    delete process.env.ANTHROPIC_MODEL;
    jest.resetModules();
    jest.doMock('dotenv', () => ({ config: () => ({}) })); // ignore any local .env file
    expect(require('../src/config').anthropic.models).toEqual(['claude-haiku-5-5', 'claude-haiku-5-5', 'claude-haiku-5-5']);
    jest.dontMock('dotenv');
  });

  test('more than five voters is rejected, because each one is a paid call', () => {
    process.env.ANTHROPIC_MODELS = 'a,b,c,d,e,f';
    jest.resetModules();
    expect(() => require('../src/config')).toThrow(/maximum is 5/);
  });
});
