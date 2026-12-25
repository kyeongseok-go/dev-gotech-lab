"""원문 확보 → 생성 → 코드 검사 → (걸리면 고쳐쓰기) → 판정 → 승인 대기 산출물(dict).

게시는 하지 않는다. 결과의 status 는 항상 pending_review / skipped / error 중 하나다.
"""
from __future__ import annotations

import datetime
from dataclasses import asdict
from typing import Any, Mapping

from . import prompts
from .checks import count_core, drop_optional, is_optional, run_checks, summarize_rules, without_optional
from .clients import CallError, CallResult, ClaudeClient
from .source_text import CaptionItem, Fetcher, SourceText, acquire_source, check_skip

STATUS_PENDING = "pending_review"
STATUS_SKIPPED = "skipped"
STATUS_ERROR = "error"

REC_APPROVE = "approve_candidate"   # 검사·판정 모두 통과(근거 없는 보조 문장은 뺀 상태) — 게시 가능
REC_EDIT = "needs_edit"             # 위반·확인 불가가 있음 — 고친 뒤 승인
REC_REJECT = "reject"               # 판정에 '틀림' 이 있음 — 쓰지 않음

SCHEMA_VERSION = 1
CORE_CLAIMS = frozenset({"title_ko", "hook"})  # 빼면 카드가 성립하지 않는 주장


def _now() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")


def _base(item: CaptionItem, cfg: Mapping[str, Any]) -> dict[str, Any]:
    return {
        "schema_version": SCHEMA_VERSION,
        "created_at": _now(),
        "item": asdict(item),
        "model": cfg.get("model"),
        "published": False,
    }


def _call_record(step: str, res: CallResult) -> dict[str, Any]:
    return {
        "step": step,
        "model": res.model,
        "cost_usd": res.cost_usd,
        "cost_source": res.cost_source,
        "duration_s": res.duration_s,
        "input_tokens": res.usage.get("input_tokens"),
        "output_tokens": res.usage.get("output_tokens"),
        "cache_creation_input_tokens": res.usage.get("cache_creation_input_tokens"),
        "cache_read_input_tokens": res.usage.get("cache_read_input_tokens"),
    }


def _source_info(src: SourceText) -> dict[str, Any]:
    return {
        "method": src.method,
        "confidence": src.confidence,
        "fetch_status": src.fetch_status,
        "chars_used": len(src.text),
        "original_chars": src.original_chars,
        "truncated": src.truncated,
        "notes": list(src.notes),
    }


def summarize_judge(card: Mapping[str, Any], raw: Mapping[str, Any]) -> dict[str, Any]:
    """판정 결과를 주장 목록과 맞춰 정리. 판정이 빠진 주장은 '확인 불가' 로 본다.

    선택 필드의 '틀림' 은 그 필드만 빼면 되므로 실패로 치지 않는다.
    """
    claims = prompts.build_claims(card)
    by_id = {}
    for v in raw.get("verdicts") or []:
        cid = str(v.get("claim_id", ""))
        if cid and cid not in by_id:
            by_id[cid] = v
    rows = []
    for claim in claims:
        v = by_id.get(claim["claim_id"])
        verdict = v.get("verdict") if v else prompts.VERDICT_UNKNOWN
        if verdict not in prompts.VERDICTS:
            verdict = prompts.VERDICT_UNKNOWN
        rows.append({
            "claim_id": claim["claim_id"],
            "kind": claim["kind"],
            "text": claim["text"],
            "verdict": verdict,
            "reason": (v or {}).get("reason", "판정 누락 — 확인 불가로 처리"),
            "source_quote": (v or {}).get("source_quote", ""),
        })
    counts = {k: sum(1 for r in rows if r["verdict"] == k) for k in prompts.VERDICTS}
    return {
        "passed": not any(r["verdict"] == prompts.VERDICT_WRONG and not is_optional(r["claim_id"]) for r in rows),
        "counts": counts,
        "verdicts": rows,
        "overall_note": str(raw.get("overall_note", "")),
    }


def apply_exclusions(card: Mapping[str, Any], judge: Mapping[str, Any]) -> tuple[dict[str, Any], list[str]]:
    """'확인 불가' 문장과 '틀림' 인 선택 필드를 뺀 카드(새 객체), 제외한 claim_id 목록.

    제목·표지는 빼지 않고 표시만 한다.
    """
    excluded = {
        r["claim_id"] for r in judge.get("verdicts", [])
        if r["verdict"] == prompts.VERDICT_UNKNOWN
        or (r["verdict"] == prompts.VERDICT_WRONG and is_optional(r["claim_id"]))
    }
    facts = [x for i, x in enumerate(card.get("facts") or []) if f"facts[{i}]" not in excluded]
    return {**without_optional(card, excluded), "facts": facts}, sorted(excluded)


def recommend(checks: Mapping[str, Any], judge: Mapping[str, Any] | None, excluded: list[str],
              final_checks: Mapping[str, Any] | None = None) -> str:
    """'확인 불가' 문장을 뺀 최종안이 여전히 검사를 통과하면 게시할 수 있다.

    제목·표지는 뺄 수 없으므로 그 둘이 확인 불가면 게시하지 않는다.
    사실 문장이 빠지면 개수(정확히 3개) 검사에서 걸린다.
    """
    if judge is not None and not judge["passed"]:
        return REC_REJECT
    if not checks["passed"] or judge is None:
        return REC_EDIT
    if excluded and (CORE_CLAIMS & set(excluded) or not (final_checks or {}).get("passed")):
        return REC_EDIT
    return REC_APPROVE


def settle_points(card: Mapping[str, Any], limits: Mapping[str, int], confidence: str) -> tuple[dict[str, Any], list[dict[str, str]]]:
    """요점을 실을 수 있는지 정한다. (카드, 뺀 이유) — 요점이 모자라도 카드는 그대로 게시한다."""
    points = card.get("points") or []
    if confidence == "low":
        reason = "본문을 읽지 못해 요점을 싣지 않음"
    elif len(points) < limits["points_min"]:
        reason = f"확인된 요점이 {len(points)}개뿐이라 싣지 않음(기준 {limits['points_min']}개)"
    else:
        return dict(card), []
    return {**card, "points": []}, [{"rule": "points", "field": "points", "detail": reason}]


def _checked(card: Mapping[str, Any], source: str, limits: Mapping[str, int]) -> dict[str, Any]:
    checks = run_checks(card, source, limits)
    return {**checks, "rule_counts": summarize_rules(checks["violations"])}


def _severity(checks: Mapping[str, Any]) -> tuple[int, int]:
    return count_core(checks["violations"]), len(checks["violations"])


def repair_card(card: dict[str, Any], checks: dict[str, Any], source: str, cfg: Mapping[str, Any],
                client: ClaudeClient) -> tuple[dict[str, Any], dict[str, Any], list[dict[str, Any]], str]:
    """검사에 걸린 문구를 최대 max_repairs 번 고친다. 위반이 줄지 않은 결과는 버린다.

    핵심 필드 위반 수를 먼저 견준다 — 선택 필드를 고치려다 제목이나 사실을 망친 결과는 쓰지 않는다.

    (문구, 검사 결과, 호출 기록, 오류) 를 돌려준다. 호출이 실패하면 그때까지의 최선을 유지한다.
    """
    limits = cfg["limits"]
    calls: list[dict[str, Any]] = []
    for _ in range(int(cfg.get("max_repairs", 0))):
        if checks["passed"]:
            break
        try:
            res = client.complete_json(prompts.generation_system_prompt(limits),
                                       prompts.repair_user_prompt(source, card, checks["violations"]),
                                       prompts.GENERATION_SCHEMA)
        except CallError as e:
            return card, checks, calls, f"고쳐쓰기 호출 실패: {e}"
        calls.append(_call_record("repair", res))
        fixed = _checked(res.data, source, limits)
        if _severity(fixed) < _severity(checks):
            card, checks = res.data, fixed
    return card, checks, calls, ""


def proposed_entry_patch(card: Mapping[str, Any]) -> dict[str, Any]:
    """page.tsx 엔트리에 덮어쓸 필드. 선택 필드는 값이 있을 때만 싣는다(근거 구절은 싣지 않음).

    이름은 화면의 CardNewsItem(src/lib/card-news.ts)과 같다.
    """
    facts = [f.get("text", "") for f in card.get("facts") or []]
    points = [t for t in (str(p.get("text", "")).strip() for p in card.get("points") or []) if t]
    hook = [str(line) for line in card.get("hook") or []]
    why = " ".join(map(str, card.get("why_it_matters") or []))
    numbers = [{"value": n.get("value", ""), "label": n.get("label", "")} for n in card.get("numbers") or []]
    comparison = card.get("comparison") or {}
    items = [{"name": x.get("name", ""), "value": x.get("value", "")} for x in comparison.get("items") or []]
    return {
        "title": card.get("title_ko", ""),
        "summary": " ".join(t for t in facts if t),
        "tags": list(card.get("tags") or []),
        "category": card.get("category", ""),
        **({"head": hook} if hook else {}),       # 그림에 얹는 짧은 제목(표지 문구). 제목과 같은 검사·판정을 거쳤다
        **({"points": points} if points else {}),
        **({"why": why} if why else {}),
        **({"key_numbers": numbers} if numbers else {}),
        **({"comparison": {"label": comparison.get("label", ""), "items": items}} if items else {}),
    }


def run_caption(item: CaptionItem, cfg: Mapping[str, Any], client: ClaudeClient | None,
                fetcher: Fetcher | None = None, client_reason: str = "") -> tuple[dict[str, Any], str]:
    """한 건 실행. (결과 dict, 모델에 넣은 원문 텍스트 — 건너뛰면 '') 를 돌려준다."""
    result = _base(item, cfg)
    skip = check_skip(item, cfg.get("extra_blocked_domains") or [])
    if skip:
        return {**result, "status": STATUS_SKIPPED, "skip_reason": skip.reason, "skip_detail": skip.detail}, ""
    if client is None:
        return {**result, "status": STATUS_SKIPPED, "skip_reason": "no_claude_client",
                "skip_detail": client_reason or "Claude 호출 경로 없음"}, ""

    result = {**result, "client": client.name, "client_reason": client_reason, "model": client.model}
    source = acquire_source(item, cfg.get("fetch") or {}, fetcher)
    result = {**result, "source": _source_info(source)}
    limits = cfg["limits"]
    calls: list[dict[str, Any]] = []

    try:
        gen = client.complete_json(
            prompts.generation_system_prompt(limits),
            prompts.generation_user_prompt(source.text, item.url, item.source_hint, source.confidence),
            prompts.GENERATION_SCHEMA,
        )
    except CallError as e:
        return {**result, "status": STATUS_ERROR, "error": f"생성 호출 실패: {e}", "calls": calls}, source.text
    calls.append(_call_record("generate", gen))
    first_checks = _checked(gen.data, source.text, limits)
    drafted, draft_checks, repair_calls, repair_error = repair_card(gen.data, first_checks, source.text, cfg, client)
    calls.extend(repair_calls)
    # 고쳐도 걸리는 선택 필드는 그 필드만 뺀다. 판정은 남은 문구만 본다
    card, dropped = drop_optional(drafted, draft_checks["violations"])
    card, no_points = settle_points(card, limits, source.confidence)
    checks = _checked(card, source.text, limits) if dropped or no_points else draft_checks

    judge: dict[str, Any] | None = None
    judge_error = ""
    if checks["passed"] or cfg.get("judge_even_if_checks_fail", True):
        claims = prompts.build_claims(card)
        try:
            jr = client.complete_json(prompts.JUDGE_SYSTEM_PROMPT,
                                      prompts.judge_user_prompt(source.text, claims),
                                      prompts.JUDGE_SCHEMA)
            calls.append(_call_record("judge", jr))
            judge = summarize_judge(card, jr.data)
        except CallError as e:
            judge_error = f"판정 호출 실패: {e}"

    final_card, excluded = apply_exclusions(card, judge) if judge else (dict(card), [])
    if not no_points:
        final_card, no_points = settle_points(final_card, limits, source.confidence)
    total = sum(c["cost_usd"] or 0 for c in calls)
    result = {
        **result,
        "status": STATUS_PENDING,
        "generated": drafted,
        "checks": checks,
        "dropped_fields": [*dropped, *no_points],
        "first_checks": first_checks,
        "repair_error": repair_error,
        "judge": judge,
        "judge_error": judge_error,
        "excluded_claims": excluded,
        "final_card": final_card,
        "recommendation": recommend(checks, judge, excluded, run_checks(final_card, source.text, limits)),
        "proposed_entry_patch": proposed_entry_patch(final_card),
        "calls": calls,
        "cost_total_usd": round(total, 6),
    }
    return result, source.text
