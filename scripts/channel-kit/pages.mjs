/** 만들어 둔 묶음을 모두 모아 글을 바꿔 가며 보는 확인 화면을 쓴다. 하나를 새로 만들 때마다 모든 쪽을 다시 쓴다. */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { previewHtml } from "./preview.mjs";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));

/** latest 는 처음 열었을 때 보일 글의 id */
export function writePages(home, latest) {
  const kit = path.join(home, "kit");
  const drafts = path.join(home, "drafts");
  const made = readdirSync(kit).map((id) => path.join(kit, id, "preview.json")).filter(existsSync).map(read);
  const refused = existsSync(drafts) ? readdirSync(drafts).filter((f) => f.endsWith(".refused.json")).map((f) => read(path.join(drafts, f))) : [];
  const posts = made.map(({ story }) => ({ id: story.id, title: story.source.title, isAuto: story.made_by === "auto" }));
  mkdirSync(path.join(kit, "preview"), { recursive: true });
  for (const one of made) {
    const html = previewHtml({ ...one, posts, refused });
    for (const name of [one.story.id, ...(one.story.id === latest ? ["index"] : [])]) writeFileSync(path.join(kit, "preview", `${name}.html`), html);
  }
}
