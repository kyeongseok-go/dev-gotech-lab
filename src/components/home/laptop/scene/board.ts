import { BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { LaptopQuiz } from "@/lib/home-laptop";
import { box, D, drawn, FONT, fuse, metal, PAINT, plate, seeded, W, type Drawn } from "./kit";

/** 가로로 달리다 45도로 꺾이는 회로 선 */
function traces(c: CanvasRenderingContext2D, w: number, h: number, count: number, color: string, random: () => number) {
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = 3;
  c.lineJoin = "round";
  for (let i = 0; i < count; i++) {
    let [x, y] = [w * random(), h * random()];
    const side = random() < 0.5 ? -1 : 1;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 3; k++) {
      x += side * (40 + random() * w * 0.09);
      c.lineTo(x, y);
      const drop = (random() < 0.5 ? -1 : 1) * (16 + random() * h * 0.08);
      x += side * Math.abs(drop);
      y += drop;
      c.lineTo(x, y);
    }
    c.stroke();
    c.beginPath();
    c.arc(x, y, 7.8, 0, 7);
    c.fill();
  }
}

function buildFan(black: MeshStandardMaterial, silver: MeshStandardMaterial) {
  const fan = new Group();
  const ring = new Mesh(new TorusGeometry(0.36, 0.035, 12, 56), black);
  ring.rotation.x = Math.PI / 2;
  const blades = new Group();
  const shape = new BoxGeometry(0.25, 0.045, 0.012);
  const steel = metal("#2b2a27", 0.4, 0.5);
  for (let i = 0; i < 17; i++) {
    const arm = new Group();
    const blade = new Mesh(shape, steel);
    blade.position.x = 0.21;
    blade.rotation.y = 0.5;
    arm.rotation.y = (i / 17) * Math.PI * 2;
    arm.add(blade);
    blades.add(arm);
  }
  fuse(blades);
  fan.add(ring, new Mesh(new CylinderGeometry(0.1, 0.1, 0.06, 32), silver), blades);
  fan.position.set(-1.05, 0.06, -0.5);
  return { fan, blades };
}

/** 98칸 가운데 결과가 갈린 스킬이 놓이는 자리. 흩어져 보이게 미리 정했다 */
const SPOTS = [17, 38, 61, 86, 29, 73, 8, 52, 95, 44] as const;
const COLUMNS = 14;
const CELL_FLOOR = 0.027;
const CELL_LOOK = { color: "#5d5a52", roughness: 0.35, metalness: 0.3 } as const;
export interface Cell {
  kind: number;
  grown: number;
  /** 결과가 갈린 칸만 색이 바뀌어 재질을 따로 갖는다 */
  material: MeshStandardMaterial | null;
  grow(height: number): void;
}
export interface Cells { group: Group; list: Cell[] }

/** 칸 98개. 색이 바뀌는 몇 칸만 따로 두고, 나머지는 한 번에 그린다 */
function buildCells(quiz: LaptopQuiz): Cells {
  const group = new Group();
  const shape = new RoundedBoxGeometry(0.042, 1, 0.058, 1, 0.004);
  const isPlain = (i: number) => { const spot = SPOTS.indexOf(i as (typeof SPOTS)[number]); return spot < 0 || spot >= quiz.helped + quiz.harmed; };
  const plain = new InstancedMesh(shape, new MeshStandardMaterial(CELL_LOOK), Array.from({ length: quiz.total }, (_, i) => i).filter(isPlain).length);
  Object.assign(plain, { castShadow: true, frustumCulled: false });
  group.add(plain);
  const place = new Matrix4();
  let next = 0;
  const list = Array.from({ length: quiz.total }, (_, i): Cell => {
    const [x, z] = [((i % COLUMNS) - 6.5) * 0.0515, (Math.floor(i / COLUMNS) - 3) * 0.0695];
    if (isPlain(i)) {
      const at = next++;
      return { kind: 0, grown: 0, material: null, grow(height) {
        plain.setMatrixAt(at, place.makeScale(1, height, 1).setPosition(x, CELL_FLOOR + height / 2, z));
        plain.instanceMatrix.needsUpdate = true;
      } };
    }
    const material = new MeshStandardMaterial(CELL_LOOK);
    const mesh = new Mesh(shape, material);
    mesh.castShadow = true;
    group.add(mesh);
    const spot = SPOTS.indexOf(i as (typeof SPOTS)[number]);
    return { kind: spot < quiz.helped ? 1 : -1, grown: 0, material, grow(height) {
      mesh.scale.y = height;
      mesh.position.set(x, CELL_FLOOR + height / 2, z);
    } };
  });
  return { group, list };
}

function buildLid(silver: MeshStandardMaterial) {
  const lid = box(0.8, 0.045, 0.56, silver, 0.02, 4);
  const text = drawn(640, 448, (c, w, h) => {
    c.fillStyle = PAINT.silver;
    c.fillRect(0, 0, w, h);
    c.fillStyle = PAINT.ink;
    c.textAlign = "center";
    c.font = `800 118px ${FONT}`;
    c.fillText("GoTechy", w / 2, 240);
    c.font = `600 46px ${FONT}`;
    c.fillText("뚜껑을 열어 보세요", w / 2, 320);
  });
  const face = new Mesh(new PlaneGeometry(0.74, 0.5), new MeshStandardMaterial({ map: text.texture, roughness: 0.35, metalness: 0.6 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.0235;
  lid.add(face);
  return { lid, text };
}

/** 메인보드: 회로, 팬, 그리고 뚜껑을 열면 스킬 실험 결과가 솟는 칩 */
export function buildBoard(quiz: LaptopQuiz) {
  const group = new Group();
  const circuit = drawn(1536, 1048, (c, w, h) => {
    const random = seeded(7);
    c.fillStyle = "#0c3f3c";
    c.fillRect(0, 0, w, h);
    traces(c, w, h, 90, "#2f8f7c", random);
    traces(c, w, h, 26, PAINT.gold, random);
    c.fillStyle = PAINT.gold;
    for (let i = 0; i < 26; i++) c.fillRect(560 + i * 17, h - 26, 10, 22);
  });
  group.add(plate(W - 0.3, 0.035, D - 0.28, new MeshStandardMaterial({ map: circuit.texture, roughness: 0.5, metalness: 0.25 }), metal(PAINT.board, 0.6, 0.2), 0.012));
  const black = metal(PAINT.black, 0.42, 0.2);
  const silver = metal(PAINT.silver, 0.28, 0.9);
  const put = (mesh: Mesh, x: number, z: number, y = 0.05) => {
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  for (const [w, h, d, x, z] of [[0.42, 0.05, 0.3, 1.05, -0.62], [0.42, 0.05, 0.3, 1.05, -0.22], [0.26, 0.05, 0.26, 1.12, 0.25], [0.6, 0.04, 0.2, 1, 0.68]]) put(box(w, h, d, black, 0.01), x, z);
  const copper = metal("#b88d5e", 0.5, 0.2);
  for (let i = 0; i < 18; i++) put(box(0.07, 0.05, 0.045, i % 4 ? copper : silver, 0.008, 1), -0.83 + (i % 3) * 0.09, 0.35 + Math.floor(i / 3) * 0.09);
  const { fan, blades } = buildFan(black, silver);
  group.add(fan);
  put(box(1, 0.025, 0.11, metal("#d08a5a", 0.25, 0.95), 0.012), -0.42, -0.5, 0.075);

  const chip = new Group();
  chip.position.set(0.28, 0.035, -0.3);
  group.add(chip);
  chip.add(box(0.86, 0.03, 0.62, metal(PAINT.board, 0.5, 0.3), 0.01));
  const die = box(0.76, 0.014, 0.52, metal("#0F0F0D", 0.35, 0.5), 0.006);
  die.position.y = 0.02;
  const { lid, text } = buildLid(silver);
  const cells = buildCells(quiz);
  chip.add(die, lid, cells.group);
  fuse(group, [chip, blades]);
  const drawings: Drawn[] = [circuit, text];
  return { group, chip, lid, blades, cells, drawings };
}

const TONES = { flat: new Color("#5d5a52"), up: new Color("#19e3b8"), down: new Color("#ff4b33") };
/** 답을 고르면 도움이 된 스킬은 초록, 해로웠던 스킬은 빨강으로 솟는다 */
export function moveCells({ group, list }: Cells, isOpen: boolean, isShown: boolean) {
  group.visible = isShown;
  list.forEach((cell, i) => {
    cell.grown += ((isOpen ? 1 : 0) - cell.grown) * (0.06 + (i % 7) * 0.012);
    const height = 0.018 + cell.grown * (cell.kind ? 0.3 : 0.012);
    const { material, kind, grown } = cell;
    if (isShown) cell.grow(height);
    if (!material) return;
    material.color.copy(TONES.flat).lerp(kind > 0 ? TONES.up : TONES.down, grown);
    material.emissive.copy(material.color).multiplyScalar(grown * 0.45);
  });
}
