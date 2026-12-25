import type { NodeKind } from "./build-graph";

export const KIND_LABEL: Record<NodeKind, string> = {
  topic: "주제",
  post: "글",
  project: "프로젝트",
  showcase: "쇼케이스",
  note: "노트",
  card: "카드뉴스",
};

export const KIND_ORDER: readonly NodeKind[] = ["topic", "post", "project", "showcase", "note", "card"];
