"""票价分布聚合：将原始 total_price 归并为展示用分类。"""

from __future__ import annotations

PRICE_CATEGORY_ORDER = [
    "2元（常规公交）",
    "2~3元（区间）",
    "2~4元（市郊分段）",
    "3~5元（快线）",
    "2~7元（地铁）",
    "1.5~2元（轮渡）",
    "其他",
]

_PRICE_TO_CATEGORY = {
    "2元": "2元（常规公交）",
    "2~3元": "2~3元（区间）",
    "2~4元": "2~4元（市郊分段）",
    "3~5元": "3~5元（快线）",
    "2~7元": "2~7元（地铁）",
    "1.5~2元": "1.5~2元（轮渡）",
    "0元": "其他",
    "免费": "其他",
    "1元": "其他",
}


def categorize_total_price(total_price: str) -> str:
    p = (total_price or "").strip()
    return _PRICE_TO_CATEGORY.get(p, "其他")


def aggregate_price_distribution(rows: list[dict[str, object]]) -> list[dict[str, object]]:
    """按票价分类汇总线路数。"""
    counts: dict[str, int] = {k: 0 for k in PRICE_CATEGORY_ORDER}
    for row in rows:
        raw = str(row.get("total_price") or "")
        cnt = int(row.get("cnt") or row.get("line_count") or 0)
        cat = categorize_total_price(raw)
        counts[cat] = counts.get(cat, 0) + cnt

    return [
        {"category": cat, "line_count": counts[cat]}
        for cat in PRICE_CATEGORY_ORDER
        if counts[cat] > 0
    ]
