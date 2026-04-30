#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
QUEUE_STORE_MODULE="$ROOT_DIR/playbooks/media/bugfix/lib/queue-store.js"
DEPLOY_SCRIPT="${MEDIA_DEPLOY_SCRIPT:-$ROOT_DIR/playbooks/media/deploy/scripts/deploy.sh}"
DEPLOY_ALL_SCRIPT="${MEDIA_DEPLOY_ALL_SCRIPT:-$ROOT_DIR/playbooks/media/deploy/scripts/deploy-all-channels.sh}"
channel=""
dry_run=0

usage() {
  echo "Usage: $0 [--channel <mainland|international>] [--dry-run]" >&2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --channel)
      channel="${2:-}"
      shift 2
      ;;
    --dry-run)
      dry_run=1
      shift
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage
      exit 1
      ;;
  esac
done

if [[ -n "$channel" && "$channel" != "mainland" && "$channel" != "international" ]]; then
  echo "Invalid channel: $channel" >&2
  usage
  exit 1
fi

ready_json="$(QUEUE_STORE_MODULE="$QUEUE_STORE_MODULE" node <<'NODE'
const store = require(process.env.QUEUE_STORE_MODULE);
process.stdout.write(JSON.stringify(store.listItems({ status: 'ready' })));
NODE
)"

ready_count="$(QUEUE_JSON="$ready_json" node <<'NODE'
const items = JSON.parse(process.env.QUEUE_JSON || '[]');
process.stdout.write(String(items.length));
NODE
)"

if [[ "$ready_count" == "0" ]]; then
  echo "No ready bugs in the queue." >&2
  exit 1
fi

if [[ -n "$channel" ]]; then
  deploy_target="$channel"
else
  deploy_target="all media repo deployable channels"
fi

QUEUE_JSON="$ready_json" DEPLOY_TARGET="$deploy_target" node <<'NODE'
const items = JSON.parse(process.env.QUEUE_JSON || '[]');

process.stdout.write('Batch deploy approval summary\n');
process.stdout.write(`channels: ${process.env.DEPLOY_TARGET}\n`);
process.stdout.write(`bugs: ${items.length}\n`);

for (const item of items) {
  process.stdout.write(`- #${item.bugId} ${item.title || ''}\n`);
  process.stdout.write(`  status: ${item.status}\n`);
  if (item.fixSummary) {
    process.stdout.write(`  fixSummary: ${item.fixSummary}\n`);
  }
  for (const command of item.verifyCommands || []) {
    process.stdout.write(`  verifyCommand: ${command}\n`);
  }
  for (const result of item.verifyResults || []) {
    process.stdout.write(`  verifyResult: ${result}\n`);
  }
}
NODE

if [[ "$dry_run" -eq 1 ]]; then
  exit 0
fi

bug_ids_raw="$(QUEUE_JSON="$ready_json" node <<'NODE'
const items = JSON.parse(process.env.QUEUE_JSON || '[]');
process.stdout.write(items.map((item) => String(item.bugId)).join('\n'));
NODE
)"

mark_deploying() {
  BUG_IDS_RAW="$bug_ids_raw" QUEUE_STORE_MODULE="$QUEUE_STORE_MODULE" node <<'NODE'
const store = require(process.env.QUEUE_STORE_MODULE);
const bugIds = (process.env.BUG_IDS_RAW || '')
  .split('\n')
  .map((value) => value.trim())
  .filter(Boolean)
  .map((value) => Number(value));
store.markDeploying(bugIds);
NODE
}

clear_deploy_locks() {
  BUG_IDS_RAW="$bug_ids_raw" QUEUE_STORE_MODULE="$QUEUE_STORE_MODULE" node <<'NODE'
const store = require(process.env.QUEUE_STORE_MODULE);
const bugIds = new Set((process.env.BUG_IDS_RAW || '')
  .split('\n')
  .map((value) => value.trim())
  .filter(Boolean)
  .map((value) => Number(value)));
const queue = store.readQueue();
const now = new Date().toISOString();
for (const item of queue.items) {
  if (bugIds.has(item.bugId)) {
    delete item.deployLock;
    item.updatedAt = now;
  }
}
store.writeQueue(queue);
NODE
}

mark_deploying

deploy_failed=0
if [[ -n "$channel" ]]; then
  bash "$DEPLOY_SCRIPT" --channel "$channel" || deploy_failed=1
else
  bash "$DEPLOY_ALL_SCRIPT" || deploy_failed=1
fi

if [[ "$deploy_failed" -ne 0 ]]; then
  echo "Deploy warnings: failed deploy target -> $deploy_target" >&2
  clear_deploy_locks
  echo "Batch kept in ready state; do not continue to resolve until all required channels deploy successfully." >&2
  exit 1
fi

QUEUE_STORE_MODULE="$QUEUE_STORE_MODULE" BUG_IDS_RAW="$bug_ids_raw" node <<'NODE'
const store = require(process.env.QUEUE_STORE_MODULE);
const bugIds = (process.env.BUG_IDS_RAW || '')
  .split('\n')
  .map((value) => value.trim())
  .filter(Boolean)
  .map((value) => Number(value));
store.markDeployed(bugIds, {});
NODE

echo "Batch marked as deployed for bug resolution flow."
