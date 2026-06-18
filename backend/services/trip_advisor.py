"""出行建议文案：规则兜底 + 大模型生成。"""

from __future__ import annotations

from typing import Any

from config import PREFERENCE_LABELS
from services.llm_client import LLMError, chat_completion, is_llm_available
from services.trip_planner import ADVICE_TEMPLATES

SYSTEM_PROMPT = """你是武汉公交出行助手。根据用户起终点、出行偏好和路线方案，给出简洁、实用、友好的中文出行建议。
要求：
1. 3~5 句话，不超过 200 字
2. 点明推荐线路要点、预计耗时、换乘与步行情况
3. 结合用户偏好给出 1 条实用提示（如错峰、带伞、预留换乘时间）
4. 不要编造不存在的线路或站点
5. 语气自然，像真人客服"""


def build_route_context(route: dict[str, Any]) -> str:
    segments = route.get("segments") or []
    seg_text = "\n".join(f"- {s.get('desc', '')}" for s in segments if s.get("desc"))
    pref = route.get("preference", "")
    pref_label = PREFERENCE_LABELS.get(pref, pref)
    return f"""起点：{route.get('origin', '')}
终点：{route.get('destination', '')}
出行偏好：{pref_label}
推荐线路摘要：{route.get('route_summary', '')}
预计时间：{route.get('duration_minutes', '')} 分钟
换乘次数：{route.get('transfer_count', '')} 次
步行距离：{route.get('walking_distance_m', '')} 米
参考票价：{route.get('fare', '')}
分段详情：
{seg_text or '无'}"""


def rule_advice(route: dict[str, Any]) -> str:
    pref = route.get("preference", "time_shortest")
    base = ADVICE_TEMPLATES.get(pref, "已为您生成出行方案。")
    return (
        f"{base} "
        f"全程约 {route.get('duration_minutes', '?')} 分钟，"
        f"换乘 {route.get('transfer_count', 0)} 次，"
        f"步行约 {route.get('walking_distance_m', 0)} 米，"
        f"参考票价 {route.get('fare', '以实际为准')}。"
    )


def llm_advice(route: dict[str, Any], extra_context: str = "") -> dict[str, Any]:
    """调用大模型生成出行建议，失败则回退规则。"""
    user_content = build_route_context(route)
    if extra_context.strip():
        user_content += f"\n\n用户补充说明：{extra_context.strip()}"

    if not is_llm_available():
        return {
            "advice": rule_advice(route),
            "advice_source": "rule",
            "llm_available": False,
        }

    try:
        text = chat_completion([
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_content},
        ])
        return {
            "advice": text,
            "advice_source": "llm",
            "llm_available": True,
            "llm_model": route.get("_llm_model"),
        }
    except LLMError:
        return {
            "advice": rule_advice(route),
            "advice_source": "rule",
            "llm_available": True,
            "llm_error": "大模型调用失败，已使用规则建议",
        }
