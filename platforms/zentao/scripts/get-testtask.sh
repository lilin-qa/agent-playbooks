#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GET_TOKEN_SCRIPT="${GET_TOKEN_SCRIPT:-$SCRIPT_DIR/get-token.sh}"
CURL_BIN="${CURL_BIN:-curl}"

task_id=""
page_limit="${ZENTAO_TESTTASK_PAGE_LIMIT:-200}"
max_pages="${ZENTAO_TESTTASK_MAX_PAGES:-200}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --task)
      task_id="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$task_id" ]]; then
  echo "Usage: $0 --task <id>" >&2
  exit 1
fi

if [[ ! "$task_id" =~ ^[0-9]+$ ]]; then
  echo "Invalid testtask id: $task_id" >&2
  echo "Replace placeholder values such as 'id' with the real numeric testtask id." >&2
  exit 1
fi

if [[ ! "$page_limit" =~ ^[0-9]+$ || "$page_limit" -le 0 ]]; then
  echo "Invalid ZENTAO_TESTTASK_PAGE_LIMIT: $page_limit" >&2
  exit 1
fi

if [[ ! "$max_pages" =~ ^[0-9]+$ || "$max_pages" -le 0 ]]; then
  echo "Invalid ZENTAO_TESTTASK_MAX_PAGES: $max_pages" >&2
  exit 1
fi

request_testtask_page() {
  local current_token="$1"
  local page="$2"
  local body_file
  body_file="$(mktemp)"
  local status
  status="$("$CURL_BIN" -sS -o "$body_file" -w "%{http_code}" \
    "$ZENTAO_URL/api.php/$ZENTAO_API_VERSION/testtasks/$task_id?limit=$page_limit&page=$page" \
    -H "Token: $current_token")"

  if [[ ! "$status" =~ ^[0-9]{3}$ ]]; then
    echo "Unexpected curl status while fetching testtask $task_id: $status" >&2
    rm -f "$body_file"
    exit 1
  fi

  if [[ "$status" == "401" ]]; then
    rm -f "$body_file"
    return 10
  fi

  if [[ "$status" -lt 200 || "$status" -ge 300 ]]; then
    echo "Failed to fetch testtask $task_id (HTTP $status)" >&2
    cat "$body_file" >&2
    rm -f "$body_file"
    exit 1
  fi

  cat "$body_file"
  rm -f "$body_file"
}

testcase_count() {
  PAGE_FILE="$1" node <<'NODE'
const fs = require('fs');

const pagePath = process.env.PAGE_FILE;
const data = JSON.parse(fs.readFileSync(pagePath, 'utf8') || '{}');
const testcases = Array.isArray(data.testcases) ? data.testcases : [];
process.stdout.write(String(testcases.length));
NODE
}

new_testcase_count() {
  PAGE_FILE="$1" SEEN_KEYS_FILE="$2" node <<'NODE'
const fs = require('fs');

const pagePath = process.env.PAGE_FILE;
const seenPath = process.env.SEEN_KEYS_FILE;
const data = JSON.parse(fs.readFileSync(pagePath, 'utf8') || '{}');
const testcases = Array.isArray(data.testcases) ? data.testcases : [];
const seen = new Set(
  fs.existsSync(seenPath)
    ? fs.readFileSync(seenPath, 'utf8').split(/\r?\n/).filter(Boolean)
    : []
);

function testcaseKey(testcase) {
  if (Number.isInteger(testcase.id)) return `id:${testcase.id}`;
  if (Number.isInteger(testcase.task) && Number.isInteger(testcase.case)) {
    return `task-case:${testcase.task}:${testcase.case}`;
  }
  if (Number.isInteger(testcase.case)) return `case:${testcase.case}`;
  return JSON.stringify(testcase);
}

let newCount = 0;
for (const testcase of testcases) {
  const key = testcaseKey(testcase);
  if (seen.has(key)) continue;
  seen.add(key);
  newCount += 1;
}

fs.writeFileSync(seenPath, Array.from(seen).join('\n') + (seen.size ? '\n' : ''));
process.stdout.write(String(newCount));
NODE
}

merge_testtask_pages() {
  node - "$@" <<'NODE'
const fs = require('fs');

const files = process.argv.slice(2);
const seen = new Set();
const testcases = [];
let merged = null;

function testcaseKey(testcase) {
  if (Number.isInteger(testcase.id)) return `id:${testcase.id}`;
  if (Number.isInteger(testcase.task) && Number.isInteger(testcase.case)) {
    return `task-case:${testcase.task}:${testcase.case}`;
  }
  if (Number.isInteger(testcase.case)) return `case:${testcase.case}`;
  return JSON.stringify(testcase);
}

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8') || '{}');
  if (!merged) {
    merged = { ...data };
  }

  const pageTestcases = Array.isArray(data.testcases) ? data.testcases : [];
  for (const testcase of pageTestcases) {
    const key = testcaseKey(testcase);
    if (seen.has(key)) continue;
    seen.add(key);
    testcases.push(testcase);
  }
}

process.stdout.write(JSON.stringify({ ...(merged || {}), testcases }));
NODE
}

fetch_testtask() {
  local current_token="$1"
  local pages_dir
  pages_dir="$(mktemp -d)"
  local seen_keys_file="$pages_dir/seen-keys.txt"
  local page=1
  local previous_page_file=""
  local page_files=()

  while [[ "$page" -le "$max_pages" ]]; do
    local page_file="$pages_dir/page-$page.json"
    set +e
    request_testtask_page "$current_token" "$page" > "$page_file"
    local request_rc=$?
    set -e

    if [[ "$request_rc" -ne 0 ]]; then
      rm -rf "$pages_dir"
      return "$request_rc"
    fi

    if [[ -n "$previous_page_file" ]] && cmp -s "$previous_page_file" "$page_file"; then
      rm -f "$page_file"
      break
    fi

    local count
    count="$(testcase_count "$page_file")"
    local new_count
    new_count="$(new_testcase_count "$page_file" "$seen_keys_file")"

    if [[ "$page" -gt 1 && "$count" -eq 0 ]]; then
      rm -f "$page_file"
      break
    fi

    if [[ "$page" -gt 1 && "$new_count" -eq 0 ]]; then
      rm -f "$page_file"
      break
    fi

    page_files+=("$page_file")

    if [[ "$count" -eq 0 ]]; then
      break
    fi

    previous_page_file="$page_file"
    page=$((page + 1))
  done

  if [[ "${#page_files[@]}" -eq 0 ]]; then
    echo "No response while fetching testtask $task_id" >&2
    rm -rf "$pages_dir"
    exit 1
  fi

  merge_testtask_pages "${page_files[@]}"
  rm -rf "$pages_dir"
}

eval "$(bash "$GET_TOKEN_SCRIPT")"

set +e
fetch_testtask "$ZENTAO_TOKEN"
rc=$?
set -e

if [[ "$rc" -eq 10 ]]; then
  eval "$(bash "$GET_TOKEN_SCRIPT" --force-refresh)"
  fetch_testtask "$ZENTAO_TOKEN"
elif [[ "$rc" -ne 0 ]]; then
  exit "$rc"
fi
