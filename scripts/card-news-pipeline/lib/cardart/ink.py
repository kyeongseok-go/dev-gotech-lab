"""그림판과 글자 놓기. 좌표는 800×800 기준으로 적고, 두 배로 그린 뒤 줄여 가장자리를 매끈하게 한다."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import NamedTuple, Sequence

from PIL import Image, ImageDraw, ImageFont, ImageOps

SIZE = 800
SCALE = 2
FONTS = Path(__file__).resolve().parents[2] / "assets" / "fonts"
WEIGHTS = {"black": "Pretendard-Black.otf", "bold": "Pretendard-Bold.otf"}
MIN_FONT = 16


class Box(NamedTuple):
    x: float
    y: float
    w: float
    h: float

    @property
    def right(self) -> float:
        return self.x + self.w

    @property
    def bottom(self) -> float:
        return self.y + self.h


@lru_cache(maxsize=256)
def font(weight: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / WEIGHTS[weight]), size)


def drawable(text: str) -> str:
    """글꼴에 없는 글자(이모지 등)는 네모로 찍히므로 뺀다."""
    face = font("bold", 40)
    blank = bytes(face.getmask("\U0010fffd"))
    return "".join(ch for ch in text if ch.isspace() or bytes(face.getmask(ch)) != blank).strip()


def _wrap(words: Sequence[str], face: ImageFont.FreeTypeFont, width: float) -> list[str] | None:
    """낱말 단위로 줄을 나눈다. 한 낱말이 폭을 넘으면 None."""
    lines, line = [], ""
    for word in words:
        if face.getlength(word) > width:
            return None
        joined = f"{line} {word}".strip()
        if line and face.getlength(joined) > width:
            lines.append(line)
            line = word
        else:
            line = joined
    return [*lines, line] if line else lines


def _balanced(words: Sequence[str], face: ImageFont.FreeTypeFont, width: float) -> list[str] | None:
    """줄 수를 늘리지 않는 가장 좁은 폭으로 다시 나눠 마지막 줄에 한 낱말만 남지 않게 한다."""
    best = _wrap(words, face, width)
    if not best or len(best) == 1:
        return best
    low, high = width / 2, width
    for _ in range(8):
        middle = (low + high) / 2
        tried = _wrap(words, face, middle)
        if tried and len(tried) <= len(best):
            best, high = tried, middle
        else:
            low = middle
    return best


def fit(lines: Sequence[str], weight: str, box: Box, *, largest: int, leading: float = 1.16, wrap: bool = True) -> tuple[int, list[str]]:
    """상자에 들어가는 가장 큰 글자 크기와 줄. 여러 줄을 받으면 줄마다 따로 나눈다."""
    for size in range(largest, MIN_FONT - 1, -2):
        face = font(weight, size)
        out: list[str] = []
        for line in lines:
            part = _balanced(line.split(), face, box.w) if wrap else ([line] if face.getlength(line) <= box.w else None)
            if part is None:
                break
            out += part
        else:
            if len(out) * size * leading <= box.h + size * (leading - 1):
                return size, out
    return MIN_FONT, [line for line in lines]


class Page:
    """한 장의 그림판."""

    def __init__(self, color: str | None, width: float = SIZE, height: float = SIZE) -> None:
        self.im = Image.new("RGBA", (round(width * SCALE), round(height * SCALE)), color or (0, 0, 0, 0))
        self.draw = ImageDraw.Draw(self.im)

    @staticmethod
    def _px(points: Sequence[float]) -> list[float]:
        return [p * SCALE for p in points]

    def rect(self, box: Box, fill: str | None = None, *, line: str | None = None, width: float = 0, radius: float = 0) -> None:
        self.draw.rounded_rectangle(self._px((box.x, box.y, box.right, box.bottom)), radius * SCALE, fill, line, round(width * SCALE))

    def circle(self, cx: float, cy: float, r: float, fill: str | None = None, *, line: str | None = None, width: float = 0) -> None:
        self.draw.ellipse(self._px((cx - r, cy - r, cx + r, cy + r)), fill, line, round(width * SCALE))

    def poly(self, points: Sequence[tuple[float, float]], fill: str, *, line: str | None = None, width: float = 0) -> None:
        px = [(x * SCALE, y * SCALE) for x, y in points]
        self.draw.polygon(px, fill)
        if line:
            self.path([*points, points[0], points[1]], line, width)

    def path(self, points: Sequence[tuple[float, float]], color: str, width: float) -> None:
        """둥근 이음과 끝을 가진 굵은 선."""
        self.draw.line([(x * SCALE, y * SCALE) for x, y in points], color, round(width * SCALE), joint="curve")
        for x, y in (points[0], points[-1]):
            self.circle(x, y, width / 2, color)

    def arc(self, cx: float, cy: float, r: float, start: float, end: float, color: str, width: float) -> None:
        self.draw.arc(self._px((cx - r, cy - r, cx + r, cy + r)), start, end, color, round(width * SCALE))

    def text(self, lines: Sequence[str], box: Box, color: str, *, weight: str = "bold", largest: int = 72, leading: float = 1.16,
             align: str = "left", valign: str = "top", wrap: bool = True) -> Box:
        """상자에 맞춰 글을 놓고 실제로 차지한 자리를 돌려준다."""
        lines = [t for t in (drawable(line) for line in lines) if t]
        if not lines:
            return Box(box.x, box.y, 0, 0)
        size, out = fit(lines, weight, box, largest=largest, leading=leading, wrap=wrap)
        face, step = font(weight, size * SCALE), size * leading
        used = step * len(out) - size * (leading - 1)
        top = box.y + {"top": 0, "middle": (box.h - used) / 2, "bottom": box.h - used}[valign]
        widest = 0.0
        for i, line in enumerate(out):
            w = face.getlength(line) / SCALE
            x = box.x + {"left": 0, "center": (box.w - w) / 2, "right": box.w - w}[align]
            self.draw.text((x * SCALE, (top + i * step + size * 0.5) * SCALE), line, color, face, anchor="lm")
            widest = max(widest, w)
        return Box(box.x, top, widest, used)

    def giant(self, text: str, box: Box, color: str, *, align: str = "left", valign: str = "bottom") -> Box:
        """글자의 실제 잉크를 상자에 꽉 채운다. 큰 숫자에 쓴다."""
        probe = font("black", 400)
        l, t, r, b = probe.getbbox(text)
        size = min(box.w / (r - l), box.h / (b - t)) * 400
        face = font("black", max(8, round(size * SCALE)))
        l, t, r, b = (v / SCALE for v in face.getbbox(text))
        w, h = r - l, b - t
        x = box.x + {"left": 0, "center": (box.w - w) / 2, "right": box.w - w}[align]
        y = box.y + {"top": 0, "middle": (box.h - h) / 2, "bottom": box.h - h}[valign]
        self.draw.text(((x - l) * SCALE, (y - t) * SCALE), text, color, face)
        return Box(x, y, w, h)

    def paste(self, image: Image.Image, box: Box, *, align: str = "left", valign: str = "top") -> Box:
        """비율을 지켜 상자에 맞춘다(찌그러뜨리지 않는다)."""
        ratio = min(box.w / image.width, box.h / image.height)
        w, h = image.width * ratio, image.height * ratio
        x = box.x + {"left": 0, "center": (box.w - w) / 2, "right": box.w - w}[align]
        y = box.y + {"top": 0, "middle": (box.h - h) / 2, "bottom": box.h - h}[valign]
        small = image.convert("RGBA").resize((max(1, round(w * SCALE)), max(1, round(h * SCALE))), Image.LANCZOS)
        self.im.alpha_composite(small, (round(x * SCALE), round(y * SCALE)))
        return Box(x, y, w, h)

    def cover(self, image: Image.Image, box: Box) -> None:
        """그림으로 상자를 빈틈없이 채운다. 넘치는 쪽은 가운데를 남기고 자른다."""
        w, h = round(box.w * SCALE), round(box.h * SCALE)
        self.im.paste(ImageOps.fit(image.convert("RGB"), (w, h), Image.LANCZOS), (round(box.x * SCALE), round(box.y * SCALE)))

    def stick(self, other: "Page", cx: float, cy: float, angle: float = 0) -> None:
        """다른 그림판을 기울여 붙인다. 화면 밖으로 나간 부분은 잘린다."""
        turned = other.im.rotate(angle, Image.BICUBIC, expand=True)
        layer = Image.new("RGBA", self.im.size, (0, 0, 0, 0))
        layer.paste(turned, (round(cx * SCALE - turned.width / 2), round(cy * SCALE - turned.height / 2)))
        self.im.alpha_composite(layer)
        self.draw = ImageDraw.Draw(self.im)

    def finish(self) -> Image.Image:
        return self.im.convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)
