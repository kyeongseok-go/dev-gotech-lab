/** 분야 이름표. 자료 파일(content/ai-map/<id>.json)이 있는 분야만 화면에 나온다. 순서는 하려는 일의 흐름이고 순위가 아니다 */
export interface FieldName {
  id: string;
  name: string;
  /** "무엇을 하려고 하나요?"에 대한 답 */
  intent: string;
}

export const FIELDS: readonly FieldName[] = [
  { id: "coding", name: "코딩 에이전트", intent: "코드 짜고 고치기" },
  { id: "skills", name: "깃허브 스킬", intent: "에이전트에 스킬 붙이기" },
  { id: "assistant", name: "개인 비서 에이전트", intent: "잔일 맡기기" },
  { id: "computer", name: "컴퓨터·브라우저 조작", intent: "화면 대신 누르기" },
  { id: "automation", name: "업무 자동화", intent: "반복 업무 줄이기" },
  { id: "design", name: "디자인·앱 제작", intent: "화면과 앱 만들기" },
  { id: "image", name: "이미지 생성·편집", intent: "이미지 만들기" },
  { id: "video", name: "영상·광고 제작", intent: "영상 만들기" },
  { id: "audio", name: "음성·음악", intent: "목소리와 음악 만들기" },
  { id: "model", name: "대형 언어 모델", intent: "언어 모델 고르기" },
  { id: "local", name: "로컬 실행·오픈 웨이트", intent: "내 컴퓨터에서 돌리기" },
  { id: "knowledge", name: "검색·RAG·기억", intent: "내 자료로 답하게 하기" },
  { id: "framework", name: "에이전트 제작·연결", intent: "에이전트 직접 만들기" },
  { id: "benchmark", name: "벤치마크·평가", intent: "성능 견주어 보기" },
  // 맞는 AI 분야가 없는 일반 도구를 모은다. 고르는 칸에서도 마지막이다
  { id: "useful", name: "AI 아닌 유용한 도구", intent: "작업 환경 갖추기" },
];
