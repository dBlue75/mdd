'use strict';

const { Queue } = require('bullmq');
const IORedis   = require('ioredis');
const config    = require('../config');
const logger    = require('../utils/logger');

const connection = new IORedis(config.redis.url, { maxRetriesPerRequest: null });

const eddQueue = new Queue('edd-checks', {
  connection,
  defaultJobOptions: {
    attempts:    2,
    backoff:     { type: 'exponential', delay: 2000 },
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
  const job = await eddQueue.add('run-edd', { caseId, domain, options }, { jobId: caseId });
  logger.info('EDD job enqueued', { caseId, domain, jobId: job.id, options });
  return job.id;
}

module.exports = { eddQueue, enqueueCheck };
