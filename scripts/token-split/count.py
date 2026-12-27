# /// script
# requires-python = ">=3.9"
# dependencies = ["tiktoken==0.14.0"]
# ///
"""
"AI 알고 쓰기" 둘째 글의 도판(TokenSplitLab)이 보여 주는 토큰 표를 만든다.
OpenAI의 공식 라이브러리 tiktoken 으로 예문을 직접 쪼개 src/lib/token-split-data.ts 에 적는다.

  uv run --script scripts/token-split/count.py            표를 다시 만든다
  uv run --script scripts/token-split/count.py 글.mdx …    글 본문의 글자 수와 토큰 수를 잰다

한글 한 글자가 토큰 둘로 갈리면 그 토막은 글자가 아니라 바이트다. 그런 토막은 {"hex": "ec8d"} 로 적는다.
"""
import json
import re
import sys
from datetime import date
from pathlib import Path

import tiktoken

ENCODING = "o200k_base"
OUT = Path(__file__).resolve().parents[2] / "src/lib/token-split-data.ts"
# (이름, 단추에 적을 말, 한국어 예문, 같은 뜻의 영어 예문 또는 None)
SAMPLES = [
    ("hello", "안녕하세요", "안녕하세요", "Hello"),
    ("thanks", "감사합니다", "감사합니다", "Thank you"),
    ("dinner", "저녁 메뉴", "오늘 저녁에 뭐 먹을까?", "What should we eat for dinner tonight?"),
    ("capital", "수도", "대한민국의 수도는 서울입니다.", "The capital of South Korea is Seoul."),
    ("elevator", "엘리베이터", "엘리베이터 점검 안내문을 써 주세요.", "Please write an elevator inspection notice."),
    ("meeting", "회의", "내일 오후 세 시에 회의가 있으니 자료를 미리 읽어 와 주세요.", "We have a meeting at 3 p.m. tomorrow, so please read the materials in advance."),
    ("gift", "생신 선물", "어머니 생신 선물로 뭐가 좋을지 세 가지만 추천해 줘.", "Recommend just three gift ideas for my mother's birthday."),
    ("ktx", "KTX", "서울에서 부산까지 KTX로 얼마나 걸려?", "How long does the KTX take from Seoul to Busan?"),
    ("rice", "밥 먹었어?", "밥 먹었어?", "Did you eat?"),
    ("sejong", "훈민정음", "세종대왕은 1443년에 훈민정음을 만들었습니다.", "King Sejong created Hunminjeongeum in 1443."),
    ("date", "날짜", "2026년 12월 28일", "December 28, 2026"),
    ("gotechy", "고텍이", "고텍이", None),
    ("laugh", "ㅋㅋㅋㅋㅋ", "ㅋㅋㅋㅋㅋ", None),
    ("bwelk", "뷁", "뷁", None),
]

enc = tiktoken.get_encoding(ENCODING)


def measure(text):
    pieces = []
    for token in enc.encode(text):
        raw = enc.decode_single_token_bytes(token)
        try:
            pieces.append(raw.decode("utf-8"))
        except UnicodeDecodeError:
            pieces.append({"hex": raw.hex()})
    return {"text": text, "chars": len(text), "tokens": len(pieces), "pieces": pieces}


def write_table():
    samples = []
    for name, label, ko, en in SAMPLES:
        one = {"id": name, "label": label, "ko": measure(ko)}
        if en:
            one["en"] = measure(en)
        samples.append(one)
    data = {"tool": f"tiktoken {tiktoken.__version__}", "encoding": ENCODING, "date": date.today().isoformat(), "samples": samples}
    body = json.dumps(data, ensure_ascii=False, indent=2)
    OUT.write_text(
        "/** scripts/token-split/count.py 가 tiktoken 으로 세어 만든 표. 손으로 고치지 않는다 */\n"
        f"export const MEASURED = {body} as const;\n",
        encoding="utf-8",
    )
    print(f"{OUT} 에 예문 {len(samples)}개를 적었습니다 ({data['tool']}, {ENCODING})")


def clean(mdx):
    """머리말, 코드, 태그, 링크 주소, 마크다운 기호를 뺀 본문"""
    mdx = re.sub(r"^---[\s\S]*?---", "", mdx, count=1)
    mdx = re.sub(r"```[\s\S]*?```", "", mdx)
    mdx = re.sub(r"<[^>]+>", "", mdx)
    mdx = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", mdx)
    mdx = re.sub(r"[#*|`>_-]{1,}", " ", mdx)
    return re.sub(r"\s+", " ", mdx).strip()


def measure_posts(files):
    chars = tokens = 0
    for file in files:
        text = clean(Path(file).read_text(encoding="utf-8"))
        count = len(enc.encode(text))
        chars += len(text)
        tokens += count
        print(f"{Path(file).name:45s} 글자 {len(text):6d} 토큰 {count:6d} 글자당 {count / len(text):.3f}")
    print(f"합계 글자 {chars} 토큰 {tokens} 글자당 {tokens / chars:.3f} 토큰당 글자 {chars / tokens:.2f}")


if __name__ == "__main__":
    measure_posts(sys.argv[1:]) if len(sys.argv) > 1 else write_table()
