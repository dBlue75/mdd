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

const db = require('../src/config/database');
const { Cases } = require('../src/models');

describe('Cases annotations', () => {
  beforeEach(() => db.query.mockReset());

  test('addAnnotation appends a row with the author and never touches cases.analyst_notes', async () => {
    db.query.mockResolvedValueOnce({ rowCount: 1 });

    const ok = await Cases.addAnnotation('case-1', 'org-1', 'user-1', 'called the merchant');

    expect(ok).toBe(true);
    const [sql, params] = db.query.mock.calls[0];
    expect(sql).toMatch(/INSERT INTO case_annotations/);
    expect(sql).not.toMatch(/analyst_notes/);
    expect(sql).toMatch(/WHERE id = \$1 AND org_id = \$2/);
    expect(params).toEqual(['case-1', 'org-1', 'user-1', 'called the merchant']);
  });

  test('addAnnotation returns false when the case is not in the organisation', async () => {
    db.query.mockResolvedValueOnce({ rowCount: 0 });
    expect(await Cases.addAnnotation('case-1', 'other-org', 'user-1', 'x')).toBe(false);
  });

  test('listAnnotations is scoped to the organisation', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 'a1' }] });

    const rows = await Cases.listAnnotations('case-1', 'org-1');

    expect(rows).toEqual([{ id: 'a1' }]);
    expect(db.query.mock.calls[0][0]).toMatch(/a\.case_id = \$1 AND a\.org_id = \$2/);
    expect(db.query.mock.calls[0][1]).toEqual(['case-1', 'org-1']);
  });
});

describe('Annotations survive decisions', () => {
  beforeEach(() => mockClient.query.mockReset());
  afterEach(() => mockWithTransaction.mockClear());

  test('recordDecision never writes to case_annotations', async () => {
    mockClient.query.mockResolvedValue({ rowCount: 1 });

    await Cases.recordDecision('case-1', 'org-1', 'user-1', 'APPROVED', 'first');
    await Cases.recordDecision('case-1', 'org-1', 'user-1', 'DECLINED', 'second');

    for (const [sql] of mockClient.query.mock.calls) {
      expect(sql).not.toMatch(/case_annotations/);
    }
  });
});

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

describe('Cases.dashboardStats counts each manager decision separately', () => {
  beforeEach(() => db.query.mockReset());

  test('asks for approved, approved with conditions, declined and escalated counts, scoped to the organisation', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ total: '9', approved: '1', approved_with_conditions: '2', declined: '3', escalated: '4' }] });

    const stats = await Cases.dashboardStats('org-1');

    const [sql, params] = db.query.mock.calls[0];
    expect(sql).toMatch(/analyst_decision = 'APPROVED'\)\s+AS approved,/);
    expect(sql).toMatch(/analyst_decision = 'APPROVE_WITH_CONDITIONS'\) AS approved_with_conditions/);
    expect(sql).toMatch(/analyst_decision = 'DECLINED'\)\s+AS declined/);
    expect(sql).toMatch(/analyst_decision = 'ESCALATE'\)\s+AS escalated/);
    expect(sql).toMatch(/WHERE org_id = \$1/);
    expect(params).toEqual(['org-1']);
    expect(stats.escalated).toBe('4');
  });

  test('plain approved no longer includes approvals with conditions', async () => {
    db.query.mockResolvedValueOnce({ rows: [{}] });
    await Cases.dashboardStats('org-1');
    expect(db.query.mock.calls[0][0]).not.toMatch(/IN \('APPROVED','APPROVE_WITH_CONDITIONS'\)/);
  });
});
