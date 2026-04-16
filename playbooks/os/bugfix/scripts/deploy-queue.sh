#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
QUEUE_STORE_MODULE="${OS_QUEUE_STORE_MODULE:-$ROOT_DIR/playbooks/os/bugfix/lib/queue-store.js}"
DEPLOY_SCRIPT="${OS_DEPLOY_QUEUE_DEPLOY_SCRIPT:-$ROOT_DIR/playbooks/os/deploy/scripts/deploy.sh}"
CONFIG_DIR="${OS_CONFIG_DIR:-$ROOT_DIR/configs/os}"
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
DEPLOY_SCRIPT="$DEPLOY_SCRIPT" \
CONFIG_DIR="$CONFIG_DIR" \
REQUESTED_CHANNEL="$channel" \
DRY_RUN="$dry_run" \
node <<'NODE'
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const store = require(process.env.QUEUE_STORE_MODULE);
const { loadProjectConfig } = require(path.join(process.env.ROOT_DIR, 'platforms/config/lib/load-project-config'));

function clean(value) {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'fill-me' || trimmed.startsWith('//')) {
    return '';
  }
  return trimmed;
}

function splitLines(value) {
  return String(value || '')
    .split('\n')
    .map((entry) => clean(entry))
    .filter(Boolean);
}

function clearDeployLocks(bugIds) {
  const queue = store.readQueue();
  const locked = new Set(bugIds);
  const now = new Date().toISOString();
  for (const item of queue.items) {
    if (locked.has(item.bugId)) {
      delete item.deployLock;
      item.updatedAt = now;
    }
  }
  store.writeQueue(queue);
}

function readSummary(summaryFile) {
  if (!summaryFile || !fs.existsSync(summaryFile)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(summaryFile, 'utf8'));
}

const requestedChannel = clean(process.env.REQUESTED_CHANNEL);
const dryRun = process.env.DRY_RUN === '1';
const items = store.listItems({
  status: 'ready',
  ...(requestedChannel ? { channel: requestedChannel } : {}),
});

if (items.length === 0) {
  process.stderr.write('No ready bugs in the queue.\n');
  process.exit(1);
}

const config = loadProjectConfig({
  project: 'os',
  configDir: process.env.CONFIG_DIR,
});

const groups = new Map();
for (const item of items) {
  const business = config.businessesByKey[item.business];
  if (!business) {
    process.stderr.write(`Unknown business in queue: ${item.business}\n`);
    process.exit(1);
  }
  const servers = Array.isArray(business.channels?.[item.channel]?.servers)
    ? business.channels[item.channel].servers.map((entry) => clean(entry)).filter(Boolean)
    : [];
  if (servers.length === 0) {
    process.stderr.write(`Missing servers for business/channel: ${item.business} / ${item.channel}\n`);
    process.exit(1);
  }
  const existing = groups.get(item.channel) || {
    channel: item.channel,
    items: [],
    businesses: new Set(),
    servers: new Set(),
  };
  existing.items.push(item);
  existing.businesses.add(item.business);
  servers.forEach((server) => existing.servers.add(server));
  groups.set(item.channel, existing);
}

const groupList = Array.from(groups.values()).map((group) => ({
  channel: group.channel,
  items: group.items,
  businesses: Array.from(group.businesses),
  servers: Array.from(group.servers),
}));

process.stdout.write('Batch deploy approval summary\n');
process.stdout.write(`channels: ${groupList.map((group) => group.channel).join(', ')}\n`);
process.stdout.write(`bugs: ${items.length}\n`);
for (const group of groupList) {
  process.stdout.write(`- channel: ${group.channel}\n`);
  process.stdout.write(`  businesses: ${group.businesses.join(', ')}\n`);
  process.stdout.write(`  servers: ${group.servers.join(', ')}\n`);
}
for (const item of items) {
  process.stdout.write(`- #${item.bugId} ${item.title || ''}\n`);
  process.stdout.write(`  business: ${item.business}\n`);
  process.stdout.write(`  channel: ${item.channel}\n`);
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

if (dryRun) {
  process.exit(0);
}

const bugIds = items.map((item) => item.bugId);
store.markDeploying(bugIds);

const deployResults = new Map();
let hasFailure = false;
try {
  for (const group of groupList) {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'os-deploy-summary-'));
    const summaryFile = path.join(tempDir, 'summary.json');
    const deployCommand = `bash playbooks/os/bugfix/scripts/deploy-queue.sh --channel ${group.channel}`;
    const result = spawnSync('bash', [process.env.DEPLOY_SCRIPT, '--channel', group.channel], {
      encoding: 'utf8',
      env: {
        ...process.env,
        OS_DEPLOY_SERVERS_OVERRIDE: group.servers.join('\n'),
        OS_DEPLOY_BATCH_LABEL: group.businesses.join(', '),
        OS_DEPLOY_SUMMARY_FILE: summaryFile,
      },
    });

    if (result.stdout) {
      process.stdout.write(result.stdout);
    }
    if (result.stderr) {
      process.stderr.write(result.stderr);
    }

    let summary = readSummary(summaryFile);
    if (!summary && result.status === 0) {
      summary = {
        successfulServers: group.servers,
        failedServers: [],
      };
    }

    if (summary) {
      for (const item of group.items) {
        deployResults.set(item.bugId, {
          deployCommand,
          successfulServers: summary.successfulServers || [],
          failedServers: summary.failedServers || [],
        });
      }
    }

    if (result.status !== 0) {
      hasFailure = true;
      if (!summary) {
        process.stderr.write(`Deploy failed before a summary was produced for channel: ${group.channel}\n`);
      }
    }
  }

  const notDeployed = [];
  for (const group of groupList) {
    const groupResult = group.items.map((item) => deployResults.get(item.bugId)).find(Boolean);
    if (!groupResult) {
      notDeployed.push(...group.items.map((item) => item.bugId));
      continue;
    }
    store.markDeployed(
      group.items.map((item) => item.bugId),
      groupResult
    );
  }

  if (notDeployed.length > 0) {
    clearDeployLocks(notDeployed);
  }
} catch (error) {
  clearDeployLocks(bugIds);
  throw error;
}

if (hasFailure) {
  process.exit(1);
}
NODE
