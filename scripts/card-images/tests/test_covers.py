"""지금 저장소에 들어 있는 카드 그림: 파일이 있고, 가볍고, 서로 다르고, 제목이 카드에서 벗어나지 않는다."""
from __future__ import annotations

from itertools import combinations

import pytest
from PIL import Image

import headline
import make
import picture

CARDS = [c for c in make.extract_existing(make.PAGE.read_text(encoding="utf-8")) if c.get("cover")]
DRAWN = [c for c in CARDS if c["cover"]["kind"] != "basic"]
each_card = pytest.mark.parametrize("card", CARDS, ids=lambda c: str(c["id"]))


def local(url: str):
    return make.REPO_ROOT / "public" / url.lstrip("/")


def test_there_are_covers():
    assert CARDS


@each_card
def test_files_exist_square_and_light(card):
    for url, fmt, smallest in ((card["image_url"], "WEBP", 700), (card["cover"]["share"], "JPEG", picture.SHARE_SIZE)):
        path = local(url)
        assert path.is_file(), url
        assert path.stat().st_size <= picture.MAX_BYTES, url
        with Image.open(path) as im:
            assert im.format == fmt
            assert im.width == im.height >= smallest


@each_card
def test_headline_stays_inside_the_card(card):
    if card["cover"].get("head"):
        assert headline.problems(card["cover"]["head"], card) == []


@each_card
def test_official_picture_names_its_source(card):
    credit = card["cover"].get("credit") or {}
    assert (card["cover"]["kind"] == "official") == bool(credit)
    if credit:
        assert credit["text"] and credit["license"] and credit["url"].startswith("https://")


def test_no_two_cards_share_a_file():
    urls = [u for c in CARDS for u in (c["image_url"], c["cover"]["share"])]
    assert len(urls) == len(set(urls))


def test_recent_pictures_do_not_look_alike():
    """기본 모양은 도형이 열 가지 남짓이라 겹칠 수 있다. 다음 실행에서 새 그림으로 바뀌므로 여기서는 뺀다."""
    marks = {c["id"]: picture.fingerprint(Image.open(local(c["image_url"]))) for c in DRAWN[: make.RECENT]}
    alike = [(a, b) for a, b in combinations(marks, 2) if (marks[a] ^ marks[b]).bit_count() < make.SIMILAR]
    assert alike == []


def test_no_leftover_files():
    used = {u.rsplit("/", 1)[1] for c in CARDS for u in (c["image_url"], c["cover"]["share"])}
    assert {p.name for p in make.COVERS.iterdir()} == used
