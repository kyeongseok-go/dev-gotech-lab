"""그림에 얹는 짧은 제목 검사. 숫자·과장 검사는 카드 문구 파이프라인(caption/checks.py)의 것을 그대로 쓴다.

카드에 없는 숫자·영문 이름·과장은 막지만, 한글 사실이 맞는지는 코드로 알 수 없다. 사람이 카드와 대조해야 한다.
"""
from __future__ import annotations

import html
import re
import sys
from pathlib import Path
from typing import Any, Mapping

LIB = Path(__file__).resolve().parents[1] / "card-news-pipeline" / "lib"
if str(LIB) not in sys.path:
    sys.path.insert(0, str(LIB))

from caption import checks  # noqa: E402

LINES = 2
LINE_MAX = 16
# 카드 문구 사전에 없는 말. 짧은 제목은 근거를 함께 적을 자리가 없어 더 엄하게 막는다
HYPE_EXTRA = ("압도", "세계 최초", "사상 최초", "최강", "초격차", "극찬", "폭발", "완벽", "전격", "독보적", "파격", "초대박")
# 영문 표현 → 카드 원문에서 찾을 다른 표기
ALIASES = {"claude": ("claude",), "ai": ("ai", "인공지능")}


def clean(text: Any) -> str:
    """피드에서 온 글의 HTML 표기를 푼다. `&amp;quot;`처럼 두 번 감싼 것이 있다."""
    return html.unescape(html.unescape(str(text or "")))


def source_of(card: Mapping[str, Any]) -> str:
    """대조할 원문: 카드에 실린 글과 원문 주소(회사 이름이 주소에만 있는 카드가 있다)."""
    extra = [str(card.get("why") or "")]
    extra += [f"{n.get('value', '')} {n.get('label', '')}" for n in card.get("key_numbers") or []]
    parts = [card.get("title"), card.get("summary"), " ".join(card.get("tags") or []), card.get("external_link"), *extra]
    return clean(" ".join(str(p) for p in parts if p))


def _latin_words(text: str) -> list[str]:
    return re.findall(r"[a-z][a-z0-9]*", checks.normalize(text).casefold())


def problems(head: Any, card: Mapping[str, Any]) -> list[str]:
    """짧은 제목의 문제 목록. 비어 있으면 통과."""
    if not isinstance(head, (list, tuple)) or len(head) != LINES or not all(isinstance(x, str) and x.strip() for x in head):
        return [f"{LINES}줄이 아님"]
    source = source_of(card)
    found = [f"{len(line)}자 > {LINE_MAX}자: {line}" for line in head if len(line) > LINE_MAX]
    fake = {"hook": list(head)}
    found += [v["detail"] for v in checks.check_numbers(fake, source) + checks.check_hype(fake, source)]
    joined, folded = " ".join(head), checks.normalize(source).casefold()
    found += [f"과장 '{word}'" for word in HYPE_EXTRA if word in joined]
    found += [f"카드에 없는 영문: {w}" for w in _latin_words(joined) if not any(a in folded for a in ALIASES.get(w, (w,)))]
    return found
