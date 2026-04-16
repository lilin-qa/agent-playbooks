const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const queueStore = require('./queue-store');

function makeQueueFile() {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'os-queue-store-'));
  return path.join(tempDir, 'bugfix-queue.local.json');
}

test('upsertItem stores OS queue metadata and defaults status to ready', () => {
  const queueFile = makeQueueFile();

  queueStore.upsertItem({
    bugId: 801,
    title: 'Storage page bug',
    business: 'storage-space',
    channel: 'mainland',
    fixSummary: 'Fixed summary',
    verifyCommands: ['pnpm test storage-space'],
    verifyResults: ['pass: unit test'],
    resolveCommentDraft: '待部署后回填',
  }, queueFile);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.project, 'os');
  assert.equal(queue.items.length, 1);
  assert.equal(queue.items[0].bugId, 801);
  assert.equal(queue.items[0].business, 'storage-space');
  assert.equal(queue.items[0].channel, 'mainland');
  assert.equal(queue.items[0].status, 'ready');
});

test('markDeployed stores deploy results needed for later archive closeout', () => {
  const queueFile = makeQueueFile();
  queueStore.upsertItem({
    bugId: 802,
    title: 'Desktop bug',
    business: 'desktop',
    channel: 'mainland',
  }, queueFile);

  queueStore.markDeployed([802], {
    deployCommand: 'bash playbooks/os/bugfix/scripts/deploy-queue.sh --channel mainland',
    successfulServers: ['192.168.9.80'],
    failedServers: [{ server: '192.168.9.81', stage: 'verify', error: 'release signature mismatch' }],
  }, queueFile);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].status, 'deployed');
  assert.equal(queue.items[0].deployCommand, 'bash playbooks/os/bugfix/scripts/deploy-queue.sh --channel mainland');
  assert.deepEqual(queue.items[0].successfulServers, ['192.168.9.80']);
  assert.deepEqual(queue.items[0].failedServers, [
    { server: '192.168.9.81', stage: 'verify', error: 'release signature mismatch' },
  ]);
});

test('markResolved removes active queue items after archive-closeout succeeds', () => {
  const queueFile = makeQueueFile();
  queueStore.upsertItem({
    bugId: 803,
    title: 'Resolve me',
    business: 'desktop',
    channel: 'mainland',
  }, queueFile);
  queueStore.markDeployed([803], {}, queueFile);

  const resolvedItems = queueStore.markResolved([803], {
    resolution: 'fixed',
    comment: '已部署到 192.168.9.80',
  }, queueFile);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items.length, 0);
  assert.equal(resolvedItems.length, 1);
  assert.equal(resolvedItems[0].status, 'resolved');
  assert.equal(resolvedItems[0].bugId, 803);
  assert.equal(resolvedItems[0].comment, '已部署到 192.168.9.80');
});
