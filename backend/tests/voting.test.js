'use strict';

const { combineVotes, pick, STATUS_ORDER } = require('../src/services/voting');
const { validateResult, CHECK_IDS } = require('../src/services/resultValidator');

// A validated result, with optional overrides for risk, recommendation and check statuses.
function voter({ risk = 'LOW', disposition = 'APPROVE', statuses = {}, summary = 'summary', conditions = [], mcc = '5732', flags = ['a'] } = {}) {
  const checks = {};
  for (const id of CHECK_IDS) {
    const status = statuses[id] || 'PASS';
    checks[id] = { status, finding: `${id} ${status}`, assessment: `${id} assessment ${status}` };
  }
  return validateResult({
    merchantName: 'Acme', domain: 'https://acme.test', summary,
    overallRisk: risk, suggested_disposition: disposition,
    mcc: { code: mcc, description: 'Electronics' },
    merchantDetails: {}, checks, keyFlags: flags, conditions,
  });
}

describe('pick', () => {
  const RISKS = ['LOW', 'MEDIUM-LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

  test('a strict majority wins', () => {
    expect(pick(['LOW', 'LOW', 'HIGH'], RISKS).value).toBe('LOW');
    expect(pick(['HIGH', 'LOW', 'HIGH'], RISKS).value).toBe('HIGH');
  });

  test('unanimous is reported', () => {
    expect(pick(['LOW', 'LOW', 'LOW'], RISKS).unanimous).toBe(true);
    expect(pick(['LOW', 'LOW', 'HIGH'], RISKS).unanimous).toBe(false);
  });

  test('with no majority the middle value wins', () => {
    expect(pick(['LOW', 'MEDIUM', 'HIGH'], RISKS).value).toBe('MEDIUM');
    expect(pick(['HIGH', 'LOW', 'MEDIUM'], RISKS).value).toBe('MEDIUM');
  });

  test('on an even split the stricter value wins, never the more lenient', () => {
    expect(pick(['LOW', 'HIGH'], RISKS).value).toBe('HIGH');
    expect(pick(['APPROVE', 'DECLINE'], ['APPROVE', 'APPROVE WITH CONDITIONS', 'DECLINE']).value).toBe('DECLINE');
  });

  test('check statuses are ordered PASS < INFO < CAUTION < FAIL < CRITICAL', () => {
    expect(STATUS_ORDER).toEqual(['PASS', 'INFO', 'CAUTION', 'FAIL', 'CRITICAL']);
    expect(pick(['PASS', 'CAUTION', 'FAIL'], STATUS_ORDER).value).toBe('CAUTION');
  });
});

describe('combineVotes', () => {
  test('a single result is returned unchanged, with no voting record', () => {
    const only = voter();
    expect(combineVotes([only])).toBe(only);
    expect(combineVotes([only]).voting).toBeUndefined();
  });

  test('three identical voters are unanimous', () => {
    const r = combineVotes([voter(), voter(), voter()], ['m1', 'm2', 'm3']);
    expect(r.overallRisk).toBe('LOW');
    expect(r.suggested_disposition).toBe('APPROVE');
    expect(r.voting).toMatchObject({ method: 'majority', voters: 3, unanimous: true, models: ['m1', 'm2', 'm3'] });
    expect(r.voting.splitChecks).toEqual({});
    expect(r.keyFlags).toEqual([{ text: 'a', tone: 'neutral' }]); // no disagreement note
  });

  test('two against one decides risk, recommendation and each check', () => {
    const r = combineVotes([
      voter({ risk: 'HIGH', disposition: 'DECLINE', statuses: { banned: 'FAIL' } }),
      voter({ risk: 'LOW', disposition: 'APPROVE' }),
      voter({ risk: 'LOW', disposition: 'APPROVE' }),
    ]);
    expect(r.overallRisk).toBe('LOW');
    expect(r.suggested_disposition).toBe('APPROVE');
    expect(r.checks.banned.status).toBe('PASS');
    expect(r.voting.unanimous).toBe(false);
    expect(r.voting.overallRisk).toEqual({ HIGH: 1, LOW: 2 });
    expect(r.voting.splitChecks.banned).toEqual({ FAIL: 1, PASS: 2 });
  });

  test('a full three-way split on risk uses the middle value', () => {
    const r = combineVotes([voter({ risk: 'LOW' }), voter({ risk: 'MEDIUM' }), voter({ risk: 'HIGH' })]);
    expect(r.overallRisk).toBe('MEDIUM');
  });

  test('a disagreement on risk or recommendation is stated in the key flags', () => {
    const r = combineVotes([voter({ risk: 'HIGH' }), voter({ risk: 'LOW' }), voter({ risk: 'LOW' })]);
    const note = r.keyFlags.find(f => /did not agree/.test(f.text));
    expect(note.text).toMatch(/overall risk \(LOW x2, HIGH x1\), using LOW/);
    expect(note.tone).toBe('neutral');
  });

  test('each check keeps wording from a voter that voted for the winning status', () => {
    const r = combineVotes([
      voter({ statuses: { licence: 'CAUTION' } }),
      voter({ statuses: { licence: 'PASS' } }),
      voter({ statuses: { licence: 'PASS' } }),
    ]);
    expect(r.checks.licence.status).toBe('PASS');
    expect(r.checks.licence.finding).toBe('licence PASS');
  });

  test('conditions come from a voter that backs the winning recommendation', () => {
    const r = combineVotes([
      voter({ disposition: 'APPROVE', conditions: [] }),
      voter({ disposition: 'APPROVE WITH CONDITIONS', conditions: ['Provide GST number'] }),
      voter({ disposition: 'APPROVE WITH CONDITIONS', conditions: ['Provide GST number'] }),
    ]);
    expect(r.suggested_disposition).toBe('APPROVE WITH CONDITIONS');
    expect(r.conditions).toEqual(['Provide GST number']);
  });

  test('the lead voter (closest to the consensus) supplies the summary', () => {
    const r = combineVotes([
      voter({ risk: 'HIGH', disposition: 'DECLINE', summary: 'outlier summary' }),
      voter({ risk: 'LOW', summary: 'consensus summary' }),
      voter({ risk: 'LOW', summary: 'other consensus summary' }),
    ]);
    expect(r.summary).toBe('consensus summary');
    expect(r.voting.leadVoter).toBe(2);
  });

  test('two voters that disagree resolve to the stricter answer', () => {
    const r = combineVotes([voter({ risk: 'LOW', disposition: 'APPROVE' }), voter({ risk: 'HIGH', disposition: 'DECLINE' })]);
    expect(r.overallRisk).toBe('HIGH');
    expect(r.suggested_disposition).toBe('DECLINE');
  });

  test('the MCC code two voters agree on wins', () => {
    const r = combineVotes([voter({ mcc: '5999' }), voter({ mcc: '5732' }), voter({ mcc: '5732' })]);
    expect(r.mcc.code).toBe('5732');
  });

  test('the combined result is a normal validated result the rest of the pipeline accepts', () => {
    const r = combineVotes([voter(), voter({ risk: 'MEDIUM' }), voter()]);
    expect(Object.keys(r.checks)).toHaveLength(16);
    expect(() => validateResult(r)).not.toThrow();
  });
});
