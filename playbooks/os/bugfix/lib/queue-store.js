const path = require('node:path');
const fs = require('node:fs');

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const STATE_DIR = path.join(REPO_ROOT, '.state', 'os');
const DEFAULT_QUEUE_FILE = path.join(STATE_DIR, 'bugfix-queue.local.json');

function normalizeStringArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((entry) => String(entry || '').trim())
    .filter(Boolean);
}

function normalizeFailedServers(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((entry) => {
      if (!entry || typeof entry !== 'object') {
        return null;
      }
      const server = String(entry.server || '').trim();
      const stage = String(entry.stage || '').trim();
      const error = String(entry.error || '').trim();
      if (!server && !stage && !error) {
        return null;
      }
      return { server, stage, error };
    })
    .filter(Boolean);
}

function sanitizeQueueItem(item = {}) {
  return {
    ...item,
    verifyCommands: normalizeStringArray(item.verifyCommands),
    verifyResults: normalizeStringArray(item.verifyResults),
    successfulServers: normalizeStringArray(item.successfulServers),
    failedServers: normalizeFailedServers(item.failedServers),
  };
}

function sanitizeQueue(queue = {}) {
  return {
    project: queue.project || 'os',
    items: Array.isArray(queue.items) ? queue.items.map(sanitizeQueueItem) : [],
  };
}

function getQueueFilePath(override) {
  return override || process.env.OS_BUGFIX_QUEUE_FILE || DEFAULT_QUEUE_FILE;
}

function ensureQueueFile(queueFilePath) {
  const filePath = getQueueFilePath(queueFilePath);
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(
      filePath,
      JSON.stringify({ project: 'os', items: [] }, null, 2),
      'utf8'
    );
  }
  return filePath;
}

function readQueue(queueFilePath) {
  const filePath = ensureQueueFile(queueFilePath);
  const content = fs.readFileSync(filePath, 'utf8');
  return sanitizeQueue(JSON.parse(content));
}

function writeQueue(queue, queueFilePath) {
  const filePath = ensureQueueFile(queueFilePath);
  const sanitizedQueue = sanitizeQueue(queue);
  fs.writeFileSync(filePath, JSON.stringify(sanitizedQueue, null, 2), 'utf8');
  return sanitizedQueue;
}

function updateOrInsert(queue, item) {
  const now = new Date().toISOString();
  const existing = queue.items.find((entry) => entry.bugId === item.bugId);
  if (existing) {
    Object.assign(existing, {
      ...item,
      status: item.status || existing.status || 'ready',
      updatedAt: now,
    });
  } else {
    queue.items.push({
      ...item,
      status: item.status || 'ready',
      createdAt: now,
      updatedAt: now,
    });
  }
  return queue;
}

function upsertItem(item, queueFilePath) {
  if (!item || !item.bugId) {
    throw new Error('bugId is required');
  }
  const queue = readQueue(queueFilePath);
  updateOrInsert(queue, item);
  return writeQueue(queue, queueFilePath);
}

function listItems({ status, channel, business, queueFilePath } = {}) {
  const queue = readQueue(queueFilePath);
  return queue.items.filter((item) => {
    if (status && status !== 'all' && item.status !== status) {
      return false;
    }
    if (channel && item.channel !== channel) {
      return false;
    }
    if (business && item.business !== business) {
      return false;
    }
    if (status === 'ready' && item.deployLock) {
      return false;
    }
    if (status === 'deployed' && item.resolveLock) {
      return false;
    }
    return true;
  });
}

function markDeploying(bugIds, queueFilePath) {
  const queue = readQueue(queueFilePath);
  const now = new Date().toISOString();
  bugIds.forEach((bugId) => {
    const item = queue.items.find((entry) => entry.bugId === bugId);
    if (!item) {
      throw new Error(`Bug ${bugId} not found`);
    }
    if (item.status !== 'ready') {
      throw new Error(`Bug ${bugId} must be ready to deploy`);
    }
    if (item.deployLock) {
      throw new Error(`Bug ${bugId} is already locked for deploy`);
    }
    item.deployLock = { startedAt: now };
    item.updatedAt = now;
  });
  return writeQueue(queue, queueFilePath);
}

function markDeployed(bugIds, options = {}, queueFilePath) {
  const queue = readQueue(queueFilePath);
  const now = new Date().toISOString();
  bugIds.forEach((bugId) => {
    const item = queue.items.find((entry) => entry.bugId === bugId);
    if (!item) {
      throw new Error(`Bug ${bugId} not found`);
    }
    if (item.status !== 'ready') {
      throw new Error(`Bug ${bugId} must be ready`);
    }
    item.status = 'deployed';
    item.deployedAt = now;
    item.updatedAt = now;
    item.deployCommand = options.deployCommand || item.deployCommand || '';
    item.successfulServers = normalizeStringArray(options.successfulServers);
    item.failedServers = normalizeFailedServers(options.failedServers);
    delete item.deployLock;
  });
  return writeQueue(queue, queueFilePath);
}

function markResolved(bugIds, { resolution, resolvedBuild, comment } = {}, queueFilePath) {
  const queue = readQueue(queueFilePath);
  const now = new Date().toISOString();
  const resolvedItems = [];

  bugIds.forEach((bugId) => {
    const index = queue.items.findIndex((entry) => entry.bugId === bugId);
    if (index === -1) {
      throw new Error(`Bug ${bugId} not found`);
    }
    const item = queue.items[index];
    if (item.status !== 'deployed') {
      throw new Error(`Bug ${bugId} must be deployed before resolving`);
    }
    queue.items.splice(index, 1);
    const { resolveLock, deployLock, ...rest } = item;
    resolvedItems.push({
      ...rest,
      status: 'resolved',
      resolution: resolution || 'fixed',
      resolvedBuild,
      comment,
      resolvedAt: now,
    });
  });

  writeQueue(queue, queueFilePath);
  return resolvedItems;
}

module.exports = {
  ensureQueueFile,
  readQueue,
  writeQueue,
  upsertItem,
  listItems,
  markDeploying,
  markDeployed,
  markResolved,
};
