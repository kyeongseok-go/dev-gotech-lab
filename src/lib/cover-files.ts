import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getImageMetadata } from "velite";
import { COVER_FULL_WIDTH, COVER_SMALL_WIDTHS, coverFile } from "./post-cover";

const publicPath = (src: string) => path.join(process.cwd(), "public", src);

/** 빌드 때 세 크기의 파일을 열어 본다. 빠졌거나 폭이 다르면 무엇이 잘못됐는지 돌려준다 */
export async function readCoverSize(src: string): Promise<{ width: number; height: number } | { problem: string }> {
  const sizes: { width: number; height: number }[] = [];
  for (const width of [COVER_FULL_WIDTH, ...COVER_SMALL_WIDTHS]) {
    const file = coverFile(src, width);
    if (!existsSync(publicPath(file))) return { problem: `대표 그림 파일 public${file} 이 없습니다. node scripts/cover-images.mjs 로 만드세요` };
    const meta = await getImageMetadata(readFileSync(publicPath(file)));
    if (meta?.width !== width) return { problem: `public${file} 의 폭이 ${width}px 이 아닙니다 (지금 ${meta?.width ?? "읽지 못함"})` };
    const full = sizes[0];
    // 그림을 바꾸면서 작은 파일을 다시 만들지 않은 경우
    if (full && Math.abs(meta.height - (full.height / full.width) * width) > 1) return { problem: `public${file} 의 비율이 큰 파일과 다릅니다. 세 크기를 함께 다시 만드세요` };
    sizes.push({ width: meta.width, height: meta.height });
  }
  return sizes[0];
}
