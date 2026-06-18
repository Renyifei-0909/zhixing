"""主页面聚合数据。"""

from __future__ import annotations

from flask import Blueprint, session

from db import db_cursor
from services.llm_client import is_llm_available
from services.price_stats import aggregate_price_distribution
from services.trip_log import list_trip_logs
from utils.response import ok
from utils.serialize import serialize_rows

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api")

MODULES = [
    {
        "id": "trip",
        "name": "出行建议",
        "desc": "输入起终点，获取换乘方案与智能建议",
        "path": "/trip",
    },
    {
        "id": "lines",
        "name": "线路查询",
        "desc": "按名称、区域浏览武汉公交线路",
        "path": "/lines",
    },
    {
        "id": "stations",
        "name": "站点查询",
        "desc": "搜索站点，查看途经线路",
        "path": "/stations",
    },
    {
        "id": "history",
        "name": "出行记录",
        "desc": "查看历史出行查询",
        "path": "/history",
    },
]


@dashboard_bp.get("/dashboard")
def homepage_dashboard():
    """主页面一次性加载：用户信息、数据概览、最近出行、功能模块入口。"""
    user = None
    if "user_id" in session:
        user = {
            "id": session["user_id"],
            "username": session.get("username"),
            "role": session.get("role"),
        }

    with db_cursor() as cur:
        cur.execute("SELECT COUNT(*) AS cnt FROM bus_line")
        line_count = int(cur.fetchone()["cnt"])
        cur.execute("SELECT COUNT(*) AS cnt FROM bus_station")
        station_count = int(cur.fetchone()["cnt"])
        cur.execute(
            """
            SELECT city, COUNT(*) AS line_count
            FROM bus_line
            WHERE city IS NOT NULL AND city != ''
            GROUP BY city
            ORDER BY line_count DESC, city
            """
        )
        cities = serialize_rows(cur.fetchall())
        cur.execute(
            """
            SELECT total_price, COUNT(*) AS line_count
            FROM bus_line
            WHERE total_price IS NOT NULL AND total_price != ''
            GROUP BY total_price
            """
        )
        price_distribution = aggregate_price_distribution(cur.fetchall())
        cur.execute(
            """
            SELECT AVG(station_count) AS avg_station_count,
                   MAX(station_count) AS max_station_count
            FROM bus_line
            """
        )
        avg_row = cur.fetchone() or {}
        cur.execute(
            """
            SELECT line_id, line_name, city, total_price, station_count
            FROM bus_line
            ORDER BY station_count DESC
            LIMIT 5
            """
        )
        longest_lines = serialize_rows(cur.fetchall())

    recent_trips = []
    if user:
        recent_trips = list_trip_logs(user_id=user["id"], page=1, page_size=5)["items"]

    return ok({
        "user": user,
        "stats": {
            "line_count": line_count,
            "station_count": station_count,
            "city_count": len(cities),
            "avg_station_count": round(float(avg_row.get("avg_station_count") or 0), 1),
            "max_station_count": int(avg_row.get("max_station_count") or 0),
            "cities": cities,
            "price_distribution": price_distribution,
            "longest_lines": longest_lines,
        },
        "recent_trips": recent_trips,
        "services": {
            "llm_enabled": is_llm_available(),
            "amap_required_for_trip": True,
        },
        "modules": MODULES,
    })
