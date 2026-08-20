#!/usr/bin/env python3
"""Validate an XMind testcase file against the local xmind2testcase parser."""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import sys
from pathlib import Path

DEFAULT_PARSER_ROOTS = [
    Path(os.environ["XMIND2TESTCASE_ROOT"]) if os.environ.get("XMIND2TESTCASE_ROOT") else None,
    Path("xmind2testcases/webtool"),
    Path("xmind2testcase/webtool"),
]
REQUIRED_PACKAGES = ["flask", "arrow"]


def find_parser_root(explicit_root: str | None) -> Path | None:
    candidates = [Path(explicit_root)] if explicit_root else []
    candidates.extend(path for path in DEFAULT_PARSER_ROOTS if path is not None)
    for path in candidates:
        parser_file = path.expanduser() / "xmind2testcase" / "parser.py"
        if parser_file.exists():
            return path.expanduser().resolve()
    return None


def missing_packages() -> list[str]:
    return [package for package in REQUIRED_PACKAGES if importlib.util.find_spec(package) is None]


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Preview testcase names and steps parsed from an XMind file."
    )
    parser.add_argument("xmind_file", help="Absolute or relative path to the .xmind file")
    parser.add_argument(
        "--limit",
        type=int,
        default=12,
        help="How many parsed testcases to preview",
    )
    parser.add_argument(
        "--parser-root",
        help="Path to xmind2testcase webtool root. Defaults to XMIND2TESTCASE_ROOT or known local paths.",
    )
    args = parser.parse_args()

    parser_root = find_parser_root(args.parser_root)
    if parser_root is None:
        print(
            "xmind2testcase parser not found. Set XMIND2TESTCASE_ROOT to the webtool directory "
            "or pass --parser-root /path/to/xmind2testcases/webtool.",
            file=sys.stderr,
        )
        return 2

    missing = missing_packages()
    if missing:
        print(
            "xmind2testcase parser dependencies are missing: "
            + ", ".join(missing)
            + ". Do not auto-install them from this script. Ask the user to approve installation, "
            + f"then run: {sys.executable} -m pip install "
            + " ".join(missing),
            file=sys.stderr,
        )
        return 2

    sys.path.insert(0, str(parser_root))
    try:
        from xmind2testcase.utils import get_xmind_testcase_list  # type: ignore
    except Exception as exc:  # pragma: no cover
        print(f"failed to import local xmind2testcase parser: {exc}", file=sys.stderr)
        return 2

    xmind_path = Path(args.xmind_file).expanduser().resolve()
    if not xmind_path.exists():
        print(f"file not found: {xmind_path}", file=sys.stderr)
        return 2

    cases = get_xmind_testcase_list(str(xmind_path))
    print(f"parsed testcase count: {len(cases)}")
    print()

    one_step_cases = []
    no_expected_cases = []
    bad_title_cases = []
    oversized_cases = []

    for case in cases:
        suite = case.get("suite", "")
        name = case.get("name", "")
        steps = case.get("steps", [])
        if len(steps) <= 1:
            one_step_cases.append(name)
        if not name.startswith(f"{suite}-"):
            bad_title_cases.append(name)
        if len(steps) > 6:
            oversized_cases.append(name)
        for step_info in steps:
            if not step_info.get("expectedresults", "").strip():
                no_expected_cases.append(name)
                break

    print("warnings:")
    print(f"- one-step testcases: {len(one_step_cases)}")
    print(f"- testcase titles without suite prefix: {len(bad_title_cases)}")
    print(f"- testcases with empty expected result: {len(no_expected_cases)}")
    print(f"- oversized testcases (>6 steps): {len(oversized_cases)}")
    print()

    for case in cases[: args.limit]:
        print(
            json.dumps(
                {
                    "suite": case.get("suite"),
                    "name": case.get("name"),
                    "importance": case.get("importance"),
                    "step_count": len(case.get("steps", [])),
                    "steps": case.get("steps", [])[:3],
                },
                ensure_ascii=False,
            )
        )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
