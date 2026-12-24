/** Rattle 의 증명이 닿는 층과 닿지 않는 층. 인용은 고정한 커밋의 원문 그대로다. */
const SOURCE = "https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56";

export interface TrustLayer {
  name: string;
  /** 이 층이 무엇인지 한마디로 */
  what: string;
  isProved: boolean;
  body: string;
  quote: string;
  source: { label: string; href: string };
}

export const TRUST_LAYERS: readonly TrustLayer[] = [
  {
    name: "내가 읽는 소스",
    what: "Rattle로 쓴 코드와 계약",
    isProved: false,
    body: "소스를 MIR로 옮기는 앞단은 증명되지 않았어요. 일부 프로그램을 경고 없이 잘못 옮기고, 그렇게 바뀐 프로그램도 검증을 통과할 수 있어요.",
    quote: "The front end's correctness is best effort, and it silently miscompiles some programs",
    source: { label: "위협 모형", href: `${SOURCE}/rattle/docs/THREAT_MODEL.md#known-bugs-in-the-front-end` },
  },
  {
    name: "MIR",
    what: "컴파일러가 안에서 쓰는 중간 코드",
    isProved: true,
    body: "계약을 지키는지 증명하는 대상이 바로 이 코드예요. 뜻이 수학으로 정의되어 있어서 증명할 수 있어요. 그 정의가 맞는지는 믿어야 해요.",
    quote: "a function's contracts are lifted into proof obligations over its MIR",
    source: { label: "README", href: `${SOURCE}/README.md#overview` },
  },
  {
    name: "실행 파일",
    what: "모형 위에서 돌아갈 기계어",
    isProved: true,
    body: "MIR을 기계어로 바꾸는 뒷단이 원래 뜻을 지킨다는 증명이 있어요. 증명된 것은 뒷단의 소스예요. 내가 돌리는 컴파일러 실행 파일은 검증되지 않아서 믿어야 해요. C 같은 외부 코드를 부르면 이 증명은 적용되지 않아요. 스택이 넘쳐 멈추는 경우도 허용해요.",
    quote: "each backend has to prove that it preserves the original program's semantics",
    source: { label: "README", href: `${SOURCE}/README.md#overview` },
  },
  {
    name: "x86·Linux 모형",
    what: "프로세서와 운영체제를 수학으로 옮긴 것",
    isProved: false,
    body: "증명은 여기서 끝나요. 모형이 진짜 프로세서와 Linux에 맞는지는 시험으로만 확인했어요.",
    quote: "Our proofs end at a model of x86 and Linux, whose match with the real ones is tested, not proved.",
    source: { label: "README", href: `${SOURCE}/README.md#security-considerations` },
  },
  {
    name: "실제 기계",
    what: "내 서버의 프로세서와 커널",
    isProved: false,
    body: "프로세서와 커널에 버그가 없고, 디버거가 붙지 않고, 다른 프로세스가 메모리를 바꾸지 않는다고 가정해요. 실행 중에 이 가정을 확인하는 장치는 없어요.",
    quote: "Nothing checks these assumptions at run time, and a program can break some of them itself.",
    source: { label: "위협 모형", href: `${SOURCE}/rattle/docs/THREAT_MODEL.md#the-machine` },
  },
];

/** 위의 "증명됨"이 모두 기대는 받침 */
export const TRUST_BASE: TrustLayer = {
  name: "증명 검사기 AnTT",
  what: "위의 증명이 맞는지 판정하는 프로그램",
  isProved: false,
  body: "여기에 구멍이 있으면 위의 '증명됨'도 흔들려요. 평소 판정을 내리는 커널은 검증되지 않았고, 한 줄씩 다 읽은 사람도 없다고 해요.",
  quote: "Its kernel and elaborator are new, and no person has read the kernel line by line.",
  source: { label: "위협 모형", href: `${SOURCE}/rattle/docs/THREAT_MODEL.md#what-is-trusted` },
};
