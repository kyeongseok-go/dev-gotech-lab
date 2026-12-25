"""한국어 요점(points): 원문과 대조해 통과한 것만 싣고, 모자라면 요점 없이 게시하며 이유를 남긴다."""
from __future__ import annotations

import pytest

import auto_daily
import merge_and_publish
import publish
from caption import checks, flow, prompts
from caption.config import DEFAULTS
from caption.source_text import CaptionItem
from test_flow import FakeClient, html_fetcher, item

LIMITS = DEFAULTS["limits"]
POINTS = [
    {"text": "Acme가 만든 Widget 2는 AI 에이전트를 짜는 개발자용 도구다.",
     "evidence": "Acme today announced Widget 2, a developer toolkit for building AI agents."},
    {"text": "이전 버전과 견주면 빌드에 걸리는 시간이 35% 짧다.", "evidence": "cuts build times by 35%"},
    {"text": "Python과 TypeScript에서 지금 바로 쓸 수 있다.", "evidence": "available now for Python and TypeScript"},
    {"text": "첫 주에 개발자 10만 명이 가입했다.", "evidence": "100,000 developers signed up in the first week"},
]


@pytest.fixture(autouse=True)
def short_body_ok(cfg):
    cfg["fetch"]["min_body_chars"] = 50


@pytest.fixture
def pointed(card):
    return {**card, "points": [dict(p) for p in POINTS]}


def run(cfg, card, source, verdicts=None):
    return flow.run_caption(item(), cfg, FakeClient(card, verdicts or {}), html_fetcher(source))[0]


def test_good_points_pass_and_reach_the_entry(cfg, pointed, source):
    result = run(cfg, pointed, source)
    assert result["recommendation"] == flow.REC_APPROVE
    assert result["proposed_entry_patch"]["points"] == [p["text"] for p in POINTS]


@pytest.mark.parametrize("patch, rule", [
    ({"text": "빌드 시간이 80% 짧다."}, checks.RULE_NUMBERS),
    ({"evidence": "never written there"}, checks.RULE_EVIDENCE),
    ({"text": "역대급 도구다."}, checks.RULE_HYPE),
    ({"text": "가" * (LIMITS["point_max"] + 1)}, checks.RULE_LENGTH),
])
def test_bad_point_is_caught_and_only_that_point_is_dropped(cfg, pointed, source, patch, rule):
    pointed["points"][1].update(patch)
    found = checks.run_checks(pointed, source, LIMITS)["violations"]
    assert rule in {v["rule"] for v in found} and all(v["field"].startswith("points[1]") for v in found)
    cfg["max_repairs"] = 0
    result = run(cfg, pointed, source)
    assert result["recommendation"] == flow.REC_APPROVE
    assert len(result["proposed_entry_patch"]["points"]) == 3


def test_too_few_points_left_publishes_without_points_and_records_why(cfg, pointed, source):
    verdicts = {"points[0]": prompts.VERDICT_WRONG, "points[2]": prompts.VERDICT_UNKNOWN}
    result = run(cfg, pointed, source, verdicts)
    assert result["recommendation"] == flow.REC_APPROVE
    assert "points" not in result["proposed_entry_patch"]
    assert any(d["field"] == "points" for d in result["dropped_fields"])


def test_card_without_points_still_publishes(cfg, card, source):
    result = run(cfg, card, source)
    assert result["recommendation"] == flow.REC_APPROVE and "points" not in result["proposed_entry_patch"]


def test_points_are_not_written_from_a_feed_summary(cfg, pointed, source):
    """본문을 읽지 못하고 RSS 요약만 있을 때는 요점을 싣지 않는다."""
    short = CaptionItem(title="Acme launches Widget 2", url="https://acme.dev/w2", summary=source, origin="rss", item_id="w2")

    def blocked(*_args):
        raise TimeoutError("막힘")

    result = flow.run_caption(short, cfg, FakeClient(pointed, {}), blocked)[0]
    assert result["source"]["confidence"] == "low"
    assert "points" not in result["proposed_entry_patch"]


def test_judge_sees_every_point(pointed):
    ids = [c["claim_id"] for c in prompts.build_claims(pointed)]
    assert ids.count("points[0]") == 1 and "points[3]" in ids


def test_prompt_and_schema_ask_for_points():
    assert "points" in prompts.GENERATION_SCHEMA["properties"]
    assert "points" in prompts.generation_system_prompt(LIMITS)


def test_original_title_is_kept_when_the_title_is_translated():
    entry = {"id": 1, "title": "Introducing Widget 2", "summary": "s", "tags": [], "category": "ai"}
    out = auto_daily.apply_caption(entry, {"title": "Widget 2 공개", "points": ["가", "나", "다"], "head": ["Widget 2", "공개"]})
    assert out["original_title"] == "Introducing Widget 2" and out["points"] == ["가", "나", "다"]
    assert out["cover"] == {"head": ["Widget 2", "공개"]}
    assert "original_title" not in auto_daily.apply_caption(entry, {"title": entry["title"]})


def test_new_fields_survive_the_next_days_rewrite(tmp_path):
    target = tmp_path / "page.tsx"
    target.write_text(publish.DEFAULT_TARGET.read_text(encoding="utf-8"), encoding="utf-8")
    entries = merge_and_publish.extract_existing(target.read_text(encoding="utf-8"))
    odd = 'points: ["a", ] 그리고 "따옴표", C:\\new\n title: x'
    new = {**entries[0], "id": 9999, "slug": "p", "created_at": "2999-01-01", "original_title": odd, "points": [odd, "둘", "셋"]}
    publish.write_to_page_tsx([new, *entries], target)
    first = target.read_text(encoding="utf-8")
    again = merge_and_publish.extract_existing(first)
    assert again[0]["original_title"] == odd and again[0]["points"] == [odd, "둘", "셋"] and again[1:] == entries
    publish.write_to_page_tsx(again, target)
    assert target.read_text(encoding="utf-8") == first


# ── 지난 카드 채우기 ──────────────────────────────────────

PATCH = {"title": "Widget 2 공개", "summary": "새 요약이다.", "tags": ["가", "나", "다"], "head": ["Widget 2", "공개"], "points": ["하나다.", "둘이다.", "셋이다."]}


def test_backfill_translates_an_english_card_and_keeps_its_picture_words():
    import points_backfill as backfill

    old = {"id": 1, "title": "Introducing Widget 2", "summary": "Article URL: …", "tags": ["Introducing"], "category": "news",
           "cover": {"kind": "scene", "share": "/s.jpg", "head": ["그림", "제목"]}}
    new = backfill.fill(old, PATCH)
    assert (new["title"], new["original_title"], new["summary"]) == ("Widget 2 공개", "Introducing Widget 2", "새 요약이다.")
    assert new["cover"] == old["cover"] and new["points"] == PATCH["points"] and new["category"] == "news"


def test_backfill_does_not_rewrite_korean_titles():
    import points_backfill as backfill

    blog = {"id": 2, "title": "운영 지식그래프 만들기", "summary": "네이버 사내", "tags": []}
    assert backfill.fill(blog, PATCH)["title"] == blog["title"]
    assert "original_title" not in backfill.fill(blog, PATCH)
    auto = {"id": 3, "title": "Widget 2 나왔다", "original_title": "Widget 2", "summary": "다듬은 요약", "tags": ["a"]}
    assert backfill.fill(auto, PATCH) == {**auto, "points": PATCH["points"]}


def test_backfill_leaves_unread_cards_alone(monkeypatch, tmp_path, capsys):
    import json

    import points_backfill as backfill

    page = tmp_path / "page.tsx"
    page.write_text(publish.DEFAULT_TARGET.read_text(encoding="utf-8"), encoding="utf-8")
    before = page.read_text(encoding="utf-8")
    first = merge_and_publish.extract_existing(before)[0]["id"]
    result = tmp_path / "r.json"
    result.write_text(json.dumps({"status": "pending_review", "recommendation": "approve_candidate", "proposed_entry_patch": {"title": "x"},
                                  "source": {"confidence": "low", "fetch_status": "http_403"}}))
    monkeypatch.setattr(backfill, "PAGE", page)
    monkeypatch.setattr(backfill, "select_client", lambda _cfg: type("C", (), {"client": object(), "reason": ""}))
    monkeypatch.setattr(backfill, "run_items", lambda *_a, **_k: [{"paths": {"json": str(result)}}])
    assert backfill.main(["--ids", str(first)]) == 0
    assert page.read_text(encoding="utf-8") == before
    assert "http_403" in capsys.readouterr().out


@pytest.mark.parametrize("value,is_figure", [("v1.0.0", False), ("0.1a11", False), ("4m26s", False), ("1.2.3", False),
                                             ("47초", True), ("$2.50", True), ("1,318 Elo", True), ("약 95%에서 60%로", True)])
def test_versions_and_timestamps_are_not_key_numbers(value, is_figure):
    from caption import checks

    assert (checks._NOT_A_FIGURE.search(value) is None) == is_figure
