"""근거 문장 읽기. 모델이 잘라 준 구절이 아니라 그 구절이 든 문장 전체에서 짝과 조건을 읽는다.

글자만으로 가릴 수 없으면 틀렸다고 본다. 버린 그림은 더 단순한 그림으로 바뀔 뿐이지만, 틀린 그림은 그대로 나간다.
"""
from __future__ import annotations

import re
from typing import Mapping

from caption import checks

from .wording import HYPHENS, fold, literal, numerals, shape, squeeze

_END = re.compile(r"[.!?。][\"')\]]*\s+(?=[^\sa-z0-9$€£¥₩])")
_SHORT = re.compile(r"(?:\b(?:approx|vs|etc|inc|corp|ltd|co|no|fig|est|dr|mr|ms|st|jr|avg|max|min)|(?<![A-Za-z])[A-Za-z])\.$", re.I)     # 'approx.' 'U.S.' 의 점
_GOES_ON = re.compile(r"(?:,|\b(?:to|of|than|by|about|around|over|under|nearly|roughly|as|at|a|an|the|and|or|with|for|from|in|on|is|are|was|were|not))$", re.I)
_TOKEN = re.compile(r"[0-9A-Za-z][0-9A-Za-z.+-]*")


def _low(text: str) -> str:
    """길이가 그대로인 소문자. 찾은 자리를 원래 글에서 그대로 쓴다."""
    return "".join(low if len(low := c.casefold()) == 1 else c for c in text)


def _paragraphs(source: str) -> list[str]:
    """줄바꿈으로 나눈 글. 문장 가운데서 줄이 바뀐 자리는 잇는다."""
    out: list[str] = []
    for raw in re.split(r"[\r\n]+", source):
        line = checks.normalize(raw).translate(HYPHENS)
        if line and out and (re.match(r"[a-z0-9$€£¥₩%(,]", line) or _GOES_ON.search(out[-1])):
            out[-1] = f"{out[-1]} {line}"
        elif line:
            out.append(line)
    return out


def sentence(evidence: str, source: str, *, before: int = 0) -> str:
    """구절이 든 문장(여러 문장에 걸치면 모두). before 만큼 앞 문장도 붙인다. 찾지 못하면 구절 그대로."""
    wanted = _low(checks.normalize(evidence).translate(HYPHENS))
    for text in (*_paragraphs(source), checks.normalize(source).translate(HYPHENS)):
        at = _low(text).find(wanted)
        if at < 0:
            continue
        ends = [m.end() for m in _END.finditer(text) if not _SHORT.search(text[:m.start() + 1])]
        starts = [0, *(e for e in ends if e <= at)]
        start = starts[max(0, len(starts) - 1 - before)]
        stop = min((e for e in ends if e >= at + len(wanted)), default=len(text))
        return text[start:stop].strip()
    return evidence


def clause(name: str, text: str) -> str | None:
    """이름이 든 절. 이름이 옮긴 말이라 찾을 수 없으면 None."""
    keys = [name] if has(name, text) else _TOKEN.findall(name)
    parts = re.split(r"[,;:]\s|\s(?:while|whereas|but|and|although|though)\s|(?<=[가-힣]고)\s|(?<=지만)\s", fold(text))
    return next((p for p in parts if keys and all(has(k, p) for k in keys)), None)


# ── 이름 찾기 ─────────────────────────────────────────────

def _whole(phrase: str) -> str:
    """띄어쓰기는 달라도 되지만, 더 긴 영문 이름이나 숫자의 토막이면 안 된다."""
    text = squeeze(phrase)
    head = r"(?<![0-9a-z])" if re.match(r"[0-9a-z]", text) else ""
    tail = r"(?![0-9a-z]|[.,-][0-9])" if re.search(r"[0-9a-z]$", text) else ""
    return head + r"\s*".join(map(re.escape, text)) + tail


def has(phrase: str, text: str) -> bool:
    return bool(squeeze(phrase)) and bool(re.search(_whole(phrase), fold(text)))


def foreign_words(phrase: str, text: str) -> list[str]:
    """phrase 의 영문 이름과 숫자 가운데 text 에 없는 것. 우리말은 옮긴 말일 수 있어 보지 않는다."""
    return [w for w in _TOKEN.findall(checks.normalize(phrase).translate(HYPHENS)) if not has(w.rstrip(".-"), text)]


# ── 이름과 값의 짝 ────────────────────────────────────────

_JOINED = r"[^\s\d]{0,3}\s*(?:vs\.?|versus|and|대|,|/|, and)\s*[$€₩]?"
_RIVAL = r"beat(?:s|ing|en)?|trail(?:s|ed|ing)?|behind|ahead of|than|over|above|below|outperform\w*|surpass\w*|overt(?:ake|akes|ook)|top(?:s|ped)|edg(?:es|ed) out"
_NOT_MINE = re.compile(rf"\b(?:{_RIVAL}|which|who|whose|leader|rivals?|others?|competitors?)\b|보다|제치|앞서|앞섰|뒤처|이긴|이겼")
_AS_RIVAL = re.compile(rf"(?:\b(?:{_RIVAL})\s(?:the\s|its\s)?)$")
_ATTACHED = r"[^\s\d]{0,3}\s(?:points?\s|점\s)?(?:at|for|in|with|on)\s(?:the\s)?"


def _spots(items: list[Mapping[str, str]], text: str) -> list[tuple[int, int, str, int]]:
    """문장에 나온 이름과 값을 나온 순서로: (처음, 끝, 'name'|'value', 몇 번째 항목)."""
    names = sorted((i for i, x in enumerate(items) if x["name"]), key=lambda i: -len(items[i]["name"]))
    found: list[tuple[int, int, str, int]] = []
    for kind, order in (("name", names), ("value", range(len(items)))):
        for i in order:
            rule = _whole(items[i]["name"]) if kind == "name" else literal(numerals(items[i]["value"])[0])
            found += [(m.start(), m.end(), kind, i) for m in re.finditer(rule, text) if not any(m.start() < b and a < m.end() for a, b, *_ in found)]
    return sorted(found)


def _listed(spots: list[tuple[int, int, str, int]], text: str) -> bool:
    """'A 가 B 보다 높다 (59 vs. 55)' 처럼 이름을 먼저 늘어놓고 값을 같은 순서로 붙여 적은 문장."""
    names, values = [x for x in spots if x[2] == "name"], [x for x in spots if x[2] == "value"]
    if len(values) < 2 or [x[3] for x in names] != [x[3] for x in values] or names[-1][1] > values[0][0]:
        return False
    return all(re.fullmatch(_JOINED, text[a[1]:b[0]]) for a, b in zip(values, values[1:]))


def _owner(at: int, spots: list[tuple[int, int, str, int]], text: str) -> int | None:
    """그 자리의 값이 누구의 것인가: 바로 뒤에 'for A' 로 붙은 이름 → 앞에 마지막으로 나온 이름 → 뒤에 처음 나온 이름. 가릴 수 없으면 None."""
    after = next((x for x in spots[at + 1:] if x[2] == "name"), None)
    if after and re.fullmatch(_ATTACHED, text[spots[at][1]:after[0]]):
        return after[3]
    before = [x for x in spots[:at] if x[2] == "name"]
    if not before:
        return after[3] if after and not _NOT_MINE.search(text[spots[at][1]:after[0]]) else None
    last = before[-1]
    if _AS_RIVAL.search(text[:last[0]]) or _NOT_MINE.search(text[last[1]:spots[at][0]]):       # 'A beat B with 90' 의 90 은 B 의 것이 아니다
        return None
    return last[3]


def pair_errors(items: list[dict[str, str]]) -> list[str]:
    """이름마다 자기 근거 문장에서 자기 값과 짝지어 있어야 한다."""
    for one in items:
        if not has(one["name"], one["evidence"]):
            return [f"근거에 없는 이름: {one['name'] or '(빈칸)'}"]
    for i, one in enumerate(items):
        text = fold(one["evidence"])
        spots = _spots(items, text)
        mine = [n for n, x in enumerate(spots) if x[2] == "value" and x[3] == i]
        if _listed(spots, text):
            continue
        if not mine or any(_owner(n, spots, text) != i for n in mine):
            return [f"이름과 값의 순서나 짝이 근거와 다르다: {one['name']} {one['value']}"]
    return []


def same_measure(items: list[dict[str, str]]) -> list[str]:
    """숫자를 뺀 나머지(통화, 규모, 단위)가 같은 값끼리만 막대로 견준다. 환산은 하지 않는다."""
    return [] if len({shape(i["value"]) for i in items}) == 1 else [f"단위가 같은 값이 아니다: {', '.join(i['value'] for i in items)}"]
