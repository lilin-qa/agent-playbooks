const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const getTestcaseScript = path.join(__dirname, 'get-testcase.sh');

function runScript(args, options = {}) {
  return spawnSync('bash', [getTestcaseScript, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    ...options,
  });
}

test('get-testcase prints usage when --case is missing', () => {
  const result = runScript([]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:.*--case <id>/);
});

test('get-testcase rejects placeholder testcase ids before issuing requests', () => {
  const result = runScript(['--case', 'id']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid testcase id/i);
});

test('get-testcase rejects non-numeric testcase ids', () => {
  const result = runScript(['--case', '12ab']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid testcase id/i);
});

test('get-testcase rejects empty --case value', () => {
  const result = runScript(['--case', '']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:.*--case <id>/);
});

test('get-testcase rejects unknown arguments', () => {
  const result = runScript(['--case', '1234', '--bogus']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown argument: --bogus/);
});
