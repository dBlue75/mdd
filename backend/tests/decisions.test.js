'use strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://x:x@localhost/x';
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.JWT_SECRET = 'test-secret-min-32-characters-padding';

const mockClient = { query: jest.fn() };
const mockWithTransaction = jest.fn(async (fn) => fn(mockClient));

jest.mock('../src/config/database', () => ({
  query: jest.fn(),
  withTransaction: (fn) => mockWithTransaction(fn),
}));

const { Cases } = require('../src/models');

describe('Cases.recordDecision', () => {
  beforeEach(() => mockClient.query.mockReset());

  test('updates the case and appends a history row in one transaction', async () => {
    mockClient.query.mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValueOnce({ rowCount: 1 });

    const ok = await Cases.recordDecision('case-1', 'org-1', 'user-1', 'DECLINED', 'gst missing');

    expect(ok).toBe(true);
    expect(mockWithTransaction).toHaveBeenCalledTimes(1);
    expect(mockClient.query).toHaveBeenCalledTimes(2);
    expect(mockClient.query.mock.calls[0][0]).toMatch(/UPDATE cases/);
    expect(mockClient.query.mock.calls[0][1]).toEqual(['case-1', 'org-1', 'DECLINED', 'gst missing', 'user-1']);
    expect(mockClient.query.mock.calls[1][0]).toMatch(/INSERT INTO case_decisions/);
    expect(mockClient.query.mock.calls[1][1]).toEqual(['case-1', 'org-1', 'user-1', 'DECLINED', 'gst missing']);
  });

  test('writes nothing to history when the case is not in the organisation', async () => {
    mockClient.query.mockResolvedValueOnce({ rowCount: 0 });

    const ok = await Cases.recordDecision('case-1', 'other-org', 'user-1', 'APPROVED', null);

    expect(ok).toBe(false);
    expect(mockClient.query).toHaveBeenCalledTimes(1);
  });
});
