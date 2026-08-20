---
name: jenkins-seek-build-runner
description: Use when Codex needs to trigger daily Jenkins builds for Seek frontend and backend jobs, especially requests like "打包 seek 前后端", "前端 origin/dev，后端 origin/v3", "只打前端", or "只打后端". Prefer the repository script for fast Jenkins API execution, and use the browser only for login or troubleshooting.
---

# Jenkins Seek Build Runner

Trigger Seek Jenkins builds with minimal, auditable steps.

## Required Context

Read:

1. `configs/jenkins-seek-build.local.json` if it exists.
2. `configs/examples/jenkins-seek-build.example.json` for defaults or missing fields.

Do not write Jenkins passwords, API tokens, cookies, or crumb values to files. Prefer reading credentials from environment variables:

```bash
JENKINS_USERNAME=... JENKINS_PASSWORD=... node platforms/jenkins/scripts/build-seek.js --frontend-branch origin/dev --backend-branch origin/v3
```

## Fast Script Workflow

Prefer the repository script:

```bash
node platforms/jenkins/scripts/build-seek.js --frontend-branch origin/dev --backend-branch origin/v3
```

Common options:

- `--frontend-only`
- `--backend-only`
- `--skip-frontend`
- `--skip-backend`
- `--pkgmode <value>`
- `--build-tag <Mainland|International>`
- `--arch <x86|arm>`
- `--frontendpkg <value>`
- `--sharefrontendpkg <value>`
- `--wait` to wait for final build result
- `--dry-run` to preview without triggering

The script uses Jenkins `buildWithParameters` plus crumb authentication, records `summary.json` and `action-log.jsonl`, and is faster than browser automation.

## Jobs

Default jobs:

- Frontend: `seek-web`
- Backend: `trim-seek`

Default order for "前后端" is:

1. Frontend `seek-web`
2. Backend `trim-seek`

## Inputs

Parse user requests for:

- frontend branch: examples `origin/dev`, `origin/main`, `origin/feat/watermark`
- backend branch: examples `origin/v3`, `origin/main`
- scope:
  - `frontend-only` when user says only frontend / 只打前端
  - `backend-only` when user says only backend / 只打后端
  - both when user says 前后端 or gives both branches
- backend package fields:
  - `pkgmode`
  - `buildTag` (default `Mainland`)
  - `ARCH` (default `x86`)
  - `frontendpkg`
  - `sharefrontendpkg`

If a value is omitted, use local config defaults. If still missing, keep the Jenkins default and state that in the final result.

## Browser Fallback Policy

Use a visible external browser only when the fast script is blocked by login, missing permissions, unexpected Jenkins parameter behavior, or when the user explicitly asks to watch the process.

If Jenkins shows a login page:

1. Stop automation.
2. Ask the user to login in the opened browser.
3. Continue only after login is complete.

## Artifacts

Write local run artifacts under:

```text
.state/jenkins-seek-build/<timestamp>/
  summary.json
  action-log.jsonl
```

`summary.json` should include:

- execution scope
- frontend job, branch, trigger status, build number, URL, and status
- backend job, branch, package fields, trigger status, build number, URL, and status
- sensitive-data check

## Result Reporting

Keep the final response short:

- frontend triggered or skipped
- backend triggered or skipped
- selected parameters
- build number / current result
- artifact path

If a build cannot be triggered, state the exact blocker: missing credentials, permission denied, missing crumb, missing job, or Jenkins API error.

## Safety

- Do not trigger backend before frontend in a both-build run unless the user explicitly requests that order.
- Do not retry trigger requests repeatedly; one trigger per job unless verification proves it did not submit.
- Do not write credentials to repo files.
