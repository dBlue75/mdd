'use strict';

/**
 * Parses an integer query parameter. Non-numeric or out-of-range input falls
 * back to the default / is clamped, so it can never reach SQL as NaN or negative.
 */
function intParam(value, { def, min = 0, max = Number.MAX_SAFE_INTEGER }) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(Math.max(n, min), max);
}

module.exports = { intParam };
