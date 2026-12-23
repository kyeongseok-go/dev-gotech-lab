import Link from "next/link";
import type { MouseEvent } from "react";
import type { PickView, ToolLink } from "@/lib/ai-map/explorer";
import { OutLink } from "./tool-facts";

/** 새 탭으로 열려는 누름은 링크 그대로 둔다 */
export const isPlainClick = (e: MouseEvent) => !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);

interface Props {
  picks: readonly PickView[];
  /** 지도 안에서는 페이지를 옮기지 않고 도구를 연다 */
  onTool?: (id: string) => void;
}

/** 상황 → 먼저 볼 도구, 이유, 대안, 근거 */
export function PickList({ picks, onTool }: Props) {
  const toolLink = ({ id, name, href }: ToolLink, className: string) => (
    <Link
      href={href}
      prefetch={false}
      className={className}
      onClick={onTool && ((e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        onTool(id);
      })}
    >
      {name}
    </Link>
  );
  return (
    <ul className="aimap-picks">
      {picks.map(({ situation, why, tool, alternative, source, limit }) => (
        <li key={situation} className="aimap-pick">
          <p className="aimap-situation">{situation}</p>
          <div>
            <p>{toolLink(tool, "aimap-first")}</p>
            <p className="aimap-why">{why}</p>
            {limit && <p className="aimap-why">근거로 쓴 {toolLink(limit.tool, "text-link")}의 한계: {limit.misses}</p>}
            <p className="aimap-other">
              {alternative && <span>대안 {toolLink(alternative, "text-link")}</span>}
              <span><OutLink href={source}>근거</OutLink></span>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
