import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const readJson = (filePath) => JSON.parse(readFileSync(resolve(filePath), 'utf-8'));

const asArray = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);

const collectCaseText = (cases) =>
  cases.map((record) => ({
    caseId: record.caseId || '',
    text: [
      record.module || '',
      record.title || '',
      ...(record.preconditions || []),
      ...(record.steps || []).flatMap((item) => [item.step || '', item.expected || '']),
      ...(record.assumptions || []),
      ...(record.tags || []),
    ]
      .join(' ')
      .toLowerCase(),
  }));

const matchRule = (rule, caseTexts) => {
  const normalizedRule = String(rule || '').trim();
  if (!normalizedRule) {
    return { status: 'needs-review', matches: [] };
  }

  const tokens = normalizedRule
    .toLowerCase()
    .replace(/[“”"'`]/g, '')
    .split(/[\s，,。：:；;、（）()【】\[\]\/]+/)
    .filter((item) => item.length >= 2);

  const matches = caseTexts
    .filter((entry) => tokens.length && tokens.every((token) => entry.text.includes(token)))
    .map((entry) => entry.caseId);

  return {
    status: matches.length ? 'covered' : 'needs-review',
    matches,
  };
};

const renderSection = (title, rules, caseTexts) => {
  const lines = [`## ${title}`];
  const items = asArray(rules);

  if (!items.length) {
    lines.push('- No explicit source items provided.');
    lines.push('');
    return lines;
  }

  for (const rule of items) {
    const result = matchRule(rule, caseTexts);
    const status = result.status === 'covered' ? 'Covered' : 'Needs Review';
    const matched = result.matches.length ? result.matches.map((id) => `\`${id}\``).join(', ') : 'None';
    lines.push(`- [${status}] ${rule}`);
    lines.push(`  - matched cases: ${matched}`);
  }

  lines.push('');
  return lines;
};

export const generateCoverageChecklist = ({ inputFile, outputFile }) => {
  const payload = readJson(inputFile);
  const normalized = Array.isArray(payload) ? { cases: payload } : payload;
  const cases = asArray(normalized.cases);
  const coverage = normalized.coverageChecklist || {};
  const caseTexts = collectCaseText(cases);

  const lines = [
    '# Coverage Checklist',
    '',
    `Source file: \`${resolve(inputFile)}\``,
    `Generated cases: ${cases.length}`,
    '',
    'This checklist is generated from explicit coverage seeds in the input JSON.',
    'If a section is empty, add `coverageChecklist` seeds when extracting rules from the source document.',
    '',
  ];

  lines.push(...renderSection('Table Rows', coverage.tableRows, caseTexts));
  lines.push(...renderSection('Highlighted Rules', coverage.highlightedRules, caseTexts));
  lines.push(...renderSection('Comments', coverage.comments, caseTexts));
  lines.push(...renderSection('Branch Rules', coverage.branchRules, caseTexts));

  mkdirSync(dirname(resolve(outputFile)), { recursive: true });
  writeFileSync(resolve(outputFile), `${lines.join('\n')}\n`);
  return resolve(outputFile);
};

