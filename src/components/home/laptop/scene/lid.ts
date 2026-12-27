import { Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry } from "three";
import type { LaptopCard } from "@/lib/home-laptop";
import { box, D, drawn, FONT, isReady, loadImage, metal, plate, seeded, W, writeLines, type Drawn } from "./kit";

/** 뚜껑 무늬에서 G 가 차지하는 크기(px) */
const MARK_H = 430;
const MARK_W = (MARK_H * 469) / 512;
const DOT = 11;

function endDot(c: CanvasRenderingContext2D, x: number, y: number) {
  c.stroke();
  c.beginPath();
  c.arc(x, y, DOT, 0, 7);
  c.fill();
}

/** G 둘레로 뻗는 회로 선. 다시 그려도 같은 무늬가 나오게 난수를 처음부터 뽑는다 */
function lidWires(c: CanvasRenderingContext2D, w: number, h: number) {
  const random = seeded(11);
  const [cx, cy] = [w / 2, h / 2];
  c.strokeStyle = c.fillStyle = "rgba(255,255,255,.62)";
  c.lineWidth = 5;
  c.lineJoin = "round";
  for (const side of [-1, 1]) for (let i = 0; i < 11; i++) {
    let [x, y] = [cx + side * (MARK_W / 2 + 26), cy - MARK_H / 2 + 22 + (i * (MARK_H - 44)) / 10];
    c.beginPath();
    c.moveTo(x, y);
    x += side * (30 + random() * 70);
    c.lineTo(x, y);
    const drop = (i - 5) * (16 + random() * 13);
    x += side * Math.abs(drop);
    y += drop;
    c.lineTo(x, y);
    x = Math.max(60, Math.min(w - 60, x + side * (40 + random() * 150)));
    c.lineTo(x, y);
    endDot(c, x, y);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    let [x, y] = [cx - MARK_W / 2 + 30 + (i * (MARK_W - 60)) / 6, cy + side * (MARK_H / 2 + 26)];
    c.beginPath();
    c.moveTo(x, y);
    y += side * (26 + random() * 36);
    c.lineTo(x, y);
    const shift = (i - 3) * (18 + random() * 10);
    x += shift;
    y += side * Math.abs(shift);
    c.lineTo(x, y);
    y = side > 0 ? Math.min(h - 50, y + random() * 50) : Math.max(50, y - random() * 50);
    c.lineTo(x, y);
    endDot(c, x, y);
  }
}

function buildShell(mark: HTMLImageElement) {
  const shell = new Group();
  const pattern = drawn(1536, 1048, (c, w, h) => {
    const wash = c.createLinearGradient(w * 0.1, 0, w * 0.9, h);
    wash.addColorStop(0, "#13b99c");
    wash.addColorStop(0.5, "#2467c9");
    wash.addColorStop(1, "#4b2bc4");
    c.fillStyle = wash;
    c.fillRect(0, 0, w, h);
    lidWires(c, w, h);
  });
  // 뚜껑의 G 는 노트북에 새긴 흰 무늬다. 모양만 로고에서 가져온다
  const badge = drawn(938, 1024, (c, w, h) => {
    if (!isReady(mark)) return;
    c.drawImage(mark, 0, 0, w, h);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#fffdf6";
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "source-over";
  });
  const glossy = new MeshPhysicalMaterial({ map: pattern.texture, roughness: 0.32, metalness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const cover = plate(W, 0.05, D, glossy, metal("#3b6fd6", 0.35, 0.6), 0.024, 4);
  cover.position.set(0, 0.03, D / 2);
  const logo = new Mesh(new PlaneGeometry(0.846, 0.924), new MeshStandardMaterial({
    map: badge.texture, transparent: true, roughness: 0.25, metalness: 0.1, emissive: "#fff6e0", emissiveMap: badge.texture, emissiveIntensity: 0.55,
  }));
  logo.rotation.x = -Math.PI / 2;
  logo.position.set(0, 0.0565, D / 2);
  shell.add(cover, logo);
  return { shell, logo, badge, drawings: [pattern, badge] };
}

const ART = 700;
function drawCard(c: CanvasRenderingContext2D, w: number, h: number, card: LaptopCard, art: HTMLImageElement | null, at: number, count: number) {
  c.fillStyle = "#F4F2EC";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#1b1a17";
  c.fillRect(0, 0, ART, h);
  if (isReady(art)) {
    // 그림 속 글자가 잘리지 않게 전부 넣고, 남는 위아래는 그림의 귀퉁이 색으로 잇는다
    c.drawImage(art, 0, 0, 1, 1, 0, 0, ART, h);
    const high = (ART * art.naturalHeight) / art.naturalWidth;
    c.drawImage(art, 0, (h - high) / 2, ART, high);
  }
  c.fillStyle = "#8a3414";
  c.font = `700 34px ${FONT}`;
  c.fillText(card.day, 760, 150);
  c.fillStyle = "#14130f";
  c.font = `850 70px ${FONT}`;
  const y = writeLines(c, card.title, 760, 246, 620, 88, 4);
  c.font = `550 36px ${FONT}`;
  c.fillStyle = "#3b3932";
  writeLines(c, card.point, 760, y + 14, 610, 56, Math.max(1, Math.floor((h - 150 - y) / 56)));
  for (let i = 0; i < count; i++) {
    c.fillStyle = i === at ? "#14130f" : "#c9c4b6";
    c.fillRect(760 + i * 76, h - 90, 60, 10);
  }
}

/** 덮개: 뒤판(무늬와 G)과 화면. 화면에는 홈페이지나 카드뉴스가 뜬다 */
export function buildHinge(cards: readonly LaptopCard[], homeSrc: string, mark: HTMLImageElement, onChange: () => void) {
  const group = new Group();
  const { shell, logo, badge, drawings } = buildShell(mark);
  const screen = new Group();
  const flip = new Group();
  flip.position.z = D / 2;
  const bezel = box(W - 0.03, 0.03, D - 0.03, metal("#0b0b0a", 0.4, 0.3), 0.014, 3);
  bezel.position.y = -0.01;
  let [showsHome, at] = [true, 0];
  const refresh = () => { picture.refresh(); onChange(); };
  // 늦게 온 그림이 지금 화면에 떠 있을 때만 다시 그린다
  const home = loadImage(homeSrc, () => { if (showsHome) refresh(); });
  const arts = cards.map((card, i) => (card.image ? loadImage(card.image, () => { if (!showsHome && at === i) refresh(); }) : null));
  const picture: Drawn = drawn(1440, 900, (c, w, h) => {
    if (!showsHome) return drawCard(c, w, h, cards[at], arts[at], at, cards.length);
    c.fillStyle = "#0F0F0D";
    c.fillRect(0, 0, w, h);
    if (isReady(home)) c.drawImage(home, 0, 0, w, h);
  });
  const glass = new Mesh(new PlaneGeometry(W - 0.16, ((W - 0.16) * 900) / 1440), new MeshBasicMaterial({ map: picture.texture, toneMapped: false }));
  glass.rotation.x = Math.PI / 2;
  glass.position.y = -0.0262;
  flip.add(bezel, glass);
  screen.add(flip);
  group.add(screen, shell);
  return {
    group, screen, shell, flip, logo, badge, home, drawings: [...drawings, picture],
    setCard(i: number) { if (i !== at) { at = i; if (!showsHome) refresh(); } },
    setHome(next: boolean) { if (next !== showsHome) { showsHome = next; refresh(); } },
  };
}
