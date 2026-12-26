"use client";

import dynamic from "next/dynamic";

/* 이 도판을 쓰는 글에서만 코드를 내려받게 하는 문. 까닭은 nomodem-labs.tsx 와 같다 */
export const HearAndFix = dynamic(() => import("./hear-and-fix").then((mod) => mod.HearAndFix));
export const ScoreRules = dynamic(() => import("./score-rules").then((mod) => mod.ScoreRules));
