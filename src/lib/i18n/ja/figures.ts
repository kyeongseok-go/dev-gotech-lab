import type { FigureText } from "../figures";

/** 일본어 도판 문구. 일본어 글자는 이 폴더에만 둔다(한글 글꼴을 만들 때 이 폴더를 뺀다: scripts/korean-font/build.py) */
export const ja: FigureText = {
  callout: { info: "情報", warning: "注意", tip: "ヒント" },
  flowInside: (actor) => `${actor}の中で`,
  flowData: "やり取りするもの",
  table: "表",
  checkboxDone: "完了した項目",
  checkboxTodo: "まだの項目",
};
