/** 그림이 없을 때 쓰는 기본 모양. 400×300 안에 굵은 윤곽선과 색 변수(--k 선, --a 주색, --b 보조색, --w 흰색)로 그린다 */
const LINE = 'stroke="var(--k)" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"';

const GLYPHS = {
  trophy: `<path d="M130 40H70c0 60 25 90 75 95M270 40h60c0 60-25 90-75 95" fill="none" stroke-width="20"/><path d="M125 20h150v70c0 55-30 85-75 85s-75-30-75-85z" fill="var(--a)"/><path d="M185 175h30v45h-30z" fill="var(--a)"/><path d="M130 220h140v60H130z" fill="var(--b)"/><path d="M155 45v45c0 22 6 36 14 46" fill="none" stroke="var(--w)"/>`,
  table: `<path d="M40 20h320L240 140v60l-80 30v-90z" fill="var(--b)"/><path d="M75 45h250" stroke="var(--w)" fill="none"/><path d="M100 245h60v40h-60zM170 245h60v40h-60zM240 245h60v40h-60z" fill="var(--a)"/>`,
  lock: `<path d="M135 130V90a65 65 0 0 1 130 0v40" fill="none" stroke-width="42"/><path d="M135 130V90a65 65 0 0 1 130 0v40" fill="none" stroke="var(--w)" stroke-width="22"/><rect x="90" y="125" width="220" height="160" rx="16" fill="var(--a)"/><circle cx="200" cy="190" r="18" fill="var(--k)"/><path d="M200 195v45" stroke-width="16"/>`,
  phone: `<rect x="125" y="10" width="150" height="280" rx="24" fill="var(--a)"/><rect x="145" y="40" width="110" height="215" fill="var(--w)"/><path d="M165 75h70M165 110h70M165 145h40" fill="none"/><path d="M165 185h70v45h-70z" fill="var(--b)"/>`,
  chart: `<path d="M50 20v260h310" fill="none" stroke-width="16"/><path d="M90 170h55v100H90zM175 110h55v160h-55z" fill="var(--a)"/><path d="M260 50h55v220h-55z" fill="var(--b)"/>`,
  chip: `<path d="M130 20v35M200 20v35M270 20v35M130 245v35M200 245v35M270 245v35M60 95h35M60 150h35M60 205h35M305 95h35M305 150h35M305 205h35" fill="none" stroke-width="16"/><rect x="95" y="50" width="210" height="200" rx="14" fill="var(--a)"/><rect x="145" y="100" width="110" height="100" rx="6" fill="var(--b)"/>`,
  terminal: `<rect x="30" y="25" width="340" height="250" rx="16" fill="var(--w)"/><path d="M30 80h340V41a16 16 0 0 0-16-16H46a16 16 0 0 0-16 16z" fill="var(--a)"/><path d="M85 125l50 42-50 42" fill="none" stroke-width="20"/><path d="M165 215h110" stroke="var(--b)" stroke-width="20"/>`,
  mic: `<rect x="145" y="10" width="110" height="170" rx="55" fill="var(--a)"/><path d="M105 120v10a95 95 0 0 0 190 0v-10M200 225v45M140 280h120" fill="none" stroke-width="18"/><path d="M150 75h50M150 110h50" fill="none"/>`,
  chat: `<path d="M30 25h220v130H120l-45 45v-45H30z" fill="var(--a)"/><path d="M370 110v125h-40v45l-45-45H165v-60h105v-65z" fill="var(--b)"/><path d="M75 70h130M75 108h80" fill="none" stroke="var(--w)"/>`,
  picture: `<rect x="40" y="25" width="320" height="250" rx="8" fill="var(--w)"/><circle cx="285" cy="95" r="30" fill="var(--b)"/><path d="M45 270l100-130 70 85 45-50 95 95z" fill="var(--a)"/>`,
  paper: `<path d="M50 30h250v245H80a30 30 0 0 1-30-30z" fill="var(--w)"/><path d="M300 90h50v155a30 30 0 0 1-30 30 20 20 0 0 1-20-20z" fill="var(--b)"/><path d="M85 65h180v70H85z" fill="var(--a)"/><path d="M85 172h180M85 205h180M85 238h110" fill="none"/>`,
};

/** 카드의 낱말로 소재를 고른다. 앞에 적은 것이 먼저다 */
const RULES = [
  ["lock", /암호|보안|취약|cryptograph|security|vulnerab|encrypt|malware/i],
  ["chart", /chart|차트|시각화|가격|pricing/i],
  ["trophy", /1위|벤치마크|benchmark|leaderboard|#1\b/i],
  ["table", /datasette|\bsql|database|데이터베이스|spreadsheet/i],
  ["mic", /speech|audio|voice|음성/i],
  ["picture", /image|illustration|video|이미지|영상/i],
  ["phone", /웹뷰|\bFE\b|프론트|mobile|iphone|android/i],
  ["chat", /ask hn|\bchat\b|대화|conversation/i],
  ["terminal", /\bcli\b|\bcode|agent|plugin|에이전트|플러그인/i],
  ["chip", /gpt|claude|gemini|qwen|llm|model|모델/i],
];

/** 바탕, 주색, 보조색. 카드 번호 순서로 돌아 이웃한 카드가 같은 색으로 이어지지 않는다 */
const COLORS = [
  ["#8fd6ff", "#d4145a", "#ffd83d"], ["#ffd83d", "#1f4fe0", "#ff8fb8"], ["#8be3c3", "#c2127e", "#ffd83d"], ["#ffa9cb", "#2457e6", "#ffe14a"],
  ["#c9f24b", "#0b4fb3", "#ff9ad0"], ["#c9b8ff", "#0a6b52", "#ffd83d"], ["#ffb66b", "#0b4fb3", "#a9f0d8"], ["#ff9d8f", "#00706e", "#c9f24b"],
];

export const glyphName = (text) => (RULES.find(([, pattern]) => pattern.test(text)) ?? ["paper"])[0];
export const colorsOf = (id) => COLORS[id % COLORS.length];
export const glyph = (name) => `<svg viewBox="0 0 400 300" aria-hidden="true"><g ${LINE}>${GLYPHS[name]}</g></svg>`;
