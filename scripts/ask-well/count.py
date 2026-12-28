# /// script
# requires-python = ">=3.9"
# dependencies = ["tiktoken==0.14.0"]
# ///
"""
"AI 알고 쓰기" 넷째 글의 도판(AskWellLab)이 쓰는 요청문과 토큰 수를 만든다.
한 줄짜리 요청에 다섯 칸의 문장을 켜고 끈 서른두 가지 요청문을 모두 만들어,
OpenAI의 공식 라이브러리 tiktoken 으로 하나씩 세어 src/lib/ask-well-data.ts 에 적는다.

  uv run --script scripts/ask-well/count.py

요청문은 모두 설명하려고 지은 글이다. 모델에 보내지 않았고, 받은 답도 없다.
"""
import json
from datetime import date
from itertools import product
from pathlib import Path

import tiktoken

ENCODING = "o200k_base"
OUT = Path(__file__).resolve().parents[2] / "src/lib/ask-well-data.ts"
# 처음 쓴 한 줄. 늘 요청문의 맨 앞에 있다
BASE = "어머니 생신 선물 추천해 줘."
# 칸마다 (id, 이름, 켜면 붙는 문장, 꺼져 있을 때 요청문에 없는 것)
SLOTS = [
    ("situation", "상황", "어머니는 올해 칠순이시고, 무릎이 안 좋아서 오래 걷는 걸 힘들어하셔.", "누구에게 어떤 사정이 있는지"),
    ("task", "할 일", "서로 다른 종류로 세 가지만 골라 줘.", "몇 가지를 어떻게 골라 달라는 것인지"),
    ("facts", "자료", "예산은 10만 원 안쪽이야. 작년에 안마기를 드렸으니 안마기는 빼 줘.", "예산과 이미 드린 선물"),
    ("format", "형식", "표로 정리해 줘. 칸은 선물, 고른 까닭, 살 때 볼 점으로.", "답을 어떤 모양으로 받고 싶은지"),
    ("example", "본보기", "고른 까닭은 이 문장처럼 한 줄로 써 줘. \"앉아서 쓸 수 있어 무릎에 부담이 없어요.\"", "까닭을 어떤 길이와 말투로 쓸지"),
]
# 문장 사이는 빈칸 하나. src/lib/ask-well.ts 의 JOINER 와 같아야 한다
JOINER = " "


def main() -> None:
    encoding = tiktoken.get_encoding(ENCODING)
    totals = {}
    for picks in product("01", repeat=len(SLOTS)):
        key = "".join(picks)
        text = JOINER.join([BASE, *[slot[2] for slot, on in zip(SLOTS, picks) if on == "1"]])
        totals[key] = len(encoding.encode(text))
    data = {
        "tool": f"tiktoken {tiktoken.__version__}",
        "encoding": ENCODING,
        "date": date.today().isoformat(),
        "base": BASE,
        "slots": [{"id": sid, "name": name, "text": text, "missing": missing} for sid, name, text, missing in SLOTS],
        "tokens": totals,
    }
    body = json.dumps(data, ensure_ascii=False, indent=2)
    OUT.write_text(f"/** scripts/ask-well/count.py 가 tiktoken 으로 세어 만든 표. 손으로 고치지 않는다 */\nexport const MEASURED = {body} as const;\n", encoding="utf-8")
    print(totals["0" * len(SLOTS)], totals["1" * len(SLOTS)], len(totals))


main()
