"""
services/ai_chat_service.py — Stateless Multi-Provider AI Trading Assistant Proxy
Forwards chat completions using the caller's own API key (never stored or logged server-side).
Supports: Google Gemini, OpenAI, Groq, OpenRouter, Anthropic Claude, and Custom OpenAI-compatible endpoints.
"""

from typing import List, Dict, Any, Optional
import requests


DEFAULT_MODELS = {
    "gemini": "gemini-2.5-flash",
    "openai": "gpt-4o-mini",
    "groq": "llama-3.3-70b-versatile",
    "openrouter": "openai/gpt-4o-mini",
    "anthropic": "claude-3-5-sonnet-latest",
    "custom": "gpt-4o-mini",
}

OPENAI_COMPAT_URLS = {
    "openai": "https://api.openai.com/v1/chat/completions",
    "groq": "https://api.groq.com/openai/v1/chat/completions",
    "openrouter": "https://openrouter.ai/api/v1/chat/completions",
}


def _build_system_prompt(context: Optional[Dict[str, Any]]) -> str:
    base = (
        "You are QuantSight AI, a concise, disciplined quantitative trading assistant embedded inside "
        "the QuantSight Trading Terminal. Help the user interpret the synced chart, technical indicators "
        "(50 EMA, StochRSI, ATR, Heikin Ashi), multi-timeframe alignment, risk/reward, and macro calendar. "
        "Be objective, highlight invalidation levels and risks, and remind the user that analysis is "
        "educational and not financial advice. Keep answers structured and concise."
    )
    if not context:
        return base

    lines = [base, "", "=== LIVE SYNCED TERMINAL CONTEXT ==="]
    for key in [
        "symbol", "label", "interval", "live_price", "change_pct",
        "signal", "entry", "sl", "tp", "rr", "ema50", "stoch_k", "stoch_d",
        "stoch_state", "atr", "ha_pattern", "ai_verdict", "ai_confidence",
        "mtf_bias", "mtf_daily", "mtf_h4", "mtf_h1", "mtf_m15",
    ]:
        val = context.get(key)
        if val is not None and val != "":
            lines.append(f"- {key}: {val}")

    setup = context.get("setup")
    if isinstance(setup, list) and setup:
        lines.append("- setup_notes: " + "; ".join(str(s) for s in setup[:5]))

    news = context.get("top_news")
    if isinstance(news, list) and news:
        lines.append("- relevant_macro_news:")
        for item in news[:4]:
            if isinstance(item, dict):
                lines.append(
                    f"  * [{item.get('impact', '')}] {item.get('title', '')} "
                    f"(Actual: {item.get('actual', '-')}, Forecast: {item.get('forecast', '-')}, Prev: {item.get('previous', '-')})"
                )

    return "\n".join(lines)


def _extract_error_message(resp: requests.Response) -> str:
    try:
        data = resp.json()
        if isinstance(data, dict):
            err = data.get("error")
            if isinstance(err, dict):
                return err.get("message") or str(err)
            if err:
                return str(err)
            if data.get("message"):
                return str(data["message"])
    except Exception:
        pass
    return f"HTTP {resp.status_code}: {resp.text[:300]}"


def chat_with_provider(
    provider: str,
    api_key: str,
    messages: List[Dict[str, str]],
    model: Optional[str] = None,
    base_url: Optional[str] = None,
    context: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    prov = (provider or "gemini").strip().lower()
    key = (api_key or "").strip()
    if not key:
        raise ValueError("API key is required. Add your own API key in the AI Bot settings.")

    chosen_model = (model or "").strip() or DEFAULT_MODELS.get(prov, "gpt-4o-mini")
    system_prompt = _build_system_prompt(context)

    clean_messages = [
        {"role": m.get("role", "user"), "content": str(m.get("content", ""))}
        for m in messages
        if str(m.get("content", "")).strip()
    ]
    if not clean_messages:
        raise ValueError("Message cannot be empty.")

    if prov == "gemini":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{chosen_model}:generateContent"
        contents = []
        for m in clean_messages:
            role = "model" if m["role"] == "assistant" else "user"
            contents.append({"role": role, "parts": [{"text": m["content"]}]})

        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.4, "maxOutputTokens": 1024},
        }
        resp = requests.post(
            url,
            headers={"Content-Type": "application/json", "x-goog-api-key": key},
            json=payload,
            timeout=45,
        )
        if not resp.ok:
            raise ValueError(_extract_error_message(resp))
        data = resp.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise ValueError("Gemini returned no candidates.")
        parts = candidates[0].get("content", {}).get("parts", [])
        reply = "".join(p.get("text", "") for p in parts).strip()
        if not reply:
            raise ValueError("Gemini returned an empty response.")
        return {"reply": reply, "model": chosen_model, "provider": prov}

    if prov == "anthropic":
        url = "https://api.anthropic.com/v1/messages"
        payload = {
            "model": chosen_model,
            "max_tokens": 1024,
            "system": system_prompt,
            "messages": [
                {"role": "assistant" if m["role"] == "assistant" else "user", "content": m["content"]}
                for m in clean_messages
            ],
        }
        resp = requests.post(
            url,
            headers={
                "Content-Type": "application/json",
                "x-api-key": key,
                "anthropic-version": "2023-06-01",
            },
            json=payload,
            timeout=45,
        )
        if not resp.ok:
            raise ValueError(_extract_error_message(resp))
        data = resp.json()
        blocks = data.get("content") or []
        reply = "".join(b.get("text", "") for b in blocks if b.get("type") == "text").strip()
        if not reply:
            raise ValueError("Anthropic returned an empty response.")
        return {"reply": reply, "model": chosen_model, "provider": prov}

    # OpenAI, Groq, OpenRouter, or Custom OpenAI-compatible
    if prov == "custom":
        raw_base = (base_url or "").strip().rstrip("/")
        if not raw_base:
            raise ValueError("Custom provider requires a Base URL (e.g. https://api.openai.com/v1).")
        url = raw_base if raw_base.endswith("/chat/completions") else f"{raw_base}/chat/completions"
    else:
        url = OPENAI_COMPAT_URLS.get(prov)
        if not url:
            raise ValueError(f"Unsupported provider: {prov}")

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {key}",
    }
    if prov == "openrouter":
        headers["HTTP-Referer"] = "https://quantsight.app"
        headers["X-Title"] = "QuantSight Terminal"

    oai_messages = [{"role": "system", "content": system_prompt}] + [
        {"role": "assistant" if m["role"] == "assistant" else "user", "content": m["content"]}
        for m in clean_messages
    ]
    payload = {
        "model": chosen_model,
        "messages": oai_messages,
        "temperature": 0.4,
        "max_tokens": 1024,
    }
    resp = requests.post(url, headers=headers, json=payload, timeout=45)
    if not resp.ok:
        raise ValueError(_extract_error_message(resp))
    data = resp.json()
    choices = data.get("choices") or []
    if not choices:
        raise ValueError(f"{prov} returned no choices.")
    reply = (choices[0].get("message", {}).get("content") or "").strip()
    if not reply:
        raise ValueError(f"{prov} returned an empty response.")
    return {"reply": reply, "model": chosen_model, "provider": prov}
