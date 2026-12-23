"""Explicit live validation. Calls DashScope and may incur API charges.

Run from the repository root with --tool-meta pointing to D's JSON snapshot.
Only summaries are written. No credentials, raw responses or prompts are logged.
"""
import argparse
import json
from pathlib import Path
import time

from rescue_agent.contracts import Plan
from rescue_agent.model_adapter import request_json
from rescue_agent.plan_validator import validate_plan
from rescue_agent.prompts import build_system_prompt, build_user_prompt

FIXED_TASKS = (
    "计算 35 乘以 18",
    "计算 12 加 28",
    "计算 90 减 17",
    "计算 8 乘以 9",
    "计算 144 除以 12",
    "计算 (3 + 5) * 7",
    "计算 100 - 25",
    "计算 16 + 24 + 8",
    "计算 72 / 8",
    "计算 11 * 11",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tool-meta", required=True, type=Path)
    parser.add_argument("--count", type=int, choices=(1, 10), default=10)
    parser.add_argument("--suite", choices=("fixed", "repeat"), default="fixed")
    parser.add_argument("--report", type=Path, default=Path("b_model_report.json"))
    args = parser.parse_args()
    meta = json.loads(args.tool_meta.read_text(encoding="utf-8-sig"))
    system = build_system_prompt(meta)
    # Use a neutral arithmetic tool only if advertised by D's catalog.
    if "calc.eval" not in {tool["tool_id"] for tool in meta["tools"]}:
        parser.error("工具目录没有 calc.eval，请先与 D 确认固定测试任务")
    tasks = (FIXED_TASKS[:args.count] if args.suite == "fixed"
             else (FIXED_TASKS[0],) * args.count)
    rows = []
    for index, objective in enumerate(tasks, 1):
        user = build_user_prompt(objective)
        start = time.monotonic()
        row = {"case": index, "json_object": False, "valid_plan": False}
        try:
            data = request_json(system_prompt=system, user_prompt=user)
            row["json_object"] = True
            plan = Plan.from_dict(data)
            if plan.objective != objective:
                raise ValueError("objective changed")
            validate_plan(plan=plan, tool_meta=meta)
            row["valid_plan"] = True
        except Exception as exc:
            # Avoid storing provider messages or raw model output in reports.
            row["error_type"] = type(exc).__name__
        row["elapsed_ms"] = round((time.monotonic() - start) * 1000)
        rows.append(row)
        print(f"{index}/{args.count}: JSON={row['json_object']} plan={row['valid_plan']}")
    report = {"test": args.suite, "count": args.count, "results": rows}
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0 if all(row["valid_plan"] for row in rows) else 1


if __name__ == "__main__":
    raise SystemExit(main())

