"""카드 대표 그림. A+(큰 말 + 원문의 숫자와 관계)를 먼저 그리고, 그릴 수 없으면 더 단순한 그림, 끝으로 A(큰 말 + 이름이나 공식 로고)를 그린다."""
from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Mapping

from PIL import Image, PngImagePlugin

from figure import plan as planning
from figure import spec as specs

from . import cast, event, figures, render, story
from .poster import Page

PLAN_KEY = "card-figure"    # PNG 안에 명세를 적어 두는 칸. 매일 워크플로는 page.tsx 와 PNG 만 커밋한다


@dataclass(frozen=True)
class Made:
    image: Image.Image
    kind: str                   # figure/spec.py 의 종류 또는 "A"
    alt: str
    cover: dict[str, Any]
    plan: dict[str, Any]        # 실제로 쓴 것만
    notes: list[str] = field(default_factory=list)


def _alt(told: story.Story, has_logo: bool, spec: Mapping[str, Any] | None) -> str:
    """보이는 것만 적는다."""
    shown = re.sub(r"\(문제 (?:있음|없음)\)", "", planning.claim(spec)) if spec else f"큰 글자 '{told.word}'"
    return f"{told.name} {'로고' if has_logo else '이름'}, {shown}, {told.line}"


def _cover(card: Mapping[str, Any], told: story.Story, has_logo: bool, alt: str) -> dict[str, Any]:
    """카드 자료의 cover 값(src/lib/card-news.ts 의 CoverImage)."""
    head = (card.get("cover") or {}).get("head")
    note: dict[str, Any] = {"kind": "code", "alt": alt, **({"head": list(head)} if head else {})}
    if has_logo:
        credit = told.config.get("credit")
        note["logo"] = {"name": told.name, "owner": told.config.get("owner", told.name), **({"credit": credit} if credit else {})}
    return note


def _first_that_fits(told: story.Story, plan: Mapping[str, Any], notes: list[str]) -> tuple[Image.Image, Mapping[str, Any] | None]:
    for spec in plan.get("figures") or []:
        try:
            return figures.draw(told, spec), spec
        except figures.DoesNotFit as e:
            notes.append(f"{spec['kind']} 못 그림: 글자가 자리를 넘친다({e})")
        except Exception as e:  # noqa: BLE001  (까닭을 남기고 더 단순한 그림으로 내려간다)
            notes.append(f"그림 하나를 못 그림: {type(e).__name__}: {e}")
    return event.draw(told), None


def _with_cast(image: Image.Image, card: Mapping[str, Any], told: story.Story, look: Mapping[str, Any], wanted: bool | None, notes: list[str]) -> Image.Image:
    """켜 둔 때만 캐릭터를 넣는다. 잘못돼도 그림은 캐릭터 없이 나간다."""
    try:
        if not (cast.enabled() if wanted is None else wanted):
            return image
        right, _ = event.name_plate(Page(look["bg"]), told, look)
        image, why = cast.add(image, card, right)
    except Exception as e:  # noqa: BLE001
        why = f"{type(e).__name__}: {e}"
    notes += [f"캐릭터 없이 그림: {why}"] if why else []
    return image


def make(card: Mapping[str, Any], plan: Mapping[str, Any] | None, *, characters: bool | None = None) -> Made:
    """characters 를 주지 않으면 config/cardart.yaml 을 따른다."""
    plan, notes = plan or {}, []
    told = story.read(card, word=str(plan.get("word") or ""), motion=plan.get("motion") or None)
    image, spec = _first_that_fits(told, plan, notes)
    look = event.look_of(told)
    has_logo = event.logo_of(told, look) is not None
    image = _with_cast(image, card, told, look, characters, notes)
    alt = _alt(told, has_logo, spec)
    used = {"word": plan.get("word") or "", "motion": plan.get("motion") or "", "figures": [dict(spec)] if spec else []}
    return Made(image, spec["kind"] if spec else "A", alt, _cover(card, told, has_logo, alt), used, notes)


def png(made: Made) -> bytes:
    note = PngImagePlugin.PngInfo()
    note.add_text(PLAN_KEY, json.dumps(made.plan, separators=(",", ":")))
    return render.png(made.image, note)


def read_plan(path: Path) -> dict[str, Any] | None:
    """그림 파일에 적어 둔 명세. 예전 그림이거나 읽을 수 없으면 None."""
    try:
        with Image.open(path) as im:
            found = json.loads(im.info[PLAN_KEY])
    except (OSError, KeyError, ValueError):
        return None
    return found if isinstance(found, dict) else None


def _said(figure: Mapping[str, Any]) -> str:
    """다시 대조할 때 원문 대신 쓰는 글. 근거 구절과, 그릴 때 원문에서 찾은 영문 이름표·명령을 함께 둔다."""
    items = figure.get("items") or []
    label = str(figure.get("label") or "")
    lines = [str(i.get("name", "")) for i in items if str(i.get("name", "")).isascii()]
    return "\n".join([*lines, *(f"{label}. {i.get('evidence', '')}" for i in items)] if label else [*lines, *(str(i.get("evidence", "")) for i in items)])


def kept_plan(card: Mapping[str, Any], path: Path) -> dict[str, Any] | None:
    """카드 글을 고친 뒤 다시 그릴 때 쓸 명세. 고친 글과 어긋난 말은 뺀다(원문 대신 적어 둔 근거 구절과 견준다)."""
    plan = read_plan(path)
    if not plan:
        return None
    text, kept = specs.card_text(card), []
    for figure in plan.get("figures") or []:
        said = _said(figure)
        if why := specs.errors(figure, said, text):
            print(f"[figure] {path.name}: 적어 둔 {figure.get('kind')} 그림을 뺌: {'; '.join(why)}", file=sys.stderr)
        else:
            kept.append(figure)
    word = str(plan.get("word") or "")
    if word and (why := specs.word_errors(word, text)):
        print(f"[figure] {path.name}: {'; '.join(why)}", file=sys.stderr)
        word = ""
    return {**plan, "figures": kept, "word": word}
