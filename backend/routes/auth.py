"""登录 / 注册 / 登出。"""

from __future__ import annotations

import re

from flask import Blueprint, request, session

from db import db_cursor
from utils.response import fail, ok

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

USERNAME_PATTERN = re.compile(r"^[a-zA-Z0-9_\u4e00-\u9fa5]{3,50}$")


def _validate_username(username: str) -> str | None:
    if not username:
        return "用户名不能为空"
    if not USERNAME_PATTERN.match(username):
        return "用户名需 3~50 位，仅支持字母、数字、下划线、中文"
    return None


def _validate_password(password: str) -> str | None:
    if not password:
        return "密码不能为空"
    if len(password) < 6:
        return "密码至少 6 位"
    return None


@auth_bp.post("/register")
def register():
    """
    注册
    请求体 JSON:
      username: 用户名
      password: 密码
      password_confirm: 确认密码（与 password 一致）
    """
    body = request.get_json(silent=True) or {}
    username = (body.get("username") or "").strip()
    password = (body.get("password") or "").strip()
    password_confirm = (
        body.get("password_confirm")
        or body.get("confirm_password")
        or ""
    ).strip()

    err = _validate_username(username) or _validate_password(password)
    if err:
        return fail(err)
    if not password_confirm:
        return fail("请填写确认密码")
    if password != password_confirm:
        return fail("两次输入的密码不一致")

    with db_cursor() as cur:
        cur.execute("SELECT id FROM users WHERE username = %s", (username,))
        if cur.fetchone():
            return fail("用户名已存在", 409)
        cur.execute(
            "INSERT INTO users (username, password, role, status) VALUES (%s, %s, 'user', 1)",
            (username, password),
        )
        user_id = cur.lastrowid

    session.clear()
    session["user_id"] = user_id
    session["username"] = username
    session["role"] = "user"

    return ok({"id": user_id, "username": username, "role": "user"}, message="注册成功")


@auth_bp.post("/login")
def login():
    """
    登录
    请求体 JSON:
      username: 用户名
      password: 密码
    """
    body = request.get_json(silent=True) or {}
    username = (body.get("username") or request.form.get("username", "")).strip()
    password = (body.get("password") or request.form.get("password", "")).strip()

    err = _validate_username(username) or _validate_password(password)
    if err:
        return fail(err)

    with db_cursor() as cur:
        cur.execute(
            """
            SELECT id, username, password, role, status
            FROM users WHERE username = %s LIMIT 1
            """,
            (username,),
        )
        user = cur.fetchone()

    if not user or str(user["password"]) != password:
        return fail("用户名或密码错误", 401)
    if int(user.get("status") or 0) != 1:
        return fail("账号已被禁用", 403)

    session.clear()
    session["user_id"] = user["id"]
    session["username"] = user["username"]
    session["role"] = user["role"]

    return ok({"id": user["id"], "username": user["username"], "role": user["role"]}, message="登录成功")


@auth_bp.post("/logout")
def logout():
    session.clear()
    return ok(message="已退出登录")


@auth_bp.get("/me")
def current_user():
    if "user_id" not in session:
        return fail("未登录", 401)
    return ok({
        "id": session["user_id"],
        "username": session.get("username"),
        "role": session.get("role"),
    })
