# Authoring Checklist

Use this checklist before considering an XMind testcase file finished.

## 1. Scope

- Have `本次提测`, `明确不提测`, and `待补需求` been separated?
- Are out-of-scope items excluded from the main testcase tree?
- Are comment-only ideas kept out of formal testcases?

## 2. Evidence

- Does every formal testcase have a clear evidence source?
- Are any testcase behaviors based only on inference?
- Are unconfirmed defaults, error messages, or validations avoided?

## 2.5 Extraction completeness

- If this is a review of existing testcases, have source facts been rebuilt or sample-audited from the original document before trusting the coverage matrix?
- Has a source line/block ledger been created for every original section, table row, list item, numbered item, and nested bullet? For Markdown/text/JSON sources, was `scripts/generate_source_ledger.py` used as the starting skeleton?
- Has the generated ledger been manually checked against the original document format, with missing blocks added?
- Does every requirement-bearing source block map to one or more coverage matrix rows?
- Are any source blocks marked `non-requirement`, `out-of-scope`, or `pending` only with a concrete reason?
- Have section headings been inventoried?
- Have all table rows been inventoried?
- Have all list/table display fields been inventoried one by one?
- Have all list/table behaviors such as pagination, sorting, filtering, search, empty state, loading/error state, batch action, page size, total count, or maximum display count been inventoried separately from fields?
- Have nested bullets inside table cells been split into separate rows where needed?
- Have parent-child structures been recursively expanded instead of represented by the parent only?
- Have field-specific display rules, such as status-specific tags, progress, or placeholders, been inventoried?
- Have selectable options been inventoried one by one?
- Have option-specific child inputs, restrictions, confirmations, and branch outcomes been inventoried?
- Have default values and echo rules been inventoried?
- Have validation text and error text been inventoried?
- Have post-action branches such as `点击下一步后` and `保存后` been inventoried?
- Have state-changing workflows been inventoried beyond field presence: entry, submit/save, post-action display, reopen echo, cancel/no-save, failure handling, and permission/state restrictions?

## 3. Structure

- Is the hierarchy `产品 -> 模块 -> 用例 -> 步骤 -> 预期`?
- Are priority markers present on testcase title nodes only?
- Are module nodes free of testcase priority markers?
- Is there any extra grouping layer that would be accidentally concatenated into testcase names?

## 4. Titles

- Does every testcase title start with `模块名-`?
- Are testcase titles scenario-based rather than step-based?
- Do titles avoid mixing multiple branches or multiple roles?

## 5. Steps

- Does each testcase have 2 to 6 steps unless there is a strong reason not to?
- Does each step have at most one expected result?
- Can each step be marked pass/fail without hiding which option, state, or branch failed?
- Are continuous checks in the same flow merged into one testcase?
- Are different branches split into separate testcases?

## 6. Coverage

Check whether the module needs explicit coverage for:

- positive flow
- required-field validation
- default value and echo
- cancel, close, or no-save path
- empty state
- unavailable or abnormal state
- permission or role difference
- state persistence
- before and after status linkage
- boundary or special value

Only include items supported by evidence.

## 7. Preconditions

- Are testcase notes limited to real execution preconditions?
- Are background explanations or discussion logs excluded from preconditions?
- Are shared notes on module nodes only used when they truly apply to all child testcases?

## 8. Export Safety

Run:

```bash
python3 trim-xmind-testcase-authoring/scripts/run_quality_gate.py --source /abs/path/to/source-or-feishu.json --ledger /abs/path/to/source-ledger.md --matrix /abs/path/to/coverage-matrix.md --xmind /abs/path/to/file.xmind --report /abs/path/to/quality-gate-report.json --disposition /abs/path/to/source-ledger-disposition.md
python3 trim-xmind-testcase-authoring/scripts/validate_xmind.py /abs/path/to/file.xmind
python3 trim-xmind-testcase-authoring/scripts/check_source_ledger.py /abs/path/to/source-ledger.md --matrix /abs/path/to/coverage-matrix.md
python3 trim-xmind-testcase-authoring/scripts/test_source_ledger_pipeline.py
```

Review:

- testcase count looks reasonable
- no missing suite prefix
- no empty expected results
- no excessive one-step testcase pattern
- no oversized testcase pattern
- no missing strong evidence
- no follow-up wording mixed into main suites
- no step combines multiple independently failing options or states
- no state-changing workflow is represented only by field-level checks while edit/save/echo/cancel/failure behavior is omitted or untracked
- no parent fact hides child facts from the original source
- no list/table column list is covered only by a generic display testcase
- no list/table behavior is treated as covered merely because the list fields are covered
- no source ledger row marked `extracted` is missing matrix row IDs
- no source ledger row references matrix row IDs that do not exist
- unified quality gate has been run, or any skipped input is explicitly justified
- final handoff includes quality gate status and report path
- if source-ledger warnings remain, triage report exists and each warning has an explicit disposition
- source-ledger warning disposition file passes `check_source_ledger_disposition.py`
- source text has been compared against the coverage matrix for nested operation/status/configuration structures

## 9. Final Sanity Check

Ask:

- Can a QA engineer execute this without guessing?
- Can the parser export this without flattening the wrong layers?
- If the product manager reads one testcase, will they agree it reflects the actual requirement?
