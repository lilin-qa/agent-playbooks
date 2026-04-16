const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, existsSync, readFileSync, mkdirSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const scriptPath = path.join(__dirname, 'resolve-and-archive.sh');
const queueStore = require('../lib/queue-store');

function writeOsConfig(dir, businessKey = 'storage-space') {
  const configDir = path.join(dir, 'config', 'os');
  mkdirSync(configDir, { recursive: true });
  writeFileSync(
    path.join(configDir, 'index.json'),
    JSON.stringify({
      project: 'os',
      workspace: {
        root: '/tmp/os-workspace',
        artifactPath: 'apps/os/dist',
      },
      includes: {
        deploy: './deploy.json',
        businesses: './businesses.json',
        auth: './auth.local.json',
        bugResolution: './bug-resolution.json',
      },
    }, null, 2),
    'utf8',
  );
  writeFileSync(
    path.join(configDir, 'deploy.json'),
    JSON.stringify({
      targetDir: '/srv/os',
      releaseDir: '/srv/os/releases',
      bootstrap: {
        enableRootLogin: true,
        ensureNginxDevMode: true,
      },
      channels: {
        mainland: {
          buildCommand: 'echo build-mainland',
        },
        international: {
          buildCommand: 'echo build-international',
        },
      },
    }, null, 2),
    'utf8',
  );
  writeFileSync(
    path.join(configDir, 'auth.local.json'),
    JSON.stringify({
      sshUser: 'root',
      bootstrap: {
        adminUser: 'anna',
        adminPassword: 'pass',
        rootPassword: 'pass',
      },
    }, null, 2),
    'utf8',
  );
  writeFileSync(
    path.join(configDir, 'businesses.json'),
    JSON.stringify({
      items: [
        {
          key: businessKey,
          label: '存储空间',
          qa: {
            account: 'zenghuankai',
            name: '曾环凯',
          },
          channels: {
            mainland: {
              servers: ['server-a'],
            },
            international: {
              servers: [],
            },
          },
        },
      ],
    }, null, 2),
    'utf8',
  );
  writeFileSync(
    path.join(configDir, 'bug-resolution.json'),
    JSON.stringify({
      bugResolution: {
        defaultAssignTo: 'openedBy',
      },
    }, null, 2),
    'utf8',
  );
  return configDir;
}

test('resolve-and-archive records a resolve entry through the shared helper', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'os-resolve-'));
  const archiveRoot = path.join(tmp, '.state');
  const configDir = writeOsConfig(tmp);
  const stubArchive = path.join(tmp, 'archive-store.js');
  writeFileSync(
    stubArchive,
    `const fs = require('node:fs'); const path = require('node:path'); module.exports = { writeResolvedArchive({ archiveRoot, items }) { fs.mkdirSync(archiveRoot, { recursive: true }); const marker = path.join(archiveRoot, 'marker.json'); fs.writeFileSync(marker, JSON.stringify({ items }), 'utf8'); return marker; } };`,
    'utf8',
  );
  const resolveStub = path.join(tmp, 'resolve-bug.sh');
  writeFileSync(
    resolveStub,
    '#!/usr/bin/env bash\nset -euo pipefail\necho Resolved "$@"\n',
    { encoding: 'utf8', mode: 0o755 },
  );

  const result = spawnSync('bash', [scriptPath,
    '--bug', '405',
    '--business', 'storage-space',
    '--title', 'OS fix',
    '--channel', 'mainland',
    '--fix-summary', 'patch',
    '--verification-commands', 'npm test',
    '--verification-summary', 'tests pass',
    '--deploy-command', 'bash deploy.sh',
    '--successful-server', 'server-good',
    '--failed-server', 'server-bad|bootstrap|error',
    '--comment', 'done'
  ], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      RESOLVE_BUG_SCRIPT: resolveStub,
      ARCHIVE_STORE_MODULE: stubArchive,
      ARCHIVE_ROOT: archiveRoot,
      OS_CONFIG_DIR: configDir,
    },
  });

  assert.equal(result.status, 0, `script failed: ${result.stderr || result.stdout}`);
  const marker = path.join(archiveRoot, 'marker.json');
  assert.ok(existsSync(marker), 'marker file missing');
  const payload = JSON.parse(readFileSync(marker, 'utf8'));
  assert.equal(payload.items[0].bugId, 405);
  assert.equal(payload.items[0].business, 'storage-space');
  assert.equal(payload.items[0].channel, 'mainland');
  assert.equal(payload.items[0].successfulServers[0], 'server-good');
  assert.equal(payload.items[0].failedServers[0].stage, 'bootstrap');
});

test('resolve-and-archive handles empty server arrays without crashing', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'os-resolve-empty-'));
  const archiveRoot = path.join(tmp, '.state');
  const configDir = writeOsConfig(tmp);
  const stubArchive = path.join(tmp, 'archive-store.js');
  writeFileSync(
    stubArchive,
    `const fs = require('node:fs'); const path = require('node:path'); module.exports = { writeResolvedArchive({ archiveRoot, items }) { fs.mkdirSync(archiveRoot, { recursive: true }); const marker = path.join(archiveRoot, 'marker.json'); fs.writeFileSync(marker, JSON.stringify({ items }), 'utf8'); return marker; } };`,
    'utf8',
  );
  const resolveStub = path.join(tmp, 'resolve-bug.sh');
  writeFileSync(
    resolveStub,
    '#!/usr/bin/env bash\nset -euo pipefail\necho Resolved "$@"\n',
    { encoding: 'utf8', mode: 0o755 },
  );

  const result = spawnSync('bash', [scriptPath,
    '--bug', '406',
    '--business', 'storage-space',
    '--title', 'OS fix empty arrays',
    '--channel', 'international',
    '--fix-summary', 'patch',
    '--verification-commands', 'pnpm test',
    '--verification-summary', 'tests pass',
    '--deploy-command', 'bash deploy.sh',
    '--comment', 'done'
  ], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      RESOLVE_BUG_SCRIPT: resolveStub,
      ARCHIVE_STORE_MODULE: stubArchive,
      ARCHIVE_ROOT: archiveRoot,
      OS_CONFIG_DIR: configDir,
    },
  });

  assert.equal(result.status, 0, `script failed: ${result.stderr || result.stdout}`);
  const marker = path.join(archiveRoot, 'marker.json');
  assert.ok(existsSync(marker), 'marker file missing');
  const payload = JSON.parse(readFileSync(marker, 'utf8'));
  assert.equal(payload.items[0].business, 'storage-space');
  assert.deepEqual(payload.items[0].successfulServers, []);
  assert.deepEqual(payload.items[0].failedServers, []);
});

test('resolve-and-archive passes business qa context to resolve rules', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'os-resolve-context-'));
  const archiveRoot = path.join(tmp, '.state');
  const configDir = writeOsConfig(tmp, 'storage');

  const archiveStoreStub = path.join(tmp, 'archive-store.js');
  writeFileSync(
    archiveStoreStub,
    `module.exports = { writeResolvedArchive() { return 'ok'; } };`,
    'utf8',
  );
  const captureFile = path.join(tmp, 'resolve-context.json');
  const resolveStub = path.join(tmp, 'resolve-bug.sh');
  writeFileSync(
    resolveStub,
    `#!/usr/bin/env bash
set -euo pipefail
printf '%s' "$BUG_RESOLUTION_CONTEXT_JSON" > "${captureFile}"
`,
    { encoding: 'utf8', mode: 0o755 },
  );

  const result = spawnSync('bash', [scriptPath,
    '--bug', '407',
    '--business', 'storage',
    '--title', 'OS qa route',
    '--channel', 'mainland',
    '--fix-summary', 'patch',
    '--verification-commands', 'pnpm test',
    '--verification-summary', 'tests pass',
    '--deploy-command', 'bash deploy.sh',
    '--comment', 'done'
  ], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      RESOLVE_BUG_SCRIPT: resolveStub,
      ARCHIVE_STORE_MODULE: archiveStoreStub,
      ARCHIVE_ROOT: archiveRoot,
      OS_CONFIG_DIR: configDir,
    },
  });

  assert.equal(result.status, 0, `script failed: ${result.stderr || result.stdout}`);
  const context = JSON.parse(readFileSync(captureFile, 'utf8'));
  assert.equal(context.qa.account, 'zenghuankai');
  assert.equal(context.business.key, 'storage');
});

test('resolve-and-archive removes a queued bug after archive succeeds', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'os-resolve-queue-clear-'));
  const archiveRoot = path.join(tmp, '.state');
  const configDir = writeOsConfig(tmp);
  const queueFile = path.join(tmp, 'bugfix-queue.local.json');
  const resolveStub = path.join(tmp, 'resolve-bug.sh');
  queueStore.upsertItem({
    bugId: 408,
    title: 'Queued OS bug',
    business: 'storage-space',
    channel: 'mainland',
  }, queueFile);
  queueStore.markDeployed([408], {
    deployCommand: 'bash playbooks/os/bugfix/scripts/deploy-queue.sh --channel mainland',
    successfulServers: ['server-a'],
    failedServers: [],
  }, queueFile);

  writeFileSync(
    resolveStub,
    '#!/usr/bin/env bash\nset -euo pipefail\necho Resolved "$@"\n',
    { encoding: 'utf8', mode: 0o755 },
  );

  const result = spawnSync('bash', [scriptPath,
    '--bug', '408',
    '--business', 'storage-space',
    '--title', 'Queued OS bug',
    '--channel', 'mainland',
    '--fix-summary', 'patch',
    '--verification-commands', 'pnpm test',
    '--verification-summary', 'tests pass',
    '--deploy-command', 'bash deploy-queue.sh',
    '--successful-server', 'server-a',
    '--comment', 'done'
  ], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      RESOLVE_BUG_SCRIPT: resolveStub,
      ARCHIVE_ROOT: archiveRoot,
      OS_CONFIG_DIR: configDir,
      OS_BUGFIX_QUEUE_FILE: queueFile,
    },
  });

  assert.equal(result.status, 0, `script failed: ${result.stderr || result.stdout}`);
  const queue = queueStore.readQueue(queueFile);
  assert.equal(queue.items.length, 0);
});
