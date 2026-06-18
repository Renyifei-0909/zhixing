"""
武汉公交系统 - Flask 后端

启动: python app.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from flask import Flask, send_from_directory

from config import ROOT, SECRET_KEY
from routes.dashboard import dashboard_bp
from routes.auth import auth_bp
from routes.bus import bus_bp
from routes.trip import trip_bp
from utils.response import fail, ok

try:
    from flask_cors import CORS
except ImportError:
    CORS = None  # type: ignore

FRONTEND_DIR = ROOT / "frontend"
FRONTEND_DIST = FRONTEND_DIR / "dist"

API_ROUTES = [
    {"method": "GET", "path": "/api/health", "desc": "健康检查"},
    {"method": "GET", "path": "/api", "desc": "接口列表"},
    {"method": "POST", "path": "/api/auth/register", "desc": "注册"},
    {"method": "POST", "path": "/api/auth/login", "desc": "登录"},
    {"method": "POST", "path": "/api/auth/logout", "desc": "退出"},
    {"method": "GET", "path": "/api/dashboard", "desc": "主页面聚合数据"},
    {"method": "GET", "path": "/api/search", "desc": "统一搜索（线路+站点）"},
    {"method": "GET", "path": "/api/auth/me", "desc": "当前用户"},
    {"method": "GET", "path": "/api/stats", "desc": "数据概览"},
    {"method": "GET", "path": "/api/cities", "desc": "行政区列表"},
    {"method": "GET", "path": "/api/lines", "desc": "线路列表"},
    {"method": "GET", "path": "/api/lines/<id>", "desc": "线路详情"},
    {"method": "GET", "path": "/api/lines/<id>/stations", "desc": "线路站点"},
    {"method": "GET", "path": "/api/stations", "desc": "站点查询"},
    {"method": "GET", "path": "/api/stations/<id>", "desc": "站点详情"},
    {"method": "GET", "path": "/api/trip/preferences", "desc": "出行偏好选项"},
    {"method": "GET", "path": "/api/trip/llm/status", "desc": "大模型配置状态"},
    {"method": "POST", "path": "/api/trip/suggest", "desc": "基础路线规划（规则建议）"},
    {"method": "POST", "path": "/api/trip/advise", "desc": "完整出行建议（含大模型）"},
    {"method": "POST", "path": "/api/trip/chat", "desc": "出行建议多轮对话（大模型）"},
    {"method": "POST", "path": "/api/trip/llm/advice", "desc": "大模型出行建议接口"},
    {"method": "GET", "path": "/api/trip/history", "desc": "出行查询历史"},
    {"method": "GET", "path": "/api/trip/history/<id>", "desc": "历史详情"},
]


def create_app() -> Flask:
    app = Flask(__name__)
    app.secret_key = SECRET_KEY
    if CORS:
        CORS(
            app,
            supports_credentials=True,
            origins=["http://127.0.0.1:5173", "http://localhost:5173"],
        )

    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(bus_bp)
    app.register_blueprint(trip_bp)

    @app.get("/api/health")
    def health():
        return ok({"status": "running"})

    @app.get("/api")
    def api_index():
        return ok(API_ROUTES)

    @app.get("/")
    def index():
        if (FRONTEND_DIST / "index.html").is_file():
            return send_from_directory(FRONTEND_DIST, "index.html")
        return (
            "<p>前端未构建。开发模式请运行: cd frontend && npm run dev</p>",
            404,
        )

    @app.get("/assets/<path:filename>")
    def vite_assets(filename: str):
        return send_from_directory(FRONTEND_DIST / "assets", filename)

    @app.get("/<path:path>")
    def spa_fallback(path: str):
        if path.startswith("api/"):
            return fail("接口不存在", 404)
        if (FRONTEND_DIST / "index.html").is_file():
            return send_from_directory(FRONTEND_DIST, "index.html")
        return fail("页面不存在", 404)

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=5000, debug=True)
