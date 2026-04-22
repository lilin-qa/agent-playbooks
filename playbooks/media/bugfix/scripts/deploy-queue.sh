#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
QUEUE_STORE_MODULE="$ROOT_DIR/playbooks/media/bugfix/lib/queue-store.js"
DEPLOY_SCRIPT="${MEDIA_DEPLOY_SCRIPT:-$ROOT_DIR/playbooks/media/deploy/scripts/deploy.sh}"
CONFIG_DIR="${MEDIA_CONFIG_DIR:-$ROOT_DIR/configs/media}"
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

channels_json="$(CONFIG_DIR="$CONFIG_DIR" ROOT_DIR="$ROOT_DIR" REQUESTED_CHANNEL="$channel" node <<'NODE'
const path = require('node:path');
const { loadProjectConfig } = require(path.join(process.env.ROOT_DIR, 'platforms/config/lib/load-project-config'));

function clean(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'fill-me' || trimmed.startsWith('//')) return '';
  return trimmed;
}

const config = loadProjectConfig({
  project: 'media',
  configDir: process.env.CONFIG_DIR,
});
const deploy = config.deploy || {};
const requested = process.env.REQUESTED_CHANNEL || '';
const supported = requested ? [requested] : ['mainland', 'international'];
const deployable = supported.filter((name) => {
  const servers = deploy.channels?.[name]?.servers;
  return Array.isArray(servers) && servers.some((server) => clean(server));
});
process.stdout.write(JSON.stringify(deployable));
NODE
)"

QUEUE_JSON="$ready_json" CHANNELS_JSON="$channels_json" node <<'NODE'
const items = JSON.parse(process.env.QUEUE_JSON || '[]');
const channels = JSON.parse(process.env.CHANNELS_JSON || '[]');

process.stdout.write('Batch deploy approval summary\n');
process.stdout.write(`channels: ${channels.length > 0 ? channels.join(', ') : '(none configured)'}\n`);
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

failed_channels=()
while IFS= read -r deploy_channel; do
  if [[ -z "$deploy_channel" ]]; then
    continue
  fi
  if ! bash "$DEPLOY_SCRIPT" --channel "$deploy_channel"; then
    failed_channels+=("$deploy_channel")
  fi
done < <(CHANNELS_JSON="$channels_json" node <<'NODE'
const channels = JSON.parse(process.env.CHANNELS_JSON || '[]');
for (const channel of channels) {
  process.stdout.write(`${channel}\n`);
}
NODE
)

if [[ ${#failed_channels[@]} -gt 0 ]]; then
  echo "Deploy warnings: failed channels -> ${failed_channels[*]}" >&2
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
