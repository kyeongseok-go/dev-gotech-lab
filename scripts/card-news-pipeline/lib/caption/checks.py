"""코드 검사 8종(Claude 없이 동작).

① evidence 원문 존재  ② 숫자 원문 존재  ③ 25자 이상 연속 겹침
④ 과장어 사전          ⑤ 길이 제한
⑥ 비교 값이 같은 단위인지  ⑦ 값의 단위·부호가 근거와 같은지
⑧ 한국어 문장에 영어 단위·날짜, 한자, 작업 메모가 섞였는지
결과: {"passed": bool, "violations": [{"rule", "field", "detail"}]}

선택 필드(요점·왜 중요한가·숫자·비교)도 똑같이 검사하지만, 끝내 걸리면 카드가 아니라 그 필드만 뺀다(drop_optional).
"""
from __future__ import annotations

import html
import re
import unicodedata
from decimal import Decimal, InvalidOperation
from typing import Any, Iterable, Mapping

RULE_EVIDENCE = "evidence_in_source"
RULE_NUMBERS = "numbers_in_source"
# 핵심 숫자 자리에 오면 안 되는 값: v1.0.0, 0.1a11, 1.2.3, 4m26s
_NOT_A_FIGURE = re.compile(r"\bv\d|\b\d+\.\d+(?:\.\d+)?(?:a|b|rc)\d+\b|\b\d+\.\d+\.\d+\b|\b\d+m\d+s\b", re.IGNORECASE)
RULE_UNIT = "unit_matches_evidence"
RULE_OVERLAP = "verbatim_overlap"
RULE_HYPE = "hype_word"
RULE_LENGTH = "length"
RULE_SCHEMA = "schema"
RULE_COMPARE = "comparable"
RULE_KOREAN = "korean_prose"
_KOREAN_RULES = (
    ("영어 날짜", re.compile(r"(?<![A-Za-z])(?:Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)[a-z]*\.? \d")),
    # 소문자만 본다 — 제품 이름에 든 Hours, Million 은 건드리지 않는다
    ("영어 단위", re.compile(r"(?<![A-Za-z])(?:million|billion|trillion)(?![A-Za-z])")),
    # 0day(아직 막지 못한 취약점)는 보안 용어라 그대로 둔다
    ("영어 단위", re.compile(r"(?!(?<!\d)0-?day)\d[\s-]?(?:percent|cents?|tokens?|seconds?|minutes?|hours?|days?|weeks?|months?|years?|times)(?![A-Za-z])")),
    ("한자", re.compile(r"[\u4e00-\u9fff]+")),
    ("작업 메모", re.compile(r"원문만으로")),
)

_QUOTES = {
    "‘": "'", "’": "'", "‚": "'", "‛": "'", "′": "'", "`": "'",
    "“": '"', "”": '"', "„": '"', "‟": '"', "″": '"',
    "«": '"', "»": '"', "「": '"', "」": '"', "『": '"', "』": '"',
    "–": "-", "—": "-", "−": "-", "·": "·",
}
_QUOTE_RE = re.compile("|".join(map(re.escape, _QUOTES)))

# 숫자: 1,234.5 / 35 / 0.5 — 쉼표는 천 단위 구분으로만 인정
_NUM_RE = re.compile(r"(?<![\d.])(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?")
_KO_UNITS = {"천": 10**3, "만": 10**4, "억": 10**8, "조": 10**12}
_EN_UNITS = {
    "thousand": 10**3, "k": 10**3, "million": 10**6, "mn": 10**6, "m": 10**6,
    "billion": 10**9, "bn": 10**9, "b": 10**9, "trillion": 10**12, "t": 10**12,
}
_KO_UNIT_RE = re.compile(r"^\s?(천|만|억|조)")
_EN_UNIT_RE = re.compile(r"^\s?(thousand|million|billion|trillion|mn|bn|[kmbt])\b", re.IGNORECASE)

# 무조건 금지(원문에 있어도 카드 문구로는 쓰지 않는다)
HYPE_ALWAYS: tuple[str, ...] = (
    "혁명", "충격", "미쳤다", "완전히", "역대급", "게임체인저", "게임 체인저",
    "판도를 바꾸", "판도가 바뀌", "대박", "경악", "끝판왕", "압도적", "엄청난", "놀라운",
    "신의 한 수", "소름",
)
# 원문에 해당 의미가 있을 때만 허용
HYPE_CONDITIONAL: dict[str, tuple[str, ...]] = {
    "최초": ("first", "최초", "처음"),
    "처음으로": ("first", "최초", "처음"),
    "유일": ("only", "unique", "sole", "유일"),
    "최대": ("largest", "biggest", "most", "up to", "maximum", "최대", "가장 큰"),
    "최고": ("best", "highest", "top", "최고"),
    "세계 최초": ("world's first", "world first", "세계 최초"),
}

# 조건부 검사에서 빼는 직함·고유 표현('최고경영자'의 '최고'는 과장이 아님)
HYPE_EXEMPT: tuple[str, ...] = (
    "최고경영자", "최고 경영자", "최고기술책임자", "최고 기술 책임자", "최고재무책임자",
    "최고운영책임자", "최고제품책임자", "최고정보보안책임자", "최대주주",
)


# ── 정규화 ────────────────────────────────────────────────────

def normalize(text: str) -> str:
    """엔티티 해제 → NFKC → 따옴표·대시 통일 → 공백 하나로."""
    text = html.unescape(text or "")
    text = unicodedata.normalize("NFKC", text).replace("​", "")
    text = _QUOTE_RE.sub(lambda m: _QUOTES[m.group(0)], text)
    return re.sub(r"\s+", " ", text).strip()


def _fold(text: str) -> str:
    return normalize(text).casefold()


# ── 숫자 ──────────────────────────────────────────────────────

def _to_decimal(int_part: str, frac: str | None) -> Decimal | None:
    try:
        return Decimal(int_part.replace(",", "") + (f".{frac}" if frac else ""))
    except InvalidOperation:
        return None


def extract_numbers(text: str) -> list[tuple[str, Decimal, Decimal | None]]:
    """(원문 표기, 값, 단위 적용 값) 목록. 단위가 없으면 세 번째는 None."""
    norm = normalize(text)
    out: list[tuple[str, Decimal, Decimal | None]] = []
    for m in _NUM_RE.finditer(norm):
        value = _to_decimal(m.group(1), m.group(2))
        if value is None:
            continue
        rest = norm[m.end():m.end() + 12]
        scaled: Decimal | None = None
        ko = _KO_UNIT_RE.match(rest)
        en = _EN_UNIT_RE.match(rest)
        if ko:
            scaled = value * _KO_UNITS[ko.group(1)]
        elif en:
            scaled = value * _EN_UNITS[en.group(1).lower()]
        out.append((m.group(0), value, scaled))
    return out


# 우리말로 옮기면 숫자가 되는 영어 표기. may·march 처럼 다른 뜻이 있는 말은 옆에 날짜가 있을 때만 달로 본다
_MONTHS = ("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec")
_MONTH_DATE_RE = re.compile(
    r"(?<![A-Za-z])(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]{0,6}\.? \d"
    r"|\d(?:st|nd|rd|th)? (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]{0,6}(?![A-Za-z])")
_MONTH_NAME_RE = re.compile(
    r"\b(January|February|April|June|July|August|September|October|November|December)\b")
_PER_MILLION_RE = re.compile(r"(?:/|\bper )\s?(?:1\s?)?(?:million|M|MTok)\b", re.IGNORECASE)


def _spelled_values(source: str) -> set[Decimal]:
    text = normalize(source)
    names = [m.group(1) or m.group(2) for m in _MONTH_DATE_RE.finditer(text)]
    names += [m.group(1) for m in _MONTH_NAME_RE.finditer(text)]
    months = {Decimal(_MONTHS.index(name[:3].lower()) + 1) for name in names}
    return months | ({Decimal(10**6)} if _PER_MILLION_RE.search(text) else set())


def _source_number_values(source: str) -> set[Decimal]:
    values: set[Decimal] = {v.normalize() for v in _spelled_values(source)}
    for _raw, value, scaled in extract_numbers(source):
        values.add(value.normalize())
        if scaled is not None:
            values.add(scaled.normalize())
    return values


# 숫자가 무엇을 재는지 갈라 주는 표기. 사람 수·개수처럼 언어마다 다르게 적는 단위는 보지 않는다(None)
_MEASURE_AFTER = (
    ("%p", re.compile(r"^\s?(?:%\s?(?:p\b|포인트)|퍼센트\s?포인트|percentage[ -]points?\b|pp\b|pts?\b)", re.IGNORECASE)),
    ("%", re.compile(r"^\s?(?:%|퍼센트|per\s?cent\b)", re.IGNORECASE)),
    ("배", re.compile(r"^(?:\s?배(?![가-힣]*[송포치])|\s?[x×](?![A-Za-z])|[ -]?(?:fold|times)\b)", re.IGNORECASE)),
    ("$", re.compile(r"^\s?(?:달러|dollars?\b|USD\b)", re.IGNORECASE)),
    ("€", re.compile(r"^\s?(?:유로|euros?\b|EUR\b|€)", re.IGNORECASE)),
    ("₩", re.compile(r"^\s?(?:원(?![가-힣]*문)|won\b|KRW\b)", re.IGNORECASE)),
)
_SCALE_WORD_RE = re.compile(r"^\s?(?:[천만억조]+|(?:thousand|million|billion|trillion|mn|bn|[kmbt])\b)\s?", re.IGNORECASE)
_LEAD_RE = re.compile(r"(?:^|(?<=[\s(]))(-)?([$€₩])?(-)?$")


def _measures(text: str) -> list[tuple[str, Decimal, Decimal | None, str]]:
    """(원문 표기, 값, 단위 적용 값, "부호+재는 것") 목록. "-5 percent" → "-%", "40 members" → ""."""
    norm = normalize(text)
    out = []
    for m, (raw, value, scaled) in zip(_NUM_RE.finditer(norm), extract_numbers(text)):
        lead = _LEAD_RE.search(norm[:m.start()])
        sign = "-" if lead and (lead.group(1) or lead.group(3)) else ""
        rest = _SCALE_WORD_RE.sub("", norm[m.end():m.end() + 30], count=1)
        after = next((name for name, pattern in _MEASURE_AFTER if pattern.match(rest)), "")
        out.append((raw, value, scaled, sign + (after or (lead and lead.group(2)) or "")))
    return out


def number_in_source(raw: str, value: Decimal, scaled: Decimal | None,
                     source_values: set[Decimal]) -> bool:
    """값이 원문에 그대로 있거나(쉼표·소수점 정규화), 단위 환산 값이 원문 환산 값과 같을 때만 통과.

    한국어 단위(만·억)는 보수적으로: '3억' 은 원문에 3 이 있어서가 아니라 300000000(=300 million) 이
    있어야 통과한다. 단, 원문 표기와 똑같은 숫자(예: 원문 '3억')는 값 비교로 통과한다.
    """
    if scaled is not None:
        return scaled.normalize() in source_values
    return value.normalize() in source_values


# ── 필드 꺼내기 ───────────────────────────────────────────────

def _as_list(value: Any) -> list[Any]:
    if value is None:
        return []
    return list(value) if isinstance(value, (list, tuple)) else [value]


def generated_text_fields(card: Mapping[str, Any]) -> list[tuple[str, str]]:
    """검사 대상 생성문(field, text). evidence·tags·category·source_name 은 제외."""
    fields: list[tuple[str, str]] = [("title_ko", str(card.get("title_ko", "")))]
    for i, line in enumerate(_as_list(card.get("hook"))):
        fields.append((f"hook[{i}]", str(line)))
    for i, fact in enumerate(_as_list(card.get("facts"))):
        text = fact.get("text", "") if isinstance(fact, Mapping) else str(fact)
        fields.append((f"facts[{i}].text", str(text)))
    for i, point in enumerate(_as_list(card.get("points"))):
        text = point.get("text", "") if isinstance(point, Mapping) else str(point)
        fields.append((f"points[{i}].text", str(text)))
    for i, line in enumerate(_as_list(card.get("why_it_matters"))):
        fields.append((f"why_it_matters[{i}]", str(line)))
    for i, num in enumerate(_as_list(card.get("numbers"))):
        if isinstance(num, Mapping):
            fields.append((f"numbers[{i}].value", str(num.get("value", ""))))
            fields.append((f"numbers[{i}].label", str(num.get("label", ""))))
    items = comparison_items(card)
    if items:
        fields.append(("comparison.label", str(card["comparison"].get("label", ""))))
    for i, obj in enumerate(items):
        if isinstance(obj, Mapping):
            fields.append((f"comparison.items[{i}].name", str(obj.get("name", ""))))
            fields.append((f"comparison.items[{i}].value", str(obj.get("value", ""))))
    return fields


def comparison_items(card: Mapping[str, Any]) -> list[Any]:
    """비교 항목 목록. 비교가 없거나 형식이 틀리면 빈 목록."""
    comparison = card.get("comparison")
    return _as_list(comparison.get("items")) if isinstance(comparison, Mapping) else []


def _quoted_values(card: Mapping[str, Any]) -> list[tuple[str, Mapping[str, Any]]]:
    """값(value)과 근거(evidence)를 함께 가진 항목: numbers 와 comparison.items."""
    groups = (("numbers", _as_list(card.get("numbers"))), ("comparison.items", comparison_items(card)))
    return [(f"{key}[{i}]", obj) for key, items in groups for i, obj in enumerate(items) if isinstance(obj, Mapping)]


def _evidence_fields(card: Mapping[str, Any]) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    for key in ("facts", "points"):
        for i, obj in enumerate(_as_list(card.get(key))):
            if isinstance(obj, Mapping):
                out.append((f"{key}[{i}].evidence", str(obj.get("evidence", ""))))
    return out + [(f"{field}.evidence", str(obj.get("evidence", ""))) for field, obj in _quoted_values(card)]


# ── 검사 ──────────────────────────────────────────────────────

def _v(rule: str, field: str, detail: str) -> dict[str, str]:
    return {"rule": rule, "field": field, "detail": detail}


def check_evidence(card: Mapping[str, Any], source: str) -> list[dict[str, str]]:
    src = _fold(source)
    violations = []
    for field, evidence in _evidence_fields(card):
        ev = _fold(evidence)
        if not ev:
            violations.append(_v(RULE_EVIDENCE, field, "근거 구절이 비어 있음"))
        elif ev not in src:
            violations.append(_v(RULE_EVIDENCE, field, f"원문에서 찾을 수 없음: {evidence[:80]}"))
    return violations


def check_numbers(card: Mapping[str, Any], source: str) -> list[dict[str, str]]:
    source_values = _source_number_values(source)
    violations = []
    for field, text in generated_text_fields(card):
        for raw, value, scaled in extract_numbers(text):
            if not number_in_source(raw, value, scaled, source_values):
                violations.append(_v(RULE_NUMBERS, field, f"원문에 없는 숫자: {raw}"))
    return violations + _check_quoted_values(card, source_values)


def _check_quoted_values(card: Mapping[str, Any], source_values: set[Decimal]) -> list[dict[str, str]]:
    """값의 숫자는 원문 어딘가가 아니라 자기 근거 구절에 있어야 한다(다른 항목의 숫자를 붙이는 실수 방지)."""
    violations = []
    for field, obj in _quoted_values(card):
        found = extract_numbers(str(obj.get("value", "")))
        if not found:
            violations.append(_v(RULE_NUMBERS, f"{field}.value", "숫자가 없음"))
        evidence = _measures(str(obj.get("evidence", "")))
        evidence_values = _source_number_values(str(obj.get("evidence", "")))
        for raw, value, scaled, measure in _measures(str(obj.get("value", ""))):
            if not number_in_source(raw, value, scaled, source_values):
                continue  # 원문에도 없는 숫자는 check_numbers 가 이미 잡았다
            if not number_in_source(raw, value, scaled, evidence_values):
                violations.append(_v(RULE_NUMBERS, f"{field}.value", f"근거 구절에 없는 숫자: {raw}"))
            elif not any(kind == measure and number_in_source(raw, value, scaled, _values_of(v, s))
                         for _raw, v, s, kind in evidence):
                violations.append(_v(RULE_UNIT, f"{field}.value", f"근거 구절과 단위나 부호가 다름: {obj.get('value')}"))
    return violations


def _values_of(value: Decimal, scaled: Decimal | None) -> set[Decimal]:
    return {v.normalize() for v in (value, scaled) if v is not None}


def _check_swapped_names(items: list[Any]) -> list[dict[str, str]]:
    """이름이 자기 근거에는 없고 다른 항목의 근거에만 있으면 이름과 값이 엇갈린 것이다."""
    names = [_fold(str(x.get("name", ""))) for x in items]
    evidence = [_fold(str(x.get("evidence", ""))) for x in items]
    return [
        _v(RULE_COMPARE, f"comparison.items[{i}].name", f"이름이 다른 항목의 근거에만 있음: {items[i].get('name')}")
        for i, name in enumerate(names)
        if name and name not in evidence[i] and any(name in ev for j, ev in enumerate(evidence) if j != i)
    ]


# 화면(src/components/card-news/numbers.ts 의 parseAmount)과 같은 규칙: 통화 기호 + 숫자 하나 + 규모 + 단위
_AMOUNT_RE = re.compile(
    r"^(\$|₩|€)?\s?(\d+(?:,\d{3})*(?:\.\d+)?)\s?"
    r"(천|만|억|조|million\b|billion\b|trillion\b|[kKMBT](?![A-Za-z]))?\s?([^\d]*)$"
)


def _unit_of(value: str) -> str | None:
    """막대로 견줄 수 있는 값이면 단위, 아니면 None (숫자가 없거나 둘 이상, 0)."""
    m = _AMOUNT_RE.match(value.strip())
    if not m or not float(m.group(2).replace(",", "")):
        return None
    return f"{m.group(1) or ''}{m.group(4).strip()}"


def check_comparison(card: Mapping[str, Any]) -> list[dict[str, str]]:
    """비교는 이름이 서로 다르고 단위가 같은 값끼리만 한다."""
    comparison = card.get("comparison")
    if comparison is None:
        return []
    items = comparison_items(card)
    if not isinstance(comparison, Mapping) or not all(isinstance(x, Mapping) for x in items):
        return [_v(RULE_SCHEMA, "comparison", "비교 형식이 아님")]
    if len(items) < 2:
        return []  # 개수는 길이 검사에서 본다
    units = [_unit_of(str(x.get("value", ""))) for x in items]
    names = [normalize(str(x.get("name", ""))) for x in items]
    out = []
    if None in units or len(set(units)) > 1:
        out.append(_v(RULE_COMPARE, "comparison", f"단위가 같은 값이 아님: {', '.join(str(x.get('value', '')) for x in items)}"))
    if len(set(names)) < len(names) or not all(names):
        out.append(_v(RULE_COMPARE, "comparison", "항목 이름이 비었거나 겹침"))
    return out + _check_swapped_names(items)


def longest_overlap(generated: str, source: str, min_len: int) -> str:
    """generated 안에서 source 와 min_len 자 이상 연속으로 같은 가장 긴 구간(없으면 '')."""
    gen, src = normalize(generated), normalize(source)
    best = ""
    i = 0
    while i + min_len <= len(gen):
        if gen[i:i + min_len] in src:
            end = i + min_len
            while end < len(gen) and gen[i:end + 1] in src:
                end += 1
            if end - i > len(best):
                best = gen[i:end]
            i = end
        else:
            i += 1
    return best


def check_overlap(card: Mapping[str, Any], source: str, min_len: int = 25) -> list[dict[str, str]]:
    violations = []
    for field, text in generated_text_fields(card):
        hit = longest_overlap(text, source, min_len)
        if hit:
            violations.append(_v(RULE_OVERLAP, field, f"원문과 {len(hit)}자 연속 일치: {hit[:60]}"))
    return violations


def check_hype(card: Mapping[str, Any], source: str) -> list[dict[str, str]]:
    src = _fold(source)
    violations = []
    for field, text in generated_text_fields(card):
        norm = normalize(text)
        for word in HYPE_ALWAYS:
            if word in norm:
                violations.append(_v(RULE_HYPE, field, f"금지어 '{word}'"))
        stripped = norm
        for exempt in HYPE_EXEMPT:
            stripped = stripped.replace(exempt, "")
        for word, cues in HYPE_CONDITIONAL.items():
            if word in stripped and not any(c.casefold() in src for c in cues):
                violations.append(_v(RULE_HYPE, field, f"'{word}' — 원문에 같은 의미 표현이 없음"))
    return violations


def check_korean_prose(card: Mapping[str, Any]) -> list[dict[str, str]]:
    """독자가 읽는 한국어 문장만 본다. 숫자 칸의 value 는 원문 표기를 지키는 자리라 뺀다."""
    out = []
    for field, text in generated_text_fields(card):
        if field.endswith(".value"):
            continue
        hit = next(((name, m) for name, pattern in _KOREAN_RULES if (m := pattern.search(text))), None)
        if hit:
            out.append(_v(RULE_KOREAN, field, f"{hit[0]}가 섞임: {hit[1].group(0)}"))
    return out


def _len_check(field: str, text: str, limit: int) -> list[dict[str, str]]:
    n = len(normalize(text))
    return [_v(RULE_LENGTH, field, f"{n}자 > {limit}자")] if n > limit else []


def _count_check(field: str, items: list[Any], lo: int, hi: int) -> list[dict[str, str]]:
    if lo <= len(items) <= hi:
        return []
    want = f"{lo}개" if lo == hi else f"{lo}~{hi}개"
    return [_v(RULE_LENGTH, field, f"{len(items)}개 (기대 {want})")]


def check_lengths(card: Mapping[str, Any], limits: Mapping[str, int]) -> list[dict[str, str]]:
    lim = dict(limits)
    out: list[dict[str, str]] = []
    out += _len_check("title_ko", str(card.get("title_ko", "")), lim["title_max"])
    if not normalize(str(card.get("title_ko", ""))):
        out.append(_v(RULE_LENGTH, "title_ko", "비어 있음"))

    hook = _as_list(card.get("hook"))
    out += _count_check("hook", hook, 1, lim["hook_lines_max"])
    for i, line in enumerate(hook):
        out += _len_check(f"hook[{i}]", str(line), lim["hook_line_max"])

    facts = _as_list(card.get("facts"))
    out += _count_check("facts", facts, lim["fact_count"], lim["fact_count"])
    for i, fact in enumerate(facts):
        text = fact.get("text", "") if isinstance(fact, Mapping) else str(fact)
        out += _len_check(f"facts[{i}].text", str(text), lim["fact_max"])

    out += _point_lengths(_as_list(card.get("points")), lim)

    why = _as_list(card.get("why_it_matters"))
    out += _count_check("why_it_matters", why, 0, lim["why_lines_max"])
    for i, line in enumerate(why):
        out += _len_check(f"why_it_matters[{i}]", str(line), lim["why_line_max"])

    numbers = _as_list(card.get("numbers"))
    out += _count_check("numbers", numbers, 0, lim["numbers_max"])
    for i, num in enumerate(numbers):
        if isinstance(num, Mapping):
            out += _len_check(f"numbers[{i}].value", str(num.get("value", "")), lim["number_value_max"])
            if _NOT_A_FIGURE.search(str(num.get("value", ""))):
                out.append(_v(RULE_SCHEMA, f"numbers[{i}].value", "버전 번호나 영상 시각은 핵심 숫자가 아님"))
            out += _len_check(f"numbers[{i}].label", str(num.get("label", "")), lim["number_label_max"])
        else:
            out.append(_v(RULE_SCHEMA, f"numbers[{i}]", "숫자 형식이 아님"))
    out += _comparison_lengths(card, lim)

    tags = _as_list(card.get("tags"))
    out += _count_check("tags", tags, lim["tag_count"], lim["tag_count"])
    for i, tag in enumerate(tags):
        out += _len_check(f"tags[{i}]", str(tag), lim["tag_max"])
    out += _len_check("source_name", str(card.get("source_name", "")), lim["source_name_max"])
    return out


def _point_lengths(points: list[Any], lim: Mapping[str, int]) -> list[dict[str, str]]:
    """요점은 없어도 된다. 있으면 정한 개수 안이어야 한다."""
    if not points:
        return []
    out = _count_check("points", points, lim["points_min"], lim["points_max"])
    for i, point in enumerate(points):
        if not isinstance(point, Mapping):
            out.append(_v(RULE_SCHEMA, f"points[{i}]", "요점 형식이 아님"))
            continue
        out += _len_check(f"points[{i}].text", str(point.get("text", "")), lim["point_max"])
        if not normalize(str(point.get("text", ""))):
            out.append(_v(RULE_LENGTH, f"points[{i}].text", "비어 있음"))
    return out


def _comparison_lengths(card: Mapping[str, Any], lim: Mapping[str, int]) -> list[dict[str, str]]:
    items = comparison_items(card)
    if not items:
        return []
    out = _count_check("comparison.items", items, lim["comparison_items_min"], lim["comparison_items_max"])
    out += _len_check("comparison.label", str(card["comparison"].get("label", "")), lim["comparison_label_max"])
    if not normalize(str(card["comparison"].get("label", ""))):
        out.append(_v(RULE_LENGTH, "comparison.label", "비어 있음"))
    for i, obj in enumerate(items):
        if isinstance(obj, Mapping):
            out += _len_check(f"comparison.items[{i}].name", str(obj.get("name", "")), lim["comparison_name_max"])
            out += _len_check(f"comparison.items[{i}].value", str(obj.get("value", "")), lim["number_value_max"])
    return out


# 선택 필드(points·why_it_matters·numbers·comparison)는 없어도 카드가 성립한다
REQUIRED_KEYS = ("title_ko", "hook", "facts", "tags", "category", "source_name")


def check_schema(card: Any) -> list[dict[str, str]]:
    if not isinstance(card, Mapping):
        return [_v(RULE_SCHEMA, "$", "생성 결과가 JSON 객체가 아님")]
    return [_v(RULE_SCHEMA, k, "필수 필드 누락") for k in REQUIRED_KEYS if k not in card]


def run_checks(card: Mapping[str, Any], source: str, limits: Mapping[str, int]) -> dict[str, Any]:
    schema = check_schema(card)
    if schema:
        return {"passed": False, "violations": schema}
    violations: list[dict[str, str]] = []
    violations += check_evidence(card, source)
    violations += check_numbers(card, source)
    violations += check_overlap(card, source, int(limits.get("overlap_chars", 25)))
    violations += check_hype(card, source)
    violations += check_comparison(card)
    violations += check_korean_prose(card)
    violations += check_lengths(card, limits)
    return {"passed": not violations, "violations": violations}


# ── 선택 필드 ─────────────────────────────────────────────────

_OPTIONAL_RE = re.compile(r"^(points|why_it_matters|numbers|comparison)(?:\[(\d+)\])?")


def is_optional(field: str) -> bool:
    """이 필드(또는 판정 claim_id)가 빠져도 카드를 게시할 수 있는가."""
    return bool(_OPTIONAL_RE.match(field))


def count_core(violations: Iterable[Mapping[str, str]]) -> int:
    return sum(1 for v in violations if not is_optional(v["field"]))


def without_optional(card: Mapping[str, Any], fields: Iterable[str]) -> dict[str, Any]:
    """fields 가 가리키는 선택 항목만 뺀 새 카드. 비교는 한 항목만 빠지면 뜻이 달라지므로 통째로 뺀다."""
    matched = [m for m in map(_OPTIONAL_RE.match, fields) if m]

    def keep(name: str) -> list[Any]:
        hits = [m.group(2) for m in matched if m.group(1) == name]
        if None in hits:
            return []
        return [x for i, x in enumerate(_as_list(card.get(name))) if str(i) not in hits]

    out = dict(card)
    for name in {m.group(1) for m in matched}:
        out = {**out, name: {"label": "", "items": []} if name == "comparison" else keep(name)}
    return out


def drop_optional(card: Mapping[str, Any],
                  violations: Iterable[Mapping[str, str]]) -> tuple[dict[str, Any], list[dict[str, str]]]:
    """검사에 걸린 선택 필드를 뺀 카드(새 객체)와 뺀 이유. 핵심 필드 위반은 건드리지 않는다."""
    dropped = [dict(v) for v in violations if is_optional(v["field"])]
    return without_optional(card, [v["field"] for v in dropped]), dropped


def summarize_rules(violations: Iterable[Mapping[str, str]]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for v in violations:
        counts[v["rule"]] = counts.get(v["rule"], 0) + 1
    return counts
