"""
武汉市公交线路 -> wh_bus.csv（按站点分行）

字段: line_name, station_name, station_order, station_coord, polyline, total_price, city
每条线路的每个站点各占一行。

用法:
  python paquwuhan.py              # 8684 在线爬取
  python paquwuhan.py --offline    # 本地 CSV，秒级完成
默认会先推断参考票价（按线路类型）；8684/高德有数据时优先用爬取结果。
补已有文件票价: python paquwuhan.py --fill-price wh_bus_new.csv
清洗数据: python paquwuhan.py --clean wh_bus_filled.csv
"""

from __future__ import annotations

import argparse
import os
import random
import re
import time

import pandas as pd
import requests
from bs4 import BeautifulSoup

BASE_8684 = "https://wuhan.8684.cn"
AMAP_CITY = "武汉"
OUTPUT = "wh_bus.csv"
CHECKPOINT = "wh_bus_checkpoint.csv"
LINE_CSV = "wuhan_all_lines.csv"
STATIONS_CSV = "wuhan_all_stations.csv"

TIMEOUT = 15
DELAY_DEFAULT = 0.6

# 输出表：一行一站
WH_BUS_COLUMNS = [
    "line_name",
    "station_name",
    "station_order",
    "station_coord",
    "polyline",
    "total_price",
    "city",
]

# 断点表：一行一线路（爬取中间态）
LINE_CK_COLUMNS = [
    "line_name",
    "city",
    "total_price",
    "polyline",
    "station_names",
    "station_coords",
]

SKIP_NAMES = frozenset({
    "地铁线路", "汉口线路", "汉阳线路", "武昌线路", "跨江线路", "市郊线路",
    "东西湖线", "东新区线", "经开区线", "蔡甸区线", "江夏区线", "黄陂区线",
    "新洲区线", "轮渡线路", "新区线路", "公交快线",
})

CATEGORY_DISTRICT = {
    "地铁线路": "洪山区",
    "汉口线路": "江汉区",
    "汉阳线路": "汉阳区",
    "武昌线路": "武昌区",
    "跨江线路": "江汉区",
    "市郊线路": "新洲区",
    "东西湖线": "东西湖区",
    "东新区线": "洪山区",
    "经开区线": "汉阳区",
    "蔡甸区线": "蔡甸区",
    "江夏区线": "江夏区",
    "黄陂区线": "黄陂区",
    "新洲区线": "新洲区",
    "轮渡线路": "江汉区",
    "新区线路": "洪山区",
    "公交快线": "武昌区",
}

JUNK_STATION = (
    "8684", "最后更新", "点击查看", "免费发送", "智能换乘", "助你简单出行",
    "公交公司", "有限公司",
)

VALID_CITIES = frozenset({
    "江汉区", "江岸区", "硚口区", "汉阳区", "武昌区", "洪山区", "青山区",
    "东西湖区", "蔡甸区", "江夏区", "黄陂区", "新洲区", "汉南区", "武汉市",
})

PRICE_PATTERN = re.compile(r"^\d+(\.\d+)?(~\d+(\.\d+)?)?元$")


def session(use_proxy: bool = False) -> requests.Session:
    s = requests.Session()
    s.trust_env = use_proxy
    return s


def http_headers(referer: str | None = None) -> dict[str, str]:
    h = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "zh-CN,zh;q=0.9",
    }
    if referer:
        h["Referer"] = referer
    return h


def probe_8684(s: requests.Session) -> bool:
    try:
        r = s.get(
            f"{BASE_8684}/x_24f5dad9",
            headers=http_headers(referer=BASE_8684),
            timeout=TIMEOUT,
        )
        return r.status_code == 200 and len(r.text) > 500
    except Exception:
        return False


def district(category: str) -> str:
    if category in CATEGORY_DISTRICT:
        return CATEGORY_DISTRICT[category]
    m = re.search(r"(.+?区)", str(category))
    return m.group(1) if m else "武汉市"


def load_lines(path: str = LINE_CSV) -> pd.DataFrame:
    if not os.path.isfile(path):
        raise SystemExit(f"缺少 {path}")
    df = pd.read_csv(path)
    df = df[~df["line_name"].isin(SKIP_NAMES)]
    df = df[df["line_url"].astype(str).str.contains("/x_", na=False)]
    if "category" in df.columns:
        df["city"] = df["category"].map(district)
    else:
        df["city"] = "武汉市"
        df["category"] = ""
    cols = ["line_name", "line_url", "city", "category"]
    return df.drop_duplicates(subset=["line_name"], keep="first")[cols].reset_index(drop=True)


def infer_line_price(line_name: str, city: str = "", category: str = "") -> str:
    """按武汉公交惯例推断参考票价（无爬取数据时使用）。"""
    name = str(line_name).strip()
    cat = str(category or "").strip()
    city = str(city or "").strip()

    if name.endswith("号线") or cat == "地铁线路":
        return "2~7元"
    if "轮渡" in name or cat == "轮渡线路":
        return "1.5~2元"
    if re.search(r"BRT", name, re.I):
        return "2元"
    if re.search(r"快线|快特|商务", name) or cat == "公交快线":
        return "3~5元"
    if re.match(r"^K\d+", name, re.I):
        return "3~5元"
    if re.match(r"^[PY]\d+", name) or cat == "市郊线路":
        return "2~4元"
    if re.match(r"^Z\d+", name):
        return "2~3元"
    if cat in ("蔡甸区线", "江夏区线", "黄陂区线", "新洲区线", "东西湖线"):
        return "2~4元"
    if city in ("新洲区", "黄陂区", "江夏区", "蔡甸区"):
        m = re.match(r"^(\d+)路", name)
        if m and int(m.group(1)) >= 200:
            return "2~4元"
    return "2元"


def fill_line_prices(line_df: pd.DataFrame) -> pd.DataFrame:
    """为线路级表补全 total_price（已有值保留，空值推断）。"""
    df = line_df.copy()
    if "total_price" not in df.columns:
        df["total_price"] = ""
    for idx, row in df.iterrows():
        cur = str(row.get("total_price") or "").strip()
        if cur and cur.lower() not in ("nan", "none"):
            continue
        df.at[idx, "total_price"] = infer_line_price(
            str(row["line_name"]),
            str(row.get("city", "")),
            str(row.get("category", "")),
        )
    return df


def fill_station_prices(station_df: pd.DataFrame, lines: pd.DataFrame) -> pd.DataFrame:
    """按 line_name 将票价填到每个站点行。"""
    df = station_df.copy()
    meta = lines.set_index("line_name")
    price_map: dict[str, str] = {}
    for name in df["line_name"].unique():
        name = str(name)
        if name in meta.index:
            r = meta.loc[name]
            p = str(r.get("total_price", "") or "").strip()
            if not p or p.lower() == "nan":
                p = infer_line_price(name, str(r.get("city", "")), str(r.get("category", "")))
        else:
            p = infer_line_price(name)
        price_map[name] = p
    df["total_price"] = df["line_name"].map(price_map)
    return df


def is_valid_station(name: str) -> bool:
    if not name or len(name) > 40 or "..." in name:
        return False
    return not any(j in name for j in JUNK_STATION)


def load_local_stations(path: str = STATIONS_CSV) -> dict[str, list[tuple[int, str]]]:
    """line_name -> [(order, station_name), ...]"""
    if not os.path.isfile(path):
        return {}
    df = pd.read_csv(path)
    if not {"line_name", "station_name", "station_order"}.issubset(df.columns):
        return {}
    df = df.sort_values(["line_name", "station_order"])
    out: dict[str, list[tuple[int, str]]] = {}
    for line_name, grp in df.groupby("line_name", sort=False):
        items: list[tuple[int, str]] = []
        seen: set[str] = set()
        for _, row in grp.iterrows():
            name = str(row["station_name"]).strip()
            if not is_valid_station(name) or name in seen:
                continue
            seen.add(name)
            items.append((int(row["station_order"]), name))
        if items:
            out[str(line_name)] = items
    return out


def stations_to_strings(stations: list[tuple[int, str, str]]) -> tuple[str, str]:
    names = ";".join(s[1] for s in stations)
    coords = ";".join(s[2] for s in stations if s[2])
    return names, coords


def strings_to_stations(names_str: str, coords_str: str) -> list[tuple[int, str, str]]:
    names = [x.strip() for x in str(names_str).split(";") if x.strip()]
    coords = [x.strip() for x in str(coords_str).split(";") if x.strip()]
    result: list[tuple[int, str, str]] = []
    for i, name in enumerate(names, start=1):
        coord = coords[i - 1] if i - 1 < len(coords) else ""
        result.append((i, name, coord))
    return result


def expand_lines_to_stations(df: pd.DataFrame) -> pd.DataFrame:
    """线路级表 -> 每个 station_name 单独一行。"""
    rows: list[dict[str, str | int]] = []
    for _, r in df.iterrows():
        line_name = str(r["line_name"])
        city = str(r.get("city", "") or "")
        total_price = str(r.get("total_price", "") or "")
        polyline = str(r.get("polyline", "") or "")
        stations = strings_to_stations(
            r.get("station_names", ""),
            r.get("station_coords", ""),
        )
        if not stations:
            continue
        for order, name, coord in stations:
            rows.append(
                {
                    "line_name": line_name,
                    "station_name": name,
                    "station_order": order,
                    "station_coord": coord,
                    "polyline": polyline,
                    "total_price": total_price,
                    "city": city,
                }
            )
    out = pd.DataFrame(rows).reindex(columns=WH_BUS_COLUMNS)
    out["_ord"] = pd.to_numeric(out["station_order"], errors="coerce")
    out = out.sort_values(
        ["station_name", "line_name", "_ord"],
        na_position="last",
    ).drop(columns=["_ord"])
    return out.reset_index(drop=True)


def parse_8684(html: str) -> dict[str, str]:
    soup = BeautifulSoup(html, "html.parser")
    row = {c: "" for c in LINE_CK_COLUMNS}

    info = soup.find("div", class_="info")
    if info:
        text = info.get_text("\n", strip=True)
        for pat in (r"参考票价[：:\s]*([^\n]+)", r"票价[：:\s]*([0-9.]+\s*元?)"):
            m = re.search(pat, text)
            if m:
                row["total_price"] = m.group(1).strip()
                break
        m = re.search(r"所属区域[：:\s]*([^\n]+)", text)
        if m:
            row["city"] = m.group(1).strip()

    names: list[str] = []
    for div in soup.find_all("div", class_=lambda c: c and "bus-lzlist" in c.split()):
        for a in div.find_all("a"):
            n = a.get_text(strip=True)
            if n and len(n) <= 40 and "8684" not in n:
                names.append(n)
        if names:
            break
    names = list(dict.fromkeys(names))
    row["station_names"] = ";".join(names)
    row["station_coords"] = ""
    return row


def fetch_8684(s: requests.Session, url: str) -> dict[str, str]:
    r = s.get(url, headers=http_headers(referer=BASE_8684), timeout=TIMEOUT)
    r.raise_for_status()
    r.encoding = "utf-8"
    return parse_8684(r.text)


def fetch_amap(s: requests.Session, line_name: str, key: str) -> dict[str, str]:
    r = s.get(
        "https://restapi.amap.com/v3/bus/linename",
        params={
            "city": AMAP_CITY,
            "keywords": line_name,
            "key": key,
            "extensions": "all",
            "output": "json",
        },
        timeout=TIMEOUT,
    )
    data = r.json()
    if data.get("status") != "1" or not data.get("buslines"):
        return {}
    line = data["buslines"][0]
    stops = line.get("busstops") or []
    names: list[str] = []
    coords: list[str] = []
    for st in stops:
        name = str(st.get("name") or "").strip()
        loc = str(st.get("location") or "").strip()
        if name:
            names.append(name)
            coords.append(loc)
    return {
        "polyline": line.get("polyline") or "",
        "station_names": ";".join(names),
        "station_coords": ";".join(coords),
        "total_price": str(line.get("total_price") or line.get("basic_price") or ""),
    }


def empty_line(name: str, city: str) -> dict[str, str]:
    return {
        "line_name": name,
        "city": city,
        "total_price": "",
        "polyline": "",
        "station_names": "",
        "station_coords": "",
    }


def merge_line(base: dict[str, str], extra: dict[str, str]) -> dict[str, str]:
    for k, v in extra.items():
        if v and k in base:
            base[k] = v
    return base


def apply_local_stations(row: dict[str, str], local: dict[str, list[tuple[int, str]]]) -> None:
    if row.get("station_names"):
        return
    line_name = row["line_name"]
    if line_name not in local:
        return
    names = [n for _, n in local[line_name]]
    row["station_names"] = ";".join(names)


def build_offline(lines: pd.DataFrame, local: dict[str, list[tuple[int, str]]]) -> pd.DataFrame:
    line_rows = []
    lines = fill_line_prices(lines)
    for _, r in lines.iterrows():
        row = empty_line(str(r["line_name"]), str(r["city"]))
        row["total_price"] = str(r["total_price"])
        apply_local_stations(row, local)
        line_rows.append(row)
    return expand_lines_to_stations(pd.DataFrame(line_rows, columns=LINE_CK_COLUMNS))


def scrape_online(
    s: requests.Session,
    lines: pd.DataFrame,
    local: dict[str, list[tuple[int, str]]],
    amap_key: str,
    delay: float,
    skip: set[str],
    use_8684: bool,
) -> pd.DataFrame:
    line_rows: list[dict[str, str]] = []
    use_cache_only = not use_8684

    for i, r in lines.iterrows():
        name = str(r["line_name"])
        if name in skip:
            continue
        city = str(r["city"])
        url = str(r["line_url"])
        print(f"[{i + 1}/{len(lines)}] {name}")

        row = empty_line(name, city)
        source = ""

        if not use_cache_only:
            try:
                row = merge_line(row, fetch_8684(s, url))
                if row["station_names"]:
                    source = "8684"
            except Exception as exc:
                print(f"    8684 失败: {type(exc).__name__}")

        if not row["station_names"]:
            apply_local_stations(row, local)
            if row["station_names"]:
                source = source or "本地缓存"

        if amap_key:
            try:
                amap = fetch_amap(s, name, amap_key)
                row = merge_line(row, amap)
                if amap.get("station_coords"):
                    source = f"{source}+高德" if source else "高德"
            except Exception as exc:
                print(f"    高德失败: {type(exc).__name__}")

        if not str(row.get("total_price") or "").strip():
            row["total_price"] = infer_line_price(name, city, str(r.get("category", "")))

        if source:
            n = len([x for x in row["station_names"].split(";") if x])
            print(f"    来源: {source}，{n} 站")
        line_rows.append(row)

        if not use_cache_only:
            time.sleep(random.uniform(delay * 0.5, delay))

        if len(line_rows) >= 30:
            _flush_checkpoint(line_rows)
            line_rows = []

    if line_rows:
        _flush_checkpoint(line_rows)

    if os.path.isfile(CHECKPOINT):
        ck = pd.read_csv(CHECKPOINT)
        meta = lines[["line_name", "category", "city"]].drop_duplicates("line_name")
        ck = ck.drop(columns=["category"], errors="ignore").merge(meta, on="line_name", how="left")
        ck = fill_line_prices(ck)
        return expand_lines_to_stations(ck)
    return pd.DataFrame(columns=WH_BUS_COLUMNS)


def _flush_checkpoint(batch: list[dict[str, str]]) -> None:
    df = pd.DataFrame(batch, columns=LINE_CK_COLUMNS)
    if os.path.isfile(CHECKPOINT):
        df = pd.concat([pd.read_csv(CHECKPOINT), df], ignore_index=True)
    df.drop_duplicates(subset=["line_name"], keep="last").to_csv(
        CHECKPOINT, index=False, encoding="utf-8-sig"
    )


def save_csv(df: pd.DataFrame, path: str) -> str:
    try:
        df.to_csv(path, index=False, encoding="utf-8-sig")
        return path
    except PermissionError:
        alt = path.replace(".csv", "_filled.csv")
        if alt == path:
            alt = "wh_bus_filled.csv"
        df.to_csv(alt, index=False, encoding="utf-8-sig")
        print(f"无法写入 {path}（可能被 Excel 占用），已改存 {alt}")
        return alt


def save_result(df: pd.DataFrame) -> str:
    return save_csv(df, OUTPUT)


def _normalize_wh_bus_df(df: pd.DataFrame) -> pd.DataFrame:
    """统一列类型与空值表示。"""
    out = df.reindex(columns=WH_BUS_COLUMNS).copy()
    for col in WH_BUS_COLUMNS:
        if col not in out.columns:
            out[col] = ""
    str_cols = ("line_name", "station_name", "station_coord", "polyline", "total_price", "city")
    for col in str_cols:
        out[col] = (
            out[col]
            .fillna("")
            .astype(str)
            .str.strip()
            .replace({"nan": "", "None": "", "NaN": ""})
        )
    out["station_order"] = pd.to_numeric(out["station_order"], errors="coerce")
    return out


def _unify_line_fields(df: pd.DataFrame) -> pd.DataFrame:
    """同一线路内 total_price、city 取众数（并列取首个非空）。"""
    out = df.copy()

    def pick_one(series: pd.Series) -> str:
        vals = [str(v).strip() for v in series if str(v).strip()]
        if not vals:
            return ""
        mode = series.mode()
        if len(mode):
            return str(mode.iloc[0]).strip()
        return vals[0]

    meta = out.groupby("line_name", sort=False).agg(
        total_price=("total_price", pick_one),
        city=("city", pick_one),
    )
    out["total_price"] = out["line_name"].map(meta["total_price"])
    out["city"] = out["line_name"].map(meta["city"])
    return out


def _renumber_stations(df: pd.DataFrame) -> pd.DataFrame:
    rows: list[dict[str, str | int]] = []
    for line_name, grp in df.sort_values(["line_name", "station_order"]).groupby(
        "line_name", sort=False
    ):
        for i, (_, row) in enumerate(grp.iterrows(), start=1):
            rows.append({**row.to_dict(), "station_order": i})
    return pd.DataFrame(rows).reindex(columns=WH_BUS_COLUMNS)


def clean_wh_bus(
    input_csv: str,
    output_csv: str | None = None,
    lines: pd.DataFrame | None = None,
) -> pd.DataFrame:
    """清洗 wh_bus 站点表：空值、一致性、重复与异常站点。"""
    if not os.path.isfile(input_csv):
        raise SystemExit(f"找不到 {input_csv}")

    raw_n = len(pd.read_csv(input_csv, encoding="utf-8-sig"))
    df = _normalize_wh_bus_df(pd.read_csv(input_csv, encoding="utf-8-sig"))
    report: dict[str, int] = {
        "原始行数": raw_n,
        "必填字段为空": 0,
        "无效站点名": 0,
        "完全重复行": 0,
        "线路+站名重复": 0,
        "线路+序号重复": 0,
        "无效 city": 0,
        "无效票价": 0,
        "无有效站点的线路": 0,
    }

    required = ["line_name", "station_name", "total_price", "city"]
    bad_required = df[required].eq("").any(axis=1) | df["station_order"].isna()
    report["必填字段为空"] = int(bad_required.sum())
    df = df[~bad_required].copy()

    invalid_station = ~df["station_name"].map(is_valid_station)
    report["无效站点名"] = int(invalid_station.sum())
    df = df[~invalid_station].copy()

    dup_all = df.duplicated(keep="first")
    report["完全重复行"] = int(dup_all.sum())
    df = df[~dup_all].copy()

    dup_name = df.duplicated(subset=["line_name", "station_name"], keep="first")
    report["线路+站名重复"] = int(dup_name.sum())
    df = df[~dup_name].copy()

    dup_order = df.duplicated(subset=["line_name", "station_order"], keep="first")
    report["线路+序号重复"] = int(dup_order.sum())
    df = df[~dup_order].copy()

    if lines is None:
        try:
            lines = load_lines()
        except SystemExit:
            lines = pd.DataFrame(columns=["line_name", "city", "category"])

    line_meta = lines.set_index("line_name") if len(lines) else pd.DataFrame()

    df = _unify_line_fields(df)

    bad_city = ~df["city"].isin(VALID_CITIES)
    if bad_city.any() and len(line_meta):
        for idx in df.index[bad_city]:
            ln = str(df.at[idx, "line_name"])
            if ln in line_meta.index:
                df.at[idx, "city"] = str(line_meta.loc[ln, "city"])
        bad_city = ~df["city"].isin(VALID_CITIES)
    report["无效 city"] = int(bad_city.sum())
    df = df[~bad_city].copy()

    def valid_price(p: str) -> bool:
        return bool(PRICE_PATTERN.match(str(p).strip()))

    bad_price = ~df["total_price"].map(valid_price)
    if bad_price.any():
        for idx in df.index[bad_price]:
            ln = str(df.at[idx, "line_name"])
            cat = str(line_meta.loc[ln, "category"]) if ln in line_meta.index else ""
            city = str(df.at[idx, "city"])
            df.at[idx, "total_price"] = infer_line_price(ln, city, cat)
        bad_price = ~df["total_price"].map(valid_price)
    report["无效票价"] = int(bad_price.sum())
    df = df[~bad_price].copy()

    before_lines = df["line_name"].nunique()
    df = _renumber_stations(df)
    line_counts = df.groupby("line_name").size()
    drop_lines = line_counts[line_counts == 0].index
    if len(drop_lines):
        df = df[~df["line_name"].isin(drop_lines)]
    report["无有效站点的线路"] = before_lines - df["line_name"].nunique()

    df["_ord"] = pd.to_numeric(df["station_order"], errors="coerce")
    df = df.sort_values(["station_name", "line_name", "_ord"], na_position="last")
    df = df.drop(columns=["_ord"]).reset_index(drop=True)
    for col in ("station_coord", "polyline"):
        df[col] = df[col].fillna("").astype(str).replace({"nan": "", "None": ""})
    df["station_order"] = df["station_order"].astype(int)
    df = df.reindex(columns=WH_BUS_COLUMNS)

    out_path = output_csv or input_csv.replace("_filled.csv", "_clean.csv")
    if out_path == input_csv:
        out_path = "wh_bus_clean.csv"
    saved = save_csv(df, out_path)

    print("=== 数据清洗报告 ===")
    for k, v in report.items():
        if v:
            print(f"  {k}: {v}")
    removed = raw_n - len(df)
    print(f"  共移除/修正异常: {removed} 行")
    print(f"  清洗后: {df['line_name'].nunique()} 条线路, {len(df)} 行站点")
    print(f"  已写入 {saved}")
    return df


def print_stats(df: pd.DataFrame) -> None:
    n_lines = df["line_name"].nunique() if len(df) else 0
    n_stations = int(df["station_name"].fillna("").astype(str).str.strip().ne("").sum())
    n_coord = int(df["station_coord"].fillna("").astype(str).str.strip().ne("").sum())
    n_poly = int(
        df.groupby("line_name")["polyline"]
        .first()
        .fillna("")
        .astype(str)
        .str.strip()
        .ne("")
        .sum()
    )
    n_price = int(
        df.groupby("line_name")["total_price"]
        .first()
        .fillna("")
        .astype(str)
        .str.strip()
        .ne("")
        .sum()
    )
    print(
        f"数据概况: 线路 {n_lines} 条, 站点行 {n_stations} 条, "
        f"有坐标 {n_coord} 条, 有 polyline 的线路 {n_poly} 条, "
        f"有票价 {n_price}/{n_lines} 条线路"
    )


def fill_price_only(input_csv: str, output_csv: str | None = None) -> pd.DataFrame:
    """仅给已有 wh_bus 表补票价，不重新爬取。"""
    if not os.path.isfile(input_csv):
        raise SystemExit(f"找不到 {input_csv}")
    df = pd.read_csv(input_csv)
    lines = load_lines()
    lines = fill_line_prices(lines)
    df = fill_station_prices(df, lines)
    out = save_csv(df, output_csv or input_csv)
    return df


def main() -> None:
    parser = argparse.ArgumentParser(description="武汉公交 -> wh_bus.csv（按站点分行）")
    parser.add_argument("--offline", action="store_true", help="不联网，用本地 CSV")
    parser.add_argument("--use-proxy", action="store_true", help="使用系统代理")
    parser.add_argument("--limit", type=int, default=0, help="仅处理前 N 条线路")
    parser.add_argument("--delay", type=float, default=DELAY_DEFAULT, help="请求间隔秒")
    parser.add_argument(
        "--fill-price",
        metavar="CSV",
        default="",
        help="仅给已有 CSV 补全 total_price，如 wh_bus_new.csv",
    )
    parser.add_argument(
        "--clean",
        metavar="CSV",
        default="",
        help="清洗 wh_bus 表（空值/一致性/重复/异常），默认输出 wh_bus_clean.csv",
    )
    parser.add_argument(
        "--clean-out",
        metavar="CSV",
        default="",
        help="配合 --clean 指定输出路径",
    )
    args = parser.parse_args()

    if args.clean:
        result = clean_wh_bus(args.clean, args.clean_out or None)
        print_stats(result)
        return

    if args.fill_price:
        result = fill_price_only(args.fill_price)
        print_stats(result)
        print("票价已按线路规则补全")
        return

    amap_key = os.environ.get("AMAP_KEY", "").strip()
    lines = load_lines()
    local = load_local_stations()
    if args.limit > 0:
        lines = lines.head(args.limit).reset_index(drop=True)

    print(f"有效线路 {len(lines)} 条（已过滤分类页 /lineN）")

    if args.offline:
        result = build_offline(lines, local)
        out_path = save_result(result)
        print_stats(result)
        print(f"已写入 {out_path}")
        return

    s = session(use_proxy=args.use_proxy)
    ok = probe_8684(s)
    print(f"8684: {'可用' if ok else '不可用，将用本地站点缓存'}")

    if not ok and not local:
        raise SystemExit(f"8684 不可达且无 {STATIONS_CSV}，请使用 --offline 或检查网络")

    skip: set[str] = set()
    if os.path.isfile(CHECKPOINT):
        skip = set(pd.read_csv(CHECKPOINT)["line_name"].astype(str))
        print(f"续爬: 跳过已完成 {len(skip)} 条线路")

    try:
        result = scrape_online(s, lines, local, amap_key, args.delay, skip, use_8684=ok)
    except KeyboardInterrupt:
        print(f"\n已中断，进度在 {CHECKPOINT}，重新运行可续爬")
        raise SystemExit(1) from None

    result = result.reindex(columns=WH_BUS_COLUMNS)
    out_path = save_result(result)
    if os.path.isfile(CHECKPOINT):
        os.remove(CHECKPOINT)
    print_stats(result)
    print(f"已写入 {out_path}，共 {len(result)} 行（每站一行，按 station_name 分组排序）")
    if not amap_key:
        print("提示: 设置 AMAP_KEY 可补全 station_coord 与 polyline")


if __name__ == "__main__":
    main()
