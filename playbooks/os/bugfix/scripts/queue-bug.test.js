const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, readFileSync, chmodSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const scriptPath = path.join(__dirname, 'queue-bug.sh');

function makeTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeFakeGetBugScript(dir, title = 'OS queued title') {
  const filePath = path.join(dir, 'get-bug.sh');
  writeFileSync(
    filePath,
    `#!/usr/bin/env bash\nset -euo pipefail\nprintf '%s' '{"id":2234,"title":"${title}"}'\n`,
    'utf8'
  );
  chmodSync(filePath, 0o755);
  return filePath;
}

function runQueueBug(args, env = {}) {
  return spawnSync('bash', [scriptPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...env,
    },
  });
}

test('queue-bug requires bug, business, and channel', () => {
  const result = runQueueBug(['--bug', '2234']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:/);
});

test('queue-bug stores OS business and channel metadata', () => {
  const tempDir = makeTempDir('os-queue-bug-');
  const queueFile = path.join(tempDir, 'bugfix-queue.local.json');
  const fakeGetBug = writeFakeGetBugScript(tempDir, 'Queued OS title');

  const result = runQueueBug(
    [
      '--bug', '2234',
      '--business', 'desktop',
      '--channel', 'mainland',
      '--fix-summary', 'Fixed desktop tile',
      '--verify-command', 'pnpm test os',
      '--verify-result', 'pass: unit test',
      '--resolve-comment', '待批量部署后回填',
    ],
    {
      OS_BUGFIX_QUEUE_FILE: queueFile,
      GET_BUG_SCRIPT: fakeGetBug,
    }
  );

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].business, 'desktop');
  assert.equal(queue.items[0].channel, 'mainland');
  assert.equal(queue.items[0].status, 'ready');
});
