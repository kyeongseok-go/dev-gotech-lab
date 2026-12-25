/** content/ai-map 의 도구를 읽는다. 자세한 형식 검사는 사이트 빌드(src/lib/ai-map/parse.ts)가 맡고, 여기서는 쓰는 칸만 본다 */
import fs from "node:fs/promises";
import path from "node:path";

const GITHUB = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(\/.*)?$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function toolOf(file, data) {
  if (typeof data?.id !== "string" || typeof data.name !== "string" || !data.links || !DAY.test(data.verifiedAt)) throw new Error(`${file}: 도구 ${data?.id ?? "(id 없음)"} 의 id, name, links, verifiedAt 을 확인하세요`);
  const [, owner, name, rest] = GITHUB.exec(data.links.repo ?? "") ?? [];
  return { ...data, file, repo: owner ? `${owner}/${name}` : null, isFolder: Boolean(rest && rest !== "/") };
}

export async function loadTools(/** @type {string} */ dir) {
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  const lists = await Promise.all(files.map(async (file) => {
    const { tools } = JSON.parse(await fs.readFile(path.join(dir, file), "utf8"));
    if (!Array.isArray(tools)) throw new Error(`${file}: tools 목록이 없습니다`);
    return tools.map((t) => toolOf(file, t));
  }));
  const all = lists.flat();
  if (all.length === 0) throw new Error(`${dir} 에 도구가 없습니다`);
  return all;
}
