"""登录校验装饰器。"""

from __future__ import annotations

from functools import wraps
from typing import Callable

from flask import session

from utils.response import fail


def login_required(fn: Callable):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            return fail("未登录", 401)
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn: Callable):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            return fail("未登录", 401)
        if session.get("role") != "admin":
            return fail("需要管理员权限", 403)
        return fn(*args, **kwargs)

    return wrapper
