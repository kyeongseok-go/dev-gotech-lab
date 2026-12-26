"""A+: A의 틀(이름, 큰 말, 짧은 제목)에 원문의 숫자와 관계를 그린 그림을 더한다. 명세는 lib/figure/spec.py 가 대조한 것만 받는다."""
from __future__ import annotations

import re
from typing import Any, Mapping

from PIL import Image, ImageDraw

from figure import spec as specs
from figure.wording import numerals, qualifier

from . import event, icons
from .event import LOW, M, Look
from .poster import S, SIZE, Page, advance, contrast, fitted, lines, mix, word
from .story import Story

INK, PAPER, RED, GREEN = "#17120E", "#FFFFFF", "#C9241D", "#0A7A43"
WIDE = SIZE - 2 * M
SHORT_BAR = 210             # 이보다 낮은 막대가 있으면 값과 이름을 막대 밖에 적는다
Items = list[Mapping[str, str]]


class DoesNotFit(Exception):
    """글자가 자리에 들어가지 않는다. 부르는 쪽이 다음 그림으로 내려간다."""


def put(page: Page, text: str, x: float, y: float, px: int, color: Any, *, width: float, least: int = 30, face: str = "black",
        rows: int = 1, align: str = "left", bottom: bool = False) -> tuple[float, float, float]:
    """자리에 들어갈 때까지 줄여 적는다. 읽을 수 없게 작아지거나 잘려야 하면 그리지 않는다."""
    size = px
    while not (got := lines(text, face, size, width, -.03)) or len(got) > rows:
        size -= 1
        if size < least:
            raise DoesNotFit(text)
    return page.text(text, x, y, size, color, width=width, face=face, rows=rows, least=size, align=align, bottom=bottom)


def pale(look: Look, t: float = .30) -> tuple[int, int, int]:
    return mix(look["bg"], look["pop"], t)


def on_pop(look: Look) -> str:
    return look["bg"] if contrast(look["bg"], look["pop"]) > 3 else look["ink"]


def amount(item: Mapping[str, str]) -> float:
    return float(numerals(item["value"])[0].replace(",", ""))


# ── 숫자 하나 ─────────────────────────────────────────────

def _before_after_bars(page: Page, look: Look, share: float, y: float) -> None:
    """전을 1로 둔 길이. 두 막대의 비율은 원문의 늘고 준 폭 그대로다."""
    left, full = M + 62, (WIDE - 62) / max(1.0, share)
    for i, (name, part, color) in enumerate((("전", 1.0, pale(look, .38)), ("후", share, look["pop"]))):
        put(page, name, M, y + i * 62 + 5, 40, look["ink"], width=60)
        page.rect(left, y + i * 62, full * part, 50, color)


def _arrow(page: Page, look: Look, way: str, top: float, bottom: float) -> None:
    """뒤에 옅게 깔리는 큰 화살표."""
    x, half, head = SIZE - 190, 170, (bottom - top) * .46
    tip, tail = (top, bottom) if way == "up" else (bottom, top)
    neck = tip + (head if way == "up" else -head)
    page.poly([(x, tip), (x + half, neck), (x + 78, neck), (x + 78, tail), (x - 78, tail), (x - 78, neck), (x - half, neck)], pale(look, .24))


def number(page: Page, story: Story, look: Look, spec: Mapping[str, Any], top: float, bottom: float) -> None:
    """숫자가 큰 말을 대신한다. 어림한 값이면 약·최대·이상을 곁에 적는다."""
    item, way, share = spec["items"][0], specs.going(spec), specs.after_share(spec)
    before, after = qualifier(item["value"], item["evidence"])
    _, _, used = put(page, spec["label"], M, top, 58, look["ink"], width=WIDE, least=40, rows=2)
    top, floor = top + used + 26, bottom - (138 if share else 0)
    side = sum(advance(t, "black", 60) + 22 for t in (before, after) if t)
    m, px = fitted(item["value"], "poster", WIDE - side, (floor - top) * (.98 if way else .80))
    high = m.height / S
    if way and not share:
        _arrow(page, look, way, top, floor)
    x, y = float(M), floor - high if not share else top + (floor - top - high) / 2
    if before:
        put(page, before, x, y + high - 62, 60, look["ink"], width=200)
        x += advance(before, "black", 60) + 22
    if not way:                                              # 늘고 줄음이 없으면 A의 쌓이는 글자로 힘을 준다
        step = min(58.0, (floor - top - high) / 3)
        edge = word(item["value"], "poster", px, stroke=6 * S)
        for i in range(3, 0, -1):
            page.stamp(edge, x - (edge.width - m.width) / S / 2, y - i * step - (edge.height - m.height) / S / 2, look["bg"])
            page.stamp(m, x, y - i * step, pale(look, .52 - i * .12))
        page.stamp(edge, x - (edge.width - m.width) / S / 2, y - (edge.height - m.height) / S / 2, look["bg"])
    page.stamp(m, x, y, look["pop"])
    if after:
        put(page, after, x + m.width / S + 20, y + high - 62, 60, look["ink"], width=200)
    if share:
        _before_after_bars(page, look, share, bottom - 112)


# ── 막대 ──────────────────────────────────────────────────

def change(page: Page, story: Story, look: Look, spec: Mapping[str, Any], top: float, bottom: float) -> None:
    """전과 후. 막대는 0에서 시작하는 실제 비율이고, 화살표가 방향을 보여 준다."""
    first, last = spec["items"]
    _, _, used = put(page, spec["label"], M, top, 54, look["ink"], width=WIDE, least=38, rows=2)
    base, floor = bottom - 58, top + used + 24
    room = base - floor - 168
    best = max(amount(first), amount(last))
    boxes = ((M, 228.0, first, pale(look, .42), 104), (M + 330, WIDE - 330, last, look["pop"], 168))
    tops = []
    for (x, w, item, color, size), name in zip(boxes, ("전", "후")):
        high = max(6.0, room * amount(item) / best)
        page.rect(x, base - high, w, high, color)
        m, _ = fitted(item["value"], "poster", w, size * .82)
        page.stamp(m, x + (w - m.width / S) / 2, base - high - m.height / S - 16, look["pop"] if name == "후" else look["ink"])
        put(page, item["name"] or name, x, base + 12, 42, look["ink"], width=w, least=28, align="center")
        tops.append(base - high)
    a, b = (M + 246, tops[0]), (M + 312, tops[1])
    _pointer(page, (a[0], min(a[1], base - 26)), (b[0], min(max(b[1], floor + 60), base - 26)), look["ink"])


def _pointer(page: Page, a: tuple[float, float], b: tuple[float, float], color: Any, width: float = 13) -> None:
    dx, dy = b[0] - a[0], b[1] - a[1]
    size = max(1.0, (dx * dx + dy * dy) ** .5)
    ux, uy, head = dx / size, dy / size, 26.0
    neck = (b[0] - ux * head, b[1] - uy * head)
    page.poly([(a[0] - uy * width / 2, a[1] + ux * width / 2), (neck[0] - uy * width / 2, neck[1] + ux * width / 2),
               (neck[0] + uy * width / 2, neck[1] - ux * width / 2), (a[0] + uy * width / 2, a[1] - ux * width / 2)], color)
    page.poly([b, (neck[0] - uy * 20, neck[1] + ux * 20), (neck[0] + uy * 20, neck[1] - ux * 20)], color)


def hero_of(items: Items, title: str) -> int:
    """강조할 막대: 이름의 낱말이 제목에 가장 많이 나온 것. 같으면 원문에서 먼저 견준 것."""
    seen = set(re.findall(r"[0-9a-z가-힣][0-9a-z가-힣.]+", title.casefold()))
    return max(range(len(items)), key=lambda i: (sum(w in seen for w in items[i]["name"].casefold().split()), -i))


def rank(page: Page, story: Story, look: Look, spec: Mapping[str, Any], top: float, bottom: float) -> None:
    """막대의 높이는 0에서 시작하는 실제 값이고, 작은 값부터 늘어놓는다. 제목의 주인공만 진하게 칠한다."""
    given = spec["items"]
    hero = given[hero_of(given, f"{story.title} {story.name}")]
    bars, best = sorted(given, key=amount), max(map(amount, given))
    gap, lane = 10, (WIDE + 10) / len(bars)
    m, _ = fitted(story.word, "poster", min(330, WIDE * .46), 150)
    page.stamp(m, SIZE - M - m.width / S, top, look["pop"])
    put(page, spec["label"], M, top + 8, 44, look["ink"], width=WIDE - m.width / S - 30, least=30, rows=3)
    room = bottom - top - m.height / S - 16
    inside = room * amount(bars[0]) / best >= SHORT_BAR
    base = bottom if inside else bottom - 92
    room = room if inside else room - 92 - 84
    for i, bar in enumerate(bars):
        x, w, high = M + i * lane, lane - gap, max(5.0, room * amount(bar) / best)
        ink = on_pop(look) if bar is hero and inside else look["ink"]
        page.rect(x, base - high, w, high, look["pop"] if bar is hero else pale(look))
        value, _ = fitted(bar["value"], "poster", w - 20, 62)
        page.stamp(value, x + (w - value.width / S) / 2, base - high + 22 if inside else base - high - value.height / S - 14, ink)
        put(page, bar["name"], x + 4, bottom - 14 if inside else bottom, 38, ink, width=w - 8, least=26, rows=3 if inside else 2, align="center", bottom=True)


# ── 관계 ──────────────────────────────────────────────────

def _tile(page: Page, look: Look, name: str, x: float, y: float, w: float, h: float, *, strong: bool) -> None:
    ground, ink = (look["pop"], on_pop(look)) if strong else (pale(look, .24), look["ink"])
    page.rect(x, y, w, h, ground, 22)
    shape = icons.shape_for(name) if h >= 150 else None
    if shape:
        shape(page, x + w * .16, y + 24, w * .68, h - 118, ink, ground)
        put(page, name, x + 10, y + h - 74, 46, ink, width=w - 20, least=28, align="center")
        return
    _, _, used = put(Page(look["bg"]), name, x + 12, y, 54, ink, width=w - 24, least=28, rows=2, align="center")
    put(page, name, x + 12, y + (h - used) / 2, 54, ink, width=w - 24, least=28, rows=2, align="center")


def flow(page: Page, story: Story, look: Look, spec: Mapping[str, Any], top: float, bottom: float) -> None:
    """왼쪽으로 들어가 오른쪽으로 나온다."""
    split = top + (bottom - top) * .46
    LOW[story.event](page, story, look, top, split - 16)
    by = {s: [i["name"] for i in spec["items"] if i["state"] == s] for s in ("in", "via", "out")}
    columns = [c for c in (by["in"], by["via"], by["out"]) if c]
    gap = 74
    w, y, h = (WIDE - gap * (len(columns) - 1)) / len(columns), split + 12, bottom - split - 12
    for i, names in enumerate(columns):
        x, each = M + i * (w + gap), (h - 14 * (len(names) - 1)) / len(names)
        for k, name in enumerate(names):
            _tile(page, look, name, x, y + k * (each + 14), w, each, strong=i == len(columns) - 1)
        if i:
            _pointer(page, (x - gap + 10, y + h / 2), (x - 8, y + h / 2), look["ink"])


def _lock(page: Page, cx: float, y: float, size: float, color: Any, hole: Any, broken: bool) -> None:
    """자물쇠. broken 이면 고리가 열리고 몸통이 갈라진다."""
    body_w, body_h, top, ring = size, size * .74, y + size * .52, size * .34
    im = Image.new("L", (SIZE * S, SIZE * S), 0)
    d, lift = ImageDraw.Draw(im), size * .13 if broken else 0
    d.arc([(cx - ring) * S, (y - lift) * S, (cx + ring) * S, (y - lift + 2 * ring) * S], 180, 360, 255, round(size * .15 * S))
    for side, end in ((-1, top + 8), (1, y - lift + ring + (size * .12 if broken else size))):
        x0 = cx + side * ring - (0 if side < 0 else size * .15)
        d.rectangle([x0 * S, (y - lift + ring - 1) * S, (x0 + size * .15) * S, min(end, top + 8) * S], fill=255)
    d.rounded_rectangle([(cx - body_w / 2) * S, top * S, (cx + body_w / 2) * S, (top + body_h) * S], size * .1 * S, fill=255)
    page.im.paste(color, (0, 0), im)
    if not broken:
        icons.tick(page, cx, top + body_h / 2, size * .42, hole)
        return
    pts = [(cx + k * size, top - 6 + i * (body_h + 12) / 4) for i, k in enumerate((.06, -.10, .08, -.07, .05))]
    page.poly([(x - 8, yy) for x, yy in pts] + [(x + 8, yy) for x, yy in reversed(pts)], hole)


def split(page: Page, story: Story, look: Look, spec: Mapping[str, Any], top: float, bottom: float) -> None:
    """문제가 있는 쪽과 없는 쪽을 나란히 둔다. 보안 소식이면 자물쇠, 아니면 가위표와 체크."""
    line = top + (bottom - top) * .40
    LOW[story.event](page, story, look, top - 6, line)
    y, w = line + 16, SIZE / 2
    for i, item in enumerate(sorted(spec["items"], key=lambda one: one["state"] == "ok")):
        bad, x = item["state"] == "no", i * w
        ink, ground = (on_pop(look), look["pop"]) if bad else (look["ink"], pale(look, .22))
        page.rect(x, y, w, bottom - y, ground)
        size = min(170, (bottom - y - 170) / 1.26)
        if story.event == "crack":
            _lock(page, x + w / 2, y + 30, size, ink, ground, bad)
        else:
            (icons.cross if bad else icons.tick)(page, x + w / 2, y + 26 + size * .6, size, ink)
        put(page, item["name"], x + 14, bottom - 108, 46, ink, width=w - 28, align="center")
        put(page, item["note"], x + 14, bottom - 56, 38, ink, width=w - 28, align="center")


def code(page: Page, story: Story, look: Look, spec: Mapping[str, Any], top: float, bottom: float) -> None:
    """원문에 나온 코드와 값을 고정폭 글꼴 그대로. 실패는 빨강, 성공은 초록 바탕에 적는다."""
    items = spec["items"]
    line = top + (bottom - top) * (.56, .50, .42)[len(items) - 1]
    LOW[story.event](page, story, look, top, line - 14)
    y, h = line + 14, bottom - line - 14
    page.rect(M, y, SIZE, h, INK, 22)
    page.rect(SIZE - 30, y, 30, h, INK)
    each = (h - 32) / len(items)
    for i, item in enumerate(items):
        m, px = fitted(item["name"], "mono", WIDE - 40, min(44, each - 44))
        if px / S < 24:
            raise DoesNotFit(item["name"])
        middle = y + 16 + each * (i + .5)
        if item["state"]:
            page.rect(M + 14, middle - 33, m.width / S + 32, 66, RED if item["state"] == "no" else GREEN, 10)
        page.stamp(m, M + 30, middle - m.height / S / 2, PAPER if item["state"] else "#F6E9D8")


DRAW = {"number": number, "change": change, "rank": rank, "flow": flow, "split": split, "code": code}


def _tail(story: Story) -> str:
    """위에 이미 적은 이름으로 시작하면 짧은 제목에서 뺀다."""
    head, sep, rest = story.line.partition(",")
    same = head.replace(" ", "") == story.name.replace(" ", "")
    return rest.strip() if sep and same and len(rest.strip()) >= 6 else story.line


def draw(story: Story, spec: Mapping[str, Any]) -> Image.Image:
    look, line = event.look_of(story), _tail(story)
    page = Page(look["bg"])
    top, line_top = event.frame(Page(look["bg"]), story, look, line, largest=64, edge=36)
    DRAW[spec["kind"]](page, story, look, spec, top + (62 if story.config.get("clear", 0) >= 1 else 30), line_top - 26)
    event.frame(page, story, look, line, largest=64, edge=36)
    return page.finish()
