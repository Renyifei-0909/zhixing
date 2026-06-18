"""出行查询记录持久化。"""

from __future__ import annotations

import json
from typing import Any

from db import db_cursor
from utils.serialize import serialize_row, serialize_rows


def save_trip_log(
    route: dict[str, Any],
    *,
    user_id: int | None = None,
    advice_source: str = "rule",
    extra_context: str = "",
) -> int:
    segments = route.get("segments")
    segments_json = json.dumps(segments, ensure_ascii=False) if segments else None

    with db_cursor() as cur:
        cur.execute(
            """
            INSERT INTO trip_query_log (
                user_id, origin, destination,
                origin_location, destination_location,
                preference, duration_min, transfer_count, walking_distance_m,
                fare, route_summary, segments, advice, advice_source,
                extra_context, alternatives_count
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                user_id,
                route.get("origin", ""),
                route.get("destination", ""),
                route.get("origin_location"),
                route.get("destination_location"),
                route.get("preference", ""),
                route.get("duration_minutes"),
                route.get("transfer_count"),
                route.get("walking_distance_m"),
                route.get("fare"),
                route.get("route_summary"),
                segments_json,
                route.get("advice", ""),
                advice_source,
                extra_context or None,
                route.get("alternatives_count"),
            ),
        )
        return int(cur.lastrowid)


def _parse_log_row(row: dict[str, Any] | None) -> dict[str, Any] | None:
    if row is None:
        return None
    out = serialize_row(row) or {}
    seg = out.get("segments")
    if isinstance(seg, str) and seg:
        try:
            out["segments"] = json.loads(seg)
        except json.JSONDecodeError:
            pass
    return out


def list_trip_logs(
    *,
    user_id: int | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    offset = (page - 1) * page_size

    where = ["1=1"]
    params: list[Any] = []
    if user_id is not None:
        where.append("user_id = %s")
        params.append(user_id)

    clause = " AND ".join(where)
    with db_cursor() as cur:
        cur.execute(f"SELECT COUNT(*) AS cnt FROM trip_query_log WHERE {clause}", params)
        total = int(cur.fetchone()["cnt"])
        cur.execute(
            f"""
            SELECT id, user_id, origin, destination,
                   origin_location, destination_location,
                   preference, duration_min, transfer_count, walking_distance_m,
                   fare, route_summary, segments, advice, advice_source,
                   extra_context, alternatives_count, create_time
            FROM trip_query_log
            WHERE {clause}
            ORDER BY create_time DESC
            LIMIT %s OFFSET %s
            """,
            [*params, page_size, offset],
        )
        items = [_parse_log_row(r) or {} for r in cur.fetchall()]

    return {"total": total, "page": page, "page_size": page_size, "items": items}


def get_trip_log(log_id: int) -> dict[str, Any] | None:
    with db_cursor() as cur:
        cur.execute(
            """
            SELECT id, user_id, origin, destination,
                   origin_location, destination_location,
                   preference, duration_min, transfer_count, walking_distance_m,
                   fare, route_summary, segments, advice, advice_source,
                   extra_context, alternatives_count, create_time
            FROM trip_query_log WHERE id = %s
            """,
            (log_id,),
        )
        return _parse_log_row(cur.fetchone())
