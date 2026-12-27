"""A: 소식의 핵심 말 하나가 화면을 채우고, 그 말이 사건을 몸으로 보여 준다."""
from __future__ import annotations

import math
from typing import Any, Mapping

from PIL import Image, ImageChops, ImageDraw

from . import logos
from .poster import S, SIZE, Page, contrast, fitted, light, mix, rgb, word
from .story import Story

M = 44                      # 바깥 여백
Look = Mapping[str, Any]


def _loud(color: str) -> int:
    channels = rgb(color)
    return max(channels) - min(channels)


def look_of(story: Story) -> Look:
    """색이 센 바탕 하나와, 밝기가 가장 다른 바탕 하나를 번갈아 쓴다. 옅은 바탕은 강조색과 뒤집는다."""
    looks = []
    for k in story.looks:
        if story.use == "text" and light(k["bg"]) > .6 and _loud(k["bg"]) < 60 and k["pop"] != k["ink"]:
            k = {**k, "bg": k["pop"], "pop": k["bg"], "ink": "#FFFFFF" if contrast(k["pop"], "#FFFFFF") > 3.4 else "#15110F"}
        looks.append(k)
    first = max(looks, key=lambda k: _loud(k["bg"]))
    second = max(looks, key=lambda k: abs(light(k["bg"]) - light(first["bg"])))
    return (first, second)[(story.id + 1) % 2]


def logo_of(story: Story, look: Look) -> Image.Image | None:
    """그 바탕에 쓰기로 정한 공식 로고. 쓰면 안 되는 회사거나 파일을 못 받으면 None(이름을 글자로 적는다)."""
    return None if story.use == "text" else logos.load(story.config, look.get("logo"))


def name_plate(page: Page, story: Story, look: Look) -> tuple[float, float]:
    """맨 위 이름 또는 공식 로고. 차지한 (오른쪽 끝, 아래쪽 끝)."""
    if logo := logo_of(story, look):
        if look.get("plate"):                                # 바탕에 바로 얹을 수 없는 로고는 띠 위에 둔다
            page.rect(0, 0, SIZE, 136, look["plate"])
        clear = 52 if story.config.get("clear") else 40
        w, h = page.logo(logo, M, clear, 72 if logo.width / logo.height > 5 else 62, 500)
        return M + w, max(clear + h, 126 if look.get("plate") else 0)
    w, top, h = page.text(story.name, M, 36, 82, look["ink"], width=SIZE - 2 * M, rows=1)
    return M + w, top + h


def _paste(page: Page, mask: Image.Image, x: float, y: float, color: Any) -> None:
    """x, y 는 실제 픽셀."""
    page.im.paste(color, (round(x), round(y)), mask)


def gone(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    """오른쪽으로 갈수록 가늘게 찢겨 화면 밖으로 흩어진다."""
    m, _ = fitted(story.word, "poster", SIZE - M - 60, bottom - top)
    y = (top + (bottom - top - m.height / S) / 2) * S
    start, slab = round(m.width * .50), 18
    _paste(page, m.crop((0, 0, start, m.height)), M * S, y, look["pop"])
    x = float(M * S + start)
    for i, left in enumerate(range(start, m.width, slab), 1):
        keep = max(2, round(slab * (1 - i * .021)))
        x += 0.42 * i
        _paste(page, m.crop((left, 0, left + keep, m.height)), x, y - (i % 3 - 1) * i * .9, look["pop"])
        x += slab


def opened(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    """새로 나온 이름이 물결처럼 퍼진다."""
    room, rings = 96, 6
    m, px = fitted(story.word, "poster", SIZE - 2 * room - 10, bottom - top - 2 * room + 40)
    cx, cy = SIZE * S / 2, (top + bottom) / 2 * S
    tone = [mix(look["bg"], look["pop"], t) for t in (.10, .20, .34, .52, .76)]
    for i in range(rings, 0, -1):
        ring = word(story.word, "poster", px, stroke=i * 21 * S)
        _paste(page, ring, cx - ring.width / 2, cy - ring.height / 2, tone[min(rings - i, 4)])
    _paste(page, m, cx - m.width / 2, cy - m.height / 2, look["bg"] if contrast(look["bg"], look["pop"]) > 3 else look["ink"])


def added(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    """같은 말이 한 층씩 쌓여 올라온다."""
    m, px = fitted(story.word, "poster", SIZE - 2 * M, (bottom - top) * .72)
    h, room = m.height / S, bottom - top
    step = max(20, min(62, (room - h) / 4))
    n = int((room - h) // step)
    edge = word(story.word, "poster", px, stroke=7 * S)
    for i in range(n, -1, -1):
        color = look["pop"] if i == 0 else mix(look["bg"], look["pop"], .12 + .5 * (1 - i / (n + 1)))
        y = bottom - h - i * step
        _paste(page, edge, M * S - (edge.width - m.width) / 2, y * S - (edge.height - m.height) / 2, look["bg"])
        _paste(page, m, M * S, y * S, color)


def _letters(text: str, px: float) -> list[Image.Image]:
    return [word(c, "poster", px) for c in text if not c.isspace()]


def risen(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    """글자가 계단을 딛고 올라선다. 마지막 글자가 가장 높다."""
    probe, px = fitted(story.word, "poster", SIZE - 2 * M, (bottom - top) * .62)
    letters = _letters(story.word, px)
    n, lane = len(letters), (SIZE + 20) / max(1, len(letters))
    for i, m in enumerate(letters):
        floor = bottom - (i + 1) / n * max(60, bottom - top - probe.height / S)
        page.rect(-10 + i * lane, floor, lane + 1, SIZE - floor + 40, mix(look["bg"], look["pop"], .22 + .2 * i / max(1, n - 1)))
        _paste(page, m, (-10 + i * lane + lane / 2) * S - m.width / 2, (floor - m.height / S - 4) * S, look["pop"])


def fallen(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    """글자가 차례로 떨어진다. 지나온 자리가 줄로 남는다."""
    m, px = fitted(story.word, "poster", SIZE - 2 * M - 10, (bottom - top) * .7)
    letters = _letters(story.word, px)
    x, room = (SIZE * S - m.width) / 2, bottom - top - m.height / S - 10
    for i, g in enumerate(letters):
        t = (i + 1) / len(letters)
        turned = g.rotate(-9 * t if i % 2 else 7 * t, Image.BICUBIC, expand=True)
        y = (top + room * t) * S + (m.height - g.height) * .5
        for k in range(1, 9):
            _paste(page, turned, x, y - k * 34, mix(look["bg"], look["pop"], .32 * (1 - k / 9)))
        _paste(page, turned, x, y, look["pop"])
        x += g.width + px * .03


def cracked(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    """말 한가운데가 갈라진다."""
    m, _ = fitted(story.word, "poster", SIZE - 2 * M - 30, bottom - top - 50)
    w, h = SIZE * S, SIZE * S
    full = Image.new("L", (w, h), 0)
    full.paste(m, (round((w - m.width) / 2), round((top + (bottom - top) / 2) * S - m.height / 2)))
    xs = (.60, .50, .565, .455, .535, .43, .50, .40)
    cut = [(x * w, (top - 10 + (bottom - top + 20) * i / 7) * S) for i, x in enumerate(xs)]
    side = Image.new("L", (w, h), 0)
    ImageDraw.Draw(side).polygon([(0, 0), (cut[0][0], 0), *cut, (cut[-1][0], h), (0, h)], 255)
    _paste(page, ImageChops.multiply(full, side), -16 * S, 20 * S, look["pop"])
    _paste(page, ImageChops.multiply(full, ImageChops.invert(side)), 16 * S, -20 * S, look["pop"])


def said(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    """특별한 사건이 없으면 현수막처럼 화면을 가로질러 되풀이한다."""
    big = Image.new("RGB", (1240 * S, 1240 * S), look["bg"])
    m, _ = fitted(story.word, "poster", 730, 250)
    high, mid, d = m.height / S + 44, 620 + ((top + bottom) / 2 - 400), ImageDraw.Draw(big)
    for k in (-3, -2, -1, 1, 2, 3, 0):
        y = mid + k * (high + 6) - high / 2
        d.rectangle([0, y * S, big.width, (y + high) * S], fill=look["bg"] if k else look["pop"])
        x = (620 * S - m.width / 2) - ((m.width + 60 * S) * (.33 * (k % 3) + 1) if k else 0)
        while x < big.width:
            big.paste(mix(look["bg"], look["pop"], .26) if k else look["bg"], (round(x), round((y + 22) * S)), m)
            x += m.width + 60 * S
    c = 620 * S
    big = big.rotate(8, Image.BICUBIC).crop((c - 400 * S, c - 400 * S, c + 400 * S, c + 400 * S))
    page.im.paste(big.crop((0, round(top * S), SIZE * S, round(bottom * S))), (0, round(top * S)))


DRAW = {"gone": gone, "open": opened, "add": added, "up": risen, "down": fallen, "crack": cracked, "say": said}


# ── A+ 에서 그림 위에 놓는 작은 큰 말. 같은 사건을 낮은 자리에 맞춘다 ───

def shred(mask: Image.Image, start: float, grow: float = .42) -> Image.Image:
    """start 부터 오른쪽으로 갈수록 가늘게 찢긴다."""
    slab, cut = 14, round(mask.width * start)
    out = Image.new("L", (round(mask.width * 3), mask.height + 80), 0)
    out.paste(mask.crop((0, 0, cut, mask.height)), (0, 40))
    x = float(cut)
    for i, left in enumerate(range(cut, mask.width, slab), 1):
        keep = max(2, round(slab * (1 - i * .03)))
        x += grow * i
        out.paste(mask.crop((left, 0, left + keep, mask.height)), (round(x), round(40 - (i % 3 - 1) * i * .7)))
        x += slab
    return out


def _low_crack(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    m, _ = fitted(story.word, "poster", SIZE - 2 * M - 40, bottom - top - 16)
    w, h, n = m.width, m.height, max(1, len(story.word))
    mid, swing = (n // 2 + .5) / n, .036 * 2 / n              # 글자 사이가 아니라 글자 한가운데를 가른다
    xs = [mid + swing * k for k in (1.1, -.9, 1, -1, .8, -.6)]
    side = Image.new("L", m.size, 0)
    ImageDraw.Draw(side).polygon([(0, 0), *((x * w, h * i / 5) for i, x in enumerate(xs)), (0, h)], 255)
    x, y = (SIZE - w / S) / 2, (top + bottom - h / S) / 2
    page.stamp(ImageChops.multiply(m, side), x - 11, y + 8, look["pop"])
    page.stamp(ImageChops.multiply(m, ImageChops.invert(side)), x + 11, y - 8, look["pop"])


def _low_ripple(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    step, rings = 13, 4
    m, px = fitted(story.word, "poster", 560, bottom - top - 2 * step * rings)
    cx, cy = SIZE / 2, (top + bottom) / 2
    for i in range(rings, 0, -1):
        ring = word(story.word, "poster", px, stroke=i * step * S)
        page.stamp(ring, cx - ring.width / S / 2, cy - ring.height / S / 2, mix(look["bg"], look["pop"], (.80, .52, .32, .16)[i - 1]))
    page.stamp(m, cx - m.width / S / 2, cy - m.height / S / 2, look["bg"])


def _low_band(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    tilt, mid, half = 26, (top + bottom) / 2, (bottom - top) / 2 - 26
    m, _ = fitted(story.word, "poster", SIZE - 2 * M, half * 2 - 34)
    page.poly([(0, mid - half + tilt), (SIZE, mid - half - tilt), (SIZE, mid + half - tilt), (0, mid + half + tilt)], look["pop"])
    turned = m.rotate(math.degrees(math.atan(2 * tilt / SIZE)), Image.BICUBIC, expand=True)
    page.stamp(turned, SIZE / 2 - turned.width / S / 2, mid - turned.height / S / 2, look["bg"])


def _low_gone(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    m, _ = fitted(story.word, "poster", SIZE * .62, bottom - top)
    page.stamp(shred(m, .50, 1.05), M, bottom - m.height / S - 40, look["pop"])


def _low_plain(page: Page, story: Story, look: Look, top: float, bottom: float) -> None:
    m, _ = fitted(story.word, "poster", SIZE - 2 * M, bottom - top)
    page.stamp(m, M, bottom - m.height / S, look["pop"])


LOW = {"crack": _low_crack, "open": _low_ripple, "say": _low_band, "gone": _low_gone, "add": added, "up": _low_plain, "down": _low_plain}


def frame(page: Page, story: Story, look: Look, line: str, *, largest: int, edge: float) -> tuple[float, float]:
    """이름과 짧은 제목을 놓고 그 사이에 쓸 수 있는 (위, 아래)를 돌려준다."""
    _, line_top, _ = page.text(line, M, SIZE - edge, largest, look["ink"], width=SIZE - 2 * M, rows=2, bottom=True, least=46)
    return name_plate(page, story, look)[1], line_top


def draw(story: Story) -> Image.Image:
    look = look_of(story)
    page = Page(look["bg"])
    top, line_top = frame(Page(look["bg"]), story, look, story.line, largest=70, edge=42)
    DRAW[story.event](page, story, look, top + 34, line_top - 30)
    frame(page, story, look, story.line, largest=70, edge=42)
    return page.finish()
