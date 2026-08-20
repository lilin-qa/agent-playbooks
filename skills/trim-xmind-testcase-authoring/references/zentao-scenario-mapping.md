# ZenTao Scenario Mapping

Use this guide when converting atomic coverage into a ZenTao-importable XMind file.

## Core Model

Do not generate one ZenTao testcase for every atomic point by default.

Use this flow:

```text
source facts
  -> atomic coverage matrix
  -> ZenTao scenario XMind
  -> atomic-to-ZenTao mapping
```

The atomic matrix prevents omissions. The ZenTao scenario XMind keeps manual review and execution readable.

## Atomic Matrix

Each atomic row must be independently judgeable:

- one role or permission state
- one entry or API surface
- one precondition
- one operation or display assertion
- one expected result
- one evidence layer

Split rows when Web UI, App UI, API, NAS filesystem, notification, log, status, permission, success, failure, cancel, and retry behavior can fail independently.

## ZenTao XMind

ZenTao XMind is for human execution and review.

Good ZenTao testcases:

- one natural business scenario per testcase
- 3 to 6 real product steps for complex flows
- 2 real product steps for simple navigation or display checks
- short Chinese business titles
- concrete setup data and concrete user actions
- no matrix IDs, evidence layers, source IDs, or internal execution notes when ZenTao cannot link to them

Bad ZenTao testcases:

- one atomic point mechanically converted into one testcase
- one real action step plus bookkeeping
- steps named `构造满足该用例的数据`
- steps named `按业务流程执行并观察`
- steps named `查看相关内容`
- steps named `留存证据`, `回写矩阵`, or `记录执行结果`

## Mapping File

Create `atomic-to-zentao-scenario-mapping.md` with this table:

```text
| Atomic ID | Atomic requirement | ZenTao testcase | Step | Assertion location |
| --- | --- | --- | --- | --- |
| ACM-001 | 备份中禁用还原操作 | Web端-系统配置备份-备份中状态与操作限制 | 步骤3 | expected result |
```

Every atomic row must appear exactly once unless it is explicitly duplicated for cross-layer validation. If duplicated, explain why in the mapping file.

## Quality Gate

Before final delivery:

- verify every atomic row is mapped, out of scope, pending, or blocked
- verify ZenTao XMind has priority markers only on testcase title nodes
- verify module/root nodes are not marked as testcases
- verify ZenTao testcase steps do not contain placeholder wording
- verify ZenTao testcase notes do not contain internal traceability content unless the user asked for an internal traceability XMind
- verify one-step testcases are justified or merged
- verify overlarge testcases are split when they exceed six real product steps
