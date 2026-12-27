"""그림 계획: 모델이 고른 그림을 대조해 남기고, 무엇이 잘못돼도 예외 대신 빈 계획과 까닭을 돌려준다."""
from __future__ import annotations

import json

import pytest

from caption.clients import CallError, CallResult
from figure import plan
from test_figure_spec import GOOD, SOURCE, item

CARD = {
    "title_ko": "Acme, 요청당 strict 도구 상한 늘려", "hook": ["도구 상한", "256개로"],
    "facts": [{"text": "빌드 시간이 줄었다.", "evidence": "x"}],
    "points": [{"text": "Speed Index 점수와 요청당 strict 도구 상한을 밝혔다. 소리를 토큰으로 다룬다.", "evidence": "x"}],
    "numbers": [{"value": "35%", "label": "빌드 시간", "evidence": "cuts build times by 35% compared with the previous version"}],
    "comparison": {"label": "", "items": []},
}


class Fake:
    name, model = "fake", "fake"

    def __init__(self, *answers):
        self.answers, self.asked = list(answers), []

    def complete_json(self, system, user, schema):
        self.asked.append((system, user))
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return CallResult(data=answer, model="fake", cost_usd=0.0, cost_source="measured", duration_s=0.1)


def judged(*rows):
    return {"verdicts": [{"figure_id": i, "verdict": v, "main_point": m, "reason": "까닭"} for i, (v, m) in enumerate(rows)]}


def picked(*kinds, word="도구", motion="up"):
    return {"word": word, "motion": motion, "figures": [GOOD[k] for k in kinds]}


def test_대조를_통과한_그림만_고른_순서로_남는다():
    bad = {**GOOD["change"], "items": list(reversed(GOOD["change"]["items"]))}
    client = Fake({"word": "도구", "motion": "up", "figures": [bad, GOOD["rank"], GOOD["number"]]}, judged(("맞음", True), ("맞음", True)))
    got = plan.make(CARD, SOURCE, client)
    assert [f["kind"] for f in got["figures"]] == ["rank", "number"]
    assert any("change" in n and "전과 후" in n for n in got["notes"])


@pytest.mark.parametrize("verdict, main", [("틀림", True), ("확인 불가", True), ("맞음", False)])
def test_판정이_틀렸거나_곁가지면_뺀다(verdict, main):
    got = plan.make(CARD, SOURCE, Fake(picked("rank"), judged((verdict, main), ("맞음", True))))
    assert [f["kind"] for f in got["figures"]] == ["number"]        # 이미 검수한 핵심 숫자로 내려간다


def test_판정이_빠진_그림은_쓰지_않는다():
    assert plan.make({**CARD, "numbers": []}, SOURCE, Fake(picked("rank"), {"verdicts": []}))["figures"] == []


def test_고르기_호출이_실패하면_이미_검수한_숫자만_쓴다():
    got = plan.make(CARD, SOURCE, Fake(CallError("한도")))
    assert got["figures"] == [] and got["word"] == ""               # 빌드 시간은 제목의 이야기가 아니다
    assert any("한도" in n for n in got["notes"])
    about_builds = {**CARD, "title_ko": "Acme, 빌드 시간 35% 단축"}
    assert [f["kind"] for f in plan.make(about_builds, SOURCE, Fake(CallError("한도")))["figures"]] == ["number"]


def test_판정_호출이_실패하면_모델이_고른_그림은_버린다():
    got = plan.make(CARD, SOURCE, Fake(picked("rank"), CallError("시간 초과")))
    assert got["figures"] == [] and any("시간 초과" in n for n in got["notes"])


@pytest.mark.parametrize("answer", [{}, {"figures": "x"}, {"figures": [None, 3, {"kind": "rank"}]}, {"word": 3, "motion": None, "figures": []}, RuntimeError("뜻밖")])
def test_엉뚱한_답에도_멈추지_않는다(answer):
    got = plan.make(CARD, SOURCE, Fake(answer, judged()))
    assert got["figures"] == [] and got["notes"]
    json.dumps(got)


def test_카드에_없는_큰_말은_버린다():
    got = plan.make(CARD, SOURCE, Fake(picked(word="혁신", motion="gone"), judged()))
    assert got["word"] == "" and any("큰 말" in n for n in got["notes"])


def test_원문은_자료로만_넘긴다():
    client = Fake(picked("rank"), judged(("맞음", True), ("맞음", True)))
    plan.make(CARD, SOURCE, client)
    assert all("지시" in system and "<source>" in user for system, user in client.asked)
    assert "cuts build times" in client.asked[0][1]


def test_그림마다_사람이_읽을_수_있는_주장이_있다():
    assert "20" in plan.claim(GOOD["change"]) and "늘었다" in plan.claim(GOOD["change"])
    assert "줄었다" in plan.claim(GOOD["number"])
    loose = {"kind": "number", "label": "아티팩트", "direction": "", "items": [item(value="7,000", evidence="more than 7,000 artifacts")]}
    assert "이상" in plan.claim(loose)


def test_모두_대조에서_떨어지면_까닭을_주고_한_번만_고치게_한다():
    long = {**GOOD["rank"], "label": "Speed Index " * 4}
    client = Fake({"word": "도구", "motion": "up", "figures": [long]}, {"word": "", "motion": "say", "figures": [GOOD["rank"]]}, judged(("맞음", True), ("맞음", True)))
    got = plan.make(CARD, SOURCE, client)
    assert got["figures"][0]["kind"] == "rank" and got["word"] == "도구"      # 큰 말은 처음 고른 것을 지킨다
    assert "길다" in client.asked[1][1] and len(client.asked) == 3


def test_고쳐도_틀리면_버린다():
    wrong = {**GOOD["rank"], "items": [{**GOOD["rank"]["items"][0], "value": "99"}, GOOD["rank"]["items"][1]]}
    client = Fake({"word": "", "motion": "up", "figures": [wrong]}, {"word": "", "motion": "up", "figures": [wrong]}, judged())
    assert plan.make({**CARD, "numbers": []}, SOURCE, client)["figures"] == [] and len(client.asked) == 2


def test_고치기_호출이_실패해도_이어_간다():
    long = {**GOOD["rank"], "label": "Speed Index " * 4}
    got = plan.make(CARD, SOURCE, Fake({"word": "", "motion": "up", "figures": [long]}, CallError("한도"), judged(("맞음", True))))
    assert [f["kind"] for f in got["figures"]] == ["number"] and any("한도" in n for n in got["notes"])


def test_판정은_그림_위에_놓일_큰_말도_함께_본다():
    client = Fake({"word": "도구", "motion": "up", "figures": [GOOD["rank"], GOOD["change"]]}, judged(("맞음", True), ("맞음", True), ("맞음", True)))
    plan.make(CARD, SOURCE, client)
    asked = client.asked[1][1]
    listed = json.loads(asked.split("<figures>")[1].split("</figures>")[0])
    assert [x["big_word"] for x in listed][:2] == ["도구", ""]             # 전과 후 그림에는 큰 말이 나오지 않는다
