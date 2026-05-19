#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GET_TOKEN_SCRIPT="$SCRIPT_DIR/get-token.sh"
GET_BUG_SCRIPT="$SCRIPT_DIR/get-bug.sh"
LOAD_JSON_WITH_EXTENDS_MODULE="$SCRIPT_DIR/../../config/lib/load-json-with-extends.js"

bug_id=""
resolution="fixed"
comment=""
assigned_to=""
resolved_build=""
dry_run=0
rules_file="${BUG_RESOLUTION_RULES_FILE:-}"
if [[ -z "$rules_file" && -n "${MEDIA_CONFIG_DIR:-}" ]]; then
  rules_file="${MEDIA_CONFIG_DIR}/bug-resolution.json"
fi

while [[ $# -gt 0 ]]; do
  case "$1" in
    --bug)
      bug_id="${2:-}"
      shift 2
      ;;
    --resolution)
      resolution="${2:-}"
      shift 2
      ;;
    --comment)
      comment="${2:-}"
      shift 2
      ;;
    --assigned-to)
      assigned_to="${2:-}"
      shift 2
      ;;
    --resolved-build)
      resolved_build="${2:-}"
      shift 2
      ;;
    --dry-run)
      dry_run=1
      shift
      ;;
    --rules-file)
      rules_file="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$bug_id" ]]; then
  echo "Usage: $0 --bug <id> [--resolution fixed] [--comment text] [--rules-file path]" >&2
  exit 1
fi

if [[ ! "$bug_id" =~ ^[0-9]+$ ]]; then
  echo "Invalid bug id: $bug_id" >&2
  echo "Replace placeholder values such as 'id' with the real numeric bug id." >&2
  exit 1
fi

read_bug_details() {
  bash "$GET_BUG_SCRIPT" --bug "$bug_id"
}

derive_assigned_to() {
  local bug_json="$1"
  local config_path="${2:-}"
  local rules_module="$SCRIPT_DIR/resolve-bug-rules.js"
  local load_json_with_extends_module="$LOAD_JSON_WITH_EXTENDS_MODULE"

  BUG_JSON="$bug_json" RULES_FILE="$config_path" RULES_MODULE="$rules_module" LOAD_JSON_WITH_EXTENDS_MODULE="$load_json_with_extends_module" RULES_CONTEXT_JSON="${BUG_RESOLUTION_CONTEXT_JSON:-}" node <<'NODE'
const fs = require('fs');
const { deriveAssignedTo } = require(process.env.RULES_MODULE);
const { loadJsonWithExtends } = require(process.env.LOAD_JSON_WITH_EXTENDS_MODULE);

function readJson(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return {};
  return loadJsonWithExtends(filePath);
}

const bug = JSON.parse(process.env.BUG_JSON || '{}');
const root = readJson(process.env.RULES_FILE || '');
const rules = root.bugResolution || {};
const context = JSON.parse(process.env.RULES_CONTEXT_JSON || '{}');
process.stdout.write(deriveAssignedTo(bug, rules, context));
NODE
}

build_payload() {
  BUG_ID="$bug_id" RESOLUTION="$resolution" COMMENT="$comment" ASSIGNED_TO="$assigned_to" RESOLVED_BUILD="$resolved_build" node <<'NODE'
const payload = {};

if (process.env.RESOLUTION) payload.resolution = process.env.RESOLUTION;
if (process.env.COMMENT) payload.comment = process.env.COMMENT;
if (process.env.ASSIGNED_TO) payload.assignedTo = process.env.ASSIGNED_TO;
if (process.env.RESOLVED_BUILD) payload.resolvedBuild = process.env.RESOLVED_BUILD;

process.stdout.write(JSON.stringify(payload));
NODE
}

request_resolve() {
  local method="$1"
  local current_token="$2"
  local payload="$3"
  local body_file
  body_file="$(mktemp)"
  local status
  status="$(curl -sS -o "$body_file" -w "%{http_code}" \
    -X "$method" "$ZENTAO_URL/api.php/$ZENTAO_API_VERSION/bugs/$bug_id/resolve" \
    -H "Token: $current_token" \
    -H "Content-Type: application/json" \
    -d "$payload")"

  if [[ ! "$status" =~ ^[0-9]{3}$ ]]; then
    echo "Unexpected curl status while resolving bug $bug_id: $status" >&2
    rm -f "$body_file"
    exit 1
  fi

  if [[ "$status" == "401" ]]; then
    rm -f "$body_file"
    return 10
  fi

  if [[ "$status" -lt 200 || "$status" -ge 300 ]]; then
    echo "Failed to resolve bug $bug_id (HTTP $status)" >&2
    cat "$body_file" >&2
    rm -f "$body_file"
    exit 1
  fi

  if [[ ! -s "$body_file" ]]; then
    echo "Empty response while resolving bug $bug_id with $method" >&2
    rm -f "$body_file"
    exit 1
  fi

  cat "$body_file"
  rm -f "$body_file"
}

bug_json=""
if [[ -z "$assigned_to" ]]; then
  bug_json="$(read_bug_details)"
  assigned_to="$(derive_assigned_to "$bug_json" "$rules_file")"
fi

payload="$(build_payload)"

if [[ "$dry_run" -eq 1 ]]; then
  echo "$payload"
  exit 0
fi

eval "$(bash "$GET_TOKEN_SCRIPT")"

set +e
request_resolve "POST" "$ZENTAO_TOKEN" "$payload"
rc=$?
set -e

if [[ "$rc" -eq 10 ]]; then
  # 401 命中：先刷 token，然后重查 bug 状态，确认是否真的还需要 resolve。
  # 写操作的 401 是模糊状态——上一次请求可能在禅道侧已经落库，只是响应阶段失效。
  # 若状态已变为已解决/已关闭，则跳过重发，避免重复 resolve。
  eval "$(bash "$GET_TOKEN_SCRIPT" --force-refresh)"
  recheck_json="$(bash "$GET_BUG_SCRIPT" --bug "$bug_id")"
  already_resolved="$(BUG_JSON="$recheck_json" node <<'NODE'
const bug = JSON.parse(process.env.BUG_JSON || '{}');
const status = String(bug.status || '').toLowerCase();
process.stdout.write(status === 'resolved' || status === 'closed' ? '1' : '0');
NODE
)"
  if [[ "$already_resolved" == "1" ]]; then
    echo "Bug $bug_id already resolved/closed after 401 retry; skipping duplicate POST." >&2
    printf '%s' "$recheck_json"
    exit 0
  fi
  request_resolve "POST" "$ZENTAO_TOKEN" "$payload"
elif [[ "$rc" -ne 0 ]]; then
  exit "$rc"
fi
