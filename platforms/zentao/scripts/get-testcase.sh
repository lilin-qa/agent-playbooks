#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GET_TOKEN_SCRIPT="$SCRIPT_DIR/get-token.sh"

case_id=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --case)
      case_id="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$case_id" ]]; then
  echo "Usage: $0 --case <id>" >&2
  exit 1
fi

if [[ ! "$case_id" =~ ^[0-9]+$ ]]; then
  echo "Invalid testcase id: $case_id" >&2
  echo "Replace placeholder values such as 'id' with the real numeric testcase id." >&2
  exit 1
fi

request_testcase() {
  local current_token="$1"
  local body_file
  body_file="$(mktemp)"
  local status
  status="$(curl -sS -o "$body_file" -w "%{http_code}" \
    "$ZENTAO_URL/api.php/$ZENTAO_API_VERSION/testcases/$case_id" \
    -H "Token: $current_token")"

  if [[ ! "$status" =~ ^[0-9]{3}$ ]]; then
    echo "Unexpected curl status while fetching testcase $case_id: $status" >&2
    rm -f "$body_file"
    exit 1
  fi

  if [[ "$status" == "401" ]]; then
    rm -f "$body_file"
    return 10
  fi

  if [[ "$status" -lt 200 || "$status" -ge 300 ]]; then
    echo "Failed to fetch testcase $case_id (HTTP $status)" >&2
    cat "$body_file" >&2
    rm -f "$body_file"
    exit 1
  fi

  cat "$body_file"
  rm -f "$body_file"
}

eval "$(bash "$GET_TOKEN_SCRIPT")"

set +e
request_testcase "$ZENTAO_TOKEN"
rc=$?
set -e

if [[ "$rc" -eq 10 ]]; then
  eval "$(bash "$GET_TOKEN_SCRIPT" --force-refresh)"
  request_testcase "$ZENTAO_TOKEN"
elif [[ "$rc" -ne 0 ]]; then
  exit "$rc"
fi
