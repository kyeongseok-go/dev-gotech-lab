/** 글을 번호 붙은 문장으로 나눈다. 모델은 근거를 옮겨 적지 않고 번호로만 가리키므로, 근거 문장은 늘 원문 그대로다. */
import { createHash, randomBytes } from "node:crypto";
import { namesInLead, plain } from "../story.mjs";

const ABBREVIATION = /(?:\b(?:vs|Inc|Corp|Ltd|Co|Dr|Mr|Mrs|Ms|No|Fig|etc|approx)|\b[A-Za-z]\.[A-Za-z]|\b[A-Z])\.$/;
/** 화면 조각(JSX) 안에서 독자에게 보이는 글 */
const SHOWN = /\b(?:title|body)\s*[:=]\s*"([^"\\]+)"/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const field = (head, name) => head.match(new RegExp(`^${name}: ["']?(.*?)["']?$`, "m"))?.[1] ?? "";

function sentences(text) {
  const found = [];
  let start = 0;
  for (const m of text.matchAll(/[.!?。]["'”’)\]]*\s+/g)) {
    const end = m.index + m[0].length;
    if (ABBREVIATION.test(text.slice(start, end).trim())) continue;
    found.push(text.slice(start, end).trim());
    start = end;
  }
  return [...found, text.slice(start).trim()];
}

/** 줄 하나를 문장들로. 표의 줄은 뜻이 이어지도록 통째로 둔다 */
function linesIn(raw) {
  const line = plain(raw);
  if (/^(?:import|export) |^!\[|^\|[\s:|-]+\|$|^-{3,}$/.test(line)) return [];
  if (line.startsWith("|")) return [line];
  return sentences(line.replace(/^(?:#{1,6} |> |[-*] (?:\[[ x]\] )?|\d+\. )+/, ""));
}

/** 코드와 머리말을 뺀 본문. 화면 조각은 그 안의 글만 남긴다 */
const bodyLines = (body) =>
  body
    .replace(/^```[\s\S]*?^```/gm, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}|<!--[\s\S]*?-->/g, "")
    .replace(/^<[A-Z][\s\S]*?(?:\/>|>)\s*$/gm, (tag) => [...tag.matchAll(SHOWN)].map((m) => m[1]).join("\n"))
    .replace(/^<\/[A-Z]\w*>$/gm, "")
    .split("\n");

export function readArticle(mdx) {
  const [, head = "", body = mdx] = mdx.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
  const title = field(head, "title");
  const summary = [...(head.match(/^tldr:\n((?: +- .*\n?)+)/m)?.[1] ?? "").matchAll(/- ["']?(.*?)["']?$/gm)].map((m) => m[1]);
  const all = [title, field(head, "description"), ...summary].flatMap((t) => (t === title ? [plain(t)] : sentences(plain(t)))).concat(bodyLines(body).flatMap(linesIn));
  // 글자가 없는 줄과 메일 주소가 든 줄은 모델에 보이지 않는다
  const lines = [...new Set(all)].filter((line) => /[가-힣A-Za-z]{2}/.test(line) && !EMAIL.test(line));
  return { title, isDraft: !/^draft: false$/m.test(head), lines, body: plain(mdx), names: new Set(namesInLead(mdx)), key: createHash("sha256").update(mdx).digest("hex").slice(0, 16) };
}

/** 믿지 않는 글을 감싼다. 경계는 부를 때마다 바뀌고 글 안에 나올 수 없다 */
export function fenced(name, text) {
  const code = randomBytes(8).toString("hex");
  return text.includes(code) ? fenced(name, text) : `<<<${name} ${code} 시작>>>\n${text}\n<<<${name} ${code} 끝>>>`;
}

export const shownArticle = ({ lines }) => fenced("자료", lines.map((line, i) => `${i + 1}| ${line}`).join("\n"));
