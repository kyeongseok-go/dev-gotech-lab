# 공개 글 재확인 기록

공개한 글을 1차 출처(원문, 저장소, 공식 문서)와 다시 맞춘다. 루프가 하루 두 편씩, 가장 오래 확인하지 않은 글부터 본다.
틀린 곳은 PR로 고치고, 글 머리의 `changes`에 무엇을 바로잡았는지 한 줄로 남긴다.

규칙
- 인용은 원문에 그 문장이 있을 때만 따옴표를 쓴다. 요약이면 요약이라고 쓴다.
- 내 프로젝트 글은 저장소의 코드와 커밋으로 확인한다. 설계만 한 것은 설계라고 쓴다.
- 서비스의 약점은 글이나 PR에 적지 않고 경석님께 따로 알린다.

## 2026-12-26 전체 재확인

처음으로 공개 글과 프로젝트 소개를 모두 봤다. 고침은 `docs/fact-recheck` 브랜치에 있다.

| 글 | 문제 | 비고 |
|---|---|---|
| apple-first-certificate, cinetic-vs-hyperframes, nomodem-esp32-lte, opus-5-6-3d-builds, claude-day1-recap | 0 | |
| agent-skill-safety-checklist | 2 | 점검 명령이 여러 줄 자동 실행을 놓침 |
| do-agent-skills-help, pickle-muse-bird-compare, rattle-tests-vs-proofs, skydive-computer-use | 각 1 | 모두 낮음 |
| pickle-ai-agent | 2 | 끄는 방법을 공식 도움말끼리 다르게 적음 |
| karpathy-wiki 1~5편 | 19 | 원문에 없는 문장을 인용으로 적은 곳 둘 |
| my-ai-dev-environment | 11 | 훅이 도는 때 |
| building-with-claude, hello-world, logo-debugging | 5 | 버전과 배포 방식 |
| parkmate-dev-story | 11 | AI 비용이 10배 작게 적혀 있었음 |
| projectb 1, 2편 | 10 | 권한 확인 설명 |
| safeshare-dev-story, workmate-dev-story | 8 | |
| youtube-shorts-automation-pipeline | 22 | 만들지 않은 업로드 자동화, 자동 더빙 언어 |
| 프로젝트·쇼케이스 소개와 사례 숫자 | 66 | 쓰지 않는 기능을 쓴다고 적은 곳 |

확인하지 못한 것: 글쓴이가 직접 잰 값과 느낌, 비공개 청구액, 링크가 없는 글 둘(LY Corp 아티클과 영상).

## 2026-12-26 두 편

| 글 | 확인한 주장 | 문제 | 비고 |
|---|---|---|---|
| font-that-reads-sentences | 70 | 1(낮음) | 재지 않은 판까지 범위로 적음 |
| how-much-ai-code-to-review | 97 | 5(낮음) | 논문 초록의 80%가 무엇을 센 값인지 잘못 설명함. 나머지는 빠진 조건 |

고침은 #58에 넣었다. 위키백과로 돌린 시험의 수치는 받은 문서가 남아 있지 않아 다시 세지 못했다. 실험에 쓴 원자료는 지우지 않는다.

다음 차례: do-more-agents-help, uv-content-addressed-cache

## 2026-12-27 몫 두 편(26일에 확인)

| 글 | 확인한 주장 | 문제 | 비고 |
|---|---|---|---|
| do-more-agents-help | 약 110 | 2(낮음) | 여럿이 앞선 조건, 600초 제한의 뜻 |
| uv-content-addressed-cache | 약 130 | 4(낮음) | django는 이웃한 버전이 아님, "이상"과 "초과" |

고침은 #71에 있다. 용량 표와 번지는 범위는 다시 재서 글과 같았다. 빈 캐시에서 느려지는 배율은 이번에 1.6배로 글의 "두 배쯤"보다 작았다. 바쁜 컴퓨터에서 잰 값이라 27일 새벽 한가할 때 열두 번 넘게 다시 쟀다. 0.13.17은 2.07초, 0.14.0은 3.77초쯤으로 1.8배였다. 글의 "두 배쯤"을 그대로 둔다.

## 2026-12-28 몫 두 편

| 글 | 확인한 주장 | 문제 | 비고 |
|---|---|---|---|
| bun-native-compile-explained | 약 118 | 3(낮음) | 다른 CPU용도 못 만듦, PR 표의 조건, 빌드 출력 설명 |
| typescript-content-mapper-explained | 약 80 | 1(낮음) | 매퍼는 `extends`로 이어진 설정과 `jsconfig.json`에도 적을 수 있음 |

고침은 `docs/fact-1228`에 있다. 부하가 높아 시간과 메모리 값은 다시 재지 못했다. 이 맥은 인텔(x86_64)이다.

다음 차례: tinyasr-korean-in-browser-explained, transparent-png-hidden-background-explained

## 2026-12-29 몫 두 편

| 글 | 확인한 주장 | 문제 | 비고 |
|---|---|---|---|
| tinyasr-korean-in-browser-explained | 약 95 | 0 | 받아쓰기 점수는 모델을 다시 돌리지 않고 기록의 출력과만 맞춤 |
| transparent-png-hidden-background-explained | 약 105 | 1(낮음) | 훑은 PNG 수 245장을 221장으로. 26일 기록에는 245라고 적혀 있어 경석님 확인이 필요함 |

고침은 #86에 있다. 저장소로 다시 세어 나오는 숫자와 그때의 기록이 다르면, 고치되 PR에 두 숫자를 다 적고 묻는다.

다음 차례: apple-first-certificate, cinetic-vs-hyperframes (26일 전체 재확인 뒤로 다시 보지 않은 글 가운데 오래된 순)
