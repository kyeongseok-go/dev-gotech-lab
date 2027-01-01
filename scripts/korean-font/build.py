#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools==4.60.2", "brotli==1.2.0"]
# ///
"""사이트에 쓰인 글자만 담은 본문 글꼴을 만든다.   실행: pnpm font

만드는 것(모두 커밋한다. 빌드와 배포는 이 스크립트를 부르지 않는다)
  public/fonts/gotechy-sans/GotechySans.<해시>.woff2   사이트에 쓰인 한글과 기호
  public/fonts/gotechy-sans/PretendardLatin.<해시>.woff2  영문 조각. 공식 파일을 고치지 않고 옮긴 것
  public/fonts/gotechy-sans/OFL.txt
  src/app/korean-font.css      글꼴 선언과 담은 글자의 범위(unicode-range)

영문을 따로 두는 이유: 맥 크롬은 영문 글리프가 든 글꼴만 16px 이하에서 가장자리를 다르게 칠한다(화면을 찍어 확인).
한 파일로 합치면 한글이나 영문 가운데 하나는 전과 다르게 보인다.

여기에 없는 글자는 브라우저가 전처럼 Pretendard 조각(jsDelivr)을 받아 그린다. 그래서 새 글을 올릴 때마다
돌릴 필요는 없고, 새 글자가 쌓였을 때 한 번 돌리면 된다.

이름을 바꾸는 이유: Pretendard 는 SIL OFL 1.1 이고 'Pretendard' 가 예약된 글꼴 이름이다. 글자를 덜어 낸 글꼴은
수정본이라 그 이름을 쓸 수 없다(조건 3). 저작권 표시와 라이선스 전문은 나란히 둔다(조건 2).
"""
from __future__ import annotations

import copy
import hashlib
import io
import re
import subprocess
import tempfile
import urllib.request
from pathlib import Path
from typing import NamedTuple

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public/fonts/gotechy-sans"
CSS_FILE = ROOT / "src/app/korean-font.css"

VERSION = "1.3.9"
REPO = f"https://raw.githubusercontent.com/orioncactus/pretendard/v{VERSION}"
SOURCES = {
    "font": (f"{REPO}/packages/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
             "9599f12fd42fc0bce1cd50b47a0c022e108d7aa64dd0d1bb0ed44f3282d900b4"),
    # v1.3.9 의 LICENSE 에는 없는 바탕 글꼴(Source, Inter, M PLUS)의 저작권까지 적힌 뒤 판을 싣는다
    "license": ("https://raw.githubusercontent.com/orioncactus/pretendard/0189074fdad117a5e360aad00a59b47225429c31/LICENSE",
                "82e9c8a4b203261f10ddba1296422d64914ff3d4b7bd8a12896d03f0f088d70a"),
    "latin": (f"{REPO}/packages/pretendard/dist/web/variable/woff2-dynamic-subset/PretendardVariable.subset.91.woff2",
              "fc9fcd1bea9c8f43f97136a1e89bfa6e34db85f820f86538288647b4c24c5b06"),
    # 레이아웃이 쓰는 CSS 와 같은 판. 어느 글자가 어느 조각에 있는지 여기서 읽는다
    "chunks": (f"{REPO}/dist/web/variable/pretendardvariable-dynamic-subset.css",
               "7802465df48a4fe19d6f959d8150da79543d2721b29fb41bd34f9636e33ea38b"),
}

LATIN_CHUNK = 91
FAMILY = "Gotechy Sans"
POSTSCRIPT = "GotechySans"
RESERVED = ("Pretendard", "Source", "Inter", "M PLUS 1")
# 브라우저가 늘 켜는 기능 + globals.css 가 쓰는 ss06, tnum
FEATURES = ["calt", "ccmp", "clig", "locl", "rlig", "kern", "mark", "mkmk", "ss06", "tnum"]
# 사이트는 400 아래 굵기를 쓰지 않는다. 기본값(400)과 끝값을 그대로 두면 굵기 계산이 달라지지 않는다
WEIGHTS = (400, 930)
CSS_WEIGHTS = "400 920"
TEXT_SUFFIXES = {".mdx", ".md", ".json", ".ts", ".tsx", ".css"}
# 영어·일본어 번역본과 일본어 문구 사전. 일본어 화면은 기기에 깔린 일본어 글꼴로 그리므로(globals.css 의 [lang="ja"])
# 그 글자를 한글 글꼴에 담지 않는다. 담으면 가나만 이 글꼴로 그려져 한자와 모양이 어긋나고 파일도 커진다
OTHER_LANGUAGE_PATHS = ("content/i18n/", "src/lib/i18n/ja/")


def fetch(kind: str) -> bytes:
    url, expected = SOURCES[kind]
    cached = Path(tempfile.gettempdir()) / f"pretendard-{VERSION}-{kind}-{expected[:8]}"
    data = cached.read_bytes() if cached.exists() else urllib.request.urlopen(url, timeout=60).read()
    actual = hashlib.sha256(data).hexdigest()
    if actual != expected:
        raise SystemExit(f"받은 파일이 기록과 다릅니다: {url}\n  기록 {expected}\n  실제 {actual}")
    cached.write_bytes(data)
    return data


def parse_chunks(css: str) -> dict[int, int]:
    """글자 → 지금 받는 조각의 번호"""
    owner: dict[int, int] = {}
    for chunk, ranges in re.findall(r"subset\.(\d+)\.woff2.*?unicode-range:\s*([^;}]*)", css, re.DOTALL):
        for part in ranges.split(","):
            first, _, last = part.strip().removeprefix("U+").partition("-")
            owner.update({code: int(chunk) for code in range(int(first, 16), int(last or first, 16) + 1)})
    return owner


def site_characters() -> set[int]:
    """커밋된 글과 화면 코드에 나오는 글자"""
    listed = subprocess.run(["git", "ls-files", "-z", "content", "src"], cwd=ROOT, check=True, capture_output=True)
    names = [name for name in listed.stdout.decode().split("\0") if not name.startswith(OTHER_LANGUAGE_PATHS)]
    files = [ROOT / name for name in names if Path(name).suffix in TEXT_SUFFIXES]
    return {ord(char) for file in files if file != CSS_FILE for char in file.read_text("utf-8")}


def options() -> subset.Options:
    made = subset.Options()
    made.layout_features = FEATURES
    made.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    made.notdef_outline = True
    return made


class Group(NamedTuple):
    """지금 조각 하나에 든 글자들"""
    typed: set[str]
    """글자가 바로 가리키는 글리프"""
    glyphs: set[str]
    """규칙으로 바뀌어 나올 수 있는 글리프까지"""


def group_of(font: TTFont, codes: set[int]) -> Group:
    closing = subset.Subsetter(options())
    closing.populate(unicodes=codes)
    closing._closure_glyphs(font)
    cmap = font.getBestCmap()
    return Group({cmap[code] for code in codes}, set(closing.glyphs_gsubed))


def walk(root):
    """규칙 표 안의 모든 객체와 목록을 한 번씩 돌려준다"""
    seen, stack = set(), [root]
    while stack:
        item = stack.pop()
        if id(item) in seen or not (isinstance(item, (list, tuple, dict)) or hasattr(item, "__dict__")):
            continue
        seen.add(id(item))
        yield item
        if isinstance(item, (list, tuple)):
            stack.extend(item)
        else:
            stack.extend((item if isinstance(item, dict) else vars(item)).values())


def adapt(lookup, offset: int, copies: dict[str, str]) -> None:
    """조각마다 만든 규칙 사본에서, 부르는 규칙의 번호를 옮기고 글리프 이름을 그 조각의 것으로 바꾼다"""
    def swap(value):
        return copies.get(value, value) if isinstance(value, str) else value

    for item in list(walk(lookup)):
        if type(item).__name__ in ("SubstLookupRecord", "PosLookupRecord"):
            item.LookupListIndex += offset
        if isinstance(item, list):
            item[:] = [swap(value) for value in item]
        elif isinstance(item, dict):
            renamed = {swap(key): swap(value) for key, value in item.items()}
            item.clear()
            item.update(renamed)
        elif not isinstance(item, tuple):
            vars(item).update({key: swap(value) for key, value in vars(item).items()})


def private_copies(font: TTFont, groups: list[Group]) -> list[dict[str, str]]:
    """두 조각에 함께 든 글리프(×, <, > 따위)는 조각마다 자기 것을 갖게 한다. 나눠 쓰면 두 조각의 규칙이 이어진다"""
    font.ensureDecompiled()
    glyf, gvar, metrics = font["glyf"], font["gvar"], font["hmtx"].metrics
    for name in font.getGlyphOrder():
        glyf[name].expand(glyf)
    owner = {name: number for number, group in enumerate(groups) for name in group.typed}
    after: dict[str, list[str]] = {}
    copies: list[dict[str, str]] = []
    for number, group in enumerate(groups):
        mine: dict[str, str] = {}
        for name in sorted(group.glyphs - {".notdef"}):
            if owner.setdefault(name, number) == number:
                continue
            mine[name] = f"{name}.part{number}"
            after.setdefault(name, []).append(mine[name])
        copies.append(mine)
    # 원본 바로 뒤에 끼운다. 규칙 표는 글리프 순서대로 적혀 있어야 한다
    order = [name for original in font.getGlyphOrder() for name in (original, *after.get(original, []))]
    for original, names in after.items():
        for name in names:
            glyf.glyphs[name] = copy.deepcopy(glyf.glyphs[original])
            gvar.variations[name] = copy.deepcopy(gvar.variations[original])
            metrics[name] = metrics[original]
    font.setGlyphOrder(order)
    glyf.glyphOrder = order
    return copies


def split_rules(font: TTFont, groups: list[Group]) -> None:
    """글자 모양·간격 규칙을 조각마다 따로 둔다.

    지금은 글자가 조각 글꼴 수십 개에 나뉘어 있어서 다른 조각의 글자끼리는 규칙이 걸리지 않는다. 그냥 한 파일로
    합치면 '가-'의 줄표가 올라가는 것처럼 3만 쌍이 넘게 모양이나 간격이 달라진다.
    """
    copies = private_copies(font, groups)
    mark_sets = getattr(font["GDEF"].table, "MarkGlyphSetsDef", None)
    for tag in ("GSUB", "GPOS"):
        table = font[tag].table
        originals = table.LookupList.Lookup
        size = len(originals)
        lookups = []
        for number, group in enumerate(groups):
            scope = subset.Subsetter(options())
            scope.glyphs = group.glyphs
            scope.used_mark_sets = list(range(len(mark_sets.Coverage))) if mark_sets else []
            for original in originals:
                lookup = copy.deepcopy(original)
                lookup.subset_glyphs(scope)
                adapt(lookup, number * size, copies[number])
                lookups.append(lookup)
        table.LookupList.Lookup = lookups
        table.LookupList.LookupCount = len(lookups)
        for record in table.FeatureList.FeatureRecord:
            feature = record.Feature
            feature.LookupListIndex = [n * size + i for n in range(len(groups)) for i in feature.LookupListIndex]
            feature.LookupCount = len(feature.LookupListIndex)


def rename(font: TTFont) -> None:
    """예약된 이름을 지운다. 저작권(0)과 라이선스(13, 14)는 그대로 둔다"""
    names = font["name"]
    values = {1: FAMILY, 2: "Regular", 3: f"{VERSION};{POSTSCRIPT}", 4: FAMILY, 5: f"Version {VERSION}", 6: POSTSCRIPT}
    names.names = [record for record in names.names if record.nameID not in values]
    for name_id, value in values.items():
        names.setName(value, name_id, 3, 1, 0x409)
    for record in names.names:
        if record.nameID in values and any(word in str(record) for word in RESERVED):
            raise SystemExit(f"예약된 이름이 남았습니다: {record}")


def reduce(font: TTFont, codes: set[int]) -> TTFont:
    subsetter = subset.Subsetter(options())
    subsetter.populate(unicodes=codes)
    subsetter.subset(font)
    saved = io.BytesIO()
    font.save(saved)
    return TTFont(saved, recalcTimestamp=False, lazy=False)


def build(codes: set[int], owner: dict[int, int]) -> bytes:
    font = reduce(TTFont(io.BytesIO(fetch("font")), recalcTimestamp=False), codes)
    chunks = sorted({owner[code] for code in codes})
    split_rules(font, [group_of(font, {code for code in codes if owner[code] == chunk}) for chunk in chunks])
    font = instancer.instantiateVariableFont(reduce(font, codes), {"wght": WEIGHTS})
    rename(font)
    font.flavor = "woff2"
    made = io.BytesIO()
    font.save(made)
    return made.getvalue()


def unicode_range(codes: set[int]) -> str:
    runs: list[list[int]] = []
    for code in sorted(codes):
        if runs and runs[-1][1] == code - 1:
            runs[-1][1] = code
        else:
            runs.append([code, code])
    return ",".join(f"U+{a:x}" if a == b else f"U+{a:x}-{b:x}" for a, b in runs)


def save_font(name: str, data: bytes) -> str:
    file = f"{name}.{hashlib.sha256(data).hexdigest()[:8]}.woff2"
    (OUT_DIR / file).write_bytes(data)
    return f"/fonts/gotechy-sans/{file}"


def face(url: str, codes: set[int]) -> str:
    # 굵기 범위가 서로 같아야 브라우저가 두 선언을 한 글꼴로 묶는다
    return (f'@font-face {{\n\tfont-family: "{FAMILY}";\n\tfont-style: normal;\n\tfont-weight: {CSS_WEIGHTS};\n'
            f'\tfont-display: swap;\n\tsrc: url("{url}") format("woff2");\n\tunicode-range: {unicode_range(codes)};\n}}\n')


def main() -> None:
    owner = parse_chunks(fetch("chunks").decode())
    available = set(TTFont(io.BytesIO(fetch("font"))).getBestCmap())
    latin = {code for code, chunk in owner.items() if chunk == LATIN_CHUNK}
    # 원본에는 있어도 지금 조각에 없는 글자(−)는 담지 않는다. 담으면 그 글자만 모양이 달라진다
    codes = (site_characters() & available & set(owner)) - latin
    data = build(codes, owner)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("*.woff2"):
        old.unlink()
    latin_url, url = save_font("PretendardLatin", fetch("latin")), save_font(POSTSCRIPT, data)
    (OUT_DIR / "OFL.txt").write_bytes(fetch("license"))
    CSS_FILE.write_text(
        "/* pnpm font 가 만든다. 손으로 고치지 않는다 (scripts/korean-font/build.py)\n"
        f"   Pretendard {VERSION} 의 영문 조각(원본 그대로)과, 사이트에 쓰인 한글·기호 {len(codes)}자만 남긴 수정본.\n"
        "   SIL OFL 1.1, 전문은 public/fonts/gotechy-sans/OFL.txt\n"
        "   범위 밖의 글자는 --font-body 의 다음 글꼴(Pretendard 조각)이 맡는다 */\n"
        + face(latin_url, latin) + face(url, codes), "utf-8")
    print(f"{latin_url}  {len(fetch('latin')) / 1000:.1f}KB\n{url}  {len(codes)}자  {len(data) / 1000:.1f}KB")


if __name__ == "__main__":
    main()
