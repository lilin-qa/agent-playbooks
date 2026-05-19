const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const script = path.join(__dirname, 'validate-browser-test-audit.js');

function runScript(args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
}

function writeText(filePath, value = 'ok') {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, value, 'utf8');
}

function createCase(runDir, options) {
  const caseDir = path.join(runDir, 'cases', String(options.caseId));
  const evidence = [
    'screenshots/attempt-1-001-before-click.png',
    'screenshots/attempt-1-002-after-click.png',
    'visible-text/attempt-1-step-100-after.txt',
    'dom-snapshots/attempt-1-step-100-after.txt',
  ];

  for (const evidencePath of evidence) {
    writeText(path.join(caseDir, evidencePath));
  }

  writeJson(path.join(caseDir, 'testcase.json'), {
    case: options.caseId,
    title: `case ${options.caseId}`,
  });

  writeJson(path.join(caseDir, 'result.json'), {
    caseId: options.caseId,
    taskCaseId: options.taskCaseId || options.caseId + 1000,
    title: `case ${options.caseId}`,
    status: options.status,
    writeCandidate: options.writeCandidate,
    confidence: options.confidence || 'high',
    reason: options.reason || '页面现象明确，证据充分。',
    attempts: options.attempts || [
      {
        attempt: 1,
        status: options.status,
        reason: options.reason || '页面现象明确，证据充分。',
      },
    ],
    steps: [
      {
        stepId: 100,
        status: options.status === 'flaky' ? 'needs-review' : options.status,
        expected: '预期结果',
        actual: '实际结果',
        evidence,
      },
    ],
  });

  writeText(
    path.join(caseDir, 'timeline.jsonl'),
    JSON.stringify({
      time: '2026-05-18 10:32:11',
      attempt: 1,
      caseId: options.caseId,
      stepId: 100,
      actionType: 'click',
      action: '点击筛选按钮',
      url: 'http://example.test/app',
      beforeScreenshot: 'screenshots/attempt-1-001-before-click.png',
      afterScreenshot: 'screenshots/attempt-1-002-after-click.png',
      visibleText: 'visible-text/attempt-1-step-100-after.txt',
      domSnapshot: 'dom-snapshots/attempt-1-step-100-after.txt',
    }) + '\n'
  );

  if (options.writeCandidate) {
    writeJson(path.join(caseDir, 'payload-dry-run.json'), {
      steps: [
        {
          result: options.status,
          real: options.status === 'pass' ? '通过。' : '页面现象明确，证据充分。',
        },
      ],
    });
  }
}

function withAuditRun(cases, fn, overrides = {}) {
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentao-audit-'));

  try {
    writeText(path.join(runDir, 'report.html'), '<!doctype html><meta charset="utf-8"><title>report</title>');
    writeJson(path.join(runDir, 'task-446-source.json'), { task: { id: 446 } });
    writeText(
      path.join(runDir, 'action-log.jsonl'),
      JSON.stringify({
        time: '2026-05-18 10:30:00',
        action: '开始执行 ZenTao task 446',
        url: 'http://example.test/app',
      }) + '\n'
    );

    for (const item of cases) {
      createCase(runDir, item);
    }

    const counts = {
      total: cases.length,
      pass: cases.filter((item) => item.status === 'pass').length,
      fail: cases.filter((item) => item.status === 'fail').length,
      blocked: cases.filter((item) => item.status === 'blocked').length,
      needsReview: cases.filter((item) => item.status === 'needs-review').length,
      flaky: cases.filter((item) => item.status === 'flaky').length,
      writeCandidates: cases.filter((item) => item.writeCandidate).length,
      ...overrides.counts,
    };

    writeJson(path.join(runDir, 'summary.json'), {
      taskId: 446,
      generatedAt: '2026-05-18 10:40:00',
      counts,
      cases: cases.map((item) => ({
        caseId: item.caseId,
        title: `case ${item.caseId}`,
        status: item.status,
        writeCandidate: item.writeCandidate,
      })),
    });

    writeJson(
      path.join(runDir, 'flaky-cases.json'),
      overrides.flakyCases || cases.filter((item) => item.status === 'flaky').map((item) => ({ caseId: item.caseId }))
    );
    writeJson(
      path.join(runDir, 'needs-review-cases.json'),
      overrides.needsReviewCases || cases.filter((item) => item.status === 'needs-review').map((item) => ({ caseId: item.caseId }))
    );

    return fn(runDir);
  } finally {
    fs.rmSync(runDir, { recursive: true, force: true });
  }
}

test('validate-browser-test-audit accepts blocked write candidates and non-writable flaky cases', () => {
  withAuditRun(
    [
      { caseId: 84803, status: 'blocked', writeCandidate: true },
      {
        caseId: 84330,
        status: 'flaky',
        writeCandidate: false,
        attempts: [
          { attempt: 1, status: 'pass', reason: '第一次通过。' },
          { attempt: 2, status: 'fail', reason: '第二次失败。' },
        ],
      },
    ],
    (runDir) => {
      const result = runScript(['--run-dir', runDir]);

      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(JSON.parse(result.stdout).counts, {
        total: 2,
        pass: 0,
        fail: 0,
        blocked: 1,
        needsReview: 0,
        flaky: 1,
        writeCandidates: 1,
      });
    }
  );
});

test('validate-browser-test-audit rejects flaky write candidates', () => {
  withAuditRun([{ caseId: 84330, status: 'flaky', writeCandidate: true }], (runDir) => {
    const result = runScript(['--run-dir', runDir]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must not be a write candidate/);
  });
});

test('validate-browser-test-audit rejects missing evidence files', () => {
  withAuditRun([{ caseId: 84803, status: 'blocked', writeCandidate: true }], (runDir) => {
    fs.rmSync(path.join(runDir, 'cases', '84803', 'dom-snapshots'), { recursive: true, force: true });

    const result = runScript(['--run-dir', runDir]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /does not exist/);
  });
});

test('validate-browser-test-audit rejects incorrect summary counts', () => {
  withAuditRun(
    [{ caseId: 84803, status: 'blocked', writeCandidate: true }],
    (runDir) => {
      const result = runScript(['--run-dir', runDir]);

      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /summary\.counts\.blocked expected 0, calculated 1/);
    },
    { counts: { blocked: 0 } }
  );
});

test('validate-browser-test-audit rejects suspicious question-mark runs in report output', () => {
  withAuditRun([{ caseId: 84803, status: 'blocked', writeCandidate: true }], (runDir) => {
    fs.writeFileSync(path.join(runDir, 'report.html'), '<!doctype html><meta charset="utf-8"><title>????</title>', 'utf8');

    const result = runScript(['--run-dir', runDir]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /suspicious consecutive question marks/);
  });
});

test('validate-browser-test-audit requires needs-review cases in needs-review-cases.json', () => {
  withAuditRun(
    [{ caseId: 84331, status: 'needs-review', writeCandidate: false }],
    (runDir) => {
      const result = runScript(['--run-dir', runDir]);

      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /missing from needs-review-cases\.json/);
    },
    { needsReviewCases: [] }
  );
});
