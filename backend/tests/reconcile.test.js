'use strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://x:x@localhost/x';
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.JWT_SECRET = 'test-secret-min-32-characters-padding';

jest.useFakeTimers();

const mockFindStuck = jest.fn();
const mockEnqueue = jest.fn();
const mockQuery = jest.fn();
const mockIsLive = jest.fn().mockResolvedValue(false);
const mockIncrement = jest.fn().mockResolvedValue();
const mockFail = jest.fn().mockResolvedValue(true);

jest.mock('../src/config/database', () => ({ query: (...a) => mockQuery(...a) }));
jest.mock('../src/models', () => ({
  Cases: {
    findStuck: (...a) => mockFindStuck(...a),
    incrementReconcileAttempts: (...a) => mockIncrement(...a),
    failIfUnfinished: (...a) => mockFail(...a),
  },
}));
jest.mock('../src/queue/index', () => ({
  enqueueCheck: (...a) => mockEnqueue(...a),
  isJobLive: (...a) => mockIsLive(...a),
}));

const { startReconciler, reconcileOnce, MAX_ATTEMPTS } = require('../src/queue/reconcile');

describe('reconciler', () => {
  afterEach(() => {
    jest.clearAllMocks();
    mockIsLive.mockResolvedValue(false);
  });

  test('re-queues a stuck case and counts the attempt', async () => {
    mockFindStuck.mockResolvedValue([{ id: 'c1', domain: 'https://a.test', enable_monitoring: false, reconcile_attempts: 1 }]);
    await reconcileOnce();
    expect(mockEnqueue).toHaveBeenCalledWith('c1', 'https://a.test', { enableMonitoring: false });
    expect(mockIncrement).toHaveBeenCalledWith('c1');
    expect(mockFail).not.toHaveBeenCalled();
  });

  test(`marks a case failed instead of re-queuing once it has been rescued ${MAX_ATTEMPTS} times`, async () => {
    mockFindStuck.mockResolvedValue([{ id: 'c1', domain: 'https://a.test', reconcile_attempts: MAX_ATTEMPTS }]);
    await reconcileOnce();
    expect(mockEnqueue).not.toHaveBeenCalled();
    expect(mockIncrement).not.toHaveBeenCalled();
    expect(mockFail).toHaveBeenCalledWith('c1', expect.stringContaining(`after ${MAX_ATTEMPTS} automatic retries`));
  });

  test('leaves a case alone while its job is still queued or running, without counting an attempt', async () => {
    mockFindStuck.mockResolvedValue([{ id: 'c1', domain: 'https://a.test', reconcile_attempts: MAX_ATTEMPTS }]);
    mockIsLive.mockResolvedValue(true);
    await reconcileOnce();
    expect(mockEnqueue).not.toHaveBeenCalled();
    expect(mockIncrement).not.toHaveBeenCalled();
    expect(mockFail).not.toHaveBeenCalled();
  });

  test('one failing case does not stop the others', async () => {
    mockFindStuck.mockResolvedValue([
      { id: 'bad', domain: 'https://a.test', reconcile_attempts: 0 },
      { id: 'good', domain: 'https://b.test', reconcile_attempts: 0 },
    ]);
    mockEnqueue.mockRejectedValueOnce(new Error('redis down')).mockResolvedValueOnce('job');
    await reconcileOnce();
    expect(mockIncrement).toHaveBeenCalledTimes(1);
    expect(mockIncrement).toHaveBeenCalledWith('good');
  });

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

  test('also picks up cases stuck in pending, and returns the attempt count', () => {
    const fs = require('fs');
    const src = fs.readFileSync(require.resolve('../src/models/index.js'), 'utf8');
    const stuckFn = src.slice(src.indexOf('async findStuck'), src.indexOf('async incrementReconcileAttempts'));
    expect(stuckFn).toMatch(/status = 'pending'\s+AND created_at/);
    expect(stuckFn).toContain('reconcile_attempts');
  });

  test('failing a stuck case never overwrites a case that finished meanwhile', () => {
    const fs = require('fs');
    const src = fs.readFileSync(require.resolve('../src/models/index.js'), 'utf8');
    const failFn = src.slice(src.indexOf('async failIfUnfinished'), src.indexOf('async setPdfKey'));
    expect(failFn).toContain("status IN ('pending', 'processing')");
  });
});
