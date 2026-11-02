---
name: zentao-browser-test-runner
description: Use when Codex needs to read ZenTao testtask testcases, execute unstable or possibly blocked testcase steps in a browser, collect right-sized auditable evidence, classify pass/fail/blocked/needs-review/flaky outcomes, generate a local HTML evidence report, and optionally record allowed results back to ZenTao after confirmation or safe auto-write rules. Supports fast mode for lower token and browser time, and debug mode for detailed evidence on unknown or disputed workflows.
---

# Zentao Browser Test Runner

Run ZenTao testtask cases through a browser and produce a reviewable evidence package. Use repository ZenTao scripts for reads and writes; do not handwrite ad hoc curl calls.

## Required Context

Read these files before starting:

1. `platforms/zentao/references/overview.md`
2. `configs/zentao.local.json`
3. `configs/zentao-browser-test.local.json`

Use these scripts:

- `platforms/zentao/scripts/get-testtask-runnable-cases.sh`
- `platforms/zentao/scripts/record-testcase-result.sh`
- `platforms/zentao/scripts/generate-browser-test-report.js`
- `platforms/zentao/scripts/validate-browser-test-audit.js`

Read `references/seek-known-paths.md` only when the target is Seek or the cases mention Seek, share links, external links, content security, asset watermark, layout, fields, or sorting.

When a Seek testcase requires opening the WeChat mini program, read `../wechat-seek-miniapp-launcher/SKILL.md` and verify the **体验版** entry before testing the mini-program page. Browser-only mini-program-code checks do not require launching WeChat.

If `configs/zentao-browser-test.local.json` is missing, ask the user to create it from `configs/examples/zentao-browser-test.example.json`. Do not ask for secrets in chat.

## Default Policy

Treat testcases as unstable unless the user says otherwise.

- Default `writeMode` to `confirm`.
- Default `executionMode` to `fast`.
- Treat `pending` / `未执行` strictly as ZenTao cases with no recorded result: `lastRunResult` is empty and `results` is `0`. Cases already recorded as `pass`, `fail`, or `blocked` are not pending and must not be selected for "没有执行过的用例" runs.
- Default `unstableCasePolicy.maxAttempts` to `2`.
- Allow `blocked` as a ZenTao write candidate.
- Never auto-write `needs-review` or `flaky`.
- Default screenshots to `key-steps`; switch to `every-click` only in `debug` mode, when the user asks, the path is new/unknown, or a failed/blocked judgment needs stronger proof.
- Save action timelines for every case. In `fast` mode, save visible text and DOM only when needed for a judgment or failure explanation. In `debug` mode, save before/after text and DOM around important interactions; store scoped excerpts, not whole-page dumps, unless the user explicitly asks for full evidence.
- Reuse evidence across cases that exercise the same screen and state. Do not reopen the same page for every case when a grouped probe can prove multiple expectations.
- If the user explicitly allows data changes, do not mark a testcase `blocked` only because it changes fields, layout, sort, or other share settings. Perform the requested change, save it, and verify the downstream behavior with evidence.
- When a testcase expects behavior on the share detail page, opening only the share settings page is insufficient. Open the actual public/internal share link after saving or configuring, and capture evidence from that share page.
- Treat ZenTao `precondition` as required test state, not as a step to skip. If a listed precondition already exists, reuse it and record how it was verified. If it does not exist and the user has allowed data changes, construct it before executing the test steps. Only mark the case `blocked` for preconditions when construction fails, permission is missing, the path is unclear, or creating the data would be unsafe.

## Execution Modes

Use exactly one of these modes:

| Mode | Use when | Evidence and timing policy |
| --- | --- | --- |
| `fast` | Default daily execution, known Seek workflows, batch runs, or when the user says the run was too slow. | Reuse known paths and cached evidence, precheck state through API when possible, group related cases, capture only key screenshots, skip DOM/text unless needed, stop once behavior is clear. |
| `debug` | First-time exploration, disputed behavior, flaky results, difficult blocked cases, or when the user asks to see every click. | Capture before/after screenshots for important clicks and inputs, keep scoped DOM/text excerpts, record more locator and page-state notes, expect higher browser time and token use. |

Compatibility aliases:

- Treat `fast-audit` as `fast`.
- Treat `audit` and `deep-audit` as `debug`.

Use `fast` unless the user explicitly requests full evidence or the workflow is unknown.

- Spend at most 2-3 minutes discovering entry points. If a known path applies, use it immediately.
- Run one feature-level probe per related group, then map observations to individual cases.
- Capture screenshots at: page loaded, before save/mutation, after save/mutation, and judgment point.
- Capture DOM/visible text only for the active panel, dialog, toast, or detail region being judged.
- Summarize repeated observations once in `summary.json.observations` and link shared screenshots from each case result.
- Escalate a single case from `fast` to `debug` evidence only when the result is surprising, flaky, or likely to be disputed.
- Stop early when the product behavior is clear and repeating would only create more noise or mutate data unnecessarily.

Use `debug` when the user asks for every-click screenshots, full DOM text, first-time exploration, or highly disputed behavior. In this mode, expect higher browser time and token use.

## Result Rules

Use these local statuses:

| Local status | Meaning | ZenTao write behavior |
| --- | --- | --- |
| `pass` | All executable steps completed and expected behavior was observed with enough evidence. | Allowed write candidate. |
| `fail` | The step was executable and the expected behavior was clearly not met. | Allowed write candidate. |
| `blocked` | Login, permission, environment, test data, missing entry point, missing control, network, or precondition prevents execution. | Allowed write candidate. |
| `needs-review` | Evidence is insufficient, the path is uncertain, or the judgment is not strong enough. | Never auto-write. |
| `flaky` | Attempts produce inconsistent local outcomes. | Never auto-write. |

Map local statuses to ZenTao step results only when writing:

- `pass` -> `pass`
- `fail` -> `fail`
- `blocked` -> `blocked`
- `needs-review` and `flaky` -> do not write automatically

Do not turn a blocked case into `fail`. Missing test data, permission problems, unavailable controls, unclear preconditions, and environment failures are `blocked` unless the testcase explicitly expects those conditions.

## Seek Share Execution Rules

For Seek share and external-link cases, distinguish these pages carefully:

- Share settings page: the creator/admin side page used to configure an external link, such as layout, fields, permissions, and sorting.
- Share detail page: the actual link opened by a visitor or normal browser from the share URL.
- File detail page: the asset detail view opened from inside the share detail page by clicking an asset/card/file.

Do not judge share-detail expectations from the settings page alone. If a ZenTao step says "打开该外链的分享详情页", "访客", "分享页", "资产卡片", or similar, open the actual share URL in a separate page/context after the relevant save operation. If the expected result concerns asset fields, metadata, editable fields, tags, status, rating, description, or file metadata, enter an asset's file detail page from the share detail page before judging. The right-side field configuration panel only proves what can be configured; it does not prove what visitors see in file detail.

For testcases that mention `允许编辑字段`, do not judge from row text or accordion visibility alone. In the share settings page, inspect the actual switch state for the `允许编辑字段` row (`aria-checked`, checked input state, or equivalent DOM class). If it is off, click the switch, wait for the save to settle, refresh or reopen the settings page, and confirm the same switch is truly on before continuing. Then open the real share link, enter a file detail page, and attempt an actual visitor-side field edit; only mark the downstream step as pass when the edit control is enabled and the edit can be performed or saved as the testcase expects.

When a case requires changing layout, card size, aspect ratio, field visibility, editable fields, or sort settings:

- If user permission to mutate data has been given, perform the change and save it.
- Record the before value, changed value, save result, and the final observed visitor-side behavior.
- Do not require rollback unless the user asked for rollback. If rollback is skipped because the user allowed persistent changes, state that in `result.json` and the report.
- If the change cannot be saved, classify by the observed cause: `fail` for a product behavior mismatch, `blocked` for permission/environment/precondition problems, or `needs-review` when the path is still uncertain.

## Workflow

1. Extract the ZenTao testtask ID and optional user overrides:
   - `--filter`: `pending`, `all`, or `failed-or-pending`; default to `pending`.
   - `--assigned-to`: ZenTao account, or `me` to use `configs/zentao.local.json` / `ZENTAO_ACCOUNT`.
   - `--title-equals`: exact testcase title match.
   - `--title-contains`: testcase title substring match.
   - `--pri`: testcase priority number, such as `1` for P1.
   - `--priority`: testcase priority alias, such as `P1`.
   - `--sort`: testcase order, currently `case-asc` / `id-asc` for testcase ID ascending.
   - `--limit`: positive integer; applies after status, assignee, title, priority, case-range, and sort.
   - `--case-range`: inclusive testcase ID range, written as `<from>..<to>`; descending ranges such as `85479..85440` are valid.
   - `--case-from` and `--case-to`: equivalent explicit bounds when a separate range is easier to pass.
   - write mode: `confirm` or `auto`; default to config and then `confirm`.
   - execution mode: `fast` or `debug`; default to config and then `fast`. Accept legacy aliases `fast-audit` -> `fast`, `audit` / `deep-audit` -> `debug`.
   - evidence mode: `key-steps` or `every-click`; default to `key-steps` in `fast` and `every-click` only for `debug` or explicit user request.
   - browser mode: `external`, `in-app`, or `auto`; default to `external` for desktop web apps with responsive side panels.
   - viewport: default to at least `1600x1000` when using an external browser.
2. Run:

```bash
bash platforms/zentao/scripts/get-testtask-runnable-cases.sh --task <id> --filter <filter> [--assigned-to <account|me>] [--title-equals <title>] [--title-contains <text>] [--pri <1|2|3|4>] [--priority <P1|P2|P3|P4>] [--sort case-asc|id-asc] [--limit <n>] [--case-range <from>..<to>]
```

Common selections:

```bash
# First 50 pending cases assigned to the current ZenTao account.
bash platforms/zentao/scripts/get-testtask-runnable-cases.sh --task 447 --filter pending --assigned-to me --limit 50

# Pending cases assigned to the current ZenTao account, limited to testcase IDs 85479 through 85440.
bash platforms/zentao/scripts/get-testtask-runnable-cases.sh --task 447 --filter pending --assigned-to me --case-range 85479..85440

# Pending cases assigned to the current ZenTao account whose title exactly equals the given text.
bash platforms/zentao/scripts/get-testtask-runnable-cases.sh --task 447 --filter pending --assigned-to me --title-equals "xx"

# Pending cases assigned to the current ZenTao account whose title contains the given text.
bash platforms/zentao/scripts/get-testtask-runnable-cases.sh --task 447 --filter pending --assigned-to me --title-contains "xx"

# P1 pending cases assigned to the current ZenTao account whose title contains the given text.
bash platforms/zentao/scripts/get-testtask-runnable-cases.sh --task 447 --filter pending --assigned-to me --title-contains "xx" --priority P1 --sort case-asc
```

3. Stop if there are no runnable cases. Report the task name, filter, and counts.
4. Group cases by product area, page, and shared preconditions. Choose a probe plan before opening the browser:
   - Use known paths first, especially for Seek.
   - Avoid broad click/DOM scans unless a known path fails.
   - Record the planned groups and any skipped exploratory paths in `summary.json`.
5. Open `targetUrl` in the configured browser. Prefer an external visible Chrome/Edge window for apps whose desktop controls collapse in the Codex in-app browser. Use the in-app Browser skill only when the user asks for it or when external browser launch is unavailable.
   - For `browser.mode: external`, launch a real browser window with Playwright or the local browser executable, `headless: false`, and a large desktop viewport such as `1600x1000`.
   - Record `browser.mode`, executable name, viewport size, and device scale factor in `summary.json`.
   - If the external browser cannot be launched and the run falls back to in-app browser, write that fallback reason into `summary.json` and the report.
   - Do not classify a testcase as `blocked` just because a desktop side panel is collapsed. First expand the relevant panel or accordion.
   - If a testcase step mentions layout, field, or sort settings, explicitly expand the right-side `布局`, `字段`, or `排序` accordion before judging the step.
   - Capture screenshots before and after expanding any accordion.
   - If the testcase has a downstream share-page expectation, copy/open the real share link after saving. A baseline share page opened before the change does not satisfy an after-save verification step.
   - If the testcase expects field or metadata display/editing for a shared asset, click into an asset/file detail page from the share page before judging.
   Follow `login.instructions`.
6. For each testcase or grouped testcase probe:
   - Read `title`, `precondition`, and each `steps[].desc` / `steps[].expect`.
   - Verify each precondition before executing steps. Reuse existing state when present; otherwise construct the missing state when data changes are allowed, and save evidence of before/after counts, created records, or failed construction attempts.
   - Create per-case evidence directories before writing results.
   - Execute attempts up to `unstableCasePolicy.maxAttempts` when the outcome is uncertain or suspected unstable.
   - Stop early when the result is clear and repeat execution would be harmful, slow, or would mutate data unnecessarily.
   - In `fast`, save screenshots only at key judgment points and skip DOM/visible-text files unless they support the judgment, a failure, or a blocked reason.
   - In `debug`, save before/after screenshots for each important click/input when configured, plus scoped visible text and DOM excerpts.
   - Save current URL at judgment points.
   - Record every meaningful action in `timeline.jsonl`; avoid logging low-value polling or repeated waits.
   - Judge each attempt as `pass`, `fail`, `blocked`, or `needs-review`.
   - If attempts disagree, mark the final case status as `flaky`.
7. Write audit artifacts under:

```text
<evidenceDir>/<task-id>/<timestamp>/
```

8. Write `summary.json`, `flaky-cases.json`, and `needs-review-cases.json`, then generate `report.html` with the repo generator:

```bash
node platforms/zentao/scripts/generate-browser-test-report.js --run-dir <evidenceDir>/<task-id>/<timestamp>
```

The generator is UTF-8 encoded and must be used instead of inline PowerShell or ad hoc HTML generation. It fails if any generated HTML/JSON artifact contains suspicious consecutive `???`, which usually means Chinese text was already lost during local script generation.

9. Validate the audit package if the validator is available:

```bash
node platforms/zentao/scripts/validate-browser-test-audit.js --run-dir <evidenceDir>/<task-id>/<timestamp>
```

10. Validate allowed ZenTao write candidates with `record-testcase-result.sh --dry-run`.
11. Record results according to the selected write mode:
    - `confirm`: present the report path, write-candidate summary, flaky summary, and dry-run payloads; wait for explicit human confirmation before any `--write`.
    - `auto`: write only stable `pass`, `fail`, and `blocked` candidates after dry-run validation. Skip `needs-review` and `flaky`, and list them in the final response.

## Evidence Package

Create this structure:

```text
<run-dir>/
  task-<task-id>-source.json
  summary.json
  action-log.jsonl
  flaky-cases.json
  needs-review-cases.json
  report.html
  cases/
    <case-id>/
      testcase.json
      result.json
      timeline.jsonl
      payload-dry-run.json
      dom-snapshots/
        attempt-1-step-<step-id>-after.txt
      visible-text/
        attempt-1-step-<step-id>-after.txt
      screenshots/
        attempt-1-001-page-loaded.png
        attempt-1-002-judgment.png
```

Use relative links in `report.html`. Do not inline screenshots as base64.

`result.json` must include:

```json
{
  "caseId": 84803,
  "taskCaseId": 151914,
  "title": "Case title",
  "status": "blocked",
  "writeCandidate": true,
  "confidence": "high",
  "reason": "Chinese reason with actual behavior, expected behavior, URL, and evidence paths.",
  "attempts": [
    {
      "attempt": 1,
      "status": "blocked",
      "reason": "Chinese reason for this attempt."
    }
  ],
  "steps": [
    {
      "stepId": 225523,
      "status": "blocked",
      "expected": "Expected result from ZenTao.",
      "actual": "Actual browser observation.",
      "evidence": [
        "screenshots/attempt-1-002-judgment.png",
        "visible-text/attempt-1-step-225523-after.txt",
        "dom-snapshots/attempt-1-step-225523-after.txt"
      ]
    }
  ]
}
```

`timeline.jsonl` should use one JSON object per meaningful action:

```json
{"time":"2026-05-18 10:32:11","attempt":1,"caseId":84803,"stepId":225523,"actionType":"click","action":"Open the created-time filter","url":"http://example/app","afterScreenshot":"screenshots/attempt-1-002-judgment.png","visibleText":"visible-text/attempt-1-step-225523-after.txt","domSnapshot":"dom-snapshots/attempt-1-step-225523-after.txt"}
```

For `fail` or `blocked`, include a Chinese reason with:

- actual behavior
- expected behavior
- current URL
- screenshot path or DOM/visible-text path

## Payload Shape

Create `payload-dry-run.json` only for `pass`, `fail`, and `blocked` write candidates:

```json
{
  "steps": [
    {
      "id": 225523,
      "result": "pass",
      "real": "The page shows the expected validation message and does not save the invalid condition."
    }
  ]
}
```

Then validate or write:

```bash
bash platforms/zentao/scripts/record-testcase-result.sh --task <task-id> --case <case-id> --version <case-version> --payload-file <payload.json> --dry-run
bash platforms/zentao/scripts/record-testcase-result.sh --task <task-id> --case <case-id> --version <case-version> --payload-file <payload.json> --write
```

Do not create auto-write commands for `needs-review` or `flaky`.

## Report Requirements

`report.html` must show:

- Task summary: task ID, task name, generation time, total cases, pass/fail/blocked/needs-review/flaky counts, and whether ZenTao writes happened.
- Manual attention: all `needs-review`, `flaky`, and local-vs-ZenTao mismatches.
- Flaky statistics: case ID, title, attempt results, difference reason, and evidence links for each attempt.
- Case table: case ID, title, local result, ZenTao current result, confidence, write candidate, runner, execution count, and evidence link.
- Case details: original ZenTao precondition, steps, expected results, action timeline, screenshots, visible text excerpt, DOM excerpt, actual result, reason, and payload dry run when present.
- Execution efficiency summary: execution mode, grouped probes, known paths used, exploratory paths skipped, and time-consuming blockers.
- Sensitive-data check summary: confirm that the report does not include passwords, tokens, cookies, or session IDs.

## Safety

- Never write ZenTao results without either explicit user confirmation or explicit `auto` mode.
- Default to `pending` cases to avoid overwriting existing execution results.
- In `auto` mode, never write `needs-review` or `flaky`.
- `blocked` may be written to ZenTao when it is a stable final status.
- Do not store credentials, cookies, or screenshots with secrets in tracked files.
- Keep evidence under `.state/zentao-browser-test/` unless local config specifies another ignored directory.
