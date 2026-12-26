#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10.0", "PyYAML>=6.0", "requests>=2.31", "feedparser>=6.0", "python-dateutil>=2.9"]
# ///
"""tech-news-pipeline 오케스트레이터.

지원 모드:
  --mode backfill   엔트리마다 대표 그림을 만들어 붙인다(코드 조판, 그림 도구를 부르지 않는다)
  --mode collect    sources 통합 수집 → JSON 출력 (Claude 큐레이션용)

그림은 lib/cardart 가 그린다: 공식 로고나 회사 이름 + 큰 말 + 원문과 대조한 숫자나 관계(없으면 큰 말만) + 짧은 제목.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

LIB = Path(__file__).resolve().parent
sys.path.insert(0, str(LIB))

SKILL_ROOT = LIB.parent
_DEFAULT_REPO_ROOT = SKILL_ROOT.parent.parent
REPO_ROOT = Path(os.environ.get("REPO_ROOT", str(_DEFAULT_REPO_ROOT)))
# 매일 워크플로는 이 폴더 바로 아래의 .png 만 커밋한다. 폴더나 확장자를 바꾸면 그림이 빠진다
PUBLIC_DIR = REPO_ROOT / "public" / "card-news"


def _draw(entry: dict, out: Path) -> tuple[bytes, dict]:
    """(PNG, cover 자료). A+ → 더 단순한 그림 → A 로 내려가고, 그 단계가 통째로 실패하면 예전 조판으로 그린다."""
    from cardart import render      # 그림이 필요 없는 모드(collect)에서 Pillow 를 읽지 않게 여기서 부른다

    try:
        from cardart import aplus

        plan = entry.get("figure_plan")
        made = aplus.make(entry, aplus.kept_plan(entry, out) if plan is None else plan)
        for note in made.notes:
            print(f"[figure] {entry['slug']}: {note}", file=sys.stderr)
        print(f"[figure] {entry['slug']}: {made.kind} 그림 — {made.alt}", file=sys.stderr)
        return aplus.png(made), made.cover
    except Exception as exc:  # noqa: BLE001  (이유는 기록에 남긴다)
        print(f"[figure] {entry['slug']}: A 그림까지 실패해 예전 조판으로 그림 ({type(exc).__name__}: {exc})", file=sys.stderr)
    image, scene = render.draw(entry)
    return render.png(image), render.cover_of(entry, scene)


def render_entry_image(entry: dict) -> tuple[Path, dict]:
    """엔트리 한 건의 그림 파일과 cover 자료. 화면과 공유 미리보기가 같은 파일을 쓴다."""
    out = PUBLIC_DIR / f"{entry['slug']}.png"
    data, cover = _draw(entry, out)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    return out, cover


def with_image(entry: dict) -> dict:
    """그림을 붙인 새 엔트리. 그리지 못하면 그림 없이 돌려준다(카드 게시는 막지 않는다)."""
    plain = {k: v for k, v in entry.items() if k not in ("cover", "figure_plan")}
    try:
        path, cover = render_entry_image(entry)
    except Exception as exc:  # noqa: BLE001  (이유는 기록에 남긴다)
        print(f"[pipeline] 그림을 만들지 못해 그림 없이 게시: {entry['slug']} ({type(exc).__name__}: {exc})", file=sys.stderr)
        return {**plain, "image_url": None}
    return {**plain, "image_url": f"/card-news/{path.name}", "cover": cover}


def run_backfill(entries: list[dict], checkpoint_path: Path | None = None, force_recompose: bool = False) -> list[dict]:
    """그림이 없는 엔트리에 그림을 붙인다. 중간에 멈춰도 한 만큼은 checkpoint_path 에 남는다."""
    done = list(entries)
    for i, entry in enumerate(entries):
        if entry.get("image_url") and not force_recompose:
            continue
        done[i] = with_image(entry)
        if checkpoint_path:
            checkpoint_path.write_text(json.dumps(done, ensure_ascii=False, indent=2), encoding="utf-8")
    return done


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["backfill", "collect"], required=True)
    ap.add_argument("--input", type=Path, help="entries JSON for backfill")
    ap.add_argument("--output", type=Path, help="output JSON")
    ap.add_argument("--force-recompose", action="store_true",
                    help="이미 그림이 있는 엔트리도 다시 그린다")
    args = ap.parse_args()

    if args.mode == "backfill":
        if not args.input:
            print("backfill mode requires --input entries.json", file=sys.stderr)
            return 2
        out_path = args.output or args.input
        # 이전 실행 checkpoint 가 있으면 그걸 우선 로드 (이어가기)
        load_path = out_path if out_path.exists() else args.input
        with load_path.open() as f:
            entries = json.load(f)
        result = run_backfill(entries, checkpoint_path=out_path,
                              force_recompose=args.force_recompose)
        with out_path.open("w") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
        done = sum(1 for e in result if e.get("image_url"))
        print(f"[pipeline] backfill done {done}/{len(result)} → {out_path}", file=sys.stderr)

    elif args.mode == "collect":
        # sources 통합 수집
        sys.path.insert(0, str(SKILL_ROOT / "lib" / "sources"))
        import reddit, rss_aggregator      # noqa: E402
        reddit_posts = reddit.fetch_all(limit_per_sub=3, min_score=100)
        rss_posts = rss_aggregator.fetch_all()
        pool = [
            {"source": "reddit", **r.__dict__} for r in reddit_posts
        ] + [
            {"source": "rss", **r.__dict__} for r in rss_posts
        ]
        out_path = args.output or Path("/tmp/tnp_pool.json")
        with out_path.open("w") as f:
            json.dump(pool, f, ensure_ascii=False, indent=2, default=str)
        print(f"[pipeline] {len(pool)} candidates → {out_path}", file=sys.stderr)

    return 0


if __name__ == "__main__":
    sys.exit(main())
