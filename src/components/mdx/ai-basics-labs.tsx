"use client";

import dynamic from "next/dynamic";

/* 이 도판을 쓰는 글에서만 코드를 내려받게 하는 문. 까닭은 nomodem-labs.tsx 와 같다 */
export const NextWordLab = dynamic(() => import("./next-word-lab").then((mod) => mod.NextWordLab));
export const TokenSplitLab = dynamic(() => import("./token-split-lab").then((mod) => mod.TokenSplitLab));
export const ContextWindowLab = dynamic(() => import("./context-window-lab").then((mod) => mod.ContextWindowLab));
export const AskWellLab = dynamic(() => import("./ask-well-lab").then((mod) => mod.AskWellLab));
export const CutoffBandLab = dynamic(() => import("./cutoff-band-lab").then((mod) => mod.CutoffBandLab));
export const CheckSpotsLab = dynamic(() => import("./check-spots-lab").then((mod) => mod.CheckSpotsLab));
