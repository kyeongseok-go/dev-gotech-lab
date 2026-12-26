import { blogs } from "@/.velite";
import type { FieldDetail } from "@/lib/ai-map/detail";
import { getAiMap } from "@/lib/ai-map/load";
import { relatedPosts } from "@/lib/ai-map/post-links";

/** 지도에서 도구를 고를 때 받는 자세한 설명. 빌드 때 분야마다 파일 하나로 만든다 */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAiMap().fields.map(({ id }) => ({ field: id }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ field: string }> }) {
  const { field: id } = await params;
  const { fields } = getAiMap();
  const field = fields.find((f) => f.id === id);
  if (!field) return Response.json({ error: "없는 분야입니다" }, { status: 404 });
  const detail: FieldDetail = { tools: field.tools, posts: relatedPosts(id, blogs, fields) };
  return Response.json(detail);
}
