import type { Vec3 } from "./layout";

/** 원판을 위에서 비스듬히 내려다보는 카메라 */
export interface ModelCamera {
  yaw: number;
  /** 0 = 정면(입면), π/2 = 바로 위(평면) */
  pitch: number;
  /** 원근 세기. 0 이면 제도의 평행 투영 */
  lens: number;
}

export interface Spot {
  x: number;
  y: number;
  /** 원근 배율 */
  s: number;
  /** 눈에 가까울수록 크다 */
  depth: number;
}

/** 원판 반지름 */
export const DISC = 1.16;
/** 가장 높은 기둥의 높이. 점이 늘어도 모형이 무대 밖으로 자라지 않는다 */
export const TALLEST = 1.16;
/** 구슬이 올라갈 수 있는 가장 높은 곳 */
export const CEILING = TALLEST + 0.06;
/** 가장 높은 곳에 있을 수 있는 거리. 여기서 멀어질수록 천장이 SLOPE 만큼 낮아진다 */
const PEAK_REACH = 0.34;
const SLOPE = 1;
/** 원판 가운데에서 r 만큼 떨어진 곳의 천장. 배치와 카메라가 함께 지켜 어느 각도에서도 잘리지 않는다 */
export const ceilingAt = (r: number) => CEILING - Math.max(0, r - PEAK_REACH) * SLOPE;
/** 원판 두께 */
export const THICK = 0.055;
/** 회전 중심 높이 */
const MID = 0.4;
/** 무대 가로 ÷ 세로. CSS(home-graph.css)의 aspect-ratio 와 같은 값 */
export const STAGE = { width: 1000, height: 840 } as const;

export const LENS = 0.18;

export type ViewName = "model" | "plan" | "front";
export const VIEWS: Record<ViewName, ModelCamera> = {
  model: { yaw: 0.42, pitch: 0.46, lens: LENS },
  plan: { yaw: 0, pitch: Math.PI / 2, lens: 0 },
  front: { yaw: 0, pitch: 0, lens: 0 },
};

/** 화면 좌표 계산 함수. 어느 각도에서도 모형이 무대 안에 들어오게 배율과 세로 자리를 맞춘다 */
export function modelProjector(cam: ModelCamera, width: number, height: number): (p: Vec3) => Spot {
  const [cy, sy, cp, sp] = [Math.cos(cam.yaw), Math.sin(cam.yaw), Math.cos(cam.pitch), Math.sin(cam.pitch)];
  const zoomAt = (depth: number) => 1 / (1 - depth * cam.lens);
  // 앞 가장자리(가장 아래), 뒤 가장자리와 가장 높은 기둥(가장 위)
  const below = (MID * cp + DISC * sp) * zoomAt(DISC * cp - MID * sp) + THICK * cp;
  const rise = (r: number, y: number) => ((y - MID) * cp + r * sp) * zoomAt((y - MID) * sp - r * cp);
  // 0.09 는 이름표가 붙을 여백
  const above = Math.max(rise(DISC, 0), rise(PEAK_REACH, CEILING) + 0.09, rise(1, ceilingAt(1)) + 0.09);
  const unit = Math.min((width * 0.485) / (DISC * (1 + 0.36 * cam.lens)), (height * 0.97) / (below + above));
  const centerY = (height - (below + above) * unit) / 2 + above * unit;
  return ([px, py, pz]) => {
    const x = px * cy + pz * sy;
    const z = pz * cy - px * sy;
    const up = py - MID;
    const depth = up * sp + z * cp;
    const s = zoomAt(depth);
    return { x: width / 2 + x * unit * s, y: centerY - (up * cp - z * sp) * unit * s, s, depth };
  };
}

/** 이 점이 맨 앞에 오는 회전각 */
export const yawToFront = ([x, , z]: Vec3) => Math.atan2(-x, z);
