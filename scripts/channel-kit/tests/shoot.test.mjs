/** 진짜 브라우저로 그림 검사가 멈춰야 할 때 멈추는지 본다. 크롬과 인터넷(글꼴)이 필요하다. */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { page, prop, say } from "../draw/base.mjs";
import { evidenceCard } from "../draw/evidence.mjs";
import { jpegSize } from "../rules.mjs";
import { shoot } from "../shoot.mjs";

const folder = mkdtempSync(path.join(os.tmpdir(), "channel-kit-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const SIZE = { width: 1080, height: 1350 };
const at = (top, extra = "") => `position:absolute;left:80px;top:${top}px;font-size:40px;${extra}`;
const job = (name, body, more) => ({ ...SIZE, name, file: path.join(folder, `${name}.jpg`), html: page({ ...SIZE, css: "", body }), ...more });

test("그림 검사는 읽을 수 없거나 근거 없는 글을 찾아낸다", async () => {
  const good = job("좋음", say({ text: "잘 보이는 글이에요" }, "", at(300)) + prop("예시", "", at(500, "font-size:20px")));
  const problems = await shoot([
    good,
    job("작음", say({ text: "작은 글이에요" }, "", at(300, "font-size:20px"))),
    job("넘침", say({ text: "밖으로 나간 글이에요" }, "", at(300, "left:900px;white-space:nowrap"))),
    job("겹침", say({ text: "첫째 글이에요" }, "", at(300)) + say({ text: "둘째 글이에요" }, "", at(310))),
    job("모름", say({ text: "글이에요" }, "", at(300)) + "<b>근거 없는 말</b>"),
    job("잘림", say({ text: "위에 붙은 글이에요" }, "", at(60)), { safe: 135 }),
    job("바깥", `<div data-outer>${say({ text: "잘려도 되는 글이에요" }, "", at(60))}</div>`, { safe: 135 }),
    job("반쪽", `<div data-outer>${say({ text: "반만 남는 글이에요" }, "", at(110))}</div>`, { safe: 135 }),
    job("증거", `<div data-min="40">${say({ text: "증거 속 작은 글이에요" }, "", at(300, "font-size:38px"))}</div>`),
    job("가림", `${say({ text: "가려진 글이에요" }, "", at(300))}<img data-character style="position:absolute;left:80px;top:280px;width:300px;height:300px" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">`),
  ]);
  assert.deepEqual(problems.map((p) => p.split(": ").slice(0, 2).join(": ")), ["작음: 글자가 작습니다", "넘침: 글이 가장자리에 걸립니다", "겹침: 글이 서로 겹칩니다", "모름: 근거 표시가 없는 글입니다", "잘림: 글이 가장자리에 걸립니다", "반쪽: 글이 정사각의 경계에서 잘립니다", "증거: 글자가 작습니다", "가림: 캐릭터가 글을 가립니다"]);
  assert.deepEqual(jpegSize(readFileSync(good.file)), SIZE);
});

test("글꼴 카드는 찍은 그림에서 물든 글자를 세어, 적은 것과 다르면 멈춘다", async () => {
  const rows = (...list) => list.map(([text, marks, isNarrow]) => ({ line: { text }, marks, isNarrow }));
  const card = (name, list) => ({
    ...SIZE,
    name,
    file: path.join(folder, `${name}.jpg`),
    html: evidenceCard({ label: { text: "이름" }, title: { text: "제목" }, body: { text: "설명" }, evidence: { kind: "font", font: "sangtu-mark/SangtuMark.woff2", env: { text: "머리" }, rows: list } }, { look: "type", index: 1, colors: { base: "#22408C", alert: "#D4332E" } }),
  });
  const problems = await shoot([
    card("맞음", rows(["이처럼 작은 글꼴", ["이처럼"]], ["고양이처럼 작은 글꼴", []], ["이를 통해 배워요", ["이를 통해"]])),
    card("줄바뀜", rows(["사용자 또한 많아요", []], ["사용자 또한 많아요", ["또한"], true])),
    card("더적음", rows(["고양이처럼 작은 글꼴", ["이처럼"]])),
    card("덜적음", rows(["다양한 색", []])),
    card("넘침", rows(["다양한 색을 아주 길게 늘어놓은 한 줄이에요", ["다양한"]])),
  ]);
  assert.deepEqual(problems, [
    "더적음: 물든 글자가 적은 것과 다릅니다: 고양이처럼 작은 글꼴 (적은 것: 이처럼, 그림: 없음)",
    "덜적음: 물든 글자가 적은 것과 다릅니다: 다양한 색 (적은 것: 없음, 그림: 다양한)",
    "넘침: 글꼴로 그린 줄이 판을 넘칩니다: 다양한 색을 아주 길게 늘어놓은 한 줄이에요",
    "넘침: 글이 가장자리에 걸립니다: 다양한 색을 아주 길게 늘어놓은 한 줄이에요",
  ]);
});
