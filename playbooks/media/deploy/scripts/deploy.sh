#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MEDIA_REPO_ROOT="${MEDIA_REPO_ROOT:-/Users/chengpeiquan/Documents/projects/trim-inc/media}"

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

case "$channel" in
  mainland|international)
    ;;
  *)
    echo "Invalid channel: $channel" >&2
    echo "Usage: $0 --channel <mainland|international> [--dry-run]" >&2
    exit 1
    ;;
esac

if [[ ! -d "$MEDIA_REPO_ROOT" ]]; then
  echo "Missing media repo: $MEDIA_REPO_ROOT" >&2
  exit 1
fi

if [[ "$dry_run" -eq 1 ]]; then
  pnpm --dir "$MEDIA_REPO_ROOT" "deploy:mc:$channel" --dry-run
else
  pnpm --dir "$MEDIA_REPO_ROOT" "deploy:mc:$channel"
fi
