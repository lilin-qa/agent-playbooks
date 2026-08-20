# Source Ledger Template

Use this ledger before or alongside the coverage matrix for non-trivial product documents.

The ledger answers one question that the coverage matrix alone cannot answer:

- did every requirement-bearing source block from the original document get extracted?

For Markdown, plain-text, or JSON source exports, create the first skeleton with:

```bash
python3 trim-xmind-testcase-authoring/scripts/generate_source_ledger.py /abs/path/to/source-or-feishu.json --matrix /abs/path/to/coverage-matrix.md -o /abs/path/to/source-ledger.md
```

The skeleton is only a starting point. For JSON sources, the generator recursively extracts requirement-like strings by JSON path. With `--matrix`, it only auto-fills unique exact containment matches. Verify it against the original document, add source blocks the generator could not see, then fill or correct `Matrix row IDs`.

## Required Columns

| Source block | Requirement-bearing text | Extraction status | Matrix row IDs | Notes |
| --- | --- | --- | --- | --- |

## Allowed Status Values

- `extracted`
- `non-requirement`
- `out-of-scope`
- `pending`

## What Counts as a Source Block

Create ledger entries for original product-document content at the smallest practical block level:

- section heading with requirement meaning
- table row
- table cell containing bullets or multiple facts
- bullet item
- numbered item
- nested bullet
- image/design annotation when it states behavior
- change-log item that changes scope or behavior

## Completion Rules

- Every source block that states product behavior must map to one or more matrix row IDs.
- A block marked `non-requirement` must be explanation-only text, not a hidden requirement.
- A block marked `out-of-scope` must explain why it is not in current scope.
- A block marked `pending` must explain what behavior is mentioned but not defined.
- Late discovery of a fact that existed in the original document must keep the original product document as its evidence source.

## High-Risk Blocks

Pay special attention to blocks that mention:

- list/table fields
- list/table behavior such as pagination, sorting, filtering, search, empty state, or batch actions
- operation columns
- status lists
- option-specific child rules
- default states
- confirmation dialogs
- save, cancel, echo, or failure outcomes
- role or permission differences

## Example

| Source block | Requirement-bearing text | Extraction status | Matrix row IDs | Notes |
| --- | --- | --- | --- | --- |
| 后台配置/已配置列表/字段列表 | ID：自增 | extracted | R-005, R-006 | split into field display and auto-increment |
| 后台配置/已配置列表/分页 | 安全及稳定性更新配置分页展示 | extracted | R-022A, R-022B | pagination behavior is separate from field display |
| 后台配置/操作/删除 | 确认删除吗？此操作不可恢复。取消/确定 | extracted | R-036, R-037, R-038 | split text, cancel, confirm |
| 讨论备注/背景说明 | 历史方案说明 | non-requirement |  | no current behavior |
