#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
CONFIG_FILE="${MEDIA_CONFIG_FILE:-$ROOT_DIR/configs/media.local.json}"

channel=""
dry_run=0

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
      exit 1
      ;;
  esac
done

if [[ -z "$channel" ]]; then
  echo "Usage: $0 --channel <mainland|international> [--dry-run]" >&2
  exit 1
fi

if [[ ! -f "$CONFIG_FILE" ]]; then
  echo "Missing config file: $CONFIG_FILE" >&2
  exit 1
fi

load_config() {
  CHANNEL="$channel" CONFIG_FILE="$CONFIG_FILE" node <<'NODE'
const fs = require('fs');

function quote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function fail(message) {
  process.stderr.write(message + '\n');
  process.exit(1);
}

function clean(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'fill-me' || trimmed.startsWith('//')) return '';
  return trimmed;
}

const config = JSON.parse(fs.readFileSync(process.env.CONFIG_FILE, 'utf8'));
const channel = process.env.CHANNEL;
const workspace = config.workspace || {};
const deploy = config.deploy || {};
const channelConfig = deploy.channels?.[channel] || config.channels?.[channel];

if (!channelConfig) {
  fail(`Unknown channel: ${channel}`);
}

const projectRoot = clean(workspace.root || config.projectRoot);
const artifactPath = clean(workspace.artifactPath || channelConfig.artifactPath || config.artifactPath);
const buildCommand = clean(channelConfig.buildCommand);
const targetDir = clean(deploy.targetDir || channelConfig.targetDir || config.targetDir);
const sshUser = clean(deploy.sshUser || channelConfig.sshUser || config.sshUser || 'root');
const servers = Array.isArray(channelConfig.servers) ? channelConfig.servers.map(clean).filter(Boolean) : [];

if (!projectRoot) fail('Missing required field: projectRoot');
if (!artifactPath) fail('Missing required field: artifactPath');
if (!buildCommand) fail(`Missing required buildCommand for channel: ${channel}`);
if (!targetDir) fail('Missing required field: targetDir');
if (servers.length === 0) fail(`Missing servers for channel: ${channel}`);

console.log(`export MEDIA_PROJECT_ROOT=${quote(projectRoot)}`);
console.log(`export MEDIA_ARTIFACT_PATH=${quote(artifactPath)}`);
console.log(`export MEDIA_BUILD_COMMAND=${quote(buildCommand)}`);
console.log(`export MEDIA_TARGET_DIR=${quote(targetDir)}`);
console.log(`export MEDIA_SSH_USER=${quote(sshUser)}`);
console.log(`export MEDIA_SERVERS=${quote(servers.join('\n'))}`);
NODE
}

config_exports="$(load_config)" || exit 1
eval "$config_exports"

source_dir="$MEDIA_PROJECT_ROOT/$MEDIA_ARTIFACT_PATH"
servers=()
while IFS= read -r server; do
  if [[ -n "$server" ]]; then
    servers+=("$server")
  fi
done <<< "$MEDIA_SERVERS"

validate_build_command() {
  if [[ "$MEDIA_BUILD_COMMAND" =~ ^pnpm[[:space:]]+build:mc: ]]; then
    echo "unsafe buildCommand: use a direct media-center build command instead of pnpm build:mc:* wrappers" >&2
    exit 1
  fi
}

print_summary() {
  echo "Media deploy summary"
  echo "  channel: $channel"
  echo "  projectRoot: $MEDIA_PROJECT_ROOT"
  echo "  buildCommand: $MEDIA_BUILD_COMMAND"
  echo "  artifactPath: $MEDIA_ARTIFACT_PATH"
  echo "  sourceDir: $source_dir"
  echo "  sshUser: $MEDIA_SSH_USER"
  echo "  targetDir: $MEDIA_TARGET_DIR"
  echo "  servers:"
  for server in "${servers[@]}"; do
    echo "    - $server"
  done
}

validate_artifact_namespaces() {
  local forbidden_namespace=""
  case "$channel" in
    mainland)
      forbidden_namespace="international"
      ;;
    international)
      forbidden_namespace="mainland"
      ;;
    *)
      return 0
      ;;
  esac

  local forbidden_matches
  forbidden_matches="$(find "$source_dir" -type f -name "${forbidden_namespace}.json" -print 2>/dev/null || true)"
  if [[ -n "$forbidden_matches" ]]; then
    echo "forbidden locale namespace files found for ${channel}: ${forbidden_namespace}.json" >&2
    printf '%s\n' "$forbidden_matches" >&2
    exit 1
  fi
}

validate_build_command

print_summary

if [[ "$dry_run" -eq 1 ]]; then
  exit 0
fi

if [[ ! -d "$MEDIA_PROJECT_ROOT" ]]; then
  echo "Project root does not exist: $MEDIA_PROJECT_ROOT" >&2
  exit 1
fi

echo "Running build command..."
(
  cd "$MEDIA_PROJECT_ROOT"
  eval "$MEDIA_BUILD_COMMAND"
)

if [[ ! -d "$source_dir" ]]; then
  echo "Build artifact directory not found: $source_dir" >&2
  exit 1
fi

validate_artifact_namespaces

temp_archive="/tmp/media-${channel}-dist-$(date +%s).tar.gz"
trap 'rm -f "$temp_archive"' EXIT

echo "Creating archive: $temp_archive"
(
  cd "$(dirname "$source_dir")"
  tar --no-xattrs -czf "$temp_archive" "$(basename "$source_dir")"
)

for server in "${servers[@]}"; do
  echo "Deploying to $server"
  ssh "$MEDIA_SSH_USER@$server" "rm -rf '$MEDIA_TARGET_DIR'"
  scp "$temp_archive" "$MEDIA_SSH_USER@$server:/tmp/"
  ssh "$MEDIA_SSH_USER@$server" "cd '$(dirname "$MEDIA_TARGET_DIR")' && tar --warning=no-unknown-keyword -xzf '/tmp/$(basename "$temp_archive")' && mv '$(basename "$source_dir")' '$(basename "$MEDIA_TARGET_DIR")' && rm -f '/tmp/$(basename "$temp_archive")'"
done

echo "Deployment finished for channel: $channel"
