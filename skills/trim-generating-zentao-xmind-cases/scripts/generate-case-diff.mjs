import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, parse, resolve } from 'node:path';

const readJson = (filePath) => JSON.parse(readFileSync(resolve(filePath), 'utf-8'));

const normalizePayload = (payload) => (Array.isArray(payload) ? { cases: payload } : payload);

const stringify = (value) => JSON.stringify(value, null, 2);

const compareCase = (beforeCase, afterCase) => {
  const fieldChanges = [];
  const fields = ['module', 'title', 'priority', 'preconditions', 'steps', 'sourceRefs', 'assumptions', 'tags'];

  for (const field of fields) {
    const beforeValue = beforeCase[field];
    const afterValue = afterCase[field];
    if (stringify(beforeValue) !== stringify(afterValue)) {
      fieldChanges.push({
        field,
        before: beforeValue,
        after: afterValue,
      });
    }
  }

  return fieldChanges;
};

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const createDiffSummary = ({ beforeCases, afterCases }) => {
  const beforeMap = new Map(beforeCases.map((record) => [record.caseId, record]));
  const afterMap = new Map(afterCases.map((record) => [record.caseId, record]));

  const added = [];
  const removed = [];
  const modified = [];

  for (const [caseId, afterCase] of afterMap.entries()) {
    const beforeCase = beforeMap.get(caseId);
    if (!beforeCase) {
      added.push(afterCase);
      continue;
    }

    const fieldChanges = compareCase(beforeCase, afterCase);
    if (fieldChanges.length) {
      modified.push({
        caseId,
        before: beforeCase,
        after: afterCase,
        fieldChanges,
      });
    }
  }

  for (const [caseId, beforeCase] of beforeMap.entries()) {
    if (!afterMap.has(caseId)) {
      removed.push(beforeCase);
    }
  }

  return { added, removed, modified };
};

const createMarkdown = ({ beforeFile, afterFile, diff }) => {
  const lines = [];
  lines.push('# 用例差异清单');
  lines.push('');
  lines.push(`Before: \`${beforeFile}\``);
  lines.push(`After: \`${afterFile}\``);
  lines.push('');
  lines.push('## Summary');
  lines.push(`- Added: ${diff.added.length}`);
  lines.push(`- Removed: ${diff.removed.length}`);
  lines.push(`- Modified: ${diff.modified.length}`);
  lines.push('');

  lines.push('## Added');
  if (!diff.added.length) {
    lines.push('- None');
  } else {
    for (const record of diff.added) {
      lines.push(`- \`${record.caseId}\` ${record.title}`);
    }
  }
  lines.push('');

  lines.push('## Removed');
  if (!diff.removed.length) {
    lines.push('- None');
  } else {
    for (const record of diff.removed) {
      lines.push(`- \`${record.caseId}\` ${record.title}`);
    }
  }
  lines.push('');

  lines.push('## Modified');
  if (!diff.modified.length) {
    lines.push('- None');
  } else {
    for (const record of diff.modified) {
      lines.push(`- \`${record.caseId}\` ${record.after.title}`);
      for (const change of record.fieldChanges) {
        lines.push(`  - ${change.field}`);
        lines.push(`    - before: \`${JSON.stringify(change.before)}\``);
        lines.push(`    - after: \`${JSON.stringify(change.after)}\``);
      }
    }
  }
  lines.push('');

  return `${lines.join('\n')}\n`;
};

const createHtml = ({ beforeFile, afterFile, diff }) => {
  const addedItems = diff.added.length
    ? diff.added.map((record) => `<li><span class="tag added">ADDED</span><code>${escapeHtml(record.caseId)}</code> ${escapeHtml(record.title)}</li>`).join('')
    : '<li>None</li>';

  const removedItems = diff.removed.length
    ? diff.removed.map((record) => `<li><span class="tag removed">REMOVED</span><code>${escapeHtml(record.caseId)}</code> ${escapeHtml(record.title)}</li>`).join('')
    : '<li>None</li>';

  const modifiedItems = diff.modified.length
    ? diff.modified
        .map((record) => {
          const changes = record.fieldChanges
            .map(
              (change) => `
                <tr>
                  <td>${escapeHtml(change.field)}</td>
                  <td><pre>${escapeHtml(JSON.stringify(change.before, null, 2))}</pre></td>
                  <td><pre>${escapeHtml(JSON.stringify(change.after, null, 2))}</pre></td>
                </tr>`,
            )
            .join('');

          return `
            <details open>
              <summary><span class="tag modified">MODIFIED</span><code>${escapeHtml(record.caseId)}</code> ${escapeHtml(record.after.title)}</summary>
              <table>
                <thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
                <tbody>${changes}</tbody>
              </table>
            </details>`;
        })
        .join('')
    : '<p>None</p>';

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>用例差异清单</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 24px; color: #222; }
    h1, h2 { margin-bottom: 8px; }
    code { background: #f4f4f4; padding: 2px 6px; border-radius: 4px; }
    .meta { margin-bottom: 16px; color: #555; }
    .tag { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 12px; margin-right: 8px; color: white; }
    .added { background: #2da44e; }
    .removed { background: #cf222e; }
    .modified { background: #bf8700; }
    table { border-collapse: collapse; width: 100%; margin: 12px 0 20px; }
    th, td { border: 1px solid #ddd; vertical-align: top; padding: 8px; }
    th { background: #fafafa; }
    pre { white-space: pre-wrap; word-break: break-word; margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    details { margin-bottom: 20px; }
    ul { padding-left: 20px; }
  </style>
</head>
<body>
  <h1>用例差异清单</h1>
  <div class="meta">Before: <code>${escapeHtml(beforeFile)}</code><br/>After: <code>${escapeHtml(afterFile)}</code></div>
  <h2>Summary</h2>
  <ul>
    <li>Added: ${diff.added.length}</li>
    <li>Removed: ${diff.removed.length}</li>
    <li>Modified: ${diff.modified.length}</li>
  </ul>
  <h2>Added</h2>
  <ul>${addedItems}</ul>
  <h2>Removed</h2>
  <ul>${removedItems}</ul>
  <h2>Modified</h2>
  ${modifiedItems}
</body>
</html>
`;
};

export const generateCaseDiff = ({ beforeJsonFile, afterJsonFile, markdownOutputFile, htmlOutputFile }) => {
  const beforePayload = normalizePayload(readJson(beforeJsonFile));
  const afterPayload = normalizePayload(readJson(afterJsonFile));

  const diff = createDiffSummary({
    beforeCases: beforePayload.cases || [],
    afterCases: afterPayload.cases || [],
  });

  if (markdownOutputFile) {
    mkdirSync(dirname(resolve(markdownOutputFile)), { recursive: true });
    writeFileSync(resolve(markdownOutputFile), createMarkdown({ beforeFile: beforeJsonFile, afterFile: afterJsonFile, diff }));
  }

  if (htmlOutputFile) {
    mkdirSync(dirname(resolve(htmlOutputFile)), { recursive: true });
    writeFileSync(resolve(htmlOutputFile), createHtml({ beforeFile: beforeJsonFile, afterFile: afterJsonFile, diff }));
  }

  return diff;
};

