"""
测试大模型是否配置正确（无需前端）

用法:
  cd backend
  python scripts/test_llm.py
  python scripts/test_llm.py --trip   # 模拟出行建议 prompt
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import LLM_API_BASE, LLM_API_KEY, LLM_ENABLED, LLM_MODEL
from services.llm_client import LLMError, chat_completion, is_llm_available
from services.trip_advisor import llm_advice


def main() -> None:
    parser = argparse.ArgumentParser(description="测试大模型连接")
    parser.add_argument("--trip", action="store_true", help="用出行建议场景测试")
    args = parser.parse_args()

    print("=== 大模型配置 ===")
    print(f"LLM_ENABLED : {LLM_ENABLED}")
    print(f"LLM_API_BASE: {LLM_API_BASE}")
    print(f"LLM_MODEL   : {LLM_MODEL}")
    print(f"LLM_API_KEY : {'已配置 (' + LLM_API_KEY[:8] + '...)' if LLM_API_KEY else '未配置'}")
    print(f"可用        : {is_llm_available()}")

    if not is_llm_available():
        print("\n请先在项目根目录 .env 中配置 LLM_API_KEY / LLM_API_BASE / LLM_MODEL")
        raise SystemExit(1)

    if args.trip:
        route = {
            "origin": "武昌火车站",
            "destination": "光谷广场",
            "preference": "time_shortest",
            "route_summary": "地铁4号线 → 2号线",
            "duration_minutes": 45,
            "transfer_count": 1,
            "walking_distance_m": 600,
            "fare": "4元",
            "segments": [{"desc": "步行至地铁站"}, {"desc": "乘坐地铁4号线"}],
        }
        print("\n=== 出行建议测试 ===")
        result = llm_advice(route, extra_context="带老人出行，尽量少步行")
        print(f"来源: {result['advice_source']}")
        print(f"建议: {result['advice']}")
        return

    print("\n=== 简单对话测试 ===")
    try:
        text = chat_completion([
            {"role": "user", "content": "用一句话介绍武汉公交出行助手能做什么"},
        ], max_tokens=200)
        print("回复:", text)
        print("\n大模型连接成功！")
    except LLMError as exc:
        print(f"\n失败: {exc}")
        raise SystemExit(1) from exc


if __name__ == "__main__":
    main()
