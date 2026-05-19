#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GET_TESTTASK_SCRIPT="${GET_TESTTASK_SCRIPT:-$SCRIPT_DIR/get-testtask.sh}"
GET_TESTTASK_CASES_SCRIPT="${GET_TESTTASK_CASES_SCRIPT:-$SCRIPT_DIR/get-testtask-cases.sh}"
GET_TOKEN_SCRIPT="${GET_TOKEN_SCRIPT:-$SCRIPT_DIR/get-token.sh}"

work_files=()
cleanup() {
  if [[ "${#work_files[@]}" -gt 0 ]]; then
    rm -f "${work_files[@]}"
  fi
}
trap cleanup EXIT

task_id=""
filter="pending"
assigned_to=""
limit=""
case_from=""
case_to=""
title_equals=""
title_contains=""
pri_filter=""
sort_order=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --task)
      task_id="${2:-}"
      shift 2
      ;;
    --filter)
      filter="${2:-}"
      shift 2
      ;;
    --assigned-to)
      assigned_to="${2:-}"
      shift 2
      ;;
    --limit)
      limit="${2:-}"
      shift 2
      ;;
    --title-equals)
      title_equals="${2:-}"
      shift 2
      ;;
    --title-contains)
      title_contains="${2:-}"
      shift 2
      ;;
    --pri)
      pri_filter="${2:-}"
      shift 2
      ;;
    --priority)
      pri_filter="${2:-}"
      shift 2
      ;;
    --sort)
      sort_order="${2:-}"
      shift 2
      ;;
    --case-range)
      range_value="${2:-}"
      if [[ "$range_value" =~ ^([0-9]+)\.\.([0-9]+)$ ]]; then
        case_from="${BASH_REMATCH[1]}"
        case_to="${BASH_REMATCH[2]}"
      else
        echo "Invalid case range: $range_value" >&2
        echo "Use --case-range <from>..<to>, for example --case-range 85479..85440" >&2
        exit 1
      fi
      shift 2
      ;;
    --case-from)
      case_from="${2:-}"
      shift 2
      ;;
    --case-to)
      case_to="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$task_id" ]]; then
  echo "Usage: $0 --task <id> [--filter pending|all|failed-or-pending] [--assigned-to <account|me>] [--title-equals <title>] [--title-contains <text>] [--pri <1|2|3|4>|--priority <P1|P2|P3|P4>] [--sort case-asc|id-asc] [--limit <n>] [--case-range <from>..<to>]" >&2
  exit 1
fi

if [[ ! "$task_id" =~ ^[0-9]+$ ]]; then
  echo "Invalid testtask id: $task_id" >&2
  echo "Replace placeholder values such as 'id' with the real numeric testtask id." >&2
  exit 1
fi

case "$filter" in
  pending|all|failed-or-pending)
    ;;
  *)
    echo "Invalid filter: $filter" >&2
    echo "Allowed filters: pending, all, failed-or-pending" >&2
    exit 1
    ;;
esac

if [[ -n "$limit" && ( ! "$limit" =~ ^[0-9]+$ || "$limit" -le 0 ) ]]; then
  echo "Invalid limit: $limit" >&2
  echo "Use a positive integer for --limit." >&2
  exit 1
fi

if [[ -n "$pri_filter" ]]; then
  pri_filter="${pri_filter#P}"
  pri_filter="${pri_filter#p}"
  if [[ ! "$pri_filter" =~ ^[1-4]$ ]]; then
    echo "Invalid priority: $pri_filter" >&2
    echo "Use --pri <1|2|3|4> or --priority <P1|P2|P3|P4>." >&2
    exit 1
  fi
fi

case "$sort_order" in
  ""|case-asc|id-asc)
    ;;
  *)
    echo "Invalid sort: $sort_order" >&2
    echo "Allowed sorts: case-asc, id-asc" >&2
    exit 1
    ;;
esac

if [[ -n "$case_from" && ! "$case_from" =~ ^[0-9]+$ ]]; then
  echo "Invalid case-from: $case_from" >&2
  exit 1
fi

if [[ -n "$case_to" && ! "$case_to" =~ ^[0-9]+$ ]]; then
  echo "Invalid case-to: $case_to" >&2
  exit 1
fi

if [[ -n "$case_from" && -z "$case_to" ]]; then
  echo "Missing --case-to for --case-from $case_from" >&2
  exit 1
fi

if [[ -z "$case_from" && -n "$case_to" ]]; then
  echo "Missing --case-from for --case-to $case_to" >&2
  exit 1
fi

if [[ "$assigned_to" == "me" ]]; then
  if [[ -z "${ZENTAO_ACCOUNT:-}" ]]; then
    eval "$(bash "$GET_TOKEN_SCRIPT")"
  fi
  assigned_to="${ZENTAO_ACCOUNT:-}"
  if [[ -z "$assigned_to" ]]; then
    echo "Unable to resolve --assigned-to me because ZENTAO_ACCOUNT is empty." >&2
    exit 1
  fi
fi

testtask_file="$(mktemp)"
selected_testtask_file="$(mktemp)"
enriched_testtask_file="$(mktemp)"
work_files+=("$testtask_file" "$selected_testtask_file" "$enriched_testtask_file")
bash "$GET_TESTTASK_SCRIPT" --task "$task_id" > "$testtask_file"

FILTER="$filter" \
ASSIGNED_TO="$assigned_to" \
TITLE_EQUALS="$title_equals" \
TITLE_CONTAINS="$title_contains" \
PRI_FILTER="$pri_filter" \
SORT_ORDER="$sort_order" \
LIMIT="$limit" \
CASE_FROM="$case_from" \
CASE_TO="$case_to" \
TESTTASK_FILE="$testtask_file" \
SELECTED_TESTTASK_FILE="$selected_testtask_file" node <<'NODE'
const fs = require('fs');

const task = JSON.parse(fs.readFileSync(process.env.TESTTASK_FILE, 'utf8') || '{}');
const filter = process.env.FILTER || 'pending';
const assignedTo = String(process.env.ASSIGNED_TO || '').trim();
const titleEquals = String(process.env.TITLE_EQUALS || '').trim();
const titleContains = String(process.env.TITLE_CONTAINS || '').trim();
const priFilter = parsePositiveInteger(process.env.PRI_FILTER || '');
const sortOrder = String(process.env.SORT_ORDER || '').trim();
const limit = parsePositiveInteger(process.env.LIMIT || '');
const caseFrom = parsePositiveInteger(process.env.CASE_FROM || '');
const caseTo = parsePositiveInteger(process.env.CASE_TO || '');

function parsePositiveInteger(value) {
  if (!value) return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function normalizeText(value) {
  return String(value ?? '').trim().toLowerCase();
}

function numberValue(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function isPending(testcase) {
  return normalizeText(testcase.lastRunResult) === '' && numberValue(testcase.results) === 0;
}

function isFailed(testcase) {
  const result = normalizeText(testcase.lastRunResult);
  return result === 'fail' || result === 'failed' || result === 'blocked';
}

function matchesFilter(testcase) {
  if (filter === 'all') return true;
  if (filter === 'pending') return isPending(testcase);
  if (filter === 'failed-or-pending') return isPending(testcase) || isFailed(testcase);
  return false;
}

function matchesAssignedTo(testcase) {
  if (!assignedTo) return true;
  return normalizeText(testcase.assignedTo) === normalizeText(assignedTo);
}

function matchesCaseRange(testcase) {
  if (!caseFrom || !caseTo) return true;
  const id = numberValue(testcase.case);
  const min = Math.min(caseFrom, caseTo);
  const max = Math.max(caseFrom, caseTo);
  return id >= min && id <= max;
}

function matchesTitle(testcase) {
  const title = String(testcase.title ?? '').trim();
  if (titleEquals && title !== titleEquals) return false;
  if (titleContains && !title.includes(titleContains)) return false;
  return true;
}

function matchesPriority(testcase) {
  if (!priFilter) return true;
  return numberValue(testcase.pri) === priFilter;
}

const testcases = Array.isArray(task.testcases) ? task.testcases : [];
const afterStatusFilter = testcases.filter(matchesFilter);
const afterAssignedFilter = afterStatusFilter.filter(matchesAssignedTo);
const afterTitleFilter = afterAssignedFilter.filter(matchesTitle);
const afterPriFilter = afterTitleFilter.filter(matchesPriority);
const afterCaseRangeFilter = afterPriFilter.filter(matchesCaseRange);
const sorted = [...afterCaseRangeFilter];

if (sortOrder === 'case-asc' || sortOrder === 'id-asc') {
  sorted.sort((a, b) => numberValue(a.case) - numberValue(b.case));
}

const limited = limit ? sorted.slice(0, limit) : sorted;
const counts = {
  total: testcases.length,
  pending: testcases.filter(isPending).length,
  failedOrBlocked: testcases.filter(isFailed).length,
  afterStatusFilter: afterStatusFilter.length,
  afterAssignedFilter: afterAssignedFilter.length,
  afterTitleFilter: afterTitleFilter.length,
  afterPriFilter: afterPriFilter.length,
  afterCaseRangeFilter: afterCaseRangeFilter.length,
  runnable: limited.length,
};

const selectedTask = {
  ...task,
  testcases: limited,
  browserRunnerSelection: {
    filter,
    assignedTo: assignedTo || '',
    titleEquals: titleEquals || '',
    titleContains: titleContains || '',
    pri: priFilter || null,
    sort: sortOrder || '',
    limit: limit || null,
    caseRange: caseFrom && caseTo ? { from: caseFrom, to: caseTo } : null,
    counts,
  },
};

fs.writeFileSync(process.env.SELECTED_TESTTASK_FILE, JSON.stringify(selectedTask));
NODE

bash "$GET_TESTTASK_CASES_SCRIPT" --task "$task_id" --with-steps --testtask-file "$selected_testtask_file" > "$enriched_testtask_file"

FILTER="$filter" \
ASSIGNED_TO="$assigned_to" \
TITLE_EQUALS="$title_equals" \
TITLE_CONTAINS="$title_contains" \
PRI_FILTER="$pri_filter" \
SORT_ORDER="$sort_order" \
LIMIT="$limit" \
CASE_FROM="$case_from" \
CASE_TO="$case_to" \
TESTTASK_FILE="$enriched_testtask_file" node <<'NODE'
const fs = require('fs');

const task = JSON.parse(fs.readFileSync(process.env.TESTTASK_FILE, 'utf8') || '{}');
const selection = task.browserRunnerSelection || {};

function numberValue(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function simplifyStep(step) {
  return {
    id: step.id,
    parent: step.parent,
    type: step.type,
    desc: step.desc || '',
    expect: step.expect || '',
  };
}

function simplifyCase(testcase) {
  const detail = testcase.caseDetail || {};
  const steps = Array.isArray(detail.steps) ? detail.steps : [];
  return {
    taskCaseId: testcase.id,
    task: testcase.task,
    case: testcase.case,
    caseVersion: testcase.caseVersion || testcase.version || detail.version || 1,
    title: testcase.title || detail.title || '',
    assignedTo: testcase.assignedTo || '',
    assignedDate: testcase.assignedDate || '',
    openedBy: testcase.openedBy || detail.openedBy || '',
    precondition: detail.precondition || testcase.precondition || '',
    pri: testcase.pri,
    type: testcase.type,
    status: testcase.status,
    caseStatus: testcase.caseStatus,
    lastRunResult: testcase.lastRunResult || '',
    lastRunDate: testcase.lastRunDate || '',
    lastRunner: testcase.lastRunner || '',
    results: numberValue(testcase.results),
    bugs: numberValue(testcase.bugs),
    stepNumber: numberValue(testcase.stepNumber),
    steps: steps.map(simplifyStep),
  };
}

const runnable = (Array.isArray(task.testcases) ? task.testcases : []).map(simplifyCase);

const out = {
  task: {
    id: task.id,
    name: task.name || '',
    status: task.status || '',
  },
  filter: selection.filter || process.env.FILTER || 'pending',
  assignedTo: selection.assignedTo || process.env.ASSIGNED_TO || '',
  titleEquals: selection.titleEquals || process.env.TITLE_EQUALS || '',
  titleContains: selection.titleContains || process.env.TITLE_CONTAINS || '',
  pri: selection.pri || Number(process.env.PRI_FILTER || '') || null,
  sort: selection.sort || process.env.SORT_ORDER || '',
  limit: selection.limit || null,
  caseRange: selection.caseRange || null,
  counts: selection.counts || { runnable: runnable.length },
  testcases: runnable,
};

process.stdout.write(JSON.stringify(out));
NODE
