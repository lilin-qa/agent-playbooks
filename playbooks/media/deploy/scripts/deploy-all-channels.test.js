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

function writeConfig(dir, overrides = {}) {
  const configDir = path.join(dir, 'media');
  mkdirSync(configDir, { recursive: true });
  const indexConfig = mergeConfig({
    project: 'media',
    workspace: {
      root: '/tmp/media-project',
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
    channels: {
      mainland: {
        buildCommand: 'echo build-mainland',
        servers: ['server-main'],
      },
      international: {
        buildCommand: 'echo build-international',
        servers: ['server-intl'],
      },
    },
  }, overrides.deploy || {});
  if (overrides.deploy && Object.prototype.hasOwnProperty.call(overrides.deploy, 'channels')) {
    deployConfig.channels = overrides.deploy.channels;
  }
  const authConfig = mergeConfig({
    sshUser: 'root',
  }, overrides.auth || {});
  const businessesConfig = mergeConfig({
    items: [],
  }, overrides.businesses || {});

  writeFileSync(path.join(configDir, 'index.json'), JSON.stringify(indexConfig, null, 2), 'utf8');
  writeFileSync(path.join(configDir, 'deploy.json'), JSON.stringify(deployConfig, null, 2), 'utf8');
  writeFileSync(path.join(configDir, 'auth.local.json'), JSON.stringify(authConfig, null, 2), 'utf8');
  writeFileSync(path.join(configDir, 'businesses.json'), JSON.stringify(businessesConfig, null, 2), 'utf8');
  return configDir;
}

function writeFakeDeployScript(dir, body = 'printf "%s\\n" "$*" >> "$MEDIA_DEPLOY_LOG"') {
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

function runDeployAllChannels(env = {}) {
  return spawnSync('bash', [scriptPath], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...env,
    },
  });
}

function makeMediaConfig() {
  return {};
}

test('media deploy-all-channels runs mainland then international', () => {
  const tempDir = makeTempDir('media-deploy-all-');
  const configDir = writeConfig(tempDir, makeMediaConfig());
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels({
    MEDIA_CONFIG_DIR: configDir,
    MEDIA_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    MEDIA_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--channel mainland/);
  assert.match(log, /--channel international/);
  assert.ok(
    log.indexOf('--channel mainland') < log.indexOf('--channel international')
  );
});

test('media deploy-all-channels skips channels without configured servers', () => {
  const tempDir = makeTempDir('media-deploy-all-skip-empty-');
  const configDir = writeConfig(tempDir, {
    deploy: {
      channels: {
        mainland: {
          buildCommand: 'echo build-mainland',
          servers: ['server-main'],
        },
        international: {
          buildCommand: 'echo build-international',
          servers: [],
        },
      },
    },
  });
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels({
    MEDIA_CONFIG_DIR: configDir,
    MEDIA_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    MEDIA_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--channel mainland/);
  assert.doesNotMatch(log, /--channel international/);
});

test('media deploy-all-channels skips channels that are not configured', () => {
  const tempDir = makeTempDir('media-deploy-all-skip-missing-');
  const configDir = writeConfig(tempDir, {
    deploy: {
      channels: {
        mainland: {
          buildCommand: 'echo build-mainland',
          servers: ['server-main'],
        },
      },
    },
  });
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels({
    MEDIA_CONFIG_DIR: configDir,
    MEDIA_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    MEDIA_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--channel mainland/);
  assert.doesNotMatch(log, /--channel international/);
});

test('media deploy-all-channels skips channels whose servers are all commented out', () => {
  const tempDir = makeTempDir('media-deploy-all-skip-commented-');
  const configDir = writeConfig(tempDir, {
    deploy: {
      channels: {
        mainland: {
          buildCommand: 'echo build-mainland',
          servers: ['//server-main'],
        },
        international: {
          buildCommand: 'echo build-international',
          servers: ['server-intl'],
        },
      },
    },
  });
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels({
    MEDIA_CONFIG_DIR: configDir,
    MEDIA_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    MEDIA_DEPLOY_LOG: logFile,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const log = readFileSync(logFile, 'utf8');
  assert.doesNotMatch(log, /--channel mainland/);
  assert.match(log, /--channel international/);
});

test('media deploy-all-channels stops before international when mainland fails', () => {
  const tempDir = makeTempDir('media-deploy-all-fail-');
  const configDir = writeConfig(tempDir, makeMediaConfig());
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(
    tempDir,
    'printf "%s\\n" "$*" >> "$MEDIA_DEPLOY_LOG"\nif [[ "$*" == *"--channel mainland"* ]]; then exit 1; fi',
  );

  const result = runDeployAllChannels({
    MEDIA_CONFIG_DIR: configDir,
    MEDIA_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    MEDIA_DEPLOY_LOG: logFile,
  });

  assert.notEqual(result.status, 0);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--channel mainland/);
  assert.doesNotMatch(log, /--channel international/);
});
