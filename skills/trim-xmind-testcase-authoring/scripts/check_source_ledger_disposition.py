#!/usr/bin/env python3
"""Validate final dispositions for source-ledger warnings."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

HEADERS = ["Source block", "Requirement-bearing text", "Disposition", "Matrix row IDs", "Reason / action"]
VALID = {"mapped-existing", "add-matrix-row", "non-requirement", "out-of-scope", "pending"}
MATRIX_HEADERS = ["ID", "来源章节", "原始需求点", "类型", "处理结果", "XMind节点", "备注"]


def split_row(line: str) -> list[str]:
    return [part.strip() for part in line.strip().strip("|").split("|")]


def is_separator(cols: list[str]) -> bool:
    return bool(cols) and all(re.fullmatch(r":?-{3,}:?", col) for col in cols)


def parse_table(path: Path) -> list[dict[str, str]]:
    lines = path.read_text(encoding="utf-8").splitlines()
    table_lines = [line for line in lines if line.strip().startswith("|")]
    if len(table_lines) < 3:
        raise ValueError("no valid markdown disposition table found")
    header = split_row(table_lines[0])
    if header != HEADERS:
        raise ValueError(f"invalid headers: {header}")
    rows = []
    for raw in table_lines[2:]:
        cols = split_row(raw)
        if is_separator(cols):
            continue
        if len(cols) != len(header):
            rows.append({"__error__": "column_count_mismatch", "__raw__": raw})
        else:
            rows.append(dict(zip(header, cols)))
    return rows


def parse_matrix_ids(path: Path) -> set[str]:
    lines = path.read_text(encoding="utf-8").splitlines()
    table_lines = [line for line in lines if line.strip().startswith("|")]
    if len(table_lines) < 3:
        raise ValueError("no valid markdown matrix table found")
    header = split_row(table_lines[0])
    if header != MATRIX_HEADERS:
        raise ValueError(f"invalid matrix headers: {header}")
    ids = set()
    for raw in table_lines[2:]:
        cols = split_row(raw)
        if len(cols) == len(header):
            row = dict(zip(header, cols))
            if row.get("ID"):
                ids.add(row["ID"])
    return ids


def row_ids(value: str) -> list[str]:
    return [item for item in re.split(r"[,，、\s]+", value.strip()) if item]


def warning_keys(path: Path) -> set[tuple[str, str]]:
    warnings = json.loads(path.read_text(encoding="utf-8"))
    keys = set()
    for warning in warnings:
        row = warning.get("row", {})
        keys.add((row.get("Source block", ""), row.get("Requirement-bearing text", "")))
    return keys


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate source-ledger warning dispositions.")
    parser.add_argument("disposition_file", help="Markdown disposition table")
    parser.add_argument("--warnings", required=True, help="source-ledger-warnings.json")
    parser.add_argument("--matrix", help="Optional coverage matrix markdown file")
    parser.add_argument("--strict", action="store_true", help="Return non-zero on warnings")
    args = parser.parse_args()

    disposition_path = Path(args.disposition_file).expanduser().resolve()
    warnings_path = Path(args.warnings).expanduser().resolve()
    if not disposition_path.exists():
        print(f"file not found: {disposition_path}", file=sys.stderr)
        return 2
    if not warnings_path.exists():
        print(f"warnings file not found: {warnings_path}", file=sys.stderr)
        return 2

    try:
        rows = parse_table(disposition_path)
    except ValueError as exc:
        print(json.dumps({"error": str(exc)}, ensure_ascii=False))
        return 2

    known_matrix_ids = set()
    if args.matrix:
        try:
            known_matrix_ids = parse_matrix_ids(Path(args.matrix).expanduser().resolve())
        except ValueError as exc:
            print(json.dumps({"error": str(exc)}, ensure_ascii=False))
            return 2

    expected = warning_keys(warnings_path)
    seen: set[tuple[str, str]] = set()
    warnings = []
    for idx, row in enumerate(rows, start=1):
        if "__error__" in row:
            warnings.append({"warning": row["__error__"], "row": row["__raw__"]})
            continue
        key = (row.get("Source block", ""), row.get("Requirement-bearing text", ""))
        disposition = row.get("Disposition", "")
        matrix_id_text = row.get("Matrix row IDs", "")
        reason = row.get("Reason / action", "")
        if key in seen:
            warnings.append({"warning": "duplicate_disposition", "row_number": idx, "row": row})
        seen.add(key)
        if key not in expected:
            warnings.append({"warning": "disposition_without_warning", "row_number": idx, "row": row})
        if disposition not in VALID:
            warnings.append({"warning": "invalid_disposition", "row_number": idx, "row": row})
            continue
        if disposition in {"mapped-existing", "add-matrix-row"} and not matrix_id_text:
            warnings.append({"warning": "missing_matrix_row_ids", "row_number": idx, "row": row})
        if known_matrix_ids and disposition in {"mapped-existing", "add-matrix-row"}:
            for row_id in row_ids(matrix_id_text):
                if row_id not in known_matrix_ids:
                    warnings.append({"warning": "unknown_matrix_row_id", "row_number": idx, "matrix_row_id": row_id, "row": row})
        if disposition in {"non-requirement", "out-of-scope", "pending"} and not reason:
            warnings.append({"warning": "missing_reason", "row_number": idx, "row": row})

    missing = expected - seen
    for source_block, text in sorted(missing):
        warnings.append(
            {
                "warning": "missing_disposition_for_warning",
                "source_block": source_block,
                "requirement_bearing_text": text,
            }
        )

    print(f"warning count: {len(expected)}")
    print(f"disposition row count: {len(rows)}")
    print(f"validation warnings: {len(warnings)}")
    for item in warnings[:20]:
        print(json.dumps(item, ensure_ascii=False))

    if args.strict and warnings:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
