#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
GET_BUG_SCRIPT="$ROOT_DIR/platforms/zentao/scripts/get-bug.sh"
RESOLVE_BUG_SCRIPT="$ROOT_DIR/platforms/zentao/scripts/resolve-bug.sh"
DEPLOY_SCRIPT="$ROOT_DIR/playbooks/media/deploy/scripts/deploy.sh"

bug_id=""
channel=""
comment=""
resolution="fixed"
assigned_to=""
resolved_build=""
dry_run=0

load_channel_servers() {
  CONFIG_FILE="${MEDIA_CONFIG_FILE:-$ROOT_DIR/configs/media.local.json}" CHANNEL="$channel" node <<'NODE'
const fs = require('fs');

const configPath = process.env.CONFIG_FILE;
const channel = process.env.CHANNEL;
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const deploy = config.deploy || {};
const channelConfig = deploy.channels?.[channel] || config.channels?.[channel];
const servers = Array.isArray(channelConfig?.servers) ? channelConfig.servers : [];
process.stdout.write(servers.join(', '));
NODE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --bug)
      bug_id="${2:-}"
      shift 2
      ;;
    --channel)
      channel="${2:-}"
      shift 2
      ;;
    --comment)
      comment="${2:-}"
      shift 2
      ;;
    --resolution)
      resolution="${2:-}"
      shift 2
      ;;
    --assigned-to)
      assigned_to="${2:-}"
      shift 2
      ;;
    --resolved-build)
      resolved_build="${2:-}"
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

if [[ -z "$bug_id" || -z "$channel" ]]; then
  echo "Usage: $0 --bug <id> --channel <mainland|international> [--comment text] [--dry-run]" >&2
  exit 1
fi

bug_json="$(bash "$GET_BUG_SCRIPT" --bug "$bug_id")"
bug_title="$(BUG_JSON="$bug_json" node <<'NODE'
const raw = process.env.BUG_JSON || '{}';
const data = JSON.parse(raw);
process.stdout.write(data.title || data.data?.title || `Bug ${data.id || ''}`);
NODE
)"

echo "Loaded bug #$bug_id: $bug_title"

deploy_args=(--channel "$channel")

if [[ "$dry_run" -eq 1 ]]; then
  deploy_args+=(--dry-run)
fi

bash "$DEPLOY_SCRIPT" "${deploy_args[@]}"

if [[ "$dry_run" -eq 1 ]]; then
  echo "Dry run only, skip resolving bug #$bug_id"
  exit 0
fi

if [[ -z "$comment" ]]; then
  servers="$(load_channel_servers)"
  if [[ -n "$servers" ]]; then
    comment="已部署 media ${channel}，服务器: ${servers}"
  else
    comment="已部署 media ${channel}"
  fi
fi

resolve_args=(--bug "$bug_id" --resolution "$resolution" --comment "$comment")

if [[ -n "$assigned_to" ]]; then
  resolve_args+=(--assigned-to "$assigned_to")
fi

if [[ -n "$resolved_build" ]]; then
  resolve_args+=(--resolved-build "$resolved_build")
fi

bash "$RESOLVE_BUG_SCRIPT" "${resolve_args[@]}"

echo "Bug #$bug_id resolved after deploying channel: $channel"
