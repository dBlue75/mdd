'use strict';

const { Queue } = require('bullmq');
const IORedis   = require('ioredis');
const config    = require('../config');
const logger    = require('../utils/logger');

const connection = new IORedis(config.redis.url, { maxRetriesPerRequest: null });

const eddQueue = new Queue('edd-checks', {
  connection,
  defaultJobOptions: {
    // The LLM call already retries internally and the reconciler re-queues genuinely
    // stuck cases, so a queue-level retry would only repeat the scrape and the paid call.
    attempts:    1,
    removeOnComplete: { count: 200 },
    removeOnFail:     { count: 100 },
  },
});

eddQueue.on('error', (err) => {
  logger.error('BullMQ queue error', { error: err.message });
});

/**
 * Enqueues an EDD analysis job.
 * @param {string} caseId
 * @param {string} domain
 * @param {object} options
 * @param {boolean} options.enableMonitoring
 */
async function enqueueCheck(caseId, domain, options = {}) {
  // BullMQ silently ignores add() when a job with the same id still exists
  // (e.g. a failed job kept by removeOnFail). Clear any stale one first.
  const stale = await eddQueue.getJob(caseId);
  if (stale) {
    try {
      await stale.remove();
    } catch (err) {
      // Job is locked by a live worker — it is genuinely still running.
      logger.warn('Existing job is active; not re-enqueuing', { caseId, error: err.message });
      return stale.id;
    }
  }

  const job = await eddQueue.add('run-edd', { caseId, domain, options }, { jobId: caseId });
  logger.info('EDD job enqueued', { caseId, domain, jobId: job.id, options });
  return job.id;
}

module.exports = { eddQueue, enqueueCheck };
