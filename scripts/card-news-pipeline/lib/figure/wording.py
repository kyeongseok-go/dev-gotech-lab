"""원문 속 숫자 곁의 말 읽기: 단위, 어림말(약·최대·이상), 늘고 줄음, 전과 후."""
from __future__ import annotations

import re

from caption import checks

NUMERAL = re.compile(r"(?<![\d.,])\d[\d,]*(?:\.\d+)?")
HYPHENS = str.maketrans({"\u2010": "-", "\u2011": "-", "\u2012": "-"})


def fold(text: object) -> str:
    """견주기 좋게: 따옴표·붙임표·공백·대소문자를 맞춘다."""
    return checks.normalize(str(text or "")).translate(HYPHENS).casefold()


def squeeze(text: object) -> str:
    return re.sub(r"\s+", "", fold(text))


def numerals(text: str) -> list[str]:
    return [m.group(0).rstrip(",") for m in NUMERAL.finditer(fold(text))]


def literal(number: str) -> str:
    """그 숫자만 찾는 규칙. '5' 를 '55' 나 '5.6' 에서 찾지 않는다."""
    return rf"(?<![\d.,]){re.escape(number)}(?!\d|[.,]\d)"


def shape(value: str) -> str:
    """값에서 숫자만 뺀 꼴. '900M' 과 '1.2B', '2s' 와 '500ms' 는 다르다."""
    return squeeze(NUMERAL.sub("#", fold(value)))


# ── 단위 ──────────────────────────────────────────────────
# %·배·통화는 caption/checks.py 가 본다. 여기서는 바꿔 적기 쉬운 나머지를 본다
_UNITS = tuple((name, re.compile(rf"^[\s-]?(?:{rule})", re.I)) for name, rule in (
    ("밀리초", r"밀리초|ms\b|milliseconds?\b"), ("초", r"초|seconds?\b|secs?\b|s\b"), ("분", r"분|minutes?\b|mins?\b"),
    ("시간", r"시간|hours?\b|hrs?\b|h\b"), ("일", r"일(?!곱)|days?\b"), ("주", r"주(?!요)|weeks?\b"), ("개월", r"개월|달(?!러)|months?\b"),
    ("년", r"년|years?\b"), ("KB", r"kb\b"), ("MB", r"mb\b"), ("GB", r"gb\b"), ("TB", r"tb\b"), ("MW", r"mw\b"), ("GW", r"gw\b"),
    ("토큰", r"토큰|tokens?\b"), ("명", r"명|people\b|users?\b|developers?\b|employees?\b|members?\b|customers?\b"),
    ("점", r"점|points?\b"), ("km", r"km\b|킬로미터"), ("cm", r"cm\b"), ("mm", r"mm\b"), ("nm", r"nm\b"), ("kg", r"kg\b"), ("g", r"g\b"), ("mg", r"mg\b"),
    ("Hz", r"hz\b"), ("kHz", r"khz\b"), ("MHz", r"mhz\b"), ("GHz", r"ghz\b"), ("W", r"w\b|watts?\b"), ("kW", r"kw\b"), ("V", r"v\b"), ("px", r"px\b|픽셀"),
    ("fps", r"fps\b"), ("tps", r"tps\b|t/s"), ("rpm", r"rpm\b"), ("도", r"도(?![가-힣])|°"),
))
_MEASURED = re.compile(r"^\s?(?:%|퍼센트|per\s?cent|배|x\b|×|달러|dollars?|유로|euros?|원)", re.I)
_SCALE = re.compile(r"^\s?([천만억조]+|(?:thousand|million|billion|trillion|mn|bn|[kmbt])\b)", re.I)
_SAME_SCALE = {"thousand": "k", "million": "m", "mn": "m", "billion": "b", "bn": "b", "trillion": "t"}


def _scale(rest: str) -> str:
    found = _SCALE.match(rest)
    return _SAME_SCALE.get(found[1], found[1]) if found else ""


def _unit(rest: str) -> str | None:
    rest = _SCALE.sub("", rest, count=1)
    return next((name for name, rule in _UNITS if rule.match(rest)), None)


def unit_error(value: str, evidence: str) -> str:
    """값에 적은 단위가 근거의 단위와 같은지. 같으면 빈 문자열."""
    mine, theirs = fold(value), fold(evidence)
    for number in numerals(value)[-1:]:                       # '25.2~36.0%' 는 끝 숫자에 단위가 붙는다
        tail = mine[re.search(literal(number), mine).end():]
        coin = re.search(rf"([$€£¥₩])\s?{literal(number)}", mine)
        rests = [theirs[m.end():m.end() + 24] for m in re.finditer(literal(number), theirs) if not coin or theirs[:m.start()].rstrip().endswith(coin[1])]
        if rests and {_scale(tail)} != {_scale(r) for r in rests}:
            return f"근거와 규모 단위가 다르다: {value}"
        unit, units = _unit(tail), {_unit(r) for r in rests}
        if unit and unit in units:
            continue
        if unit == "점" and re.search(r"\bscor|점", theirs):
            continue
        if unit:
            return f"근거와 단위가 다르다: {value}"
        word = re.sub(r"^[\s-]+", "", _SCALE.sub("", tail, count=1))
        if not word and units and None not in units:
            return f"근거에 있는 단위를 뺐다: {value}"
        if word and not _MEASURED.match(tail) and not _MEASURED.match(word) and not any(word in r for r in rests):
            return f"근거에 없는 단위: {value}"
    return ""


# ── 어림말 ────────────────────────────────────────────────

_BEFORE = (      # 먼저 적은 것이 이긴다. 'no more than' 을 'more than' 보다, 'up to about' 을 'about' 보다 먼저 본다
    ("이하", r"(?:(?:no|not) (?:more|greater|higher) than|not exceeding|≤|<=)"),
    ("이상", r"(?:(?:no|not) (?:less|fewer|lower) than|(?:more|greater|higher) than|over|above|at least|exceed(?:s|ed|ing)?|in excess of|upwards? of|north of|(?:a )?minimum of|최소|≥|>=)"),
    ("초과", r">"),
    ("최대", r"(?:up to|as (?:much|many|high|large|long|fast) as|at most|at best|(?:a )?maximum of|peak(?:s|ed|ing)? (?:at|of)|최대|최고|많게는)"),
    ("최저", r"(?:as (?:low|little|few) as|최저|적게는)"),
    ("미만", r"(?:(?:less|fewer|lower) than|under|below|<)"),
    ("약", r"(?:about|around|roughly|approximately|approx\.?|nearly|almost|some|close to|near(?:ing)?|approaching|circa|estimated|약|거의|대략|얼추|어림잡아|~|≈)"),
)
_FILLER = r"(?:(?:an?|the|estimated|about|around|roughly|nearly|only|just|약)\s)*"
_COIN = r"(?:(?:us|ca?|au?|hk|nt|sg?)?[$€£¥₩])?"
_AFTER = (("이상", r"(?:\+|-?plus\b|이상|넘|or more|and (?:up|above))"), ("초과", r"초과"), ("미만", r"미만"), ("이하", r"(?:이하|or (?:less|fewer|below))"),
          ("약", r"(?:가량|정도|안팎|쯤|가까이|남짓|내외|전후|육박|근접|추정|or so\b|-?ish\b)"))
_FRONT = {"약", "최대", "최저"}


def qualifier(value: str, evidence: str) -> tuple[str, str]:
    """(숫자 앞에 적을 말, 뒤에 적을 말). 원문이 어림한 값을 딱 떨어지는 값처럼 적지 않게 한다."""
    found = numerals(value)
    text = fold(evidence)
    if not found:
        return "", ""
    for m in re.finditer(literal(found[0]), text):
        for word, rule in _BEFORE:
            if re.search(rf"(?:^|[\s(])?{rule}\s?{_FILLER}{_COIN}$", text[:m.start()]):
                return (word, "") if word in _FRONT else ("", word)
    for m in re.finditer(literal(found[-1]), text):
        for word, rule in _AFTER:
            if re.match(rf"[^\d\s]{{0,4}}\s?{rule}", text[m.end():]):
                return (word, "") if word in _FRONT else ("", word)
    return "", ""


def is_part_of_range(number: str, evidence: str) -> bool:
    """'50~90%' 나 'between 50 and 90%' 의 한쪽 끝인가."""
    text, at = fold(evidence), literal(number)
    unit = r"\s?(?:%|퍼센트)?\s?"
    return bool(re.search(rf"\d{unit}(?:[~-]|to|에서)\s?{_COIN}{at}|{at}{unit}사이|{at}{unit}[~-]\s?[$€₩]?\d|\bbetween\s[^\s]{{1,12}}\sand\s[$€₩]?{at}|\bbetween\s[$€₩]?{at}", text))


def bare(value: str) -> str:
    """값에 붙여 적은 어림말을 뗀다. 어림말은 qualifier() 가 근거에서 다시 읽는다."""
    text = value.strip()
    for _, rule in _BEFORE:
        text = re.sub(rf"^{rule}\s?(?=[$€₩\d])", "", text, flags=re.I)
    for _, rule in _AFTER:
        text = re.sub(rf"(?<=\S)\s?{rule}$", "", text, flags=re.I) if re.search(r"\d", text) else text
    return text


# ── 늘고 줄음 ─────────────────────────────────────────────

_UP = re.compile(r"increas|\brais(?:e|es|ed|ing)|\bris(?:e|es|ing)\b|\brose\b|\bgrew\b|\bgrow|\bup (?:from|by|\d)|faster|higher|\bgain|boost|doubl|tripl|\bbump|\bclimb|\bjump"
                 r"|늘(?:었|어|린|려|리|렸|고|며)|증가|상승|올(?:랐|라|린|려|렸|리)|오른|오르|인상|빨라|높아|높였|높인")
_DOWN = re.compile(r"decreas|reduc|\bcut(?:s|ting)?\b|\blower|\bdrop|\bfell\b|\bfall|declin|\bdown (?:from|by|to|\d)|\bsav(?:e|es|ed|ing|ings)\b|shrink|\bhalv|cheaper|slower"
                   r"|줄(?:었|어|인|이|였|임)|감소|하락|내(?:렸|려|린|리)|인하|단축|절감|축소|낮아|낮췄|낮춘|느려")
_NEGATIVE = re.compile(r"\bnot?\b|n[o']t\b|cannot|unavailable|without|\bfail|weak|vulner|broken|\blose|\bloss|\bremov|\bkill|\boff\b|block|reject|없|않|못|불가|약점|취약|실패|막|꺼|중단|사라")
_POSITIVE = re.compile(r"success|succe|\bok\b|\b200\b|pass|성공|통과|정상")


def directions(text: str) -> set[str]:
    text = fold(text)
    return {name for name, rule in (("up", _UP), ("down", _DOWN)) if rule.search(text)}


def _words(text: str) -> str:
    """schema_enforcement_failed 처럼 밑줄로 이은 이름도 낱말로 읽는다."""
    return fold(text).replace("_", " ")


def is_negative(text: str) -> bool:
    return bool(_NEGATIVE.search(_words(text)))


def is_safe(text: str) -> bool:
    """영향을 받지 않는다는 말."""
    return bool(re.search(r"(?:not|n't|never|without being) (?:be )?(?:affect|vulnerab|impact|broken|weak)|unaffected|no (?:impact|effect)|\bsafe\b|immune|영향(?:이|을|은)?\s?(?:없|받지 않)|안전", _words(text)))


def is_positive(text: str) -> bool:
    return bool(_POSITIVE.search(_words(text)))


_ABOUT = r"(?:(?:up to|as (?:low|much|high|little) as|more than|less than|just|only|about|around|over|nearly|almost|roughly|under)\s){0,2}(?:an?\s)?" + _COIN


_DENIED = re.compile(r"\bnot\b(?! only)|n[o']t\b(?! only)|\bnever\b|\bwithout\b|\bfail(?:s|ed)? to\b|않|못")


def moved(number: str, evidence: str) -> set[str]:
    """그 숫자 자체에 붙은 늘었다·줄었다. 같은 문장의 다른 말은 보지 않는다.

    '35%로 줄었다' 처럼 도착한 비율은 뺀다. 화살표 곁에 두면 35% 만큼 줄었다고 읽힌다."""
    text, out = fold(evidence), set()
    for m in re.finditer(literal(number), text):
        before, rest = text[max(0, m.start() - 90):m.start()].split(";")[-1], text[m.end():m.end() + 18]
        after = re.split(r"[;,.]|\d|\b(?:as|after|while|when|since|because|with|amid|before|despite)\b", rest)[0]
        if _DENIED.search(before) or _DENIED.search(rest):
            continue
        share = bool(re.match(r"\s?(?:%|percent|퍼센트)", text[m.end():]))
        if hit := re.search(rf"\b(up|down)\s{_ABOUT}$", before):
            out.add(hit[1])
        elif re.search(rf"\b{'by' if share else '(?:by|to|at)'}\s{_ABOUT}$", before):
            out |= directions(before)
        elif share and (re.search(rf"\b(?:to|at)\s{_ABOUT}$", before) or re.match(r"\s?(?:%|퍼센트)[^\d]{0,6}?로\s", after)):
            continue
        if not re.match(r"\s?(?:%|percent|퍼센트)?\s(?:of|의)\b", after):
            out |= directions(after)
    return out


def is_delta(number: str, evidence: str) -> bool:
    """'by 35%', '35% reduction', '35% 줄었다' 처럼 줄거나 는 폭 그대로인가."""
    text, at = fold(evidence), literal(number)
    noun = r"(?:reduction|decrease|drop|cut|decline|increase|boost|gain|growth|rise|jump|less|fewer|lower|higher|more)\b"
    verb = r"(?:줄|감소|하락|내렸|내린|낮|인하|단축|절감|늘|증가|상승|올렸|올랐|높|인상)"
    return bool(re.search(rf"\bby\s{at}\s?(?:%|percent)|{at}\s?(?:%|percent)\s{noun}|{at}\s?(?:%|퍼센트)(?:나|가|를)?\s?{verb}", text))


_CHANGED = re.compile(r"\bwent\b|\bgo(?:es|ing)?\b|chang|\bmov|switch|expand|extend|improv|바뀌|바꿨|바꾼|변경")


def _turned(text: str) -> bool:
    return bool(directions(text) or _CHANGED.search(text))


def is_transition(evidence: str, before: str, after: str) -> bool:
    """근거가 before 에서 after 로 바뀌었다고 적었는가. 나란히 견준 두 값이나 'supports from 4 to 8' 같은 범위는 전과 후가 아니다."""
    first, last = numerals(before), numerals(after)
    if len(first) != 1 or len(last) != 1:
        return False
    a, b, text = literal(first[0]), literal(last[0]), fold(evidence)
    if _DENIED.search(text):
        return False
    gap, old = r"(?:(?!\bfrom\b)[^;]){0,160}?", r"(?:기존|이전|종전|previously|formerly)"
    sure = (rf"{a}[^\d;]{{0,12}}?(?:→|->)[^\d;]{{0,20}}{b}", rf"{old}[^\d;]{{0,20}}{a}[^;]{{0,80}}{b}", rf"{b}[^;]{{0,40}}{old}[^\d;]{{0,20}}{a}")
    if any(re.search(rule, text) for rule in sure):
        return True
    # 바뀌었다는 말이 두 값과 같은 자리에 있어야 한다
    near = (rf"[^;,.]{{0,70}}\bfrom\s+[^\d;]{{0,12}}{a}[^\d;]{{0,40}}?\bto\s+[^\d;]{{0,12}}{b}",
            rf"{b}{gap}\bfrom\s+[^\d;]{{0,12}}{a}",
            rf"{a}[^\d;]{{0,12}}?에서[^\d;]{{0,20}}{b}[^\d;,.]{{0,24}}")
    return any(_turned(m[0]) for rule in near for m in re.finditer(rule, text))
