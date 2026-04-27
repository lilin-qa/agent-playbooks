---
name: cpq-os-bugfix
description: Use when handling an os business Bug through the local agent-playbooks repo, especially when the task spans ZenTao lookup, code fix verification, OS deployment, state archiving, and Bug resolve.
---

# CPQ OS Bugfix

## Overview

Use this skill to run the `os` Bug 修复闭环 against the local `agent-playbooks` repo without inventing a parallel workflow.

For this skill, the normal closeout path is the local queue workflow. A Bug is expected to be queued after verification, then moved through batch deploy and batch resolve. Do not treat direct single-Bug deploy / resolve as the default path for this skill.

For this skill, a Bug is not complete until queue closeout has resolved the Bug, produced the `.state/os/archive/...-resolved.json` record, and removed the Bug from the active OS queue.

Treat deploy and ZenTao resolve as sensitive operations. You MUST stop for human confirmation before each one.

When the task involves any ZenTao read/write action, you MUST also use the global `zentao-api` skill. Do not rely on this repo's playbook alone for API version, auth, endpoint selection, or write-operation rules.

For `https://zentao.teiron-inc.cn`, default to the v1 API unless the user explicitly asks to retry another version.

When describing raw ZenTao endpoints in this workflow, treat `<id>` as a placeholder that must be replaced with the real numeric Bug ID. Do not handwrite literal paths such as `/bugs/id/resolve`.

## Repo Root

Locate the repo root that contains these paths:

- `platforms/zentao/`
- `playbooks/os/`
- `configs/`
- `.state/`

In this environment the repo root is:

`/Users/chengpeiquan/.agent-playbooks`

## Required Reads

Read these files before taking action:

1. `<repo-root>/platforms/zentao/references/overview.md`
2. `<repo-root>/platforms/zentao/references/resolve-comment-guidelines.md`
3. `<repo-root>/playbooks/os/bugfix/queue-workflow.md`
4. `<repo-root>/playbooks/os/bugfix/resolve-and-deploy.md`
5. `<repo-root>/playbooks/os/deploy/overview.md`
6. `<repo-root>/configs/zentao.local.json`
7. `<repo-root>/configs/os/index.json`
8. `<repo-root>/configs/os/deploy.json`
9. `<repo-root>/configs/os/businesses.json`
10. `<repo-root>/configs/os/auth.local.json`
11. `<repo-root>/configs/os/bug-resolution.json`

If the task involves ZenTao API details, also load the global `zentao-api` skill before executing requests.

If the task touches deployment details or archive output, also read:

- `<repo-root>/platforms/state/archive-store.js`

## Required Script Reuse

Prefer existing scripts over handwritten replacements:

- `platforms/zentao/scripts/get-token.sh`
- `platforms/zentao/scripts/get-bug.sh`
- `platforms/zentao/scripts/resolve-bug.sh`
- `playbooks/os/bugfix/scripts/queue-bug.sh`
- `playbooks/os/bugfix/scripts/list-queue.sh`
- `playbooks/os/bugfix/scripts/deploy-queue.sh`
- `playbooks/os/bugfix/scripts/resolve-queue.sh`
- `playbooks/os/deploy/scripts/deploy.sh`
- `playbooks/os/bugfix/scripts/resolve-and-archive.sh`

Do not use the repo-external script at `/Users/chengpeiquan/Documents/documents/trim-inc/shell/os-deploy.sh` as the formal deploy entrypoint. It is migration reference only.

Do not use `playbooks/os/bugfix/scripts/resolve-and-archive.sh` as the normal closeout path for this skill. It is a low-level manual fallback, not the everyday workflow for `cpq-os-bugfix`.

Do not reimplement these flows unless the existing script is clearly missing a required capability.

## Workflow

1. Read the required files and extract the Bug ID, target business, target channel, and success criteria.
2. Load the global `zentao-api` skill, then prepare ZenTao auth by reusing `platforms/zentao/scripts/get-token.sh`.
3. Query the Bug and summarize the key fields: title, type, status, openedBy, assignedTo.
4. If the Bug involves UI copy or a design-vs-implementation wording mismatch, inspect whether the shipped copy comes from a `locales/` directory. If an existing i18n translation already exists there, treat it as the reviewed product copy and do not replace it with wording from the design file during Bugfix. Keep the locale text unchanged, fix the Bug without overwriting the reviewed translation, and record that the design draft must be corrected in follow-up.
5. Move to the business source repo and implement the fix there.
6. If `configs/os/businesses.json` defines `items[].scopeRoots`, start code search and inspection from those directories before expanding to the full repo.
7. If `configs/os/businesses.json` defines `items[].knowledge.configs` or `items[].knowledge.utils`, inspect those paths before adding new business-local configs, helpers, hooks, or services. Prefer reuse over rewriting.
8. If `configs/os/businesses.json` defines `sharedKnowledge.sharedImports`, inspect those shared package entrypoints before reimplementing generic helpers in the business repo.
9. Run concrete verification in the business repo. **REQUIRED SUB-SKILL:** Use `superpowers:verification-before-completion` before claiming the fix works.
10. If the business is missing or ambiguous, stop and ask the human to choose from the ordered business list in `configs/os/businesses.json` instead of guessing.
11. Queue the Bug with `playbooks/os/bugfix/scripts/queue-bug.sh`, including business, channel, fix summary, verification commands, verification results, and a Chinese resolve comment draft.
12. Stop and present a deploy approval summary based on the queue state.
13. Only after explicit human confirmation, deploy with `playbooks/os/bugfix/scripts/deploy-queue.sh`. If the human did not explicitly restrict the channel, keep the queue workflow default and let it batch every queued channel that has target machines.
14. Verify after deployment and record successful servers, failed servers, failure stages, and remaining risks.
15. Stop and present a resolve approval summary based on the queue state.
16. Only after explicit human confirmation, resolve with `playbooks/os/bugfix/scripts/resolve-queue.sh`.

## OS-Specific Notes

- Use `mainland` and `international` as the public channel names to stay aligned with `media`.
- Use the business keys from `configs/os/businesses.json` as the stable internal identifiers. Current user-facing options can be shown as ordered labels from the `items[]` list such as `存储空间`, `自有硬件`, and `OPPO`.
- Shared repo and deploy defaults live under `workspace` in `configs/os/index.json` and `deploy` in `configs/os/deploy.json`; auth and bootstrap credentials live in `configs/os/auth.local.json`.
- QA routing follows the shared bug-resolution preset, while the concrete QA account for each OS business lives in `configs/os/businesses.json` under `items[].qa.account`.
- Business-level deploy config should stay focused on `channels.<channel>.servers`; `scopeRoots` is optional and narrows the initial code-search area for the Agent.
- `knowledge.configs` and `knowledge.utils` are optional business-local reuse hints. Check them before adding new local config, helper, hook, or service files.
- `sharedKnowledge.sharedImports` is an optional list of shared package entrypoints commonly reused across OS businesses. Prefer reading those modules before recreating generic helpers in the business repo.
- `knowledge.*` and `sharedKnowledge.*` are Agent guidance only; they must not affect deploy target discovery, channel selection, or queue semantics.
- `international` builds must explicitly use `VITE_OS_I18N=true`.
- Queue deploy batches by `channel` and deduplicates identical target machines across queued businesses. If `desktop` and `storage-space` both target `192.168.9.80` on `mainland`, that machine should only receive one actual deploy run for that channel.
- SSH / bootstrap / deploy can partially fail per server. Do not hide this. Surface the exact failed servers and failed stages before resolve.
- Partial server failures do not automatically block Bug resolve, but they do change the risk summary that must be shown to the human.
- Every completed Bug must produce an archive entry under `.state/os/archive/YYYY/MM/DD/HHmmss-resolved.json`.
- The archive record must preserve debugging workload, not just the final success state. Include verification commands, deploy command, successful servers, failed servers, and failure reasons.
- `playbooks/os/bugfix/scripts/resolve-queue.sh` uses `resolve-and-archive.sh` under the hood for each queued Bug. Do not describe `resolve-and-archive.sh` as a pre-step before a second separate resolve command.
- A Bug that resolved in ZenTao but did not leave the archive file, or remained in the active OS queue after archive, is still incomplete for this skill.

## Approval Gates

### Gate 1: Before Deploy

Before any deploy command, stop and report:

- Bug summary
- Fix summary
- Target business
- Exact verification commands already run
- Verification results
- Queue status and queued Bug list
- Target channel
- Known risks or gaps

Wait for explicit human approval. No approval means no deploy.

Do not describe deploy as the automatic next step. You must stop after presenting the summary and wait.

### Gate 2: Before Resolve

Before resolving the Bug in ZenTao, stop and report:

- Deployment target and status
- Target business and channel
- Post-deploy verification commands
- Post-deploy verification results
- Successful servers
- Failed servers and failed stages
- Chinese resolve comment draft
- Remaining risks
- Archive payload summary
- Queue status and pending resolve Bug list

Wait for explicit human approval. No approval means no resolve.

Do not describe resolve as the automatic next step. You must stop after presenting the summary and wait.

## Non-Negotiable Rules

- Do not treat “code changed” as proof the Bug is fixed.
- Do not treat “deploy command ran” as proof the Bug can be resolved.
- Do not hide missing verification behind confident language.
- Do not skip the human approval gates, even if the user seems to be in a hurry.
- Do not skip the queue when using this skill. Verified Bugs must enter the local queue before deploy / resolve.
- Do not collapse the flow into “fix -> deploy -> resolve” in one uninterrupted answer. The approval gates are part of the workflow, not optional narration.
- Do not write the ZenTao `resolve` comment in English. Explanatory wording must be Chinese, while technical terms may stay in English.
- Do not skip `.state` archive logging for completed Bugs.
- Do not report an OS Bug as complete until the `.state/os/archive/...-resolved.json` file has been produced and the active OS queue no longer contains the Bug.
- Do not use the repo-external OS deploy script as the final deploy step.
- Do not guess the business when the prompt is ambiguous. Stop and let the human choose from the configured ordered list.
- If deployment happened, do not write only the channel name in the ZenTao `resolve` comment. Write the exact machine list that received the deployment.
- When describing deployment targets in the ZenTao `resolve` comment, do not use “服务器”. Use “机” or “设备”.
- If a command fails or validation is incomplete, stop and report the actual state.
- If reviewed i18n copy already exists under a `locales/` directory, do not overwrite it with wording from the design draft during Bugfix. The shipped locale copy is authoritative for this workflow.
- If the design draft and reviewed locale copy disagree, fix the Bug without changing the reviewed translation and explicitly push the wording correction back to design. Do not smuggle locale copy changes into a Bugfix closeout.
- Do not push page-specific presentation logic into shared formatters, utilities, or hooks unless you can justify that the behavior is correct for every caller.
- Do not expand shared-module responsibilities just to land a quick fix; prefer the narrowest low-coupling change near the affected UI or rendering boundary.
- If the user raises coupling or layering concerns, restate the revised implementation approach before continuing.
