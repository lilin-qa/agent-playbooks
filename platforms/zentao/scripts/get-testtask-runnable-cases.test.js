const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const script = path.join(__dirname, 'get-testtask-runnable-cases.sh');

function runScript(args, options = {}) {
  return spawnSync('bash', [script, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    ...options,
  });
}

function toBashPath(filePath) {
  return filePath.replace(/\\/g, '/');
}

function withFixtureScript(taskJson, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentao-runnable-cases-'));
  const fixturePath = path.join(dir, 'fixture.json');
  const testtaskPath = path.join(dir, 'get-testtask.sh');
  const casesPath = path.join(dir, 'get-testtask-cases.sh');
  const tokenPath = path.join(dir, 'get-token.sh');

  fs.writeFileSync(fixturePath, JSON.stringify(taskJson), 'utf8');
  fs.writeFileSync(
    testtaskPath,
    `#!/usr/bin/env bash\nset -euo pipefail\ncat "${toBashPath(fixturePath)}"\n`,
    'utf8'
  );
  fs.writeFileSync(
    casesPath,
    [
      '#!/usr/bin/env bash',
      'set -euo pipefail',
      'testtask_file=""',
      'while [[ $# -gt 0 ]]; do',
      '  case "$1" in',
      '    --testtask-file)',
      '      testtask_file="$2"',
      '      shift 2',
      '      ;;',
      '    *)',
      '      shift',
      '      ;;',
      '  esac',
      'done',
      'if [[ -n "$testtask_file" ]]; then cat "$testtask_file"; else',
      `  cat "${toBashPath(fixturePath)}"`,
      'fi',
      '',
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    tokenPath,
    "#!/usr/bin/env bash\nset -euo pipefail\nprintf 'export ZENTAO_ACCOUNT=%q\\n' 'limenglin'\n",
    'utf8'
  );
  fs.chmodSync(testtaskPath, 0o755);
  fs.chmodSync(casesPath, 0o755);
  fs.chmodSync(tokenPath, 0o755);

  try {
    return fn({ testtaskPath, casesPath, tokenPath });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function testcase(overrides) {
  return {
    id: overrides.id,
    task: 446,
    case: overrides.case,
    title: overrides.title || `case ${overrides.case}`,
    assignedTo: overrides.assignedTo || 'limenglin',
    pri: overrides.pri || 2,
    caseVersion: overrides.caseVersion || 1,
    lastRunResult: overrides.lastRunResult || '',
    lastRunDate: '',
    results: overrides.results ?? 0,
    caseDetail: {
      precondition: overrides.precondition || 'logged in',
      steps: [{ id: overrides.stepId || overrides.case, type: 'step', desc: 'open page', expect: 'page works' }],
    },
  };
}

function sampleTask() {
  return {
    id: 446,
    name: 'Task 446',
    status: 'wait',
    testcases: [
      testcase({ id: 1, case: 1001, assignedTo: 'limenglin', caseVersion: 2, title: 'pending mine' }),
      testcase({ id: 2, case: 1002, assignedTo: 'limenglin', title: 'passed mine', lastRunResult: 'pass', results: 1 }),
      testcase({ id: 3, case: 1003, assignedTo: 'zouqiong', title: 'failed other', lastRunResult: 'fail', results: 1 }),
      testcase({ id: 4, case: 1004, assignedTo: 'limenglin', title: 'pending mine 2' }),
      testcase({ id: 5, case: 1005, assignedTo: 'zouqiong', title: 'pending other' }),
      testcase({ id: 6, case: 1006, assignedTo: 'limenglin', title: 'Seek exact title' }),
      testcase({ id: 7, case: 1007, assignedTo: 'zouqiong', title: 'Seek exact title' }),
      testcase({ id: 8, case: 1008, assignedTo: 'limenglin', title: 'Seek title contains asset', pri: 1 }),
      testcase({ id: 9, case: 1009, assignedTo: 'limenglin', title: 'Seek title contains asset low priority', pri: 2 }),
    ],
  };
}

test('get-testtask-runnable-cases prints usage when --task is missing', () => {
  const result = runScript([]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Usage:.*--task <id>/);
});

test('get-testtask-runnable-cases rejects placeholder testtask ids before issuing requests', () => {
  const result = runScript(['--task', 'id']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid testtask id/i);
});

test('get-testtask-runnable-cases rejects unknown filters before issuing requests', () => {
  const result = runScript(['--task', '446', '--filter', 'done']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid filter/i);
});

test('get-testtask-runnable-cases rejects invalid limits before issuing requests', () => {
    const result = runScript(['--task', '446', '--limit', '0']);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Invalid limit/i);
});

test('get-testtask-runnable-cases rejects invalid priorities before issuing requests', () => {
  const result = runScript(['--task', '446', '--pri', 'P0']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid priority/i);
});

test('get-testtask-runnable-cases rejects invalid sort modes before issuing requests', () => {
  const result = runScript(['--task', '446', '--sort', 'name-asc']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid sort/i);
});

test('get-testtask-runnable-cases rejects invalid case ranges before issuing requests', () => {
  const result = runScript(['--task', '446', '--case-range', '1001-1005']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid case range/i);
});

test('get-testtask-runnable-cases defaults to pending cases', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.filter, 'pending');
    assert.equal(parsed.counts.total, 9);
    assert.equal(parsed.counts.pending, 7);
    assert.equal(parsed.counts.runnable, 7);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1001, 1004, 1005, 1006, 1007, 1008, 1009]);
    assert.equal(parsed.testcases[0].assignedTo, 'limenglin');
    assert.equal(parsed.testcases[0].steps[0].desc, 'open page');
  });
});

test('get-testtask-runnable-cases can include all cases', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446', '--filter', 'all'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.counts.runnable, 9);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009]);
  });
});

test('get-testtask-runnable-cases can include failed or pending cases', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446', '--filter', 'failed-or-pending'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.counts.runnable, 8);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1001, 1003, 1004, 1005, 1006, 1007, 1008, 1009]);
  });
});

test('get-testtask-runnable-cases filters by assigned account', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446', '--assigned-to', 'limenglin'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.assignedTo, 'limenglin');
    assert.equal(parsed.counts.afterAssignedFilter, 5);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1001, 1004, 1006, 1008, 1009]);
  });
});

test('get-testtask-runnable-cases resolves --assigned-to me through get-token', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath, tokenPath }) => {
    const env = {
      ...process.env,
      GET_TESTTASK_SCRIPT: testtaskPath,
      GET_TESTTASK_CASES_SCRIPT: casesPath,
      GET_TOKEN_SCRIPT: tokenPath,
    };
    delete env.ZENTAO_ACCOUNT;
    const result = runScript(['--task', '446', '--assigned-to', 'me'], { env });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.assignedTo, 'limenglin');
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1001, 1004, 1006, 1008, 1009]);
  });
});

test('get-testtask-runnable-cases filters by descending case range', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446', '--filter', 'all', '--case-range', '1004..1002'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.deepEqual(parsed.caseRange, { from: 1004, to: 1002 });
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1002, 1003, 1004]);
  });
});

test('get-testtask-runnable-cases applies limit after filters', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446', '--assigned-to', 'limenglin', '--limit', '1'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.limit, 1);
    assert.equal(parsed.counts.afterCaseRangeFilter, 5);
    assert.equal(parsed.counts.runnable, 1);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1001]);
  });
});

test('get-testtask-runnable-cases applies ID ascending sort before limit', () => {
  const task = sampleTask();
  task.testcases = [...task.testcases].reverse();

  withFixtureScript(task, ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446', '--assigned-to', 'limenglin', '--sort', 'case-asc', '--limit', '2'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.sort, 'case-asc');
    assert.equal(parsed.counts.afterCaseRangeFilter, 5);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1001, 1004]);
  });
});

test('get-testtask-runnable-cases filters by exact title after assignee and status filters', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446', '--assigned-to', 'limenglin', '--title-equals', 'Seek exact title'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.titleEquals, 'Seek exact title');
    assert.equal(parsed.counts.afterAssignedFilter, 5);
    assert.equal(parsed.counts.afterTitleFilter, 1);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1006]);
  });
});

test('get-testtask-runnable-cases filters by title substring', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446', '--assigned-to', 'limenglin', '--title-contains', 'asset'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.titleContains, 'asset');
    assert.equal(parsed.counts.afterTitleFilter, 2);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1008, 1009]);
  });
});

test('get-testtask-runnable-cases filters by priority after title filters', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript([
      '--task',
      '446',
      '--assigned-to',
      'limenglin',
      '--title-contains',
      'asset',
      '--pri',
      '1',
    ], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.pri, 1);
    assert.equal(parsed.counts.afterTitleFilter, 2);
    assert.equal(parsed.counts.afterPriFilter, 1);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1008]);
  });
});

test('get-testtask-runnable-cases accepts P-prefixed priority aliases', () => {
  withFixtureScript(sampleTask(), ({ testtaskPath, casesPath }) => {
    const result = runScript(['--task', '446', '--assigned-to', 'limenglin', '--title-contains', 'asset', '--priority', 'P1'], {
      env: { ...process.env, GET_TESTTASK_SCRIPT: testtaskPath, GET_TESTTASK_CASES_SCRIPT: casesPath },
    });

    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.pri, 1);
    assert.deepEqual(parsed.testcases.map((tc) => tc.case), [1008]);
  });
});
