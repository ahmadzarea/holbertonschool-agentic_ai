'use strict';

const ALLOWED_STATUSES = new Set(['succeeded', 'failed', 'pending']);
const TRANSACTION_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const MAX_AMOUNT = 999999999999;

function validatePaymentNotification(payload) {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, invalidFields: [] };
  }

  const invalidFields = [];

  const { transaction_id, status, amount, currency } = payload;

  if (typeof transaction_id !== 'string' || !TRANSACTION_ID_PATTERN.test(transaction_id)) {
    invalidFields.push('transaction_id');
  }

  if (typeof status !== 'string' || !ALLOWED_STATUSES.has(status)) {
    invalidFields.push('status');
  }

  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < 1 || amount > MAX_AMOUNT) {
    invalidFields.push('amount');
  }

  if (typeof currency !== 'string' || !CURRENCY_PATTERN.test(currency)) {
    invalidFields.push('currency');
  }

  if (invalidFields.length > 0) {
    return { valid: false, invalidFields };
  }

  return {
    valid: true,
    data: {
      transaction_id,
      status,
      amount,
      currency,
    },
  };
}

module.exports = {
  validatePaymentNotification,
};
