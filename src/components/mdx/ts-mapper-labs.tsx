"use client";

import dynamic from "next/dynamic";

/* 이 도판을 쓰는 글에서만 코드를 내려받게 하는 문. 까닭은 nomodem-labs.tsx 와 같다 */
export const ErrorPath = dynamic(() => import("./error-path").then((mod) => mod.ErrorPath));
export const UnitBoard = dynamic(() => import("./unit-board").then((mod) => mod.UnitBoard));
