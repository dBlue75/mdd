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
    keyFlags:              strList(raw.keyFlags, 8, 300),
    conditions:            strList(raw.conditions, 10, 500),
  };
}

const SEVERITY = { PASS: 0, INFO: 0, CAUTION: 1, FAIL: 2, CRITICAL: 3 };
const atLeastCaution = (s) => (SEVERITY[s] >= 1 ? s : 'CAUTION');

const stripWww = (h) => h.toLowerCase().replace(/^www\./, '');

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

  return out;
}

module.exports = {
  validateResult, applyFacts,
  CHECK_IDS, NOT_ASSESSED_CHECKS, NOT_ASSESSED_TEXT, RISKS, DISPOSITIONS, STATUSES,
};
