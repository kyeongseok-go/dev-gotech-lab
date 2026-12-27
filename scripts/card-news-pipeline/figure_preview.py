#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10.0", "PyYAML>=6.0", "requests>=2.31"]
# ///
"""이미 있는 카드로 A+ 그림을 미리 만들어 본다. 카드 자료(page.tsx)와 공개된 그림은 바꾸지 않는다.

    uv run scripts/card-news-pipeline/figure_preview.py --recent 12 --out-dir /tmp/card-aplus
    uv run scripts/card-news-pipeline/figure_preview.py --ids 256 257 --out-dir /tmp/card-aplus

매일 단계와 같은 길(원문 확보 → 그림 고르기 → 글자 대조 → 판정 → 그리기)을 `claude` CLI(구독)로 돈다. 카드마다 두 번 부른다.
카드마다 <번호>-aplus.png, <번호>-a.png(그림 없는 A), <번호>-cast.png(캐릭터를 켠 것, 나올 때만), <번호>.json(계획과 까닭)을 남긴다.
원문을 읽지 못한 카드는 A 로만 그리고 그렇게 적는다.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any, Mapping

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR / "lib"))

from cardart import aplus  # noqa: E402
from caption.clients import API_KEY_ENV, ClaudeClient, select_client  # noqa: E402
from caption.config import load_config  # noqa: E402
from caption.source_text import acquire_source, check_skip, item_from_page_entry  # noqa: E402
from figure import plan as planning  # noqa: E402
from merge_and_publish import extract_existing  # noqa: E402
from publish import DEFAULT_TARGET as PAGE  # noqa: E402

PAID_KEYS = (API_KEY_ENV, "ANTHROPIC_AUTH_TOKEN")


def as_caption(card: Mapping[str, Any]) -> dict[str, Any]:
    """저장된 카드를 문구 단계의 모양으로. 근거 구절은 저장하지 않으므로 핵심 숫자는 다시 쓰지 못한다."""
    head = (card.get("cover") or {}).get("head") or []
    return {"title_ko": card["title"], "hook": list(head), "facts": [card.get("summary", "")], "points": card.get("points") or [],
            "numbers": card.get("key_numbers") or [], "comparison": card.get("comparison") or {}}


def plan_for(card: Mapping[str, Any], cfg: Mapping[str, Any], client: ClaudeClient) -> dict[str, Any]:
    empty = {"word": "", "motion": "", "figures": []}
    item = item_from_page_entry({**card, "title": card.get("original_title") or card["title"]})
    if skip := check_skip(item, cfg.get("extra_blocked_domains") or []):
        return {**empty, "source": "읽지 않음", "notes": [skip.detail]}
    source = acquire_source(item, cfg.get("fetch") or {}, None)
    if source.confidence == "low":
        return {**empty, "source": f"읽지 못함({source.fetch_status})", "notes": ["원문 본문을 읽지 못해 A 로 그림"]}
    return {**planning.make(as_caption(card), source.text, client), "source": f"읽음({len(source.text)}자)"}


def preview(card: Mapping[str, Any], plan: dict[str, Any], out: Path) -> dict[str, Any]:
    made, plain = aplus.make(card, plan, characters=False), aplus.make(card, None, characters=False)
    with_cast = aplus.make(card, plan, characters=True)
    files = {"aplus": made, "a": plain, **({"cast": with_cast} if with_cast.image.tobytes() != made.image.tobytes() else {})}
    for name, one in files.items():
        (out / f"{card['id']}-{name}.png").write_bytes(aplus.png(one))
    result = {"id": card["id"], "title": card["title"], "link": card["external_link"], "kind": made.kind, "alt": made.alt,
              "drawn": made.plan, "files": sorted(files), "cast_note": with_cast.notes[len(made.notes):], "draw_notes": made.notes, **plan}
    (out / f"{card['id']}.json").write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    return result


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="있는 카드로 A+ 그림을 미리 만들어 본다(카드는 바꾸지 않음)")
    which = ap.add_mutually_exclusive_group(required=True)
    which.add_argument("--recent", type=int)
    which.add_argument("--ids", type=int, nargs="+")
    ap.add_argument("--out-dir", type=Path, required=True)
    ap.add_argument("--redraw", action="store_true", help="남겨 둔 계획으로 그림만 다시 그린다(모델을 부르지 않음)")
    args = ap.parse_args(argv)

    cards = extract_existing(PAGE.read_text(encoding="utf-8"))
    chosen = [c for c in cards if c["id"] in args.ids] if args.ids else cards[: args.recent]
    args.out_dir.mkdir(parents=True, exist_ok=True)
    for key in PAID_KEYS:               # 키가 있으면 유료 API 로 가므로 이 실행에서는 뺀다
        os.environ.pop(key, None)
    cfg = load_config()
    choice = select_client(cfg)
    if choice.client is None and not args.redraw:
        print(choice.reason, file=sys.stderr)
        return 1
    for card in chosen:
        kept = args.out_dir / f"{card['id']}.json"
        old = json.loads(kept.read_text(encoding="utf-8")) if args.redraw and kept.is_file() else None
        plan = {k: old[k] for k in ("word", "motion", "figures", "notes", "source")} if old else plan_for(card, cfg, choice.client)
        done = preview(card, plan, args.out_dir)
        print(f"#{card['id']} {done['kind']} | 원문 {plan['source']} | {done['alt']}", *(f"\n    {n}" for n in [*plan["notes"], *done["draw_notes"]]), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
