#!/usr/bin/env python3
"""Generate a source-ledger skeleton from a Markdown or plain-text source file."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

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
    "翻页",
    "页码",
    "排序",
    "筛选",
    "过滤",
    "搜索",
    "空状态",
    "暂无",
    "错误",
    "失败",
    "成功",
    "权限",
    "管理员",
    "通知",
    "弹窗",
)

STRUCTURE_SIGNALS = (
    "字段",
    "列表",
    "表格",
    "操作",
    "状态",
    "选项",
    "流程",
    "规则",
    "条件",
    "限制",
    "文案",
)

MATRIX_HEADERS = ["ID", "来源章节", "原始需求点", "类型", "处理结果", "XMind节点", "备注"]


def _escape_cell(value: str) -> str:
    return value.replace("|", "\\|").strip()


def _compact(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def _split_row(line: str) -> list[str]:
    return [part.strip() for part in line.strip().strip("|").split("|")]


def _is_separator_row(cols: list[str]) -> bool:
    return bool(cols) and all(re.fullmatch(r":?-{3,}:?", col) for col in cols)


def _parse_matrix(path: Path) -> list[dict[str, str]]:
    lines = path.read_text(encoding="utf-8").splitlines()
    table_lines = [line for line in lines if line.strip().startswith("|")]
    if len(table_lines) < 3:
        raise ValueError("no valid markdown matrix table found")
    header = _split_row(table_lines[0])
    if header != MATRIX_HEADERS:
        raise ValueError(f"invalid matrix headers: {header}")
    rows = []
    for raw in table_lines[2:]:
        cols = _split_row(raw)
        if _is_separator_row(cols):
            continue
        if len(cols) != len(header):
            continue
        rows.append(dict(zip(header, cols)))
    return rows


def _normalize_match_text(value: str) -> str:
    text = _compact(value)
    text = re.sub(r"[：:，,。；;、\\s\\-_/（）()“”\"'`]+", "", text)
    return text.lower()


def _auto_matrix_ids(text: str, matrix_rows: list[dict[str, str]]) -> str:
    source = _normalize_match_text(text)
    if not source:
        return ""
    matches = []
    for row in matrix_rows:
        point = _normalize_match_text(row.get("原始需求点", ""))
        if not point:
            continue
        if point in source or source in point:
            matches.append(row["ID"])
    return matches[0] if len(set(matches)) == 1 else ""


def _looks_like_json(path: Path, text: str) -> bool:
    suffix = path.suffix.lower()
    stripped = text.lstrip()
    return suffix == ".json" or stripped.startswith("{") or stripped.startswith("[")


def _looks_like_table_row(line: str) -> bool:
    stripped = line.strip()
    return stripped.startswith("|") and stripped.endswith("|") and stripped.count("|") >= 2


def _is_table_separator(line: str) -> bool:
    stripped = line.strip().strip("|")
    if not stripped:
        return False
    return all(re.fullmatch(r"\s*:?-{3,}:?\s*", part) for part in stripped.split("|"))


def _strip_markdown(line: str) -> str:
    text = line.strip()
    text = re.sub(r"^#{1,6}\s*", "", text)
    text = re.sub(r"^\s*[-*+]\s+", "", text)
    text = re.sub(r"^\s*\d+[.)、]\s+", "", text)
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    text = re.sub(r"`([^`]*)`", r"\1", text)
    return _compact(text)


def _is_heading(line: str) -> bool:
    return bool(re.match(r"^\s*#{1,6}\s+\S+", line))


def _is_list_item(line: str) -> bool:
    return bool(re.match(r"^\s*([-*+]|\d+[.)、])\s+\S+", line))


def _has_signal(text: str) -> bool:
    return any(signal in text for signal in REQUIREMENT_SIGNALS + STRUCTURE_SIGNALS)


def _table_cells(line: str) -> list[str]:
    return [_compact(cell) for cell in line.strip().strip("|").split("|")]


def iter_blocks(lines: list[str]) -> list[tuple[str, str, str]]:
    blocks: list[tuple[str, str, str]] = []
    heading_stack: list[str] = []
    table_headers: list[str] | None = None
    table_row_index = 0
    list_context_requires_extraction = False

    for line_number, raw in enumerate(lines, start=1):
        if not raw.strip():
            continue

        if _is_heading(raw):
            title = _strip_markdown(raw)
            level = len(re.match(r"^\s*(#{1,6})", raw).group(1))
            heading_stack = heading_stack[: level - 1]
            heading_stack.append(title)
            blocks.append(("/".join(heading_stack), title, "heading"))
            table_headers = None
            table_row_index = 0
            list_context_requires_extraction = False
            continue

        if _looks_like_table_row(raw):
            if _is_table_separator(raw):
                continue
            cells = _table_cells(raw)
            if table_headers is None:
                table_headers = cells
                table_row_index = 0
                continue
            table_row_index += 1
            pairs = []
            for idx, cell in enumerate(cells):
                header = table_headers[idx] if idx < len(table_headers) else f"列{idx + 1}"
                if cell:
                    pairs.append(f"{header}: {cell}")
            text = "；".join(pairs)
            if text:
                context = "/".join(heading_stack + [f"table-row-{table_row_index}"]) or f"line-{line_number}"
                blocks.append((context, text, "table-row"))
                list_context_requires_extraction = False
            continue

        table_headers = None
        table_row_index = 0

        text = _strip_markdown(raw)
        if not text:
            continue
        if _is_list_item(raw):
            context = "/".join(heading_stack + [f"list-line-{line_number}"]) or f"line-{line_number}"
            block_type = "context-list-item" if list_context_requires_extraction else "list-item"
            blocks.append((context, text, block_type))
            if _has_signal(text):
                list_context_requires_extraction = any(signal in text for signal in STRUCTURE_SIGNALS) or list_context_requires_extraction
        elif _has_signal(text):
            context = "/".join(heading_stack + [f"line-{line_number}"]) or f"line-{line_number}"
            blocks.append((context, text, "signal-line"))
            if any(signal in text for signal in STRUCTURE_SIGNALS):
                list_context_requires_extraction = True
        else:
            list_context_requires_extraction = False

    return blocks


def _json_path(parts: list[str]) -> str:
    return "/".join(parts) if parts else "$"


def _iter_json_strings(value, path: list[str]) -> list[tuple[str, str]]:
    blocks: list[tuple[str, str]] = []
    if isinstance(value, dict):
        for key, child in value.items():
            blocks.extend(_iter_json_strings(child, path + [str(key)]))
    elif isinstance(value, list):
        for idx, child in enumerate(value):
            blocks.extend(_iter_json_strings(child, path + [str(idx)]))
    elif isinstance(value, str):
        if value.strip():
            blocks.append((_json_path(path), value.strip()))
    return blocks


def iter_json_blocks(raw_text: str) -> list[tuple[str, str, str]]:
    data = json.loads(raw_text)
    blocks: list[tuple[str, str, str]] = []
    for path, text in _iter_json_strings(data, ["$"]):
        if "\n" in text or re.search(r"(^|\n)\s*(#{1,6}\s+|[-*+]\s+|\d+[.)、]\s+|\|.+\|)", text):
            nested = iter_blocks(text.splitlines())
            for source_block, nested_text, block_type in nested:
                blocks.append((f"{path}/{source_block}", nested_text, f"json-{block_type}"))
        elif _has_signal(text):
            blocks.append((path, text, "json-signal"))
    return blocks


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate a source-ledger skeleton.")
    parser.add_argument("source_file", help="Markdown, plain-text, or JSON source file")
    parser.add_argument("-o", "--output", help="Output ledger path. Defaults to stdout")
    parser.add_argument("--include-headings", action="store_true", help="Include headings even when they contain no requirement signal")
    parser.add_argument("--matrix", help="Optional coverage matrix used to conservatively auto-fill Matrix row IDs")
    args = parser.parse_args()

    source_path = Path(args.source_file).expanduser().resolve()
    if not source_path.exists():
        print(f"file not found: {source_path}", file=sys.stderr)
        return 2

    source_text = source_path.read_text(encoding="utf-8")
    if _looks_like_json(source_path, source_text):
        try:
            blocks = iter_json_blocks(source_text)
        except json.JSONDecodeError:
            blocks = iter_blocks(source_text.splitlines())
    else:
        blocks = iter_blocks(source_text.splitlines())

    matrix_rows: list[dict[str, str]] = []
    if args.matrix:
        try:
            matrix_rows = _parse_matrix(Path(args.matrix).expanduser().resolve())
        except ValueError as exc:
            print(f"failed to parse matrix: {exc}", file=sys.stderr)
            return 2
    rows = []
    seen: set[tuple[str, str]] = set()
    for source_block, text, block_type in blocks:
        if block_type == "heading" and not args.include_headings and not _has_signal(text):
            continue
        key = (source_block, text)
        if key in seen:
            continue
        seen.add(key)
        status = "extracted" if block_type.endswith("context-list-item") or _has_signal(text) else "pending"
        matrix_ids = _auto_matrix_ids(text, matrix_rows) if status == "extracted" and matrix_rows else ""
        rows.append((source_block, text, status, matrix_ids))

    output_lines = [
        "| Source block | Requirement-bearing text | Extraction status | Matrix row IDs | Notes |",
        "| --- | --- | --- | --- | --- |",
    ]
    for source_block, text, status, matrix_ids in rows:
        note = "auto-generated; fill matrix row IDs and verify status"
        output_lines.append(
            f"| {_escape_cell(source_block)} | {_escape_cell(text)} | {status} | {matrix_ids} | {note} |"
        )

    output = "\n".join(output_lines) + "\n"
    if args.output:
        Path(args.output).expanduser().resolve().write_text(output, encoding="utf-8")
    else:
        sys.stdout.write(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
