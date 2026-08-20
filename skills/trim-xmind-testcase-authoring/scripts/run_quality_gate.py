#!/usr/bin/env python3
"""Run the TRIM XMind testcase authoring quality gate."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent


def warning_file_has_items(path: Path) -> bool:
    try:
        return bool(json.loads(path.read_text(encoding="utf-8")))
    except Exception:
        return True


def run(label: str, cmd: list[str]) -> dict[str, object]:
    print(f"== {label} ==")
    print(" ".join(cmd))
    proc = subprocess.run(cmd, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if proc.stdout:
        print(proc.stdout.rstrip())
    if proc.stderr:
        print(proc.stderr.rstrip(), file=sys.stderr)
    print(f"exit_code: {proc.returncode}")
    print()
    return {
        "label": label,
        "command": cmd,
        "exit_code": proc.returncode,
        "stdout": proc.stdout,
        "stderr": proc.stderr,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Run quality gates for an authored XMind testcase set.")
    parser.add_argument("--xmind", help="Path to generated .xmind testcase file")
    parser.add_argument("--matrix", help="Path to source coverage matrix markdown")
    parser.add_argument("--ledger", help="Path to source ledger markdown")
    parser.add_argument("--source", help="Optional source document export used to generate a temporary source ledger")
    parser.add_argument("--disposition", help="Optional source-ledger warning disposition markdown")
    parser.add_argument("--keep-generated-ledger", help="Write generated source ledger to this path instead of a temp file")
    parser.add_argument("--report", help="Write a JSON quality-gate report to this path")
    parser.add_argument("--warnings-dir", help="Directory for detailed warning JSON files from sub-checks")
    parser.add_argument("--strict-xmind-lint", action="store_true", help="Fail on XMind lint warnings")
    parser.add_argument("--skip-regression", action="store_true", help="Skip bundled source-ledger regression test")
    parser.add_argument("--skip-skill-package-check", action="store_true", help="Skip validation of bundled skill files")
    args = parser.parse_args()

    if not any([args.xmind, args.matrix, args.ledger, args.source]):
        parser.error("provide at least one of --xmind, --matrix, --ledger, or --source")

    failures = 0
    source_ledger_failure_pending = False
    checks: list[dict[str, object]] = []
    temp_dir: tempfile.TemporaryDirectory[str] | None = None
    ledger_path = Path(args.ledger).expanduser().resolve() if args.ledger else None

    if args.source:
        source_path = Path(args.source).expanduser().resolve()
        if args.keep_generated_ledger:
            generated_ledger = Path(args.keep_generated_ledger).expanduser().resolve()
        else:
            temp_dir = tempfile.TemporaryDirectory(prefix="trim-xmind-gate.")
            generated_ledger = Path(temp_dir.name) / "source-ledger.md"
        generate_cmd = [sys.executable, str(SCRIPT_DIR / "generate_source_ledger.py"), str(source_path)]
        if args.matrix:
            generate_cmd.extend(["--matrix", str(Path(args.matrix).expanduser().resolve())])
        generate_cmd.extend(["-o", str(generated_ledger)])
        result = run(
            "generate source ledger",
            generate_cmd,
        )
        checks.append(result)
        code = int(result["exit_code"])
        failures += int(code != 0)
        ledger_path = generated_ledger

    if ledger_path:
        cmd = [sys.executable, str(SCRIPT_DIR / "check_source_ledger.py"), str(ledger_path), "--strict"]
        if args.matrix:
            cmd.extend(["--matrix", str(Path(args.matrix).expanduser().resolve())])
        if args.warnings_dir:
            warnings_dir = Path(args.warnings_dir).expanduser().resolve()
            warnings_dir.mkdir(parents=True, exist_ok=True)
            source_ledger_warnings = warnings_dir / "source-ledger-warnings.json"
            cmd.extend(["--warnings-output", str(source_ledger_warnings)])
        result = run("check source ledger", cmd)
        checks.append(result)
        code = int(result["exit_code"])
        if code != 0:
            if args.disposition:
                source_ledger_failure_pending = True
            else:
                failures += 1
        if args.warnings_dir and args.matrix and source_ledger_warnings.exists():
            result = run(
                "triage source ledger warnings",
                [
                    sys.executable,
                    str(SCRIPT_DIR / "triage_source_ledger_warnings.py"),
                    str(source_ledger_warnings),
                    "--matrix",
                    str(Path(args.matrix).expanduser().resolve()),
                    "-o",
                    str(warnings_dir / "source-ledger-triage.json"),
                ],
            )
            checks.append(result)
            failures += int(int(result["exit_code"]) != 0)
            if args.disposition and warning_file_has_items(source_ledger_warnings):
                result = run(
                    "check source ledger warning disposition",
                    [
                        sys.executable,
                        str(SCRIPT_DIR / "check_source_ledger_disposition.py"),
                        str(Path(args.disposition).expanduser().resolve()),
                        "--warnings",
                        str(source_ledger_warnings),
                        "--matrix",
                        str(Path(args.matrix).expanduser().resolve()),
                        "--strict",
                    ],
                )
                checks.append(result)
                if int(result["exit_code"]) != 0:
                    failures += 1
                else:
                    source_ledger_failure_pending = False

    if args.matrix:
        result = run(
            "check coverage matrix",
            [
                sys.executable,
                str(SCRIPT_DIR / "check_coverage_matrix.py"),
                str(Path(args.matrix).expanduser().resolve()),
                "--strict",
            ],
        )
        checks.append(result)
        code = int(result["exit_code"])
        failures += int(code != 0)

    if args.xmind:
        xmind_path = Path(args.xmind).expanduser().resolve()
        result = run("validate xmind parser export", [sys.executable, str(SCRIPT_DIR / "validate_xmind.py"), str(xmind_path)])
        checks.append(result)
        code = int(result["exit_code"])
        failures += int(code != 0)
        lint_cmd = [sys.executable, str(SCRIPT_DIR / "lint_xmind_quality.py"), str(xmind_path)]
        if args.strict_xmind_lint:
            lint_cmd.append("--strict")
        result = run("lint xmind quality", lint_cmd)
        checks.append(result)
        code = int(result["exit_code"])
        failures += int(code != 0)

    if not args.skip_regression:
        result = run("source ledger pipeline regression", [sys.executable, str(SCRIPT_DIR / "test_source_ledger_pipeline.py")])
        checks.append(result)
        code = int(result["exit_code"])
        failures += int(code != 0)

    if not args.skip_skill_package_check:
        result = run("skill package validation", [sys.executable, str(SCRIPT_DIR / "validate_skill_package.py")])
        checks.append(result)
        code = int(result["exit_code"])
        failures += int(code != 0)

    if source_ledger_failure_pending:
        failures += 1

    if temp_dir is not None:
        temp_dir.cleanup()

    report = {
        "passed": failures == 0,
        "failure_count": failures,
        "inputs": {
            "xmind": str(Path(args.xmind).expanduser().resolve()) if args.xmind else "",
            "matrix": str(Path(args.matrix).expanduser().resolve()) if args.matrix else "",
            "ledger": str(ledger_path) if ledger_path else "",
            "source": str(Path(args.source).expanduser().resolve()) if args.source else "",
            "disposition": str(Path(args.disposition).expanduser().resolve()) if args.disposition else "",
        },
        "checks": checks,
    }
    if args.report:
        Path(args.report).expanduser().resolve().write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    if failures:
        print(f"QUALITY GATE FAILED: {failures} failing check(s)")
        return 1
    print("QUALITY GATE PASSED")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
