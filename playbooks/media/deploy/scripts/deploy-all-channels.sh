#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MEDIA_REPO_ROOT="${MEDIA_REPO_ROOT:-/Users/chengpeiquan/Documents/projects/trim-inc/media}"

if [[ ! -d "$MEDIA_REPO_ROOT" ]]; then
  echo "Missing media repo: $MEDIA_REPO_ROOT" >&2
  exit 1
fi

pnpm --dir "$MEDIA_REPO_ROOT" deploy:mc
