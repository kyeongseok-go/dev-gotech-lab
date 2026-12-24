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
    if (parseFloat(getComputedStyle(el).fontSize) < minFont) problems.push(`글자가 작습니다: ${name}`);
    const top = safe ?? edge;
    if (box.left < edge || box.right > width - edge || box.top < top || box.bottom > height - top) problems.push(`글이 가장자리에 걸립니다: ${name}`);
    return { name, box };
  });
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
    const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
    if (across > 4 && down > 4) problems.push(`글이 서로 겹칩니다: ${a.name} / ${b.name}`);
  }));
  return problems;
}

/**
 * jobs: [{ name, file, html, width, height, safe }]. safe 는 정사각으로 잘려도 남아야 하는 위아래 여백(px).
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
        return { font: [...document.fonts].some((f) => f.family.includes("Pretendard") && f.status === "loaded"), images: [...document.images].every((i) => i.naturalWidth > 0) };
      });
      if (!ready.font) throw new Error("글꼴(Pretendard)을 받지 못했습니다. 인터넷 연결을 확인하고 다시 실행하세요.");
      if (!ready.images) problems.push(`${name}: 그림 파일을 읽지 못했습니다`);
      const found = await tab.evaluate(inspect, { sizes: TITLE_SIZES, minFont: MIN_FONT, edge: EDGE, safe });
      problems.push(...found.map((p) => `${name}: ${p}`));
      await tab.screenshot({ path: file, type: "jpeg", quality: QUALITY });
    }
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
  return problems;
}
