/** 쇼츠 두 편 비교 글의 반복 영상. 모두 완성본에서 4초씩 자르고 소리를 뺐다 */

export interface Clip {
  name: string;
  /** 확장자를 뺀 경로. 같은 이름의 .mp4(소리 없음)와 .webp(포스터)를 쓴다 */
  src: string;
  /** 화면을 볼 수 없는 사람에게 읽어 줄 장면 설명 */
  alt: string;
}

export interface ClipScene {
  title: string;
  clips: Clip[];
  note: string;
}

const DIR = "/images/blog/cinetic-vs-hyperframes";

const CLIP_SCENES = {
  color: {
    title: "낱말 하나로 색이 바뀌는 장면",
    clips: [
      { name: "Cinetic 편", src: `${DIR}/cinetic-color`, alt: "코드의 Cobalt를 지우고 Coral을 입력하자 파란 잉크가 녹아내리고 빨간 잉크가 화면을 채운다" },
      { name: "HyperFrames 편", src: `${DIR}/hyperframes-color`, alt: "로봇 손이 코드 판의 Cobalt를 건드려 글자가 튕겨 나가고, Coral이 박히자 아래 잉크와 배경이 빨갛게 바뀐다" },
    ],
    note: "두 편에 나오는 jump 잉크 그림은 Cinetic 저장소의 예제(MIT)예요. 그림을 둘러싼 배경, 글자, 전환은 이번에 새로 만들었어요. 소리를 빼고, 540×960에 1초 30장으로 줄여 넣었어요.",
  },
  code: {
    title: "영상이 코드로 이어지는 장면",
    clips: [
      { name: "Cinetic 편", src: `${DIR}/cinetic-code`, alt: "파랑과 빨강 두 그림이 작은 코드 글자로 흩어지고, 색을 정한 코드에서 여섯 가지 색 방울이 떨어진다" },
      { name: "HyperFrames 편", src: `${DIR}/hyperframes-code`, alt: "영상 재생 판이 뒤집혀 코드 판이 되고, 낱말이 Lagoon으로 바뀌며 화면이 초록색이 된 뒤 판이 깨진다" },
    ],
    note: "왼쪽은 그림을 실제 예제 코드의 글자로 흩었고, 오른쪽은 입체 판을 뒤집고 깨뜨렸어요. jump 그림은 여기서도 Cinetic 예제(MIT)예요.",
  },
} satisfies Record<string, ClipScene>;

/** MDX 의 속성은 타입 검사를 받지 않으므로 잘못 적은 이름을 빌드에서 알아볼 수 있게 막는다 */
export function clipScene(name: string): ClipScene {
  const scene = Object.entries(CLIP_SCENES).find(([key]) => key === name)?.[1];
  if (!scene) throw new Error(`ClipPair 에 없는 장면입니다: "${name}". 쓸 수 있는 이름: ${Object.keys(CLIP_SCENES).join(", ")}`);
  return scene;
}
