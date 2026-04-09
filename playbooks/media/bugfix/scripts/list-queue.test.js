const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const scriptPath = path.join(__dirname, 'list-queue.sh');
const queueStore = require('../lib/queue-store');

function makeTempQueuePath() {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'list-queue-'));
  return path.join(tempDir, 'bugfix-queue.local.json');
}

function runListQueue(args, env = {}) {
  return spawnSync('bash', [scriptPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...env,
    },
  });
}

test('list-queue prints active queue items', () => {
  const queueFile = makeTempQueuePath();
  queueStore.upsertItem({ bugId: 101, title: 'Ready bug' }, queueFile);

  const result = runListQueue(['--status', 'ready'], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /status: ready/);
  assert.match(result.stdout, /bug: #101/);
  assert.match(result.stdout, /title: Ready bug/);
  assert.match(result.stdout, /updatedAt:/);
});



test('list-queue rejects invalid status filters', () => {
  const result = runListQueue(['--status', 'deploying']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid status/);
});

test('list-queue filters by status', () => {
  const queueFile = makeTempQueuePath();
  queueStore.upsertItem({ bugId: 201, title: 'Ready bug' }, queueFile);
  queueStore.upsertItem({ bugId: 202, title: 'Deployed bug' }, queueFile);
  queueStore.markDeployed([202], {}, queueFile);

  const result = runListQueue(['--status', 'deployed'], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /bug: #202/);
  assert.doesNotMatch(result.stdout, /bug: #201/);
  assert.match(result.stdout, /status: deployed/);
});
