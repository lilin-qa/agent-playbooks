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
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'os-list-queue-'));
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

test('list-queue prints business and channel fields for active OS queue items', () => {
  const queueFile = makeTempQueuePath();
  queueStore.upsertItem({
    bugId: 501,
    title: 'OS ready bug',
    business: 'desktop',
    channel: 'mainland',
  }, queueFile);

  const result = runListQueue(['--status', 'ready'], {
    OS_BUGFIX_QUEUE_FILE: queueFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /bug: #501/);
  assert.match(result.stdout, /business: desktop/);
  assert.match(result.stdout, /channel: mainland/);
});
