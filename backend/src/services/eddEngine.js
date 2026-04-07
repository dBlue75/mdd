'use strict';

const scraper = require('./scraperService');
const llm     = require('./llmService');
const { Cases } = require('../models');
const logger  = require('../utils/logger');

/**
 * Runs the full EDD pipeline for a given case.
 * Updates the case record at each stage.
 */
async function runEDD(caseId, domain) {
  logger.info('EDD pipeline started', { caseId, domain });

  await Cases.setProcessing(caseId);

  try {
    // ── Step 1: Normalise URL ────────────────────────────────────────────────
    let url = domain.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
    try { url = new URL(url).origin; } catch { /* keep as-is */ }

    // ── Step 2: Scrape the merchant website ──────────────────────────────────
    logger.info('Scraping merchant website', { caseId, url });
    const scraped        = await scraper.scrape(url);
    const scrapedContent = scraper.formatForPrompt(scraped);

    // ── Step 3: Call Claude for 12-point analysis ────────────────────────────
    logger.info('Calling LLM for compliance analysis', { caseId });
    const result = await llm.analyzeMerchant(url, scrapedContent);

    // ── Step 4: Persist result ───────────────────────────────────────────────
    await Cases.setCompleted(caseId, result);
    logger.info('EDD pipeline completed', {
      caseId,
      risk:           result.overallRisk,
      trustScore:     result.trustScore,
      recommendation: result.recommendation,
    });

    return result;
  } catch (err) {
    const safeMsg = /api.key|authentication|unauthorized|401|invalid x-api/i.test(err.message)
      ? 'Invalid Input'
      : (err.message || 'Analysis failed');
    await Cases.setFailed(caseId, safeMsg);
    logger.error('EDD pipeline failed', { caseId, error: err.message });
    throw err;
  }
}

module.exports = { runEDD };
