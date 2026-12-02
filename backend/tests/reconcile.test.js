'use strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://x:x@localhost/x';
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.JWT_SECRET = 'test-secret-min-32-characters-padding';

jest.useFakeTimers();

const mockFindStuck = jest.fn();
const mockEnqueue = jest.fn();
const mockQuery = jest.fn();

jest.mock('../src/config/database', () => ({ query: (...a) => mockQuery(...a) }));
jest.mock('../src/models', () => ({
  Cases: { findStuck: (...a) => mockFindStuck(...a) },
}));
jest.mock('../src/queue/index', () => ({ enqueueCheck: (...a) => mockEnqueue(...a) }));

const { startReconciler } = require('../src/queue/reconcile');

describe('reconciler', () => {
  afterEach(() => jest.clearAllMocks());

  test('re-enqueues a stuck case with its original monitoring option', async () => {
    mockFindStuck.mockResolvedValue([
      { id: 'c1', domain: 'https://a.test', enable_monitoring: true },
      { id: 'c2', domain: 'https://b.test', enable_monitoring: false },
    ]);
    mockEnqueue.mockResolvedValue('job');

    const t = startReconciler();
    await jest.advanceTimersByTimeAsync(10 * 60 * 1000 + 10);
    clearInterval(t);

    expect(mockEnqueue).toHaveBeenCalledWith('c1', 'https://a.test', { enableMonitoring: true });
    expect(mockEnqueue).toHaveBeenCalledWith('c2', 'https://b.test', { enableMonitoring: false });
  });
});

describe('Cases.findStuck SQL', () => {
  test('uses processing_started_at (updated_at does not exist in the schema)', () => {
    const fs = require('fs');
    const src = fs.readFileSync(require.resolve('../src/models/index.js'), 'utf8');
    const stuckFn = src.slice(src.indexOf('async findStuck'), src.indexOf('async setPdfKey'));
    expect(stuckFn).toContain('processing_started_at');
    expect(stuckFn).not.toContain('updated_at');
  });
});
