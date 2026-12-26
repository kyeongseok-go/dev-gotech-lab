# card-news-pipeline (in-repo)

GoTechy 카드뉴스 자동 생성 파이프라인. `~/.claude/skills/tech-news-pipeline` 의 in-repo
복제본. 원격 스케줄 에이전트에서도 동작하도록 절대 경로를 `REPO_ROOT` 환경변수 기반으로
변경한 버전.

## 사용

### 데일리 자동 추가 (1건)
```bash
uv run scripts/card-news-pipeline/auto_daily.py
```
오늘 날짜로 신규 카드 1건을 골라 page.tsx 에 추가한다.

### 수동 백필 (여러 건)
```bash
# 1) 후보 수집
uv run scripts/card-news-pipeline/lib/pipeline.py --mode collect --output /tmp/cands.json

# 2) 후보 보고 직접 entries.json 작성 (한국어 제목/요약 다듬기)

# 3) 이미지 생성
uv run scripts/card-news-pipeline/lib/pipeline.py --mode backfill \
  --input entries.json --output entries_done.json

# 4) 기존 + 신규 머지 → page.tsx 반영
python3 scripts/card-news-pipeline/lib/merge_and_publish.py entries_done.json all.json
uv run scripts/card-news-pipeline/lib/publish.py --entries all.json
```

## 카드 그림 (`lib/cardart`)

매일 붙는 그림(A+)은 회사 이름이나 공식 로고, 크게 보이는 말 하나, 원문에 나온 숫자나 관계 그림, 짧은 제목으로 이뤄진다. 코드가 그리므로 그림 도구나 외부 서비스를 쓰지 않고,
결과는 `public/card-news/<slug>.png` 한 장(800px)이다. 화면과 공유 미리보기가 같은 파일을 쓴다.

### 그림에 넣을 내용 (`lib/figure`)

문구가 승인된 뒤 `auto_daily.py` 가 따로 부른다. 구독으로 도는 `claude` 호출이 하루 2번(모두 대조에서 떨어지면 3번) 늘고 API 사용료는 없다.

1. **고르기** (`plan.py`): 큰 말 하나와 그림 0~3개를 고르게 한다.
2. **글자 대조** (`spec.py`, `evidence.py`, `wording.py`, 모델 없이): 근거 구절이 든 문장 전체를 원문에서 다시 찾아, 숫자·규모·단위·이름이 글자 그대로 있는지, 이름과 값의 짝이 맞는지, 늘었다·줄었다가 그 숫자에 붙은 말인지, 길이가 자리에 맞는지 본다. 막대는 단위가 똑같은 값끼리만 그린다. 글자만으로 가릴 수 없으면 버린다. 모두 떨어지면 까닭을 주고 한 번만 고치게 한다.
3. **판정**: 남은 그림이 원문과 뜻이 같고, 제목의 소식을 뒷받침하고, 위에 놓일 큰 말과 같은 이야기인지 묻는다. 아니면 버린다.

| 종류 | 그림 | 알맞은 소식 |
|---|---|---|
| `rank` | 막대 2~4개 | 원문이 견준 같은 단위 값 |
| `change` | 앞뒤 값 | "A에서 B로" |
| `number` | 큰 숫자 하나 | 대표 숫자. 약·최대·이상은 근거에서 읽어 붙인다 |
| `flow` | 상자와 화살표 | 무엇이 무엇을 거쳐 무엇이 되는지 |
| `split` | 문제 있는 쪽과 없는 쪽 | 보안 |
| `code` | 원문의 명령·설정·응답 값 | 개발 도구 |

**내려가는 순서**: 고른 그림 → 다음 그림 → 큰 말만 있는 그림(A) → 예전 조판(`render.py`) → 그림 없이 게시. 까닭은 로그의 `[figure]` 줄에 남는다. 그림 때문에 그날 게시가 멈추지는 않는다.
그린 명세는 PNG 안(`card-figure` 칸)에 적어 두므로 글을 고친 뒤 `recompose.py` 로 다시 그릴 수 있다. 버린 것까지 든 계획은 artifact 의 `figure-plan.json` 에 있다.

```bash
# 최근 카드로 미리 보기. page.tsx 와 공개 그림은 바꾸지 않는다
uv run scripts/card-news-pipeline/figure_preview.py --recent 12 --out-dir /tmp/figures
uv run scripts/card-news-pipeline/figure_preview.py --recent 12 --out-dir /tmp/figures --redraw   # 모델을 부르지 않고 조판만 다시
```

**캐릭터 조연**은 `config/cardart.yaml` 의 `characters` 로 켠다(기본 꺼짐). 제목의 뜻이 캐릭터 하나와 맞고 이름 옆에 자리가 있을 때만 나온다.

### 조판 (`lib/cardart`)

| 파일 | 하는 일 |
|---|---|
| `aplus.py` | A+ 의 입구. 계획대로 그리고, 못 그리면 더 단순한 그림으로 내려간다 |
| `story.py` | 카드 글에서 이름, 짧은 제목, 큰 말, 사건을 고른다 |
| `event.py`, `figures.py`, `icons.py`, `poster.py` | A 그림, 숫자·관계 그림, 아이콘, 그림판 |
| `cast.py` | 캐릭터 조연 |
| `subject.py` | 소식의 주인공을 고른다. 제목 앞부분 → 원문 제목 → 공식 주소 순서로 보고, 확실하지 않으면 회사를 붙이지 않고 출처 도메인을 쓴다 |
| `logos.py` | 공식 로고 파일을 읽는다. 받지 못하면 이름을 글자로 적는다 |
| `render.py`, `news.py`, `layouts.py`, `ink.py`, `glyphs.py` | 예전 조판. A+ 단계가 통째로 실패한 날과 장면 그림의 머리글에 쓴다 |

글꼴은 `assets/fonts` 의 Pretendard, Black Han Sans, IBM Plex Mono 이고 뒤의 둘은 OFL 1.1 이다(허가서를 함께 둔다).

**회사 자료는 `config/brands.yaml` 한 곳에 있다.** 로고마다 받은 주소(`source`), 사용 규정(`rule.url`), 확인일(`rule.checked`)을 적는다.
- `use: lead` 로고를 크게, `small` 작게(가장 눈에 띄는 요소로 쓰지 말라는 규정), `text` 이름을 글자로(허락이 필요하거나 규정을 확인하지 못한 회사).
- 로고를 새로 넣을 때는 공식 브랜드 페이지나 공식 저장소의 파일만 쓰고, 색과 비율을 바꾸지 않는다. 뉴스 보도용 사용을 막는 규정이면 `text` 로 둔다.
- NAVER 로고는 파일을 다시 나눠 주는 것이 금지라 저장소에 없다. 실행할 때 공식 주소에서 받아 sha256 을 맞춰 보고, 다르거나 못 받으면 글자로 적는다.
- 주인공을 잘못 고른 카드는 `corrections` 에 카드 번호로 바로잡는다.

그림을 만들지 못해도 카드는 그림 없이 게시된다. 글이나 조판이 바뀌면 `scripts/card-images/recompose.py` 로 다시 그린다.

## Reddit OAuth 설정 (403 해결)

Reddit 은 2023년 API 정책 변경 이후 비인증 공개 `.json` 접근을 403 으로 차단한다.
OAuth 토큰을 발급받아 `oauth.reddit.com` 으로 수집하면 정상 동작한다.

1. https://www.reddit.com/prefs/apps 접속 → 하단 **create another app...**
   - name: `tech-news-pipeline` (자유)
   - 타입: **script** 선택
   - redirect uri: `http://localhost:8080` (사용 안 하지만 필수)
2. 생성 후 표시되는 값 확인
   - **client_id**: 앱 이름 바로 아래 짧은 문자열
   - **secret**: `secret` 항목 값
3. 자격증명 파일 작성 (이 파일은 `.gitignore` 처리되어 커밋되지 않음)
   ```bash
   cd scripts/card-news-pipeline/config
   cp reddit_oauth.env.example reddit_oauth.env
   # reddit_oauth.env 에 client_id / secret 입력
   ```
   - 기본은 **app-only(client_credentials)** 모드라 Reddit 비밀번호 불필요.
   - 환경변수(`REDDIT_CLIENT_ID` 등)로 줘도 되며, 환경변수가 파일보다 우선한다.
4. 확인
   ```bash
   uv run scripts/card-news-pipeline/lib/sources/reddit.py --limit 3
   ```
   자격증명이 없으면 공개 `.rss` 로 폴백하며, RSS 수집은 영향받지 않는다.

**연속 실패 차단**: 2026-12-20~23 자동 실행에서 7곳이 모두 404 였고 재시도·간격에만 6~7분을 썼다. 그래서 2곳이 연달아
실패하면 나머지를 건너뛴다(`[reddit] … 건너뜀: …` 로그). 시작하는 곳은 날마다 바뀌고, 성공하면 횟수를 다시 센다.
실행 사이에 상태를 저장하지 않으므로 Reddit 이 풀리면 다음 실행부터 바로 다시 수집된다.

## Claude 문구 파이프라인

### 데일리 자동 게시 (`--auto-publish`, 2026-12 부터 기본)
`card-news-daily.yml` 은 `auto_daily.py --auto-publish` 로 돈다. 순위대로 후보를 골라 아래 생성·검사·판정을 돌리고,
`recommendation: approve_candidate` 인 첫 후보만 한국어 제목·요약·태그로 게시한다.
- 통과 못 하면 다음 후보로 넘어간다(최대 `--max-attempts`, 기본 3). Reddit 후보는 호출 없이 건너뛰고 횟수에 넣지 않는다.
- 모두 실패하면 그날은 게시하지 않는다(영어 원문 카드로 대체하지 않음). 마지막 게시 뒤 3일이 지나도 게시하지 못하면 실행을 실패시켜 알림이 가게 한다. 수집된 새 후보가 0건인 날도 같다.
- Claude 호출은 구독 OAuth 토큰(`CLAUDE_CODE_OAUTH_TOKEN` Secret, 로컬에서 `claude setup-token` 으로 발급)으로 `claude -p` 를 쓴다. API 사용료는 없다.
- 판정표와 원문은 Actions artifact `card-caption-<run_id>` 로 30일 보관한다.

### 승인 대기 모드 (옵트인)

기본 일일 자동화(`auto_daily.py` 기본 동작, `card-news-daily.sh`, `card-news-daily.yml`)는 이 단계를 쓰지 않는다.
켜도 **게시하지 않고** 사람이 검토할 승인 대기 파일만 만든다.

### 카드 5장 구성 규칙 (프론트 템플릿과 공유)
| 장 | 내용 | 필드 | 제한 |
|---|---|---|---|
| ① 표지 | 한국어 헤드라인 | `title_ko`, `hook` | 제목 30자, 표지 2줄·줄당 16자 |
| ② 무슨 일인가 | 사실 3줄 | `facts[3]` (`text` + 원문 근거 `evidence`) | 줄당 60자 |
| 요점 (선택) | 카드 글만 읽어도 소식을 알 수 있는 요점 3~5개. 상세 맨 위에 크게 나온다 | `points[3~5]` (`text`, `evidence`) | 하나에 110자 |
| ③ 왜 중요한가 (선택) | 개발자가 무엇을 다르게 할 수 있는지 한 문장 — 의견은 여기에만 | `why_it_matters[0~1]` | 80자 |
| ④ 핵심 숫자 (선택) | 원문에 있는 숫자만 | `numbers[0~3]` (`value`, `label`, `evidence`) | — |
| ④ 비교 (선택) | 원문이 견준 같은 단위 값, 화면에서 막대로 그린다 | `comparison` (`label`, `items[2~4]` = `name`, `value`, `evidence`) | 이름 16자 |
| ⑤ 출처 | 원문 링크·매체 | `source_name` + 카드의 `external_link` | — |

길이 숫자는 `config/caption.yaml` 의 `limits` 에서 바꾼다.

**선택 필드**는 없어도 카드가 나간다. 검사·판정은 똑같이 받고, 고쳐 써도 걸리면 그 필드만 빠진다(이유는 결과의
`dropped_fields`·`excluded_claims` 와 실행 로그에 남는다). 제목·표지·사실·태그가 걸리면 지금처럼 카드를 게시하지 않는다.

`page.tsx` 에는 값이 있을 때만 아래 이름으로 저장한다(근거 구절은 빼고). 옛 카드에는 없는 필드라 화면은 없어도 그려진다.

| 저장 이름 | 원래 필드 | 형식 |
|---|---|---|
| `points` | `points` | `[문장]` 3~5개. 3개를 못 채우거나 원문 본문을 읽지 못했으면 필드 전체를 뺀다 |
| `original_title` | (피드의 원문 제목) | 제목을 우리말로 새로 쓴 카드에만 |
| `why` | `why_it_matters` | 문장 |
| `key_numbers` | `numbers` | `[{value, label}]` |
| `comparison` | `comparison` | `{label, items: [{name, value}]}` |

### 단계
1. **원문 확보** (`lib/caption/source_text.py`) — 원문 URL 을 urllib 로 받아 `html.parser` 로 본문 추출(article → main → body).
   NAVER D2 도 글 페이지에서 읽는다(2026-12 에 본문을 페이지에 싣도록 바뀌며 예전 콘텐츠 API 는 404). 페이지에 본문이 없으면 API 를 한 번 더 본다.
   실패(403·짧은 본문·네트워크 오류)하면 RSS 요약만 쓰고 `confidence: "low"` 로 기록한다.
2. **생성 — 호출 1** (`prompts.py`) — 구조화 출력(JSON 스키마)으로 `title_ko, hook, facts, points, why_it_matters, numbers, comparison, tags, category, source_name` 을 받는다.
   규칙: 원문에 없는 주장·숫자 금지 / 과장어 금지 / 원문 문장 재사용 금지(다시 쓰기) / 영문 고유명사 원어 유지 / 의견은 `why_it_matters` 에만.
3. **코드 검사** (`checks.py`, Claude 없이 동작) — ① `evidence` 가 원문에 실제로 있는지(따옴표·공백·엔티티 정규화)
   ② 생성문의 모든 숫자가 원문에 있는지(쉼표·소수점·% 정규화, `만·억` 은 원문 값과 환산값이 같을 때만)
   ③ 원문과 25자 이상 연속 일치(evidence 제외) ④ 과장어 사전(‘최초·유일·최대·최고’는 원문에 같은 뜻이 있을 때만)
   ⑤ 길이·개수 ⑥ 비교 값의 단위가 같은지. 숫자·비교의 값은 원문뿐 아니라 자기 `evidence` 안에도 있어야 하고
   ⑦ 단위(%·%p·배·통화)와 빼기 부호가 그 `evidence` 와 같아야 한다. 비교 항목의 이름이 다른 항목의 `evidence` 에만 있으면(이름과 값이 엇갈림) 비교를 뺀다.
   ⑧ 한국어 문장에 영어 단위·날짜("21 minutes", "Nov 4"), 한자, "원문만으로는" 같은 작업 메모가 섞이지 않아야 한다. 숫자 칸의 값은 원문 표기 그대로라 보지 않는다. 결과는 `{passed, violations:[{rule, field, detail}]}`.
   걸리면 위반 목록과 함께 돌려보내 **고쳐쓰기**를 최대 `max_repairs`(기본 2)번 한다. 위반이 줄지 않은 결과는 버린다(핵심 필드 위반 수를 먼저 견준다).
4. **판정 — 호출 2** — 생성 프롬프트와 분리된 시스템 프롬프트로, 원문과 주장 목록만 주고 주장마다 `맞음 / 확인 불가 / 틀림` 을 받는다.
   핵심 필드에 `틀림` 이 하나라도 있으면 `reject`, 선택 필드의 `틀림` 과 모든 `확인 불가` 문장은 최종안에서 뺀다(생성 원본은 그대로 보존).
   뺀 뒤에도 코드 검사를 통과하면 게시할 수 있다. 제목·표지가 `확인 불가` 이거나 사실 3줄이 모자라면 `needs_edit`.
5. **승인 게이트** — 결과는 `status: "pending_review"` JSON + Markdown 판정표 + 모델에 넣은 원문 텍스트로만 남는다.
   `recommendation` 은 `approve_candidate`(검사·판정 통과) / `needs_edit` / `reject`. page.tsx 에는 쓰지 않는다.

### Reddit 제외 이유
Reddit Data API 약관 원문을 아직 확인하지 못했다(상업 이용·신규 API 승인·삭제 콘텐츠 보존 조건이 2차 출처로만 확인됨).
그래서 `reddit.com`, `redd.it`(i./v./preview. 포함) 등 Reddit 도메인이거나 Reddit 에서 수집된 항목은
**코드에서 항상** Claude 입력에서 빼고 `skip_reason: "reddit_terms_unverified"` 로 남긴다(설정으로 끌 수 없음).
다른 RSS 출처도 이용약관은 미확인이므로, 필요하면 `extra_blocked_domains` 로 더 막는다.

### 실행
```bash
# 호출 경로만 확인(호출 없음)
uv run scripts/card-news-pipeline/caption_review.py --show-client

# 기존 카드에 대해 수동 실행(page.tsx 는 읽기만) — 결과는 --out-dir 에만 쓴다
uv run scripts/card-news-pipeline/caption_review.py --page-ids 184 183 --out-dir /tmp/card-caption

# 데일리 흐름에 섀도 모드로 붙이기: 게시는 기존 방식 그대로, 승인 대기 파일만 /tmp/card_caption_<날짜>/ 에 추가
uv run scripts/card-news-pipeline/auto_daily.py --claude-caption [--caption-out-dir DIR]
```
`--claude-caption` 단계가 실패해도 로그만 남기고 데일리 게시는 계속된다. 플래그가 없으면 이 모듈을 import 하지도 않는다.

### Claude 호출 경로와 설정
- `ANTHROPIC_API_KEY` 가 있으면 API: anthropic SDK 가 설치돼 있으면 SDK, 없으면 urllib 로 `POST /v1/messages`.
  거절(refusal) 대비로 서버 측 폴백(`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`)을 켠다(`api_refusal_fallback`).
- 키가 없고 `claude` CLI 가 있으면 `claude -p --output-format json --json-schema ...` (도구·MCP·스킬·설정 파일 끔, 빈 임시 디렉터리에서 실행,
  `--max-budget-usd` 로 호출당 상한). 비용은 CLI 의 `total_cost_usd` 실측값을 기록한다.
- 둘 다 없으면 `skip_reason: "no_claude_client"`.
- 키 값은 출력·로그·파일에 남기지 않는다(존재 여부만 판단).
- 모델: 환경변수 `CARD_NEWS_CAPTION_MODEL` > `config/caption.yaml` 의 `model` > 기본값 `claude-sonnet-5-5`.
  그 밖에 `effort`, `max_tokens`, `timeout_seconds`(기본 180초), `fetch.*`, `limits.*`, `judge_even_if_checks_fail` 을 같은 파일에서 바꾼다.

### 지난 카드에 요점 채우기
```bash
uv run scripts/card-news-pipeline/points_backfill.py --recent 30 --dry-run   # 대상만 보기
uv run scripts/card-news-pipeline/points_backfill.py --ids 227 226           # 고른 카드만
uv run scripts/card-news-pipeline/points_backfill.py --recent 999 --limit 20 # 옛 카드를 스무 장씩
uv run scripts/card-images/recompose.py --ids 227 226                        # 새 제목을 그림에 반영
```
매일 게시와 같은 생성 → 검사 → 판정을 `claude` CLI(구독)로 한 장씩 돌린다. API 키는 빼고 실행한다. 한 장에 2~4번 호출한다.
통과한 카드만 `page.tsx` 에 쓰고, 못 읽었거나 통과하지 못한 카드는 그대로 둔 채 이유를 보여 준다. 요점이 있는 카드는 건너뛴다.

### 호출 횟수와 비용
요점은 같은 생성·판정 호출에 얹었다. 후보 하나에 생성 1, 고쳐쓰기 최대 2, 판정 1 이고 하루 후보는 최대 3개라 상한은 하루 12번으로 전과 같다.
구독 토큰으로 돌아 API 요금은 없다. 요점이 검사나 대조에 걸리면 요점만 빼고 게시하며, 이유는 실행 로그와 `dropped_fields` 에 남는다.

### 테스트
```bash
uv run --python 3.12 --with pytest --with pyyaml --with requests --with pillow pytest scripts/card-news-pipeline/tests -q
```
코드 검사, 선택 필드만 빼기, `page.tsx` 256장 왕복(바이트 단위로 같음), Reddit 제외·연속 실패 차단, HTML 엔티티·본문 추출·폴백, 가짜 클라이언트로 생성→검사→판정 흐름,
클라이언트 선택(키 있음 / CLI 만 / 둘 다 없음), `auto_daily.py` 플래그 기본값과 `build_entry` 불변을 검증한다. 실제 API 는 호출하지 않는다.

### 알려진 한계
- 25자 겹침 검사는 고유명사 나열(예: 브랜드 이름 목록)도 위반으로 잡는다 — 고쳐쓰기 단계가 줄이고, 남으면 게시하지 않는다.
- 단위 검사는 %·%p·배·통화만 본다. `명·개` 처럼 언어마다 다르게 적는 단위와, 두 비교 항목이 같은 `evidence` 문장을 쓰는 경우의 이름·값 엇갈림은 판정 호출이 맡는다.
- `만·억` 외의 단위 환산, 날짜 표기 변환(예: "10월 1일" ↔ "October 1")은 숫자 값만 비교한다.
- 한글 문체(번역투) 검수, 최근 카드와의 의미 중복 판정은 아직 없다.

## 의존성
모든 스크립트는 PEP 723 inline 메타데이터로 의존성을 선언. `uv` 가 자동 격리 환경 구성.

## 디렉터리
```
scripts/card-news-pipeline/
├── auto_daily.py            # 원클릭 데일리 추가 (--claude-caption 옵트인)
├── caption_review.py        # Claude 문구 생성·검수 수동 실행(승인 대기 파일만)
├── lib/
│   ├── pipeline.py          # collect / backfill 오케스트레이터
│   ├── publish.py           # entries JSON → page.tsx 마커 블록 갱신
│   ├── merge_and_publish.py # 기존 page.tsx 의 엔트리와 신규 엔트리 머지
│   ├── caption/             # Claude 문구 파이프라인(원문 확보·생성·검사·판정·보고)
│   ├── sources/             # reddit / rss 수집
│   ├── cardart/             # 카드 그림 조판(주인공·소식 종류·구도·로고)
│   └── illustrate/          # 예전 그림 방식. 2026-12 부터 쓰지 않는다
├── points_backfill.py       # 지난 카드에 요점 채우기
├── config/                  # rss_feeds.yaml / brands.yaml / caption.yaml (entity_assets.yaml 은 쓰지 않는다)
├── tests/                   # pytest (caption 파이프라인 + auto_daily 플래그)
└── assets/                  # brand-logos(공식 로고) · fonts(Pretendard, OFL)
```
