"""소식 종류, 가장 크게 보일 말, 짧은 제목, 주제 그림을 카드 글에서 고른다. 카드에 없는 말은 만들지 않는다."""
from __future__ import annotations

import html
import re
from dataclasses import dataclass
from typing import Any, Mapping

HEAD_MAX = 34              # 이보다 긴 제목은 그림에 넣지 않고 앞 토막만 쓴다
HEAD_MIN = 6
LABEL_MAX = 26             # 제목 전체를 버전 옆에 적을 수 있는 길이('datasette-llm 0.3a0')
KINDS = ("security", "price", "research", "release", "tool", "company")

# 위에 적은 것이 먼저다. 제목에서 먼저 찾고, 없으면 요약 첫 문장에서 찾는다
KIND_RULES: tuple[tuple[str, str], ...] = (
    ("security", r"보안|취약|해킹|암호|증류|탈옥|악성|유출|exploit|vulnerab|security|cyber|jailbr|malware|trojan|leak|cryptograph|distill|hack"),
    ("price", r"가격|요금|비용|무료|크레딧|할인|유료|청구|price|pricing|credits?\b|cheapest|billing|\$\d"),
    ("research", r"벤치마크|논문|연구|증명|지능 지수|평가|리더보드|benchmark|paper|prove[sd]?\b|proof|conjecture|research|arxiv|index\b|\[r\]"),
    ("release", r"출시|공개|선보|내놓|추가|정식|introducing|releas|launch|announc|unveil|\bGA\b|update|\d+\.\d+[ab.]\d+|\b[vV]?\d+\.\d+\b"),
    ("tool", r"도입|만들|자동화|개발|프레임워크|플러그인|워크플로|에이전트|build|framework|plugin|\bapi\b|\bcli\b|\bmcp\b|trainer|guide|how to"),
)
GLYPH_RULES: tuple[tuple[str, str], ...] = (
    ("lock", r"암호|보안|취약|해킹|증류|탈옥|cryptograph|security|vulnerab|cyber|exploit|malware|leak|jailbr"),
    ("tag", r"가격|요금|비용|크레딧|무료|청구|price|pricing|credit|billing|\$\d"),
    ("store", r"스토어|마켓|쇼핑|커머스|store|retail|commerce"),
    ("table", r"datasette|\bsql|graphql|database|데이터베이스|spreadsheet|postgres|redis|json"),
    ("bars", r"chart|차트|시각화|벤치마크|지수|benchmark|1위|평가|tripled|#1"),
    ("mic", r"speech|audio|voice|tts|whisper|음성|통화|calls?\b"),
    ("picture", r"image|illustration|video|diffusion|이미지|영상|그림|picture"),
    ("phone", r"웹뷰|프론트|모바일|mobile|iphone|android|안드로이드|\bapp\b"),
    ("paper", r"논문|연구|증명|paper|proof|prove|research|conjecture|guide|statement"),
    ("nodes", r"에이전트|agent|그래프|graph|워크플로|workflow|tracing|추적|mcp|harness|하네스|distributed"),
    ("chat", r"ask hn|\bchat|대화|conversation|메시지|instructions|답변|prompt"),
    ("chip", r"gpu|vram|\bram\b|kernel|blackwell|칩|추론|inference|local|train|학습|open source|weights?"),
    ("window", r"code|코드|plugin|플러그인|\bcli\b|release|디자인|design|web|개발"),
)
VERSION = r"v?\d+(?:\.\d+)+(?:[ab]\d+|rc\d+)?"
# (규칙, 붙일 말) 크게 보일 말 후보. 앞에 적은 것이 먼저다
TOKEN_RULES: tuple[str, ...] = (
    r"\$\d[\d,.]*(?:[KMB]\b|만)?",
    r"\d[\d,.]*\s?(?:%|퍼센트)",
    r"(?<!\d)[1-9]\d?위",
    r"\d[\d,.]*\s?배(?![가-힣])",
    r"\d[\d,.]*(?:만|억|조)\s?(?:명|건|원|개|달러|유로|토큰)?",
)
PRODUCT = re.compile(
    r"(?<![\w.-])(?P<word>Opus|Sonnet|Haiku|Fable|GPT|Gemini|Kimi|Qwen|Hy|Claude|DeepSeek|StableLM|Python|React Native|Elixir|OpenCV|Homebrew|Iroh|datasette|llm|TypeScript|Next\.js|K)"
    rf"[-‑ ]?(?P<num>{VERSION}|[VK]?\d+(?:\.\d+)?)(?:\s(?P<tail>Pro|Flash|Astra|Sol|Neon|Preview|Cyber|Max|Mini))?(?![\w%])",
    re.I,
)


@dataclass(frozen=True)
class News:
    kind: str
    glyph: str
    head: tuple[str, ...]      # 짧은 제목. 한국어가 없으면 빈 값
    big: str                   # 아주 크게 둘 숫자나 버전. 없으면 빈 문자열
    big_label: str = ""        # 숫자와 함께 적는 말(버전이면 제품 이름 전체, 숫자면 무엇의 값인지)


def clean(text: Any) -> str:
    return re.sub(r"\s+", " ", html.unescape(html.unescape(str(text or "")))).strip()


def _first(rules: tuple[tuple[str, str], ...], *texts: str) -> str | None:
    for text in texts:
        for name, pattern in rules:
            if re.search(pattern, text, re.I):
                return name
    return None


def _has_korean(text: str) -> bool:
    return bool(re.search(r"[가-힣]", text))


def _strip_subject(title: str, name: str) -> str:
    """제목 앞의 회사·제품 이름을 덜어 낸다. 이름은 그림에 따로 크게 나온다."""
    rest = re.sub(rf"^(?:{re.escape(name)})(?:의|가|이|,|:|\s|—|-)+", "", title, flags=re.I)
    rest = re.sub(rf"^(?:[A-Za-z][\w.‑-]*\s?)*{VERSION}\s?[,:—-]\s*", "", rest)
    return rest.strip(" ,:—-·") or title


def headline(card: Mapping[str, Any], name: str) -> tuple[str, ...]:
    """사람이나 모델이 정한 짧은 제목이 있으면 그것, 없으면 한국어 제목의 핵심 토막."""
    given = (card.get("cover") or {}).get("head")
    if given:
        return tuple(clean(line) for line in given)
    title = clean(card.get("title"))
    if not _has_korean(title):
        return ()
    rest = _strip_subject(title, name)
    if len(rest) > HEAD_MAX:
        pieces = [p.strip() for p in re.split(r"\s[—–-]\s|(?<=[가-힣])-|:\s|,\s|\?\s", rest) if _has_korean(p)]
        rest = _cut(next((p for p in pieces if len(p) >= HEAD_MIN), rest))
    return (rest,)


def _cut(text: str) -> str:
    if len(text) <= HEAD_MAX:
        return text
    return text[: HEAD_MAX - 1].rsplit(" ", 1)[0].rstrip(" ,·") + "…"


def big_token(card: Mapping[str, Any], head: tuple[str, ...], kind: str) -> tuple[str, str]:
    """(크게 둘 말, 함께 적는 말). 제목 → 짧은 제목 → 핵심 숫자 순으로 찾는다."""
    title = clean(card.get("title"))
    for text in (title, " ".join(head)):
        for rule in TOKEN_RULES:
            if m := re.search(rule, text):
                return m.group(0).replace(" ", ""), ""
    numbers = card.get("key_numbers") or []
    if numbers and kind in ("price", "research"):
        value = clean(numbers[0].get("value"))
        if len(value) <= 7:
            return value, clean(numbers[0].get("label"))
    if m := PRODUCT.search(title) or PRODUCT.search(clean(card.get("original_title"))):
        return m["num"], m.group(0)
    if m := re.search(rf"(?<![\w.]){VERSION}(?![\w%])", title):
        return m.group(0), title if len(title) <= LABEL_MAX else ""
    return "", ""


# 가격표에 적어도 되는 값. 버전 번호를 적으면 가격으로 읽힌다
MONEY = re.compile(r"[$%₩€]|[배원위]$|달러|유로|만|억|조|퍼센트")
FREE = "무료"


def tag_token(big: str, title: str) -> str:
    """가격표 구도에 크게 적을 말. 값이 없으면 빈 문자열(조판이 돈 기호를 그린다)."""
    if MONEY.search(big):
        return big
    return FREE if FREE in title else ""


# 요약에 스친 낱말로 정하지 않는 것. 제목에 있을 때만 쓴다
TITLE_ONLY_KINDS, TITLE_ONLY_GLYPHS = {"security", "price"}, {"lock", "tag"}


def _without(rules: tuple[tuple[str, str], ...], names: set[str]) -> tuple[tuple[str, str], ...]:
    return tuple(r for r in rules if r[0] not in names)


def read(card: Mapping[str, Any], name: str) -> News:
    given = " ".join((card.get("cover") or {}).get("head") or [])
    title = f"{given} {clean(card.get('title'))} {clean(card.get('original_title'))}"
    summary = clean(card.get("summary"))[:160]
    kind = _first(KIND_RULES, title) or ("release" if PRODUCT.search(title) else None)
    kind = kind or _first(_without(KIND_RULES, TITLE_ONLY_KINDS), summary) or "company"
    topic = re.sub(re.escape(name), " ", title, flags=re.I)      # 이름은 따로 크게 나오므로 주제 그림을 고를 때는 뺀다
    glyph = _first(GLYPH_RULES, topic) or _first(_without(GLYPH_RULES, TITLE_ONLY_GLYPHS), f"{name} {summary}") or "paper"
    head = headline(card, name)
    big, label = big_token(card, head, kind)
    if kind == "price":
        big = tag_token(big, title)
    return News(kind, glyph, head, big, label if big else "")
