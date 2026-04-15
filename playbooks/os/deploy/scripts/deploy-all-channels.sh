#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
CONFIG_DIR="${OS_CONFIG_DIR:-$ROOT_DIR/configs/os}"
DEPLOY_SCRIPT="${OS_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT:-$SCRIPT_DIR/deploy.sh}"
business="${1:-}"

usage() {
  echo "Usage: $0 <business-key>" >&2
  exit 1
}

if [[ -z "$business" ]]; then
  usage
fi

if [[ ! -d "$CONFIG_DIR" ]]; then
  echo "Missing config directory: $CONFIG_DIR" >&2
  exit 1
fi

validate_business() {
  BUSINESS="$business" CONFIG_DIR="$CONFIG_DIR" ROOT_DIR="$ROOT_DIR" node <<'NODE'
const path = require('node:path');
const { loadProjectConfig } = require(path.join(process.env.ROOT_DIR, 'platforms/config/lib/load-project-config'));

const config = loadProjectConfig({
  project: 'os',
  configDir: process.env.CONFIG_DIR,
});
const business = String(process.env.BUSINESS || '').trim();

if (!config.businessesByKey[business]) {
  process.stderr.write(`Unknown business: ${business}\n`);
  process.exit(1);
}
NODE
}

validate_business

list_deployable_channels() {
  BUSINESS="$business" CONFIG_DIR="$CONFIG_DIR" ROOT_DIR="$ROOT_DIR" node <<'NODE'
const path = require('node:path');
const { loadProjectConfig } = require(path.join(process.env.ROOT_DIR, 'platforms/config/lib/load-project-config'));

function clean(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'fill-me' || trimmed.startsWith('//')) return '';
  return trimmed;
}

const config = loadProjectConfig({
  project: 'os',
  configDir: process.env.CONFIG_DIR,
});
const business = clean(process.env.BUSINESS);
const businessConfig = config.businessesByKey[business];
const supportedChannels = ['mainland', 'international'];

if (!businessConfig) {
  process.stderr.write(`Unknown business: ${business}\n`);
  process.exit(1);
}

for (const channel of supportedChannels) {
  const servers = businessConfig.channels?.[channel]?.servers;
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
  echo "No deployable channels configured for business: $business"
  exit 0
fi

for deploy_channel in "${deployable_channels[@]}"; do
  bash "$DEPLOY_SCRIPT" --business "$business" --channel "$deploy_channel"
done
