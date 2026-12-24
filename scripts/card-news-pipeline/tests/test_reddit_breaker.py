"""Reddit 연속 실패 차단: 막힌 날에는 앞의 몇 곳만 두드리고 멈춘다. 네트워크와 대기는 모두 대체한다."""
from __future__ import annotations

import datetime
import sys
from pathlib import Path

import pytest

requests = pytest.importorskip("requests")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib" / "sources"))
import reddit  # noqa: E402

SUBS = ["a", "b", "c", "d", "e", "f", "g"]
DAY = datetime.date.fromordinal(7 * 100_000)  # 나머지 0 → 목록 첫 곳부터 시작


def post(sub: str) -> "reddit.RedditPost":
    return reddit.RedditPost(id=sub, subreddit=sub, title=sub, selftext="", score=900, num_comments=0, created_utc=0,
                             permalink="", url="", author="", flair=None)


@pytest.fixture
def network(monkeypatch):
    """down 에 든 곳은 404. (요청한 곳, 대기한 초) 를 기록한다."""
    asked: list[str] = []
    slept: list[float] = []
    down: set[str] = set()

    def fetch(sub, limit, time_filter):
        asked.append(sub)
        if sub in down:
            raise requests.exceptions.HTTPError("404 Client Error")
        return [post(sub)]

    monkeypatch.setattr(reddit, "_get_token", lambda: None)
    monkeypatch.setattr(reddit, "fetch_subreddit", fetch)
    monkeypatch.setattr(reddit.time, "sleep", slept.append)
    return asked, slept, down


def test_all_healthy_collects_everything(network):
    asked, slept, _ = network
    assert len(reddit.fetch_all(SUBS, today=DAY)) == 7
    assert asked == SUBS
    assert len(slept) == 6  # 마지막 뒤에는 기다리지 않는다


def test_stops_after_consecutive_failures_and_logs_what_was_skipped(network, capsys):
    asked, slept, down = network
    down.update(SUBS)
    assert reddit.fetch_all(SUBS, today=DAY) == []
    assert asked == ["a", "b"]
    assert len(slept) == 1
    err = capsys.readouterr().err
    assert err.count("404") >= 2
    assert "건너뜀" in err and all(s in err for s in ["c", "d", "e", "f", "g"])


def test_success_resets_the_count(network):
    asked, _, down = network
    down.update({"a", "c", "e"})
    assert {p.subreddit for p in reddit.fetch_all(SUBS, today=DAY)} == {"b", "d", "f", "g"}
    assert asked == SUBS


def test_start_rotates_daily_so_two_dead_subs_do_not_block_the_rest_forever(network):
    asked, _, down = network
    down.update({"a", "b"})
    assert reddit.fetch_all(SUBS, today=DAY) == []
    asked.clear()
    assert len(reddit.fetch_all(SUBS, today=DAY + datetime.timedelta(days=2))) == 5
    assert asked[0] == "c"
