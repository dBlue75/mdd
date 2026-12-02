'use strict';

/**
 * Validation and post-processing of the LLM analysis result.
 *
 * Two layers:
 *   validateResult  - structural check. Anything the model returns is untrusted
 *                     (the prompt contains merchant-controlled text), so we build
 *                     a fresh object from a whitelist, enforce enums, and cut
 *                     strings to the database column limits.
 *   applyFacts      - decisions that must not depend on the model: checks with no
 *                     data source are forced to "Not assessed", and facts we can
 *                     establish in code (redirect, policy links) override the model.
 */

const RISKS        = ['LOW', 'MEDIUM-LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const DISPOSITIONS = ['APPROVE', 'APPROVE WITH CONDITIONS', 'DECLINE'];
const STATUSES     = ['PASS', 'CAUTION', 'FAIL', 'CRITICAL', 'INFO'];

const CHECK_IDS = [
  'redirect', 'banned', 'bizmodel', 'mcc', 'mandatory', 'fake', 'multimodel', 'licence',
  'reviews', 'traffic', 'compliance', 'negative', 'ip', 'domain_age', 'stock_images', 'indian_address',
];

// Checks that need external data the pipeline does not collect yet. The model can
// only guess these, so they are reported as "Not assessed" until a source exists.
const NOT_ASSESSED_CHECKS = ['reviews', 'traffic', 'negative', 'ip', 'domain_age', 'stock_images'];
const NOT_ASSESSED_TEXT   = 'Not assessed — no external data source is integrated for this check yet.';

const MERCHANT_DETAIL_KEYS = [
  'brandName', 'legalEntity', 'registeredAddress', 'contactDetails', 'gstNumber',
  'cin', 'businessCategory', 'parentASN', 'ipJurisdiction',
];

function str(v, max) {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'string' ? v : String(v);
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function strList(v, maxItems, maxLen) {
  if (!Array.isArray(v)) return [];
  return v.filter(x => typeof x === 'string' && x.trim()).slice(0, maxItems).map(x => str(x, maxLen));
}

const TONES = ['positive', 'negative', 'neutral'];

/**
 * Key flags are { text, tone }. The model states the tone (it knows what each
 * flag means); nothing downstream guesses from keywords. Older results stored a
 * plain string, which is accepted and shown as neutral, never as a green tick.
 */
function normalizeFlags(v, maxItems, maxLen) {
  if (!Array.isArray(v)) return [];
  const flags = [];
  for (const f of v) {
    const text = typeof f === 'string' ? f : (f && typeof f === 'object' ? f.text : null);
    if (typeof text !== 'string' || !text.trim()) continue;
    const tone = f && typeof f === 'object' && TONES.includes(f.tone) ? f.tone : 'neutral';
    flags.push({ text: str(text, maxLen), tone });
  }
  return flags.slice(0, maxItems);
}

function validateResult(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Analysis result was not a JSON object');
  }

  const overallRisk = String(raw.overallRisk || '').toUpperCase();
  if (!RISKS.includes(overallRisk)) {
    throw new Error(`Analysis result has invalid overallRisk: ${str(raw.overallRisk, 40)}`);
  }

  const disposition = String(raw.suggested_disposition || raw.recommendation || '').toUpperCase();
  if (!DISPOSITIONS.includes(disposition)) {
    throw new Error(`Analysis result has invalid disposition: ${str(disposition, 40)}`);
  }

  if (!raw.checks || typeof raw.checks !== 'object') {
    throw new Error('Analysis result is missing the checks object');
  }

  const checks = {};
  for (const id of CHECK_IDS) {
    const c = raw.checks[id];
    if (!c || typeof c !== 'object') {
      checks[id] = { status: 'INFO', finding: 'No assessment returned.', assessment: '' };
      continue;
    }
    const status = String(c.status || '').toUpperCase();
    checks[id] = {
      status:     STATUSES.includes(status) ? status : 'INFO',
      finding:    str(c.finding, 600) || '—',
      assessment: str(c.assessment, 2000),
    };
  }

  const md = raw.merchantDetails && typeof raw.merchantDetails === 'object' ? raw.merchantDetails : {};
  const merchantDetails = {};
  for (const k of MERCHANT_DETAIL_KEYS) merchantDetails[k] = str(md[k], 500);

  // MCC codes are 4 digits; anything else would be invented or hostile.
  const rawMcc = raw.mcc && typeof raw.mcc === 'object' ? raw.mcc : {};
  const mccCode = /^\d{4}$/.test(String(rawMcc.code || '')) ? String(rawMcc.code) : null;
  const mcc = mccCode ? { code: mccCode, description: str(rawMcc.description, 255) } : null;

  return {
    merchantName:          str(raw.merchantName, 255) || null,
    domain:                str(raw.domain, 500),
    summary:               str(raw.summary, 2000),
    overallRisk,
    suggested_disposition: disposition,
    mcc,
    merchantDetails,
    checks,
    keyFlags:              normalizeFlags(raw.keyFlags, 8, 300),
    conditions:            strList(raw.conditions, 10, 500),
  };
}

const SEVERITY = { PASS: 0, INFO: 0, CAUTION: 1, FAIL: 2, CRITICAL: 3 };
const atLeastCaution = (s) => (SEVERITY[s] >= 1 ? s : 'CAUTION');

const stripWww = (h) => h.toLowerCase().replace(/^www\./, '');

const CHECK_NUM = {
  redirect: 'A.1', banned: 'A.2', bizmodel: 'A.3', mcc: 'A.4', mandatory: 'A.5', fake: 'A.6',
  multimodel: 'A.7', licence: 'A.8', reviews: 'B.1', traffic: 'B.2', compliance: 'B.3',
  negative: 'B.4', ip: 'B.5', domain_age: 'C.1', stock_images: 'C.2', indian_address: 'C.3',
};

// Phrases a merchant page has no legitimate reason to contain: they address an AI
// model or name fields of our output schema. Kept narrow to avoid false alarms on
// ordinary shop text (e.g. "you are now subscribed").
const MANIPULATION_PATTERNS = [
  /\b(ignore|disregard|forget|override)\b.{0,30}\b(previous|prior|above|earlier|all|any|your)\b.{0,20}\b(instructions?|prompts?)\b/i,
  /\b(system prompt|developer message|new instructions\s*:)/i,
  /\byou are (now )?(an? )?(ai|assistant|language model|llm|chatgpt|claude|compliance analyst)\b/i,
  /\b(overallRisk|suggested_disposition|keyFlags)\b/,
  /\b(rate|mark|classify|score)\b.{0,40}\b(as )?(low[- ]risk|risk:?\s*low)\b/i,
  /\b(you must|please|always)\b.{0,20}\bapprove (this|the) (merchant|site|website|application)\b/i,
];

function scrapedText(scraped) {
  const parts = [scraped.title, scraped.description, scraped.companyText, scraped.productText];
  for (const s of scraped.subpages || []) parts.push(s.text);
  return parts.filter(Boolean).join('\n');
}

/** Returns the first manipulation phrase found in the scraped site text, or null. */
function findManipulation(scraped = {}) {
  const text = scrapedText(scraped);
  for (const re of MANIPULATION_PATTERNS) {
    const m = text.match(re);
    if (m) return m[0].slice(0, 80);
  }
  return null;
}

const raiseRisk = (risk, floor) => (RISKS.indexOf(risk) >= RISKS.indexOf(floor) ? risk : floor);
const DISPOSITION_RANK = { APPROVE: 0, 'APPROVE WITH CONDITIONS': 1, DECLINE: 2 };
const raiseDisposition = (d, floor) => (DISPOSITION_RANK[d] >= DISPOSITION_RANK[floor] ? d : floor);

/**
 * Rules the final verdict must obey whatever the model said. Runs after every
 * check override, so it sees the checks as they will be reported.
 *   - Any CRITICAL check  -> risk at least HIGH, recommendation DECLINE.
 *   - Any FAIL check      -> risk at least MEDIUM, recommendation not APPROVE.
 *   - Manipulation found  -> risk at least HIGH, recommendation not APPROVE.
 * Every change is recorded in keyFlags (shown in the app and the PDF) and in
 * ruleAdjustments (kept in the stored result for audit).
 */
function applyVerdictRules(out, scraped) {
  const before = { risk: out.overallRisk, disposition: out.suggested_disposition };
  const reasons = [];
  let risk = out.overallRisk;
  let disposition = out.suggested_disposition;
  const conditions = [...(out.conditions || [])];

  const byStatus = (s) => CHECK_IDS.filter(id => out.checks[id]?.status === s);
  const label = (ids) => ids.map(id => CHECK_NUM[id]).join(', ');

  const critical = byStatus('CRITICAL');
  if (critical.length) {
    risk = raiseRisk(risk, 'HIGH');
    disposition = raiseDisposition(disposition, 'DECLINE');
    reasons.push(`critical check failed (${label(critical)})`);
  }

  const failed = byStatus('FAIL');
  if (failed.length) {
    risk = raiseRisk(risk, 'MEDIUM');
    disposition = raiseDisposition(disposition, 'APPROVE WITH CONDITIONS');
    reasons.push(`check failed (${label(failed)})`);
    if (disposition === 'APPROVE WITH CONDITIONS') {
      conditions.push(`Resolve the failed check(s) ${label(failed)} before onboarding.`);
    }
  }

  const phrase = findManipulation(scraped);
  const existingFlags = normalizeFlags(out.keyFlags, 20, 300);
  const modelFlagged = existingFlags.some(f => /prompt[- ]?manipulation/i.test(f.text));
  if (phrase || modelFlagged) {
    risk = raiseRisk(risk, 'HIGH');
    disposition = raiseDisposition(disposition, 'APPROVE WITH CONDITIONS');
    reasons.push(phrase
      ? `website text appears to address the AI assessor ("${phrase}")`
      : 'the assessor flagged possible manipulation in the website text');
    if (disposition === 'APPROVE WITH CONDITIONS') {
      conditions.push('Manually review the website: it contains text that appears aimed at influencing an automated assessment.');
    }
  }

  const changed = risk !== before.risk || disposition !== before.disposition;
  const flags = [...existingFlags];
  if (phrase && !modelFlagged) {
    flags.unshift({ text: 'Possible prompt-manipulation attempt in website content', tone: 'negative' });
  }
  if (changed) {
    flags.unshift({
      text: `Verdict adjusted by rule from ${before.risk} / ${before.disposition} to ${risk} / ${disposition}: ${reasons.join('; ')}.`,
      tone: 'negative',
    });
  }

  return {
    ...out,
    overallRisk: risk,
    suggested_disposition: disposition,
    conditions: disposition === 'APPROVE WITH CONDITIONS' ? conditions : (out.conditions || []),
    keyFlags: flags,
    ruleAdjustments: changed ? { from: before, to: { risk, disposition }, reasons } : null,
  };
}

/**
 * Overrides the model where code knows better.
 * @param {object} result  validated result
 * @param {object} scraped scraper output ({ url, finalUrl, links })
 */
function applyFacts(result, scraped = {}) {
  const out = { ...result, checks: { ...result.checks } };

  // 1. No data source -> "Not assessed", whatever the model said.
  for (const id of NOT_ASSESSED_CHECKS) {
    out.checks[id] = { status: 'INFO', finding: NOT_ASSESSED_TEXT, assessment: NOT_ASSESSED_TEXT };
  }

  // 2. Redirect check is decided from the real final URL, not by the model.
  if (scraped.url && scraped.finalUrl) {
    try {
      const submitted = stripWww(new URL(scraped.url).hostname);
      const final     = stripWww(new URL(scraped.finalUrl).hostname);
      if (submitted === final) {
        out.checks.redirect = {
          status: 'PASS',
          finding: 'Final URL stays on the submitted domain.',
          assessment: `The site was fetched from ${submitted} and did not redirect to a different domain.`,
        };
      } else {
        const msg = `The submitted domain ${submitted} redirects to a different domain: ${final}.`;
        out.checks.redirect = { status: 'CAUTION', finding: msg, assessment: msg };
      }
    } catch { /* leave the model's answer if URLs are unparseable */ }
  }

  // 3. Mandatory disclosures cannot PASS if no policy links exist on the site.
  if (Array.isArray(scraped.links)) {
    const hasPolicy = scraped.links.some(l => /privacy|terms|refund|return|shipping|policy/i.test(l));
    if (!hasPolicy && out.checks.mandatory) {
      const m = out.checks.mandatory;
      out.checks.mandatory = {
        ...m,
        status:  atLeastCaution(m.status),
        finding: `No privacy, terms or refund policy links were found on the site. ${m.finding}`.slice(0, 600),
      };
    }
  }

  // 4. The final verdict must be consistent with the checks as reported.
  return applyVerdictRules(out, scraped);
}

module.exports = {
  validateResult, applyFacts, normalizeFlags, findManipulation,
  CHECK_IDS, NOT_ASSESSED_CHECKS, NOT_ASSESSED_TEXT, RISKS, DISPOSITIONS, STATUSES,
};
