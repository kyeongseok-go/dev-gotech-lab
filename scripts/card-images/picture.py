"""그림 다듬기. 받은 원본에서 쓸 부분을 고르고, 완성한 그림을 가벼운 파일로 만든다."""
from __future__ import annotations

import io
from pathlib import Path

from PIL import Image

WORK = 1200                # 다듬을 때 쓰는 크기
SIZE = 800
MAX_BYTES = 120_000
AREA = 0.71                # 물건이 끝나야 하는 높이(비율)
_PROBE = 100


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


def scene_area(im: Image.Image) -> Image.Image:
    """물건이 있는 위쪽만 남긴 가로로 긴 그림. 아래쪽 빈 바탕은 이름과 제목이 놓일 띠가 덮는다."""
    ground, (left, _, right, bottom) = _subject(im)
    page = im
    if AREA < bottom <= 0.95:                       # 물건이 아래까지 내려왔으면 줄이거나 올린다
        touches = left <= 0.01 or right >= 0.99     # 화면 밖에서 들어온 물건은 줄이면 끊겨 보인다
        page = Image.new("RGB", (WORK, WORK), ground)
        if touches:
            page.paste(im, (0, -int((bottom - AREA) * WORK)))
        else:
            w = int(WORK * AREA / bottom)
            page.paste(im.resize((w, w), Image.LANCZOS), ((WORK - w) // 2, 0))
    return page.crop((0, 0, WORK, int((AREA + 0.03) * WORK)))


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
