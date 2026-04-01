#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../.." && pwd)}"
CONFIG_FILE="${ZENTAO_CONFIG_FILE:-$ROOT_DIR/configs/zentao.local.json}"
FORCE_REFRESH=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --force-refresh)
      FORCE_REFRESH=1
      shift
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [[ ! -f "$CONFIG_FILE" ]]; then
  echo "Missing config file: $CONFIG_FILE" >&2
  echo "Copy configs/examples/zentao.example.json to configs/zentao.local.json and fill in real values." >&2
  exit 1
fi

load_exports() {
  CONFIG_FILE="$CONFIG_FILE" node <<'NODE'
const fs = require('fs');

const configPath = process.env.CONFIG_FILE;

function readJson(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return {};
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function clean(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if ([
    'fill-me',
    'optional',
    'replace-if-needed',
    'replace-with-local-secret',
    'https://zentao.example.com',
    'zentao.example.com',
    'your-account',
  ].includes(trimmed)) {
    return '';
  }
  return trimmed;
}

function quote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

const config = readJson(configPath);

const url = clean(process.env.ZENTAO_URL) || clean(config.url);
const token = clean(process.env.ZENTAO_TOKEN) || clean(config.token);
const account = clean(process.env.ZENTAO_ACCOUNT) || clean(config.account);
const password = clean(process.env.ZENTAO_PASSWORD) || clean(config.password);
const apiVersion = clean(process.env.ZENTAO_API_VERSION) || clean(config.apiVersion) || 'v1';

for (const [key, value] of Object.entries({ url, token, account, password, apiVersion })) {
  console.log(`${key}=${quote(value)}`);
}
NODE
}

save_config() {
  local url="$1"
  local token="$2"
  local account="$3"
  local api_version="$4"

  CONFIG_FILE="$CONFIG_FILE" ZT_URL="$url" ZT_TOKEN="$token" ZT_ACCOUNT="$account" ZT_API_VERSION="$api_version" node <<'NODE'
const fs = require('fs');

const configPath = process.env.CONFIG_FILE;
const data = JSON.parse(fs.readFileSync(configPath, 'utf8'));

data.url = process.env.ZT_URL;
data.token = process.env.ZT_TOKEN;
data.account = process.env.ZT_ACCOUNT;
data.apiVersion = process.env.ZT_API_VERSION;

fs.writeFileSync(configPath, JSON.stringify(data, null, 2) + '\n');
NODE
}

extract_token() {
  RESPONSE="$1" node <<'NODE'
const raw = process.env.RESPONSE || '';
let parsed;

try {
  parsed = JSON.parse(raw);
} catch (error) {
  process.stderr.write(`Failed to parse token response: ${error.message}\n`);
  process.exit(1);
}

const token = parsed.token || parsed.data?.token || parsed.result?.token || '';
if (!token) {
  process.stderr.write(`Token missing in response: ${raw}\n`);
  process.exit(1);
}

process.stdout.write(token);
NODE
}

require_field() {
  local value="$1"
  local name="$2"
  if [[ -z "$value" ]]; then
    echo "Missing required Zentao field: $name" >&2
    exit 1
  fi
}

eval "$(load_exports)"

require_field "$url" "url"

if [[ "$FORCE_REFRESH" -eq 1 ]]; then
  token=""
fi

if [[ -z "$token" ]]; then
  require_field "$account" "account"
  require_field "$password" "password"

  payload="$(ZT_ACCOUNT="$account" ZT_PASSWORD="$password" node <<'NODE'
process.stdout.write(JSON.stringify({
  account: process.env.ZT_ACCOUNT,
  password: process.env.ZT_PASSWORD,
}));
NODE
)"

  response="$(curl -fsS -X POST "$url/api.php/$apiVersion/tokens" \
    -H "Content-Type: application/json" \
    -d "$payload")"

  token="$(extract_token "$response")"
  save_config "$url" "$token" "$account" "$apiVersion"
fi

printf 'export ZENTAO_URL=%q\n' "$url"
printf 'export ZENTAO_ACCOUNT=%q\n' "$account"
printf 'export ZENTAO_TOKEN=%q\n' "$token"
printf 'export ZENTAO_API_VERSION=%q\n' "$apiVersion"
printf 'export ZENTAO_TOKEN_HEADER=%q\n' "Token: $token"
