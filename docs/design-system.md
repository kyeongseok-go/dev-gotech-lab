# gotech.lab — "Editorial Lab" 디자인 시스템

> 단일 진실 소스(Single Source of Truth). 이 문서와 `src/app/globals.css`는
> **항상 일치**해야 한다. 토큰을 바꾸면 양쪽을 같은 커밋에서 갱신한다.
>
> **레퍼런스 DNA**:
> - **san.framer.website** (1순위) — 웜 슬레이트 베이스, 초대형 압축 디스플레이 + 이탤릭 세리프 액센트, 컬러풀 메이슨리, 회전 배지, 마퀴, 그라데이션 CTA
> - Linear (휘도 스태킹·반투명 보더) · Vercel (shadow-as-border 기법)
>
> 적용 범위: 홈 + 모든 섹션 페이지(blog/projects/showcase/about/card-news). 사용자 콘텐츠는 보존.

---

## 1. Visual Theme & Atmosphere

san.framer 풍 **에디토리얼 디자이너 포트폴리오**. 다크는 웜 슬레이트(#22242E 시그니처) 위에서
콘텐츠가 컬러풀하게 떠오르고, 라이트는 Figma 프레임 시트 위에 동일한 컬러 카드가 더 강하게 발색.
양 테마는 동급 1급 시민이며, **위계는 weight가 아니라 크기 대비·자간 압축·색 대비**로 만든다.

핵심 특성:
- 웜 슬레이트 다크 베이스 (`#1B1D26` 페이지, `#22242E` 카드/섹션 — san 시그니처)
- Figma 프레임 라이트 (잉크 `#0A0A0A` on `#FFFFFF`)
- **초대형 압축 디스플레이** (`clamp(3.25rem,...,10rem)`, `-0.045em` 자간) + **이탤릭 세리프 액센트 단어**
- **컬러풀 솔리드 카드** 5색 시맨틱 셋 (violet·emerald·amber·coral·cyan) — 콘텐츠 카드의 기본
- **단일 크로마 액센트 = 브랜드 틸**(현재). 모든 색은 `--brand-*` 훅 1곳에서 oklch 파생
- shadow-as-border 헤어라인, 휘도 스태킹 카드, 절제 모션, 회전 배지, 마퀴, 그라데이션 CTA

## 2. Color — Tonal Architecture

### 브랜드 훅 (리브랜딩 = 여기 3개만 교체)
```
--brand-h: 195;        /* hue (현재 틸) */
--brand-c: 0.062;      /* chroma */
--brand-l-dark: 0.74;  --brand-l-light: 0.50;
```

### Dark (san 웜 슬레이트)
| Role | Token | Value |
|---|---|---|
| Page / Surface | `--do-surface` | `#1B1D26` |
| Card / Section (san 시그니처) | `--do-surface-container-low` | `#22242E` |
| Container | `--do-surface-container` | `#282B37` |
| Elevated | `--do-surface-container-high` | `#313440` |
| Highest | `--do-surface-container-highest` | `#3C4050` |
| Bright (hover) | `--do-surface-bright` | `#494E61` |
| Text 1 primary | `--do-on-surface` | `#F4F5F7` |
| Text 2 body | `--do-on-surface-variant` | `#C7CAD4` |
| Text 3 meta | `--do-on-surface-muted` | `#8E92A0` |
| Text 4 faint | `--do-on-surface-faint` | `#61657A` |
| Hairline | `--do-hairline` | `rgba(255,255,255,0.08)` |

### Light (Figma 프레임 + Vercel 갤러리)
| Role | Token | Value |
|---|---|---|
| Page (frame bg) | `--do-page` | `#EAEAE7` |
| Surface (sheet) | `--do-surface` | `#FFFFFF` |
| Subtle tint | `--do-surface-container-low` | `#FAFAFA` |
| Text 1 heading | `--do-on-surface` | `#0A0A0A` |
| Text 2 body | `--do-on-surface-variant` | `#404040` |
| Hairline | `--do-hairline` | `rgba(0,0,0,0.08)` |

### 컬러 카드 5색 (san 시그니처 — 양 테마 동일, 솔리드 색 위 가독 텍스트)
- `.card-c1` violet `#6C4DF6` / 흰 텍스트
- `.card-c2` emerald `#10B981` / 다크 텍스트
- `.card-c3` amber `#F5A524` / 다크 텍스트
- `.card-c4` coral `#FF6B5E` / 다크 텍스트
- `.card-c5` cyan `#22B8CF` / 다크 텍스트
- 자식 `.c-sub` 클래스는 sub-텍스트 톤 자동 적용
- ColorCard 컴포넌트가 index로 자동 순환

### 시맨틱 액센트 (인라인 강조 / 핀)
- `--accent-cyan #4CC9F0 · coral #FF6B5E · green #5BD6A0 · lavender #C4B5FD`
- 라이트는 대비용 심화: cyan `#0E7FA8`, coral `#D8442F`, green `#1E8C5E`, lavender `#6D5BD0`

## 3. Typography — 압축 그로테스크 + 세리프 이탤릭 액센트

- Display: **Space Grotesk** (`--font-headline`) — san의 Sharp Grotesk 대체
- Body(한글): **Pretendard** (`--font-body`). 영문 조각과 사이트에 쓰인 한글·기호만 묶은 `Gotechy Sans` 두 파일을 우리 주소에서 먼저 받고, 없는 글자는 Pretendard 조각(CDN)이 맡는다. 새 글자가 쌓이면 `pnpm font`로 다시 만들어 커밋한다
- Code: **Geist Mono** (`--font-code`)
- 액센트 단어: **시스템 세리프 이탤릭**(Georgia/Times/Noto Serif KR) — `.display-accent`

| Role | Util | Size (clamp) | Weight | LH | Tracking |
|---|---|---|---|---|---|
| Display-XL (히어로) | `.type-display-xl` | `clamp(3.25rem,…,10rem)` | 700 | 0.92 | -0.045em |
| Display | `.type-display` | `clamp(2.5rem,…,6.75rem)` | 600 | 0.98 | -0.045em |
| Headline | `.type-headline` | `clamp(1.75rem,…,3rem)` | 600 | 1.1 | -0.02em |
| Title | `.type-title` | `clamp(1.125rem,…,1.5rem)` | 600 | 1.25 | — |
| Body | `.type-body` | 17px | 400 | 1.75 | — |
| Small | `.type-small` | 15px (14px 금지) | 400 | 1.65 | — |
| Label | `.type-label` / `.section-label` | 12px / 0.7rem | 700 | — | 0.16em / UPPER |

**3-웨이트 규율** + **압축 자간** + **이탤릭 세리프 액센트로 어휘 단위 강조**.
- `.display-accent` 한 단어를 이탤릭 세리프 프라이머리로 (예: "Build the *Visual* Technology")
- `.text-em` 본문 인라인 이탤릭 컬러 강조
- `.hl` 프라이머리 일반 컬러 강조 (이탤릭 X)

## 4. Components

### Cards
- `.obsidian-card` — 뉴트럴 surface-container-low + hairline 링 + hover lift
- `.card-color` + `.card-c{1-5}` — san 컬러풀 솔리드 (콘텐츠 카드 기본)
- `<ColorCard index>` 컴포넌트가 5색 순환 자동
- `.tilt-card` — hover 시 미세 회전+lift (san 부채꼴 느낌)

### Process / Feature rows
- `.process-row` — 행 패널, hover 시 translateX
- `.process-row--active` — 1개만 틸 채움 (san "Design" 활성)
- `.idx` — 행 좌측 인덱스 (이탤릭 모노)
- 글과 AI 도구 지도 잇기: 짝은 `src/lib/ai-map/post-links.ts` 한 곳에 적는다. 분야 페이지는 제목과 읽을 까닭을 헤어라인 줄로, 글 끝은 상자 없는 한 줄(`<MapFields>`)로 보여 준다. 없는 글, 초안, 없는 분야나 도구를 적으면 빌드가 멈춘다.

### Section primitives
- `<PageHeading eyebrow title lead count size>` — 거대 페이지 타이틀 (히어로 = `size="xl"`)
- `<SectionLabel count>` — 트래킹 대문자 + (NN) 카운트
- `<ColorCard index variant neutral>` — 컬러풀 카드 래퍼
- `<Marquee items durationSec>` — 무한 가로 마퀴 (트랙 2배 + mask edge)
- `<SpinBadge text centerEmoji>` — 회전 원형 스탬프 (SVG textPath)
- `<Reveal index y as>` — fade-up 진입 (whileInView, reduced-motion 자동)
- `<Magnetic strength>` — 포인터 추종 CTA

### 글 대표 그림 (`cover`)
- 글 머리말에 `cover: { src, alt, kind, source?, note? }` 를 적는다. 빌드가 파일 세 크기, 대체 글, 공식 그림의 출처, 돌려쓰기를 검사한다 (`src/lib/post-cover.ts`).
  - `kind: official` = 만든 곳이 공개한 그림이나 실제 제품 화면. `source: { name, url, license }` 필수. **자르거나 색을 바꾸지 않는다.**
  - `kind: generated` = 새로 그린 그림. 화면에 "AI로 그린 그림"이 붙는다. 그림 안에 글자·로고·실제 인물을 넣지 않는다.
- 파일 만들기: `node scripts/cover-images.mjs <원본.png> <글 주소>` → `public/images/covers/`. 그다음 `pnpm og` 로 공유 이미지를 다시 만든다.
- 그림은 글이 다루는 도구나 장면이 보이게, 글마다 색과 표현을 다르게 고른다. 사이트 색에 맞추지 않는다.
- `.post-cover` 상세 머리 · `.lead-post` 목록 맨 위 글 · `.list-row` 목록 한 줄 · `.cover-frame` 16:9 그림 칸

### 홈 첫 장면 (뜯어보는 노트북)
- `src/components/home/laptop/`. 스크롤하면 노트북이 돌아서 홈페이지를 보여 주고, 닫혔다가 다섯 층(화면·키보드·칩·배터리·바닥판)으로 벌어진다. 시간표는 `src/lib/laptop-timeline.ts` 한 곳에서만 고친다.
- 무대색은 물건을 비추는 조명이라 **두 테마가 같다**: `--lap-0` `#101116` · `--lap-1` `#EAE5D8` · `--lap-2` `#06251F` · `--lap-3` `#23207A` · `--lap-4`/`--lap-hot` `#F2693C`, 글자는 `--lap-ink` `#14130F` · `--lap-chalk` `#F1EFE8`. `.lap` 안에서만 쓰고, 처음과 끝 장면은 `--do-page` 를 따른다.
- 기본은 정지 그림을 차례로 읽는 배치다. `prefers-reduced-motion: no-preference` 이고 스크립트가 켜진 창에서만 움직인다. 3D(`three`)는 첫 화면이 다 뜬 뒤 한가할 때 조각내어 미리 만들고, 방문자가 화면을 건드리면 정지 그림과 바꾼다. 데이터 절약 모드에서는 건드린 뒤에 받는다.
- 한 장을 그리는 호출은 120번 아래로 둔다(`e2e/home-laptop-3d.spec.ts`). 움직이지 않는 부품은 재질을 함께 쓰고 `scene/kit.ts` 의 `fuse` 로 합친다.
- 3D 를 열 때 `powerPreference: "high-performance"` 를 주지 않는다. 그래픽 장치가 둘인 맥에서 잠든 장치를 깨우느라 브라우저 화면이 0.9초 넘게 멈춘다(Worker 에서 깨워도 같다). 대신 프레임이 거듭 늦으면 스크롤하는 동안만 화소 배율을 1.25로 낮추고, 멈추면 다시 선명하게 그린다.
- 모형이나 카메라를 고치면 `node scripts/laptop-stills.mjs <주소>` 로 정지 그림을 다시 만든다.
- **로고는 언제나 원본 파일과 원본 색.** 필터로 검거나 희게 바꾸지 않는다. 뚜껑의 흰 G 는 로고가 아니라 노트북에 새긴 무늬다.

### 고텍이와 친구들
- `src/components/home/cast/`. 배역·연결할 글은 `src/lib/cast.ts`, 자리(`--x`·`--b`·`--w`)는 `cast.css`. 바탕은 두 테마 모두 밝은 종이 `--plate-bg`.
- 같은 크기 카드로 늘어놓지 않는다. 고텍이가 가운데 서고 친구들은 저마다의 자세로 둘러선다. 캐릭터 하나는 늘 한 가지 주제만 맡는다.
- 스크롤하면 고텍이가 먼저 서고 친구들이 제자리 옆에서 걸어와 모인다. 올리면 거꾸로 간다. 시작·거리·걸음 수는 `gather.ts`, 스크롤에 잇는 일은 `cast-stage.tsx`. 서버 HTML 은 모두 서 있는 모습이라 스크립트가 없거나 움직임 줄이기면 그대로 선다. 무대가 가까울 때만 스크롤을 듣고, 다 서면 계산을 멈춘다.
- 캐릭터를 더하면 `cast.ts`(배역), `cast.css`(넓은 창과 640px 이하의 자리, 말풍선 꼬리 `--at`, 보일 말), `gather.ts`(들어오는 때)를 함께 고친다.

### Decorative
- `.pill-tag` + `.pill-{green/coral/violet/surface}` — 떠다니는 주석 핀
- `.cta-atmos` — 그라데이션 분위기 CTA (radial teal+lavender wash)
- `.section-invert` — 톤 반전 섹션 (다크↔라이트 자동)
- `.corner-arrow` — ↘ 코너 데코
- `.grid-texture` — 배경 격자 (히어로)
- `.ambient-glow` / `.ambient-glow-subtle` — 라디얼 글로우
- `.app-frame` — 라이트 모드 Figma 프레임 (라운드 시트)

### Status badges
- `.badge-live` / `.badge-wip` / `.badge-archived` — 하드웨어 라벨 톤 (`rounded-[0.1875rem]`)

### Buttons
- `.btn-primary` (틸 솔리드, rounded-full, hover lift+글로우)
- `.btn-outline` (투명 + hairline, rounded-full)

## 5. Spacing & Grid

- 8pt 베이스. 페이지 패딩 데스크탑 `px-6 md:px-10`.
- 카드 간 `gap-4 md:gap-5`, 섹션 간 `mb-28 md:mb-40`.
- 컨테이너 max `7xl`(1280px), about는 `5xl`, card-news는 `6xl`.
- 메이슨리 그리드: 12-col + 7/5/5/7 패턴 반복 (블로그·프로젝트).

## 6. Depth & Elevation

- 다크: 휘도 스태킹 (배경 단계 ↑ = elevation ↑) + 컬러 카드 자체 발색
- 라이트: shadow-as-border 헤어라인 + 컬러 카드 솔리드
- hover lift: `translateY(-6px) rotate(-1deg) scale(1.015) + shadow`

## 7. Motion & Interaction

- 진입: `<Reveal>` fade-up 16px / 600ms / ease-out-expo / 80ms 스태거 / `once:true` (whileInView)
- CTA: `<Magnetic strength=6>` 포인터 추종 미세 변위
- 마퀴: 32–42s, hover pause, mask edge fade
- 배지: `spin-slow` 16s linear infinite (SVG textPath)
- 큰 타이틀 진입: `.rise-in` CSS 키프레임 (JS 불필요 폴백)
- 카드 hover: `.tilt-card` 미세 회전+lift
- `prefers-reduced-motion: reduce` → 전부 무효화 (`@media`)

## 8. Voice & Brand

- 톤: 간결·자신감·이중언어(영문 디스플레이 + 한글 본문)
- 이탤릭 세리프 액센트 = 시그니처 어휘("Visual", "Shipped", "Writing", "Tiny", "hot", "기술")
- 마이크로카피: 한국어 UX (CTA "프로젝트 보기", "전체 보기"); 라벨 영문 ("FEAT WORKS")
- 푸터 마퀴 키워드 = 브랜드 슬로건 반복 ("Build the technology · Live easier · 기술을…")

## 9. Anti-patterns

- 토큰으로 풀리는 문제에 오프-팔레트 색 추가 금지.
- 모든 텍스트 같은 크기/weight로 위계 평탄화 금지.
- `text-white`/`text-slate-*` 등 토큰 우회 하드코딩 금지(라이트 모드 파괴).
- 다크에서 불투명 다크 보더 금지 — 반투명 화이트 hairline.
- 컬러 카드 텍스트 대비 무시 금지 (반드시 `.c-sub`로 sub-텍스트 톤 유지).
- generic SaaS 히어로 복제 금지.
- 디스플레이에 임의 `text-*` 사이즈 직접 사용 금지 — `.type-*` 유틸로만.

---

### 동기화 규칙
1. 토큰 변경 → 이 문서 §2/§3 + `globals.css` 같은 커밋.
2. 새 컴포넌트 / 새 카드 색 추가 → §4에 1줄 등재.
3. `stitch/DESIGN.md`(구 7섹션)는 **폐기**. 이 문서가 정본.

### 새 페이지 작성 체크리스트
- [ ] `<PageHeading eyebrow size="xl" title=… lead=… count=…>` 사용
- [ ] 카드형 콘텐츠는 `<ColorCard index>` 또는 `.obsidian-card`
- [ ] 섹션 라벨은 `<SectionLabel count>`
- [ ] 진입 애니메이션은 `<Reveal index>` 래퍼
- [ ] `text-white`/`text-slate-*` 등 하드코딩 색 0개
- [ ] 디스플레이 텍스트는 `.type-display(-xl)` / `.type-headline` 유틸
- [ ] 한글 본문은 `text-on-surface-variant` + `leading` 자동(.type-body)
