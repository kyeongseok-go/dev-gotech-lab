import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { WebAnalytics } from "@/components/seo/web-analytics";
import { ThemeProvider } from "@/components/theme-provider";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION } from "@/lib/constants";
import { LOCALES } from "@/lib/i18n/config";
import { translatedSlugs } from "@/lib/i18n/posts";
import { pageMetadata } from "@/lib/page-metadata";
import "./globals.css";

/* 서체 2패밀리 규율 (Lab Notebook)
   · Gotechy Sans        — 본문·한글 제목. Pretendard 에서 사이트에 쓰인 글자만 담은 파일 (korean-font.css, pnpm font)
   · Pretendard Variable — 거기 없는 글자만 맡는다 (CDN 동적 서브셋, 아래 <link>)
   · Geist Mono          — 실험 번호·날짜·태그 라벨, 숫자, 코드 */
const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
	display: "swap",
});

/**
 * 첫 그리기 전에 도는 스크립트. 저장된 테마를 입히고, 주소가 /en·/ja 로 시작하면 <html lang> 을 그 언어로 바꾼다.
 * 루트 레이아웃은 아래 주소 칸을 볼 수 없어 lang 을 한국어로만 내보낼 수 있기 때문이다(영어·일본어 본문은 [lang]/layout.tsx 가 따로 lang 을 단다).
 */
const BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");if(t==="light"){document.documentElement.classList.remove("dark");document.documentElement.classList.add("light")}else{document.documentElement.classList.add("dark");document.documentElement.classList.remove("light")}}catch(e){}var l=location.pathname.split("/")[1];if(${JSON.stringify(LOCALES)}.indexOf(l)>=0)document.documentElement.lang=l})()`;

/* 페이지마다 pageMetadata 로 모두 채운다. 여기 값은 메타데이터가 없는 화면(404)에 쓰인다 */
export const metadata: Metadata = {
	...pageMetadata({ title: SITE_NAME, description: SITE_DESCRIPTION, path: "/" }),
	metadataBase: new URL(SITE_URL),
	title: {
		default: SITE_NAME,
		template: `%s | ${SITE_NAME}`,
	},
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="ko" className={`dark ${geistMono.variable}`} suppressHydrationWarning>
			<head>
				<script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
				<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
				<link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
				<link
					rel="stylesheet"
					href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
					crossOrigin="anonymous"
				/>
			</head>
			<body className="antialiased flex min-h-screen flex-col" suppressHydrationWarning>
				<ThemeProvider>
					<div className="app-frame flex flex-1 flex-col">
						<SiteHeader translations={translatedSlugs()} />
						<div id="main" className="flex-1">{children}</div>
						<SiteFooter year={new Date().getFullYear()} />
					</div>
				</ThemeProvider>
				<WebAnalytics />
			</body>
		</html>
	);
}
