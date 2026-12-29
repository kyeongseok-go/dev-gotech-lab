import type { Lang } from "./config";
import { ja } from "./ja/figures";

/**
 * 고정 문구까지 번역이 끝난 MDX 도판. 번역본은 이 목록의 도판만 쓸 수 있다.
 * 목록에 없는 도판을 쓰면 한국어 문구가 조용히 섞여 나오므로 빌드(velite.config.ts)가 멈춘다.
 * 도판을 번역하면 문구를 아래 표로 옮기고 여기에 이름을 더한다.
 */
export const LOCALIZED_FIGURES: readonly string[] = ["Callout", "FlowSteps"];

export interface FigureText {
  callout: { info: string; warning: string; tip: string };
  /** 흐름도에서 한 곳 안에서 끝나는 단계 */
  flowInside: (actor: string) => string;
  /** 흐름도에서 오가는 데이터 앞에 붙는 말 */
  flowData: string;
  /** 표를 감싼 틀의 이름(스크린리더용) */
  table: string;
  checkboxDone: string;
  checkboxTodo: string;
}

export const FIGURE_TEXT: Record<Lang, FigureText> = {
  ko: {
    callout: { info: "정보", warning: "주의", tip: "팁" },
    flowInside: (actor) => `${actor} 안에서`,
    flowData: "오가는 것",
    table: "표",
    checkboxDone: "완료한 항목",
    checkboxTodo: "아직 안 한 항목",
  },
  en: {
    callout: { info: "Note", warning: "Caution", tip: "Tip" },
    flowInside: (actor) => `inside ${actor}`,
    flowData: "What moves",
    table: "Table",
    checkboxDone: "Done",
    checkboxTodo: "Not done yet",
  },
  ja,
};
