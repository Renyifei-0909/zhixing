"""出行建议 API：高德规划 + 规则/大模型建议 + 查询记录。"""

from __future__ import annotations

from flask import Blueprint, request, session

from config import LLM_MODEL, PREFERENCE_LABELS
from services.amap_client import AmapError
from services.llm_client import LLMError, chat_completion, is_llm_available
from services.trip_advisor import SYSTEM_PROMPT, build_route_context, llm_advice, rule_advice
from services.trip_log import get_trip_log, list_trip_logs, save_trip_log
from services.trip_planner import suggest_trip
from utils.response import fail, ok

trip_bp = Blueprint("trip", __name__, url_prefix="/api/trip")


def _parse_body() -> dict:
    return request.get_json(silent=True) or {}


def _session_user_id() -> int | None:
    return session.get("user_id")


@trip_bp.get("/preferences")
def list_preferences():
    return ok([
        {"value": k, "label": v}
        for k, v in PREFERENCE_LABELS.items()
    ])


@trip_bp.get("/llm/status")
def llm_status():
    """大模型配置状态（供前端/调试）。"""
    from config import LLM_API_BASE, LLM_MODEL
    return ok({
        "enabled": is_llm_available(),
        "model": LLM_MODEL if is_llm_available() else None,
        "api_base": LLM_API_BASE if is_llm_available() else None,
    })


@trip_bp.post("/suggest")
def trip_suggest():
    """
    基础出行规划（高德 + 规则建议，不调用大模型）
    请求体: origin, destination, preference, save_log(可选, 默认 true)
    """
    body = _parse_body()
    origin = body.get("origin", "")
    destination = body.get("destination", "")
    preference = body.get("preference", "time_shortest")
    save_log = body.get("save_log", True)

    try:
        route = suggest_trip(origin, destination, preference)
        route["advice"] = rule_advice(route)
        route["advice_source"] = "rule"

        log_id = None
        if save_log:
            log_id = save_trip_log(route, user_id=_session_user_id(), advice_source="rule")
        route["log_id"] = log_id
        return ok(route)
    except ValueError as exc:
        return fail(str(exc))
    except AmapError as exc:
        return fail(str(exc), 502)
    except Exception as exc:
        return fail(f"服务异常: {exc}", 500)


@trip_bp.post("/advise")
def trip_advise():
    """
    完整出行建议（高德规划 + 大模型/规则建议）
    请求体:
      origin, destination, preference
      extra_context: 用户补充说明（可选，传给大模型）
      use_llm: 是否使用大模型（默认 true，未配置时自动降级规则）
      save_log: 是否保存记录（默认 true）
    """
    body = _parse_body()
    origin = body.get("origin", "")
    destination = body.get("destination", "")
    preference = body.get("preference", "time_shortest")
    extra_context = body.get("extra_context", "")
    use_llm = body.get("use_llm", True)
    save_log = body.get("save_log", True)

    try:
        route = suggest_trip(origin, destination, preference)

        if use_llm:
            advice_result = llm_advice(route, extra_context=extra_context)
        else:
            advice_result = {
                "advice": rule_advice(route),
                "advice_source": "rule",
                "llm_available": is_llm_available(),
            }

        route["advice"] = advice_result["advice"]
        route["advice_source"] = advice_result["advice_source"]
        route["llm_available"] = advice_result.get("llm_available", False)
        if advice_result.get("llm_error"):
            route["llm_error"] = advice_result["llm_error"]

        log_id = None
        if save_log:
            log_id = save_trip_log(
                route,
                user_id=_session_user_id(),
                advice_source=route["advice_source"],
                extra_context=extra_context,
            )
        route["log_id"] = log_id
        return ok(route)
    except ValueError as exc:
        return fail(str(exc))
    except AmapError as exc:
        return fail(str(exc), 502)
    except Exception as exc:
        return fail(f"服务异常: {exc}", 500)


@trip_bp.post("/chat")
def trip_chat():
    """
    出行建议多轮对话（DeepSeek / 大模型）
    请求体:
      messages: [{ role: user|assistant, content: string }]
      route: 可选，来自 /advise 的路线对象
      origin, destination, preference: 可选，无 route 时提供出行上下文
      save_log: 是否保存出行记录（默认 false，首次规划降级时可传 true）
    """
    body = _parse_body()
    messages = body.get("messages") or []
    route = body.get("route")
    origin = (body.get("origin") or "").strip()
    destination = (body.get("destination") or "").strip()
    preference = body.get("preference", "time_shortest")
    save_log = body.get("save_log", False)

    if not messages:
        return fail("messages 不能为空")

    llm_messages: list[dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]
    if route and isinstance(route, dict):
        llm_messages.append({
            "role": "system",
            "content": "当前已规划的路线方案：\n" + build_route_context(route),
        })
    elif origin and destination:
        pref_label = PREFERENCE_LABELS.get(preference, preference)
        llm_messages.append({
            "role": "system",
            "content": f"用户计划从「{origin}」前往「{destination}」，出行偏好：{pref_label}。",
        })

    for item in messages[-20:]:
        role = item.get("role")
        content = (item.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            llm_messages.append({"role": role, "content": content})

    if not is_llm_available():
        fallback = rule_advice(route) if isinstance(route, dict) else "大模型未配置，请在 .env 中设置 LLM_API_KEY。"
        advice_source = "rule"
        log_id = None
        if save_log and origin and destination:
            log_id = save_trip_log(
                {
                    "origin": origin,
                    "destination": destination,
                    "preference": preference,
                    "advice": fallback,
                    "route_summary": "仅 AI 建议（未调用高德规划）",
                },
                user_id=_session_user_id(),
                advice_source=advice_source,
            )
        return ok({
            "reply": fallback,
            "advice_source": advice_source,
            "llm_enabled": False,
            "log_id": log_id,
        })

    try:
        reply = chat_completion(llm_messages)
        advice_source = "llm"
        log_id = None
        if save_log and origin and destination:
            log_id = save_trip_log(
                {
                    "origin": origin,
                    "destination": destination,
                    "preference": preference,
                    "advice": reply,
                    "route_summary": (
                        route.get("route_summary", "AI 对话建议")
                        if isinstance(route, dict)
                        else "仅 AI 建议（未调用高德规划）"
                    ),
                    "duration_minutes": route.get("duration_minutes") if isinstance(route, dict) else None,
                    "transfer_count": route.get("transfer_count") if isinstance(route, dict) else None,
                    "walking_distance_m": route.get("walking_distance_m") if isinstance(route, dict) else None,
                    "fare": route.get("fare") if isinstance(route, dict) else None,
                    "segments": route.get("segments") if isinstance(route, dict) else None,
                },
                user_id=_session_user_id(),
                advice_source=advice_source,
            )
        return ok({
            "reply": reply,
            "advice_source": advice_source,
            "llm_enabled": True,
            "model": LLM_MODEL,
            "log_id": log_id,
        })
    except LLMError as exc:
        return fail(str(exc), 502)


@trip_bp.post("/llm/advice")
def trip_llm_advice():
    """
    【大模型专用接口】根据已有路线数据生成智能出行建议。

    两种用法:
    1) 传 origin + destination + preference → 先规划再生成建议
    2) 传 route 对象（来自 /suggest 或 /advise 的 data）→ 直接生成建议

    请求体:
      origin, destination, preference   # 方式1
      route: { ... }                    # 方式2
      extra_context: 补充说明（可选）
      use_llm: 默认 true
    """
    body = _parse_body()
    extra_context = body.get("extra_context", "")
    use_llm = body.get("use_llm", True)
    route = body.get("route")

    try:
        if route and isinstance(route, dict):
            route_data = dict(route)
        else:
            origin = body.get("origin", "")
            destination = body.get("destination", "")
            preference = body.get("preference", "time_shortest")
            route_data = suggest_trip(origin, destination, preference)

        if use_llm:
            result = llm_advice(route_data, extra_context=extra_context)
        else:
            result = {
                "advice": rule_advice(route_data),
                "advice_source": "rule",
                "llm_available": is_llm_available(),
            }

        return ok({
            "origin": route_data.get("origin"),
            "destination": route_data.get("destination"),
            "preference": route_data.get("preference"),
            "route_summary": route_data.get("route_summary"),
            "duration_minutes": route_data.get("duration_minutes"),
            "transfer_count": route_data.get("transfer_count"),
            "walking_distance_m": route_data.get("walking_distance_m"),
            "fare": route_data.get("fare"),
            "segments": route_data.get("segments"),
            **result,
        })
    except ValueError as exc:
        return fail(str(exc))
    except AmapError as exc:
        return fail(str(exc), 502)
    except Exception as exc:
        return fail(f"服务异常: {exc}", 500)


@trip_bp.get("/history")
def trip_history():
    """
    出行查询历史
    参数: page, page_size, mine=1 仅看当前登录用户（需已登录）
    """
    page = max(1, int(request.args.get("page", 1)))
    page_size = min(100, max(1, int(request.args.get("page_size", 20))))
    mine_only = request.args.get("mine", "").lower() in ("1", "true", "yes")
    user_id = _session_user_id()

    if mine_only:
        if not user_id:
            return fail("查看个人历史需先登录", 401)
        filter_uid: int | None = user_id
    else:
        filter_uid = None

    data = list_trip_logs(user_id=filter_uid, page=page, page_size=page_size)
    return ok(data)


@trip_bp.get("/history/<int:log_id>")
def trip_history_detail(log_id: int):
    row = get_trip_log(log_id)
    if not row:
        return fail("记录不存在", 404)
    return ok(row)
