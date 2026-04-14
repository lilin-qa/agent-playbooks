#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
CONFIG_FILE="${MEDIA_CONFIG_FILE:-$ROOT_DIR/configs/media.local.json}"
DEPLOY_SCRIPT="${MEDIA_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT:-$SCRIPT_DIR/deploy.sh}"

if [[ ! -f "$CONFIG_FILE" ]]; then
  echo "Missing config file: $CONFIG_FILE" >&2
  exit 1
fi

list_deployable_channels() {
  CONFIG_FILE="$CONFIG_FILE" node <<'NODE'
const fs = require('node:fs');

function clean(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'fill-me' || trimmed.startsWith('//')) return '';
  return trimmed;
}

const config = JSON.parse(fs.readFileSync(process.env.CONFIG_FILE, 'utf8'));
const deploy = config.deploy || {};
const supportedChannels = ['mainland', 'international'];

for (const channel of supportedChannels) {
  const channelConfig = deploy.channels?.[channel] || config.channels?.[channel];
  const servers = channelConfig?.servers;
  const deployable = Array.isArray(servers)
    && servers.some((server) => clean(server));

  if (deployable) {
    process.stdout.write(`${channel}\n`);
  }
}
NODE
}

deployable_channels=()
while IFS= read -r deploy_channel; do
  if [[ -n "$deploy_channel" ]]; then
    deployable_channels+=("$deploy_channel")
  fi
done < <(list_deployable_channels)

if [[ ${#deployable_channels[@]} -eq 0 ]]; then
  echo "No deployable channels configured."
  exit 0
fi

for deploy_channel in "${deployable_channels[@]}"; do
  bash "$DEPLOY_SCRIPT" --channel "$deploy_channel"
done
