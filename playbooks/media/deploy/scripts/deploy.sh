#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd -- "$SCRIPT_DIR/../../../.." && pwd)}"
CONFIG_DIR="${MEDIA_CONFIG_DIR:-$ROOT_DIR/configs/media}"
PRINT_EXPORTS_SCRIPT="${MEDIA_PRINT_SHELL_EXPORTS_SCRIPT:-$ROOT_DIR/platforms/config/scripts/print-shell-exports.js}"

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

if [[ ! -d "$CONFIG_DIR" ]]; then
  echo "Missing config directory: $CONFIG_DIR" >&2
  exit 1
fi

load_config() {
  node "$PRINT_EXPORTS_SCRIPT" \
    --project media \
    --config-dir "$CONFIG_DIR" \
    --mode deploy \
    --channel "$channel"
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
