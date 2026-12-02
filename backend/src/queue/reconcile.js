'use strict';

const logger           = require('../utils/logger');
const { Cases }        = require('../models');
const { enqueueCheck } = require('./index');

const INTERVAL_MS   = 10 * 60 * 1000; // 10 minutes
const STUCK_MINUTES = 10;

function startReconciler() {
  const t = setInterval(async () => {
    try {
      const stuck = await Cases.findStuck(STUCK_MINUTES);
      if (stuck.length === 0) return;

      logger.warn('Reconciler: found stuck cases', { count: stuck.length });

      for (const c of stuck) {
        try {
          await enqueueCheck(c.id, c.domain, { enableMonitoring: !!c.enable_monitoring });
          logger.info('Reconciler: re-enqueued stuck case', { caseId: c.id, domain: c.domain });
        } catch (err) {
          logger.error('Reconciler: failed to re-enqueue case', { caseId: c.id, error: err.message });
        }
      }
    } catch (err) {
      logger.error('Reconciler: query failed', { error: err.message });
    }
  }, INTERVAL_MS);

  t.unref(); // don't prevent graceful shutdown
  logger.info('Stuck-job reconciler started', { intervalMs: INTERVAL_MS, stuckAfterMinutes: STUCK_MINUTES });
  return t;
}

module.exports = { startReconciler };
