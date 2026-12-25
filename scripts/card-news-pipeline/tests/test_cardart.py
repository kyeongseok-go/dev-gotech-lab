"""카드 그림 조판: 주인공을 틀리지 않고, 로고를 바꾸지 않고, 어떤 카드가 와도 그림이 나온다."""
from __future__ import annotations

import io
import json
import re
from pathlib import Path

import pytest

pytest.importorskip("PIL")
from PIL import Image, ImageChops  # noqa: E402

from cardart import glyphs, layouts, logos, news, render, subject  # noqa: E402

CONFIG = subject.load_config()
BRANDS = CONFIG["brands"]


def card(title: str, link: str = "https://example.com/a", **more) -> dict:
    return {"id": 9001, "title": title, "summary": "", "tags": [], "external_link": link, **more}


@pytest.fixture(autouse=True)
def no_network(monkeypatch, tmp_path):
    """시험은 인터넷에 나가지 않는다. 받아야 하는 로고는 이름 글자로 대신한다."""
    def refuse(*_args, **_kwargs):
        raise logos.requests.ConnectionError("시험에서는 받지 않음")

    monkeypatch.setattr(logos.requests, "get", refuse)
    monkeypatch.setattr(logos, "CACHE", tmp_path)


# ── 주인공 ────────────────────────────────────────────────

@pytest.mark.parametrize("title, link, key", [
    ("Claude Opus 5.6, 지능 지수 1위 올라", "https://simonwillison.net/x", "claude"),
    ("Anthropic announces Explore, a Claude artifacts app store", "https://claude.com/x", "claude"),
    ("Introducing GPT‑6.3 Astra", "https://openai.com/index/x", "openai"),
    ("Introducing mid-conversation instructions in the Gemini API", "https://blog.google/x", "gemini"),
    ("운영자의 시간을 아끼는 AI 에이전트 1부", "https://d2.naver.com/helloworld/1", "naver"),
    ("datasette-llm 0.3a0", "https://simonwillison.net/x", "datasette"),
    ("v2.1.228", "https://github.com/anthropics/claude-code/releases/tag/v2.1.228", "claude"),
])
def test_finds_the_company_the_news_is_about(title, link, key):
    assert subject.find(card(title, link)).key == key


@pytest.mark.parametrize("title, link", [
    ("llm-gemini 0.38", "https://simonwillison.net/x"),                     # 제3자 플러그인
    ("Ask HN: Anthropic is accusing my company of distilling", "https://news.ycombinator.com/item?id=1"),
    ("I pushed Kimi K3 onto one CPU with 8 GB of RAM", "https://www.reddit.com/r/x"),      # 개인 경험담
    ("Swift1.5-Qwen3.8-Flash-Next is phenomenal", "https://www.reddit.com/r/x"),           # 남이 고친 모델
    ("I found a WordPress RCEs with GPT5.6 and $25", "https://slcyber.io/x"),
    ("Three LLM inflection points in twelve months", "https://simonwillison.net/x"),
    ("zai-org/GLM-5.3 · Hugging Face", "https://huggingface.co/zai-org/GLM-5.3"),          # 올라온 곳일 뿐
])
def test_never_borrows_a_logo_from_a_company_only_mentioned(title, link):
    found = subject.find(card(title, link))
    assert found.key not in BRANDS


def test_company_in_the_summary_or_tags_is_not_the_subject():
    c = card("Faster builds for everyone", summary="OpenAI and Google both use it", tags=["NVIDIA"])
    assert subject.find(c).key is None


def test_two_companies_side_by_side_share_the_name_without_a_logo():
    found = subject.find(card("Quoting Joint statement from OpenAI and Anthropic"))
    assert found.name == "OpenAI\nAnthropic" and found.use == "text"


def test_translated_title_falls_back_to_the_original():
    c = card("새 추론 모델 공개", original_title="Introducing Kimi K3.1 Pro")
    assert subject.find(c).key == "kimi"


# ── 로고 규정 ─────────────────────────────────────────────

@pytest.mark.parametrize("key", BRANDS)
def test_every_brand_records_what_was_checked(key):
    b = BRANDS[key]
    assert b["use"] in ("lead", "small", "text") and b["looks"]
    assert b["rule"]["checked"] and b["rule"]["note"]
    if b["use"] == "text":
        assert not any(look.get("logo") for look in b["looks"])
        return
    assert b["source"].startswith("https://") and b["rule"]["url"].startswith("https://")
    for look in b["looks"]:
        assert (logos.ASSETS / look["logo"]).is_file() or look["logo"] in b["fetch"]


def test_no_stray_logo_files():
    used = {look["logo"] for b in BRANDS.values() for look in b["looks"] if look.get("logo")}
    assert {p.name for p in logos.ASSETS.glob("*.png")} <= used


def test_naver_logo_is_not_kept_in_the_repository():
    assert not list(logos.ASSETS.glob("naver*"))


def test_changed_or_blocked_download_becomes_the_name(monkeypatch):
    class Page:
        content = b"<html>moved</html>"

    monkeypatch.setattr(logos.requests, "get", lambda *a, **k: Page())
    image, scene = render.draw(card("x", "https://d2.naver.com/helloworld/1"))
    assert scene.logo is None and scene.name == "NAVER" and image.size == (800, 800)


def test_logo_keeps_its_colors_and_shape():
    """조판과 PNG 저장을 거친 뒤에도 흰 바탕 위 로고의 색이 원본과 같다."""
    _, scene = render.draw({**card("Gemini 4 Neon"), "id": 9000})
    small = scene.logo.resize((250, round(250 * scene.logo.height / scene.logo.width)))
    flat = Image.new("RGB", small.size, "white")
    flat.paste(small, mask=small.getchannel("A"))
    saved = Image.open(io.BytesIO(render.png(flat))).convert("RGB")
    assert max(high for _, high in ImageChops.difference(flat, saved).getextrema()) <= render.COLOR_DRIFT


# ── 소식 읽기 ─────────────────────────────────────────────

@pytest.mark.parametrize("title, kind, big", [
    ("Claude 5.6, JSON 출력 보장 사라졌다", "release", "5.6"),
    ("Claude Opus 5.6, 지능 지수 1위 올라", "research", "1위"),
    ("API 요금 $25로 인하", "price", "$25"),
    ("인터넷 암호 일부에서 약점 발견", "security", ""),
    ("ttok 0.4", "release", "0.4"),
    ("Broadcom 3.5GW 칩 딜", "company", ""),
])
def test_reads_kind_and_the_big_number(title, kind, big):
    found = news.read(card(title), "이름")
    assert (found.kind, found.big) == (kind, big)


def test_english_only_title_is_not_set_as_a_headline():
    assert news.read(card("Introducing something new for everyone"), "이름").head == ()


def test_glyph_rules_only_use_pictures_that_exist():
    assert {name for name, _ in news.GLYPH_RULES} <= set(glyphs.GLYPHS)
    assert {name for name, _ in news.KIND_RULES} <= set(layouts.LAYOUTS)


# ── 그리기 ────────────────────────────────────────────────

@pytest.mark.parametrize("title", ["", "가", "👀🔥", "가나다라마바사" * 12, "A" * 90, "$1,234,567,890.99M 투자", "日本語のタイトル 0.1"])
def test_any_title_gives_a_picture(title):
    image, _ = render.draw(card(title))
    assert image.size == (800, 800)


@pytest.mark.parametrize("kind", layouts.LAYOUTS)
def test_every_layout_is_square_and_light(kind):
    scene = render.scene_of(card("Claude Opus 5.6, 지능 지수 1위 올라"))
    page = render.Page(scene.bg)
    layouts.LAYOUTS[kind](page, scene)
    data = render.png(page.finish())
    assert Image.open(io.BytesIO(data)).size == (800, 800) and len(data) < 160_000


def test_same_card_gives_the_same_file():
    c = card("Kimi K3.1 Pro 공개")
    assert render.png(render.draw(c)[0]) == render.png(render.draw(c)[0])


def test_cover_names_the_trademark_owner_only_when_a_logo_is_shown():
    gemini, claude = card("Gemini 4 Neon"), card("Claude 5.6 공개")
    assert render.cover_of(gemini, render.scene_of(gemini))["logo"] == {"name": "Gemini", "owner": "Google", "credit": "Source: Google"}
    assert "logo" not in render.cover_of(claude, render.scene_of(claude))


def test_daily_step_writes_png_where_the_workflow_commits(tmp_path, monkeypatch):
    import pipeline

    monkeypatch.setattr(pipeline, "PUBLIC_DIR", tmp_path / "public" / "card-news")
    done = pipeline.run_backfill([card("Claude 5.6, JSON 출력 보장 사라졌다", slug="new-card")])[0]
    assert done["image_url"] == "/card-news/new-card.png"
    assert (tmp_path / "public" / "card-news" / "new-card.png").is_file()
    json.dumps(done)
    workflow = Path(__file__).resolve().parents[3] / ".github" / "workflows"
    text = "".join(p.read_text(encoding="utf-8") for p in workflow.glob("*card*news*"))
    assert re.search(r"public/card-news/\*\.png", text)


@pytest.mark.parametrize("title,big", [("Veo 3.1, 모든 계정 무료 개방", "무료"), ("Advancing price-performance with GPT-5.6", ""), ("Astra 가격 20% 인하", "20%")])
def test_a_version_number_never_sits_on_the_price_tag(title, big):
    found = news.read(card(title, "https://example.com/x"), "")
    assert found.kind == "price" and found.big == big


def test_llama_server_is_not_a_meta_product():
    for title in ("Mac용 llama-server 번들 플러그인", "llama.cpp v1.0.0 공개", "LlamaIndex 업데이트"):
        assert render.draw(card(title, "https://example.com/x"))[1].name != "Meta"
    assert render.draw(card("Llama 4 405B 공개", "https://example.com/x"))[1].name == "Meta"


def test_white_panels_keep_readable_words_for_every_brand_color():
    """흰 판에 흰 글자가 놓이면 그림이 비어 보인다(2026-12 Qwen 카드)."""
    for number in range(4):
        image, _ = render.draw({**card("Qwen 에이전트 프레임워크 만들기", "https://example.com/x"), "id": number})
        panel = image.convert("L").crop((110, 240, 680, 660))
        dark = sum(panel.histogram()[:110]) / (panel.width * panel.height)
        assert dark > 0.02, number
