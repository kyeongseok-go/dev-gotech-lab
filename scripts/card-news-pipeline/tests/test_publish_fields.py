"""page.tsx 데이터 형식: 옛 카드는 한 글자도 바뀌지 않고, 새 필드는 있을 때만 붙는다."""
from __future__ import annotations

import re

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
    assert len(entries) >= 255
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
    assert auto_daily.apply_caption(entry, {"title": "제목"}).keys() == entry.keys()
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
