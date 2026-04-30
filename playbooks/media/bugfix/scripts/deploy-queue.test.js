const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, chmodSync, readFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const scriptPath = path.join(__dirname, 'deploy-queue.sh');
const queueStore = require('../lib/queue-store');

function makeTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeFakeDeployScript(dir, body = 'echo "fake deploy $*"') {
  const filePath = path.join(dir, 'deploy.sh');
  writeFileSync(
    filePath,
    `#!/usr/bin/env bash
set -euo pipefail
${body}
`,
    'utf8',
  );
  chmodSync(filePath, 0o755);
  return filePath;
}

function makeQueueFile() {
  const tempDir = makeTempDir('deploy-queue-');
  return path.join(tempDir, 'bugfix-queue.local.json');
}

function runDeployQueue(args, env = {}) {
  return spawnSync('bash', [scriptPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...env,
    },
  });
}

test('deploy-queue rejects an empty ready queue', () => {
  const queueFile = makeQueueFile();

  const result = runDeployQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No ready bugs/);
});

test('deploy-queue rejects unsupported channels', () => {
  const result = runDeployQueue(['--channel', 'foo']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid channel/);
});

test('deploy-queue shows an approval summary during dry run', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('deploy-script-');
  const deployScript = writeFakeDeployScript(tempDir);
  queueStore.upsertItem(
    {
      bugId: 301,
      title: 'Ready bug',
      fixSummary: 'Fixed rendering',
      verifyCommands: ['pnpm test bugfix'],
      verifyResults: ['pass: unit test'],
    },
    queueFile,
  );

  const result = runDeployQueue(['--dry-run'], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_DEPLOY_SCRIPT: deployScript,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Batch deploy approval summary/);
  assert.match(result.stdout, /channels: all media repo deployable channels/);
  assert.match(result.stdout, /#301/);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].status, 'ready');
  assert.equal(queue.items[0].deployLock, undefined);
});

test('deploy-queue delegates all-channel deploy and marks bugs deployed', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('deploy-script-');
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir, 'printf "all\\n" >> "$MEDIA_DEPLOY_LOG"');
  queueStore.upsertItem({ bugId: 311, title: 'Mainland bug' }, queueFile);

  const result = runDeployQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_DEPLOY_ALL_SCRIPT: deployScript,
    MEDIA_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0);
  assert.equal(readFileSync(logFile, 'utf8'), 'all\n');

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].status, 'deployed');
  assert.equal(queue.items[0].channel, undefined);
  assert.equal(queue.items[0].deployBatches, undefined);
});

test('deploy-queue skips items that are already deploy-locked', () => {
  const queueFile = makeQueueFile();
  queueStore.upsertItem({ bugId: 313, title: 'Locked bug' }, queueFile);
  queueStore.markDeploying([313], queueFile);

  const result = runDeployQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No ready bugs/);
});

test('deploy-queue fails the batch and keeps bugs ready when one channel fails', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('deploy-script-');
  const deployScript = writeFakeDeployScript(tempDir, 'echo "deploy failed" >&2\nexit 1');
  queueStore.upsertItem({ bugId: 302, title: 'Deploy me', fixSummary: 'Fixed rendering' }, queueFile);

  const result = runDeployQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_DEPLOY_ALL_SCRIPT: deployScript,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /failed deploy target -> all media repo deployable channels/);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].status, 'ready');
  assert.equal(queue.items[0].deployLock, undefined);
  assert.equal(queue.items[0].channel, undefined);
  assert.equal(queue.items[0].deployBatches, undefined);
});

test('deploy-queue delegates requested channel only', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('deploy-script-');
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir, 'printf "%s\\n" "$*" >> "$MEDIA_DEPLOY_LOG"');
  queueStore.upsertItem({ bugId: 320, title: 'Scoped bug' }, queueFile);

  const result = runDeployQueue(['--channel', 'international'], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_DEPLOY_SCRIPT: deployScript,
    MEDIA_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(readFileSync(logFile, 'utf8'), '--channel international\n');
});
