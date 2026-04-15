#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
CONFIG_DIR="${MEDIA_CONFIG_DIR:-$ROOT_DIR/configs/media}"
DEPLOY_SCRIPT="${MEDIA_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT:-$SCRIPT_DIR/deploy.sh}"

if [[ ! -d "$CONFIG_DIR" ]]; then
  echo "Missing config directory: $CONFIG_DIR" >&2
  exit 1
fi

list_deployable_channels() {
  CONFIG_DIR="$CONFIG_DIR" ROOT_DIR="$ROOT_DIR" node <<'NODE'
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
