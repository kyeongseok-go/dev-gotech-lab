"""고쳐쓰기 단계와 '확인 불가' 제외 후 승인 규칙, 연속 미게시 경보."""
from __future__ import annotations

import copy
import datetime

import pytest

import auto_daily
from caption import flow, prompts
from test_flow import FakeClient, html_fetcher, item

LONG_TITLE = "Acme가 AI 에이전트 개발용 도구 모음 Widget 2를 정식으로 공개"


@pytest.fixture(autouse=True)
def short_body_ok(cfg):
    cfg["fetch"]["min_body_chars"] = 50


class RepairClient(FakeClient):
    """생성 스키마 호출마다 cards 를 차례로 돌려준다. 판정은 마지막으로 돌려준 카드 기준."""

    def __init__(self, cards, **kw):
        super().__init__(cards[0], **kw)
        self.queue = [copy.deepcopy(c) for c in cards]

    def complete_json(self, system, user, schema):
        if schema is prompts.GENERATION_SCHEMA and self.queue:
            self.card = self.queue.pop(0)
        return super().complete_json(system, user, schema)


def _with_title(card, title):
    return {**copy.deepcopy(card), "title_ko": title}


def test_length_violation_is_repaired_then_judged(cfg, card, source):
    client = RepairClient([_with_title(card, LONG_TITLE), card])
    result, _ = flow.run_caption(item(), cfg, client, html_fetcher(source))
    assert result["recommendation"] == flow.REC_APPROVE
    assert [c["step"] for c in result["calls"]] == ["generate", "repair", "judge"]
    # 판정은 고친 문구를 본다
    assert card["title_ko"] in client.calls[-1][1] and LONG_TITLE not in client.calls[-1][1]
    # 고쳐쓰기 요청에는 위반 내용과 원문이 들어간다
    assert "title_ko" in client.calls[1][1] and "<source>" in client.calls[1][1]


def test_repair_stops_at_limit_and_stays_unpublished(cfg, card, source):
    bad = _with_title(card, LONG_TITLE)
    client = RepairClient([bad, bad, bad, bad])
    result, _ = flow.run_caption(item(), {**cfg, "max_repairs": 2}, client, html_fetcher(source))
    assert [c["step"] for c in result["calls"]].count("repair") == 2
    assert result["recommendation"] == flow.REC_EDIT


def test_worse_repair_is_discarded(cfg, card, source):
    first = _with_title(card, LONG_TITLE)
    worse = {**first, "hook": ["충격적인 발표가 드디어 나왔습니다 여러분", "혁명"]}
    result, _ = flow.run_caption(item(), {**cfg, "max_repairs": 1}, RepairClient([first, worse]), html_fetcher(source))
    assert result["generated"]["hook"] == card["hook"]


def test_repair_call_failure_keeps_original(cfg, card, source):
    client = RepairClient([_with_title(card, LONG_TITLE)], fail_on=2)
    result, _ = flow.run_caption(item(), cfg, client, html_fetcher(source))
    assert result["status"] == flow.STATUS_PENDING
    assert "가짜 실패" in result["repair_error"]
    assert result["recommendation"] == flow.REC_EDIT


def test_unsupported_opinion_removed_is_publishable(cfg, card, source):
    card["why_it_matters"] = ["도구 선택 기준이 바뀌고 있다."]
    client = FakeClient(card, {"why_it_matters[0]": "확인 불가"})
    result, _ = flow.run_caption(item(), cfg, client, html_fetcher(source))
    assert result["recommendation"] == flow.REC_APPROVE
    assert result["final_card"]["why_it_matters"] == []
    assert "why" not in result["proposed_entry_patch"]


@pytest.mark.parametrize("claim", ["title_ko", "hook", "facts[0]"])
def test_unsupported_core_claim_still_blocks(cfg, card, source, claim):
    result, _ = flow.run_caption(item(), cfg, FakeClient(card, {claim: "확인 불가"}), html_fetcher(source))
    assert result["recommendation"] == flow.REC_EDIT


def test_wrong_verdict_after_repair_still_rejects(cfg, card, source):
    client = RepairClient([_with_title(card, LONG_TITLE), card], verdicts={"facts[1]": "틀림"})
    result, _ = flow.run_caption(item(), cfg, client, html_fetcher(source))
    assert result["recommendation"] == flow.REC_REJECT


# ── 연속 미게시 경보 ──────────────────────────────────────────

@pytest.mark.parametrize("last, expected", [("2026-12-22", 0), ("2026-12-21", 0), ("2026-12-20", 1), ("2026-12-13", 1)])
def test_no_publish_exit_code(last, expected, capsys):
    today = datetime.date(2026, 12, 23)
    assert auto_daily.no_publish_exit_code(datetime.date.fromisoformat(last), today) == expected
    out = capsys.readouterr().out
    assert ("::error::" if expected else "::warning::") in out


def test_no_publish_without_any_card_fails():
    assert auto_daily.no_publish_exit_code(None, datetime.date(2026, 12, 23)) == 1


def test_last_published_date_reads_page(tmp_path, monkeypatch):
    page = tmp_path / "page.tsx"
    page.write_text('created_at: "2026-12-12",\ncreated_at: "2026-12-13",\n', encoding="utf-8")
    monkeypatch.setattr(auto_daily, "PAGE_TSX", page)
    assert auto_daily.last_published_date() == datetime.date(2026, 12, 13)
