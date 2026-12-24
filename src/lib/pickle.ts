/** 피클 해설 글의 도판 자료. 공식 문서(2026-12-23 확인)에 적힌 동작만 담는다 */

export type Place = "phone" | "model" | "vault" | "browser" | "call" | "app";
export type Packet = "ask" | "card" | "order" | "secret" | "voice" | "note" | "result";

/** 그림(360×216) 안에서 각 장소의 중심 */
export const PLACES: Record<Place, { x: number; y: number }> = {
  phone: { x: 36, y: 104 },
  model: { x: 146, y: 70 },
  vault: { x: 146, y: 172 },
  browser: { x: 304, y: 39 },
  call: { x: 304, y: 105 },
  app: { x: 304, y: 171 },
};

export interface ErrandStep {
  from: Place;
  to: Place;
  packet: Packet;
  title: string;
  body: string;
}

export interface Errand {
  name: string;
  /** 말풍선에 두 줄로 들어갈 부탁 */
  ask: [string, string];
  steps: ErrandStep[];
}

export const ERRANDS: Errand[] = [
  {
    name: "웹에서 주문하기",
    ask: ["운동화", "주문해 줘"],
    steps: [
      { from: "phone", to: "model", packet: "ask", title: "내가 부탁해요", body: "평소 말하듯 채팅으로 보내요. 수량이나 날짜처럼 꼭 필요한 조건이 빠졌으면 피클이 되물어요." },
      { from: "model", to: "phone", packet: "card", title: "조건을 확인받아요", body: "무엇을 어떤 조건으로 할지 카드로 보여 주고 버튼으로 물어요. 승인하면 앱을 닫아도 일이 이어져요." },
      { from: "model", to: "browser", packet: "order", title: "원격 브라우저가 열려요", body: "내 휴대폰의 브라우저가 아니에요. 사용자마다 따로 주는 클라우드 브라우저라서, 휴대폰에 저장된 로그인은 쓰지 못해요." },
      { from: "model", to: "phone", packet: "card", title: "금액이 늘면 다시 물어요", body: "수수료가 붙어 동의한 금액보다 커지면 늘어난 만큼을 알려 주고 다시 물어요. 그대로면 묻지 않고 넘어가요." },
      { from: "vault", to: "browser", packet: "secret", title: "금고가 카드 번호를 꺼내요", body: "금고는 사용 기록부터 남기고, 필요한 값만 꺼내 입력란에 넣게 해요. AI 모델이 받는 결과에서는 그 값을 가려요." },
      { from: "model", to: "phone", packet: "result", title: "결과를 알려 줘요", body: "주문 기록과 확인 번호를 확인해서 알려 줘요. 제대로 됐는지 검토하는 책임은 약관상 나에게 있어요." },
    ],
  },
  {
    name: "식당에 전화하기",
    ask: ["자리 있는지", "물어봐 줘"],
    steps: [
      { from: "phone", to: "model", packet: "ask", title: "내가 부탁해요", body: "예약 페이지가 없는 식당처럼 웹으로 안 되는 곳에는 전화를 걸어요." },
      { from: "model", to: "phone", packet: "card", title: "조건을 확인받아요", body: "인원과 시간처럼 필요한 조건을 확인해요. 이 단계 없이 전화가 걸린 사례도 보도된 적이 있어요." },
      { from: "model", to: "call", packet: "order", title: "회사 번호로 걸어요", body: "내 번호가 아니라 피클 회사의 전화번호로 걸어요. 그래도 약관은 이 전화의 책임이 나에게 있다고 적었어요." },
      { from: "model", to: "call", packet: "voice", title: "AI라고 밝히고 말해요", body: "통화를 시작할 때 AI 비서라고 밝히도록 설계했다고 해요. 밝히지 않아 피클이 사과한 사례도 보도됐어요." },
      { from: "call", to: "model", packet: "note", title: "상대의 말이 글로 바뀌어요", body: "식당 직원의 말을 글로 바꿔 모델이 읽고 답해요. 소리는 보관하지 않고 글만 남긴다고 해요." },
      { from: "model", to: "phone", packet: "result", title: "결과와 통화 글이 와요", body: "결과는 채팅으로 오고, 오간 말은 앱의 '추가 대화'에 글로 남아요. 받지 않았거나 거절한 전화도 표시돼요." },
    ],
  },
  {
    name: "내 메일에서 찾기",
    ask: ["배송 메일", "찾아 줘"],
    steps: [
      { from: "phone", to: "model", packet: "ask", title: "내가 부탁해요", body: "메일을 미리 연결해 둔 경우예요. 새로 연결하면 피클은 챙길 일을 찾으려고 그 계정을 폭넓게 읽어요." },
      { from: "model", to: "vault", packet: "order", title: "모델이 금고에 부탁해요", body: "메일함을 여는 열쇠(토큰)는 금고에 있어요. 모델은 열쇠를 받지 않고 '메일을 찾아 달라'고 부탁만 해요." },
      { from: "vault", to: "app", packet: "secret", title: "금고가 메일함을 열어요", body: "먼저 사용 기록을 남겨요. 기록을 남기지 못하면 열지 않는다고 해요." },
      { from: "app", to: "vault", packet: "note", title: "메일이 돌아와요", body: "메일 서비스가 찾은 메일을 금고로 돌려줘요. 열쇠는 금고 밖으로 나오지 않아요." },
      { from: "vault", to: "model", packet: "note", title: "메일 내용은 모델이 읽어요", body: "가려지는 것은 열쇠뿐이에요. 메일 본문은 피클 서버와 AI 회사가 처리해요. 읽어야 답을 만들 수 있으니까요." },
      { from: "model", to: "phone", packet: "result", title: "찾은 것을 알려 줘요", body: "읽은 내용은 대화와 기억에 남을 수 있어요. 나중에 연결을 끊어도 이미 남은 내용은 그대로예요." },
    ],
  },
];

/** 비밀번호·카드 번호·토큰이 움직이는 단계 */
export function secretStepsOf({ steps }: Errand): ErrandStep[] {
  return steps.filter(({ packet }) => packet === "secret");
}

export const isSameLink = (a: readonly [Place, Place], b: readonly [Place, Place]) =>
  (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

/** 부탁 하나가 지나는 길. 오가는 방향이 달라도 한 번만 센다 */
export function linksOf({ steps }: Errand): [Place, Place][] {
  return steps
    .map(({ from, to }): [Place, Place] => [from, to])
    .filter((link, i, all) => all.findIndex((other) => isSameLink(link, other)) === i);
}

/** 두 장소를 잇는 선 위의 한 점. t 는 0(출발)~1(도착) */
export function pointOn(from: Place, to: Place, t: number): { x: number; y: number } {
  const [a, b] = [PLACES[from], PLACES[to]];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** open 보임 · half 장담 못 함 · shut 가림 · unknown 문서에서 못 찾음 */
export type Sight = "open" | "half" | "shut" | "unknown";
export type Viewer = "model" | "company" | "me";

export interface SightItem {
  name: string;
  views: Record<Viewer, { sight: Sight; why: string }>;
}

export const SIGHTS: SightItem[] = [
  {
    name: "비밀번호·카드 번호",
    views: {
      model: { sight: "shut", why: "입력했다는 사실만 알고, 값은 가려진 채로 받아요." },
      company: { sight: "half", why: "직원용 화면에는 안 나와요. 하지만 입력하는 순간에는 외부 업체 Kernel의 클라우드 브라우저를 지나가요. 회사가 볼 수 없다는 것은 증명하지 못했다고 적었어요." },
      me: { sight: "open", why: "내가 넣은 값이에요. 삭제할 수 있어요." },
    },
  },
  {
    name: "대화와 기억",
    views: {
      model: { sight: "open", why: "답에 필요한 만큼 AI 회사로 보내요." },
      company: { sight: "open", why: "권한을 받은 직원이 볼 수 있고, 볼 때마다 기록이 남아요." },
      me: { sight: "open", why: "기억은 앱에서 읽고 고치고 지울 수 있어요." },
    },
  },
  {
    name: "연결한 메일 본문",
    views: {
      model: { sight: "open", why: "메일을 읽어야 답을 만들 수 있어요." },
      company: { sight: "open", why: "피클 서버로 가져온 뒤에는 대화나 기억과 똑같이 다뤄요." },
      me: { sight: "open", why: "원래 내 메일이에요." },
    },
  },
  {
    name: "대신 건 전화의 말",
    views: {
      model: { sight: "open", why: "글로 바뀐 상대의 말을 읽고 답해요." },
      company: { sight: "open", why: "글 기록을 보관해요. 소리는 보관하지 않는다고 해요. 통화 중 음성은 회선 업체도 거쳐요." },
      me: { sight: "open", why: "'추가 대화'에서 글로 읽어요." },
    },
  },
  {
    name: "카드 끝 네 자리",
    views: {
      model: { sight: "open", why: "유효기간, 명의자, 우편번호도 읽을 수 있어요. 결제 화면에 넣어야 해서예요." },
      company: { sight: "unknown", why: "카드 번호를 가린다고만 적혀 있어요. 끝 네 자리까지 가리는지는 찾지 못했어요." },
      me: { sight: "open", why: "내가 저장한 카드예요." },
    },
  },
  {
    name: "카드·계정 사용 기록",
    views: {
      model: { sight: "shut", why: "모델이 아니라 금고가 남기고, 내 휴대폰의 열쇠로만 열려요." },
      company: { sight: "shut", why: "1년 동안 지우거나 고칠 수 없고, 내용도 읽지 못한다고 해요." },
      me: { sight: "open", why: "언제 무엇에 썼는지 앱에서 볼 수 있어요." },
    },
  },
];

/** 결제 직전에 다시 묻는가. extra 는 동의한 금액보다 늘어난 만큼 */
export function consentOf(agreed: number, now: number, isChanged: boolean): { asks: boolean; extra: number } {
  const extra = Math.max(0, now - agreed);
  return { asks: extra > 0 || isChanged, extra };
}
