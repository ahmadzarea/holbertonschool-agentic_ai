'use strict';

const http = require('node:http');
const { createApp } = require('./app');

const DEFAULT_PORT = 3000;
const MIN_PORT = 1024;
const MAX_PORT = 65535;
const REQUEST_TIMEOUT_MS = 10000;
const HEADERS_TIMEOUT_MS = 10000;
const KEEP_ALIVE_TIMEOUT_MS = 5000;
const SHUTDOWN_TIMEOUT_MS = 9000;

function parsePort(rawPort) {
  if (rawPort === undefined) {
    return DEFAULT_PORT;
  }

  if (typeof rawPort !== 'string' || !/^\d+$/.test(rawPort)) {
    return null;
  }

  const parsed = Number(rawPort);
  if (!Number.isInteger(parsed) || parsed < MIN_PORT || parsed > MAX_PORT) {
    return null;
  }

  return parsed;
}

const port = parsePort(process.env.PORT);
if (port === null) {
  process.stderr.write(`Invalid PORT: expected an integer between ${MIN_PORT} and ${MAX_PORT}.\n`);
  process.exit(1);
}

const app = createApp();
const server = http.createServer(app);

server.requestTimeout = REQUEST_TIMEOUT_MS;
server.headersTimeout = HEADERS_TIMEOUT_MS;
server.keepAliveTimeout = KEEP_ALIVE_TIMEOUT_MS;
server.setTimeout(REQUEST_TIMEOUT_MS, (socket) => {
  socket.destroy();
});

server.on('error', () => {
  process.stderr.write('Failed to start HTTP server.\n');
  process.exit(1);
});

server.listen(port, '0.0.0.0');

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  const forceTimer = setTimeout(() => {
    process.exit(0);
  }, SHUTDOWN_TIMEOUT_MS);
  forceTimer.unref();

  server.close(() => {
    clearTimeout(forceTimer);
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
