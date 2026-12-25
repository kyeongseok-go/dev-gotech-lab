"""소식의 주인공 찾기. 엉뚱한 회사가 붙는 것보다 비워 두는 편이 낫다.

제목 앞쪽에 이름이 나온 회사만 주인공으로 본다. 본문이나 태그에 스친 이름은 보지 않는다.
제목에 회사가 없으면 원문이 그 회사의 공식 주소일 때만 붙인다.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any, Mapping
from urllib.parse import urlsplit

import yaml

CONFIG = Path(__file__).resolve().parents[2] / "config" / "brands.yaml"
# 이름이 이 자리(글자 수) 안에서 시작해야 주인공이다. "Introducing the new …" 정도의 앞말까지 허용한다
LEAD_CHARS = 32
# 개인 경험담·질문·모음 글은 제목 앞에 회사가 나와도 그 회사의 소식이 아니다
PERSONAL = re.compile(r"^(?:i|i'm|i’m|my|we|show hn|ask hn|got|top \d+|how i|built)\b", re.I)
# 이름 앞뒤에 붙어 다른 물건이 되는 글자(llm-gemini, Swift-Qwen)
GLUE_BEFORE, GLUE_AFTER = r"(?<![\w.-])", r"(?![a-z])"
HOSTED_ON = re.compile(r"\s*[·|-]\s*(?:Hugging Face|GitHub)\s*$", re.I)      # 올라온 곳을 적은 꼬리말
JOINT = re.compile(r"^\s*(?:,|·|/|&|\band\b|와|과)\s*", re.I)


@dataclass(frozen=True)
class Subject:
    """그림의 주인공. key 가 없으면 회사를 정하지 못한 카드다."""
    key: str | None
    name: str
    looks: tuple[Mapping[str, Any], ...]
    use: str = "text"
    config: Mapping[str, Any] = field(default_factory=dict)


@lru_cache(maxsize=1)
def load_config() -> dict[str, Any]:
    return yaml.safe_load(CONFIG.read_text(encoding="utf-8"))


def _pattern(raw: str) -> re.Pattern[str]:
    return re.compile(rf"{GLUE_BEFORE}(?:{raw}){GLUE_AFTER}", re.I)


def _host(link: str | None) -> str:
    """'github.com/anthropics/claude-code' 처럼 경로까지 견줄 수 있게 'host/path' 로 돌려준다."""
    parts = urlsplit(link or "")
    return f"{parts.netloc.removeprefix('www.')}{parts.path}".casefold()


def _brand(key: str) -> Subject:
    b = load_config()["brands"][key]
    return Subject(key, b["name"], tuple(b["looks"]), b["use"], b)


def _named(title: str) -> list[tuple[int, int, str]]:
    """제목에 나온 회사: (시작, 끝, 키). 앞에 나온 순서. 같은 자리면 긴 이름이 이긴다."""
    found = []
    for key, b in load_config()["brands"].items():
        if m := _pattern(b["match"]).search(title):
            found.append((m.start(), m.end(), key))
    return sorted(found, key=lambda f: (f[0], -f[1]))


def _duo(title: str, named: list[tuple[int, int, str]]) -> Subject | None:
    """'Anthropic and OpenAI …' 처럼 나란히 적힌 두 회사. 한쪽 로고만 크게 두지 않고 이름을 함께 적는다."""
    if len(named) < 2:
        return None
    (_, end, a), (start, _, b) = named[0], named[1]
    between = title[end:start]
    if start < end or not JOINT.fullmatch(between + " "):
        return None
    first, second = _brand(a), _brand(b)
    return Subject(f"{a}+{b}", f"{first.name}\n{second.name}", first.looks)


def _owned_product(owner: Subject, title: str) -> Subject:
    """'Anthropic announces … Claude …' 처럼 제목에 그 회사의 제품이 있으면 제품 이름이 더 잘 읽힌다."""
    for _, _, key in _named(title):
        if load_config()["brands"][key].get("owner") == owner.name:
            return _brand(key)
    return owner


def _product(title: str) -> Subject | None:
    """회사는 아니지만 이름이 분명한 도구(llm-gemini 같은 제3자 플러그인)."""
    for key, p in load_config()["products"].items():
        if m := re.match(p["match"], title, re.I):
            return Subject(key, m.expand(p["name"]), (p,))
    return None


def _from_title(title: str) -> Subject | None:
    title = HOSTED_ON.sub("", title)
    if product := _product(title):
        return product
    if PERSONAL.match(title):
        return None
    named = _named(title)
    if not named or named[0][0] > LEAD_CHARS:
        return None
    return _duo(title, named) or _owned_product(_brand(named[0][2]), title)


def _from_host(link: str | None, title: str) -> Subject | None:
    where = _host(link)
    for key, b in load_config()["brands"].items():
        for host in b.get("hosts", ()):
            if where == host or where.startswith(f"{host}/") or ("/" not in host and where.split("/")[0].endswith(f".{host}")):
                return _owned_product(_brand(key), title)
    return None


def source_name(link: str | None) -> str:
    host = _host(link).split("/")[0]
    return "reddit.com" if host.endswith(("redd.it", "reddit.com")) else host


def _nobody(card: Mapping[str, Any]) -> Subject:
    return Subject(None, source_name(card.get("external_link")) or "GoTechy", tuple(load_config()["nobody"]))


def find(card: Mapping[str, Any]) -> Subject:
    """카드의 주인공. 정하지 못하면 출처 주소를 이름으로 쓰는 key 없는 Subject."""
    fixed = load_config().get("corrections") or {}
    if card.get("id") in fixed:
        key = fixed[card["id"]]
        return _brand(key) if key else _nobody(card)
    titles = [str(t).strip() for t in (card.get("title"), card.get("original_title")) if t]
    for title in titles:
        if hit := _from_title(title):
            return hit
    return _from_host(card.get("external_link"), " ".join(titles)) or _nobody(card)
