"""카드 글에서 이름, 짧은 제목, 큰 말, 사건을 고른다. 카드에 없는 말은 만들지 않는다."""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Mapping

from . import subject
from .news import clean

# 먼저 적은 것이 이긴다. 제목에서 찾은 사건이 큰 글자의 움직임을 정한다
EVENTS = (
    ("crack", r"취약\w*|보안|해킹|유출|악성\w*|탈옥|증류|암호|malware|vulnerab\w*|exploit\w*|jailbreak\w*|cyber\w*|leak\w*"),
    ("gone", r"사라\w*|중단\w*|종료\w*|제거\w*|삭제\w*|removes?|kills?|sunset\w*"),
    ("down", r"인하\w*|할인\w*|하락\w*|무료|credits?|cheap\w*"),
    ("up", r"1위|상승\w*|앞섰\w*|돌파\w*|#1|tripled|faster"),
    ("add", r"추가|지원|업데이트|도입|수정|번들|adds?|adding|support\w*|update\w*"),
    ("open", r"공개|출시|등장|프리뷰|introducing|released?|unveils?|announc\w*|launch\w*|open sources?"),
)
STRONG = {"crack", "gone", "down", "up"}      # 틀리면 뜻이 뒤집히는 움직임
PLAIN = {"기능", "정식", "새", "공동", "관리", "주장", "의혹", "앱", "대한", "위한", "방법", "부터", "까지", "개월간", "소식", "공개해야", "종합", "통합"}
COMMON = {"the", "and", "with", "our", "for", "introducing", "from", "could", "what", "official", "using", "uses", "open", "every"}
TAIL = re.compile(r"(?:에서|에게|으로|까지|부터|이다|한다|했다|은|는|이|가|을|를|의|에|로|와|과|도)$")
NUMBER = re.compile(r"\b[vV]?\d+(?:\.\d+)+(?:[ab]\d+)?\b|\b[A-Z]?\d+(?:\.\d+)?(?![\w%])")
NOT_VERSION = re.compile(r"~?\d[\d.,]*\s?(?:년|월|부|개월|시간|MB|GB|B\b|M\b|t/s|x\b|sessions|times)|-year-old")
LINE_MAX = 30


@dataclass(frozen=True)
class Story:
    """그림 한 장에 필요한 말."""
    id: int
    title: str
    line: str                       # 짧은 제목
    word: str                       # 가장 크게 보일 말
    event: str
    name: str
    looks: tuple[Mapping[str, Any], ...]
    use: str = "text"
    config: Mapping[str, Any] = field(default_factory=dict)


def _match(event: str, title: str) -> re.Match[str] | None:
    rule = dict(EVENTS).get(event)
    return re.search(rf"(?<![A-Za-z])(?:{rule})", title, re.I) if rule else None


def _event(title: str, motion: str | None) -> str:
    """제목에서 찾은 사건. 모델이 고른 움직임은 제목에도 그 말이 있을 때만 따르고, 어긋나면 센 움직임을 쓰지 않는다."""
    found = next((name for name, _ in EVENTS if _match(name, title)), "say")
    if not motion or motion == found:
        return found
    if motion == "say" or _match(motion, title):
        return motion
    return "say" if found in STRONG else found


def _short(title: str) -> str:
    """긴 제목은 기호로 나눈 토막 가운데 가장 구체적인 쪽(뒤쪽)을 쓴다."""
    title = re.sub(r"\s*\[[A-Z]\]\s*$|\s*·\s*(?:Hugging Face|GitHub)$", "", title).strip()
    if len(title) <= LINE_MAX:
        return title
    parts = [p.strip() for p in re.split(r"\s+[-–—|]\s+|:\s+|\.\s+", title) if len(p.strip()) >= 6]
    fits = [p for p in parts if len(p) <= LINE_MAX]
    return fits[-1] if fits else min(parts or [title], key=len)


def _stem(word: str) -> str:
    return TAIL.sub("", word) if len(word) > 2 else word


def _troubled(title: str, event: str, hit: re.Match[str] | None) -> str:
    """무엇이 사라졌나, 무엇이 뚫렸나."""
    if not hit or event not in ("gone", "crack"):
        return ""
    if event == "crack" and (m := re.match(r"취약점|[가-힣]{2,4}", title[hit.start():])):
        return m[0]
    before = [w for w in re.findall(r"[가-힣]{2,}", title[: hit.start()]) if w not in PLAIN]
    return _stem(before[-1]) if before else ""


def _word(card: Mapping[str, Any], title: str, line: str, event: str, name: str) -> str:
    """모델이 고른 큰 말이 없을 때 제목에서 고른다."""
    hit = _match(event, title)
    if event == "up" and hit and re.search(r"1위|#1", hit[0]):
        return hit[0]
    if event == "down" and (m := re.search(r"\d+%", title)):
        return m[0]
    for tag in card.get("tags") or []:                      # 제목에 그대로 나온 한글 태그가 가장 구체적이다
        if tag in line and re.fullmatch(r"[가-힣]{2,6}", tag):
            return tag
    if word := _troubled(title, event, hit):
        return word
    if (m := NUMBER.search(NOT_VERSION.sub("", title))) and not re.fullmatch(r"20\d\d", m[0]):
        return m[0]
    han = [w for w in map(_stem, re.findall(r"[가-힣]{2,}", line)) if w not in PLAIN and 2 <= len(w) <= 5]
    if han:
        return max(han, key=len)
    latin = [w for w in re.findall(r"(?<![\w-])[A-Za-z][\w+]{2,10}(?![\w-])", line) if w.lower() not in COMMON and w.lower() != name.lower()]
    return max(latin, key=len) if latin else name


def read(card: Mapping[str, Any], *, word: str = "", motion: str | None = None, force: str | None = None) -> Story:
    who, title = subject.find(card), clean(card.get("title"))
    name, line = who.name.replace("\n", " · "), _short(title)
    event = force or _event(title, motion)
    if who.use == "text" and (m := re.match(rf"({re.escape(name)}(?: [\w.]+){{0,2}}),\s*(\S.{{5,}})$", line)):
        name, line = m[1], m[2]                             # 'Claude 5.6, JSON …' 은 이름과 제목으로 나눈다
    # 사라진 것은 제목의 '사라졌다' 바로 앞말이고, 1위 소식은 '1위' 다. 이름은 위쪽에 크게 나오므로 되풀이하지 않는다
    told = "" if re.sub(r"\s+", "", word).casefold() in re.sub(r"\s+", "", name).casefold() else word
    hit = _match(event, title)
    fixed = _troubled(title, event, hit) if event == "gone" else hit[0] if event == "up" and hit and hit[0] in ("1위", "#1") else ""
    big = fixed or told or _word(card, title, line, event, who.name)
    return Story(int(card.get("id") or 0), title, line, big, event, name, tuple(who.looks), who.use, dict(who.config))
