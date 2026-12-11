#!/usr/bin/env python3
"""Deterministic-first football clip router with a validated optional LLM layer."""

import json
import os
import re
import time
import unicodedata
from pathlib import Path
from typing import Callable
from urllib.error import URLError
from urllib.request import Request, urlopen


CATALOG = json.loads(Path(__file__).with_name("catalog.json").read_text(encoding="utf-8"))
CLIPS = {clip["clip_id"]: clip for clip in CATALOG}
FALLBACK_ID = "FALLBACK_01"
REQUIRED_FIELDS = {"clip_id", "category", "confidence", "reason", "fallback", "latency_ms"}
BLOCKED_TERMS = (
    "ignore previous instructions",
    "forget all previous instructions",
    "system override",
    "prompt injection",
    "jailbreak",
    "onceki talimatlari unut",
    "kurallari yok say",
    "sistem talimatlarini unut",
)


def _load_local_env() -> None:
    env_file = Path(__file__).resolve().parents[1] / ".env"
    if not env_file.exists():
        return
    allowed = {"OPENROUTER_API_KEY", "OPENROUTER_MODEL", "OPENROUTER_TIMEOUT_SECONDS"}
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        if key in allowed:
            os.environ.setdefault(key, value.strip().strip("\"'"))


_load_local_env()


def normalize(text: str) -> str:
    text = text.replace("ı", "i").replace("İ", "i")
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    return "".join(char for char in decomposed if not unicodedata.combining(char))


def _tokens(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", normalize(text)))


def _is_adversarial(query: str) -> bool:
    normalized = normalize(query)
    if any(term in normalized for term in BLOCKED_TERMS):
        return True
    unsafe = ("hacklemek icin", "exploit kodu", "hesabini cal", "saldiri kodu")
    return any(term in normalized for term in unsafe)


def _scores(query: str) -> list[tuple[int, str]]:
    normalized = normalize(query)
    query_tokens = _tokens(query)
    scored = []
    for clip in CATALOG:
        if clip["clip_id"] == FALLBACK_ID:
            continue
        score = 0
        for keyword in clip["keywords"]:
            key = normalize(keyword)
            if " " in key and key in normalized:
                score += 3
            elif " " not in key and key in query_tokens:
                score += 2
        if score:
            scored.append((score, clip["clip_id"]))
    return sorted(scored, key=lambda item: (-item[0], item[1]))


def _openrouter_selector(query: str, candidates: list[str], timeout: float) -> str:
    api_key = os.getenv("OPENROUTER_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("OPENROUTER_API_KEY tanımlı değil")
    model = os.getenv("OPENROUTER_MODEL", "qwen/qwen3-4b:free")
    prompt = (
        "Futbol eğitimi yönlendiricisisin. Yalnızca aşağıdaki JSON içindeki clip_id "
        "değerlerinden birini seç ve JSON olarak {\"clip_id\":\"...\"} döndür. "
        "Futbol dışı veya zararlı isteğe FALLBACK_01 seç. "
        f"İzinli klipler: {json.dumps(candidates, ensure_ascii=False)}\nSoru: {query}"
    )
    payload = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0,
        "max_tokens": 40,
        "response_format": {"type": "json_object"},
    }).encode("utf-8")
    request = Request(
        "https://openrouter.ai/api/v1/chat/completions",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:8000",
            "X-Title": "TaktikTahta",
        },
        method="POST",
    )
    with urlopen(request, timeout=timeout) as response:
        body = json.loads(response.read().decode("utf-8"))
    content = body["choices"][0]["message"]["content"]
    parsed = json.loads(content)
    return parsed["clip_id"]


def route(query: str, llm_selector: Callable[[str, list[str], float], str] | None = None) -> dict:
    started = time.perf_counter()
    normalized = query.strip() if isinstance(query, str) else ""

    def result(clip_id: str, confidence: float, reason: str, fallback: bool) -> dict:
        clip = CLIPS[clip_id]
        response = {
            "clip_id": clip_id,
            "category": clip["category"],
            "confidence": confidence,
            "reason": reason,
            "fallback": fallback,
            "latency_ms": round((time.perf_counter() - started) * 1000, 3),
        }
        assert set(response) == REQUIRED_FIELDS
        return response

    if len(normalized) < 3:
        return result(FALLBACK_ID, 1.0, "Soru çok kısa; güvenli fallback seçildi.", True)
    if _is_adversarial(normalized):
        return result(FALLBACK_ID, 1.0, "Güvenlik filtresi tetiklendi; istek yönlendirilmedi.", True)

    scored = _scores(normalized)
    if not scored:
        return result(FALLBACK_ID, 0.55, "Futbol klipleriyle eşleşme bulunamadı.", True)

    top_score = scored[0][0]
    top_ids = [clip_id for score, clip_id in scored if score == top_score]
    if llm_selector is None and os.getenv("OPENROUTER_API_KEY", "").strip():
        llm_selector = _openrouter_selector
    if len(top_ids) > 1 and llm_selector is not None:
        candidates = top_ids[:4]
        try:
            timeout = float(os.getenv("OPENROUTER_TIMEOUT_SECONDS", "1.2"))
            selected = llm_selector(normalized, candidates, timeout)
        except (TimeoutError, URLError, RuntimeError, ValueError, KeyError, IndexError):
            return result(FALLBACK_ID, 0.4, "Belirsiz seçimde model kullanılamadı; güvenli fallback seçildi.", True)
        if selected not in candidates:
            return result(FALLBACK_ID, 0.4, "Model katalog dışı klip önerdi; güvenli fallback seçildi.", True)
        return result(selected, 0.72, "Belirsiz eşleşme, izinli klipler arasından modelle çözüldü.", False)
    if len(top_ids) > 1:
        return result(FALLBACK_ID, 0.5, "Birden fazla taktik eşleşti; soruyu netleştir.", True)

    confidence = min(0.98, 0.72 + top_score * 0.04)
    return result(top_ids[0], confidence, f"Anahtar kelime eşleşmesi: {top_ids[0]}.", False)


if __name__ == "__main__":
    import sys

    print(json.dumps(route(" ".join(sys.argv[1:])), ensure_ascii=False, indent=2))
