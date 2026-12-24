/** 피클·뮤즈·버드 비교 글의 도판 자료. 2026-12-23에 확인한 문서와 보도, 글쓴이가 써 본 것만 담는다 */

export type Service = "pickle" | "muse" | "bird";
/** link 공식 연결 · browser 브라우저 대행 · call 전화 · half 중간에 막힘 · shut 막힘 · none 길 없음 · unknown 확인 못 함 */
export type Way = "link" | "browser" | "call" | "half" | "shut" | "none" | "unknown";
/** used 글쓴이가 써 봄 · company 회사 문서 · press 언론 보도 · unknown 확인 못 함 */
export type Proof = "used" | "company" | "press" | "unknown";

export const SERVICES: Record<Service, string> = { pickle: "피클", muse: "뮤즈", bird: "버드" };
export const SERVICE_ORDER: Service[] = ["pickle", "muse", "bird"];

export const WAY_NAMES: Record<Way, string> = {
  link: "공식 연결",
  browser: "브라우저 대행",
  call: "전화",
  half: "중간에 막힘",
  shut: "막힘",
  none: "길 없음",
  unknown: "확인 못 함",
};

export const PROOF_NAMES: Record<Proof, string> = { used: "써 봄", company: "회사 설명", press: "보도", unknown: "확인 못 함" };

export interface Route {
  way: Way;
  proofs: Proof[];
  text: string;
}

export interface Errand {
  name: string;
  routes: Record<Service, Route>;
  /** 먼저 시도해 볼 것과 그 이유 */
  first: string;
  why: string;
}

export const ERRANDS: Errand[] = [
  {
    name: "네이버에서 장소·상품 찾기",
    routes: {
      pickle: { way: "half", proofs: ["press"], text: "네이버 상품을 찾아 준 체험기가 있어요(ZDNet Korea). 네이버 로그인은 12월 2일부터 제한됐다고 해요." },
      muse: { way: "half", proofs: ["press"], text: "상품 검색과 빈자리 조회까지 되고, 로그인에서 막혔다고 해요(아시아경제)." },
      bird: { way: "link", proofs: ["used", "company"], text: "네이버 장소, 블로그, 쇼핑 검색에 장점이 있는 것 같았어요. 네이버가 자기 서비스를 직접 연결했어요." },
    },
    first: "버드",
    why: "네이버 안에서 끝나는 일이라면 네이버에 바로 연결된 쪽이 유리해요.",
  },
  {
    name: "요즘 뜨는 곳 찾기",
    routes: {
      pickle: { way: "browser", proofs: ["company"], text: "브라우저로 웹사이트를 열어 일해요. 인스타그램과 공식으로 연결되는지는 확인하지 못했어요." },
      muse: { way: "link", proofs: ["used", "company"], text: "인스타그램, 스레드, 페이스북과 연결돼 있어서 핫한 장소와 요즘 정보를 가져올 때 유용한 부분이 있는 것 같아요." },
      bird: { way: "link", proofs: ["company"], text: "네이버 플레이스와 지도에서 찾아요. 도움말의 연결 목록에는 네이버 서비스만 있어요." },
    },
    first: "뮤즈",
    why: "요즘 이야기가 올라오는 곳에 연결돼 있어요. 영업시간과 폐점 여부는 지도에서 한 번 더 확인하세요.",
  },
  {
    name: "전화가 필요한 예약",
    routes: {
      pickle: { way: "call", proofs: ["company", "press"], text: "회사 번호로 대신 전화해요. 통신사 고객센터와 4분쯤 통화했다는 체험기도 있어요(헤럴드경제)." },
      muse: { way: "none", proofs: ["company"], text: "도움말은 미국에 사는 사람만 쓸 수 있다고 안내해요." },
      bird: { way: "none", proofs: ["company", "press"], text: "맡길 수 있는 일에 전화가 없어요. 회사는 도입을 신중하게 검토한다고 해요(한국경제)." },
    },
    first: "피클",
    why: "셋 중 국내 전화를 대신 거는 것은 피클뿐이라고 보도됐어요. AI 전화를 받지 않는 곳도 있으니 통화 글을 꼭 읽어 보세요.",
  },
  {
    name: "데이트 코스 짜기",
    routes: {
      pickle: { way: "browser", proofs: ["used", "company"], text: "써 보니 셋이 비슷했어요. 도움말에는 브라우저로 사람처럼 웹사이트에서 일한다고 적혀 있어요." },
      muse: { way: "link", proofs: ["used", "press"], text: "써 보니 셋이 비슷했어요. 인스타그램 활동 기록을 바탕으로 식당을 추천했다는 체험기가 있어요(헤럴드경제)." },
      bird: { way: "link", proofs: ["used", "company"], text: "써 보니 셋이 비슷했어요. 도움말에는 네이버 예약의 신청, 변경, 취소까지 해 준다고 적혀 있어요." },
    },
    first: "이미 쓰고 있는 것",
    why: "결과가 비슷했으니 이 일 하나 때문에 새로 가입할 이유는 없어요.",
  },
  {
    name: "메일·일정 정리",
    routes: {
      pickle: { way: "link", proofs: ["company"], text: "Gmail과 캘린더를 공식으로 연결해요. 네이버 메일은 앱 비밀번호로 연결한다고 하는데, 지금도 되는지는 확인하지 못했어요." },
      muse: { way: "link", proofs: ["company", "press"], text: "메일과 캘린더를 연결하면 요약과 답장 초안을 맡길 수 있어요." },
      bird: { way: "link", proofs: ["company", "press"], text: "네이버 메일과 캘린더를 연결해요. Gmail은 브라우저에서 로그인하는 방식이었다고 해요(스마트비즈)." },
    },
    first: "내 메일이 있는 쪽",
    why: "네이버 메일이면 버드, Gmail이면 피클이나 뮤즈부터 보세요. 공식 연결은 브라우저에 로그인해 두지 않아도 되고, 설정에서 끊을 수 있어요.",
  },
  {
    name: "한국에서 좀 귀찮은 작업들",
    routes: {
      pickle: { way: "browser", proofs: ["used"], text: "귀찮은 작업을 대신해 줘서 편했어요. 다 닿지는 못해도 웬만한 것은 해결해 줘요." },
      muse: { way: "browser", proofs: ["company", "press"], text: "브라우저로 일해요. 쿠팡과 캐치테이블은 접속부터 막혔다고 해요(아시아경제)." },
      bird: { way: "browser", proofs: ["company", "press"], text: "네이버 밖의 사이트는 버드 브라우저로 들어가요. 라스베이거스의 한 식당은 버드와 피클 둘 다 예약할 수 있다고 보도됐어요(MTN)." },
    },
    first: "피클",
    why: "제가 써 보고 편했던 쪽이에요. 맡기려는 사이트가 막혀 있지 않은지부터 확인하세요.",
  },
];

export type Land = "naver" | "meta" | "mall" | "coupang" | "gmail" | "phone";

/** 그림 안의 자리. 위 두 땅은 네이버와 메타의 것이고, 아래 넷은 남의 땅이다 */
export const LANDS: Record<Land, { name: string; x: number; y: number }> = {
  naver: { name: "네이버", x: 64, y: 84 },
  meta: { name: "인스타그램", x: 296, y: 84 },
  mall: { name: "쇼핑몰", x: 48, y: 214 },
  coupang: { name: "쿠팡", x: 136, y: 214 },
  gmail: { name: "Gmail", x: 224, y: 214 },
  phone: { name: "전화 예약", x: 312, y: 214 },
};
export const LAND_ORDER = Object.keys(LANDS) as Land[];
/** 자기 땅이 없는 피클이 서 있는 곳 */
const RAFT = { x: 180, y: 84 };

export interface Reach {
  /** 자기 땅. 없으면 null */
  home: Land | null;
  summary: string;
  lands: Record<Land, Route>;
}

export const REACHES: Record<Service, Reach> = {
  pickle: {
    home: null,
    summary: "자기 땅이 없어서 어디든 건너가야 해요. 다리가 많은 대신 상대가 막으면 끊겨요.",
    lands: {
      naver: { way: "half", proofs: ["press"], text: "로그인이 제한됐다고 보도됐어요." },
      meta: { way: "unknown", proofs: ["unknown"], text: "공식 연결이 있는지 찾지 못했어요." },
      mall: { way: "browser", proofs: ["press"], text: "무신사 가격을 찾아 비교해 줬다는 체험기가 있어요." },
      coupang: { way: "shut", proofs: ["press"], text: "허락받지 않은 자동 접근을 12월 4일부터 제한했다고 해요." },
      gmail: { way: "link", proofs: ["company"], text: "계정을 공식으로 연결해요." },
      phone: { way: "call", proofs: ["company", "press"], text: "회사 번호로 대신 걸어요." },
    },
  },
  muse: {
    home: "meta",
    summary: "인스타그램, 페이스북, 스레드 위에 서 있어요. 국내 쇼핑몰은 제휴로 넓히고 있어요.",
    lands: {
      naver: { way: "half", proofs: ["press"], text: "검색과 조회까지 되고 로그인에서 막혔다고 해요." },
      meta: { way: "link", proofs: ["company"], text: "같은 계정 센터에 있으면 저절로 연결돼요." },
      mall: { way: "link", proofs: ["company", "press"], text: "제휴를 발표한 곳은 11번가, G마켓, 무신사·29CM, 올리브영 등이에요. 다른 몰은 접속을 막지 않은 일부만 됐다고 해요(아시아경제)." },
      coupang: { way: "shut", proofs: ["press"], text: "접속 자체가 막혔다고 해요." },
      gmail: { way: "link", proofs: ["company"], text: "커넥터로 연결해요." },
      phone: { way: "none", proofs: ["company"], text: "미국에 사는 사람만 쓸 수 있어요." },
    },
  },
  bird: {
    home: "naver",
    summary: "네이버 위에 서 있어요. 쇼핑, 플레이스, 예약, 지도, 메일, 캘린더, 네이버페이가 한 땅이에요.",
    lands: {
      naver: { way: "link", proofs: ["company"], text: "네이버가 자기 서비스를 직접 연결했어요." },
      meta: { way: "unknown", proofs: ["unknown"], text: "연결 목록에 없어요. 브라우저로 되는지는 찾지 못했어요." },
      mall: { way: "unknown", proofs: ["unknown"], text: "네이버 밖은 버드 브라우저로 들어간다고 하는데, 어느 쇼핑몰이 되는지는 찾지 못했어요." },
      coupang: { way: "unknown", proofs: ["unknown"], text: "되는지 막히는지 근거를 찾지 못했어요." },
      gmail: { way: "browser", proofs: ["press"], text: "브라우저에서 로그인하는 방식이었다고 해요." },
      phone: { way: "none", proofs: ["company"], text: "맡길 수 있는 일에 전화가 없어요." },
    },
  },
};

/** 어떻게든 닿는 땅의 이름들 */
export function reachedBy(service: Service): string[] {
  const { lands } = REACHES[service];
  return LAND_ORDER.filter((land) => ["link", "browser", "call"].includes(lands[land].way)).map((land) => LANDS[land].name);
}

/** 서비스가 서 있는 자리 */
export function standOf(service: Service): { x: number; y: number } {
  const { home } = REACHES[service];
  return home ? { x: LANDS[home].x, y: LANDS[home].y } : RAFT;
}

/** 땅 윗면은 자리에서 14 아래, 위쪽 넓은 땅의 두께는 26 */
export const SURFACE = 14;
export const THICKNESS = 26;

type Point = { x: number; y: number };

/** 다리의 두 끝. 같은 줄이면 땅에서 땅으로, 아랫줄이면 땅 밑에서 아래 땅 위로 놓는다 */
export function bridgeOf(service: Service, land: Land): [Point, Point] {
  const from = standOf(service);
  const { x, y } = LANDS[land];
  const hasLand = REACHES[service].home !== null;
  if (y === from.y) {
    const side = Math.sign(x - from.x);
    return [{ x: from.x + side * (hasLand ? 60 : 30), y: y + SURFACE }, { x: x - side * 58, y: y + SURFACE }];
  }
  return [{ x: from.x + (x - from.x) * 0.14, y: from.y + SURFACE + (hasLand ? THICKNESS + 3 : 10) }, { x, y: y - 2 }];
}

/** 두 자리를 잇는 선 위의 한 점. t 는 0(출발)~1(도착) */
export function between(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** go 그냥 함 · maybe 때에 따라 물음 · ask 꼭 물음 · you 내가 직접 */
export type Stop = "go" | "maybe" | "ask" | "you";
export const STOP_NAMES: Record<Stop, string> = { go: "그냥 해요", maybe: "때에 따라 물어요", ask: "먼저 물어요", you: "내 손을 거쳐요" };

export interface Stage {
  name: string;
  stops: Record<Service, { stop: Stop; text: string }>;
  note: string;
}

export const STAGES: Stage[] = [
  {
    name: "찾기",
    stops: {
      pickle: { stop: "go", text: "날짜나 인원처럼 꼭 필요한 조건이 빠졌을 때만 물어요." },
      muse: { stop: "maybe", text: "'일부 행동에 대해서만 묻기'라면 잘 모르는 사이트에 들어갈 때 물어요. '항상 묻기'로 바꿀 수도 있어요." },
      bird: { stop: "go", text: "분명하게 맡긴 일은 승인받은 것으로 보고, 조작마다 묻지 않아요." },
    },
    note: "찾기는 틀려도 다시 하면 돼요. 처음 맡기기 좋은 구간이에요.",
  },
  {
    name: "로그인",
    stops: {
      pickle: { stop: "maybe", text: "저장한 로그인은 알아서 채워요. 저장하지 않았다면 화면을 넘겨받아 직접 넣어요." },
      muse: { stop: "maybe", text: "저장소에 넣어 둔 로그인 정보를 써요. AI 모델은 비밀번호를 보지 않는다고 해요." },
      bird: { stop: "maybe", text: "처음에는 방법을 물어요. [보관하고 로그인]을 고르면 다음부터 묻지 않아요." },
    },
    note: "한 번 저장하면 다음부터는 멈추지 않아요. 저장할지 말지가 첫 번째 갈림길이에요.",
  },
  {
    name: "예약",
    stops: {
      pickle: { stop: "maybe", text: "조건을 카드로 보여 주고 물어요. 이미 정한 내용은 다시 묻지 않아요." },
      muse: { stop: "maybe", text: "보내거나 바꾸는 행동 전에 물어요. '항상 허용'을 누르면 그 연결 서비스에서 같은 종류의 행동은 다시 묻지 않아요." },
      bird: { stop: "ask", text: "예약을 확정하거나 바꾸거나 취소하기 전에 확인받아요. 약관 동의는 직접 해요." },
    },
    note: "예약은 돈이 안 나가도 노쇼 책임이 생겨요. 날짜와 인원을 카드에서 다시 읽으세요.",
  },
  {
    name: "결제",
    stops: {
      pickle: { stop: "maybe", text: "동의한 상품과 금액 안이면 다시 묻지 않아요. 금액이 늘거나 상품이 바뀌면 물어요. Link로 결제하면 결제마다 승인해요. 결제 비밀번호는 직접 넣었다는 체험기도 있어요(ZDNet Korea)." },
      muse: { stop: "ask", text: "구매를 끝내기 전에 항상 승인을 받는다고 해요. 결제는 화면을 넘겨받아 직접 했다는 체험기가 있어요(아시아경제)." },
      bird: { stop: "you", text: "확인 카드로 묻고, 결제수단 고르기와 결제 비밀번호 입력은 내가 직접 해요." },
    },
    note: "피클에게는 부탁한 말이 곧 승인이 될 수 있어요. 상품과 금액의 상한을 함께 적으세요.",
  },
];
