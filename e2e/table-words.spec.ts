import { expect, test, type Page } from "@playwright/test";

// 좁은 화면에서 글 속 표의 짧은 낱말이 글자 중간에서 끊기지 않는지 본다("Agents"가 "Age / nts"로 끊기던 일).
// 자리가 모자라면 낱말을 자르지 않고 표만 옆으로 밀린다. 쪽 전체는 밀리지 않는다.
const SLUGS = [
  "my-ai-dev-environment",
  "logo-debugging-rabbit-hole",
  "building-with-claude-day0-day1",
  "uv-content-addressed-cache-explained",
  "skydive-computer-use-explained",
];
const WIDTHS = [320, 390];
/** 한 줄 안에서도 글꼴에 따라 몇 픽셀은 어긋난다. 이보다 크면 다음 줄로 넘어간 것이다 */
const SAME_LINE_PX = 6;

const brokenWords = (page: Page) =>
  page.evaluate((sameLine) => {
    const cells = [...document.querySelectorAll<HTMLElement>(".lab-prose :is(th, td)")].filter((cell) => cell.offsetParent);
    const textNodes = (cell: HTMLElement) => {
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      const next = (): Text[] => {
        const node = walker.nextNode() as Text | null;
        return node ? [node, ...next()] : [];
      };
      return next();
    };
    const isBroken = (node: Text, start: number, end: number) => {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      const tops = [...range.getClientRects()].map((rect) => rect.top);
      return tops.length > 1 && Math.max(...tops) - Math.min(...tops) > sameLine;
    };
    const words = cells.flatMap(textNodes).flatMap((node) =>
      [...node.data.matchAll(/[A-Za-z0-9]+/g)].map((match) => ({ word: match[0], broken: isBroken(node, match.index, match.index + match[0].length) })),
    );
    return { count: words.length, broken: words.filter((w) => w.broken).map((w) => w.word) };
  }, SAME_LINE_PX);

for (const slug of SLUGS) {
  for (const width of WIDTHS) {
    test(`${slug}: ${width}px에서 표 속 낱말이 끊기지 않는다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/blog/${slug}`);

      const result = await brokenWords(page);

      expect(result.count, "표에서 낱말을 찾았다").toBeGreaterThan(0);
      expect(result.broken).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), "쪽은 옆으로 밀리지 않는다").toBeLessThanOrEqual(0);
    });
  }
}

test("옆으로 밀리는 표는 키보드로도 밀 수 있다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/blog/logo-debugging-rabbit-hole");
  const table = page.locator(".lab-prose").getByRole("group", { name: "표", exact: true }).last();
  expect(await table.evaluate((el) => el.scrollWidth - el.clientWidth), "이 폭에서는 표가 밀린다").toBeGreaterThan(1);

  await table.focus();
  await expect(table).toBeFocused();
  await page.keyboard.press("ArrowRight");

  await expect.poll(() => table.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});
