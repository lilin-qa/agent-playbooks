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
  const filePath = path.join(dir, 'media.local.json');
  writeFileSync(filePath, JSON.stringify(config, null, 2), 'utf8');
  return filePath;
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
  return {
    workspace: {
      root: '/tmp/media-project',
      artifactPath: 'apps/media-center/dist',
    },
    deploy: {
      sshUser: 'root',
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
    },
  };
}

test('media deploy-all-channels runs mainland then international', () => {
  const tempDir = makeTempDir('media-deploy-all-');
  const configFile = writeConfig(tempDir, makeMediaConfig());
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(tempDir);

  const result = runDeployAllChannels({
    MEDIA_CONFIG_FILE: configFile,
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
  const configFile = writeConfig(tempDir, {
    ...makeMediaConfig(),
    deploy: {
      ...makeMediaConfig().deploy,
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
    MEDIA_CONFIG_FILE: configFile,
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
  const configFile = writeConfig(tempDir, {
    ...makeMediaConfig(),
    deploy: {
      ...makeMediaConfig().deploy,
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
    MEDIA_CONFIG_FILE: configFile,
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
  const configFile = writeConfig(tempDir, {
    ...makeMediaConfig(),
    deploy: {
      ...makeMediaConfig().deploy,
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
    MEDIA_CONFIG_FILE: configFile,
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
  const configFile = writeConfig(tempDir, makeMediaConfig());
  const logFile = path.join(tempDir, 'deploy.log');
  const deployScript = writeFakeDeployScript(
    tempDir,
    'printf "%s\\n" "$*" >> "$MEDIA_DEPLOY_LOG"\nif [[ "$*" == *"--channel mainland"* ]]; then exit 1; fi',
  );

  const result = runDeployAllChannels({
    MEDIA_CONFIG_FILE: configFile,
    MEDIA_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT: deployScript,
    MEDIA_DEPLOY_LOG: logFile,
  });

  assert.notEqual(result.status, 0);
  const log = readFileSync(logFile, 'utf8');
  assert.match(log, /--channel mainland/);
  assert.doesNotMatch(log, /--channel international/);
});
