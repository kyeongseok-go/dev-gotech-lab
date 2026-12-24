"""테스트 공통: 스크립트 폴더를 import 경로에 올리고, 저장소 밖(임시 폴더)에서만 쓰게 한다."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import make  # noqa: E402


@pytest.fixture
def card() -> dict:
    return {
        "id": 9001, "slug": "acme", "title": "Acme Widget 2 released", "category": "ai", "created_at": "2999-01-01",
        "summary": "Acme cuts build time by 35% with Widget 2.", "tags": ["Acme"], "external_link": "https://acme.dev/widget",
        "image_url": "/card-news/old.png", "content": "", "span": "",
    }


@pytest.fixture
def sandbox(tmp_path, monkeypatch, card):
    """카드 자료·그림 폴더·보관함을 임시 폴더로 바꾼다."""
    page = tmp_path / "page.tsx"
    page.write_text(make.PAGE.read_text(encoding="utf-8"), encoding="utf-8")
    make.write_to_page_tsx([card, *make.extract_existing(page.read_text(encoding="utf-8"))], page)
    monkeypatch.setattr(make, "PAGE", page)
    monkeypatch.setattr(make, "COVERS", tmp_path / "covers")
    monkeypatch.setattr(make, "CACHE", tmp_path / "cache")
    monkeypatch.setattr(make, "GEN_IMAGE", tmp_path / "gen.sh")
    return tmp_path
