#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
QUEUE_STORE_MODULE="$ROOT_DIR/playbooks/media/bugfix/lib/queue-store.js"
RESOLVE_BUG_SCRIPT="${RESOLVE_BUG_SCRIPT:-$ROOT_DIR/platforms/zentao/scripts/resolve-bug.sh}"
BUG_RESOLUTION_RULES_FILE="${BUG_RESOLUTION_RULES_FILE:-${MEDIA_CONFIG_DIR:-$ROOT_DIR/configs/media}/bug-resolution.json}"
ARCHIVE_ROOT="${MEDIA_BUGFIX_ARCHIVE_DIR:-$ROOT_DIR/.state}"
ARCHIVE_STORE_MODULE="${ARCHIVE_STORE_MODULE:-$ROOT_DIR/platforms/state/archive-store.js}"
dry_run=0

usage() {
  echo "Usage: $0 [--dry-run]" >&2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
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

DRY_RUN="$dry_run" QUEUE_STORE_MODULE="$QUEUE_STORE_MODULE" RESOLVE_BUG_SCRIPT="$RESOLVE_BUG_SCRIPT" BUG_RESOLUTION_RULES_FILE="$BUG_RESOLUTION_RULES_FILE" ARCHIVE_ROOT="$ARCHIVE_ROOT" ARCHIVE_STORE_MODULE="$ARCHIVE_STORE_MODULE" node <<'NODE'
const { spawnSync } = require('node:child_process');
const store = require(process.env.QUEUE_STORE_MODULE);
const archiveStore = require(process.env.ARCHIVE_STORE_MODULE);

const dryRun = process.env.DRY_RUN === '1';
const resolveScript = process.env.RESOLVE_BUG_SCRIPT;
const items = store.listItems({ status: 'deployed' });

if (items.length === 0) {
  process.stderr.write('No deployed bugs in the queue.\n');
  process.exit(1);
}

process.stdout.write('Batch resolve approval summary\n');
process.stdout.write(`bugs: ${items.length}\n`);
for (const item of items) {
  process.stdout.write(`- #${item.bugId} ${item.title || ''}\n`);
  process.stdout.write(`  status: ${item.status}\n`);
  process.stdout.write(`  resolveComment: ${item.resolveCommentDraft || ''}\n`);
}

if (dryRun) {
  process.exit(0);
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


function writeArchiveFile(resolvedItems) {
  if (resolvedItems.length === 0) {
    return;
  }

  archiveStore.writeResolvedArchive({
    project: 'media',
    archiveRoot: process.env.ARCHIVE_ROOT,
    items: resolvedItems,
  });
}

lockResolveItems(items.map((item) => item.bugId));

let hasFailure = false;
const archivedItems = [];
for (const item of items) {
  const args = ['--bug', String(item.bugId)];
  if (item.resolveCommentDraft) {
    args.push('--comment', item.resolveCommentDraft);
  }

  const result = spawnSync('bash', [resolveScript, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      BUG_RESOLUTION_RULES_FILE: process.env.BUG_RESOLUTION_RULES_FILE || '',
    },
  });

  if (result.stdout) {
    process.stdout.write(result.stdout);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr);
  }

  if (result.status === 0) {
    const resolvedItems = store.markResolved([item.bugId], {
      resolution: 'fixed',
      comment: item.resolveCommentDraft || '',
    });
    archivedItems.push(...resolvedItems);
    continue;
  }

  hasFailure = true;
  clearResolveLock(item.bugId);
  process.stderr.write(`Failed to resolve bug #${item.bugId}.\n`);
}

writeArchiveFile(archivedItems);

if (hasFailure) {
  process.exit(1);
}
NODE
