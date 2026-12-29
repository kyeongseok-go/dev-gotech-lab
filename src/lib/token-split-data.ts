/** scripts/token-split/count.py 가 tiktoken 으로 세어 만든 표. 손으로 고치지 않는다 */
export const MEASURED = {
  "tool": "tiktoken 0.14.0",
  "encoding": "o200k_base",
  "date": "2026-12-28",
  "samples": [
    {
      "id": "hello",
      "label": "안녕하세요",
      "ko": {
        "text": "안녕하세요",
        "chars": 5,
        "tokens": 2,
        "pieces": [
          "안",
          "녕하세요"
        ]
      },
      "en": {
        "text": "Hello",
        "chars": 5,
        "tokens": 1,
        "pieces": [
          "Hello"
        ]
      }
    },
    {
      "id": "thanks",
      "label": "감사합니다",
      "ko": {
        "text": "감사합니다",
        "chars": 5,
        "tokens": 3,
        "pieces": [
          "감",
          "사",
          "합니다"
        ]
      },
      "en": {
        "text": "Thank you",
        "chars": 9,
        "tokens": 2,
        "pieces": [
          "Thank",
          " you"
        ]
      }
    },
    {
      "id": "dinner",
      "label": "저녁 메뉴",
      "ko": {
        "text": "오늘 저녁에 뭐 먹을까?",
        "chars": 13,
        "tokens": 9,
        "pieces": [
          "오늘",
          " 저",
          "녁",
          "에",
          " 뭐",
          " 먹",
          "을",
          "까",
          "?"
        ]
      },
      "en": {
        "text": "What should we eat for dinner tonight?",
        "chars": 38,
        "tokens": 8,
        "pieces": [
          "What",
          " should",
          " we",
          " eat",
          " for",
          " dinner",
          " tonight",
          "?"
        ]
      }
    },
    {
      "id": "capital",
      "label": "수도",
      "ko": {
        "text": "대한민국의 수도는 서울입니다.",
        "chars": 16,
        "tokens": 8,
        "pieces": [
          "대한",
          "민국",
          "의",
          " 수도",
          "는",
          " 서울",
          "입니다",
          "."
        ]
      },
      "en": {
        "text": "The capital of South Korea is Seoul.",
        "chars": 36,
        "tokens": 8,
        "pieces": [
          "The",
          " capital",
          " of",
          " South",
          " Korea",
          " is",
          " Seoul",
          "."
        ]
      }
    },
    {
      "id": "elevator",
      "label": "엘리베이터",
      "ko": {
        "text": "엘리베이터 점검 안내문을 써 주세요.",
        "chars": 20,
        "tokens": 13,
        "pieces": [
          "엘",
          "리",
          "베",
          "이터",
          " 점",
          "검",
          " 안내",
          "문",
          "을",
          {
            "hex": "20ec8d"
          },
          {
            "hex": "a8"
          },
          " 주세요",
          "."
        ]
      },
      "en": {
        "text": "Please write an elevator inspection notice.",
        "chars": 43,
        "tokens": 7,
        "pieces": [
          "Please",
          " write",
          " an",
          " elevator",
          " inspection",
          " notice",
          "."
        ]
      }
    },
    {
      "id": "meeting",
      "label": "회의",
      "ko": {
        "text": "내일 오후 세 시에 회의가 있으니 자료를 미리 읽어 와 주세요.",
        "chars": 35,
        "tokens": 20,
        "pieces": [
          "내",
          "일",
          " 오후",
          " 세",
          " 시",
          "에",
          " 회",
          "의",
          "가",
          " 있으",
          "니",
          " 자료",
          "를",
          " 미",
          "리",
          " 읽",
          "어",
          " 와",
          " 주세요",
          "."
        ]
      },
      "en": {
        "text": "We have a meeting at 3 p.m. tomorrow, so please read the materials in advance.",
        "chars": 78,
        "tokens": 20,
        "pieces": [
          "We",
          " have",
          " a",
          " meeting",
          " at",
          " ",
          "3",
          " p",
          ".m",
          ".",
          " tomorrow",
          ",",
          " so",
          " please",
          " read",
          " the",
          " materials",
          " in",
          " advance",
          "."
        ]
      }
    },
    {
      "id": "gift",
      "label": "생신 선물",
      "ko": {
        "text": "어머니 생신 선물로 뭐가 좋을지 세 가지만 추천해 줘.",
        "chars": 30,
        "tokens": 20,
        "pieces": [
          "어",
          "머니",
          " 생",
          "신",
          " 선",
          "물",
          "로",
          " 뭐",
          "가",
          " 좋",
          "을",
          "지",
          " 세",
          " 가",
          "지만",
          " 추천",
          "해",
          {
            "hex": "20eca4"
          },
          {
            "hex": "98"
          },
          "."
        ]
      },
      "en": {
        "text": "Recommend just three gift ideas for my mother's birthday.",
        "chars": 57,
        "tokens": 10,
        "pieces": [
          "Recommend",
          " just",
          " three",
          " gift",
          " ideas",
          " for",
          " my",
          " mother's",
          " birthday",
          "."
        ]
      }
    },
    {
      "id": "ktx",
      "label": "KTX",
      "ko": {
        "text": "서울에서 부산까지 KTX로 얼마나 걸려?",
        "chars": 22,
        "tokens": 11,
        "pieces": [
          "서울",
          "에서",
          " 부산",
          "까지",
          " K",
          "TX",
          "로",
          " 얼마나",
          " 걸",
          "려",
          "?"
        ]
      },
      "en": {
        "text": "How long does the KTX take from Seoul to Busan?",
        "chars": 47,
        "tokens": 13,
        "pieces": [
          "How",
          " long",
          " does",
          " the",
          " K",
          "TX",
          " take",
          " from",
          " Seoul",
          " to",
          " Bus",
          "an",
          "?"
        ]
      }
    },
    {
      "id": "rice",
      "label": "밥 먹었어?",
      "ko": {
        "text": "밥 먹었어?",
        "chars": 6,
        "tokens": 6,
        "pieces": [
          {
            "hex": "ebb0"
          },
          {
            "hex": "a5"
          },
          " 먹",
          "었",
          "어",
          "?"
        ]
      },
      "en": {
        "text": "Did you eat?",
        "chars": 12,
        "tokens": 4,
        "pieces": [
          "Did",
          " you",
          " eat",
          "?"
        ]
      }
    },
    {
      "id": "sejong",
      "label": "훈민정음",
      "ko": {
        "text": "세종대왕은 1443년에 훈민정음을 만들었습니다.",
        "chars": 26,
        "tokens": 17,
        "pieces": [
          "세",
          "종",
          "대",
          "왕",
          "은",
          " ",
          "144",
          "3",
          "년에",
          {
            "hex": "20ed"
          },
          {
            "hex": "9b88"
          },
          "민",
          "정",
          "음을",
          " 만들",
          "었습니다",
          "."
        ]
      },
      "en": {
        "text": "King Sejong created Hunminjeongeum in 1443.",
        "chars": 43,
        "tokens": 14,
        "pieces": [
          "King",
          " Se",
          "jong",
          " created",
          " Hun",
          "min",
          "je",
          "onge",
          "um",
          " in",
          " ",
          "144",
          "3",
          "."
        ]
      }
    },
    {
      "id": "date",
      "label": "날짜",
      "ko": {
        "text": "2026년 12월 28일",
        "chars": 13,
        "tokens": 9,
        "pieces": [
          "202",
          "6",
          "년",
          " ",
          "12",
          "월",
          " ",
          "28",
          "일"
        ]
      },
      "en": {
        "text": "December 28, 2026",
        "chars": 17,
        "tokens": 7,
        "pieces": [
          "December",
          " ",
          "28",
          ",",
          " ",
          "202",
          "6"
        ]
      }
    },
    {
      "id": "gotechy",
      "label": "고텍이",
      "ko": {
        "text": "고텍이",
        "chars": 3,
        "tokens": 3,
        "pieces": [
          "고",
          "텍",
          "이"
        ]
      }
    },
    {
      "id": "laugh",
      "label": "ㅋㅋㅋㅋㅋ",
      "ko": {
        "text": "ㅋㅋㅋㅋㅋ",
        "chars": 5,
        "tokens": 3,
        "pieces": [
          "ㅋㅋ",
          "ㅋㅋ",
          "ㅋ"
        ]
      }
    },
    {
      "id": "bwelk",
      "label": "뷁",
      "ko": {
        "text": "뷁",
        "chars": 1,
        "tokens": 2,
        "pieces": [
          {
            "hex": "ebb7"
          },
          {
            "hex": "81"
          }
        ]
      }
    }
  ]
} as const;
