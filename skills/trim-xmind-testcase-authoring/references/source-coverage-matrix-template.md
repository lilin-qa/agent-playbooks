# Source Coverage Matrix Template

Use this file before testcase authoring when the source document is non-trivial.

The purpose is simple:

- extract every explicit requirement fact
- assign each fact a destination
- prevent silent omissions

## Required Columns

Use a Markdown table with these columns:

| ID | 来源章节 | 原始需求点 | 类型 | 处理结果 | XMind节点 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |

## Allowed Values

### 类型

Use one of:

- `display`
- `interaction`
- `validation`
- `default`
- `option`
- `state`
- `permission`
- `branch`
- `error`
- `other`

### 处理结果

Use one of:

- `covered`
- `merged`
- `out-of-scope`
- `pending`

## Destination Rules

- `covered`: `XMind节点` must contain the exact testcase title
- `merged`: `XMind节点` must contain the testcase title it merges into
- `out-of-scope`: `备注` must explain why it is not in current scope
- `pending`: `备注` must explain what is missing

## Source Ledger Requirement

For non-trivial product documents, keep a source ledger next to the coverage matrix or as a section above it. The ledger proves that the matrix was extracted from the complete original source, not only from remembered or obvious facts.

Recommended ledger columns:

| Source block | Requirement-bearing text | Extraction status | Matrix row IDs | Notes |
| --- | --- | --- | --- | --- |

Allowed `Extraction status` values:

- `extracted`
- `non-requirement`
- `out-of-scope`
- `pending`

Completion rule:

- every source section, table row, list item, numbered item, and nested bullet with behavior must map to one or more matrix rows
- a source block that says something testable, but has no matrix row, is a blocking defect
- late discovery of a requirement that existed in the original document must be recorded as original product evidence, not as a new clarification source

## Example

| ID | 来源章节 | 原始需求点 | 类型 | 处理结果 | XMind节点 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| R-001 | 自动更新和安全检查 | 上线配置弹窗增加“禁用”选项 | interaction | covered | 应用中心-运营后台-禁用状态-禁用入口与原因联动 | 产品正文 |
| R-002 | 自动更新和安全检查 | 禁用原因包含高危漏洞 | option | covered | 应用中心-运营后台-禁用状态-高危漏洞禁用保存 | 产品正文 |
| R-003 | 自动更新和安全检查 | 禁用原因包含中危漏洞 | option | covered | 应用中心-运营后台-禁用状态-中危漏洞禁用保存 | 产品正文 |
| R-004 | 自动更新和安全检查 | 禁用原因包含低危漏洞 | option | covered | 应用中心-运营后台-禁用状态-低危漏洞禁用保存 | 产品正文 |
| R-005 | 应用安装位置和图标 | 默认值是“安装前询问” | default | covered | 应用中心-默认安装位置-默认值与下拉选项展示 | 产品正文 |
| R-006 | 变更记录 | 安装完成后自动运行新应用 | other | pending |  | 正文未定义触发条件与默认值 |
| R-007 | 范围澄清 | 安装后自动创建桌面图标本次不提测 | other | out-of-scope |  | 2026-04-21 范围澄清 |
| R-008 | 运营后台配置 | 发布状态支持上线 | option | covered | 运营后台配置-发布状态配置 | 产品正文 |
| R-009 | 运营后台配置 | 发布状态支持下线 | option | covered | 运营后台配置-发布状态配置 | 产品正文 |
| R-010 | 运营后台配置 | 发布状态保存后在哪里展示 | state | pending |  | 正文未定义保存后展示位置 |
| R-011 | 运营后台配置 | 重新打开编辑入口是否回显已保存发布状态 | state | pending |  | 正文未定义重新打开回显规则 |
| R-012 | 运营后台配置 | 取消或关闭编辑弹窗是否不保存修改 | branch | pending |  | 正文未定义取消/关闭行为 |

## Extraction Rules

You must create a row for each of these when they appear explicitly:

- each table row
- each requirement-bearing list item or nested bullet
- each selectable option
- each default value statement
- each validation or error message
- each role-specific behavior
- each branch after an action
- each state echo or saved-state rule
- each list/table behavior such as pagination, sorting, filtering, search, empty state, loading/error state, batch action, page size, total count, or maximum display count
- each state-changing workflow fact: entry, submit/save/apply, success display, reopen echo, cancel/no-save, failure handling, and permission/state restrictions

Do not collapse them too early.

## Merge Rules

You may mark a fact as `merged` only when:

- it belongs to the same continuous user scenario
- it is still explicitly asserted in the destination testcase steps
- the destination testcase remains readable for QA

## Completion Rule

The matrix is complete only when every explicit requirement fact has:

- a row
- a non-empty `处理结果`
- a valid destination or reason

and every requirement-bearing source block in the source ledger maps back to one or more matrix rows.
