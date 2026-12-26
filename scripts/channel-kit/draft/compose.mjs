/** 쓰기 → 기계 대조와 검토 → 걸린 줄 고치기 → 또 걸린 줄은 빼기. 줄마다 고칠 기회는 한 번이고, 마지막 검토에서도 걸리면 전체를 거절한다. */
import { hintsOf, isLinePath, problemsOf } from "./checks.mjs";
import { get, linesIn, shapeProblems, withValue, without } from "./form.mjs";
import { review } from "./review.mjs";
import { fix, write } from "./write.mjs";

/** 글의 문장들을 더한 글자 수가 이보다 적으면 모델에 묻지 않는다. 넘치는 쪽은 뒤가 잘려 바로잡는 말을 놓칠 수 있어 받지 않는다 */
const SIZE = { min: 300, max: 24_000 };
/** 검토는 많아야 네 번. 늦게 처음 걸린 줄도 고치고 빼 볼 수 있는 수이고, 마지막에는 걸리는 것이 없어야 한다 */
const ROUNDS = 4;

/** 초안이 검사를 통과하지 못했다. 까닭은 그대로 보여 줄 수 있는 글이고, log 에는 버린 초안(draft)도 남긴다 */
export class Refused extends Error {
  name = "Refused";
  constructor(reason, log = {}) {
    super(reason);
    this.log = log;
  }
}

const by = (name) => (p) => ({ ...p, by: name });
/** 검토는 묶음마다 따로 하므로 똑같은 문장이 한쪽에서만 걸리기도 한다. 걸린 문장은 어디에 있든 걸린 것으로 보되, 앞뒤와 이어 읽을 때만 생기는 문제(isLocal)는 그 자리에만 남긴다 */
function everywhere(draft, problems) {
  const lines = linesIn(draft);
  const twins = problems.filter((p) => !p.isLocal).flatMap((p) => {
    const text = get(draft, p.path)?.text;
    return lines.filter((l) => l.text === text && !problems.some((other) => other.path === l.path)).map((l) => ({ ...p, path: l.path }));
  });
  return [...problems, ...twins.filter((p, i) => twins.findIndex((other) => other.path === p.path) === i)];
}

/** 원문 문장 그대로인 사실은 뜻이 바뀔 수 없다. 채널에 나가지 않고, 거기 기댄 줄은 따로 검토한다 */
const isOriginal = (draft, path, material) => path.startsWith("facts.") && material.lines[get(draft, path).at[0] - 1] === get(draft, path).text;

async function examine(draft, material, ask, passed) {
  const machine = problemsOf(draft, material).map(by("기계 대조"));
  const read = (await review(draft, hintsOf(draft, material), material, ask, passed)).filter((p) => !isOriginal(draft, p.path, material)).map(by("검토"));
  return [...machine, ...everywhere(draft, read)].map((p) => ({ ...p, text: get(draft, p.path)?.text ?? "" }));
}
const explained = (problems) => problems.map((p) => `${p.path} "${p.text}" ${p.by}: ${p.why}`).join("\n");

/** 꼴이 맞는 초안. 꼴만 어긴 것은 뜻을 보기 전이라 한 번 더 쓰게 한다 */
async function firstDraft(material, ask, shape = []) {
  const draft = await write(material, ask, shape);
  if (typeof draft.impossible === "string" && draft.impossible.trim()) throw new Refused(`글에 쓸 거리가 모자랍니다: ${draft.impossible.trim().slice(0, 300)}`);
  const problems = shapeProblems(draft);
  if (!problems.length) return draft;
  if (shape.length) throw new Refused(`초안의 꼴이 두 번 모두 맞지 않습니다:\n${problems.join("\n")}`);
  return firstDraft(material, ask, problems);
}

/** 원문에 없는 태그는 고칠 것 없이 뺀다 */
function goodTags(draft, material) {
  const isGood = (tag) => !problemsOf({ ...draft, tags: [tag] }, material).some((p) => p.path === "tags");
  const next = { ...draft, tags: draft.tags.map((t) => t.replace(/[#\s]/g, "")).filter(isGood) };
  if (shapeProblems(next).length) throw new Refused(`원문에 나오는 태그가 모자랍니다: ${draft.tags.join(", ")}`, { draft });
  return next;
}

const covers = (p, path) => path === p.path || path.startsWith(`${p.path}.`);
/** 문제에 걸린 줄의 번호를 붙인다. 묶음이 걸렸으면 그 안의 모든 줄이다 */
const numbered = (draft, problems) => problems.map((p) => ({ ...p, lines: linesIn(draft).flatMap((l, i) => (covers(p, l.path) ? [i + 1] : [])) }));

/** 모델이 줄 목록의 자리 이름('[사실] ')까지 옮겨 적기도 한다. 본문에는 큰 괄호를 쓰지 않으므로 떼어도 된다 */
const unlabeled = (text) => text.trim().replace(/^\[[^\]]+\]\s*/, "");

/** 고친 줄을 넣은 초안. 걸린 줄에는 기회를 썼다고 적고, 걸리지 않은 줄을 바꾸려 하면 무시한다 */
function repaired(draft, problems, answer) {
  const spots = linesIn(draft);
  const known = new Set(draft.facts.map((f) => f.id));
  const added = (Array.isArray(answer.facts) ? answer.facts : []).filter((f) => !known.has(f.id));
  const lines = (Array.isArray(answer.lines) ? answer.lines : []).filter((l) => spots[l.line - 1] && problems.some((p) => covers(p, spots[l.line - 1].path)) && unlabeled(l.text ?? ""));
  const marked = problems.filter((p) => isLinePath(draft, p.path)).reduce((d, p) => withValue(d, `${p.path}.retried`, true), draft);
  const next = lines.reduce((d, l) => {
    const { path, at } = spots[l.line - 1];
    return withValue(d, path, { ...get(d, path), text: unlabeled(l.text), ...(at ? { at: l.at?.length ? l.at : at } : { from: l.from }) });
  }, marked);
  const last = { ...next, facts: [...next.facts, ...added] };
  const shape = shapeProblems(last);
  if (shape.length) throw new Refused(`고친 초안의 꼴이 맞지 않습니다:\n${shape.join("\n")}`, { draft: last });
  return last;
}

/** 다른 줄이 기대는 사실은 뺄 수 없으므로 문장을 원문 그대로 되돌린다. 원문 문장이 말투나 길이에 맞지 않으면 그대로 두어 거절되게 한다 */
function restored(draft, path, material) {
  const next = withValue(draft, `${path}.text`, material.lines[get(draft, path).at[0] - 1] ?? "");
  return problemsOf(next, material).some((p) => p.path === path) ? null : next;
}

/** 두 번 걸린 줄을 뺀 초안. 뺄 수 없는 자리면 거절한다 */
function pruned(draft, problems, material, log) {
  const paths = [...new Set(problems.map((p) => p.path))];
  const facts = paths.filter((p) => p.startsWith("facts."));
  const mended = facts.reduce((d, path) => restored(d, path, material) ?? d, draft);
  const isMended = (path) => get(mended, path).text !== get(draft, path).text;
  const { draft: next, problems: left } = without(mended, paths.filter((p) => !facts.includes(p) || !isMended(p)));
  if (left.length) throw new Refused(`두 번 걸린 줄을 빼면 남는 글이 모자랍니다:\n${explained(problems)}\n${left.join("\n")}`, { ...log, draft });
  return next;
}

/** 확인하는 동안에만 쓰는 표시를 뗀다 */
function cleaned(value) {
  if (Array.isArray(value)) return value.map(cleaned);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "retried").map(([key, v]) => [key, cleaned(v)]));
}

/** 처음 걸린 줄은 고치고, 이미 고쳤던 줄과 고치지 않고 돌려준 줄은 뺀다 */
async function improved(draft, problems, material, ask, log) {
  const isTwice = (p) => (isLinePath(draft, p.path) ? get(draft, p.path).retried : log.fixed.some((f) => f.path === p.path));
  const [twice, once] = [problems.filter(isTwice), problems.filter((p) => !isTwice(p))];
  const stuck = twice.filter((p) => !isLinePath(draft, p.path));
  if (stuck.length) throw new Refused(`고쳐도 채널 규격에 맞지 않습니다:\n${explained(stuck)}`, { ...log, draft });
  const next = once.length ? repaired(draft, once, await fix(draft, numbered(draft, once), material, ask)) : draft;
  const untouched = once.filter((p) => isLinePath(draft, p.path) && get(next, p.path).text === p.text).map((p) => ({ ...p, why: `고치지 않고 돌려줬습니다. ${p.why}` }));
  const bad = [...twice, ...untouched];
  return { draft: bad.length ? pruned(next, bad, material, log) : next, log: { ...log, fixed: [...log.fixed, ...once], dropped: [...log.dropped, ...bad] } };
}

/** { draft, log }. 거절은 Refused, 모델의 실패는 NoAnswer 로 던진다 */
export async function compose(material, ask) {
  const size = material.lines.join(" ").length;
  if (size < SIZE.min || size > SIZE.max) throw new Refused(`글이 ${size}자입니다. ${SIZE.min}~${SIZE.max}자인 글만 초안을 만듭니다`);
  let now = { draft: goodTags(await firstDraft(material, ask), material), log: { fixed: [], dropped: [] } };
  let passed = null;
  for (let round = 1; round <= ROUNDS; round += 1) {
    const { draft, log } = now;
    const problems = await examine(draft, material, ask, passed);
    const counted = { ...log, lines: linesIn(draft).length, rounds: round };
    if (!problems.length) return { draft: cleaned(draft), log: counted };
    if (round === ROUNDS) throw new Refused(`고치고 뺀 뒤에도 문제가 남았습니다:\n${explained(problems)}`, { ...counted, left: problems, draft });
    passed = draft;
    now = await improved(draft, problems, material, ask, counted);
  }
  throw new Error("닿을 수 없는 곳입니다");
}
