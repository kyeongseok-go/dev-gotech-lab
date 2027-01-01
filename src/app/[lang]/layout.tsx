import { notFound } from "next/navigation";
import { LOCALES, isLocale } from "@/lib/i18n/config";

/** 빌드 때 만든 언어만 연다. /fr 같은 주소는 런타임 렌더 없이 404 (open-next.config.ts 정적 자산 캐시 전제) */
export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

/**
 * 영어·일본어 화면의 틀. <html lang> 은 루트 레이아웃이 한국어로 내보내므로 본문을 lang 이 달린 요소로 감싼다.
 * 글꼴과 줄바꿈 규칙(globals.css 의 [lang="ja"])도 이 속성을 보고 걸린다.
 */
export default async function LangLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <div lang={lang}>{children}</div>;
}
