# B 模块使用与集成说明

Windows 全量离线测试建议使用 `python -X utf8 -m unittest discover -s rescue_agent/tests`，以便测试读取 UTF-8 日志。

## 依赖

需要 Python 3.10 或更高版本，运行环境须包含团队的 contracts.py、binding.py、plan_validator.py。将本分支的 model_adapter.py、prompts.py 和 tests 下 B 测试文件放入共创项目的 rescue_agent 对应位置，由 A 审核集成。

真实调用需要网络及环境变量 DASHSCOPE_API_KEY。可选变量 DASHSCOPE_MODEL、DASHSCOPE_BASE_URL、MODEL_API_TIMEOUT_S 分别控制模型、兼容接口基础地址和单次超时秒数。默认模型为 qwen-flash。密钥由本地环境配置，切勿写进仓库。

## 调用示例

\`\`\`python
from rescue_agent.model_adapter import request_json
from rescue_agent.prompts import build_system_prompt, build_user_prompt
from rescue_agent.contracts import Plan
from rescue_agent.plan_validator import validate_plan

# tool_meta 是 D 的 get_tool_meta() 快照字典
objective = "计算 35 乘以 18"
data = request_json(system_prompt=build_system_prompt(tool_meta),
                    user_prompt=build_user_prompt(objective))
plan = Plan.from_dict(data)
if plan.objective != objective:
    raise ValueError("模型修改了原始目标")
validate_plan(plan=plan, tool_meta=tool_meta)
\`\`\`

## 边界与异常

request_json 返回解析后的对象。格式错误最多尝试三次，网络和 HTTP 错误以共享 ModelOutputError 抛出。计划结构和静态工具参数由 Plan 和 validate_plan 检查，执行前还须解析引用并校验实际参数。规划语义、重规划决策和执行由对应模块负责。B 可接收上层构建的重规划提示词，保留既有契约，由 C 和 A 管理版本、已完成步骤及重试上限。

## 验证

在集成项目根目录运行 python -m unittest discover -s rescue_agent/tests -v。真实测试使用 python -m rescue_agent.tests.run_b_model_validation --tool-meta 路径 --count 10 --report 报告路径。使用 --suite repeat 重复同一输入，使用 --count 1 --objective 任务进行单条自定义测试。真实调用可能产生费用。

报告汇总使用 python -m rescue_agent.tests.summarize_b_reports，传入报告路径及 --output 输出路径。历史数据仅有计划整体校验结果，单项指标按整体通过记录推导。

