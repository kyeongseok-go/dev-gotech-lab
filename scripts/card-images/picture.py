"""그림 다듬기. 받은 원본 한 장에서 화면용(글자 없음)과 공유용 바탕을 만든다."""
from __future__ import annotations

import io
from pathlib import Path

from PIL import Image

WORK = 1200                # 다듬을 때 쓰는 크기
SITE_SIZE = 832            # 화면에서 가장 크게 416px, 두 배 화면까지
SHARE_SIZE = 800
MAX_BYTES = 120_000
TEXT_TOP = 0.71            # 공유용에서 물건이 끝나야 하는 높이(비율). 그 아래가 제목 자리
MARGIN = 1.10              # 화면용에서 물건 둘레에 두는 여백
MIN_CONTRAST = 4.5
WHITE, DARK = "#ffffff", "#15140f"
_PROBE = 100


def _luminance(rgb: tuple[int, ...]) -> float:
    def linear(c: float) -> float:
        c /= 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (linear(c) for c in rgb[:3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def _far(p: tuple[int, ...], q: tuple[int, ...]) -> bool:
    return max(abs(a - b) for a, b in zip(p, q)) > 46


def _ground(probe: Image.Image) -> tuple[int, ...]:
    """바탕색: 비워 둔 아래쪽 세 곳의 가운데 값."""
    spots = [probe.getpixel((x, _PROBE - 2)) for x in (3, _PROBE // 2, _PROBE - 4)]
    return tuple(sorted(s[i] for s in spots)[1] for i in range(3))


def _subject(im: Image.Image) -> tuple[tuple[int, ...], tuple[float, float, float, float]]:
    """바탕색과 물건이 차지한 범위(왼, 위, 오른, 아래. 0~1)."""
    probe = im.resize((_PROBE, _PROBE), Image.BOX)
    ground = _ground(probe)
    mask = [[_far(probe.getpixel((x, y)), ground) for x in range(_PROBE)] for y in range(_PROBE)]
    rows = [y for y in range(_PROBE) if sum(mask[y]) >= 3]
    cols = [x for x in range(_PROBE) if sum(row[x] for row in mask) >= 3]
    if not rows or not cols:
        return ground, (0.0, 0.0, 1.0, 1.0)
    return ground, (cols[0] / _PROBE, rows[0] / _PROBE, (cols[-1] + 1) / _PROBE, (rows[-1] + 1) / _PROBE)


def load(path: Path) -> Image.Image:
    im = Image.open(path).convert("RGB")
    if abs(im.width - im.height) > im.width * 0.02 or im.width < 800:
        raise ValueError(f"정사각 800px 이상이 아님: {im.width}x{im.height}")
    return im.resize((WORK, WORK), Image.LANCZOS)


def _axis(lo: float, hi: float, side: float) -> float:
    """자를 시작점. 물건을 가운데 두되, 가장자리에 닿아 잘린 물건은 그 가장자리에 붙인 채 둔다."""
    start = (lo + hi) / 2 - side / 2
    if lo <= 0.01:
        start = max(start, 0.0)
    if hi >= 0.99:
        start = min(start, 1.0 - side)
    return start


def site_square(im: Image.Image) -> Image.Image:
    """제목 자리로 비워 둔 아래쪽을 덜어 내고 물건을 가운데에 크게 둔다. 모자란 곳은 가장자리 색을 이어 채운다."""
    _, (left, top, right, bottom) = _subject(im)
    side = min(1.0, max((right - left) * MARGIN, (bottom - top) * MARGIN, 0.6))
    x0, y0 = (round(_axis(a, b, side) * WORK) for a, b in ((left, right), (top, bottom)))
    s = round(side * WORK)
    pad = [max(0, -x0), max(0, -y0), max(0, x0 + s - WORK), max(0, y0 + s - WORK)]
    page = Image.new("RGB", (WORK + pad[0] + pad[2], WORK + pad[1] + pad[3]))
    page.paste(im, (pad[0], pad[1]))
    if pad[1]:
        page.paste(im.crop((0, 0, WORK, 1)).resize((WORK, pad[1])), (pad[0], 0))
    if pad[3]:
        page.paste(im.crop((0, WORK - 1, WORK, WORK)).resize((WORK, pad[3])), (pad[0], pad[1] + WORK))
    if pad[0]:
        page.paste(page.crop((pad[0], 0, pad[0] + 1, page.height)).resize((pad[0], page.height)), (0, 0))
    if pad[2]:
        edge = pad[0] + WORK
        page.paste(page.crop((edge - 1, 0, edge, page.height)).resize((pad[2], page.height)), (edge, 0))
    return page.crop((x0 + pad[0], y0 + pad[1], x0 + pad[0] + s, y0 + pad[1] + s))


def share_ground(im: Image.Image) -> tuple[Image.Image, dict[str, object]]:
    """공유용 바탕과 제목 놓는 법. 물건이 제목 자리까지 내려왔으면 그림을 줄이거나 올린다."""
    ground, (left, _, right, bottom) = _subject(im)
    page, end = im, bottom
    if TEXT_TOP < bottom <= 0.95:
        touches = left <= 0.01 or right >= 0.99     # 화면 밖에서 들어온 물건은 줄이면 끊겨 보인다
        if not touches:
            w = int(WORK * TEXT_TOP / bottom)
            page = Image.new("RGB", (WORK, WORK), ground)
            page.paste(im.resize((w, w), Image.LANCZOS), ((WORK - w) // 2, 0))
        else:
            page = Image.new("RGB", (WORK, WORK), ground)
            page.paste(im, (0, -int((bottom - TEXT_TOP) * WORK)))
        end = TEXT_TOP
    strip = page.crop((0, int(0.74 * WORK), WORK, int(0.95 * WORK))).resize((24, 8), Image.BOX)
    lums = [_luminance(strip.getpixel((x, y))) for x in range(24) for y in range(8)]
    white, dark = 1.05 / (max(lums) + 0.05), (min(lums) + 0.05) / (_luminance((21, 20, 15)) + 0.05)
    band = "#%02x%02x%02x" % ground if max(white, dark) < MIN_CONTRAST else None
    if band:    # 대비가 모자라면 제목 뒤에 바탕색 띠를 깔고, 글자색도 그 색에 맞춘다
        lum = _luminance(ground)
        white, dark = 1.05 / (lum + 0.05), (lum + 0.05) / (_luminance((21, 20, 15)) + 0.05)
    return page, {"ink": WHITE if white >= dark else DARK, "band": band, "end": round(end, 2)}


def encode(im: Image.Image, size: int, fmt: str) -> bytes:
    """MAX_BYTES 안에 드는 가장 좋은 화질로 줄인다. 화질을 낮춰도 넘치면 크기를 줄인다."""
    size = min(size, im.width)      # 작은 그림을 늘리지 않는다
    options = {"method": 6} if fmt == "WEBP" else {"optimize": True, "progressive": True}
    for side in (size, size * 3 // 4, size // 2):
        small = im.convert("RGB").resize((side, side), Image.LANCZOS)
        for quality in range(86, 39, -6):
            buf = io.BytesIO()
            small.save(buf, fmt, quality=quality, **options)
            if buf.tell() <= MAX_BYTES:
                return buf.getvalue()
    raise ValueError(f"{fmt} 를 {MAX_BYTES // 1000}KB 아래로 줄이지 못함")


def fingerprint(im: Image.Image) -> int:
    """비슷한 그림을 찾는 256비트 지문(가로 이웃 밝기 차이). 색만 다른 그림은 같게 나온다."""
    g = im.convert("L").resize((17, 16), Image.LANCZOS)
    return sum(1 << (y * 16 + x) for y in range(16) for x in range(16) if g.getpixel((x, y)) > g.getpixel((x + 1, y)))
