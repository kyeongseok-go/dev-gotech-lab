"""auto_daily: --claude-caption 은 기본 꺼짐이고, 꺼져 있으면 기존 동작과 같다."""
from __future__ import annotations

import datetime as real_datetime
import json
import sys
import types
from pathlib import Path

import pytest

import auto_daily

PICKED = {
    "source": "rss",
    "title": "  Introducing Widget 2 for Agents  ",
    "summary": "x" * 300,
    "link": "https://acme.dev/w2",
    "_slug": "introducing-widget-2-for-agents",
    "_url": "https://acme.dev/w2",
    "weight": 1.0,
}


def test_flag_defaults_off():
    assert auto_daily.parse_args([]).claude_caption is False
    assert auto_daily.parse_args([]).caption_out_dir is None
    assert auto_daily.parse_args(["--claude-caption"]).claude_caption is True


def test_build_entry_unchanged():
    entry = auto_daily.build_entry(dict(PICKED), 185, "2026-10-03")
    assert entry == {
        "id": 185,
        "slug": "introducing-widget-2-for-agents",
        "title": "Introducing Widget 2 for Agents",
        "summary": "x" * 240,
        "content": "",
        "category": "news",
        "external_link": "https://acme.dev/w2",
        "tags": ["Introducing", "Widget", "Agents"],
        "created_at": "2026-10-03",
        "span": "",
        "theme": "agent",
    }


@pytest.fixture
def fake_daily(monkeypatch, tmp_path):
    """외부 명령·page.tsx·실제 날짜 파일을 건드리지 않도록 main 의 의존성을 바꾼다."""
    fixed = real_datetime.date(1999, 1, 1)
    fake_dt = types.SimpleNamespace(date=types.SimpleNamespace(today=lambda: fixed))
    monkeypatch.setattr(auto_daily, "datetime", fake_dt)
    monkeypatch.setattr(auto_daily, "existing_slugs_and_max_id", lambda: (set(), 184))
    cmds: list[list[str]] = []

    def fake_run(cmd):
        cmds.append(cmd)
        if "collect" in cmd:
            Path(cmd[cmd.index("--output") + 1]).write_text(json.dumps([PICKED]))

    monkeypatch.setattr(auto_daily, "run", fake_run)
    caption_calls: list[tuple] = []
    monkeypatch.setattr(auto_daily, "run_claude_caption", lambda *a: caption_calls.append(a))
    yield cmds, caption_calls
    for name in ("news_daily_1999-01-01.json", "entry_1999-01-01.json"):
        Path("/tmp", name).unlink(missing_ok=True)


def test_main_without_flag_runs_original_steps_only(fake_daily, monkeypatch):
    cmds, caption_calls = fake_daily
    for mod in [m for m in sys.modules if m == "caption" or m.startswith("caption.")]:
        monkeypatch.delitem(sys.modules, mod)  # 테스트 뒤 복원
    assert auto_daily.main([]) == 0
    assert caption_calls == []
    assert [c[3] if c[0] == "uv" else c[1] for c in cmds] == [
        str(auto_daily.LIB / "pipeline.py"),
        str(auto_daily.LIB / "pipeline.py"),
        str(auto_daily.LIB / "merge_and_publish.py"),
        str(auto_daily.LIB / "publish.py"),
    ]
    assert not any(m.startswith("caption") for m in sys.modules)  # 옵트인 모듈을 불러오지도 않음
    written = json.loads(Path("/tmp/entry_1999-01-01.json").read_text())
    assert written[0]["title"] == "Introducing Widget 2 for Agents"


def test_main_with_flag_adds_caption_but_keeps_publish_steps(fake_daily, tmp_path):
    cmds, caption_calls = fake_daily
    assert auto_daily.main(["--claude-caption", "--caption-out-dir", str(tmp_path)]) == 0
    assert len(caption_calls) == 1 and caption_calls[0][2] == tmp_path
    assert len(cmds) == 4  # 게시 단계는 그대로


@pytest.mark.parametrize("flags", [[], ["--auto-publish"]])
@pytest.mark.parametrize("days_ago, code", [(1, 0), (30, 1)])
def test_empty_pool_fails_only_when_cards_are_stale(fake_daily, monkeypatch, flags, days_ago, code):
    """수집이 0건인 날이 이어지는데 초록불로 끝나던 문제."""
    cmds, _ = fake_daily
    today = real_datetime.date(1999, 1, 1)
    monkeypatch.setattr(auto_daily, "rank_candidates", lambda *a: [])
    monkeypatch.setattr(auto_daily, "last_published_date", lambda: today - real_datetime.timedelta(days=days_ago))
    assert auto_daily.main(flags) == code
    assert len(cmds) == 1  # 수집만 하고 게시 단계로 가지 않는다


def test_run_claude_caption_never_raises(monkeypatch, tmp_path, capsys):
    import caption.runner

    def boom(*a, **k):
        raise RuntimeError("explode")

    monkeypatch.setattr(caption.runner, "run_items", boom)
    auto_daily.run_claude_caption(dict(PICKED), "1999-01-01", tmp_path)
    assert "claude-caption 실패" in capsys.readouterr().err


# ── 4-2: 후보 선정 규칙 ─────────────────────────────────────

@pytest.mark.parametrize("title", [
    "datasette 1.0a48",
    "datasette-llama-server-mac 1.1.1a0",
    "datasette-llm 0.3a0",
    "v2.1.228",
])
def test_version_only_title_penalized(title):
    base = {"source": "rss", "weight": 1.0, "summary": ""}
    assert auto_daily.priority_score({**base, "title": title}) < auto_daily.priority_score(
        {**base, "title": "Datasette adds GraphQL support"}
    )


@pytest.mark.parametrize("title", [
    "Introducing GPT‑6.3 Astra",
    "Qwen/Qwen3.8-27B · released",
    "DeepSeek V4 Pro 0813 (on OpenRouter)",
])
def test_normal_titles_not_version_only(title):
    assert not auto_daily._VERSION_ONLY_RE.match(title)


def test_same_host_penalty_prefers_other_source():
    a = {"source": "rss", "weight": 1.0, "title": "Some agent framework launched",
         "link": "https://simonwillison.net/2026/Dec/9/x/"}
    b = {**a, "link": "https://openai.com/index/y", "weight": 0.9}
    recent = ["simonwillison.net", "simonwillison.net"]
    picked = auto_daily.pick_best([a, b], set(), recent)
    assert auto_daily.host_of(picked["_url"]) == "openai.com"


def test_host_of_groups_reddit():
    assert auto_daily.host_of("https://i.redd.it/abc.png") == "reddit.com"
    assert auto_daily.host_of("https://www.reddit.com/r/x") == "reddit.com"
    assert auto_daily.host_of("https://www.anthropic.com/news") == "anthropic.com"


def test_clean_summary_strips_hn_meta():
    raw = ("Article URL: https://claude.com/resources/articles/explore-artifacts "
           "Comments URL: https://news.ycombinator.com/item?id=50829443 Points: 160 # Comments: 122")
    assert auto_daily.clean_summary(raw) == ""
    picked = {**PICKED, "summary": raw}
    assert auto_daily.build_entry(picked, 1, "2026-12-13")["summary"] == "Introducing Widget 2 for Agents"


# ── 4-1: --auto-publish (검사 통과분만 게시) ─────────────────

def _pool(*slugs, host="https://acme.dev/"):
    return [{"source": "rss", "title": s, "link": host + s, "_url": host + s, "_slug": s} for s in slugs]


PATCH = {"title": "위젯 2 공개", "summary": "사실 1. 사실 2.", "tags": ["위젯", "에이전트", "출시"], "category": "dev"}


def _result(rec):
    return {"status": "pending_review", "recommendation": rec, "proposed_entry_patch": PATCH, "cost_total_usd": 0.01}


def test_auto_publish_flag_defaults_off():
    args = auto_daily.parse_args([])
    assert args.auto_publish is False
    assert args.max_attempts == 3


def test_select_returns_first_approved(tmp_path):
    seen = []

    def run_one(p):
        seen.append(p["_slug"])
        return _result("approve_candidate" if p["_slug"] == "b" else "needs_edit")

    picked, patch = auto_daily.select_with_caption(_pool("a", "b", "c"), 3, tmp_path, run_one=run_one)
    assert picked["_slug"] == "b" and patch == PATCH
    assert seen == ["a", "b"]


def test_select_gives_up_after_max_attempts(tmp_path):
    seen = []

    def run_one(p):
        seen.append(p["_slug"])
        return _result("reject")

    assert auto_daily.select_with_caption(_pool("a", "b", "c", "d"), 3, tmp_path, run_one=run_one) is None
    assert seen == ["a", "b", "c"]


def test_select_skips_reddit_without_counting(tmp_path):
    seen = []
    pool = _pool("r1", "r2", host="https://www.reddit.com/r/x/") + _pool("a")

    def run_one(p):
        seen.append(p["_slug"])
        return _result("approve_candidate")

    picked, _ = auto_daily.select_with_caption(pool, 1, tmp_path, run_one=run_one)
    assert picked["_slug"] == "a" and seen == ["a"]


def test_select_continues_after_exception(tmp_path):
    def run_one(p):
        if p["_slug"] == "a":
            raise TimeoutError("api timeout")
        return _result("approve_candidate")

    picked, _ = auto_daily.select_with_caption(_pool("a", "b"), 3, tmp_path, run_one=run_one)
    assert picked["_slug"] == "b"


def test_select_raises_without_client(tmp_path):
    choice = types.SimpleNamespace(client=None, path="none", reason="키 없음")
    with pytest.raises(auto_daily.NoClaudeClient):
        auto_daily.select_with_caption(_pool("a"), 3, tmp_path, client_choice=choice)


def test_apply_caption_keeps_identity_fields():
    entry = auto_daily.build_entry(dict(PICKED), 300, "2026-12-14")
    out = auto_daily.apply_caption(entry, PATCH)
    assert (out["id"], out["slug"], out["external_link"]) == (entry["id"], entry["slug"], entry["external_link"])
    assert out["title"] == "위젯 2 공개" and out["category"] == "dev" and out["tags"] == PATCH["tags"]
    assert auto_daily.apply_caption(entry, {**PATCH, "category": "weird"})["category"] == entry["category"]
