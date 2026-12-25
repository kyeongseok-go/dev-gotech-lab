"""소식 종류마다 다른 구도. 모두 800×800 기준이고, 이름(로고)·짧은 제목·숫자나 주제 그림을 담는다."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

from PIL import Image

from . import glyphs
from .ink import SIZE, Box, Page
from .news import News

SMALL_LOGO_W = 250         # 눈에 덜 띄게 써야 하는 로고의 가장 큰 폭
LOGO_CLEAR = 0.45          # 로고 둘레에 비울 폭(로고 높이의 몇 배). 회사 규정에 값이 있으면 그 값
MARGIN = 56
INSET = 52                 # 이름 자리의 안쪽 여백


@dataclass(frozen=True)
class Scene:
    """한 장을 그리는 데 필요한 것."""
    name: str
    logo: Image.Image | None
    use: str
    bg: str
    ink: str
    pop: str
    plate: str | None          # 로고 뒤에 까는 띠의 색. 바탕에 바로 얹어도 되면 없음
    clear: float               # 로고 둘레에 비울 폭(로고 높이의 몇 배)
    news: News
    source: str
    turn: int                  # 카드 번호. 같은 구도 안의 작은 차이에 쓴다

    @property
    def lines(self) -> tuple[str, ...]:
        return self.news.head


def other(scene: Scene) -> str:
    """바탕과 잉크 사이에서 종이로 쓸 색."""
    return "#FFFFFF" if scene.bg.upper() != "#FFFFFF" else "#F1F1EE"


def glyph_ink(scene: Scene) -> glyphs.Ink:
    dark = _dark(scene.bg)
    line = "#0E0E0E" if dark else scene.ink
    return glyphs.Ink(line, scene.pop, scene.bg if not dark else "#FFFFFF", "#FFFFFF")


def _dark(color: str) -> bool:
    r, g, b = (int(color[i:i + 2], 16) for i in (1, 3, 5))
    return 0.299 * r + 0.587 * g + 0.114 * b < 90


def _line(scene: Scene) -> str:
    """흰 판 위의 선과 글자 색. 회사 글자색이 밝으면 흰 판에서 사라지므로 검정을 쓴다."""
    return "#0E0E0E" if _dark(scene.bg) or _light(scene.ink) > 0.4 else scene.ink


def nameplate(page: Page, scene: Scene, area: Box, *, align: str = "left", color: str | None = None, plate: bool = True) -> float:
    """이름 자리(area) 안에 로고를 규정 여백까지 넣고, 다음 것을 놓아도 되는 높이를 돌려준다.

    로고가 없으면 이름을 굵은 글자로 적는다. area 의 폭은 여백을 포함한 자리 전체다.
    """
    if not scene.logo:
        lines = scene.name.split("\n")
        inner = Box(area.x + INSET, area.y + INSET * 0.75, area.w - 2 * INSET, area.h - INSET * 1.25)
        used = page.text(lines, inner, color or scene.ink, weight="black", largest=round(inner.h / (1 if len(lines) == 1 else 2.1)),
                         leading=1.02, align=align, wrap=False)
        return used.bottom + 18
    ratio, clear = scene.logo.width / scene.logo.height, scene.clear
    high = min(area.h / (1 + 2 * clear), (area.w - 2 * INSET) / ratio)
    if scene.use == "small":
        high = min(high, SMALL_LOGO_W / ratio)
    gap = high * clear
    side = max(gap, INSET)
    tall = high + 2 * gap
    if scene.plate and plate:
        page.rect(Box(area.x, area.y, area.w, tall), scene.plate)
    x = {"left": area.x + side, "center": area.x + (area.w - high * ratio) / 2}[align]
    page.paste(scene.logo, Box(x, area.y + gap, high * ratio, high))
    return area.y + tall


def widths(turn: int, row: int) -> tuple[int, int]:
    """가린 글줄처럼 들쭉날쭉한 폭 두 개."""
    seed = (turn * 7 + row * 53) % 97
    return 110 + seed * 2, 70 + (seed * 5) % 130


def release(page: Page, scene: Scene) -> None:
    """출시: 포스터. 버전 숫자가 아래를 가득 채운다. 숫자가 없으면 주제 그림이 모서리에서 나온다."""
    top = nameplate(page, scene, Box(0, 0, SIZE, 224 if scene.logo else 200)) + (34 if scene.plate else 8)
    if not scene.news.big:
        body = page.text(scene.lines, Box(MARGIN, top, 688, 230), scene.ink, largest=84)
        floor = body.bottom if body.h else top
        size = min(520.0, SIZE + 60 - floor)
        x = 540 if scene.turn % 2 else 300
        page.stick(glyphs.draw(scene.news.glyph, glyph_ink(scene), size), x, floor + 14 + size / 2, -7 if scene.turn % 2 else 6)
        return
    body = page.text(scene.lines, Box(MARGIN, top, 688, 180), scene.ink, largest=76)
    floor = (body.bottom + 30) if body.h else top
    label = scene.news.big_label
    if label and label.casefold() not in (scene.name.casefold(), scene.news.big.casefold(), f"{scene.name} {scene.news.big}".casefold()):
        floor = page.text([label], Box(MARGIN, floor, 688, 92), scene.pop, weight="black", largest=88, wrap=False).bottom + 28
    if scene.turn % 2:
        page.giant(scene.news.big, Box(46, floor, 708, SIZE - 50 - floor), scene.pop)
        return
    page.rect(Box(0, floor, SIZE, SIZE - floor), scene.pop)      # 짝수 번호는 숫자를 색 판 위에 뒤집어 놓는다
    page.giant(scene.news.big, Box(46, floor + 40, 708, SIZE - 80 - floor), scene.bg, align="right", valign="middle")


def price(page: Page, scene: Scene) -> None:
    """가격·숫자: 기울어진 가격표 위의 큰 숫자."""
    top = nameplate(page, scene, Box(0, 0, SIZE, 200))
    body = page.text(scene.lines, Box(MARGIN, 600, 688, 150), scene.ink, largest=70, valign="bottom")
    low = body.y if body.h else SIZE - 60
    line = _line(scene)
    tag = Page(None, 800, 420)
    tag.poly([(20, 210), (150, 24), (780, 24), (780, 396), (150, 396)], other(scene), line=line, width=14)
    tag.circle(124, 210, 26, scene.bg, line=line, width=12)
    tag.giant(scene.news.big or "$", Box(190, 86, 520, 250), line if scene.news.big else scene.pop, align="center", valign="middle")
    page.stick(tag, 440, (top + low) / 2 + 6, 6)


def research(page: Page, scene: Scene) -> None:
    """연구·평가: 머리글이 있는 보고서 한 장이 바탕 위에 놓인다."""
    page.rect(Box(0, 0, SIZE, SIZE), scene.pop)
    sheet = Page(None, 680, 880)
    sheet.rect(Box(0, 0, 680, 880), scene.bg)
    top = nameplate(sheet, scene, Box(0, 0, 680, 190))
    sheet.rect(Box(52, top, 576, 7), scene.ink)
    y = top + 36
    body = sheet.text(scene.lines, Box(52, y, 576, 230), scene.ink, largest=76)
    floor = body.bottom + 36 if body.h else y
    if scene.news.big:
        sheet.giant(scene.news.big, Box(52, floor, 576, 716 - floor), scene.pop)
    else:
        size = min(460.0, 770 - floor)
        sheet.stick(glyphs.draw(scene.news.glyph, glyph_ink(scene), size), 628 - size / 2, floor + size / 2)
        for row in range(int((size - 30) // 58)):
            w = sum(widths(scene.turn, row)) * 0.62
            sheet.rect(Box(52, floor + 20 + row * 58, min(w, 556 - size), 16), scene.ink)
    page.stick(sheet, 400, 482, 4 if scene.turn % 2 else -4)


def security(page: Page, scene: Scene) -> None:
    """보안: 가린 문서. 검은 띠 사이로 제목만 보이고 자물쇠가 걸린다."""
    bar = "#0E0E0E" if not _dark(scene.bg) else "#FFFFFF"
    top = nameplate(page, scene, Box(0, 0, SIZE, 240 if "\n" in scene.name else 200)) + (30 if scene.plate else 4)
    lines = scene.lines or tuple(t for t in (scene.news.big_label,) if t)
    body = page.text(lines, Box(MARGIN, top, 688, 220), scene.ink, weight="black", largest=92)
    y, row = (body.bottom if body.h else top) + 40, 0
    while y + 44 <= SIZE - 50:
        first, second = widths(scene.turn, row)
        page.rect(Box(MARGIN, y, first, 44), bar)
        page.rect(Box(MARGIN + first + 16, y, 688 - first - 16 if row % 3 == 0 else second, 44), bar)
        y, row = y + 66, row + 1
    page.stick(glyphs.draw("lock", glyph_ink(scene), 430), 566, 584, -9)


def tool(page: Page, scene: Scene) -> None:
    """도구·개발기: 앱 창 하나. 제목줄에 이름, 안에 제목과 주제 그림."""
    framed = bool(scene.logo and not scene.plate)
    page.rect(Box(0, 0, SIZE, SIZE), scene.pop if framed else scene.bg)
    line = _line(scene)
    paper = scene.bg if framed else "#FFFFFF"
    text = scene.ink if framed else line
    page.rect(Box(58, 74, 706, 690), line, radius=28)
    page.rect(Box(38, 54, 706, 690), paper, line=line, width=9, radius=28)
    y = nameplate(page, scene, Box(46, 62, 560, 176), color=text, plate=False)
    for x in (622, 660, 698):
        page.circle(x, (62 + y) / 2, 12, None, line=text, width=6)
    page.rect(Box(38, y, 706, 8), line)
    body = page.text(scene.lines, Box(84, y + 42, 616, 230), text, largest=80)
    floor = (body.bottom if body.h else y + 14) + 28
    size = min(430.0, 716 - floor)
    left = scene.turn % 2 == 0
    x = 84 + size / 2 if left else 700 - size / 2
    page.stick(glyphs.draw(scene.news.glyph, glyphs.Ink(line, scene.pop, scene.bg if not framed else "#FFFFFF", "#FFFFFF"), size), x, floor + size / 2)
    side = Box(84 + size + 36 if left else 84, floor + 24, 580 - size, size - 48)
    if scene.news.big:
        page.giant(scene.news.big, side, scene.pop if framed else line, valign="middle")
        return
    for row in range(int(side.h // 54)):
        first, second = widths(scene.turn, row)
        indent = (0, 40, 40, 80, 40, 0)[row % 6]
        page.rect(Box(side.x + indent, side.y + row * 54, min(first * 0.8, side.w - indent), 20), scene.pop if row % 3 == 0 and scene.pop != paper else line, radius=10)


def company(page: Page, scene: Scene) -> None:
    """회사 소식·의견: 신문 1면. 이름이 제호가 되고 제목이 머리기사가 된다."""
    paper, ink = scene.bg, scene.ink
    if not scene.plate:
        page.rect(Box(40, 36, 720, 10), ink)
    y = nameplate(page, scene, Box(0, 0 if scene.plate else 46, SIZE, 200), align="center") + (18 if scene.plate else 0)
    for at in (y, y + 12):
        page.rect(Box(40, at, 720, 5), ink)
    body = page.text(scene.lines, Box(44, y + 46, 712, 230), ink, weight="black", largest=92, align="center")
    floor = (body.bottom if body.h else y + 20) + 34
    size = SIZE - 40 - floor
    photo = scene.pop if scene.pop.upper() != paper.upper() else ink
    page.rect(Box(40, floor, 440, size), photo)
    glyph = min(size - 24, 420.0)
    page.stick(glyphs.draw(scene.news.glyph, glyphs.Ink("#0E0E0E", paper if paper != "#FFFFFF" else "#FFE27A", "#FFFFFF", "#FFFFFF"), glyph), 260, floor + size / 2)
    if scene.news.big:
        page.giant(scene.news.big, Box(506, floor, 254, size), photo, valign="middle")
        return
    at = floor
    while at + 14 <= SIZE - 40:
        page.rect(Box(506, at, 254 if (at - floor) % 128 < 96 else 170, 14), ink)
        at += 32


def over_picture(page: Page, scene: Scene, picture: Image.Image) -> None:
    """장면 그림이나 공식 화면이 있는 카드. 그림을 살리고, 이름과 짧은 제목을 띠에 크게 적는다."""
    if scene.turn % 2:
        _name_on_top(page, scene, picture)
    else:
        _panel_below(page, scene, picture)


def _panel_below(page: Page, scene: Scene, picture: Image.Image) -> None:
    panel = 304
    page.cover(picture, Box(0, 0, SIZE, SIZE - panel))
    top = SIZE - panel
    page.rect(Box(0, top, SIZE, panel), scene.bg)
    low = nameplate(page, scene, Box(0, top, SIZE, 158)) + (14 if scene.plate or not scene.logo else 0)
    page.text(scene.lines, Box(INSET, low, SIZE - 2 * INSET, SIZE - 26 - low), scene.ink, largest=62, leading=1.14, valign="middle")


def _name_on_top(page: Page, scene: Scene, picture: Image.Image) -> None:
    top = nameplate(page, scene, Box(0, 0, SIZE, 168)) + (0 if scene.logo else 10)
    strip = 176
    page.cover(picture, Box(0, top, SIZE, SIZE - strip - top))
    page.rect(Box(0, SIZE - strip, SIZE, strip), scene.pop if scene.pop.upper() != "#FFFFFF" else scene.ink)
    page.text(scene.lines, Box(INSET, SIZE - strip + 18, SIZE - 2 * INSET, strip - 36), _readable(scene.pop, scene), largest=64, leading=1.14, valign="middle")


def _readable(ground: str, scene: Scene) -> str:
    """그 바탕에서 더 잘 읽히는 쪽 글자색."""
    if ground.upper() == "#FFFFFF":
        return "#FFFFFF"
    return "#FFFFFF" if _light(ground) < 0.2 else "#0E0E0E"


def _light(color: str) -> float:
    """상대 휘도(WCAG)."""
    parts = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = (c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


LAYOUTS: dict[str, Callable[[Page, Scene], None]] = {
    "release": release, "price": price, "research": research, "security": security, "tool": tool, "company": company,
}
