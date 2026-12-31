# /// script
# requires-python = ">=3.9"
# dependencies = ["tiktoken==0.14.0"]
# ///
"""
"AI 알고 쓰기" 셋째 글의 도판(ContextWindowLab)이 쓰는 대화와 토큰 수를 만든다.
OpenAI의 공식 라이브러리 tiktoken 으로 블록마다 직접 세어 src/lib/context-window-data.ts 에 적는다.

  uv run --script scripts/context-window/count.py

대화와 AI의 답, 줄여 적은 쪽지는 모두 설명하려고 지은 글이다. 모델을 불러서 받은 것이 아니다.
"""
import json
from datetime import date
from pathlib import Path

import tiktoken

ENCODING = "o200k_base"
OUT = Path(__file__).resolve().parents[2] / "src/lib/context-window-data.ts"
# 차례마다 (내가 한 말, AI의 답). 마지막 차례의 답은 창에 이름이 남아 있는지에 따라 갈린다
TURNS = [
    ("내 강아지 이름은 보리야. 세 살이고 산책을 좋아해.", "보리, 예쁜 이름이네요. 세 살이면 한창 활발할 때예요."),
    ("주말에 보리랑 갈 만한 곳을 추천해 줘.", "한강공원이나 반려견 운동장이 있는 공원이 좋아요. 물과 배변 봉투를 챙기세요."),
    ("비가 오면 어떡하지?", "실내 반려견 카페에 가거나, 집에서 간식을 숨겨 두고 찾게 하는 놀이를 해 보세요."),
    ("간식은 뭘 챙길까?", "작게 자른 닭가슴살 간식이 무난해요. 처음 먹는 것은 조금만 주세요."),
    ("사진 잘 찍는 법도 알려 줘.", "눈높이를 맞추고 간식으로 시선을 끌어 보세요. 밝은 곳에서 여러 장 찍으면 좋아요."),
    ("참, 내 강아지 이름이 뭐였지?", None),
]
ANSWER_SEEN = "보리예요."
ANSWER_UNSEEN = "이름을 말씀하신 부분이 지금은 보이지 않아요. 다시 알려 주시겠어요?"
# 줄여 적기: 가장 오래된 질문과 답을 한 쌍씩 접을 때마다 쪽지가 이렇게 바뀐다
NOTES = [
    "강아지 이름은 보리, 세 살, 산책을 좋아함.",
    "강아지 이름은 보리, 세 살, 산책을 좋아함. 주말 나들이 장소를 이야기함.",
    "강아지 이름은 보리, 세 살, 산책을 좋아함. 주말 나들이 장소와 비 오는 날 놀이를 이야기함.",
]


def main() -> None:
    encoding = tiktoken.get_encoding(ENCODING)

    def one(text: str) -> dict:
        return {"text": text, "tokens": len(encoding.encode(text))}

    data = {
        "tool": f"tiktoken {tiktoken.__version__}",
        "encoding": ENCODING,
        "date": date.today().isoformat(),
        "turns": [{"me": one(me), **({"ai": one(ai)} if ai else {})} for me, ai in TURNS],
        "answerSeen": one(ANSWER_SEEN),
        "answerUnseen": one(ANSWER_UNSEEN),
        "notes": [one(note) for note in NOTES],
    }
    body = json.dumps(data, ensure_ascii=False, indent=2)
    OUT.write_text(f"/** scripts/context-window/count.py 가 tiktoken 으로 세어 만든 표. 손으로 고치지 않는다 */\nexport const MEASURED = {body} as const;\n", encoding="utf-8")
    for turn in data["turns"]:
        print(turn["me"]["tokens"], turn.get("ai", {}).get("tokens"), turn["me"]["text"])
    print([note["tokens"] for note in data["notes"]], data["answerSeen"]["tokens"], data["answerUnseen"]["tokens"])


main()
