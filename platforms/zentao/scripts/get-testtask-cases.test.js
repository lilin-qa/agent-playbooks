const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const script = path.join(__dirname, 'get-testtask-cases.sh');

function runScript(args, options = {}) {
  return spawnSync('bash', [script, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    ...options,
  });
}

test('get-testtask-cases prints usage when --task is missing', () => {
  const result = runScript([]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:.*--task <id>.*--with-steps/);
});

test('get-testtask-cases rejects placeholder testtask ids before issuing requests', () => {
  const result = runScript(['--task', 'id']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid testtask id/i);
});

test('get-testtask-cases rejects non-numeric testtask ids', () => {
  const result = runScript(['--task', '12ab']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid testtask id/i);
});

test('get-testtask-cases rejects empty --task value', () => {
  const result = runScript(['--task', '']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:.*--task <id>/);
});

test('get-testtask-cases rejects unknown arguments', () => {
  const result = runScript(['--task', '446', '--bogus']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown argument: --bogus/);
});

test('get-testtask-cases accepts --with-steps flag at the param-validation layer', () => {
  // Validate that --with-steps does NOT trip the unknown-argument guard;
  // when paired with an invalid task id the script must still fail on the id,
  // not on the flag.
  const result = runScript(['--with-steps', '--task', 'id']);

  assert.notEqual(result.status, 0);
  assert.doesNotMatch(result.stderr, /Unknown argument/);
  assert.match(result.stderr, /Invalid testtask id/i);
});

test('get-testtask-cases accepts --testtask-file flag at the param-validation layer', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentao-testtask-file-'));
  const fixturePath = path.join(dir, 'task.json');
  fs.writeFileSync(fixturePath, JSON.stringify({ id: 446, testcases: [] }), 'utf8');

  try {
    const result = runScript(['--task', 'id', '--testtask-file', fixturePath]);

    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stderr, /Unknown argument/);
    assert.match(result.stderr, /Invalid testtask id/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
