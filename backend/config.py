"""应用配置，从环境变量读取。"""

from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

try:
    from dotenv import load_dotenv
    load_dotenv(ROOT / ".env")
except ImportError:
    # 未安装 python-dotenv 时简单解析 .env
    env_file = ROOT / ".env"
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, val = line.partition("=")
            os.environ.setdefault(key.strip(), val.strip())

AMAP_KEY = os.getenv("AMAP_KEY", "").strip()
AMAP_CITY = os.getenv("AMAP_CITY", "武汉").strip()

DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
DB_PORT = int(os.getenv("DB_PORT", "3306"))
DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_NAME = os.getenv("DB_NAME", "bus_system")

SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-me")

# 大模型（OpenAI 兼容接口：OpenAI / DeepSeek / 通义 / 智谱等）
LLM_API_KEY = os.getenv("LLM_API_KEY", "").strip()
LLM_API_BASE = os.getenv("LLM_API_BASE", "https://api.openai.com/v1").strip()
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini").strip()
LLM_ENABLED = os.getenv("LLM_ENABLED", "true").strip().lower() in ("1", "true", "yes")
LLM_USE_PROXY = os.getenv("LLM_USE_PROXY", "false").strip().lower() in ("1", "true", "yes")

DATA_DIR = ROOT / "data"
WH_BUS_CLEAN = DATA_DIR / "wh_bus_clean.csv"

PREFERENCE_CHOICES = frozenset({
    "time_shortest",
    "few_transfers",
    "less_walking",
    "lowest_fare",
})

PREFERENCE_LABELS = {
    "time_shortest": "时间最短",
    "few_transfers": "少换乘",
    "less_walking": "少步行",
    "lowest_fare": "票价最低",
}

# 高德公交策略：0最快捷 1最经济 2最少换乘 3最少步行 5不乘地铁
PREFERENCE_TO_AMAP_STRATEGY = {
    "time_shortest": "0",
    "lowest_fare": "1",
    "few_transfers": "2",
    "less_walking": "3",
}
