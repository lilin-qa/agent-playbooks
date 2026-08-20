#!/usr/bin/env python3
"""Validate that the trim-xmind-testcase-authoring skill package is complete."""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parents[1]
SKILL_MD = SKILL_DIR / "SKILL.md"
REQUIRED_REFERENCES = [
    "references/authoring-checklist.md",
    "references/evidence-template.md",
    "references/fact-extraction-patterns.md",
    "references/source-coverage-matrix-template.md",
    "references/source-ledger-template.md",
    "references/source-ledger-disposition-template.md",
    "references/testcase-template.md",
]
REQUIRED_SCRIPTS = [
    "scripts/check_coverage_matrix.py",
    "scripts/check_source_against_matrix.py",
    "scripts/check_source_ledger.py",
    "scripts/check_source_ledger_disposition.py",
    "scripts/generate_source_ledger.py",
    "scripts/lint_xmind_quality.py",
    "scripts/run_quality_gate.py",
    "scripts/test_source_ledger_pipeline.py",
    "scripts/triage_source_ledger_warnings.py",
    "scripts/validate_xmind.py",
]


def main() -> int:
    warnings = []
    if not SKILL_MD.exists():
        print(f"missing SKILL.md: {SKILL_MD}", file=sys.stderr)
        return 2

    skill_text = SKILL_MD.read_text(encoding="utf-8")
    for rel in REQUIRED_REFERENCES + REQUIRED_SCRIPTS:
        path = SKILL_DIR / rel
        if not path.exists():
            warnings.append({"warning": "missing_required_file", "path": rel})

    referenced = sorted(set(re.findall(r"(?:references|scripts)/[A-Za-z0-9_./-]+", skill_text)))
    for rel in referenced:
        if not (SKILL_DIR / rel).exists():
            warnings.append({"warning": "referenced_file_missing", "path": rel})

    for rel in REQUIRED_SCRIPTS:
        path = SKILL_DIR / rel
        if not path.exists():
            continue
        proc = subprocess.run([sys.executable, str(path), "--help"], text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if proc.returncode != 0:
            warnings.append({"warning": "script_help_failed", "path": rel, "exit_code": proc.returncode, "stderr": proc.stderr[:500]})

    regression = subprocess.run(
        [sys.executable, str(SKILL_DIR / "scripts/test_source_ledger_pipeline.py")],
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if regression.returncode != 0:
        warnings.append(
            {
                "warning": "source_ledger_regression_failed",
                "exit_code": regression.returncode,
                "stdout": regression.stdout,
                "stderr": regression.stderr,
            }
        )

    print(f"required references: {len(REQUIRED_REFERENCES)}")
    print(f"required scripts: {len(REQUIRED_SCRIPTS)}")
    print(f"referenced local files: {len(referenced)}")
    print(f"warnings: {len(warnings)}")
    for warning in warnings:
        print(warning)

    return 1 if warnings else 0


if __name__ == "__main__":
    raise SystemExit(main())
