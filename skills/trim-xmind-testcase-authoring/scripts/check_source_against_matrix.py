#!/usr/bin/env python3
"""Heuristic source-vs-matrix audit for missed nested requirement facts."""

from __future__ import annotations

import argparse
import re
from pathlib import Path


CHECKS = [
    {
        "name": "operation_edit",
        "source_any": ["操作", "编辑"],
        "matrix_any": ["编辑"],
        "hint": "source mentions edit/operation; matrix should include edit entry or edit behavior rows",
    },
    {
        "name": "operation_delete",
        "source_any": ["删除"],
        "matrix_any": ["删除"],
        "hint": "source mentions delete; matrix should include delete operation and outcomes",
    },
    {
        "name": "delete_confirmation",
        "source_any": ["确认删除", "不可恢复"],
        "matrix_any": ["确认删除", "不可恢复", "取消", "确定"],
        "hint": "delete confirmation text or cancel/confirm outcomes may be missing",
    },
    {
        "name": "gray_limit",
        "source_any": ["灰度上限", "已灰度"],
        "matrix_any": ["灰度上限", "已灰度"],
        "hint": "gray release child rules should include limit input and current-gray-count restriction",
    },
    {
        "name": "internal_test_group",
        "source_any": ["内测组", "系统内测组"],
        "matrix_any": ["内测组", "系统内测组", "多选"],
        "hint": "internal-test child rules should include group selection and multi-select",
    },
    {
        "name": "no_extra_input",
        "source_any": ["没有附加输入", "无附加输入"],
        "matrix_any": ["没有附加输入", "无附加输入", "不展示额外"],
        "hint": "status-specific no-extra-input behavior should be represented",
    },
    {
        "name": "confirmation_cancel_confirm",
        "source_any": ["取消", "确定"],
        "matrix_any": ["取消", "确定"],
        "hint": "confirmation dialog branches should include cancel and confirm outcomes",
    },
]


STRUCTURE_PATTERNS = [
    re.compile(r"(操作|配置|状态|选项|动作)\s*[:：]"),
    re.compile(r"(编辑|删除|上线配置|灰度|内测).{0,40}(需要|可|不能|没有|确认)"),
]


def compact(text: str) -> str:
    return re.sub(r"\s+", " ", text)


def main() -> int:
    parser = argparse.ArgumentParser(description="Heuristic source-vs-matrix audit for missed nested facts.")
    parser.add_argument("source_text", help="Source text file")
    parser.add_argument("coverage_matrix", help="Coverage matrix markdown file")
    args = parser.parse_args()

    source_path = Path(args.source_text)
    matrix_path = Path(args.coverage_matrix)
    source = compact(source_path.read_text(encoding="utf-8"))
    matrix = compact(matrix_path.read_text(encoding="utf-8"))

    warnings = []
    for check in CHECKS:
        source_hit = any(word in source for word in check["source_any"])
        matrix_hit = any(word in matrix for word in check["matrix_any"])
        if source_hit and not matrix_hit:
            warnings.append(
                {
                    "warning": check["name"],
                    "hint": check["hint"],
                    "source_terms": [word for word in check["source_any"] if word in source],
                }
            )

    nested_hits = [p.pattern for p in STRUCTURE_PATTERNS if p.search(source)]
    if nested_hits:
        print(f"nested_structure_signals: {len(nested_hits)}")
    print(f"source_chars: {len(source)}")
    print(f"matrix_chars: {len(matrix)}")
    print(f"warnings: {len(warnings)}")
    for warning in warnings:
        print(warning)

    return 1 if warnings else 0


if __name__ == "__main__":
    raise SystemExit(main())
