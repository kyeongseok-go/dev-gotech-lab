"""지금 저장소에 들어 있는 카드 그림: 파일이 있고, 가볍고, 서로 다르고, 제목이 카드에서 벗어나지 않는다."""
from __future__ import annotations

from itertools import combinations

import pytest
from PIL import Image

import headline
import make
import picture

CARDS = [c for c in make.extract_existing(make.PAGE.read_text(encoding="utf-8")) if c.get("cover")]
DRAWN = [c for c in CARDS if c["cover"]["kind"] != "code"]
CODE_MAX_BYTES = 200_000          # 매일 붙는 코드 그림(PNG) 한 장의 상한
each_card = pytest.mark.parametrize("card", CARDS, ids=lambda c: str(c["id"]))


def local(url: str):
    return make.REPO_ROOT / "public" / url.lstrip("/")


def files_of(card) -> list[str]:
    """그 카드가 쓰는 그림 파일. 코드 그림은 화면과 공유가 파일 하나를 함께 쓴다."""
    return [card["image_url"], *([card["cover"]["share"]] if "share" in card["cover"] else [])]


def test_there_are_covers():
    assert CARDS


def test_every_card_has_a_picture():
    assert len(CARDS) == len(make.extract_existing(make.PAGE.read_text(encoding="utf-8")))


@each_card
def test_files_exist_square_and_light(card):
    formats = ("PNG",) if card["cover"]["kind"] == "code" else ("WEBP", "JPEG")
    limit = CODE_MAX_BYTES if card["cover"]["kind"] == "code" else picture.MAX_BYTES
    for url, fmt in zip(files_of(card), formats, strict=True):
        path = local(url)
        assert path.is_file(), url
        assert path.stat().st_size <= limit, url
        with Image.open(path) as im:
            assert im.format == fmt
            assert im.width == im.height == picture.SIZE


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
    urls = [u for c in CARDS for u in files_of(c)]
    assert len(urls) == len(set(urls))


def test_recent_pictures_do_not_look_alike():
    """코드 그림은 같은 회사의 비슷한 소식끼리 닮을 수 있어 여기서는 장면과 공식 그림만 본다."""
    marks = {c["id"]: picture.fingerprint(Image.open(local(c["image_url"]))) for c in DRAWN[: make.RECENT]}
    alike = [(a, b) for a, b in combinations(marks, 2) if (marks[a] ^ marks[b]).bit_count() < make.SIMILAR]
    assert alike == []


def test_no_leftover_files():
    used = {u.rsplit("/", 1)[1] for c in DRAWN for u in files_of(c)}
    assert {p.name for p in make.COVERS.iterdir()} == used
