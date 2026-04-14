#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_SCRIPT="${MEDIA_DEPLOY_ALL_CHANNELS_DEPLOY_SCRIPT:-$SCRIPT_DIR/deploy.sh}"

bash "$DEPLOY_SCRIPT" --channel mainland
bash "$DEPLOY_SCRIPT" --channel international
