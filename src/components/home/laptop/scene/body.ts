import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";
import type { LaptopMaker, LaptopRecord } from "@/lib/home-laptop";
import { box, D, drawn, FONT, fuse, isReady, metal, PAINT, plate, W, type Drawn } from "./kit";

const NAME_ROWS = [352, 466, 580] as const;

function nameplate(maker: LaptopMaker, mark: HTMLImageElement): Drawn {
  return drawn(1400, 760, (c, w, h) => {
    c.fillStyle = "#1b1a17";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#8d887a";
    c.lineWidth = 4;
    c.strokeRect(26, 26, w - 52, h - 52);
    c.fillStyle = PAINT.paper;
    c.font = `850 150px ${FONT}`;
    c.fillText("고텍이", 80, 214);
    c.font = `600 50px ${FONT}`;
    c.fillStyle = "#bdb7a7";
    c.fillText("GoTechy · 고경석", 84, 292);
    c.strokeStyle = "#4b483f";
    c.lineWidth = 3;
    const facts = [["다룬 것", `문서 엔진 ${maker.engine}`], ["지금", "AI 응용 풀스택"], ["만든 곳", "서울"]];
    NAME_ROWS.forEach((y, i) => {
      c.beginPath();
      c.moveTo(80, y);
      c.lineTo(w - 80, y);
      c.stroke();
      c.font = `600 46px ${FONT}`;
      c.fillStyle = "#a09a8a";
      c.fillText(facts[i][0], 84, y + 74);
      c.font = `700 54px ${FONT}`;
      c.fillStyle = PAINT.paper;
      c.fillText(facts[i][1], 360, y + 74);
    });
    if (isReady(mark)) c.drawImage(mark, w - 286, 80, 206, (206 * mark.naturalHeight) / mark.naturalWidth);
  });
}

/** 바닥판: 고무 발, 바람 구멍, 만든 사람 명판 */
export function buildBase(maker: LaptopMaker, mark: HTMLImageElement) {
  const group = new Group();
  group.add(box(W, 0.15, D, metal("#53514a", 0.42, 0.7), 0.05, 5));
  const [rubber, hole, steel] = [metal("#111", 0.9, 0), metal("#0b0b0a", 0.8, 0.2), metal("#b9b4a6", 0.3, 0.9)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const foot = new Mesh(new CylinderGeometry(0.09, 0.09, 0.03, 24), rubber);
    foot.position.set(x * 1.4, -0.085, z * 0.9);
    group.add(foot);
  }
  const rib = box(W - 0.24, 0.02, D - 0.24, metal("#24231f", 0.6, 0.5), 0.01);
  rib.position.y = 0.07;
  group.add(rib);
  for (let i = 0; i < 9; i++) {
    const vent = box(0.035, 0.012, 0.55, hole, 0.005, 1);
    vent.position.set(-0.4 + i * 0.1, 0.082, -0.75);
    group.add(vent);
  }
  const label = nameplate(maker, mark);
  const board = plate(2.3, 0.02, 1.25, new MeshStandardMaterial({ map: label.texture, roughness: 0.5, metalness: 0.3 }), metal("#0f0e0c"), 0.008);
  board.position.set(0, 0.09, 0.2);
  group.add(board);
  for (const x of [-1.08, 1.08]) for (const z of [-0.36, 0.76]) {
    const screw = new Mesh(new CylinderGeometry(0.028, 0.028, 0.02, 20), steel);
    screw.position.set(x, 0.1, z);
    group.add(screw);
  }
  fuse(group);
  return { group, drawings: [label], label };
}

/** 칸마다 가운데 자리와 폭 */
const PACKS = [[-1.02, 0.92], [0, 1], [1.02, 0.92]] as const;
export interface Pack { group: Group; stripe: MeshStandardMaterial; lift: number }

/** 배터리 세 칸: 칸마다 막혔던 기록 하나 */
export function buildBattery(records: readonly LaptopRecord[]) {
  const group = new Group();
  const cream = metal(PAINT.cream, 0.55, 0.05);
  const drawings: Drawn[] = [];
  const packs = records.slice(0, PACKS.length).map(({ big, small }, i): Pack => {
    const [x, w] = PACKS[i];
    const pack = new Group();
    pack.position.set(x, 0, 0.12);
    pack.add(box(w, 0.1, 1.5, cream, 0.04, 4));
    const stripe = metal(PAINT.hot, 0.5, 0.05);
    const band = box(w - 0.12, 0.008, 0.13, stripe, 0.003, 1);
    band.position.set(0, 0.052, 0.6);
    pack.add(band);
    const text = drawn(512, 768, (c, tw, th) => {
      c.fillStyle = PAINT.ink;
      c.textAlign = "center";
      c.font = `850 ${big.length > 3 ? 150 : 178}px ${FONT}`;
      c.fillText(big, tw / 2, th * 0.44);
      c.font = `650 46px ${FONT}`;
      small.forEach((line, k) => c.fillText(line, tw / 2, th * 0.58 + k * 60));
    });
    drawings.push(text);
    const face = new Mesh(new PlaneGeometry(w - 0.1, (w - 0.1) * 1.5), new MeshStandardMaterial({ map: text.texture, transparent: true, roughness: 0.6 }));
    face.rotation.x = -Math.PI / 2;
    face.position.set(0, 0.0515, -0.1);
    pack.add(face);
    group.add(pack);
    return { group: pack, stripe, lift: 0 };
  });
  const plug = box(0.3, 0.05, 0.12, metal("#111", 0.6, 0.1), 0.01);
  plug.position.set(0, 0.01, -0.8);
  group.add(plug);
  return { group, packs, drawings };
}
