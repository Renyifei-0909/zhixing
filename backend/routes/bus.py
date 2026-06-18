"""线路与站点查询 API。"""

from __future__ import annotations

from flask import Blueprint, request

from db import db_cursor
from utils.response import fail, ok
from utils.serialize import serialize_row, serialize_rows

bus_bp = Blueprint("bus", __name__, url_prefix="/api")


def _page_args() -> tuple[int, int, int]:
    page = max(1, int(request.args.get("page", 1)))
    page_size = min(100, max(1, int(request.args.get("page_size", 20))))
    offset = (page - 1) * page_size
    return page, page_size, offset


@bus_bp.get("/stats")
def bus_stats():
    """数据概览：线路数、站点数、区域列表。"""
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

    return ok({
        "line_count": line_count,
        "station_count": station_count,
        "city_count": len(cities),
        "cities": cities,
    })


@bus_bp.get("/cities")
def list_cities():
    """行政区列表。"""
    with db_cursor() as cur:
        cur.execute(
            """
            SELECT city, COUNT(*) AS line_count
            FROM bus_line
            WHERE city IS NOT NULL AND city != ''
            GROUP BY city
            ORDER BY city
            """
        )
        items = serialize_rows(cur.fetchall())
    return ok(items)


@bus_bp.get("/lines")
def list_lines():
    keyword = request.args.get("keyword", "").strip()
    city = request.args.get("city", "").strip()
    page, page_size, offset = _page_args()

    where = ["1=1"]
    params: list[object] = []
    if keyword:
        where.append("line_name LIKE %s")
        params.append(f"%{keyword}%")
    if city:
        where.append("city = %s")
        params.append(city)

    clause = " AND ".join(where)
    with db_cursor() as cur:
        cur.execute(f"SELECT COUNT(*) AS cnt FROM bus_line WHERE {clause}", params)
        total = int(cur.fetchone()["cnt"])
        cur.execute(
            f"""
            SELECT line_id, line_name, total_price, city, category, station_count, create_time
            FROM bus_line
            WHERE {clause}
            ORDER BY line_name, city
            LIMIT %s OFFSET %s
            """,
            [*params, page_size, offset],
        )
        items = serialize_rows(cur.fetchall())

    return ok({"total": total, "page": page, "page_size": page_size, "items": items})


@bus_bp.get("/lines/<int:line_id>")
def get_line(line_id: int):
    with db_cursor() as cur:
        cur.execute(
            """
            SELECT line_id, line_name, total_price, city, category, polyline, station_count, create_time
            FROM bus_line WHERE line_id = %s
            """,
            (line_id,),
        )
        line = serialize_row(cur.fetchone())

    if not line:
        return fail("线路不存在", 404)
    return ok(line)


@bus_bp.get("/lines/<int:line_id>/stations")
def list_line_stations(line_id: int):
    with db_cursor() as cur:
        cur.execute("SELECT line_id, line_name FROM bus_line WHERE line_id = %s", (line_id,))
        line = cur.fetchone()
        if not line:
            return fail("线路不存在", 404)
        cur.execute(
            """
            SELECT station_id, line_id, station_name, station_order, station_coord, city
            FROM bus_station
            WHERE line_id = %s
            ORDER BY station_order
            """,
            (line_id,),
        )
        stations = serialize_rows(cur.fetchall())

    return ok({
        "line_id": line["line_id"],
        "line_name": line["line_name"],
        "station_count": len(stations),
        "stations": stations,
    })


@bus_bp.get("/stations")
def list_stations():
    keyword = request.args.get("keyword", "").strip()
    city = request.args.get("city", "").strip()
    line_id = request.args.get("line_id", "").strip()
    page, page_size, offset = _page_args()

    where = ["1=1"]
    params: list[object] = []
    if keyword:
        where.append("s.station_name LIKE %s")
        params.append(f"%{keyword}%")
    if city:
        where.append("s.city = %s")
        params.append(city)
    if line_id:
        try:
            where.append("s.line_id = %s")
            params.append(int(line_id))
        except ValueError:
            return fail("line_id 必须是整数")

    clause = " AND ".join(where)
    with db_cursor() as cur:
        cur.execute(f"SELECT COUNT(*) AS cnt FROM bus_station s WHERE {clause}", params)
        total = int(cur.fetchone()["cnt"])
        cur.execute(
            f"""
            SELECT s.station_id, s.line_id, s.station_name, s.station_order, s.station_coord, s.city,
                   l.line_name, l.total_price
            FROM bus_station s
            JOIN bus_line l ON s.line_id = l.line_id
            WHERE {clause}
            ORDER BY s.station_name, l.line_name, s.station_order
            LIMIT %s OFFSET %s
            """,
            [*params, page_size, offset],
        )
        items = serialize_rows(cur.fetchall())

    return ok({"total": total, "page": page, "page_size": page_size, "items": items})


@bus_bp.get("/stations/<int:station_id>")
def get_station(station_id: int):
    """站点详情（含所属线路）。"""
    with db_cursor() as cur:
        cur.execute(
            """
            SELECT s.station_id, s.line_id, s.station_name, s.station_order, s.station_coord, s.city,
                   l.line_name, l.total_price, l.station_count
            FROM bus_station s
            JOIN bus_line l ON s.line_id = l.line_id
            WHERE s.station_id = %s
            """,
            (station_id,),
        )
        row = serialize_row(cur.fetchone())

    if not row:
        return fail("站点不存在", 404)
    return ok(row)


@bus_bp.get("/search")
def unified_search():
    """
    主页面统一搜索：同时查线路名与站点名
    参数: q, limit(默认8)
    """
    q = request.args.get("q", "").strip()
    limit = min(20, max(1, int(request.args.get("limit", 8))))
    if not q:
        return ok({"keyword": "", "lines": [], "stations": []})

    like = f"%{q}%"
    with db_cursor() as cur:
        cur.execute(
            """
            SELECT line_id, line_name, total_price, city, station_count
            FROM bus_line
            WHERE line_name LIKE %s
            ORDER BY line_name
            LIMIT %s
            """,
            (like, limit),
        )
        lines = serialize_rows(cur.fetchall())
        cur.execute(
            """
            SELECT s.station_id, s.station_name, s.city, s.line_id,
                   l.line_name, l.total_price
            FROM bus_station s
            JOIN bus_line l ON s.line_id = l.line_id
            WHERE s.station_name LIKE %s
            ORDER BY s.station_name, l.line_name
            LIMIT %s
            """,
            (like, limit),
        )
        stations = serialize_rows(cur.fetchall())

    return ok({"keyword": q, "lines": lines, "stations": stations})
