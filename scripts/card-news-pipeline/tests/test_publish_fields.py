"""page.tsx 데이터 형식: 옛 카드는 한 글자도 바뀌지 않고, 새 필드는 있을 때만 붙는다."""
from __future__ import annotations

import importlib
import re
import stat
import sys
from pathlib import Path

import pytest

import auto_daily
import merge_and_publish
import publish

PAGE = publish.DEFAULT_TARGET
EXTRA = {
    "why": '긴 문서를 "나누지 않고" 넣는다.',
    "key_numbers": [{"value": "35%", "label": "빌드 시간 단축"}],
    "comparison": {"label": "문맥 길이", "items": [{"name": "새 모델", "value": "100만 토큰"}, {"name": "이전", "value": "40만 토큰"}]},
}


def block(text: str) -> str:
    return re.search(re.escape(publish.START_MARKER) + r"(.*?)" + re.escape(publish.END_MARKER), text, re.S).group(1)


def test_existing_cards_round_trip_byte_for_byte(tmp_path):
    original = PAGE.read_text(encoding="utf-8")
    target = tmp_path / "page.tsx"
    target.write_text(original, encoding="utf-8")
    entries = merge_and_publish.extract_existing(original)
    assert len(entries) >= 230  # 제목이 원문에 없던 초기 카드 28장을 뺀 뒤의 수
    publish.write_to_page_tsx(entries, target)
    assert target.read_text(encoding="utf-8") == original


def test_new_fields_survive_publish_and_next_day_rewrite(tmp_path):
    original = PAGE.read_text(encoding="utf-8")
    target = tmp_path / "page.tsx"
    target.write_text(original, encoding="utf-8")
    entries = merge_and_publish.extract_existing(original)
    new = {**entries[0], "id": 9999, "slug": "new-card", "created_at": "2999-01-01", **EXTRA}
    publish.write_to_page_tsx([new, *entries], target)
    first = target.read_text(encoding="utf-8")
    again = merge_and_publish.extract_existing(first)  # 다음 날 실행이 다시 읽고 쓴다
    assert {k: again[0][k] for k in EXTRA} == EXTRA
    publish.write_to_page_tsx(again, target)
    assert target.read_text(encoding="utf-8") == first
    assert max(int(m) for m in re.findall(r"id:\s*(\d+)", block(first))) == 9999


def test_render_skips_empty_new_fields():
    entry = {"id": 1, "slug": "a", "title": "t", "summary": "s", "category": "ai", "created_at": "2026-12-23"}
    assert publish.render_entries([entry]) == publish.render_entries(
        [{**entry, "why": "", "key_numbers": [], "comparison": None}])


def test_apply_caption_copies_new_fields_only_when_present():
    entry = {"id": 1, "title": "t", "summary": "s", "tags": [], "category": "ai"}
    assert auto_daily.apply_caption(entry, {"title": "t"}).keys() == entry.keys()
    out = auto_daily.apply_caption(entry, {"title": "제목", **EXTRA})
    assert {k: out[k] for k in EXTRA} == EXTRA


def test_braces_and_quotes_inside_text_do_not_break_next_day_read(tmp_path):
    target = tmp_path / "page.tsx"
    target.write_text(PAGE.read_text(encoding="utf-8"), encoding="utf-8")
    tricky = f'JSON 의 "{{" 하나와 C:\\new 경로, [1, ] 와 {{"a": 1, }} 그리고 {publish.END_MARKER} 를 다룬다.'
    entries = merge_and_publish.extract_existing(target.read_text(encoding="utf-8"))
    new = {**entries[0], "id": 9999, "slug": "tricky", "created_at": "2999-01-01", "summary": tricky, "why": tricky}
    publish.write_to_page_tsx([new, *entries], target)
    again = merge_and_publish.extract_existing(target.read_text(encoding="utf-8"))
    assert len(again) == len(entries) + 1
    assert again[0]["summary"] == again[0]["why"] == tricky
    before = target.read_text(encoding="utf-8")
    publish.write_to_page_tsx(again, target)
    assert target.read_text(encoding="utf-8") == before


# ── 대표 이미지 정보(cover) ───────────────────────────────

def test_cover_with_special_characters_survives_next_day_rewrite(tmp_path):
    target = tmp_path / "page.tsx"
    target.write_text(PAGE.read_text(encoding="utf-8"), encoding="utf-8")
    odd = f'"큰따옴표" \'작은\' \\1 C:\\new\n줄바꿈\t탭 id: 7, {{"a": [1, ]}} </script> ${{x}} `백틱` © 🙂 \u2028 {publish.END_MARKER}'
    cover = {
        "kind": "official", "share": "/card-news/covers/9999-ab.jpg", "head": [odd, "둘째 줄"], "alt": odd,
        "credit": {"text": odd, "license": "Apache-2.0", "url": "https://example.com/?a=1&b=\"2\""},
    }
    entries = merge_and_publish.extract_existing(target.read_text(encoding="utf-8"))
    publish.write_to_page_tsx([{**entries[0], "id": 9999, "slug": "odd", "created_at": "2999-01-01", "cover": cover}, *entries], target)
    first = target.read_text(encoding="utf-8")
    again = merge_and_publish.extract_existing(first)
    assert again[0]["cover"] == cover and again[1:] == entries
    publish.write_to_page_tsx(again, target)
    assert target.read_text(encoding="utf-8") == first


@pytest.fixture
def pipeline(monkeypatch):
    """그림 그리기는 빈 것으로 바꿔 run_backfill 의 자료 처리만 본다. 실제 그림은 test_cardart.py 에서 본다."""
    monkeypatch.delitem(sys.modules, "pipeline", raising=False)
    module = importlib.import_module("pipeline")
    monkeypatch.setattr(module, "render_entry_image", lambda e: (Path(f"{e['slug']}.png"), {"kind": "code", "alt": "그림"}))
    yield module
    sys.modules.pop("pipeline", None)


def test_new_card_gets_code_picture_and_its_description(pipeline):
    entry = {"id": 1, "slug": "a", "theme": "x", "cover": {"head": ["둘", "줄"]}}
    out = pipeline.run_backfill([dict(entry)])
    assert out[0]["image_url"] == "/card-news/a.png" and out[0]["cover"] == {"kind": "code", "alt": "그림"}


def test_picture_failure_still_publishes_the_card(pipeline, monkeypatch):
    def broken(_entry):
        raise OSError("글꼴 없음")

    monkeypatch.setattr(pipeline, "render_entry_image", broken)
    out = pipeline.run_backfill([{"id": 1, "slug": "a", "title": "t", "cover": {"head": ["둘", "줄"]}}])
    assert out[0]["image_url"] is None and "cover" not in out[0] and out[0]["title"] == "t"


def test_recomposing_replaces_the_new_cover(pipeline):
    entry = {"id": 1, "slug": "a", "theme": "x", "image_url": "/card-news/covers/1-a.webp", "cover": {"kind": "scene", "share": "/s.jpg"}}
    out = pipeline.run_backfill([dict(entry)], force_recompose=True)
    assert out[0]["image_url"] == "/card-news/a.png" and out[0]["cover"]["kind"] == "code" and "share" not in out[0]["cover"]


def test_plain_backfill_leaves_the_new_cover_alone(pipeline):
    entry = {"id": 1, "slug": "a", "theme": "x", "image_url": "/card-news/covers/1-a.webp", "cover": {"kind": "scene", "share": "/s.jpg"}}
    assert pipeline.run_backfill([dict(entry)]) == [entry]


# ── 쓰다가 멈춰도 페이지가 잘리지 않는다 ──────────────────

@pytest.mark.parametrize("stop_at", ["flush", "replace"])
def test_page_is_whole_when_writing_stops_halfway(tmp_path, monkeypatch, stop_at):
    original = PAGE.read_bytes()
    target = tmp_path / "page.tsx"
    target.write_bytes(original)
    entries = merge_and_publish.extract_existing(original.decode("utf-8"))

    def stop(*_args, **_kwargs):
        raise OSError("디스크가 가득 참")

    monkeypatch.setattr(publish.os, {"flush": "fsync", "replace": "replace"}[stop_at], stop)
    with pytest.raises(OSError):
        publish.write_to_page_tsx(entries[1:], target)
    assert target.read_bytes() == original
    assert [p.name for p in tmp_path.iterdir()] == ["page.tsx"]


def test_writing_keeps_bytes_permissions_and_links(tmp_path):
    original = PAGE.read_bytes()
    real, link = tmp_path / "real.tsx", tmp_path / "page.tsx"
    real.write_bytes(original)
    real.chmod(0o644)
    link.symlink_to(real)
    publish.write_to_page_tsx(merge_and_publish.extract_existing(original.decode("utf-8")), link)
    assert real.read_bytes() == original
    assert link.is_symlink() and stat.S_IMODE(real.stat().st_mode) == 0o644
