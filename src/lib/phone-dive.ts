/**
 * 휴대폰용 Skydive 계열 앱 세 가지. 2026-12-29 새벽(한국 시각)에 각 저장소의 README·문서·릴리스에서 읽은 내용이다.
 * 앱을 깔거나 돌려 본 결과가 아니다. 근거는 글의 "확인한 자료"에 있다.
 */

/** 화면이 닿는 곳: 폰 안, USB로 이은 내 컴퓨터, 바깥 회사 */
export type Reach = "phone" | "computer" | "outside";

export interface Brain {
  name: string;
  reach: Reach;
  /** 화면과 목소리를 누가 받는지 */
  sees: string;
  cost: string;
  /** 만든 사람이 적어 둔 조건이나 한계 */
  note: string;
}

export interface PhoneApp {
  name: string;
  phone: string;
  repo: string;
  license: string;
  /** 2026-12-29 04:10(한국 시각)에 본 별 수 */
  stars: number;
  needs: string;
  install: string;
  brains: Brain[];
}

export const CHECKED_ON = "2026년 12월 29일";

export const PHONE_APPS: PhoneApp[] = [
  {
    name: "모바일 다이브", phone: "아이폰용 Mobile Dive", repo: "PallavAg/mobile-dive", license: "Apache-2.0", stars: 442,
    needs: "iOS 27 이상, 개발자 모드, Wi-Fi",
    install: "TestFlight. 확인한 날에는 무료 자리가 차서 대기 명단을 받았고, 10달러 우선 초대가 따로 있었어요",
    brains: [
      { name: "ChatGPT", reach: "outside", sees: "OpenAI가 화면 전체와 목소리를 받아요. 화면에 뜬 알림도 함께 가요.", cost: "Skydive가 되는 ChatGPT 요금제의 한도를 써요.", note: "셋 중 가장 정확하고 빠르다고 적혀 있어요." },
      { name: "OpenRouter", reach: "outside", sees: "화면 사진은 고른 모델을 만든 회사로, 목소리는 음성 AI 회사 ElevenLabs로 가요. 모두 OpenRouter를 거쳐요.", cost: "쓴 만큼 내요.", note: "실험 기능이고, 한 단계에 1~3초라고 적혀 있어요." },
      { name: "아이폰 안의 모델", reach: "phone", sees: "화면과 목소리가 아이폰 밖으로 나가지 않는다고 적혀 있어요.", cost: "0원이에요.", note: "실험 기능이에요. 메모리 8GB 아이폰, 2.6GB 받기, 처음 준비에 10~40분. 긴 일과 긴 웹페이지에서는 길을 잃는다고 적혀 있어요." },
    ],
  },
  {
    name: "스카이폰", phone: "안드로이드용 Skyphone", repo: "qybaihe/skyphone", license: "MIT", stars: 1319,
    needs: "Android 11 이상, 접근성 서비스 켜기",
    install: "깃허브의 설치 파일(APK)",
    brains: [
      { name: "ChatGPT", reach: "outside", sees: "화면과 소리가 ChatGPT로 가요. 마이크를 꺼도 화면 공유는 이어져요.", cost: "유료 ChatGPT 요금제로 로그인해야 해요.", note: "다른 AI를 고르는 길은 설명서에 없어요. 확인 창이 없다고 적혀 있어요." },
    ],
  },
  {
    name: "프리다이브", phone: "안드로이드용 Freedive", repo: "LarryWg/freedive", license: "MIT", stars: 374,
    needs: "Android 12 이상, 접근성 서비스 켜기",
    install: "깃허브의 설치 파일(APK)",
    brains: [
      { name: "ChatGPT", reach: "outside", sees: "처음에는 내 부탁만 가요. 설정에서 켜야 화면의 글자와 버튼 이름이 OpenAI로 가요.", cost: "ChatGPT 요금제의 한도를 써요.", note: "어느 요금제까지 되는지는 문서에 '자격이 되는 계정'이라고만 적혀 있어요." },
      { name: "API 키", reach: "outside", sees: "키를 발급한 회사로 가요. OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek 가운데 골라요.", cost: "쓴 만큼 내요.", note: "화면 사진까지 보내는 것은 Android 14 이상에서 따로 켜야 해요." },
      { name: "Gemini Nano", reach: "phone", sees: "폰에 들어 있는 모델이 화면의 글자와 버튼 이름을 읽어요.", cost: "문서에 요금 이야기가 없어요.", note: "되는 폰이 따로 있어요. 0.5.0 시험 기록에는 끝까지 검증하지 못한 항목으로 적혀 있어요." },
      { name: "내 컴퓨터의 모델", reach: "computer", sees: "부탁과 화면의 글자가 USB로 이은 내 컴퓨터까지만 가요.", cost: "건당 요금이 없어요.", note: "USB 선, USB 디버깅, 컴퓨터에 띄운 AI 모델이 필요해요." },
    ],
  },
];

export const REACH_NAMES: Record<Reach, string> = { phone: "폰 안", computer: "내 컴퓨터", outside: "바깥 회사" };
export const REACH_ORDER: Reach[] = ["phone", "computer", "outside"];

export const ROUTE_COLUMNS = ["앱", "연결하는 AI", "화면이 가는 곳", "드는 돈"];
export const ROUTE_NOTE = `${CHECKED_ON}에 각 저장소의 설명서와 문서에서 읽은 내용이에요. 앱을 깔아서 확인한 것은 아니에요.`;

/** 표 한 줄: 앱, AI, 가는 곳, 돈 */
export function routeRows(apps: readonly PhoneApp[] = PHONE_APPS): string[][] {
  return apps.flatMap((app) => app.brains.map((brain) => [`${app.name}(${app.phone})`, brain.name, `${REACH_NAMES[brain.reach]}. ${brain.sees}`, brain.cost]));
}

/** 고른 앱과 AI를 한 문장으로 */
export function explainRoute(app: PhoneApp, brain: Brain): string {
  return `${app.name}에서 ${brain.name} 쪽을 고르면 내 화면은 ${REACH_NAMES[brain.reach]}까지 가요. ${brain.sees}`;
}

export interface Check {
  id: string;
  ask: string;
  why: string;
}

/** 깔기 전에 스스로 묻는 다섯 가지. 까닭은 모두 만든 사람이 적어 둔 문장에서 왔다 */
export const CHECKS: Check[] = [
  { id: "spare", ask: "은행 앱과 인증서가 없는 남는 폰인가요?", why: "스카이폰과 프리다이브 시험판은 남는 기기나 에뮬레이터에서 먼저 해 보라고 적었어요." },
  { id: "source", ask: "저장소 주인 이름까지 확인한 주소에서 받았나요?", why: "이름이 비슷한 저장소가 많고, 다른 앱의 제한을 풀었다고 소개하는 수정판도 올라와 있어요." },
  { id: "route", ask: "내 화면이 어느 회사로 가는지 알고 골랐나요?", why: "같은 앱이라도 연결하는 AI에 따라 화면을 받는 곳이 달라져요." },
  { id: "preview", ask: "알림 미리보기를 껐나요?", why: "모바일 다이브는 화면에 뜬 알림도 함께 전송된다고 적었어요." },
  { id: "stop", ask: "멈추는 법과 연결을 끊는 법을 알고 있나요?", why: "멈춰도 이미 넘어간 동작은 끝까지 갈 수 있다고 프리다이브 문서에 적혀 있어요." },
];

/** 확인표 결과 문장. done 은 챙긴 항목의 id */
export function preflight(done: readonly string[], checks: readonly Check[] = CHECKS): { left: number; isReady: boolean; text: string } {
  const missing = checks.filter(({ id }) => !done.includes(id));
  if (missing.length === 0) {
    return { left: 0, isReady: true, text: "다섯 가지를 다 챙겼어요. 그래도 비밀번호와 결제 화면을 열기 전에는 화면 공유부터 끄세요." };
  }
  return { left: missing.length, isReady: false, text: `${missing.length}가지가 남았어요. 먼저 볼 것: ${missing[0].ask}` };
}
