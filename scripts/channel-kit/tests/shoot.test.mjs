/** 진짜 브라우저로 그림 검사가 멈춰야 할 때 멈추는지 본다. 크롬과 인터넷(글꼴)이 필요하다. */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { page, prop, say } from "../draw/base.mjs";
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
  ]);
  assert.deepEqual(problems.map((p) => p.split(": ").slice(0, 2).join(": ")), ["작음: 글자가 작습니다", "넘침: 글이 가장자리에 걸립니다", "겹침: 글이 서로 겹칩니다", "모름: 근거 표시가 없는 글입니다", "잘림: 글이 가장자리에 걸립니다"]);
  assert.deepEqual(jpegSize(readFileSync(good.file)), SIZE);
});
