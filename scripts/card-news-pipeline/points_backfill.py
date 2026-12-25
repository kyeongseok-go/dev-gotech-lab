#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["PyYAML>=6.0"]
# ///
"""지난 카드에 한국어 요점과 원문 제목을 채운다. `claude` CLI(구독)로 한 장씩 처리한다.

    uv run scripts/card-news-pipeline/points_backfill.py --recent 30
    uv run scripts/card-news-pipeline/points_backfill.py --ids 227 226
    uv run scripts/card-news-pipeline/points_backfill.py --recent 257 --limit 20   # 옛 카드를 스무 장씩

매일 자동 게시와 같은 흐름(생성 → 코드 검사 → 다른 호출의 원문 대조)을 거쳐 통과한 것만 page.tsx 에 쓴다.
원문을 읽지 못했거나 통과하지 못한 카드는 바꾸지 않고 이유를 적는다. 이미 요점이 있는 카드는 건너뛴다.
그림은 바꾸지 않는다. 끝난 뒤 scripts/card-images/recompose.py 로 새 제목을 그림에 반영한다.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Mapping

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR / "lib"))

from caption.clients import API_KEY_ENV, select_client  # noqa: E402
from caption.config import load_config  # noqa: E402
from caption.flow import REC_APPROVE  # noqa: E402
from caption.runner import run_items  # noqa: E402
from caption.source_text import item_from_page_entry  # noqa: E402
from merge_and_publish import extract_existing  # noqa: E402
from publish import DEFAULT_TARGET as PAGE, write_to_page_tsx  # noqa: E402

PAID_KEYS = (API_KEY_ENV, "ANTHROPIC_AUTH_TOKEN")
EXTRA = ("why", "key_numbers", "comparison")


def is_korean(text: str) -> bool:
    return bool(re.search(r"[가-힣]", text))


def fill(card: Mapping[str, Any], patch: Mapping[str, Any]) -> dict[str, Any]:
    """통과한 문구를 옛 카드에 채운 새 카드. 이미 우리말로 쓴 제목은 그대로 둔다."""
    out = {**card, "points": list(patch["points"]), **{k: patch[k] for k in EXTRA if patch.get(k) and not card.get(k)}}
    if is_korean(card["title"]) and is_korean(card["summary"]) and card.get("original_title"):
        return out                      # 자동 게시가 이미 우리말로 다듬은 카드
    out = {**out, "summary": patch["summary"], "tags": list(patch["tags"])}
    if is_korean(card["title"]):
        return out                      # 원문이 한국어인 글(국내 테크블로그)
    cover = card.get("cover") or {}
    head = cover.get("head") or patch.get("head")
    return {**out, "title": patch["title"], "original_title": card.get("original_title") or card["title"],
            **({"cover": {**cover, "head": list(head)}} if head else {})}


def reason_of(result: Mapping[str, Any]) -> str:
    """채우지 못한 까닭 한 줄."""
    if result.get("status") != "pending_review":
        return str(result.get("skip_detail") or result.get("error") or result.get("skip_reason"))
    source = result.get("source") or {}
    if source.get("confidence") == "low":
        return f"원문 본문을 읽지 못함({source.get('fetch_status')})"
    if result.get("recommendation") != REC_APPROVE:
        wrong = [f"{v['claim_id']} {v['verdict']}: {v['reason']}" for v in (result.get("judge") or {}).get("verdicts", []) if v["verdict"] != "맞음"]
        broken = [f"{v['field']} {v['detail']}" for v in (result.get("checks") or {}).get("violations", [])]
        return "검사나 대조를 통과하지 못함 — " + "; ".join([*broken, *wrong, str(result.get("judge_error") or "")])[:300]
    return "; ".join(d["detail"] for d in result.get("dropped_fields") or [] if d["field"] == "points") or "요점이 비어 있음"


def save(card_id: int, patch: Mapping[str, Any]) -> None:
    """쓰기 직전에 다시 읽는다. 그사이 다른 카드가 바뀌었어도 덮어쓰지 않는다."""
    cards = extract_existing(PAGE.read_text(encoding="utf-8"))
    write_to_page_tsx([fill(c, patch) if c["id"] == card_id else c for c in cards], PAGE)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="지난 카드에 한국어 요점을 채운다")
    which = ap.add_mutually_exclusive_group(required=True)
    which.add_argument("--recent", type=int)
    which.add_argument("--ids", type=int, nargs="+")
    ap.add_argument("--limit", type=int, default=30, help="이번에 처리할 최대 장수 (기본 30)")
    ap.add_argument("--out-dir", type=Path, default=Path("/tmp/card-points"), help="원문·판정표를 남길 곳")
    ap.add_argument("--dry-run", action="store_true", help="대상만 보여 준다")
    args = ap.parse_args(argv)

    cards = extract_existing(PAGE.read_text(encoding="utf-8"))
    chosen = [c for c in cards if c["id"] in args.ids] if args.ids else [c for c in cards[: args.recent] if not c.get("points")]
    chosen = chosen[: args.limit]
    print(f"대상 {len(chosen)}장:", ", ".join(f"#{c['id']}" for c in chosen) or "없음")
    if args.dry_run or not chosen:
        return 0
    for key in PAID_KEYS:               # 키가 있으면 유료 API 로 가므로 이 실행에서는 뺀다
        os.environ.pop(key, None)
    cfg = load_config()
    choice = select_client(cfg)
    if choice.client is None:
        print(choice.reason, file=sys.stderr)
        return 1

    filled, left = [], {}
    for card in chosen:
        # 원문 제목으로 부른다. 우리말 제목을 넣으면 모델이 그 제목을 원문으로 여긴다
        item = item_from_page_entry({**card, "title": card.get("original_title") or card["title"]})
        summary = run_items([item], cfg, args.out_dir, choice=choice)[0]
        result = json.loads(Path(summary["paths"]["json"]).read_text(encoding="utf-8"))
        patch = result.get("proposed_entry_patch") or {}
        if result.get("recommendation") == REC_APPROVE and patch.get("points"):
            save(card["id"], patch)
            filled.append(card["id"])
        else:
            left[card["id"]] = reason_of(result)
        print(f"#{card['id']} {'채움' if card['id'] in filled else left[card['id']]}", flush=True)
    print(f"\n채운 카드 {len(filled)}장: {filled}\n못 채운 카드 {len(left)}장:")
    for card_id, why in left.items():
        print(f"  #{card_id} {why}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
