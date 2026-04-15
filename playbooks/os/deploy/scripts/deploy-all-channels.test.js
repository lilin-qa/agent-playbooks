const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, chmodSync, readFileSync, mkdirSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const scriptPath = path.join(__dirname, 'deploy-all-channels.sh');

function makeTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeConfig(dir, config) {
  const configDir = path.join(dir, 'os');
  mkdirSync(configDir, { recursive: true });
  writeFileSync(path.join(configDir, 'index.json'), JSON.stringify(config.index, null, 2), 'utf8');
  writeFileSync(path.join(configDir, 'deploy.json'), JSON.stringify(config.deploy, null, 2), 'utf8');
  writeFileSync(path.join(configDir, 'auth.local.json'), JSON.stringify(config.auth, null, 2), 'utf8');
  writeFileSync(
    path.join(configDir, 'businesses.json'),
    JSON.stringify(config.businesses, null, 2),
    'utf8',
  );
  return configDir;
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
    index: {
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
    },
    deploy: {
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
    },
    auth: {
      sshUser: 'root',
      bootstrap: {
        adminUser: 'anna',
        adminPassword: 'pass',
        rootPassword: 'pass',
      },
    },
    businesses: {
      items: [
        {
          key: 'storage-space',
          label: '存储空间',
          channels: {
            mainland: { servers: ['server-main'] },
            international: { servers: ['server-intl'] },
          },
        },
      ],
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
  const configDir = writeConfig(tempDir, makeOsConfig());

  const result = runDeployAllChannels(['oppo'], {
    OS_CONFIG_DIR: configDir,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown business: oppo/);
});

test('deploy-all-channels runs mainland then international for a valid business', () => {
  const tempDir = makeTempDir('os-deploy-all-');
  const configDir = writeConfig(tempDir, makeOsConfig());
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_DIR: configDir,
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
  const configDir = writeConfig(tempDir, {
    ...makeOsConfig(),
    businesses: {
      items: [
        {
          key: 'storage-space',
          label: '存储空间',
          channels: {
            mainland: { servers: ['server-main'] },
            international: { servers: [] },
          },
        },
      ],
    },
  });
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_DIR: configDir,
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
  const configDir = writeConfig(tempDir, {
    ...makeOsConfig(),
    businesses: {
      items: [
        {
          key: 'storage-space',
          label: '存储空间',
          channels: {
            mainland: { servers: ['server-main'] },
          },
        },
      ],
    },
  });
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_DIR: configDir,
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
  const configDir = writeConfig(tempDir, {
    ...makeOsConfig(),
    businesses: {
      items: [
        {
          key: 'storage-space',
          label: '存储空间',
          channels: {
            mainland: { servers: ['//server-main'] },
            international: { servers: ['server-intl'] },
          },
        },
      ],
    },
  });
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_DIR: configDir,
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
  const configDir = writeConfig(tempDir, makeOsConfig());
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(
    tempDir,
    'printf "%s\\n" "$*" >> "$OS_DEPLOY_LOG"\nif [[ "$*" == *"--channel mainland"* ]]; then exit 1; fi',
  );

  const result = runDeployAllChannels(['storage-space'], {
    OS_CONFIG_DIR: configDir,
    OS_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    OS_DEPLOY_LOG: logFile,
  });

  assert.notEqual(result.status, 0);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--business storage-space --channel mainland/);
  assert.doesNotMatch(log, /--business storage-space --channel international/);
});
