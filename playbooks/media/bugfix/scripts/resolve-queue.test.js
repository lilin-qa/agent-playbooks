const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, chmodSync, readFileSync, readdirSync, statSync, existsSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const scriptPath = path.join(__dirname, 'resolve-queue.sh');
const queueStore = require('../lib/queue-store');

function makeTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeQueueFile() {
  const tempDir = makeTempDir('resolve-queue-');
  return path.join(tempDir, 'bugfix-queue.local.json');
}

function writeFakeResolveScript(dir, body = 'echo "resolved $*"') {
  const filePath = path.join(dir, 'resolve-bug.sh');
  writeFileSync(
    filePath,
    `#!/usr/bin/env bash\nset -euo pipefail\n${body}\n`,
    'utf8',
  );
  chmodSync(filePath, 0o755);
  return filePath;
}


function listArchiveFiles(dir) {
  if (!dir) {
    return [];
  }
  const files = [];
  function walk(currentDir) {
    for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        files.push(fullPath);
      }
    }
  }
  try {
    if (statSync(dir).isDirectory()) {
      walk(dir);
    }
  } catch {
    return [];
  }
  return files.sort();
}

function runResolveQueue(args, env = {}) {
  return spawnSync('bash', [scriptPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...env,
    },
  });
}

test('resolve-queue rejects when no deployed items exist', () => {
  const queueFile = makeQueueFile();

  const result = runResolveQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No deployed bugs/);
});

test('resolve-queue shows the final approval summary during dry run', () => {
  const queueFile = makeQueueFile();
  queueStore.upsertItem({ bugId: 401, title: 'Deploy done', channel: 'mainland', resolveCommentDraft: 'resolve me' }, queueFile);
  queueStore.markDeployed([401], { channel: 'mainland' }, queueFile);

  const archiveDir = path.join(makeTempDir('archive-'), 'archive');

  const result = runResolveQueue(['--dry-run'], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_BUGFIX_ARCHIVE_DIR: archiveDir,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Batch resolve approval summary/);
  assert.match(result.stdout, /#401/);
  assert.match(result.stdout, /resolve me/);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].status, 'deployed');
  assert.deepEqual(listArchiveFiles(archiveDir), []);
});



test('resolve-queue skips items that are already resolve-locked', () => {
  const queueFile = makeQueueFile();
  queueStore.upsertItem({ bugId: 404, title: 'Locked resolve', channel: 'mainland', resolveCommentDraft: 'done' }, queueFile);
  queueStore.markDeployed([404], { channel: 'mainland' }, queueFile);
  const queue = queueStore.readQueue(queueFile);
  queue.items[0].resolveLock = { startedAt: new Date().toISOString() };
  queueStore.writeQueue(queue, queueFile);

  const result = runResolveQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No deployed bugs/);
});

test('resolve-queue keeps failed items active when a mixed batch partially succeeds', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('resolve-script-');
  const resolveScript = writeFakeResolveScript(
    tempDir,
    'if [[ "$*" == *"--bug 406"* ]]; then echo "resolve failed" >&2\nexit 1\nfi\necho "resolved $*"',
  );
  queueStore.upsertItem({ bugId: 405, title: 'Resolve success', channel: 'mainland', resolveCommentDraft: 'done' }, queueFile);
  queueStore.upsertItem({ bugId: 406, title: 'Resolve failure', channel: 'mainland', resolveCommentDraft: 'done' }, queueFile);
  queueStore.markDeployed([405, 406], { channel: 'mainland' }, queueFile);

  const archiveDir = path.join(makeTempDir('archive-'), 'archive');

  const result = runResolveQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_BUGFIX_ARCHIVE_DIR: archiveDir,
    RESOLVE_BUG_SCRIPT: resolveScript,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /resolved --bug 405/);
  assert.match(result.stderr, /resolve failed/);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].bugId, 406);
  assert.equal(queue.items[0].status, 'deployed');
  assert.equal(queue.items[0].resolveLock, undefined);

  const archiveFiles = listArchiveFiles(archiveDir);
  assert.equal(archiveFiles.length, 1);
  const archive = JSON.parse(readFileSync(archiveFiles[0], 'utf8'));
  assert.equal(archive.items.length, 1);
  assert.equal(archive.items[0].bugId, 405);
});

test('resolve-queue archives successful items and removes them from the active queue', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('resolve-script-');
  const resolveScript = writeFakeResolveScript(tempDir);
  queueStore.upsertItem({ bugId: 402, title: 'Resolve me', channel: 'mainland', resolveCommentDraft: 'done' }, queueFile);
  queueStore.markDeployed([402], { channel: 'mainland' }, queueFile);

  const archiveDir = path.join(makeTempDir('archive-'), 'archive');

  const result = runResolveQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_BUGFIX_ARCHIVE_DIR: archiveDir,
    RESOLVE_BUG_SCRIPT: resolveScript,
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /resolved --bug 402/);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items.length, 0);
  assert.equal(queue.history, undefined);

  const archiveFiles = listArchiveFiles(archiveDir);
  assert.equal(archiveFiles.length, 1);
  const archive = JSON.parse(readFileSync(archiveFiles[0], 'utf8'));
  assert.equal(archive.items[0].bugId, 402);
  assert.equal(archive.items[0].status, 'resolved');
  assert.equal(archive.items[0].resolveLock, undefined);
});

test('resolve-queue leaves failed items in the active queue without writing an archive', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('resolve-script-');
  const archiveDir = path.join(makeTempDir('archive-'), 'archive');
  const resolveScript = writeFakeResolveScript(tempDir, 'echo "resolve failed" >&2\nexit 1');
  queueStore.upsertItem({ bugId: 403, title: 'Keep me', channel: 'mainland', resolveCommentDraft: 'done' }, queueFile);
  queueStore.markDeployed([403], { channel: 'mainland' }, queueFile);

  const result = runResolveQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_BUGFIX_ARCHIVE_DIR: archiveDir,
    RESOLVE_BUG_SCRIPT: resolveScript,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /resolve failed/);

  const queue = JSON.parse(readFileSync(queueFile, 'utf8'));
  assert.equal(queue.items[0].status, 'deployed');
  assert.equal(queue.history, undefined);
  assert.deepEqual(listArchiveFiles(archiveDir), []);
});

test('resolve-queue uses the shared archive helper when archiving', () => {
  const queueFile = makeQueueFile();
  const tempDir = makeTempDir('archive-hook-');
  const archiveRoot = path.join(tempDir, 'archive-root');
  const markerFile = path.join(archiveRoot, 'helper-called.txt');
  const stubPath = path.join(tempDir, 'archive-store.js');

  const resolveScript = writeFakeResolveScript(tempDir);
  queueStore.upsertItem({ bugId: 407, title: 'Helper test', channel: 'mainland', resolveCommentDraft: 'done' }, queueFile);
  queueStore.markDeployed([407], { channel: 'mainland' }, queueFile);

  writeFileSync(
    stubPath,
    `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');

module.exports = {
  writeResolvedArchive({ archiveRoot, items }) {
    fs.mkdirSync(archiveRoot, { recursive: true });
    fs.writeFileSync(path.join(archiveRoot, 'helper-called.txt'), JSON.stringify({ archived: (items || []).length }), 'utf8');
    return path.join(archiveRoot, 'helper-called.txt');
  },
};
`,
    'utf8',
  );

  const result = runResolveQueue([], {
    MEDIA_BUGFIX_QUEUE_FILE: queueFile,
    MEDIA_BUGFIX_ARCHIVE_DIR: archiveRoot,
    RESOLVE_BUG_SCRIPT: resolveScript,
    ARCHIVE_STORE_MODULE: stubPath,
  });

  assert.equal(result.status, 0);
  assert.ok(existsSync(markerFile));
});
