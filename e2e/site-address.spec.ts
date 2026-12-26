/** 사이트 주소 옮기기 — 옛 주소와 www 는 새 주소의 같은 쪽으로 가고, RSS 를 구독한 사람에게 옛 글이 새 글로 다시 뜨지 않는다 */
import http from "node:http";
import { OLD_HOSTS, oldHostRedirects, SITE_URL } from "../src/lib/constants";
import { expect, test } from "./support/fixtures";
import { blogs, cardViews, PRODUCTION_ORIGIN } from "./support/site";

/** 옮기기 전 RSS 에 실렸던 고유 번호의 앞부분. 바꾸면 모든 글이 새 글로 다시 뜬다 */
const FEED_ID_ORIGIN = "https://dev-gotech-lab.kugll9606.workers.dev";

/** 다른 이름으로 들어온 요청. fetch 는 Host 를 바꿀 수 없어 직접 보낸다 */
function askAs(host: string, path: string, baseURL: string): Promise<{ status: number; location?: string }> {
  const { hostname, port } = new URL(baseURL);
  return new Promise((resolve, reject) => {
    http.get({ hostname, port, path, headers: { host } }, (res) => {
      res.resume();
      resolve({ status: res.statusCode ?? 0, location: res.headers.location });
    }).on("error", reject);
  });
}

test("대표 주소는 gotech.blog 이고, 시험이 기대하는 주소와 같다", () => {
  expect(SITE_URL).toBe("https://gotech.blog");
  expect(PRODUCTION_ORIGIN).toBe(SITE_URL);
});

test("첫 화면 규칙이 따로, 먼저 있다 (없으면 Worker 판에서 /:path* 라는 없는 쪽으로 간다)", () => {
  for (const host of OLD_HOSTS) {
    const rules = oldHostRedirects().filter((r) => r.has[0].value === host);
    expect(rules.map((r) => [r.source, r.destination])).toEqual([
      ["/", `${SITE_URL}/`],
      ["/:path*", `${SITE_URL}/:path*`],
    ]);
  }
});

for (const host of OLD_HOSTS) {
  test(`${host} 로 들어오면 새 주소의 같은 쪽으로 옮긴다`, async ({ baseURL }) => {
    for (const path of ["/", "/blog", `/blog/${blogs[0].slug}`, "/rss.xml", "/graph?q=a%20b&x=1"]) {
      const { status, location } = await askAs(host, path, baseURL!);
      expect(status, path).toBe(308);
      expect(new URL(location!).href, path).toBe(new URL(path, SITE_URL).href);
    }
  });
}

test("새 주소와 미리보기 주소는 옮기지 않는다", async ({ baseURL }) => {
  for (const host of [new URL(SITE_URL).host, new URL(baseURL!).host, "100.106.3.128:3500"]) {
    expect((await askAs(host, "/blog", baseURL!)).status, host).toBe(200);
  }
});

test("RSS 의 링크는 새 주소이고 고유 번호는 옛 것 그대로다", async ({ request }) => {
  const xml = await (await request.get("/rss.xml")).text();
  const items = [...xml.matchAll(/<link>([^<]+)<\/link>\s*<guid isPermaLink="false">([^<]+)<\/guid>/g)].map(([, link, guid]) => ({ link, guid }));
  expect(items.length).toBeGreaterThan(blogs.length);
  expect(xml.match(/<item>/g)).toHaveLength(items.length);
  for (const { link, guid } of items) {
    expect(link.startsWith(`${SITE_URL}/`), link).toBe(true);
    expect(guid).toBe(link.replace(SITE_URL, FEED_ID_ORIGIN));
  }
  expect(items.map((i) => i.guid)).toEqual(expect.arrayContaining([`${FEED_ID_ORIGIN}/blog/${blogs[0].slug}`, `${FEED_ID_ORIGIN}/card-news/${cardViews[0].id}`]));
});
