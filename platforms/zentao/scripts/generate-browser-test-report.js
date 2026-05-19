#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const QUESTION_MARK_RUN = /\?{3,}/;
const TEXT_EXTENSIONS = new Set(['.html', '.json']);

function usage() {
  process.stderr.write(
    [
      'Usage: node platforms/zentao/scripts/generate-browser-test-report.js --run-dir <path>',
      '',
      'Reads a ZenTao browser-test audit run directory and writes report.html.',
    ].join('\n')
  );
  process.stderr.write('\n');
}

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function decodeText(buffer) {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.toString('utf16le').replace(/^\uFEFF/, '');
  }

  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    fail('UTF-16BE text files are not supported. Please rewrite the file as UTF-8.');
  }

  if (buffer.length >= 4 && buffer[1] === 0x00 && buffer[3] === 0x00) {
    return buffer.toString('utf16le').replace(/^\uFEFF/, '');
  }

  return buffer.toString('utf8').replace(/^\uFEFF/, '');
}

function readText(filePath) {
  return decodeText(fs.readFileSync(filePath));
}

function writeText(filePath, value) {
  fs.writeFileSync(filePath, value, 'utf8');
}

function readJson(filePath, label) {
  if (!fs.existsSync(filePath)) {
    fail(`Missing ${label}: ${filePath}`);
  }

  try {
    return JSON.parse(readText(filePath));
  } catch (error) {
    fail(`Failed to parse ${label}: ${error.message}`);
  }
}

function readOptionalJson(filePath) {
  if (!fs.existsSync(filePath)) {
    return undefined;
  }

  return readJson(filePath, path.basename(filePath));
}

function readOptionalText(filePath) {
  if (!fs.existsSync(filePath)) {
    return '';
  }

  return readText(filePath);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nl2br(value) {
  return escapeHtml(value).replace(/\r?\n/g, '<br>');
}

function safeRelativePath(value) {
  const normalized = String(value || '').replace(/\\/g, '/');

  if (
    !normalized ||
    normalized.includes('..') ||
    path.isAbsolute(normalized) ||
    /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(normalized)
  ) {
    return '';
  }

  return normalized;
}

function caseIdOf(value) {
  return Number(value.caseId || value.case || value.id);
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value;
    }
    if (value !== undefined && value !== null && typeof value !== 'string') {
      return value;
    }
  }

  return '';
}

function loadSource(runDir, taskId) {
  const sourcePath = path.join(runDir, `task-${taskId}-source.json`);
  const source = readOptionalJson(sourcePath);

  if (!source) {
    return { task: { id: taskId, name: `Task ${taskId}` }, testcases: [] };
  }

  return source;
}

function buildCaseIndex(source) {
  const map = new Map();

  for (const item of source.testcases || source.cases || []) {
    const caseId = caseIdOf(item);
    if (Number.isInteger(caseId)) {
      map.set(caseId, item);
    }
  }

  return map;
}

function statusBadge(status) {
  return `<span class="badge ${escapeHtml(status)}">${escapeHtml(status)}</span>`;
}

function evidenceLinks(caseId, result) {
  const links = [];
  const seen = new Set();

  function add(value, label) {
    const rel = safeRelativePath(value);
    if (!rel || seen.has(rel)) {
      return;
    }
    seen.add(rel);
    links.push(`<a href="cases/${caseId}/${escapeHtml(rel)}">${escapeHtml(label || path.basename(rel))}</a>`);
  }

  for (const step of result.steps || []) {
    for (const evidence of step.evidence || []) {
      add(evidence);
    }
  }

  return links.length ? links.join(' / ') : '<span class="muted">无</span>';
}

function renderTimeline(caseId, runDir) {
  const timelinePath = path.join(runDir, 'cases', String(caseId), 'timeline.jsonl');
  const text = readOptionalText(timelinePath);

  if (!text.trim()) {
    return '<p class="muted">无执行时间线。</p>';
  }

  const rows = [];
  for (const [index, line] of text.split(/\r?\n/).filter(Boolean).entries()) {
    try {
      const event = JSON.parse(line);
      const evidence = ['beforeScreenshot', 'afterScreenshot', 'visibleText', 'domSnapshot']
        .map((key) => {
          const rel = safeRelativePath(event[key]);
          return rel ? `<a href="cases/${caseId}/${escapeHtml(rel)}">${escapeHtml(key)}</a>` : '';
        })
        .filter(Boolean)
        .join(' / ');

      rows.push(
        `<tr><td>${index + 1}</td><td>${escapeHtml(event.time || '')}</td><td>${escapeHtml(
          event.action || event.actionType || ''
        )}</td><td>${escapeHtml(event.url || '')}</td><td>${evidence || '<span class="muted">无</span>'}</td></tr>`
      );
    } catch (error) {
      rows.push(`<tr><td>${index + 1}</td><td colspan="4">无法解析时间线：${escapeHtml(error.message)}</td></tr>`);
    }
  }

  return `<table><thead><tr><th>#</th><th>时间</th><th>动作</th><th>URL</th><th>证据</th></tr></thead><tbody>${rows.join(
    '\n'
  )}</tbody></table>`;
}

function renderTextExcerpt(caseId, runDir, title, relativePath) {
  const rel = safeRelativePath(relativePath);
  if (!rel) {
    return '';
  }

  const filePath = path.join(runDir, 'cases', String(caseId), rel);
  const text = readOptionalText(filePath).trim();

  if (!text) {
    return '';
  }

  const excerpt = text.length > 1200 ? `${text.slice(0, 1200)}\n...` : text;
  return `<details><summary>${escapeHtml(title)}</summary><pre>${escapeHtml(excerpt)}</pre></details>`;
}

function renderCaseDetails(runDir, summaryCase, sourceCase, result) {
  const caseId = summaryCase.caseId;
  const testCase = sourceCase || {};
  const steps = result.steps || [];
  const sourceSteps = testCase.steps || [];
  const payloadLink = result.writeCandidate
    ? `<a href="cases/${caseId}/payload-dry-run.json">payload-dry-run.json</a>`
    : '<span class="muted">无</span>';

  const stepRows = steps.map((step, index) => {
    const sourceStep = sourceSteps.find((item) => Number(item.id) === Number(step.stepId)) || sourceSteps[index] || {};
    return `<tr><td>${index + 1}</td><td>${nl2br(sourceStep.desc || '')}</td><td>${nl2br(
      firstNonEmpty(step.expected, sourceStep.expect, '无明确预期')
    )}</td><td>${statusBadge(step.status)}</td><td>${nl2br(step.actual || '')}</td></tr>`;
  });

  const firstEvidence = steps.flatMap((step) => step.evidence || []);
  const textSections = firstEvidence
    .filter((evidence) => evidence.endsWith('.txt') || evidence.endsWith('.html'))
    .slice(0, 4)
    .map((evidence) => renderTextExcerpt(caseId, runDir, evidence.includes('dom') ? 'DOM 文本摘录' : '页面文本摘录', evidence))
    .join('\n');

  return `<section class="case">
<h2>#${caseId} ${escapeHtml(firstNonEmpty(result.title, testCase.title, summaryCase.title))}</h2>
<p><b>状态</b> ${statusBadge(result.status)}
<b>优先级</b> P${escapeHtml(firstNonEmpty(result.pri, testCase.pri, ''))}
<b>指派给</b> ${escapeHtml(firstNonEmpty(result.assignedTo, testCase.assignedTo, ''))}
<b>可回填</b> ${result.writeCandidate ? '是' : '否'}
<b>payload</b> ${payloadLink}</p>
<p><b>前置条件</b><br>${nl2br(firstNonEmpty(testCase.precondition, '无'))}</p>
<p class="reason"><b>判定说明</b> ${nl2br(result.reason || '')}</p>
<table><thead><tr><th>#</th><th>步骤描述</th><th>预期结果</th><th>步骤状态</th><th>实际结果</th></tr></thead><tbody>${stepRows.join(
    '\n'
  )}</tbody></table>
<h3>执行时间线</h3>
${renderTimeline(caseId, runDir)}
${textSections}
</section>`;
}

function renderManualAttention(summary, sourceIndex, runDir) {
  const items = [];

  for (const item of summary.cases || []) {
    const result = readOptionalJson(path.join(runDir, 'cases', String(item.caseId), 'result.json')) || item;
    const sourceCase = sourceIndex.get(Number(item.caseId)) || {};
    const zentaoResult = sourceCase.lastRunResult || '';
    const isMismatch = zentaoResult && zentaoResult !== result.status;

    if (['needs-review', 'flaky'].includes(result.status) || isMismatch) {
      items.push(
        `<li>#${escapeHtml(item.caseId)} ${escapeHtml(firstNonEmpty(item.title, sourceCase.title))}：${statusBadge(
          result.status
        )}${isMismatch ? `；ZenTao 当前结果 ${escapeHtml(zentaoResult)}` : ''}</li>`
      );
    }
  }

  return items.length
    ? `<ul>${items.join('\n')}</ul>`
    : '<p class="muted">无 needs-review、flaky 或本地与 ZenTao 当前结果不一致的用例。</p>';
}

function renderFlakyStats(summary, runDir) {
  const items = [];

  for (const item of summary.cases || []) {
    const result = readOptionalJson(path.join(runDir, 'cases', String(item.caseId), 'result.json')) || item;
    if (result.status !== 'flaky') {
      continue;
    }

    const attempts = (result.attempts || [])
      .map((attempt) => `第 ${escapeHtml(attempt.attempt)} 次：${escapeHtml(attempt.status)} - ${escapeHtml(attempt.reason)}`)
      .join('<br>');
    items.push(`<li>#${escapeHtml(item.caseId)} ${escapeHtml(item.title || result.title)}<br>${attempts}</li>`);
  }

  return items.length ? `<ul>${items.join('\n')}</ul>` : '<p class="muted">无 flaky 用例。</p>';
}

function buildReport(runDir, summary, source) {
  const sourceIndex = buildCaseIndex(source);
  const counts = summary.counts || {};
  const task = summary.task || source.task || { id: summary.taskId, name: `Task ${summary.taskId}` };
  const rows = [];
  const details = [];

  for (const item of summary.cases || []) {
    const caseId = Number(item.caseId);
    const resultPath = path.join(runDir, 'cases', String(caseId), 'result.json');
    const result = readOptionalJson(resultPath) || item;
    const sourceCase = sourceIndex.get(caseId) || {};
    const title = firstNonEmpty(result.title, item.title, sourceCase.title, `Case ${caseId}`);
    const zentaoResult = sourceCase.lastRunResult || '未执行';
    const executionCount = sourceCase.results ?? '';

    rows.push(`<tr>
<td>${caseId}</td>
<td>P${escapeHtml(firstNonEmpty(result.pri, sourceCase.pri, ''))}</td>
<td>${escapeHtml(title)}</td>
<td>${statusBadge(result.status)}</td>
<td>${escapeHtml(zentaoResult)}</td>
<td>${escapeHtml(result.confidence || '')}</td>
<td>${result.writeCandidate ? '是' : '否'}</td>
<td>${escapeHtml(firstNonEmpty(result.assignedTo, sourceCase.assignedTo, summary.assignedTo, ''))}</td>
<td>${escapeHtml(executionCount)}</td>
<td>${evidenceLinks(caseId, result)}</td>
</tr>`);
    details.push(renderCaseDetails(runDir, item, sourceCase, result));
  }

  const wroteText = summary.wroteToZentao ? '已回填 ZenTao' : '未回填 ZenTao';

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>ZenTao Task ${escapeHtml(task.id || summary.taskId)} 浏览器测试报告</title>
<style>
body{font-family:Arial,"Microsoft YaHei","PingFang SC",sans-serif;margin:0;background:#f6f8fb;color:#152033;line-height:1.5}
.hero{background:#142033;color:white;padding:28px 36px}.wrap{max-width:1180px;margin:0 auto;padding:24px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:18px 0}.card{background:white;border:1px solid #dde3ee;border-radius:8px;padding:14px}.card b{font-size:24px}
table{width:100%;border-collapse:collapse;background:white;border:1px solid #dde3ee;border-radius:8px;overflow:hidden}th,td{border-bottom:1px solid #e7ecf4;padding:10px;text-align:left;vertical-align:top}th{background:#eef3fb}
.badge{display:inline-block;border-radius:999px;padding:2px 9px;font-weight:700;background:#e8eef7;color:#24324a}.pass{background:#ddf7e7;color:#116b34}.fail{background:#ffe4e0;color:#a02b20}.blocked{background:#fff2d7;color:#8a5600}.needs-review,.flaky{background:#ede7ff;color:#5535a6}
.notice{background:#fff8e6;border:1px solid #f1c36d;border-radius:8px;padding:14px;margin:16px 0}.case{background:white;border:1px solid #dde3ee;border-radius:8px;padding:16px;margin:18px 0}.reason{background:#fff8e6;border:1px solid #f1c36d;border-radius:8px;padding:10px}.muted{color:#68758a}a{color:#1c66d6}pre{white-space:pre-wrap;background:#101827;color:#eef4ff;border-radius:6px;padding:12px;overflow:auto}
</style>
</head>
<body>
<div class="hero">
<h1>ZenTao Task ${escapeHtml(task.id || summary.taskId)} 浏览器测试报告</h1>
<p>任务：${escapeHtml(task.name || '')} / 生成时间：${escapeHtml(summary.generatedAt || '')} / ${escapeHtml(wroteText)}</p>
</div>
<main class="wrap">
<div class="cards">
<div class="card">总用例<br><b>${escapeHtml(counts.total ?? 0)}</b></div>
<div class="card">通过<br><b>${escapeHtml(counts.pass ?? 0)}</b></div>
<div class="card">失败<br><b>${escapeHtml(counts.fail ?? 0)}</b></div>
<div class="card">阻塞<br><b>${escapeHtml(counts.blocked ?? 0)}</b></div>
<div class="card">需复核<br><b>${escapeHtml(counts.needsReview ?? 0)}</b></div>
<div class="card">不稳定<br><b>${escapeHtml(counts.flaky ?? 0)}</b></div>
</div>
<div class="notice"><b>敏感信息检查</b><br>${escapeHtml(
    summary.sensitiveDataCheck || '报告不包含密码、Token、Cookie 或 Session ID。'
  )}<br><span class="muted">回填模式：${escapeHtml(summary.writeMode || 'confirm')}；写入候选：${escapeHtml(
    counts.writeCandidates ?? 0
  )}</span></div>
<h2>人工关注</h2>
${renderManualAttention(summary, sourceIndex, runDir)}
<h2>Flaky 统计</h2>
${renderFlakyStats(summary, runDir)}
<h2>用例列表</h2>
<table><thead><tr><th>Case</th><th>P</th><th>标题</th><th>本地结果</th><th>ZenTao 当前结果</th><th>置信度</th><th>可回填</th><th>执行人</th><th>执行次数</th><th>证据</th></tr></thead><tbody>${rows.join(
    '\n'
  )}</tbody></table>
<h2>用例详情</h2>
${details.join('\n')}
</main>
</body>
</html>
`;
}

function listTextFiles(dir) {
  const files = [];

  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);

      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        files.push(fullPath);
      }
    }
  }

  walk(dir);
  return files;
}

function findQuestionMarkRuns(runDir) {
  const matches = [];

  for (const filePath of listTextFiles(runDir)) {
    const text = readText(filePath);
    const match = text.match(QUESTION_MARK_RUN);

    if (match) {
      matches.push({
        file: path.relative(runDir, filePath).replace(/\\/g, '/'),
        sample: match[0],
      });
    }
  }

  return matches;
}

function parseArgs(argv) {
  let runDir = '';

  for (let index = 2; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--run-dir') {
      runDir = argv[index + 1] || '';
      index += 1;
    } else if (arg === '--help' || arg === '-h') {
      usage();
      process.exit(0);
    } else {
      fail(`Unknown argument: ${arg}`);
    }
  }

  if (!runDir) {
    usage();
    process.exit(1);
  }

  return { runDir: path.resolve(runDir) };
}

function main() {
  const { runDir } = parseArgs(process.argv);

  if (!fs.existsSync(runDir) || !fs.statSync(runDir).isDirectory()) {
    fail(`Missing run directory: ${runDir}`);
  }

  const summary = readJson(path.join(runDir, 'summary.json'), 'summary.json');
  if (!Number.isInteger(summary.taskId) || summary.taskId < 1) {
    fail('summary.taskId must be a positive integer.');
  }

  const source = loadSource(runDir, summary.taskId);
  const html = buildReport(runDir, summary, source);
  const reportPath = path.join(runDir, 'report.html');
  writeText(reportPath, html);

  const matches = findQuestionMarkRuns(runDir);
  if (matches.length) {
    fail(`Detected suspicious consecutive question marks in generated HTML/JSON: ${JSON.stringify(matches)}`);
  }

  process.stdout.write(JSON.stringify({ ok: true, report: reportPath, scannedFiles: listTextFiles(runDir).length }, null, 2));
  process.stdout.write('\n');
}

if (require.main === module) {
  main();
}

module.exports = {
  buildReport,
  findQuestionMarkRuns,
};
