"""근거 문장 읽기: 규모, 짝, 어림말, 늘고 준 폭을 잘못 읽어 틀린 그림이 나가는 길을 막는다."""
from __future__ import annotations

import pytest

from figure import spec as s


def item(name="", value="", evidence="", note="", state=""):
    return {"name": name, "value": value, "evidence": evidence, "note": note, "state": state}


def why(kind, items, source, *, label="", card="", direction=""):
    return s.errors({"kind": kind, "label": label, "direction": direction, "items": items}, source, f"{label} {card}")


def number(value, source, direction="", label="지연", evidence=None):
    return why("number", [item(value=value, evidence=evidence or source)], source, label=label, direction=direction)


def pair(kind, source, first, last, label="점수"):
    return why(kind, [item(*first, source), item(*last, source)], source, label=label)


@pytest.mark.parametrize("kind, source, first, last", [
    ("rank", "Alpha has 900M parameters, Beta has 1.2B parameters", ("Alpha", "900M"), ("Beta", "1.2B")),
    ("change", "latency went from 2s to 500ms", ("", "2s"), ("", "500ms")),
    ("change", "revenue went from $900 million to $2 billion", ("", "$900 million"), ("", "$2 billion")),
    ("change", "latency grew 40% from 10", ("", "10"), ("", "40%")),
])
def test_규모나_단위가_다른_두_값은_막대로_견주지_않는다(kind, source, first, last):
    assert any("단위가 같은" in e for e in pair(kind, source, first, last))


def test_범위는_전과_후가_아니다():
    assert any("전과 후" in e for e in pair("change", "the tool supports from 4 to 8 workers", ("", "4"), ("", "8")))


@pytest.mark.parametrize("first, last, ok", [
    ("max effort", "persistent mode", True), ("persistent mode", "max effort", False), ("Gemini", "GPT-9", False), ("", "persistent mode", False), ("", "", True),
])
def test_전과_후의_이름도_그_문장에_있고_짝이_맞아야_한다(first, last, ok):
    source = "Widget in persistent mode scored 78.5% on hard problems, up from 67.3% at max effort. Gemini is out."
    quote = "scored 78.5% on hard problems, up from 67.3% at max effort"
    found = why("change", [item(first, "67.3%", quote), item(last, "78.5%", quote)], source, label="점수")
    assert (found == []) is ok, found


@pytest.mark.parametrize("value, source, ok", [
    ("$3", "the startup raised $3 billion", False), ("$3 billion", "the startup raised $3 billion", True),
    ("300", "the app has 300 million downloads", False), ("300 million", "the app has 300 million downloads", True),
    ("900", "the model has 900M parameters", False), ("40", "the range is 40 km", False), ("3만명", "사용자가 3만 명이다", True), ("3만", "사용자가 3만 명이다", False), ("3", "사용자가 3만 명이다", False),
])
def test_규모와_단위를_떼지_않는다(value, source, ok):
    assert (number(value, source) == []) is ok, number(value, source)


@pytest.mark.parametrize("source, alpha, beta, ok", [
    ("Alpha beat Beta, which scored 50, with 90", "50", "90", False),
    ("Alpha beat Beta, which scored 50, with 90", "90", "50", False),          # 맞는 짝이지만 글자만으로는 가릴 수 없다
    ("Alpha scored 90 and Beta 40", "90", "40", True), ("Alpha scored 90 and Beta 40", "40", "90", False),
    ("Alpha scores higher than Beta (59 vs. 55)", "59", "55", True), ("Alpha scores higher than Beta (59 vs. 55)", "55", "59", False),
    ("It scored 90 for Alpha and 40 for Beta", "90", "40", True), ("It scored 90 for Alpha and 40 for Beta", "40", "90", False),
])
def test_이름과_값의_짝(source, alpha, beta, ok):
    found = pair("rank", source, ("Alpha", alpha), ("Beta", beta))
    assert (found == []) is ok, found


def test_문장을_나눠도_뒤바뀐_짝을_막는다():
    source = "Alpha scored 90, far above Beta. Beta scored 40, well below Alpha."
    first, last = "Alpha scored 90, far above Beta", "Beta scored 40, well below Alpha"
    assert why("rank", [item("Beta", "90", first), item("Alpha", "40", last)], source, label="점수")
    assert not why("rank", [item("Alpha", "90", first), item("Beta", "40", last)], source, label="점수")


def test_이름은_더_긴_이름의_앞토막이_아니어야_한다():
    source = "Opus 5.5 scored 55 and Opus 5.6 scored 65"
    assert why("rank", [item("Opus 5", "55", source), item("Opus 5.6", "65", source)], source, label="점수")


def test_이름표의_영문_이름과_숫자는_그_값의_문장에_있어야_한다():
    source = "Alpha cut latency by 40%. It serves 7 regions. Beta uses it."
    assert any("이름표" in e for e in number("40%", source, label="Beta 7 latency", evidence="Alpha cut latency by 40%"))
    assert number("40%", source, label="Alpha latency", evidence="Alpha cut latency by 40%") == []


@pytest.mark.parametrize("source, want", [
    ("latency of close to 90%", ("약", "")), ("latency as high as 90%", ("최대", "")), ("latency of >90%", ("", "초과")), ("latency up to a 90%", ("최대", "")),
    ("fell to as low as 90%", ("최저", "")), ("지연이 최고 90% 줄었다", ("최대", "")), ("지연이 90% 가까이 줄었다", ("약", "")), ("latency of ~90%", ("약", "")),
    ("latency of ≥90%", ("", "이상")), ("latency of just under 90%", ("", "미만")), ("latency of 90% or so", ("약", "")),
])
def test_어림말을_놓치지_않는다(source, want):
    assert s.qualifier("90%", source) == want


def test_모델이_잘라_낸_어림말도_문장에서_다시_찾는다():
    source = "Last week, teams made more than 7,000 artifacts. Nothing else."
    kept = s.grounded({"kind": "number", "label": "", "items": [item(value="7,000", evidence="7,000 artifacts")]}, source)["items"][0]
    assert s.qualifier(kept["value"], kept["evidence"]) == ("", "이상") and "Nothing" not in kept["evidence"]


def test_근거에_없는_어림말을_붙이면_버린다():
    assert any("어림말" in e for e in number("약 90%", "latency is 90%"))


@pytest.mark.parametrize("source", ["latency is between 50 and 90%", "latency is 50-90%", "지연이 50~90% 다"])
def test_범위의_한쪽만_적지_않는다(source):
    assert any("범위" in e for e in number("90%", source))


@pytest.mark.parametrize("source, direction, ok, share", [
    ("cuts latency by 35%", "down", True, .65), ("a 35% reduction in latency", "down", True, .65), ("지연이 35% 줄었다", "down", True, .65),
    ("cuts latency by up to 35%", "down", True, None), ("LCP 지연을 35% 줄였다", "down", True, .65),
    # 도착한 비율에 화살표를 붙이면 '35% 만큼' 으로 읽힌다. 화살표 없이는 쓸 수 있다
    ("latency fell to as low as 35%", "down", False, None), ("지연이 35% 수준으로 줄었다", "down", False, None), ("지연이 35%로 줄었다", "", True, None),
    ("it now uses 35% of the memory, reducing latency", "down", False, None),
    ("35% of users dropped the latency feature", "down", False, None),
])
def test_늘고_준_폭이라고_적힌_것만_비율로_그린다(source, direction, ok, share):
    assert (number("35%", source, direction) == []) is ok, number("35%", source, direction)
    if ok:
        got = s.after_share({"kind": "number", "direction": direction, "items": [item(value="35%", evidence=source)]})
        assert got == (None if share is None else pytest.approx(share))


@pytest.mark.parametrize("word, card, ok", [
    ("10", "월 사용자 100만 명", False), ("100", "월 사용자 100만 명", False), ("100만", "월 사용자 100만 명", True), ("35", "35% 줄었다", False), ("35%", "35% 줄었다", True),
    ("40", "요청 400건", False), ("GPT-5", "GPT-5.6 공개", False), ("GPT-5.6", "GPT-5.6을 공개", True), ("Open", "OpenAI 공개", False), ("도구", "도구를 공개", True),
])
def test_큰_말은_숫자나_이름의_앞토막이_아니다(word, card, ok):
    assert (s.word_errors(word, card) == []) is ok


def test_나뉜_두_쪽의_영문_이름은_자기_근거에_있어야_한다():
    source = "RSA is vulnerable to attack. ML-KEM is not affected."
    bad, fine = "RSA is vulnerable to attack", "ML-KEM is not affected"
    assert why("split", [item("ML-KEM", "", bad, "vulnerable", "no"), item("RSA", "", fine, "not affected", "ok")], source)
    assert not why("split", [item("RSA", "", bad, "vulnerable", "no"), item("ML-KEM", "", fine, "not affected", "ok")], source)


def test_명령을_낱말_가운데서_자르지_않는다():
    source = "run npm install foobar-cli today"
    assert why("code", [item("npm install foo", "", source)], source) and why("code", [item("npm install foobar", "", source)], source) and not why("code", [item("npm install foobar-cli", "", source)], source)


@pytest.mark.parametrize("source, quote, value, want", [
    ("The tool had latency cuts of up to\n40% in internal tests.", "40% in internal tests", "40%", ("최대", "")),
    ("Monthly costs are approx. $40 per month.", "$40 per month", "$40", ("약", "")),
    ("Straße GmbH says it can cut latency by up to 40%. Next.", "40%. Next", "40%", ("최대", "")),
])
def test_문장을_어림말_앞에서_자르지_않는다(source, quote, value, want):
    kept = s.grounded({"kind": "number", "label": "", "items": [item(value=value, evidence=quote)]}, source)["items"][0]
    assert s.qualifier(value, kept["evidence"]) == want, kept["evidence"]


def test_약어의_점은_문장_끝이_아니다():
    source = "First one. The tool can, only for the U.S. Army, cut latency by 40%. Last one."
    kept = s.grounded({"kind": "number", "label": "", "items": [item(value="40%", evidence="cut latency by 40%")]}, source)["items"][0]["evidence"]
    assert kept.startswith("The tool") and "Last" not in kept


@pytest.mark.parametrize("weak, safe, ok", [("RSA", "ML-KEM", True), ("ML-KEM", "RSA", False), ("옛 암호", "새 암호", False)])
def test_한_문장에_든_두_쪽은_절까지_본다(weak, safe, ok):
    source = "RSA is vulnerable to attack, while ML-KEM is not affected."
    found = why("split", [item(weak, "", source, "vulnerable", "no"), item(safe, "", source, "not affected", "ok")], source, card="옛 암호 새 암호")
    assert (found == []) is ok, found


@pytest.mark.parametrize("source", ["Alpha easily beat Beta with 90 points. Gamma scored 70 points.", "Beta trails the leader, which scored 90 points. Gamma scored 70 points."])
def test_견준_상대에게_값을_붙이지_않는다(source):
    assert why("rank", [item("Beta", "90 points", source.split(". ")[0]), item("Gamma", "70 points", "Gamma scored 70 points")], source, label="점수", card="점수")


@pytest.mark.parametrize("source, direction", [
    ("Cloud latency is now 40% as costs fell", "down"), ("Mobile latency holds 40% after rising fast", "up"), ("The update did not reduce latency by 40%", "down"), ("지연이 40% 줄지 않았다", "down"),
])
def test_그_숫자에_붙지_않은_방향은_쓰지_않는다(source, direction):
    assert any("원문에 없는" in e for e in number("40%", source, direction)), number("40%", source, direction)


@pytest.mark.parametrize("source, want", [
    ("latency up to US$90", ("최대", "")), ("latency in excess of $90", ("", "이상")), ("latency greater than $90", ("", "이상")), ("latency of an estimated $90", ("약", "")),
    ("latency up to an estimated $90", ("최대", "")), ("latency of no more than $90", ("", "이하")), ("latency of no less than $90", ("", "이상")), ("지연이 $90에 육박", ("약", "")),
])
def test_어림말의_다른_말투(source, want):
    assert s.qualifier("$90", source) == want


@pytest.mark.parametrize("source", ["latency is 30 to 90% lower", "지연이 30%에서 90% 사이다"])
def test_범위의_다른_말투(source):
    assert any("범위" in e for e in number("90%", source))


def test_다른_말에_붙은_바뀌었다는_말로_범위를_전과_후로_읽지_않는다():
    source = "The server supports from 4 to 8 GPUs and improves cooling"
    assert any("전과 후" in e for e in pair("change", source, ("", "4"), ("", "8")))


@pytest.mark.parametrize("value, ok", [("$3", False), ("$3 billion", True), ("3", False)])
def test_같은_숫자가_두_번_나와도_규모를_떼지_않는다(value, ok):
    assert (number(value, "In 3 years latency raised $3 billion") == []) is ok


def test_막대의_지표_이름은_바로_앞_문장까지_본다():
    source = "Beta leads elsewhere. Alpha tops the Speed Index. Alpha (low) scores higher than Gamma (59 vs. 55)."
    rows = [item("Alpha (low)", "59", "Alpha (low) scores higher than Gamma (59 vs. 55)"), item("Gamma", "55", "Alpha (low) scores higher than Gamma (59 vs. 55)")]
    assert why("rank", rows, source, label="Speed Index") == []
    assert any("이름표" in e for e in why("rank", rows, source, label="Beta Index"))            # 두 문장 앞의 이름은 안 된다
