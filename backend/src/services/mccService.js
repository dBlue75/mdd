'use strict';

const path   = require('path');
const logger = require('../utils/logger');

let mccCodes = null;

function loadMccCodes() {
  if (mccCodes) return mccCodes;
  try {
    // data/ is two levels up from backend/src/services/
    const dataPath = path.resolve(__dirname, '..', '..', 'data', 'mcc_codes.json');
    mccCodes = require(dataPath);
    logger.info(`Loaded ${mccCodes.length} MCC codes`);
  } catch (err) {
    logger.warn('Could not load MCC codes file', { error: err.message });
    mccCodes = [];
  }
  return mccCodes;
}

/**
 * Search MCC codes by keyword.
 * Returns top 5 matches sorted by relevance.
 */
function search(keyword) {
  const codes = loadMccCodes();
  if (!keyword || !codes.length) return [];

  const q = keyword.toLowerCase();
  return codes
    .filter(m => m.combined_description?.toLowerCase().includes(q))
    .slice(0, 5)
    .map(m => ({ code: m.mcc, description: m.combined_description }));
}

/**
 * Get a single MCC entry by code.
 */
function findByCode(code) {
  const codes = loadMccCodes();
  const entry = codes.find(m => m.mcc === code);
  if (!entry) return null;
  return { code: entry.mcc, description: entry.combined_description };
}

module.exports = { search, findByCode, loadMccCodes };
