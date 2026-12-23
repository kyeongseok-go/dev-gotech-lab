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
| `why` | `why_it_matters` | 문장 |
| `key_numbers` | `numbers` | `[{value, label}]` |
| `comparison` | `comparison` | `{label, items: [{name, value}]}` |

### 단계
1. **원문 확보** (`lib/caption/source_text.py`) — 원문 URL 을 urllib 로 받아 `html.parser` 로 본문 추출(article → main → body).
   NAVER D2 는 본문을 JS 로 그려서 공개 콘텐츠 API(`/api/v1/contents/<id>`)의 `postHtml` 을 쓴다.
   실패(403·짧은 본문·네트워크 오류)하면 RSS 요약만 쓰고 `confidence: "low"` 로 기록한다.
2. **생성 — 호출 1** (`prompts.py`) — 구조화 출력(JSON 스키마)으로 `title_ko, hook, facts, why_it_matters, numbers, comparison, tags, category, source_name` 을 받는다.
   규칙: 원문에 없는 주장·숫자 금지 / 과장어 금지 / 원문 문장 재사용 금지(다시 쓰기) / 영문 고유명사 원어 유지 / 의견은 `why_it_matters` 에만.
3. **코드 검사** (`checks.py`, Claude 없이 동작) — ① `evidence` 가 원문에 실제로 있는지(따옴표·공백·엔티티 정규화)
   ② 생성문의 모든 숫자가 원문에 있는지(쉼표·소수점·% 정규화, `만·억` 은 원문 값과 환산값이 같을 때만)
   ③ 원문과 25자 이상 연속 일치(evidence 제외) ④ 과장어 사전(‘최초·유일·최대·최고’는 원문에 같은 뜻이 있을 때만)
   ⑤ 길이·개수 ⑥ 비교 값의 단위가 같은지. 숫자·비교의 값은 원문뿐 아니라 자기 `evidence` 안에도 있어야 하고
   ⑦ 단위(%·%p·배·통화)와 빼기 부호가 그 `evidence` 와 같아야 한다. 비교 항목의 이름이 다른 항목의 `evidence` 에만 있으면(이름과 값이 엇갈림) 비교를 뺀다. 결과는 `{passed, violations:[{rule, field, detail}]}`.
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

### 테스트
```bash
uv run --python 3.12 --with pytest --with pyyaml --with requests pytest scripts/card-news-pipeline/tests -q
```
코드 검사, 선택 필드만 빼기, `page.tsx` 256장 왕복(바이트 단위로 같음), Reddit 제외·연속 실패 차단, HTML 엔티티·본문 추출·폴백, 가짜 클라이언트로 생성→검사→판정 흐름,
클라이언트 선택(키 있음 / CLI 만 / 둘 다 없음), `auto_daily.py` 플래그 기본값과 `build_entry` 불변을 검증한다. 실제 API 는 호출하지 않는다.

### 알려진 한계
- 승인된 파일을 page.tsx 에 반영하는 단계는 아직 없다(사람이 `proposed_entry_patch` 를 보고 반영).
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
│   ├── pipeline.py          # collect / backfill / generate 오케스트레이터
│   ├── publish.py           # entries JSON → page.tsx 마커 블록 갱신
│   ├── merge_and_publish.py # 기존 page.tsx 의 엔트리와 신규 엔트리 머지
│   ├── caption/             # Claude 문구 파이프라인(원문 확보·생성·검사·판정·보고)
│   ├── sources/             # reddit / rss 수집
│   └── illustrate/          # entity_detector / pollinations / compositor
├── config/                  # rss_feeds.yaml / entity_assets.yaml / caption.yaml
├── tests/                   # pytest (caption 파이프라인 + auto_daily 플래그)
└── assets/                  # 로고 PNG + 테마 bg 캐시
```
