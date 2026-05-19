const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const script = path.join(__dirname, 'generate-browser-test-report.js');

function runScript(args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
}

function writeJson(filePath, value, encoding = 'utf8') {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), encoding);
}

function writeText(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, value, 'utf8');
}

function createRun(fn, options = {}) {
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentao-report-'));
  const source = {
    task: {
      id: 447,
      name: '【素材库V0.3】第一轮测试',
    },
    testcases: [
      {
        taskCaseId: 152047,
        case: 85112,
        caseVersion: 1,
        title: 'Seek-审阅分享/外链设置-布局设置-修改宽高比后分享详情页按新宽高比展示',
        assignedTo: 'limenglin',
        precondition: '用户已进入普通外链详情设置页',
        pri: 3,
        lastRunResult: '',
        results: 0,
        steps: [
          {
            id: 226014,
            type: 'step',
            desc: '展开布局设置并保存',
            expect: '设置保存成功',
          },
        ],
      },
    ],
  };

  try {
    writeJson(path.join(runDir, 'task-447-source.json'), source, options.sourceEncoding || 'utf8');

    writeJson(path.join(runDir, 'summary.json'), {
      taskId: 447,
      task: {
        id: 447,
        name: '【素材库V0.3】第一轮测试',
      },
      generatedAt: '2026-05-18 16:50:00',
      writeMode: 'confirm',
      wroteToZentao: false,
      sensitiveDataCheck: '未写入密码、Token、Cookie 或 Session ID。',
      counts: {
        total: 1,
        pass: 0,
        fail: 0,
        blocked: 1,
        needsReview: 0,
        flaky: 0,
        writeCandidates: 1,
      },
      cases: [
        {
          caseId: 85112,
          title: 'Seek-审阅分享/外链设置-布局设置-修改宽高比后分享详情页按新宽高比展示',
          status: 'blocked',
          writeCandidate: true,
        },
      ],
    });

    writeJson(path.join(runDir, 'flaky-cases.json'), []);
    writeJson(path.join(runDir, 'needs-review-cases.json'), []);
    writeJson(path.join(runDir, 'cases', '85112', 'testcase.json'), {
      case: 85112,
      title: 'Seek-审阅分享/外链设置-布局设置-修改宽高比后分享详情页按新宽高比展示',
    });
    writeJson(path.join(runDir, 'cases', '85112', 'result.json'), {
      caseId: 85112,
      taskCaseId: 152047,
      title: 'Seek-审阅分享/外链设置-布局设置-修改宽高比后分享详情页按新宽高比展示',
      assignedTo: 'limenglin',
      pri: 3,
      status: 'blocked',
      writeCandidate: true,
      confidence: 'high',
      reason: '浏览器无法打开设置面板，无法继续执行用例步骤。',
      attempts: [
        {
          attempt: 1,
          status: 'blocked',
          reason: '浏览器无法打开设置面板，无法继续执行用例步骤。',
        },
      ],
      steps: [
        {
          stepId: 226014,
          status: 'blocked',
          expected: '设置保存成功',
          actual: '实际页面未展示设置面板。',
          evidence: ['visible-text/attempt-1-step-226014-after.txt'],
        },
      ],
    });
    writeJson(path.join(runDir, 'cases', '85112', 'payload-dry-run.json'), {
      steps: [
        {
          id: 226014,
          result: 'blocked',
          real: '实际页面未展示设置面板，无法继续执行。',
        },
      ],
    });
    writeText(
      path.join(runDir, 'cases', '85112', 'timeline.jsonl'),
      `${JSON.stringify({
        time: '2026-05-18 16:50:00',
        action: '尝试打开外链设置面板',
        url: 'http://example.test/share-builder',
        visibleText: 'visible-text/attempt-1-step-226014-after.txt',
      })}\n`
    );
    writeText(path.join(runDir, 'cases', '85112', 'visible-text', 'attempt-1-step-226014-after.txt'), '页面文本');

    return fn(runDir);
  } finally {
    fs.rmSync(runDir, { recursive: true, force: true });
  }
}

test('generate-browser-test-report writes a UTF-8 HTML report with Chinese labels and case data', () => {
  createRun((runDir) => {
    const result = runScript(['--run-dir', runDir]);

    assert.equal(result.status, 0, result.stderr);
    const html = fs.readFileSync(path.join(runDir, 'report.html'), 'utf8');
    assert.match(html, /<meta charset="utf-8">/);
    assert.match(html, /浏览器测试报告/);
    assert.match(html, /执行时间线/);
    assert.match(html, /Seek-审阅分享/);
    assert.doesNotMatch(html, /\?{3,}/);
  });
});

test('generate-browser-test-report reads UTF-16LE source JSON produced by PowerShell redirection', () => {
  createRun(
    (runDir) => {
      const result = runScript(['--run-dir', runDir]);

      assert.equal(result.status, 0, result.stderr);
      const html = fs.readFileSync(path.join(runDir, 'report.html'), 'utf8');
      assert.match(html, /【素材库V0\.3】第一轮测试/);
    },
    { sourceEncoding: 'utf16le' }
  );
});

test('generate-browser-test-report rejects suspicious question-mark runs in HTML or JSON outputs', () => {
  createRun((runDir) => {
    writeJson(path.join(runDir, 'cases', '85112', 'result.json'), {
      caseId: 85112,
      status: 'blocked',
      writeCandidate: true,
      reason: '????',
      steps: [],
    });

    const result = runScript(['--run-dir', runDir]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Detected suspicious consecutive question marks/);
    assert.match(result.stderr, /cases\/85112\/result\.json/);
  });
});
