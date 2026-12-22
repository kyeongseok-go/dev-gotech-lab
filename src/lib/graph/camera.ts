import type { Vec3 } from "./layout";

export interface Camera {
  yaw: number;
  pitch: number;
  zoom: number;
  /** 화면 가운데에 둘 점 */
  target: Vec3;
}

export interface Projected {
  x: number;
  y: number;
  /** 원근 배율. 1 = 기준 거리, 클수록 가깝다 */
  scale: number;
}

const EYE_DISTANCE = 3.2;
export const PITCH_LIMIT = 1.35;
export const ZOOM_MIN = 0.7;
export const ZOOM_MAX = 4;
export const HOME: Camera = { yaw: 0.5, pitch: 0.32, zoom: 1, target: [0, 0, 0] };
/** 처음 열 때 이 위치에서 HOME 으로 돌며 다가온다 */
export const ENTRANCE: Camera = { yaw: -1.1, pitch: 0.75, zoom: 0.55, target: [0, 0, 0] };

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 카메라가 보는 화면 좌표 계산 함수를 만든다(각도 삼각함수는 프레임당 한 번만) */
export function projector(cam: Camera, width: number, height: number): (p: Vec3) => Projected {
  const [cy, sy, cp, sp] = [Math.cos(cam.yaw), Math.sin(cam.yaw), Math.cos(cam.pitch), Math.sin(cam.pitch)];
  const unit = Math.min(width * 0.46, height * 0.44) * cam.zoom;
  return ([px, py, pz]) => {
    const [x, y, z] = [px - cam.target[0], py - cam.target[1], pz - cam.target[2]];
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    const y1 = y * cp - z1 * sp;
    const depth = y * sp + z1 * cp;
    const scale = EYE_DISTANCE / Math.max(EYE_DISTANCE - depth, 0.4);
    return { x: width / 2 + x1 * unit * scale, y: height / 2 + y1 * unit * scale, scale };
  };
}

/** 몇 바퀴를 돌았든 되감지 않도록, yaw 와 같은 방향이면서 current 에 가장 가까운 각도 */
export const nearestTurn = (yaw: number, current: number) => yaw + Math.round((current - yaw) / (2 * Math.PI)) * 2 * Math.PI;

/** a 에서 b 로 t 만큼 다가간 카메라 */
export function approach(a: Camera, b: Camera, t: number): Camera {
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    yaw: mix(a.yaw, b.yaw),
    pitch: mix(a.pitch, b.pitch),
    zoom: mix(a.zoom, b.zoom),
    target: [mix(a.target[0], b.target[0]), mix(a.target[1], b.target[1]), mix(a.target[2], b.target[2])],
  };
}

export function isSettled(a: Camera, b: Camera): boolean {
  const gap = [a.yaw - b.yaw, a.pitch - b.pitch, a.zoom - b.zoom, ...a.target.map((v, i) => v - b.target[i])];
  return gap.every((d) => Math.abs(d) < 0.001);
}
