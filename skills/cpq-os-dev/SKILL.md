---
name: cpq-os-dev
description: Use when developing or refactoring an os business in the trim-dev repo with guidance from the local agent-playbooks config, especially to locate the right business scope, reuse existing business-local configs and utils, and prefer shared package entrypoints before reimplementing generic helpers.
---

# CPQ OS Dev

## Overview

Use this skill when the task is normal `os` feature development, refactoring, or code inspection in the `trim-dev` repo and the Agent needs your personal playbook config to understand where the business code and reusable pieces live.

This skill is for development work, not the ZenTao Bug closeout flow. If the task includes Bug status sync, queue deploy, archive output, or ZenTao resolve, switch to `$cpq-os-bugfix`.

## Repo Roots

Personal playbook repo:

`/Users/chengpeiquan/.agent-playbooks`

The actual `os` source repo should be read from:

`/Users/chengpeiquan/.agent-playbooks/configs/os/index.json`

Do not assume the current working directory is already the `trim-dev` repo. Read the config first.

## Required Reads

Read these files before taking action:

1. `/Users/chengpeiquan/.agent-playbooks/configs/os/index.json`
2. `/Users/chengpeiquan/.agent-playbooks/configs/os/businesses.json`

Read these files when relevant:

- `/Users/chengpeiquan/.agent-playbooks/playbooks/os/deploy/overview.md`
  Use when the task needs local build or deploy command context.
- `/Users/chengpeiquan/.agent-playbooks/playbooks/os/bugfix/resolve-and-deploy.md`
  Use when the task started as dev work but the human is really asking for bugfix closeout behavior.

## Workflow

1. Read `configs/os/index.json` and extract `workspace.root` and `workspace.artifactPath`.
2. Read `configs/os/businesses.json`.
3. Identify the target business by stable `key`.
4. If the business is missing or ambiguous, stop and ask the human to choose from the ordered `items[]` list instead of guessing.
5. Move to `workspace.root` before searching the codebase.
6. Start code search from `items[].scopeRoots`.
7. If `items[].knowledge.configs` is present, inspect those paths before adding new business-local config or constants.
8. If `items[].knowledge.utils` is present, inspect those paths before adding new helper, hook, service, or util files.
9. If `sharedKnowledge.sharedImports` is present, inspect those shared package entrypoints before reimplementing generic helpers in the business repo.
10. Prefer the narrowest change near the affected business boundary. Do not expand shared-module responsibilities without a clear cross-caller justification.
11. Run concrete verification in the source repo before claiming the work is correct.

## OS-Specific Notes

- `scopeRoots` narrows where to start reading business code. It is not a deploy control.
- `knowledge.configs` and `knowledge.utils` are business-local reuse hints. Treat them as "check here before writing new code."
- `sharedKnowledge.sharedImports` is the cross-business shared package hint list. Read module types and comments there before recreating generic helpers.
- The `agent-playbooks` repo is personal guidance only. Do not try to add personal Agent rules into the public `trim-dev` repo unless the human explicitly asks.
- If the task becomes a deploy / queue / ZenTao workflow, switch to `$cpq-os-bugfix` instead of improvising.

## Non-Negotiable Rules

- Do not guess the business when the prompt is ambiguous.
- Do not write a new util, hook, config, or helper until you have checked the configured reuse paths.
- Do not recreate generic helpers that already exist behind configured shared package entrypoints.
- Do not push page-specific presentation logic into shared modules unless the behavior is correct for every caller.
- Do not treat local code edits as proof the work is complete; run verification in the source repo first.
