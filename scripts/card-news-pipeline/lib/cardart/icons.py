"""작은 그림. 이름표의 말로만 고르고, 맞는 것이 없으면 그리지 않는다."""
from __future__ import annotations

import math
import re
from typing import Any, Callable

from .poster import S, Page

Shape = Callable[[Page, float, float, float, float, Any, Any], None]


def _stroke(page: Page, points: list[tuple[float, float]], width: float, color: Any) -> None:
    page.pen.line([(x * S, y * S) for x, y in points], color, round(width * S), joint="curve")
    for x, y in (points[0], points[-1]):
        page.rect(x - width / 2, y - width / 2, width, width, color, width / 2)


def tick(page: Page, cx: float, cy: float, size: float, color: Any) -> None:
    _stroke(page, [(cx - size * .46, cy), (cx - size * .12, cy + size * .34), (cx + size * .5, cy - size * .36)], size * .24, color)


def cross(page: Page, cx: float, cy: float, size: float, color: Any) -> None:
    r = size * .36
    _stroke(page, [(cx - r, cy - r), (cx + r, cy + r)], size * .24, color)
    _stroke(page, [(cx + r, cy - r), (cx - r, cy + r)], size * .24, color)


def wave(page: Page, x: float, y: float, w: float, h: float, color: Any, _ground: Any) -> None:
    n = 13
    for i in range(n):
        t = i / (n - 1)
        size = h * (.18 + .82 * abs(math.sin(t * 9.2 + .5)) * math.sin(math.pi * (t * .88 + .06)))
        page.rect(x + i * w / n, y + (h - size) / 2, w / n * .58, size, color, w / n * .29)


def frames(page: Page, x: float, y: float, w: float, h: float, color: Any, ground: Any) -> None:
    page.rect(x, y, w, h, color, 6)
    for i in range(9):
        for edge in (y + 6, y + h - 15):
            page.rect(x + 7 + i * (w - 6) / 9, edge, w / 9 * .5, 9, ground, 2)
    page.poly([(x + w * .42, y + h * .32), (x + w * .42, y + h * .68), (x + w * .62, y + h * .5)], ground)


def text(page: Page, x: float, y: float, w: float, h: float, color: Any, _ground: Any) -> None:
    for i, t in enumerate((1, .86, .94, .55)):
        page.rect(x, y + i * h / 4, w * t, h / 4 * .55, color, 6)


def picture(page: Page, x: float, y: float, w: float, h: float, color: Any, ground: Any) -> None:
    page.rect(x, y, w, h, color, 10)
    page.poly([(x + w * .1, y + h * .85), (x + w * .4, y + h * .3), (x + w * .6, y + h * .62), (x + w * .72, y + h * .46), (x + w * .9, y + h * .85)], ground)


def table(page: Page, x: float, y: float, w: float, h: float, color: Any, ground: Any) -> None:
    page.rect(x, y, w, h, color, 8)
    for row in range(1, 4):
        for col in range(3):
            page.rect(x + 8 + col * (w - 8) / 3, y + row * h / 4 + 4, (w - 8) / 3 - 8, h / 4 - 11, ground, 2)


def chat(page: Page, x: float, y: float, w: float, h: float, color: Any, ground: Any) -> None:
    page.poly([(x + w * .2, y + h * .7), (x + w * .2, y + h), (x + w * .45, y + h * .7)], color)
    page.rect(x, y, w, h * .8, color, 18)
    for i in range(3):
        page.rect(x + w * (.24 + i * .2), y + h * .32, h * .16, h * .16, ground, h * .08)


# 말의 뜻이 하나로 정해지는 것만 적는다
RULES: tuple[tuple[str, Shape], ...] = (
    (r"^(?:소리|음성|오디오|음악|audio|sound|speech|voice)$", wave), (r"^(?:영상|비디오|동영상|video)s?$", frames),
    (r"^(?:이미지|사진|image|photo)s?$", picture), (r"^(?:글|텍스트|문서|text|document)s?$", text),
    (r"^(?:표|테이블|데이터베이스|SQLite|CSV|database|table)s?$", table), (r"^(?:대화|채팅|문의|질문|chat)$", chat),
)


def shape_for(name: str) -> Shape | None:
    return next((shape for rule, shape in RULES if re.fullmatch(rule, name.strip(), re.I)), None)
