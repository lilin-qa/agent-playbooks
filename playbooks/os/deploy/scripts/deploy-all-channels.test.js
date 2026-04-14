const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, chmodSync, readFileSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const scriptPath = path.join(__dirname, 'deploy-all-channels.sh');

function makeTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeConfig(dir, config) {
  const filePath = path.join(dir, 'os.local.json');
  writeFileSync(filePath, JSON.stringify(config, null, 2), 'utf8');
  return filePath;
}

function writeFakeDeployScript(dir, body = 'printf "%s\\n" "$*" >> "$OS_DEPLOY_LOG"') {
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

function runDeployAllChannels(args, env = {}) {
  return spawnSync('bash', [scriptPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...env,
    },
  });
}

function makeOsConfig() {
  return {
    project: 'os',
    businessOptions: [
      { key: 'storage-space', label: '存储空间' },
      { key: 'hardware', label: '自有硬件' },
    ],
    businesses: {
      'storage-space': {
        channels: {
          mainland: { servers: ['server-main'] },
          international: { servers: ['server-intl'] },
        },
      },
    },
  };
}

test('deploy-all-channels requires a business argument', () => {
  const result = runDeployAllChannels([]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:/);
});

test('deploy-all-channels rejects unknown business keys from config', () => {
  const tempDir = makeTempDir('os-deploy-all-config-');
  const configFile = writeConfig(tempDir, makeOsConfig());

  const result = runDeployAllChannels(['oppo'], {
    OS_CONFIG_FILE: configFile,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown business: oppo/);
});

test('deploy-all-channels runs mainland then international for a valid business', () => {
  const tempDir = makeTempDir('os-deploy-all-');
  const configFile = writeConfig(tempDir, makeOsConfig());
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_FILE: configFile,
    OS_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    OS_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--business storage-space --channel mainland/);
  assert.match(log, /--business storage-space --channel international/);
  assert.ok(
    log.indexOf('--business storage-space --channel mainland') <
      log.indexOf('--business storage-space --channel international')
  );
});

test('deploy-all-channels skips channels without configured servers', () => {
  const tempDir = makeTempDir('os-deploy-all-skip-empty-');
  const configFile = writeConfig(tempDir, {
    ...makeOsConfig(),
    businesses: {
      'storage-space': {
        channels: {
          mainland: { servers: ['server-main'] },
          international: { servers: [] },
        },
      },
    },
  });
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_FILE: configFile,
    OS_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    OS_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--business storage-space --channel mainland/);
  assert.doesNotMatch(log, /--business storage-space --channel international/);
});

test('deploy-all-channels skips channels that are not configured', () => {
  const tempDir = makeTempDir('os-deploy-all-skip-missing-');
  const configFile = writeConfig(tempDir, {
    ...makeOsConfig(),
    businesses: {
      'storage-space': {
        channels: {
          mainland: { servers: ['server-main'] },
        },
      },
    },
  });
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_FILE: configFile,
    OS_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    OS_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--business storage-space --channel mainland/);
  assert.doesNotMatch(log, /--business storage-space --channel international/);
});

test('deploy-all-channels skips channels whose servers are all commented out', () => {
  const tempDir = makeTempDir('os-deploy-all-skip-commented-');
  const configFile = writeConfig(tempDir, {
    ...makeOsConfig(),
    businesses: {
      'storage-space': {
        channels: {
          mainland: { servers: ['//server-main'] },
          international: { servers: ['server-intl'] },
        },
      },
    },
  });
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_FILE: configFile,
    OS_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    OS_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logFile, 'utf8');
  assert.doesNotMatch(log, /--business storage-space --channel mainland/);
  assert.match(log, /--business storage-space --channel international/);
});

test('deploy-all-channels stops before international when mainland fails', () => {
  const tempDir = makeTempDir('os-deploy-all-fail-');
  const configFile = writeConfig(tempDir, makeOsConfig());
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(
    tempDir,
    'printf "%s\\n" "$*" >> "$OS_DEPLOY_LOG"\nif [[ "$*" == *"--channel mainland"* ]]; then exit 1; fi',
  );

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_FILE: configFile,
    OS_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    OS_DEPLOY_LOG: logFile,
  });

  assert.notEqual(result.status, 0);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--business storage-space --channel mainland/);
  assert.doesNotMatch(log, /--business storage-space --channel international/);
});
