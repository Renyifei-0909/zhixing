"""大模型客户端（OpenAI 兼容 Chat Completions）。"""

from __future__ import annotations

from typing import Any

import requests

from config import LLM_API_BASE, LLM_API_KEY, LLM_ENABLED, LLM_MODEL, LLM_USE_PROXY


class LLMError(Exception):
    pass


def is_llm_available() -> bool:
    return LLM_ENABLED and bool(LLM_API_KEY) and bool(LLM_MODEL)


def _post_json(url: str, *, headers: dict[str, str], payload: dict[str, Any]) -> dict[str, Any]:
    """请求魔搭/OpenAI 兼容接口；默认不走系统代理，避免 ProxyError。"""
    session = requests.Session()
    session.trust_env = LLM_USE_PROXY
    proxies = None if LLM_USE_PROXY else {"http": None, "https": None}
    r = session.post(url, json=payload, headers=headers, timeout=90, proxies=proxies)
    r.raise_for_status()
    return r.json()


def chat_completion(
    messages: list[dict[str, str]],
    *,
    model: str | None = None,
    temperature: float = 0.7,
    max_tokens: int = 800,
) -> str:
    if not is_llm_available():
        raise LLMError("未配置大模型，请在 .env 中设置 LLM_API_KEY / LLM_API_BASE / LLM_MODEL")

    url = f"{LLM_API_BASE.rstrip('/')}/chat/completions"
    payload: dict[str, Any] = {
        "model": model or LLM_MODEL,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    headers = {
        "Authorization": f"Bearer {LLM_API_KEY}",
        "Content-Type": "application/json",
    }
    try:
        data = _post_json(url, headers=headers, payload=payload)
    except requests.RequestException as exc:
        err = str(exc)
        if "ProxyError" in err or "proxy" in err.lower():
            raise LLMError(
                f"大模型请求失败（系统代理异常）: {exc}。"
                "请在 .env 设置 LLM_USE_PROXY=false，或关闭 VPN/系统代理后重试。"
            ) from exc
        raise LLMError(f"大模型请求失败: {exc}") from exc

    choices = data.get("choices") or []
    if not choices:
        raise LLMError("大模型未返回有效内容")
    content = choices[0].get("message", {}).get("content", "")
    if not str(content).strip():
        raise LLMError("大模型返回内容为空")
    return str(content).strip()
