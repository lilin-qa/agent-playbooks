#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GET_TESTTASK_SCRIPT="${GET_TESTTASK_SCRIPT:-$SCRIPT_DIR/get-testtask.sh}"
GET_TESTCASE_SCRIPT="${GET_TESTCASE_SCRIPT:-$SCRIPT_DIR/get-testcase.sh}"

task_id=""
with_steps=0
testtask_file_arg=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --task)
      task_id="${2:-}"
      shift 2
      ;;
    --with-steps)
      with_steps=1
      shift
      ;;
    --testtask-file)
      testtask_file_arg="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$task_id" ]]; then
  echo "Usage: $0 --task <id> [--with-steps]" >&2
  exit 1
fi

if [[ ! "$task_id" =~ ^[0-9]+$ ]]; then
  echo "Invalid testtask id: $task_id" >&2
  echo "Replace placeholder values such as 'id' with the real numeric testtask id." >&2
  exit 1
fi

work_dir="$(mktemp -d)"
cleanup() {
  rm -rf "$work_dir"
}
trap cleanup EXIT

testtask_file="$work_dir/testtask.json"
if [[ -n "$testtask_file_arg" ]]; then
  if [[ ! -f "$testtask_file_arg" ]]; then
    echo "Missing testtask file: $testtask_file_arg" >&2
    exit 1
  fi
  cp "$testtask_file_arg" "$testtask_file"
else
  bash "$GET_TESTTASK_SCRIPT" --task "$task_id" > "$testtask_file"
fi

if [[ "$with_steps" -ne 1 ]]; then
  cat "$testtask_file"
  exit 0
fi

case_ids="$(TESTTASK_FILE="$testtask_file" node <<'NODE'
const fs = require('fs');

const d = JSON.parse(fs.readFileSync(process.env.TESTTASK_FILE, 'utf8') || '{}');
const ids = (d.testcases || [])
  .map(c => c.case)
  .filter(id => Number.isInteger(id) && id > 0);
const unique = Array.from(new Set(ids));
process.stdout.write(unique.join('\n'));
NODE
)"

details_dir="$work_dir/details"
mkdir -p "$details_dir"

if [[ -n "$case_ids" ]]; then
  while IFS= read -r cid; do
    [[ -z "$cid" ]] && continue
    detail_file="$details_dir/$cid.json"
    bash "$GET_TESTCASE_SCRIPT" --case "$cid" > "$detail_file"
    if [[ ! -s "$detail_file" ]]; then
      echo "Empty response while fetching testcase $cid for testtask $task_id" >&2
      exit 1
    fi
  done <<< "$case_ids"
fi

TESTTASK_FILE="$testtask_file" DETAILS_DIR="$details_dir" node <<'NODE'
const fs = require('fs');
const path = require('path');

const task = JSON.parse(fs.readFileSync(process.env.TESTTASK_FILE, 'utf8') || '{}');
const detailsDir = process.env.DETAILS_DIR;
const details = [];

if (detailsDir && fs.existsSync(detailsDir)) {
  for (const entry of fs.readdirSync(detailsDir)) {
    if (!entry.endsWith('.json')) continue;
    const filePath = path.join(detailsDir, entry);
    details.push(JSON.parse(fs.readFileSync(filePath, 'utf8') || '{}'));
  }
}

const detailByCaseId = new Map();
for (const detail of details) {
  if (detail && Number.isInteger(detail.id)) {
    detailByCaseId.set(detail.id, detail);
  }
}

const enriched = (task.testcases || []).map(tc => {
  const detail = detailByCaseId.get(tc.case);
  return detail ? { ...tc, caseDetail: detail } : tc;
});

const out = { ...task, testcases: enriched };
process.stdout.write(JSON.stringify(out));
NODE
