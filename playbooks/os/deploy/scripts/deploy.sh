#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
CONFIG_FILE="${OS_CONFIG_FILE:-$ROOT_DIR/configs/os.local.json}"

business=""
channel=""
dry_run=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --business)
      business="${2:-}"
      shift 2
      ;;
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

usage() {
  echo "Usage: $0 --business <key> --channel <mainland|international> [--dry-run]" >&2
  exit 1
}

if [[ -z "$business" ]]; then
  usage
fi

if [[ -z "$channel" ]]; then
  usage
fi

if [[ ! -f "$CONFIG_FILE" ]]; then
  echo "Missing config file: $CONFIG_FILE" >&2
  exit 1
fi

load_config() {
  BUSINESS="$business" CHANNEL="$channel" CONFIG_FILE="$CONFIG_FILE" node <<'NODE'
const fs = require('node:fs');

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
const business = process.env.BUSINESS;
const channel = process.env.CHANNEL;
const businessConfig = config.businesses?.[business];
const workspace = config.workspace || {};
const deploy = config.deploy || {};
const projectChannelConfig = deploy.channels?.[channel] || config.channels?.[channel];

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

if (!businessConfig || typeof businessConfig !== 'object') {
  fail(`Missing business config: ${business}`);
}

const channelConfig = businessConfig.channels?.[channel];

if (!channelConfig) {
  fail(`Missing channel config for business: ${business} / ${channel}`);
}

const projectRoot = clean(workspace.root || config.projectRoot);
const artifactPath = clean(workspace.artifactPath || config.artifactPath);
const buildCommand = clean(projectChannelConfig?.buildCommand || channelConfig.buildCommand);
const targetDir = clean(deploy.targetDir || config.targetDir);
const releaseDir = clean(deploy.releaseDir || config.releaseDir);
const sshUser = clean(deploy.sshUser || config.sshUser || 'root');
const bootstrap = config.bootstrap || {};
const adminUser = clean(bootstrap.adminUser);
const adminPassword = clean(bootstrap.adminPassword);
const rootPassword = clean(bootstrap.rootPassword);
const enableRootLogin = bootstrap.enableRootLogin ?? false;
const ensureNginxDevMode = bootstrap.ensureNginxDevMode ?? false;
const servers = Array.isArray(channelConfig.servers)
  ? channelConfig.servers.map((entry) => clean(entry)).filter(Boolean)
  : [];

if (!projectRoot) fail('Missing required field: projectRoot');
if (!artifactPath) fail('Missing required field: artifactPath');
if (!buildCommand) fail(`Missing required buildCommand for channel: ${channel}`);
if (!targetDir) fail('Missing required field: targetDir');
if (!releaseDir) fail('Missing required field: releaseDir');
if (servers.length === 0) fail(`Missing servers for channel: ${channel}`);

console.log(`export OS_BUSINESS_KEY=${quote(business)}`);
console.log(`export OS_CHANNEL_NAME=${quote(channel)}`);
console.log(`export OS_PROJECT_ROOT=${quote(projectRoot)}`);
console.log(`export OS_ARTIFACT_PATH=${quote(artifactPath)}`);
console.log(`export OS_BUILD_COMMAND=${quote(buildCommand)}`);
console.log(`export OS_TARGET_DIR=${quote(targetDir)}`);
console.log(`export OS_RELEASE_DIR=${quote(releaseDir)}`);
console.log(`export OS_SSH_USER=${quote(sshUser)}`);
console.log(`export OS_BOOTSTRAP_ADMIN_USER=${quote(adminUser)}`);
console.log(`export OS_BOOTSTRAP_ADMIN_PASSWORD=${quote(adminPassword)}`);
console.log(`export OS_ROOT_PASSWORD=${quote(rootPassword)}`);
console.log(`export OS_ENABLE_ROOT_LOGIN=${quote(enableRootLogin ? 'true' : 'false')}`);
console.log(`export OS_ENSURE_NGINX_DEV_MODE=${quote(ensureNginxDevMode ? 'true' : 'false')}`);
console.log(`export OS_SERVERS=${quote(servers.join('\n'))}`);
NODE
}

config_exports="$(load_config)" || exit 1
eval "$config_exports"

servers=()
while IFS= read -r server; do
  if [[ -n "$server" ]]; then
    servers+=("$server")
  fi
done <<< "$OS_SERVERS"

source_dir="$OS_PROJECT_ROOT/$OS_ARTIFACT_PATH"
temp_archive=""
local_release_signature=""

print_summary() {
  echo "OS deploy summary"
  echo "  business: $business"
  echo "  channel: $channel"
  echo "  projectRoot: $OS_PROJECT_ROOT"
  echo "  sourceDir: $source_dir"
  echo "  artifactPath: $OS_ARTIFACT_PATH"
  echo "  buildCommand: $OS_BUILD_COMMAND"
  echo "  targetDir: $OS_TARGET_DIR"
  echo "  releaseDir: $OS_RELEASE_DIR"
  echo "  sshUser: $OS_SSH_USER"
  echo "  bootstrapAdminUser: ${OS_BOOTSTRAP_ADMIN_USER:-<none>}"
  echo "  servers (${#servers[@]}):"
  for server in "${servers[@]}"; do
    echo "    - $server"
  done
}

print_summary

if [[ "$dry_run" -eq 1 ]]; then
  echo "Dry run – no build or deploy executed."
  exit 0
fi

run_build() {
  if [[ -n "${OS_BUILD_STEP:-}" ]]; then
    bash -lc "$OS_BUILD_STEP"
    return
  fi

  (
    cd "$OS_PROJECT_ROOT"
    bash -lc "$OS_BUILD_COMMAND"
  )
}

run_server_hook() {
  local hook="$1"
  local server="$2"
  if [[ -z "$hook" ]]; then
    return 1
  fi

  SERVER="$server" BUSINESS="$business" CHANNEL="$channel" bash -lc "$hook"
}

run_build

if [[ ! -d "$OS_PROJECT_ROOT" ]]; then
  echo "Project root does not exist: $OS_PROJECT_ROOT" >&2
  exit 1
fi

if [[ ! -d "$source_dir" ]]; then
  echo "Build artifact directory not found: $source_dir" >&2
  exit 1
fi

if [[ ! -f "$source_dir/index.html" ]]; then
  echo "Build artifact entrypoint not found: $source_dir/index.html" >&2
  exit 1
fi

local_release_signature="$(cksum "$source_dir/index.html" | awk '{print $1 ":" $2}')"

ensure_archive() {
  if [[ -n "${OS_DEPLOY_COMMAND:-}" ]]; then
    return
  fi

  if [[ -n "$temp_archive" && -f "$temp_archive" ]]; then
    return
  fi

  temp_archive="/tmp/os-${channel}-dist-$(date +%s).tar.gz"
  (
    cd "$(dirname "$source_dir")"
    tar --no-xattrs -czf "$temp_archive" "$(basename "$source_dir")"
  )
}

cleanup() {
  if [[ -n "$temp_archive" ]]; then
    rm -f "$temp_archive"
  fi
}

trap cleanup EXIT

in_fail_list() {
  local target="$1"
  local list="${OS_FAIL_SERVERS:-}"
  if [[ -z "$list" ]]; then
    return 1
  fi
  local -a entries=()
  IFS=',' read -ra entries <<< "$list"
  for entry in "${entries[@]}"; do
    if [[ "$entry" == "$target" ]]; then
      return 0
    fi
  done
  return 1
}

run_ssh_command() {
  local user="$1"
  local password="$2"
  local server="$3"
  local command="$4"

  if [[ -n "$password" ]]; then
    sshpass -p "$password" ssh -o StrictHostKeyChecking=no -o ConnectTimeout="${OS_SSH_CONNECT_TIMEOUT:-5}" "$user@$server" "$command"
    return
  fi

  ssh -o StrictHostKeyChecking=no -o ConnectTimeout="${OS_SSH_CONNECT_TIMEOUT:-5}" "$user@$server" "$command"
}

run_scp_command() {
  local password="$1"
  local source="$2"
  local destination="$3"

  if [[ -n "$password" ]]; then
    sshpass -p "$password" scp -o StrictHostKeyChecking=no -o ConnectTimeout="${OS_SSH_CONNECT_TIMEOUT:-5}" "$source" "$destination"
    return
  fi

  scp -o StrictHostKeyChecking=no -o ConnectTimeout="${OS_SSH_CONNECT_TIMEOUT:-5}" "$source" "$destination"
}

run_root_command() {
  local server="$1"
  local command="$2"

  if [[ -z "${OS_ROOT_PASSWORD:-}" ]]; then
    return 1
  fi

  run_ssh_command "$OS_SSH_USER" "$OS_ROOT_PASSWORD" "$server" "$command"
}

preflight_server() {
  local server="$1"
  if run_server_hook "${OS_PREFLIGHT_COMMAND:-}" "$server"; then
    return 0
  elif [[ -n "${OS_PREFLIGHT_COMMAND:-}" ]]; then
    return 1
  fi

  ssh-keygen -R "$server" >/dev/null 2>&1 || true

  if run_root_command "$server" "echo preflight-ok" >/dev/null; then
    return 0
  fi

  if [[ -n "${OS_BOOTSTRAP_ADMIN_USER:-}" && -n "${OS_BOOTSTRAP_ADMIN_PASSWORD:-}" ]]; then
    run_ssh_command "$OS_BOOTSTRAP_ADMIN_USER" "$OS_BOOTSTRAP_ADMIN_PASSWORD" "$server" "echo preflight-ok" >/dev/null
    return $?
  fi

  return 1
}

bootstrap_server() {
  local server="$1"
  if run_server_hook "${OS_BOOTSTRAP_COMMAND:-}" "$server"; then
    return 0
  elif [[ -n "${OS_BOOTSTRAP_COMMAND:-}" ]]; then
    return 1
  fi

  if [[ -z "${OS_BOOTSTRAP_ADMIN_USER:-}" || -z "${OS_BOOTSTRAP_ADMIN_PASSWORD:-}" || -z "${OS_ROOT_PASSWORD:-}" ]]; then
    return 0
  fi

  if run_root_command "$server" "echo root login successful" >/dev/null; then
    return 0
  fi

  if ! run_ssh_command "$OS_BOOTSTRAP_ADMIN_USER" "$OS_BOOTSTRAP_ADMIN_PASSWORD" "$server" "echo '$OS_BOOTSTRAP_ADMIN_PASSWORD' | sudo -S bash -lc 'echo \"root:$OS_ROOT_PASSWORD\" | chpasswd'"; then
    return 1
  fi

  if [[ "${OS_ENSURE_NGINX_DEV_MODE:-false}" == "true" ]]; then
    if ! run_ssh_command "$OS_BOOTSTRAP_ADMIN_USER" "$OS_BOOTSTRAP_ADMIN_PASSWORD" "$server" "echo '$OS_BOOTSTRAP_ADMIN_PASSWORD' | sudo -S bash -lc '
      if ! grep -q \"NGXMODE=dev\" /etc/systemd/system/trim_nginx.service; then
        sed -i \"/\\[Service\\]/a Environment='\''NGXMODE=dev'\''\" /etc/systemd/system/trim_nginx.service
      fi
      systemctl daemon-reload
      systemctl restart trim_nginx.service
    '"; then
      return 1
    fi
  fi

  if [[ "${OS_ENABLE_ROOT_LOGIN:-false}" == "true" ]]; then
    if ! run_ssh_command "$OS_BOOTSTRAP_ADMIN_USER" "$OS_BOOTSTRAP_ADMIN_PASSWORD" "$server" "echo '$OS_BOOTSTRAP_ADMIN_PASSWORD' | sudo -S bash -lc '
      cp /etc/ssh/sshd_config /etc/ssh/sshd_config.bak
      sed -i \"s/.*PasswordAuthentication.*/PasswordAuthentication yes/g\" /etc/ssh/sshd_config
      sed -i \"s/.*PermitRootLogin.*/PermitRootLogin yes/g\" /etc/ssh/sshd_config
      if ! grep -q \"^PasswordAuthentication\" /etc/ssh/sshd_config; then
        echo \"PasswordAuthentication yes\" >> /etc/ssh/sshd_config
      fi
      if ! grep -q \"^PermitRootLogin\" /etc/ssh/sshd_config; then
        echo \"PermitRootLogin yes\" >> /etc/ssh/sshd_config
      fi
      systemctl restart sshd.service || systemctl restart ssh.service
    '"; then
      return 1
    fi
  fi

  sleep 2
  if ! run_ssh_command "$OS_SSH_USER" "$OS_ROOT_PASSWORD" "$server" "echo root login successful" >/dev/null; then
    return 1
  fi

  return 0
}

deploy_server() {
  local server="$1"
  if run_server_hook "${OS_DEPLOY_COMMAND:-}" "$server"; then
    return 0
  elif [[ -n "${OS_DEPLOY_COMMAND:-}" ]]; then
    return 1
  fi

  if ! ensure_archive; then
    return 1
  fi

  local remote_archive="/tmp/$(basename "$temp_archive")"
  local artifact_name
  artifact_name="$(basename "$source_dir")"

  if ! run_scp_command "${OS_ROOT_PASSWORD:-}" "$temp_archive" "$OS_SSH_USER@$server:$remote_archive"; then
    return 1
  fi

  if ! run_ssh_command "$OS_SSH_USER" "${OS_ROOT_PASSWORD:-}" "$server" "mkdir -p '$OS_TARGET_DIR' '$OS_RELEASE_DIR' && cd '$OS_TARGET_DIR' && rm -rf '$artifact_name' && tar --warning=no-unknown-keyword -xzf '$remote_archive' && cp -R '$artifact_name/.' '$OS_RELEASE_DIR' && rm -rf '$artifact_name' '$remote_archive'"; then
    return 1
  fi

  return 0
}

verify_server() {
  local server="$1"
  if run_server_hook "${OS_VERIFY_COMMAND:-}" "$server"; then
    return 0
  elif [[ -n "${OS_VERIFY_COMMAND:-}" ]]; then
    return 1
  fi

  local remote_signature
  if ! remote_signature="$(run_ssh_command "$OS_SSH_USER" "${OS_ROOT_PASSWORD:-}" "$server" "cksum '$OS_RELEASE_DIR/index.html' | awk '{print \$1 \":\" \$2}'")"; then
    return 1
  fi

  if [[ "$remote_signature" != "$local_release_signature" ]]; then
    return 1
  fi

  return 0
}

success_servers=()
declare -a failed_entries

for server in "${servers[@]}"; do
  if in_fail_list "$server"; then
    stage="${OS_FAIL_STAGE:-deploy}"
    failed_entries+=("$server|$stage|forced failure")
    continue
  fi

  if ! preflight_server "$server"; then
    failed_entries+=("$server|preflight|command failed")
    continue
  fi

  if ! bootstrap_server "$server"; then
    failed_entries+=("$server|bootstrap|command failed")
    continue
  fi

  if ! deploy_server "$server"; then
    failed_entries+=("$server|deploy|command failed")
    continue
  fi

  if ! verify_server "$server"; then
    failed_entries+=("$server|verify|release signature mismatch")
    continue
  fi

  success_servers+=("$server")
done

echo "Deployment finished"
echo "  successfully deployed servers: ${#success_servers[@]}"
if [[ ${#failed_entries[@]} -gt 0 ]]; then
  echo "  failures: ${#failed_entries[@]}"
  for entry in "${failed_entries[@]}"; do
    IFS='|' read -r srv stage reason <<< "$entry"
    echo "    - $srv ($stage): $reason"
  done
  exit 1
fi

exit 0
