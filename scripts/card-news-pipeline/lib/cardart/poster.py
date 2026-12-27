"""A와 A+의 그림판. 좌표는 800×800으로 적고 두 배로 그린 뒤 줄인다. Pillow 만 쓰므로 GitHub Actions 에서 그대로 돈다."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SIZE, S = 800, 2
FONTS = Path(__file__).resolve().parents[2] / "assets" / "fonts"
FILES = {"poster": "BlackHanSans-Regular.ttf", "black": "Pretendard-Black.otf", "mono": "IBMPlexMono-SemiBold.ttf"}


@lru_cache(maxsize=512)
def font(face: str, px: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / FILES[face]), max(4, px))


@lru_cache(maxsize=4096)
def _has(face: str, ch: str) -> bool:
    f = font(face, 40)
    return ch.isspace() or bytes(f.getmask(ch)) != bytes(f.getmask("\U0010fffd"))


def safe(text: str, face: str) -> tuple[str, str]:
    """포스터 글꼴에 없는 글자가 있으면 통째로 Pretendard로 바꾼다. 거기에도 없으면(이모지) 뺀다."""
    if face == "poster" and not all(_has(face, c) for c in text):
        face = "black"
    return "".join(c for c in text if _has(face, c)), face


def advance(text: str, face: str, px: float, track: float = -0.02) -> float:
    return font(face, round(px)).getlength(text) + track * px * max(0, len(text) - 1)


def word(text: str, face: str, px: float, track: float = -0.02, stroke: float = 0) -> Image.Image:
    """글자 모양만 담은 흑백 그림. 잉크에 딱 맞게 자른다. 크기는 실제 픽셀(두 배)이다."""
    text, face = safe(text, face)
    f, pad = font(face, round(px)), round(px * 0.6 + stroke * 2)
    im = Image.new("L", (round(advance(text, face, px, track)) + pad * 2, round(px * 1.5) + pad * 2), 0)
    d, x = ImageDraw.Draw(im), float(pad)
    for ch in text:
        d.text((x, pad + px), ch, 255, f, anchor="ls", stroke_width=round(stroke))
        x += f.getlength(ch) + track * px
    return im.crop(im.getbbox() or (0, 0, 1, 1))


def fitted(text: str, face: str, w: float, h: float, track: float = -0.02) -> tuple[Image.Image, float]:
    """폭 w, 높이 h(800 기준) 안에 꽉 차는 글자와 그 글자 크기."""
    probe = word(text, face, 400, track)
    px = min(w * S / probe.width, h * S / probe.height) * 400
    return word(text, face, px, track), px


def lines(text: str, face: str, px: float, width: float, track: float = -0.02) -> list[str]:
    """낱말 단위로 나누고, 줄 수가 같으면 가장 고르게 나눈다. 한 낱말이 폭을 넘으면 빈 목록."""
    words = text.split()

    def wrap(limit: float) -> list[str]:
        out, line = [], ""
        for w in words:
            if advance(w, face, px, track) > limit:
                return []
            joined = f"{line} {w}".strip()
            if line and advance(joined, face, px, track) > limit:
                out.append(line)
                line = w
            else:
                line = joined
        return out + [line] if line else out

    best = wrap(width)
    for part in range(95, 50, -5):
        tried = wrap(width * part / 100)
        if not tried or len(tried) > len(best):
            break
        best = tried
    return best


class Page:
    def __init__(self, color: str) -> None:
        self.im = Image.new("RGB", (SIZE * S, SIZE * S), color)

    @property
    def pen(self) -> ImageDraw.ImageDraw:
        return ImageDraw.Draw(self.im)

    def stamp(self, mask: Image.Image, x: float, y: float, color) -> None:
        """흑백 모양을 색으로 찍는다. x, y 는 왼쪽 위(800 기준)."""
        self.im.paste(color, (round(x * S), round(y * S)), mask)

    def rect(self, x, y, w, h, color, r=0, line=None, width=0) -> None:
        self.pen.rounded_rectangle([x * S, y * S, (x + w) * S, (y + h) * S], r * S, color, line, round(width * S))

    def poly(self, points, color) -> None:
        self.pen.polygon([(x * S, y * S) for x, y in points], color)

    def text(self, text: str, x: float, y: float, px: float, color, *, face="black", width=9999, rows=2, least=30, lead=1.14,
             track=-0.03, align="left", bottom=False) -> tuple[float, float, float]:
        """줄을 나눠 놓는다. 넘치면 글자를 줄이고, least 까지 줄여도 넘치면 끝을 …로 자른다. (폭, 위, 높이)를 돌려준다."""
        text, face = safe(text, face)
        while True:
            out = lines(text, face, px, width, track)
            if out and len(out) <= rows:
                break
            if px <= least:
                out = _cut(text, face, px, width, rows, track)
                break
            px -= 2
        step, high = px * lead, px * lead * (len(out) - 1) + px
        top = y - high if bottom else y
        widest, f = 0.0, font(face, round(px * S))
        for i, row in enumerate(out):
            w = advance(row, face, px * S, track) / S
            cx = {"left": x, "center": x + (width - w) / 2, "right": x + width - w}[align]
            for ch in row:
                self.pen.text((cx * S, (top + i * step + px * 0.86) * S), ch, color, f, anchor="ls")
                cx += f.getlength(ch) / S + track * px
            widest = max(widest, w)
        return widest, top, high

    def logo(self, image: Image.Image, x: float, y: float, h: float, most: float = 9999) -> tuple[float, float]:
        """로고는 비율과 색을 그대로 둔다."""
        ratio = min(h / image.height, most / image.width)
        w, h = image.width * ratio, image.height * ratio
        small = image.resize((round(w * S), round(h * S)), Image.LANCZOS)
        self.im.paste(small, (round(x * S), round(y * S)), small)
        return w, h

    def finish(self) -> Image.Image:
        return self.im.resize((SIZE, SIZE), Image.LANCZOS)


def _cut(text, face, px, width, rows, track) -> list[str]:
    words, out = text.split(), []
    while words and len(out) < rows:
        row = words.pop(0)
        while words and advance(f"{row} {words[0]}", face, px, track) <= width:
            row = f"{row} {words.pop(0)}"
        out.append(row)
    if words:
        out[-1] += "…"
    for i, row in enumerate(out):
        while len(row) > 2 and advance(row, face, px, track) > width:
            row = row.rstrip("…")[:-1] + "…"
        out[i] = row
    return out


def rgb(color: str) -> tuple[int, int, int]:
    return tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))


def mix(a: str, b: str, t: float) -> tuple[int, int, int]:
    return tuple(round(p + (q - p) * t) for p, q in zip(rgb(a), rgb(b)))


def light(color: str) -> float:
    r, g, b = (v / 255 for v in rgb(color))
    r, g, b = (v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in (r, g, b))
    return .2126 * r + .7152 * g + .0722 * b


def contrast(a: str, b: str) -> float:
    hi, lo = sorted((light(a), light(b)), reverse=True)
    return (hi + .05) / (lo + .05)
