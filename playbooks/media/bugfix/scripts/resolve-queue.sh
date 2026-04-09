#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
QUEUE_STORE_MODULE="$ROOT_DIR/playbooks/media/bugfix/lib/queue-store.js"
RESOLVE_BUG_SCRIPT="${RESOLVE_BUG_SCRIPT:-$ROOT_DIR/platforms/zentao/scripts/resolve-bug.sh}"
ARCHIVE_ROOT="${MEDIA_BUGFIX_ARCHIVE_DIR:-$ROOT_DIR/.state/media/archive}"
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

DRY_RUN="$dry_run" QUEUE_STORE_MODULE="$QUEUE_STORE_MODULE" RESOLVE_BUG_SCRIPT="$RESOLVE_BUG_SCRIPT" ARCHIVE_ROOT="$ARCHIVE_ROOT" node <<'NODE'
const { spawnSync } = require('node:child_process');

const fs = require('node:fs');
const path = require('node:path');
const store = require(process.env.QUEUE_STORE_MODULE);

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

  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const time = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  const dir = path.join(process.env.ARCHIVE_ROOT, year, month, day);
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${time}-resolved.json`);
  fs.writeFileSync(
    filePath,
    JSON.stringify({
      archivedAt: now.toISOString(),
      itemCount: resolvedItems.length,
      items: resolvedItems,
    }, null, 2),
    'utf8',
  );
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
    env: process.env,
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
