"""出行建议：解析高德方案 + 按偏好规则选路。"""

from __future__ import annotations

from typing import Any

from config import PREFERENCE_CHOICES, PREFERENCE_TO_AMAP_STRATEGY
from services.amap_client import AmapError, transit_direction

ADVICE_TEMPLATES = {
    "time_shortest": "已按「时间最短」为您推荐耗时最少的方案，适合赶时间出行。",
    "few_transfers": "已按「少换乘」为您推荐换乘次数最少的方案，适合携带行李或带老人小孩出行。",
    "less_walking": "已按「少步行」为您推荐步行距离最短的方案，雨天或不便步行时更合适。",
    "lowest_fare": "已按「票价最低」为您推荐更经济的方案，可优先选择公交出行。",
}


def _safe_int(val: Any, default: int = 0) -> int:
    try:
        return int(float(str(val)))
    except (TypeError, ValueError):
        return default


def _safe_float(val: Any, default: float = 0.0) -> float:
    try:
        return float(str(val))
    except (TypeError, ValueError):
        return default


def _count_transfers(segments: list[dict[str, Any]]) -> int:
    """统计公交/地铁段之间的换乘次数。"""
    transit_types = {"bus", "subway", "railway"}
    transit_idx = [i for i, seg in enumerate(segments) if seg.get("transit") and seg["transit"].get("type") in transit_types]
    return max(0, len(transit_idx) - 1)


def _parse_fare(cost: Any, segments: list[dict[str, Any]]) -> str:
    if cost not in (None, ""):
        c = _safe_float(cost)
        if c > 0:
            return f"{c:g}元"
    # 兜底：从各段票价累加（若有）
    total = 0.0
    has = False
    for seg in segments:
        transit = seg.get("transit") or {}
        for line in transit.get("lines") or []:
            for key in ("cost", "basic_price", "total_price"):
                v = line.get(key)
                if v not in (None, ""):
                    total += _safe_float(v)
                    has = True
                    break
    if has and total > 0:
        return f"{total:g}元"
    return "以实际刷卡为准"


def _segment_summary(segments: list[dict[str, Any]]) -> list[dict[str, str]]:
    steps: list[dict[str, str]] = []
    for seg in segments:
        if seg.get("walking"):
            dist = _safe_int(seg["walking"].get("distance"))
            steps.append({"type": "walking", "desc": f"步行约 {dist} 米"})
            continue
        transit = seg.get("transit") or {}
        ttype = transit.get("type", "")
        lines = transit.get("lines") or []
        if not lines:
            continue
        line = lines[0]
        name = line.get("name") or line.get("type") or "公交"
        dep = (line.get("departure_stop") or {}).get("name", "")
        arr = (line.get("arrival_stop") or {}).get("name", "")
        via = f"{dep} → {arr}" if dep and arr else ""
        steps.append({
            "type": ttype,
            "line": str(name),
            "via": via,
            "desc": f"乘坐 {name}" + (f"（{via}）" if via else ""),
        })
    return steps


def _route_text(steps: list[dict[str, str]]) -> str:
    parts = [s["desc"] for s in steps if s.get("desc")]
    return " → ".join(parts[:8]) + (" …" if len(parts) > 8 else "")


def parse_transit(transit: dict[str, Any]) -> dict[str, Any]:
    segments = transit.get("segments") or []
    duration_s = _safe_int(transit.get("duration"))
    walking_m = _safe_int(transit.get("walking_distance"))
    transfers = _count_transfers(segments)
    steps = _segment_summary(segments)
    return {
        "duration_minutes": max(1, round(duration_s / 60)),
        "walking_distance_m": walking_m,
        "transfer_count": transfers,
        "fare": _parse_fare(transit.get("cost"), segments),
        "route_summary": _route_text(steps),
        "segments": steps,
        "raw_duration_s": duration_s,
        "raw_cost": _safe_float(transit.get("cost")),
    }


def _pick_by_preference(
    parsed: list[dict[str, Any]],
    preference: str,
) -> dict[str, Any]:
    if preference == "time_shortest":
        return min(parsed, key=lambda x: x["raw_duration_s"])
    if preference == "few_transfers":
        return min(parsed, key=lambda x: (x["transfer_count"], x["raw_duration_s"]))
    if preference == "less_walking":
        return min(parsed, key=lambda x: (x["walking_distance_m"], x["raw_duration_s"]))
    if preference == "lowest_fare":
        return min(parsed, key=lambda x: (x["raw_cost"] or 9999, x["raw_duration_s"]))
    return parsed[0]


def suggest_trip(origin: str, destination: str, preference: str = "time_shortest") -> dict[str, Any]:
    origin = (origin or "").strip()
    destination = (destination or "").strip()
    preference = (preference or "time_shortest").strip()

    if not origin or not destination:
        raise ValueError("起点和终点不能为空")
    if preference not in PREFERENCE_CHOICES:
        raise ValueError(f"preference 必须是: {', '.join(sorted(PREFERENCE_CHOICES))}")

    strategy = PREFERENCE_TO_AMAP_STRATEGY[preference]
    raw = transit_direction(origin, destination, strategy=strategy)
    parsed = [parse_transit(t) for t in raw["transits"]]
    best = _pick_by_preference(parsed, preference)

    # 去掉内部排序字段
    result = {k: v for k, v in best.items() if not k.startswith("raw_")}
    result["advice"] = ADVICE_TEMPLATES[preference]
    result["origin"] = origin
    result["destination"] = destination
    result["preference"] = preference
    result["origin_location"] = raw["origin_location"]
    result["destination_location"] = raw["destination_location"]
    result["alternatives_count"] = len(parsed)
    return result
