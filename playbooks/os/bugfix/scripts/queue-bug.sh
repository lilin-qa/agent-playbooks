#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
GET_BUG_SCRIPT="${GET_BUG_SCRIPT:-$ROOT_DIR/platforms/zentao/scripts/get-bug.sh}"
QUEUE_STORE_MODULE="${OS_QUEUE_STORE_MODULE:-$ROOT_DIR/playbooks/os/bugfix/lib/queue-store.js}"
CONFIG_DIR="${OS_CONFIG_DIR:-$ROOT_DIR/configs/os}"

bug_id=""
business=""
channel=""
fix_summary=""
resolve_comment=""
declare -a verify_commands=()
declare -a verify_results=()

usage() {
  echo "Usage: $0 --bug <id> --business <key> --channel <mainland|international> [--fix-summary text] [--verify-command text] [--verify-result text] [--resolve-comment text]" >&2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --bug)
      bug_id="${2:-}"
      shift 2
      ;;
    --business)
      business="${2:-}"
      shift 2
      ;;
    --channel)
      channel="${2:-}"
      shift 2
      ;;
    --fix-summary)
      fix_summary="${2:-}"
      shift 2
      ;;
    --verify-command)
      verify_commands+=("${2:-}")
      shift 2
      ;;
    --verify-result)
      verify_results+=("${2:-}")
      shift 2
      ;;
    --resolve-comment)
      resolve_comment="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage
      exit 1
      ;;
  esac
done

if [[ -z "$bug_id" || -z "$business" || -z "$channel" ]]; then
  usage
  exit 1
fi

if [[ ! "$bug_id" =~ ^[0-9]+$ ]]; then
  echo "Invalid bug id: $bug_id" >&2
  echo "Replace placeholder values such as 'id' with the real numeric bug id." >&2
  exit 1
fi

if [[ "$channel" != "mainland" && "$channel" != "international" ]]; then
  echo "Invalid channel: $channel" >&2
  usage
  exit 1
fi

ROOT_DIR="$ROOT_DIR" CONFIG_DIR="$CONFIG_DIR" BUSINESS="$business" node <<'NODE'
const path = require('node:path');
const { loadProjectConfig } = require(path.join(process.env.ROOT_DIR, 'platforms/config/lib/load-project-config'));

const config = loadProjectConfig({
  project: 'os',
  configDir: process.env.CONFIG_DIR,
});
const business = String(process.env.BUSINESS || '').trim();
if (!config.businessesByKey[business]) {
  process.stderr.write(`Unknown business: ${business}\n`);
  process.exit(1);
}
NODE

bug_json="$(bash "$GET_BUG_SCRIPT" --bug "$bug_id")"
bug_title="$(BUG_JSON="$bug_json" node <<'NODE'
const raw = process.env.BUG_JSON || '{}';
const data = JSON.parse(raw);
const title = String(data.title || data.data?.title || `Bug ${data.id || ''}`);
const normalizedTitle = title.replace(/^(?:【[^】]*】\s*)+/, '').trim();
process.stdout.write(normalizedTitle || title);
NODE
)"

VERIFY_COMMANDS_RAW="$(printf '%s\n' "${verify_commands[@]:-}")"
VERIFY_RESULTS_RAW="$(printf '%s\n' "${verify_results[@]:-}")"
BUG_ID="$bug_id" \
BUSINESS="$business" \
CHANNEL="$channel" \
BUG_TITLE="$bug_title" \
FIX_SUMMARY="$fix_summary" \
RESOLVE_COMMENT="$resolve_comment" \
VERIFY_COMMANDS_RAW="$VERIFY_COMMANDS_RAW" \
VERIFY_RESULTS_RAW="$VERIFY_RESULTS_RAW" \
QUEUE_STORE_MODULE="$QUEUE_STORE_MODULE" \
node <<'NODE'
const store = require(process.env.QUEUE_STORE_MODULE);

function splitLines(value) {
  return (value || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

store.upsertItem({
  bugId: Number(process.env.BUG_ID),
  business: process.env.BUSINESS,
  channel: process.env.CHANNEL,
  status: 'ready',
  title: process.env.BUG_TITLE,
  fixSummary: process.env.FIX_SUMMARY,
  verifyCommands: splitLines(process.env.VERIFY_COMMANDS_RAW),
  verifyResults: splitLines(process.env.VERIFY_RESULTS_RAW),
  resolveCommentDraft: process.env.RESOLVE_COMMENT,
});
NODE

echo "Queued bug #$bug_id: $bug_title"
echo "  business: $business"
echo "  channel: $channel"
echo "  status: ready"
if [[ -n "$fix_summary" ]]; then
  echo "  fixSummary: $fix_summary"
fi
echo "  verifyCommands: ${#verify_commands[@]}"
echo "  verifyResults: ${#verify_results[@]}"
