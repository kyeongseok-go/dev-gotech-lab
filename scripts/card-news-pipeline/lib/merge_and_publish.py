#!/usr/bin/env python3
"""기존 page.tsx 의 카드뉴스 엔트리를 추출 → 신규 엔트리와 합쳐 publish.py 입력 JSON 생성."""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

from publish import BLOCK_RE

_DEFAULT_REPO_ROOT = Path(__file__).resolve().parent.parent.parent.parent
REPO_ROOT = Path(os.environ.get("REPO_ROOT", str(_DEFAULT_REPO_ROOT)))
PAGE_TSX = REPO_ROOT / "src" / "app" / "card-news" / "page.tsx"
# 문자열은 통째로 건너뛰고(그룹 1), 그 밖의 마지막 쉼표만 지운다
_TRAILING_COMMA_RE = re.compile(r'("(?:\\.|[^"\\])*")|,(?=\s*[}\]])')
_KEY_RE = re.compile(r"^\s*(\w+):", re.MULTILINE)


def extract_existing(src_text: str) -> list[dict]:
    """페이지 소스의 마커 사이 데이터를 JSON 으로 바꿔 읽는다. 문자열 안의 내용은 건드리지 않는다."""
    m = BLOCK_RE.search(src_text)
    if not m:
        raise RuntimeError("marker block not found")
    keyed = _KEY_RE.sub(r'"\1":', f"[{m.group(1)}]")
    return json.loads(_TRAILING_COMMA_RE.sub(lambda c: c.group(1) or "", keyed))


def main():
    new_entries_path = Path(sys.argv[1])
    output_path = Path(sys.argv[2])

    existing = extract_existing(PAGE_TSX.read_text())
    with new_entries_path.open() as f:
        new_entries = json.load(f)

    existing_slugs = {e["slug"] for e in existing}
    used_ids = {int(e["id"]) for e in existing if str(e.get("id", "")).isdigit()}
    next_id = (max(used_ids) + 1) if used_ids else 1
    merged = list(existing)
    for ne in new_entries:
        if ne["slug"] in existing_slugs:
            print(f"[merge] skip duplicate slug: {ne['slug']}", file=sys.stderr)
            continue
        # 백필 JSON 생성 이후 page.tsx 에 새 카드가 들어오면 id 가 겹친다 → 재발급
        if int(ne.get("id", 0)) in used_ids:
            print(f"[merge] reassign id {ne['id']} → {next_id} ({ne['slug']})", file=sys.stderr)
            ne["id"] = next_id
        next_id = max(next_id, int(ne["id"])) + 1
        used_ids.add(int(ne["id"]))
        existing_slugs.add(ne["slug"])
        merged.append(ne)

    with output_path.open("w") as f:
        json.dump(merged, f, ensure_ascii=False, indent=2)
    print(f"[merge] existing={len(existing)} + new={len(new_entries)} → total={len(merged)}", file=sys.stderr)


if __name__ == "__main__":
    main()
