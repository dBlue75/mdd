'use strict';

// The check reports real progress: 10 before the scrape, 35 after it, 35 to 85 as each
// assessor finishes, 92 once the verdict is built. The model sets 100 when it completes.
jest.mock('../src/services/scraperService', () => ({
  scrape: jest.fn(async () => ({ statusCode: 200, title: 't', companyText: 'c', productText: 'p', subpages: [] })),
  formatForPrompt: jest.fn(() => 'content'),
}));
jest.mock('../src/services/llmService', () => ({
  analyzeMerchant: jest.fn(async (url, content, onVoterDone) => {
    onVoterDone(1, 3); onVoterDone(2, 3); onVoterDone(3, 3);
    return { overallRisk: 'LOW' };
  }),
}));
jest.mock('../src/services/resultValidator', () => ({ applyFacts: jest.fn(a => a) }));
jest.mock('../src/utils/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }));
jest.mock('../src/models', () => ({
  Cases: { setProcessing: jest.fn(), setProgress: jest.fn(), setCompleted: jest.fn(), setFailed: jest.fn() },
}));

const { Cases } = require('../src/models');
const { runEDD } = require('../src/services/eddEngine');

beforeEach(() => jest.clearAllMocks());

test('progress moves forward through the stages and never decreases', async () => {
  await runEDD('c1', 'shop.test');
  const values = Cases.setProgress.mock.calls.map(c => c[1]);
  expect(values).toEqual([10, 35, 52, 68, 85, 92]);
  expect(values).toEqual([...values].sort((a, b) => a - b));
  expect(Cases.setCompleted).toHaveBeenCalled();
});

test('a failure to record progress does not fail the check', async () => {
  Cases.setProgress.mockRejectedValue(new Error('db down'));
  await expect(runEDD('c1', 'shop.test')).resolves.toBeDefined();
  expect(Cases.setCompleted).toHaveBeenCalled();
  expect(Cases.setFailed).not.toHaveBeenCalled();
});
