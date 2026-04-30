const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, writeFileSync, chmodSync, readFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const deployScript = path.join(__dirname, 'deploy.sh');

function makeTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeFakePnpm(dir) {
  const binDir = path.join(dir, 'bin');
  mkdirSync(binDir, { recursive: true });
  const pnpmPath = path.join(binDir, 'pnpm');
  writeFileSync(
    pnpmPath,
    `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$MEDIA_DEPLOY_LOG"
`,
    'utf8',
  );
  chmodSync(pnpmPath, 0o755);
  return binDir;
}

function runDeploy(args = [], env = {}) {
  const tempDir = makeTempDir('media-deploy-test-');
  const mediaRepo = path.join(tempDir, 'media');
  mkdirSync(mediaRepo, { recursive: true });
  const logFile = path.join(tempDir, 'pnpm.log');
  const binDir = writeFakePnpm(tempDir);

  const result = spawnSync('bash', [deployScript, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      MEDIA_REPO_ROOT: mediaRepo,
      MEDIA_DEPLOY_LOG: logFile,
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
      ...env,
    },
  });

  return {
    ...result,
    log: result.status === 0 ? readFileSync(logFile, 'utf8') : '',
    mediaRepo,
  };
}

test('deploy delegates mainland channel to media repo package script', () => {
  const result = runDeploy(['--channel', 'mainland']);

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.log, new RegExp(`--dir ${result.mediaRepo} deploy:mc:mainland`));
});

test('deploy forwards dry-run to media repo package script', () => {
  const result = runDeploy(['--channel', 'international', '--dry-run']);

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.log, new RegExp(`--dir ${result.mediaRepo} deploy:mc:international --dry-run`));
});

test('deploy rejects unsupported channels before delegation', () => {
  const result = runDeploy(['--channel', 'foo']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid channel/);
  assert.equal(result.log, '');
});
