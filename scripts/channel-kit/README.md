# 채널 묶음

공개된 블로그 글 한 편으로 인스타그램, 쓰레드, 네이버 블로그, 유튜브에 올릴 것을 채널마다 다르게 만듭니다. **게시는 하지 않습니다.**

```bash
node scripts/channel-kit/build.mjs <글 slug> --home <작업 폴더>   # 그림과 글을 만들고 검사
node scripts/channel-kit/build.mjs <글 slug> --check              # 문장의 근거만 검사
node --test scripts/channel-kit/tests/*.test.mjs                  # 시험
```

`<작업 폴더>`는 저장소 밖에 둡니다. Node 22.18 이상, Playwright의 크롬, 글꼴을 받을 인터넷이 필요합니다.

- 읽는 것: `stories/<slug>.json`, `content/blog/<slug>.mdx`, `<작업 폴더>/assets/<id>/*.png`
- 만드는 것: `<작업 폴더>/kit/<id>/<채널>/`, `<작업 폴더>/kit/<id>/sources.json`, `<작업 폴더>/kit/preview/index.html`
- 검사에서 하나라도 걸리면 까닭을 적고 멈추며, 전에 만든 결과는 그대로 둡니다. 걸린 그림을 보려면 `CHANNEL_KIT_KEEP=<폴더>`를 함께 줍니다.
- 링크는 모두 `src/lib/constants.ts`의 `SITE_URL`에서 만듭니다. 주소가 바뀌면 다시 만들기만 하면 됩니다. 그림에는 주소를 넣지 않습니다.

## 원본 JSON

| 자리 | 내용 |
|---|---|
| `schema`, `id`, `source` | 형식 번호, 결과 폴더 이름, 글의 `slug`와 제목 |
| `headline`, `facts[]` | 채널에 묶이지 않는 사실. `text`는 쉬운 한 문장, `quote`는 원문에서 그대로 옮긴 근거, `about`은 근거에 이름이 없을 때 그 이름이 나오는 원문. `id`로 가리킵니다 |
| `instagram`, `threads`, `naver`, `youtube` | 그 채널에만 쓰는 문장과 그림 값 |

`schema`, `headline`, `facts`, `text`, `quote`, `about`과 "채널에만 쓰는 값은 채널 이름 아래에 둔다"는 규칙은 쇼츠 대본 JSON과 같습니다.

채널에 나가는 문장은 `{ "text": "…", "from": ["사실 id"] }`로 적습니다. 프로필 안내처럼 사실이 아닌 문장만 `{ "text": "…", "guide": true }`로 적고, 여기에는 숫자를 쓸 수 없습니다.

## 검사하는 것

- 근거 문장이 원문에 글자 그대로 있는지, 문장의 숫자와 영문 이름이 근거에 있는지
- 과장하는 말, 직접 써 본 것처럼 읽히는 말, "~해요"체가 아닌 문장
- 그림의 형식, 크기, 용량, 장수와 글자 수, 해시태그, 링크 수
- 그림 속 글이 너무 작거나, 넘치거나, 겹치거나, 근거 표시 없이 들어갔는지

**뜻이 맞는지는 기계가 보지 못합니다.** 숫자의 단위가 바뀌거나 조건이 빠진 문장도 통과합니다. 올리기 전에 사람이 `sources.json`이나 확인 화면에서 문장과 원문을 견주어 봅니다.

## 그림

- `draw/scene.mjs`(인스타그램 가안)는 카드마다 새로 만든 그림을 씁니다. 그림에는 글자를 넣지 않고 HTML로 얹습니다.
- `draw/screen.mjs`(인스타그램 나안), `draw/threads.mjs`, `draw/naver.mjs`는 코드로 그립니다. 나안과 네이버 그림의 장면은 이 글에 맞춘 것이라 다른 글에는 새로 그려야 합니다.
- 로고는 `public/images/blog/` 아래에 출처와 함께 있는 것만 씁니다.
