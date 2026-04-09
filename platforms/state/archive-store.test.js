const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');

test('writeResolvedArchive creates dated archive file with provided payload', () => {
  const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'archive-root-'));
  try {
    const archiveRoot = path.join(tempRoot, '.state');
    const { writeResolvedArchive } = require('./archive-store');

    const items = [
      { bugId: 123, channel: 'mainland', details: 'fix detail' },
      { bugId: 456, channel: 'international', error: true },
    ];

    const archivePath = writeResolvedArchive({ project: 'os', archiveRoot, items });

    const contents = JSON.parse(readFileSync(archivePath, 'utf8'));
    assert.strictEqual(contents.project, 'os');
    assert.strictEqual(contents.itemCount, items.length);
    assert.deepStrictEqual(contents.items, items);
    assert.ok(archivePath.endsWith('-resolved.json'));
    assert.ok(archivePath.includes(path.join(archiveRoot, 'os', 'archive')));
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});
