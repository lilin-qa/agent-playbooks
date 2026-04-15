const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { loadJsonWithExtends } = require('../lib/load-json-with-extends');

function writeJson(filePath, value) {
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

test('loadJsonWithExtends merges parent then child and lets arrays override', () => {
  const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'config-extends-'));
  try {
    const presetPath = path.join(tempRoot, 'presets', 'base.json');
    const childPath = path.join(tempRoot, 'configs', 'child.json');

    writeJson(presetPath, {
      bugResolution: {
        defaultAssignTo: 'openedBy',
        qa: {
          account: 'base-qa',
        },
        rules: [
          { name: 'base-rule' },
        ],
      },
    });
    writeJson(childPath, {
      extends: '../presets/base.json',
      bugResolution: {
        qa: {
          account: 'child-qa',
        },
        rules: [
          { name: 'child-rule' },
        ],
      },
    });

    const merged = loadJsonWithExtends(childPath);
    assert.equal(merged.bugResolution.defaultAssignTo, 'openedBy');
    assert.equal(merged.bugResolution.qa.account, 'child-qa');
    assert.deepEqual(merged.bugResolution.rules, [{ name: 'child-rule' }]);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('loadJsonWithExtends rejects circular extends chains', () => {
  const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'config-extends-loop-'));
  try {
    const aPath = path.join(tempRoot, 'a.json');
    const bPath = path.join(tempRoot, 'b.json');

    writeJson(aPath, { extends: './b.json' });
    writeJson(bPath, { extends: './a.json' });

    assert.throws(() => loadJsonWithExtends(aPath), /Circular extends/);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});
