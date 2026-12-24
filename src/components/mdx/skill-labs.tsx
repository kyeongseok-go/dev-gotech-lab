"use client";

import dynamic from "next/dynamic";

/* 이 도판을 쓰는 글에서만 코드를 내려받게 하는 문. 까닭은 rattle-labs.tsx 와 같다 */
export const SkillChain = dynamic(() => import("./skill-chain").then((mod) => mod.SkillChain));
export const SkillSpotter = dynamic(() => import("./skill-spotter").then((mod) => mod.SkillSpotter));
