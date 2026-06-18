"""检测并应用数据库结构升级（不删数据）。"""

from __future__ import annotations

import sys
from pathlib import Path

import pymysql

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config import DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USER

TRIP_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS trip_query_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT DEFAULT NULL,
    origin VARCHAR(200) NOT NULL,
    destination VARCHAR(200) NOT NULL,
    origin_location VARCHAR(50) DEFAULT NULL,
    destination_location VARCHAR(50) DEFAULT NULL,
    preference VARCHAR(30) NOT NULL,
    duration_min INT DEFAULT NULL,
    transfer_count INT DEFAULT NULL,
    walking_distance_m INT DEFAULT NULL,
    fare VARCHAR(50) DEFAULT NULL,
    route_summary TEXT,
    segments JSON DEFAULT NULL,
    advice TEXT,
    advice_source VARCHAR(20) DEFAULT 'rule',
    extra_context VARCHAR(500) DEFAULT NULL,
    alternatives_count INT DEFAULT NULL,
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_user_id (user_id),
    KEY idx_create_time (create_time),
    KEY idx_preference (preference),
    CONSTRAINT fk_trip_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
"""

ALTERS = [
    ("users", "status", "ALTER TABLE users ADD COLUMN status TINYINT NOT NULL DEFAULT 1 AFTER role"),
    ("users", "update_time", "ALTER TABLE users ADD COLUMN update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER create_time"),
    ("bus_line", "category", "ALTER TABLE bus_line ADD COLUMN category VARCHAR(50) DEFAULT NULL AFTER city"),
    ("bus_line", "update_time", "ALTER TABLE bus_line ADD COLUMN update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER create_time"),
    ("bus_station", "station_coord", "ALTER TABLE bus_station ADD COLUMN station_coord VARCHAR(50) DEFAULT NULL AFTER station_order"),
    ("bus_station", "create_time", "ALTER TABLE bus_station ADD COLUMN create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER city"),
    ("trip_query_log", "origin_location", "ALTER TABLE trip_query_log ADD COLUMN origin_location VARCHAR(50) DEFAULT NULL AFTER destination"),
    ("trip_query_log", "destination_location", "ALTER TABLE trip_query_log ADD COLUMN destination_location VARCHAR(50) DEFAULT NULL AFTER origin_location"),
    ("trip_query_log", "segments", "ALTER TABLE trip_query_log ADD COLUMN segments JSON DEFAULT NULL AFTER route_summary"),
    ("trip_query_log", "advice_source", "ALTER TABLE trip_query_log ADD COLUMN advice_source VARCHAR(20) DEFAULT 'rule' AFTER advice"),
    ("trip_query_log", "extra_context", "ALTER TABLE trip_query_log ADD COLUMN extra_context VARCHAR(500) DEFAULT NULL AFTER advice_source"),
    ("trip_query_log", "alternatives_count", "ALTER TABLE trip_query_log ADD COLUMN alternatives_count INT DEFAULT NULL AFTER extra_context"),
]


def column_exists(cur, table: str, column: str) -> bool:
    cur.execute(
        """
        SELECT COUNT(*) FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s AND COLUMN_NAME = %s
        """,
        (DB_NAME, table, column),
    )
    return int(cur.fetchone()[0]) > 0


def table_exists(cur, table: str) -> bool:
    cur.execute(
        """
        SELECT COUNT(*) FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s
        """,
        (DB_NAME, table),
    )
    return int(cur.fetchone()[0]) > 0


def main() -> None:
    conn = pymysql.connect(
        host=DB_HOST, port=DB_PORT, user=DB_USER,
        password=DB_PASSWORD, database=DB_NAME, charset="utf8mb4",
    )
    applied = 0
    try:
        with conn.cursor() as cur:
            if not table_exists(cur, "trip_query_log"):
                cur.execute(TRIP_TABLE_SQL)
                print("已创建表 trip_query_log")
                applied += 1

            for table, column, sql in ALTERS:
                if column_exists(cur, table, column):
                    continue
                try:
                    cur.execute(sql)
                    print(f"已添加 {table}.{column}")
                    applied += 1
                except pymysql.MySQLError as exc:
                    print(f"跳过 {table}.{column}: {exc}")

            try:
                cur.execute("ALTER TABLE bus_line MODIFY COLUMN polyline MEDIUMTEXT DEFAULT NULL")
                print("已扩展 bus_line.polyline 为 MEDIUMTEXT")
            except pymysql.MySQLError:
                pass

        conn.commit()
        print(f"升级完成，共应用 {applied} 项变更")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
