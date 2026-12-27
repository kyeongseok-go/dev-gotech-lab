"""GoTechy 캐릭터 조연. 캐릭터의 뜻과 소식이 하나로 딱 맞을 때만 이름 옆 빈자리에 작게 나온다. 기본은 꺼 둔다(config/cardart.yaml)."""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Mapping

import yaml
from PIL import Image

from .news import clean
from .poster import SIZE

ROOT = Path(__file__).resolve().parents[2]
ASSETS, CONFIG = ROOT / "assets" / "cast", ROOT / "config" / "cardart.yaml"
HIGH, EDGE, AIR = 122, 26, 26       # 키, 오른쪽 여백, 이름과의 사이
# 제목에서만 찾는다. 토큰이=요금, 버글이=보안, 묵직이=큰 모델, 열이=오픈소스, 네손이=에이전트, 퐁이=AI 안내
MEANINGS = {
    "bug": r"보안|취약|해킹|악성|유출|탈옥|버그|vulnerab|malware|exploit",
    "token": r"요금|가격|비용|과금|토큰|pricing|billing",
    "weight": r"매개변수|파라미터|대형 모델|가중치|\d+B\s?(?:모델|model\b|param)",
    "open": r"오픈소스|오픈 소스|open[- ]source",
    "agent": r"에이전트|\bagents?\b",
    "spirit": r"AI(?:란| 원리| 입문)|작동 원리",
}


def enabled() -> bool:
    return bool((yaml.safe_load(CONFIG.read_text(encoding="utf-8")) or {}).get("characters", False))


def who(card: Mapping[str, Any]) -> str | None:
    """뜻이 하나로 맞는 캐릭터. 둘 이상 걸리면 아무도 나오지 않는다. 보안 소식은 다른 뜻보다 먼저다."""
    title = clean(card.get("title"))
    found = [name for name, rule in MEANINGS.items() if re.search(rule, title, re.I)]
    return found[0] if found and (len(found) == 1 or found[0] == "bug") else None


def add(image: Image.Image, card: Mapping[str, Any], name_right: float) -> tuple[Image.Image, str]:
    """(그림, 넣지 않은 까닭). 이름 옆에 자리가 없으면 그대로 돌려준다."""
    name = who(card)
    if not name:
        return image, "뜻이 하나로 맞는 캐릭터가 없음"
    with Image.open(ASSETS / f"{name}.png") as im:
        figure = im.convert("RGBA")
    figure = figure.resize((round(figure.width * HIGH / figure.height), HIGH), Image.LANCZOS)
    x = SIZE - EDGE - figure.width
    if x < name_right + AIR:
        return image, "이름 옆에 자리가 없음"
    out = image.convert("RGBA")
    out.alpha_composite(figure, (x, 14))
    return out.convert("RGB"), ""


