const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, writeFileSync, chmodSync, readFileSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const scriptPath = path.join(__dirname, 'deploy-all-channels.sh');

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

test('media deploy-all-channels delegates to media repo deploy:mc script', () => {
  const tempDir = makeTempDir('media-deploy-all-');
  const mediaRepo = path.join(tempDir, 'media');
  mkdirSync(mediaRepo, { recursive: true });
  const logFile = path.join(tempDir, 'pnpm.log');
  const binDir = writeFakePnpm(tempDir);

  const result = spawnSync('bash', [scriptPath], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      MEDIA_REPO_ROOT: mediaRepo,
      MEDIA_DEPLOY_LOG: logFile,
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
    },
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(readFileSync(logFile, 'utf8'), `--dir ${mediaRepo} deploy:mc\n`);
});
