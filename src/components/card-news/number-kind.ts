/**
 * 숫자를 막대로 그려도 되는지 정한다.
 * 기본은 plain(크게 적기만)이고, 몫·감소·배수라고 문장 꼴이 분명히 말할 때만 막대를 허락한다.
 * 막대는 글보다 먼저 읽히므로, 애매하면 그리지 않는 쪽이 늘 옳다.
 */

/** share: 전체 중 몫 · cut: 이전보다 줄어든 몫 · multiple: 기준의 N배 · plain: 크게만 보여 줄 값 */
export type NumberKind = "share" | "cut" | "multiple" | "plain";

/* ── 사실로 굳지 않은 문장 ── */

const HEDGE_KO =
  /않|못[하했한할해]|아니[다며라고었]|아닌|없(?!이)|(?:감소|절감|단축|축소|인하|할인) 없이|부인|반박|철회|취소|보류|연기|중단|백지화|무산|계획|예정|방침|목표|전망|예상|예측|추정|추산|관측|검토|요구|요청|촉구|제안|협상|논의|[할될일] 것|겠다|가능성|수 있|려고|려는|다면|만약|주장|소문|루머|우려|[해돼]야|것처럼|듯|보이지만|대신|과장|오해|착각|착시/;
const HEDGE_EN =
  /n['’]t\b|\b(?:not|no|never|without|den(?:y|ies|ied)|plan(?:s|ned|ning)?|will|would|could|may|might|should|if|expect(?:s|ed)?|forecasts?|project(?:ed|s) to|predict(?:s|ed)?|aim(?:s|ed)?|target(?:s|ed)?|propos\w+|considering|withdr\w+|cancel\w*|retract\w*|refut\w*|reject\w*|demand(?:s|ed)?|rumou?r\w*|alleged\w*|claim(?:s|ed)?)\b/i;
/** 앞에서 말한 내용까지 뒤집는 말 — 다른 문장에 있어도 카드 전체에 미친다 */
const RETRACTION = /부인|철회|번복|백지화|무산|사실이? ?아니|사실무근|\b(?:den(?:y|ies|ied)|retract\w*|withdr[ae]w\w*)\b/i;

/** 부정·철회·계획·전망·요구가 든 문장인가 — 문장 전체를 본다 (구절만 보면 뒤에 오는 부정을 놓친다) */
export const isHedged = (sentence: string) => HEDGE_KO.test(sentence) || HEDGE_EN.test(sentence);
export const isRetracted = (text: string) => RETRACTION.test(text);

/* ── 막대를 허락하는 꼴 ── */

const AMOUNT_TAIL = String.raw`^\s?(?:가량|정도|이상|넘게|가까이)?\s?`;
/** "35% 줄었다" · "40%를 절감" · "30% 덜" — 값에 바로 붙은 감소만 */
const CUT_AFTER = new RegExp(
  `${AMOUNT_TAIL}(?:[을를]\\s)?(?:줄[었어여인이였]|감소|절감|단축|축소|하락|급락|급감|할인|인하|삭감|덜\\s)|^\\s(?:less|fewer|lower|cheaper|smaller|shorter|reduction|decrease|off)\\b`,
  "i",
);
/** "cut costs by 40%" */
const CUT_BEFORE = /\b(?:reduc(?:e[sd]?|ing)|cut(?:s|ting)?|lower(?:s|ed|ing)|decreas(?:e[sd]?|ing)|fell|dropped|down)\s(?:[\w-]+\s){0,4}?by\s(?:about\s|roughly\s|nearly\s)?$/i;
/** "대기업 중 80%가" · "전체 코드의 30%를" */
const PART_BEFORE = /(?:\s중|가운데|[가-힣]의)\s(?:약\s|무려\s)?$/;
const PART_AFTER = /^(?:[가이는은을를만]|\s[가이는은을를]\s|에\s|\s?(?:정도|가량|이상|이하|미만|수준)|[.,]|$)/;
const PORTION_BEFORE = /(?:점유율|비중)[은는이가도을를]?\s(?:약\s)?$/;
const PORTION_AFTER = /^(?:[가이는은을를로]?(?:[.,\s]|$)|[다였])/;
const PORTION_NOUN_AFTER = /^의?\s?(?:점유율|비중)/;
const OF_AFTER = /^\sof\s(?!(?:the\s|its\s|their\s)?(?:old|previous|prior|original|last|former)\b)/i;
const TO_BEFORE = /\bto\s(?:about\s|just\s)?$/i;
/** 값이 움직인 폭을 말하는 낱말 — 바로 붙어 있으면 몫이 아니다 */
const MOVED = /^[을를]?\s?(?:이상\s|가량\s|정도\s)?(?:오[르른]|올[랐라]|늘|증가|상승|성장|급증|폭증|급등|향상|개선|높|뛰|인상|줄|감소|하락|급락|인하|축소|낮|떨어)/;
/** "3배 빨라졌다" · "10배로 늘" — 커지는 쪽만. "3배 저렴"은 3분의 1이라는 뜻이라 막대가 거꾸로 간다 */
const MULTIPLE_AFTER =
  /^(?:로|나|가)?\s?(?:가량|정도|이상|넘게|가까이)?\s?(?:더\s)?(?:빠[르른]|빨[라랐]|늘|증가|급증|많|커[졌진지]|큰|높|향상|성장|뛰|확대|상승)|^\s(?:faster|better|more|larger|higher|bigger)\b(?!\s(?:affordable|cost-effective))/i;

/** "5%에서 2%로" — 두 값 모두 몫도 감소 폭도 아니다 */
const FROM_AFTER = /^\s?(?:에서|→|to\b)/;
const FROM_BEFORE = /\d\s?(?:%|배|x)?\s?(?:에서|→|to)\s?(?:약\s)?$/;

function percentKind(before: string, after: string): NumberKind {
  if (CUT_AFTER.test(after) || CUT_BEFORE.test(before)) return "cut";
  if (MOVED.test(after)) return "plain";
  if (PART_BEFORE.test(before) && PART_AFTER.test(after)) return "share";
  if (PORTION_BEFORE.test(before) && PORTION_AFTER.test(after)) return "share";
  if (PORTION_NOUN_AFTER.test(after)) return "share";
  return OF_AFTER.test(after) && !TO_BEFORE.test(before) ? "share" : "plain";
}

/** 값과 문장의 앞뒤로 도판 종류를 정한다. 부호(−)나 %p 가 붙은 값은 언제나 plain */
export function kindOf(value: string, before: string, after: string, amount: number): NumberKind {
  if (isHedged(before + value + after) || FROM_AFTER.test(after) || FROM_BEFORE.test(before)) return "plain";
  if (/^\d[\d,.]*\s?%$/.test(value)) return amount > 0 && amount <= 100 ? percentKind(before, after) : "plain";
  return /^\d[\d,.]*(?:배|x)$/.test(value) && amount > 1 && MULTIPLE_AFTER.test(after) ? "multiple" : "plain";
}
