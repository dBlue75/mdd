'use strict';

const logger           = require('../utils/logger');
const { Cases }        = require('../models');
const { enqueueCheck, isJobLive } = require('./index');

const INTERVAL_MS   = 10 * 60 * 1000; // 10 minutes
const STUCK_MINUTES = 10;
const MAX_ATTEMPTS  = 3;              // rescues per case before giving up
const GAVE_UP_MSG   = `Analysis did not finish after ${MAX_ATTEMPTS} automatic retries. Please submit the check again.`;

/**
 * One pass over cases stuck in pending or processing for STUCK_MINUTES.
 *   - Job still queued or running: leave it alone, no attempt counted.
 *   - Already rescued MAX_ATTEMPTS times: mark the case failed.
 *   - Otherwise: re-queue it with its original options and count the attempt.
 */
async function reconcileOnce() {
  const stuck = await Cases.findStuck(STUCK_MINUTES);
  if (stuck.length === 0) return;

  logger.warn('Reconciler: found stuck cases', { count: stuck.length });

  for (const c of stuck) {
    try {
      if (await isJobLive(c.id)) {
        logger.info('Reconciler: job still queued or running, skipping', { caseId: c.id });
        continue;
      }

      if ((c.reconcile_attempts || 0) >= MAX_ATTEMPTS) {
        await Cases.failIfUnfinished(c.id, GAVE_UP_MSG);
        logger.error('Reconciler: retry limit reached, case marked failed', { caseId: c.id, attempts: c.reconcile_attempts });
        continue;
      }

      await enqueueCheck(c.id, c.domain, { enableMonitoring: !!c.enable_monitoring });
      await Cases.incrementReconcileAttempts(c.id);
      logger.info('Reconciler: re-enqueued stuck case', { caseId: c.id, domain: c.domain, attempt: (c.reconcile_attempts || 0) + 1 });
    } catch (err) {
      logger.error('Reconciler: failed to handle stuck case', { caseId: c.id, error: err.message });
    }
  }
}

function startReconciler() {
  const t = setInterval(async () => {
    try {
      await reconcileOnce();
    } catch (err) {
      logger.error('Reconciler: query failed', { error: err.message });
    }
  }, INTERVAL_MS);

  t.unref(); // don't prevent graceful shutdown
  logger.info('Stuck-job reconciler started', { intervalMs: INTERVAL_MS, stuckAfterMinutes: STUCK_MINUTES, maxAttempts: MAX_ATTEMPTS });
  return t;
}

module.exports = { startReconciler, reconcileOnce, MAX_ATTEMPTS };
