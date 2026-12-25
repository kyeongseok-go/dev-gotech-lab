"""주제 그림. 400×400 안에 굵은 윤곽선과 세 가지 색으로 그린다. 어느 회사의 로고나 화면도 본뜨지 않는다."""
from __future__ import annotations

from typing import Callable, NamedTuple

from .ink import Box, Page

W = 16      # 윤곽선 굵기


class Ink(NamedTuple):
    line: str
    main: str
    soft: str
    paper: str


def _lock(p: Page, c: Ink) -> None:
    p.arc(200, 150, 92, 180, 360, c.line, 58)
    p.arc(200, 150, 78, 180, 360, c.paper, 26)
    for x in (108, 234):
        p.rect(Box(x, 148, 58, 70), c.line)
        p.rect(Box(x + 14, 146, 30, 70), c.paper)
    p.rect(Box(56, 190, 288, 190), c.main, line=c.line, width=W, radius=26)
    p.circle(200, 266, 26, c.line)
    p.rect(Box(188, 270, 24, 66), c.line, radius=10)


def _tag(p: Page, c: Ink) -> None:
    p.poly([(30, 200), (140, 70), (376, 70), (376, 330), (140, 330)], c.main, line=c.line, width=W)
    p.circle(136, 200, 26, c.paper, line=c.line, width=W)
    p.path([(215, 150), (325, 150)], c.line, W)
    p.path([(215, 200), (325, 200)], c.line, W)
    p.path([(215, 250), (280, 250)], c.line, W)


def _store(p: Page, c: Ink) -> None:
    p.rect(Box(50, 170, 300, 206), c.paper, line=c.line, width=W)
    p.rect(Box(80, 240, 80, 136), c.main, line=c.line, width=W)
    p.rect(Box(196, 240, 118, 76), c.soft, line=c.line, width=W)
    for i in range(5):
        x, color = 30 + i * 68, (c.main, c.paper)[i % 2]
        p.rect(Box(x, 50, 68, 110), color, line=c.line, width=W)
        p.draw.pieslice(p._px((x, 126, x + 68, 194)), 0, 180, color, c.line, round(W * 2))
        p.rect(Box(x + W, 130, 68 - 2 * W, 32), color)


def _table(p: Page, c: Ink) -> None:
    p.rect(Box(30, 60, 340, 280), c.paper, line=c.line, width=W, radius=18)
    p.rect(Box(30, 60, 340, 82), c.main, line=c.line, width=W, radius=18)
    p.rect(Box(152, 208, 104, 66), c.soft)
    for y in (208, 274):
        p.path([(38, y), (362, y)], c.line, W * 0.75)
    for x in (146, 258):
        p.path([(x, 142), (x, 332)], c.line, W * 0.75)


def _bars(p: Page, c: Ink) -> None:
    for x, top, color in ((50, 240, c.paper), (150, 160, c.soft), (250, 50, c.main)):
        p.rect(Box(x, top, 92, 330 - top), color, line=c.line, width=W)
    p.path([(24, 338), (376, 338)], c.line, W * 1.4)


def _mic(p: Page, c: Ink) -> None:
    p.arc(200, 190, 122, 0, 180, c.line, W * 1.3)
    p.path([(200, 310), (200, 366)], c.line, W * 1.3)
    p.path([(130, 368), (270, 368)], c.line, W * 1.3)
    p.rect(Box(134, 24, 132, 236), c.main, line=c.line, width=W, radius=66)
    for y in (88, 130, 172):
        p.path([(172, y), (228, y)], c.line, W * 0.8)


def _picture(p: Page, c: Ink) -> None:
    p.rect(Box(30, 56, 340, 288), c.soft, line=c.line, width=W, radius=14)
    p.circle(286, 132, 34, c.paper, line=c.line, width=W * 0.8)
    p.poly([(46, 328), (150, 178), (222, 262), (268, 214), (354, 328)], c.main, line=c.line, width=W * 0.8)


def _phone(p: Page, c: Ink) -> None:
    p.rect(Box(98, 16, 204, 368), c.main, line=c.line, width=W, radius=38)
    p.rect(Box(126, 62, 148, 262), c.paper, line=c.line, width=W * 0.7)
    p.rect(Box(146, 86, 108, 74), c.soft)
    for y in (190, 224):
        p.path([(154, y), (246, y)], c.line, W * 0.7)
    p.rect(Box(146, 256, 108, 44), c.line, radius=10)
    p.path([(180, 354), (220, 354)], c.line, W * 0.7)


def _paper(p: Page, c: Ink) -> None:
    p.poly([(64, 20), (256, 20), (336, 100), (336, 380), (64, 380)], c.paper, line=c.line, width=W)
    p.poly([(256, 20), (256, 100), (336, 100)], c.main, line=c.line, width=W)
    p.rect(Box(104, 80, 112, 60), c.soft, line=c.line, width=W * 0.7)
    for y, end in ((184, 296), (228, 296), (272, 296), (316, 210)):
        p.path([(112, y), (end, y)], c.line, W * 0.8)


def _nodes(p: Page, c: Ink) -> None:
    hub, spots = (200, 200), ((74, 84), (326, 74), (340, 300), (84, 322))
    for spot in spots:
        p.path([hub, spot], c.line, W)
    p.path([spots[0], spots[1]], c.line, W)
    for spot, color in zip(spots, (c.soft, c.paper, c.soft, c.paper)):
        p.circle(*spot, 46, color, line=c.line, width=W)
    p.circle(*hub, 76, c.main, line=c.line, width=W)


def _chat(p: Page, c: Ink) -> None:
    p.poly([(150, 300), (330, 300), (330, 380), (270, 318)], c.soft, line=c.line, width=W)
    p.rect(Box(140, 170, 236, 146), c.soft, line=c.line, width=W, radius=26)
    p.poly([(80, 196), (80, 280), (150, 200)], c.main, line=c.line, width=W)
    p.rect(Box(24, 40, 268, 172), c.main, line=c.line, width=W, radius=26)
    p.rect(Box(84, 176, 60, 26), c.main)
    for y, end in ((100, 236), (148, 180)):
        p.path([(80, y), (end, y)], c.line, W)


def _chip(p: Page, c: Ink) -> None:
    for i in range(4):
        at = 110 + i * 60
        p.path([(at, 24), (at, 376)], c.line, W)
        p.path([(24, at), (376, at)], c.line, W)
    p.rect(Box(70, 70, 260, 260), c.main, line=c.line, width=W, radius=20)
    p.rect(Box(134, 134, 132, 132), c.soft, line=c.line, width=W)
    p.circle(104, 104, 9, c.line)


def _window(p: Page, c: Ink) -> None:
    p.rect(Box(20, 56, 360, 288), c.paper, line=c.line, width=W, radius=20)
    p.rect(Box(20, 56, 360, 70), c.main, line=c.line, width=W, radius=20)
    for x in (58, 90, 122):
        p.circle(x, 91, 9, c.line)
    p.path([(76, 176), (124, 222), (76, 268)], c.line, W * 1.3)
    p.path([(160, 278), (276, 278)], c.main, W * 1.3)


GLYPHS: dict[str, Callable[[Page, Ink], None]] = {
    "lock": _lock, "tag": _tag, "store": _store, "table": _table, "bars": _bars, "mic": _mic, "picture": _picture,
    "phone": _phone, "paper": _paper, "nodes": _nodes, "chat": _chat, "chip": _chip, "window": _window,
}


def draw(name: str, ink: Ink, size: float) -> Page:
    """투명 바탕에 그린 주제 그림."""
    from PIL import Image

    from .ink import SCALE
    page = Page(None, 400, 400)
    GLYPHS[name](page, ink)
    out = Page(None, size, size)
    side = round(size * SCALE)
    out.im = page.im.resize((side, side), Image.LANCZOS)
    return out
