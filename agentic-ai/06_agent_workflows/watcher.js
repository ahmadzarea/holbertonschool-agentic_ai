'use strict';

const fs = require('fs');
const path = require('path');

const TASKS_PATH = path.join(__dirname, 'tasks.json');
const INTERVAL_MS = 5000;

function reportUnreadable() {
  process.stderr.write('tasks.json is missing, unreadable, or invalid\n');
}

function isTaskObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.prototype.hasOwnProperty.call(value, 'action') &&
    Object.prototype.hasOwnProperty.call(value, 'status')
  );
}

function cycle() {
  let raw;
  try {
    raw = fs.readFileSync(TASKS_PATH, 'utf8');
  } catch (err) {
    reportUnreadable();
    return;
  }

  let tasks;
  try {
    tasks = JSON.parse(raw);
  } catch (err) {
    reportUnreadable();
    return;
  }

  if (!Array.isArray(tasks) || !tasks.every(isTaskObject)) {
    reportUnreadable();
    return;
  }

  const pending = tasks.find((task) => task.status === 'pending');
  if (pending !== undefined) {
    process.stdout.write(`${pending.action}\n`);
  }
}

function run() {
  const startedAt = Date.now();
  cycle();
  const elapsed = Date.now() - startedAt;
  const delay = Math.max(0, INTERVAL_MS - elapsed);
  setTimeout(run, delay);
}

run();
