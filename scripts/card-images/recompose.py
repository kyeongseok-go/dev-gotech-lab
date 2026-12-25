#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=11", "pyyaml>=6", "requests>=2.31"]
# ///
"""카드 글이나 조판이 바뀌었을 때 그림을 다시 짠다. 그림 도구와 글 모델을 부르지 않는다(README.md 참고).

    uv run scripts/card-images/recompose.py --recent 60
    uv run scripts/card-images/recompose.py --ids 256 257
    uv run scripts/card-images/recompose.py --all

장면 그림이나 공식 자료가 있는 카드는 보관함(CARD_IMAGES_CACHE)의 원본에 이름과 제목을 다시 얹고,
나머지는 코드 그림을 public/card-news/<slug>.png 에 다시 그린다.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

import make  # noqa: E402  (카드 파이프라인 lib 를 import 경로에 올린다)
from pipeline import with_image  # noqa: E402

KEEP = ("made_by", "credit")


def recompose_scene(card: dict[str, Any]) -> bool:
    """원본이 있으면 다시 짠다. 원본이 없으면 지금 그림을 그대로 둔다."""
    raw = make.CACHE / f"{card['id']}.png"
    if not raw.is_file():
        print(f"#{card['id']} 원본이 보관함에 없어 그대로 둠", file=sys.stderr)
        return False
    old = card["cover"]
    site, share, cover = make.compose(card, raw)
    scene_alt = str(old.get("alt", "")).rsplit(make.ALT_JOINT, 1)[-1]
    make.publish_cover(card["id"], site, share, {**cover, "alt": f"{cover['alt']}{make.ALT_JOINT}{scene_alt}", **{k: old[k] for k in KEEP if old.get(k)}})
    return True


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="카드 그림을 지금 글과 조판으로 다시 짠다")
    which = ap.add_mutually_exclusive_group(required=True)
    which.add_argument("--recent", type=int)
    which.add_argument("--ids", type=int, nargs="+")
    which.add_argument("--all", action="store_true")
    args = ap.parse_args(argv)

    cards = make.extract_existing(make.PAGE.read_text(encoding="utf-8"))
    chosen = [c for c in cards if c["id"] in args.ids] if args.ids else cards if args.all else cards[: args.recent]
    tried = [with_image(c) for c in chosen if make.needs_cover(c)]
    drawn = {c["id"]: c for c in tried if c["image_url"]}      # 그리지 못한 카드는 지금 그림을 그대로 둔다
    failed = [c["id"] for c in tried if not c["image_url"]]
    if drawn:
        make.write_to_page_tsx([drawn.get(c["id"], c) for c in cards], make.PAGE)
    kept = [recompose_scene(c) for c in chosen if not make.needs_cover(c)]
    print(f"코드 그림 {len(drawn)}장, 장면·공식 그림 {sum(kept)}장을 다시 짬" + (f", 실패 {failed}" if failed else ""))
    return 1 if failed or not all(kept) else 0


if __name__ == "__main__":
    sys.exit(main())
