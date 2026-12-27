"""그림 명세 대조: 숫자, 단위, 이름, 늘고 줄음이 원문과 다르면 그림을 쓰지 않는다."""
from __future__ import annotations

import copy

import pytest

from figure import spec as s

SOURCE = """Acme today announced Widget 2, a toolkit for agents. Widget 2 (max) scores 65 on the Speed Index.
Widget 2 (low) scores higher than Widget 1 (max) (59 vs. 55). The toolkit cuts build times by 35% compared with the previous version.
Later models bump the strict tool cap from 20 to 256 per request. Pauses can last up to 30 seconds.
Teams made more than 7,000 artifacts this year. The new mode scored 78.5% on hard problems, up from 67.3% at max effort.
Old keys are weak and can be broken. These findings do not affect the post-quantum standard.
Audio is processed directly as tokens. When it fails, the reply carries a "schema_enforcement_failed" flag."""
CARD = ("Acme, Widget 2 공개. 요청당 strict 도구 상한이 늘었다. 빌드 시간이 줄었다. 속도 지수 점수. 스트리밍이 멈춘 시간. "
        "올해 만든 아티팩트 수. 어려운 문제 점수. 옛 열쇠는 약점이 있다. 양자내성 표준은 영향이 없다. 소리를 토큰으로 바로 다룬다. 응답 속 실패 표시")


def item(name="", value="", evidence="", note="", state=""):
    return {"name": name, "value": value, "evidence": evidence, "note": note, "state": state}


GOOD = {
    "number": {"kind": "number", "label": "빌드 시간", "direction": "down",
               "items": [item(value="35%", evidence="cuts build times by 35% compared with the previous version")]},
    "change": {"kind": "change", "label": "요청당 strict 도구 상한", "direction": "",
               "items": [item(value="20", evidence="bump the strict tool cap from 20 to 256 per request"),
                         item(value="256", evidence="bump the strict tool cap from 20 to 256 per request")]},
    "rank": {"kind": "rank", "label": "Speed Index", "direction": "",
             "items": [item("Widget 2 (max)", "65", "Widget 2 (max) scores 65 on the Speed Index"),
                       item("Widget 2 (low)", "59", "Widget 2 (low) scores higher than Widget 1 (max) (59 vs. 55)"),
                       item("Widget 1 (max)", "55", "Widget 2 (low) scores higher than Widget 1 (max) (59 vs. 55)")]},
    "flow": {"kind": "flow", "label": "", "direction": "",
             "items": [item("소리", evidence="Audio is processed directly as tokens", state="in"),
                       item("토큰", evidence="Audio is processed directly as tokens", state="out")]},
    "split": {"kind": "split", "label": "", "direction": "",
              "items": [item("옛 열쇠", note="약점", evidence="Old keys are weak and can be broken", state="no"),
                        item("양자내성 표준", note="영향이 없다", evidence="do not affect the post-quantum standard", state="ok")]},
    "code": {"kind": "code", "label": "", "direction": "",
             "items": [item("schema_enforcement_failed", evidence='When it fails, the reply carries a "schema_enforcement_failed" flag', state="no")]},
}


def broken(kind, edit):
    out = copy.deepcopy(GOOD[kind])
    edit(out)
    return s.errors(out, SOURCE, CARD)


@pytest.mark.parametrize("kind", GOOD)
def test_원문과_맞는_명세는_통과한다(kind):
    assert s.errors(GOOD[kind], SOURCE, CARD) == []


@pytest.mark.parametrize("kind, edit, why", [
    # 틀린 숫자
    ("number", lambda x: x["items"][0].update(value="45%"), "숫자"),
    ("rank", lambda x: x["items"][0].update(value="66"), "숫자"),
    ("rank", lambda x: x["items"][0].update(value="59"), "숫자"),                   # 원문에는 있지만 이 이름의 값이 아니다
    ("change", lambda x: x["items"][1].update(value="7,000"), "숫자"),
    # 바뀐 단위
    ("number", lambda x: x["items"][0].update(value="35배"), "단위"),
    ("number", lambda x: x["items"][0].update(value="35"), "단위"),
    ("number", lambda x: x.update(label="스트리밍이 멈춘 시간", direction="", items=[item(value="30분", evidence="Pauses can last up to 30 seconds")]), "단위"),
    ("number", lambda x: x.update(label="스트리밍이 멈춘 시간", direction="", items=[item(value="30", evidence="Pauses can last up to 30 seconds")]), "단위"),
    ("number", lambda x: x.update(label="올해 만든 아티팩트", direction="", items=[item(value="7,000명", evidence="Teams made more than 7,000 artifacts this year")]), "단위"),
    ("change", lambda x: x["items"][0].update(value="20%"), "단위"),
    # 없는 이름
    ("rank", lambda x: x["items"][2].update(name="Gadget 9"), "이름"),
    ("rank", lambda x: (x["items"][1].update(name="Widget 1 (max)"), x["items"][2].update(name="Widget 2 (low)")), "순서"),
    ("flow", lambda x: x["items"][0].update(name="냄새"), "없는 말"),
    ("split", lambda x: x["items"][0].update(note="무적"), "없는 말"),
    ("code", lambda x: x["items"][0].update(name="schema_enforcement_ok"), "없는 코드"),
    ("number", lambda x: x.update(label="Gadget 빌드 시간"), "없는 말"),
    # 원문에 없는 증감, 뒤집힌 방향
    ("number", lambda x: x.update(direction="up"), "늘었다"),
    ("number", lambda x: x.update(label="빌드 시간 늘었다", direction=""), "늘었다"),
    ("number", lambda x: x.update(label="올해 만든 아티팩트", direction="up", items=[item(value="7,000", evidence="Teams made more than 7,000 artifacts this year")]), "늘었다"),
    ("change", lambda x: x["items"].reverse(), "전과 후"),
    ("change", lambda x: x.update(label="속도 지수 점수", items=[item(value="59", evidence="(59 vs. 55)"), item(value="55", evidence="(59 vs. 55)")]), "전과 후"),
    ("split", lambda x: x["items"][0].update(evidence="Acme today announced Widget 2"), "나쁜 쪽"),
    ("split", lambda x: x["items"][0].update(state="ok"), "한쪽"),
    # 근거
    ("rank", lambda x: x["items"][0].update(evidence="Widget 2 (max) scores 65 points overall"), "근거"),
    ("rank", lambda x: x["items"][0].update(evidence=""), "근거"),
    ("number", lambda x: x["items"][0].update(evidence="35%"), "근거"),
    # 너무 긴 글, 개수, 모르는 것
    ("number", lambda x: x.update(label="빌드 시간 " * 6), "길다"),
    ("rank", lambda x: x["items"][0].update(name="Widget 2 (max) scores 65 on the"), "길다"),
    ("code", lambda x: x["items"][0].update(name='When it fails, the reply carries a "schema_enforcement_failed"'), "길다"),
    ("rank", lambda x: x.update(items=x["items"][:1]), "개수"),
    ("rank", lambda x: x["items"][1].update(value="0"), "0"),
    ("number", lambda x: x.update(kind="hologram"), "모르는"),
    ("number", lambda x: x.update(items="35%"), "형식"),
])
def test_어긋난_명세는_까닭과_함께_막는다(kind, edit, why):
    found = broken(kind, edit)
    assert found and any(why in f for f in found), found


def test_과장은_막는다():
    assert any("금지어" in e for e in s.errors({**GOOD["number"], "label": "압도적 빌드 시간"}, SOURCE, CARD + " 압도적"))


@pytest.mark.parametrize("value, evidence, want", [
    ("7,000", "Teams made more than 7,000 artifacts this year", ("", "이상")),
    ("30 seconds", "Pauses can last up to 30 seconds", ("최대", "")),
    ("80개", "지금 약 80개 페이지에 쓰인다", ("약", "")),
    ("1,000개", "1,000개 이상의 벤치마크", ("", "이상")),
    ("65", "scores 65 on the Speed Index", ("", "")),
    ("$20", "costs less than $20 a month", ("", "미만")),
])
def test_약_최대_이상은_숫자_곁에_함께_적는다(value, evidence, want):
    assert s.qualifier(value, evidence) == want


def test_어림한_값은_막대로_견주지_않는다():
    loose = {**GOOD["rank"], "label": "점수", "items": [item("Widget 2", "65", "Widget 2 scores about 65"), item("Widget 1", "55", "Widget 1 scores 55")]}
    assert any("어림" in e for e in s.errors(loose, "Widget 2 scores about 65. Widget 1 scores 55.", "점수"))


@pytest.mark.parametrize("value, evidence, direction, want", [
    ("35%", "cuts build times by 35% compared", "down", 0.65),
    ("25%", "increasing the speeds by 25%", "up", 1.25),
    ("35%", "error rate fell to 35% this year", "down", None),        # '35%로' 줄었다는 말이라 비율을 그릴 수 없다
    ("35%", "오류율이 35%로 줄었다", "down", None),
    ("25.2~36.0%", "LCP를 25.2~36.0% 줄였다", "down", None),
    ("35%", "35% of teams joined", "", None),
])
def test_줄어든_만큼만_막대로_그린다(value, evidence, direction, want):
    got = s.after_share({"kind": "number", "direction": direction, "items": [item(value=value, evidence=evidence)]})
    assert got == want if want is None else got == pytest.approx(want)


@pytest.mark.parametrize("text, before, after, ok", [
    ("bump the cap from 20 to 256 per request", "20", "256", True),
    ("bump the cap from 20 to 256 per request", "256", "20", False),
    ("scored 78.5% on hard problems, up from 67.3% at max effort", "67.3%", "78.5%", True),
    ("scored 78.5% on math, up from 67.3%, and 76.5% on kernels, up from 60.8%", "60.8%", "78.5%", False),
    ("요금이 20달러에서 15달러로 내렸다", "20달러", "15달러", True),
    ("요금이 20달러에서 15달러로 내렸다", "15달러", "20달러", False),
    ("A scored 59 vs. 55", "55", "59", False),
])
def test_전과_후는_원문이_그렇게_적었을_때만(text, before, after, ok):
    assert s.is_transition(text, before, after) is ok


@pytest.mark.parametrize("word, ok", [("도구", True), ("Widget 2", True), ("혁신", False), ("", False), ("요청당 strict 도구 상한이", False), ("무너", False)])
def test_큰_말은_카드에_그대로_있는_짧은_말(word, ok):
    assert (s.word_errors(word, CARD) == []) is ok


def test_모델이_더_보낸_칸은_버린다():
    kept = s.clean({**GOOD["number"], "color": "red", "items": [{**GOOD["number"]["items"][0], "script": "x"}]})
    assert "color" not in kept and "script" not in kept["items"][0]


def test_종류가_쓰지_않는_칸은_비운다():
    """쓰지 않는 칸을 채웠다고 맞는 숫자까지 버리지 않는다. 그림에 나오지 않는 칸이다."""
    noisy = {**GOOD["number"], "items": [{**GOOD["number"]["items"][0], "name": "빌드 시간을 줄인 도구의 이름", "note": "메모", "state": "ok"}]}
    assert s.errors(noisy, SOURCE, CARD) == [] and s.clean(noisy)["items"][0]["name"] == ""


def test_값에_붙은_어림말은_떼고_근거에서_다시_읽는다():
    loose = {"kind": "number", "label": "올해 만든 아티팩트", "direction": "", "items": [item(value="more than 7,000", evidence="Teams made more than 7,000 artifacts this year")]}
    kept = s.clean(loose)["items"][0]
    assert kept["value"] == "7,000" and s.qualifier(kept["value"], kept["evidence"]) == ("", "이상") and s.errors(loose, SOURCE, CARD) == []


@pytest.mark.parametrize("name, state, ok", [
    ("acme keys set prod", "", True),            # 원문에 한 줄로 적힌 명령
    ("Paste your key", "", False),               # 문장의 한 토막
    ("schema_enforcement_failed", "no", True),
    ("schema_enforcement_failed", "ok", False),
])
def test_코드는_원문의_명령이나_값만(name, state, ok):
    source = 'Run this command:\nacme keys set prod\nPaste your key there. It returns "schema_enforcement_failed" in the reply.'
    evidence = 'It returns "schema_enforcement_failed" in the reply' if "_" in name else name
    found = s.errors({"kind": "code", "label": "", "direction": "", "items": [item(name, evidence=evidence, state=state)]}, source, "")
    assert (found == []) is ok, found
