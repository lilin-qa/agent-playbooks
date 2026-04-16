#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
RESOLVE_BUG_SCRIPT="${RESOLVE_BUG_SCRIPT:-$ROOT_DIR/platforms/zentao/scripts/resolve-bug.sh}"
ARCHIVE_STORE_MODULE="${ARCHIVE_STORE_MODULE:-$ROOT_DIR/platforms/state/archive-store.js}"
ARCHIVE_ROOT="${ARCHIVE_ROOT:-$ROOT_DIR/.state}"
OS_CONFIG_DIR="${OS_CONFIG_DIR:-$ROOT_DIR/configs/os}"
QUEUE_STORE_MODULE="${OS_QUEUE_STORE_MODULE:-$ROOT_DIR/playbooks/os/bugfix/lib/queue-store.js}"
OS_BUGFIX_QUEUE_FILE="${OS_BUGFIX_QUEUE_FILE:-$ROOT_DIR/.state/os/bugfix-queue.local.json}"

usage() {
  echo "Usage: $0 --bug <id> --business <key> --title <title> --channel <mainland|international> --fix-summary <summary> --verification-commands <cmds> --verification-summary <summary> --deploy-command <cmd> --successful-server <host> --failed-server <host|stage|error> --comment <text>" >&2
  exit 1
}

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --bug)
        BUG="$2"
        shift 2
        ;;
      --business)
        BUSINESS="$2"
        shift 2
        ;;
      --title)
        TITLE="$2"
        shift 2
        ;;
      --channel)
        CHANNEL="$2"
        shift 2
        ;;
      --fix-summary)
        FIX_SUMMARY="$2"
        shift 2
        ;;
      --verification-commands)
        VERIFICATION_COMMANDS="$2"
        shift 2
        ;;
      --verification-summary)
        VERIFICATION_SUMMARY="$2"
        shift 2
        ;;
      --deploy-command)
        DEPLOY_COMMAND="$2"
        shift 2
        ;;
      --successful-server)
        SUCCESS_SERVERS+=("$2")
        shift 2
        ;;
      --failed-server)
        FAILED_SERVERS+=("$2")
        shift 2
        ;;
      --comment)
        COMMENT="$2"
        shift 2
        ;;
      *)
        usage
        ;;
    esac
  done
}

BUG=""
BUSINESS=""
TITLE=""
CHANNEL=""
FIX_SUMMARY=""
VERIFICATION_COMMANDS=""
VERIFICATION_SUMMARY=""
DEPLOY_COMMAND=""
SUCCESS_SERVERS=()
FAILED_SERVERS=()
COMMENT=""

parse_args "$@"

if [[ -z "$BUG" || -z "$BUSINESS" || -z "$TITLE" || -z "$CHANNEL" ]]; then
  usage
fi

resolve_context="$(
  ROOT_DIR="$ROOT_DIR" OS_CONFIG_DIR="$OS_CONFIG_DIR" BUSINESS="$BUSINESS" node <<'NODE'
const path = require('node:path');
const { loadProjectConfig } = require(path.join(process.env.ROOT_DIR, 'platforms/config/lib/load-project-config'));

const config = loadProjectConfig({
  project: 'os',
  configDir: process.env.OS_CONFIG_DIR,
});
const businessKey = process.env.BUSINESS;
const business = config.businessesByKey[businessKey];

if (!business) {
  process.stderr.write(`Unknown business: ${businessKey}\n`);
  process.exit(1);
}

if (!business.qa || !business.qa.account) {
  process.stderr.write(`Missing QA config for business: ${businessKey}\n`);
  process.exit(1);
}

process.stdout.write(JSON.stringify({
  qa: {
    account: business.qa.account,
    ...(business.qa.name ? { name: business.qa.name } : {}),
  },
  business: {
    key: business.key,
    label: business.label,
  },
}));
NODE
)"

RESOLVE_ARGS=("--bug" "$BUG")
if [[ -n "${COMMENT}" ]]; then
  RESOLVE_ARGS+=("--comment" "$COMMENT")
fi

BUG_RESOLUTION_RULES_FILE="$OS_CONFIG_DIR/bug-resolution.json" \
BUG_RESOLUTION_CONTEXT_JSON="$resolve_context" \
bash "$RESOLVE_BUG_SCRIPT" "${RESOLVE_ARGS[@]}"

array_to_lines() {
  if [[ "$#" -eq 0 ]]; then
    return 0
  fi
  printf '%s\n' "$@"
}

SUCCESS_SERVERS_STR="$(
  array_to_lines "${SUCCESS_SERVERS[@]:-}"
)"
FAILED_SERVERS_STR="$(
  array_to_lines "${FAILED_SERVERS[@]:-}"
)"

OS_RESOLVE_PARAMS="$(
  SUCCESS_SERVERS_STR="$SUCCESS_SERVERS_STR" \
  FAILED_SERVERS_STR="$FAILED_SERVERS_STR" \
  BUG="$BUG" TITLE="$TITLE" CHANNEL="$CHANNEL" FIX_SUMMARY="$FIX_SUMMARY" \
  BUSINESS="$BUSINESS" \
  VERIFICATION_COMMANDS="$VERIFICATION_COMMANDS" VERIFICATION_SUMMARY="$VERIFICATION_SUMMARY" \
  DEPLOY_COMMAND="$DEPLOY_COMMAND" COMMENT="$COMMENT" \
  python3 - <<'PY'
import json, os

def split_lines(value):
    return [line for line in value.splitlines() if line]

failed_raw = split_lines(os.environ.get("FAILED_SERVERS_STR", ""))
params = {
    "bugId": int(os.environ["BUG"]),
    "business": os.environ["BUSINESS"],
    "title": os.environ["TITLE"],
    "channel": os.environ["CHANNEL"],
    "fixSummary": os.environ["FIX_SUMMARY"],
    "verificationCommands": os.environ["VERIFICATION_COMMANDS"],
    "verificationSummary": os.environ["VERIFICATION_SUMMARY"],
    "deployCommand": os.environ["DEPLOY_COMMAND"],
    "successfulServers": split_lines(os.environ.get("SUCCESS_SERVERS_STR", "")),
    "failedServers": [
        dict(zip(["server", "stage", "error"], entry.split("|")))
        for entry in failed_raw
    ],
    "comment": os.environ["COMMENT"],
    "resolvedAt": __import__("datetime").datetime.utcnow().replace(microsecond=0).isoformat() + "Z",
}
print(json.dumps(params))
PY
)"

export ARCHIVE_ROOT ARCHIVE_STORE_MODULE OS_RESOLVE_PARAMS QUEUE_STORE_MODULE OS_BUGFIX_QUEUE_FILE

node <<'NODE'
const fs = require('node:fs');
const archiveStore = require(process.env.ARCHIVE_STORE_MODULE);
const params = JSON.parse(process.env.OS_RESOLVE_PARAMS || '{}');

archiveStore.writeResolvedArchive({
  project: 'os',
  archiveRoot: process.env.ARCHIVE_ROOT,
  items: [params],
});

if (process.env.OS_BUGFIX_QUEUE_FILE && fs.existsSync(process.env.OS_BUGFIX_QUEUE_FILE)) {
  const store = require(process.env.QUEUE_STORE_MODULE);
  const queue = store.readQueue(process.env.OS_BUGFIX_QUEUE_FILE);
  const item = queue.items.find((entry) => entry.bugId === params.bugId);
  if (item && item.status === 'deployed') {
    store.markResolved([params.bugId], {
      resolution: 'fixed',
      comment: params.comment || '',
    }, process.env.OS_BUGFIX_QUEUE_FILE);
  }
}
NODE
