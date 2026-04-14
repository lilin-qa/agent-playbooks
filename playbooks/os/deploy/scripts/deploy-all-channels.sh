#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
CONFIG_FILE="${OS_CONFIG_FILE:-$ROOT_DIR/configs/os.local.json}"
DEPLOY_SCRIPT="${OS_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT:-$SCRIPT_DIR/deploy.sh}"
business="${1:-}"

usage() {
  echo "Usage: $0 <business-key>" >&2
  exit 1
}

if [[ -z "$business" ]]; then
  usage
fi

if [[ ! -f "$CONFIG_FILE" ]]; then
  echo "Missing config file: $CONFIG_FILE" >&2
  exit 1
fi

validate_business() {
  BUSINESS="$business" CONFIG_FILE="$CONFIG_FILE" node <<'NODE'
const fs = require('node:fs');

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
const business = clean(process.env.BUSINESS);

if (!Array.isArray(config.businessOptions) || config.businessOptions.length === 0) {
  fail('Missing required field: businessOptions');
}

const knownBusinesses = new Set(
  config.businessOptions
    .map((entry) => (entry && typeof entry.key === 'string' ? clean(entry.key) : ''))
    .filter(Boolean),
);

if (!knownBusinesses.has(business)) {
  fail(`Unknown business: ${business}`);
}

const businessConfig = config.businesses?.[business];
if (!businessConfig || typeof businessConfig !== 'object') {
  fail(`Missing business config: ${business}`);
}
NODE
}

validate_business

list_deployable_channels() {
  BUSINESS="$business" CONFIG_FILE="$CONFIG_FILE" node <<'NODE'
const fs = require('node:fs');

function clean(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'fill-me' || trimmed.startsWith('//')) return '';
  return trimmed;
}

const config = JSON.parse(fs.readFileSync(process.env.CONFIG_FILE, 'utf8'));
const business = clean(process.env.BUSINESS);
const businessConfig = config.businesses?.[business];
const supportedChannels = ['mainland', 'international'];

for (const channel of supportedChannels) {
  const servers = businessConfig?.channels?.[channel]?.servers;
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
