"""한국어 문장에 섞인 영어 단위·날짜·한자와 작업 메모를 잡는다."""
from __future__ import annotations

import pytest

from caption import checks, prompts
from caption.config import DEFAULTS

LIMITS = DEFAULTS["limits"]


def details(card: dict) -> list[str]:
    return [v["detail"] for v in checks.check_korean_prose(card)]


@pytest.mark.parametrize("text", [
    "가중치는 Nov 4, 2026까지 공개한다고 했다.",
    "입력 가격은 million tokens당 $2.00이다.",
    "입력 $2, 출력 $10이며 모두 million 토큰 기준이다.",
    "비용은 2.74 cents였다.",
    "생성에 21 minutes가 걸렸다.",
    "약속한 대기 기간은 10-day다.",
    "주변 코드의 주석 밀도와 命名을 따르라고 안내한다.",
    "원문만으로는 개발자가 무엇을 달리할지 판단하기 어렵다.",
])
def test_mixed_language_and_memo_are_violations(card, text):
    card["facts"][1]["text"] = text
    violations = checks.check_korean_prose(card)
    assert [(v["rule"], v["field"]) for v in violations] == [(checks.RULE_KOREAN, "facts[1].text")]


@pytest.mark.parametrize("text", [
    "OpenAI가 법률용 Astra for Law를 공개했다.",
    "Mind2Web에서 GPT-5.6 Sol보다 1.9배 빨랐다.",
    "Claude Opus 5.5 가격은 토큰 100만 개당 $4이다.",
    "새 기능 Agent Hours는 5월에 나온다.",
    "맥락 창은 1M이고 용량은 72.5GB다.",
    "Kimi K3가 Redis 서버의 0day를 찾았다.",
])
def test_names_and_korean_units_pass(card, text):
    card["facts"][1]["text"] = text
    assert details(card) == []


def test_number_values_keep_source_notation(card):
    """숫자 칸의 값은 원문 표기 그대로 두고 화면에서 우리말로 바꾼다. 설명(label)은 한국어로 쓴다."""
    card["numbers"] = [{"value": "2.74 cents", "label": "한 번 만드는 비용", "evidence": "a cost of 2.74 cents"}]
    assert details(card) == []
    card["numbers"][0]["label"] = "million 토큰당 비용"
    assert len(details(card)) == 1


def test_run_checks_includes_korean_prose_and_repair_explains_it(card, source):
    card["why_it_matters"] = ["원문만으로는 판단하기 어렵다."]
    result = checks.run_checks(card, source, LIMITS)
    assert checks.RULE_KOREAN in [v["rule"] for v in result["violations"]]
    assert f"- {checks.RULE_KOREAN}: " in prompts.repair_user_prompt(source, card, [])


def test_prompt_asks_for_attribution_and_baseline():
    system = prompts.generation_system_prompt(LIMITS)
    for phrase in ("자체 평가", "무엇과 견준", "발표 당일", "예외"):
        assert phrase in system


def missing(text: str, source: str) -> list[str]:
    values = checks._source_number_values(source)
    return [raw for raw, value, scaled in checks.extract_numbers(text)
            if not checks.number_in_source(raw, value, scaled, values)]


@pytest.mark.parametrize("text, source", [
    ("2026년 11월 4일까지 공개한다.", "Full model weights will be released by Nov 4, 2026"),
    ("12월 1일에 두 배로 오른다.", "on December 1st Argon is set to double"),
    ("9월에 나온다.", "It ships in September."),
    ("3월 7일에 나왔다.", "Released 7 March 2026"),
    ("토큰 100만 개당 $2이다.", "$2/million tokens for input"),
    ("토큰 100만 개당 $15이다.", "$15.00/MTok for output"),
    ("토큰 100만 개당 $3이다.", "costs $3 per million input tokens"),
])
def test_translated_dates_and_token_units_count_as_source_numbers(text, source):
    """영어 달 이름과 "per million" 은 숫자가 없어도 우리말로는 숫자가 된다."""
    assert missing(text, source) == []


@pytest.mark.parametrize("text, source", [
    ("5월에 나온다.", "You may see delays. May the best model win."),
    ("3월에 나온다.", "The march of progress"),
    ("12월 4일에 나온다.", "released by Nov 4, 2026"),
    ("사용자가 100만 명이다.", "It has users in a million places"),
])
def test_unrelated_words_do_not_become_numbers(text, source):
    assert missing(text, source) != []
