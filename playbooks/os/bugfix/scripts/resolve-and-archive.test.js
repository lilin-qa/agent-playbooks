const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const scriptPath = path.join(__dirname, 'resolve-and-archive.sh');

test('resolve-and-archive records a resolve entry through the shared helper', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'os-resolve-'));
  const archiveRoot = path.join(tmp, '.state');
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
