import { Group, Object3D } from "three";
import type { LaptopData } from "@/lib/home-laptop";
import { clamp, ease, mix, seg, type Pose } from "@/lib/laptop-timeline";
import { buildBase, buildBattery } from "./body";
import { buildBoard, moveCells } from "./board";
import { buildDeck } from "./deck";
import { buildHinge } from "./lid";
import type { Rest } from "../pace";
import { D, loadImage, PAINT, W, type Drawn } from "./kit";

export interface Sources { data: LaptopData; homeSrc: string; markSrc: string }

/** 벌어졌을 때 층마다의 높이: 덮개, 자판, 메인보드, 배터리, 바닥판 */
const GAP = [2.08, 1.02, -0.04, -1.05, -2] as const;
/** 층 사이가 벌어지는 배율 */
export const SPREAD = 0.74;
const OPEN_ANGLE = 1.92;

function anchor(parent: Object3D, x: number, y: number, z: number) {
  const point = new Object3D();
  point.position.set(x, y, z);
  parent.add(point);
  return point;
}

/** 층마다 만들고 쉰다(rest). 한 번에 만들면 그동안 화면이 멈춘다 */
export async function buildLaptop({ data, homeSrc, markSrc }: Sources, onChange: () => void, rest: Rest) {
  const mark = loadImage(markSrc, () => {
    // 층을 만드는 사이에 왔으면 아직 그리기 전이라 할 일이 없다
    marked.forEach((d) => d.refresh());
    onChange();
  });
  const marked: Drawn[] = [];
  const base = buildBase(data.maker, mark);
  await rest();
  const battery = buildBattery(data.records);
  await rest();
  const board = buildBoard(data.quiz);
  await rest();
  const deck = buildDeck(data.jobs.map((j) => j.key));
  await rest();
  const hinge = buildHinge(data.cards, homeSrc, mark, onChange);
  marked.push(base.label, hinge.badge);
  const root = new Group();
  root.add(base.group, battery.group, board.group, deck.group, hinge.group);
  /** 위에서 아래 순서. 시간표의 층 번호와 같다 */
  const layers = [hinge.group, deck.group, board.group, battery.group, base.group] as const;
  const anchors = [anchor(hinge.screen, W / 2, 0, D * 0.55), anchor(deck.group, W / 2, 0.03, 0.1), anchor(board.chip, 0.42, 0.05, 0), anchor(battery.group, 1.48, 0, 0.45), anchor(base.group, W / 2, 0, 0.3)];
  const drawings = [base, battery, board, deck, hinge].flatMap((part) => part.drawings);

  let [pack, isOpen] = [0, false];
  /** 벌어진 만큼 층을 띄운다. 닫혔을 때는 얇게 눌러 서로 뚫지 않게 한다 */
  function stack({ explode, lid }: Pose) {
    const g = SPREAD * explode;
    const thick = Math.min(1, explode * 4);
    base.group.position.y = GAP[4] * g;
    battery.group.position.y = 0.03 + GAP[3] * g;
    battery.group.scale.y = mix(0.35, 1, thick);
    board.group.position.y = 0.02 + GAP[2] * g;
    board.group.scale.y = mix(0.38, 1, thick);
    deck.group.position.y = 0.1 + GAP[1] * g;
    hinge.group.position.set(0, 0.145 + GAP[0] * g, -D / 2);
    hinge.group.rotation.x = -lid * OPEN_ANGLE;
  }
  /** 화면이 뒤집히는 동안 돌 자리(반지름 × |sin|)만큼 위아래를 먼저 벌려 덮개와 자판을 뚫지 않게 한다 */
  function turnScreen({ explode, flip, view }: Pose): number {
    hinge.flip.rotation.x = Math.PI * flip;
    const swing = (D / 2 - 0.015) * Math.abs(Math.sin(hinge.flip.rotation.x)) + 0.13 * Math.min(1, explode * 20);
    const up = Math.max(0, swing - 0.045 - (GAP[0] - GAP[1]) * SPREAD * explode);
    hinge.screen.position.y = up;
    hinge.shell.position.y = Math.max(0.62 * explode + view * 5.5, up + swing);
    return up + swing;
  }
  /** 다 본 층은 위로 빠지고, 아직 안 본 층은 아래에서 기다린다 */
  function sortLayers({ view, focus }: Pose) {
    layers.forEach((layer, i) => {
      const gone = ease(clamp(focus - i)) * view;
      layer.position.y += gone * 6.2 - view * clamp(i - focus) * 1.15;
      layer.position.z = (i === 0 ? -D / 2 : 0) - gone * 1.4;
    });
  }
  function openChip({ focus, view }: Pose): number {
    const dive = Math.max(0, 1 - Math.abs(focus - 2)) * view;
    const lift = ease(seg(dive, 0.55, 1));
    board.lid.position.set(lift * 0.25, 0.055 + lift * 1.5, -lift * 0.7);
    board.lid.rotation.x = -lift * 0.9;
    board.lid.visible = lift < 0.97;
    moveCells(board.cells, isOpen, lift > 0.02);
    return dive;
  }
  return {
    root, layers, anchors, chip: board.chip, keys: deck.keys, packs: battery.packs, drawings, images: [mark, hinge.home],
    /** 같은 자세면 언제나 같은 그림이다. 누른 것만 부드럽게 따라간다. clock 은 팬이 도는 시간(ms) */
    pose(p: Pose, t: number, clock: number) {
      stack(p);
      hinge.setHome(p.showsHome);
      // 닫혀 있는 동안에는 G 가 앞에서 바로 보이게 반 바퀴 돌아 있다
      hinge.logo.rotation.z = p.lid > 0.5 ? Math.PI : Math.PI * ease(seg(p.lid, 0.1, 0.5));
      const up = turnScreen(p);
      sortLayers(p);
      deck.keys.forEach((k) => k.settle());
      battery.packs.forEach((q, i) => {
        q.lift += ((i === pack ? 1 : 0) - q.lift) * 0.16;
        q.group.position.y = q.lift * 0.16 * p.explode;
        q.stripe.color.set(i === pack ? PAINT.hot : "#bdb6a5");
      });
      board.blades.rotation.y = t * 42 + clock * 0.0012;
      return { up, dive: openChip(p) };
    },
    setCard: hinge.setCard,
    setJob(i: number) { deck.keys.forEach((k, at) => k.press(at === i)); },
    setPack(i: number) { pack = i; },
    openChip() { isOpen = true; },
  };
}
export type Laptop = Awaited<ReturnType<typeof buildLaptop>>;
