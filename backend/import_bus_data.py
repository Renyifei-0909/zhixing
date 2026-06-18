import pandas as pd
import pymysql
import math

# 数据库连接配置
DB_CONFIG = {
    "host": "localhost",
    "port": 3306,
    "user": "root",
    "password": "a123.321a",
    "database": "bus_system",
    "charset": "utf8mb4"
}

# CSV文件路径
CSV_PATH = "../data/wh_bus_clean.csv"


def clean_value(value):
    """处理空值"""
    if pd.isna(value):
        return None
    if isinstance(value, float) and math.isnan(value):
        return None
    return str(value).strip()


def main():
    # 读取CSV文件
    df = pd.read_csv(CSV_PATH, encoding="utf-8")

    conn = pymysql.connect(**DB_CONFIG)
    cursor = conn.cursor()

    try:
        # 清空旧数据
        cursor.execute("DELETE FROM bus_station")
        cursor.execute("DELETE FROM bus_line")
        conn.commit()

        # 按线路名和区域分组，生成 bus_line
        line_map = {}

        grouped = df.groupby(["line_name", "city"], dropna=False)

        for (line_name, city), group in grouped:
            line_name = clean_value(line_name)
            city = clean_value(city)

            if not line_name:
                continue

            total_price = clean_value(group["total_price"].iloc[0]) if "total_price" in group else None
            polyline = clean_value(group["polyline"].iloc[0]) if "polyline" in group else None
            station_count = group["station_name"].dropna().nunique()

            sql = """
                INSERT INTO bus_line(line_name, total_price, city, polyline, station_count)
                VALUES (%s, %s, %s, %s, %s)
            """
            cursor.execute(sql, (line_name, total_price, city, polyline, station_count))
            line_id = cursor.lastrowid

            line_map[(line_name, city)] = line_id

        # 插入 bus_station
        for _, row in df.iterrows():
            line_name = clean_value(row.get("line_name"))
            city = clean_value(row.get("city"))
            station_name = clean_value(row.get("station_name"))

            if not line_name or not station_name:
                continue

            line_id = line_map.get((line_name, city))
            if not line_id:
                continue

            station_order = row.get("station_order")
            if pd.isna(station_order):
                station_order = 0
            else:
                station_order = int(station_order)

            station_coord = clean_value(row.get("station_coord")) if "station_coord" in row else None

            sql = """
                INSERT INTO bus_station(line_id, station_name, station_order, station_coord, city)
                VALUES (%s, %s, %s, %s, %s)
            """
            cursor.execute(sql, (line_id, station_name, station_order, station_coord, city))

        conn.commit()
        print("公交数据导入成功！")
        print(f"线路数量：{len(line_map)}")
        print(f"站点记录数量：{len(df)}")

    except Exception as e:
        conn.rollback()
        print("导入失败：", e)

    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    main()