#!/usr/bin/env python3
"""Suggest matrix candidates for unmapped source-ledger warnings."""

from __future__ import annotations

import argparse
import json
import re
from difflib import SequenceMatcher
from pathlib import Path

MATRIX_HEADERS = ["ID", "来源章节", "原始需求点", "类型", "处理结果", "XMind节点", "备注"]


def split_row(line: str) -> list[str]:
    return [part.strip() for part in line.strip().strip("|").split("|")]


def parse_matrix(path: Path) -> list[dict[str, str]]:
    table_lines = [line for line in path.read_text(encoding="utf-8").splitlines() if line.strip().startswith("|")]
    if len(table_lines) < 3:
        raise ValueError("no valid markdown matrix table found")
    header = split_row(table_lines[0])
    if header != MATRIX_HEADERS:
        raise ValueError(f"invalid matrix headers: {header}")
    rows = []
    for raw in table_lines[2:]:
        cols = split_row(raw)
        if len(cols) == len(header):
            rows.append(dict(zip(header, cols)))
    return rows


def normalize(text: str) -> str:
    text = re.sub(r"\s+", "", text)
    text = re.sub(r"[：:，,。；;、\\-_/（）()“”\"'`{}]+", "", text)
    return text.lower()


def char_jaccard(a: str, b: str) -> float:
    set_a = set(a)
    set_b = set(b)
    if not set_a or not set_b:
        return 0.0
    return len(set_a & set_b) / len(set_a | set_b)


def longest_common_substring_ratio(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    prev = [0] * (len(b) + 1)
    best = 0
    for i, char_a in enumerate(a, start=1):
        curr = [0] * (len(b) + 1)
        for j, char_b in enumerate(b, start=1):
            if char_a == char_b:
                curr[j] = prev[j - 1] + 1
                best = max(best, curr[j])
        prev = curr
    return best / min(len(a), len(b))


def score(source: str, target: str) -> float:
    s = normalize(source)
    t = normalize(target)
    if not s or not t:
        return 0.0
    containment = 1.0 if s in t or t in s else 0.0
    return max(SequenceMatcher(None, s, t).ratio(), char_jaccard(s, t), containment, longest_common_substring_ratio(s, t))


def main() -> int:
    parser = argparse.ArgumentParser(description="Triage source-ledger warnings against a coverage matrix.")
    parser.add_argument("warnings_json", help="JSON file produced by check_source_ledger.py --warnings-output")
    parser.add_argument("--matrix", required=True, help="Coverage matrix markdown file")
    parser.add_argument("-o", "--output", help="Output JSON report. Defaults to stdout")
    parser.add_argument("--top", type=int, default=5, help="Candidate count per warning")
    args = parser.parse_args()

    warnings_path = Path(args.warnings_json).expanduser().resolve()
    matrix_path = Path(args.matrix).expanduser().resolve()
    warnings = json.loads(warnings_path.read_text(encoding="utf-8"))
    matrix_rows = parse_matrix(matrix_path)

    items = []
    for warning in warnings:
        row = warning.get("row", {})
        source_text = row.get("Requirement-bearing text", "")
        candidates = []
        for matrix_row in matrix_rows:
            candidate_text = " ".join(
                [
                    matrix_row.get("来源章节", ""),
                    matrix_row.get("原始需求点", ""),
                    matrix_row.get("XMind节点", ""),
                    matrix_row.get("备注", ""),
                ]
            )
            candidate_score = score(source_text, candidate_text)
            if candidate_score > 0:
                candidates.append(
                    {
                        "score": round(candidate_score, 4),
                        "id": matrix_row.get("ID", ""),
                        "source_section": matrix_row.get("来源章节", ""),
                        "requirement": matrix_row.get("原始需求点", ""),
                        "status": matrix_row.get("处理结果", ""),
                        "xmind_node": matrix_row.get("XMind节点", ""),
                    }
                )
        candidates.sort(key=lambda item: item["score"], reverse=True)
        best = candidates[0]["score"] if candidates else 0.0
        if best >= 0.85:
            triage = "likely-covered-expression-mismatch"
        elif best >= 0.55:
            triage = "needs-human-review"
        else:
            triage = "likely-missing-or-non-requirement"
        items.append(
            {
                "warning": warning.get("warning", ""),
                "row_number": warning.get("row_number", ""),
                "source_block": row.get("Source block", ""),
                "source_text": source_text,
                "triage": triage,
                "candidates": candidates[: args.top],
            }
        )

    summary = {}
    for item in items:
        summary[item["triage"]] = summary.get(item["triage"], 0) + 1

    report = {
        "warning_count": len(items),
        "summary": summary,
        "items": items,
    }
    output = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        Path(args.output).expanduser().resolve().write_text(output, encoding="utf-8")
    else:
        print(output, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
