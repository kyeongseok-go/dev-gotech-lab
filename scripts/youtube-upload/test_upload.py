"""네트워크 없이 도는 시험:  uv run --with pytest --with google-api-python-client --with google-auth-oauthlib pytest"""
import fcntl
import http.client
import json
import stat

import httplib2
import pytest
from googleapiclient.errors import HttpError

import upload


class Response(dict):
    def __init__(self, status):
        super().__init__(status=str(status))
        self.status, self.reason = status, "시험 오류"


def http_error(status):
    return HttpError(Response(status), b"{}")


class FakeYouTube:
    """videos().insert() 를 흉내 낸다. steps 는 next_chunk 가 차례로 돌려주거나 던질 값"""

    def __init__(self, steps):
        self.steps, self.calls = list(steps), []

    def videos(self):
        return self

    def insert(self, **kwargs):
        self.calls.append(kwargs)
        return self

    def next_chunk(self):
        step = self.steps.pop(0)
        if isinstance(step, BaseException):
            raise step
        return step


def done(privacy="private"):
    return (None, {"id": "abc123", "status": {"privacyStatus": privacy}})


@pytest.fixture(autouse=True)
def config(tmp_path, monkeypatch):
    monkeypatch.setattr(upload, "CONFIG_DIR", tmp_path / "config")
    upload.prepare_config()
    return tmp_path / "config"


@pytest.fixture
def meta(tmp_path):
    (tmp_path / "a.mp4").write_bytes(b"video")

    def write(**changes):
        path = tmp_path / "video.json"
        path.write_text(json.dumps({"video": "a.mp4", "title": "제목", **changes}), encoding="utf-8")
        return path

    return write


def test_공개_여부를_안_적으면_비공개로_명시해서_보낸다(meta):
    youtube = FakeYouTube([done()])
    upload.cmd_upload(meta(), go=True, again=False, youtube=youtube)
    call = youtube.calls[0]
    assert call["body"]["status"]["privacyStatus"] == "private"
    assert call["body"]["status"]["selfDeclaredMadeForKids"] is False
    assert call["notifySubscribers"] is False


def test_go_가_없으면_올리지_않는다(meta, config, capsys):
    youtube = FakeYouTube([])
    upload.cmd_upload(meta(), go=False, again=False, youtube=youtube)
    assert youtube.calls == []
    assert list(config.iterdir()) == []
    assert "아직 올리지 않았습니다" in capsys.readouterr().out


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"title": ""}, "title"),
        ({"title": "가" * 101}, "title"),
        ({"title": "a<b"}, "< 와 >"),
        ({"description": "가" * 5001}, "description"),
        ({"tags": ["가" * 300, "나" * 300]}, "tags"),
        ({"tags": "하나"}, "tags"),
        ({"privacy": "Public"}, "privacy"),
        ({"privcy": "public"}, "모르는 항목: privcy"),
        ({"video": "없음.mp4"}, "영상 파일"),
        ({"synthetic": "false"}, "synthetic"),
    ],
)
def test_잘못된_값은_올리기_전에_막는다(meta, changes, message):
    with pytest.raises(upload.UploadError, match=message):
        upload.load_video(meta(**changes))


def test_태그_길이는_유튜브_방식으로_센다():
    assert upload.tags_length(("ab", "c d")) == 2 + 1 + 3 + 2
    assert upload.tags_length(()) == 0


def test_같은_영상은_두_번_올리지_않는다(meta):
    upload.cmd_upload(meta(), go=True, again=False, youtube=FakeYouTube([done()]))
    second = FakeYouTube([done()])
    with pytest.raises(upload.UploadError, match="이미 올린 영상"):
        upload.cmd_upload(meta(title="다른 제목"), go=True, again=False, youtube=second)
    assert second.calls == []
    upload.cmd_upload(meta(), go=True, again=True, youtube=second)
    assert len(second.calls) == 1


def test_기록은_나만_읽을_수_있다(meta, config):
    upload.cmd_upload(meta(), go=True, again=False, youtube=FakeYouTube([done()]))
    assert stat.S_IMODE((config / "uploads.json").stat().st_mode) == 0o600


def test_요청과_다른_공개_상태면_기록하고_알린다(meta):
    with pytest.raises(upload.UploadError, match="공개 상태"):
        upload.cmd_upload(meta(), go=True, again=False, youtube=FakeYouTube([done("public")]))
    assert next(iter(upload.read_ledger().values()))["privacy"] == "public"


def test_잠깐의_오류는_이어서_보내고_거절은_바로_멈춘다():
    waits = []
    request = FakeYouTube([http_error(503), ConnectionResetError(), done()])
    assert upload.send(request, sleep=waits.append)["id"] == "abc123"
    assert waits == [2, 4]
    with pytest.raises(upload.UploadError, match="거절"):
        upload.send(FakeYouTube([http_error(403)]), sleep=waits.append)
    lost = [httplib2.ServerNotFoundError(), http.client.IncompleteRead(b""), done()]
    assert upload.send(FakeYouTube(lost), sleep=waits.append)["id"] == "abc123"
    with pytest.raises(upload.UploadError, match="다시 보냈지만"):
        upload.send(FakeYouTube([http_error(500)] * 9), sleep=waits.append)


def test_로그인_전에는_방법을_알려_준다(meta, capsys):
    assert upload.main(["upload", str(meta()), "--go"]) == 1
    assert "upload.py auth" in capsys.readouterr().err


def test_끝을_확인하지_못한_영상은_다시_올리지_않는다(meta):
    # 올리는 도중 꺼진 경우. 유튜브에는 올라가 있을 수 있다
    with pytest.raises(KeyboardInterrupt):
        upload.cmd_upload(meta(), go=True, again=False, youtube=FakeYouTube([KeyboardInterrupt()]))
    second = FakeYouTube([done()])
    with pytest.raises(upload.UploadError, match="끝을 확인하지 못한"):
        upload.cmd_upload(meta(), go=True, again=False, youtube=second)
    assert second.calls == []


def test_거절된_영상은_고쳐서_바로_다시_올릴_수_있다(meta):
    with pytest.raises(upload.UploadError, match="거절"):
        upload.cmd_upload(meta(), go=True, again=False, youtube=FakeYouTube([http_error(400)]))
    upload.cmd_upload(meta(), go=True, again=False, youtube=FakeYouTube([done()]))
    assert next(iter(upload.read_ledger().values()))["id"] == "abc123"


def test_동시에_두_번_실행하면_하나만_올린다(meta, config):
    youtube = FakeYouTube([done()])
    with (config / "lock").open("w") as other:
        fcntl.flock(other, fcntl.LOCK_EX)
        with pytest.raises(upload.UploadError, match="진행 중"):
            upload.cmd_upload(meta(), go=True, again=False, youtube=youtube)
    assert youtube.calls == []


def test_같은_항목이_두_번_나오면_막는다(tmp_path):
    path = tmp_path / "video.json"
    path.write_text('{"privacy": "private", "privacy": "public"}', encoding="utf-8")
    with pytest.raises(upload.UploadError, match="두 번"):
        upload.load_video(path)


def test_영상이_아닌_파일은_보내지_않는다(meta, tmp_path):
    (tmp_path / "token.json").write_text("{}")
    with pytest.raises(upload.UploadError, match="만 올릴 수 있습니다"):
        upload.load_video(meta(video="token.json"))


def test_설정_폴더는_절대_경로이고_나만_연다(config, monkeypatch):
    assert stat.S_IMODE(config.stat().st_mode) == 0o700
    monkeypatch.setattr(upload, "CONFIG_DIR", upload.Path("."))
    with pytest.raises(upload.UploadError, match="절대 경로"):
        upload.prepare_config()


@pytest.mark.parametrize("content", ["{", "{}"])
def test_깨진_로그인_파일은_다시_로그인하라고_알린다(meta, config, capsys, content):
    (config / "token.json").write_text(content)
    assert upload.main(["upload", str(meta()), "--go"]) == 1
    assert capsys.readouterr().err.startswith("✗")
