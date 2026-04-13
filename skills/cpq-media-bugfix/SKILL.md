---
name: cpq-media-bugfix
description: Use when handling a media business Bug through the local agent-playbooks repo, especially when the task spans ZenTao lookup, code fix verification, channel deployment, and Bug resolve. Use to force the agent to read the repo playbook, reuse existing scripts, and stop for human approval before deployment and before resolving the Bug.
---

# CPQ Media Bugfix

## Overview

Use this skill to run the `media` Bug 修复闭环 against the local `agent-playbooks` repo without inventing a parallel workflow.

Treat deploy and ZenTao resolve as sensitive operations. You MUST stop for human confirmation before each one.

When the task involves any ZenTao read/write action, you MUST also use the global `zentao-api` skill. Do not rely on this repo's playbook alone for API version, auth, endpoint selection, or write-operation rules.

For `https://zentao.teiron-inc.cn`, default to the v1 API unless the user explicitly asks to retry another version.

When describing raw ZenTao endpoints in this workflow, treat `<id>` as a placeholder that must be replaced with the real numeric Bug ID. Do not handwrite literal paths such as `/bugs/id/resolve`.

## Repo Root

Locate the repo root that contains these paths:

- `platforms/zentao/`
- `playbooks/media/`
- `configs/`

In this environment the repo root is:

`/Users/chengpeiquan/.agent-playbooks`

## Required Reads

Read these files before taking action:

1. `<repo-root>/platforms/zentao/references/overview.md`
2. `<repo-root>/platforms/zentao/references/resolve-comment-guidelines.md`
3. `<repo-root>/playbooks/media/bugfix/resolve-and-deploy.md`
4. `<repo-root>/configs/zentao.local.json`
5. `<repo-root>/configs/media.local.json`

If the task involves ZenTao API details, also load the global `zentao-api` skill before executing requests.

If the task touches deployment details or bug回转规则, also read:

- `<repo-root>/playbooks/media/README.md`
- `<repo-root>/playbooks/media/deploy/overview.md`

## Required Script Reuse

Prefer existing scripts over handwritten replacements:

- `platforms/zentao/scripts/get-token.sh`
- `platforms/zentao/scripts/get-bug.sh`
- `platforms/zentao/scripts/resolve-bug.sh`
- `playbooks/media/deploy/scripts/deploy.sh`

Do not reimplement these flows unless the existing script is clearly missing a required capability.

Do not run `playbooks/media/bugfix/scripts/resolve-and-deploy.sh` end-to-end when approval gates are required, because it can combine deploy and resolve in one flow without stopping at both human confirmation points.

## Workflow

1. Read the required files and extract the Bug ID, target channel, any clear business scope hint, and success criteria.
2. Load the global `zentao-api` skill, then prepare ZenTao auth by reusing `platforms/zentao/scripts/get-token.sh`.
3. Query the Bug and summarize the key fields: title, type, status, openedBy, assignedTo.
4. Move to the business source repo and implement the fix there.
5. If `configs/media.local.json` defines `businesses.<key>.scopeRoots` and the current Bug can be tied to one of those business scopes, start code search and inspection from that scope before expanding to the full repo.
6. If multiple business scopes are configured and the current Bug is still ambiguous, ask the human to choose from the ordered `businessOptions` list if narrowing the search space would materially help.
7. Run concrete verification in the business repo. **REQUIRED SUB-SKILL:** Use `superpowers:verification-before-completion` before claiming the fix works.
8. Stop and present a deploy approval summary.
9. Only after explicit human confirmation, deploy with `playbooks/media/deploy/scripts/deploy.sh --channel <channel>`.
10. Verify after deployment.
11. Stop and present a resolve approval summary.
12. Only after explicit human confirmation, resolve the Bug with `platforms/zentao/scripts/resolve-bug.sh` or an equivalent explicit resolve step.

## Approval Gates

### Gate 1: Before Deploy

Before any deploy command, stop and report:

- Bug summary
- Fix summary
- Exact verification commands already run
- Verification results
- Known risks or gaps

Wait for explicit human approval. No approval means no deploy.

### Gate 2: Before Resolve

Before resolving the Bug in ZenTao, stop and report:

- Deployment target and status
- Post-deploy verification commands
- Post-deploy verification results
- Chinese resolve comment draft
- Remaining risks

Wait for explicit human approval. No approval means no resolve.

## Non-Negotiable Rules

- Do not treat “code changed” as proof the Bug is fixed.
- Do not treat “deploy succeeded” as proof the Bug can be resolved.
- Do not hide missing verification behind confident language.
- Do not skip the human approval gates, even if the user seems to be in a hurry.
- Do not write the ZenTao `resolve` comment in English. Explanatory wording must be Chinese, while technical terms may stay in English.
- If deployment happened, do not write only `mainland` / `international` in the ZenTao `resolve` comment. Write the exact machine list that received the deployment.
- When describing deployment targets in the ZenTao `resolve` comment, do not use “服务器”. Use “机” or “设备”.
- If a command fails or validation is incomplete, stop and report the actual state.
- Media deploy remains channel-based even if `businessOptions` or `businesses` are configured; do not invent a `--business` deploy parameter.
- Do not push page-specific presentation logic into shared formatters, utilities, or hooks unless you can justify that the behavior is correct for every caller.
- Do not expand shared-module responsibilities just to land a quick fix; prefer the narrowest low-coupling change near the affected UI or rendering boundary.
- If the user raises coupling or layering concerns, restate the revised implementation approach before continuing.
