const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const script = path.join(__dirname, 'record-testcase-result.sh');

function runScript(args, options = {}) {
  return spawnSync('bash', [script, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    ...options,
  });
}

function withPayload(payload, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentao-record-result-'));
  const payloadPath = path.join(dir, 'payload.json');
  fs.writeFileSync(payloadPath, typeof payload === 'string' ? payload : JSON.stringify(payload), 'utf8');

  try {
    return fn(payloadPath, dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function validPayload() {
  return {
    steps: [
      {
        id: 225523,
        result: 'pass',
        real: 'The page shows the expected validation message.',
      },
    ],
  };
}

test('record-testcase-result prints usage when required ids are missing', () => {
  const result = runScript([]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:.*--task <id>.*--case <id>.*--version <n>/);
});

test('record-testcase-result rejects placeholder ids before reading payload', () => {
  const result = runScript([
    '--task',
    'id',
    '--case',
    '1001',
    '--version',
    '1',
    '--payload-file',
    'missing.json',
    '--dry-run',
  ]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid testtask id/i);
});

test('record-testcase-result requires an explicit write mode', () => {
  withPayload(validPayload(), (payloadPath) => {
    const result = runScript([
      '--task',
      '446',
      '--case',
      '1001',
      '--version',
      '1',
      '--payload-file',
      payloadPath,
    ]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /--dry-run or --write/);
  });
});

test('record-testcase-result rejects conflicting write modes', () => {
  withPayload(validPayload(), (payloadPath) => {
    const result = runScript([
      '--task',
      '446',
      '--case',
      '1001',
      '--version',
      '1',
      '--payload-file',
      payloadPath,
      '--dry-run',
      '--write',
    ]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /exactly one write mode/);
  });
});

test('record-testcase-result rejects invalid JSON payloads', () => {
  withPayload('{not-json', (payloadPath) => {
    const result = runScript([
      '--task',
      '446',
      '--case',
      '1001',
      '--version',
      '1',
      '--payload-file',
      payloadPath,
      '--dry-run',
    ]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Failed to parse payload JSON/);
  });
});

test('record-testcase-result rejects invalid step result values', () => {
  withPayload({ steps: [{ id: 1, result: 'success' }] }, (payloadPath) => {
    const result = runScript([
      '--task',
      '446',
      '--case',
      '1001',
      '--version',
      '1',
      '--payload-file',
      payloadPath,
      '--dry-run',
    ]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Invalid steps\[0\]\.result/);
  });
});

test('record-testcase-result requires a reason for failed or blocked steps', () => {
  withPayload({ steps: [{ id: 1, result: 'fail' }] }, (payloadPath) => {
    const result = runScript([
      '--task',
      '446',
      '--case',
      '1001',
      '--version',
      '1',
      '--payload-file',
      payloadPath,
      '--dry-run',
    ]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must include real or comment/);
  });
});

test('record-testcase-result dry-run prints sanitized payload and does not request token', () => {
  withPayload(validPayload(), (payloadPath, dir) => {
    const tokenScript = path.join(dir, 'get-token.sh');
    fs.writeFileSync(
      tokenScript,
      '#!/usr/bin/env bash\nset -euo pipefail\necho "token should not be requested" >&2\nexit 42\n',
      'utf8'
    );
    fs.chmodSync(tokenScript, 0o755);

    const result = runScript(
      [
        '--task',
        '446',
        '--case',
        '1001',
        '--version',
        '1',
        '--payload-file',
        payloadPath,
        '--dry-run',
      ],
      { env: { ...process.env, GET_TOKEN_SCRIPT: tokenScript } }
    );

    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, '');
    assert.deepEqual(JSON.parse(result.stdout), {
      steps: [
        {
          result: 'pass',
          real: 'The page shows the expected validation message.',
        },
      ],
    });
  });
});
