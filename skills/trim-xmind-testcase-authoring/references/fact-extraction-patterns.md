# Fact Extraction Patterns

Use this reference before building the coverage matrix.

The purpose is to prevent missing explicit requirement points that are already written in the source document.

## Core Rule

Do not extract by "page feeling".

Extract by explicit fact type.

For every section, ask:

- what is displayed?
- what list or table behavior is defined?
- what can be selected?
- what is the default?
- what is validated?
- what changes after save?
- what changes after next step?
- what differs by role or state?

## Pass 1: Heading Pass

Collect:

- major section headings
- subsection headings
- named flows such as `设置弹窗`, `更新流程`, `安装流程调整`

Purpose:

- build the first module map
- avoid dropping a whole subsection

## Pass 2: Table Row Pass

When a requirement is written in a table, do not treat the whole table as one item.

Create at least one inventory row per table row.

If one table row contains several independent bullets, split them further.

Example:

```text
需求: 应用中心增加设置
详情:
- 在应用中心的侧边栏，增加设置入口
- 点击后打开设置弹窗
- 统一修改后点确定才会生效
```

This should become at least three facts, not one.

## Pass 3: Option List Pass

Whenever the source says:

- `选项包括`
- `可选择`
- `原因包含`
- `模式包含`

split each option into its own fact row.

Example:

```text
禁用原因:
- 高危漏洞
- 中危漏洞
- 低危漏洞
```

This should become three rows:

- option / 高危漏洞
- option / 中危漏洞
- option / 低危漏洞

## Pass 3.5: Recursive Nested-Fact Pass

Whenever a source structure has parent-child levels, recursively expand the children before writing testcases.

Common structures:

- table cell -> bullet list -> nested bullet list
- list/table field list -> field -> field-specific display rule
- operation -> edit/delete/configure -> dialog/form/result
- status option -> extra input -> validation/restriction
- role -> permission branch -> visible/hidden/action result
- confirmation dialog -> cancel/confirm outcomes

Parent facts are context, not coverage for their children.

Example:

```text
操作:
- 编辑
- 上线配置
  - 内测: 需要同时选择系统内测组，可多选
  - 灰度: 需要输入灰度上限，可二次调整，调整时不能比当前已灰度的数量少
  - 上线、下线: 没有附加输入
- 删除
  - 确认删除吗？此操作不可恢复。取消/确定
```

This is not one fact and not only four status options. It should produce separate rows for:

- edit operation
- internal-test group field
- internal-test group multi-select
- gray-limit field
- gray-limit second adjustment
- gray-limit lower-than-current restriction
- online no-extra-input behavior
- offline no-extra-input behavior
- delete operation
- delete confirmation text
- delete cancel outcome
- delete confirm outcome

Stop expanding only when the remaining item can independently pass, fail, or require clarification.

## Pass 3.6: List/Table Field Pass

Whenever the source lists columns or display fields, split every field into inventory rows.

Trigger phrases include:

- `列表字段`
- `展示字段`
- `列表展示`
- `表格字段`
- `字段包括`
- `列`

Example:

```text
已配置列表展示列表字段:
- ID: 自增
- 标题
- 描述
- 状态: 上线/下线/内测/灰度
- 内测/灰度:
  - 上线、下线固定显示-
  - 内测: 显示对应的系统内测组标签
  - 灰度: 显示灰度进度
```

This should become rows for each displayed field and each field-specific display rule. Do not stop at `列表字段展示正确`.

## Pass 3.7: List/Table Behavior Pass

Whenever the source describes behavior of a list or table, split each behavior into its own inventory row. Do this separately from the field pass.

Trigger phrases include:

- `分页`
- `翻页`
- `每页`
- `页码`
- `排序`
- `筛选`
- `过滤`
- `搜索`
- `空状态`
- `暂无数据`
- `批量`
- `默认展示`
- `只展示`
- `最多展示`

Example:

```text
安全及稳定性更新配置分页展示
```

This should become rows such as:

- data exceeding one page is paginated
- switching page displays corresponding records

Do not invent page size, total-count display, or page-size switching unless the source defines them.

Important: if the same section also lists columns such as `ID、标题、状态、操作`, column coverage does not cover pagination, sorting, filtering, search, or empty-state behavior.

## Pass 4: Default Value Pass

Whenever the source says:

- `默认`
- `初次打开`
- `placeholder`
- `回显`
- `自动显示选中当前状态`

extract each as a separate fact.

Common misses:

- default dropdown item
- default checked state
- default placeholder text
- reopen dialog after save and echo current value

## Pass 5: Validation and Error Text Pass

Whenever the source says:

- `提示`
- `校验`
- `不能为空`
- `错误信息`
- `必须`

extract both:

- trigger condition
- exact expected text or validation outcome

Do not merge all validations into one generic "表单校验" row.

## Pass 6: Branch Pass

Whenever the source says:

- `如果`
- `当`
- `有...时`
- `无...时`
- `点击下一步后`
- `保存后`
- `返回列表后`

extract each branch as its own fact row.

Example:

```text
如果没有存储空间，则先让用户确认安装位置
有存储空间时，默认选中第一个存储空间
没有存储空间时，显示“暂无有效的存储空间”
```

This is not one fact. It is at least three.

## Pass 7: State and Echo Pass

Whenever the source mentions:

- status names
- saved value echo
- before/after state changes
- list page state display

extract the exact displayed state.

Common misses:

- saved state shown in list page
- disabled state label
- reopened popup echoes current config
- external state remains unchanged during background flow

## Pass 8: Scope Clarification Pass

Read:

- latest change log
- latest clarification messages
- explicit "本次不包含" statements

Convert them into matrix rows too.

These rows may be:

- `out-of-scope`
- `pending`

but they still need to exist.

Do not use scope clarification as a source label for facts that already existed in the original product document. If a fact was found late but came from the original document, keep its source as product document evidence.

## Pass 9: State-Changing Workflow Pass

Whenever a requirement changes product state, extract the workflow around the change, not only the field or button.

Trigger words include:

- `配置`
- `设置`
- `编辑`
- `修改`
- `保存`
- `发布`
- `上线`
- `下线`
- `灰度`
- `内测`
- `开启`
- `关闭`
- `启用`
- `禁用`
- `安装`
- `卸载`
- `更新`
- `回滚`
- `授权`
- `取消授权`
- `导入`
- `导出`
- `迁移`

For each state-changing capability, ask whether the source defines:

- entry point
- pre-action state
- editable or selectable fields
- submit/save/apply action
- success result
- post-action display state
- persistence or reopen echo
- cancel/close/no-save behavior
- failure, validation, conflict, or unavailable-state handling
- permission or state-specific restrictions

If the source only defines a field or selectable value but not the workflow, create pending rows for the missing workflow facts.

Example:

```text
需求: 安全及稳定性更新配置支持上线、下线、灰度、内测
```

This should become option rows for each status, plus either covered or pending rows for:

- where to edit the config
- how save is submitted
- where saved status is shown
- whether reopening echoes the saved status
- what cancel/close does
- what happens on save failure or validation failure

Do not silently treat field support as full edit-flow coverage.

## Recommended Matrix Writing Pattern

For each fact, write:

- source section
- raw requirement point
- fact type
- handling result
- destination testcase or exclusion reason

## Source Ledger Pattern

For non-trivial product documents, create a short source ledger before finalizing the matrix. The ledger can be a Markdown table or TSV, but it must let the author prove that extraction covered the original document.

Recommended columns:

| Source block | Requirement-bearing text | Extraction status | Matrix row IDs | Notes |
| --- | --- | --- | --- | --- |

Allowed extraction statuses:

- `extracted`
- `non-requirement`
- `out-of-scope`
- `pending`

Rules:

- Each section heading, table row, bullet, numbered item, and nested bullet that contains behavior must appear in the ledger.
- A source block may map to multiple matrix rows.
- A source block with behavior and no matrix row is a blocking extraction defect.
- A matrix that passes its own validation is still incomplete if the source ledger has unextracted requirement-bearing blocks.

## Common Omission Patterns

### 1. Main sentence kept, nested bullets dropped

Bad extraction:

- `应用中心增加设置`

Good extraction:

- settings entry displayed
- click opens settings dialog
- save applies all modified values together

### 2. Action captured, post-action result dropped

Bad extraction:

- `点击下一步`

Good extraction:

- click next
- download starts
- install location step disappears
- license appears
- wizard steps appear
- confirm info appears

### 3. One validation row for many validations

Bad extraction:

- `表单校验`

Good extraction:

- security strategy required when enabled
- invalid default storage selection blocks save
- missing valid storage shows empty-state text

### 4. Old testcase familiarity causes new doc details to be skipped

If the module already exists in old testcases, still re-inventory the new document from scratch.

Do not assume:

- "this old testcase probably already covers it"

until the new requirement point is mapped explicitly to a destination node.

### 5. List behavior hidden behind list fields

Bad extraction:

- `已配置列表字段展示`

Good extraction:

- ID field displayed
- title field displayed
- status field displayed
- operation field displayed
- list is paginated when the source says pagination
- page switching displays the corresponding records when pagination behavior is stated or implied by the pagination requirement

Field coverage and behavior coverage are separate.

## Minimal Completion Standard

Extraction is only complete when:

- every explicit table row is accounted for
- every requirement-bearing source block has been marked in the source ledger
- every explicit option is accounted for
- every explicit default is accounted for
- every explicit validation is accounted for
- every explicit branch is accounted for
- every explicit state echo is accounted for
- every explicit list/table behavior is accounted for
