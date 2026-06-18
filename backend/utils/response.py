"""统一 JSON 响应格式。"""

from __future__ import annotations

from flask import jsonify


def ok(data=None, message: str = "ok"):
    return jsonify({"code": 0, "message": message, "data": data})


def fail(message: str, http_status: int = 400):
    return jsonify({"code": http_status, "message": message, "data": None}), http_status
