'use strict';

const scraper   = require('./scraperService');
const llm       = require('./llmService');
const { Cases } = require('../models');
const logger    = require('../utils/logger');
const { applyFacts } = require('./resultValidator');

/**
 * Runs the full EDD pipeline for a given case.
 * @param {string} caseId
 * @param {string} domain
 * @param {object} options
 * @param {boolean} options.enableMonitoring - if true, store raw HTML snapshot for future diffs
 */
async function runEDD(caseId, domain, options = {}) {
  const { enableMonitoring = false } = options;
  logger.info('EDD pipeline started', { caseId, domain, enableMonitoring });

  await Cases.setProcessing(caseId);

  try {
    // ── Step 1: Normalise URL ────────────────────────────────────────────────
    let url = domain.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
    try { url = new URL(url).origin; } catch { /* keep as-is */ }

    // ── Step 2: Scrape the merchant website (homepage + sub-pages) ───────────
    logger.info('Scraping merchant website', { caseId, url });
    const scraped        = await scraper.scrape(url);

    // No homepage content means there is nothing to assess. Fail clearly instead of
    // letting the model write a report from nothing.
    if (!scraped.statusCode || (!scraped.companyText && !scraped.productText && !scraped.title)) {
      const reason = scraped.error || 'no readable content';
      const e = new Error(`Could not read the merchant website (${reason}). Check the domain and try again.`);
      e.userSafe = true;
      throw e;
    }
    const scrapedContent = scraper.formatForPrompt(scraped);

    logger.info('Scrape complete', {
      caseId,
      subpagesFound: scraped.subpages?.length ?? 0,
      contentLength: scrapedContent.length,
      hasHtml:       !!scraped.rawHtml,
    });

    // ── Step 3: Call Claude for 16-point analysis ────────────────────────────
    logger.info('Calling LLM for compliance analysis', { caseId });
    const analysed = await llm.analyzeMerchant(url, scrapedContent);
    // Code-decided facts and "not assessed" checks override the model's output.
    const result = applyFacts(analysed, scraped);

    // ── Step 4: Persist result (+ HTML snapshot if monitoring enabled) ────────
    const htmlSnapshot = enableMonitoring ? scraped.rawHtml : null;
    await Cases.setCompleted(caseId, result, htmlSnapshot);

    logger.info('EDD pipeline completed', {
      caseId,
      risk:              result.overallRisk,
      recommendation:    result.suggested_disposition || result.recommendation,
      monitoringCached:  enableMonitoring && !!htmlSnapshot,
    });

    return result;
  } catch (err) {
    // Only deliberately safe messages reach the case record; everything else is generic.
    const safeMsg = err.userSafe ? err.message : 'Analysis could not be completed. Please try again.';
    await Cases.setFailed(caseId, safeMsg);
    logger.error('EDD pipeline failed', { caseId, error: err.message });
    throw err;
  }
}

module.exports = { runEDD };
