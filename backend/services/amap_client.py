"""高德地图：地理编码 + 公交路线规划。"""

from __future__ import annotations

import re
from typing import Any

import requests

from config import AMAP_CITY, AMAP_KEY

TIMEOUT = 15
BASE = "https://restapi.amap.com/v3"


class AmapError(Exception):
    pass


def _get(path: str, params: dict[str, Any]) -> dict[str, Any]:
    if not AMAP_KEY:
        raise AmapError("未配置 AMAP_KEY，请在 .env 中设置高德 Web 服务 Key")
    params = {**params, "key": AMAP_KEY, "output": "json"}
    r = requests.get(f"{BASE}{path}", params=params, timeout=TIMEOUT)
    r.raise_for_status()
    data = r.json()
    if str(data.get("status")) != "1":
        raise AmapError(data.get("info") or "高德 API 调用失败")
    return data


def _is_coord(text: str) -> bool:
    return bool(re.match(r"^-?\d+(\.\d+)?,-?\d+(\.\d+)?$", text.strip()))


def geocode(address: str, city: str = AMAP_CITY) -> str:
    """地址 -> '经度,纬度'。"""
    address = address.strip()
    if _is_coord(address):
        return address
    data = _get("/geocode/geo", {"address": address, "city": city})
    geocodes = data.get("geocodes") or []
    if not geocodes:
        raise AmapError(f"无法解析地址: {address}")
    loc = str(geocodes[0].get("location") or "").strip()
    if not loc:
        raise AmapError(f"无法解析地址: {address}")
    return loc


def transit_direction(
    origin: str,
    destination: str,
    strategy: str = "0",
    city: str = AMAP_CITY,
) -> dict[str, Any]:
    """公交路线规划（综合换乘）。"""
    origin_loc = geocode(origin, city)
    dest_loc = geocode(destination, city)
    data = _get(
        "/direction/transit/integrated",
        {
            "origin": origin_loc,
            "destination": dest_loc,
            "city": city,
            "strategy": strategy,
            "nightflag": "0",
        },
    )
    route = data.get("route") or {}
    transits = route.get("transits") or []
    if not transits:
        raise AmapError("未找到公交换乘方案，请尝试更具体的起终点")
    return {
        "origin_location": origin_loc,
        "destination_location": dest_loc,
        "transits": transits,
    }
