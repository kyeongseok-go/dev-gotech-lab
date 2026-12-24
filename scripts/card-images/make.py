#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=11", "pyyaml>=6"]
# ///
"""대표 이미지가 옛 것인 최근 카드를 찾아 새 그림을 만들어 넣는다. 홈서버에서 돌린다(README.md 참고).

    uv run scripts/card-images/make.py            # 최근 24장 가운데 필요한 카드만
    uv run scripts/card-images/make.py --dry-run  # 대상만 보기
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any, Mapping

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import headline  # noqa: E402  (카드 파이프라인 lib 를 import 경로에 올린다)
import picture  # noqa: E402
import plan as planning  # noqa: E402
import scene as scenes  # noqa: E402
from merge_and_publish import extract_existing  # noqa: E402
from publish import DEFAULT_TARGET as PAGE, REPO_ROOT, write_to_page_tsx  # noqa: E402
from PIL import Image  # noqa: E402

COVERS = REPO_ROOT / "public" / "card-news" / "covers"
COVERS_URL = "/card-news/covers"
CACHE = Path(os.environ.get("CARD_IMAGES_CACHE", "~/.cache/gotechy-card-images")).expanduser()
GEN_IMAGE = Path(os.environ.get("CARD_IMAGES_GEN", "~/workspace/gotechy-loop/gen-image.sh")).expanduser()
RECENT = 24
GEN_TIMEOUT = 600          # 초. 보통 1~2분
EXIT_NO_QUOTA = 3          # gen-image.sh: 그림 도구를 모두 쓸 수 없음(한도 또는 로그인)
QUOTA_STOP = 2             # 이만큼 이어서 한도에 걸리면 남은 카드는 그림을 청하지 않는다
SIMILAR = 24               # 256비트 지문에서 이보다 적게 다르면 같은 그림으로 본다
BASIC_ALT = "주제를 나타내는 기본 도형 그림"
FAILED, SKIPPED = "실패", "건너뜀"      # 카드를 바꾸지 않은 결과. 나머지는 cover.kind 와 같다


class DrawError(RuntimeError):
    """그림을 얻지 못함. 카드에는 기본 모양을 넣는다."""


class QuotaError(DrawError):
    """그림 도구의 한도가 끝났거나 로그인이 안 됨."""


# ── 대상 고르기 ───────────────────────────────────────────

def needs_cover(card: Mapping[str, Any]) -> bool:
    """새 그림이 없거나, 지난번에 기본 모양으로 때운 카드."""
    return (card.get("cover") or {}).get("kind", "basic") == "basic"


def pick(cards: list[dict], recent: int, ids: list[int] | None = None) -> list[dict]:
    if ids:
        return [c for c in cards if c["id"] in ids]
    return [c for c in cards[:recent] if needs_cover(c)]


# ── 그림 얻기 ─────────────────────────────────────────────

def _remembered(card: Mapping[str, Any]) -> dict[str, Any]:
    """전에 받아 둔 계획과 도구 이름. 번호가 다른 카드에 다시 쓰였으면 버린다."""
    try:
        note = json.loads((CACHE / f"{card['id']}.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return note if note.get("slug") == card["slug"] else {}


def _remember(card: Mapping[str, Any], plan: Mapping[str, Any], made_by: str | None) -> None:
    note = {"slug": card["slug"], "plan": plan, "made_by": made_by}
    (CACHE / f"{card['id']}.json").write_text(json.dumps(note, ensure_ascii=False, indent=1), encoding="utf-8")


def draw(card: Mapping[str, Any], plan: Mapping[str, Any]) -> tuple[Path, str]:
    """그림 도구에 한 장을 청한다. (새 원본 경로, 도구 이름) 전에 받은 원본은 건드리지 않는다."""
    if not plan.get("scene"):
        raise DrawError("장면이 없음")
    if not GEN_IMAGE.exists():
        raise DrawError(f"그림 스크립트가 없음: {GEN_IMAGE}")
    prompt, out = CACHE / f"{card['id']}.txt", CACHE / f"{card['id']}.new.png"
    out.unlink(missing_ok=True)
    prompt.write_text(scenes.image_prompt(card["id"], plan["scene"], plan.get("style"), plan.get("ground")), encoding="utf-8")
    try:
        done = subprocess.run([str(GEN_IMAGE), str(prompt), str(out), "1:1"], capture_output=True, text=True,
                              timeout=GEN_TIMEOUT, stdin=subprocess.DEVNULL, check=False)
    except subprocess.TimeoutExpired:
        raise DrawError(f"{GEN_TIMEOUT}초 안에 끝나지 않음") from None
    if done.returncode == EXIT_NO_QUOTA:
        raise QuotaError("그림 도구 한도 또는 로그인 문제")
    if done.returncode or not out.exists():
        raise DrawError((done.stderr.strip().splitlines() or ["알 수 없는 실패"])[-1])
    return out, (done.stdout.strip().splitlines() or ["unknown"])[-1]


def similar_card(im: Image.Image, others: list[dict]) -> int | None:
    """거의 같은 그림을 쓰는 카드 번호."""
    mine = picture.fingerprint(im)
    for card in others:
        path = REPO_ROOT / "public" / str(card.get("image_url") or "").lstrip("/")
        if card.get("cover") and card["cover"]["kind"] != "basic" and path.is_file():
            with Image.open(path) as other:
                if (mine ^ picture.fingerprint(other)).bit_count() < SIMILAR:
                    return card["id"]
    return None


# ── 파일 만들기 ───────────────────────────────────────────

def _render(jobs: list[dict]) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".json", encoding="utf-8") as f:
        json.dump(jobs, f, ensure_ascii=False)
        f.flush()
        done = subprocess.run(["node", str(HERE / "render.mjs"), f.name], cwd=REPO_ROOT, capture_output=True, text=True, check=False)
    if done.returncode:
        raise RuntimeError(f"렌더 실패: {done.stderr.strip()[-600:]}")


def compose(card: Mapping[str, Any], plan: Mapping[str, Any], raw: Path | None) -> tuple[bytes, bytes]:
    """(화면용 WebP, 공유용 JPEG). raw 가 없으면 기본 모양을 그린다."""
    base = {"id": card["id"], "title": headline.clean(card["title"]), "text": headline.source_of(card), "head": plan.get("head")}
    with tempfile.TemporaryDirectory(prefix="card-image-") as tmp:
        site, ground, share = (Path(tmp) / n for n in ("site.png", "ground.png", "share.png"))
        if raw:
            im = picture.load(raw)
            page, layout = picture.share_ground(im)
            page.save(ground)
            shown = picture.load(Path(plan["site"])) if plan.get("site") else picture.site_square(im)
            _render([{**base, **layout, "view": "share", "picture": str(ground), "credit": (plan.get("credit") or {}).get("text"), "out": str(share)}])
        else:
            _render([{**base, "view": "basic", "out": str(site)}, {**base, "view": "share", "out": str(share)}])
            shown = Image.open(site)
        return picture.encode(shown, picture.SITE_SIZE, "WEBP"), picture.encode(Image.open(share), picture.SHARE_SIZE, "JPEG")


def save_files(card_id: int, site: bytes, share: bytes) -> list[Path]:
    """[화면용, 공유용]. 내용이 바뀌면 이름도 바뀌게 저장한다(브라우저에 남은 옛 그림 방지)."""
    COVERS.mkdir(parents=True, exist_ok=True)
    name = f"{card_id}-{hashlib.sha256(site + share).hexdigest()[:8]}"
    paths = [COVERS / f"{name}.webp", COVERS / f"{name}.jpg"]
    for path, data in zip(paths, (site, share)):
        path.write_bytes(data)
    return paths


def files_of(card_id: int) -> set[Path]:
    return set(COVERS.glob(f"{card_id}-*"))


def remove(paths: set[Path]) -> None:
    for path in paths:
        path.unlink(missing_ok=True)


def publish_cover(card_id: int, site: bytes, share: bytes, cover: Mapping[str, Any]) -> None:
    """새 파일 → 카드 자료 → 옛 파일 삭제 순서. 어디서 멈춰도 카드가 가리키는 그림은 남는다."""
    before = files_of(card_id)
    try:
        new_site, new_share = save_files(card_id, site, share)
        store(card_id, f"{COVERS_URL}/{new_site.name}", {"share": f"{COVERS_URL}/{new_share.name}", **cover})
    except Exception:       # 사람이 끊은 경우(Ctrl+C)는 자료가 이미 바뀌었을 수 있어 새 파일을 지우지 않는다
        remove(files_of(card_id) - before)
        raise
    remove(files_of(card_id) - {new_site, new_share})


def store(card_id: int, image_url: str, cover: dict[str, Any]) -> None:
    """카드 자료의 경로를 바꾼다. 그사이 바뀌었을 수 있어 쓰기 직전에 다시 읽는다."""
    cards = extract_existing(PAGE.read_text(encoding="utf-8"))
    write_to_page_tsx([{**c, "image_url": image_url, "cover": cover} if c["id"] == card_id else c for c in cards], PAGE)


# ── 카드 한 장 ────────────────────────────────────────────

def picture_for(card: Mapping[str, Any], plan: Mapping[str, Any], made_by: str | None, others: list[dict], ask: bool) -> tuple[Path, str]:
    """쓸 원본과 도구 이름. 받아 둔 원본이 있으면 다시 그리지 않는다."""
    kept = CACHE / f"{card['id']}.png"
    if made_by and kept.exists():
        raw = kept
    elif ask:
        raw, made_by = draw(card, plan)
    else:
        raise QuotaError("앞에서 한도에 걸려 청하지 않음")
    try:
        twin = similar_card(picture.site_square(picture.load(raw)), others)
        if twin:
            raise DrawError(f"#{twin} 과 거의 같은 그림")
    except (DrawError, ValueError, OSError) as e:
        if raw == kept:
            _remember(card, {}, None)      # 받아 둔 것을 쓸 수 없으니 다음에는 계획부터 새로
        raise DrawError(str(e)) from None
    if raw != kept:
        os.replace(raw, kept)
        _remember(card, plan, made_by)
    return kept, made_by


def result(card: Mapping[str, Any], kind: str, notes: list[str], head: list[str] | None = None, error: Exception | None = None) -> dict[str, Any]:
    return {"id": card["id"], "kind": kind, "head": head, "notes": notes, "quota": isinstance(error, QuotaError)}


def make_one(card: dict, given: Mapping[str, Any] | None, others: list[dict], *, ask: bool, redraw: bool) -> dict[str, Any]:
    if not given and (card.get("cover") or {}).get("kind") == "official":
        return result(card, SKIPPED, ["공식 자료 카드는 --plan 에 적어야 바꿉니다. 그대로 두었습니다"])
    note = {} if redraw else _remembered(card)
    notes: list[str] = []
    plan = dict(given or note.get("plan") or {})
    if not plan and ask:
        plan, notes = planning.make_plan(card, planning.default_client())
    cover: dict[str, Any] = {"kind": "scene", "head": plan.get("head"), "alt": plan.get("alt") or BASIC_ALT}
    error: DrawError | None = None
    raw: Path | None = None
    if plan.get("credit"):
        raw = Path(plan["image"])
        cover |= {"kind": "official", "credit": plan["credit"]}
    else:
        try:
            raw, cover["made_by"] = picture_for(card, plan, note.get("made_by"), others, ask)
        except DrawError as e:
            notes = [*notes, str(e)]
            if not needs_cover(card):
                return result(card, FAILED, [*notes, "지금 그림을 그대로 두었습니다"], error=e)
            error, cover = e, {**cover, "kind": "basic", "alt": BASIC_ALT}
    site, share = compose(card, plan, raw)
    publish_cover(card["id"], site, share, {k: v for k, v in cover.items() if v})
    return result(card, cover["kind"], notes, cover["head"], error)


def try_one(card: dict, given: Mapping[str, Any] | None, recent: int, **options: bool) -> dict[str, Any]:
    """한 카드에서 무엇이 잘못되든 나머지 카드는 이어서 만든다."""
    try:
        others = [c for c in extract_existing(PAGE.read_text(encoding="utf-8"))[:recent] if c["id"] != card["id"]]
        return make_one(card, given, others, **options)
    except Exception as e:  # noqa: BLE001  (이유는 결과에 남기고 0이 아닌 값으로 끝낸다)
        return result(card, FAILED, [f"{type(e).__name__}: {e}", "카드를 바꾸지 않고 그대로 두었습니다"])


# ── 명령 ──────────────────────────────────────────────────

def load_plans(path: Path | None, cards: list[dict]) -> dict[int, dict]:
    """사람이 적은 계획. 카드와 맞지 않는 것이 하나라도 있으면 시작하지 않는다."""
    if not path:
        return {}
    by_id = {c["id"]: c for c in cards}
    plans = {int(k): v for k, v in json.loads(path.read_text(encoding="utf-8")).items()}
    wrong: list[str] = []
    for card_id, p in plans.items():
        if card_id not in by_id:
            wrong.append(f"#{card_id}: 없는 카드")
            continue
        found = headline.problems(p.get("head"), by_id[card_id]) + planning.alt_problems(p.get("alt"))
        if {"image", "site", "credit"} & p.keys():
            found += [f"credit.{k} 가 없음" for k in ("text", "license", "url") if not (p.get("credit") or {}).get(k)]
            found += [f"{k}: 파일이 없음 ({p.get(k) or '적지 않음'})" for k in ("image", "site") if (k == "image" or k in p) and not Path(p.get(k) or "").is_file()]
        else:
            found += planning.scene_problems(p.get("scene"))
        wrong += [f"#{card_id}: {x}" for x in found]
    if wrong:
        raise SystemExit("계획에 문제가 있습니다.\n" + "\n".join(wrong))
    return plans


def report(results: list[dict]) -> None:
    by_kind = {k: [r for r in results if r["kind"] == k] for k in ("basic", FAILED, SKIPPED)}
    basic, same = by_kind["basic"], by_kind[FAILED] + by_kind[SKIPPED]
    print(f"\n끝: {len(results)}장 (새 그림 {len(results) - len(basic) - len(same)}장, 기본 모양 {len(basic)}장, "
          f"실패 {len(by_kind[FAILED])}장, 건너뜀 {len(by_kind[SKIPPED])}장)")
    if same:
        print("바꾸지 않고 그대로 둔 카드:", ", ".join(f"#{r['id']}" for r in same))
    if basic:
        print("기본 모양으로 넣은 카드는 다음에 돌릴 때 다시 시도합니다:", ", ".join(f"#{r['id']}" for r in basic))
    if len(results) > len(same):
        print("짧은 제목이 카드 내용과 맞는지, 그림이 이상하지 않은지는 사람이 봐야 합니다.")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="대표 이미지가 옛 것인 최근 카드에 새 그림을 넣는다")
    ap.add_argument("--recent", type=int, default=RECENT, help=f"살펴볼 최근 카드 수 (기본 {RECENT})")
    ap.add_argument("--ids", type=int, nargs="+", help="이 번호만 (이미 새 그림이 있어도 다시 만든다)")
    ap.add_argument("--plan", type=Path, help="사람이 적은 계획 JSON. 공식 자료는 이것으로만 넣는다")
    ap.add_argument("--redraw", action="store_true", help="받아 둔 원본과 계획을 쓰지 않고 새로 그린다")
    ap.add_argument("--dry-run", action="store_true", help="대상만 보여 준다")
    args = ap.parse_args(argv)

    cards = extract_existing(PAGE.read_text(encoding="utf-8"))
    plans, targets = load_plans(args.plan, cards), pick(cards, args.recent, args.ids)
    print(f"대상 {len(targets)}장:", ", ".join(f"#{c['id']}" for c in targets) or "없음")
    if args.dry_run or not targets:
        return 0

    CACHE.mkdir(parents=True, exist_ok=True)
    results, blocked = [], 0
    for card in targets:
        started = time.monotonic()
        r = try_one(card, plans.get(card["id"]), args.recent, ask=blocked < QUOTA_STOP, redraw=args.redraw)
        blocked = blocked + 1 if r["quota"] else 0 if r["kind"] == "scene" else blocked
        results.append(r)
        title = " / ".join(r["head"] or []) or ("" if r["kind"] in (FAILED, SKIPPED) else "(원래 제목)")
        print(f"#{r['id']} {r['kind']} {time.monotonic() - started:.0f}초 {title}", *r["notes"], sep="  ", flush=True)
    report(results)
    if blocked >= QUOTA_STOP:
        return EXIT_NO_QUOTA
    return 1 if any(r["kind"] == FAILED for r in results) else 0


if __name__ == "__main__":
    sys.exit(main())
