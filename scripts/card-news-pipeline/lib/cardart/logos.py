"""공식 로고 파일. 저장소에 둔 것은 그대로 읽고, 재배포를 막는 곳은 만들 때 공식 주소에서 받아 확인한다."""
from __future__ import annotations

import hashlib
import io
import os
import sys
from pathlib import Path
from typing import Any, Mapping

import requests
from PIL import Image

ASSETS = Path(__file__).resolve().parents[2] / "assets" / "brand-logos"
CACHE = Path(os.environ.get("CARD_LOGO_CACHE", "~/.cache/gotechy-card-logos")).expanduser()
TIMEOUT = 15
AGENT = "Mozilla/5.0 (compatible; card-image-builder)"


def _download(name: str, spec: Mapping[str, str]) -> bytes | None:
    """공식 주소에서 받는다. 내용이 확인해 둔 파일과 다르면(교체·오류 화면) 쓰지 않는다."""
    kept = CACHE / name
    try:
        data = kept.read_bytes() if kept.exists() else requests.get(spec["url"], timeout=TIMEOUT, headers={"User-Agent": AGENT}).content
    except (OSError, requests.RequestException) as e:
        print(f"[cardart] 로고를 받지 못해 이름을 글자로 적음: {name} ({type(e).__name__})", file=sys.stderr)
        return None
    if hashlib.sha256(data).hexdigest() != spec["sha256"]:
        kept.unlink(missing_ok=True)
        print(f"[cardart] 로고 파일이 확인해 둔 것과 달라 이름을 글자로 적음: {name}", file=sys.stderr)
        return None
    if not kept.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        kept.write_bytes(data)
    return data


def load(config: Mapping[str, Any], name: str | None) -> Image.Image | None:
    """로고 그림. 없거나 받을 수 없으면 None(이름을 글자로 적는다)."""
    if not name:
        return None
    if spec := (config.get("fetch") or {}).get(name):
        data = _download(name, spec)
        return Image.open(io.BytesIO(data)).convert("RGBA") if data else None
    path = ASSETS / name
    return Image.open(path).convert("RGBA") if path.is_file() else None
