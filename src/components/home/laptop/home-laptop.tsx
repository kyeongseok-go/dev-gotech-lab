import { getImageProps } from "next/image";
import type { ReactNode } from "react";
import { getAiMap } from "@/lib/ai-map/load";
import type { CardView } from "@/lib/card-news";
import { laptopCards, laptopJobs, laptopMaker, laptopQuiz, laptopRecords } from "@/lib/home-laptop";
import { LaptopStory } from "./laptop-story";
import "./laptop.css";

interface HomeLaptopProps {
  cards: readonly CardView[];
  posts: readonly { slug: string; title: string }[];
  projects: readonly { slug: string; title: string }[];
  engineMonths: number;
  children: ReactNode;
}
/** 카드 목록이 이미 쓰는 크기. 새 크기를 만들지 않아 그림 변환 횟수가 늘지 않는다 */
const CARD_WIDTH = 416;
const smaller = (src: string) => getImageProps({ src, alt: "", width: CARD_WIDTH, height: CARD_WIDTH }).props.src;

/** 첫 장면에 실을 자료를 빌드할 때 모아 넘긴다 */
export function HomeLaptop({ cards, posts, projects, engineMonths, children }: HomeLaptopProps) {
  const data = {
    cards: laptopCards(cards, smaller),
    jobs: laptopJobs(getAiMap()),
    quiz: laptopQuiz(),
    records: laptopRecords(posts),
    maker: laptopMaker(projects, engineMonths),
  };
  return (
    <LaptopStory data={data} homeSrc="/images/laptop/home.webp" markSrc="/images/laptop/mark.webp">
      {children}
    </LaptopStory>
  );
}
