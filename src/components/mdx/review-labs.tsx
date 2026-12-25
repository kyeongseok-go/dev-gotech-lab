"use client";

import dynamic from "next/dynamic";

/** 이 글을 열 때만 도판 코드를 내려받게 하는 문. 까닭은 rattle-labs.tsx 와 같다 */
export const ReviewGates = dynamic(() => import("./review-gates").then((mod) => mod.ReviewGates));
