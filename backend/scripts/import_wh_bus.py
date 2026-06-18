"""
将 data/wh_bus_clean.csv 导入 MySQL bus_line / bus_station 表。

用法:
  python scripts/import_wh_bus.py
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import pymysql

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config import DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USER, WH_BUS_CLEAN


def main() -> None:
    if not WH_BUS_CLEAN.is_file():
        raise SystemExit(f"找不到 {WH_BUS_CLEAN}")

    df = pd.read_csv(WH_BUS_CLEAN, encoding="utf-8-sig")
    required = {"line_name", "station_name", "station_order", "total_price", "city"}
    if not required.issubset(df.columns):
        raise SystemExit(f"CSV 缺少字段: {required - set(df.columns)}")

    conn = pymysql.connect(
        host=DB_HOST,
        port=DB_PORT,
        user=DB_USER,
        password=DB_PASSWORD,
        database=DB_NAME,
        charset="utf8mb4",
    )
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM bus_station")
            cur.execute("DELETE FROM bus_line")
            conn.commit()

            line_meta = (
                df.groupby(["line_name", "city"], as_index=False)
                .agg(
                    total_price=("total_price", "first"),
                    station_count=("station_name", "count"),
                    polyline=("polyline", "first"),
                )
            )

            line_id_map: dict[tuple[str, str], int] = {}
            for _, row in line_meta.iterrows():
                cur.execute(
                    """
                    INSERT INTO bus_line (line_name, total_price, city, polyline, station_count)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        str(row["line_name"]),
                        str(row["total_price"] or ""),
                        str(row["city"] or ""),
                        str(row.get("polyline") or "") or None,
                        int(row["station_count"]),
                    ),
                )
                line_id_map[(str(row["line_name"]), str(row["city"]))] = cur.lastrowid

            for _, row in df.iterrows():
                key = (str(row["line_name"]), str(row["city"]))
                line_id = line_id_map.get(key)
                if not line_id:
                    continue
                coord = str(row.get("station_coord") or "").strip() or None
                cur.execute(
                    """
                    INSERT INTO bus_station (line_id, station_name, station_order, station_coord, city)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        line_id,
                        str(row["station_name"]),
                        int(row["station_order"]),
                        coord,
                        str(row["city"] or ""),
                    ),
                )
            conn.commit()
            print(f"导入完成: {len(line_id_map)} 条线路, {len(df)} 个站点行")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
