#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const allowedStatuses = new Set(['pass', 'fail', 'blocked', 'needs-review', 'flaky']);
const writeCandidateStatuses = new Set(['pass', 'fail', 'blocked']);
const forbiddenAutoWriteStatuses = new Set(['needs-review', 'flaky']);
const suspiciousQuestionMarkRun = /\?{3,}/;

function usage() {
  process.stderr.write('Usage: node platforms/zentao/scripts/validate-browser-test-audit.js --run-dir <path>\n');
}

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function readJson(filePath, label) {
  if (!fs.existsSync(filePath)) {
    fail(`Missing ${label}: ${filePath}`);
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    fail(`Failed to parse ${label}: ${error.message}`);
  }
}

function requireObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    fail(`${label} must be a JSON object.`);
  }
}

function requireArray(value, label) {
  if (!Array.isArray(value)) {
    fail(`${label} must be an array.`);
  }
}

function requireString(value, label) {
  if (typeof value !== 'string' || !value.trim()) {
    fail(`${label} must be a non-empty string.`);
  }
}

function assertRelativePath(value, label) {
  requireString(value, label);

  if (path.isAbsolute(value) || /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(value) || value.includes('..')) {
    fail(`${label} must be a safe relative path: ${value}`);
  }
}

function assertExistingRelativeFile(baseDir, value, label) {
  assertRelativePath(value, label);

  const fullPath = path.join(baseDir, value);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    fail(`${label} does not exist: ${value}`);
  }
}

function parseJsonLines(filePath, label) {
  if (!fs.existsSync(filePath)) {
    fail(`Missing ${label}: ${filePath}`);
  }

  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter((line) => line.trim());
  return lines.map((line, index) => {
    try {
      return JSON.parse(line);
    } catch (error) {
      fail(`Invalid JSON in ${label} line ${index + 1}: ${error.message}`);
    }
  });
}

function assertNoSuspiciousQuestionMarks(filePath, label) {
  const text = fs.readFileSync(filePath, 'utf8');
  const match = text.match(suspiciousQuestionMarkRun);

  if (match) {
    fail(`${label} contains suspicious consecutive question marks: ${match[0]}`);
  }
}

function validatePayload(caseDir, result) {
  const payloadPath = path.join(caseDir, 'payload-dry-run.json');

  if (!result.writeCandidate) {
    if (fs.existsSync(payloadPath)) {
      fail(`Case ${result.caseId} is not a write candidate but has payload-dry-run.json.`);
    }
    return false;
  }

  if (!writeCandidateStatuses.has(result.status)) {
    fail(`Case ${result.caseId} status ${result.status} cannot be a write candidate.`);
  }

  const payload = readJson(payloadPath, `case ${result.caseId} payload`);
  requireObject(payload, `case ${result.caseId} payload`);
  requireArray(payload.steps, `case ${result.caseId} payload.steps`);

  if (payload.steps.length === 0) {
    fail(`Case ${result.caseId} payload.steps must not be empty.`);
  }

  for (const [index, step] of payload.steps.entries()) {
    requireObject(step, `case ${result.caseId} payload.steps[${index}]`);
    if (!['pass', 'fail', 'blocked', 'n/a'].includes(step.result)) {
      fail(`Case ${result.caseId} payload.steps[${index}].result is invalid: ${step.result}`);
    }
    if ((step.result === 'fail' || step.result === 'blocked') && !String(step.real || step.comment || '').trim()) {
      fail(`Case ${result.caseId} payload.steps[${index}] with result ${step.result} must include real or comment.`);
    }
  }

  return true;
}

function validateCase(runDir, result, caseIdFromSummary) {
  requireObject(result, `case ${caseIdFromSummary} result`);

  if (String(result.caseId) !== String(caseIdFromSummary)) {
    fail(`Case directory ${caseIdFromSummary} does not match result.caseId ${result.caseId}.`);
  }

  if (!allowedStatuses.has(result.status)) {
    fail(`Case ${result.caseId} has invalid status: ${result.status}`);
  }

  if (forbiddenAutoWriteStatuses.has(result.status) && result.writeCandidate) {
    fail(`Case ${result.caseId} has status ${result.status} and must not be a write candidate.`);
  }

  if (writeCandidateStatuses.has(result.status) && typeof result.writeCandidate !== 'boolean') {
    fail(`Case ${result.caseId} writeCandidate must be boolean.`);
  }

  requireString(result.reason, `case ${result.caseId} reason`);
  requireArray(result.attempts, `case ${result.caseId} attempts`);
  requireArray(result.steps, `case ${result.caseId} steps`);

  if (result.attempts.length === 0) {
    fail(`Case ${result.caseId} attempts must not be empty.`);
  }

  for (const [index, attempt] of result.attempts.entries()) {
    requireObject(attempt, `case ${result.caseId} attempts[${index}]`);
    if (!Number.isInteger(attempt.attempt) || attempt.attempt < 1) {
      fail(`Case ${result.caseId} attempts[${index}].attempt must be a positive integer.`);
    }
    if (!allowedStatuses.has(attempt.status)) {
      fail(`Case ${result.caseId} attempts[${index}].status is invalid: ${attempt.status}`);
    }
    requireString(attempt.reason, `case ${result.caseId} attempts[${index}].reason`);
  }

  const caseDir = path.join(runDir, 'cases', String(result.caseId));

  for (const [index, step] of result.steps.entries()) {
    requireObject(step, `case ${result.caseId} steps[${index}]`);
    if (!Number.isInteger(step.stepId) || step.stepId < 1) {
      fail(`Case ${result.caseId} steps[${index}].stepId must be a positive integer.`);
    }
    if (!allowedStatuses.has(step.status)) {
      fail(`Case ${result.caseId} steps[${index}].status is invalid: ${step.status}`);
    }
    requireString(step.expected, `case ${result.caseId} steps[${index}].expected`);
    requireString(step.actual, `case ${result.caseId} steps[${index}].actual`);
    requireArray(step.evidence, `case ${result.caseId} steps[${index}].evidence`);

    for (const [evidenceIndex, evidencePath] of step.evidence.entries()) {
      assertExistingRelativeFile(caseDir, evidencePath, `case ${result.caseId} steps[${index}].evidence[${evidenceIndex}]`);
    }
  }

  const timeline = parseJsonLines(path.join(caseDir, 'timeline.jsonl'), `case ${result.caseId} timeline`);
  if (timeline.length === 0) {
    fail(`Case ${result.caseId} timeline must not be empty.`);
  }

  for (const [index, event] of timeline.entries()) {
    requireObject(event, `case ${result.caseId} timeline[${index}]`);
    requireString(event.time, `case ${result.caseId} timeline[${index}].time`);
    requireString(event.action, `case ${result.caseId} timeline[${index}].action`);
    requireString(event.url, `case ${result.caseId} timeline[${index}].url`);

    for (const key of ['beforeScreenshot', 'afterScreenshot', 'visibleText', 'domSnapshot']) {
      if (event[key]) {
        assertExistingRelativeFile(caseDir, event[key], `case ${result.caseId} timeline[${index}].${key}`);
      }
    }
  }

  return validatePayload(caseDir, result);
}

function normalizeCaseId(value) {
  return String(value && typeof value === 'object' ? value.caseId : value);
}

let runDir = '';

for (let index = 2; index < process.argv.length; index += 1) {
  const arg = process.argv[index];
  if (arg === '--run-dir') {
    runDir = process.argv[index + 1] || '';
    index += 1;
  } else {
    fail(`Unknown argument: ${arg}`);
  }
}

if (!runDir) {
  usage();
  process.exit(1);
}

runDir = path.resolve(runDir);

if (!fs.existsSync(runDir) || !fs.statSync(runDir).isDirectory()) {
  fail(`Missing run directory: ${runDir}`);
}

const summary = readJson(path.join(runDir, 'summary.json'), 'summary.json');
requireObject(summary, 'summary.json');
requireArray(summary.cases, 'summary.cases');
requireObject(summary.counts, 'summary.counts');

if (!Number.isInteger(summary.taskId) || summary.taskId < 1) {
  fail('summary.taskId must be a positive integer.');
}

readJson(path.join(runDir, `task-${summary.taskId}-source.json`), `task-${summary.taskId}-source.json`);
parseJsonLines(path.join(runDir, 'action-log.jsonl'), 'action-log.jsonl');

const reportPath = path.join(runDir, 'report.html');
if (!fs.existsSync(reportPath)) {
  fail(`Missing report.html: ${reportPath}`);
}
assertNoSuspiciousQuestionMarks(reportPath, 'report.html');

const flakyCases = readJson(path.join(runDir, 'flaky-cases.json'), 'flaky-cases.json');
const needsReviewCases = readJson(path.join(runDir, 'needs-review-cases.json'), 'needs-review-cases.json');
requireArray(flakyCases, 'flaky-cases.json');
requireArray(needsReviewCases, 'needs-review-cases.json');

const flakySet = new Set(flakyCases.map(normalizeCaseId));
const needsReviewSet = new Set(needsReviewCases.map(normalizeCaseId));
const counts = {
  total: 0,
  pass: 0,
  fail: 0,
  blocked: 0,
  needsReview: 0,
  flaky: 0,
  writeCandidates: 0,
};

for (const caseSummary of summary.cases) {
  requireObject(caseSummary, 'summary.cases[]');
  if (!Number.isInteger(caseSummary.caseId) || caseSummary.caseId < 1) {
    fail('summary.cases[].caseId must be a positive integer.');
  }
  const caseId = String(caseSummary.caseId);

  const result = readJson(path.join(runDir, 'cases', caseId, 'result.json'), `case ${caseId} result`);
  assertNoSuspiciousQuestionMarks(path.join(runDir, 'cases', caseId, 'result.json'), `case ${caseId} result.json`);
  const payloadPath = path.join(runDir, 'cases', caseId, 'payload-dry-run.json');
  if (fs.existsSync(payloadPath)) {
    assertNoSuspiciousQuestionMarks(payloadPath, `case ${caseId} payload-dry-run.json`);
  }
  const isWriteCandidate = validateCase(runDir, result, caseId);

  counts.total += 1;
  if (result.status === 'needs-review') {
    counts.needsReview += 1;
    if (!needsReviewSet.has(caseId)) {
      fail(`Case ${caseId} is needs-review but is missing from needs-review-cases.json.`);
    }
  } else if (result.status === 'flaky') {
    counts.flaky += 1;
    if (!flakySet.has(caseId)) {
      fail(`Case ${caseId} is flaky but is missing from flaky-cases.json.`);
    }
  } else {
    counts[result.status] += 1;
  }

  if (isWriteCandidate) {
    counts.writeCandidates += 1;
  }
}

const expectedCounts = {
  total: summary.counts.total,
  pass: summary.counts.pass,
  fail: summary.counts.fail,
  blocked: summary.counts.blocked,
  needsReview: summary.counts.needsReview,
  flaky: summary.counts.flaky,
  writeCandidates: summary.counts.writeCandidates,
};

for (const [key, expected] of Object.entries(expectedCounts)) {
  if (expected === undefined) {
    fail(`summary.counts.${key} is required.`);
  }
  if (counts[key] !== expected) {
    fail(`summary.counts.${key} expected ${expected}, calculated ${counts[key]}.`);
  }
}

process.stdout.write(JSON.stringify({ ok: true, runDir, counts }, null, 2));
process.stdout.write('\n');
