#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GET_TOKEN_SCRIPT="${GET_TOKEN_SCRIPT:-$SCRIPT_DIR/get-token.sh}"

task_id=""
case_id=""
case_version=""
payload_file=""
mode=""
mode_count=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --task)
      task_id="${2:-}"
      shift 2
      ;;
    --case)
      case_id="${2:-}"
      shift 2
      ;;
    --version)
      case_version="${2:-}"
      shift 2
      ;;
    --payload-file)
      payload_file="${2:-}"
      shift 2
      ;;
    --dry-run)
      mode="dry-run"
      mode_count=$((mode_count + 1))
      shift
      ;;
    --write)
      mode="write"
      mode_count=$((mode_count + 1))
      shift
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

usage() {
  echo "Usage: $0 --task <id> --case <id> --version <n> --payload-file <path> (--dry-run|--write)" >&2
}

require_numeric() {
  local value="$1"
  local name="$2"
  if [[ -z "$value" ]]; then
    usage
    exit 1
  fi
  if [[ ! "$value" =~ ^[0-9]+$ ]]; then
    echo "Invalid $name: $value" >&2
    echo "Replace placeholder values such as 'id' with the real numeric value." >&2
    exit 1
  fi
}

require_numeric "$task_id" "testtask id"
require_numeric "$case_id" "testcase id"
require_numeric "$case_version" "testcase version"

if [[ -z "$payload_file" ]]; then
  usage
  exit 1
fi

if [[ ! -f "$payload_file" ]]; then
  echo "Missing payload file: $payload_file" >&2
  exit 1
fi

if [[ "$mode_count" -ne 1 ]]; then
  echo "Choose exactly one write mode: --dry-run or --write" >&2
  usage
  exit 1
fi

payload="$(PAYLOAD_FILE="$payload_file" node <<'NODE'
const fs = require('fs');

const filePath = process.env.PAYLOAD_FILE;
const allowedResults = new Set(['pass', 'fail', 'blocked', 'n/a']);

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

let payload;
try {
  payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
} catch (error) {
  fail(`Failed to parse payload JSON: ${error.message}`);
}

if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
  fail('Payload must be a JSON object.');
}

if (!Array.isArray(payload.steps) || payload.steps.length === 0) {
  fail('Payload must include a non-empty steps array.');
}

for (const [index, step] of payload.steps.entries()) {
  if (!step || typeof step !== 'object' || Array.isArray(step)) {
    fail(`steps[${index}] must be an object.`);
  }

  const result = String(step.result || '').trim();
  if (!allowedResults.has(result)) {
    fail(`Invalid steps[${index}].result: ${result || '<empty>'}. Allowed: pass, fail, blocked, n/a.`);
  }

  if ((result === 'fail' || result === 'blocked') && !String(step.real || step.comment || '').trim()) {
    fail(`steps[${index}] with result ${result} must include real or comment explaining the reason.`);
  }
}

const requestPayload = {
  steps: payload.steps.map((step) => ({
    result: String(step.result).trim(),
    real: String(step.real || step.comment || ''),
  })),
};

process.stdout.write(JSON.stringify(requestPayload));
NODE
)"

if [[ "$mode" == "dry-run" ]]; then
  printf '%s\n' "$payload"
  exit 0
fi

request_record_result() {
  local current_token="$1"
  local body_file
  body_file="$(mktemp)"
  local status
  local url="$ZENTAO_URL/api.php/$ZENTAO_API_VERSION/testcases/$case_id/results?testtask=$task_id&version=$case_version"
  status="$(curl -sS -o "$body_file" -w "%{http_code}" \
    -X POST "$url" \
    -H "Token: $current_token" \
    -H "Content-Type: application/json" \
    -d "$payload")"

  if [[ ! "$status" =~ ^[0-9]{3}$ ]]; then
    echo "Unexpected curl status while recording testcase $case_id result: $status" >&2
    rm -f "$body_file"
    exit 1
  fi

  if [[ "$status" == "401" ]]; then
    rm -f "$body_file"
    return 10
  fi

  if [[ "$status" -lt 200 || "$status" -ge 300 ]]; then
    echo "Failed to record testcase $case_id result (HTTP $status)" >&2
    cat "$body_file" >&2
    rm -f "$body_file"
    exit 1
  fi

  cat "$body_file"
  rm -f "$body_file"
}

eval "$(bash "$GET_TOKEN_SCRIPT")"

set +e
request_record_result "$ZENTAO_TOKEN"
rc=$?
set -e

if [[ "$rc" -eq 10 ]]; then
  eval "$(bash "$GET_TOKEN_SCRIPT" --force-refresh)"
  request_record_result "$ZENTAO_TOKEN"
elif [[ "$rc" -ne 0 ]]; then
  exit "$rc"
fi
