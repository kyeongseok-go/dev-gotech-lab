/** 카드 제목의 모델 이름("GPT-6.3")이 붙임표에서 두 줄로 갈라지지 않는다 */
import type { Page } from "@playwright/test";
import { cardViews } from "./support/site";
import { expect, test, gotoReady } from "./support/fixtures";

const NAME = "GPT-6.3";
const card = cardViews.find((c) => c.title.includes(NAME));

/** 화면의 제목마다 모델 이름이 몇 줄에 걸쳐 있는지 센다 */
const linesOf = (page: Page, selector: string) =>
  page.locator(selector).filter({ hasText: NAME }).evaluateAll(
    (nodes, name) =>
      nodes.map((node) => {
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const text = walker.currentNode as Text;
          const at = text.data.indexOf(name);
          if (at < 0) continue;
          const range = document.createRange();
          range.setStart(text, at);
          range.setEnd(text, at + name.length);
          return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        }
        return 0;
      }),
    NAME,
  );

for (const [where, path, selector] of [
  ["상세", `/card-news/${card?.id}`, "h1"],
  ["목록", "/card-news", ".cn-row-title, .cn-lead-title"],
] as const) {
  test(`${where}: 좁은 화면 어느 폭에서도 모델 이름이 한 줄에 있고 제목 글자는 그대로다`, async ({ page }) => {
    test.skip(!card, `${NAME} 카드가 없다`);
    await gotoReady(page, path);
    await expect(page.locator(selector).filter({ hasText: card!.title }).first()).toBeVisible();
    for (let width = 320; width <= 430; width += 10) {
      await page.setViewportSize({ width, height: 844 });
      const lines = await linesOf(page, selector);
      expect(lines.length).toBeGreaterThan(0);
      expect.soft(lines, `${width}px`).toEqual(lines.map(() => 1));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px 넘침`).toBeLessThanOrEqual(0);
    }
  });
}
