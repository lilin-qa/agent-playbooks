const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, chmodSync, readFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const scriptPath = path.join(__dirname, 'resolve-queue.sh');
const queueStore = require('../lib/queue-store');

function makeTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeQueueFile() {
  const tempDir = makeTempDir('os-resolve-queue-');
  return path.join(tempDir, 'bugfix-queue.local.json');
}

function writeFakeResolveAndArchiveScript(dir) {
  const filePath = path.join(dir, 'resolve-and-archive.sh');
  writeFileSync(
    filePath,
    `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$OS_RESOLVE_QUEUE_LOG"
`,
    'utf8',
  );
  chmodSync(filePath, 0o755);
  return filePath;
}

function runResolveQueue(args, env = {}) {
  return spawnSync('bash', [scriptPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...env,
    },
  });
}

test('resolve-queue rejects when no deployed OS queue items exist', () => {
  const queueFile = makeQueueFile();

  const result = runResolveQueue([], {
    OS_BUGFIX_QUEUE_FILE: queueFile,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No deployed bugs/);
});

test('resolve-queue calls resolve-and-archive and removes resolved items from the queue', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('os-resolve-queue-script-');
  const resolveScript = writeFakeResolveAndArchiveScript(tempDir);
  const logFile = path.join(tempDir, 'resolve.log');

  queueStore.upsertItem({
    bugId: 701,
    title: 'OS deployed bug',
    business: 'desktop',
    channel: 'mainland',
    fixSummary: 'Fixed desktop tile',
    verifyCommands: ['pnpm test os'],
    verifyResults: ['pass: unit test'],
    resolveCommentDraft: '已部署到 192.168.9.80',
  }, queueFile);
  queueStore.markDeployed([701], {
    deployCommand: 'bash playbooks/os/bugfix/scripts/deploy-queue.sh --channel mainland',
    successfulServers: ['192.168.9.80'],
    failedServers: [],
  }, queueFile);

  const result = runResolveQueue([], {
    OS_BUGFIX_QUEUE_FILE: queueFile,
    OS_RESOLVE_QUEUE_RESOLVE_SCRIPT: resolveScript,
    OS_RESOLVE_QUEUE_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(readFileSync(logFile, 'utf8'), /--bug 701/);
  const queue = queueStore.readQueue(queueFile);
  assert.equal(queue.items.length, 0);
});
