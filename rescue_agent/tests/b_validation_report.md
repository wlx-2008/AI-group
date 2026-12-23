# B 模块验证记录

## 离线验证

基于共创仓库中的 contracts.py、binding.py、plan_validator.py 在本地隔离副本运行。

- 命令：`python -m unittest discover -s rescue_agent/tests -v`
- 结果：12 项通过。
- 覆盖 JSON 修复、三次尝试上限、缺少密钥、共享异常、超时参数及提示词。
- 网络调用使用模拟，尚未验证真实模型输出。

## 真实模型验证

待本地运行。需要共创项目的共享契约、校验器及 D 提供的工具目录快照。
在项目根目录运行，工具目录须包含 calc.eval。

```powershell
python -m rescue_agent.tests.run_b_model_validation --tool-meta "工具目录快照的完整路径" --count 1 --report b_single_report.json
python -m rescue_agent.tests.run_b_model_validation --tool-meta "工具目录快照的完整路径" --count 10 --report b_batch_report.json
python -m rescue_agent.tests.run_b_model_validation --tool-meta "工具目录快照的完整路径" --count 10 --suite repeat --report b_repeat_report.json
```

默认批量使用 10 条固定算术任务，repeat 使用同一输入重复 10 次。每次请求可能发生格式修复重试并产生费用。报告只记录解析和计划校验结果、耗时与错误类型。模型输出的语义仍需结合用户目标人工复核。

