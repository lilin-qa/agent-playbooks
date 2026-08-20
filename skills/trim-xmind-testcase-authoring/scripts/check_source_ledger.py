#!/usr/bin/env python3
"""Validate a source ledger against the coverage matrix.

The ledger catches extraction omissions before testcase authoring: every
requirement-bearing source block must either map to matrix rows or carry an
explicit reason why it does not.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

REQUIRED_HEADERS = ["Source block", "Requirement-bearing text", "Extraction status", "Matrix row IDs", "Notes"]
VALID_STATUS = {"extracted", "non-requirement", "out-of-scope", "pending"}
REQUIREMENT_SIGNALS = (
    "展示",
    "显示",
    "支持",
    "需要",
    "必须",
    "不能",
    "默认",
    "回显",
    "点击",
    "选择",
    "输入",
    "保存",
    "提交",
    "确认",
    "取消",
    "删除",
    "编辑",
    "配置",
    "上线",
    "下线",
    "灰度",
    "内测",
    "分页",
    "排序",
    "筛选",
    "搜索",
    "错误",
    "失败",
    "成功",
)


def _split_row(line: str) -> list[str]:
    return [part.strip() for part in line.strip().strip("|").split("|")]


def _is_separator(cols: list[str]) -> bool:
    return bool(cols) and all(re.fullmatch(r":?-{3,}:?", col) for col in cols)


def _parse_markdown_table(path: Path, preferred_header: list[str] | None = None) -> tuple[list[str], list[dict[str, str]]]:
    lines = path.read_text(encoding="utf-8").splitlines()
    tables: list[list[str]] = []
    current: list[str] = []
    for line in lines:
        if line.strip().startswith("|"):
            current.append(line)
        elif current:
            tables.append(current)
            current = []
    if current:
        tables.append(current)

    candidates: list[tuple[list[str], list[dict[str, str]]]] = []
    for table_lines in tables:
        if len(table_lines) < 2:
            continue
        header = _split_row(table_lines[0])
        if preferred_header and header != preferred_header:
            continue
        start = 1
        if len(table_lines) > 1 and _is_separator(_split_row(table_lines[1])):
            start = 2
        rows: list[dict[str, str]] = []
        for raw in table_lines[start:]:
            cols = _split_row(raw)
            if _is_separator(cols):
                continue
            if len(cols) != len(header):
                rows.append({"__raw__": raw, "__error__": "column_count_mismatch"})
                continue
            rows.append(dict(zip(header, cols)))
        candidates.append((header, rows))

    if not candidates:
        raise ValueError("no valid markdown table found")
    if preferred_header:
        data_candidates = [(header, rows) for header, rows in candidates if rows]
        if data_candidates:
            return data_candidates[0]
    return candidates[0]


def _matrix_ids(path: Path) -> set[str]:
    header, rows = _parse_markdown_table(path)
    if "ID" not in header:
        raise ValueError("coverage matrix does not contain ID column")
    return {row["ID"] for row in rows if row.get("ID")}


def _row_ids(value: str) -> list[str]:
    return [item for item in re.split(r"[,，、\s]+", value.strip()) if item]


def _has_requirement_signal(text: str) -> bool:
    return any(signal in text for signal in REQUIREMENT_SIGNALS)


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate a source ledger.")
    parser.add_argument("ledger_file", help="Path to the markdown source ledger")
    parser.add_argument("--matrix", help="Optional coverage matrix used to verify Matrix row IDs")
    parser.add_argument("--warnings-output", help="Optional JSON file for all warnings")
    parser.add_argument("--strict", action="store_true", help="Return non-zero on warnings")
    args = parser.parse_args()

    ledger_path = Path(args.ledger_file).expanduser().resolve()
    if not ledger_path.exists():
        print(f"file not found: {ledger_path}", file=sys.stderr)
        return 2

    matrix_id_set: set[str] = set()
    if args.matrix:
        matrix_path = Path(args.matrix).expanduser().resolve()
        if not matrix_path.exists():
            print(f"matrix file not found: {matrix_path}", file=sys.stderr)
            return 2
        try:
            matrix_id_set = _matrix_ids(matrix_path)
        except ValueError as exc:
            print(json.dumps({"error": str(exc)}, ensure_ascii=False))
            return 2

    try:
        header, rows = _parse_markdown_table(ledger_path, preferred_header=REQUIRED_HEADERS)
    except ValueError as exc:
        print(json.dumps({"error": str(exc)}, ensure_ascii=False))
        return 2

    warnings = []
    if header != REQUIRED_HEADERS:
        warnings.append({"warning": "invalid_headers", "found": header, "expected": REQUIRED_HEADERS})

    status_counts = {status: 0 for status in VALID_STATUS}
    total_rows = 0
    requirement_signal_rows = 0

    for idx, row in enumerate(rows, start=1):
        if "__error__" in row:
            warnings.append({"warning": row["__error__"], "row": row["__raw__"]})
            continue

        total_rows += 1
        status = row.get("Extraction status", "")
        text = row.get("Requirement-bearing text", "")
        notes = row.get("Notes", "")
        matrix_rows = _row_ids(row.get("Matrix row IDs", ""))

        if status not in VALID_STATUS:
            warnings.append({"warning": "invalid_status", "row_number": idx, "status": status, "row": row})
            continue

        status_counts[status] += 1
        if not row.get("Source block") or not text:
            warnings.append({"warning": "missing_source_block_or_text", "row_number": idx, "row": row})

        has_signal = _has_requirement_signal(text)
        if has_signal:
            requirement_signal_rows += 1

        if status == "extracted" and not matrix_rows:
            warnings.append(
                {
                    "warning": "extracted_without_matrix_rows",
                    "row_number": idx,
                    "hint": "requirement-bearing source blocks must map to coverage matrix rows",
                    "row": row,
                }
            )
        if status in {"non-requirement", "out-of-scope", "pending"} and not notes:
            warnings.append({"warning": "missing_reason", "row_number": idx, "status": status, "row": row})
        if status == "non-requirement" and has_signal:
            warnings.append(
                {
                    "warning": "possible_requirement_marked_non_requirement",
                    "row_number": idx,
                    "hint": "text contains requirement-like words; verify this is truly explanation-only",
                    "row": row,
                }
            )
        if status in {"out-of-scope", "pending"} and matrix_rows:
            warnings.append(
                {
                    "warning": "non_extracted_status_with_matrix_rows",
                    "row_number": idx,
                    "hint": "pending/out-of-scope ledger rows usually should not claim extracted matrix IDs",
                    "row": row,
                }
            )

        if matrix_id_set:
            for row_id in matrix_rows:
                if row_id not in matrix_id_set:
                    warnings.append(
                        {
                            "warning": "unknown_matrix_row_id",
                            "row_number": idx,
                            "matrix_row_id": row_id,
                            "row": row,
                        }
                    )

    print(f"ledger row count: {total_rows}")
    print(json.dumps({"status_counts": status_counts}, ensure_ascii=False))
    print(json.dumps({"requirement_signal_row_count": requirement_signal_rows}, ensure_ascii=False))
    print(f"warnings: {len(warnings)}")
    for item in warnings[:20]:
        print(json.dumps(item, ensure_ascii=False))

    if args.warnings_output:
        Path(args.warnings_output).expanduser().resolve().write_text(
            json.dumps(warnings, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    if args.strict and warnings:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
