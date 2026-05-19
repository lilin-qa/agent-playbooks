---
name: cpq-media-bugfix
description: Use when handling a media business Bug that may require ZenTao lookup, code fix verification, channel deployment, or Bug resolve.
---

# CPQ Media Bugfix

## Overview

Use this skill to run the `media` Bug 修复闭环 against the local `agent-playbooks` repo without inventing a parallel workflow.

For this skill, the normal closeout path is the local queue workflow. A Bug is expected to be queued after verification, then moved through batch deploy and batch resolve. Do not treat direct single-Bug deploy / resolve as the default path for this skill.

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
3. `<repo-root>/playbooks/media/bugfix/queue-workflow.md`
4. `<repo-root>/configs/zentao.local.json`
5. `<repo-root>/configs/media/index.json`
6. `<repo-root>/configs/media/deploy.json`（仅用于 queue 预演和兼容判断，实际发布配置在 media 仓库）
7. `<repo-root>/configs/media/businesses.json`
8. `<repo-root>/configs/media/auth.local.json`
9. `<repo-root>/configs/media/bug-resolution.json`

If the task involves ZenTao API details, also load the global `zentao-api` skill before executing requests.

If the task touches deployment details or bug回转规则, also read:

- `<repo-root>/playbooks/media/README.md`
- `<repo-root>/playbooks/media/deploy/overview.md`
- `<repo-root>/playbooks/media/bugfix/resolve-and-deploy.md`

## Required Script Reuse

Prefer existing scripts over handwritten replacements:

- `platforms/zentao/scripts/get-token.sh`
- `platforms/zentao/scripts/get-bug.sh`
- `platforms/zentao/scripts/get-testcase.sh` —— 当 Bug 引用了 ZenTao 用例 ID（例如 `caseID`、关联用例、复现步骤指向某条 case），用 `--case <id>` 拉取用例 `precondition` 和 `steps` 作为复现依据；与 Bug 无关时不要调用
- `platforms/zentao/scripts/get-testtask-cases.sh` —— 当 Bug 引用 ZenTao 测试单（testtask）而不是单条 case 时，用 `--task <id>` 拉测试单元数据；加 `--with-steps` 同时把测试单内每条用例的完整 `precondition` 和 `steps` 内嵌到 `testcases[].caseDetail`，避免循环单独调 `get-testcase.sh`。如果只关心 case ID 清单（不需要步骤），省略 `--with-steps`
- `platforms/zentao/scripts/resolve-bug.sh`
- `playbooks/media/bugfix/scripts/queue-bug.sh`
- `playbooks/media/bugfix/scripts/list-queue.sh`
- `playbooks/media/bugfix/scripts/deploy-queue.sh`
- `playbooks/media/bugfix/scripts/resolve-queue.sh`
- `playbooks/media/deploy/scripts/deploy.sh`

Do not reimplement these flows unless the existing script is clearly missing a required capability.

Media deploy is owned by `/Users/chengpeiquan/Documents/projects/trim-inc/media`. The playbooks deploy scripts are compatibility wrappers that call that repo's `deploy:mc` / `deploy:mc:<channel>` package scripts.

Do not use `playbooks/media/bugfix/scripts/resolve-and-deploy.sh` as the normal path for this skill. It is a low-level manual fallback, not the everyday workflow for `cpq-media-bugfix`.

## Workflow

1. Read the required files and extract the Bug ID, any clear business scope hint, and success criteria. Treat decorative title prefixes such as `【国际化】` as noise. Do not use bracketed prefixes as deployment-channel evidence.
2. Load the global `zentao-api` skill, then prepare ZenTao auth by reusing `platforms/zentao/scripts/get-token.sh`.
3. Query the Bug and summarize the key fields: title, type, status, openedBy, assignedTo.
4. If the Bug involves UI copy or a design-vs-implementation wording mismatch, inspect whether the shipped copy comes from a `locales/` directory. If an existing i18n translation already exists there, treat it as the reviewed product copy and do not replace it with wording from the design file during Bugfix. Keep the locale text unchanged, fix the Bug without overwriting the reviewed translation, and record that the design draft must be corrected in follow-up.
5. Move to the business source repo and implement the fix there.
6. If `configs/media/businesses.json` defines `items[].scopeRoots` and the current Bug can be tied to one of those business scopes, start code search and inspection from that scope before expanding to the full repo.
7. If multiple business scopes are configured and the current Bug is still ambiguous, ask the human to choose from the ordered `items[]` list in `configs/media/businesses.json` if narrowing the search space would materially help.
8. Run concrete verification in the business repo. **REQUIRED SUB-SKILL:** Use `superpowers:verification-before-completion` before claiming the fix works.
9. Queue the Bug with `playbooks/media/bugfix/scripts/queue-bug.sh`, including fix summary, verification commands, verification results, and a Chinese resolve comment draft.
10. Stop and present a deploy approval summary based on the queue state.
11. Only after explicit human confirmation, deploy with `playbooks/media/bugfix/scripts/deploy-queue.sh`. If the human did not explicitly restrict the channel, keep the queue workflow default and let it deploy every configured channel that has servers. For `media`, that is the normal dual-channel closeout when both `mainland` and `international` are configured.
12. Verify after deployment.
13. Stop and present a resolve approval summary based on the queue state.
14. Only after explicit human confirmation, resolve with `playbooks/media/bugfix/scripts/resolve-queue.sh`.

## Approval Gates

### Gate 1: Before Deploy

Before any deploy command, stop and report:

- Bug summary
- Fix summary
- Exact verification commands already run
- Verification results
- Queue status and queued Bug list
- Known risks or gaps

Wait for explicit human approval. No approval means no deploy.

For `media`, a partial channel success is not a complete deploy. If any required channel fails, keep the queue items in `ready` state and stop before resolve.

### Gate 2: Before Resolve

Before resolving the Bug in ZenTao, stop and report:

- Deployment target and status
- Post-deploy verification commands
- Post-deploy verification results
- Chinese resolve comment draft
- Queue status and pending resolve Bug list
- Remaining risks

Wait for explicit human approval. No approval means no resolve.

## Non-Negotiable Rules

- Do not treat “code changed” as proof the Bug is fixed.
- Do not treat “deploy succeeded” as proof the Bug can be resolved.
- Do not treat a single successful `media` channel as proof the Bug completed deployment when the default queue run was expected to cover both `mainland` and `international`.
- Do not hide missing verification behind confident language.
- Do not skip the human approval gates, even if the user seems to be in a hurry.
- Do not skip the queue when using this skill. Verified Bugs must enter the local queue before deploy / resolve.
- Do not write the ZenTao `resolve` comment in English. Explanatory wording must be Chinese, while technical terms may stay in English.
- If deployment happened, do not write only `mainland` / `international` in the ZenTao `resolve` comment. Write the exact machine list that received the deployment.
- When describing deployment targets in the ZenTao `resolve` comment, do not use “服务器”. Use “机” or “设备”.
- If a command fails or validation is incomplete, stop and report the actual state.
- Media deploy remains channel-based even if `businesses.json` is configured; do not invent a `--business` deploy parameter.
- If the human did not explicitly restrict channels, `media` queue deploy defaults to all configured channels with servers. When both `mainland` and `international` are configured, both must succeed before the Bug can move to resolve.
- Do not treat title decorations such as `【国际化】` or `【影视】` as valid evidence for choosing deployment channels.
- Do not bypass the queue by directly calling `deploy.sh` or `resolve-bug.sh` as the normal closeout path for this skill.
- If reviewed i18n copy already exists under a `locales/` directory, do not overwrite it with wording from the design draft during Bugfix. The shipped locale copy is authoritative for this workflow.
- If the design draft and reviewed locale copy disagree, fix the Bug without changing the reviewed translation and explicitly push the wording correction back to design. Do not smuggle locale copy changes into a Bugfix closeout.
- Do not push page-specific presentation logic into shared formatters, utilities, or hooks unless you can justify that the behavior is correct for every caller.
- Do not expand shared-module responsibilities just to land a quick fix; prefer the narrowest low-coupling change near the affected UI or rendering boundary.
- If the user raises coupling or layering concerns, restate the revised implementation approach before continuing.
