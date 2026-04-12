'use strict';

const { Worker } = require('bullmq');
const IORedis    = require('ioredis');
const config     = require('../config');
const logger     = require('../utils/logger');
const { runEDD } = require('../services/eddEngine');

const connection = new IORedis(config.redis.url, { maxRetriesPerRequest: null });

function startWorker() {
  const worker = new Worker(
    'edd-checks',
    async (job) => {
      const { caseId, domain, options = {} } = job.data;
      logger.info('Processing EDD job', { jobId: job.id, caseId, domain, options });
      await runEDD(caseId, domain, options);
    },
    {
      connection,
      concurrency: config.features.maxConcurrentChecks,
    }
  );

  worker.on('completed', (job) => {
    logger.info('EDD job completed', { jobId: job.id, caseId: job.data.caseId });
  });

  worker.on('failed', (job, err) => {
    logger.error('EDD job failed', {
      jobId:   job?.id,
      caseId:  job?.data?.caseId,
      error:   err.message,
      attempt: job?.attemptsMade,
    });
  });

  worker.on('error', (err) => {
    logger.error('Worker error', { error: err.message });
  });

  logger.info('BullMQ worker started', { concurrency: config.features.maxConcurrentChecks });
  return worker;
}

module.exports = { startWorker };
