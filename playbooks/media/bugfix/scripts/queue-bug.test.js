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

function writeFakeGetBugScript(dir, title = 'Queued title') {
  const filePath = path.join(dir, 'get-bug.sh');
  writeFileSync(
    filePath,
    `#!/usr/bin/env bash\nset -euo pipefail\nprintf '%s' '{"id":1234,"title":"${title}"}'\n`,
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

test('queue-bug rejects missing bug id', () => {
  const result = runQueueBug([]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:/);
});



test('queue-bug rejects non-numeric bug ids', () => {
  const result = runQueueBug(['--bug', 'id', '--channel', 'mainland']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid bug id/);
});

test('queue-bug rejects unsupported channels when provided', () => {
  const result = runQueueBug(['--bug', '1234', '--channel', 'foo']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid channel/);
});

test('queue-bug upserts the queue item and prints a summary', () => {
  const tempDir = makeTempDir('queue-bug-');
  const queueFile = path.join(tempDir, 'bugfix-queue.local.json');
  const fakeGetBug = writeFakeGetBugScript(tempDir, 'Queued title');

  const result = runQueueBug(
    [
      '--bug',
      '1234',
      '--fix-summary',
      'Fixed list rendering',
      '--verify-command',
      'pnpm test bugfix',
      '--verify-result',
      'pass: unit test',
      '--verify-command',
      'pnpm lint',
      '--verify-result',
      'pass: lint',
      '--resolve-comment',
      'ready to resolve after deploy',
    ],
    {
      MEDIA_BUGFIX_QUEUE_FILE: queueFile,
      GET_BUG_SCRIPT: fakeGetBug,
    }
  );

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Queued bug #1234/);
  assert.match(result.stdout, /Queued title/);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items.length, 1);
  assert.equal(queue.items[0].bugId, 1234);
  assert.equal(queue.items[0].status, 'ready');
  assert.equal(queue.items[0].channel, undefined);
  assert.equal(queue.items[0].fixSummary, 'Fixed list rendering');
  assert.deepEqual(queue.items[0].verifyCommands, ['pnpm test bugfix', 'pnpm lint']);
  assert.deepEqual(queue.items[0].verifyResults, ['pass: unit test', 'pass: lint']);
  assert.equal(queue.items[0].resolveCommentDraft, 'ready to resolve after deploy');
});

test('queue-bug strips decorative leading bracket prefixes from stored titles', () => {
  const tempDir = makeTempDir('queue-bug-prefix-');
  const queueFile = path.join(tempDir, 'bugfix-queue.local.json');
  const fakeGetBug = writeFakeGetBugScript(tempDir, '【影视】【国际化】播放器卡死');

  const result = runQueueBug(
    ['--bug', '1234'],
    {
      MEDIA_BUGFIX_QUEUE_FILE: queueFile,
      GET_BUG_SCRIPT: fakeGetBug,
    }
  );

  assert.equal(result.status, 0);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].title, '播放器卡死');
});
