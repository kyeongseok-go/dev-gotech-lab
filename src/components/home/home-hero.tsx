import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DecryptedText } from "@/components/effects/decrypted-text";

/** 첫 화면의 글. 뒤에 놓인 노트북은 laptop/ 이 그린다. LCP 요소라 진입 모션(투명도 0 구간)을 주지 않는다 */
export function HeroCopy() {
	return (
		<>
			<h1 id="hero-title" className="type-display-xl">
				<span className="block">Go Build the</span>
				<span className="block">
					<span className="marker">Technology,</span>
				</span>
				<span className="block text-on-surface-muted">more easy.</span>
			</h1>
			<p className="lead-rule type-body text-on-surface-variant">
				오피스 SW 엔진을 <span className="text-em">5년 5개월</span> 다룬 풀스택 엔지니어의 연구 노트.
				지금은 <span className="text-em">AI를 페어 파트너</span>로 두고, 만들고 부딪힌 기록을 매일 남깁니다.
			</p>
			<div className="flex flex-wrap gap-3">
				<Link href="/projects" className="btn-primary inline-flex h-12 px-6 text-[15px]">
					프로젝트 보기
					<ArrowUpRight aria-hidden size={16} className="btn-arrow" />
				</Link>
				<Link href="/blog" className="btn-outline inline-flex h-12 px-6 text-[15px]">
					기록 읽기
				</Link>
			</div>
		</>
	);
}

interface HomeIntroProps {
	/** 최신 기록 번호 (공개 글 수) */
	entryNumber: string;
	/** 최신 블로그 글 날짜 "2026.09.30" */
	lastEntryDate: string;
	/** 최신 카드뉴스 날짜 "2026.12.13". 블로그 날짜만 보이면 사이트가 멈춘 것처럼 읽혀서 따로 보여 준다. */
	lastCardDate: string;
}

/** 홈 섹션 색인 — 각 섹션 제목 id 로 이동 */
const CONTENTS = [
	{ no: "01", label: "프로젝트 케이스 스터디", href: "#works-title" },
	{ no: "02", label: "작업 절차", href: "#method-title" },
	{ no: "03", label: "최신 기록", href: "#insights-title" },
	{ no: "04", label: "AI 쇼케이스", href: "#showcase-title" },
	{ no: "05", label: "오늘의 카드뉴스", href: "#cardnews-title" },
] as const;

/** 노트북 장면 바로 아래. 메타 스트립(노트 이름·기록 번호·마지막 글과 카드뉴스·장소), 만든 사람, 이 페이지 목차 */
export function HomeIntro({ entryNumber, lastEntryDate, lastCardDate }: HomeIntroProps) {
	const meta = [
		{ k: "Entry", v: entryNumber },
		{ k: "Post", v: lastEntryDate },
		{ k: "Card", v: lastCardDate },
		{ k: "Loc.", v: "Seoul, KR" },
	];

	return (
		<section id="after-laptop" tabIndex={-1} aria-label="이 노트 소개" className="scroll-mt-20 pt-10 md:pt-16 outline-none">
			<div className="grid grid-cols-2 md:grid-cols-[1.4fr_repeat(4,1fr)] border-y border-on-surface font-code text-[11px] md:text-xs uppercase tracking-[0.1em]">
				<div className="col-span-2 md:col-span-1 flex items-center gap-2 py-2.5 border-b md:border-b-0 border-hairline">
					<span aria-hidden className="inline-block size-2 bg-do-primary" />
					<DecryptedText
						text="GoTechy Lab Notebook"
						className="text-on-surface"
						encryptedClassName="text-do-primary"
					/>
				</div>
				{meta.map(({ k, v }, i) => (
					<div
						key={k}
						className={`flex items-baseline gap-2 py-2.5 md:pl-4 md:border-l border-hairline ${
							i % 2 === 1 ? "pl-4 border-l" : ""
						} ${i < 2 ? "border-b md:border-b-0" : ""}`}
					>
						<span className="text-on-surface-muted">{k}</span>
						<span className="text-on-surface tabular">{v}</span>
					</div>
				))}
			</div>

			<div className="grid grid-cols-12 gap-x-6 gap-y-10 pt-8 md:pt-12 pb-14 md:pb-20">
				<div className="col-span-12 lg:col-span-7">
					<p className="type-headline text-on-surface max-w-[24em]">
						고경석, 풀스택 엔지니어. HWP·OOXML 문서 엔진에서 출발해 Next.js · Claude API 로 서비스를 만든다.
					</p>
					<p className="mt-5 font-code text-xs leading-relaxed text-on-surface-muted">
						<span className="text-on-surface">FIG. 01</span> 위 노트북에 실린 글과 숫자는 모두 이 노트의 기록에서 가져왔습니다.
					</p>
				</div>
				<nav aria-label="이 페이지 목차" className="hidden lg:block lg:col-span-4 lg:col-start-9">
					<p className="font-code text-[11px] uppercase tracking-[0.12em] text-on-surface-muted">Contents · 이 노트에서</p>
					<ol className="mt-3 border-t border-hairline">
						{CONTENTS.map((c) => (
							<li key={c.href} className="border-b border-hairline">
								<a
									href={c.href}
									className="group grid grid-cols-[2.25rem_1fr_auto] items-baseline gap-2 py-1.5 text-[13px] text-on-surface-variant transition-colors hover:text-on-surface"
								>
									<span className="font-code text-[11px] tabular text-do-primary">§{c.no}</span>
									<span>{c.label}</span>
									<span aria-hidden className="font-code text-[11px] text-on-surface-faint transition-transform group-hover:translate-x-0.5">→</span>
								</a>
							</li>
						))}
					</ol>
				</nav>
			</div>
		</section>
	);
}
