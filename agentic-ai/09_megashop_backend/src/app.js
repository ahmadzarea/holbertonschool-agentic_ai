'use strict';

const express = require('express');
const { validatePaymentNotification } = require('./validation');
const { logAcceptedTrace, logRejectedTrace } = require('./trace');

const MAX_BODY_BYTES = 65536;
const WEBHOOK_PATH = '/webhooks/payments';

function isJsonMediaType(contentTypeHeader) {
  if (typeof contentTypeHeader !== 'string' || contentTypeHeader.trim() === '') {
    return false;
  }
  const mediaType = contentTypeHeader.split(';')[0].trim().toLowerCase();
  return mediaType === 'application/json';
}

function sendJson(res, statusCode, body) {
  res.status(statusCode).type('application/json').send(JSON.stringify(body));
}

function readRawBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const contentLengthHeader = req.headers['content-length'];
    if (contentLengthHeader !== undefined) {
      const declaredLength = Number(contentLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
        const err = new Error('Payload too large');
        err.code = 'PAYLOAD_TOO_LARGE';
        req.resume();
        return reject(err);
      }
    }

    const chunks = [];
    let totalBytes = 0;
    let exceeded = false;

    req.on('data', (chunk) => {
      if (exceeded) {
        return;
      }
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        exceeded = true;
        const err = new Error('Payload too large');
        err.code = 'PAYLOAD_TOO_LARGE';
        req.resume();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!exceeded) {
        resolve(Buffer.concat(chunks, totalBytes));
      }
    });

    req.on('error', (err) => {
      if (!exceeded) {
        reject(err);
      }
    });

    req.on('aborted', () => {
      if (!exceeded) {
        const err = new Error('Request aborted');
        err.code = 'REQUEST_ABORTED';
        reject(err);
      }
    });
  });
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');

  app.post(WEBHOOK_PATH, async (req, res, next) => {
    try {
      if (!isJsonMediaType(req.headers['content-type'])) {
        logRejectedTrace('unsupported_media_type');
        return sendJson(res, 415, { error: 'unsupported_media_type' });
      }

      let rawBuffer;
      try {
        rawBuffer = await readRawBody(req, MAX_BODY_BYTES);
      } catch (err) {
        if (err && err.code === 'PAYLOAD_TOO_LARGE') {
          logRejectedTrace('payload_too_large');
          return sendJson(res, 413, { error: 'payload_too_large' });
        }
        if (err && err.code === 'REQUEST_ABORTED') {
          return;
        }
        throw err;
      }

      if (rawBuffer.length === 0) {
        logRejectedTrace('invalid_json');
        return sendJson(res, 400, { error: 'invalid_json' });
      }

      let parsed;
      try {
        parsed = JSON.parse(rawBuffer.toString('utf8'));
      } catch {
        logRejectedTrace('invalid_json');
        return sendJson(res, 400, { error: 'invalid_json' });
      }

      const validation = validatePaymentNotification(parsed);
      if (!validation.valid) {
        logRejectedTrace('invalid_payload', validation.invalidFields);
        return sendJson(res, 400, { error: 'invalid_payload' });
      }

      logAcceptedTrace(validation.data);
      return sendJson(res, 200, { received: true });
    } catch (err) {
      return next(err);
    }
  });

  app.all(WEBHOOK_PATH, (req, res) => {
    sendJson(res, 405, { error: 'method_not_allowed' });
  });

  app.use((req, res) => {
    sendJson(res, 404, { error: 'not_found' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (req.method === 'POST' && req.path === WEBHOOK_PATH) {
      logRejectedTrace('internal_error');
    }
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'internal_error' });
    }
  });

  return app;
}

module.exports = {
  createApp,
};
