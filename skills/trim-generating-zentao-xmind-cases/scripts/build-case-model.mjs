import { readFileSync } from 'node:fs';

const VALID_PRIORITIES = new Set(['P0', 'P1', 'P2', 'P3']);

const asArray = (value) => {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim());
  }

  if (typeof value === 'string' && value.trim()) {
    return [value.trim()];
  }

  return [];
};

const normalizeStep = (step, index) => {
  if (!step || typeof step !== 'object') {
    throw new Error(`Case step #${index + 1} is missing`);
  }

  const title = typeof step.step === 'string' ? step.step.trim() : '';
  const expected = typeof step.expected === 'string' ? step.expected.trim() : '';

  if (!title) {
    throw new Error(`Case step #${index + 1} must include a non-empty step`);
  }

  if (!expected) {
    throw new Error(`Case step #${index + 1} must include a non-empty expected result`);
  }

  return {
    step: title,
    expected,
  };
};

const normalizeCase = (record, index, options = {}) => {
  if (!record || typeof record !== 'object') {
    throw new Error(`Case #${index + 1} is missing`);
  }

  const title = typeof record.title === 'string' ? record.title.trim() : '';
  if (!title) {
    throw new Error(`Case #${index + 1} must include a non-empty title`);
  }

  const module =
    typeof record.module === 'string' && record.module.trim() ? record.module.trim() : '未分类模块';
  const priority = VALID_PRIORITIES.has(record.priority) ? record.priority : 'P1';
  const steps = Array.isArray(record.steps)
    ? record.steps.map((step, stepIndex) => normalizeStep(step, stepIndex))
    : [];

  if (!steps.length) {
    throw new Error(`Case #${index + 1} must include at least one step`);
  }

  const caseIdPrefix =
    typeof options.caseIdPrefix === 'string' && options.caseIdPrefix.trim()
      ? options.caseIdPrefix.trim()
      : 'CASE';
  const fallbackId = `${caseIdPrefix}-${String(index + 1).padStart(3, '0')}`;
  const caseId =
    typeof record.caseId === 'string' && record.caseId.trim() ? record.caseId.trim() : fallbackId;

  return {
    caseId,
    module,
    title,
    priority,
    preconditions: asArray(record.preconditions),
    steps,
    sourceRefs: asArray(record.sourceRefs),
    assumptions: asArray(record.assumptions),
    tags: asArray(record.tags),
  };
};

export const buildCaseModel = (rawCases, options = {}) => {
  if (!Array.isArray(rawCases) || !rawCases.length) {
    throw new Error('Input cases must be a non-empty array');
  }

  return rawCases.map((record, index) => normalizeCase(record, index, options));
};

export const loadCaseModel = (inputFile, options = {}) => {
  const raw = JSON.parse(readFileSync(inputFile, 'utf-8'));
  const cases = Array.isArray(raw) ? raw : raw?.cases;
  return buildCaseModel(cases, options);
};
