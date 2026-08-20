#!/usr/bin/env python3
"""Regression tests for source-ledger generation and validation."""

from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
GENERATE = SCRIPT_DIR / "generate_source_ledger.py"
CHECK = SCRIPT_DIR / "check_source_ledger.py"


def run(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)


def assert_contains(text: str, needle: str) -> None:
    if needle not in text:
        raise AssertionError(f"missing expected text: {needle}\n{text}")


def main() -> int:
    with tempfile.TemporaryDirectory(prefix="trim-source-ledger-test.") as tmp:
        tmpdir = Path(tmp)
        source = tmpdir / "source.json"
        ledger = tmpdir / "ledger.md"
        matrix = tmpdir / "matrix.md"
        mapped = tmpdir / "ledger-mapped.md"

        source.write_text(
            """{"data":{"blocks":[{"text":"已配置列表展示列表字段：\\n- ID：自增\\n- 标题\\n- 状态：上线/下线/内测/灰度\\n安全及稳定性更新配置分页展示\\n操作：\\n- 编辑\\n- 上线配置\\n  - 内测：需要同时选择系统内测组，可多选。\\n  - 灰度：需要输入灰度上限，可二次调整，调整时不能比当前已灰度的数量少。\\n- 删除\\n  - 确认删除吗？此操作不可恢复。取消/确定"}]}}""",
            encoding="utf-8",
        )
        matrix.write_text(
            "\n".join(
                [
                    "| ID | 来源章节 | 原始需求点 | 类型 | 处理结果 | XMind节点 | 备注 |",
                    "| --- | --- | --- | --- | --- | --- | --- |",
                    "| R-001 | 后台-列表 | 已配置列表展示列表字段 | display | covered | 运营后台配置-安全及稳定性更新已配置列表字段 | 产品正文 |",
                    "| R-002 | 后台-列表 | ID 自增 | state | covered | 运营后台配置-安全及稳定性更新列表ID自增 | 产品正文 |",
                    "| R-003 | 后台-列表 | 标题字段展示 | display | covered | 运营后台配置-安全及稳定性更新已配置列表字段 | 产品正文 |",
                    "| R-004 | 后台-列表 | 状态字段展示上线/下线/内测/灰度 | display | covered | 运营后台配置-安全及稳定性更新已配置列表字段 | 产品正文 |",
                    "| R-005 | 后台-列表 | 安全及稳定性更新配置分页展示 | display | covered | 运营后台配置-安全及稳定性更新列表分页展示 | 产品正文 |",
                    "| R-006 | 后台-操作 | 操作包含编辑 | interaction | covered | 运营后台配置-安全及稳定性更新编辑入口 | 产品正文 |",
                    "| R-007 | 后台-上线配置 | 操作包含上线配置 | interaction | covered | 运营后台配置-安全及稳定性更新上线配置 | 产品正文 |",
                    "| R-008 | 后台-上线配置 | 内测需要选择系统内测组且可多选 | interaction | covered | 运营后台配置-安全及稳定性更新内测上线配置 | 产品正文 |",
                    "| R-009 | 后台-上线配置 | 灰度上限输入、二次调整和下限限制 | validation | covered | 运营后台配置-安全及稳定性更新灰度上线配置 | 产品正文 |",
                    "| R-010 | 后台-操作 | 操作包含删除 | interaction | covered | 运营后台配置-安全及稳定性更新删除确认 | 产品正文 |",
                    "| R-011 | 后台-删除 | 删除确认文案和取消/确定 | interaction | covered | 运营后台配置-安全及稳定性更新删除确认 | 产品正文 |",
                ]
            )
            + "\n",
            encoding="utf-8",
        )

        generated = run([sys.executable, str(GENERATE), str(source), "-o", str(ledger)])
        if generated.returncode != 0:
            raise AssertionError(generated.stderr or generated.stdout)
        ledger_text = ledger.read_text(encoding="utf-8")
        for expected in [
            "ID：自增 | extracted",
            "标题 | extracted",
            "状态：上线/下线/内测/灰度 | extracted",
            "安全及稳定性更新配置分页展示 | extracted",
            "内测：需要同时选择系统内测组，可多选。 | extracted",
            "灰度：需要输入灰度上限，可二次调整，调整时不能比当前已灰度的数量少。 | extracted",
            "确认删除吗？此操作不可恢复。取消/确定 | extracted",
        ]:
            assert_contains(ledger_text, expected)

        unmapped = run([sys.executable, str(CHECK), str(ledger), "--matrix", str(matrix), "--strict"])
        if unmapped.returncode == 0:
            raise AssertionError("unmapped generated ledger should fail strict validation")
        assert_contains(unmapped.stdout, "extracted_without_matrix_rows")

        lines = ledger.read_text(encoding="utf-8").splitlines()
        row_ids = ["R-001", "R-002", "R-003", "R-004", "R-005", "R-006", "R-007", "R-008", "R-009", "R-010", "R-011"]
        mapped_lines = lines[:2]
        for line, row_id in zip(lines[2:], row_ids):
            mapped_lines.append(line.replace(" |  | auto-generated", f" | {row_id} | auto-generated"))
        mapped.write_text("\n".join(mapped_lines) + "\n", encoding="utf-8")

        checked = run([sys.executable, str(CHECK), str(mapped), "--matrix", str(matrix), "--strict"])
        if checked.returncode != 0:
            raise AssertionError(checked.stdout + checked.stderr)
        assert_contains(checked.stdout, "warnings: 0")

        auto_mapped = tmpdir / "ledger-auto-mapped.md"
        generated_with_matrix = run([sys.executable, str(GENERATE), str(source), "--matrix", str(matrix), "-o", str(auto_mapped)])
        if generated_with_matrix.returncode != 0:
            raise AssertionError(generated_with_matrix.stderr or generated_with_matrix.stdout)
        auto_text = auto_mapped.read_text(encoding="utf-8")
        assert_contains(auto_text, "安全及稳定性更新配置分页展示 | extracted | R-005")
        assert_contains(auto_text, "标题 | extracted | R-003")
        assert_contains(auto_text, "确认删除吗？此操作不可恢复。取消/确定 | extracted |  |")

    print("source-ledger pipeline regression passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
