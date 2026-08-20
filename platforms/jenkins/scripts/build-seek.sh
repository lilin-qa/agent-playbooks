#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd -- "$SCRIPT_DIR/../../.." && pwd)"
NODE_SCRIPT="$SCRIPT_DIR/build-seek.js"

frontend_branch="origin/dev"
backend_branch="origin/v3"
scope="both"
wait_mode=1
extra_args=()

usage() {
  cat >&2 <<'EOF'
Usage: bash platforms/jenkins/scripts/build-seek.sh [options]

Defaults:
  frontend branch: origin/dev
  backend branch:  origin/v3
  wait result:      yes

Options:
  --frontend <branch>       Frontend branch, for example origin/dev
  --backend <branch>        Backend branch, for example origin/v3
  --frontend-only           Build only seek-web
  --backend-only            Build only trim-seek
  --no-wait                 Trigger builds and return after build numbers are created
  --wait                    Wait until builds finish, default
  --dry-run                 Preview without triggering Jenkins
  --pkgmode <value>         Backend pkgmode
  --frontendpkg <file>      Backend frontend package
  --sharefrontendpkg <file> Backend share frontend package
  -h, --help                Show this help

Credentials:
  Prefer environment variables:
    JENKINS_USERNAME=admin JENKINS_PASSWORD=****** bash platforms/jenkins/scripts/build-seek.sh

  If not provided, this script prompts for them. The password is not written to files.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --frontend)
      frontend_branch="${2:-}"
      shift 2
      ;;
    --backend)
      backend_branch="${2:-}"
      shift 2
      ;;
    --frontend-only)
      scope="frontend"
      shift
      ;;
    --backend-only)
      scope="backend"
      shift
      ;;
    --no-wait)
      wait_mode=0
      shift
      ;;
    --wait)
      wait_mode=1
      shift
      ;;
    --dry-run|--pkgmode|--frontendpkg|--sharefrontendpkg)
      if [[ "$1" == "--dry-run" ]]; then
        extra_args+=("$1")
        shift
      else
        if [[ -z "${2:-}" ]]; then
          echo "Missing value for $1" >&2
          usage
          exit 1
        fi
        extra_args+=("$1" "$2")
        shift 2
      fi
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage
      exit 1
      ;;
  esac
done

if [[ -z "$frontend_branch" || -z "$backend_branch" ]]; then
  echo "Frontend and backend branches cannot be empty." >&2
  exit 1
fi

jenkins_username="${JENKINS_USERNAME:-}"
jenkins_password="${JENKINS_PASSWORD:-}"

if [[ -z "$jenkins_username" ]]; then
  read -r -p "Jenkins username [admin]: " jenkins_username
  jenkins_username="${jenkins_username:-admin}"
fi

if [[ -z "$jenkins_password" ]]; then
  read -r -s -p "Jenkins password: " jenkins_password
  echo
fi

if [[ -z "$jenkins_password" ]]; then
  echo "Jenkins password cannot be empty." >&2
  exit 1
fi

cmd=(node "$NODE_SCRIPT")

case "$scope" in
  both)
    cmd+=(--frontend-branch "$frontend_branch" --backend-branch "$backend_branch")
    ;;
  frontend)
    cmd+=(--frontend-only --frontend-branch "$frontend_branch")
    ;;
  backend)
    cmd+=(--backend-only --backend-branch "$backend_branch")
    ;;
esac

if [[ "$wait_mode" -eq 1 ]]; then
  cmd+=(--wait)
fi

cmd+=("${extra_args[@]}")

cd "$ROOT_DIR"
JENKINS_USERNAME="$jenkins_username" JENKINS_PASSWORD="$jenkins_password" "${cmd[@]}"
