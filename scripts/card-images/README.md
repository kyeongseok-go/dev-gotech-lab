# 카드 대표 이미지

매일 자동으로 붙는 그림은 회사 이름, 큰 말, 원문과 대조한 숫자나 관계를 코드로 그린 것입니다(`scripts/card-news-pipeline/README.md` 의 "카드 그림"). 그 그림이 붙은 카드는 이 명령이 건너뜁니다. 바꾸고 싶으면 `--ids` 로 번호를 줍니다.

이 명령을 홈서버에서 돌리면 그런 그림이 없는 최근 카드에 내용에 맞는 장면을 그려 넣고, 그 위에 같은 조판으로 이름과 제목을 얹습니다.

```bash
uv run scripts/card-images/make.py --dry-run   # 대상만 보기
uv run scripts/card-images/make.py             # 최근 24장 가운데 필요한 카드만
uv run scripts/card-images/make.py --ids 256 --redraw   # 마음에 안 드는 카드 다시 그리기
```

## 그림 도구 없이 다시 짜기

카드 글을 고쳤거나 `config/brands.yaml`, 조판을 바꿨을 때 씁니다. 장면·공식 카드는 보관함의 원본에 이름과 제목을 다시 얹고, 나머지는 코드 그림을 다시 그립니다. 매일 단계가 그린 카드는 PNG 안에 적어 둔 그림 명세로 다시 그리고, 고친 글과 어긋난 말은 뺍니다. 명세가 없는 옛 카드는 큰 글자 그림(A)으로 바뀝니다. 실패한 카드는 지금 그림을 그대로 둡니다.

```bash
uv run scripts/card-images/recompose.py --ids 256 257
uv run scripts/card-images/recompose.py --recent 60
uv run scripts/card-images/recompose.py --all
```

끝나면 `src/app/card-news/page.tsx` 와 `public/card-news/covers/` 가 바뀝니다. 그림과 짧은 제목을 눈으로 보고 커밋합니다. 커밋과 푸시는 하지 않습니다.

## 하는 일

1. `claude` CLI 가 카드 글을 읽고 장면·짧은 제목·대체 텍스트를 씁니다. API 키는 넘기지 않아 구독으로만 돕니다.
2. `headline.py` 가 짧은 제목을 검사합니다. 카드에 없는 숫자·영문 이름, 과장("세계 최초", "압도" 등)을 막습니다. **한글로 쓴 사실이 맞는지는 거르지 못하니 사람이 카드와 대조합니다.**
3. `gen-image.sh` 가 그림을 한 장 그립니다(ChatGPT 먼저, 한도가 끝나면 Genspark).
4. 그림에 회사 이름(또는 공식 로고)과 짧은 제목을 얹어 화면용 WebP 와 공유용 JPEG 를 한 장 120KB 이하로 만들고 카드 자료의 `image_url`·`cover` 를 바꿉니다.

그림을 못 받으면 코드로 조판한 그림(`cover.kind: "code"`)을 넣고, 다음에 돌릴 때 다시 시도합니다. 한도 오류가 두 번 이어지면 남은 카드는 그림을 청하지 않고 끝나는 값 3을 냅니다.

이미 좋은 그림이 있는 카드는 다시 그리다 실패해도 그대로 둡니다. 한 카드가 실패해도 나머지는 이어서 만들고, 실패한 카드가 있으면 끝나는 값은 1입니다(한도 때문이면 3). 어느 카드를 그대로 두었는지는 마지막 요약에 나옵니다.

## 공식 자료

이용 조건을 사람이 읽고 확인한 것만 `--plan` 파일로 넣습니다. 출처와 조건은 상세 화면의 "기록 카드"에 나옵니다. 공식 자료 카드를 `--plan` 없이 돌리면 건너뜁니다.

```json
{ "251": { "head": ["datasette", "새 필터 폼"], "alt": "…", "image": "/절대/경로.png",
           "credit": { "text": "© …", "license": "Apache-2.0", "url": "https://…" } } }
```

`image` 는 1200px 정사각이고 아래쪽은 이름과 제목 자리로 비웁니다. `image` 대신 `scene`(영어 장면 문장)을 적으면 그 장면으로 그립니다.

## 환경 변수

| 이름 | 기본값 | 뜻 |
| --- | --- | --- |
| `CARD_IMAGES_GEN` | `~/workspace/gotechy-loop/gen-image.sh` | 그림 스크립트. `<프롬프트 파일> <결과 png> [비율]`, 끝나는 값 3은 한도·로그인 문제 |
| `CARD_IMAGES_CACHE` | `~/.cache/gotechy-card-images` | 받은 원본과 계획을 두는 곳. 있으면 다시 그리지 않음 |

## 테스트

```bash
uv run --python 3.12 --with pytest --with pyyaml --with pillow --with requests pytest scripts/card-images/tests -q
```
