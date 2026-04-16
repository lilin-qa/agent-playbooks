#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
QUEUE_STORE_MODULE="${OS_QUEUE_STORE_MODULE:-$ROOT_DIR/playbooks/os/bugfix/lib/queue-store.js}"
RESOLVE_SCRIPT="${OS_RESOLVE_QUEUE_RESOLVE_SCRIPT:-$ROOT_DIR/playbooks/os/bugfix/scripts/resolve-and-archive.sh}"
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

ROOT_DIR="$ROOT_DIR" \
QUEUE_STORE_MODULE="$QUEUE_STORE_MODULE" \
RESOLVE_SCRIPT="$RESOLVE_SCRIPT" \
REQUESTED_CHANNEL="$channel" \
DRY_RUN="$dry_run" \
node <<'NODE'
const { spawnSync } = require('node:child_process');

const store = require(process.env.QUEUE_STORE_MODULE);

function clean(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim();
}

function joinLines(value) {
  return Array.isArray(value) ? value.filter(Boolean).join('\n') : '';
}

function lockResolveItems(bugIds) {
  const queue = store.readQueue();
  const now = new Date().toISOString();
  for (const bugId of bugIds) {
    const item = queue.items.find((entry) => entry.bugId === bugId);
    if (!item || item.status !== 'deployed') {
      throw new Error(`Bug ${bugId} is no longer deploy-ready for resolve.`);
    }
    if (item.resolveLock) {
      throw new Error(`Bug ${bugId} is already locked for resolve.`);
    }
    item.resolveLock = { startedAt: now };
    item.updatedAt = now;
  }
  store.writeQueue(queue);
}

function clearResolveLock(bugId) {
  const queue = store.readQueue();
  const item = queue.items.find((entry) => entry.bugId === bugId);
  if (!item) {
    return;
  }
  delete item.resolveLock;
  item.updatedAt = new Date().toISOString();
  store.writeQueue(queue);
}

function removeFromQueueIfPresent(item) {
  const queue = store.readQueue();
  const current = queue.items.find((entry) => entry.bugId === item.bugId);
  if (!current || current.status !== 'deployed') {
    return;
  }
  store.markResolved([item.bugId], {
    resolution: 'fixed',
    comment: item.resolveCommentDraft || '',
  });
}

const requestedChannel = clean(process.env.REQUESTED_CHANNEL);
const dryRun = process.env.DRY_RUN === '1';
const items = store.listItems({
  status: 'deployed',
  ...(requestedChannel ? { channel: requestedChannel } : {}),
});

if (items.length === 0) {
  process.stderr.write('No deployed bugs in the queue.\n');
  process.exit(1);
}

process.stdout.write('Batch resolve approval summary\n');
process.stdout.write(`bugs: ${items.length}\n`);
for (const item of items) {
  process.stdout.write(`- #${item.bugId} ${item.title || ''}\n`);
  process.stdout.write(`  business: ${item.business || ''}\n`);
  process.stdout.write(`  channel: ${item.channel || ''}\n`);
  process.stdout.write(`  successfulServers: ${(item.successfulServers || []).join(', ')}\n`);
  if ((item.failedServers || []).length > 0) {
    process.stdout.write(`  failedServers: ${item.failedServers.map((entry) => `${entry.server}|${entry.stage}|${entry.error}`).join(', ')}\n`);
  }
  process.stdout.write(`  resolveComment: ${item.resolveCommentDraft || ''}\n`);
}

if (dryRun) {
  process.exit(0);
}

lockResolveItems(items.map((item) => item.bugId));

let hasFailure = false;
for (const item of items) {
  const args = [
    '--bug', String(item.bugId),
    '--business', item.business || '',
    '--title', item.title || '',
    '--channel', item.channel || '',
    '--fix-summary', item.fixSummary || '',
    '--verification-commands', joinLines(item.verifyCommands),
    '--verification-summary', joinLines(item.verifyResults),
    '--deploy-command', item.deployCommand || '',
  ];

  for (const server of item.successfulServers || []) {
    args.push('--successful-server', server);
  }
  for (const failed of item.failedServers || []) {
    args.push('--failed-server', `${failed.server}|${failed.stage}|${failed.error}`);
  }
  if (item.resolveCommentDraft) {
    args.push('--comment', item.resolveCommentDraft);
  }

  const result = spawnSync('bash', [process.env.RESOLVE_SCRIPT, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
    },
  });

  if (result.stdout) {
    process.stdout.write(result.stdout);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr);
  }

  if (result.status === 0) {
    removeFromQueueIfPresent(item);
    continue;
  }

  hasFailure = true;
  clearResolveLock(item.bugId);
  process.stderr.write(`Failed to resolve bug #${item.bugId}.\n`);
}

if (hasFailure) {
  process.exit(1);
}
NODE
