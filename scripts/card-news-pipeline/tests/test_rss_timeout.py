"""응답하지 않는 피드가 하루 실행을 붙잡지 않는지 본다. 이 컴퓨터 안의 작은 서버만 쓴다."""
from __future__ import annotations

import socket
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

pytest.importorskip("feedparser")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib" / "sources"))
import rss_aggregator as rss  # noqa: E402

FEED = """<?xml version="1.0" encoding="{enc}"?><rss version="2.0"><channel><title>t</title>
<item><title>한글 제목</title><link>https://example.com/a</link><description>본문</description></item>
</channel></rss>"""


def feed(url: str, name: str = "시험") -> dict:
    return {"name": name, "url": url, "enabled": True}


@pytest.fixture
def silent():
    """연결은 받지만 아무 말도 하지 않는 서버"""
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        s.listen(8)
        yield f"http://127.0.0.1:{s.getsockname()[1]}/feed"


@pytest.fixture
def serve():
    servers = []

    def start(body: bytes, status: int = 200, content_type: str = "application/xml", chunk_delay: float = 0.0):
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):  # noqa: N802
                self.send_response(status)
                self.send_header("Content-Type", content_type)
                self.end_headers()
                try:
                    if not chunk_delay:
                        self.wfile.write(body)
                        return
                    for i in range(len(body)):
                        self.wfile.write(body[i:i + 1])
                        self.wfile.flush()
                        time.sleep(chunk_delay)
                except OSError:
                    pass

            def log_message(self, *args):
                pass

        server = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        servers.append(server)
        return f"http://127.0.0.1:{server.server_port}/feed"

    yield start
    for server in servers:
        server.shutdown()
        server.server_close()


def test_silent_feed_is_given_up_quickly(silent, monkeypatch):
    monkeypatch.setattr(rss, "FEED_TIMEOUT", 0.2)
    started = time.monotonic()
    with pytest.raises(rss.FeedTimeout):
        rss.fetch_feed(feed(silent), 48, 5)
    assert time.monotonic() - started < 3


def test_dripping_feed_is_cut_off(serve, monkeypatch):
    """조금씩 계속 보내서 연결이 끊기지 않는 곳도 전체 시간으로 끊는다"""
    monkeypatch.setattr(rss, "FEED_DEADLINE", 0.4)
    url = serve(FEED.format(enc="utf-8").encode(), chunk_delay=0.05)
    started = time.monotonic()
    with pytest.raises(rss.FeedTimeout):
        rss.fetch_feed(feed(url), 48, 5)
    assert time.monotonic() - started < 3


def test_timed_out_feed_is_not_retried_and_the_rest_continue(silent, serve, monkeypatch, capsys):
    monkeypatch.setattr(rss, "FEED_TIMEOUT", 0.2)
    slept: list[float] = []
    monkeypatch.setattr(rss.time, "sleep", slept.append)
    good = serve(FEED.format(enc="utf-8").encode())
    posts = rss.fetch_all({"feeds": [feed(silent, "멈춘 곳"), feed(good, "멀쩡한 곳")]})
    assert [p.feed_name for p in posts] == ["멀쩡한 곳"]
    assert 5 not in slept
    assert "멈춘 곳 skipped" in capsys.readouterr().err


def test_server_error_is_still_retried_once(serve, monkeypatch):
    slept: list[float] = []
    monkeypatch.setattr(rss.time, "sleep", slept.append)
    assert rss.fetch_all({"feeds": [feed(serve(b"oops", status=502))]}) == []
    assert slept.count(5) == 1


def test_charset_in_header_is_respected(serve):
    """직접 받아 넘겨도 예전처럼 머리글의 글자 집합을 따른다"""
    body = FEED.format(enc="euc-kr").encode("euc-kr")
    url = serve(body, content_type="application/xml; charset=euc-kr")
    assert rss.fetch_feed(feed(url), 48, 5)[0].title == "한글 제목"
