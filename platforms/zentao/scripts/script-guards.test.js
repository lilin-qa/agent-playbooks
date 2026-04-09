const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const getBugScript = path.join(__dirname, 'get-bug.sh');
const resolveBugScript = path.join(__dirname, 'resolve-bug.sh');

function runScript(scriptPath, args, options = {}) {
  return spawnSync('bash', [scriptPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    ...options,
  });
}

test('get-bug rejects placeholder bug ids before issuing requests', () => {
  const result = runScript(getBugScript, ['--bug', 'id']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid bug id/i);
});

test('resolve-bug rejects placeholder bug ids before issuing requests', () => {
  const result = runScript(resolveBugScript, [
    '--bug',
    'id',
    '--assigned-to',
    'chengpeiquan',
    '--dry-run',
  ]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid bug id/i);
});
