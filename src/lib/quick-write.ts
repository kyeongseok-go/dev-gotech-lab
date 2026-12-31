/**
 * Claude 빠른 쓰기(quick write)의 기본 단축키. 2026-12-31에 읽은 공식 도움말 기준.
 * https://support.claude.com/en/articles/18981055
 * 한/영·한자 키가 겹치는 자리는 마이크로소프트 한국어 입력기 문서 기준.
 * https://learn.microsoft.com/en-us/globalization/input/korean-ime
 */

export type KeyId = "shift" | "ctrl" | "alt" | "command" | "option";

export interface KeyCap {
  id: KeyId;
  name: string;
  /** 한국어 입력기가 이 키에 맡긴 일 */
  korean?: string;
}

export interface Computer {
  id: "windows" | "mac";
  name: string;
  /** 스페이스 바 오른쪽부터 차례로 */
  bottom: readonly KeyCap[];
}

const SHIFT: KeyCap = { id: "shift", name: "Shift" };

export const COMPUTERS: readonly Computer[] = [
  { id: "windows", name: "윈도우", bottom: [{ id: "alt", name: "Alt", korean: "한/영" }, { id: "ctrl", name: "Ctrl", korean: "한자" }] },
  { id: "mac", name: "맥", bottom: [{ id: "command", name: "Command" }, { id: "option", name: "Option" }] },
];

export interface Job {
  id: "dictate" | "speak" | "type";
  name: string;
  keys: Record<Computer["id"], readonly KeyId[]>;
  /** 누른 다음에 하는 일 */
  then: string;
  result: string;
}

export const JOBS: readonly Job[] = [
  {
    id: "dictate",
    name: "받아쓰기",
    keys: { windows: ["ctrl"], mac: ["command"] },
    then: "누른 채로 말해요. “3시에 만나요, 아니, 4시로 해요.”",
    result: "말이 글로 들어가요. 고쳐 말한 것을 다듬어 주는 “받아쓰기 정리”가 켜져 있으면 “4시에 만나요.”가 돼요.",
  },
  {
    id: "speak",
    name: "말로 부탁하기",
    keys: { windows: ["ctrl", "shift"], mac: ["command", "option"] },
    then: "누른 채로 부탁해요. “목요일 괜찮다고 답해 줘.”",
    result: "내 말이 그대로 들어가는 대신, Claude가 답장을 써 줘요.",
  },
  {
    id: "type",
    name: "글자로 부탁하기",
    keys: { windows: ["alt"], mac: ["option"] },
    then: "키를 잠깐 누르고 있다가 부탁을 적어요. 조용한 곳에서 쓰기 좋아요.",
    result: "말로 부탁할 때처럼 Claude가 글을 쓰거나 고쳐 줘요.",
  },
];

export const KEYS_NOTE = "공식 도움말에 적힌 기본값이고, 설정에서 바꿀 수 있어요. 리눅스는 윈도우와 같은 키를 써요. 키 자리는 알아보기 쉽게 줄여 그렸어요. 예문은 공식 글과 도움말의 영어 예문을 옮긴 것이에요.";

export function capsOf(computer: Computer): KeyCap[] {
  return [SHIFT, ...computer.bottom];
}

/** "오른쪽 Ctrl + 오른쪽 Shift" */
export function comboOf(job: Job, computer: Computer): string {
  const caps = capsOf(computer);
  return job.keys[computer.id].map((id) => `오른쪽 ${caps.find((cap) => cap.id === id)!.name}`).join(" + ");
}

/** 한국어 입력기와 겹치는 키가 있으면 알려 준다. 없으면 빈 글 */
export function clashOf(job: Job, computer: Computer): string {
  const shared = capsOf(computer).filter(({ id, korean }) => korean && job.keys[computer.id].includes(id));
  return shared.map(({ name, korean }) => `오른쪽 ${name} 키는 윈도우 한국어 입력기에서 ${korean} 키로도 쓰여요.`).join(" ");
}
