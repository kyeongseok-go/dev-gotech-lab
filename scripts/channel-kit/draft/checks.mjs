/**
 * 기계 대조. 근거가 있는지, 숫자와 이름이 근거와 같은지, 채널 글자 수와 쓰지 않기로 한 말을 본다.
 * 뜻은 짐작하지 않는다. 의심스러운 점은 hintsOf 로 모아 검토하는 모델에 '살필 점'으로만 넘긴다.
 */
import { SITE_URL } from "../../../src/lib/constants.ts";
import { countThreads, LIMITS } from "../rules.mjs";
import { latin, lineProblems } from "../story.mjs";
import { amountsIn, missing, roughLost } from "./amounts.mjs";
import { get, KINDS, linesIn } from "./form.mjs";

const ALLOWED = /[가-힣A-Za-z0-9 .,?!%'"“”‘’()·:;&+~\-/_@=]/g;
const TWO_SENTENCES = /[가-힣)"”'’][.?!]\s+\S/;
const URL_LIKE = /https?:|www\./;
/** 글은 며칠에서 몇 달 뒤에 다시 쓰인다 */
const WHEN = /(?<![가-힣])(?:오늘|어제|내일|요즘|최근|방금|이번 (?:주|달|글)|지난(?:주|달| 주| 달)|다음 (?:글|편))/;
const OWN = /(?<![가-힣])(?:제가|저는|저도|저를|저라면|저희|제 |나는|내가|직접(?!.*(?:않|못)))/;
const EXTREMES = [
  [/최초|처음으로|유일/, /최초|처음|유일/], [/가장|최고|최강|제일|최악/, /가장|최고|최강|제일|최악|1위/],
  [/모두|모든|전부|항상|언제나|반드시|완전히|절대|누구나/, /모두|모든|전부|항상|언제나|반드시|완전|절대|누구나|전체|다 /], [/획기적|압도|폭발적|엄청|놀라운|강력/, /획기|압도|폭발|엄청|놀라|강력/],
];
/** 한글로 적으면 영문 대조를 빠져나가는 이름 */
const KOREAN_NAMES = { 구글: "google", 애플: "apple", 엔비디아: "nvidia", 앤트로픽: "anthropic", 앤스로픽: "anthropic", 오픈AI: "openai", 오픈에이아이: "openai", 테슬라: "tesla", 아마존: "amazon", 메타: "meta", 마이크로소프트: "microsoft", 클로드: "claude", 제미나이: "gemini", 챗지피티: "chatgpt", 네이버: "naver", 카카오: "kakao", 깃허브: "github", 노션: "notion", 유튜브: "youtube", 버셀: "vercel", 클라우드플레어: "cloudflare" };

const idsOf = (draft) => new Map(draft.facts.map((f) => [f.id, f]));
/** 줄이 기대는 글의 문장 번호 */
export const citedBy = (line, facts) => [...new Set(line.at ?? line.from.flatMap((id) => facts.get(id)?.at ?? []))].sort((a, b) => a - b);

function style({ text, kind }) {
  const { max, isSentence } = KINDS[kind];
  const odd = [...new Set(text.replace(ALLOWED, ""))].join("");
  return [
    ...(text.length > max ? [`${text.length}자라 깁니다(최대 ${max}자)`] : []),
    ...(odd || URL_LIKE.test(text) ? [`쓸 수 없는 기호나 주소가 있습니다: ${odd || "주소"}`] : []),
    ...(TWO_SENTENCES.test(text) ? ["한 줄에는 한 문장만 씁니다"] : []),
    ...(isSentence && !/요["”']?[.?!]?$/.test(text) ? ["'~해요'로 끝나는 문장이 아닙니다"] : []),
    ...(/글쓴이|필자|작성자/.test(text) ? ["글쓴이 본인의 계정인데 남의 일처럼 말합니다. 주어를 빼거나 '저는'으로 씁니다"] : []),
    ...(WHEN.test(text) ? [`읽는 때에 따라 뜻이 달라지는, 때를 가리키는 말이 있습니다: ${text.match(WHEN)[0]}`] : []),
  ];
}

function against({ text }, evidence) {
  const low = evidence.toLowerCase();
  return [
    ...missing(text, evidence).map((a) => `근거에 없는 숫자나 단위입니다: ${a.shown}`),
    ...roughLost(text, evidence).map((a) => `근거에서는 어림하거나 한도를 말한 값인데 딱 그 값처럼 말합니다: ${a.shown}`),
    ...Object.entries(KOREAN_NAMES).filter(([ko, en]) => text.includes(ko) && !evidence.includes(ko) && !low.includes(en)).map(([ko]) => `근거에 없는 이름입니다: ${ko}`),
    ...EXTREMES.filter(([said, written]) => said.test(text) && !written.test(evidence)).map(([said]) => `근거보다 부풀린 말입니다: ${text.match(said)[0]}`),
    ...(OWN.test(text) && !OWN.test(evidence) ? ["근거에 없는데 글쓴이가 직접 한 일처럼 말합니다"] : []),
  ];
}

function problemsIn(line, facts, material) {
  const at = citedBy(line, facts);
  const lost = at.filter((n) => !material.lines[n - 1]);
  if (lost.length || (line.at && !at.length)) return [`원문에 없는 문장 번호입니다: ${lost.join(", ") || "없음"}`];
  const from = line.from ?? [line.id];
  const quoted = new Map([...facts].map(([id, f]) => [id, { quote: f.at.map((n) => material.lines[n - 1] ?? "") }]));
  const known = lineProblems({ text: line.text, from, where: line.path }, quoted, new Set(["AI", ...material.names])).map((p) => p.slice(p.lastIndexOf('": ') + 3));
  if (!from.length || from.some((id) => !facts.has(id))) return known;
  return [...known, ...style(line), ...against(line, at.map((n) => material.lines[n - 1]).join(" "))];
}

const bare = (text) => text.replace(/[.!?]+$/, "");
/** 네이버에는 원문을 옮기지 않는다. 몫을 넘으면 똑같은 줄을 모두 짚는다 */
function copied(lines, material) {
  const mine = lines.filter((l) => l.path.startsWith("naver.") && l.text.length >= 12);
  const same = mine.filter((l) => material.body.includes(bare(l.text)));
  return same.length > mine.length * LIMITS.naver.copied ? same.map((l) => ({ path: l.path, why: "원문과 똑같습니다. 뜻은 그대로 두고 새로 씁니다" })) : [];
}

function tagProblems(tags, material) {
  const words = (tag) => tag.match(/[A-Za-z][A-Za-z0-9.]*|\d+/g) ?? [];
  return tags.flatMap((tag) => [
    ...(/^[가-힣A-Za-z0-9_]{2,20}$/.test(tag) ? [] : [`태그로 쓸 수 없습니다: ${tag}`]),
    ...words(tag).filter((w) => w !== "AI" && !material.body.replace(/\s/g, "").toLowerCase().includes(w.toLowerCase())).map((w) => `원문에 없는 이름의 태그입니다: ${w}`),
  ]).map((why) => ({ path: "tags", why }));
}

/** 쓰레드 본문의 글자 수. 그림 글에는 원문 주소가 함께 들어간다 */
function lengthProblems(draft, material) {
  return ["threads_link", "threads_images"].flatMap((key) => {
    const text = draft[key].map((p) => p.map((l) => l.text).join(" ")).join("\n\n");
    const count = countThreads(text) + (key === "threads_images" ? `\n\n${SITE_URL}/blog/${material.slug ?? ""}`.length : 0);
    return count > LIMITS.threads.text ? [{ path: key, why: `본문이 ${count}자입니다. ${LIMITS.threads.text}자까지입니다` }] : [];
  });
}

/** [{ path, why }]. path 는 줄의 자리이고, 줄 하나의 문제가 아니면 묶음의 자리다 */
export function problemsOf(draft, material) {
  const facts = idsOf(draft);
  const lines = linesIn(draft);
  return [...lines.flatMap((line) => problemsIn(line, facts, material).map((why) => ({ path: line.path, why }))), ...copied(lines, material), ...tagProblems(draft.tags, material), ...lengthProblems(draft, material)];
}

const NOT = /않|없|아니|아닌|못(?!지)|(?<![가-힣])안 |불가|제외|빼|뺀|막|중단|실패|부족|대신|만 /;
const NOT_REALLY = /뿐(?:만)? 아니라|틀림없|끊임없|상관없/g;
const GUESS = /추정|예상|전망|가능성|것으로 보|듯|아마|예정|계획|목표|수도? 있|다고 (?:설명|주장|밝|말|했|해|적)|라고 (?:설명|주장|밝|말|했|해|적)|것 같|판단|시뮬레이션|시험|기본/;
const UP = /늘(?:었|어|고|려|린|리)|증가|올랐|올라|오르|커졌|높아|빨라/;
const DOWN = /줄(?:었|어|이|였|인|고)|감소|떨어|내렸|낮아|느려/;
const TURNS = /^(?:다만|하지만|그러나|그런데|근데|그렇지만|반면|단,|물론|실제로는|정작|그래도|그럼에도|오히려|이 (?:값|수치|결과)|아직)/;

const ALONG = /함께|같이(?= )/;
/** 글만 보고 살필 점 */
const LOOK = [
  [/^(?:그래서|덕분에|따라서|그러니|때문에)|덕분에/, "인과를 말합니다. 바로 앞 줄이 정말 이 줄의 까닭이라고 자료가 말하는지 봅니다"],
  [/(?<![가-힣])(?:두|세) (?:도구|오픈소스|프로그램|앱|기능|파일|이미지|모델|회사)/, "이름 없이 몇 가지라고만 합니다. 같은 카드나 표, 게시물 안에서 무엇인지 이름을 알 수 있는지 봅니다"],
  [/사용자(?:가|의|는) .*[했였었았렸렀답랐났졌갔왔봤줬썼]/, "자료에서 그 일을 한 '사용자'가 글쓴이 자신이면 남의 일처럼 읽힙니다. 누구에게나 맞는 일반적인 이용자를 말하면 문제가 아닙니다"],
];
const quotedIn = (text) => [...text.matchAll(/["“]([^"”]+)["”]/g)].map((m) => m[1]).join(" ");
/** 말한 수가 근거에서는 따옴표 안에만 있다. 재어 본 값이 아니라 예로 든 값일 때가 많다 */
function isExample(text, evidence) {
  const quoted = quotedIn(evidence);
  return amountsIn(text).some((a) => missing(a.shown, quoted).length === 0 && missing(a.shown, evidence.replace(/["“][^"”]+["”]/g, " ")).length > 0);
}

/** 근거에서 센 것의 이름('채팅방 100개'의 채팅방)이 줄에는 없으면 다른 것을 센 수로 읽힌다 */
const uncounted = (text, evidence) =>
  [...evidence.matchAll(/([가-힣A-Za-z]{2,}) (\d[\d,]*(?:개|명|건|곳|장|번))/g)].filter(([, noun, count]) => text.includes(count) && !text.includes(noun)).map((m) => m[0]);

/** 줄의 자리 → 검토하는 모델이 눈여겨볼 점. 틀렸다는 뜻이 아니다 */
export function hintsOf(draft, material) {
  const facts = idsOf(draft);
  const hint = (line) => {
    const at = citedBy(line, facts);
    const [text, evidence] = [line.text, at.map((n) => material.lines[n - 1]).join(" ")].map((t) => t.replace(NOT_REALLY, " "));
    const after = at.filter((n) => !at.includes(n + 1) && TURNS.test(material.lines[n] ?? "")).map((n) => `근거의 바로 뒤 문장이 말을 뒤집거나 좁힙니다(${n + 1}번: ${material.lines[n].slice(0, 80)})`);
    const strangers = latin(line.text).filter((w) => w !== "AI" && !latin(evidence).includes(w));
    return [
      ...LOOK.filter(([pattern]) => pattern.test(text)).map(([, why]) => why),
      ...(strangers.length ? [`${strangers.join(", ")}: 근거 문장에는 없고 글의 제목이나 요약에만 있는 이름입니다. 정말 그것의 이야기가 맞는지 봅니다`] : []),
      ...(NOT.test(evidence) && !NOT.test(text) ? [`근거에는 부정이나 제한('${evidence.match(NOT)[0].trim()}')이 있는데 이 줄에는 없습니다`] : []), ...(!NOT.test(evidence) && NOT.test(text) ? ["근거에 없는 부정이나 제한이 이 줄에 있습니다"] : []),
      ...uncounted(text, evidence).map((whole) => `근거에서는 '${whole}'입니다. 이 줄만 읽어도 무엇을 센 수인지 알 수 있는지 봅니다`),
      ...(isExample(text, evidence) ? ["근거에서는 따옴표 안에 적힌 수입니다. 예로 든 수를 실제로 재거나 센 결과처럼 말하지 않았는지 봅니다"] : []),
      ...(ALONG.test(evidence) && !ALONG.test(text) ? ["근거에는 '함께'가 있는데 이 줄에는 없습니다. 하나만 있는 것처럼 읽히지 않는지 봅니다"] : []),
      ...(GUESS.test(evidence) && !GUESS.test(text) ? [`근거에는 계획, 추측, 누구의 말이라는 표시('${evidence.match(GUESS)[0]}')가 있는데 이 줄에는 없습니다`] : []),
      ...([[UP, DOWN], [DOWN, UP]].some(([mine, other]) => mine.test(text) && other.test(evidence) && !mine.test(evidence)) ? ["오르내린 방향이 근거와 다를 수 있습니다"] : []), ...after,
    ];
  };
  return new Map(linesIn(draft).map((line) => [line.path, hint(line)]).filter(([, hints]) => hints.length));
}

/** 걸린 자리가 줄인지 묶음인지 */
export const isLinePath = (draft, path) => typeof get(draft, path)?.text === "string";
