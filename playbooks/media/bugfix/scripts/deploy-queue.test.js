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

function mergeConfig(base, overrides) {
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) {
    return overrides === undefined ? base : overrides;
  }

  const result = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    if (value && typeof value === 'object' && !Array.isArray(value) && result[key] && typeof result[key] === 'object' && !Array.isArray(result[key])) {
      result[key] = mergeConfig(result[key], value);
      continue;
    }
    result[key] = value;
  }
  return result;
}

function writeMediaConfig(dir, channels, overrides = {}) {
  const configDir = path.join(dir, 'config', 'media');
  mkdirSync(configDir, { recursive: true });
  const normalizedChannels = {};
  for (const [channel, channelConfig] of Object.entries(channels)) {
    normalizedChannels[channel] = {
      buildCommand: `echo build-${channel}`,
      ...channelConfig,
    };
  }
  const indexConfig = mergeConfig({
    project: 'media',
    workspace: {
      root: '/tmp/media',
      artifactPath: 'apps/media-center/dist',
    },
    includes: {
      deploy: './deploy.json',
      businesses: './businesses.json',
      auth: './auth.local.json',
    },
  }, overrides.index || {});
  const deployConfig = mergeConfig({
    targetDir: '/var/apps/trim.media/target/static',
    channels: normalizedChannels,
  }, overrides.deploy || {});
  const authConfig = mergeConfig({
    sshUser: 'root',
  }, overrides.auth || {});
  const businessesConfig = mergeConfig({
    items: [],
  }, overrides.businesses || {});

  writeFileSync(path.join(configDir, 'index.json'), JSON.stringify(indexConfig, null, 2));
  writeFileSync(path.join(configDir, 'deploy.json'), JSON.stringify(deployConfig, null, 2));
  writeFileSync(path.join(configDir, 'auth.local.json'), JSON.stringify(authConfig, null, 2));
  writeFileSync(path.join(configDir, 'businesses.json'), JSON.stringify(businessesConfig, null, 2));
  return configDir;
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
  const configDir = writeMediaConfig(tempDir, {
    mainland: { servers: ['192.168.9.1'] },
    international: { servers: ['192.168.9.2'] },
  });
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
    MEDIA_CONFIG_DIR: configDir,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Batch deploy approval summary/);
  assert.match(result.stdout, /channels: mainland, international/);
  assert.match(result.stdout, /#301/);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].status, 'ready');
  assert.equal(queue.items[0].deployLock, undefined);
});

test('deploy-queue skips channels without servers and still marks bugs deployed', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('deploy-script-');
  const deployScript = writeFakeDeployScript(tempDir);
  const configDir = writeMediaConfig(tempDir, {
    mainland: { servers: ['192.168.9.1'] },
    international: { servers: [] },
  });
  queueStore.upsertItem({ bugId: 311, title: 'Mainland bug' }, queueFile);

  const result = runDeployQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_DEPLOY_SCRIPT: deployScript,
    MEDIA_CONFIG_DIR: configDir,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /fake deploy --channel mainland/);
  assert.doesNotMatch(result.stdout, /fake deploy --channel international/);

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

test('deploy-queue continues when one channel fails and still marks bugs deployed', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('deploy-script-');
  const deployScript = writeFakeDeployScript(tempDir, 'if [[ "$*" == *"international"* ]]; then echo "deploy failed" >&2\nexit 1\nfi\necho "fake deploy $*"');
  const configDir = writeMediaConfig(tempDir, {
    mainland: { servers: ['192.168.9.1'] },
    international: { servers: ['192.168.9.2'] },
  });
  queueStore.upsertItem({ bugId: 302, title: 'Deploy me', fixSummary: 'Fixed rendering' }, queueFile);

  const result = runDeployQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_DEPLOY_SCRIPT: deployScript,
    MEDIA_CONFIG_DIR: configDir,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /fake deploy --channel mainland/);
  assert.match(result.stderr, /failed channels -> international/);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].status, 'deployed');
  assert.equal(queue.items[0].deployLock, undefined);
  assert.equal(queue.items[0].channel, undefined);
  assert.equal(queue.items[0].deployBatches, undefined);
});

test('deploy-queue ignores optional business scope config when discovering deployable channels', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('deploy-script-');
  const deployScript = writeFakeDeployScript(tempDir);
  const configDir = writeMediaConfig(
    tempDir,
    {
      mainland: { servers: ['192.168.9.1'] },
      international: { servers: [] },
    },
    {
      businesses: {
        items: [
          {
            key: 'player',
            label: '播放器',
            scopeRoots: ['apps/media-center/src/player'],
          },
        ],
      },
    },
  );
  queueStore.upsertItem({ bugId: 320, title: 'Scoped bug' }, queueFile);

  const result = runDeployQueue(['--dry-run'], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_DEPLOY_SCRIPT: deployScript,
    MEDIA_CONFIG_DIR: configDir,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /channels: mainland/);
  assert.doesNotMatch(result.stdout, /international/);
});
