"use client";

import dynamic from "next/dynamic";

/* 이 도판을 쓰는 글에서만 코드를 내려받게 하는 문. 까닭은 nomodem-labs.tsx 와 같다 */
export const SharedShelf = dynamic(() => import("./shared-shelf").then((mod) => mod.SharedShelf));
export const EditRipple = dynamic(() => import("./edit-ripple").then((mod) => mod.EditRipple));
