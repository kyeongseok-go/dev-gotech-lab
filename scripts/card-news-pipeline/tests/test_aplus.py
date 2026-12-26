"""카드 그림 A+: 명세가 맞으면 그림을 넣고, 글이 넘치거나 실패하면 다음 그림, 끝내 A로 나간다."""
from __future__ import annotations

import io
import json

import pytest

pytest.importorskip("PIL")
from PIL import Image  # noqa: E402

import auto_daily  # noqa: E402
import pipeline  # noqa: E402
from cardart import aplus, cast, event, logos, story  # noqa: E402
from test_figure_spec import GOOD  # noqa: E402


@pytest.fixture(autouse=True)
def no_network(monkeypatch, tmp_path):
    def refuse(*_a, **_k):
        raise logos.requests.ConnectionError("시험에서는 받지 않음")

    monkeypatch.setattr(logos.requests, "get", refuse)
    monkeypatch.setattr(logos, "CACHE", tmp_path / "logos")


def entry(title="Claude 5.6, 요청당 strict 도구 상한 늘어", **more):
    return {"id": 9001, "slug": "new-card", "title": title, "summary": "빌드 시간이 줄었다. 소리를 토큰으로 다룬다. 옛 열쇠는 약점.", "tags": [],
            "points": ["Speed Index 점수"], "external_link": "https://example.com/a", **more}


def plan_of(*kinds, word="도구", motion="up"):
    return {"word": word, "motion": motion, "figures": [GOOD[k] for k in kinds], "notes": []}


@pytest.mark.parametrize("kind", GOOD)
@pytest.mark.parametrize("number", [9001, 9002])
def test_종류마다_그림이_나온다(kind, number):
    made = aplus.make(entry(id=number), plan_of(kind))
    assert (made.kind, made.notes) == (kind, []) and made.image.size == (800, 800)
    assert len(aplus.png(made)) < 200_000


def test_종류마다_다른_그림이다():
    assert len({aplus.png(aplus.make(entry(), plan_of(k))) for k in GOOD}) == len(GOOD)


def test_글이_넘치면_다음_그림으로_내려간다():
    wide = json.loads(json.dumps(GOOD["rank"]))
    wide["items"][0]["name"] = "아주긴이름" * 12
    made = aplus.make(entry(), {"word": "", "motion": "", "figures": [wide, GOOD["number"]]})
    assert made.kind == "number" and any("넘친다" in n for n in made.notes)


@pytest.mark.parametrize("plan", [None, {}, {"figures": []}, {"figures": [{"kind": "hologram", "items": []}]}, {"figures": [{"kind": "rank"}]}])
def test_쓸_그림이_없으면_A로_나간다(plan):
    made = aplus.make(entry(), plan)
    assert made.kind == "A" and made.image.size == (800, 800)


def test_그리다_뜻밖의_오류가_나도_A로_나간다(monkeypatch):
    def boom(*_a):
        raise ZeroDivisionError("뜻밖")

    monkeypatch.setitem(aplus.figures.DRAW, "rank", boom)
    made = aplus.make(entry(), plan_of("rank"))
    assert made.kind == "A" and any("ZeroDivisionError" in n for n in made.notes)


@pytest.mark.parametrize("title", ["", "가", "👀🔥", "가나다라마바사" * 12, "A" * 90, "$1,234,567,890.99M 투자", "日本語のタイトル 0.1"])
def test_A는_어떤_제목에도_그림을_낸다(title):
    assert aplus.make(entry(title), None).image.size == (800, 800)


@pytest.mark.parametrize("title, motion, want", [
    ("JSON 출력 보장 사라졌다", "gone", "gone"),
    ("JSON 출력 보장 사라졌다", "up", "say"),              # 제목과 모델의 말이 다르면 세게 말하지 않는다
    ("새 요금제 소식", "down", "say"),
    ("삭제 기능 추가", "add", "add"),
    ("암호 취약점 공동 성명", "", "crack"),
])
def test_센_움직임은_제목과_모델이_같을_때만(title, motion, want):
    assert story.read(entry(title), motion=motion).event == want


def test_그림_설명에는_보이는_것만_적는다():
    made = aplus.make(entry(), plan_of("change"))
    assert "Claude" in made.alt and "20" in made.alt and "256" in made.alt
    assert "20" not in aplus.make(entry(), None).alt


def test_cover_는_화면이_읽는_모양_그대로다():
    made = aplus.make(entry(cover={"head": ["도구 상한", "256개로"]}), plan_of("change"))
    assert made.cover["kind"] == "code" and made.cover["head"] == ["도구 상한", "256개로"]
    assert set(made.cover) <= {"kind", "alt", "head", "logo"}
    logo = aplus.make(entry("Gemini 4 Neon 공개"), None).cover["logo"]
    assert logo == {"name": "Gemini", "owner": "Google", "credit": "Source: Google"}


@pytest.mark.parametrize("title, want", [("Claude Opus 5.6, 지능 지수 1위", "Opus 5.6 (max)"), ("새 벤치마크 1위 소식", "Opus 5.5 (max)"), ("Fable 5.2 를 다시 보다", "Fable 5.2")])
def test_강조하는_막대는_제목의_주인공(title, want):
    """'1위' 의 1 이 'Widget 1' 에 걸리지 않아야 한다. 주인공이 없으면 원문에서 먼저 견준 것."""
    items = [{"name": n, "value": "1"} for n in ("Opus 5.5 (max)", "Opus 5.6 (max)", "Fable 5.2", "Widget 1")]
    assert items[aplus.figures.hero_of(items, title)]["name"] == want


def test_사라진_것은_제목에서_고른다():
    """'JSON 출력 보장 사라졌다' 에서 사라진 것은 JSON 이 아니라 보장이다."""
    assert story.read(entry("Claude 5.6, JSON 출력 보장 사라졌다"), word="JSON", motion="gone").word == "보장"


@pytest.mark.parametrize("word, want", [("Opus 5.6", "1위"), ("지능 지수", "1위")])
def test_1위_소식의_큰_말은_1위다(word, want):
    assert story.read(entry("Claude Opus 5.6, 지능 지수 1위 올라"), word=word, motion="up").word == want


def test_이름을_덜어_낸_제목은_공백으로_시작하지_않는다():
    assert story.read(entry("OpenAI, 속도 높여")).line == "OpenAI, 속도 높여"


# ── 매일 도는 단계 ────────────────────────────────────────

@pytest.fixture
def public(tmp_path, monkeypatch):
    monkeypatch.setattr(pipeline, "PUBLIC_DIR", tmp_path / "card-news")
    return tmp_path / "card-news"


def test_매일_단계는_A플러스를_그리고_명세를_파일_안에_남긴다(public, capsys):
    done = pipeline.with_image(entry(figure_plan=plan_of("change")))
    assert "figure_plan" not in done and done["image_url"] == "/card-news/new-card.png"
    assert aplus.read_plan(public / "new-card.png")["figures"][0]["kind"] == "change"
    assert "change" in capsys.readouterr().err


def test_글을_고쳐_다시_그려도_그림이_남는다(public):
    first = pipeline.with_image(entry(figure_plan=plan_of("change")))
    again = pipeline.with_image({**first, "title": "Claude 5.6, 요청당 strict 도구 상한 늘렸다"})
    assert aplus.read_plan(public / "new-card.png")["figures"][0]["kind"] == "change" and "256" in again["cover"]["alt"]


def test_다시_그릴_때_카드에서_사라진_말은_그리지_않는다(public):
    first = pipeline.with_image(entry(figure_plan=plan_of("split"), summary="옛 열쇠는 약점. 양자내성 표준은 영향이 없다."))
    assert aplus.read_plan(public / "new-card.png")["figures"]
    again = pipeline.with_image({**first, "summary": "다른 이야기", "points": []})
    assert "양자내성" not in again["cover"]["alt"]


def test_A까지_실패해도_예전_조판으로_게시한다(public, monkeypatch, capsys):
    def boom(*_a, **_k):
        raise OSError("글꼴 없음")

    monkeypatch.setattr(aplus, "make", boom)
    done = pipeline.with_image(entry(figure_plan=plan_of("change")))
    assert done["image_url"] and Image.open(public / "new-card.png").size == (800, 800)
    assert "글꼴 없음" in capsys.readouterr().err


def test_게시_자료에는_명세가_들어가지_않는다():
    from publish import render_entries

    done = {**entry(), "category": "ai", "created_at": "2026-12-26", "figure_plan": plan_of("change")}
    assert "figure" not in render_entries([done])


# ── 자동 게시에 붙는 자리 ─────────────────────────────────

RESULT = {"final_card": {"title_ko": "x"}, "proposed_entry_patch": {"title": "x"}, "recommendation": "approve_candidate"}


def test_계획을_세우다_실패해도_게시_문구는_그대로(monkeypatch, tmp_path, capsys):
    from figure import plan

    def boom(*_a, **_k):
        raise RuntimeError("뜻밖")

    monkeypatch.setattr(plan, "make", boom)
    assert auto_daily.with_figure_plan(RESULT, "원문", object(), tmp_path) == RESULT
    assert "뜻밖" in capsys.readouterr().err


def test_계획은_문구에_실려_그림_단계까지_간다(monkeypatch, tmp_path):
    from figure import plan

    monkeypatch.setattr(plan, "make", lambda *_a, **_k: {**plan_of("change"), "notes": ["까닭"]})
    got = auto_daily.with_figure_plan(RESULT, "원문", object(), tmp_path)
    assert auto_daily.apply_caption({"title": "a", "slug": "b"}, got["proposed_entry_patch"])["figure_plan"]["figures"]
    assert "까닭" in (tmp_path / "figure-plan.json").read_text(encoding="utf-8")
    assert "figure_plan" not in RESULT["proposed_entry_patch"]


# ── 캐릭터 조연 ───────────────────────────────────────────

def test_캐릭터는_기본으로_꺼져_있다():
    assert cast.enabled() is False
    plain, asked = aplus.make(entry("오픈소스 도구 공개"), None), aplus.make(entry("오픈소스 도구 공개"), None, characters=True)
    assert plain.image.tobytes() != asked.image.tobytes()


@pytest.mark.parametrize("title, who", [
    ("API 요금 인하", "token"), ("암호 취약점 공동 성명", "bug"), ("새 오픈소스 도구 공개", "open"), ("운영 AI 에이전트 만들기", "agent"),
    ("Opus 5.6, 매개변수 1조 모델 공개", "weight"), ("Datasette 필터 추가", None), ("토큰 유출 사고", "bug"), ("오픈소스 에이전트 공개", None),
])
def test_뜻이_하나로_맞을_때만_나온다(title, who):
    assert cast.who(entry(title)) == who


def test_모든_움직임이_그려진다():
    for name in event.DRAW:
        assert event.draw(story.read(entry(), motion=None, force=name)).size == (800, 800)


def test_png_는_정사각이고_설명을_담는다():
    with Image.open(io.BytesIO(aplus.png(aplus.make(entry(), None)))) as im:
        assert im.size == (800, 800) and aplus.PLAN_KEY in im.info


def test_캐릭터가_잘못돼도_그림은_그대로_나간다(monkeypatch):
    def broken(*_):
        raise OSError("깨진 파일")
    monkeypatch.setattr(aplus.cast, "add", broken)
    made = aplus.make(entry("Acme, 에이전트 도구 공개"), None, characters=True)
    assert made.kind == "A" and any("깨진 파일" in n for n in made.notes)


def test_다시_그릴_때_뺀_그림은_까닭을_남긴다(tmp_path, capsys):
    from PIL import Image, PngImagePlugin

    note = PngImagePlugin.PngInfo()
    wrong = {"kind": "number", "label": "빌드 시간", "direction": "", "items": [{"name": "", "value": "35%", "note": "", "state": "", "evidence": "cuts build times by 40% overall"}]}
    note.add_text(aplus.PLAN_KEY, json.dumps({"word": "", "motion": "", "figures": [wrong]}))
    Image.new("RGB", (8, 8)).save(tmp_path / "x.png", pnginfo=note)
    assert aplus.kept_plan({"title": "빌드 시간"}, tmp_path / "x.png")["figures"] == [] and "number" in capsys.readouterr().err


def test_이미_크게_적힌_이름은_큰_말로_되풀이하지_않는다():
    assert story.read(entry("Claude Opus 5.6, 새 도구 공개"), word="Opus 5.6", motion="open").word != "Opus 5.6"


def test_글을_고치지_않았으면_다시_그려도_그대로다(tmp_path):
    """명령은 원문의 한 줄에서, 짧은 말은 표지 문구에서 왔다. 둘 다 저장된 카드에서 다시 찾을 수 있어야 한다."""
    card = {**entry("Acme, 암호 약점 공개"), "cover": {"kind": "code", "alt": "x", "head": ["옛 암호", "약점 발견"]}}
    code = {"kind": "code", "label": "", "direction": "", "items": [{"name": "acme keys set prod", "value": "", "note": "", "state": "", "evidence": "Set a key like this: acme keys set prod"}]}
    split = {"kind": "split", "label": "", "direction": "", "items": [
        {"name": "옛 암호", "value": "", "note": "약점 발견", "state": "no", "evidence": "They found weaknesses in old ciphers."},
        {"name": "암호", "value": "", "note": "공개", "state": "ok", "evidence": "New ciphers are not affected."}]}
    made = aplus.make(card, {"word": "약점", "motion": "crack", "figures": [code]})
    for figure in (code, split):
        path = tmp_path / f"{figure['kind']}.png"
        path.write_bytes(aplus.png(aplus.Made(made.image, figure["kind"], "", {}, {"word": "약점", "motion": "crack", "figures": [figure]})))
        assert [f["kind"] for f in aplus.kept_plan(card, path)["figures"]] == [figure["kind"]]
    assert aplus.kept_plan({**card, "title": "Acme, 새 소식", "summary": "", "cover": {}}, tmp_path / "split.png")["figures"] == []      # 글에서 뺀 말은 그림에서도 뺀다


@pytest.mark.parametrize("title, who", [("Acme, 700B 모델 공개", "weight"), ("My Dot burns 1.6B tokens a day", None)])
def test_묵직이는_토큰_사용량에_나오지_않는다(title, who):
    assert aplus.cast.who(entry(title)) == who
