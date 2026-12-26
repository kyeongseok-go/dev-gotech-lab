"""카드 한 장의 그림을 만든다. 같은 카드는 언제 어디서 만들어도 같은 그림이 나온다."""
from __future__ import annotations

import io
import re
from typing import Any, Mapping

from PIL import Image, ImageChops, PngImagePlugin

from . import layouts, logos, news, subject
from .ink import SIZE, Page

COLORS = 256               # PNG 를 가볍게 하려고 줄이는 색 수
COLOR_DRIFT = 10           # 줄인 뒤 어느 점이라도 이보다 달라지면 줄이지 않는다(로고 색이 바뀌면 안 된다)


def _same(a: str, b: str) -> bool:
    def key(text: str) -> str:
        return re.sub(r"[^0-9a-z가-힣]", "", text.casefold())
    return bool(key(a)) and key(a) in key(b)


def _short_head(info: news.News, name: str, big_shown: bool) -> tuple[str, ...]:
    """이름이나 (따로 크게 적는) 숫자를 그대로 되풀이하는 줄은 뺀다."""
    shown = f"{name} {info.big_label} {info.big}" if big_shown else name
    kept = tuple(line for line in info.head if not _same(line, shown))
    return kept or (() if big_shown and info.big else info.head)


def scene_of(card: Mapping[str, Any], with_picture: bool = False) -> layouts.Scene:
    who = subject.find(card)
    info = news.read(card, who.name)
    turn = int(card.get("id") or 0)
    look = who.looks[turn % len(who.looks)]
    info = news.News(info.kind, info.glyph, _short_head(info, who.name, not with_picture), info.big, info.big_label)
    logo = logos.load(who.config, look.get("logo")) if who.use != "text" else None
    return layouts.Scene(who.name, logo, who.use, look["bg"], look["ink"], look["pop"], look.get("plate"), float(who.config.get("clear", layouts.LOGO_CLEAR)), info,
                         subject.source_name(card.get("external_link")), turn)


def draw(card: Mapping[str, Any], picture: Image.Image | None = None) -> tuple[Image.Image, layouts.Scene]:
    """picture 가 있으면(장면 그림, 공식 화면) 그 그림을 살린 구도로, 없으면 소식 종류에 맞는 구도로 그린다."""
    scene = scene_of(card, picture is not None)
    page = Page(scene.bg)
    if picture:
        layouts.over_picture(page, scene, picture)
    else:
        layouts.LAYOUTS[scene.news.kind](page, scene)
    return page.finish(), scene


def png(image: Image.Image, note: PngImagePlugin.PngInfo | None = None) -> bytes:
    """note 는 파일 안에 함께 적어 둘 글."""
    buf = io.BytesIO()
    fewer = image.quantize(COLORS, method=Image.MEDIANCUT, dither=Image.Dither.NONE)
    drift = max(high for _, high in ImageChops.difference(image, fewer.convert("RGB")).getextrema())
    if drift <= COLOR_DRIFT:
        image = fewer
    image.save(buf, "PNG", optimize=True, pnginfo=note)
    return buf.getvalue()


def alt_text(scene: layouts.Scene) -> str:
    """그림 설명. 화면에 보이는 것만 적는다."""
    name = scene.name.replace("\n", ", ")
    label, big = scene.news.big_label, scene.news.big
    big = label if big in label else f"{label} {big}".strip()
    parts = [f"{name} {'로고' if scene.logo else '이름'}", big, " ".join(scene.lines)]
    return ", ".join(p for p in parts if p)


def cover_of(card: Mapping[str, Any], scene: layouts.Scene, kind: str = "code") -> dict[str, Any]:
    """카드 자료의 cover 값(src/lib/card-news.ts 의 CoverImage). 로고를 썼으면 누구의 상표인지 함께 남긴다."""
    head = (card.get("cover") or {}).get("head")
    note: dict[str, Any] = {"kind": kind, "alt": alt_text(scene)}
    if head:
        note["head"] = list(head)
    if scene.logo:
        config = subject.find(card).config
        note["logo"] = {"name": scene.name, "owner": config.get("owner", scene.name)}
        if config.get("credit"):
            note["logo"]["credit"] = config["credit"]
    return note


__all__ = ["SIZE", "alt_text", "cover_of", "draw", "png", "scene_of"]
