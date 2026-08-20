#!/usr/bin/env python3
"""Heuristic lint for XMind testcase quality and evidence hygiene."""

from __future__ import annotations

import argparse
import json
import sys
import zipfile
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path

NS = {"x": "urn:xmind:xmap:xmlns:content:2.0"}

STRONG_EVIDENCE_WORDS = (
    "证据来源",
    "产品正文",
    "最新范围澄清",
    "设计稿",
    "设计交互",
    "已验证实现行为",
    "评审结论",
)

WEAK_EVIDENCE_WORDS = (
    "评论",
    "群消息",
    "口头",
    "猜测",
    "推断",
)

FOLLOWUP_WORDS = (
    "待确认",
    "后续补充",
    "暂不提测",
    "不提测",
)

COMBINED_STEP_WORDS = (
    "分别选择",
    "分别点击",
    "均可",
    "都可",
    "均能",
    "都能",
    "四种",
    "三种",
    "两个",
)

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
    "回滚",
    "授权",
    "取消授权",
    "导入",
    "导出",
    "迁移",
)

WORKFLOW_WORDS = (
    "入口",
    "进入",
    "打开",
    "保存",
    "提交",
    "应用",
    "确认",
    "生效",
    "展示",
    "显示",
    "状态",
    "回显",
    "重新进入",
    "再次打开",
    "取消",
    "关闭",
    "失败",
    "校验",
    "冲突",
    "不可用",
    "权限",
)


@dataclass
class CaseRecord:
    suite: str
    title: str
    step_count: int
    steps_text: str
    notes_chain: str
    has_strong_evidence: bool
    has_only_weak_evidence: bool
    has_followup_word: bool
    has_combined_step: bool
    state_change_workflow_thin: bool


def _topic_title(topic: ET.Element | None) -> str:
    if topic is None:
        return ""
    title_el = topic.find("x:title", NS)
    return title_el.text.strip() if title_el is not None and title_el.text else ""


def _topic_note(topic: ET.Element | None) -> str:
    if topic is None:
        return ""
    note_el = topic.find("x:notes/x:plain", NS)
    return note_el.text.strip() if note_el is not None and note_el.text else ""


def _has_priority_marker(topic: ET.Element) -> bool:
    for marker in topic.findall("x:marker-refs/x:marker-ref", NS):
        marker_id = marker.attrib.get("marker-id", "")
        if marker_id.startswith("priority-"):
            return True
    return False


def _children(topic: ET.Element) -> list[ET.Element]:
    return topic.findall("x:children/x:topics/x:topic", NS)


def _collect_cases(product_topic: ET.Element) -> list[CaseRecord]:
    records: list[CaseRecord] = []
    for suite in _children(product_topic):
        suite_title = _topic_title(suite)
        suite_note = _topic_note(suite)
        for case in _children(suite):
            if not _has_priority_marker(case):
                continue
            case_title = _topic_title(case)
            case_note = _topic_note(case)
            steps = _children(case)
            step_parts: list[str] = []
            for step in steps:
                step_parts.append(_topic_title(step))
                for expected in _children(step):
                    step_parts.append(_topic_title(expected))
            steps_text = "\n".join(step_parts)
            notes_chain = "\n".join(x for x in [suite_note, case_note] if x)
            has_strong = any(word in notes_chain for word in STRONG_EVIDENCE_WORDS)
            has_weak = any(word in notes_chain for word in WEAK_EVIDENCE_WORDS)
            has_followup = any(word in case_title or word in notes_chain for word in FOLLOWUP_WORDS)
            combined_text = "\n".join([case_title, steps_text])
            has_combined = any(word in steps_text for word in COMBINED_STEP_WORDS)
            is_state_change = any(word in combined_text for word in STATE_CHANGE_WORDS)
            has_submit_signal = any(word in combined_text for word in ("保存", "提交", "应用", "确认", "生效"))
            workflow_hits = sum(1 for word in WORKFLOW_WORDS if word in combined_text)
            state_change_workflow_thin = (
                is_state_change
                and has_submit_signal
                and workflow_hits < 4
                and "待确认" not in suite_title
            )
            records.append(
                CaseRecord(
                    suite=suite_title,
                    title=case_title,
                    step_count=len(steps),
                    steps_text=steps_text,
                    notes_chain=notes_chain,
                    has_strong_evidence=has_strong,
                    has_only_weak_evidence=(has_weak and not has_strong),
                    has_followup_word=has_followup,
                    has_combined_step=has_combined,
                    state_change_workflow_thin=state_change_workflow_thin,
                )
            )
    return records


def _is_followup_suite(suite: str) -> bool:
    return any(word in suite for word in FOLLOWUP_WORDS)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Lint an XMind testcase file for evidence and structure quality."
    )
    parser.add_argument("xmind_file", help="Absolute or relative path to the .xmind file")
    parser.add_argument("--limit", type=int, default=10, help="How many warnings to preview")
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Return non-zero when any warning is found",
    )
    args = parser.parse_args()

    xmind_path = Path(args.xmind_file).expanduser().resolve()
    if not xmind_path.exists():
        print(f"file not found: {xmind_path}", file=sys.stderr)
        return 2

    with zipfile.ZipFile(xmind_path, "r") as zf:
        content = zf.read("content.xml")
    root = ET.fromstring(content)
    product_topic = root.find("x:sheet/x:topic", NS)
    if product_topic is None:
        print("failed to locate root topic", file=sys.stderr)
        return 2

    records = _collect_cases(product_topic)

    missing_evidence = [r for r in records if not r.has_strong_evidence and not _is_followup_suite(r.suite)]
    weak_only = [r for r in records if r.has_only_weak_evidence]
    followup_in_main = [r for r in records if r.has_followup_word and not _is_followup_suite(r.suite)]
    one_step = [r for r in records if r.step_count <= 1 and not _is_followup_suite(r.suite)]
    oversized = [r for r in records if r.step_count > 6]
    combined_steps = [r for r in records if r.has_combined_step]
    workflow_thin = [r for r in records if r.state_change_workflow_thin]

    print(f"parsed testcase count: {len(records)}")
    print("warnings:")
    print(f"- missing strong evidence: {len(missing_evidence)}")
    print(f"- weak evidence only: {len(weak_only)}")
    print(f"- follow-up wording inside main suites: {len(followup_in_main)}")
    print(f"- one-step testcases: {len(one_step)}")
    print(f"- oversized testcases (>6 steps): {len(oversized)}")
    print(f"- combined option/state steps: {len(combined_steps)}")
    print(f"- thin state-changing workflows: {len(workflow_thin)}")
    print()

    preview = (
        [("missing_strong_evidence", x) for x in missing_evidence]
        + [("weak_evidence_only", x) for x in weak_only]
        + [("followup_in_main", x) for x in followup_in_main]
        + [("one_step", x) for x in one_step]
        + [("oversized", x) for x in oversized]
        + [("combined_option_or_state_step", x) for x in combined_steps]
        + [("thin_state_changing_workflow", x) for x in workflow_thin]
    )

    for label, record in preview[: args.limit]:
        print(
            json.dumps(
                {
                    "warning": label,
                    "suite": record.suite,
                    "title": record.title,
                    "step_count": record.step_count,
                },
                ensure_ascii=False,
            )
        )

    total_warnings = (
        len(missing_evidence)
        + len(weak_only)
        + len(followup_in_main)
        + len(one_step)
        + len(oversized)
        + len(combined_steps)
        + len(workflow_thin)
    )
    if args.strict and total_warnings:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
