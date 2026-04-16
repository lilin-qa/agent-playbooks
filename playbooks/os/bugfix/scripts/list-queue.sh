#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
QUEUE_STORE_MODULE="${OS_QUEUE_STORE_MODULE:-$ROOT_DIR/playbooks/os/bugfix/lib/queue-store.js}"
status="all"

usage() {
  echo "Usage: $0 [--status <ready|deployed|all>]" >&2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --status)
      status="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage
      exit 1
      ;;
  esac
done

if [[ "$status" != "ready" && "$status" != "deployed" && "$status" != "all" ]]; then
  echo "Invalid status: $status" >&2
  usage
  exit 1
fi

STATUS="$status" QUEUE_STORE_MODULE="$QUEUE_STORE_MODULE" node <<'NODE'
const store = require(process.env.QUEUE_STORE_MODULE);
const status = process.env.STATUS || 'all';
const items = store.listItems({ status });

if (items.length === 0) {
  process.stdout.write(`No queue items for status: ${status}\n`);
  process.exit(0);
}

for (const item of items) {
  process.stdout.write(
    `bug: #${item.bugId} | business: ${item.business || ''} | channel: ${item.channel || ''} | status: ${item.status} | updatedAt: ${item.updatedAt || ''} | title: ${item.title || ''}\n`
  );
}
NODE
