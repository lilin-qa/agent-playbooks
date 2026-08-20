#!/usr/bin/env python3
"""Validate a markdown source coverage matrix for testcase completeness."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REQUIRED_HEADERS = ["ID", "来源章节", "原始需求点", "类型", "处理结果", "XMind节点", "备注"]
VALID_STATUS = {"covered", "merged", "out-of-scope", "pending"}
TRACKED_TYPES = {"display", "interaction", "validation", "default", "option", "state", "permission", "branch", "error", "other"}

STATE_CHANGE_WORDS = (
    "配置",
    "设置",
    "编辑",
    "修改",
    "保存",
    "发布",
    "上线",
    "下线",
    "灰度",
    "内测",
    "开启",
    "关闭",
    "启用",
    "禁用",
    "安装",
    "卸载",
    "更新",
    "回滚",
    "授权",
    "取消授权",
    "导入",
    "导出",
    "迁移",
)

WORKFLOW_FACT_WORDS = {
    "entry": ("入口", "进入", "打开"),
    "submit": ("保存", "提交", "应用", "确认"),
    "post_state": ("展示", "显示", "状态", "生效"),
    "echo": ("回显", "重新进入", "再次打开", "持久"),
    "cancel": ("取消", "关闭", "不保存"),
    "failure": ("失败", "校验", "错误", "冲突", "不可用"),
    "permission": ("权限", "管理员", "角色"),
}


def _split_row(line: str) -> list[str]:
    return [part.strip() for part in line.strip().strip("|").split("|")]


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate a markdown source coverage matrix."
    )
    parser.add_argument("matrix_file", help="Path to the markdown coverage matrix")
    parser.add_argument("--strict", action="store_true", help="Return non-zero on warnings")
    args = parser.parse_args()

    matrix_path = Path(args.matrix_file).expanduser().resolve()
    if not matrix_path.exists():
        print(f"file not found: {matrix_path}", file=sys.stderr)
        return 2

    lines = matrix_path.read_text(encoding="utf-8").splitlines()
    table_lines = [line for line in lines if line.strip().startswith("|")]
    if len(table_lines) < 3:
        print("no valid markdown table found", file=sys.stderr)
        return 2

    header = _split_row(table_lines[0])
    if header != REQUIRED_HEADERS:
        print(json.dumps({"error": "invalid_headers", "found": header}, ensure_ascii=False))
        return 2

    bad_rows = []
    state_change_rows = []
    total_rows = 0
    status_counts = {k: 0 for k in VALID_STATUS}
    seen_ids = set()
    type_counts = {k: 0 for k in TRACKED_TYPES}

    for raw in table_lines[2:]:
        cols = _split_row(raw)
        if len(cols) != len(REQUIRED_HEADERS):
            bad_rows.append({"warning": "column_count_mismatch", "row": raw})
            continue

        total_rows += 1
        row = dict(zip(REQUIRED_HEADERS, cols))
        row_id = row["ID"]
        row_type = row["类型"]
        status = row["处理结果"]
        if row_id in seen_ids:
            bad_rows.append({"warning": "duplicate_id", "row": row})
        else:
            seen_ids.add(row_id)
        if status not in VALID_STATUS:
            bad_rows.append({"warning": "invalid_status", "row": row})
            continue
        if row_type not in TRACKED_TYPES:
            bad_rows.append({"warning": "invalid_type", "row": row})
        else:
            type_counts[row_type] += 1

        status_counts[status] += 1
        if not row["ID"] or not row["来源章节"] or not row["原始需求点"] or not row["类型"]:
            bad_rows.append({"warning": "missing_required_field", "row": row})
        if status in {"covered", "merged"} and not row["XMind节点"]:
            bad_rows.append({"warning": "missing_xmind_node", "row": row})
        if status in {"out-of-scope", "pending"} and not row["备注"]:
            bad_rows.append({"warning": "missing_reason", "row": row})
        text_blob = " ".join([row["来源章节"], row["原始需求点"], row["XMind节点"], row["备注"]])
        if any(word in text_blob for word in STATE_CHANGE_WORDS):
            state_change_rows.append(row)

    if state_change_rows:
        combined_text = "\n".join(
            " ".join([row["来源章节"], row["原始需求点"], row["XMind节点"], row["备注"]])
            for row in state_change_rows
        )
        for category, words in WORKFLOW_FACT_WORDS.items():
            if not any(word in combined_text for word in words):
                bad_rows.append(
                    {
                        "warning": "state_change_workflow_fact_missing",
                        "category": category,
                        "hint": f"state-changing rows exist but no {category} fact was found; add covered/pending rows if source is undefined",
                    }
                )

    print(f"matrix row count: {total_rows}")
    print(json.dumps({"status_counts": status_counts}, ensure_ascii=False))
    print(json.dumps({"type_counts": type_counts}, ensure_ascii=False))
    print(json.dumps({"state_change_row_count": len(state_change_rows)}, ensure_ascii=False))
    print(f"warnings: {len(bad_rows)}")
    for item in bad_rows[:10]:
        print(json.dumps(item, ensure_ascii=False))

    if args.strict and bad_rows:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
