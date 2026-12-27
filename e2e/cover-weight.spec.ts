/**
 * 휴대폰 첫 화면의 대표 그림이 다시 무거워지지 않게 막는다.
 * 첫 화면에서 가장 큰 요소가 이 그림이라, 파일이 커지면 한글 글꼴과 회선을 나눠 쓰는 시간이 길어져 그림이 늦게 뜬다.
 * 초 단위 시간은 컴퓨터 형편에 따라 흔들리므로 받는 파일, 횟수, 우선순위, 용량처럼 늘 같은 값만 본다.
 */
import type { Browser } from "@playwright/test";
import { COVER_FULL_WIDTH, COVER_SMALL_WIDTHS, coverFile } from "../src/lib/post-cover";
import { expect, test } from "./support/fixtures";
import { blogs } from "./support/site";

const [PHONE_FILE_WIDTH] = COVER_SMALL_WIDTHS;
/** 3배 화면 휴대폰의 폭 */
const PHONE_SCALE = 3;
const PHONE_WIDTHS = [360, 390, 393, 402, 430, 440, 448];
/** 휴대폰에서 받는 파일의 상한. 지금 가장 큰 것이 114KB */
const PHONE_FILE_MAX_KB = 120;
/** 화면이 가진 점에 견준 그림의 점. 이보다 적으면 흐려 보일 수 있다 */
const MIN_SHARPNESS = 0.86;

const covered = blogs.filter((post) => post.cover);
const SCREENS = [
  { name: "글 목록의 맨 위 글", path: "/blog", selector: ".lead-post img", post: blogs[0] },
  { name: "글 머리", path: `/blog/${covered[0]?.slug}`, selector: ".post-cover img", post: covered[0] },
];
const FILE_WIDTHS = [COVER_FULL_WIDTH, ...COVER_SMALL_WIDTHS];

interface Screen { width: number; scale: number }

/** 화면을 열어 이 그림의 파일 가운데 무엇을 어떤 우선순위로 받았는지 본다 */
async function loadCover(browser: Browser, { path, selector, post }: (typeof SCREENS)[number], { width, scale }: Screen) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: scale });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const requests: { fileWidth: number; priority: string }[] = [];
    await cdp.send("Network.enable");
    cdp.on("Network.requestWillBeSent", ({ request }) => {
      const fileWidth = FILE_WIDTHS.find((w) => coverFile(post.cover!.src, w) === new URL(request.url).pathname);
      if (fileWidth) requests.push({ fileWidth, priority: request.initialPriority });
    });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const img = page.locator(selector);
    await expect(img).toBeVisible();
    return { requests, shownWidth: await img.evaluate((el) => el.clientWidth) };
  } finally {
    await context.close();
  }
}

for (const screen of SCREENS) {
  test(`${screen.name}: 휴대폰에서는 ${PHONE_FILE_WIDTH}px 파일 하나만 먼저 받는다`, async ({ browser }) => {
    test.skip(!screen.post?.cover, "대표 그림이 없는 글이다");
    for (const width of PHONE_WIDTHS) {
      const { requests, shownWidth } = await loadCover(browser, screen, { width, scale: PHONE_SCALE });
      expect(requests, `${width}px`).toEqual([{ fileWidth: PHONE_FILE_WIDTH, priority: "High" }]);
      expect(PHONE_FILE_WIDTH / (shownWidth * PHONE_SCALE), `${width}px 에서 그림이 흐리다`).toBeGreaterThanOrEqual(MIN_SHARPNESS);
    }
  });

  test(`${screen.name}: 넓은 화면에서는 보이는 크기에 모자라지 않은 파일을 받는다`, async ({ browser }) => {
    test.skip(!screen.post?.cover, "대표 그림이 없는 글이다");
    for (const size of [{ width: 768, scale: 2 }, { width: 1440, scale: 1 }, { width: 1440, scale: 2 }]) {
      const { requests, shownWidth } = await loadCover(browser, screen, size);
      expect(requests, `${size.width}px ${size.scale}배`).toHaveLength(1);
      expect(requests[0].fileWidth, `${size.width}px ${size.scale}배`).toBeGreaterThanOrEqual(Math.min(shownWidth * size.scale, COVER_FULL_WIDTH));
    }
  });
}

test(`휴대폰에서 받는 대표 그림은 모두 ${PHONE_FILE_MAX_KB}KB 이하다`, async ({ request }) => {
  expect(covered.length, "대표 그림이 있는 글을 찾지 못했다").toBeGreaterThan(0);
  for (const { slug, cover } of covered) {
    const response = await request.get(coverFile(cover!.src, PHONE_FILE_WIDTH));
    expect(response.headers()["content-type"], slug).toBe("image/webp");
    expect((await response.body()).length / 1024, slug).toBeLessThanOrEqual(PHONE_FILE_MAX_KB);
  }
});
