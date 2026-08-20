# Source Ledger Warning Disposition Template

Use this after `source-ledger-warnings.json` and `source-ledger-triage.json` exist.

Every unresolved source-ledger warning must receive a final disposition before the testcase set can be considered complete.

## Required Columns

| Source block | Requirement-bearing text | Disposition | Matrix row IDs | Reason / action |
| --- | --- | --- | --- | --- |

## Allowed Disposition Values

- `mapped-existing`
- `add-matrix-row`
- `non-requirement`
- `out-of-scope`
- `pending`

## Rules

- `mapped-existing` requires one or more `Matrix row IDs`.
- `add-matrix-row` requires the new row ID or planned row ID in `Matrix row IDs`.
- `non-requirement`, `out-of-scope`, and `pending` require a concrete reason.
- Every warning from `source-ledger-warnings.json` must appear exactly once.
- A triage suggestion is not a disposition; it is only review input.
