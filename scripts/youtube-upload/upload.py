# /// script
# requires-python = ">=3.11"
# dependencies = ["google-api-python-client>=2.150,<3", "google-auth-oauthlib>=1.2,<2"]
# ///
"""영상 한 편을 유튜브에 올린다. 쓰는 법은 README.md 에 있다.

    uv run upload.py auth                     브라우저에서 한 번 로그인한다(사람이 한다)
    uv run upload.py upload video.json        검사만 한다
    uv run upload.py upload video.json --go   실제로 올린다
    uv run upload.py thumbnail ID 그림.jpg     처리가 끝난 영상에 대표 이미지를 단다

기본은 비공개다. 유튜브는 공개 여부를 적지 않으면 공개로 올리므로 항상 명시해서 보낸다.
"""
from __future__ import annotations

import argparse
import contextlib
import fcntl
import hashlib
import http.client
import json
import os
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path

# 올리기만 할 수 있는 권한. 채널의 다른 영상을 읽거나 지우지 못한다
SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]
# 빈 값이나 상대 경로면 토큰이 저장소 안에 생길 수 있어 main 에서 절대 경로인지 확인한다
CONFIG_DIR = Path(os.environ.get("GOTECHY_YOUTUBE_DIR") or "~/.config/gotechy/youtube").expanduser()
PRIVACY = ("private", "unlisted", "public")
SCIENCE_AND_TECHNOLOGY = "28"
TITLE_MAX, DESCRIPTION_MAX, TAGS_MAX = 100, 5000, 500
CHUNK_BYTES = 8 * 1024 * 1024
VIDEO_TYPES = {".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm"}
RETRYABLE = {500, 502, 503, 504}
MAX_RETRIES = 5
FIELDS = {"video", "title", "description", "tags", "privacy", "synthetic"}


class UploadError(Exception):
    """사용자에게 그대로 보여 줄 수 있는 오류"""


class Rejected(UploadError):
    """유튜브가 거절해 영상이 올라가지 않은 것이 확실한 오류"""


@dataclass(frozen=True)
class Video:
    path: Path
    title: str
    description: str = ""
    tags: tuple[str, ...] = field(default_factory=tuple)
    privacy: str = "private"
    synthetic: bool = False

    def body(self) -> dict:
        return {
            "snippet": {
                "title": self.title,
                "description": self.description,
                "tags": list(self.tags),
                "categoryId": SCIENCE_AND_TECHNOLOGY,
                "defaultLanguage": "ko",
                "defaultAudioLanguage": "ko",
            },
            "status": {
                "privacyStatus": self.privacy,
                "selfDeclaredMadeForKids": False,
                "containsSyntheticMedia": self.synthetic,
            },
        }


def tags_length(tags: tuple[str, ...]) -> int:
    """유튜브가 세는 방식. 쉼표 자리마다 1자, 띄어쓰기가 있는 태그는 따옴표 2자를 더한다"""
    return sum(len(t) + (2 if " " in t else 0) for t in tags) + max(0, len(tags) - 1)


def without_repeats(pairs: list[tuple]) -> dict:
    """같은 항목이 두 번 나오면 뒤의 값이 조용히 이기므로 막는다"""
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("같은 항목이 두 번 나옵니다")
    return result


def read_json(path: Path) -> dict:
    try:
        value = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=without_repeats)
    except OSError as e:
        raise UploadError(f"파일을 읽지 못했습니다: {path} ({e.strerror})") from None
    except ValueError as e:  # JSONDecodeError 와 UnicodeDecodeError 도 여기에 든다
        raise UploadError(f"JSON 형식이 잘못됐습니다: {path} ({e})") from None
    if not isinstance(value, dict):
        raise UploadError(f"JSON 의 가장 바깥은 {{ }} 여야 합니다: {path}")
    return value


def load_video(meta_path: Path) -> Video:
    meta = read_json(meta_path)

    problems = []
    # 오타 난 항목을 조용히 넘기면 privacy 같은 값이 무시된다
    if unknown := sorted(set(meta) - FIELDS):
        problems.append(f"모르는 항목: {', '.join(unknown)}")
    title, description = meta.get("title", ""), meta.get("description", "")
    tags, privacy, synthetic = meta.get("tags", []), meta.get("privacy", "private"), meta.get("synthetic", False)
    if not isinstance(title, str) or not title.strip() or len(title) > TITLE_MAX:
        problems.append(f"title 은 1~{TITLE_MAX}자여야 합니다")
    if not isinstance(description, str) or len(description) > DESCRIPTION_MAX:
        problems.append(f"description 은 {DESCRIPTION_MAX}자까지입니다")
    if any(c in f"{title}{description}" for c in "<>"):
        problems.append("title 과 description 에는 < 와 > 를 쓸 수 없습니다")
    if not isinstance(tags, list) or not all(isinstance(t, str) and t.strip() for t in tags):
        problems.append("tags 는 빈 값이 없는 글자 목록이어야 합니다")
    elif tags_length(tuple(tags)) > TAGS_MAX:
        problems.append(f"tags 는 합쳐서 {TAGS_MAX}자까지입니다")
    if privacy not in PRIVACY:
        problems.append(f"privacy 는 {', '.join(PRIVACY)} 중 하나여야 합니다")
    if not isinstance(synthetic, bool):
        problems.append("synthetic 은 true 또는 false 여야 합니다")
    name = meta.get("video")
    path = meta_path.parent / name if isinstance(name, str) and name else None
    if path is None or not path.is_file() or path.stat().st_size == 0:
        problems.append(f"영상 파일이 없거나 비었습니다: {path or 'video 항목 없음'}")
    elif path.suffix.lower() not in VIDEO_TYPES:
        problems.append(f"영상은 {', '.join(VIDEO_TYPES)} 만 올릴 수 있습니다")
    if problems:
        raise UploadError("올리기 전에 고쳐야 합니다\n  - " + "\n  - ".join(problems))
    return Video(path, title.strip(), description, tuple(tags), privacy, synthetic)


def fingerprint(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def write_private(path: Path, text: str) -> None:
    """나만 읽을 수 있는 파일로 바꿔 쓴다. 쓰다 멈춰도 이전 내용이 남는다"""
    temp = path.with_suffix(".tmp")
    temp.unlink(missing_ok=True)
    with os.fdopen(os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf-8") as f:
        f.write(text)
    temp.replace(path)


def prepare_config() -> None:
    if not CONFIG_DIR.is_absolute():
        raise UploadError(f"GOTECHY_YOUTUBE_DIR 은 절대 경로여야 합니다: {CONFIG_DIR}")
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    CONFIG_DIR.chmod(0o700)


@contextlib.contextmanager
def only_one():
    """예약 실행과 직접 실행이 겹쳐 같은 영상을 두 번 올리지 않게 한다"""
    with (CONFIG_DIR / "lock").open("w") as f:
        try:
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise UploadError("다른 업로드가 진행 중입니다. 끝난 뒤 다시 실행하세요") from None
        yield


def read_ledger() -> dict:
    path = CONFIG_DIR / "uploads.json"
    return read_json(path) if path.exists() else {}


def write_ledger(ledger: dict) -> None:
    write_private(CONFIG_DIR / "uploads.json", json.dumps(ledger, ensure_ascii=False, indent=2))


def refuse_repeat(before: dict | None) -> None:
    if not before:
        return
    if before.get("id"):
        raise UploadError(f"이미 올린 영상입니다: https://youtu.be/{before['id']}\n  그래도 다시 올리려면 --again 을 붙이세요")
    raise UploadError("지난번에 올리다가 끝을 확인하지 못한 영상입니다. 유튜브 스튜디오에 이미 있는지 확인하고, 없으면 --again 을 붙여 다시 올리세요")


def credentials():
    from google.auth.exceptions import RefreshError, TransportError
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials

    token = CONFIG_DIR / "token.json"
    if not token.exists():
        raise UploadError("아직 로그인하지 않았습니다. README 대로 준비한 뒤 `uv run upload.py auth` 를 실행하세요")
    try:
        creds = Credentials.from_authorized_user_info(read_json(token), SCOPES)
    except ValueError:
        raise UploadError("로그인 파일이 잘못됐습니다. `uv run upload.py auth` 를 다시 실행하세요") from None
    if not creds.valid:
        try:
            creds.refresh(Request())
        except RefreshError:
            raise UploadError("로그인이 만료됐습니다. `uv run upload.py auth` 를 다시 실행하세요") from None
        except TransportError:
            raise UploadError("구글에 연결하지 못했습니다. 인터넷 연결을 확인하세요") from None
        write_private(token, creds.to_json())
    return creds


def service():
    from googleapiclient.discovery import build

    return build("youtube", "v3", credentials=credentials(), cache_discovery=False)


def cmd_auth() -> None:
    from google_auth_oauthlib.flow import InstalledAppFlow

    secret = CONFIG_DIR / "client_secret.json"
    if not secret.exists():
        raise UploadError(f"구글 클라우드에서 받은 파일을 여기에 두세요: {secret}")
    secret.chmod(0o600)
    try:
        flow = InstalledAppFlow.from_client_config(read_json(secret), SCOPES)
    except ValueError:
        raise UploadError(f"데스크톱 앱용 파일이 아닙니다. 구글 클라우드에서 다시 받으세요: {secret}") from None
    creds = flow.run_local_server(port=0)
    write_private(CONFIG_DIR / "token.json", creds.to_json())
    print("✓ 로그인했습니다")


def send(request, sleep=time.sleep) -> dict:
    """나눠 올리고, 잠깐의 서버 오류와 끊김은 이어서 다시 보낸다"""
    import httplib2
    from googleapiclient.errors import HttpError

    response, retries = None, 0
    while response is None:
        try:
            status, response = request.next_chunk()
            retries = 0
            if status:
                print(f"  {int(status.progress() * 100)}%")
        except (HttpError, httplib2.HttpLib2Error, http.client.HTTPException, OSError) as e:
            if isinstance(e, HttpError) and e.resp.status not in RETRYABLE:
                raise Rejected(f"유튜브가 거절했습니다 ({e.resp.status}): {e.reason}") from None
            retries += 1
            if retries > MAX_RETRIES:
                raise UploadError(f"{MAX_RETRIES}번 다시 보냈지만 실패했습니다. 유튜브 스튜디오에 올라갔는지 먼저 확인하세요") from e
            sleep(2**retries)
    return response


def cmd_upload(meta_path: Path, go: bool, again: bool, youtube=None) -> None:
    video = load_video(meta_path)
    digest = fingerprint(video.path)
    size_mb = video.path.stat().st_size / 1024 / 1024
    print(f"제목: {video.title}\n공개: {video.privacy}\n영상: {video.path} ({size_mb:.1f}MB)\n태그: {', '.join(video.tags) or '없음'}")
    if not again:
        refuse_repeat(read_ledger().get(digest))
    if not go:
        print("✓ 검사 통과. 아직 올리지 않았습니다. 올리려면 --go 를 붙이세요")
        return

    with only_one():
        ledger = read_ledger()
        if not again:
            refuse_repeat(ledger.get(digest))
        send_and_record(video, digest, ledger, youtube or service())


def send_and_record(video: Video, digest: str, ledger: dict, youtube) -> None:
    from googleapiclient.http import MediaFileUpload

    media = MediaFileUpload(str(video.path), mimetype=VIDEO_TYPES[video.path.suffix.lower()], chunksize=CHUNK_BYTES, resumable=True)
    # 시험 삼아 올린 비공개 영상까지 구독자에게 알리지 않는다
    request = youtube.videos().insert(part="snippet,status", body=video.body(), media_body=media, notifySubscribers=video.privacy == "public")
    # 보내기 전에 적어 둔다. 중간에 꺼져도 다음 실행이 모르고 또 올리지 않는다
    write_ledger({**ledger, digest: {"title": video.title, "state": "확인 필요"}})
    try:
        result = send(request)
    except Rejected:
        write_ledger(ledger)
        raise
    actual = result.get("status", {}).get("privacyStatus")
    print(f"✓ 올렸습니다: https://youtu.be/{result['id']} (공개 상태: {actual})")
    write_ledger({**ledger, digest: {"id": result["id"], "title": video.title, "privacy": actual}})
    if actual != video.privacy:
        raise UploadError(f"요청한 공개 상태({video.privacy})와 다릅니다. 유튜브 스튜디오에서 확인하세요")


def cmd_thumbnail(video_id: str, image: Path, youtube=None) -> None:
    import httplib2
    from googleapiclient.errors import HttpError
    from googleapiclient.http import MediaFileUpload

    if not image.is_file() or image.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
        raise UploadError(f"jpg 나 png 그림이 필요합니다: {image}")
    mimetype = "image/png" if image.suffix.lower() == ".png" else "image/jpeg"
    try:
        (youtube or service()).thumbnails().set(videoId=video_id, media_body=MediaFileUpload(str(image), mimetype=mimetype)).execute()
    except HttpError as e:
        raise UploadError(f"유튜브가 거절했습니다 ({e.resp.status}): {e.reason}") from None
    except (httplib2.HttpLib2Error, http.client.HTTPException, OSError) as e:
        raise UploadError(f"유튜브에 연결하지 못했습니다: {e}") from None
    print("✓ 대표 이미지를 달았습니다")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="유튜브에 영상을 올립니다")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("auth", help="한 번 로그인합니다")
    up = commands.add_parser("upload", help="영상을 검사하고 올립니다")
    up.add_argument("meta", type=Path)
    up.add_argument("--go", action="store_true", help="실제로 올립니다")
    up.add_argument("--again", action="store_true", help="이미 올린 영상도 다시 올립니다")
    thumb = commands.add_parser("thumbnail", help="처리가 끝난 영상에 대표 이미지를 답니다")
    thumb.add_argument("video_id")
    thumb.add_argument("image", type=Path)
    args = parser.parse_args(argv)
    try:
        prepare_config()
        if args.command == "auth":
            cmd_auth()
        elif args.command == "upload":
            cmd_upload(args.meta, args.go, args.again)
        else:
            cmd_thumbnail(args.video_id, args.image)
    except UploadError as e:
        print(f"✗ {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
