'use strict';

const crypto = require('node:crypto');

function emitTrace(record) {
  process.stdout.write(`${JSON.stringify(record)}\n`);
}

function logAcceptedTrace(data) {
  emitTrace({
    event: 'payment_notification',
    outcome: 'accepted',
    trace_id: crypto.randomUUID(),
    received_at: new Date().toISOString(),
    transaction_id: data.transaction_id,
    status: data.status,
    amount: data.amount,
    currency: data.currency,
  });
}

function logRejectedTrace(reason, invalidFields = []) {
  emitTrace({
    event: 'payment_notification',
    outcome: 'rejected',
    trace_id: crypto.randomUUID(),
    received_at: new Date().toISOString(),
    reason,
    invalid_fields: invalidFields,
  });
}

module.exports = {
  logAcceptedTrace,
  logRejectedTrace,
};
