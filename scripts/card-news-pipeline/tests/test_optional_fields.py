"""선택 필드(왜 중요한가·숫자·비교): 같은 사실 검사를 받되, 걸리면 카드가 아니라 그 필드만 빠진다."""
from __future__ import annotations

import copy

import pytest

from caption import checks, flow, prompts
from caption.config import DEFAULTS
from caption.report import render_markdown
from test_flow import FakeClient, html_fetcher, item
from test_repair import RepairClient

LIMITS = DEFAULTS["limits"]
SOURCE = "Widget 2 handles 1 million tokens. Widget 1 handled 400,000 tokens. It is 35% faster."
COMPARISON = {
    "label": "한 번에 읽는 분량",
    "items": [
        {"name": "Widget 2", "value": "100만 토큰", "evidence": "Widget 2 handles 1 million tokens."},
        {"name": "Widget 1", "value": "40만 토큰", "evidence": "Widget 1 handled 400,000 tokens."},
    ],
}


@pytest.fixture(autouse=True)
def short_body_ok(cfg):
    cfg["fetch"]["min_body_chars"] = 50


def with_comparison(card, **first_item):
    comparison = copy.deepcopy(COMPARISON)
    comparison["items"][0].update(first_item)
    return {**copy.deepcopy(card), "comparison": comparison}


def comparison_violations(card):
    found = checks.run_checks(card, SOURCE, LIMITS)["violations"]
    return {(v["rule"], v["field"]) for v in found if v["field"].startswith("comparison")}


# ── 검사 ──────────────────────────────────────────────────────

def test_comparison_backed_by_source_passes(card):
    assert comparison_violations(with_comparison(card)) == set()


@pytest.mark.parametrize("patch, rule, field", [
    ({"value": "200만 토큰"}, checks.RULE_NUMBERS, "comparison.items[0].value"),            # 원문에 없는 숫자
    ({"value": "35 토큰"}, checks.RULE_NUMBERS, "comparison.items[0].value"),               # 원문에는 있지만 근거 구절에는 없음
    ({"evidence": "Widget 2 reads books."}, checks.RULE_EVIDENCE, "comparison.items[0].evidence"),
    ({"value": "35%", "evidence": "It is 35% faster."}, checks.RULE_COMPARE, "comparison"),  # 단위가 다름
    ({"value": "많음"}, checks.RULE_COMPARE, "comparison"),                                  # 숫자가 아님
    ({"name": "Widget 1"}, checks.RULE_COMPARE, "comparison"),                               # 이름이 겹침
    ({"name": "혁명적 도구"}, checks.RULE_HYPE, "comparison.items[0].name"),
    ({"name": "가" * 17}, checks.RULE_LENGTH, "comparison.items[0].name"),
])
def test_bad_comparison_is_caught(card, patch, rule, field):
    assert (rule, field) in comparison_violations(with_comparison(card, **patch))


def test_comparison_needs_two_to_four_items(card):
    one = with_comparison(card)
    one["comparison"]["items"] = one["comparison"]["items"][:1]
    assert (checks.RULE_LENGTH, "comparison.items") in comparison_violations(one)
    empty = {**card, "comparison": {"label": "쓰지 않음", "items": []}}
    assert comparison_violations(empty) == set()


def test_number_value_must_come_from_its_own_evidence(card, source):
    card["numbers"][0]["value"] = "1,200"  # 원문에는 있지만 이 근거 구절에는 없다
    found = checks.run_checks(card, source, LIMITS)["violations"]
    assert [(v["rule"], v["field"]) for v in found] == [(checks.RULE_NUMBERS, "numbers[0].value")]


@pytest.mark.parametrize("value, evidence", [
    ("40%", "40 members joined"),
    ("40", "It grew 40 percent"),
    ("3배", "It rose 3 percent"),
    ("5%", "Revenue changed -5 percent"),
    ("5%", "영업이익률은 −5%"),
    ("-5%", "It rose 5 percent"),
    ("3%", "지지율이 3%p 올랐다"),
    ("3%p", "It rose 3 percent"),
    ("5달러", "It costs €5"),
    ("300억 원", "It raised $30 billion"),
])
def test_unit_and_sign_must_match_evidence(card, value, evidence):
    card["numbers"] = [{"value": value, "label": "값", "evidence": evidence}]
    found = checks.run_checks(card, evidence, LIMITS)["violations"]
    assert (checks.RULE_UNIT, "numbers[0].value") in {(v["rule"], v["field"]) for v in found}


@pytest.mark.parametrize("value, evidence", [
    ("40%", "It grew 40 percent"),
    ("40명", "40 members joined"),
    ("3배", "It is 3x faster"),
    ("3배", "It is 3 times faster"),
    ("3배", "a 3-fold increase"),
    ("-5%", "영업이익률은 −5%"),
    ("5%", "down 5% from last year"),
    ("0.5%p", "금리를 0.5%포인트 내렸다"),
    ("2%p", "It rose 2 percentage points"),
    ("300억 달러", "It raised $30 billion"),
    ("$5", "It costs 5 dollars"),
    ("20%", "It saves 10-20% of tokens"),
])
def test_same_unit_in_another_spelling_passes(card, value, evidence):
    card["numbers"] = [{"value": value, "label": "값", "evidence": evidence}]
    found = checks.run_checks(card, evidence, LIMITS)["violations"]
    assert [v for v in found if v["field"] == "numbers[0].value"] == []


def test_swapped_comparison_names_are_caught(card):
    swapped = with_comparison(card, name="Widget 1")
    swapped["comparison"]["items"][1]["name"] = "Widget 2"
    assert {(checks.RULE_COMPARE, f"comparison.items[{i}].name") for i in (0, 1)} <= comparison_violations(swapped)


def test_number_label_is_checked_too(card, source):
    card["numbers"][0]["label"] = "빌드 시간 단축(팀 9000곳)"
    found = checks.run_checks(card, source, LIMITS)["violations"]
    assert [(v["rule"], v["field"]) for v in found] == [(checks.RULE_NUMBERS, "numbers[0].label")]


@pytest.mark.parametrize("broken", [None, "문자열", ["목록"], {"items": "x"}, {"label": "a", "items": ["x", "y"]}])
def test_malformed_comparison_never_raises(card, source, broken):
    result = checks.run_checks({**card, "comparison": broken}, source, LIMITS)
    assert all(checks.is_optional(v["field"]) for v in result["violations"])


def test_missing_optional_fields_do_not_block(card, source):
    core = {k: v for k, v in card.items() if k not in ("why_it_matters", "numbers", "comparison")}
    assert checks.run_checks(core, source, LIMITS)["passed"] is True


# ── 빼기 ──────────────────────────────────────────────────────

def test_drop_optional_removes_only_what_failed(card, source):
    bad = {**card, "numbers": [*card["numbers"], {"value": "99%", "label": "만족도", "evidence": "없는 구절"}]}
    before = copy.deepcopy(bad)
    kept, dropped = checks.drop_optional(bad, checks.run_checks(bad, source, LIMITS)["violations"])
    assert kept["numbers"] == card["numbers"] and kept["why_it_matters"] == card["why_it_matters"]
    assert {d["field"] for d in dropped} == {"numbers[1].evidence", "numbers[1].value"}
    assert bad == before  # 원본은 그대로
    assert checks.run_checks(kept, source, LIMITS)["passed"] is True


def test_drop_optional_leaves_core_violations(card, source):
    card["title_ko"] = "가" * 31
    kept, dropped = checks.drop_optional(card, checks.run_checks(card, source, LIMITS)["violations"])
    assert kept == card and dropped == []


@pytest.mark.parametrize("patch, gone", [
    ({"why_it_matters": ["도입 팀이 77배 늘어난다."]}, "why"),
    ({"numbers": [{"value": "77%", "label": "만족도", "evidence": "없는 구절"}]}, "key_numbers"),
    ({"comparison": COMPARISON}, "comparison"),  # 이 원문에는 없는 비교
])
def test_failed_optional_field_does_not_stop_publishing(cfg, card, source, patch, gone):
    """2026-12 중순처럼 필드 하나 때문에 카드가 통째로 탈락하지 않는다."""
    result, _ = flow.run_caption(item(), {**cfg, "max_repairs": 0}, FakeClient({**card, **patch}), html_fetcher(source))
    assert result["recommendation"] == flow.REC_APPROVE
    assert gone not in result["proposed_entry_patch"]
    assert result["dropped_fields"] and all(checks.is_optional(d["field"]) for d in result["dropped_fields"])
    assert "뺀 필드" in render_markdown(result)


@pytest.mark.parametrize("claim, gone", [("why_it_matters[0]", "why"), ("numbers[0]", "key_numbers")])
@pytest.mark.parametrize("verdict", ["틀림", "확인 불가"])
def test_judge_rejecting_optional_field_only_removes_it(cfg, card, source, claim, gone, verdict):
    result, _ = flow.run_caption(item(), cfg, FakeClient(card, {claim: verdict}), html_fetcher(source))
    assert result["recommendation"] == flow.REC_APPROVE
    assert claim in result["excluded_claims"] and gone not in result["proposed_entry_patch"]


def test_judge_sees_comparison_and_can_remove_it(cfg, card, source):
    extra = {"label": "규모", "items": [
        {"name": "베타", "value": "1,200곳", "evidence": "More than 1,200 teams joined the beta"},
        {"name": "가입", "value": "100,000곳", "evidence": "100,000 developers signed up"}]}
    client = FakeClient({**card, "comparison": extra}, {"comparison": "틀림"})
    result, _ = flow.run_caption(item(), cfg, client, html_fetcher(source))
    assert "베타 1,200곳" in client.calls[-1][1]
    assert result["recommendation"] == flow.REC_APPROVE and "comparison" not in result["proposed_entry_patch"]
    ok, _ = flow.run_caption(item(), cfg, FakeClient({**card, "comparison": extra}), html_fetcher(source))
    assert ok["proposed_entry_patch"]["comparison"] == {
        "label": "규모", "items": [{"name": "베타", "value": "1,200곳"}, {"name": "가입", "value": "100,000곳"}]}


def test_repair_that_fixes_optional_but_breaks_core_is_discarded(cfg, card, source):
    first = {**copy.deepcopy(card), "why_it_matters": ["도입 팀이 77배, 매출이 88배 늘어난다."]}
    broken_core = {**copy.deepcopy(card), "title_ko": "가" * 31}
    client = RepairClient([first, broken_core])
    result, _ = flow.run_caption(item(), {**cfg, "max_repairs": 1}, client, html_fetcher(source))
    assert result["generated"]["title_ko"] == card["title_ko"]
    assert result["recommendation"] == flow.REC_APPROVE


# ── 저장 형식 ─────────────────────────────────────────────────

def test_patch_uses_frontend_field_names(card):
    patch = flow.proposed_entry_patch(with_comparison(card))
    assert patch["why"] == card["why_it_matters"][0]
    assert patch["key_numbers"] == [{"value": "35%", "label": "빌드 시간 단축"}]
    assert patch["comparison"]["items"][0] == {"name": "Widget 2", "value": "100만 토큰"}  # evidence 는 싣지 않는다


def test_patch_without_optional_fields_is_unchanged(card):
    core = {**card, "why_it_matters": [], "numbers": [], "comparison": {"label": "", "items": []}}
    assert set(flow.proposed_entry_patch(core)) == {"title", "summary", "tags", "category", "head"}


def test_prompts_ask_for_new_fields():
    system = prompts.generation_system_prompt(LIMITS)
    assert "comparison" in system and "comparison" in prompts.GENERATION_SCHEMA["required"]
