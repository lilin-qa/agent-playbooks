const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const test = require('node:test');
const assert = require('node:assert/strict');

const queueStore = require('./queue-store');

function makeTempQueuePath(suffix) {
  const fileName = `queue-store-test-${process.pid}-${Date.now()}-${suffix}.json`;
  return path.join(os.tmpdir(), fileName);
}

function cleanup(filePath) {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

test('upsert adds a new ready item when bug id is not present', () => {
  const queuePath = makeTempQueuePath('add');
  cleanup(queuePath);

  queueStore.upsertItem(
    { bugId: 1, title: 'first bug' },
    queuePath
  );

  const queue = queueStore.readQueue(queuePath);
  assert.equal(queue.items.length, 1);
  assert.equal(queue.items[0].status, 'ready');
  assert.equal(queue.items[0].bugId, 1);

  cleanup(queuePath);
});

test('upsert updates an existing item instead of duplicating it', () => {
  const queuePath = makeTempQueuePath('update');
  cleanup(queuePath);

  queueStore.upsertItem({ bugId: 2, title: 'second bug' }, queuePath);
  queueStore.upsertItem({ bugId: 2, title: 'second bug v2' }, queuePath);

  const queue = queueStore.readQueue(queuePath);
  assert.equal(queue.items.length, 1);
  assert.equal(queue.items[0].title, 'second bug v2');

  cleanup(queuePath);
});

test('markDeployed only accepts ready items', () => {
  const queuePath = makeTempQueuePath('deploy');
  cleanup(queuePath);

  queueStore.upsertItem({ bugId: 3, title: 'third bug' }, queuePath);
  queueStore.markDeployed([3], {}, queuePath);

  const queue = queueStore.readQueue(queuePath);
  assert.equal(queue.items[0].status, 'deployed');

  assert.throws(() => {
    queueStore.markDeployed([3], {}, queuePath);
  }, /must be ready/);

  cleanup(queuePath);
});

test('markResolved removes deployed items from the active queue and returns resolved items', () => {
  const queuePath = makeTempQueuePath('resolve');
  cleanup(queuePath);

  queueStore.upsertItem({ bugId: 4, title: 'fourth bug' }, queuePath);
  queueStore.markDeployed([4], {}, queuePath);
  const resolvedItems = queueStore.markResolved([4], { resolution: 'fixed' }, queuePath);

  const queue = queueStore.readQueue(queuePath);
  assert.equal(queue.items.length, 0);
  assert.equal(resolvedItems.length, 1);
  assert.equal(resolvedItems[0].bugId, 4);
  assert.equal(resolvedItems[0].status, 'resolved');
  assert.equal(queue.history, undefined);

  cleanup(queuePath);
});

test('markDeploying stamps metadata without locking status', () => {
  const queuePath = makeTempQueuePath('deploying');
  cleanup(queuePath);

  queueStore.upsertItem({ bugId: 5, title: 'fifth bug' }, queuePath);
  queueStore.markDeploying([5], queuePath);
  const queue = queueStore.readQueue(queuePath);
  const item = queue.items[0];
  assert.equal(item.status, 'ready');
  assert.ok(item.deployLock);
  assert.ok(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(item.deployLock.startedAt));

  queueStore.markDeployed([5], {}, queuePath);
  cleanup(queuePath);
});



test('markDeploying rejects items that are already deploy-locked', () => {
  const queuePath = makeTempQueuePath('deploy-lock');
  cleanup(queuePath);

  queueStore.upsertItem({ bugId: 9, title: 'ninth bug' }, queuePath);
  queueStore.markDeploying([9], queuePath);

  assert.throws(() => {
    queueStore.markDeploying([9], queuePath);
  }, /already locked/);

  cleanup(queuePath);
});

test('list ready excludes deploy-locked items', () => {
  const queuePath = makeTempQueuePath('ready-filter');
  cleanup(queuePath);

  queueStore.upsertItem({ bugId: 7, title: 'seventh bug' }, queuePath);
  queueStore.markDeploying([7], queuePath);
  const readyList = queueStore.listItems({ status: 'ready', queueFilePath: queuePath });
  assert.equal(readyList.length, 0);
  queueStore.markDeployed([7], {}, queuePath);
  cleanup(queuePath);
});

test('markDeployed clears deployLock metadata', () => {
  const queuePath = makeTempQueuePath('clear-lock');
  cleanup(queuePath);

  queueStore.upsertItem({ bugId: 8, title: 'eighth bug' }, queuePath);
  queueStore.markDeploying([8], queuePath);
  queueStore.markDeployed([8], {}, queuePath);
  const queue = queueStore.readQueue(queuePath);
  assert.equal(queue.items[0].status, 'deployed');
  assert.equal(queue.items[0].deployLock, undefined);

  cleanup(queuePath);
});



test('list deployed excludes resolve-locked items', () => {
  const queuePath = makeTempQueuePath('resolve-lock');
  cleanup(queuePath);

  queueStore.upsertItem({ bugId: 10, title: 'tenth bug' }, queuePath);
  queueStore.markDeployed([10], {}, queuePath);
  const queue = queueStore.readQueue(queuePath);
  queue.items[0].resolveLock = { startedAt: new Date().toISOString() };
  queueStore.writeQueue(queue, queuePath);

  const deployedItems = queueStore.listItems({ status: 'deployed', queueFilePath: queuePath });
  assert.equal(deployedItems.length, 0);

  cleanup(queuePath);
});

test('seeded queue file starts with default structure', () => {
  const queuePath = makeTempQueuePath('seed');
  cleanup(queuePath);

  const queue = queueStore.readQueue(queuePath);
  assert.equal(queue.project, 'media');
  assert.deepEqual(queue.items, []);
  assert.equal(queue.history, undefined);

  cleanup(queuePath);
});



test('queue serialization strips legacy channel and deployBatches fields', () => {
  const queuePath = makeTempQueuePath('legacy-strip');
  cleanup(queuePath);

  queueStore.writeQueue({
    project: 'media',
    items: [
      {
        bugId: 11,
        title: 'legacy bug',
        status: 'deployed',
        channel: 'mainland',
        deployBatches: [{ channel: 'mainland' }],
      },
    ],
  }, queuePath);

  const queue = queueStore.readQueue(queuePath);
  assert.equal(queue.items[0].channel, undefined);
  assert.equal(queue.items[0].deployBatches, undefined);

  cleanup(queuePath);
});

test('upsert adds timestamps in ISO format', () => {
  const queuePath = makeTempQueuePath('timestamps');
  cleanup(queuePath);

  queueStore.upsertItem({ bugId: 6, title: 'sixth bug' }, queuePath);
  const queue = queueStore.readQueue(queuePath);
  const item = queue.items[0];
  assert.ok(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(item.createdAt));
  assert.ok(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(item.updatedAt));

  cleanup(queuePath);
});
