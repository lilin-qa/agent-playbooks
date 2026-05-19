const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const getTesttaskScript = path.join(__dirname, 'get-testtask.sh');

function runScript(args, options = {}) {
  return spawnSync('bash', [getTesttaskScript, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    ...options,
  });
}

function toBashPath(filePath) {
  return filePath.replace(/\\/g, '/');
}

test('get-testtask prints usage when --task is missing', () => {
  const result = runScript([]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:.*--task <id>/);
});

test('get-testtask rejects placeholder testtask ids before issuing requests', () => {
  const result = runScript(['--task', 'id']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid testtask id/i);
});

test('get-testtask rejects non-numeric testtask ids', () => {
  const result = runScript(['--task', '12ab']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid testtask id/i);
});

test('get-testtask rejects empty --task value', () => {
  const result = runScript(['--task', '']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:.*--task <id>/);
});

test('get-testtask rejects unknown arguments', () => {
  const result = runScript(['--task', '446', '--bogus']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown argument: --bogus/);
});

test('get-testtask fetches and merges paginated task cases', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentao-testtask-pages-'));
  const tokenScript = path.join(dir, 'get-token.sh');
  const curlScript = path.join(dir, 'curl');
  const page1 = path.join(dir, 'page1.json');
  const page2 = path.join(dir, 'page2.json');
  const page3 = path.join(dir, 'page3.json');
  const logFile = path.join(dir, 'curl.log');

  fs.writeFileSync(
    tokenScript,
    [
      '#!/usr/bin/env bash',
      'set -euo pipefail',
      "printf 'export ZENTAO_URL=%q\\n' 'https://zentao.example.test'",
      "printf 'export ZENTAO_API_VERSION=%q\\n' 'v1'",
      "printf 'export ZENTAO_TOKEN=%q\\n' 'token'",
      '',
    ].join('\n'),
    'utf8'
  );

  const taskBase = { id: 447, name: 'Task 447', status: 'wait' };
  fs.writeFileSync(page1, JSON.stringify({ ...taskBase, testcases: [{ id: 1, task: 447, case: 1001 }, { id: 2, task: 447, case: 1002 }] }), 'utf8');
  fs.writeFileSync(page2, JSON.stringify({ ...taskBase, testcases: [{ id: 3, task: 447, case: 1003 }] }), 'utf8');
  fs.writeFileSync(page3, JSON.stringify({ ...taskBase, testcases: [] }), 'utf8');

  fs.writeFileSync(
    curlScript,
    [
      '#!/usr/bin/env bash',
      'set -euo pipefail',
      'out=""',
      'url=""',
      'while [[ $# -gt 0 ]]; do',
      '  case "$1" in',
      '    -o)',
      '      out="$2"',
      '      shift 2',
      '      ;;',
      '    -w)',
      '      shift 2',
      '      ;;',
      '    -sS)',
      '      shift',
      '      ;;',
      '    -H)',
      '      shift 2',
      '      ;;',
      '    *)',
      '      url="$1"',
      '      shift',
      '      ;;',
      '  esac',
      'done',
      `printf '%s\\n' "$url" >> "${toBashPath(logFile)}"`,
      `if [[ "$url" == *"page=1"* ]]; then cat "${toBashPath(page1)}" > "$out";`,
      `elif [[ "$url" == *"page=2"* ]]; then cat "${toBashPath(page2)}" > "$out";`,
      `else cat "${toBashPath(page3)}" > "$out"; fi`,
      "printf '200'",
      '',
    ].join('\n'),
    'utf8'
  );
  fs.chmodSync(tokenScript, 0o755);
  fs.chmodSync(curlScript, 0o755);

  try {
    const result = runScript(['--task', '447'], {
      env: {
        ...process.env,
        GET_TOKEN_SCRIPT: tokenScript,
        CURL_BIN: curlScript,
        PATH: `${dir}${path.delimiter}${process.env.PATH}`,
        ZENTAO_TESTTASK_PAGE_LIMIT: '2',
      },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1001, 1002, 1003]);

    const urls = fs.readFileSync(logFile, 'utf8');
    assert.match(urls, /limit=2&page=1/);
    assert.match(urls, /limit=2&page=2/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
