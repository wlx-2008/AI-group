"""Summarize legacy B reports without inventing missing diagnostics."""
import argparse
import json
from pathlib import Path
from statistics import mean


def summarize(report):
    rows = report["results"]
    if not rows:
        raise ValueError("报告没有记录")
    total = len(rows)
    passed = sum(r.get("valid_plan") is True for r in rows)
    parsed = sum(r.get("json_object") is True for r in rows)
    times = [r["elapsed_ms"] for r in rows if type(r.get("elapsed_ms")) in (int, float)]
    errors = {}
    for row in rows:
        if not row.get("valid_plan"):
            reason = row.get("error_type", "未记录原因")
            errors[reason] = errors.get(reason, 0) + 1
    return {
        "count": total,
        "json_pass": parsed,
        "plan_pass": passed,
        "tool_name_pass_at_least": passed,
        "parameter_pass_at_least": passed,
        "independent_tool_and_parameter_results": "未单独记录；通过完整静态校验的计划同时通过工具名和参数检查，其余记录无法归因",
        "elapsed_ms": {"count": len(times), "mean": mean(times) if times else None,
                       "min": min(times) if times else None,
                       "max": max(times) if times else None},
        "failure_reasons": errors,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("reports", nargs="+", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    reports = [json.loads(p.read_text(encoding="utf-8-sig")) for p in args.reports]
    combined = {"results": [r for report in reports for r in report["results"]]}
    result = {"reports": {p.name: summarize(r) for p, r in zip(args.reports, reports)},
              "combined": summarize(combined)}
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()

