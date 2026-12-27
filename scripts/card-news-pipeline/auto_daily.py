#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10.0", "PyYAML>=6.0", "requests>=2.31", "feedparser>=6.0", "python-dateutil>=2.9"]
# ///
"""오늘자 카드뉴스 1건을 자동으로 추가하는 데일리 엔드투엔드 스크립트.

흐름:
  1. collect → /tmp/news_daily_<YYYY-MM-DD>.json
  2. 후보 중 page.tsx 와 중복되지 않는 최고 score Reddit 항목 1개 선택
  3. 한국어 제목/요약/태그 자동 생성 (LLM 없이 원제 매핑)
  4. backfill 으로 이미지 생성
  5. merge_and_publish → publish.py
  6. (호출자가 git commit/push)

옵트인 플래그(기본 꺼짐):
  --claude-caption     선정 항목에 Claude 문구 생성·검수를 추가로 돌려 승인 대기 파일만 남긴다.
                       게시 내용(page.tsx)은 바꾸지 않는 섀도 모드. 실패해도 데일리 흐름은 계속된다.
  --caption-out-dir    승인 대기 파일 위치(기본 /tmp/card_caption_<YYYY-MM-DD>)
  --auto-publish       Claude 문구가 코드 검사와 판정을 모두 통과한 후보만 한국어로 게시한다.
                       통과 못 하면 다음 후보(최대 --max-attempts, 기본 3)를 시도하고, 모두 실패하면
                       그날은 게시하지 않는다(3일 이상 이어지면 exit 1). Claude 호출 경로(ANTHROPIC_API_KEY)가 없으면 exit 1.

환경변수:
  REPO_ROOT   레포 루트 (기본: 스크립트 위치 기반)
"""
from __future__ import annotations

import argparse
import datetime
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

SCRIPT_DIR = Path(__file__).resolve().parent
LIB = SCRIPT_DIR / "lib"
REPO_ROOT = Path(os.environ.get("REPO_ROOT", str(SCRIPT_DIR.parent.parent)))
PAGE_TSX = REPO_ROOT / "src" / "app" / "card-news" / "page.tsx"

# theme 추정용 키워드 매핑
THEME_KEYWORDS = {
    "robotics": ["robot", "humanoid", "atlas", "figure", "boston dynamic"],
    "anthropic": ["anthropic", "claude"],
    "openai": ["openai", "gpt", "sam altman"],
    "google_gemini": ["gemini", "google"],
    "meta_llama": ["meta", "llama"],
    "nvidia_gpu": ["nvidia", "gpu", "cuda"],
    "security": ["security", "vulnerab", "exploit", "breach"],
    "video_gen": ["video", "sora", "veo"],
    "kakao": ["kakao", "카카오"],
    "korea_tech": ["toss", "naver", "라인", "line", "쿠팡", "배민", "우아한", "무신사", "여기어때"],
    "agent": ["agent", "tool use", "mcp", "adk"],
    "frontend": ["react", "next.js", "vue", "tailwind"],
    "backend_devops": ["kubernetes", "docker", "aws", "gcp", "azure"],
    "mobile": ["ios", "android", "swift", "kotlin"],
    "news": ["billionaire", "regulation", "politic", "pope"],
}


def slugify(s: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9가-힣\s-]", "", s)
    s = re.sub(r"\s+", "-", s.strip()).lower()
    return s[:60]


def recent_hosts(limit: int = 2) -> list[str]:
    """page.tsx 맨 위(최신) 카드들의 external_link 호스트. 같은 출처 연속 선정을 막는 데 쓴다."""
    text = PAGE_TSX.read_text()
    links = re.findall(r'external_link:\s*"([^"]+)"', text)[:limit]
    return [host_of(u) for u in links]


def host_of(url: str | None) -> str:
    host = (urlparse(url or "").hostname or "").lower()
    host = host.removeprefix("www.")
    # i.redd.it, v.redd.it 는 reddit 으로 묶는다
    if host.endswith("redd.it") or host.endswith("reddit.com"):
        return "reddit.com"
    return host


def existing_slugs_and_max_id() -> tuple[set[str], int]:
    """page.tsx 에서 기존 slug 와 최대 id 추출."""
    text = PAGE_TSX.read_text()
    slugs = set(re.findall(r'slug:\s*"([^"]+)"', text))
    ids = [int(m) for m in re.findall(r'id:\s*(\d+)', text)]
    return slugs, (max(ids) if ids else 0)


def detect_theme(title: str, summary: str) -> str:
    blob = (title + " " + summary).lower()
    for theme, kws in THEME_KEYWORDS.items():
        for kw in kws:
            if kw in blob:
                return theme
    return "ai_general"


# ── 개발자 관점 우선순위 스코어링 ──────────────────────────────
# 목표: "개발자에게 가장 중요한 소식"을 하루 1건 선정.
# 출처 점수(0~40) + 키워드 가점/감점의 합으로 순위를 매긴다. LLM 없이 결정적으로 동작.
# 패턴은 단어 경계로 매칭한다. 부분 문자열로 두면 "launching"(앱 실행)이
# 출시 가점을 먹는 식의 오탐이 생긴다.
PRIORITY_BOOSTS: list[tuple[int, list[str]]] = [
    # 모델/제품 출시·발표 — 개발자에게 가장 실질적인 뉴스
    (25, [r"released?\b", r"launches\b", r"launched\b", r"launch of\b", r"announces?\b",
          r"announced\b", r"unveils?\b", r"introducing\b", r"now available\b",
          r"generally available\b", r"weights\b", r"출시", r"발표", r"공개"]),
    # 주요 AI 개발사/모델
    (20, [r"claude", r"anthropic", r"openai", r"\bgpt", r"gemini", r"llama",
          r"deepseek", r"mistral", r"qwen", r"kimi", r"\bllm"]),
    # 개발 도구·생태계
    (15, [r"open[- ]source", r"오픈소스", r"\bsdk\b", r"\bapi\b", r"\bmcp\b",
          r"\bagents?\b", r"\bcli\b", r"framework", r"copilot", r"\bide\b",
          r"^show hn:", r"compiler", r"kernel", r"database"]),
    # 기술 심층/연구
    (10, [r"benchmark", r"\bpaper\b", r"research", r"연구", r"아키텍처", r"최적화",
          r"성능 개선", r"performance"]),
]
PRIORITY_PENALTIES: list[tuple[int, list[str]]] = [
    # 개발과 거리가 먼 소재
    (-30, [r"\bs&p\b", r"stock\b", r"share price", r"주가", r"\bipo\b",
           r"valuation", r"market cap", r"\bfunding round\b"]),
    (-25, [r"politic", r"regulation", r"lawsuit", r"\bsues?\b", r"billionaire",
           r"election", r"소송", r"\beconomy\b", r"\brecession\b"]),
    (-20, [r"\bhiring\b", r"employment", r"recruiter", r"job search", r"\bsalary\b",
           r"\blayoffs?\b"]),
    (-10, [r"opinion", r"unpopular", r"\bmeme\b", r"\brant\b"]),
]

# 제목이 "패키지명 버전"뿐인 소규모 릴리스 공지(예: "datasette 1.0a48", "v2.1.228").
# 그날의 소식으로 고르기엔 정보가 적어 크게 감점한다.
_VERSION_ONLY_RE = re.compile(r"^\s*(?:[\w.\-/]+\s+)?v?\d+(?:\.\d+)+[\w.\-]*\s*$", re.IGNORECASE)
VERSION_ONLY_PENALTY = -40
# 최근 카드와 같은 출처면 1건당 감점(최근 2건 기준). 2건 모두 같으면 -50.
SAME_HOST_PENALTY = -25

_BOOST_RE = [(pts, re.compile("|".join(pats), re.IGNORECASE)) for pts, pats in PRIORITY_BOOSTS]
_PENALTY_RE = [(pts, re.compile("|".join(pats), re.IGNORECASE)) for pts, pats in PRIORITY_PENALTIES]

_REDDIT_SCORE_CAP = 40      # reddit upvote → 0~40 정규화 상한
_RSS_WEIGHT_SCALE = 40      # rss feed weight(0.0~1.0) → 0~40


def priority_score(c: dict, recent: list[str] | None = None) -> float:
    """출처 기본 점수 + 키워드 가점/감점 + 소규모 릴리스·같은 출처 감점."""
    if c.get("source") == "reddit":
        # 실제 upvote(수백~수천) 와 .rss 폴백 합성 score(999-i) 모두 40점 근처로 수렴
        base = min(c.get("score", 0) / 25, _REDDIT_SCORE_CAP)
    else:
        base = float(c.get("weight", 0.5)) * _RSS_WEIGHT_SCALE

    blob = f"{c.get('title', '')} {c.get('summary', '') or c.get('selftext', '')}"
    for points, pattern in _BOOST_RE + _PENALTY_RE:
        if pattern.search(blob):
            base += points
    if _VERSION_ONLY_RE.match(c.get("title", "")):
        base += VERSION_ONLY_PENALTY
    if recent:
        url = c.get("url") or c.get("permalink") or c.get("link")
        host = "reddit.com" if c.get("source") == "reddit" else host_of(url)
        base += SAME_HOST_PENALTY * sum(1 for h in recent if h and h == host)
    return base


def rank_candidates(candidates: list[dict], existing_slugs: set[str],
                    recent: list[str] | None = None) -> list[dict]:
    """중복되지 않는 후보를 개발자 우선순위 점수 내림차순으로."""
    def normalize(c: dict) -> dict | None:
        title = c.get("title", "").strip()
        if not title:
            return None
        slug = slugify(title)
        if slug in existing_slugs:
            return None
        src = c.get("source")
        if src == "reddit":
            url = c.get("url") or c.get("permalink")
        elif src == "rss":
            url = c.get("link") or c.get("url")
        else:
            return None
        return {**c, "_slug": slug, "_url": url, "_score": priority_score(c, recent)}

    pool = [x for x in (normalize(c) for c in candidates) if x is not None]
    pool.sort(key=lambda x: x["_score"], reverse=True)
    if pool:
        print(
            f"[auto_daily] priority top3: "
            + " | ".join(f"{p['_score']:.0f}:{p['title'][:40]}" for p in pool[:3]),
            file=sys.stderr,
        )
    return pool


def pick_best(candidates: list[dict], existing_slugs: set[str],
              recent: list[str] | None = None) -> dict | None:
    """중복되지 않는 후보 중 개발자 우선순위 점수 최고 항목 선정."""
    pool = rank_candidates(candidates, existing_slugs, recent)
    return pool[0] if pool else None


# Hacker News RSS 요약은 "Article URL: ... Comments URL: ... Points: 160 # Comments: 122" 형태의
# 메타 문자열뿐이라 그대로 쓰면 카드 요약이 깨진다.
_HN_META_RE = re.compile(
    r"(Article URL:\s*\S+|Comments URL:\s*\S+|Points:\s*\d+|#\s*Comments:\s*\d+)", re.IGNORECASE
)


def clean_summary(text: str) -> str:
    return re.sub(r"\s+", " ", _HN_META_RE.sub(" ", text)).strip()


def build_entry(picked: dict, new_id: int, today: str) -> dict:
    title_raw = picked["title"].strip()
    summary = clean_summary(picked.get("selftext") or picked.get("summary") or "")
    if not summary:
        summary = title_raw
    summary = summary[:240]
    tags_seed = re.findall(r"[A-Z][a-zA-Z]+", title_raw)[:3] or ["AI", "기술", "트렌드"]
    return {
        "id": new_id,
        "slug": picked["_slug"],
        "title": title_raw,
        "summary": summary,
        "content": "",
        "category": "ai" if picked.get("subreddit") in {"artificial", "MachineLearning"} else "news",
        "external_link": picked["_url"],
        "tags": tags_seed,
        "created_at": today,
        "span": "",
        "theme": detect_theme(title_raw, summary),
    }


def run(cmd: list[str]) -> None:
    print(f"$ {' '.join(cmd)}", file=sys.stderr)
    subprocess.check_call(cmd)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="카드뉴스 데일리 1건 자동 추가")
    ap.add_argument("--claude-caption", action="store_true", default=False,
                    help="(옵트인) Claude 문구 생성·검수 후 승인 대기 파일만 남김. 게시 내용은 바꾸지 않음")
    ap.add_argument("--caption-out-dir", type=Path, default=None,
                    help="승인 대기 파일 위치 (기본 /tmp/card_caption_<날짜>)")
    ap.add_argument("--auto-publish", action="store_true", default=False,
                    help="Claude 문구가 코드 검사와 판정을 모두 통과한 후보만 한국어로 게시. "
                         "실패하면 다음 후보를 시도하고, 모두 실패하면 그날은 게시하지 않음")
    ap.add_argument("--max-attempts", type=int, default=AUTO_PUBLISH_MAX_ATTEMPTS,
                    help=f"--auto-publish 에서 Claude 에 보낼 후보 최대 수 (기본 {AUTO_PUBLISH_MAX_ATTEMPTS})")
    return ap.parse_args(argv)


def run_claude_caption(picked: dict, today: str, out_dir: Path | None) -> None:
    """옵트인 섀도 모드. 실패는 로그만 남기고 데일리 게시 흐름에는 영향을 주지 않는다."""
    try:
        if str(LIB) not in sys.path:
            sys.path.insert(0, str(LIB))
        from caption.config import load_config
        from caption.runner import run_items
        from caption.source_text import item_from_candidate

        target = out_dir or Path(f"/tmp/card_caption_{today}")
        run_items([item_from_candidate(picked)], load_config(), target)
        print(f"[auto_daily] claude-caption 승인 대기 파일: {target}", file=sys.stderr)
    except Exception as e:  # 옵트인 단계 실패가 데일리 게시를 막지 않게 한다
        print(f"[auto_daily] claude-caption 실패(게시 영향 없음): {type(e).__name__}: {e}", file=sys.stderr)


AUTO_PUBLISH_MAX_ATTEMPTS = 3
# 마지막 게시일로부터 이 일수가 지나도 게시할 카드가 없으면 워크플로를 실패시켜 알림이 가게 한다.
STALE_AFTER_DAYS = 3


def last_published_date() -> datetime.date | None:
    """page.tsx 에서 가장 최근 게시일. 카드가 없으면 None."""
    dates = re.findall(r'created_at:\s*"(\d{4}-\d{2}-\d{2})', PAGE_TSX.read_text(encoding="utf-8"))
    return datetime.date.fromisoformat(max(dates)) if dates else None


def no_publish_exit_code(last: datetime.date | None, today: datetime.date) -> int:
    """게시하지 못한 날의 종료 코드. 하루 이틀은 경고, STALE_AFTER_DAYS 일부터는 실패."""
    gap = (today - last).days if last else None
    if gap is not None and gap < STALE_AFTER_DAYS:
        print(f"::warning::카드뉴스를 게시하지 못함 (마지막 게시 {last}, {gap}일 전)")
        return 0
    print(f"::error::카드뉴스가 {gap if gap is not None else '?'}일째 게시되지 않음 (마지막 게시 {last}) — "
          "card-caption 아티팩트에서 탈락 사유를 확인하세요")
    return 1


class NoClaudeClient(RuntimeError):
    """--auto-publish 인데 Claude 호출 경로가 없다(키 미등록 등). 설정 오류라 워크플로를 실패시킨다."""


CAPTION_EXTRA_FIELDS = ("points", "why", "key_numbers", "comparison", "figure_plan")


def apply_caption(entry: dict, patch: dict) -> dict:
    """검사·판정을 통과한 Claude 문구로 엔트리의 표시 필드를 바꾼다. slug·링크·id 는 유지."""
    out = dict(entry)
    if patch.get("title") and patch["title"] != entry["title"]:
        out["title"], out["original_title"] = patch["title"], entry.get("original_title") or entry["title"]
    if patch.get("head"):
        out["cover"] = {**(entry.get("cover") or {}), "head": list(patch["head"])}      # 그림 조판이 읽는 짧은 제목
    if patch.get("summary"):
        out["summary"] = patch["summary"]
    if patch.get("tags"):
        out["tags"] = list(patch["tags"])
    if patch.get("category") in {"ai", "dev", "trend", "news"}:
        out["category"] = patch["category"]
    # 요점·왜 중요한가·숫자·비교는 검사를 통과한 것만 patch 에 들어 있다. 없으면 엔트리에도 만들지 않는다
    return {**out, **{key: patch[key] for key in CAPTION_EXTRA_FIELDS if patch.get(key)}}


def with_figure_plan(result: dict, source_text: str, client, out_dir: Path) -> dict:
    """게시할 문구에 그림 계획(figure_plan)을 더한 새 결과. 실패하면 문구는 그대로 두고 까닭만 남긴다(그림은 A 로 나간다)."""
    try:
        from figure import plan as planning

        plan = planning.make(result["final_card"], source_text, client)
        for note in plan["notes"]:
            print(f"[figure] {note}", file=sys.stderr)
        print(f"[figure] 그릴 순서: {', '.join(f['kind'] for f in plan['figures']) or '없음(A 로 그림)'}, 큰 말: {plan['word'] or '제목에서 고름'}", file=sys.stderr)
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "figure-plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
        kept = {k: plan[k] for k in ("word", "motion", "figures")}
        return {**result, "proposed_entry_patch": {**result["proposed_entry_patch"], "figure_plan": kept}}
    except Exception as e:  # 그림 때문에 그날 카드가 멈추지 않게 한다
        print(f"[figure] 그림 계획 실패, A 로 그림(게시 영향 없음): {type(e).__name__}: {e}", file=sys.stderr)
        return result


def select_with_caption(pool: list[dict], max_attempts: int, out_dir: Path,
                        run_one=None, client_choice=None) -> tuple[dict, dict] | None:
    """순위대로 Claude 문구를 만들어 approve_candidate 인 첫 후보와 patch 를 돌려준다.

    Reddit 등 입력 제외 대상은 호출 없이 건너뛰고 시도 횟수에 넣지 않는다.
    run_one(picked) -> result dict 는 테스트에서 바꿔 끼운다.
    """
    if str(LIB) not in sys.path:
        sys.path.insert(0, str(LIB))
    from caption.config import load_config
    from caption.source_text import check_skip, item_from_candidate

    cfg = load_config()
    if run_one is None:
        from caption.clients import select_client
        from caption.flow import REC_APPROVE, run_caption
        from caption.report import write_outputs

        choice = client_choice or select_client(cfg)
        if choice.client is None:
            raise NoClaudeClient(choice.reason)

        def run_one(picked: dict) -> dict:
            item = item_from_candidate(picked)
            result, source_text = run_caption(item, cfg, choice.client, client_reason=choice.reason)
            write_outputs(result, source_text, out_dir, item.item_id or item.title)
            if result.get("recommendation") != REC_APPROVE:
                return result
            return with_figure_plan(result, source_text, choice.client, out_dir)

    attempts = 0
    for picked in pool:
        if attempts >= max_attempts:
            break
        if check_skip(item_from_candidate(picked), cfg.get("extra_blocked_domains") or []):
            continue
        attempts += 1
        try:
            result = run_one(picked)
        except Exception as e:  # 한 후보 실패는 다음 후보로 넘어간다
            print(f"[auto_daily] caption 예외 → 다음 후보: {type(e).__name__}: {e}", file=sys.stderr)
            continue
        rec = result.get("recommendation")
        print(f"[auto_daily] caption {attempts}/{max_attempts} {picked['_slug']}: "
              f"{result.get('status')} {rec or result.get('skip_reason') or result.get('error') or ''} "
              f"cost=${result.get('cost_total_usd')}", file=sys.stderr)
        for d in result.get("dropped_fields") or []:
            print(f"[auto_daily]   뺀 필드 {d['field']} [{d['rule']}]: {d['detail']}", file=sys.stderr)
        if result.get("status") == "pending_review" and rec == "approve_candidate":
            return picked, result["proposed_entry_patch"]
    return None


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    today = datetime.date.today().isoformat()
    collect_out = Path(f"/tmp/news_daily_{today}.json")
    entry_out = Path(f"/tmp/entry_{today}.json")
    entry_done = Path(f"/tmp/entry_{today}_done.json")
    all_entries = Path(f"/tmp/all_entries_{today}.json")

    # 1) collect
    run(["uv", "run", "--quiet", str(LIB / "pipeline.py"),
         "--mode", "collect", "--output", str(collect_out)])

    candidates = json.loads(collect_out.read_text())
    print(f"[auto_daily] {len(candidates)} candidates", file=sys.stderr)

    existing_slugs, max_id = existing_slugs_and_max_id()
    pool = rank_candidates(candidates, existing_slugs, recent_hosts())
    if not pool:
        print("[auto_daily] 새 후보 없음 — 오늘은 게시하지 않음", file=sys.stderr)
        return no_publish_exit_code(last_published_date(), datetime.date.today())

    if args.auto_publish:
        out_dir = args.caption_out_dir or Path(f"/tmp/card_caption_{today}")
        try:
            chosen = select_with_caption(pool, args.max_attempts, out_dir)
        except NoClaudeClient as e:
            print(f"[auto_daily] --auto-publish 인데 Claude 호출 경로 없음: {e}", file=sys.stderr)
            return 1
        if chosen is None:
            print(f"[auto_daily] 검사 통과 후보 없음 — 오늘은 게시하지 않음 (기록: {out_dir})", file=sys.stderr)
            return no_publish_exit_code(last_published_date(), datetime.date.today())
        picked, patch = chosen
        entry = apply_caption(build_entry(picked, max_id + 1, today), patch)
    else:
        picked = pool[0]
        entry = build_entry(picked, max_id + 1, today)
    entry_out.write_text(json.dumps([entry], ensure_ascii=False, indent=2))
    print(f"[auto_daily] picked: id={entry['id']} slug={entry['slug']}", file=sys.stderr)

    if args.claude_caption and not args.auto_publish:
        run_claude_caption(picked, today, args.caption_out_dir)

    # 2) backfill image
    run(["uv", "run", "--quiet", str(LIB / "pipeline.py"),
         "--mode", "backfill", "--input", str(entry_out), "--output", str(entry_done)])

    # 3) merge with existing page.tsx entries
    run(["python3", str(LIB / "merge_and_publish.py"), str(entry_done), str(all_entries)])

    # 4) publish to page.tsx
    run(["uv", "run", "--quiet", str(LIB / "publish.py"),
         "--entries", str(all_entries)])

    # 워크플로 커밋 메시지용. page.tsx 첫 항목은 정렬 때문에 새 카드가 아닐 수 있다.
    title_file = os.environ.get("CARD_NEWS_TITLE_FILE")
    if title_file:
        Path(title_file).write_text(entry["title"], encoding="utf-8")

    print(f"[auto_daily] done: {entry['slug']}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
