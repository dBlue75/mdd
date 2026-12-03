'use strict';

/**
 * Combines several independent assessments of the same merchant into one result
 * by majority vote.
 *
 * What is voted on (each value comes from the voters' validated results):
 *   - overallRisk, suggested_disposition, and the status of each of the 16 checks.
 *   - A value held by more than half of the voters wins.
 *   - With no majority (for example LOW / MEDIUM / HIGH), the middle value wins. With
 *     an even number of voters the stricter of the two middle values wins, so a tie
 *     never makes the verdict more lenient.
 *
 * Everything else (summary, merchant details, key flags) comes from the "lead" voter:
 * the one that agrees most with the consensus. Each check's wording comes from a voter
 * that voted for the winning status, so the text always matches the status shown.
 *
 * The code-enforced verdict rules still run afterwards (applyFacts), so a voted result
 * can only become stricter, never looser, than the checks it contains.
 */

const { CHECK_IDS, RISKS, DISPOSITIONS } = require('./resultValidator');

// Least to most severe. INFO sits just above PASS: informational, not a pass.
const STATUS_ORDER = ['PASS', 'INFO', 'CAUTION', 'FAIL', 'CRITICAL'];

function tallyOf(values) {
  const t = {};
  for (const v of values) t[v] = (t[v] || 0) + 1;
  return t;
}

/** Picks the winning value: strict majority, else the middle (stricter on an even split). */
function pick(values, order) {
  const tally = tallyOf(values);
  const [top, count] = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  if (count > values.length / 2) return { value: top, tally, unanimous: count === values.length };
  const sorted = [...values].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return { value: sorted[Math.floor(sorted.length / 2)], tally, unanimous: false };
}

const describe = (tally) =>
  Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([v, n]) => `${v} x${n}`).join(', ');

function combineVotes(results, models = []) {
  if (!Array.isArray(results) || results.length === 0) throw new Error('combineVotes needs at least one result');
  if (results.length === 1) return results[0];

  const risk = pick(results.map(r => r.overallRisk), RISKS);
  const disposition = pick(results.map(r => r.suggested_disposition), DISPOSITIONS);
  const checkVotes = {};
  for (const id of CHECK_IDS) checkVotes[id] = pick(results.map(r => r.checks[id].status), STATUS_ORDER);

  // Lead voter: the one closest to the consensus. Risk and recommendation weigh most.
  const score = (r) =>
    100 * (r.overallRisk === risk.value) +
    100 * (r.suggested_disposition === disposition.value) +
    CHECK_IDS.filter(id => r.checks[id].status === checkVotes[id].value).length;
  let lead = 0;
  results.forEach((r, i) => { if (score(r) > score(results[lead])) lead = i; });
  const base = results[lead];

  // Each check's wording comes from a voter that voted for the winning status.
  const checks = {};
  for (const id of CHECK_IDS) {
    const winner = checkVotes[id].value;
    const source = base.checks[id].status === winner ? base : results.find(r => r.checks[id].status === winner);
    checks[id] = { ...source.checks[id], status: winner };
  }

  // Conditions must belong to the recommendation that won.
  const conditions = base.suggested_disposition === disposition.value
    ? base.conditions
    : (results.find(r => r.suggested_disposition === disposition.value) || base).conditions;

  // MCC: a code two or more voters agree on, else the lead's.
  const codeVotes = tallyOf(results.map(r => r.mcc?.code).filter(Boolean));
  const topCode = Object.entries(codeVotes).sort((a, b) => b[1] - a[1])[0];
  const mcc = topCode && topCode[1] >= 2 ? results.find(r => r.mcc?.code === topCode[0]).mcc : base.mcc;

  const splitChecks = {};
  for (const id of CHECK_IDS) if (!checkVotes[id].unanimous) splitChecks[id] = checkVotes[id].tally;
  const unanimous = risk.unanimous && disposition.unanimous && Object.keys(splitChecks).length === 0;

  const keyFlags = [...(base.keyFlags || [])];
  const notes = [];
  if (!risk.unanimous) notes.push(`overall risk (${describe(risk.tally)}), using ${risk.value}`);
  if (!disposition.unanimous) notes.push(`recommendation (${describe(disposition.tally)}), using ${disposition.value}`);
  if (notes.length) {
    keyFlags.push({ text: `The ${results.length} independent assessors did not agree on the ${notes.join(' and the ')}.`, tone: 'neutral' });
  }

  return {
    ...base,
    overallRisk: risk.value,
    suggested_disposition: disposition.value,
    mcc,
    checks,
    conditions,
    keyFlags,
    voting: {
      method: 'majority',
      voters: results.length,
      models,
      unanimous,
      leadVoter: lead + 1,
      overallRisk: risk.tally,
      recommendation: disposition.tally,
      splitChecks,
    },
  };
}

module.exports = { combineVotes, pick, STATUS_ORDER };
