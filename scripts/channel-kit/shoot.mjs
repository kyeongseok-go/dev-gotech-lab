/** HTML 한 장을 JPEG 으로 찍는다. 글자가 작거나, 넘치거나, 근거 없이 들어간 글이 있으면 찍지 않고 까닭을 돌려준다. */
import { rmSync, writeFileSync, mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const QUALITY = 90;
const TITLE_SIZES = [112, 104, 96, 90, 84, 78, 72, 66, 60, 56];
/** 1080px 그림을 390px 휴대폰으로 볼 때 13px 쯤 되는 크기 */
const MIN_FONT = 36;
const EDGE = 36;

/** 브라우저 안에서 돈다. 제목 크기를 맞추고 문제를 모은다 */
function inspect({ sizes, minFont, edge, safe }) {
  const problems = [];
  const { innerWidth: width, innerHeight: height } = window;
  for (const title of document.querySelectorAll(".fit")) {
    const max = parseFloat(getComputedStyle(title).getPropertyValue("--max")) || Infinity;
    const fits = sizes.filter((px) => px <= max).find((px) => {
      title.style.fontSize = `${px}px`;
      return title.scrollWidth <= title.clientWidth;
    });
    if (!fits) problems.push(`제목이 들어가지 않습니다: ${title.textContent}`);
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent.trim();
    if (text && !walker.currentNode.parentElement.closest("[data-line],[data-prop]")) problems.push(`근거 표시가 없는 글입니다: ${text}`);
  }
  const boxes = [...document.querySelectorAll("[data-line]")].map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const box = range.getBoundingClientRect();
    const name = el.textContent.slice(0, 24);
    if (parseFloat(getComputedStyle(el).fontSize) < (Number(el.closest("[data-min]")?.dataset.min) || minFont)) problems.push(`글자가 작습니다: ${name}`);
    const isOuter = safe && el.closest("[data-outer]");
    if (isOuter && [safe, height - safe].some((cut) => box.top < cut && box.bottom > cut)) problems.push(`글이 정사각의 경계에서 잘립니다: ${name}`);
    const top = isOuter ? edge : safe ?? edge;
    if (box.left < edge || box.right > width - edge || box.top < top || box.bottom > height - top) problems.push(`글이 가장자리에 걸립니다: ${name}`);
    return { name, box };
  });
  for (const room of document.querySelectorAll("[data-room]")) if (room.scrollHeight > room.clientHeight + 1) problems.push("증거가 자리를 넘칩니다");
  for (const el of document.querySelectorAll("[data-character]")) {
    const at = el.getBoundingClientRect();
    for (const { name, box } of boxes) if (Math.min(at.right, box.right) > Math.max(at.left, box.left) && Math.min(at.bottom, box.bottom) > Math.max(at.top, box.top)) problems.push(`캐릭터가 글을 가립니다: ${name}`);
  }
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
    const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
    if (across > 4 && down > 4) problems.push(`글이 서로 겹칩니다: ${a.name} / ${b.name}`);
  }));
  return problems;
}

/** 글자 칸에서 색이 있는 화소가 이만큼이면 물든 글자로 본다. 크림색 활자의 바탕은 물든 것으로 치지 않는다. 이웃 글자에서 번진 한두 줄은 넘긴다 */
const TINT = { spread: 100, share: 0.04 };

/** 브라우저 안에서 돈다. 찍은 그림에서 글꼴이 물들인 글자를 찾아 marks 와 견준다 */
async function inspectMarks({ png, tint }) {
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  const isTinted = ({ left, top, width, height }) => {
    const { data } = pen.getImageData(Math.round(left), Math.round(top), Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) > tint.spread) count += 1;
    return count > (data.length / 4) * tint.share;
  };
  return [...document.querySelectorAll("[data-marks]")].flatMap((row) => {
    const marks = JSON.parse(row.dataset.marks);
    const node = row.querySelector("[data-line]").firstChild;
    const text = node.textContent;
    const line = node.parentElement.getBoundingClientRect();
    const spacing = parseFloat(getComputedStyle(node.parentElement).letterSpacing) || 0;
    const boxes = [...text].map((char, i) => {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const { left, top, right, bottom } = range.getBoundingClientRect();
      // 글자 사이를 벌린 자리와 줄 밖은 글자가 아니라 바탕이라 뺀다
      const at = { left, right: right - Math.max(0, spacing), top: Math.max(top, line.top), bottom: Math.min(bottom, line.bottom) };
      return { ...at, width: at.right - at.left, height: at.bottom - at.top };
    });
    if (boxes.some((box) => box.right > row.getBoundingClientRect().right)) return [`글꼴로 그린 줄이 판을 넘칩니다: ${text}`];
    const expected = new Set(marks.flatMap((mark) => [...mark].map((_, i) => text.indexOf(mark) + i)));
    const isWrong = [...text].some((char, i) => char.trim() && isTinted(boxes[i]) !== expected.has(i));
    if (!isWrong) return [];
    const seen = [...text].map((char, i) => (char.trim() && isTinted(boxes[i]) ? char : " ")).join("").trim().replace(/\s+/g, " ");
    return [`물든 글자가 적은 것과 다릅니다: ${text} (적은 것: ${marks.join(", ") || "없음"}, 그림: ${seen || "없음"})`];
  });
}

/**
 * jobs: [{ name, file, html, width, height, safe }]. safe 는 정사각으로 잘려도 남아야 하는 위아래 여백(px).
 * data-outer 안의 글(번호, 증거의 이름, 보내는 사람)은 그 여백에 두어도 되지만 경계에 걸쳐 반만 남으면 안 된다.
 * 브라우저 하나로 차례대로 찍는다.
 */
export async function shoot(jobs) {
  const work = mkdtempSync(path.join(os.tmpdir(), "channel-kit-"));
  const browser = await chromium.launch();
  const problems = [];
  try {
    const tab = await browser.newPage();
    for (const { name, file, html, width, height, safe } of jobs) {
      const source = path.join(work, "card.html");
      writeFileSync(source, html);
      await tab.setViewportSize({ width, height });
      await tab.goto(pathToFileURL(source).href, { waitUntil: "networkidle" });
      const ready = await tab.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
        return { broken: [...document.fonts].some((f) => f.status === "error"), marks: Boolean(document.querySelector("[data-marks]")), font: [...document.fonts].some((f) => f.family.includes("Pretendard") && f.status === "loaded"), images: [...document.images].every((i) => i.naturalWidth > 0) };
      });
      if (!ready.font) throw new Error("글꼴(Pretendard)을 받지 못했습니다. 인터넷 연결을 확인하고 다시 실행하세요.");
      if (ready.broken) problems.push(`${name}: 글꼴 파일을 읽지 못했습니다`);
      if (!ready.images) problems.push(`${name}: 그림 파일을 읽지 못했습니다`);
      const found = await tab.evaluate(inspect, { sizes: TITLE_SIZES, minFont: MIN_FONT, edge: EDGE, safe });
      const marked = ready.marks ? await tab.evaluate(inspectMarks, { png: (await tab.screenshot()).toString("base64"), tint: TINT }) : [];
      problems.push(...[...marked, ...found].map((p) => `${name}: ${p}`));
      await tab.screenshot({ path: file, type: "jpeg", quality: QUALITY });
    }
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
  return problems;
}
