import { Group, MeshStandardMaterial, type Mesh } from "three";
import { box, D, drawn, FONT, fuse, metal, PAINT, plate, W, type Drawn } from "./kit";

const KEYS_WIDTH = W - 0.52;
/** 둘째 줄부터 아래로, 자판마다의 상대 폭 */
const ROWS = [
  Array<number>(14).fill(1),
  [1.5, ...Array<number>(11).fill(1), 1.5],
  [2, ...Array<number>(10).fill(1), 2],
  [1, 1, 1.25, 1.25, 5, 1.25, 1.25, 1, 1],
] as const;

export interface JobKey { mesh: Mesh; press(isOn: boolean): void; settle(): void }

function jobKey(name: string, index: number, count: number, drawings: Drawn[]): JobKey {
  const width = KEYS_WIDTH / count;
  const face = (isOn: boolean) => drawn(320, 208, (c, w, h) => {
    c.fillStyle = isOn ? PAINT.hot : PAINT.cream;
    c.fillRect(0, 0, w, h);
    c.fillStyle = PAINT.ink;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `800 ${name.length > 3 ? 74 : 92}px ${FONT}`;
    c.fillText(name, w / 2, h / 2 + 4);
  });
  const [off, on] = [face(false), face(true)];
  drawings.push(off, on);
  const top = new MeshStandardMaterial({ map: off.texture, roughness: 0.55 });
  const side = metal("#cfc9ba", 0.6, 0.05);
  const mesh = plate(width - 0.028, 0.06, 0.225, top, side, 0.018, 3);
  mesh.position.set(-KEYS_WIDTH / 2 + width * (index + 0.5), 0.055, -0.79);
  let [goal, depth] = [0, 0];
  return {
    mesh,
    press(isOn) {
      goal = isOn ? 1 : 0;
      top.map = isOn ? on.texture : off.texture;
      side.color.set(isOn ? "#b9441a" : "#cfc9ba");
    },
    settle() {
      depth += (goal - depth) * 0.16;
      mesh.position.y = 0.055 - depth * 0.016;
    },
  };
}

/** 자판: 맨 윗줄 여덟 개에는 하려는 일이 적혀 있고 눌린다 */
export function buildDeck(jobNames: readonly string[]) {
  const group = new Group();
  const drawings: Drawn[] = [];
  group.add(box(W, 0.05, D, metal("#4b4943", 0.42, 0.7), 0.024, 4));
  const well = box(W - 0.42, 0.008, 1.04, metal("#141412", 0.7, 0.3), 0.004, 1);
  well.position.set(0, 0.026, -0.34);
  const pad = box(1.05, 0.008, 0.66, metal("#403f3a", 0.3, 0.7), 0.004, 2);
  pad.position.set(0, 0.026, 0.66);
  group.add(well, pad);
  const [dark, hot] = [metal("#22211e", 0.8, 0.05), metal(PAINT.hot, 0.45, 0.05)];
  ROWS.forEach((widths, r) => {
    const total = widths.reduce((a, b) => a + b, 0);
    let x = -KEYS_WIDTH / 2;
    widths.forEach((share, i) => {
      const w = (share * KEYS_WIDTH) / total;
      const isEnter = r === 1 && i === widths.length - 1;
      const key = box(w - 0.026, 0.05, 0.178, isEnter ? hot : dark, 0.018, 2);
      key.position.set(x + w / 2, 0.05, -0.55 + r * 0.21);
      group.add(key);
      x += w;
    });
  });
  fuse(group);
  const keys = jobNames.map((name, i) => jobKey(name, i, jobNames.length, drawings));
  group.add(...keys.map((k) => k.mesh));
  return { group, keys, drawings };
}
