"""그림 명세 대조. 그림에 적는 숫자, 단위, 이름, 늘고 줄음이 원문과 하나라도 다르면 그 그림을 쓰지 않는다.

명세 한 개: {kind, label, direction, items: [{name, value, note, state, evidence}]}
  number  숫자 하나를 크게          change  전 → 후(원문이 바뀌었다고 적은 두 값)
  rank    같은 단위 값 2~4개 막대    flow    들어가는 것 → 나오는 것
  split   문제 있는 쪽과 없는 쪽     code    원문에 나온 코드·값 그대로
"""
from __future__ import annotations

import re
from typing import Any, Mapping

from caption import checks

from . import evidence as proof, wording
from .wording import fold, is_transition, qualifier, squeeze

KINDS = {"number": (1, 1), "change": (2, 2), "rank": (2, 4), "flow": (2, 4), "split": (2, 2), "code": (1, 3)}
FIELDS = ("kind", "label", "direction")
ITEM_FIELDS = ("name", "value", "note", "state", "evidence")
USED = {"number": {"value"}, "change": {"name", "value"}, "rank": {"name", "value"}, "flow": {"name", "state"}, "split": {"name", "note", "state"}, "code": {"name", "state"}}
LABELED = {"number", "change", "rank"}
LABEL_MAX, VALUE_MAX, NOTE_MAX, EVIDENCE_MIN = 24, 12, 12, 8
NAME_MAX = {"rank": 18, "change": 16, "flow": 12, "split": 12, "code": 34}
WORD_MIN, WORD_MAX = 2, 8
_CODELIKE = re.compile(r"[_/=(){}<>\[\]\"'`$.:-]|\d")


def clean(spec: Mapping[str, Any]) -> dict[str, Any]:
    """아는 칸만 글자로 남기고, 그 종류의 그림에 나오지 않는 칸은 비운다."""
    top = {k: str(spec.get(k) or "").strip() for k in FIELDS}
    used = USED.get(top["kind"], set()) | {"evidence"}
    items = [{k: str(i.get(k) or "").strip() if k in used else "" for k in ITEM_FIELDS} for i in spec.get("items") or [] if isinstance(i, Mapping)]
    return {**top, "label": top["label"] if top["kind"] in LABELED else "", "items": [{**i, "value": wording.bare(i["value"])} for i in items]}


def grounded(spec: Mapping[str, Any], source: str) -> dict[str, Any]:
    """clean() 한 뒤 근거를 그 구절이 든 문장으로 넓힌다. 잘라 낸 자리에 있던 '최대', '100만 명 중' 을 놓치지 않는다."""
    kept = clean(spec)
    return {**kept, "items": [{**i, "evidence": proof.sentence(i["evidence"], source)} for i in kept["items"]]}


def card_text(card: Mapping[str, Any]) -> str:
    """검사와 판정을 거친 카드 글 전체. Claude 문구(final_card)와 저장된 카드 둘 다 받는다."""
    comparison = card.get("comparison") or {}
    rows = [*(card.get("numbers") or card.get("key_numbers") or []), *(comparison.get("items") or [])]
    texts = [x.get("text", "") if isinstance(x, Mapping) else x for key in ("facts", "points") for x in card.get(key) or []]
    parts = [card.get("title_ko") or card.get("title"), *(card.get("hook") or (card.get("cover") or {}).get("head") or []), card.get("summary"), *texts, comparison.get("label"),
             *(r.get(k) for r in rows for k in ("label", "name", "value"))]
    return " \n ".join(str(p) for p in parts if p)


def _known(phrase: str, source: str, card: str) -> bool:
    """원문에 그대로 있거나, 원문과 맞춰 본 카드 글에 그대로 있는 말."""
    return proof.has(phrase, source) or proof.has(phrase, card)


def _word_errors(spec: Mapping[str, Any], source: str, card: str) -> list[str]:
    phrases = [i[k] for i in spec["items"] for k in ("name", "note") if i[k]] if spec["kind"] in ("flow", "split") else []
    out = [f"원문에도 카드 글에도 없는 말: {p}" for p in phrases if not _known(p, source, card)]
    out += [f"원문에도 카드 글에도 없는 말: {w}" for w in spec["label"].split() if w.strip("()·,") and not _known(w.strip("()·,"), source, card)]
    # 막대의 지표 이름은 바로 앞 문장에 한 번만 적는 일이 많다. 뜻이 맞는지는 판정이 본다
    said = " ".join(proof.sentence(i["evidence"], source, before=int(spec["kind"] == "rank")) for i in spec["items"])
    out += [f"이름표의 {w} 이(가) 그 값의 문장에 없다" for w in proof.foreign_words(spec["label"], said)]
    if spec["kind"] in ("flow", "split"):
        out += [f"근거에 없는 이름: {w}" for i in spec["items"] for w in proof.foreign_words(i["name"], i["evidence"])]
    return out


def _length_errors(spec: Mapping[str, Any]) -> list[str]:
    limits = {"name": NAME_MAX.get(spec["kind"], 0), "value": VALUE_MAX, "note": NOTE_MAX}
    long = [f"{key} 이(가) 길다({len(i[key])}자 > {most}자): {i[key]}" for i in spec["items"] for key, most in limits.items() if len(i[key]) > most]
    return long + ([f"label 이 길다({len(spec['label'])}자 > {LABEL_MAX}자)"] if len(spec["label"]) > LABEL_MAX else [])


def _evidence_errors(spec: Mapping[str, Any], source: str) -> list[str]:
    out = []
    for i in spec["items"]:
        if len(i["evidence"]) < EVIDENCE_MIN:
            out.append("근거 구절이 없거나 너무 짧다")
        elif fold(i["evidence"]) not in fold(source):
            out.append(f"원문에 없는 근거: {i['evidence'][:60]}")
    return out


def _value_errors(spec: Mapping[str, Any], source: str) -> list[str]:
    """값의 숫자와 단위가 자기 근거에 있는 그대로인지. 숫자와 %·배·통화는 문구 검사와 같은 규칙을 쓴다."""
    fake = {"numbers": [{"value": i["value"], "label": "", "evidence": i["evidence"]} for i in spec["items"]]}
    out = [f"숫자 대조: {v['detail']}" if v["rule"] != checks.RULE_UNIT else f"단위 대조: {v['detail']}" for v in checks.check_numbers(fake, source)]
    for i in spec["items"]:
        found = wording.numerals(i["value"])
        single = len(found) == 1 or (len(found) == 2 and spec["kind"] == "number" and squeeze(i["value"]) in squeeze(i["evidence"]))
        if not single:
            out.append(f"숫자가 하나가 아니다: {i['value']}")
        elif not all(re.search(wording.literal(n), fold(i["evidence"])) for n in found):
            out.append(f"근거에 그대로 적힌 숫자가 아니다: {i['value']}")
        elif why := wording.unit_error(i["value"], i["evidence"]):
            out.append(why)
        if len(found) == 1 and spec["kind"] in ("number", "rank") and wording.is_part_of_range(found[0], i["evidence"]):
            out.append(f"범위의 한쪽만 적었다: {i['value']}")
        if spec["kind"] != "number" and any(qualifier(i["value"], i["evidence"])):
            out.append(f"어림한 값은 막대로 견주지 않는다: {i['value']}")
        if spec["kind"] != "number" and found and not float(found[0].replace(",", "")):
            out.append("0 은 막대로 그리지 않는다")
    return out + (proof.same_measure(spec["items"]) if spec["kind"] != "number" and not out else [])


def _rough_errors(raw: Mapping[str, Any], spec: Mapping[str, Any]) -> list[str]:
    """모델이 값에 붙인 어림말은 근거에서도 찾을 수 있어야 한다."""
    given = [str(i.get("value") or "").strip() for i in raw["items"] if isinstance(i, Mapping)]
    return [f"값에 붙인 어림말이 근거에 없다: {was}" for was, i in zip(given, spec["items"]) if i["value"] and was != i["value"] and not any(qualifier(i["value"], i["evidence"]))]


def _direction_errors(spec: Mapping[str, Any]) -> list[str]:
    """늘었다, 줄었다는 근거가 그렇게 적었을 때만 쓴다."""
    said = wording.directions(spec["label"]) | ({spec["direction"]} & {"up", "down"})
    if spec["kind"] == "change" and len(spec["items"]) == 2:
        first, last = (i["value"] for i in spec["items"])
        backed = {going(spec)}
        if not any(is_transition(i["evidence"], first, last) for i in spec["items"]):
            return [f"원문이 전과 후로 적은 값이 아니다: {first} → {last}"]
    elif spec["kind"] == "number":
        backed = wording.moved(wording.numerals(spec["items"][0]["value"])[-1], spec["items"][0]["evidence"])
    else:
        backed = wording.directions(" ".join(i["evidence"] for i in spec["items"]))
    if said and said != backed:
        return [f"원문에 없는 {'·'.join({'up': '늘었다', 'down': '줄었다'}[d] for d in sorted(said, reverse=True))}"]
    return []


def _name_errors(spec: Mapping[str, Any]) -> list[str]:
    """이름과 값의 짝. 전과 후의 이름은 둘 다 비워도 되지만 한쪽만 적지는 않는다."""
    items = spec["items"]
    if spec["kind"] == "change" and not any(i["name"] for i in items):
        return []
    fake = {"comparison": {"label": "x", "items": items}}
    return proof.pair_errors(items) or [v["detail"] for v in checks.check_comparison(fake)]


def _flow_errors(spec: Mapping[str, Any]) -> list[str]:
    states = [i["state"] for i in spec["items"]]
    if states.count("out") != 1 or not 1 <= states.count("in") <= 2 or states.count("via") > 1 or len(states) != sum(map(states.count, ("in", "via", "out"))):
        return ["흐름은 들어가는 것 1~2개, 거치는 것 0~1개, 나오는 것 1개다"]
    names = [squeeze(i["name"]) for i in spec["items"]]
    return ["흐름의 이름이 비었거나 겹친다"] if not all(names) or len(set(names)) < len(names) else []


def _split_errors(spec: Mapping[str, Any]) -> list[str]:
    sides = {i["state"]: i for i in spec["items"]}
    if set(sides) != {"ok", "no"}:
        return ["한쪽은 ok, 한쪽은 no 여야 한다"]
    if not all(i["name"] and i["note"] for i in spec["items"]):
        return ["이름이나 설명이 빈 쪽이 있다"]
    parts = {state: proof.clause(i["name"], i["evidence"]) for state, i in sides.items()}
    if None in parts.values() and sides["no"]["evidence"] == sides["ok"]["evidence"]:
        return ["한 문장 안에서 어느 쪽이 나쁜지 글자로 가릴 수 없다"]
    bad, fine = (parts[state] or sides[state]["evidence"] for state in ("no", "ok"))
    if not wording.is_negative(bad) or wording.is_safe(bad):
        return ["근거에 나쁜 쪽이라는 말이 없다"]
    return ["괜찮다는 쪽의 근거에 나쁘다는 말이 있다"] if wording.is_negative(fine) and not wording.is_safe(fine) else []


def _code_errors(spec: Mapping[str, Any], source: str) -> list[str]:
    exact = re.sub(r"\s+", " ", checks.normalize(source))
    alone, out = {checks.normalize(line) for line in source.splitlines()}, []         # 원문이 한 줄로 떼어 적은 명령
    for i in spec["items"]:
        name, said = checks.normalize(i["name"]), f"{i['name']} {i['evidence']}"
        if not name or not re.search(rf"(?<![0-9A-Za-z_-]){re.escape(name)}(?![0-9A-Za-z_-])", exact):
            out.append(f"원문에 없는 코드: {i['name']}")
        elif not name.isascii() or not (_CODELIKE.search(name) or name in alone):
            out.append(f"코드나 값이 아닌 말: {i['name']}")
        if i["state"] == "no" and not wording.is_negative(said) or i["state"] == "ok" and (wording.is_negative(i["name"]) or not wording.is_positive(said)):
            out.append(f"근거에 없는 성공·실패 표시: {i['name']}")
    return out


def errors(spec: Any, source: str, card: str) -> list[str]:
    """어긋난 점 목록. 비어 있으면 그려도 된다. source 는 원문, card 는 card_text() 의 글이다."""
    if not isinstance(spec, Mapping) or not isinstance(spec.get("items"), list):
        return ["그림 명세의 형식이 아니다"]
    raw, spec = spec, clean(spec)
    kind, items = spec["kind"], spec["items"]
    if kind not in KINDS:
        return [f"모르는 그림 종류: {kind}"]
    low, high = KINDS[kind]
    if not low <= len(items) <= high:
        return [f"항목 개수가 맞지 않는다: {len(items)}개(기준 {low}~{high}개)"]
    out = _length_errors(spec) + _evidence_errors(spec, source)
    if out:
        return out
    spec = grounded(spec, source)
    items = spec["items"]
    out = _word_errors(spec, source, card) + _rough_errors(raw, spec)
    out += [v["detail"] for v in checks.check_hype({"hook": [spec["label"], *(i[k] for i in items for k in ("name", "note"))]}, source)]
    if out:
        return out
    if kind in ("number", "change", "rank"):
        out += _value_errors(spec, source) or _direction_errors(spec)
        out += [] if spec["label"] else ["무엇의 값인지 적지 않았다"]
    if out:
        return out
    more = {"rank": lambda: _name_errors(spec), "change": lambda: _name_errors(spec), "flow": lambda: _flow_errors(spec), "split": lambda: _split_errors(spec), "code": lambda: _code_errors(spec, source)}
    return more[kind]() if kind in more else []


def going(spec: Mapping[str, Any]) -> str:
    """그림의 방향. change 는 두 값의 크기로 정한다."""
    if spec.get("kind") != "change":
        return spec.get("direction") if spec.get("direction") in ("up", "down") else ""
    first, last = (float(wording.numerals(i["value"])[0].replace(",", "")) for i in spec["items"])
    return "up" if last > first else "down" if last < first else ""


def after_share(spec: Mapping[str, Any]) -> float | None:
    """'35% 줄었다' 를 전을 1로 둔 뒤의 길이로. 줄거나 는 폭이라고 적힌 값이 아니면 None."""
    value, evidence = spec["items"][0]["value"], spec["items"][0]["evidence"]
    found, way = wording.numerals(value), going(spec)
    if not way or len(found) != 1 or not re.search(r"%|퍼센트|percent", fold(value)) or re.search(r"%\s?p|포인트", fold(value)):
        return None
    if not wording.is_delta(found[0], evidence):
        return None
    part = float(found[0].replace(",", "")) / 100
    after = 1 + part if way == "up" else 1 - part
    return after if 0 < after <= 4 else None


def word_errors(word: str, card: str) -> list[str]:
    """화면을 채우는 큰 말. 카드 글에 낱말 첫머리부터 그대로 있는 짧은 말만 쓴다."""
    if not WORD_MIN <= len(word) <= WORD_MAX:
        return [f"큰 말은 {WORD_MIN}~{WORD_MAX}자다: {word or '(빈칸)'}"]
    end = r"(?![0-9a-z]|[.,-][0-9])" if re.search(r"[0-9A-Za-z]$", word) else ""
    end += r"(?!\s?(?:%|퍼센트|[천만억조배]))" if word[-1].isdigit() else ""
    return [] if re.search(rf"(?<![0-9a-z가-힣]){re.escape(fold(word))}{end}", fold(card)) else [f"카드에 없는 큰 말: {word}"]
