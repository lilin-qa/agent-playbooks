#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path


STATUS_PASS_RE = re.compile(r"\bPASS\b|PASS_WITH_|PASS_BACKEND", re.I)
NOT_RUN_RE = re.compile(r"NOT_RUN|PENDING|BLOCKED|SKIPPED", re.I)

UI_TERMS = [
    "web ui", "ui", "page", "modal", "dialog", "form", "checkbox", "textarea",
    "button", "click", "hover", "figma", "screenshot", "png", "app",
    "页面", "弹窗", "勾选", "取消", "输入框", "按钮", "回显", "截图", "设计",
]
UI_ENTRY_TERMS = [
    "entry", "entrance", "button", "menu", "more", "tab", "link", "card action",
    "action", "click", "tap", "disabled", "hidden", "visible", "empty state",
    "navigate", "redirect", "open", "入口", "按钮", "菜单", "更多", "操作",
    "选项", "标签页", "链接", "卡片", "点击", "跳转", "进入", "打开",
    "禁用", "置灰", "隐藏", "可见", "空态", "无选项",
]
API_TERMS = [
    "api", "backend", "contract", "rpc", "request", "response", "detail",
    "payload", "json", "接口", "后端", "请求", "响应", "详情", "契约",
]
FIELD_TERMS = [
    "field", "config", "option", "status", "marker", "checkbox", "textarea",
    "input", "range", "version", "字段", "配置", "选项", "状态", "标记",
    "输入", "版本", "区间",
]
CREATE_TERMS = ["create", "new", "add", "新增", "新建", "创建", "增加"]
EDIT_TERMS = ["edit", "modify", "revision", "修改", "编辑", "变更"]
CLEAR_TERMS = ["clear", "empty", "optional", "not required", "清空", "非必填", "可选", "留空"]
ECHO_TERMS = ["echo", "detail", "persist", "回显", "详情", "持久", "保存"]
RANGE_TERMS = ["range", "multi", "multiple", "区间", "多个", "多值", "每行"]
UI_EVIDENCE_TERMS = [
    "screenshot", "png", "playwright", "chrome", "web ui", "app ui", "xml", "figma",
    "browser", "dom", "accessibility", "aria", "locator", "screencast",
    "截图", "页面", "弹窗", "录屏", "视频", "浏览器", "可访问性",
]
API_ONLY_EVIDENCE_TERMS = [
    "api", "backend", "contract", "rpc", "request", "response", "payload", "json",
    "nas", "database", "db", "log", "config file", "filesystem", "endpoint",
    "接口", "后端", "请求", "响应", "契约", "落盘", "数据库", "日志", "配置文件",
]
SIMILAR_CONCEPT_SEPARATORS = [
    "/", "、", "和", "与", "及", "或", "以及", "and", "or", " vs ", " versus ",
]


def split_md_row(line: str) -> list[str]:
    line = line.lstrip("\ufeff").strip()
    if not line.startswith("|"):
        return []
    cells: list[str] = []
    current: list[str] = []
    escaped = False
    for ch in line[1:]:
        if ch == "\\" and not escaped:
            escaped = True
            current.append(ch)
            continue
        if ch == "|" and not escaped:
            cells.append("".join(current).strip())
            current = []
        else:
            current.append(ch)
        escaped = False
    return cells


def is_header(cells: list[str]) -> bool:
    normalized = {c.strip().lower() for c in cells}
    return bool({"row id", "row", "id", "requirement", "需求", "状态", "status"} & normalized)


def parse_matrix(path: Path) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    header: list[str] | None = None
    for raw in path.read_text(encoding="utf-8-sig").splitlines():
        cells = split_md_row(raw)
        if not cells:
            continue
        if all(re.fullmatch(r":?-{3,}:?", c or "") for c in cells):
            continue
        if header is None and is_header(cells):
            header = [re.sub(r"\s+", " ", c).strip() for c in cells]
            continue
        if header and len(cells) >= len(header):
            item = {header[i]: cells[i] for i in range(len(header))}
            row_id = item.get("Row ID") or item.get("ID") or item.get("Row") or item.get("行 ID") or cells[0]
            requirement = item.get("Requirement") or item.get("需求") or (cells[1] if len(cells) > 1 else "")
            status = item.get("Current Status") or item.get("Status") or item.get("状态") or ""
            evidence = (
                item.get("Latest Evidence / Decision")
                or item.get("Evidence")
                or item.get("证据")
                or item.get("最新证据")
                or " ".join(cells)
            )
            source = item.get("Source") or item.get("来源") or ""
            rows.append({
                "row_id": row_id,
                "requirement": requirement,
                "source": source,
                "status": status,
                "evidence": evidence,
            })
    return rows


def has_any(text: str, terms: list[str]) -> bool:
    low = text.lower()
    return any(t.lower() in low for t in terms)


def count_groups(text: str, groups: list[list[str]]) -> int:
    return sum(1 for group in groups if has_any(text, group))


def analyze_row(row: dict[str, str]) -> list[dict[str, str]]:
    row_id = row["row_id"]
    requirement = row["requirement"]
    status = row["status"]
    combined = " ".join([row["requirement"], row["source"], row["evidence"]])
    is_pass = bool(STATUS_PASS_RE.search(status)) and not NOT_RUN_RE.search(status)
    issues: list[dict[str, str]] = []

    behavior_groups = [CREATE_TERMS, EDIT_TERMS, CLEAR_TERMS, ECHO_TERMS, RANGE_TERMS]
    behavior_count = count_groups(combined, behavior_groups)
    ui = has_any(combined, UI_TERMS)
    ui_entry = has_any(combined, UI_ENTRY_TERMS)
    api = has_any(combined, API_TERMS)
    field = has_any(combined, FIELD_TERMS)
    has_ui_evidence = has_any(row["evidence"], UI_EVIDENCE_TERMS)
    api_only_evidence = has_any(row["evidence"], API_ONLY_EVIDENCE_TERMS) and not has_ui_evidence

    if is_pass and behavior_count >= 3 and field:
        issues.append({
            "severity": "error",
            "rule": "broad_field_workflow_marked_pass",
            "message": "A field/config workflow row is marked PASS while combining 3+ independently failing behavior groups. Split field presence, checked/unchecked or value/empty submit, echo, edit, clear, cancel, and boundary rules.",
        })

    if is_pass and has_any(combined, CREATE_TERMS) and has_any(combined, EDIT_TERMS) and field:
        issues.append({
            "severity": "error",
            "rule": "create_and_edit_combined_pass",
            "message": "Create and edit behavior are combined in one PASS row for a field/config requirement. Split create and edit coverage or make each branch traceable.",
        })

    if is_pass and ui_entry and api_only_evidence:
        issues.append({
            "severity": "error",
            "rule": "ui_entry_closed_by_api_evidence",
            "message": "A UI entry/action row is marked PASS using API/backend/NAS/log evidence without UI evidence. Split the UI entry from data/API coverage and keep the UI row non-PASS until UI evidence exists.",
        })

    if is_pass and ui_entry and not has_ui_evidence:
        issues.append({
            "severity": "error",
            "rule": "ui_entry_pass_without_ui_evidence",
            "message": "A UI entry/action row is marked PASS but evidence lacks browser/App/screenshot/DOM/accessibility proof. UI entry requirements must be closed with UI-layer evidence.",
        })

    if is_pass and ui and api:
        issues.append({
            "severity": "warning",
            "rule": "ui_api_evidence_layer_mixed",
            "message": "Row mixes UI and API/RPC/backend evidence. Confirm UI behavior is not being closed by API evidence; split evidence layers when the UI can fail independently.",
        })

    if is_pass and ui and not has_ui_evidence:
        issues.append({
            "severity": "warning",
            "rule": "ui_pass_without_ui_artifact",
            "message": "Row appears UI-facing and PASS, but the evidence text lacks clear UI artifact terms. Add screenshot/browser/App evidence or split backend-only coverage.",
        })

    if is_pass and re.fullmatch(r"[A-Z]+-[A-Z]+-\d+", row_id.strip()) and behavior_count >= 3:
        issues.append({
            "severity": "warning",
            "rule": "parent_like_row_id_with_many_behaviors",
            "message": "Parent-like row id contains many behavior groups. Consider atomized child rows such as A/B/C for independently failing behaviors.",
        })

    if ui_entry and has_any(requirement, SIMILAR_CONCEPT_SEPARATORS):
        issues.append({
            "severity": "warning",
            "rule": "similar_ui_concepts_may_need_split",
            "message": "A UI entry/action row names multiple similar concepts or alternatives. Confirm each independently failing entry, state, menu item, or action has its own atomic row or explicit disposition.",
        })

    for issue in issues:
        issue["row_id"] = row_id
        issue["requirement"] = requirement
        issue["status"] = status
    return issues


def main() -> int:
    parser = argparse.ArgumentParser(description="Check coverage matrix for non-atomic rows and evidence-layer substitution risks.")
    parser.add_argument("matrix", help="Path to coverage-matrix.md")
    parser.add_argument("--json", action="store_true", help="Emit JSON only")
    parser.add_argument("--strict", action="store_true", help="Return non-zero when any error is found")
    args = parser.parse_args()

    rows = parse_matrix(Path(args.matrix))
    issues = [issue for row in rows for issue in analyze_row(row)]
    errors = [i for i in issues if i["severity"] == "error"]
    result = {
        "matrix": str(Path(args.matrix)),
        "row_count": len(rows),
        "issue_count": len(issues),
        "error_count": len(errors),
        "issues": issues,
    }

    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print(f"rows: {len(rows)}")
        print(f"issues: {len(issues)}")
        print(f"errors: {len(errors)}")
        for issue in issues:
            print(f"[{issue['severity']}] {issue['row_id']} {issue['rule']}: {issue['message']}")

    return 1 if args.strict and errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
