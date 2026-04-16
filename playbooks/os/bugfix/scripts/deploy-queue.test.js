const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, chmodSync, readFileSync, mkdirSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const scriptPath = path.join(__dirname, 'deploy-queue.sh');
const queueStore = require('../lib/queue-store');

function makeTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeQueueFile() {
  const tempDir = makeTempDir('os-deploy-queue-');
  return path.join(tempDir, 'bugfix-queue.local.json');
}

function writeConfig(dir) {
  const configDir = path.join(dir, 'os');
  mkdirSync(configDir, { recursive: true });
  writeFileSync(path.join(configDir, 'index.json'), JSON.stringify({
    project: 'os',
    workspace: {
      root: '/tmp/os-workspace',
      artifactPath: 'apps/os/dist',
    },
    includes: {
      deploy: './deploy.json',
      businesses: './businesses.json',
      auth: './auth.local.json',
    },
  }, null, 2), 'utf8');
  writeFileSync(path.join(configDir, 'deploy.json'), JSON.stringify({
    targetDir: '/usr/trim/',
    releaseDir: '/usr/trim/www/',
    bootstrap: {
      enableRootLogin: true,
      ensureNginxDevMode: true,
    },
    channels: {
      mainland: { buildCommand: 'echo build-mainland' },
      international: { buildCommand: 'echo build-international' },
    },
  }, null, 2), 'utf8');
  writeFileSync(path.join(configDir, 'auth.local.json'), JSON.stringify({
    sshUser: 'root',
    bootstrap: {
      adminUser: 'anna',
      adminPassword: 'pass',
      rootPassword: 'pass',
    },
  }, null, 2), 'utf8');
  writeFileSync(path.join(configDir, 'businesses.json'), JSON.stringify({
    items: [
      {
        key: 'desktop',
        label: '桌面',
        channels: {
          mainland: { servers: ['192.168.9.80'] },
          international: { servers: [] },
        },
      },
      {
        key: 'storage-space',
        label: '存储空间',
        channels: {
          mainland: { servers: ['192.168.9.80'] },
          international: { servers: [] },
        },
      },
    ],
  }, null, 2), 'utf8');
  return configDir;
}

function writeFakeDeployScript(dir) {
  const filePath = path.join(dir, 'deploy.sh');
  writeFileSync(
    filePath,
    `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$OS_DEPLOY_LOG"
printf '%s\\n' "$OS_DEPLOY_SERVERS_OVERRIDE" >> "$OS_DEPLOY_SERVERS_LOG"
node <<'NODE'
const fs = require('node:fs');
fs.writeFileSync(process.env.OS_DEPLOY_SUMMARY_FILE, JSON.stringify({
  successfulServers: ['192.168.9.80'],
  failedServers: [],
}), 'utf8');
NODE
`,
    'utf8',
  );
  chmodSync(filePath, 0o755);
  return filePath;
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
    OS_BUGFIX_QUEUE_FILE: queueFile,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No ready bugs/);
});

test('deploy-queue deduplicates same-machine targets across queued businesses', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('os-deploy-queue-config-');
  const configDir = writeConfig(tempDir);
  const deployScript = writeFakeDeployScript(tempDir);
  const deployLog = path.join(tempDir, 'deploy.log');
  const serversLog = path.join(tempDir, 'servers.log');

  queueStore.upsertItem({ bugId: 601, title: 'Desktop bug', business: 'desktop', channel: 'mainland' }, queueFile);
  queueStore.upsertItem({ bugId: 602, title: 'Storage bug', business: 'storage-space', channel: 'mainland' }, queueFile);

  const result = runDeployQueue([], {
    OS_BUGFIX_QUEUE_FILE: queueFile,
    OS_CONFIG_DIR: configDir,
    OS_DEPLOY_QUEUE_DEPLOY_SCRIPT: deployScript,
    OS_DEPLOY_LOG: deployLog,
    OS_DEPLOY_SERVERS_LOG: serversLog,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const deployCalls = readFileSync(deployLog, 'utf8').trim().split('\n').filter(Boolean);
  assert.equal(deployCalls.length, 1);
  assert.match(deployCalls[0], /--channel mainland/);
  const servers = readFileSync(serversLog, 'utf8').trim().split('\n').filter(Boolean);
  assert.deepEqual(servers, ['192.168.9.80']);

  const queue = queueStore.readQueue(queueFile);
  assert.equal(queue.items[0].status, 'deployed');
  assert.equal(queue.items[1].status, 'deployed');
  assert.deepEqual(queue.items[0].successfulServers, ['192.168.9.80']);
  assert.deepEqual(queue.items[1].successfulServers, ['192.168.9.80']);
});
