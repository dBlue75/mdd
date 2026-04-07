'use strict';

const winston = require('winston');
const config  = require('../config');

const { combine, timestamp, printf, json, colorize, errors } = winston.format;

const textFormat = combine(
  colorize(),
  timestamp({ format: 'HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp: ts, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${ts} [${level}] ${message}${metaStr}`;
  })
);

const jsonFormat = combine(
  timestamp(),
  errors({ stack: true }),
  json()
);

const logger = winston.createLogger({
  level:      config.log.level,
  format:     config.log.format === 'json' ? jsonFormat : textFormat,
  transports: [new winston.transports.Console()],
});

module.exports = logger;
